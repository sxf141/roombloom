export function reportClarityEvent(name: string) {
  if (process.env.NEXT_PUBLIC_BUILD_ENV !== 'production') return;
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  if (nav.doNotTrack === '1' || nav.globalPrivacyControl || nav.webdriver || new URLSearchParams(location.search).has('owner_replay')) return;
  window.clarity?.("event", name);
  window.clarity?.("set", "funnel_step", name);
}

// No persisted identifier: attempt_id is scoped to this mounted room tool.
export function reportRoomMilestone(name: 'tool_start' | 'result', attempt_id: string) {
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  if (nav.doNotTrack === '1' || nav.globalPrivacyControl) return;
  const test = nav.webdriver || new URLSearchParams(location.search).has('owner_replay');
  const canonical = name === 'tool_start' ? 'task_start' : 'task_complete';
  const path = location.pathname;
  const w = window as Window & { __shipsiteEvents?: { name: string; path: string; at: string }[] };
  (w.__shipsiteEvents ??= []).push({ name: canonical, path, at: new Date().toISOString() });
  if (process.env.NEXT_PUBLIC_BUILD_ENV === 'production' && !test) {
    reportClarityEvent(canonical);
    window.gtag?.('event', canonical, { attempt_id, page_location: location.origin + path, page_referrer: '' });
  }
  void fetch('/api/_site/events', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name, path, props: { attempt_id, ...(test ? { test: true } : {}) } }),
    credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error', keepalive: true,
  }).then(response => response.body?.cancel()).catch(() => {});
}
