import type { SiteConfig } from "../../lib/site-config";
import type { PageContent } from "../../lib/content";
import { uiStringsFor } from "../../lib/ui-strings";
import { Sections } from "./PageSections";
import { Copy } from "./Copy";
import { SiteShell } from "../site/SiteChrome";
import { latestCheckedAt } from "../../lib/last-checked";

// The pricing contract (.shipsite/plan/pricing.md), as the page shows it.
type Tier = {
  id: "free" | "pro" | "pro-annual";
  name: string;
  period: "none" | "month" | "year";
  price: number;
  popular?: boolean;
  items: string[];
};
const TIERS: Tier[] = [
  {
    id: "free",
    name: "Free",
    period: "none",
    price: 0,
    items: [
      "Identify major furniture from a photo on your device",
      "Add pieces the detector missed",
      "Choose a goal and constraints, such as keeping your sofa",
      "Get a basic layout checklist on your device",
      "Update your checklist after measuring",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    period: "month",
    price: 6.99,
    popular: true,
    items: [
      "60 cloud photo analyses per month",
      "Keep, move, measure and add lists for each room",
      "Run another analysis after entering measurements",
      "Size ranges for suggested additions",
      "No-cost improvements using what you own",
    ],
  },
  {
    id: "pro-annual",
    name: "Pro",
    period: "year",
    price: 69,
    items: [
      "All the features of Pro monthly",
      "Same monthly allowance, refreshed each month",
      "Price fixed for the paid year",
      "Cancel and keep access until the paid year ends",
    ],
  },
];

const COMPARE: { feature: string; free: string; pro: string }[] = [
  { feature: "Price", free: "$0", pro: "$6.99/month or $69/year ($5.75/month)" },
  { feature: "Furniture recognition", free: "Major pieces, on your device", pro: "Whole-room cloud review" },
  { feature: "Checklists", free: "Basic layout advice", pro: "Keep, move, measure and add" },
  { feature: "Monthly cloud analyses", free: "Not included", pro: "60 analyses" },
  { feature: "Update after measuring", free: "Yes", pro: "Yes, with another analysis" },
  { feature: "Suggested sizes", free: "Categories and size ranges", pro: "Range for each item" },
  { feature: "No-cost improvements", free: "—", pro: "Yes" },
  { feature: "Account needed", free: "No", pro: "Yes" },
];

function usd(n: number) {
  return "$" + (Number.isInteger(n) ? n : n.toFixed(2));
}

export default function PricingPage({ config, content }: { config: SiteConfig; content: PageContent }) {
  const t = uiStringsFor(config.language);
  const legal = (config.footerGroups ?? []).flatMap((g) => g.links ?? []).find((l) => /refund/.test(l.href));
  const rest = content.sections.filter((s) => s.id !== content.sections[0]?.id);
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

          <div className="rb-tiers">
            {TIERS.map((tier) => (
              <TierCard key={tier.id} tier={tier} t={t} />
            ))}
          </div>
        </section>

        <section className="rb-container rb-compare" aria-labelledby="rb-compare-h">
          <h2 id="rb-compare-h">{t.pricingCompareTitle}</h2>
          <div className="rb-table-wrap">
            <table className="rb-table">
              <thead><tr><th scope="col">{t.pricingCompareFeature}</th><th scope="col">Free</th><th scope="col">Pro (coming soon)</th></tr></thead>
              <tbody>
                {COMPARE.map((r) => (
                  <tr key={r.feature}><th scope="row">{r.feature}</th><td>{r.free}</td><td>{r.pro}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <Sections content={{ ...content, sections: rest }} />
        {legal ? <p className="rb-container rb-small rb-refund-link"><a className="rb-link" href={legal.href}>{legal.label}</a></p> : null}
      </main>
    </SiteShell>
  );
}

function TierCard({ tier, t }: { tier: Tier; t: ReturnType<typeof uiStringsFor> }) {
  const free = tier.period === "none";
  const annual = tier.period === "year";
  const price = usd(annual ? tier.price / 12 : tier.price);
  const billing = annual
    ? `${t.billedYearly.replace("{y}", usd(tier.price))} · ${t.saveTwoMonths}`
    : free ? t.freeForever : t.renewsMonthly;

  return (
    <article className="rb-tier" data-period={tier.period} aria-label={tier.name + (annual ? " " + t.billingYearly : "")}>
      <header className="rb-tier-heading">
        <h2>{tier.name}</h2>
        {tier.popular ? <p className="rb-tier-tag">{t.mostPopular}</p> : null}
      </header>
      <p className="rb-tier-price">
        <span className="rb-tier-amount">{price}</span>
        {free ? null : <span>{t.perMonth}</span>}
      </p>
      <p className="rb-tier-bill">{billing}</p>
      <ul className="rb-tier-items">
        {tier.items.map((it) => <li key={it}>{it}</li>)}
      </ul>
      {free ? (
        <a className="rb-btn rb-btn-primary" href="/#rb-tool">{t.startFree}</a>
      ) : (
        <p className="rb-tier-paused">{annual ? t.pricingPausedYear : t.pricingPaused}</p>
      )}
    </article>
  );
}
