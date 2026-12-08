create table public.internship_drafts (
  internship_id uuid primary key references public.internships (id) on delete restrict,
  employer_profile_id uuid not null references public.employer_profiles (id) on delete restrict,
  content jsonb not null default '{}'::jsonb check (jsonb_typeof(content) = 'object'),
  updated_at timestamptz not null default now()
);

alter table public.internship_drafts enable row level security;
revoke all on public.internship_drafts from anon, authenticated;
grant all on public.internship_drafts to service_role;
grant select on public.internship_drafts to authenticated;
create policy internship_drafts_owner_or_admin_read on public.internship_drafts for select to authenticated
  using (private.is_platform_admin() or private.is_employer_member(employer_profile_id));

revoke insert (employer_profile_id, submitted_by, gstin, udyam_registration, evidence_references)
  on public.employer_verifications from authenticated;

create function public.employer_submit_verification(p_gstin text, p_udyam_registration text, p_evidence_references text[])
returns uuid language plpgsql security definer
set search_path = pg_catalog, public, auth, private
as $$
declare caller uuid := auth.uid(); employer_id uuid; verification_id uuid;
begin
  if caller is null or private.current_role() is distinct from 'employer'::public.user_role then
    raise exception 'Active employer account required';
  end if;
  if (p_gstin is null and p_udyam_registration is null and coalesce(cardinality(p_evidence_references),0) = 0)
    or (p_gstin is not null and p_gstin !~ '^[0-9A-Z]{15}$')
    or (p_udyam_registration is not null and length(p_udyam_registration) > 32)
    or coalesce(cardinality(p_evidence_references),0) > 5
    or exists (select 1 from unnest(coalesce(p_evidence_references,'{}'::text[])) as evidence(reference)
      where length(evidence.reference) > 500 or evidence.reference !~ '^https?://') then
    raise exception 'Enter a valid GSTIN, Udyam registration, or evidence URL';
  end if;
  select m.employer_profile_id into employer_id from public.employer_memberships m
    where m.user_id = caller and m.is_active order by (m.membership_role = 'owner') desc, m.created_at limit 1;
  if employer_id is null then raise exception 'Active employer membership required'; end if;
  if exists (select 1 from public.employer_profiles e where e.id = employer_id and e.verification_status = 'verified') then
    raise exception 'Organization is already verified';
  end if;
  if exists (select 1 from public.employer_verifications v where v.employer_profile_id = employer_id and v.review_status = 'under_review') then
    raise exception 'A verification request is already under review';
  end if;
  select v.id into verification_id from public.employer_verifications v
    where v.employer_profile_id = employer_id and v.review_status = 'pending'
    order by v.created_at desc limit 1 for update;
  if verification_id is null then
    insert into public.employer_verifications (employer_profile_id, submitted_by, gstin, udyam_registration, evidence_references)
      values (employer_id, caller, p_gstin, p_udyam_registration, coalesce(p_evidence_references,'{}'::text[])) returning id into verification_id;
  else
    update public.employer_verifications set gstin = p_gstin, udyam_registration = p_udyam_registration,
      evidence_references = coalesce(p_evidence_references,'{}'::text[])
      where id = verification_id;
  end if;
  insert into public.audit_logs(actor_profile_id, action, entity_type, entity_id, safe_metadata)
    values(caller, 'employer.verification.submitted', 'employer_profile', employer_id,
      jsonb_build_object('verification_id', verification_id));
  return verification_id;
end;
$$;

alter table public.internships add column admin_approved_terms_version_id uuid;
alter table public.internships add constraint internships_admin_approved_terms_fk
  foreign key (id, admin_approved_terms_version_id)
  references public.internship_terms_versions (internship_id, id)
  on delete restrict deferrable initially deferred;

create table private.internship_ai_request_windows (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  window_started_at timestamptz not null default now(),
  request_count integer not null default 0 check (request_count between 0 and 6)
);
alter table private.internship_ai_request_windows enable row level security;
revoke all on private.internship_ai_request_windows from public, anon, authenticated, service_role;

