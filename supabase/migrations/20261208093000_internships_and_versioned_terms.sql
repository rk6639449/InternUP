create type public.internship_status as enum (
  'draft', 'pending_review', 'published', 'paused', 'closed', 'rejected'
);
create type public.stipend_basis as enum ('month', 'total', 'hour');
create type public.stipend_frequency as enum ('weekly', 'monthly', 'one_time', 'end_of_internship');
create type public.ppo_status as enum ('available', 'not_available', 'case_by_case');

create table public.internships (
  id uuid primary key default gen_random_uuid(),
  employer_profile_id uuid not null references public.employer_profiles (id) on delete restrict,
  status public.internship_status not null default 'draft',
  available_positions smallint not null default 1 check (available_positions between 1 and 100),
  shortlist_quota smallint not null default 10 check (shortlist_quota between 1 and 500),
  current_terms_version_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, employer_profile_id)
);

create table public.internship_terms_versions (
  id uuid primary key default gen_random_uuid(),
  internship_id uuid not null references public.internships (id) on delete restrict,
  version_number integer not null check (version_number > 0),
  title text not null check (length(btrim(title)) between 3 and 160),
  description text not null check (length(btrim(description)) between 20 and 12000),
  learning_objectives text[] not null check (cardinality(learning_objectives) between 1 and 20),
  responsibilities text[] not null check (cardinality(responsibilities) between 1 and 30),
  mentor_name text check (mentor_name is null or length(btrim(mentor_name)) <= 160),
  mentor_role text check (mentor_role is null or length(btrim(mentor_role)) <= 160),
  work_mode public.work_mode not null,
  district text check (district is null or length(district) <= 100),
  city text check (city is null or length(city) <= 100),
  eligible_academic_years smallint[] not null default '{2,3,4}'
    check (cardinality(eligible_academic_years) > 0
      and eligible_academic_years <@ array[2,3,4,5,6,7,8]::smallint[]),
  earliest_start_date date not null,
  latest_start_date date not null,
  min_duration_weeks smallint not null check (min_duration_weeks between 1 and 104),
  preferred_duration_weeks smallint not null check (preferred_duration_weeks between 1 and 104),
  max_duration_weeks smallint not null check (max_duration_weeks between 1 and 104),
  min_weekly_hours smallint not null check (min_weekly_hours between 1 and 168),
  preferred_weekly_hours smallint not null check (preferred_weekly_hours between 1 and 168),
  max_weekly_hours smallint not null check (max_weekly_hours between 1 and 168),
  min_total_hours integer not null check (min_total_hours > 0 and min_total_hours <= 20000),
  max_total_hours integer check (max_total_hours is null or max_total_hours >= min_total_hours),
  paid_status text not null check (paid_status in ('paid', 'unpaid')),
  guaranteed_stipend_paise bigint not null
    check (guaranteed_stipend_paise between 0 and 9007199254740991),
  stipend_basis public.stipend_basis,
  stipend_frequency public.stipend_frequency,
  ppo public.ppo_status not null default 'not_available',
  ppo_conditions text check (ppo_conditions is null or length(ppo_conditions) <= 4000),
  student_charges_paise bigint not null default 0 check (student_charges_paise = 0),
  additional_terms jsonb not null default '{}'::jsonb
    check (jsonb_typeof(additional_terms) = 'object'),
  created_at timestamptz not null default now(),
  check (earliest_start_date <= latest_start_date),
  check (min_duration_weeks <= preferred_duration_weeks
    and preferred_duration_weeks <= max_duration_weeks),
  check (min_weekly_hours <= preferred_weekly_hours
    and preferred_weekly_hours <= max_weekly_hours),
  check ((paid_status = 'paid' and guaranteed_stipend_paise > 0
      and stipend_basis is not null and stipend_frequency is not null)
    or (paid_status = 'unpaid' and guaranteed_stipend_paise = 0
      and stipend_basis is null and stipend_frequency is null)),
  check ((ppo = 'available' and ppo_conditions is not null and length(btrim(ppo_conditions)) > 0)
    or ppo <> 'available'),
  unique (internship_id, version_number),
  unique (internship_id, id)
);

alter table public.internships
  add constraint internships_current_terms_fk
  foreign key (id, current_terms_version_id)
  references public.internship_terms_versions (internship_id, id)
  on delete restrict deferrable initially deferred;

