-- Open the existing LiftyTracker log to the public anon key.
-- Project: efjwkrrbrhwdqpsionzs
-- Owner:   7be5d00d-2479-4171-bd7f-70ff38746e07
--
-- The app does not run this file. Paste it into the Supabase SQL editor and run it once.
-- It does not create a database, change the owner id, or grant access to any other row.
-- Existing authenticated policies stay in place.

begin;

drop policy if exists "anon owner profile read" on public.profiles;
drop policy if exists "anon owner profile update" on public.profiles;
create policy "anon owner profile read"
  on public.profiles
  for select
  to anon
  using (id = '7be5d00d-2479-4171-bd7f-70ff38746e07'::uuid);
create policy "anon owner profile update"
  on public.profiles
  for update
  to anon
  using (id = '7be5d00d-2479-4171-bd7f-70ff38746e07'::uuid)
  with check (id = '7be5d00d-2479-4171-bd7f-70ff38746e07'::uuid);

drop policy if exists "anon owner days" on public.days;
create policy "anon owner days"
  on public.days
  for all
  to anon
  using (user_id = '7be5d00d-2479-4171-bd7f-70ff38746e07'::uuid)
  with check (user_id = '7be5d00d-2479-4171-bd7f-70ff38746e07'::uuid);

drop policy if exists "anon owner habits" on public.habits;
create policy "anon owner habits"
  on public.habits
  for all
  to anon
  using (user_id = '7be5d00d-2479-4171-bd7f-70ff38746e07'::uuid)
  with check (user_id = '7be5d00d-2479-4171-bd7f-70ff38746e07'::uuid);

drop policy if exists "anon owner habit logs" on public.habit_logs;
create policy "anon owner habit logs"
  on public.habit_logs
  for all
  to anon
  using (user_id = '7be5d00d-2479-4171-bd7f-70ff38746e07'::uuid)
  with check (user_id = '7be5d00d-2479-4171-bd7f-70ff38746e07'::uuid);

drop policy if exists "anon owner lift sessions" on public.lift_sessions;
create policy "anon owner lift sessions"
  on public.lift_sessions
  for all
  to anon
  using (user_id = '7be5d00d-2479-4171-bd7f-70ff38746e07'::uuid)
  with check (user_id = '7be5d00d-2479-4171-bd7f-70ff38746e07'::uuid);

drop policy if exists "anon owner lift exercises" on public.lift_exercises;
create policy "anon owner lift exercises"
  on public.lift_exercises
  for all
  to anon
  using (user_id = '7be5d00d-2479-4171-bd7f-70ff38746e07'::uuid)
  with check (user_id = '7be5d00d-2479-4171-bd7f-70ff38746e07'::uuid);

drop policy if exists "anon owner lift sets" on public.lift_sets;
create policy "anon owner lift sets"
  on public.lift_sets
  for all
  to anon
  using (user_id = '7be5d00d-2479-4171-bd7f-70ff38746e07'::uuid)
  with check (user_id = '7be5d00d-2479-4171-bd7f-70ff38746e07'::uuid);

drop policy if exists "anon owner cardio" on public.cardio_sessions;
create policy "anon owner cardio"
  on public.cardio_sessions
  for all
  to anon
  using (user_id = '7be5d00d-2479-4171-bd7f-70ff38746e07'::uuid)
  with check (user_id = '7be5d00d-2479-4171-bd7f-70ff38746e07'::uuid);

drop policy if exists "anon progress photos read" on storage.objects;
drop policy if exists "anon progress photos insert" on storage.objects;
drop policy if exists "anon progress photos update" on storage.objects;
drop policy if exists "anon progress photos delete" on storage.objects;

create policy "anon progress photos read"
  on storage.objects
  for select
  to anon
  using (
    bucket_id = 'progress-photos'
    and split_part(name, '/', 1) = '7be5d00d-2479-4171-bd7f-70ff38746e07'
  );

create policy "anon progress photos insert"
  on storage.objects
  for insert
  to anon
  with check (
    bucket_id = 'progress-photos'
    and split_part(name, '/', 1) = '7be5d00d-2479-4171-bd7f-70ff38746e07'
  );

create policy "anon progress photos update"
  on storage.objects
  for update
  to anon
  using (
    bucket_id = 'progress-photos'
    and split_part(name, '/', 1) = '7be5d00d-2479-4171-bd7f-70ff38746e07'
  )
  with check (
    bucket_id = 'progress-photos'
    and split_part(name, '/', 1) = '7be5d00d-2479-4171-bd7f-70ff38746e07'
  );

create policy "anon progress photos delete"
  on storage.objects
  for delete
  to anon
  using (
    bucket_id = 'progress-photos'
    and split_part(name, '/', 1) = '7be5d00d-2479-4171-bd7f-70ff38746e07'
  );

commit;