create function public.consume_internship_ai_quota()
returns boolean language plpgsql security definer
set search_path = pg_catalog, public, auth, private
as $$
declare caller uuid := auth.uid(); current_count integer;
begin
  if caller is null or private.current_role() is distinct from 'employer'::public.user_role then
    raise exception 'Active employer account required';
  end if;
  insert into private.internship_ai_request_windows as quota (user_id, window_started_at, request_count)
    values (caller, now(), 1)
    on conflict (user_id) do update set
      window_started_at = case when quota.window_started_at <= now() - interval '1 minute' then now() else quota.window_started_at end,
      request_count = case when quota.window_started_at <= now() - interval '1 minute' then 1 else least(quota.request_count + 1, 6) end
    returning request_count into current_count;
  return current_count <= 5;
end;
$$;

create or replace function private.guard_internship_state()
returns trigger language plpgsql security definer
set search_path = pg_catalog, public, auth, private
as $$
declare employer_status public.employer_verification_status;
begin
  if tg_op = 'UPDATE' and new.status is distinct from old.status
    and private.is_service_role() is not true
    and private.is_platform_admin() is not true
    and private.is_employer_member(new.employer_profile_id) is not true then
    raise exception 'Only an authorized employer or platform admin may change internship status';
  end if;
  if new.status = 'published' then
    select verification_status into employer_status from public.employer_profiles where id = new.employer_profile_id;
    if employer_status is distinct from 'verified'::public.employer_verification_status
      or new.current_terms_version_id is null then
      raise exception 'Only verified employers with complete terms can publish internships';
    end if;
  end if;
  return new;
end;
$$;

create function public.save_internship_draft(
  p_internship_id uuid,
  p_available_positions smallint,
  p_shortlist_quota smallint,
  p_content jsonb
)
returns uuid language plpgsql security definer
set search_path = pg_catalog, public, auth, private
as $$
declare caller uuid := auth.uid(); employer_id uuid; target_id uuid := p_internship_id;
begin
  if caller is null or private.current_role() is distinct from 'employer'::public.user_role then raise exception 'Employer account required'; end if;
  if (p_available_positions is not null and p_available_positions not between 1 and 100)
    or p_shortlist_quota not between 1 and 500
    or jsonb_typeof(p_content) <> 'object' then raise exception 'Invalid draft content'; end if;
  select m.employer_profile_id into employer_id from public.employer_memberships m
  where m.user_id = caller and m.is_active and m.membership_role in ('owner','recruiter')
  order by (m.membership_role = 'owner') desc, m.created_at limit 1;
  if employer_id is null then raise exception 'Active employer membership required'; end if;
  if target_id is null then
    insert into public.internships (employer_profile_id, available_positions, shortlist_quota)
      values (employer_id, coalesce(p_available_positions, 1), p_shortlist_quota) returning id into target_id;
  else
    perform 1 from public.internships i where i.id = target_id and i.employer_profile_id = employer_id and i.status = 'draft' for update;
    if not found then raise exception 'Only your own draft internships can be edited'; end if;
    update public.internships set available_positions = coalesce(p_available_positions, available_positions), shortlist_quota = p_shortlist_quota where id = target_id;
  end if;
  insert into public.internship_drafts (internship_id, employer_profile_id, content)
    values (target_id, employer_id, p_content)
    on conflict (internship_id) do update set content = excluded.content, updated_at = now();
  return target_id;
end;
$$;

create function public.publish_internship_draft(p_internship_id uuid, p_terms jsonb)
returns uuid language plpgsql security definer
set search_path = pg_catalog, public, auth, private
as $$
declare caller uuid := auth.uid(); employer_id uuid; version_id uuid; version_number integer;
  required_skills jsonb; trainable_skills jsonb; program_ids jsonb; term_text text; review_required boolean;
