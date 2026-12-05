alter table public.profile_cvs
  add column reviewed_at timestamptz,
  alter column page_count drop not null,
  add constraint reviewed_cv_has_neutral_filename
    check (reviewed_at is null or file_name = 'CV');
