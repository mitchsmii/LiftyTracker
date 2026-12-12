import { addDays, startOfWeekMonday } from "./dates";

export type SetEntry = { weight: number; reps: number };

export type BestSet = { weight: number; reps: number; e1rm: number };

export type LiftExercise = {
  name: string;
  sets: SetEntry[];
  repMin?: number | null;
  repMax?: number | null;
  targetSets?: number | null;
};

export type LiftSession = {
  id: string;
  day: string;
  notes: string;
  createdAt: string;
  title?: string;
  templateKey?: string | null;
  exercises: LiftExercise[];
};

/** Epley estimate. A single is the weight itself. */
export function epley1RM(weight: number, reps: number): number {
  if (!Number.isFinite(weight) || !Number.isFinite(reps)) return 0;
  if (weight <= 0 || reps <= 0) return 0;
  if (reps === 1) return weight;
  return weight * (1 + reps / 30);
}

export function normalizeExerciseName(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLowerCase();
}

export function displayName(name: string): string {
  return name.trim().replace(/\s+/g, " ");
}

/** Heaviest weight, then most reps. That is the number to beat next time. */
export function bestSet(sets: SetEntry[]): BestSet | null {
  let best: BestSet | null = null;
  for (const set of sets) {
    if (!Number.isFinite(set.weight) || !Number.isFinite(set.reps)) continue;
    if (set.weight < 0 || set.reps <= 0) continue;
    const candidate: BestSet = { weight: set.weight, reps: set.reps, e1rm: epley1RM(set.weight, set.reps) };
    if (!best || compareBest(candidate, best) > 0) best = candidate;
  }
  return best;
}

function compareBest(a: BestSet, b: BestSet): number {
  if (a.weight !== b.weight) return a.weight - b.weight;
  if (a.reps !== b.reps) return a.reps - b.reps;
  return a.e1rm - b.e1rm;
}

export type ExerciseStats = {
  key: string;
  name: string;
  sessionCount: number;
  topWeight: number;
  topWeightReps: number;
  bestE1rm: number;
  last: { sessionId: string; day: string; sets: SetEntry[]; best: BestSet } | null;
};

export function summarizeExercises(sessions: LiftSession[], excludeSessionId?: string): ExerciseStats[] {
  const ordered = sessions
    .filter((session) => session.id !== excludeSessionId)
    .slice()
    .sort((a, b) => (a.day === b.day ? a.createdAt.localeCompare(b.createdAt) : a.day.localeCompare(b.day)));
  const map = new Map<string, ExerciseStats>();
  for (const session of ordered) {
    const seen = new Set<string>();
    for (const exercise of session.exercises) {
      const key = normalizeExerciseName(exercise.name);
      if (!key) continue;
      const sets = exercise.sets.filter((set) => set.weight >= 0 && set.reps > 0);
      if (sets.length === 0) continue;
      let stats = map.get(key);
      if (!stats) {
        stats = {
          key,
          name: displayName(exercise.name),
          sessionCount: 0,
          topWeight: 0,
          topWeightReps: 0,
          bestE1rm: 0,
          last: null,
        };
        map.set(key, stats);
      }
      stats.name = displayName(exercise.name);
      if (!seen.has(key)) {
        stats.sessionCount += 1;
        seen.add(key);
      }
      for (const set of sets) {
        const e1rm = epley1RM(set.weight, set.reps);
        if (set.weight > stats.topWeight || (set.weight === stats.topWeight && set.reps >= stats.topWeightReps)) {
          stats.topWeight = set.weight;
          stats.topWeightReps = set.reps;
        }
        if (e1rm > stats.bestE1rm) stats.bestE1rm = e1rm;
      }
      const best = bestSet(sets);
      if (best) stats.last = { sessionId: session.id, day: session.day, sets, best };
    }
  }
  return [...map.values()].sort((a, b) => (b.last?.day ?? "").localeCompare(a.last?.day ?? ""));
}

export type SetBadge = { weightPR: boolean; e1rmPR: boolean; beatLast: boolean; matchedLast: boolean };

export function badgesForSet(weight: number, reps: number, stats: ExerciseStats | undefined): SetBadge {
  const none = { weightPR: false, e1rmPR: false, beatLast: false, matchedLast: false };
  if (!stats || stats.sessionCount === 0) return none;
  if (!Number.isFinite(weight) || !Number.isFinite(reps) || weight < 0 || reps <= 0) return none;
  const e1rm = epley1RM(weight, reps);
  const last = stats.last?.best;
  return {
    weightPR: weight > stats.topWeight,
    e1rmPR: e1rm > stats.bestE1rm + 0.05,
    beatLast: Boolean(last) && (weight > last!.weight || (weight === last!.weight && reps > last!.reps)),
    matchedLast: Boolean(last) && weight === last!.weight && reps === last!.reps,
  };
}

export const STARTER_LIFTS = ["Bench Press", "Back Squat", "Deadlift", "Overhead Press", "Barbell Row", "Pull-up"];

