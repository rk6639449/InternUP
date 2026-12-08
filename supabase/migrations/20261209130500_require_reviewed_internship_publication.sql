-- Apply after the application has switched to publish_reviewed_internship.
-- Existing versions and statuses remain intact. Future versions must come from
-- the server-side Pakka Terms gate.
revoke execute on function public.publish_internship_draft(uuid, jsonb)
  from public, anon, authenticated, service_role;
revoke execute on function public.consume_internship_ai_quota()
  from public, anon, authenticated, service_role;
revoke insert (internship_id, version_number, title, description, learning_objectives,
  responsibilities, mentor_name, mentor_role, work_mode, district, city,
  eligible_academic_years, earliest_start_date, latest_start_date, min_duration_weeks,
  preferred_duration_weeks, max_duration_weeks, min_weekly_hours, preferred_weekly_hours,
  max_weekly_hours, min_total_hours, max_total_hours, paid_status, guaranteed_stipend_paise,
  stipend_basis, stipend_frequency, ppo, ppo_conditions, student_charges_paise, additional_terms)
  on public.internship_terms_versions from authenticated;
drop policy terms_create_draft on public.internship_terms_versions;
