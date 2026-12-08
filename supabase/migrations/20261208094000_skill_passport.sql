create type public.declared_skill_level as enum ('beginner', 'intermediate', 'advanced');
create type public.evidence_level as enum ('declared', 'demonstrated', 'human_reviewed');
create type public.evidence_review_status as enum ('pending_review', 'accepted', 'rejected');
create type public.assessment_task_status as enum ('draft', 'approved', 'retired');

create table public.skill_categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (length(btrim(name)) between 2 and 100),
  description text check (description is null or length(description) <= 500),
  created_at timestamptz not null default now()
);

create table public.skills (
  id text primary key check (id ~ '^[a-z0-9]+([._-][a-z0-9]+)*$'),
  category_id uuid not null references public.skill_categories (id) on delete restrict,
  name text not null check (length(btrim(name)) between 2 and 120),
  description text check (description is null or length(description) <= 1000),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.skill_aliases (
  id uuid primary key default gen_random_uuid(),
  skill_id text not null references public.skills (id) on delete restrict,
  alias_text text not null check (length(btrim(alias_text)) between 1 and 160),
  language_code text not null check (language_code in ('en', 'hi', 'hi-Latn')),
  created_at timestamptz not null default now(),
  unique (skill_id, alias_text, language_code)
);
create unique index skill_aliases_language_normalized_idx
  on public.skill_aliases (language_code, lower(alias_text));

create table public.student_skills (
  student_profile_id uuid not null references public.student_profiles (profile_id) on delete restrict,
  skill_id text not null references public.skills (id) on delete restrict,
  declared_level public.declared_skill_level not null default 'beginner',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (student_profile_id, skill_id)
);

create table public.assessment_tasks (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.skill_categories (id) on delete restrict,
  status public.assessment_task_status not null default 'draft',
  current_version_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, current_version_id)
);

create table public.assessment_task_versions (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.assessment_tasks (id) on delete restrict,
  version_number integer not null check (version_number > 0),
  difficulty smallint not null check (difficulty between 1 and 5),
  scenario text not null check (length(btrim(scenario)) between 20 and 8000),
  rubric jsonb not null check (jsonb_typeof(rubric) = 'object'),
  rubric_version text not null check (length(btrim(rubric_version)) between 1 and 80),
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  unique (task_id, version_number),
  unique (task_id, id)
);

alter table public.assessment_tasks
  add constraint assessment_tasks_current_version_fk
  foreign key (id, current_version_id)
  references public.assessment_task_versions (task_id, id)
  on delete restrict deferrable initially deferred;

create table public.assessment_task_capabilities (
  task_version_id uuid not null references public.assessment_task_versions (id) on delete restrict,
  skill_id text not null references public.skills (id) on delete restrict,
  criterion_id text not null check (criterion_id ~ '^[a-z0-9]+([._-][a-z0-9]+)*$'),
  weight numeric(5,4) not null check (weight > 0 and weight <= 1),
  primary key (task_version_id, skill_id, criterion_id)
);

create table public.assessment_submissions (
  id uuid primary key default gen_random_uuid(),
  student_profile_id uuid not null references public.student_profiles (profile_id) on delete restrict,
  task_version_id uuid not null references public.assessment_task_versions (id) on delete restrict,
  answer_text text not null check (length(btrim(answer_text)) between 1 and 30000),
  submitted_at timestamptz not null default now(),
  unique (id, student_profile_id)
);

create table public.skill_evidence (
  id uuid primary key default gen_random_uuid(),
  student_profile_id uuid not null references public.student_profiles (profile_id) on delete restrict,
  skill_id text not null references public.skills (id) on delete restrict,
  submission_id uuid references public.assessment_submissions (id) on delete restrict,
  evidence_level public.evidence_level not null check (evidence_level <> 'declared'),
  review_status public.evidence_review_status not null default 'pending_review',
  score numeric(5,4) check (score is null or score between 0 and 1),
  confidence numeric(5,4) check (confidence is null or confidence between 0 and 1),
  evidence_excerpts text[] not null default '{}',
  rubric_version text,
  assessor_model_version text,
  reviewer_profile_id uuid references public.profiles (id) on delete restrict,
  assessed_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  check ((review_status = 'accepted') = (score is not null and assessed_at is not null)),
  check ((evidence_level = 'human_reviewed') = (reviewer_profile_id is not null)),
  unique (submission_id, skill_id),
  unique (id, student_profile_id)
);

create table public.internship_skill_requirements (
  internship_terms_version_id uuid not null
    references public.internship_terms_versions (id) on delete restrict,
  skill_id text not null references public.skills (id) on delete restrict,
  is_required boolean not null default false,
  is_trainable boolean not null default false,
  weight numeric(5,4) not null default 1 check (weight > 0 and weight <= 1),
  created_at timestamptz not null default now(),
  primary key (internship_terms_version_id, skill_id)
);

create function private.reject_row_mutation()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  raise exception '% rows are immutable', tg_table_name;
end;
$$;

create trigger student_skills_set_updated_at before update on public.student_skills
  for each row execute function private.set_updated_at();
create trigger assessment_tasks_set_updated_at before update on public.assessment_tasks
  for each row execute function private.set_updated_at();
