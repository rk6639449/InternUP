alter table public.shortlist_entries
  add column accepted_offer_id uuid unique references public.internship_offers(id) on delete restrict,
  drop constraint shortlist_invitation_state_check;

alter table public.shortlist_entries add constraint shortlist_invitation_state_check check (
  ((invitation_sent_at is null and invitation_terms_version_id is null)
    or (invitation_sent_at is not null and invitation_terms_version_id is not null and status = 'invited'))
  and ((invitation_response is null and invitation_responded_at is null)
    or (invitation_response is not null and invitation_response in ('accepted', 'declined', 'withdrawn') and invitation_sent_at is not null
      and invitation_responded_at is not null and invitation_responded_at >= invitation_sent_at))
  and (accepted_offer_id is null or invitation_response is not distinct from 'accepted')
);

-- Earlier responses recorded interest only. Preserve them and require an explicit
-- confirmation before creating an offer from the pinned terms.
create function private.recruitment_accepted_seats(p_internship uuid)
returns integer language sql stable set search_path = pg_catalog, public as $$
  select count(*)::integer from public.internship_offers o
  where o.internship_id = p_internship and o.status = 'accepted';
$$;

create function private.recruitment_terms_open(p_internship uuid, p_version uuid)
returns boolean language sql stable set search_path = pg_catalog, public as $$
  select exists (
    select 1 from public.internships i
    join public.internship_terms_versions t on t.id = i.current_terms_version_id and t.internship_id = i.id
    join public.employer_profiles e on e.id = i.employer_profile_id
    where i.id = p_internship and t.id = p_version and i.status = 'published' and e.verification_status = 'verified'
      and t.joining_date >= (now() at time zone 'Asia/Kolkata')::date
      and t.end_date_exclusive = t.joining_date + (t.duration_weeks * 7)
      and t.total_internship_hours = t.hours_per_week * t.duration_weeks
      and exists (
        select 1 from public.employer_memberships m join public.profiles p on p.id = m.user_id
        where m.employer_profile_id = e.id and m.is_active and p.role = 'employer' and p.account_status = 'active'
      )
  );
$$;

create or replace function private.invitation_opening_available(p_internship uuid, p_version uuid)
returns boolean language sql stable set search_path = pg_catalog, public as $$
  select private.recruitment_terms_open(p_internship, p_version) and exists (
    select 1 from public.internships i where i.id = p_internship
      and i.available_positions > private.recruitment_accepted_seats(i.id)
  );
$$;

create function private.recruitment_invitation_state(p_entry public.shortlist_entries, p_remaining integer)
returns text language sql stable set search_path = pg_catalog, public as $$
  select case
    when p_entry.invitation_response is not null then p_entry.invitation_response
    when p_entry.invitation_sent_at is null then 'shortlisted'
    when not private.recruitment_terms_open(p_entry.internship_id, p_entry.invitation_terms_version_id) then 'expired'
    when p_remaining <= 0 then 'position_filled'
    else 'pending'
  end;
$$;

create function public.withdraw_recruitment_invitation(p_internship uuid, p_candidate text)
returns text language plpgsql security definer set search_path = pg_catalog, public as $$
declare v_entry public.shortlist_entries%rowtype;
begin
  perform 1 from public.internships i where i.id = p_internship and private.is_employer_member(i.employer_profile_id) for update;
  if not found then return 'unavailable'; end if;
  select * into v_entry from public.shortlist_entries s where s.internship_id = p_internship
    and private.invitation_candidate_code(p_internship, s.student_profile_id) = p_candidate
    and s.invitation_sent_at is not null for update;
  if not found then return 'unavailable'; end if;
  if v_entry.invitation_response = 'withdrawn' then return 'withdrawn'; end if;
  if v_entry.invitation_response is not null then return 'unavailable'; end if;
  update public.shortlist_entries set invitation_response = 'withdrawn', invitation_responded_at = now() where id = v_entry.id;
  insert into public.audit_logs(actor_profile_id, action, entity_type, entity_id)
    values (auth.uid(), 'invitation.withdrawn', 'shortlist_entry', v_entry.id);
  return 'withdrawn';
end $$;

