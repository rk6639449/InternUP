-- Employer pages use opening-scoped summaries. Raw tables contain stable
-- student identifiers that must never be exposed through employer Data API reads.
alter policy match_interests_read_parties on public.match_interests using (
  (student_profile_id = auth.uid() and private.is_active_user()) or private.is_platform_admin()
);
alter policy offers_read_parties on public.internship_offers using (
  (student_profile_id = auth.uid() and private.is_active_user()) or private.is_platform_admin()
);
alter policy commitments_read_parties on public.internship_commitments using (
  (student_profile_id = auth.uid() and private.is_active_user()) or private.is_platform_admin()
);
alter policy offer_events_read_parties on public.offer_events using (
  private.is_platform_admin() or exists (
    select 1 from public.internship_offers o where o.id = internship_offer_id
      and o.student_profile_id = auth.uid() and private.is_active_user()
  )
);

create function public.employer_offer_history()
returns table (id uuid, internship_id uuid, title text, status text, expires_at timestamptz, accepted_at timestamptz)
language sql stable security definer set search_path = pg_catalog, public as $$
  select o.id, o.internship_id, coalesce(t.title, 'Internship offer'), o.status::text, o.expires_at, o.accepted_at
  from public.internship_offers o
  join public.internships i on i.id = o.internship_id
  left join public.internship_terms_versions t on t.id = o.internship_terms_version_id
  where private.is_employer_member(i.employer_profile_id)
  order by o.created_at desc, o.id;
$$;
revoke all on function public.employer_offer_history() from public, anon, authenticated, service_role;
grant execute on function public.employer_offer_history() to authenticated;