export function formatLoad(weight: number): string {
  if (!Number.isFinite(weight)) return "";
  const rounded = Math.round(weight * 1000) / 1000;
  if (Object.is(rounded, -0)) return "0";
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

export function formatSet(weight: number, reps: number): string {
  return `${formatLoad(weight)}×${reps}`;
}

export function formatWhole(value: number): string {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Math.round(value));
}

/** Heaviest estimated 1RM, then the heavier bar if the estimates tie. */
export function bestE1rmSet(sets: SetEntry[]): BestSet | null {
  let best: BestSet | null = null;
  for (const set of sets) {
    if (!Number.isFinite(set.weight) || !Number.isFinite(set.reps)) continue;
    if (set.weight < 0 || set.reps <= 0) continue;
    const candidate: BestSet = { weight: set.weight, reps: set.reps, e1rm: epley1RM(set.weight, set.reps) };
    if (!best || candidate.e1rm > best.e1rm + 0.001 || (Math.abs(candidate.e1rm - best.e1rm) <= 0.001 && candidate.weight > best.weight)) {
      best = candidate;
    }
  }
  return best;
}

export function setVolume(sets: SetEntry[]): number {
  let total = 0;
  for (const set of sets) {
    if (set.weight < 0 || set.reps <= 0) continue;
    total += set.weight * set.reps;
  }
  return total;
}

export type WorkingBadge = {
  beatLast: boolean;
  beatSet: boolean;
  weightPR: boolean;
  e1rmPR: boolean;
  matchedLast: boolean;
};

const EMPTY_BADGE: WorkingBadge = { beatLast: false, beatSet: false, weightPR: false, e1rmPR: false, matchedLast: false };

/** Compare one working set with the aligned set from last time and with all-time marks. */
export function workingBadge(
  weight: number,
  reps: number,
  aligned: SetEntry | undefined,
  stats: ExerciseStats | undefined,
): WorkingBadge {
  if (!Number.isFinite(weight) || !Number.isFinite(reps) || weight < 0 || reps <= 0) return EMPTY_BADGE;
  const e1rm = epley1RM(weight, reps);
  const last = stats?.last?.best;
  const hasHistory = Boolean(stats && stats.sessionCount > 0);
  const beatSet = aligned != null && aligned.reps > 0 && aligned.weight >= 0 && (weight > aligned.weight || (weight === aligned.weight && reps > aligned.reps));
  const beatLast = last != null && (weight > last.weight || (weight === last.weight && reps > last.reps));
  const matchedLast = last != null && weight === last.weight && reps === last.reps;
  return {
    beatSet,
    beatLast,
    weightPR: hasHistory && stats != null && weight > stats.topWeight,
    e1rmPR: hasHistory && stats != null && e1rm > stats.bestE1rm + 0.05,
    matchedLast,
  };
}

export function badgeLabels(badge: WorkingBadge): string[] {
  const labels: string[] = [];
  if (badge.weightPR) labels.push("Weight PR");
  if (badge.e1rmPR) labels.push("1RM PR");
  if (badge.beatLast) labels.push("Beat last");
  else if (badge.beatSet) labels.push("Beat this set");
  if (labels.length === 0 && badge.matchedLast) labels.push("Matched last");
  return labels;
}

export function badgeHighlighted(badge: WorkingBadge): boolean {
  return badge.beatLast || badge.beatSet || badge.weightPR || badge.e1rmPR;
}

export type SlotInput = { weight: number | null; reps: number | null };

export type Progression = {
  status: "no-range" | "empty" | "partial" | "under" | "climb" | "add-weight";
  message: string;
};

function loggedSlots(slots: SlotInput[]): { weight: number; reps: number }[] {
  const logged: { weight: number; reps: number }[] = [];
  for (const slot of slots) {
    if (slot.reps == null || slot.weight == null) continue;
    if (!Number.isFinite(slot.reps) || !Number.isFinite(slot.weight)) continue;
    if (slot.reps <= 0 || slot.weight < 0) continue;
    logged.push({ weight: slot.weight, reps: slot.reps });
  }
  return logged;
}

/** Double progression: stay at this weight until every planned set hits the top of the rep range. */
export function progressionStatus(slots: SlotInput[], repMin: number | null, repMax: number | null, increment: number): Progression {
  if (repMin == null || repMax == null || repMin <= 0 || repMax < repMin) return { status: "no-range", message: "" };
  const logged = loggedSlots(slots);
  const prescription = `${slots.length}×${repMin}–${repMax}`;
  if (logged.length === 0) return { status: "empty", message: `Target ${prescription}.` };
  const sameWeight = logged.every((slot) => slot.weight === logged[0].weight);
  const nextWeight = sameWeight ? formatLoad(logged[0].weight + increment) : null;
  if (logged.length < slots.length) {
    const atTop = logged.filter((slot) => slot.reps >= repMax).length;
    return {
      status: "partial",
      message: `${logged.length} of ${slots.length} sets. ${atTop} hit ${repMax}. Finish the sets before adding weight.`,
    };
  }
  if (logged.some((slot) => slot.reps < repMin)) {
    const hold = sameWeight ? `${formatLoad(logged[0].weight)} lb` : "this weight";
    return { status: "under", message: `A set is under ${repMin} reps. Hold ${hold} or take a small drop.` };
  }
  if (logged.every((slot) => slot.reps >= repMax)) {
    const next = nextWeight ? ` Next time: ${nextWeight} lb.` : ` Add ${formatLoad(increment)} lb next time.`;
    return { status: "add-weight", message: `Every set hit ${repMax}.${next}` };
  }
  const shortest = Math.min(...logged.map((slot) => slot.reps));
  return {
    status: "climb",
    message: `In the ${repMin}–${repMax} range. Shortest set is ${shortest}. Add reps before you add weight.`,
  };
}

