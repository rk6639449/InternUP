create type public.work_mode as enum ('remote', 'hybrid', 'onsite');
create type public.ppo_preference as enum ('required', 'preferred', 'indifferent');
create type public.employer_type as enum ('company', 'startup', 'msme', 'nonprofit', 'public_sector');
create type public.employer_verification_status as enum (
  'pending', 'under_review', 'verified', 'rejected', 'suspended'
);
create type public.enrollment_verification_status as enum (
  'unverified', 'pending', 'verified', 'rejected'
);

create table public.student_profiles (
  profile_id uuid primary key references public.profiles (id) on delete restrict,
  university_id uuid references public.universities (id) on delete restrict,
  college_id uuid,
  academic_program_id uuid,
  academic_year smallint not null check (academic_year between 2 and 8),
  semester smallint check (semester is null or semester between 1 and 16),
  home_district text check (home_district is null or length(home_district) <= 100),
  enrollment_status public.enrollment_verification_status not null default 'unverified',
  enrollment_verified_at timestamptz,
  visibility_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (college_id, university_id)
    references public.colleges (id, university_id) on delete restrict,
  foreign key (academic_program_id, college_id)
    references public.academic_programs (id, college_id) on delete restrict,
  check (college_id is null or university_id is not null),
  check ((enrollment_status = 'verified') = (enrollment_verified_at is not null))
);

create table public.student_private_contacts (
  student_profile_id uuid primary key references public.student_profiles (profile_id) on delete restrict,
  contact_email text check (contact_email is null or length(contact_email) <= 320),
  phone_e164 text check (phone_e164 is null or phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  updated_at timestamptz not null default now(),
  check (contact_email is not null or phone_e164 is not null)
);

create table public.student_availability (
  id uuid primary key default gen_random_uuid(),
  student_profile_id uuid not null references public.student_profiles (profile_id) on delete restrict,
  starts_on date not null,
  ends_on_exclusive date not null,
  max_weekly_hours smallint not null check (max_weekly_hours between 1 and 168),
  preferred_weekly_hours smallint
    check (preferred_weekly_hours is null or preferred_weekly_hours between 1 and 168),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_on_exclusive > starts_on),
  check (preferred_weekly_hours is null or preferred_weekly_hours <= max_weekly_hours),
  unique (student_profile_id, starts_on, ends_on_exclusive)
);

create table public.student_blackout_dates (
  id uuid primary key default gen_random_uuid(),
  student_profile_id uuid not null references public.student_profiles (profile_id) on delete restrict,
  starts_on date not null,
  ends_on_exclusive date not null,
  reason_category text not null default 'exams'
    check (reason_category in ('exams', 'academic', 'personal')),
  created_at timestamptz not null default now(),
  check (ends_on_exclusive > starts_on)
);

create table public.student_preferences (
  student_profile_id uuid primary key references public.student_profiles (profile_id) on delete restrict,
  preferred_work_modes public.work_mode[] not null default '{}',
  acceptable_work_modes public.work_mode[] not null default '{}',
  preferred_districts text[] not null default '{}',
  minimum_stipend_paise bigint check (minimum_stipend_paise is null
    or minimum_stipend_paise between 0 and 9007199254740991),
  target_stipend_paise bigint check (target_stipend_paise is null
    or target_stipend_paise between 0 and 9007199254740991),
  stipend_basis text check (stipend_basis is null or stipend_basis in ('month', 'total', 'hour')),
  ppo_preference public.ppo_preference not null default 'indifferent',
  preferred_duration_weeks smallint
    check (preferred_duration_weeks is null or preferred_duration_weeks between 1 and 104),
  preferred_weekly_hours smallint
    check (preferred_weekly_hours is null or preferred_weekly_hours between 1 and 168),
  maximum_weekly_hours smallint not null default 40
    check (maximum_weekly_hours between 1 and 168),
  required_academic_hours integer not null default 0
    check (required_academic_hours between 0 and 2000),
  non_negotiable_requirements jsonb not null default '{}'::jsonb
    check (jsonb_typeof(non_negotiable_requirements) = 'object'),
  updated_at timestamptz not null default now(),
  check (target_stipend_paise is null or minimum_stipend_paise is null
    or target_stipend_paise >= minimum_stipend_paise)
);