create function public.confirm_recruitment_invitation(p_invitation uuid, p_decision text)
returns text language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  v_student uuid := auth.uid();
  v_entry public.shortlist_entries%rowtype;
  v_opening public.internships%rowtype;
  v_terms public.internship_terms_versions%rowtype;
  v_offer uuid;
  v_sender uuid;
  v_snapshot jsonb;
begin
  if private.current_role() is distinct from 'student' or p_decision is null or p_decision not in ('accepted', 'declined')
    or not exists (select 1 from public.profiles p where p.id = v_student and p.onboarding_completed) then
    return 'unavailable';
  end if;
  select * into v_entry from public.shortlist_entries s where s.id = p_invitation
    and s.student_profile_id = v_student and s.invitation_sent_at is not null;
  if not found then return 'unavailable'; end if;

  -- The student lock spans every opening. Always take it before the opening lock.
  perform pg_advisory_xact_lock(hashtextextended('recruitment-student:' || v_student::text, 0));
  select * into strict v_opening from public.internships i where i.id = v_entry.internship_id for update;
  select * into strict v_entry from public.shortlist_entries s where s.id = p_invitation for update;
  if v_entry.invitation_response = 'declined' and p_decision = 'declined' then return 'declined'; end if;
  if v_entry.accepted_offer_id is not null and p_decision = 'accepted' then return 'accepted'; end if;
  if v_entry.invitation_response is not null
    and (v_entry.invitation_response <> 'accepted' or p_decision <> 'accepted') then return 'unavailable'; end if;

  if p_decision = 'accepted' then
    if not private.recruitment_terms_open(v_opening.id, v_entry.invitation_terms_version_id) then return 'expired'; end if;
    if v_opening.available_positions <= private.recruitment_accepted_seats(v_opening.id) then return 'position_filled'; end if;
    select * into strict v_terms from public.internship_terms_versions t where t.id = v_entry.invitation_terms_version_id;
    if exists (
      select 1 from public.internship_offers o where o.student_profile_id = v_student and o.status = 'accepted'
        and (o.internship_id = v_opening.id
          or (o.offered_start_date < v_terms.end_date_exclusive and v_terms.joining_date < o.offered_end_date_exclusive))
      union all
      select 1 from public.internship_commitments c where c.student_profile_id = v_student and c.status in ('active', 'disputed')
        and c.starts_on < v_terms.end_date_exclusive and v_terms.joining_date < c.ends_on_exclusive
    ) then return 'conflict'; end if;
    select m.user_id into v_sender from public.employer_memberships m join public.profiles p on p.id = m.user_id
      where m.employer_profile_id = v_opening.employer_profile_id and m.is_active and p.role = 'employer' and p.account_status = 'active'
      order by (m.membership_role = 'owner') desc, m.user_id limit 1;
    if v_sender is null then return 'expired'; end if;

    v_snapshot := jsonb_build_object('title', v_terms.title, 'joining_date', v_terms.joining_date,
      'end_date_exclusive', v_terms.end_date_exclusive, 'duration_weeks', v_terms.duration_weeks,
      'hours_per_week', v_terms.hours_per_week, 'stipend_paise', v_terms.guaranteed_stipend_paise,
      'stipend_basis', v_terms.stipend_basis, 'paid_status', v_terms.paid_status,
      'work_mode', v_terms.work_mode, 'ppo', v_terms.ppo, 'ppo_conditions', v_terms.ppo_conditions);
    insert into public.internship_offers(student_profile_id, internship_id, internship_terms_version_id, terms_snapshot,
      offered_start_date, offered_end_date_exclusive, offered_weekly_hours, offered_total_hours, offered_stipend_paise,
      status, idempotency_key, expires_at, accepted_at, created_by, created_at)
    values (v_student, v_opening.id, v_terms.id, v_snapshot, v_terms.joining_date, v_terms.end_date_exclusive,
      v_terms.hours_per_week, v_terms.total_internship_hours, v_terms.guaranteed_stipend_paise,
      'accepted', v_entry.id, ((v_terms.joining_date + 1)::timestamp at time zone 'Asia/Kolkata'), now(), v_sender,
      v_entry.invitation_sent_at) returning id into v_offer;
    insert into public.offer_events(internship_offer_id, actor_profile_id, event_type) values (v_offer, v_student, 'accepted');
    insert into public.internship_commitments(internship_offer_id, student_profile_id, internship_id, internship_terms_version_id,
      starts_on, ends_on_exclusive, weekly_hours, total_hours)
    values (v_offer, v_student, v_opening.id, v_terms.id, v_terms.joining_date, v_terms.end_date_exclusive,
      v_terms.hours_per_week, v_terms.total_internship_hours);
    insert into public.match_interests(student_profile_id, internship_id, internship_terms_version_id, student_interested_at, employer_interested_at)
    values (v_student, v_opening.id, v_terms.id, now(), v_entry.invitation_sent_at)
    on conflict (student_profile_id, internship_id) do update set internship_terms_version_id = excluded.internship_terms_version_id,
      student_interested_at = excluded.student_interested_at, employer_interested_at = excluded.employer_interested_at,
      contact_share_consented_at = null, contact_share_revoked_at = null;
  end if;

  update public.shortlist_entries set invitation_response = p_decision, invitation_responded_at = now(), accepted_offer_id = v_offer
    where id = p_invitation;
  insert into public.audit_logs(actor_profile_id, action, entity_type, entity_id)
    values (v_student, 'invitation.' || p_decision, 'shortlist_entry', p_invitation);
  return p_decision;
