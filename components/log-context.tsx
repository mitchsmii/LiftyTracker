"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { parseMacroFactorCsv } from "@/lib/csv";
import { denverClock, denverDateISO } from "@/lib/dates";
import { summarizeExercises, type ExerciseStats, type LiftSession } from "@/lib/lifts";
import { supabase } from "@/lib/supabase";

export type Profile = {
  id: string;
  calorie_target: number;
  protein_target: number;
  carb_target: number | null;
  fat_target: number | null;
  start_weight: number;
  goal_weight: number;
  weight_unit: "lb" | "kg";
  theme: "dark" | "light";
  label_photo: string;
  label_scripture: string;
  label_morning: string;
  label_evening: string;
  api_token_hash: string | null;
};

export type DayLog = {
  day: string;
  scripture: boolean;
  scripture_note: string;
  morning_prayer: boolean;
  evening_prayer: boolean;
  note: string;
  calories: number | null;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
  bodyweight_lb: number | null;
  nutrition_source: string | null;
};

export type Habit = {
  id: string;
  name: string;
  kind: "checkbox" | "counter" | "number";
  unit: string;
  goal: number | null;
  step: number;
  position: number;
};

export type Cardio = {
  id: string;
  day: string;
  kind: string;
  duration_min: number;
  notes: string;
  created_at: string;
};

type LogValue = {
  ready: boolean;
  session: Session | null;
  error: string | null;
  notice: string | null;
  clearNotice: () => void;
  today: string;
  clock: string;
  profile: Profile | null;
  days: DayLog[];
  habits: Habit[];
  habitValues: Record<string, number>;
  sessions: LiftSession[];
  cardio: Cardio[];
  exerciseStats: ExerciseStats[];
  photos: string[];
  photoUrl: (day: string) => string | null;
  loadPhoto: (day: string) => void;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<string>;
  signOut: () => Promise<void>;
  saveDay: (day: string, patch: Partial<DayLog>) => Promise<void>;
  setHabitValue: (day: string, habitId: string, value: number) => Promise<void>;
  saveHabit: (habit: Partial<Habit> & { id?: string; name: string; kind: Habit["kind"] }) => Promise<void>;
  deleteHabit: (id: string) => Promise<void>;
  saveProfile: (patch: Partial<Profile>) => Promise<void>;
  saveLift: (session: LiftSession) => Promise<void>;
  deleteLift: (id: string) => Promise<void>;
  saveCardio: (entry: Omit<Cardio, "id" | "created_at"> & { id?: string }) => Promise<void>;
  deleteCardio: (id: string) => Promise<void>;
  uploadPhoto: (day: string, file: File) => Promise<void>;
  deletePhoto: (day: string) => Promise<void>;
  importCsv: (file: File) => Promise<{ days: number; skipped: number }>;
  rotateToken: () => Promise<string>;
};

const LogContext = createContext<LogValue | null>(null);

export function useLog() {
  const value = useContext(LogContext);
  if (!value) throw new Error("Log missing");
  return value;
}

