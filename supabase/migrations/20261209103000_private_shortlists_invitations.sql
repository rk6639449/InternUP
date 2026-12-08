-- Keep private shortlist entries and pin sent invitations to the terms the student saw.
alter table public.shortlist_entries
  add column invitation_terms_version_id uuid,
  add column invitation_sent_at timestamptz,
  add column invitation_response text,
  add column invitation_responded_at timestamptz,
  add constraint shortlist_invitation_terms_fk foreign key (internship_id, invitation_terms_version_id)
    references public.internship_terms_versions (internship_id, id) on delete restrict,
  add constraint shortlist_invitation_state_check check (
    (
      (invitation_sent_at is null and invitation_terms_version_id is null)
      or (invitation_sent_at is not null and invitation_terms_version_id is not null and status = 'invited')
    )
    and (
      (invitation_response is null and invitation_responded_at is null)
      or (
        invitation_response is not null and invitation_response in ('accepted', 'declined')
        and invitation_sent_at is not null and invitation_responded_at is not null
        and invitation_responded_at >= invitation_sent_at
      )
    )
  );

create index shortlist_student_invitations_idx
  on public.shortlist_entries (student_profile_id, invitation_sent_at desc)
  where invitation_sent_at is not null;

-- No direct reads of private shortlists through the Data API.
drop policy shortlist_read_parties on public.shortlist_entries;
revoke all on public.shortlist_entries from public, anon, authenticated;

create function private.invitation_candidate_code(p_internship uuid, p_student uuid)
returns text language sql immutable strict set search_path = pg_catalog as $$
  select encode(sha256(convert_to(p_internship::text || ':' || p_student::text, 'UTF8')), 'hex');
$$;

create function private.invitation_opening_available(p_internship uuid, p_version uuid)
returns boolean language sql stable set search_path = pg_catalog, public as $$
  select exists (
    select 1
    from public.internships i
    join public.internship_terms_versions t on t.id = i.current_terms_version_id and t.internship_id = i.id
    join public.employer_profiles e on e.id = i.employer_profile_id
    where i.id = p_internship and t.id = p_version and i.status = 'published'
      and e.verification_status = 'verified'
      and t.joining_date >= (now() at time zone 'Asia/Kolkata')::date
      and t.end_date_exclusive is not null and t.hours_per_week is not null
      and exists (
        select 1 from public.employer_memberships m join public.profiles p on p.id = m.user_id
        where m.employer_profile_id = e.id and m.is_active and p.role = 'employer' and p.account_status = 'active'
      )
      and i.available_positions >
        (select count(*) from public.internship_commitments c
         where c.internship_id = i.id and c.status in ('active', 'disputed'))
        + (select count(*) from public.internship_offers o
           where o.internship_id = i.id and o.status = 'accepted'
             and not exists (select 1 from public.internship_commitments c where c.internship_offer_id = o.id))
  );
$$;

-- The server checks current match eligibility before sending this command. Only
-- the service role can call it, and ownership is checked again under a row lock.
create function public.manage_private_shortlist(
  p_employer uuid, p_internship uuid, p_terms_version uuid, p_candidate text, p_operation text
) returns void language plpgsql security definer set search_path = pg_catalog, public, private as $$
declare
  opening_row public.internships%rowtype;
  entry public.shortlist_entries%rowtype;
  student_id uuid;
  next_position integer;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'Shortlist commands require the server' using errcode = '42501';
  end if;
  if p_operation is null or p_operation not in ('shortlist', 'invite', 'archive')
    or p_candidate is null or p_candidate !~ '^[a-f0-9]{64}$' then
    raise exception 'Invalid shortlist command' using errcode = '22023';
  end if;

  select i.* into opening_row from public.internships i
  join public.employer_memberships m on m.employer_profile_id = i.employer_profile_id
  join public.profiles p on p.id = m.user_id
  where i.id = p_internship and p.id = p_employer and m.is_active and p.role = 'employer'
    and p.account_status = 'active' and p.onboarding_completed
  for update of i;
  if not found then
    raise exception 'Opening is unavailable to this employer' using errcode = '42501';
  end if;

  select s.* into entry from public.shortlist_entries s
  where s.internship_id = p_internship
    and private.invitation_candidate_code(p_internship, s.student_profile_id) = p_candidate
  for update;

  if p_operation = 'archive' then
    if entry.id is null or entry.status = 'archived' then return; end if;
    if entry.invitation_sent_at is not null then
      raise exception 'A sent invitation cannot be removed from the shortlist' using errcode = '22023';
    end if;
    update public.shortlist_entries set status = 'archived' where id = entry.id;
    insert into public.audit_logs (actor_profile_id, action, entity_type, entity_id)
    values (p_employer, 'shortlist.archived', 'shortlist_entry', entry.id);
    return;
  end if;

  -- A retry on an already-completed command creates no duplicate or audit event.
  if entry.invitation_sent_at is not null or (p_operation = 'shortlist' and entry.status = 'considering') then
    return;
  end if;
  if not private.invitation_opening_available(p_internship, p_terms_version) then
    raise exception 'Refresh this opening before shortlisting or inviting' using errcode = '55000';
  end if;
  select s.profile_id into student_id
  from public.student_profiles s join public.profiles p on p.id = s.profile_id
  where s.visibility_enabled and p.role = 'student' and p.account_status = 'active' and p.onboarding_completed
    and private.invitation_candidate_code(p_internship, s.profile_id) = p_candidate;
  if not found then
    raise exception 'Candidate is unavailable' using errcode = '22023';
  end if;

  if p_operation = 'shortlist' then
    if (select count(*) from public.shortlist_entries s
        where s.internship_id = p_internship and s.status <> 'archived') >= opening_row.shortlist_quota then
      raise exception 'The shortlist limit has been reached' using errcode = '23514';
    end if;
    if entry.id is not null then
      update public.shortlist_entries set status = 'considering' where id = entry.id;
    else
      select coalesce(max(s.position), 0) + 1 into next_position
      from public.shortlist_entries s where s.internship_id = p_internship;
      insert into public.shortlist_entries (
        internship_id, student_profile_id, position, pseudonymous_code
      ) values (
        p_internship, student_id, next_position, 'S' || lpad(next_position::text, 6, '0')
      ) returning * into entry;
    end if;
    insert into public.audit_logs (actor_profile_id, action, entity_type, entity_id)
    values (p_employer, 'shortlist.saved', 'shortlist_entry', entry.id);
    return;
  end if;

  if entry.id is null or entry.status <> 'considering' then
    raise exception 'Shortlist the candidate before sending an invitation' using errcode = '22023';
  end if;
  update public.shortlist_entries set status = 'invited', invitation_terms_version_id = p_terms_version,
    invitation_sent_at = now(), exposed_at = now()
  where id = entry.id;
  insert into public.audit_logs (actor_profile_id, action, entity_type, entity_id)
  values (p_employer, 'invitation.sent', 'shortlist_entry', entry.id);
