"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { reportClarityEvent } from "../../lib/room-metrics";

// In memory only: remounts and query/hash changes aren't new page views.
let lastPath: string | undefined;

export function PageViewEvent() {
  const path = usePathname();
  useEffect(() => {
    if (!path || path === lastPath) return;
    const navigation = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    const entrance = !lastPath && (!navigation || navigation.type === "navigate") &&
      (!document.referrer || new URL(document.referrer).origin !== location.origin);
    lastPath = path;
    const name = "page_view";
    const siteWindow = window as Window & { __shipsiteEvents?: {name: string; path: string; at: string}[] };
    (siteWindow.__shipsiteEvents ??= []).push({ name, path, at: new Date().toISOString() });
    reportClarityEvent(name);
    void fetch("/api/_site/events", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name, path, props: { entrance } }),
      keepalive: true, referrerPolicy: "no-referrer", credentials: "omit", redirect: "error",
    }).then(response => response.body?.cancel()).catch(() => {});
  }, [path]);
  return null;
}
