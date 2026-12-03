import { parseFlexibleDate } from "./dates";

export type CsvDay = {
  date: string;
  calories?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
  bodyweightLb?: number;
};

const LB_PER_KG = 2.2046226218;

function parseTable(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const source = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < source.length; i += 1) {
    const char = source[i];
    if (quoted) {
      if (char === '"') {
        if (source[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else quoted = false;
      } else cell += char;
      continue;
    }
    if (char === '"') quoted = true;
    else if (char === ",") {
      row.push(cell);
      cell = "";
    } else if (char === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else if (char !== "\r") cell += char;
  }
  if (cell.length || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((cells) => cells.some((value) => value.trim() !== ""));
}

function norm(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function num(raw: string | undefined): number | undefined {
  if (!raw) return undefined;
  const text = raw.trim();
  if (!text || text === "-") return undefined;
  const n = Number(text.replace(/,/g, "").replace(/[^\d.+-]/g, ""));
  return Number.isFinite(n) ? n : undefined;
}

export function parseMacroFactorCsv(text: string, weightUnit: "lb" | "kg"): { days: CsvDay[]; skipped: number } {
  const table = parseTable(text);
  const headerIndex = table.findIndex((row) => row.some((cell) => /date|^day$/.test(norm(cell))));
  if (headerIndex < 0) throw new Error("No date column in that file.");
  const headers = table[headerIndex].map(norm);
  const col = (accept: (name: string) => boolean, score?: (name: string) => number) => {
    const matches = headers.map((header, index) => ({ header, index })).filter((item) => accept(item.header));
    if (!matches.length) return null;
    if (score) matches.sort((a, b) => score(b.header) - score(a.header));
    return matches[0].index;
  };
  const dateCol = col((name) => name === "date" || name === "day");
  const calorieCol = col((name) => !/target|goal|expend|burn|remain/.test(name) && /\b(calories|kcal|energy)\b/.test(name));
  const proteinCol = col((name) => !/target|goal/.test(name) && name.includes("protein"));
  const carbCol = col((name) => !/target|goal/.test(name) && name.includes("carb"), (name) => (name.includes("net") ? 0 : 1));
  const fatCol = col((name) => !/target|goal|saturat|trans|poly|mono|omega/.test(name) && /\bfat\b/.test(name));
  const weights = headers.map((header, index) => ({ header, index })).filter((item) => item.header.includes("weight") && !item.header.includes("trend"));
  const weightCol = (weights[0] ?? headers.map((header, index) => ({ header, index })).find((item) => item.header.includes("weight")))?.index ?? null;
  const weightHeader = weightCol == null ? "" : headers[weightCol];
  const fileUnit: "lb" | "kg" = weightHeader.includes("kg") ? "kg" : weightHeader.includes("lb") ? "lb" : weightUnit;
  const foodLog = headers.some((name) => name === "food" || name === "food name" || name === "item");
  if ([calorieCol, proteinCol, carbCol, fatCol, weightCol].every((value) => value == null)) {
    throw new Error("That CSV has no calories, protein, carbs, fat, or weight column.");
  }
  const byDate = new Map<string, CsvDay>();
  let skipped = 0;
  for (const cells of table.slice(headerIndex + 1)) {
    const date = dateCol == null ? null : parseFlexibleDate(cells[dateCol] ?? "");
    if (!date) {
      skipped += 1;
      continue;
    }
    const calories = calorieCol == null ? undefined : num(cells[calorieCol]);
    const protein = proteinCol == null ? undefined : num(cells[proteinCol]);
    const carbs = carbCol == null ? undefined : num(cells[carbCol]);
    const fat = fatCol == null ? undefined : num(cells[fatCol]);
    const rawWeight = weightCol == null ? undefined : num(cells[weightCol]);
    if (calories == null && protein == null && carbs == null && fat == null && rawWeight == null) {
      skipped += 1;
      continue;
    }
    const bodyweightLb = rawWeight == null ? undefined : Math.round((fileUnit === "kg" ? rawWeight * LB_PER_KG : rawWeight) * 10) / 10;
    const current = byDate.get(date) ?? { date };
    const add = (key: "calories" | "protein" | "carbs" | "fat", value: number | undefined) => {
      if (value == null) return;
      current[key] = foodLog ? (current[key] ?? 0) + value : value;
    };
    add("calories", calories);
    add("protein", protein);
    add("carbs", carbs);
    add("fat", fat);
    if (bodyweightLb != null) current.bodyweightLb = bodyweightLb;
    byDate.set(date, current);
  }
  return { days: [...byDate.values()], skipped };
}
