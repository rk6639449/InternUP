-- Live matching uses current terms and does not mutate stored match/offer history.
-- New profiles can explicitly leave their academic year unknown.
alter table public.student_profiles alter column academic_year drop not null;

create function private.fixed_match_student(p_student uuid, p_projection_id text)
returns jsonb language sql stable set search_path = pg_catalog, public as $$
  select jsonb_build_object(
    'id', p_projection_id, 'academicYear', s.academic_year, 'programId', s.academic_program_id,
    'interests', coalesce((select jsonb_agg(i.skill_category_id)
      from public.student_interests i join public.skill_categories c on c.id = i.skill_category_id and c.is_active
      where i.student_profile_id = p_student), '[]'::jsonb),
    'skills', coalesce((select jsonb_agg(claim.skill_id)
      from public.student_skills claim join public.skills sk on sk.id = claim.skill_id and sk.is_active
      where claim.student_profile_id = p_student), '[]'::jsonb),
    'availability', coalesce((select jsonb_agg(jsonb_build_object(
      'start', a.starts_on, 'end', a.ends_on_exclusive, 'maxHours', a.max_weekly_hours, 'preferredHours', a.preferred_weekly_hours
    ) order by a.starts_on, a.id) from public.student_availability a where a.student_profile_id = p_student), '[]'::jsonb),
    'blackouts', coalesce((select jsonb_agg(jsonb_build_object('start', b.starts_on, 'end', b.ends_on_exclusive)) from (
      select d.starts_on, d.ends_on_exclusive from public.student_blackout_dates d where d.student_profile_id = p_student
      union
      select d.starts_on, d.ends_on_exclusive from public.academic_blackout_periods d
      join public.academic_calendars c on c.id = d.academic_calendar_id
      where c.college_id = s.college_id and c.academic_year = s.academic_year
        and (c.academic_program_id is null or c.academic_program_id = s.academic_program_id)
        and (s.semester is null or c.semester = s.semester)
    ) b), '[]'::jsonb),
    'commitments', coalesce((select jsonb_agg(jsonb_build_object('start', b.starts_on, 'end', b.ends_on_exclusive)) from (
      select c.starts_on, c.ends_on_exclusive from public.internship_commitments c
      where c.student_profile_id = p_student and c.status in ('active', 'disputed')
      union
      select o.offered_start_date, o.offered_end_date_exclusive from public.internship_offers o
      where o.student_profile_id = p_student and o.status = 'accepted'
        and not exists (select 1 from public.internship_commitments c where c.internship_offer_id = o.id)
    ) b), '[]'::jsonb),
    'preferences', jsonb_build_object(
      'maxHours', p.maximum_weekly_hours,
      'preferredWeeks', p.preferred_duration_weeks, 'preferredHours', p.preferred_weekly_hours,
      'minimumPay', p.minimum_stipend_paise, 'targetPay', p.target_stipend_paise, 'stipendBasis', p.stipend_basis,
      'preferredModes', coalesce(p.preferred_work_modes, '{}'), 'acceptableModes', coalesce(p.acceptable_work_modes, '{}'),
      'preferredDistricts', coalesce(p.preferred_districts, '{}'),
      'requiredDistricts', case when jsonb_typeof(p.non_negotiable_requirements->'requiredDistricts') = 'array'
        then p.non_negotiable_requirements->'requiredDistricts' else '[]'::jsonb end,
      'ppo', p.ppo_preference, 'requiredAcademicHours', coalesce(p.required_academic_hours, 0),
      'academicHoursMandatory', coalesce(p.non_negotiable_requirements->'academicHoursMandatory' = 'true'::jsonb, false)
    )
  )
  from public.student_profiles s left join public.student_preferences p on p.student_profile_id = s.profile_id
  where s.profile_id = p_student;
$$;

create function public.fixed_match_my_profile()
returns jsonb language sql stable security definer set search_path = pg_catalog, public, private as $$
  select private.fixed_match_student(auth.uid(), auth.uid()::text)
  where private.current_role() = 'student';
$$;

