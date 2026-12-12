import { describe, expect, it } from "vitest";
import { epley1RM, type ExerciseStats } from "./lifts";
import { buildTemplateSession, templateByKey, templateForWeekday, WORKOUT_TEMPLATES, type TemplateExercise } from "./templates";

function plan(key: string): Pick<TemplateExercise, "name" | "sets" | "repMin" | "repMax" | "alternate">[] {
  return (templateByKey(key)?.exercises ?? []).map(({ name, sets, repMin, repMax, alternate }) => ({
    name,
    sets,
    repMin,
    repMax,
    alternate,
  }));
}

describe("6-day templates", () => {
  it("uses the exact Monday through Saturday prescriptions", () => {
    expect(plan("push-a")).toEqual([
      { name: "Barbell Bench Press", sets: 4, repMin: 6, repMax: 8, alternate: undefined },
      { name: "Incline Dumbbell Press", sets: 3, repMin: 8, repMax: 10, alternate: undefined },
      { name: "Machine Chest Fly", sets: 3, repMin: 10, repMax: 12, alternate: undefined },
      { name: "Dumbbell Lateral Raises", sets: 4, repMin: 12, repMax: 15, alternate: undefined },
      { name: "Overhead Cable Triceps Extension", sets: 3, repMin: 10, repMax: 12, alternate: undefined },
      { name: "Rope Triceps Pushdown", sets: 3, repMin: 10, repMax: 12, alternate: undefined },
    ]);
    expect(plan("pull-a")).toEqual([
      { name: "Weighted Pull-ups", sets: 4, repMin: 6, repMax: 10, alternate: "Lat Pulldown" },
      { name: "Chest-Supported Row", sets: 3, repMin: 8, repMax: 10, alternate: undefined },
      { name: "Seated Cable Row", sets: 3, repMin: 10, repMax: 12, alternate: undefined },
      { name: "Face Pulls", sets: 3, repMin: 12, repMax: 15, alternate: undefined },
      { name: "Incline Dumbbell Curls", sets: 3, repMin: 8, repMax: 12, alternate: undefined },
      { name: "Hammer Curls", sets: 3, repMin: 10, repMax: 12, alternate: undefined },
    ]);
    expect(plan("legs-a")).toEqual([
      { name: "Back Squat", sets: 4, repMin: 5, repMax: 8, alternate: undefined },
      { name: "Leg Press", sets: 3, repMin: 8, repMax: 12, alternate: undefined },
      { name: "Leg Curl", sets: 3, repMin: 10, repMax: 12, alternate: undefined },
      { name: "Leg Extension", sets: 3, repMin: 10, repMax: 12, alternate: undefined },
      { name: "Standing Calf Raise", sets: 4, repMin: 10, repMax: 15, alternate: undefined },
    ]);
    expect(plan("push-b")).toEqual([
      { name: "Overhead Press", sets: 4, repMin: 6, repMax: 8, alternate: undefined },
      { name: "Incline Dumbbell Press", sets: 3, repMin: 8, repMax: 12, alternate: undefined },
      { name: "Pec Deck", sets: 3, repMin: 10, repMax: 12, alternate: undefined },
      { name: "Cable Lateral Raises", sets: 4, repMin: 12, repMax: 15, alternate: undefined },
      { name: "Skull Crushers", sets: 3, repMin: 8, repMax: 12, alternate: "EZ-Bar Overhead Extension" },
      { name: "Straight-Bar Triceps Pushdown", sets: 3, repMin: 10, repMax: 12, alternate: "V-Bar Triceps Pushdown" },
    ]);
    expect(plan("push-b").map((slot) => slot.name).join(" ").toLowerCase()).not.toContain("bench");
    expect(plan("pull-b")).toEqual([
      { name: "Lat Pulldown", sets: 4, repMin: 8, repMax: 10, alternate: undefined },
      { name: "Chest-Supported Row", sets: 3, repMin: 8, repMax: 12, alternate: undefined },
      { name: "Seated Cable Row", sets: 3, repMin: 10, repMax: 12, alternate: undefined },
      { name: "Face Pulls", sets: 3, repMin: 12, repMax: 15, alternate: undefined },
      { name: "EZ-Bar Curls", sets: 3, repMin: 8, repMax: 12, alternate: "Cable Curls" },
      { name: "Preacher Curls", sets: 3, repMin: 10, repMax: 12, alternate: "Hammer Curls" },
    ]);
    expect(plan("legs-b")).toEqual([
      { name: "Romanian Deadlift", sets: 4, repMin: 6, repMax: 8, alternate: undefined },
      { name: "Hip Thrust", sets: 3, repMin: 8, repMax: 10, alternate: undefined },
      { name: "Leg Curl", sets: 3, repMin: 10, repMax: 12, alternate: undefined },
      { name: "Leg Extension", sets: 3, repMin: 10, repMax: 12, alternate: undefined },
      { name: "Seated Calf Raise", sets: 4, repMin: 12, repMax: 15, alternate: undefined },
    ]);
    expect(plan("legs-b").map((slot) => slot.name).join(" ").toLowerCase()).not.toContain("squat");
    expect(WORKOUT_TEMPLATES).toHaveLength(6);
    expect(templateByKey("push-a")?.exercises).toHaveLength(6);
    expect(templateByKey("pull-a")?.exercises).toHaveLength(6);
    expect(templateByKey("push-b")?.exercises).toHaveLength(6);
    expect(templateByKey("pull-b")?.exercises).toHaveLength(6);
  });

  it("suggests the split from the weekday and rests on Sunday", () => {
    expect(templateForWeekday("Monday")?.key).toBe("push-a");
    expect(templateForWeekday("Friday")?.key).toBe("pull-b");
    expect(templateForWeekday("Saturday")?.name).toBe("Legs B");
    expect(templateForWeekday("Sunday")).toBeNull();
  });

  it("starts Pull A on lat pulldown when that is the lift with history", () => {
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
      targetSets: 4,
      repMin: 6,
      repMax: 10,
    });
    expect(session.exercises[0]?.sets).toEqual([
      { weight: 120, reps: 0 },
      { weight: 120, reps: 0 },
      { weight: 100, reps: 0 },
      { weight: 100, reps: 0 },
    ]);
    expect(session.exercises).toHaveLength(6);

    const pullB = templateByKey("pull-b");
    if (!pullB) throw new Error("missing pull-b");
    const friday = buildTemplateSession(pullB, "2026-12-18", history);
    expect(friday.exercises[0]).toMatchObject({ name: "Lat Pulldown", targetSets: 4, repMin: 8, repMax: 10 });
  });
});
