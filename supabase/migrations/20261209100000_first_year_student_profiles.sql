-- Academic year remains profile information. Accept first-year student profiles.
alter table public.student_profiles drop constraint student_profiles_academic_year_check;
alter table public.student_profiles add constraint student_profiles_academic_year_check
  check (academic_year between 1 and 8);
