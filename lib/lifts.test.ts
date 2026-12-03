import { describe, expect, it } from "vitest";
import { badgesForSet, bestSet, epley1RM, summarizeExercises, type LiftSession } from "./lifts";

describe("lift comparisons", () => {
  it("uses the Epley estimate and treats a single as the weight", () => {
    expect(epley1RM(100, 1)).toBe(100);
    expect(epley1RM(100, 5)).toBeCloseTo(116.666, 2);
  });

  it("picks the heaviest set, then the most reps", () => {
    expect(bestSet([{ weight: 135, reps: 10 }, { weight: 185, reps: 5 }, { weight: 185, reps: 3 }])).toMatchObject({
      weight: 185,
      reps: 5,
    });
  });

  it("flags a beat of the last session and an all-time weight PR", () => {
    const history: LiftSession[] = [
      {
        id: "a",
        day: "2026-11-01",
        notes: "",
        createdAt: "2026-11-01T15:00:00Z",
        exercises: [{ name: "Bench Press", sets: [{ weight: 185, reps: 5 }] }],
      },
      {
        id: "b",
        day: "2026-11-08",
        notes: "",
        createdAt: "2026-11-08T15:00:00Z",
        exercises: [{ name: "bench press", sets: [{ weight: 185, reps: 6 }] }],
      },
    ];
    const stats = summarizeExercises(history).find((item) => item.key === "bench press");
    expect(stats?.last?.best).toMatchObject({ weight: 185, reps: 6 });
    expect(stats?.topWeight).toBe(185);
    expect(badgesForSet(185, 7, stats).beatLast).toBe(true);
    expect(badgesForSet(185, 6, stats).matchedLast).toBe(true);
    expect(badgesForSet(190, 3, stats).weightPR).toBe(true);
    expect(badgesForSet(135, 5, stats).beatLast).toBe(false);
  });
});
