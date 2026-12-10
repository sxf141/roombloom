import { WeeklyResults } from "./WeeklyResults";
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
  const selling = config.publicSalesAllowed !== false;
  const legal = (config.footerGroups ?? []).flatMap((g) => g.links ?? []).find((l) => /refund/.test(l.href));
  const yearlyMonthly = usd(69 / 12).replace("$5.75", "$5.75");
  const rest = content.sections.filter((s) => s.id !== content.sections[0]?.id);
  return (
    <SiteShell config={config} lastUpdated={latestCheckedAt(content)}>
      <main className="rb-page rb-pricing" id="main">
        <div className="rb-container"><header className="rb-page-head">
          <h1>{content.h1}</h1>
          {content.heroText ? <p className="rb-lede"><Copy text={content.heroText} /></p> : null}
        </header></div>

        <section id="plans" className="rb-container rb-tiers-wrap" aria-label={t.pricingTiersLabel}>
          <div className="rb-billing-toggle" role="group" aria-label={t.billingToggleLabel}>
            <label className="rb-radio-pill">
              <input type="radio" name="rb-billing" value="month" defaultChecked />
              <span>{t.billingMonthly}</span>
            </label>
            <label className="rb-radio-pill">
              <input type="radio" name="rb-billing" value="year" />
              <span>{t.billingYearly}</span>
            </label>
          </div>

          <div className="rb-tiers" data-billing="month">
            {TIERS.filter((x) => x.period !== "year").map((tier) => (
              <TierCard key={tier.id} tier={tier} t={t} selling={selling} />
            ))}
            {TIERS.filter((x) => x.period === "year").map((tier) => (
              <TierCard key={tier.id} tier={tier} t={t} selling={selling} monthly={yearlyMonthly} />
            ))}
          </div>
          <WeeklyResults />
          <p>Free plans have no charge to refund and no subscription to cancel. Pro is not on sale. See the <a href="/refund/">refund and cancellation policy</a>.</p>
        </section>

        <section className="rb-container rb-compare" aria-labelledby="rb-compare-h">
          <h2 id="rb-compare-h">{t.pricingCompareTitle}</h2>
          <div className="rb-table-wrap">
            <table className="rb-table rb-compare-table">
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

function TierCard({ tier, t, selling, monthly }: { tier: Tier; t: ReturnType<typeof uiStringsFor>; selling: boolean; monthly?: string }) {
  const annual = tier.period === "year";
  const big = annual ? (monthly ?? "$5.75") : usd(tier.price);
  const per = annual ? t.perMonth : tier.period === "month" ? t.perMonth : "";
  return (
    <article className={"rb-tier" + (tier.popular ? " rb-tier-popular" : "") + (annual ? " rb-tier-annual" : "")} aria-label={tier.name + (annual ? " " + t.billingYearly : "")}>
      {tier.popular ? <p className="rb-tier-tag">{t.mostPopular}</p> : null}
      <h2>{tier.name}</h2>
      <p className="rb-tier-price">
        <span className="rb-tier-amount">{big}</span>
        {per ? <span className="rb-tier-per">{per}</span> : null}
      </p>
      <p className="rb-tier-bill">
        {annual ? t.billedYearly.replace("{y}", usd(tier.price)) + " · " + t.saveTwoMonths : tier.period === "month" ? t.billedMonthly : t.freeForever}
      </p>
      <ul className="rb-tier-items">
        {tier.items.map((it) => <li key={it}>{it}</li>)}
      </ul>
      {tier.id === "free" ? (
        <a className="rb-btn rb-btn-secondary rb-tier-cta" href="/#rb-tool">{t.startFree}</a>
      ) : (
        <p className="rb-tier-cta rb-tier-paused">{annual ? t.pricingPausedYear : t.pricingPaused}</p>
      )}
      {tier.period === "month" ? <p className="rb-tier-renew">{t.renewsMonthly}</p> : null}
    </article>
  );
}