begin
  if caller is null or private.current_role() is distinct from 'employer'::public.user_role then raise exception 'Employer account required'; end if;
  select m.employer_profile_id into employer_id from public.employer_memberships m
  where m.user_id = caller and m.is_active order by (m.membership_role = 'owner') desc, m.created_at limit 1;
  if employer_id is null then raise exception 'Active employer membership required'; end if;
  if not exists (select 1 from public.employer_profiles e where e.id = employer_id and e.verification_status = 'verified') then
    raise exception 'Verified employer required to publish';
  end if;
  perform 1 from public.internships i where i.id = p_internship_id and i.employer_profile_id = employer_id and i.status = 'draft' for update;
  if not found then raise exception 'Only your own draft internship can be published'; end if;
  if jsonb_typeof(p_terms) <> 'object' or coalesce(p_terms->>'title','') = '' or length(coalesce(p_terms->>'description','')) < 20
    or coalesce(p_terms->>'available_positions','') !~ '^[0-9]+$'
    or (p_terms->>'available_positions')::integer not between 1 and 100
    or jsonb_typeof(p_terms->'responsibilities') <> 'array' or jsonb_array_length(p_terms->'responsibilities') < 1
    or jsonb_typeof(p_terms->'learning_objectives') <> 'array' or jsonb_array_length(p_terms->'learning_objectives') < 1
    or coalesce(p_terms->>'earliest_start_date','') = '' or coalesce(p_terms->>'latest_start_date','') = '' then
    raise exception 'Required internship terms are incomplete';
  end if;
  term_text := lower(coalesce(p_terms->>'description','') || ' ' || coalesce(p_terms->'responsibilities','[]'::jsonb)::text || ' ' || coalesce(p_terms->'additional_terms'->>'notes',''));
  if term_text ~ '(registration|application|processing|security|refundable|training|placement|joining) (fee|fees|deposit|charge)|(pay|payment|deposit) (to|for) (secure|confirm|reserve|join|training)|fee deni hogi|fee dena hoga|paisa.?jama|paise dekar|पंजीकरण शुल्क|रजिस्ट्रेशन फीस|सुरक्षा जमा|ट्रेनिंग फीस|पहले पैसे जमा|जॉइन करने के लिए पैसे|इंटर्नशिप पाने के लिए फीस|फीस देनी होगी|फीस देना होगा'
    and term_text !~ '(no|without|zero|free of charge|does not require).{0,45}(fee|fees|deposit|charge)|(fee|fees|deposit|charge).{0,35}(not required|waived|free)|कोई[[:space:]]*(फीस|शुल्क|जमा)[[:space:]]*नहीं|बिना[[:space:]]*(फीस|शुल्क)|निःशुल्क|निशुल्क' then
    raise exception 'Pakka Terms blocked: potential student fee or deposit request';
  end if;
  if p_terms->>'paid_status' not in ('paid','unpaid')
    or (p_terms->>'min_duration_weeks')::integer not between 1 and 104
    or (p_terms->>'preferred_duration_weeks')::integer not between (p_terms->>'min_duration_weeks')::integer and (p_terms->>'max_duration_weeks')::integer
    or (p_terms->>'min_weekly_hours')::integer not between 1 and 168
    or (p_terms->>'preferred_weekly_hours')::integer not between (p_terms->>'min_weekly_hours')::integer and (p_terms->>'max_weekly_hours')::integer then
    raise exception 'Pakka Terms blocked: invalid duration, hours, or stipend fields';
  end if;
  select coalesce(max(t.version_number),0)+1 into version_number from public.internship_terms_versions t where t.internship_id = p_internship_id;
  insert into public.internship_terms_versions (
    internship_id, version_number, title, description, learning_objectives, responsibilities,
    mentor_name, mentor_role, work_mode, district, city, eligible_academic_years,
    earliest_start_date, latest_start_date, min_duration_weeks, preferred_duration_weeks,
    max_duration_weeks, min_weekly_hours, preferred_weekly_hours, max_weekly_hours,
    min_total_hours, max_total_hours, paid_status, guaranteed_stipend_paise, stipend_basis,
    stipend_frequency, ppo, ppo_conditions, student_charges_paise, additional_terms
  ) values (
    p_internship_id, version_number, p_terms->>'title', p_terms->>'description',
    array(select jsonb_array_elements_text(p_terms->'learning_objectives')),
    array(select jsonb_array_elements_text(p_terms->'responsibilities')),
    nullif(p_terms->>'mentor_name',''), nullif(p_terms->>'mentor_role',''),
    (p_terms->>'work_mode')::public.work_mode, nullif(p_terms->>'district',''), nullif(p_terms->>'city',''),
    array(select jsonb_array_elements_text(p_terms->'eligible_academic_years'))::smallint[],
    (p_terms->>'earliest_start_date')::date, (p_terms->>'latest_start_date')::date,
    (p_terms->>'min_duration_weeks')::smallint, (p_terms->>'preferred_duration_weeks')::smallint,
    (p_terms->>'max_duration_weeks')::smallint, (p_terms->>'min_weekly_hours')::smallint,
    (p_terms->>'preferred_weekly_hours')::smallint, (p_terms->>'max_weekly_hours')::smallint,
    (p_terms->>'min_total_hours')::integer, nullif(p_terms->>'max_total_hours','null')::integer,
    p_terms->>'paid_status', (p_terms->>'guaranteed_stipend_paise')::bigint,
    nullif(p_terms->>'stipend_basis','')::public.stipend_basis,
    nullif(p_terms->>'stipend_frequency','')::public.stipend_frequency,
    (p_terms->>'ppo')::public.ppo_status, nullif(p_terms->>'ppo_conditions',''), 0,
    coalesce(p_terms->'additional_terms','{}'::jsonb)
  ) returning id into version_id;
  required_skills := coalesce(p_terms->'required_skill_ids','[]'::jsonb);
  trainable_skills := coalesce(p_terms->'trainable_skill_ids','[]'::jsonb);
  program_ids := coalesce(p_terms->'eligible_program_ids','[]'::jsonb);
  insert into public.internship_skill_requirements (internship_terms_version_id, skill_id, is_required, is_trainable)
    select version_id, req.skill_id, true, req.skill_id in (select jsonb_array_elements_text(trainable_skills))
    from jsonb_array_elements_text(required_skills) as req(skill_id)
    on conflict do nothing;
  insert into public.internship_skill_requirements (internship_terms_version_id, skill_id, is_required, is_trainable)
    select version_id, train.skill_id, false, true from jsonb_array_elements_text(trainable_skills) as train(skill_id)
    on conflict do nothing;
  insert into public.internship_program_requirements (internship_id, academic_program_id)
    select p_internship_id, prog.program_id::uuid from jsonb_array_elements_text(program_ids) as prog(program_id)
    on conflict do nothing;
  review_required := coalesce((p_terms->'additional_terms'->>'pakkaReviewRequired')::boolean, false);
  update public.internships set current_terms_version_id = version_id,
    available_positions = (p_terms->>'available_positions')::smallint,
    admin_approved_terms_version_id = null,
    status = case when review_required then 'pending_review'::public.internship_status else 'published'::public.internship_status end
    where id = p_internship_id;
  delete from public.internship_drafts where internship_id = p_internship_id;
  if review_required then
    insert into public.internship_flags(internship_id, reason_code, severity, source, safe_evidence)
      values(p_internship_id, case when p_terms->'additional_terms'->'pakkaCodes' @> '["ppo_unclear"]'::jsonb
        then 'unclear_ppo' else 'other' end, 2, 'automated_rule',
        jsonb_build_object('codes', coalesce(p_terms->'additional_terms'->'pakkaCodes','[]'::jsonb), 'warnings', coalesce(p_terms->'additional_terms'->'pakkaWarnings','[]'::jsonb)));
  end if;
  insert into public.audit_logs(actor_profile_id, action, entity_type, entity_id)
    values(caller, 'internship.published', 'internship', p_internship_id);
  return version_id;
