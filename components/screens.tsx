"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { addDays, formatMonthDay, formatWeekday } from "@/lib/dates";
import { STARTER_LIFTS, badgesForSet, bestSet, summarizeExercises, type LiftSession } from "@/lib/lifts";
import { useLog, type DayLog, type Habit } from "./log-context";

function emptyDay(day: string): DayLog {
  return {
    day,
    scripture: false,
    scripture_note: "",
    morning_prayer: false,
    evening_prayer: false,
    note: "",
    calories: null,
    protein: null,
    carbs: null,
    fat: null,
    bodyweight_lb: null,
    nutrition_source: null,
  };
}

export function TodayScreen({ onLifts, onPhotos }: { onLifts: () => void; onPhotos: () => void }) {
  const log = useLog();
  const [selected, setSelected] = useState<string | null>(null);
  const dayKey = selected && selected <= log.today ? selected : log.today;
  const day = log.days.find((item) => item.day === dayKey) ?? emptyDay(dayKey);
  const photo = log.photoUrl(dayKey);
  useEffect(() => { if (log.photos.includes(dayKey)) log.loadPhoto(dayKey); }, [dayKey, log]);
  const lifts = log.sessions.filter((session) => session.day === dayKey);

  async function patch(next: Partial<DayLog>) {
    try { await log.saveDay(dayKey, next); } catch (reason) { alert(reason instanceof Error ? reason.message : "Couldn't save."); }
  }

  return (
    <div className="flex flex-col gap-4">
      <header className="flex items-end justify-between">
        <div>
          <p className="text-[11px] tracking-[0.2em] text-muted-foreground uppercase">Beat Last</p>
          <h1 className="font-serif text-5xl leading-none">{formatWeekday(dayKey)}</h1>
          <p className="text-muted-foreground">{formatMonthDay(dayKey)} · {log.clock} Denver</p>
        </div>
      </header>
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant="outline" className="h-11" onClick={() => setSelected(addDays(dayKey, -1))}>Previous</Button>
        <Button type="button" variant="outline" className="h-11" disabled={dayKey === log.today} onClick={() => setSelected(addDays(dayKey, 1))}>Next</Button>
      </div>

      <section className="overflow-hidden rounded-3xl bg-card ring-1 ring-foreground/10">
        {photo ? (
          <button type="button" className="block w-full" onClick={onPhotos}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photo} alt="Progress photo" className="h-80 w-full object-cover" />
          </button>
        ) : (
          <label className="flex h-80 cursor-pointer flex-col items-center justify-center gap-2 px-6 text-center">
            <span className="font-serif text-4xl">{log.profile?.label_photo ?? "Progress photo"}</span>
            <span className="text-sm text-muted-foreground">Add the picture for this day. It stays in the timeline.</span>
            <input type="file" accept="image/*" className="sr-only" onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void log.uploadPhoto(dayKey, file).catch((reason: unknown) => alert(reason instanceof Error ? reason.message : "Photo failed."));
            }} />
          </label>
        )}
      </section>

      <section className="rounded-3xl bg-card p-4 ring-1 ring-foreground/10">
        <h2 className="font-serif text-2xl">Food</h2>
        <Meter label="Calories" value={day.calories} target={log.profile?.calorie_target ?? 3400} unit="kcal" onCommit={(calories) => patch({ calories })} />
        <Meter label="Protein" value={day.protein} target={log.profile?.protein_target ?? 152} unit="g" onCommit={(protein) => patch({ protein })} />
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Mini label="Carbs" value={day.carbs} onCommit={(carbs) => patch({ carbs })} />
          <Mini label="Fat" value={day.fat} onCommit={(fat) => patch({ fat })} />
        </div>
        <p className="mt-2 text-xs text-muted-foreground">{day.nutrition_source === "shortcut" ? "From the Shortcut" : day.nutrition_source === "csv" ? "From CSV" : "Type today's totals, or send them from MacroFactor."}</p>
      </section>

      <section className="rounded-3xl bg-card p-4 ring-1 ring-foreground/10">
        <h2 className="font-serif text-2xl">Bodyweight</h2>
        <Input className="mt-2 h-12" inputMode="decimal" aria-label="Bodyweight pounds" defaultValue={day.bodyweight_lb ?? ""} key={`${dayKey}-${day.bodyweight_lb ?? "x"}`} onBlur={(event) => {
          const text = event.target.value.trim();
          void patch({ bodyweight_lb: text === "" ? null : Number(text) });
        }} />
        <p className="mt-2 text-sm text-muted-foreground">
          Latest {log.days.find((item) => item.bodyweight_lb != null)?.bodyweight_lb ?? "—"} lb
          {log.profile ? ` · goal ${log.profile.goal_weight} from ${log.profile.start_weight}` : ""}
        </p>
      </section>

      <CheckRow title={log.profile?.label_scripture ?? "Scripture study"} on={day.scripture} onClick={() => patch({ scripture: !day.scripture })} />
      <Textarea key={`${dayKey}-scripture-${day.scripture_note}`} defaultValue={day.scripture_note} placeholder="What you studied" className="min-h-20" onBlur={(event) => {
        if (event.target.value !== day.scripture_note) void patch({ scripture_note: event.target.value });
      }} />
      <CheckRow title={log.profile?.label_morning ?? "Morning prayer"} on={day.morning_prayer} onClick={() => patch({ morning_prayer: !day.morning_prayer })} />
      <CheckRow title={log.profile?.label_evening ?? "Evening prayer"} on={day.evening_prayer} onClick={() => patch({ evening_prayer: !day.evening_prayer })} />

      {log.habits.map((habit) => (
        <HabitRow key={habit.id} habit={habit} day={dayKey} value={log.habitValues[`${dayKey}:${habit.id}`] ?? 0} />
      ))}

      <section className="rounded-3xl bg-card p-4 ring-1 ring-foreground/10">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-2xl">Lifts</h2>
          <Button type="button" className="h-11" onClick={onLifts}>{lifts.length ? "Edit" : "Log session"}</Button>
        </div>
        {lifts.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">No session this day.</p> : lifts.map((session) => (
          <ul key={session.id} className="mt-3 space-y-1 text-sm">
            {session.exercises.map((exercise) => {
              const best = bestSet(exercise.sets);
              return <li key={exercise.name}>{exercise.name}{best ? ` · ${best.weight} × ${best.reps}` : ""}</li>;
            })}
          </ul>
        ))}
      </section>
      <Textarea key={`${dayKey}-note-${day.note}`} placeholder="Note for the day" defaultValue={day.note} className="min-h-16" onBlur={(event) => {
        if (event.target.value !== day.note) void patch({ note: event.target.value });
      }} />
    </div>
  );
}