create table public.internship_program_requirements (
  internship_id uuid not null references public.internships (id) on delete restrict,
  academic_program_id uuid not null references public.academic_programs (id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (internship_id, academic_program_id)
);

create function private.guard_internship_state()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  employer_status public.employer_verification_status;
begin
  if tg_op = 'UPDATE' and new.status is distinct from old.status
    and not private.is_service_role() then
    raise exception 'Internship publication state is server-controlled';
  end if;

  if new.status = 'published' then
    select verification_status into employer_status
    from public.employer_profiles where id = new.employer_profile_id;

    if employer_status is distinct from 'verified'::public.employer_verification_status
      or new.current_terms_version_id is null then
      raise exception 'Only verified employers with approved terms can publish internships';
    end if;
  end if;

  return new;
end;
$$;

create function private.reject_terms_mutation()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  raise exception 'Internship terms versions are immutable; create a new version';
end;
$$;

create trigger internships_guard_state before insert or update on public.internships
  for each row execute function private.guard_internship_state();
create trigger internships_set_updated_at before update on public.internships
  for each row execute function private.set_updated_at();
create trigger terms_versions_immutable before update or delete on public.internship_terms_versions
  for each row execute function private.reject_terms_mutation();

create index internships_status_created_idx on public.internships (status, created_at desc);
create index internships_employer_status_idx on public.internships (employer_profile_id, status);
create index internship_terms_start_idx
  on public.internship_terms_versions (earliest_start_date, latest_start_date);
create index internship_terms_mode_idx on public.internship_terms_versions (work_mode);
create index internship_program_requirements_program_idx
  on public.internship_program_requirements (academic_program_id, internship_id);

alter table public.internships enable row level security;
alter table public.internship_terms_versions enable row level security;
alter table public.internship_program_requirements enable row level security;
revoke all on public.internships, public.internship_terms_versions,
  public.internship_program_requirements from anon, authenticated;
grant all on public.internships, public.internship_terms_versions,
  public.internship_program_requirements to service_role;

grant select on public.internships, public.internship_terms_versions,
  public.internship_program_requirements to anon, authenticated;
grant insert (employer_profile_id, available_positions, shortlist_quota)
  on public.internships to authenticated;
grant update (available_positions, shortlist_quota) on public.internships to authenticated;
grant insert (internship_id, version_number, title, description, learning_objectives,
  responsibilities, mentor_name, mentor_role, work_mode, district, city,
  eligible_academic_years, earliest_start_date, latest_start_date, min_duration_weeks,
  preferred_duration_weeks, max_duration_weeks, min_weekly_hours,
  preferred_weekly_hours, max_weekly_hours, min_total_hours, max_total_hours,
  paid_status, guaranteed_stipend_paise, stipend_basis, stipend_frequency,
  ppo, ppo_conditions, student_charges_paise, additional_terms)
  on public.internship_terms_versions to authenticated;
grant insert, delete on public.internship_program_requirements to authenticated;

create policy internships_read_published_or_owned on public.internships for select to anon, authenticated
  using ((status = 'published' and exists (
      select 1 from public.employer_profiles as employer
      where employer.id = employer_profile_id and employer.verification_status = 'verified'
    )) or private.is_employer_member(employer_profile_id)
    or private.is_platform_admin());
create policy internships_create_draft on public.internships for insert to authenticated
  with check (status = 'draft' and private.is_employer_member(employer_profile_id));
create policy internships_update_draft_capacity on public.internships for update to authenticated
  using (status = 'draft' and private.is_employer_member(employer_profile_id))
  with check (status = 'draft' and private.is_employer_member(employer_profile_id));

create policy terms_read_published_or_owned on public.internship_terms_versions for select to anon, authenticated
  using (private.is_platform_admin() or private.is_employer_member(
    (select employer_profile_id from public.internships where id = internship_id)
  ) or exists (
    select 1 from public.internships as internship
    where internship.id = internship_id and internship.status = 'published'
  ));
create policy terms_create_draft on public.internship_terms_versions for insert to authenticated
  with check (exists (
    select 1 from public.internships as internship
    where internship.id = internship_id
      and internship.status in ('draft', 'pending_review')
      and private.is_employer_member(internship.employer_profile_id)
      and version_number = coalesce((
        select max(previous.version_number) + 1
        from public.internship_terms_versions as previous
        where previous.internship_id = internship_id
      ), 1)
  ));

create policy internship_programs_read on public.internship_program_requirements for select to anon, authenticated
  using (exists (
    select 1 from public.internships as internship
    where internship.id = internship_id and internship.status = 'published'
  ) or private.is_employer_member((
    select employer_profile_id from public.internships where id = internship_id
  )));
create policy internship_programs_manage_draft on public.internship_program_requirements for all to authenticated
  using (private.is_employer_member((
    select employer_profile_id from public.internships where id = internship_id
  )) and exists (
    select 1 from public.internships where id = internship_id and status = 'draft'
  ))
  with check (private.is_employer_member((
    select employer_profile_id from public.internships where id = internship_id
  )) and exists (
    select 1 from public.internships where id = internship_id and status = 'draft'
  ));

revoke all on function private.guard_internship_state() from public, anon, authenticated;
revoke all on function private.reject_terms_mutation() from public, anon, authenticated;