create function public.fixed_match_openings()
returns setof jsonb language sql stable security definer set search_path = pg_catalog, public, private as $$
  select jsonb_build_object(
    'id', i.id, 'versionId', t.id, 'title', t.title, 'description', t.description, 'employer', e.organization_name,
    'demo', t.additional_terms ? 'demoSeed', 'status', i.status, 'employerActive', true, 'verified', true,
    'positions', i.available_positions - (
      select count(*) from public.internship_commitments c
      where c.internship_id = i.id and c.status in ('active', 'disputed')
    ) - (
      select count(*) from public.internship_offers o
      where o.internship_id = i.id and o.status = 'accepted'
        and not exists (select 1 from public.internship_commitments c where c.internship_offer_id = o.id)
    ),
    'start', t.joining_date, 'end', t.end_date_exclusive, 'weeks', t.duration_weeks,
    'hours', t.hours_per_week, 'totalHours', t.total_internship_hours,
    'pay', t.guaranteed_stipend_paise, 'paid', t.paid_status = 'paid', 'basis', t.stipend_basis,
    'mode', t.work_mode, 'district', t.district, 'city', t.city,
    'ppo', t.ppo, 'ppoConditions', t.ppo_conditions, 'academicYears', t.eligible_academic_years,
    'programIds', coalesce((select jsonb_agg(r.academic_program_id) from public.internship_program_requirements r where r.internship_id = i.id), '[]'::jsonb),
    'categories', coalesce((select jsonb_agg(c.skill_category_id)
      from public.internship_term_categories c join public.skill_categories sc on sc.id = c.skill_category_id and sc.is_active
      where c.internship_terms_version_id = t.id), '[]'::jsonb),
    'skills', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'required', r.is_required) order by s.name)
      from public.internship_skill_requirements r join public.skills s on s.id = r.skill_id
      where r.internship_terms_version_id = t.id), '[]'::jsonb)
  )
  from public.internships i
  join public.internship_terms_versions t on t.id = i.current_terms_version_id and t.internship_id = i.id
  join public.employer_profiles e on e.id = i.employer_profile_id and e.verification_status = 'verified'
  where i.status = 'published' and i.available_positions > 0
    and exists (
      select 1 from public.employer_memberships m join public.profiles p on p.id = m.user_id
      where m.employer_profile_id = e.id and m.is_active and p.role = 'employer' and p.account_status = 'active'
    )
    and (private.current_role() = 'student' or
      (private.current_role() = 'employer' and private.is_employer_member(i.employer_profile_id)))
  order by i.id;
$$;

-- Raw matching inputs are restricted to the server. Each candidate identifier is
-- opaque and scoped to this opening. Private identity columns never enter the DTO.
create function public.fixed_match_candidates(p_viewer uuid, p_internship uuid, p_terms_version uuid)
returns setof jsonb language plpgsql stable security definer set search_path = pg_catalog, public, private as $$
begin
  if auth.role() is distinct from 'service_role' or not exists (
    select 1 from public.internships i
    join public.employer_profiles e on e.id = i.employer_profile_id and e.verification_status = 'verified'
    join public.employer_memberships m on m.employer_profile_id = e.id and m.user_id = p_viewer and m.is_active
    join public.profiles v on v.id = m.user_id and v.role = 'employer' and v.account_status = 'active' and v.onboarding_completed
    where i.id = p_internship and i.status = 'published' and i.current_terms_version_id = p_terms_version
  ) then
    raise exception 'Opening is unavailable for candidate matching' using errcode = '42501';
  end if;

  return query
    select private.fixed_match_student(s.profile_id,
      encode(sha256(convert_to(p_internship::text || ':' || s.profile_id::text, 'UTF8')), 'hex'))
    from public.student_profiles s join public.profiles p on p.id = s.profile_id
    where s.visibility_enabled and p.role = 'student' and p.account_status = 'active' and p.onboarding_completed
    order by s.profile_id;
end;
$$;

revoke all on function private.fixed_match_student(uuid, text) from public, anon, authenticated, service_role;
revoke all on function public.fixed_match_my_profile(), public.fixed_match_openings() from public, anon, authenticated;
revoke all on function public.fixed_match_candidates(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.fixed_match_my_profile(), public.fixed_match_openings() to authenticated;
grant execute on function public.fixed_match_candidates(uuid, uuid, uuid) to service_role;