end;
$$;

create function public.employer_private_shortlist()
returns table (internship_id uuid, title text, candidate_code text, state text, rank_position smallint)
language sql stable security definer set search_path = pg_catalog, public, private as $$
  select s.internship_id, coalesce(t.title, 'Internship'), private.invitation_candidate_code(s.internship_id, s.student_profile_id),
    coalesce(s.invitation_response, case when s.invitation_sent_at is null then 'shortlisted' else 'pending' end),
    s.position
  from public.shortlist_entries s
  join public.internships i on i.id = s.internship_id
  left join public.internship_terms_versions t on t.id = coalesce(s.invitation_terms_version_id, i.current_terms_version_id)
  where s.status <> 'archived' and private.current_role() = 'employer'
    and private.is_employer_member(i.employer_profile_id)
  order by s.internship_id, s.position;
$$;

create function public.student_invitation_inbox()
returns table (
  id uuid, title text, employer_name text, joining_date date, sent_at timestamptz,
  state text, can_accept boolean, is_demo boolean
) language sql stable security definer set search_path = pg_catalog, public, private as $$
  select s.id, t.title, e.organization_name, t.joining_date, s.invitation_sent_at,
    coalesce(s.invitation_response, 'pending'),
    s.invitation_response is null and private.invitation_opening_available(s.internship_id, t.id),
    t.additional_terms ? 'demoSeed'
  from public.shortlist_entries s
  join public.internship_terms_versions t on t.id = s.invitation_terms_version_id and t.internship_id = s.internship_id
  join public.internships i on i.id = t.internship_id
  join public.employer_profiles e on e.id = i.employer_profile_id
  where s.student_profile_id = auth.uid() and private.current_role() = 'student'
    and s.invitation_sent_at is not null
  order by (s.invitation_response is null) desc, s.invitation_sent_at desc, s.id;
$$;

create function public.respond_to_internship_invitation(p_invitation uuid, p_decision text)
returns void language plpgsql security definer set search_path = pg_catalog, public, private as $$
declare
  entry public.shortlist_entries%rowtype;
begin
  if private.current_role() is distinct from 'student' then
    raise exception 'Invitation is unavailable' using errcode = '42501';
  end if;
  if p_decision is null or p_decision not in ('accepted', 'declined') then
    raise exception 'Invalid invitation response' using errcode = '22023';
  end if;

  select s.* into entry from public.shortlist_entries s
  where s.id = p_invitation and s.student_profile_id = auth.uid() and s.invitation_sent_at is not null;
  if not found then
    raise exception 'Invitation is unavailable' using errcode = '42501';
  end if;
  perform 1 from public.internships i where i.id = entry.internship_id for update;
  select s.* into strict entry from public.shortlist_entries s where s.id = p_invitation for update;

  if entry.invitation_response = p_decision then return; end if;
  if entry.invitation_response is not null then
    raise exception 'This invitation has already been answered' using errcode = '55000';
  end if;
  if p_decision = 'accepted' and not private.invitation_opening_available(entry.internship_id, entry.invitation_terms_version_id) then
    raise exception 'The invited terms are no longer available' using errcode = '55000';
  end if;

  update public.shortlist_entries set invitation_response = p_decision, invitation_responded_at = now()
  where id = p_invitation;
  insert into public.audit_logs (actor_profile_id, action, entity_type, entity_id)
  values (auth.uid(), 'invitation.' || p_decision, 'shortlist_entry', p_invitation);
end;
$$;

revoke all on function private.invitation_candidate_code(uuid, uuid),
  private.invitation_opening_available(uuid, uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.manage_private_shortlist(uuid, uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.manage_private_shortlist(uuid, uuid, uuid, text, text) to service_role;
revoke all on function public.employer_private_shortlist(), public.student_invitation_inbox(),
  public.respond_to_internship_invitation(uuid, text) from public, anon, authenticated, service_role;
grant execute on function public.employer_private_shortlist(), public.student_invitation_inbox(),
  public.respond_to_internship_invitation(uuid, text) to authenticated;
