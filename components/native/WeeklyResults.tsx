"use client";
import { useEffect, useState } from "react";
export function WeeklyResults() {
  const [count, setCount] = useState<number | "loading" | null>("loading");
  useEffect(() => {
    let active = true;
    void fetch("/api/results/week", {cache:"no-store", signal: AbortSignal.timeout(8000)})
      .then(async r => { if (!r.ok) throw new Error(); const data = await r.json(); if (!Number.isSafeInteger(data.completed) || data.completed < 0) throw new Error(); if (active) setCount(data.completed); })
      .catch(() => { if (active) setCount(null); });
    return () => { active = false; };
  }, []);
  return <p role="status">Recorded room plans in the last 7 days: <strong>{count === "loading" ? "Checking…" : count ?? "Count unavailable"}</strong></p>;
}
