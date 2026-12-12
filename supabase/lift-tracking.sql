-- Workout titles and double-progression targets for the existing lift log.
-- Project: efjwkrrbrhwdqpsionzs
-- Owner:   7be5d00d-2479-4171-bd7f-70ff38746e07
--
-- The app does not run this file. Paste it into the Supabase SQL editor and run it.
-- Safe to run more than once. It only adds columns and checks on the lift tables
-- that already exist. It does not create a database, change the owner, rewrite
-- rows, or touch food, habit, photo, or profile columns.
-- Existing anon policies already cover every row in these tables, so new columns
-- stay limited to that one owner.

begin;

alter table public.lift_sessions
  add column if not exists title text not null default '',
  add column if not exists template_key text;

alter table public.lift_exercises
  add column if not exists rep_min smallint,
  add column if not exists rep_max smallint,
  add column if not exists target_sets smallint;

comment on column public.lift_sessions.title is
  'Workout name shown in history, such as Push A. Blank on sessions logged before templates.';
comment on column public.lift_sessions.template_key is
  'Built-in 6-day template id (push-a, pull-a, legs-a, push-b, pull-b, legs-b), or null for an ad-hoc workout.';
comment on column public.lift_exercises.rep_min is
  'Double-progression rep floor for this exercise in this workout.';
comment on column public.lift_exercises.rep_max is
  'Double-progression rep ceiling. Every planned set at this number means add weight next time.';
comment on column public.lift_exercises.target_sets is
  'How many sets were planned. Logged sets may be fewer until the workout is finished.';

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'lift_sessions_template_key_check'
      and conrelid = 'public.lift_sessions'::regclass
  ) then
    alter table public.lift_sessions
      add constraint lift_sessions_template_key_check
      check (template_key is null or template_key ~ '^[a-z0-9-]{1,40}$');
  end if;
end $$;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'lift_exercises_rep_range_check'
      and conrelid = 'public.lift_exercises'::regclass
  ) then
    alter table public.lift_exercises
      add constraint lift_exercises_rep_range_check
      check (
        (rep_min is null or rep_min between 1 and 100)
        and (rep_max is null or rep_max between 1 and 100)
        and (rep_min is null or rep_max is null or rep_max >= rep_min)
        and (target_sets is null or target_sets between 1 and 20)
      );
  end if;
end $$;

notify pgrst, 'reload schema';

commit;
