create type public.shortlist_entry_status as enum ('considering', 'invited', 'archived');
create type public.internship_offer_status as enum (
  'pending', 'accepted', 'rejected', 'expired', 'withdrawn'
);
create type public.internship_commitment_status as enum ('active', 'completed', 'cancelled', 'disputed');

create table public.match_interests (
  id uuid primary key default gen_random_uuid(),
  student_profile_id uuid not null references public.student_profiles (profile_id) on delete restrict,
  internship_id uuid not null references public.internships (id) on delete restrict,
  internship_terms_version_id uuid not null,
  student_interested_at timestamptz,
  employer_interested_at timestamptz,
  contact_share_consented_at timestamptz,
  contact_share_revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (internship_id, internship_terms_version_id)
    references public.internship_terms_versions (internship_id, id) on delete restrict,
  check (contact_share_consented_at is null or
    (student_interested_at is not null and employer_interested_at is not null)),
  check (contact_share_revoked_at is null or contact_share_consented_at is not null),
  unique (student_profile_id, internship_id)
);

create table public.shortlist_entries (
  id uuid primary key default gen_random_uuid(),
  internship_id uuid not null references public.internships (id) on delete restrict,
  student_profile_id uuid not null references public.student_profiles (profile_id) on delete restrict,
  match_result_id uuid references public.match_results (id) on delete restrict,
  pseudonymous_code text not null check (pseudonymous_code ~ '^S[0-9]{3,6}$'),
  position smallint not null check (position > 0),
  status public.shortlist_entry_status not null default 'considering',
  exposed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (internship_id, student_profile_id),
  unique (internship_id, pseudonymous_code),
  unique (internship_id, position)
);

create table public.internship_offers (
  id uuid primary key default gen_random_uuid(),
  student_profile_id uuid not null references public.student_profiles (profile_id) on delete restrict,
  internship_id uuid not null references public.internships (id) on delete restrict,
  internship_terms_version_id uuid not null,
  terms_snapshot jsonb not null check (jsonb_typeof(terms_snapshot) = 'object'),
  offered_start_date date not null,
  offered_end_date_exclusive date not null,
  offered_weekly_hours smallint not null check (offered_weekly_hours between 1 and 168),
  offered_total_hours integer not null check (offered_total_hours > 0 and offered_total_hours <= 20000),
  offered_stipend_paise bigint not null
    check (offered_stipend_paise between 0 and 9007199254740991),
  status public.internship_offer_status not null default 'pending',
  idempotency_key uuid not null unique,
  expires_at timestamptz not null,
  accepted_at timestamptz,
  created_by uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  foreign key (internship_id, internship_terms_version_id)
    references public.internship_terms_versions (internship_id, id) on delete restrict,
  check (offered_end_date_exclusive > offered_start_date),
  check ((status = 'accepted') = (accepted_at is not null)),
  check (offered_total_hours <= offered_weekly_hours
    * ((offered_end_date_exclusive - offered_start_date + 6) / 7))
);

create table public.offer_events (
  id uuid primary key default gen_random_uuid(),
  internship_offer_id uuid not null references public.internship_offers (id) on delete restrict,
  actor_profile_id uuid references public.profiles (id) on delete restrict,
  event_type text not null check (event_type in (
    'created', 'accepted', 'rejected', 'expired', 'withdrawn', 'terms_changed'
  )),
  safe_metadata jsonb not null default '{}'::jsonb
    check (jsonb_typeof(safe_metadata) = 'object'),
  created_at timestamptz not null default now()
);

create table public.internship_commitments (
  id uuid primary key default gen_random_uuid(),
  internship_offer_id uuid not null unique references public.internship_offers (id) on delete restrict,
  student_profile_id uuid not null references public.student_profiles (profile_id) on delete restrict,
  internship_id uuid not null references public.internships (id) on delete restrict,
  internship_terms_version_id uuid not null,
  starts_on date not null,
  ends_on_exclusive date not null,
  weekly_hours smallint not null check (weekly_hours between 1 and 168),
  total_hours integer not null check (total_hours > 0 and total_hours <= 20000),
  status public.internship_commitment_status not null default 'active',
  created_at timestamptz not null default now(),
  foreign key (internship_id, internship_terms_version_id)
    references public.internship_terms_versions (internship_id, id) on delete restrict,
  check (ends_on_exclusive > starts_on),
  check (total_hours <= 168 * ((ends_on_exclusive - starts_on) / 7 + 1))
);
create unique index one_active_commitment_per_student_opening_idx
  on public.internship_commitments (student_profile_id, internship_id)
  where status = 'active';

create table public.student_evidence_shares (
  id uuid primary key default gen_random_uuid(),
  student_profile_id uuid not null references public.student_profiles (profile_id) on delete restrict,
  skill_evidence_id uuid not null,
  internship_id uuid not null references public.internships (id) on delete restrict,
  consented_at timestamptz not null default now(),
  revoked_at timestamptz,
  foreign key (skill_evidence_id, student_profile_id)
    references public.skill_evidence (id, student_profile_id) on delete restrict,
  check (revoked_at is null or revoked_at >= consented_at)
);
create unique index one_active_evidence_share_idx on public.student_evidence_shares
  (skill_evidence_id, internship_id) where revoked_at is null;

create index match_interests_internship_idx
  on public.match_interests (internship_id, student_interested_at)
  where student_interested_at is not null;
create index shortlist_employer_queue_idx
  on public.shortlist_entries (internship_id, position, status);
