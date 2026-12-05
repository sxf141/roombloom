"use client";
import { useEffect } from "react";

/** One page_view event per document load, with the first-use entrance flag. */
export function PageViewEvent() {
  useEffect(() => {
    let entrance = !sessionStorage.getItem("pv_seen");
    try {
      const ref = document.referrer ? new URL(document.referrer) : null;
      if (ref && ref.origin !== location.origin) entrance = true;
    } catch {
      entrance = true;
    }
    const body = JSON.stringify({ name: "page_view", entrance, path: location.pathname });
    sessionStorage.setItem("pv_seen", "1");
    try {
      if (navigator.sendBeacon?.("/api/_site/events", new Blob([body], { type: "application/json" }))) return;
    } catch {
      /* fall through to fetch */
    }
    void fetch("/api/_site/events", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
      keepalive: true,
    }).catch(() => {});
  }, []);
  return null;
}
