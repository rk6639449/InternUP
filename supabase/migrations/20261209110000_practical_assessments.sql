alter table public.assessment_tasks
  add column skill_id text references public.skills(id) on delete restrict,
  add column language text check (language in ('en', 'hi')),
  add column generation_token uuid,
  add column generated_by uuid references public.student_profiles(profile_id) on delete restrict,
  add constraint assessment_skill_language_pair check ((skill_id is null) = (language is null)),
  add unique (skill_id, language);

alter table public.assessment_submissions
  alter column submitted_at drop not null,
  alter column submitted_at drop default,
  add column started_at timestamptz not null default now(),
  add column skill_id text references public.skills(id) on delete restrict,
  add column evaluation_status text not null default 'legacy',
  add column evaluation_started_at timestamptz,
  add column graded_at timestamptz,
  add column grading jsonb,
  add constraint submission_evaluation_state check (
    (evaluation_status = 'legacy' and skill_id is null and submitted_at is not null)
    or (skill_id is not null and (
      (evaluation_status = 'draft' and submitted_at is null and grading is null and graded_at is null)
      or (evaluation_status in ('pending', 'evaluating', 'failed') and submitted_at is not null and grading is null and graded_at is null)
      or (evaluation_status = 'complete' and submitted_at is not null and jsonb_typeof(grading) = 'object' and graded_at is not null)
    ))
  );

create unique index skill_assessment_open_attempt_idx on public.assessment_submissions(student_profile_id, skill_id)
  where evaluation_status in ('draft', 'pending', 'evaluating', 'failed');
create index skill_assessment_attempts_idx on public.assessment_submissions(student_profile_id, skill_id, started_at desc);
create index skill_assessment_generation_idx on public.assessment_tasks(generated_by, updated_at desc) where generated_by is not null;

-- The rubric contains private MCQ keys, grading references and rubric instructions.
revoke select on public.assessment_tasks, public.assessment_task_versions, public.assessment_task_capabilities from anon, authenticated;
grant select (id, skill_id, language, status, current_version_id) on public.assessment_tasks to authenticated;
revoke insert (student_profile_id, task_version_id, answer_text) on public.assessment_submissions from authenticated;
revoke insert, update, delete on public.assessment_submissions from anon, authenticated;
drop policy submissions_insert_self on public.assessment_submissions;

-- Profile consent does not authorize direct access to raw quotes or their metadata.
revoke select on public.skill_evidence from anon, authenticated;
grant select (id, student_profile_id, skill_id, submission_id, evidence_level, review_status, score, assessed_at, expires_at)
  on public.skill_evidence to authenticated;

create function private.protect_assessment_submission()
returns trigger language plpgsql set search_path = pg_catalog as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Assessment attempts cannot be deleted' using errcode = '55000';
  end if;
  if (old.id, old.student_profile_id, old.task_version_id, old.skill_id, old.started_at)
      is distinct from (new.id, new.student_profile_id, new.task_version_id, new.skill_id, new.started_at)
    or old.evaluation_status in ('complete', 'legacy')
    or (old.submitted_at is not null and (new.submitted_at, new.answer_text) is distinct from (old.submitted_at, old.answer_text)) then
    raise exception 'Submitted assessment data is immutable' using errcode = '55000';
  end if;
  return new;
end;
$$;
drop trigger assessment_submissions_immutable on public.assessment_submissions;
create trigger assessment_submissions_immutable before update or delete on public.assessment_submissions
  for each row execute function private.protect_assessment_submission();

create function public.start_skill_assessment(p_student uuid, p_skill text, p_language text, p_cooldown_hours integer)
returns jsonb language plpgsql set search_path = pg_catalog, public as $$
declare
  v_task public.assessment_tasks%rowtype;
  v_category uuid;
  v_attempt uuid;
  v_token uuid;