create trigger task_versions_immutable before update or delete on public.assessment_task_versions
  for each row execute function private.reject_row_mutation();
create trigger assessment_submissions_immutable before update or delete on public.assessment_submissions
  for each row execute function private.reject_row_mutation();

create index skills_category_idx on public.skills (category_id, id) where is_active;
create index student_skills_skill_idx on public.student_skills (skill_id, student_profile_id);
create index task_capabilities_skill_idx on public.assessment_task_capabilities (skill_id, task_version_id);
create index submissions_student_time_idx
  on public.assessment_submissions (student_profile_id, submitted_at desc);
create index skill_evidence_student_skill_idx
  on public.skill_evidence (student_profile_id, skill_id, assessed_at desc);
create index internship_skill_requirements_skill_idx
  on public.internship_skill_requirements (skill_id, internship_terms_version_id);

alter table public.skill_categories enable row level security;
alter table public.skills enable row level security;
alter table public.skill_aliases enable row level security;
alter table public.student_skills enable row level security;
alter table public.assessment_tasks enable row level security;
alter table public.assessment_task_versions enable row level security;
alter table public.assessment_task_capabilities enable row level security;
alter table public.assessment_submissions enable row level security;
alter table public.skill_evidence enable row level security;
alter table public.internship_skill_requirements enable row level security;

revoke all on public.skill_categories, public.skills, public.skill_aliases, public.student_skills,
  public.assessment_tasks, public.assessment_task_versions, public.assessment_task_capabilities,
  public.assessment_submissions, public.skill_evidence, public.internship_skill_requirements
  from anon, authenticated;
grant all on public.skill_categories, public.skills, public.skill_aliases, public.student_skills,
  public.assessment_tasks, public.assessment_task_versions, public.assessment_task_capabilities,
  public.assessment_submissions, public.skill_evidence, public.internship_skill_requirements
  to service_role;

grant select on public.skill_categories, public.skills, public.skill_aliases to anon, authenticated;
grant select, insert, update, delete on public.student_skills to authenticated;
grant select on public.assessment_tasks, public.assessment_task_versions,
  public.assessment_task_capabilities, public.assessment_submissions, public.skill_evidence
  to authenticated;
grant insert (student_profile_id, task_version_id, answer_text)
  on public.assessment_submissions to authenticated;
grant select, insert, delete on public.internship_skill_requirements to authenticated;

create policy taxonomy_read on public.skill_categories for select to anon, authenticated using (true);
create policy skills_read_active on public.skills for select to anon, authenticated using (is_active);
create policy aliases_read on public.skill_aliases for select to anon, authenticated using (true);

create policy student_skills_manage_self on public.student_skills for all to authenticated
  using (student_profile_id = auth.uid() and private.current_role() = 'student'::public.user_role)
  with check (student_profile_id = auth.uid() and private.current_role() = 'student'::public.user_role);

create policy approved_tasks_read on public.assessment_tasks for select to authenticated
  using (status = 'approved' or private.is_platform_admin());
create policy approved_task_versions_read on public.assessment_task_versions for select to authenticated
  using (exists (
    select 1 from public.assessment_tasks as task
    where task.id = task_id and task.status = 'approved'
      and task.current_version_id = id
  ) or private.is_platform_admin());
create policy task_capabilities_read on public.assessment_task_capabilities for select to authenticated
  using (exists (
    select 1 from public.assessment_tasks as task
    join public.assessment_task_versions as version on version.id = task.current_version_id
    where task.status = 'approved' and version.id = task_version_id
  ) or private.is_platform_admin());
create policy submissions_read_self on public.assessment_submissions for select to authenticated
  using ((student_profile_id = auth.uid() and private.is_active_user()) or private.is_platform_admin());
create policy submissions_insert_self on public.assessment_submissions for insert to authenticated
  with check (student_profile_id = auth.uid()
    and private.current_role() = 'student'::public.user_role
    and exists (
      select 1 from public.assessment_tasks as task
      where task.current_version_id = task_version_id and task.status = 'approved'
    ));
create policy evidence_read_self_or_admin on public.skill_evidence for select to authenticated
  using ((student_profile_id = auth.uid() and private.is_active_user()) or private.is_platform_admin());

create policy internship_skill_requirements_read on public.internship_skill_requirements for select to anon, authenticated
  using (exists (
    select 1 from public.internship_terms_versions as terms
    join public.internships as internship on internship.id = terms.internship_id
    where terms.id = internship_terms_version_id and internship.status = 'published'
  ) or private.is_platform_admin());
create policy internship_skill_requirements_manage_draft on public.internship_skill_requirements for insert to authenticated
  with check (exists (
    select 1 from public.internship_terms_versions as terms
    join public.internships as internship on internship.id = terms.internship_id
    where terms.id = internship_terms_version_id and internship.status = 'draft'
      and private.is_employer_member(internship.employer_profile_id)
  ));
create policy internship_skill_requirements_delete_draft on public.internship_skill_requirements for delete to authenticated
  using (exists (
    select 1 from public.internship_terms_versions as terms
    join public.internships as internship on internship.id = terms.internship_id
    where terms.id = internship_terms_version_id and internship.status = 'draft'
      and private.is_employer_member(internship.employer_profile_id)
  ));

revoke all on function private.reject_row_mutation() from public, anon, authenticated;
