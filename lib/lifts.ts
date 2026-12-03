export type SetEntry = { weight: number; reps: number };

export type BestSet = { weight: number; reps: number; e1rm: number };

export type LiftExercise = { name: string; sets: SetEntry[] };

export type LiftSession = {
  id: string;
  day: string;
  notes: string;
  createdAt: string;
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
