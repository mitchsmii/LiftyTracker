"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sparkline, TrendChart } from "@/components/trend-chart";
import { WorkoutEditor } from "@/components/workout-editor";
import { addDays, formatMonthDay, formatWeekday, startOfWeekMonday } from "@/lib/dates";
import {
  exerciseTimeline,
  formatLoad,
  formatSet,
  formatWhole,
  personalRecords,
  summarizeExercises,
  trendSentence,
  workoutConsistency,
  type ExerciseSessionPoint,
  type LiftSession,
} from "@/lib/lifts";
import { buildTemplateSession, DEFAULT_SETS, templateByKey, templateForWeekday, WORKOUT_TEMPLATES } from "@/lib/templates";
import { useLog } from "./log-context";

export type LiftLaunch =
  | { id: number; kind: "template"; templateKey: string; day: string }
  | { id: number; kind: "edit"; sessionId: string }
  | { id: number; kind: "adhoc"; day: string };

type View = "train" | "progress" | "history";
type Metric = "e1rm" | "top" | "volume";

const WEEK_LETTERS = ["M", "T", "W", "T", "F", "S", "S"];

export function LiftsScreen({ launch }: { launch: LiftLaunch | null }) {
  const log = useLog();
  const [view, setView] = useState<View>("train");
  const [editing, setEditing] = useState<LiftSession | null>(null);
  const [exerciseKey, setExerciseKey] = useState<string | null>(null);
  const [seenLaunch, setSeenLaunch] = useState<number | null>(null);

  if (launch && launch.id !== seenLaunch) {
    setSeenLaunch(launch.id);
    setView("train");
    setExerciseKey(null);
    setEditing(sessionForLaunch(launch, log.sessions));
  }

  if (editing) return <WorkoutEditor key={editing.id} session={editing} onClose={() => setEditing(null)} />;

  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-serif text-5xl">Lifts</h1>
      <div className="grid grid-cols-3 rounded-2xl bg-card p-1 ring-1 ring-foreground/10" role="tablist" aria-label="Lift views">
        {(["train", "progress", "history"] as View[]).map((item) => (
          <button
            key={item}
            type="button"
            role="tab"
            aria-selected={view === item}
            className={`h-11 rounded-xl text-sm capitalize ${view === item ? "bg-foreground text-background" : "text-muted-foreground"}`}
            onClick={() => setView(item)}
          >
            {item}
          </button>
        ))}
      </div>
      {view === "train" ? <TrainView onEdit={setEditing} onAdHoc={(day) => setEditing(emptyAdHoc(day))} /> : null}
      {view === "progress" ? <ProgressView exerciseKey={exerciseKey} onExercise={setExerciseKey} onEdit={setEditing} /> : null}
      {view === "history" ? <HistoryView onEdit={setEditing} /> : null}
    </div>
  );
}

function sessionForLaunch(launch: LiftLaunch, sessions: LiftSession[]): LiftSession | null {
  if (launch.kind === "edit") return sessions.find((item) => item.id === launch.sessionId) ?? null;
  if (launch.kind === "adhoc") return emptyAdHoc(launch.day);
  const template = templateByKey(launch.templateKey);
  if (!template) return null;
  const existing = sessions.find((item) => item.day === launch.day && item.templateKey === template.key);
  return existing ?? buildTemplateSession(template, launch.day, summarizeExercises(sessions));
}

function emptyAdHoc(day: string): LiftSession {
  return {
    id: crypto.randomUUID(),
    day,
    notes: "",
    createdAt: new Date().toISOString(),
    title: "",
    templateKey: null,
    exercises: [{
      name: "",
      sets: Array.from({ length: DEFAULT_SETS }, () => ({ weight: 0, reps: 0 })),
      repMin: null,
      repMax: null,
      targetSets: DEFAULT_SETS,
    }],
  };
}

function shortLift(name: string): string {
  return name.replace("Barbell ", "").replace("Romanian Deadlift", "RDL").replace("Chest-Supported ", "");
}