export type ExerciseSessionPoint = {
  sessionId: string;
  day: string;
  createdAt: string;
  title: string;
  sets: SetEntry[];
  top: BestSet;
  estimated: BestSet;
  volume: number;
};

export function exerciseTimeline(sessions: LiftSession[], exerciseKey: string): ExerciseSessionPoint[] {
  const target = normalizeExerciseName(exerciseKey);
  if (!target) return [];
  const ordered = sessions
    .slice()
    .sort((a, b) => (a.day === b.day ? a.createdAt.localeCompare(b.createdAt) : a.day.localeCompare(b.day)));
  const points: ExerciseSessionPoint[] = [];
  for (const session of ordered) {
    const sets = session.exercises
      .filter((exercise) => normalizeExerciseName(exercise.name) === target)
      .flatMap((exercise) => exercise.sets.filter((set) => set.weight >= 0 && set.reps > 0));
    const top = bestSet(sets);
    const estimated = bestE1rmSet(sets);
    if (!top || !estimated) continue;
    points.push({
      sessionId: session.id,
      day: session.day,
      createdAt: session.createdAt,
      title: session.title?.trim() || "Workout",
      sets,
      top,
      estimated,
      volume: setVolume(sets),
    });
  }
  return points;
}

export type PersonalRecords = {
  weight: ExerciseSessionPoint | null;
  e1rm: ExerciseSessionPoint | null;
  volume: ExerciseSessionPoint | null;
};

export function personalRecords(points: ExerciseSessionPoint[]): PersonalRecords {
  let weight: ExerciseSessionPoint | null = null;
  let e1rm: ExerciseSessionPoint | null = null;
  let volume: ExerciseSessionPoint | null = null;
  for (const point of points) {
    if (!weight || point.top.weight > weight.top.weight || (point.top.weight === weight.top.weight && point.top.reps >= weight.top.reps)) weight = point;
    if (!e1rm || point.estimated.e1rm > e1rm.estimated.e1rm) e1rm = point;
    if (!volume || point.volume > volume.volume) volume = point;
  }
  return { weight, e1rm, volume };
}

export function trendSentence(metricLabel: string, unit: string, points: number[]): string {
  if (points.length < 2) return "One session so far. The next one draws the line.";
  const delta = points[points.length - 1] - points[0];
  const amount = Math.abs(Math.round(delta));
  if (amount < 1) return `${metricLabel} is flat across ${points.length} sessions.`;
  const direction = delta > 0 ? "up" : "down";
  const noun = unit ? ` ${unit}` : "";
  return `${metricLabel} is ${direction} ${formatWhole(amount)}${noun} across ${points.length} sessions.`;
}

export type WeekBucket = { start: string; days: number };

export function workoutConsistency(sessions: LiftSession[], today: string) {
  const days = [...new Set(sessions.map((session) => session.day))].filter((day) => day <= today).sort();
  const last7Start = addDays(today, -6);
  const last28Start = addDays(today, -27);
  const weekStart = startOfWeekMonday(today);
  const weeks: WeekBucket[] = [];
  for (let index = 5; index >= 0; index -= 1) {
    const start = addDays(weekStart, -7 * index);
    const end = addDays(start, 6);
    weeks.push({ start, days: days.filter((day) => day >= start && day <= end).length });
  }
  const recent = sessions
    .slice()
    .sort((a, b) => (a.day === b.day ? b.createdAt.localeCompare(a.createdAt) : b.day.localeCompare(a.day)));
  return {
    last7: days.filter((day) => day >= last7Start && day <= today).length,
    last28: days.filter((day) => day >= last28Start && day <= today).length,
    weeks,
    recent,
    days,
  };
}

export function recentExerciseNames(sessions: LiftSession[]): string[] {
  const seen = new Set<string>();
  const names: string[] = [];
  const ordered = sessions
    .slice()
    .sort((a, b) => (a.day === b.day ? b.createdAt.localeCompare(a.createdAt) : b.day.localeCompare(a.day)));
  for (const session of ordered) {
    for (const exercise of session.exercises) {
      const name = displayName(exercise.name);
      const key = normalizeExerciseName(name);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      names.push(name);
    }
  }
  return names;
}
