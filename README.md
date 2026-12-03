# Beat Last

A phone-first log for one person: lifts compared with the last session, calorie and protein targets, bodyweight, a daily progress photo, scripture study, and morning and evening prayer. The iPhone and the Mac share one Supabase log.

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

- **Lifts.** A session is exercises and sets of weight × reps. Each exercise shows the last session’s best set (heaviest weight, then most reps). A set can be marked Beat last, Weight PR, or estimated 1RM PR (Epley: weight × (1 + reps / 30)).
- **Food.** Calories and protein against 3,400 kcal and 152 g. You can type the numbers, import a MacroFactor CSV, or POST them from a Shortcut.
- **Bodyweight.** One number per day, in pounds, plus a start weight and a goal weight.
- **Photo.** One progress photo per day, with a swipe timeline and a side-by-side compare.
- **Scripture, morning prayer, evening prayer.** Scripture has an optional note and is not a page count.
- **Habits.** Water starts as a counter (goal 128 oz). You can rename, delete, or add habits.
- **Cardio.** Type and minutes.

## MacroFactor

MacroFactor has no public API. The Shortcuts action **Macros Remaining** reads today’s consumed totals. `energy` is kcal. Protein, carbs, and fat are grams. That payload does not include scale weight. **Log by JSON** writes food into MacroFactor and does not read totals.

The Shortcut calls Supabase directly, so it does not need this Next.js server:

`POST https://efjwkrrbrhwdqpsionzs.supabase.co/rest/v1/rpc/post_nutrition`

Headers:

- `apikey`: the publishable key
- `Authorization`: `Bearer` plus the same publishable key
- `Content-Type`: `application/json`

Body:

```json
{"p_token":"YOUR_TOKEN","p_calories":2480,"p_protein":140,"p_carbs":260,"p_fat":72}
```

Create the token in More. It is shown once. Omit `p_date` to file the numbers on Denver’s current day. A weight-only body is `{"p_token":"YOUR_TOKEN","p_weight":184.6}`. Add `"p_weight_unit":"kg"` when the number is kilograms.

CSV import is under More. Quick Export or a food log both work. Food-log rows are summed per day. A `Weight (kg)` column is converted to pounds.

## Database

Project `efjwkrrbrhwdqpsionzs`, region `us-west-2`. Tables: `profiles`, `days`, `habits`, `habit_logs`, `lift_sessions`, `lift_exercises`, `lift_sets`, `cardio_sessions`. Photos are in the private `progress-photos` bucket. Row security is on. The app reads and writes the one existing owner and does not sign in.

The browser only has the anon key, so those reads and writes stay blocked until `supabase/anon-owner.sql` is run once in the Supabase SQL editor. That script adds anon policies for that owner only. It does not run from the app, and it does not create a database.
