-- Users may read their own subscription but never write it. Access is granted
-- only by the backend, which uses the service role and bypasses RLS.
begin;

alter table public.subscriptions enable row level security;

do $$
declare
  policy_name text;
begin
  for policy_name in
    select policyname from pg_policies
    where schemaname = 'public' and tablename = 'subscriptions'
  loop
    execute format('drop policy if exists %I on public.subscriptions', policy_name);
  end loop;
end $$;

create policy subscriptions_select_own on public.subscriptions
  for select using (user_id = auth.uid());

revoke insert, update, delete on public.subscriptions from anon, authenticated;

commit;