function Meter({ label, value, target, unit, onCommit }: { label: string; value: number | null; target: number; unit: string; onCommit: (value: number | null) => void }) {
  const pct = value == null || target <= 0 ? 0 : Math.min(100, (value / target) * 100);
  return (
    <label className="mt-3 block">
      <span className="flex items-baseline justify-between text-sm">
        <span>{label}</span>
        <span className="text-muted-foreground">/ {target} {unit}</span>
      </span>
      <Input className="mt-1 h-12" inputMode="decimal" defaultValue={value ?? ""} key={`${label}-${value ?? "empty"}`} onBlur={(event) => {
        const text = event.target.value.trim();
        const next = text === "" ? null : Number(text);
        if (next !== value) onCommit(next);
      }} />
      <Progress value={pct} className="mt-2 [&_[data-slot=progress-track]]:h-2.5" aria-label={label} />
    </label>
  );
}

function Mini({ label, value, onCommit }: { label: string; value: number | null; onCommit: (value: number | null) => void }) {
  return (
    <label className="text-sm">
      {label}
      <Input className="mt-1 h-12" inputMode="decimal" defaultValue={value ?? ""} onBlur={(event) => onCommit(event.target.value.trim() === "" ? null : Number(event.target.value))} />
    </label>
  );
}

function CheckRow({ title, on, onClick }: { title: string; on: boolean; onClick: () => void }) {
  return (
    <Button type="button" variant={on ? "secondary" : "outline"} aria-pressed={on} onClick={onClick} className="h-14 w-full justify-start px-4 text-base">
      <span className={`mr-3 grid size-6 place-items-center rounded-full border ${on ? "bg-primary text-primary-foreground" : ""}`}>{on ? "✓" : ""}</span>
      {title}
    </Button>
  );
}

