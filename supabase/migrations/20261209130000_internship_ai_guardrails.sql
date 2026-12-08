-- Rolling per-account limits. Request admission and each upstream attempt have
-- separate budgets. Only trusted server code can reserve usage.
create table private.internship_ai_usage (
  actor_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('request', 'provider')),
  used_at timestamptz not null
);
create index internship_ai_usage_window_idx on private.internship_ai_usage (actor_id, kind, used_at);
create index internship_ai_usage_retention_idx on private.internship_ai_usage (used_at);
alter table private.internship_ai_usage enable row level security;
revoke all on private.internship_ai_usage from public, anon, authenticated, service_role;

create function public.reserve_internship_ai_usage(
  p_actor uuid, p_employer uuid, p_kind text, p_per_minute integer, p_per_day integer
) returns integer language plpgsql security definer
set search_path = pg_catalog, public, private, auth as $$
declare
  checked_at timestamptz;
  minute_count integer;
  day_count integer;
  first_minute timestamptz;
  first_day timestamptz;
  retry_after integer := 0;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'Server authorization required' using errcode = '42501';
  end if;
  if p_kind is null or p_kind not in ('request', 'provider')
    or p_per_minute is null or p_per_minute not between 1 and 5 or p_per_day is null or p_per_day not between 1 and 50 then
    raise exception 'Invalid usage limits' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.profiles p
    join public.employer_memberships m on m.user_id = p.id and m.is_active
    where p.id = p_actor and p.role = 'employer' and p.account_status = 'active'
      and m.employer_profile_id = p_employer and m.membership_role in ('owner','recruiter')
  ) then
    raise exception 'Active employer membership required' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('internship-ai:' || p_actor::text || ':' || p_kind, 0));
  checked_at := clock_timestamp();
  delete from private.internship_ai_usage
    where actor_id = p_actor and kind = p_kind and used_at <= checked_at - interval '24 hours';
  select count(*) filter (where used_at > checked_at - interval '1 minute'),
         min(used_at) filter (where used_at > checked_at - interval '1 minute'),
         count(*), min(used_at)
    into minute_count, first_minute, day_count, first_day
    from private.internship_ai_usage where actor_id = p_actor and kind = p_kind;

  if minute_count >= p_per_minute then
    retry_after := greatest(retry_after, ceil(extract(epoch from first_minute + interval '1 minute' - checked_at))::integer);
  end if;
  if day_count >= p_per_day then
    retry_after := greatest(retry_after, ceil(extract(epoch from first_day + interval '24 hours' - checked_at))::integer);
  end if;
  if retry_after > 0 then return retry_after; end if;
  insert into private.internship_ai_usage(actor_id, kind, used_at) values (p_actor, p_kind, checked_at);
  return 0;
end;
$$;
revoke all on function public.reserve_internship_ai_usage(uuid, uuid, text, integer, integer) from public, anon, authenticated;
grant execute on function public.reserve_internship_ai_usage(uuid, uuid, text, integer, integer) to service_role;

-- Keep monitoring useful when an account continues to send requests past its cap.
create unique index internship_ai_rate_limit_audit_minute
  on public.audit_logs (actor_profile_id, date_trunc('minute', created_at at time zone 'UTC'))
  where action = 'internship.ai.rate_limited';

