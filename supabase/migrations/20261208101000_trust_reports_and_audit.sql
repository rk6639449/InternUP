create type public.internship_flag_status as enum ('open', 'under_review', 'resolved', 'dismissed');
create type public.user_report_status as enum ('open', 'under_review', 'resolved', 'dismissed');

create table public.internship_flags (
  id uuid primary key default gen_random_uuid(),
  internship_id uuid not null references public.internships (id) on delete restrict,
  reason_code text not null check (reason_code in (
    'student_fee', 'unclear_ppo', 'misleading_terms', 'unsafe_work', 'other'
  )),
  severity smallint not null default 2 check (severity between 1 and 5),
  source text not null check (source in ('automated_rule', 'student_report', 'admin_review')),
  status public.internship_flag_status not null default 'open',
  safe_evidence jsonb not null default '{}'::jsonb
    check (jsonb_typeof(safe_evidence) = 'object'),
  resolution_note text check (resolution_note is null or length(resolution_note) <= 2000),
  resolved_by uuid references public.profiles (id) on delete restrict,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((status in ('resolved', 'dismissed')) = (resolved_by is not null and resolved_at is not null))
);

create table public.user_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_profile_id uuid not null references public.profiles (id) on delete restrict,
  reported_profile_id uuid references public.profiles (id) on delete restrict,
  internship_id uuid references public.internships (id) on delete restrict,
  category text not null check (category in (
    'fee_request', 'unsafe_conditions', 'misleading_terms', 'harassment', 'impersonation', 'other'
  )),
  description text not null check (length(btrim(description)) between 10 and 5000),
  status public.user_report_status not null default 'open',
  reviewed_by uuid references public.profiles (id) on delete restrict,
  resolution_note text check (resolution_note is null or length(resolution_note) <= 2000),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  check (reported_profile_id is not null or internship_id is not null),
  check ((status in ('resolved', 'dismissed')) = (reviewed_by is not null and reviewed_at is not null))
);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_profile_id uuid references public.profiles (id) on delete restrict,
  action text not null check (action ~ '^[a-z][a-z0-9_.-]{1,99}$'),
  entity_type text not null check (entity_type ~ '^[a-z][a-z0-9_.-]{1,99}$'),
  entity_id uuid,
  request_id uuid,
  safe_metadata jsonb not null default '{}'::jsonb
    check (jsonb_typeof(safe_metadata) = 'object'),
  created_at timestamptz not null default now()
);

create index internship_flags_review_queue_idx
  on public.internship_flags (status, severity desc, created_at);
create index user_reports_review_queue_idx on public.user_reports (status, created_at);
create index user_reports_reporter_idx on public.user_reports (reporter_profile_id, created_at desc);
create index user_reports_target_profile_idx
  on public.user_reports (reported_profile_id, created_at desc) where reported_profile_id is not null;
create index audit_logs_entity_idx on public.audit_logs (entity_type, entity_id, created_at desc);
create index audit_logs_actor_idx on public.audit_logs (actor_profile_id, created_at desc);

create trigger audit_logs_immutable before update or delete on public.audit_logs
  for each row execute function private.reject_row_mutation();
create trigger internship_flags_set_updated_at before update on public.internship_flags
  for each row execute function private.set_updated_at();

alter table public.internship_flags enable row level security;
alter table public.user_reports enable row level security;
alter table public.audit_logs enable row level security;
revoke all on public.internship_flags, public.user_reports, public.audit_logs from anon, authenticated;
grant all on public.internship_flags, public.user_reports, public.audit_logs to service_role;
grant usage, select on sequence public.audit_logs_id_seq to service_role;
grant select on public.internship_flags, public.user_reports, public.audit_logs to authenticated;
grant insert (reporter_profile_id, reported_profile_id, internship_id, category, description)
  on public.user_reports to authenticated;

create policy internship_flags_admin_read on public.internship_flags for select to authenticated
  using (private.is_platform_admin());
create policy user_reports_read_reporter_or_admin on public.user_reports for select to authenticated
  using ((reporter_profile_id = auth.uid() and private.is_active_user()) or private.is_platform_admin());
create policy user_reports_create_self on public.user_reports for insert to authenticated
  with check (reporter_profile_id = auth.uid() and private.is_active_user()
    and status = 'open' and reviewed_by is null and reviewed_at is null);
create policy audit_logs_admin_read on public.audit_logs for select to authenticated
  using (private.is_platform_admin());

comment on table public.audit_logs is
  'Append-only security audit events. Do not store credentials, raw submissions, or unnecessary personal data.';
comment on table public.student_private_contacts is
  'Contact details are readable only by the student, or a matched employer after explicit active consent.';
comment on table public.match_results is
  'Cached deterministic scores are invalidated when student inputs, employer verification, terms, or publication state changes.';
comment on table public.internship_commitments is
  'Offer acceptance must insert a commitment transactionally after locking internship capacity and rechecking terms, consent, and schedule.';
