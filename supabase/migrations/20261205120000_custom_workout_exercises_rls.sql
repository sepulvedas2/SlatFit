-- custom_workout_exercises has no user_id column, so the generic owner policy
-- (user_id = auth.uid()) from 20260601161700_owner_id_migration.sql cannot apply.
-- Without a matching policy, saving an AI workout plan failed with:
--   new row violates row-level security policy for table "custom_workout_exercises"
-- Ownership comes from the parent workout instead. custom_workout_id is text
-- while custom_workouts.id is uuid, hence the ::text cast.
begin;

alter table public.custom_workout_exercises enable row level security;

do $$
declare
  policy_name text;
begin
  for policy_name in
    select policyname from pg_policies
    where schemaname = 'public' and tablename = 'custom_workout_exercises'
  loop
    execute format('drop policy if exists %I on public.custom_workout_exercises', policy_name);
  end loop;
end $$;

create policy custom_workout_exercises_owner_all on public.custom_workout_exercises
  for all
  using (
    exists (
      select 1 from public.custom_workouts w
      where w.id::text = custom_workout_exercises.custom_workout_id
        and w.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.custom_workouts w
      where w.id::text = custom_workout_exercises.custom_workout_id
        and w.user_id = auth.uid()
    )
  );

commit;
