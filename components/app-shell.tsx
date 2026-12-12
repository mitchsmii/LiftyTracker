"use client";

import { useRef, useState } from "react";
import { LiftsScreen, type LiftLaunch } from "./lift-tracker";
import { LogProvider, useLog } from "./log-context";
import { MoreScreen, PhotosScreen, TodayScreen } from "./screens";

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
  const [launch, setLaunch] = useState<LiftLaunch | null>(null);
  const launchSeq = useRef(0);
  function queueLaunch(next: LiftLaunch) {
    setLaunch(next);
    setTab("lifts");
  }
  function startTemplate(templateKey: string, day: string) {
    launchSeq.current += 1;
    queueLaunch({ id: launchSeq.current, kind: "template", templateKey, day });
  }
  function startAdHoc(day: string) {
    launchSeq.current += 1;
    queueLaunch({ id: launchSeq.current, kind: "adhoc", day });
  }
  function editSession(sessionId: string) {
    launchSeq.current += 1;
    queueLaunch({ id: launchSeq.current, kind: "edit", sessionId });
  }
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
    <div className="h-dvh bg-background">
      <div className="mx-auto flex h-full max-w-md flex-col pt-[env(safe-area-inset-top)]">
        <main className="min-h-0 flex-1 overflow-y-auto px-4 pt-4 pb-6">
          {tab === "today" ? (
            <TodayScreen
              onPhotos={() => setTab("photos")}
              onOpenLifts={() => setTab("lifts")}
              onStartTemplate={startTemplate}
              onStartAdHoc={startAdHoc}
              onEditSession={editSession}
            />
          ) : null}
          <div hidden={tab !== "lifts"}>
            <LiftsScreen launch={launch} />
          </div>
          {tab === "photos" ? <PhotosScreen onOpenDay={() => setTab("today")} /> : null}
          {tab === "more" ? <MoreScreen /> : null}
        </main>
        <nav className="grid shrink-0 grid-cols-4 border-t bg-background px-1 pb-[max(0.35rem,env(safe-area-inset-bottom))] pt-1">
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