function TrainView({ onEdit, onAdHoc }: { onEdit: (session: LiftSession) => void; onAdHoc: (day: string) => void }) {
  const log = useLog();
  const weekday = formatWeekday(log.today);
  const suggested = templateForWeekday(weekday);
  const todaySessions = log.sessions.filter((session) => session.day === log.today);
  const suggestedLogged = suggested ? todaySessions.some((session) => session.templateKey === suggested.key) : false;

  function openTemplate(key: string, day: string) {
    const template = templateByKey(key);
    if (!template) return;
    const existing = log.sessions.find((session) => session.day === day && session.templateKey === key);
    onEdit(existing ?? buildTemplateSession(template, day, log.exerciseStats));
  }

  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-3xl bg-card p-4 ring-1 ring-foreground/10">
        <p className="text-[11px] tracking-[0.2em] text-muted-foreground uppercase">{weekday}</p>
        <h2 className="font-serif text-4xl leading-none">{suggested ? suggested.name : "Rest"}</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {suggested ? suggested.note : "No template today. Log a lift if you train."}
        </p>
        {suggested ? (
          <Button type="button" className="mt-3 h-12 w-full" onClick={() => openTemplate(suggested.key, log.today)}>
            {suggestedLogged ? `Continue ${suggested.name}` : `Start ${suggested.name}`}
          </Button>
        ) : (
          <Button type="button" className="mt-3 h-12 w-full" onClick={() => onAdHoc(log.today)}>Log a lift</Button>
        )}
      </section>

      <div className="grid grid-cols-2 gap-2">
        {WORKOUT_TEMPLATES.map((template) => (
          <button
            key={template.key}
            type="button"
            className="min-h-28 rounded-2xl bg-card p-3 text-left ring-1 ring-foreground/10"
            onClick={() => openTemplate(template.key, log.today)}
          >
            <p className="text-[11px] tracking-wide text-muted-foreground uppercase">{template.day}</p>
            <p className="font-serif text-2xl leading-none">{template.name}</p>
            <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">{template.exercises.map((slot) => shortLift(slot.name)).join(" · ")}</p>
          </button>
        ))}
      </div>
      <Button type="button" variant="outline" className="h-12" onClick={() => onAdHoc(log.today)}>Log a lift</Button>
      <p className="text-xs text-muted-foreground">
        Each workout opens with three sets. Type the weight and reps. Your heaviest weight for that lift stays on the card. Add or remove a set only if the session needs it.
      </p>
    </div>
  );
}

function ProgressView({
  exerciseKey,
  onExercise,
  onEdit,
}: {
  exerciseKey: string | null;
  onExercise: (key: string | null) => void;
  onEdit: (session: LiftSession) => void;
}) {
  const log = useLog();
  const stats = log.exerciseStats;
  const selected = exerciseKey ? stats.find((item) => item.key === exerciseKey) : undefined;
  if (selected) {
    return <ExerciseProgress name={selected.name} exerciseKey={selected.key} onBack={() => onExercise(null)} onEdit={onEdit} />;
  }
  if (stats.length === 0) {
    return <p className="text-sm text-muted-foreground">Log a workout and each lift shows up here with its trend, records, and every session.</p>;
  }
  return (
    <div className="flex flex-col gap-2">
      {stats.map((item) => {
        const points = exerciseTimeline(log.sessions, item.key);
        const latest = points.at(-1);
        const previous = points.at(-2);
        const delta = latest && previous ? sessionDelta(latest, previous) : null;
        return (
          <button
            key={item.key}
            type="button"
            className="flex items-center gap-3 rounded-2xl bg-card p-3 text-left ring-1 ring-foreground/10"
            onClick={() => onExercise(item.key)}
          >
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{item.name}</span>
              <span className="mt-1 block text-sm text-muted-foreground tabular-nums">
                {latest ? formatSet(latest.top.weight, latest.top.reps) : "—"}
                {latest ? ` · e1RM ${formatWhole(latest.estimated.e1rm)}` : ""}
                {item.last ? ` · ${formatMonthDay(item.last.day)}` : ""}
              </span>
            </span>
            {delta ? <DeltaText delta={delta} /> : null}
            <Sparkline values={points.map((point) => point.estimated.e1rm)} />
          </button>
        );
      })}
    </div>
  );
}