function HabitRow({ habit, day, value }: { habit: Habit; day: string; value: number }) {
  const log = useLog();
  if (habit.kind === "checkbox") {
    return <CheckRow title={habit.name} on={value >= 1} onClick={() => void log.setHabitValue(day, habit.id, value >= 1 ? 0 : 1)} />;
  }
  const step = habit.step || 1;
  return (
    <section className="rounded-3xl bg-card p-4 ring-1 ring-foreground/10">
      <div className="flex items-end justify-between">
        <h3 className="font-medium">{habit.name}</h3>
        <p className="font-serif text-3xl">{value} <span className="text-base text-muted-foreground">{habit.unit}</span></p>
      </div>
      {habit.goal ? <Progress value={Math.min(100, (value / habit.goal) * 100)} className="mt-2 [&_[data-slot=progress-track]]:h-2" aria-label={habit.name} /> : null}
      <div className="mt-3 grid grid-cols-4 gap-2">
        {[-step, step, step * 2, step * 4].map((delta) => (
          <Button key={delta} type="button" variant="secondary" className="h-12" onClick={() => void log.setHabitValue(day, habit.id, Math.max(0, value + delta))}>
            {delta > 0 ? `+${delta}` : delta}
          </Button>
        ))}
      </div>
    </section>
  );
}

export function LiftsScreen() {
  const log = useLog();
  const [editing, setEditing] = useState<LiftSession | null>(null);
  const [kind, setKind] = useState("Run");
  const [minutes, setMinutes] = useState("30");
  if (editing) return <LiftEditor session={editing} onClose={() => setEditing(null)} />;
  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-serif text-5xl">Lifts</h1>
      <Button type="button" className="h-12" onClick={() => setEditing({ id: crypto.randomUUID(), day: log.today, notes: "", createdAt: new Date().toISOString(), exercises: [{ name: "Bench Press", sets: [{ weight: 0, reps: 5 }] }] })}>New session</Button>
      {log.sessions.map((session) => (
        <button key={session.id} type="button" className="rounded-2xl bg-card p-4 text-left ring-1 ring-foreground/10" onClick={() => setEditing(session)}>
          <p className="font-medium">{formatMonthDay(session.day)}</p>
          <p className="text-sm text-muted-foreground">{session.exercises.map((exercise) => exercise.name).join(" · ") || "Empty session"}</p>
        </button>
      ))}
      <h2 className="mt-4 font-serif text-3xl">Cardio</h2>
      <div className="grid grid-cols-[1fr_5rem_auto] gap-2">
        <Input className="h-12" value={kind} onChange={(event) => setKind(event.target.value)} aria-label="Cardio type" />
        <Input className="h-12" inputMode="numeric" value={minutes} onChange={(event) => setMinutes(event.target.value)} aria-label="Minutes" />
        <Button type="button" className="h-12" onClick={() => void log.saveCardio({ day: log.today, kind, duration_min: Number(minutes) || 1, notes: "" })}>Add</Button>
      </div>
      {log.cardio.slice(0, 8).map((entry) => (
        <div key={entry.id} className="flex items-center justify-between text-sm">
          <span>{formatMonthDay(entry.day)} · {entry.kind} · {entry.duration_min} min</span>
          <Button type="button" variant="ghost" onClick={() => void log.deleteCardio(entry.id)}>Remove</Button>
        </div>
      ))}
    </div>
  );
}