end $$;

create function public.student_recruitment_inbox()
returns table (
  id uuid, title text, employer_name text, joining_date date, end_date date, weeks smallint, weekly_hours smallint,
  stipend_paise bigint, stipend_basis text, mode text, ppo text, ppo_conditions text, sent_at timestamptz,
  responded_at timestamptz, state text, can_accept boolean, is_demo boolean, confirmed boolean,
  consented boolean, employer_email text, offer_id uuid
)
language sql stable security definer set search_path = pg_catalog, public as $$
  select s.id, t.title, e.organization_name, t.joining_date, t.end_date_exclusive, t.duration_weeks, t.hours_per_week,
    t.guaranteed_stipend_paise, t.stipend_basis::text, t.work_mode::text, t.ppo::text, t.ppo_conditions,
    s.invitation_sent_at, s.invitation_responded_at, private.recruitment_invitation_state(s, cap.remaining),
    s.accepted_offer_id is null and (s.invitation_response is null or s.invitation_response = 'accepted')
      and cap.remaining > 0 and private.recruitment_terms_open(i.id, t.id),
    t.additional_terms ? 'demoSeed', o.id is not null, coalesce(consent.shared, false), mailbox.email, o.id
  from public.shortlist_entries s
  join public.internships i on i.id = s.internship_id
  join public.internship_terms_versions t on t.id = s.invitation_terms_version_id and t.internship_id = i.id
  join public.employer_profiles e on e.id = i.employer_profile_id
  left join public.internship_offers o on o.id = s.accepted_offer_id and o.status = 'accepted'
  cross join lateral (select i.available_positions - private.recruitment_accepted_seats(i.id) as remaining) cap
  left join lateral (
    select true as shared from public.match_interests m where o.id is not null and m.student_profile_id = s.student_profile_id
      and m.internship_id = i.id and m.internship_terms_version_id = t.id
      and m.student_interested_at is not null and m.employer_interested_at is not null
      and m.contact_share_consented_at is not null and m.contact_share_revoked_at is null
  ) consent on true
  left join lateral (
    select u.email::text from public.employer_memberships m join public.profiles p on p.id = m.user_id
      join auth.users u on u.id = p.id and u.email_confirmed_at is not null and u.email is not null
    where consent.shared and m.employer_profile_id = e.id and m.is_active and p.role = 'employer' and p.account_status = 'active'
    order by (m.user_id = o.created_by) desc, (m.membership_role = 'owner') desc, m.user_id limit 1
  ) mailbox on true
  where s.student_profile_id = auth.uid() and private.current_role() = 'student' and s.invitation_sent_at is not null
  order by (s.invitation_response is null) desc, s.invitation_sent_at desc, s.id;
$$;

create or replace function public.student_invitation_inbox()
returns table (
  id uuid, title text, employer_name text, joining_date date, sent_at timestamptz,
  state text, can_accept boolean, is_demo boolean
)
language sql stable security definer set search_path = pg_catalog, public as $$
  select r.id, r.title, r.employer_name, r.joining_date, r.sent_at, r.state, r.can_accept, r.is_demo
  from public.student_recruitment_inbox() r;
$$;

