create type public.institution_verification_status as enum (
  'unverified', 'pending', 'verified', 'rejected', 'suspended'
);

create type public.institution_kind as enum ('university', 'college');

create table public.universities (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (length(btrim(name)) between 2 and 200),
  district text not null check (length(btrim(district)) between 2 and 100),
  state_code text not null default 'UP' check (state_code = 'UP'),
  verification_status public.institution_verification_status not null default 'unverified',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.colleges (
  id uuid primary key default gen_random_uuid(),
  university_id uuid not null references public.universities (id) on delete restrict,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (length(btrim(name)) between 2 and 200),
  district text not null check (length(btrim(district)) between 2 and 100),
  state_code text not null default 'UP' check (state_code = 'UP'),
  verification_status public.institution_verification_status not null default 'unverified',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, university_id)
);

create table public.academic_programs (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges (id) on delete restrict,
  slug text not null,
  name text not null check (length(btrim(name)) between 2 and 160),
  degree_type text not null check (degree_type in ('BA', 'BBA', 'BCom', 'BSc', 'BTech', 'Other')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (college_id, slug),
  unique (id, college_id)
);

create table public.academic_calendars (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges (id) on delete restrict,
  academic_program_id uuid,
  academic_year smallint not null check (academic_year between 1 and 8),
  semester smallint not null check (semester between 1 and 16),
  starts_on date not null,
  ends_on_exclusive date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_on_exclusive > starts_on),
  foreign key (academic_program_id, college_id)
    references public.academic_programs (id, college_id) on delete restrict
);

create table public.academic_requirements (
  id uuid primary key default gen_random_uuid(),
  academic_program_id uuid not null references public.academic_programs (id) on delete restrict,
  academic_year smallint not null check (academic_year between 1 and 8),
  semester smallint not null check (semester between 1 and 16),
  required_internship_hours integer not null default 0
    check (required_internship_hours between 0 and 2000),
  internship_credit_required boolean not null default false,
  approved_internship_categories text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (academic_program_id, academic_year, semester)
);

create table public.academic_blackout_periods (
  id uuid primary key default gen_random_uuid(),
  academic_calendar_id uuid not null references public.academic_calendars (id) on delete restrict,
  starts_on date not null,
  ends_on_exclusive date not null,
  reason_category text not null check (reason_category in ('exams', 'holiday', 'other')),
  label text check (label is null or length(label) <= 160),
  created_at timestamptz not null default now(),
  check (ends_on_exclusive > starts_on)
);

create table public.institution_memberships (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete restrict,
  institution_kind public.institution_kind not null,
  university_id uuid references public.universities (id) on delete restrict,
  college_id uuid references public.colleges (id) on delete restrict,
  is_active boolean not null default true,
  granted_by uuid references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  check (
    (institution_kind = 'university' and university_id is not null and college_id is null)
    or (institution_kind = 'college' and college_id is not null and university_id is null)
  )
);

create unique index institution_memberships_university_user_idx
  on public.institution_memberships (university_id, user_id)
  where university_id is not null;
create unique index institution_memberships_college_user_idx
  on public.institution_memberships (college_id, user_id)
  where college_id is not null;
create index colleges_university_id_idx on public.colleges (university_id);
create index academic_programs_college_id_idx on public.academic_programs (college_id);
create index academic_calendar_lookup_idx
  on public.academic_calendars (college_id, academic_year, semester);
create index academic_requirements_program_idx
  on public.academic_requirements (academic_program_id, academic_year);
create index institution_memberships_user_id_idx
  on public.institution_memberships (user_id) where is_active;

