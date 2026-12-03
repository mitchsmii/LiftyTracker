import { describe, expect, it } from "vitest";
import { parseMacroFactorCsv } from "./csv";

describe("MacroFactor CSV", () => {
  it("sums a food log and keeps a kilogram weight as pounds", () => {
    const food = parseMacroFactorCsv(
      `Date,Food Name,Calories,Protein (g)\n2026-11-30,Oats,400,20\n2026-11-30,Chicken,500,50\n`,
      "lb",
    );
    expect(food.days[0]).toMatchObject({ calories: 900, protein: 70 });
    const weight = parseMacroFactorCsv(`Date,Calories,Weight (kg)\n2026-11-29,3400,84\n`, "lb");
    expect(weight.days[0].bodyweightLb).toBeCloseTo(185.2, 1);
    expect(weight.days[0].calories).toBe(3400);
  });
});
