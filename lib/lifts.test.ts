import { describe, expect, it } from "vitest";
import {
  badgeLabels,
  badgesForSet,
  bestE1rmSet,
  bestSet,
  epley1RM,
  exerciseTimeline,
  formatLoad,
  personalRecords,
  progressionStatus,
  trendSentence,
  workoutConsistency,
  workingBadge,
  summarizeExercises,
  type LiftSession,
} from "./lifts";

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

  it("separates a heavier bar from the best estimated 1RM", () => {
    const estimated = bestE1rmSet([
      { weight: 135, reps: 1 },
      { weight: 100, reps: 12 },
    ]);
    expect(estimated).toMatchObject({ weight: 100, reps: 12 });
    expect(bestSet([{ weight: 135, reps: 1 }, { weight: 100, reps: 12 }])).toMatchObject({ weight: 135, reps: 1 });
    expect(formatLoad(132.5)).toBe("132.5");
    expect(formatLoad(185)).toBe("185");
  });

  it("flags a set that beats the aligned last set, the top set, or a PR", () => {
    const history: LiftSession[] = [
      {
        id: "a",
        day: "2026-11-01",
        notes: "",
        createdAt: "2026-11-01T15:00:00Z",
        exercises: [{ name: "Bench Press", sets: [{ weight: 185, reps: 5 }, { weight: 175, reps: 6 }] }],
      },
    ];
    const stats = summarizeExercises(history).find((item) => item.key === "bench press");
    const aligned = workingBadge(185, 6, { weight: 185, reps: 5 }, stats);
    expect(aligned.beatSet).toBe(true);
    expect(aligned.beatLast).toBe(true);
    expect(badgeLabels(aligned)).toContain("Beat last");
    const laterSet = workingBadge(176, 6, { weight: 175, reps: 6 }, stats);
    expect(laterSet.beatSet).toBe(true);
    expect(laterSet.beatLast).toBe(false);
    expect(badgeLabels(laterSet)).toEqual(["Beat this set"]);
    expect(workingBadge(190, 3, undefined, stats).weightPR).toBe(true);
    expect(workingBadge(185, 5, { weight: 185, reps: 5 }, stats).matchedLast).toBe(true);
  });

  it("waits to add weight until every planned set hits the top of the range", () => {
    const range = { repMin: 6, repMax: 10 };
    const slots = [
      { weight: 185, reps: 10 },
      { weight: 185, reps: 10 },
      { weight: 185, reps: 8 },
      { weight: null, reps: null },
    ];
    expect(progressionStatus(slots, range.repMin, range.repMax, 5).status).toBe("partial");
    const climb = [
      { weight: 185, reps: 10 },
      { weight: 185, reps: 10 },
      { weight: 185, reps: 8 },
      { weight: 185, reps: 6 },
    ];
    expect(progressionStatus(climb, 6, 10, 5).status).toBe("climb");
    const ready = climb.map((slot) => ({ ...slot, reps: 10 }));
    expect(progressionStatus(ready, 6, 10, 5)).toMatchObject({ status: "add-weight", message: expect.stringContaining("190") });
    const light = [{ weight: 185, reps: 4 }, { weight: 185, reps: 10 }];
    expect(progressionStatus(light, 6, 10, 5).status).toBe("under");
    expect(progressionStatus(ready, null, null, 5).status).toBe("no-range");
  });

  it("builds a per-lift timeline, records, and a trend", () => {
    const sessions: LiftSession[] = [
      {
        id: "a",
        day: "2026-11-01",
        notes: "",
        createdAt: "2026-11-01T15:00:00Z",
        title: "Push A",
        exercises: [{ name: "Bench Press", sets: [{ weight: 175, reps: 5 }, { weight: 135, reps: 20 }] }],
      },
      {
        id: "b",
        day: "2026-11-08",
        notes: "",
        createdAt: "2026-11-08T15:00:00Z",
        exercises: [{ name: "bench press", sets: [{ weight: 185, reps: 5 }] }],
      },
    ];
    const points = exerciseTimeline(sessions, "Bench Press");
    expect(points.map((point) => point.day)).toEqual(["2026-11-01", "2026-11-08"]);
    expect(points[0]?.top).toMatchObject({ weight: 175, reps: 5 });
    expect(points[0]?.estimated).toMatchObject({ weight: 135, reps: 20 });
    expect(points[1]?.top).toMatchObject({ weight: 185, reps: 5 });
    expect(points[1]?.volume).toBe(925);
    const records = personalRecords(points);
    expect(records.weight?.sessionId).toBe("b");
    expect(records.volume?.sessionId).toBe("a");
    expect(trendSentence("Top-set weight", "lb", [175, 185])).toBe("Top-set weight is up 10 lb across 2 sessions.");
    expect(trendSentence("Estimated 1RM", "lb", [200])).toMatch(/One session/);
  });

  it("counts lifting days for the recent weeks", () => {
    const sessions: LiftSession[] = [
      { id: "a", day: "2026-12-08", notes: "", createdAt: "2026-12-08T15:00:00Z", exercises: [] },
      { id: "b", day: "2026-12-12", notes: "", createdAt: "2026-12-12T15:00:00Z", exercises: [] },
      { id: "c", day: "2026-12-12", notes: "", createdAt: "2026-12-12T18:00:00Z", exercises: [] },
    ];
    const summary = workoutConsistency(sessions, "2026-12-12");
    expect(summary.last7).toBe(2);
    expect(summary.last28).toBe(2);
    expect(summary.weeks.at(-1)).toEqual({ start: "2026-12-07", days: 2 });
    expect(summary.recent[0]?.id).toBe("c");
  });
});