create function public.employer_recruitment_entries()
returns table (
  internship_id uuid, title text, candidate_code text, state text, rank_position smallint,
  sent_at timestamptz, responded_at timestamptz, confirmed boolean, contact_email text, contact_phone text
)
language sql stable security definer set search_path = pg_catalog, public as $$
  select s.internship_id, coalesce(t.title, 'Internship'), private.invitation_candidate_code(s.internship_id, s.student_profile_id),
    private.recruitment_invitation_state(s, i.available_positions - private.recruitment_accepted_seats(i.id)), s.position,
    s.invitation_sent_at, s.invitation_responded_at, o.id is not null, contact.email, contact.phone
  from public.shortlist_entries s
  join public.internships i on i.id = s.internship_id
  left join public.internship_terms_versions t on t.id = coalesce(s.invitation_terms_version_id, i.current_terms_version_id)
  left join public.internship_offers o on o.id = s.accepted_offer_id and o.status = 'accepted'
  left join lateral (
    select coalesce(pc.contact_email, u.email::text) as email, pc.phone_e164 as phone
    from public.match_interests m
    join public.profiles p on p.id = m.student_profile_id and p.account_status = 'active'
    left join public.student_private_contacts pc on pc.student_profile_id = p.id
    left join auth.users u on u.id = p.id and u.email_confirmed_at is not null
    where o.id is not null and s.invitation_response = 'accepted' and m.student_profile_id = s.student_profile_id
      and m.internship_id = i.id and m.internship_terms_version_id = o.internship_terms_version_id
      and m.student_interested_at is not null and m.employer_interested_at is not null
      and m.contact_share_consented_at is not null and m.contact_share_revoked_at is null
  ) contact on true
  where s.status <> 'archived' and private.is_employer_member(i.employer_profile_id)
  order by s.internship_id, s.position;
$$;

create or replace function public.employer_private_shortlist()
returns table (internship_id uuid, title text, candidate_code text, state text, rank_position smallint)
language sql stable security definer set search_path = pg_catalog, public as $$
  select r.internship_id, r.title, r.candidate_code, r.state, r.rank_position from public.employer_recruitment_entries() r;
$$;

create function public.employer_recruitment_stats()
returns table (internship_id uuid, title text, status text, total_positions integer, remaining_positions integer,
  accepted_count integer, shortlist_count integer, sent_count integer, declined_count integer)
language sql stable security definer set search_path = pg_catalog, public as $$
  select i.id, coalesce(t.title, 'Draft internship'), i.status::text, i.available_positions::integer,
    greatest(i.available_positions - cap.accepted_count, 0), cap.accepted_count,
    counts.shortlist_count, counts.sent_count, counts.declined_count
  from public.internships i left join public.internship_terms_versions t on t.id = i.current_terms_version_id
  cross join lateral (select private.recruitment_accepted_seats(i.id) as accepted_count) cap
  cross join lateral (
    select count(*) filter (where s.status <> 'archived')::integer as shortlist_count,
      count(*) filter (where s.invitation_sent_at is not null)::integer as sent_count,
      count(*) filter (where s.invitation_response = 'declined')::integer as declined_count
    from public.shortlist_entries s where s.internship_id = i.id
  ) counts
  where private.is_employer_member(i.employer_profile_id)
  order by i.created_at desc, i.id;
$$;

create or replace function public.fixed_match_openings()
returns setof jsonb language sql stable security definer set search_path = pg_catalog, public as $$
  select jsonb_build_object(
    'id', i.id, 'versionId', t.id, 'title', t.title, 'description', t.description, 'employer', e.organization_name,
    'demo', t.additional_terms ? 'demoSeed', 'status', i.status, 'employerActive', true, 'verified', true,
    'positions', greatest(i.available_positions - private.recruitment_accepted_seats(i.id), 0),
    'start', t.joining_date, 'end', t.end_date_exclusive, 'weeks', t.duration_weeks,
    'hours', t.hours_per_week, 'totalHours', t.total_internship_hours,
    'pay', t.guaranteed_stipend_paise, 'paid', t.paid_status = 'paid', 'basis', t.stipend_basis,
    'mode', t.work_mode, 'district', t.district, 'city', t.city,
    'ppo', t.ppo, 'ppoConditions', t.ppo_conditions,
    'categories', coalesce((select jsonb_agg(c.skill_category_id)
      from public.internship_term_categories c join public.skill_categories sc on sc.id = c.skill_category_id and sc.is_active
      where c.internship_terms_version_id = t.id), '[]'::jsonb),
    'skills', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'required', r.is_required) order by s.name)
      from public.internship_skill_requirements r join public.skills s on s.id = r.skill_id
      where r.internship_terms_version_id = t.id), '[]'::jsonb)
  )
  from public.internships i
  join public.internship_terms_versions t on t.id = i.current_terms_version_id and t.internship_id = i.id
  join public.employer_profiles e on e.id = i.employer_profile_id
  where private.invitation_opening_available(i.id, t.id)
    and (auth.role() = 'service_role' or private.current_role() = 'student' or private.is_employer_member(i.employer_profile_id))
  order by i.id;
