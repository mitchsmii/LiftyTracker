"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { addDays, formatMonthDay, formatWeekday } from "@/lib/dates";
import { badgeHighlighted, formatSet, normalizeExerciseName, summarizeExercises, workingBadge } from "@/lib/lifts";
import { templateForWeekday } from "@/lib/templates";
import { useLog, type DayLog, type Habit } from "./log-context";

function emptyDay(day: string): DayLog {
  return {
    day,
    scripture: false,
    scripture_note: "",
    morning_prayer: false,
    evening_prayer: false,
    note: "",
    bodyweight_lb: null,
  };
}

export function TodayScreen({
  onPhotos,
  onOpenLifts,
  onStartTemplate,
  onStartAdHoc,
  onEditSession,
}: {
  onPhotos: () => void;
  onOpenLifts: () => void;
  onStartTemplate: (templateKey: string, day: string) => void;
  onStartAdHoc: (day: string) => void;
  onEditSession: (sessionId: string) => void;
}) {
  const log = useLog();
  const [selected, setSelected] = useState<string | null>(null);
  const dayKey = selected && selected <= log.today ? selected : log.today;
  const day = log.days.find((item) => item.day === dayKey) ?? emptyDay(dayKey);
  const photo = log.photoUrl(dayKey);
  useEffect(() => { if (log.photos.includes(dayKey)) log.loadPhoto(dayKey); }, [dayKey, log]);
  const lifts = log.sessions.filter((session) => session.day === dayKey);
  const suggested = templateForWeekday(formatWeekday(dayKey));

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
          <Button type="button" className="h-11" onClick={onOpenLifts}>Open</Button>
        </div>
        {suggested && !lifts.some((session) => session.templateKey === suggested.key) ? (
          <Button type="button" className="mt-3 h-12 w-full" onClick={() => onStartTemplate(suggested.key, dayKey)}>Start {suggested.name}</Button>
        ) : null}
        {!suggested && lifts.length === 0 ? (
          <Button type="button" variant="outline" className="mt-3 h-12 w-full" onClick={() => onStartAdHoc(dayKey)}>Log a lift</Button>
        ) : null}
        {lifts.length === 0 && suggested ? <p className="mt-2 text-sm text-muted-foreground">{suggested.note}</p> : null}
        {lifts.map((session) => {
          const prior = summarizeExercises(log.sessions, session.id);
          return (
            <div key={session.id} className="mt-3">
              <div className="flex items-center justify-between gap-2">
                <p className="font-medium">{session.title?.trim() || "Workout"}</p>
                <Button type="button" variant="outline" className="h-10" onClick={() => onEditSession(session.id)}>Edit</Button>
              </div>
              <ul className="mt-2 space-y-1 text-sm">
                {session.exercises.filter((exercise) => exercise.name.trim()).map((exercise, index) => {
                  const stats = prior.find((item) => item.key === normalizeExerciseName(exercise.name));
                  const beat = exercise.sets.some((set, setIndex) => badgeHighlighted(workingBadge(set.weight, set.reps, stats?.last?.sets[setIndex], stats)));
                  const top = exercise.sets.reduce<{ weight: number; reps: number } | null>((picked, set) => {
                    if (set.reps <= 0) return picked;
                    if (!picked || set.weight > picked.weight || (set.weight === picked.weight && set.reps > picked.reps)) return set;
                    return picked;
                  }, null);
                  return (
                    <li key={`${exercise.name}-${index}`}>
                      {exercise.name}{top ? ` · ${formatSet(top.weight, top.reps)}` : ""}
                      {beat ? <span className="text-emerald-700 dark:text-emerald-300"> · Beat last</span> : null}
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </section>
      <Textarea key={`${dayKey}-note-${day.note}`} placeholder="Note for the day" defaultValue={day.note} className="min-h-16" onBlur={(event) => {
        if (event.target.value !== day.note) void patch({ note: event.target.value });
      }} />
    </div>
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
  if (!profile) return null;
  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-serif text-5xl">More</h1>
      <section className="flex flex-col gap-2">
        <h2 className="font-serif text-2xl">Targets</h2>
        <label className="text-sm">Start weight<Input className="h-12" defaultValue={profile.start_weight} inputMode="decimal" onBlur={(event) => void log.saveProfile({ start_weight: Number(event.target.value) })} /></label>
        <label className="text-sm">Goal weight<Input className="h-12" defaultValue={profile.goal_weight} inputMode="decimal" onBlur={(event) => void log.saveProfile({ goal_weight: Number(event.target.value) })} /></label>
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
    </div>
  );
}
