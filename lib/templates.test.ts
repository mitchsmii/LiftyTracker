import { describe, expect, it } from "vitest";
import { epley1RM, type ExerciseStats } from "./lifts";
import { buildTemplateSession, templateByKey, templateForWeekday, WORKOUT_TEMPLATES, type TemplateExercise } from "./templates";

function plan(key: string): Pick<TemplateExercise, "name" | "sets" | "repMin" | "repMax">[] {
  return (templateByKey(key)?.exercises ?? []).map(({ name, sets, repMin, repMax }) => ({
    name,
    sets,
    repMin,
    repMax,
  }));
}

describe("6-day templates", () => {
  it("uses the exact Monday through Saturday prescriptions", () => {
    expect(plan("push-a")).toEqual([
      { name: "Dumbbell Overhead Press", sets: 3, repMin: 6, repMax: 8 },
      { name: "Incline Dumbbell Press", sets: 3, repMin: 8, repMax: 12 },
      { name: "Pec Deck", sets: 3, repMin: 10, repMax: 12 },
      { name: "Cable Lateral Raises", sets: 3, repMin: 12, repMax: 15 },
      { name: "Skull Crushers", sets: 3, repMin: 8, repMax: 12 },
      { name: "Straight-Bar Triceps Pushdown", sets: 3, repMin: 10, repMax: 12 },
    ]);
    expect(plan("push-a").map((slot) => slot.name).join(" ").toLowerCase()).not.toContain("bench");
    expect(plan("pull-a")).toEqual([
      { name: "Lat Pulldown", sets: 3, repMin: 8, repMax: 10 },
      { name: "Barbell Row", sets: 3, repMin: 8, repMax: 10 },
      { name: "Seated Cable Row", sets: 3, repMin: 10, repMax: 12 },
      { name: "Face Pulls", sets: 3, repMin: 12, repMax: 15 },
      { name: "Incline Dumbbell Curls", sets: 3, repMin: 8, repMax: 12 },
      { name: "Hammer Curls", sets: 3, repMin: 10, repMax: 12 },
    ]);
    expect(plan("legs-a")).toEqual([
      { name: "Back Squat", sets: 3, repMin: 5, repMax: 8 },
      { name: "Bulgarian Split Squats", sets: 3, repMin: 8, repMax: 10 },
      { name: "Seated Leg Curl", sets: 3, repMin: 10, repMax: 12 },
      { name: "Leg Extension", sets: 3, repMin: 10, repMax: 12 },
      { name: "Standing Calf Raise", sets: 3, repMin: 10, repMax: 15 },
    ]);
    expect(plan("push-b")).toEqual([
      { name: "Barbell Bench Press", sets: 3, repMin: 6, repMax: 8 },
      { name: "Incline Dumbbell Press", sets: 3, repMin: 8, repMax: 10 },
      { name: "Machine Chest Fly", sets: 3, repMin: 10, repMax: 12 },
      { name: "Dumbbell Lateral Raises", sets: 3, repMin: 12, repMax: 15 },
      { name: "Overhead Cable Triceps Extension", sets: 3, repMin: 10, repMax: 12 },
      { name: "Rope Triceps Pushdown", sets: 3, repMin: 10, repMax: 12 },
    ]);
    expect(plan("push-b")[0]?.name).toBe("Barbell Bench Press");
    expect(plan("pull-b")).toEqual([
      { name: "Lat Pulldown", sets: 3, repMin: 8, repMax: 10 },
      { name: "Barbell Row", sets: 3, repMin: 8, repMax: 12 },
      { name: "Seated Cable Row", sets: 3, repMin: 10, repMax: 12 },
      { name: "Face Pulls", sets: 3, repMin: 12, repMax: 15 },
      { name: "EZ-Bar Curls", sets: 3, repMin: 8, repMax: 12 },
      { name: "Preacher Curls", sets: 3, repMin: 10, repMax: 12 },
    ]);
    expect(plan("legs-b")).toEqual([
      { name: "Leg Press", sets: 3, repMin: 8, repMax: 12 },
      { name: "45° Back Extension", sets: 3, repMin: 10, repMax: 12 },
      { name: "Lying Leg Curl", sets: 3, repMin: 10, repMax: 12 },
      { name: "Leg Extension", sets: 3, repMin: 10, repMax: 12 },
      { name: "Seated Calf Raise", sets: 3, repMin: 12, repMax: 15 },
    ]);
    expect(plan("legs-b").map((slot) => slot.name).join(" ").toLowerCase()).not.toContain("squat");
    expect(WORKOUT_TEMPLATES).toHaveLength(6);
    expect(templateByKey("push-a")?.exercises).toHaveLength(6);
    expect(templateByKey("pull-a")?.exercises).toHaveLength(6);
    expect(templateByKey("legs-a")?.exercises).toHaveLength(5);
    expect(templateByKey("push-b")?.exercises).toHaveLength(6);
    expect(templateByKey("pull-b")?.exercises).toHaveLength(6);
    expect(templateByKey("legs-b")?.exercises).toHaveLength(5);
    for (const template of WORKOUT_TEMPLATES) {
      for (const slot of template.exercises) {
        expect(slot.sets).toBe(3);
        expect(slot).not.toHaveProperty("alternate");
      }
    }
  });

  it("suggests the split from the weekday and rests on Sunday", () => {
    expect(templateForWeekday("Monday")?.key).toBe("push-a");
    expect(templateForWeekday("Friday")?.key).toBe("pull-b");
    expect(templateForWeekday("Saturday")?.name).toBe("Legs B");
    expect(templateForWeekday("Sunday")).toBeNull();
  });

  it("opens each lift on three sets and carries last time's weight forward", () => {
    const history: ExerciseStats[] = [
      {
        key: "lat pulldown",
        name: "Lat Pulldown",
        sessionCount: 1,
        topWeight: 120,
        topWeightReps: 3,
        bestE1rm: epley1RM(120, 3),
        last: {
          sessionId: "s",
          day: "2026-12-12",
          sets: [
            { weight: 120, reps: 3 },
            { weight: 120, reps: 3 },
            { weight: 100, reps: 3 },
          ],
          best: { weight: 120, reps: 3, e1rm: epley1RM(120, 3) },
        },
      },
    ];
    const pullA = templateByKey("pull-a");
    if (!pullA) throw new Error("missing pull-a");
    const session = buildTemplateSession(pullA, "2026-12-15", history);
    expect(session.title).toBe("Pull A");
    expect(session.exercises[0]).toMatchObject({
      name: "Lat Pulldown",
      targetSets: 3,
      repMin: 8,
      repMax: 10,
    });
    expect(session.exercises[0]?.sets).toEqual([
      { weight: 120, reps: 0 },
      { weight: 120, reps: 0 },
      { weight: 100, reps: 0 },
    ]);
    expect(session.exercises[1]?.name).toBe("Barbell Row");
    expect(session.exercises).toHaveLength(6);
    expect(session.exercises.every((exercise) => exercise.targetSets === 3)).toBe(true);

    const pullB = templateByKey("pull-b");
    if (!pullB) throw new Error("missing pull-b");
    const friday = buildTemplateSession(pullB, "2026-12-18", history);
    expect(friday.exercises[0]).toMatchObject({ name: "Lat Pulldown", targetSets: 3, repMin: 8, repMax: 10 });
    expect(friday.exercises[1]?.name).toBe("Barbell Row");
    expect(friday.exercises[4]?.name).toBe("EZ-Bar Curls");
  });
});