end;
$$;

create function public.admin_review_employer_verification(p_verification_id uuid, p_decision text, p_reason text default null)
returns void language plpgsql security definer
set search_path = pg_catalog, public, auth, private
as $$
declare caller uuid := auth.uid(); verification public.employer_verifications;
begin
  if caller is null or private.is_platform_admin() is not true then raise exception 'Platform admin required'; end if;
  if p_decision is null or p_decision not in ('verified','rejected')
    or (p_decision = 'rejected' and length(btrim(coalesce(p_reason,''))) < 5)
    or length(coalesce(p_reason,'')) > 1000 then raise exception 'A rejection needs a reason of at least five characters'; end if;
  select * into verification from public.employer_verifications where id = p_verification_id for update;
  if verification.id is null then raise exception 'Verification record not found'; end if;
  update public.employer_verifications set review_status = p_decision::public.employer_verification_status,
    reviewer_profile_id = caller, review_reason = nullif(btrim(p_reason),''), reviewed_at = now()
    where id = p_verification_id;
  update public.employer_profiles set verification_status = p_decision::public.employer_verification_status,
    verification_reviewed_at = now()
    where id = verification.employer_profile_id;
  insert into public.audit_logs(actor_profile_id, action, entity_type, entity_id, safe_metadata)
    values(caller, 'employer.verification.' || p_decision, 'employer_profile', verification.employer_profile_id,
      jsonb_build_object('verification_id', p_verification_id));
