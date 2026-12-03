"use client";

import { useState } from "react";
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
  if (log.error || !log.profile) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-end px-5 pb-16">
        <h1 className="font-serif text-5xl">The log is offline</h1>
        <p className="mt-3 text-muted-foreground">{log.error ?? "Couldn't open the log."}</p>
      </main>
    );
  }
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