-- New versions are written only by the trusted publisher after final server-side
-- Pakka Terms checks. Preserve ownership, catalog validation, versioning and review.
create function public.publish_reviewed_internship(p_actor uuid, p_internship_id uuid, p_terms jsonb)
returns uuid language plpgsql security definer
set search_path = pg_catalog, public, private, auth as $$
declare
  employer_id uuid;
  version_id uuid;
  version_number integer;
  required_skills jsonb;
  trainable_skills jsonb;
  category_ids uuid[];
  review_required boolean;
  joining date;
  weeks smallint;
  weekly_hours smallint;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'Server authorization required' using errcode = '42501';
  end if;
  select m.employer_profile_id into employer_id
    from public.internships i
    join public.employer_memberships m on m.employer_profile_id = i.employer_profile_id
    join public.profiles p on p.id = m.user_id
    join public.employer_profiles e on e.id = i.employer_profile_id
    where i.id = p_internship_id and i.status = 'draft'
      and p.id = p_actor and p.role = 'employer' and p.account_status = 'active'
      and m.is_active and m.membership_role in ('owner','recruiter') and e.verification_status = 'verified'
    for update of i for share of p,m,e;
  if not found then
    raise exception 'Only a verified and authorized employer may publish this draft' using errcode = '42501';
  end if;

  if jsonb_typeof(p_terms) is distinct from 'object' or p_terms->'terms_confirmed' is distinct from 'true'::jsonb
    or length(btrim(coalesce(p_terms->>'title',''))) not between 3 and 160
    or length(btrim(coalesce(p_terms->>'description',''))) not between 20 and 12000
    or coalesce(p_terms->>'available_positions','') !~ '^[0-9]{1,3}$'
    or (p_terms->>'available_positions')::integer not between 1 and 100
    or coalesce(p_terms->>'joining_date','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
    or coalesce(p_terms->>'duration_weeks','') !~ '^[0-9]{1,3}$'
    or coalesce(p_terms->>'hours_per_week','') !~ '^[0-9]{1,3}$'
    or coalesce(p_terms->>'work_mode','') not in ('remote','hybrid','onsite')
    or (p_terms->>'work_mode' <> 'remote' and btrim(coalesce(p_terms->>'district','')) = '')
    or coalesce(p_terms->>'paid_status','') not in ('paid','unpaid')
    or coalesce(p_terms->>'guaranteed_stipend_paise','') !~ '^[0-9]{1,16}$'
    or coalesce(p_terms->>'ppo','') not in ('available','not_available','case_by_case')
    or (p_terms->>'ppo' in ('available','case_by_case') and btrim(coalesce(p_terms->>'ppo_conditions','')) = '') then
    raise exception 'Required internship terms are incomplete' using errcode = '22023';
  end if;
  if jsonb_typeof(p_terms->'responsibilities') is distinct from 'array'
    or jsonb_typeof(p_terms->'learning_objectives') is distinct from 'array' then
    raise exception 'Required internship terms are incomplete' using errcode = '22023';
  end if;
  if jsonb_array_length(p_terms->'responsibilities') not between 1 and 30
    or jsonb_array_length(p_terms->'learning_objectives') not between 1 and 20
    or exists (
      select 1 from jsonb_array_elements((p_terms->'responsibilities') || (p_terms->'learning_objectives')) as item(value)
      where jsonb_typeof(item.value) <> 'string' or length(btrim(item.value #>> '{}')) not between 3 and 500
    ) then
    raise exception 'Invalid responsibilities or learning objectives' using errcode = '22023';
  end if;

  joining := (p_terms->>'joining_date')::date;
  weeks := (p_terms->>'duration_weeks')::smallint;
  weekly_hours := (p_terms->>'hours_per_week')::smallint;
  if weeks not between 1 and 104 or weekly_hours not between 1 and 168
    or (p_terms->>'paid_status' = 'paid' and ((p_terms->>'guaranteed_stipend_paise')::bigint <= 0
      or coalesce(p_terms->>'stipend_basis','') not in ('hour','month','total')
      or coalesce(p_terms->>'stipend_frequency','') not in ('weekly','monthly','one_time','end_of_internship')))
    or (p_terms->>'paid_status' = 'unpaid' and ((p_terms->>'guaranteed_stipend_paise')::bigint <> 0
      or p_terms->>'stipend_basis' is not null or p_terms->>'stipend_frequency' is not null)) then
    raise exception 'Invalid schedule or stipend terms' using errcode = '22023';
  end if;

  required_skills := coalesce(p_terms->'required_skill_ids','[]'::jsonb);
  trainable_skills := coalesce(p_terms->'trainable_skill_ids','[]'::jsonb);
  category_ids := array(select value::uuid from jsonb_array_elements_text(coalesce(p_terms->'skill_category_ids','[]'::jsonb)));
  perform private.validate_taxonomy_selection(category_ids,
    array(select value from jsonb_array_elements_text(required_skills)) ||
    array(select value from jsonb_array_elements_text(trainable_skills)));

  select coalesce(max(t.version_number),0)+1 into version_number
    from public.internship_terms_versions t where t.internship_id = p_internship_id;
  insert into public.internship_terms_versions (
    internship_id, version_number, title, description, learning_objectives, responsibilities,
    work_mode, district, city, eligible_academic_years,
    earliest_start_date, latest_start_date, min_duration_weeks, preferred_duration_weeks,
    max_duration_weeks, min_weekly_hours, preferred_weekly_hours, max_weekly_hours,
    min_total_hours, max_total_hours, paid_status, guaranteed_stipend_paise, stipend_basis,
    stipend_frequency, ppo, ppo_conditions, student_charges_paise, additional_terms
  ) values (
    p_internship_id, version_number, p_terms->>'title', p_terms->>'description',
    array(select jsonb_array_elements_text(p_terms->'learning_objectives')),
    array(select jsonb_array_elements_text(p_terms->'responsibilities')),
    (p_terms->>'work_mode')::public.work_mode, nullif(p_terms->>'district',''), nullif(p_terms->>'city',''),
    array[2,3,4,5,6,7,8]::smallint[],
    joining, joining, weeks, weeks, weeks, weekly_hours, weekly_hours, weekly_hours,
    weeks * weekly_hours, weeks * weekly_hours, p_terms->>'paid_status', (p_terms->>'guaranteed_stipend_paise')::bigint,
    (p_terms->>'stipend_basis')::public.stipend_basis, (p_terms->>'stipend_frequency')::public.stipend_frequency,
    (p_terms->>'ppo')::public.ppo_status, nullif(p_terms->>'ppo_conditions',''), 0,
    coalesce(p_terms->'additional_terms','{}'::jsonb)
  ) returning id into version_id;
  insert into public.internship_skill_requirements (internship_terms_version_id, skill_id, is_required, is_trainable)
    select version_id, req.value, true, false from jsonb_array_elements_text(required_skills) req
    on conflict do nothing;
  insert into public.internship_skill_requirements (internship_terms_version_id, skill_id, is_required, is_trainable)
    select version_id, train.value, false, true from jsonb_array_elements_text(trainable_skills) train
    on conflict do nothing;
  insert into public.internship_term_categories (internship_terms_version_id, skill_category_id)
    select version_id, c.id from public.skill_categories c where c.id = any(category_ids);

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
        jsonb_build_object('codes', p_terms->'additional_terms'->'pakkaCodes', 'warnings', p_terms->'additional_terms'->'pakkaWarnings'));
  end if;
  insert into public.audit_logs(actor_profile_id, action, entity_type, entity_id)
    values(p_actor, case when review_required then 'internship.review_requested' else 'internship.published' end, 'internship', p_internship_id);
  return version_id;
end;
$$;
revoke all on function public.publish_reviewed_internship(uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.publish_reviewed_internship(uuid, uuid, jsonb) to service_role;