$$;

create function public.fairspread_student_inputs()
returns setof jsonb language sql stable security definer set search_path = pg_catalog, public as $$
  select (private.fixed_match_student(s.profile_id, s.profile_id::text) - array['academicYear', 'programId']) ||
    jsonb_build_object('evidence', private.best_matching_assessments(s.profile_id, null))
  from public.student_profiles s join public.profiles p on p.id = s.profile_id
  where auth.role() = 'service_role' and s.visibility_enabled and p.role = 'student' and p.account_status = 'active' and p.onboarding_completed
  order by s.profile_id;
$$;

-- Keep already-open Phase 6 forms safe while the frontend deployment rolls over.
create or replace function public.respond_to_internship_invitation(p_invitation uuid, p_decision text)
returns void language plpgsql security definer set search_path = pg_catalog, public as $$
declare v_response text;
begin
  -- The old form described acceptance as expressing interest. Only Phase 7's
  -- confirmation form is allowed to commit the student to the full terms.
  if p_decision is distinct from 'declined' then
    raise exception 'Refresh the application to confirm internship terms' using errcode = '55000';
  end if;
  v_response := public.confirm_recruitment_invitation(p_invitation, p_decision);
  if v_response is distinct from p_decision then raise exception 'Invitation unavailable' using errcode = '55000'; end if;
end $$;

-- Phase 7 contact visibility uses the opening-scoped projection below. Remove
-- direct employer reads of the private contact table while preserving self access.
drop policy private_contact_read_after_consent on public.student_private_contacts;

create function public.set_recruitment_contact_consent(p_invitation uuid, p_share boolean)
returns boolean language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  if private.current_role() is distinct from 'student' or p_share is null then return false; end if;
  update public.match_interests m set
    contact_share_consented_at = case when p_share then now() else m.contact_share_consented_at end,
    contact_share_revoked_at = case when p_share then null else now() end
  from public.shortlist_entries s join public.internship_offers o on o.id = s.accepted_offer_id and o.status = 'accepted'
  where s.id = p_invitation and s.student_profile_id = auth.uid() and s.invitation_response = 'accepted'
    and m.student_profile_id = s.student_profile_id and m.internship_id = s.internship_id
    and m.internship_terms_version_id = o.internship_terms_version_id
    and (p_share or m.contact_share_consented_at is not null);
  if not found then return false; end if;
  insert into public.audit_logs(actor_profile_id, action, entity_type, entity_id)
    values (auth.uid(), case when p_share then 'contact.shared' else 'contact.revoked' end, 'shortlist_entry', p_invitation);
  return true;
end $$;

revoke all on function private.recruitment_accepted_seats(uuid), private.recruitment_terms_open(uuid, uuid),
  private.recruitment_invitation_state(public.shortlist_entries, integer) from public, anon, authenticated;
revoke all on function public.withdraw_recruitment_invitation(uuid, text), public.confirm_recruitment_invitation(uuid, text),
  public.set_recruitment_contact_consent(uuid, boolean), public.student_recruitment_inbox(), public.employer_recruitment_entries(),
  public.employer_recruitment_stats(), public.fairspread_student_inputs() from public, anon, authenticated, service_role;
grant execute on function public.withdraw_recruitment_invitation(uuid, text), public.confirm_recruitment_invitation(uuid, text),
  public.set_recruitment_contact_consent(uuid, boolean), public.student_recruitment_inbox(), public.employer_recruitment_entries(),
  public.employer_recruitment_stats() to authenticated;
grant execute on function public.fixed_match_openings(), public.fairspread_student_inputs() to service_role;
