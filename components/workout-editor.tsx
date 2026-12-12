"use client";

import { useEffect, useMemo, useState, type FocusEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { formatMonthDay } from "@/lib/dates";
import {
  badgeHighlighted,
  badgeLabels,
  bestE1rmSet,
  displayName,
  formatLoad,
  formatSet,
  formatWhole,
  normalizeExerciseName,
  progressionStatus,
  recentExerciseNames,
  summarizeExercises,
  workingBadge,
  type ExerciseStats,
  type LiftExercise,
  type LiftSession,
  type WorkingBadge,
} from "@/lib/lifts";
import { alternateName, loadIncrement, templateByKey, templateExerciseNames } from "@/lib/templates";
import { useLog } from "./log-context";

type DraftSet = { weight: string; reps: string };

type DraftExercise = {
  name: string;
  repMin: number | null;
  repMax: number | null;
  targetSets: number;
  sets: DraftSet[];
};

type Draft = {
  id: string;
  day: string;
  notes: string;
  createdAt: string;
  title: string;
  templateKey: string | null;
  exercises: DraftExercise[];
};

const EMPTY_BADGE: WorkingBadge = { beatLast: false, beatSet: false, weightPR: false, e1rmPR: false, matchedLast: false };

function toDraft(session: LiftSession, history: ExerciseStats[]): Draft {
  const exercises = session.exercises
    .filter((exercise) => displayName(exercise.name).length > 0)
    .map((exercise) => {
      const stats = history.find((item) => item.key === normalizeExerciseName(exercise.name));
      const hadPrior = Boolean(stats?.last);
      const sets = exercise.sets.map((set) => ({
        weight: set.reps > 0 || hadPrior ? formatLoad(set.weight) : "",
        reps: set.reps > 0 ? String(set.reps) : "",
      }));
      const target = Math.max(exercise.targetSets ?? sets.length, sets.length);
      const seed = sets.at(-1)?.weight ?? (hadPrior && stats?.last ? formatLoad(stats.last.best.weight) : "");
      while (sets.length < target) sets.push({ weight: seed, reps: "" });
      if (sets.length === 0) sets.push({ weight: seed, reps: "" });
      return {
        name: displayName(exercise.name),
        repMin: exercise.repMin ?? null,
        repMax: exercise.repMax ?? null,
        targetSets: exercise.targetSets ?? sets.length,
        sets,
      };
    });
  if (exercises.length === 0) {
    exercises.push({ name: "", repMin: null, repMax: null, targetSets: 1, sets: [{ weight: "", reps: "" }] });
  }
  return {
    id: session.id,
    day: session.day,
    notes: session.notes,
    createdAt: session.createdAt,
    title: session.title ?? "",
    templateKey: session.templateKey ?? null,
    exercises,
  };
}

function sessionFromDraft(draft: Draft): { ok: true; session: LiftSession } | { ok: false; error: string } {
  const exercises: LiftExercise[] = [];
  for (const exercise of draft.exercises) {
    const name = displayName(exercise.name);
    const sets: LiftExercise["sets"] = [];
    for (const slot of exercise.sets) {
      const repsText = slot.reps.trim();
      if (repsText === "") continue;
      const reps = Math.round(Number(repsText));
      const weight = slot.weight.trim() === "" ? 0 : Number(slot.weight);
      if (!Number.isFinite(reps) || reps <= 0 || !Number.isFinite(weight) || weight < 0) {
        return { ok: false, error: name ? `Check the weight and reps on ${name}.` : "Check the weight and reps." };
      }
      sets.push({ weight: Math.round(weight * 1000) / 1000, reps });
    }
    if (!name && sets.length > 0) return { ok: false, error: "Name each lift before saving." };
    if (!name) continue;
    exercises.push({
      name,
      sets,
      repMin: exercise.repMin,
      repMax: exercise.repMax,
      targetSets: Math.min(20, Math.max(1, exercise.sets.length)),
    });
  }
  if (!exercises.some((exercise) => exercise.sets.length > 0)) return { ok: false, error: "Log at least one set." };
  return {
    ok: true,
    session: {
      id: draft.id,
      day: draft.day,
      notes: draft.notes.trim(),
      createdAt: draft.createdAt,
      title: draft.title.trim(),
      templateKey: draft.templateKey,
      exercises,
    },
  };
}

function bumpWeight(value: string, delta: number): string {
  const current = value.trim() === "" ? 0 : Number(value);
  const base = Number.isFinite(current) ? current : 0;
  return formatLoad(Math.max(0, Math.round((base + delta) * 10) / 10));
}

function bumpReps(value: string, delta: number): string {
  const current = value.trim() === "" ? 0 : Number(value);
  const base = Number.isFinite(current) ? current : 0;
  return String(Math.max(0, Math.round(base + delta)));
}

function selectOnFocus(event: FocusEvent<HTMLInputElement>) {
  event.currentTarget.select();
}

export function WorkoutEditor({ session, onClose }: { session: LiftSession; onClose: () => void }) {
  const log = useLog();
  const history = useMemo(() => summarizeExercises(log.sessions, session.id), [log.sessions, session.id]);
  const [draft, setDraft] = useState(() => toDraft(session, history));
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const template = draft.templateKey ? templateByKey(draft.templateKey) : undefined;
  useEffect(() => {
    window.scrollTo(0, 0);
    return () => { window.scrollTo(0, 0); };
  }, []);
  const suggestions = useMemo(() => {
    const names = recentExerciseNames(log.sessions);
    const seen = new Set(names.map((name) => normalizeExerciseName(name)));
    for (const name of templateExerciseNames()) {
      const key = normalizeExerciseName(name);
      if (seen.has(key)) continue;
      seen.add(key);
      names.push(name);
    }
    return names;
  }, [log.sessions]);

  function patchExercise(exerciseIndex: number, recipe: (exercise: DraftExercise) => DraftExercise) {
    setDraft((current) => {
      const exercises = current.exercises.slice();
      const exercise = exercises[exerciseIndex];
      if (!exercise) return current;
      exercises[exerciseIndex] = recipe(exercise);
      return { ...current, exercises };
    });
  }

  async function save() {
    const built = sessionFromDraft(draft);
    if (!built.ok) {
      setFormError(built.error);
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await log.saveLift(built.session);
      onClose();
    } catch (reason) {
      setFormError(reason instanceof Error ? reason.message : "Save failed.");
      setSaving(false);
    }
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <div className="sticky top-[env(safe-area-inset-top)] z-20 -mx-4 flex items-center gap-2 border-b bg-background px-4 py-2">
        <Button type="button" variant="ghost" className="h-11 px-3" onClick={onClose}>Close</Button>
        <div className="min-w-0 flex-1 text-center">
          <p className="truncate font-medium">{draft.title.trim() || "Workout"}</p>
          <p className="truncate text-xs text-muted-foreground">{template?.note || formatMonthDay(draft.day)}</p>
        </div>
        <Button type="submit" className="h-11 px-4" disabled={saving}>{saving ? "Saving…" : "Save"}</Button>
      </div>

      <div className="grid gap-2">
        <Input className="h-12" aria-label="Workout name" placeholder="Workout name" value={draft.title} onChange={(event) => {
          const title = event.target.value;
          setDraft((current) => ({ ...current, title }));
        }} />
        <Input className="h-12" type="date" aria-label="Workout date" value={draft.day} max={log.today} onChange={(event) => {
          const day = event.target.value;
          setDraft((current) => ({ ...current, day }));
        }} />
      </div>

      {draft.exercises.map((exercise, exerciseIndex) => {
        const stats = history.find((item) => item.key === normalizeExerciseName(exercise.name));
        const last = stats?.last;
        const estimated = last ? bestE1rmSet(last.sets) : null;
        const increment = loadIncrement(draft.templateKey, exercise.name);
        const alternate = alternateName(draft.templateKey, exercise.name);
        const slots = exercise.sets.map((set) => ({
          weight: set.weight.trim() === "" ? (set.reps.trim() === "" ? null : 0) : Number(set.weight),
          reps: set.reps.trim() === "" ? null : Number(set.reps),
        }));
        const cue = progressionStatus(slots, exercise.repMin, exercise.repMax, increment);
        const recordIsHigher = Boolean(stats && last && (stats.topWeight > last.best.weight || (stats.topWeight === last.best.weight && stats.topWeightReps > last.best.reps) || (estimated != null && stats.bestE1rm > estimated.e1rm + 0.05)));
        return (
          <section key={exerciseIndex} className="rounded-3xl bg-card p-3 ring-1 ring-foreground/10">
            <div className="flex gap-2">
              <Input
                className="h-12"
                aria-label="Exercise"
                autoCapitalize="words"
                autoComplete="off"
                placeholder="Exercise"
                value={exercise.name}
                onChange={(event) => patchExercise(exerciseIndex, (current) => ({ ...current, name: event.target.value }))}
              />
              <Button
                type="button"
                variant="ghost"
                className="h-12 shrink-0 px-3"
                onClick={() => setDraft((current) => ({ ...current, exercises: current.exercises.filter((_, index) => index !== exerciseIndex) }))}
              >
                Remove
              </Button>
            </div>
            {exercise.name.trim() === "" ? (
              <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
                {suggestions.slice(0, 8).map((name) => (
                  <Button key={name} type="button" variant="outline" className="h-10 shrink-0" onClick={() => patchExercise(exerciseIndex, (current) => ({ ...current, name }))}>
                    {name}
                  </Button>
                ))}
              </div>
            ) : null}
            {alternate ? (
              <Button type="button" variant="secondary" className="mt-2 h-11 w-full" onClick={() => switchLift(exerciseIndex, alternate)}>
                Switch to {alternate}
              </Button>
            ) : null}

            <div className="mt-3">
              <p className="font-serif text-3xl leading-none">{last ? `Beat ${formatSet(last.best.weight, last.best.reps)}` : "First session"}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {last && estimated
                  ? `${formatMonthDay(last.day)} · e1RM ${formatWhole(estimated.e1rm)} from ${formatSet(estimated.weight, estimated.reps)}`
                  : "Log the sets. Next time they show up here."}
                {recordIsHigher && stats ? ` · record ${formatSet(stats.topWeight, stats.topWeightReps)}, e1RM ${formatWhole(stats.bestE1rm)}` : ""}
              </p>
              {last ? (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {last.sets.map((set, index) => (
                    <span key={index} className="rounded-full bg-background px-2.5 py-1 text-xs tabular-nums ring-1 ring-foreground/10">
                      {formatSet(set.weight, set.reps)}
                    </span>
                  ))}
                </div>
              ) : null}
            </div>

            {cue.status !== "no-range" ? (
              <p className={`mt-3 rounded-2xl px-3 py-2 text-sm ${cueTone(cue.status)}`}>{cue.message}</p>
            ) : null}

            <div className="mt-3 flex flex-col gap-2">
              {exercise.sets.map((set, setIndex) => {
                const aligned = last?.sets[setIndex];
                const weight = set.weight.trim() === "" ? Number.NaN : Number(set.weight);
                const reps = set.reps.trim() === "" ? Number.NaN : Number(set.reps);
                const badge = Number.isFinite(weight) && Number.isFinite(reps) ? workingBadge(weight, reps, aligned, stats) : EMPTY_BADGE;
                const labels = badgeLabels(badge);
                const highlighted = badgeHighlighted(badge);
                const topOfRange = exercise.repMax != null && Number.isFinite(reps) && reps >= exercise.repMax;
                return (
                  <div key={setIndex} className={`rounded-2xl p-2 ${highlighted ? "bg-emerald-500/15 ring-2 ring-emerald-400" : "bg-background/40"}`}>
                    <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium">Set {setIndex + 1}</span>
                      <span className="tabular-nums text-muted-foreground">{aligned ? `Last ${formatSet(aligned.weight, aligned.reps)}` : "No last set"}</span>
                    </div>
                    <div className="grid grid-cols-[1fr_5.5rem] gap-2">
                      <Input className="h-14 px-2 text-center text-xl tabular-nums" inputMode="decimal" aria-label={`Set ${setIndex + 1} weight in pounds`} value={set.weight} placeholder={aligned ? formatLoad(aligned.weight) : ""} onFocus={selectOnFocus} onChange={(event) => updateSet(exerciseIndex, setIndex, { weight: event.target.value })} />
                      <Input className="h-14 px-2 text-center text-xl tabular-nums" inputMode="numeric" aria-label={`Set ${setIndex + 1} reps`} value={set.reps} placeholder={aligned ? String(aligned.reps) : ""} onFocus={selectOnFocus} onChange={(event) => updateSet(exerciseIndex, setIndex, { reps: event.target.value })} />
                      <span className="text-center text-[11px] text-muted-foreground">lb</span>
                      <span className="text-center text-[11px] text-muted-foreground">reps</span>
                    </div>
                    <div className="mt-1 grid grid-cols-4 gap-1">
                      <Button type="button" variant="outline" className="h-11 px-0 text-xs" aria-label={`Decrease set ${setIndex + 1} weight by ${increment} pounds`} onClick={() => updateSet(exerciseIndex, setIndex, { weight: bumpWeight(set.weight, -increment) })}>−{increment}</Button>
                      <Button type="button" variant="outline" className="h-11 px-0 text-xs" aria-label={`Increase set ${setIndex + 1} weight by ${increment} pounds`} onClick={() => updateSet(exerciseIndex, setIndex, { weight: bumpWeight(set.weight, increment) })}>+{increment}</Button>
                      <Button type="button" variant="outline" className="h-11 px-0 text-xs" aria-label={`Decrease set ${setIndex + 1} reps`} onClick={() => updateSet(exerciseIndex, setIndex, { reps: bumpReps(set.reps, -1) })}>−1</Button>
                      <Button type="button" variant="outline" className="h-11 px-0 text-xs" aria-label={`Increase set ${setIndex + 1} reps`} onClick={() => updateSet(exerciseIndex, setIndex, { reps: bumpReps(set.reps, 1) })}>+1</Button>
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <p className={`text-xs ${highlighted ? "font-medium text-emerald-700 dark:text-emerald-300" : "text-muted-foreground"}`}>
                        {labels.join(" · ") || (topOfRange ? "Top of range" : " ")}
                      </p>
                      <Button type="button" variant="ghost" className="h-9 px-2 text-xs" onClick={() => removeSet(exerciseIndex, setIndex)}>Delete</Button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-2 grid grid-cols-2 gap-2">
              <Button type="button" variant="secondary" className="h-12" disabled={exercise.sets.length >= 20} onClick={() => addSet(exerciseIndex)}>Add set</Button>
              <Button type="button" variant="outline" className="h-12" disabled={!last} onClick={() => copyLast(exerciseIndex)}>Copy last sets</Button>
            </div>
          </section>
        );
      })}

      <Button
        type="button"
        variant="outline"
        className="h-12"
        onClick={() => setDraft((current) => ({
          ...current,
          exercises: [...current.exercises, { name: "", repMin: null, repMax: null, targetSets: 1, sets: [{ weight: "", reps: "" }] }],
        }))}
      >
        Add exercise
      </Button>
      <Textarea value={draft.notes} placeholder="Session note" onChange={(event) => {
        const notes = event.target.value;
        setDraft((current) => ({ ...current, notes }));
      }} />
      {formError ? <p className="text-sm text-destructive" role="alert">{formError}</p> : null}
      <Button type="submit" className="h-14 text-base" disabled={saving}>{saving ? "Saving…" : "Save workout"}</Button>
      {log.sessions.some((item) => item.id === draft.id) ? (
        <Button
          type="button"
          variant="destructive"
          className="h-12"
          onClick={async () => {
            try {
              await log.deleteLift(draft.id);
              onClose();
            } catch (reason) {
              setFormError(reason instanceof Error ? reason.message : "Couldn't delete the workout.");
            }
          }}
        >
          Delete workout
        </Button>
      ) : null}
    </form>
  );

  function updateSet(exerciseIndex: number, setIndex: number, patch: Partial<DraftSet>) {
    patchExercise(exerciseIndex, (exercise) => {
      const sets = exercise.sets.slice();
      const current = sets[setIndex];
      if (!current) return exercise;
      sets[setIndex] = { ...current, ...patch };
      return { ...exercise, sets };
    });
  }

  function addSet(exerciseIndex: number) {
    patchExercise(exerciseIndex, (exercise) => {
      const previous = exercise.sets.at(-1);
      return { ...exercise, sets: [...exercise.sets, { weight: previous?.weight ?? "", reps: "" }] };
    });
  }

  function removeSet(exerciseIndex: number, setIndex: number) {
    patchExercise(exerciseIndex, (exercise) => {
      if (exercise.sets.length <= 1) return { ...exercise, sets: [{ weight: "", reps: "" }] };
      return { ...exercise, sets: exercise.sets.filter((_, index) => index !== setIndex) };
    });
  }

  function copyLast(exerciseIndex: number) {
    setDraft((current) => {
      const exercise = current.exercises[exerciseIndex];
      if (!exercise) return current;
      const stats = history.find((item) => item.key === normalizeExerciseName(exercise.name));
      const last = stats?.last?.sets ?? [];
      if (last.length === 0) return current;
      const exercises = current.exercises.slice();
      exercises[exerciseIndex] = {
        ...exercise,
        sets: last.map((set) => ({ weight: formatLoad(set.weight), reps: String(set.reps) })),
      };
      return { ...current, exercises };
    });
  }

  function switchLift(exerciseIndex: number, nextName: string) {
    setDraft((current) => {
      const exercise = current.exercises[exerciseIndex];
      if (!exercise) return current;
      const stats = history.find((item) => item.key === normalizeExerciseName(nextName));
      const lastSets = stats?.last?.sets ?? [];
      const sets = exercise.sets.map((set, index) => {
        const prior = lastSets[index] ?? lastSets.at(-1);
        return {
          weight: prior ? formatLoad(prior.weight) : set.weight,
          reps: set.reps.trim() === "" ? "" : set.reps,
        };
      });
      const slotCount = Math.max(sets.length, lastSets.length);
      while (sets.length < slotCount && sets.length < 20) {
        const prior = lastSets[sets.length];
        sets.push({ weight: prior ? formatLoad(prior.weight) : sets.at(-1)?.weight ?? "", reps: "" });
      }
      const exercises = current.exercises.slice();
      exercises[exerciseIndex] = { ...exercise, name: nextName, sets };
      return { ...current, exercises };
    });
  }
}

function cueTone(status: string): string {
  if (status === "add-weight") return "bg-emerald-500/15 text-emerald-800 dark:text-emerald-200";
  if (status === "under") return "bg-amber-500/15 text-amber-800 dark:text-amber-200";
  return "bg-background text-muted-foreground";
}
