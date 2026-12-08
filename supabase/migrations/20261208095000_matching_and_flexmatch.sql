create type public.match_eligibility_status as enum ('eligible', 'ineligible');
create type public.flexmatch_proposal_status as enum (
  'pending_student', 'pending_employer', 'approved', 'rejected', 'expired', 'withdrawn'
);

create table public.match_results (
  id uuid primary key default gen_random_uuid(),
  student_profile_id uuid not null references public.student_profiles (profile_id) on delete restrict,
  internship_id uuid not null,
  internship_terms_version_id uuid not null,
  student_satisfaction_score numeric(5,4) not null
    check (student_satisfaction_score between 0 and 1),
  employer_suitability_score numeric(5,4) not null
    check (employer_suitability_score between 0 and 1),
  reciprocal_score numeric(5,4) not null check (reciprocal_score between 0 and 1),
  eligibility public.match_eligibility_status not null,
  failed_mandatory_constraints text[] not null default '{}',
  matched_skill_ids text[] not null default '{}',
  explanation_components jsonb not null default '{}'::jsonb
    check (jsonb_typeof(explanation_components) = 'object'),
  algorithm_version text not null check (length(btrim(algorithm_version)) between 1 and 80),
  input_fingerprint text not null check (length(input_fingerprint) between 16 and 256),
  calculated_at timestamptz not null default now(),
  is_current boolean not null default true,
  invalidated_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (internship_id, internship_terms_version_id)
    references public.internship_terms_versions (internship_id, id) on delete restrict,
  check ((is_current and invalidated_at is null) or (not is_current and invalidated_at is not null)),
  unique (student_profile_id, internship_id, internship_terms_version_id, input_fingerprint)
);

create table public.flexmatch_proposals (
  id uuid primary key default gen_random_uuid(),
  match_result_id uuid not null references public.match_results (id) on delete restrict,
  student_profile_id uuid not null references public.student_profiles (profile_id) on delete restrict,
  internship_id uuid not null,
  internship_terms_version_id uuid not null,
  proposed_start_date date not null,
  proposed_end_date_exclusive date not null,
  proposed_duration_weeks smallint not null check (proposed_duration_weeks between 1 and 104),
  proposed_weekly_hours smallint not null check (proposed_weekly_hours between 1 and 168),
  proposed_total_hours integer not null check (proposed_total_hours > 0 and proposed_total_hours <= 20000),
  mismatch_explanation text not null check (length(btrim(mismatch_explanation)) between 1 and 2000),
  student_approved_at timestamptz,
  employer_approved_at timestamptz,
  status public.flexmatch_proposal_status not null default 'pending_student',
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (internship_id, internship_terms_version_id)
    references public.internship_terms_versions (internship_id, id) on delete restrict,
  check (proposed_end_date_exclusive > proposed_start_date),
  check (proposed_end_date_exclusive = proposed_start_date + proposed_duration_weeks * 7),
  check (proposed_total_hours = proposed_duration_weeks * proposed_weekly_hours),
  check ((status = 'approved') = (student_approved_at is not null and employer_approved_at is not null))
);

create function private.invalidate_student_matches()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  target_student_id uuid;
begin
  if tg_table_name = 'student_profiles' then
    target_student_id := case when tg_op = 'DELETE' then old.profile_id else new.profile_id end;
  else
    target_student_id := case when tg_op = 'DELETE'
      then old.student_profile_id else new.student_profile_id end;
  end if;
  update public.match_results
  set is_current = false, invalidated_at = now()
  where student_profile_id = target_student_id and is_current;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

create function private.invalidate_internship_matches()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  target_internship_id uuid;
begin
  if tg_table_name = 'internships' then
    target_internship_id := case when tg_op = 'DELETE' then old.id else new.id end;
  else
    target_internship_id := case when tg_op = 'DELETE'
      then old.internship_id else new.internship_id end;
  end if;
  update public.match_results
  set is_current = false, invalidated_at = now()
  where internship_id = target_internship_id and is_current;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

create function private.invalidate_employer_matches()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if new.verification_status is distinct from old.verification_status then
    update public.match_results as result
    set is_current = false, invalidated_at = now()
    from public.internships as internship
    where internship.id = result.internship_id
      and internship.employer_profile_id = new.id and result.is_current;
  end if;
  return new;
end;
$$;

create trigger match_results_invalidate_student_profile
  after insert or update or delete on public.student_profiles
  for each row execute function private.invalidate_student_matches();
create trigger match_results_invalidate_availability
  after insert or update or delete on public.student_availability
  for each row execute function private.invalidate_student_matches();
create trigger match_results_invalidate_blackouts
  after insert or update or delete on public.student_blackout_dates
  for each row execute function private.invalidate_student_matches();
create trigger match_results_invalidate_preferences
  after insert or update or delete on public.student_preferences
  for each row execute function private.invalidate_student_matches();
create trigger match_results_invalidate_interests
  after insert or update or delete on public.student_interests
  for each row execute function private.invalidate_student_matches();
create trigger match_results_invalidate_skills
  after insert or update or delete on public.student_skills
  for each row execute function private.invalidate_student_matches();
create trigger match_results_invalidate_evidence
  after insert or update or delete on public.skill_evidence
  for each row execute function private.invalidate_student_matches();
create trigger match_results_invalidate_terms
  after insert on public.internship_terms_versions
  for each row execute function private.invalidate_internship_matches();
create trigger match_results_invalidate_publication
  after update of status on public.internships
  for each row when (new.status is distinct from old.status)
  execute function private.invalidate_internship_matches();
create trigger match_results_invalidate_employer_verification
  after update of verification_status on public.employer_profiles
  for each row execute function private.invalidate_employer_matches();
create trigger flexmatch_set_updated_at before update on public.flexmatch_proposals
  for each row execute function private.set_updated_at();

create index match_results_student_current_idx
  on public.match_results (student_profile_id, reciprocal_score desc)
  where is_current and eligibility = 'eligible';
create index match_results_internship_current_idx
  on public.match_results (internship_id, reciprocal_score desc)
  where is_current and eligibility = 'eligible';
create index flexmatch_party_status_idx
  on public.flexmatch_proposals (student_profile_id, status, expires_at);
create index flexmatch_internship_status_idx
  on public.flexmatch_proposals (internship_id, status, expires_at);

alter table public.match_results enable row level security;
alter table public.flexmatch_proposals enable row level security;
revoke all on public.match_results, public.flexmatch_proposals from anon, authenticated;
grant all on public.match_results, public.flexmatch_proposals to service_role;
grant select on public.match_results, public.flexmatch_proposals to authenticated;

create policy match_results_read_self_or_admin on public.match_results for select to authenticated
  using ((student_profile_id = auth.uid() and private.is_active_user()) or private.is_platform_admin());
create policy flexmatch_read_parties on public.flexmatch_proposals for select to authenticated
  using ((student_profile_id = auth.uid() and private.is_active_user()) or private.is_platform_admin()
    or private.is_employer_member((
      select employer_profile_id from public.internships where id = internship_id
    )));

revoke all on function private.invalidate_student_matches() from public, anon, authenticated;
revoke all on function private.invalidate_internship_matches() from public, anon, authenticated;
revoke all on function private.invalidate_employer_matches() from public, anon, authenticated;
