"use client";

import { useState } from "react";
import { uiStringsFor } from "../../lib/ui-strings";

export default function ContactForm({ language }: { language: string }) {
  const t = uiStringsFor(language);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = e.currentTarget;
    const data = Object.fromEntries(new FormData(f).entries()) as { name?: string; email?: string; message?: string };
    if (!data.email || !data.message) { setStatus(t.contactNeed); return; }
    setBusy(true); setStatus(t.contactSending);
    try {
      const res = await fetch("/api/_site/contact", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...data, page: location.pathname }) });
      if (res.ok) { setStatus(t.contactSent); f.reset(); } else { setStatus(t.contactError); }
    } catch { setStatus(t.contactError); }
    setBusy(false);
  }
  return (
    <form data-shipsite-contact onSubmit={submit} className="rb-form" noValidate={false}>
      <label>{t.contactName}<input type="text" name="name" autoComplete="name" /></label>
      <label>{t.contactEmail}<input type="email" name="email" required autoComplete="email" /></label>
      <label>{t.contactMessage}<textarea name="message" rows={6} required /></label>
      <button type="submit" className="rb-btn primary" aria-disabled={busy}>{busy ? t.contactSending : t.contactSend}</button>
      <p className="rb-status" data-shipsite-status role="status" aria-live="polite">{status}</p>
    </form>
  );
}