function LiftEditor({ session, onClose }: { session: LiftSession; onClose: () => void }) {
  const log = useLog();
  const [draft, setDraft] = useState(session);
  const history = useMemo(() => summarizeExercises(log.sessions, draft.id), [draft.id, log.sessions]);
  const [saving, setSaving] = useState(false);
  return (
    <form className="flex flex-col gap-4" onSubmit={async (event) => {
      event.preventDefault();
      setSaving(true);
      try { await log.saveLift(draft); onClose(); } catch (reason) { alert(reason instanceof Error ? reason.message : "Save failed."); } finally { setSaving(false); }
    }}>
      <div className="flex items-center justify-between">
        <h1 className="font-serif text-4xl">Session</h1>
        <Button type="button" variant="ghost" onClick={onClose}>Close</Button>
      </div>
      <Input type="date" className="h-12" value={draft.day} max={log.today} onChange={(event) => setDraft({ ...draft, day: event.target.value })} />
      {draft.exercises.map((exercise, exerciseIndex) => {
        const stats = history.find((item) => item.key === exercise.name.trim().toLowerCase());
        const last = stats?.last?.best;
        return (
          <section key={exerciseIndex} className="rounded-2xl bg-card p-3 ring-1 ring-foreground/10">
            <Input className="h-12" list="lift-names" value={exercise.name} aria-label="Exercise" onChange={(event) => {
              const exercises = draft.exercises.slice();
              exercises[exerciseIndex] = { ...exercise, name: event.target.value };
              setDraft({ ...draft, exercises });
            }} />
            <p className="mt-1 text-sm text-muted-foreground">{last ? `Last ${formatMonthDay(stats!.last!.day)}: ${last.weight} × ${last.reps}` : "No earlier session"}{stats ? ` · best ${stats.topWeight} lb` : ""}</p>
            {exercise.sets.map((set, setIndex) => {
              const badge = badgesForSet(set.weight, set.reps, stats);
              return (
                <div key={setIndex} className="mt-2 grid grid-cols-[1fr_5rem] gap-2">
                  <Input className="h-12" inputMode="decimal" aria-label="Weight" value={set.weight} onChange={(event) => updateSet(exerciseIndex, setIndex, Number(event.target.value), set.reps)} />
                  <Input className="h-12" inputMode="numeric" aria-label="Reps" value={set.reps} onChange={(event) => updateSet(exerciseIndex, setIndex, set.weight, Number(event.target.value))} />
                  <p className="col-span-2 text-xs text-primary">
                    {[badge.beatLast ? "Beat last" : "", badge.weightPR ? "Weight PR" : "", badge.e1rmPR ? "1RM PR" : "", badge.matchedLast ? "Matched last" : ""].filter(Boolean).join(" · ")}
                  </p>
                </div>
              );
            })}
            <Button type="button" variant="secondary" className="mt-2 h-11" onClick={() => {
              const exercises = draft.exercises.slice();
              exercises[exerciseIndex] = { ...exercise, sets: [...exercise.sets, { weight: exercise.sets.at(-1)?.weight ?? 0, reps: exercise.sets.at(-1)?.reps ?? 5 }] };
              setDraft({ ...draft, exercises });
            }}>Add set</Button>
          </section>
        );
      })}
      <datalist id="lift-names">{STARTER_LIFTS.map((name) => <option key={name} value={name} />)}</datalist>
      <Button type="button" variant="outline" className="h-12" onClick={() => setDraft({ ...draft, exercises: [...draft.exercises, { name: "", sets: [{ weight: 0, reps: 5 }] }] })}>Add exercise</Button>
      <Textarea value={draft.notes} placeholder="Session note" onChange={(event) => setDraft({ ...draft, notes: event.target.value })} />
      <Button type="submit" className="h-12" disabled={saving}>{saving ? "Saving…" : "Save session"}</Button>
      {log.sessions.some((item) => item.id === draft.id) ? (
        <Button type="button" variant="destructive" className="h-12" onClick={async () => { await log.deleteLift(draft.id); onClose(); }}>Delete session</Button>
      ) : null}
    </form>
  );

  function updateSet(exerciseIndex: number, setIndex: number, weight: number, reps: number) {
    const exercises = draft.exercises.slice();
    const sets = exercises[exerciseIndex].sets.slice();
    sets[setIndex] = { weight: Number.isFinite(weight) ? weight : 0, reps: Number.isFinite(reps) ? reps : 0 };
    exercises[exerciseIndex] = { ...exercises[exerciseIndex], sets };
    setDraft({ ...draft, exercises });
  }
}