create index shortlist_student_idx on public.shortlist_entries (student_profile_id, created_at desc);
create index offers_student_status_idx on public.internship_offers (student_profile_id, status, expires_at);
create index offers_internship_status_idx on public.internship_offers (internship_id, status, expires_at);
create index offer_events_offer_created_idx on public.offer_events (internship_offer_id, created_at);
create index commitments_student_dates_idx
  on public.internship_commitments (student_profile_id, starts_on, ends_on_exclusive);
create index evidence_shares_student_idx
  on public.student_evidence_shares (student_profile_id, internship_id) where revoked_at is null;

create trigger match_interests_set_updated_at before update on public.match_interests
  for each row execute function private.set_updated_at();
create trigger offers_terms_immutable before update on public.internship_offers
  for each row when (
    new.internship_id is distinct from old.internship_id
    or new.student_profile_id is distinct from old.student_profile_id
    or new.internship_terms_version_id is distinct from old.internship_terms_version_id
    or new.terms_snapshot is distinct from old.terms_snapshot
  ) execute function private.reject_row_mutation();
create trigger offer_events_immutable before update or delete on public.offer_events
  for each row execute function private.reject_row_mutation();

alter table public.match_interests enable row level security;
alter table public.shortlist_entries enable row level security;
alter table public.internship_offers enable row level security;
alter table public.offer_events enable row level security;
alter table public.internship_commitments enable row level security;
alter table public.student_evidence_shares enable row level security;

revoke all on public.match_interests, public.shortlist_entries, public.internship_offers,
  public.offer_events, public.internship_commitments, public.student_evidence_shares
  from anon, authenticated;
grant all on public.match_interests, public.shortlist_entries, public.internship_offers,
  public.offer_events, public.internship_commitments, public.student_evidence_shares
  to service_role;

grant select on public.match_interests, public.internship_offers,
  public.offer_events, public.internship_commitments, public.student_evidence_shares
  to authenticated;
grant insert (student_profile_id, skill_evidence_id, internship_id)
  on public.student_evidence_shares to authenticated;
grant update (revoked_at) on public.student_evidence_shares to authenticated;

create policy match_interests_read_parties on public.match_interests for select to authenticated
  using ((student_profile_id = auth.uid() and private.is_active_user()) or private.is_platform_admin()
    or private.is_employer_member((
      select employer_profile_id from public.internships where id = internship_id
    )));

create policy shortlist_read_parties on public.shortlist_entries for select to authenticated
  using ((student_profile_id = auth.uid() and private.is_active_user()) or private.is_platform_admin());

create policy offers_read_parties on public.internship_offers for select to authenticated
  using ((student_profile_id = auth.uid() and private.is_active_user()) or private.is_platform_admin()
    or private.is_employer_member((
      select employer_profile_id from public.internships where id = internship_id
    )));
create policy offer_events_read_parties on public.offer_events for select to authenticated
  using (private.is_platform_admin() or exists (
    select 1 from public.internship_offers as offer
    where offer.id = internship_offer_id and (
      (offer.student_profile_id = auth.uid() and private.is_active_user())
      or private.is_employer_member((
        select employer_profile_id from public.internships where id = offer.internship_id
      ))
    )
  ));
create policy commitments_read_parties on public.internship_commitments for select to authenticated
  using ((student_profile_id = auth.uid() and private.is_active_user()) or private.is_platform_admin()
    or private.is_employer_member((
      select employer_profile_id from public.internships where id = internship_id
    )));

create policy evidence_shares_read_owner_or_matched_employer on public.student_evidence_shares for select to authenticated
  using ((student_profile_id = auth.uid() and private.is_active_user()) or exists (
    select 1 from public.match_interests as interest
    join public.internships as internship on internship.id = interest.internship_id
    where interest.student_profile_id = student_profile_id
      and interest.internship_id = student_evidence_shares.internship_id
      and interest.student_interested_at is not null
      and interest.employer_interested_at is not null
      and private.is_employer_member(internship.employer_profile_id)
  ));
create policy evidence_shares_create_self_after_mutual_interest on public.student_evidence_shares for insert to authenticated
  with check (student_profile_id = auth.uid() and exists (
    select 1 from public.match_interests as interest
    where interest.student_profile_id = student_evidence_shares.student_profile_id
      and interest.internship_id = student_evidence_shares.internship_id
      and interest.student_interested_at is not null
      and interest.employer_interested_at is not null
  ));
create policy evidence_shares_revoke_self on public.student_evidence_shares for update to authenticated
  using (student_profile_id = auth.uid() and private.is_active_user() and revoked_at is null)
  with check (student_profile_id = auth.uid() and revoked_at is not null);

create policy private_contact_read_after_consent on public.student_private_contacts for select to authenticated
  using ((student_profile_id = auth.uid() and private.is_active_user()) or exists (
    select 1 from public.match_interests as interest
    join public.internships as internship on internship.id = interest.internship_id
    where interest.student_profile_id = student_private_contacts.student_profile_id
      and interest.student_interested_at is not null
      and interest.employer_interested_at is not null
      and interest.contact_share_consented_at is not null
      and interest.contact_share_revoked_at is null
      and private.is_employer_member(internship.employer_profile_id)
  ));

create policy evidence_read_after_pair_consent on public.skill_evidence for select to authenticated
  using ((student_profile_id = auth.uid() and private.is_active_user())
    or private.is_platform_admin() or exists (
    select 1 from public.student_evidence_shares as share
    join public.match_interests as interest
      on interest.student_profile_id = share.student_profile_id
      and interest.internship_id = share.internship_id
    join public.internships as internship on internship.id = share.internship_id
    where share.skill_evidence_id = skill_evidence.id
      and share.student_profile_id = skill_evidence.student_profile_id
      and share.revoked_at is null
      and interest.student_interested_at is not null
      and interest.employer_interested_at is not null
      and private.is_employer_member(internship.employer_profile_id)
  ));
