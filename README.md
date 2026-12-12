# Beat Last

A phone-first log for one person: lifts compared with the last session, bodyweight, a daily progress photo, scripture study, and morning and evening prayer. Food stays in MacroFactor, outside this app. The iPhone and the Mac share one Supabase log.

This app is a separate unpublished draft. The Origin repo `mitch-smith/beat-last` is the older browser-only version and was not changed. When you want a single published repo, copy this draft onto a new branch of that repo. Do not delete the old repo until you have exported its browser backup, if you still have one.

Days use the America/Denver calendar.

## Run it

```bash
npm install
```

Create `.env.local` (it is gitignored):

```bash
NEXT_PUBLIC_SUPABASE_URL=https://efjwkrrbrhwdqpsionzs.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-publishable-key
```

The publishable key is in the Supabase dashboard for project `efjwkrrbrhwdqpsionzs` (Settings → API). It is safe to ship in the browser. Row security limits every anon request to the one existing owner. Do not put the service role key or the database password in the app.

```bash
npm run dev
```

Open http://127.0.0.1:3847 . The log opens immediately. There is no account screen. Phone and Mac share the one existing log.

```bash
npm test
```

## Phone

The app is a standalone web app (manifest, icons, Apple web-app title `Beat Last`).

1. Deploy it to an HTTPS host. A phone cannot Add to Home Screen from this machine’s localhost.
2. In Vercel, set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`, then deploy.
3. On the iPhone, open that URL in Safari.
4. Share → Add to Home Screen.
5. Open Beat Last from the icon. It uses the same log as the Mac.

## What you can log

- **Lifts.** Monday through Saturday each have a ready-to-start workout (Push A/B, Pull A/B, Legs A/B) with the target sets and rep range on every exercise. A workout can still add, rename, or drop lifts. Where the plan lists two options, one tap switches to the other and each name keeps its own history. Each lift shows last time’s sets and top set beside today’s inputs. A set is marked when it beats that set, beats the last top set, or sets a weight or estimated 1RM PR (Epley: weight × (1 + reps / 30)). Double progression says to add weight only after every planned set hits the top of the rep range. Progress shows the trend, records, and each session.
- **Bodyweight.** One number per day, in pounds, plus a start weight and a goal weight.
- **Photo.** One progress photo per day, with a swipe timeline and a side-by-side compare.
- **Scripture, morning prayer, evening prayer.** Scripture has an optional note and is not a page count.
- **Habits.** Water starts as a counter (goal 128 oz). You can rename, delete, or add habits.
- **Cardio.** Type and minutes.

## Database

Project `efjwkrrbrhwdqpsionzs`, region `us-west-2`. Tables: `profiles`, `days`, `habits`, `habit_logs`, `lift_sessions`, `lift_exercises`, `lift_sets`, `cardio_sessions`. Photos are in the private `progress-photos` bucket. Row security is on. The app reads and writes the one existing owner and does not sign in.

The browser only has the anon key, so those reads and writes stay blocked until `supabase/anon-owner.sql` is run once in the Supabase SQL editor. That script adds anon policies for that owner only. It does not run from the app, and it does not create a database.

Workout names and rep targets need `supabase/lift-tracking.sql` as well. It adds `title` and `template_key` on `lift_sessions`, and `rep_min`, `rep_max`, and `target_sets` on `lift_exercises`. It is safe to run more than once. Run it before using the new logger if those columns are not already there.