export function PhotosScreen({ onOpenDay }: { onOpenDay: (day: string) => void }) {
  const log = useLog();
  const dates = [...log.photos].sort().reverse();
  const [index, setIndex] = useState(0);
  const [compare, setCompare] = useState(false);
  useEffect(() => { dates.forEach((day) => log.loadPhoto(day)); }, [dates, log]);
  if (!dates.length) return <div className="pt-10"><h1 className="font-serif text-5xl">No photos yet</h1><p className="mt-3 text-muted-foreground">Add one from Today. Then you can swipe through them or put two days side by side.</p></div>;
  const current = dates[Math.min(index, dates.length - 1)];
  const older = dates[Math.min(index + 1, dates.length - 1)];
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-end justify-between">
        <h1 className="font-serif text-5xl">Photos</h1>
        <Button type="button" variant="outline" className="h-11" onClick={() => setCompare((value) => !value)}>{compare ? "One" : "Compare"}</Button>
      </div>
      {compare ? (
        <div className="grid grid-cols-2 gap-2">
          <PhotoFrame day={older} src={log.photoUrl(older)} onOpen={() => onOpenDay(older)} />
          <PhotoFrame day={current} src={log.photoUrl(current)} onOpen={() => onOpenDay(current)} />
        </div>
      ) : (
        <PhotoFrame day={current} src={log.photoUrl(current)} tall onOpen={() => onOpenDay(current)} />
      )}
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" className="h-12" variant="outline" onClick={() => setIndex((value) => Math.min(dates.length - 1, value + 1))}>Older</Button>
        <Button type="button" className="h-12" variant="outline" onClick={() => setIndex((value) => Math.max(0, value - 1))}>Newer</Button>
      </div>
    </div>
  );
}

function PhotoFrame({ day, src, tall, onOpen }: { day: string; src: string | null; tall?: boolean; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} className="overflow-hidden rounded-2xl bg-card text-left ring-1 ring-foreground/10">
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className={`${tall ? "h-96" : "h-56"} w-full object-cover`} />
      ) : <div className={`${tall ? "h-96" : "h-56"} animate-pulse bg-muted`} />}
      <p className="p-2 text-sm">{formatMonthDay(day)}</p>
    </button>
  );
}

