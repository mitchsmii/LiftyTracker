"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LogProvider, useLog } from "./log-context";
import { LiftsScreen, MoreScreen, PhotosScreen, TodayScreen } from "./screens";

type Tab = "today" | "lifts" | "photos" | "more";

export function AppShell() {
  return (
    <LogProvider>
      <Shell />
    </LogProvider>
  );
}

function Shell() {
  const log = useLog();
  const [tab, setTab] = useState<Tab>("today");
  if (!log.ready) {
    return <main className="mx-auto flex min-h-dvh max-w-md items-end px-5 pb-16"><h1 className="font-serif text-5xl">Opening your log…</h1></main>;
  }
  if (log.error && !log.session) {
    return <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-end px-5 pb-16"><h1 className="font-serif text-5xl">The log is offline</h1><p className="mt-3 text-muted-foreground">{log.error}</p></main>;
  }
  if (!log.session) return <AuthScreen />;
  return (
    <div className="min-h-dvh bg-background">
      <div className="mx-auto flex min-h-dvh max-w-md flex-col">
        <main className="flex-1 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-4">
          {tab === "today" ? <TodayScreen onLifts={() => setTab("lifts")} onPhotos={() => setTab("photos")} /> : null}
          {tab === "lifts" ? <LiftsScreen /> : null}
          {tab === "photos" ? <PhotosScreen onOpenDay={() => setTab("today")} /> : null}
          {tab === "more" ? <MoreScreen /> : null}
        </main>
        <nav className="sticky bottom-0 grid grid-cols-4 border-t bg-background/95 px-1 pb-[max(0.35rem,env(safe-area-inset-bottom))] pt-1">
          {(["today", "lifts", "photos", "more"] as Tab[]).map((item) => (
            <button key={item} type="button" aria-current={tab === item ? "page" : undefined} className={`min-h-14 rounded-xl text-sm capitalize ${tab === item ? "text-foreground" : "text-muted-foreground"}`} onClick={() => setTab(item)}>
              {item === "today" ? "Today" : item === "lifts" ? "Lifts" : item === "photos" ? "Photos" : "More"}
            </button>
          ))}
        </nav>
      </div>
    </div>
  );
}

function AuthScreen() {
  const log = useLog();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"in" | "up">("up");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-end px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <p className="text-[11px] tracking-[0.2em] text-muted-foreground uppercase">Denver</p>
      <h1 className="mt-2 font-serif text-6xl leading-none">Beat Last</h1>
      <p className="mt-3 max-w-xs text-lg text-muted-foreground">Lifts, food, weight, a daily photo, and prayer. The same log on your phone and your Mac.</p>
      <form className="mt-8 flex flex-col gap-3" onSubmit={async (event) => {
        event.preventDefault();
        setPending(true);
        setMessage(null);
        try {
          if (mode === "up") setMessage(await log.signUp(email, password));
          else await log.signIn(email, password);
        } catch (reason) {
          setMessage(reason instanceof Error ? reason.message : "Couldn't open the account.");
        } finally { setPending(false); }
      }}>
        <Label htmlFor="email">Email</Label>
        <Input id="email" type="email" autoComplete="email" required className="h-12" value={email} onChange={(event) => setEmail(event.target.value)} />
        <Label htmlFor="password">Password</Label>
        <Input id="password" type="password" autoComplete={mode === "up" ? "new-password" : "current-password"} required minLength={8} className="h-12" value={password} onChange={(event) => setPassword(event.target.value)} />
        {message ? <p className="text-sm">{message}</p> : null}
        <Button type="submit" className="h-12" disabled={pending}>{mode === "up" ? "Create account" : "Sign in"}</Button>
        <Button type="button" variant="ghost" className="h-12" onClick={() => setMode(mode === "up" ? "in" : "up")}>
          {mode === "up" ? "I already have an account" : "Create an account"}
        </Button>
      </form>
    </main>
  );
}