function ExerciseProgress({
  name,
  exerciseKey,
  onBack,
  onEdit,
}: {
  name: string;
  exerciseKey: string;
  onBack: () => void;
  onEdit: (session: LiftSession) => void;
}) {
  const log = useLog();
  const [metric, setMetric] = useState<Metric>("e1rm");
  const points = useMemo(() => exerciseTimeline(log.sessions, exerciseKey), [exerciseKey, log.sessions]);
  const records = personalRecords(points);
  const values = points.map((point) => (metric === "e1rm" ? point.estimated.e1rm : metric === "top" ? point.top.weight : point.volume));
  const metricLabel = metric === "e1rm" ? "Estimated 1RM" : metric === "top" ? "Top-set weight" : "Session volume";
  const sentence = trendSentence(metricLabel, metric === "volume" ? "" : "lb", values);
  const chartPoints = points.map((point) => ({
    label: formatMonthDay(point.day),
    value: metric === "e1rm" ? point.estimated.e1rm : metric === "top" ? point.top.weight : point.volume,
  }));

  return (
    <div className="flex flex-col gap-4">
      <button type="button" className="self-start text-sm text-muted-foreground" onClick={onBack}>All lifts</button>
      <h2 className="font-serif text-4xl leading-none">{name}</h2>
      <p className="text-sm text-muted-foreground">{sentence}</p>
      <div className="grid grid-cols-3 gap-2">
        <RecordCard label="Top set" value={records.weight ? formatSet(records.weight.top.weight, records.weight.top.reps) : "—"} detail={records.weight ? formatMonthDay(records.weight.day) : ""} />
        <RecordCard label="e1RM" value={records.e1rm ? formatWhole(records.e1rm.estimated.e1rm) : "—"} detail={records.e1rm ? formatSet(records.e1rm.estimated.weight, records.e1rm.estimated.reps) : ""} />
        <RecordCard label="Best volume" value={records.volume ? formatWhole(records.volume.volume) : "—"} detail={records.volume ? formatMonthDay(records.volume.day) : ""} />
      </div>
      <section className="rounded-3xl bg-card p-3 ring-1 ring-foreground/10">
        <div className="grid grid-cols-3 gap-1" role="tablist" aria-label="Chart metric">
          {([["e1rm", "e1RM"], ["top", "Top set"], ["volume", "Volume"]] as [Metric, string][]).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={metric === key}
              className={`h-10 rounded-xl text-sm ${metric === key ? "bg-foreground text-background" : "text-muted-foreground"}`}
              onClick={() => setMetric(key)}
            >
              {label}
            </button>
          ))}
        </div>
        <TrendChart points={chartPoints} caption={`${name}. ${sentence}`} />
      </section>
      <div className="flex flex-col gap-2">
        {[...points].reverse().map((point, index, list) => {
          const older = list[index + 1];
          const delta = older ? sessionDelta(point, older) : null;
          return (
            <button
              key={point.sessionId}
              type="button"
              className="rounded-2xl bg-card p-3 text-left ring-1 ring-foreground/10"
              onClick={() => {
                const session = log.sessions.find((item) => item.id === point.sessionId);
                if (session) onEdit(session);
              }}
            >
              <span className="flex items-baseline justify-between gap-2">
                <span className="font-medium">{formatMonthDay(point.day)}</span>
                {delta ? <DeltaText delta={delta} /> : <span className="text-xs text-muted-foreground">First</span>}
              </span>
              <span className="mt-1 block text-sm text-muted-foreground">{point.title}</span>
              <span className="mt-1 block text-sm tabular-nums">{point.sets.map((set) => formatSet(set.weight, set.reps)).join("  ")}</span>
              <span className="mt-1 block text-xs text-muted-foreground tabular-nums">
                Top {formatSet(point.top.weight, point.top.reps)} · e1RM {formatWhole(point.estimated.e1rm)} · vol {formatWhole(point.volume)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function RecordCard({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="rounded-2xl bg-card p-2 ring-1 ring-foreground/10">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className="font-serif text-xl leading-tight tabular-nums">{value}</p>
      <p className="truncate text-[11px] text-muted-foreground tabular-nums">{detail}</p>
    </div>
  );
}

function DeltaText({ delta }: { delta: { text: string; tone: "up" | "down" | "flat" } }) {
  const tone = delta.tone === "up" ? "text-emerald-700 dark:text-emerald-300" : delta.tone === "down" ? "text-rose-700 dark:text-rose-300" : "text-muted-foreground";
  return <span className={`shrink-0 text-xs font-medium tabular-nums ${tone}`}>{delta.text}</span>;
}

function sessionDelta(current: ExerciseSessionPoint, previous: ExerciseSessionPoint): { text: string; tone: "up" | "down" | "flat" } {
  const weightDelta = current.top.weight - previous.top.weight;
  if (Math.abs(weightDelta) >= 0.1) {
    return { text: `${weightDelta > 0 ? "+" : "−"}${formatLoad(Math.abs(weightDelta))} lb`, tone: weightDelta > 0 ? "up" : "down" };
  }
  const repDelta = current.top.reps - previous.top.reps;
  if (repDelta !== 0) {
    return { text: `${repDelta > 0 ? "+" : "−"}${Math.abs(repDelta)} rep${Math.abs(repDelta) === 1 ? "" : "s"}`, tone: repDelta > 0 ? "up" : "down" };
  }
  const estimated = current.estimated.e1rm - previous.estimated.e1rm;
  if (Math.abs(estimated) >= 1) {
    return { text: `${estimated > 0 ? "+" : "−"}${formatWhole(Math.abs(estimated))} e1RM`, tone: estimated > 0 ? "up" : "down" };
  }
  return { text: "Even", tone: "flat" };
}

function HistoryView({ onEdit }: { onEdit: (session: LiftSession) => void }) {
  const log = useLog();
  const summary = useMemo(() => workoutConsistency(log.sessions, log.today || "1970-01-01"), [log.sessions, log.today]);
  const weekStart = log.today ? startOfWeekMonday(log.today) : "";
  const [kind, setKind] = useState("Run");
  const [minutes, setMinutes] = useState("30");

  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-3xl bg-card p-4 ring-1 ring-foreground/10">
        <h2 className="font-serif text-3xl">Consistency</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {summary.last7} lifting {summary.last7 === 1 ? "day" : "days"} in the last 7 · {summary.last28} in the last 28
        </p>
        {weekStart ? (
          <div className="mt-3 grid grid-cols-7 gap-1">
            {WEEK_LETTERS.map((letter, index) => {
              const day = addDays(weekStart, index);
              const sessions = log.sessions.filter((session) => session.day === day);
              const label = sessions[0]?.title || (sessions.length ? "Lift" : "");
              const isToday = day === log.today;
              const className = `flex min-h-16 flex-col items-center justify-center rounded-xl text-center ${sessions.length ? "bg-foreground text-background" : "bg-background text-muted-foreground"} ${isToday ? "ring-2 ring-emerald-400" : ""}`;
              const body = (
                <>
                  <span className="text-[11px]">{letter}</span>
                  <span className="text-[10px] leading-tight">{label ? shortLift(label) : "·"}</span>
                </>
              );
              if (!sessions[0]) return <div key={day} className={className}>{body}</div>;
              return (
                <button
                  key={day}
                  type="button"
                  className={className}
                  aria-label={`${formatWeekday(day)} ${formatMonthDay(day)}, ${label}`}
                  onClick={() => onEdit(sessions[0])}
                >
                  {body}
                </button>
              );
            })}
          </div>
        ) : null}
        <div className="mt-3 grid grid-cols-6 gap-1">
          {summary.weeks.map((week) => (
            <div key={week.start} className="rounded-xl bg-background px-1 py-2 text-center">
              <p className="font-serif text-xl leading-none">{week.days}</p>
              <p className="text-[10px] text-muted-foreground">{formatMonthDay(week.start)}</p>
            </div>
          ))}
        </div>
        <p className="mt-2 text-[11px] text-muted-foreground">Lifting days each week, oldest to this week.</p>
      </section>

      {summary.recent.length === 0 ? <p className="text-sm text-muted-foreground">No workouts yet.</p> : null}
      {summary.recent.map((session) => (
        <button key={session.id} type="button" className="rounded-2xl bg-card p-4 text-left ring-1 ring-foreground/10" onClick={() => onEdit(session)}>
          <p className="font-medium">{session.title?.trim() || "Workout"}</p>
          <p className="text-sm text-muted-foreground">{formatMonthDay(session.day)} · {formatWeekday(session.day)}</p>
          <p className="mt-1 line-clamp-3 text-sm">{sessionSummary(session)}</p>
        </button>
      ))}

      <h2 className="mt-2 font-serif text-3xl">Cardio</h2>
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

function sessionSummary(session: LiftSession): string {
  const parts = session.exercises.map((exercise) => {
    const name = exercise.name.trim();
    if (!name) return "";
    const top = exercise.sets.reduce<{ weight: number; reps: number } | null>((picked, set) => {
      if (set.reps <= 0 || set.weight < 0) return picked;
      if (!picked || set.weight > picked.weight || (set.weight === picked.weight && set.reps > picked.reps)) return set;
      return picked;
    }, null);
    return top ? `${shortLift(name)} ${formatSet(top.weight, top.reps)}` : shortLift(name);
  }).filter(Boolean);
  return parts.join(" · ") || "No sets";
}