end;
$$;

create function public.admin_set_internship_status(p_internship_id uuid, p_status text, p_reason text default null)
returns void language plpgsql security definer
set search_path = pg_catalog, public, auth, private
as $$
declare caller uuid := auth.uid();
begin
  if caller is null or private.is_platform_admin() is not true then raise exception 'Platform admin required'; end if;
  if p_status is null or p_status not in ('paused','closed','rejected','published') then raise exception 'Unsupported admin status'; end if;
  if (p_status = 'rejected' and length(btrim(coalesce(p_reason,''))) < 5) or length(coalesce(p_reason,'')) > 500 then
    raise exception 'A rejection needs a reason of at least five characters';
  end if;
  if p_status = 'published' and not exists (select 1 from public.internships i join public.employer_profiles e on e.id=i.employer_profile_id
    where i.id=p_internship_id and i.current_terms_version_id is not null and e.verification_status='verified') then
    raise exception 'Verified employer and complete terms are required to publish';
  end if;
  update public.internships set status = p_status::public.internship_status,
    admin_approved_terms_version_id = case
      when p_status = 'published' then current_terms_version_id
      when p_status = 'rejected' then null
      else admin_approved_terms_version_id end
    where id = p_internship_id;
  if not found then raise exception 'Internship not found'; end if;
  insert into public.audit_logs(actor_profile_id, action, entity_type, entity_id, safe_metadata)
    values(caller, 'internship.admin_status.' || p_status, 'internship', p_internship_id,
      jsonb_build_object('reason', left(coalesce(p_reason,''),500)));
end;
$$;

create function public.employer_change_internship_status(p_internship_id uuid, p_status text)
returns void language plpgsql security definer
set search_path = pg_catalog, public, auth, private
as $$
declare caller uuid := auth.uid(); employer_id uuid; current_status public.internship_status;
  current_version uuid; admin_approved_version uuid; review_required boolean;
