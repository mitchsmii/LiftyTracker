"use client";

import { Fragment, useMemo, useState, type FocusEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { formatMonthDay } from "@/lib/dates";
import {
  displayName,
  formatLoad,
  normalizeExerciseName,
  recentExerciseNames,
  summarizeExercises,
  type ExerciseStats,
  type LiftExercise,
  type LiftSession,
} from "@/lib/lifts";
import { DEFAULT_SETS, templateByKey, templateExerciseNames } from "@/lib/templates";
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
    exercises.push(blankExercise());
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

function blankExercise(): DraftExercise {
  return { name: "", repMin: null, repMax: null, targetSets: DEFAULT_SETS, sets: emptySets(DEFAULT_SETS) };
}

function emptySets(count: number, weight = ""): DraftSet[] {
  return Array.from({ length: count }, () => ({ weight, reps: "" }));
}

function withLastWeights(exercise: DraftExercise, name: string, history: ExerciseStats[]): DraftExercise {
  const next = { ...exercise, name };
  if (exercise.sets.some((set) => set.reps.trim() !== "")) return next;
  const lastSets = history.find((item) => item.key === normalizeExerciseName(name))?.last?.sets ?? [];
  if (lastSets.length === 0) return next;
  return {
    ...next,
    sets: exercise.sets.map((set, index) => {
      const prior = lastSets[index] ?? lastSets[lastSets.length - 1];
      return { weight: prior ? formatLoad(prior.weight) : set.weight, reps: "" };
    }),
  };
}

function selectOnFocus(event: FocusEvent<HTMLInputElement>) {
  event.currentTarget.select();
}

function targetLabel(exercise: DraftExercise): string | null {
  if (exercise.repMin == null || exercise.repMax == null || exercise.repMin <= 0) return null;
  const sets = exercise.targetSets > 0 ? exercise.targetSets : exercise.sets.length;
  return `${sets}×${exercise.repMin}–${exercise.repMax}`;
}

/** One all-time max for this lift: heaviest weight, and the reps logged at that weight. */
function maxLabel(stats: ExerciseStats | undefined): string | null {
  if (!stats || stats.sessionCount <= 0) return null;
  return `Max ${formatLoad(stats.topWeight)} lb × ${stats.topWeightReps}`;
}

function beatsMaxWeight(weightText: string, stats: ExerciseStats | undefined): boolean {
  if (!stats || stats.sessionCount <= 0) return false;
  const weight = Number(weightText);
  return Number.isFinite(weight) && weight > stats.topWeight;
}

function workoutDateLabel(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  return `${formatMonthDay(iso)}, ${iso.slice(0, 4)}`;
}

export function WorkoutEditor({ session, onClose }: { session: LiftSession; onClose: () => void }) {
  const log = useLog();
  const history = useMemo(() => summarizeExercises(log.sessions, session.id), [log.sessions, session.id]);
  const [draft, setDraft] = useState(() => toDraft(session, history));
  const [renaming, setRenaming] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const template = draft.templateKey ? templateByKey(draft.templateKey) : undefined;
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
      if (exercise.sets.length <= 1) return exercise;
      return { ...exercise, sets: exercise.sets.filter((_, index) => index !== setIndex) };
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
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <div className="sticky top-0 z-20 -mx-4 -mt-4 border-b bg-background/95 px-3 pt-2 pb-1.5 backdrop-blur">
        <div className="flex items-center gap-1">
          <Button type="button" variant="ghost" className="h-9 px-2.5" onClick={onClose}>Close</Button>
          <input
            aria-label="Workout name"
            className="min-w-0 flex-1 truncate bg-transparent text-center text-sm font-medium outline-none placeholder:text-muted-foreground"
            placeholder="Workout"
            value={draft.title}
            onChange={(event) => {
              const title = event.target.value;
              setDraft((current) => ({ ...current, title }));
            }}
          />
          <Button type="submit" className="h-9 px-3" disabled={saving}>{saving ? "Saving…" : "Save"}</Button>
        </div>
        <div className="flex justify-center">
          <label className="relative inline-flex cursor-pointer items-center">
            <span aria-hidden className="text-[11px] text-muted-foreground">{workoutDateLabel(draft.day)}{template?.note ? ` · ${template.note}` : ""}</span>
            <input
              type="date"
              aria-label="Workout date"
              className="absolute inset-0 cursor-pointer opacity-0"
              value={draft.day}
              max={log.today}
              onChange={(event) => {
                const day = event.target.value;
                if (!day) return;
                setDraft((current) => ({ ...current, day }));
              }}
            />
          </label>
        </div>
      </div>

      {draft.exercises.map((exercise, exerciseIndex) => {
        const stats = history.find((item) => item.key === normalizeExerciseName(exercise.name));
        const target = targetLabel(exercise);
        const max = maxLabel(stats);
        const editingName = renaming === exerciseIndex || exercise.name.trim() === "";
        return (
          <section key={exerciseIndex} className="rounded-2xl bg-card px-2.5 py-2 ring-1 ring-foreground/10">
            <div className="min-w-0">
              {editingName ? (
                <input
                  aria-label="Exercise"
                  autoCapitalize="words"
                  autoComplete="off"
                  autoFocus={renaming === exerciseIndex}
                  className="w-full bg-transparent text-[15px] leading-tight font-medium outline-none placeholder:text-muted-foreground"
                  placeholder="Exercise"
                  value={exercise.name}
                  onBlur={() => setRenaming((current) => (current === exerciseIndex ? null : current))}
                  onChange={(event) => {
                    const name = event.target.value;
                    patchExercise(exerciseIndex, (current) => withLastWeights(current, name, history));
                  }}
                />
              ) : (
                <button
                  type="button"
                  className="block w-full truncate text-left text-[15px] leading-tight font-medium"
                  onClick={() => setRenaming(exerciseIndex)}
                >
                  {exercise.name}
                </button>
              )}
              {target || max ? (
                <p className="mt-0.5 flex flex-wrap items-baseline gap-x-2 text-[11px] leading-tight tabular-nums">
                  {target ? <span className="text-muted-foreground">{target}</span> : null}
                  {max ? <span className="font-medium text-foreground/80">{max}</span> : null}
                </p>
              ) : null}
            </div>

            {exercise.name.trim() === "" ? (
              <div className="mt-1.5 flex gap-1.5 overflow-x-auto">
                {suggestions.slice(0, 8).map((name) => (
                  <Button key={name} type="button" variant="outline" size="sm" className="shrink-0" onClick={() => patchExercise(exerciseIndex, (current) => withLastWeights(current, name, history))}>
                    {name}
                  </Button>
                ))}
              </div>
            ) : null}

            <div className="mt-1.5 grid grid-cols-[1.15rem_minmax(0,1fr)_4.25rem_1.4rem] items-center gap-x-1.5 gap-y-1">
              <span className="text-center text-[10px] text-muted-foreground">Set</span>
              <span className="text-center text-[10px] text-muted-foreground">lb</span>
              <span className="text-center text-[10px] text-muted-foreground">reps</span>
              <span aria-hidden className="text-[10px]"> </span>
              {exercise.sets.map((set, setIndex) => {
                const record = beatsMaxWeight(set.weight, stats);
                const field = record
                  ? "h-9 border-emerald-400/80 bg-emerald-500/15 text-center text-base tabular-nums ring-1 ring-emerald-400"
                  : "h-9 bg-background/50 text-center text-base tabular-nums";
                return (
                  <Fragment key={setIndex}>
                    <span className="text-center text-xs tabular-nums text-muted-foreground">{setIndex + 1}</span>
                    <Input
                      className={`${field} px-1`}
                      inputMode="decimal"
                      aria-label={record ? `Set ${setIndex + 1} weight in pounds, personal record` : `Set ${setIndex + 1} weight in pounds`}
                      value={set.weight}
                      onFocus={selectOnFocus}
                      onChange={(event) => updateSet(exerciseIndex, setIndex, { weight: event.target.value })}
                    />
                    <Input
                      className={`${field} px-1`}
                      inputMode="numeric"
                      aria-label={`Set ${setIndex + 1} reps`}
                      value={set.reps}
                      onFocus={selectOnFocus}
                      onChange={(event) => updateSet(exerciseIndex, setIndex, { reps: event.target.value })}
                    />
                    <span className={`text-center text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 ${record ? "" : "invisible"}`} aria-hidden={!record}>PR</span>
                  </Fragment>
                );
              })}
            </div>

            <div className="mt-1 flex items-center gap-3 text-[11px] text-muted-foreground">
              <button type="button" className="py-0.5 underline-offset-2 hover:underline disabled:opacity-40" disabled={exercise.sets.length >= 20} onClick={() => addSet(exerciseIndex)}>Add set</button>
              {exercise.sets.length > 1 ? (
                <button type="button" className="py-0.5 underline-offset-2 hover:underline" onClick={() => removeSet(exerciseIndex, exercise.sets.length - 1)}>Remove set</button>
              ) : null}
              <button
                type="button"
                className="py-0.5 underline-offset-2 hover:underline"
                onClick={() => {
                  setRenaming(null);
                  setDraft((current) => ({ ...current, exercises: current.exercises.filter((_, index) => index !== exerciseIndex) }));
                }}
              >
                Remove exercise
              </button>
            </div>
          </section>
        );
      })}

      <Button
        type="button"
        variant="outline"
        className="h-9"
        onClick={() => setDraft((current) => ({
          ...current,
          exercises: [...current.exercises, blankExercise()],
        }))}
      >
        Add exercise
      </Button>
      <Textarea className="min-h-12" value={draft.notes} placeholder="Session note" onChange={(event) => {
        const notes = event.target.value;
        setDraft((current) => ({ ...current, notes }));
      }} />
      {formError ? <p className="text-sm text-destructive" role="alert">{formError}</p> : null}
      <Button type="submit" className="h-10" disabled={saving}>{saving ? "Saving…" : "Save workout"}</Button>
      {log.sessions.some((item) => item.id === draft.id) ? (
        <Button
          type="button"
          variant="destructive"
          className="h-9"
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
}