export function MoreScreen() {
  const log = useLog();
  const profile = log.profile;
  const [token, setToken] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  if (!profile) return null;
  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-serif text-5xl">More</h1>
      <section className="flex flex-col gap-2">
        <h2 className="font-serif text-2xl">Targets</h2>
        <label className="text-sm">Calories<Input className="h-12" defaultValue={profile.calorie_target} inputMode="numeric" onBlur={(event) => void log.saveProfile({ calorie_target: Number(event.target.value) || 3400 })} /></label>
        <label className="text-sm">Protein (g)<Input className="h-12" defaultValue={profile.protein_target} inputMode="numeric" onBlur={(event) => void log.saveProfile({ protein_target: Number(event.target.value) || 152 })} /></label>
        <label className="text-sm">Start weight<Input className="h-12" defaultValue={profile.start_weight} inputMode="decimal" onBlur={(event) => void log.saveProfile({ start_weight: Number(event.target.value) })} /></label>
        <label className="text-sm">Goal weight<Input className="h-12" defaultValue={profile.goal_weight} inputMode="decimal" onBlur={(event) => void log.saveProfile({ goal_weight: Number(event.target.value) })} /></label>
      </section>
      <section className="flex flex-col gap-2 text-sm leading-relaxed">
        <h2 className="font-serif text-2xl">MacroFactor</h2>
        <p>MacroFactor has no public API. The Shortcuts action <strong>Macros Remaining</strong> reads the day totals: <code>consumed.energy</code> is kcal, and protein, carbs, and fat are grams. Weight is not included. Log by JSON writes food into MacroFactor; it does not read totals.</p>
        <ol className="list-decimal space-y-1 pl-5">
          <li>Create a token below.</li>
          <li>Shortcuts → MacroFactor → Macros Remaining.</li>
          <li>Get Contents of URL, POST <span className="break-all">{origin ? "the Supabase RPC below" : ""}</span></li>
          <li>Header <code>apikey</code> is the publishable key. Header <code>Authorization</code> is <code>Bearer</code> plus that same key. Body JSON uses the token and the dictionary fields.</li>
        </ol>
        <p className="break-all text-xs">POST {process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/rpc/post_nutrition</p>
        <p>Body example: {`{"p_token":"YOUR_TOKEN","p_calories":2480,"p_protein":140,"p_carbs":260,"p_fat":72}`}. A weight-only call is {`{"p_token":"YOUR_TOKEN","p_weight":184.6}`}. Leave the date off to use the Denver calendar day.</p>
        <Button type="button" className="h-12" onClick={() => void log.rotateToken().then(setToken).catch((reason: unknown) => setMessage(reason instanceof Error ? reason.message : "Token failed."))}>{profile.api_token_hash ? "Replace Shortcut token" : "Create Shortcut token"}</Button>
        {token ? <Input readOnly className="h-12" value={token} onFocus={(event) => event.target.select()} /> : null}
        <label className="text-sm">Import CSV<Input className="h-12" type="file" accept=".csv,text/csv" onChange={async (event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (!file) return;
          try { const result = await log.importCsv(file); setMessage(`Updated ${result.days} days. Skipped ${result.skipped}.`); }
          catch (reason) { setMessage(reason instanceof Error ? reason.message : "Import failed."); }
        }} /></label>
      </section>
      <section>
        <h2 className="font-serif text-2xl">Habits</h2>
        <p className="text-sm text-muted-foreground">Water starts on the list. Add or delete anything else. Scripture, prayer, and the photo stay on Today.</p>
        {log.habits.map((habit) => (
          <div key={habit.id} className="mt-2 flex gap-2">
            <Input className="h-12" defaultValue={habit.name} onBlur={(event) => void log.saveHabit({ ...habit, name: event.target.value.trim() || habit.name })} />
            <Button type="button" variant="destructive" className="h-12" onClick={() => void log.deleteHabit(habit.id)}>Delete</Button>
          </div>
        ))}
        <Button type="button" variant="outline" className="mt-2 h-12 w-full" onClick={() => void log.saveHabit({ name: "Pages", kind: "number", unit: "pages", goal: 10, step: 1, position: log.habits.length })}>Add a number habit</Button>
      </section>
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant={profile.theme === "dark" ? "default" : "outline"} className="h-12" onClick={() => void log.saveProfile({ theme: "dark" })}>Dark</Button>
        <Button type="button" variant={profile.theme === "light" ? "default" : "outline"} className="h-12" onClick={() => void log.saveProfile({ theme: "light" })}>Light</Button>
      </div>
      {message ? <p className="text-sm">{message}</p> : null}
      <Button type="button" variant="ghost" className="h-12" onClick={() => void log.signOut()}>Sign out</Button>
    </div>
  );
}