begin
  if p_language not in ('en', 'hi') or p_cooldown_hours not between 1 and 720 or not exists (
    select 1 from public.student_profiles s join public.profiles p on p.id = s.profile_id
    where s.profile_id = p_student and p.role = 'student' and p.account_status = 'active' and p.onboarding_completed
  ) then
    raise exception 'Assessment unavailable' using errcode = '42501';
  end if;
  select sk.category_id into v_category from public.skills sk join public.skill_categories c on c.id = sk.category_id
    where sk.id = p_skill and sk.is_active and c.is_active;
  if v_category is null then return jsonb_build_object('status', 'invalid'); end if;

  perform pg_advisory_xact_lock(hashtextextended('assessment-student:' || p_student::text, 0));
  select id into v_attempt from public.assessment_submissions where student_profile_id = p_student and skill_id = p_skill
    and evaluation_status in ('draft', 'pending', 'evaluating', 'failed');
  if v_attempt is not null then return jsonb_build_object('attemptId', v_attempt); end if;
  if exists (select 1 from public.assessment_submissions where student_profile_id = p_student and skill_id = p_skill
    and graded_at > now() - make_interval(hours => p_cooldown_hours)) then
    return jsonb_build_object('status', 'cooldown');
  end if;
  if (select count(*) from public.assessment_submissions where student_profile_id = p_student and started_at > now() - interval '1 hour') >= 12 then
    return jsonb_build_object('status', 'rate');
  end if;

  perform pg_advisory_xact_lock(hashtextextended('assessment-task:' || p_skill || ':' || p_language, 0));
  select * into v_task from public.assessment_tasks where skill_id = p_skill and language = p_language;
  if (v_task.status is null or v_task.status = 'draft') and p_language <> 'en' then
    -- The prepared English version stays usable if Gemini is unavailable for translation.
    select * into v_task from public.assessment_tasks where skill_id = p_skill and language = 'en' and status = 'approved';
    if not found then select * into v_task from public.assessment_tasks where skill_id = p_skill and language = p_language; end if;
  end if;

  if v_task.status = 'retired' then return jsonb_build_object('status', 'unavailable'); end if;
  if v_task.current_version_id is null then
    if v_task.generation_token is not null and v_task.updated_at > now() - interval '90 seconds' then
      return jsonb_build_object('status', 'preparing');
    end if;
    if (select count(*) from public.assessment_tasks where generated_by = p_student and updated_at > now() - interval '1 hour') >= 5 then
      return jsonb_build_object('status', 'rate');
    end if;
    v_token := gen_random_uuid();
    insert into public.assessment_tasks(category_id, skill_id, language, generation_token, generated_by)
      values (v_category, p_skill, p_language, v_token, p_student)
      on conflict (skill_id, language) do update set generation_token = v_token, generated_by = p_student;
    return jsonb_build_object('generationToken', v_token);
  end if;

  insert into public.assessment_submissions(student_profile_id, task_version_id, skill_id, answer_text, evaluation_status)
    values (p_student, v_task.current_version_id, p_skill, '{}', 'draft') returning id into v_attempt;
  return jsonb_build_object('attemptId', v_attempt);
end;
$$;

create function public.store_skill_assessment(p_skill text, p_language text, p_token uuid, p_quiz jsonb)
returns uuid language plpgsql set search_path = pg_catalog, public as $$
declare
  v_task public.assessment_tasks%rowtype;
  v_version uuid;
begin
  if p_language not in ('en', 'hi') or p_quiz->>'skillId' is distinct from p_skill
    or p_quiz->>'rubricVersion' is distinct from 'practical-v1' then
    raise exception 'Invalid quiz' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('assessment-task:' || p_skill || ':' || p_language, 0));
  if p_token is null then
    insert into public.assessment_tasks(category_id, skill_id, language)
      select category_id, id, p_language from public.skills where id = p_skill and is_active
      on conflict (skill_id, language) do nothing;
  end if;
  select * into v_task from public.assessment_tasks where skill_id = p_skill and language = p_language;
  if v_task.status = 'approved' then return v_task.current_version_id; end if;
  if v_task.id is null or v_task.status <> 'draft' or v_task.generation_token is distinct from p_token then
    raise exception 'Assessment generation expired' using errcode = '55000';
  end if;
  insert into public.assessment_task_versions(task_id, version_number, difficulty, scenario, rubric, rubric_version, approved_at)
    values (v_task.id, 1, 2, p_quiz->>'instructions', p_quiz, 'practical-v1', now()) returning id into v_version;
  insert into public.assessment_task_capabilities(task_version_id, skill_id, criterion_id, weight)
    values (v_version, p_skill, 'practical-readiness', 1);
  update public.assessment_tasks set current_version_id = v_version, status = 'approved', generation_token = null where id = v_task.id;
  return v_version;
end;
$$;

create function public.claim_skill_assessment_evaluation(p_student uuid, p_attempt uuid)
returns timestamptz language sql set search_path = pg_catalog, public as $$
  update public.assessment_submissions set evaluation_status = 'evaluating', evaluation_started_at = now()
  where id = p_attempt and student_profile_id = p_student and (
    evaluation_status = 'pending'
    or (evaluation_status = 'failed' and evaluation_started_at <= now() - interval '30 seconds')
    or (evaluation_status = 'evaluating' and evaluation_started_at <= now() - interval '90 seconds')
  ) returning evaluation_started_at;