begin
  if caller is null or private.current_role() is distinct from 'employer'::public.user_role then raise exception 'Employer account required'; end if;
  if p_status is null or p_status not in ('published','paused','closed') then raise exception 'Unsupported employer status'; end if;
  select i.employer_profile_id, i.status, i.current_terms_version_id, i.admin_approved_terms_version_id
    into employer_id,current_status,current_version,admin_approved_version from public.internships i
    join public.employer_memberships m on m.employer_profile_id=i.employer_profile_id
    where i.id=p_internship_id and m.user_id=caller and m.is_active order by (m.membership_role='owner') desc limit 1 for update of i;
  if employer_id is null or current_status='draft' then raise exception 'Only your submitted internships can change status'; end if;
  if p_status = 'published' then
    if current_status in ('pending_review','rejected') then raise exception 'Admin approval is required before this posting can publish'; end if;
    if not exists(select 1 from public.employer_profiles e where e.id=employer_id and e.verification_status='verified')
      or current_version is null then raise exception 'Verified employer and complete terms are required to publish'; end if;
    select coalesce((t.additional_terms->>'pakkaReviewRequired')::boolean,false) into review_required
      from public.internship_terms_versions t where t.id=current_version;
    if review_required and admin_approved_version is distinct from current_version then
      raise exception 'Admin approval is required for this Pakka Terms review';
    end if;
  end if;
  update public.internships set status=p_status::public.internship_status where id=p_internship_id;
  insert into public.audit_logs(actor_profile_id,action,entity_type,entity_id) values(caller,'internship.status.'||p_status,'internship',p_internship_id);
end;
$$;

create function public.admin_resolve_internship_flag(p_flag_id uuid, p_resolution text, p_note text)
returns void language plpgsql security definer
set search_path = pg_catalog, public, auth, private
as $$
declare caller uuid := auth.uid();
begin
  if caller is null or private.is_platform_admin() is not true then raise exception 'Platform admin required'; end if;
  if p_resolution is null or p_resolution not in ('resolved','dismissed') or length(btrim(coalesce(p_note,''))) < 5
    or length(coalesce(p_note,'')) > 2000 then raise exception 'Add a resolution note'; end if;
  update public.internship_flags set status = p_resolution::public.internship_flag_status,
    resolution_note = btrim(p_note), resolved_by = caller, resolved_at = now() where id = p_flag_id and status in ('open','under_review');
  if not found then raise exception 'Open flag not found'; end if;
  insert into public.audit_logs(actor_profile_id, action, entity_type, entity_id)
    values(caller, 'internship.flag.' || p_resolution, 'internship_flag', p_flag_id);
end;
$$;

revoke all on function public.save_internship_draft(uuid,smallint,smallint,jsonb) from public, anon;
revoke all on function public.employer_submit_verification(text,text,text[]) from public, anon;
revoke all on function public.consume_internship_ai_quota() from public, anon;
revoke all on function public.publish_internship_draft(uuid,jsonb) from public, anon;
revoke all on function public.admin_review_employer_verification(uuid,text,text) from public, anon;
revoke all on function public.admin_set_internship_status(uuid,text,text) from public, anon;
revoke all on function public.admin_resolve_internship_flag(uuid,text,text) from public, anon;
revoke all on function public.employer_change_internship_status(uuid,text) from public, anon;
grant execute on function public.save_internship_draft(uuid,smallint,smallint,jsonb) to authenticated;
grant execute on function public.employer_submit_verification(text,text,text[]) to authenticated;
grant execute on function public.consume_internship_ai_quota() to authenticated;
grant execute on function public.publish_internship_draft(uuid,jsonb) to authenticated;
grant execute on function public.admin_review_employer_verification(uuid,text,text) to authenticated;
grant execute on function public.admin_set_internship_status(uuid,text,text) to authenticated;
grant execute on function public.admin_resolve_internship_flag(uuid,text,text) to authenticated;
grant execute on function public.employer_change_internship_status(uuid,text) to authenticated;

comment on table public.internship_drafts is 'Editable employer draft content; published terms are stored in immutable version rows.';
