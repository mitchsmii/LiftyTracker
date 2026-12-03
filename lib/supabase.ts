import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!url || !key) {
  throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY.");
}

const authStorage = {
  getItem: () => null,
  setItem: () => undefined,
  removeItem: () => undefined,
};

if (typeof window !== "undefined") {
  const stale = Object.keys(window.localStorage).filter((name) => name.startsWith("sb-"));
  for (const name of stale) window.localStorage.removeItem(name);
}

export const supabase = createClient(url, key, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
    storage: authStorage,
  },
});
