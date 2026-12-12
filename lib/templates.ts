import { normalizeExerciseName, type ExerciseStats, type LiftSession } from "./lifts";

/** Every lift opens with three working sets. Extra sets stay optional. */
export const DEFAULT_SETS = 3;

export type TemplateExercise = {
  name: string;
  sets: number;
  repMin: number;
  repMax: number;
  increment: number;
};

export type WorkoutTemplate = {
  key: string;
  name: string;
  day: string;
  /** Shown under the title so the session is recognizable at a glance. */
  note: string;
  exercises: TemplateExercise[];
};

const LB = 5;

export const WORKOUT_TEMPLATES: WorkoutTemplate[] = [
  {
    key: "push-a",
    name: "Push A",
    day: "Monday",
    note: "Overhead press. No bench.",
    exercises: [
      { name: "Dumbbell Overhead Press", sets: 3, repMin: 6, repMax: 8, increment: LB },
      { name: "Incline Dumbbell Press", sets: 3, repMin: 8, repMax: 12, increment: LB },
      { name: "Pec Deck", sets: 3, repMin: 10, repMax: 12, increment: LB },
      { name: "Cable Lateral Raises", sets: 3, repMin: 12, repMax: 15, increment: LB },
      { name: "Skull Crushers", sets: 3, repMin: 8, repMax: 12, increment: LB },
      { name: "Straight-Bar Triceps Pushdown", sets: 3, repMin: 10, repMax: 12, increment: LB },
    ],
  },
  {
    key: "pull-a",
    name: "Pull A",
    day: "Tuesday",
    note: "Pulldown, rows, then curls.",
    exercises: [
      { name: "Lat Pulldown", sets: 3, repMin: 8, repMax: 10, increment: LB },
      { name: "Barbell Row", sets: 3, repMin: 8, repMax: 10, increment: LB },
      { name: "Seated Cable Row", sets: 3, repMin: 10, repMax: 12, increment: LB },
      { name: "Face Pulls", sets: 3, repMin: 12, repMax: 15, increment: LB },
      { name: "Incline Dumbbell Curls", sets: 3, repMin: 8, repMax: 12, increment: LB },
      { name: "Hammer Curls", sets: 3, repMin: 10, repMax: 12, increment: LB },
    ],
  },
  {
    key: "legs-a",
    name: "Legs A",
    day: "Wednesday",
    note: "Squat day.",
    exercises: [
      { name: "Back Squat", sets: 3, repMin: 5, repMax: 8, increment: LB },
      { name: "Bulgarian Split Squats", sets: 3, repMin: 8, repMax: 10, increment: LB },
      { name: "Seated Leg Curl", sets: 3, repMin: 10, repMax: 12, increment: LB },
      { name: "Leg Extension", sets: 3, repMin: 10, repMax: 12, increment: LB },
      { name: "Standing Calf Raise", sets: 3, repMin: 10, repMax: 15, increment: LB },
    ],
  },
  {
    key: "push-b",
    name: "Push B",
    day: "Thursday",
    note: "Bench day.",
    exercises: [
      { name: "Barbell Bench Press", sets: 3, repMin: 6, repMax: 8, increment: LB },
      { name: "Incline Dumbbell Press", sets: 3, repMin: 8, repMax: 10, increment: LB },
      { name: "Machine Chest Fly", sets: 3, repMin: 10, repMax: 12, increment: LB },
      { name: "Dumbbell Lateral Raises", sets: 3, repMin: 12, repMax: 15, increment: LB },
      { name: "Overhead Cable Triceps Extension", sets: 3, repMin: 10, repMax: 12, increment: LB },
      { name: "Rope Triceps Pushdown", sets: 3, repMin: 10, repMax: 12, increment: LB },
    ],
  },
  {
    key: "pull-b",
    name: "Pull B",
    day: "Friday",
    note: "Pulldown, rows, then curls.",
    exercises: [
      { name: "Lat Pulldown", sets: 3, repMin: 8, repMax: 10, increment: LB },
      { name: "Barbell Row", sets: 3, repMin: 8, repMax: 12, increment: LB },
      { name: "Seated Cable Row", sets: 3, repMin: 10, repMax: 12, increment: LB },
      { name: "Face Pulls", sets: 3, repMin: 12, repMax: 15, increment: LB },
      { name: "EZ-Bar Curls", sets: 3, repMin: 8, repMax: 12, increment: LB },
      { name: "Preacher Curls", sets: 3, repMin: 10, repMax: 12, increment: LB },
    ],
  },
  {
    key: "legs-b",
    name: "Legs B",
    day: "Saturday",
    note: "Leg press. No squat.",
    exercises: [
      { name: "Leg Press", sets: 3, repMin: 8, repMax: 12, increment: LB },
      { name: "45° Back Extension", sets: 3, repMin: 10, repMax: 12, increment: LB },
      { name: "Lying Leg Curl", sets: 3, repMin: 10, repMax: 12, increment: LB },
      { name: "Leg Extension", sets: 3, repMin: 10, repMax: 12, increment: LB },
      { name: "Seated Calf Raise", sets: 3, repMin: 12, repMax: 15, increment: LB },
    ],
  },
];

const BY_WEEKDAY: Record<string, string> = {
  Monday: "push-a",
  Tuesday: "pull-a",
  Wednesday: "legs-a",
  Thursday: "push-b",
  Friday: "pull-b",
  Saturday: "legs-b",
};

export function templateByKey(key: string): WorkoutTemplate | undefined {
  return WORKOUT_TEMPLATES.find((template) => template.key === key);
}

export function templateForWeekday(weekday: string): WorkoutTemplate | null {
  const key = BY_WEEKDAY[weekday];
  return key ? templateByKey(key) ?? null : null;
}

export function formatPrescription(exercise: TemplateExercise): string {
  return `${exercise.sets}×${exercise.repMin}–${exercise.repMax}`;
}

export function slotFor(templateKey: string | null | undefined, exerciseName: string): TemplateExercise | undefined {
  const template = templateKey ? templateByKey(templateKey) : undefined;
  if (!template) return undefined;
  const key = normalizeExerciseName(exerciseName);
  return template.exercises.find((slot) => normalizeExerciseName(slot.name) === key);
}

export function loadIncrement(templateKey: string | null | undefined, exerciseName: string): number {
  return slotFor(templateKey, exerciseName)?.increment ?? 5;
}

export function buildTemplateSession(template: WorkoutTemplate, day: string, history: ExerciseStats[]): LiftSession {
  return {
    id: crypto.randomUUID(),
    day,
    notes: "",
    createdAt: new Date().toISOString(),
    title: template.name,
    templateKey: template.key,
    exercises: template.exercises.map((slot) => {
      const stats = history.find((item) => item.key === normalizeExerciseName(slot.name));
      const lastSets = stats?.last?.sets ?? [];
      const count = slot.sets > 0 ? slot.sets : DEFAULT_SETS;
      const sets = Array.from({ length: count }, (_, index) => {
        const prior = lastSets[index] ?? (lastSets.length > 0 ? lastSets[lastSets.length - 1] : undefined);
        return { weight: prior?.weight ?? 0, reps: 0 };
      });
      return { name: slot.name, sets, repMin: slot.repMin, repMax: slot.repMax, targetSets: count };
    }),
  };
}

export function templateExerciseNames(): string[] {
  const names: string[] = [];
  const seen = new Set<string>();
  for (const template of WORKOUT_TEMPLATES) {
    for (const slot of template.exercises) {
      const key = normalizeExerciseName(slot.name);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      names.push(slot.name);
    }
  }
  return names;
}