function num(value: unknown): number | null {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

async function message(error: { message: string } | null, fallback: string) {
  if (!error) return;
  throw new Error(error.message || fallback);
}

export function LogProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [today, setToday] = useState("");
  const [clock, setClock] = useState("");
  const [profile, setProfile] = useState<Profile | null>(null);
  const [days, setDays] = useState<DayLog[]>([]);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [habitValues, setHabitValues] = useState<Record<string, number>>({});
  const [sessions, setSessions] = useState<LiftSession[]>([]);
  const [cardio, setCardio] = useState<Cardio[]>([]);
  const [photos, setPhotos] = useState<string[]>([]);
  const [photoUrls, setPhotoUrls] = useState<Record<string, string>>({});

  const load = useCallback(async (userId: string) => {
    const [profileRes, dayRes, habitRes, logRes, sessionRes, exerciseRes, setRes, cardioRes, photoRes] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", userId).single(),
      supabase.from("days").select("*").eq("user_id", userId).order("day", { ascending: false }).limit(800),
      supabase.from("habits").select("*").eq("user_id", userId).order("position"),
      supabase.from("habit_logs").select("day,habit_id,value").eq("user_id", userId),
      supabase.from("lift_sessions").select("*").eq("user_id", userId).order("day", { ascending: false }).limit(200),
      supabase.from("lift_exercises").select("*").eq("user_id", userId).order("position"),
      supabase.from("lift_sets").select("*").eq("user_id", userId).order("position"),
      supabase.from("cardio_sessions").select("*").eq("user_id", userId).order("day", { ascending: false }).limit(200),
      supabase.storage.from("progress-photos").list(userId, { limit: 400, sortBy: { column: "name", order: "desc" } }),
    ]);
    if (profileRes.error) throw new Error(profileRes.error.message);
    setProfile(profileRes.data as Profile);
    setDays((dayRes.data ?? []).map((row) => ({
      day: String(row.day),
      scripture: row.scripture === true,
      scripture_note: String(row.scripture_note ?? ""),
      morning_prayer: row.morning_prayer === true,
      evening_prayer: row.evening_prayer === true,
      note: String(row.note ?? ""),
      calories: num(row.calories),
      protein: num(row.protein),
      carbs: num(row.carbs),
      fat: num(row.fat),
      bodyweight_lb: num(row.bodyweight_lb),
      nutrition_source: row.nutrition_source ? String(row.nutrition_source) : null,
    })));
    setHabits((habitRes.data ?? []).map((row) => ({
      id: String(row.id),
      name: String(row.name),
      kind: row.kind as Habit["kind"],
      unit: String(row.unit ?? ""),
      goal: num(row.goal),
      step: num(row.step) ?? 1,
      position: num(row.position) ?? 0,
    })));
    const values: Record<string, number> = {};
    for (const row of logRes.data ?? []) values[`${row.day}:${row.habit_id}`] = num(row.value) ?? 0;
    setHabitValues(values);
    const setsByExercise = new Map<string, { weight: number; reps: number; position: number }[]>();
    for (const row of setRes.data ?? []) {
      const list = setsByExercise.get(String(row.exercise_id)) ?? [];
      list.push({ weight: num(row.weight) ?? 0, reps: num(row.reps) ?? 0, position: num(row.position) ?? 0 });
      setsByExercise.set(String(row.exercise_id), list);
    }
    const exercisesBySession = new Map<string, LiftSession["exercises"]>();
    for (const row of exerciseRes.data ?? []) {
      const list = exercisesBySession.get(String(row.session_id)) ?? [];
      const sets = (setsByExercise.get(String(row.id)) ?? []).sort((a, b) => a.position - b.position);
      list.push({ name: String(row.name), sets: sets.map(({ weight, reps }) => ({ weight, reps })) });
      exercisesBySession.set(String(row.session_id), list);
    }
    setSessions((sessionRes.data ?? []).map((row) => ({
      id: String(row.id),
      day: String(row.day),
      notes: String(row.notes ?? ""),
      createdAt: String(row.created_at),
      exercises: exercisesBySession.get(String(row.id)) ?? [],
    })));
    setCardio((cardioRes.data ?? []) as Cardio[]);
    const names = (photoRes.data ?? []).map((file) => file.name.replace(/\.[a-z]+$/i, "")).filter((name) => /^\d{4}-\d{2}-\d{2}$/.test(name));
    setPhotos(names);
  }, []);

  useEffect(() => {
    const tick = () => {
      const now = new Date();
      setToday(denverDateISO(now));
      setClock(denverClock(now));
    };
    tick();
    const id = window.setInterval(tick, 30000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session);
      if (data.session) {
        load(data.session.user.id).catch((reason: unknown) => {
          setError(reason instanceof Error ? reason.message : "Couldn't open the log.");
        }).finally(() => setReady(true));
      } else setReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      if (next) void load(next.user.id).catch(() => {});
      else {
        setProfile(null);
        setDays([]);
        setSessions([]);
      }
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [load]);

  useEffect(() => {
    if (!session) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") void load(session.user.id).catch(() => {});
    }, 45000);
    const onVisible = () => {
      if (document.visibilityState === "visible") void load(session.user.id).catch(() => {});
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load, session]);

  useEffect(() => {
    if (!profile) return;
    document.documentElement.classList.toggle("dark", profile.theme !== "light");
    localStorage.setItem("beat-last-theme", profile.theme);
  }, [profile]);

  const userId = session?.user.id;

  const ensurePhoto = useCallback(async (day: string) => {
    if (!userId || photoUrls[day]) return;
    const { data, error: downloadError } = await supabase.storage.from("progress-photos").download(`${userId}/${day}.jpg`);
    if (downloadError || !data) return;
    setPhotoUrls((current) => ({ ...current, [day]: URL.createObjectURL(data) }));
  }, [photoUrls, userId]);

  const value = useMemo<LogValue>(() => ({
    ready,
    session,
    error,
    notice,
    clearNotice: () => setNotice(null),
    today,
    clock,
    profile,
    days,
    habits,
    habitValues,
    sessions,
    cardio,
    exerciseStats: summarizeExercises(sessions),
    photos,
    photoUrl: (day) => photoUrls[day] ?? null,
    loadPhoto: (day) => { void ensurePhoto(day); },
    signIn: async (email, password) => {
      const { error: signError } = await supabase.auth.signInWithPassword({ email, password });
      await message(signError, "Couldn't sign in.");
    },
    signUp: async (email, password) => {
      const { data, error: signError } = await supabase.auth.signUp({ email, password });
      await message(signError, "Couldn't create the account.");
      if (data.session) return "Account ready.";
      return "Check your email to confirm the account, then sign in on this phone and on your Mac.";
    },
    signOut: async () => {
      await supabase.auth.signOut();
    },
    saveDay: async (day, patch) => {
      if (!userId) return;
      const { error: saveError } = await supabase.from("days").upsert({ user_id: userId, day, ...patch, updated_at: new Date().toISOString() }, { onConflict: "user_id,day" });
      await message(saveError, "Couldn't save the day.");
      await load(userId);
    },
    setHabitValue: async (day, habitId, amount) => {
      if (!userId) return;
      const { error: saveError } = await supabase.from("habit_logs").upsert({ user_id: userId, day, habit_id: habitId, value: amount }, { onConflict: "user_id,day,habit_id" });
      await message(saveError, "Couldn't save that habit.");
      setHabitValues((current) => ({ ...current, [`${day}:${habitId}`]: amount }));
    },
    saveHabit: async (habit) => {
      if (!userId) return;
      const row = {
        id: habit.id,
        user_id: userId,
        name: habit.name,
        kind: habit.kind,
        unit: habit.unit ?? "",
        goal: habit.goal ?? null,
        step: habit.step ?? 1,
        position: habit.position ?? habits.length,
      };
      const { error: saveError } = await supabase.from("habits").upsert(row);
      await message(saveError, "Couldn't save the habit.");
      await load(userId);
    },
    deleteHabit: async (id) => {
      if (!userId) return;
      const { error: saveError } = await supabase.from("habits").delete().eq("id", id);
      await message(saveError, "Couldn't delete the habit.");
      await load(userId);
    },
    saveProfile: async (patch) => {
      if (!userId) return;
      const { error: saveError } = await supabase.from("profiles").update(patch).eq("id", userId);
      await message(saveError, "Couldn't save settings.");
      await load(userId);
    },
    saveLift: async (sessionToSave) => {
      if (!userId) return;
      const { error: sessionError } = await supabase.from("lift_sessions").upsert({
        id: sessionToSave.id,
        user_id: userId,
        day: sessionToSave.day,
        notes: sessionToSave.notes,
      });
      await message(sessionError, "Couldn't save the session.");
      await supabase.from("lift_exercises").delete().eq("session_id", sessionToSave.id);
      for (const [index, exercise] of sessionToSave.exercises.entries()) {
        const exerciseId = crypto.randomUUID();
        const { error: exerciseError } = await supabase.from("lift_exercises").insert({
          id: exerciseId,
          session_id: sessionToSave.id,
          user_id: userId,
          name: exercise.name,
          position: index,
        });
        await message(exerciseError, "Couldn't save an exercise.");
        const sets = exercise.sets.filter((set) => set.reps > 0).map((set, setIndex) => ({
          exercise_id: exerciseId,
          user_id: userId,
          position: setIndex,
          weight: set.weight,
          reps: set.reps,
        }));
        if (sets.length) {
          const { error: setError } = await supabase.from("lift_sets").insert(sets);
          await message(setError, "Couldn't save a set.");
        }
      }
      await load(userId);
    },
    deleteLift: async (id) => {
      if (!userId) return;
      const { error: saveError } = await supabase.from("lift_sessions").delete().eq("id", id);
      await message(saveError, "Couldn't delete the session.");
      await load(userId);
    },
    saveCardio: async (entry) => {
      if (!userId) return;
      const { error: saveError } = await supabase.from("cardio_sessions").upsert({
        id: entry.id ?? crypto.randomUUID(),
        user_id: userId,
        day: entry.day,
        kind: entry.kind,
        duration_min: entry.duration_min,
        notes: entry.notes,
      });
      await message(saveError, "Couldn't save cardio.");
      await load(userId);
    },
    deleteCardio: async (id) => {
      if (!userId) return;
      await supabase.from("cardio_sessions").delete().eq("id", id);
      await load(userId);
    },
    uploadPhoto: async (day, file) => {
      if (!userId) return;
      const bitmap = await createImageBitmap(file);
      const scale = Math.min(1, 1440 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Couldn't prepare that photo.");
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.74));
      if (!blob) throw new Error("Couldn't prepare that photo.");
      const path = `${userId}/${day}.jpg`;
      const { error: uploadError } = await supabase.storage.from("progress-photos").upload(path, blob, { upsert: true, contentType: "image/jpeg" });
      await message(uploadError, "Couldn't store the photo.");
      setPhotos((current) => current.includes(day) ? current : [day, ...current]);
      setPhotoUrls((current) => ({ ...current, [day]: URL.createObjectURL(blob) }));
    },
    deletePhoto: async (day) => {
      if (!userId) return;
      await supabase.storage.from("progress-photos").remove([`${userId}/${day}.jpg`]);
      setPhotos((current) => current.filter((item) => item !== day));
      setPhotoUrls((current) => {
        const next = { ...current };
        delete next[day];
        return next;
      });
    },
    importCsv: async (file) => {
      if (!userId || !profile) return { days: 0, skipped: 0 };
      const parsed = parseMacroFactorCsv(await file.text(), profile.weight_unit);
      const existing = new Map(days.map((day) => [day.day, day]));
      const rows = parsed.days.map((day) => {
        const prior = existing.get(day.date);
        return {
          user_id: userId,
          day: day.date,
          calories: day.calories ?? prior?.calories ?? null,
          protein: day.protein ?? prior?.protein ?? null,
          carbs: day.carbs ?? prior?.carbs ?? null,
          fat: day.fat ?? prior?.fat ?? null,
          bodyweight_lb: day.bodyweightLb ?? prior?.bodyweight_lb ?? null,
          nutrition_source: "csv",
        };
      });
      if (rows.length) {
        const { error: saveError } = await supabase.from("days").upsert(rows, { onConflict: "user_id,day" });
        await message(saveError, "Couldn't import the CSV.");
      }
      await load(userId);
      return { days: rows.length, skipped: parsed.skipped };
    },
    rotateToken: async () => {
      const token = `bl_${crypto.randomUUID().replace(/-/g, "")}${crypto.randomUUID().replace(/-/g, "")}`;
      const { error: rpcError } = await supabase.rpc("set_api_token", { p_token: token });
      await message(rpcError, "Couldn't create the token.");
      if (userId) await load(userId);
      return token;
    },
  }), [cardio, clock, days, ensurePhoto, error, habitValues, habits, load, notice, photoUrls, photos, profile, ready, session, sessions, today, userId]);

  return <LogContext.Provider value={value}>{children}</LogContext.Provider>;
}
