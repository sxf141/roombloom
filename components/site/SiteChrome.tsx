"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import type { SiteConfig } from "../../lib/site-config";
import { uiStringsFor, type UiStrings } from "../../lib/ui-strings";
import { PageViewEvent } from "./PageViewEvent";

type LinkItem = { label: string; href: string };
type FooterGroup = { title?: string; links: LinkItem[] };

const norm = (p: string) => (p.length > 1 && p.endsWith("/") ? p.slice(0, -1) : p) || "/";

type HeaderProps = {
  config: SiteConfig;
  strings?: UiStrings;
  /** Optional: the page may pass its route; the header also reads usePathname itself. */
  currentPath?: string;
};

/** The header strip: brand logo, config.nav as links (aria-current on the open page), contact link. */
export function SiteHeader({ config, strings, currentPath }: HeaderProps) {
  const s = strings ?? uiStringsFor("en");
  const [open, setOpen] = useState(false);
  const path = norm(currentPath || usePathname() || "/");
  const close = () => setOpen(false);
  return (
    <header className="rb-header">
      <div className="rb-season-band"><svg aria-hidden="true" width="24" height="18" viewBox="0 0 24 18"><path fill="#e5cc88" d="M8 1 3 8h2l-4 6h6v3h2v-3h6l-4-6h2zM18 4l-3 5h1l-3 5h4v2h2v-2h4l-3-5h1z"/></svg><span>Christmas edition</span></div>
      <div className="rb-wrap rb-header-row">
        <Link href="/" className="rb-brand" onClick={close} aria-label={s.brandHome}>
          {config.brandLogo ? (
            <img className="brand-logo" src={config.brandLogo} alt="" width={32} height={32} />
          ) : null}
          <span>{config.brandName}</span>
        </Link>
        <nav id="rb-nav" className="rb-nav" aria-label={s.mainNav} data-open={open ? "true" : "false"}>
          {(config.nav ?? []).map((l: LinkItem) => (
            <Link key={l.href} href={l.href} onClick={close} aria-current={path === norm(l.href) ? "page" : undefined}>
              {l.label}
            </Link>
          ))}
          <Link href="/contact/" onClick={close} aria-current={path === "/contact" ? "page" : undefined} className="rb-nav-contact">
            {s.navContact}
          </Link>
        </nav>
        <button
          type="button"
          className="rb-menu"
          aria-expanded={open}
          aria-controls="rb-nav"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? s.menuClose : s.menuOpen}
        </button>
      </div>
    </header>
  );
}

export function SiteFooter({ config, lastUpdated }: { config: SiteConfig; lastUpdated?: string | null }) {
  const s = uiStringsFor("en");
  return (
    <footer className="rb-footer">
      <div className="rb-container rb-footer-inner">
        <div className="rb-footer-grid">
          <div className="rb-footer-brand">
            <Link href="/" className="rb-brand" aria-label={s.brandHome}>
              {config.brandLogo ? (
                <img className="brand-logo" src={config.brandLogo} alt="" width={32} height={32} />
              ) : null}
              <span>{config.brandName}</span>
            </Link>
            <p className="rb-footer-tagline">{config.footerNote}</p>
          </div>
          <nav className="rb-footer-groups" aria-label={s.footerNav}>
            {(config.footerGroups ?? []).map((g: FooterGroup, i: number) => (
              <div className="rb-footer-group" key={i}>
                {g.title ? <h2>{g.title}</h2> : null}
                <ul>
                  {g.links.map((l) => (
                    <li key={l.href + l.label}>
                      <Link href={l.href}>{l.label}</Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>
        <div className="rb-footer-bottom">
          {lastUpdated ? (
            <p className="rb-freshness">
              {s.freshnessLabel ?? "Last reviewed: "}
              <time dateTime={lastUpdated}>{lastUpdated}</time>
            </p>
          ) : null}
          <p className="rb-builtby">
            <a href="https://shipsite.ai" target="_blank" rel="noopener noreferrer">{s.builtBy}</a>
          </p>
        </div>
      </div>
    </footer>
  );
}

/** Skip link, header, the page and the footer: every page's frame. */
export function SiteShell({
  config,
  children,
  lastUpdated,
}: {
  config: SiteConfig;
  children: ReactNode;
  lastUpdated?: string | null;
}) {
  const s = uiStringsFor("en");
  return (
    <>
      <PageViewEvent />
      <a className="rb-skip" href="#rb-main">
        {s.skipToContent}
      </a>
      <SiteHeader config={config} strings={s} />
      <main id="rb-main">{children}</main>
      <SiteFooter config={config} lastUpdated={lastUpdated} />
    </>
  );
}
