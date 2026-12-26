import type { SiteConfig } from "../../lib/site-config";
import type { PageContent } from "../../lib/content";
import { uiStringsFor } from "../../lib/ui-strings";
import { Sections } from "./PageSections";
import { Copy } from "./Copy";
import { SiteShell } from "../site/SiteChrome";
import { latestCheckedAt } from "../../lib/last-checked";

type Tier = {
  id: "free" | "room-pass" | "pro" | "pro-annual";
  name: string;
  period: "none" | "once" | "month" | "year";
  price: number;
  tag?: string;
  items: string[];
};

const TIERS: Tier[] = [
  {
    id: "free",
    name: "Free",
    period: "none",
    price: 0,
    items: [
      "Unlimited to-scale 2D & 3D Floor Planner (cm & in)",
      "L-shape rooms, draggable doors & live clearance lines",
      "Auto-Arrange, multi-room local save & shareable links",
      "2D Blueprint PNG & 3D Dollhouse PNG exports",
      "2 free daily AI photo redesign previews",
    ],
  },
  {
    id: "room-pass",
    name: "Room Pass",
    period: "once",
    price: 9,
    tag: "No subscription",
    items: [
      "30 AI redesign credits — never expire",
      "All 6 AI modes: Rearrange, Restyle, Empty Staging & Declutter",
      "Brush Mask Edit & Try a Product photo placement",
      "Multi-turn refinement + version history strip",
      "Shoppable upgrade shortlist + 1-click 2D size test",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    period: "month",
    price: 6.99,
    tag: "Best value",
    items: [
      "60 AI photo redesigns every month",
      "All 6 AI modes incl. Empty Room Staging & Try a Product",
      "Brush Mask Edit + multi-turn conversational refinement",
      "Shoppable upgrade shortlists + 1-click 2D/3D verification",
      "High-resolution downloads · Cancel anytime via Billing Portal",
    ],
  },
  {
    id: "pro-annual",
    name: "Pro",
    period: "year",
    price: 69,
    tag: "Save 17%",
    items: [
      "Everything in Pro monthly (60 AI runs / month)",
      "Monthly allowance refreshes automatically",
      "Price locked for the full year ($5.75/mo)",
      "Cancel anytime & keep access through year end",
    ],
  },
];

const COMPARE: { feature: string; free: string; pass: string; pro: string }[] = [
  { feature: "Price", free: "$0 forever", pass: "$9 one-time", pro: "$6.99/mo or $69/yr" },
  { feature: "2D To-Scale Floor Planner", free: "Unlimited", pass: "Unlimited", pro: "Unlimited" },
  { feature: "L-shape, Auto-Arrange & Share Link", free: "Included", pass: "Included", pro: "Included" },
  { feature: "AI Photo Redesign & Declutter", free: "2 previews / day", pass: "30 credits (never expire)", pro: "60 credits / month" },
  { feature: "Brush Mask Edit & Multi-turn Refine", free: "Preview", pass: "Included", pro: "Included" },
  { feature: "Upgrade Shortlist + Target Sizes", free: "Basic", pass: "Full shortlist", pro: "Full shortlist" },
  { feature: "Account needed", free: "No", pass: "Email receipt", pro: "Yes" },
];

function usd(n: number) {
  return "$" + (Number.isInteger(n) ? n : n.toFixed(2));
}

export default function PricingPage({ config, content }: { config: SiteConfig; content: PageContent }) {
  const t = uiStringsFor(config.language);
  const legal = (config.footerGroups ?? []).flatMap((g) => g.links ?? []).find((l) => /refund/.test(l.href));
  const rest = content.sections.filter((s) => s.id !== "plans" && s.id !== "comparison");

  return (
    <SiteShell config={config} lastUpdated={latestCheckedAt(content)}>
      <main className="rb-page rb-pricing" id="main">
        <header className="rb-page-head">
          <div className="rb-container">
            <h1>{content.h1}</h1>
            {content.heroText ? <p><Copy text={content.heroText} /></p> : null}
          </div>
        </header>

        <section id="plans" className="rb-container rb-tiers-wrap" aria-label={t.pricingTiersLabel}>
          <div className="rb-billing-toggle" role="group" aria-label={t.billingToggleLabel}>
            <label>
              <input type="radio" name="rb-billing" value="month" defaultChecked />
              <span>{t.billingMonthly}</span>
            </label>
            <label>
              <input type="radio" name="rb-billing" value="year" />
              <span>{t.billingYearly}</span>
            </label>
          </div>

          <div className="rb-tiers rb-tiers-3">
            {TIERS.map((tier) => (
              <TierCard key={tier.id} tier={tier} t={t} />
            ))}
          </div>
        </section>

        <section className="rb-container rb-compare" aria-labelledby="rb-compare-h">
          <h2 id="rb-compare-h">Compare all plans</h2>
          <div className="rb-table-wrap">
            <table className="rb-table">
              <thead>
                <tr>
                  <th scope="col">{t.pricingCompareFeature}</th>
                  <th scope="col">Free</th>
                  <th scope="col">Room Pass</th>
                  <th scope="col">Pro</th>
                </tr>
              </thead>
              <tbody>
                {COMPARE.map((r) => (
                  <tr key={r.feature}>
                    <th scope="row">{r.feature}</th>
                    <td>{r.free}</td>
                    <td>{r.pass}</td>
                    <td>{r.pro}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <Sections content={{ ...content, sections: rest }} />
        <p className="rb-container rb-small rb-refund-link">
          <a className="rb-link" href="/api/pay/portal">Manage existing subscription (Billing Portal)</a>
          {legal ? <> · <a className="rb-link" href={legal.href}>{legal.label}</a></> : null}
        </p>
      </main>
    </SiteShell>
  );
}

function TierCard({ tier, t }: { tier: Tier; t: ReturnType<typeof uiStringsFor> }) {
  const free = tier.period === "none";
  const once = tier.period === "once";
  const annual = tier.period === "year";
  const price = usd(annual ? tier.price / 12 : tier.price);
  const billing = once
    ? "One-time payment · 30 credits never expire"
    : annual
      ? `${t.billedYearly.replace("{y}", usd(tier.price))} · ${t.saveTwoMonths}`
      : free
        ? t.freeForever
        : t.renewsMonthly;

  return (
    <article
      className={"rb-tier" + (tier.id === "room-pass" ? " rb-tier-highlight" : "")}
      data-period={tier.period}
      aria-label={tier.name + (annual ? " " + t.billingYearly : "")}
    >
      <header className="rb-tier-heading">
        <h2>{tier.name}</h2>
        {tier.tag ? <p className="rb-tier-tag">{tier.tag}</p> : null}
      </header>
      <p className="rb-tier-price">
        <span className="rb-tier-amount">{price}</span>
        {free ? null : once ? <span> one-time</span> : <span>{t.perMonth}</span>}
      </p>
      <p className="rb-tier-bill">{billing}</p>
      <ul className="rb-tier-items">
        {tier.items.map((it) => <li key={it}>{it}</li>)}
      </ul>
      {free ? (
        <a className="rb-btn rb-btn-secondary" href="/#tool">{t.startFree}</a>
      ) : (
        <a className="rb-btn rb-btn-primary" href={`/api/pay/checkout?plan=${tier.id}`}>
          {once ? "Get Room Pass ($9)" : annual ? "Start Pro Annual" : "Start Pro Monthly"}
        </a>
      )}
    </article>
  );
}
