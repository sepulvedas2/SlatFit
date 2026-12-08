-- Fields the setup screen saves and the app reads, which were never created.
alter table public.user_profiles
  add column if not exists fitness_level text,
  add column if not exists theme_preference text,
  add column if not exists daily_calorie_target integer,
  add column if not exists protein_target integer,
  add column if not exists carbs_target integer,
  add column if not exists fats_target integer;

notify pgrst, 'reload schema';