create function private.is_institution_admin(
  target_kind public.institution_kind,
  target_institution_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, auth
as $$
  select private.current_role() = 'institution_admin'::public.user_role
    and exists (
      select 1
      from public.institution_memberships as membership
      where membership.user_id = auth.uid()
        and membership.is_active
        and membership.institution_kind = target_kind
        and case target_kind
          when 'university' then membership.university_id = target_institution_id
          when 'college' then membership.college_id = target_institution_id
        end
    )
$$;

create trigger universities_set_updated_at before update on public.universities
  for each row execute function private.set_updated_at();
create trigger colleges_set_updated_at before update on public.colleges
  for each row execute function private.set_updated_at();
create trigger academic_programs_set_updated_at before update on public.academic_programs
  for each row execute function private.set_updated_at();
create trigger academic_calendars_set_updated_at before update on public.academic_calendars
  for each row execute function private.set_updated_at();
create trigger academic_requirements_set_updated_at before update on public.academic_requirements
  for each row execute function private.set_updated_at();

alter table public.universities enable row level security;
alter table public.colleges enable row level security;
alter table public.academic_programs enable row level security;
alter table public.academic_calendars enable row level security;
alter table public.academic_requirements enable row level security;
alter table public.academic_blackout_periods enable row level security;
alter table public.institution_memberships enable row level security;

revoke all on public.universities, public.colleges, public.academic_programs,
  public.academic_calendars, public.academic_requirements, public.academic_blackout_periods,
  public.institution_memberships from anon, authenticated;
grant all on public.universities, public.colleges, public.academic_programs,
  public.academic_calendars, public.academic_requirements, public.academic_blackout_periods,
  public.institution_memberships to service_role;

grant select on public.universities, public.colleges, public.academic_programs,
  public.academic_calendars, public.academic_requirements, public.academic_blackout_periods
  to anon, authenticated;
grant delete on public.universities, public.colleges, public.academic_programs,
  public.academic_calendars, public.academic_requirements, public.academic_blackout_periods
  to authenticated;
grant insert (slug, name, district, state_code, is_active) on public.universities to authenticated;
grant insert (university_id, slug, name, district, state_code, is_active)
  on public.colleges to authenticated;
grant insert (college_id, slug, name, degree_type, is_active)
  on public.academic_programs to authenticated;
grant insert (college_id, academic_program_id, academic_year, semester, starts_on, ends_on_exclusive)
  on public.academic_calendars to authenticated;
grant insert (academic_program_id, academic_year, semester, required_internship_hours,
  internship_credit_required, approved_internship_categories)
  on public.academic_requirements to authenticated;
grant insert (academic_calendar_id, starts_on, ends_on_exclusive, reason_category, label)
  on public.academic_blackout_periods to authenticated;
grant update (name, district, is_active) on public.universities to authenticated;
grant update (name, district, is_active) on public.colleges to authenticated;
grant update (name, degree_type, is_active) on public.academic_programs to authenticated;
grant update (academic_year, semester, starts_on, ends_on_exclusive)
  on public.academic_calendars to authenticated;
grant update (academic_year, semester, required_internship_hours,
  internship_credit_required, approved_internship_categories)
  on public.academic_requirements to authenticated;
grant update (starts_on, ends_on_exclusive, reason_category, label)
  on public.academic_blackout_periods to authenticated;
grant select on public.institution_memberships to authenticated;

create policy institutions_read_active on public.universities for select to anon, authenticated
  using (is_active);
create policy colleges_read_active on public.colleges for select to anon, authenticated
  using (is_active);
create policy programs_read_active on public.academic_programs for select to anon, authenticated
  using (is_active);
create policy calendars_read on public.academic_calendars for select to anon, authenticated
  using (true);
create policy requirements_read on public.academic_requirements for select to anon, authenticated
  using (true);
create policy blackouts_read on public.academic_blackout_periods for select to anon, authenticated
  using (true);

create policy universities_admin_manage on public.universities for all to authenticated
  using (private.is_platform_admin() or private.is_institution_admin('university', id))
  with check (private.is_platform_admin() or private.is_institution_admin('university', id));
create policy colleges_admin_manage on public.colleges for all to authenticated
  using (private.is_platform_admin() or private.is_institution_admin('university', university_id)
    or private.is_institution_admin('college', id))
  with check (private.is_platform_admin() or private.is_institution_admin('university', university_id)
    or private.is_institution_admin('college', id));
create policy programs_admin_manage on public.academic_programs for all to authenticated
  using (private.is_platform_admin() or private.is_institution_admin('college', college_id))
  with check (private.is_platform_admin() or private.is_institution_admin('college', college_id));
create policy calendars_admin_manage on public.academic_calendars for all to authenticated
  using (private.is_platform_admin() or private.is_institution_admin('college', college_id))
  with check (private.is_platform_admin() or private.is_institution_admin('college', college_id));
create policy requirements_admin_manage on public.academic_requirements for all to authenticated
  using (private.is_platform_admin() or exists (
    select 1 from public.academic_programs as program
    where program.id = academic_program_id
      and private.is_institution_admin('college', program.college_id)
  ))
  with check (private.is_platform_admin() or exists (
    select 1 from public.academic_programs as program
    where program.id = academic_program_id
      and private.is_institution_admin('college', program.college_id)
  ));
create policy blackouts_admin_manage on public.academic_blackout_periods for all to authenticated
  using (private.is_platform_admin() or exists (
    select 1 from public.academic_calendars as calendar
    where calendar.id = academic_calendar_id
      and private.is_institution_admin('college', calendar.college_id)
  ))
  with check (private.is_platform_admin() or exists (
    select 1 from public.academic_calendars as calendar
    where calendar.id = academic_calendar_id
      and private.is_institution_admin('college', calendar.college_id)
  ));
create policy memberships_read_scoped on public.institution_memberships for select to authenticated
  using ((user_id = auth.uid() and private.is_active_user()) or private.is_platform_admin()
    or (institution_kind = 'college' and private.is_institution_admin('college', college_id))
    or (institution_kind = 'university' and private.is_institution_admin('university', university_id)));

revoke all on function private.is_institution_admin(public.institution_kind, uuid) from public, anon;
grant execute on function private.is_institution_admin(public.institution_kind, uuid)
  to authenticated, service_role;