$$;

create function public.complete_skill_assessment(p_student uuid, p_attempt uuid, p_claim timestamptz, p_grading jsonb,
  p_score numeric, p_model text, p_quotes text[])
returns boolean language plpgsql set search_path = pg_catalog, public as $$
declare v_attempt public.assessment_submissions%rowtype;
begin
  update public.assessment_submissions set evaluation_status = 'complete', graded_at = now(), grading = p_grading
    where id = p_attempt and student_profile_id = p_student and evaluation_status = 'evaluating' and evaluation_started_at = p_claim
    returning * into v_attempt;
  if v_attempt.id is null then return false; end if;
  insert into public.skill_evidence(student_profile_id, skill_id, submission_id, evidence_level, review_status, score,
    evidence_excerpts, rubric_version, assessor_model_version, assessed_at)
    select p_student, v_attempt.skill_id, p_attempt, 'demonstrated', 'accepted', p_score, p_quotes, rubric_version, p_model, v_attempt.graded_at
    from public.assessment_task_versions where id = v_attempt.task_version_id;
  return true;
end;
$$;

revoke all on function private.protect_assessment_submission() from public, anon, authenticated;
revoke all on function public.start_skill_assessment(uuid, text, text, integer), public.store_skill_assessment(text, text, uuid, jsonb),
  public.claim_skill_assessment_evaluation(uuid, uuid), public.complete_skill_assessment(uuid, uuid, timestamptz, jsonb, numeric, text, text[])
  from public, anon, authenticated;
grant execute on function public.start_skill_assessment(uuid, text, text, integer), public.store_skill_assessment(text, text, uuid, jsonb),
  public.claim_skill_assessment_evaluation(uuid, uuid), public.complete_skill_assessment(uuid, uuid, timestamptz, jsonb, numeric, text, text[])
  to service_role;

create function private.best_matching_assessments(p_student uuid, p_terms_version uuid)
returns jsonb language sql stable set search_path = pg_catalog, public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'skillId', best.skill_id, 'score', best.score, 'assessedAt', best.assessed_at,
    'type', case best.evidence_level when 'human_reviewed' then 'human_reviewed' else 'ai_assessed' end,
    'strengths', case when p_terms_version is null then '[]'::jsonb else coalesce(best.grading->'rubricStrengths', '[]'::jsonb) end
  )), '[]'::jsonb)
  from (
    select distinct on (e.skill_id) e.skill_id, e.score, e.assessed_at, e.evidence_level, a.grading
    from public.skill_evidence e
    left join public.assessment_submissions a on a.id = e.submission_id and a.student_profile_id = e.student_profile_id and a.skill_id = e.skill_id
    where e.student_profile_id = p_student and e.review_status = 'accepted' and (e.expires_at is null or e.expires_at > now())
      and (a.evaluation_status = 'complete' or e.evidence_level = 'human_reviewed')
      and (p_terms_version is null or exists (
        select 1 from public.internship_skill_requirements r
        where r.internship_terms_version_id = p_terms_version and r.skill_id = e.skill_id
      ))
    order by e.skill_id, e.score desc, e.assessed_at desc, e.id
  ) best;
$$;
revoke all on function private.best_matching_assessments(uuid, uuid) from public, anon, authenticated;

create or replace function public.fixed_match_my_profile()
returns jsonb language sql stable security definer set search_path = pg_catalog, public, private as $$
  select private.fixed_match_student(auth.uid(), auth.uid()::text) ||
    jsonb_build_object('evidence', private.best_matching_assessments(auth.uid(), null))
  where private.current_role() = 'student';
$$;

create or replace function public.fixed_match_candidates(p_viewer uuid, p_internship uuid, p_terms_version uuid)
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
    select (private.fixed_match_student(s.profile_id,
      encode(sha256(convert_to(p_internship::text || ':' || s.profile_id::text, 'UTF8')), 'hex')) - array['academicYear', 'programId']) ||
      jsonb_build_object('evidence', private.best_matching_assessments(s.profile_id, p_terms_version))
    from public.student_profiles s join public.profiles p on p.id = s.profile_id
    where s.visibility_enabled and p.role = 'student' and p.account_status = 'active' and p.onboarding_completed
    order by s.profile_id;
end;
$$;