create table public.student_interests (
  id uuid primary key default gen_random_uuid(),
  student_profile_id uuid not null references public.student_profiles (profile_id) on delete restrict,
  interest_key text not null check (interest_key ~ '^[a-z0-9]+([._-][a-z0-9]+)*$'),
  priority smallint not null default 1 check (priority between 1 and 10),
  created_at timestamptz not null default now(),
  unique (student_profile_id, interest_key)
);

create table public.employer_profiles (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  organization_name text not null check (length(btrim(organization_name)) between 2 and 200),
  organization_type public.employer_type not null,
  industry text not null check (length(btrim(industry)) between 2 and 100),
  description text check (description is null or length(description) <= 5000),
  district text check (district is null or length(district) <= 100),
  city text check (city is null or length(city) <= 100),
  state_code text not null default 'UP' check (state_code = 'UP'),
  website_url text check (website_url is null or website_url ~ '^https?://'),
  verification_status public.employer_verification_status not null default 'pending',
  verification_reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.employer_memberships (
  id uuid primary key default gen_random_uuid(),
  employer_profile_id uuid not null references public.employer_profiles (id) on delete restrict,
  user_id uuid not null references public.profiles (id) on delete restrict,
  membership_role text not null check (membership_role in ('owner', 'recruiter')),
  is_active boolean not null default true,
  granted_by uuid references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (employer_profile_id, user_id)
);

create table public.employer_verifications (
  id uuid primary key default gen_random_uuid(),
  employer_profile_id uuid not null references public.employer_profiles (id) on delete restrict,
  submitted_by uuid not null references public.profiles (id) on delete restrict,
  gstin text check (gstin is null or gstin ~ '^[0-9A-Z]{15}$'),
  udyam_registration text check (udyam_registration is null or length(udyam_registration) <= 32),
  submitted_status public.employer_verification_status not null default 'pending'
    check (submitted_status = 'pending'),
  evidence_references text[] not null default '{}',
  reviewer_profile_id uuid references public.profiles (id) on delete restrict,
  review_status public.employer_verification_status not null default 'pending',
  review_reason text check (review_reason is null or length(review_reason) <= 1000),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  check ((review_status = 'under_review') = (reviewer_profile_id is not null
    and reviewed_at is null)),
  check ((review_status in ('verified', 'rejected', 'suspended')) = (reviewed_at is not null))
);

create index student_profiles_college_idx on public.student_profiles (college_id, academic_year);
create index student_availability_window_idx
  on public.student_availability (student_profile_id, starts_on, ends_on_exclusive);
create index student_interests_key_idx on public.student_interests (interest_key);
create index employer_memberships_user_idx
  on public.employer_memberships (user_id, employer_profile_id) where is_active;
create index employer_verifications_owner_idx
  on public.employer_verifications (employer_profile_id, created_at desc);

create function private.is_employer_member(target_employer_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, auth
as $$
  select private.current_role() = 'employer'::public.user_role
    and exists (
      select 1 from public.employer_memberships as membership
      where membership.employer_profile_id = target_employer_id
        and membership.user_id = auth.uid()
        and membership.is_active
    )
$$;

create trigger student_profiles_set_updated_at before update on public.student_profiles
  for each row execute function private.set_updated_at();
create trigger student_availability_set_updated_at before update on public.student_availability
  for each row execute function private.set_updated_at();
create trigger student_preferences_set_updated_at before update on public.student_preferences
  for each row execute function private.set_updated_at();
create trigger student_contacts_set_updated_at before update on public.student_private_contacts
  for each row execute function private.set_updated_at();
create trigger employer_profiles_set_updated_at before update on public.employer_profiles
  for each row execute function private.set_updated_at();

alter table public.student_profiles enable row level security;
alter table public.student_private_contacts enable row level security;
alter table public.student_availability enable row level security;
alter table public.student_blackout_dates enable row level security;
alter table public.student_preferences enable row level security;
alter table public.student_interests enable row level security;
alter table public.employer_profiles enable row level security;
alter table public.employer_memberships enable row level security;
alter table public.employer_verifications enable row level security;

revoke all on public.student_profiles, public.student_private_contacts, public.student_availability,
  public.student_blackout_dates, public.student_preferences, public.student_interests,
  public.employer_profiles, public.employer_memberships, public.employer_verifications
  from anon, authenticated;
grant all on public.student_profiles, public.student_private_contacts, public.student_availability,
  public.student_blackout_dates, public.student_preferences, public.student_interests,
  public.employer_profiles, public.employer_memberships, public.employer_verifications
  to service_role;

grant select on public.student_profiles, public.student_availability,
  public.student_blackout_dates, public.student_preferences, public.student_interests
  to authenticated;
grant insert (profile_id, university_id, college_id, academic_program_id, academic_year, semester, home_district)
  on public.student_profiles to authenticated;
grant update (university_id, college_id, academic_program_id, academic_year, semester,
  home_district, visibility_enabled) on public.student_profiles to authenticated;
grant insert, update, delete on public.student_availability, public.student_blackout_dates,
  public.student_interests to authenticated;
grant insert, update on public.student_preferences to authenticated;
grant select, insert on public.student_private_contacts to authenticated;
grant update (contact_email, phone_e164) on public.student_private_contacts to authenticated;

grant select on public.employer_profiles to anon, authenticated;
grant update (organization_name, organization_type, industry, description, district, city,
  website_url) on public.employer_profiles to authenticated;
grant select on public.employer_memberships, public.employer_verifications to authenticated;
grant insert (employer_profile_id, submitted_by, gstin, udyam_registration, evidence_references)
  on public.employer_verifications to authenticated;

create policy students_read_self_or_scoped_admin on public.student_profiles for select to authenticated
  using ((profile_id = auth.uid() and private.is_active_user()) or private.is_platform_admin()
    or (college_id is not null and private.is_institution_admin('college', college_id))
    or (college_id is null and university_id is not null
      and private.is_institution_admin('university', university_id)));
create policy students_insert_self on public.student_profiles for insert to authenticated
  with check (profile_id = auth.uid() and private.current_role() = 'student'::public.user_role);
create policy students_update_self on public.student_profiles for update to authenticated
  using (profile_id = auth.uid() and private.current_role() = 'student'::public.user_role)
  with check (profile_id = auth.uid() and private.current_role() = 'student'::public.user_role);

create policy student_contact_read_self on public.student_private_contacts for select to authenticated
  using (student_profile_id = auth.uid() and private.is_active_user());
create policy student_contact_insert_self on public.student_private_contacts for insert to authenticated
  with check (student_profile_id = auth.uid() and private.current_role() = 'student'::public.user_role);
create policy student_contact_update_self on public.student_private_contacts for update to authenticated
  using (student_profile_id = auth.uid() and private.current_role() = 'student'::public.user_role)
  with check (student_profile_id = auth.uid() and private.current_role() = 'student'::public.user_role);

create policy student_availability_manage_self on public.student_availability for all to authenticated
  using (student_profile_id = auth.uid() and private.current_role() = 'student'::public.user_role)
  with check (student_profile_id = auth.uid() and private.current_role() = 'student'::public.user_role);
create policy student_blackouts_manage_self on public.student_blackout_dates for all to authenticated
  using (student_profile_id = auth.uid() and private.current_role() = 'student'::public.user_role)
  with check (student_profile_id = auth.uid() and private.current_role() = 'student'::public.user_role);
create policy student_preferences_manage_self on public.student_preferences for all to authenticated
  using (student_profile_id = auth.uid() and private.current_role() = 'student'::public.user_role)
  with check (student_profile_id = auth.uid() and private.current_role() = 'student'::public.user_role);
create policy student_interests_manage_self on public.student_interests for all to authenticated
  using (student_profile_id = auth.uid() and private.current_role() = 'student'::public.user_role)
  with check (student_profile_id = auth.uid() and private.current_role() = 'student'::public.user_role);

create policy employer_profiles_read_verified_or_member on public.employer_profiles for select to anon, authenticated
  using (verification_status = 'verified'
    or private.is_employer_member(id) or private.is_platform_admin());
create policy employer_profiles_update_member on public.employer_profiles for update to authenticated
  using (private.is_employer_member(id)) with check (private.is_employer_member(id));
create policy employer_memberships_read_scoped on public.employer_memberships for select to authenticated
  using ((user_id = auth.uid() and private.is_active_user())
    or private.is_platform_admin() or private.is_employer_member(employer_profile_id));
create policy employer_verifications_read_scoped on public.employer_verifications for select to authenticated
  using (private.is_platform_admin() or private.is_employer_member(employer_profile_id));
create policy employer_verifications_submit on public.employer_verifications for insert to authenticated
  with check (submitted_by = auth.uid() and private.is_employer_member(employer_profile_id)
    and submitted_status = 'pending' and review_status = 'pending'
    and reviewer_profile_id is null and reviewed_at is null);

revoke all on function private.is_employer_member(uuid) from public, anon;
grant execute on function private.is_employer_member(uuid) to anon, authenticated, service_role;
