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
    name: "免费版",
    period: "none",
    price: 0,
    items: [
      "上传房间照片，在你的设备上认出主要家具",
      "自己补上没认出的家具",
      "写下目标和约束，比如「沙发要留着」",
      "得到设备生成的基础摆放清单",
      "次数不限，不花钱",
    ],
  },
  {
    id: "pro",
    name: "专业版",
    period: "month",
    price: 6.99,
    popular: true,
    items: [
      "每月 60 次云端读图分析",
      "每个房间得到保留、挪动、量尺、添置四张清单",
      "填回尺寸后再分析一次，清单随之更新",
      "每件建议添置的物品给出尺寸范围",
      "零成本就能做的改善建议",
    ],
  },
  {
    id: "pro-annual",
    name: "专业版",
    period: "year",
    price: 69,
    items: [
      "包含按月付的全部专业版权益",
      "每月额度与按月付相同，按月刷新，不预扣",
      "价格一次锁定 12 个月，不随调价上涨",
      "取消后照常用到已付年份结束",
      "一次付一年，相当于两个月免费",
    ],
  },
];

const COMPARE: { feature: string; free: string; pro: string }[] = [
  { feature: "价格", free: "$0", pro: "$6.99/月，或 $69/年（每月 $5.75）" },
  { feature: "认出家具", free: "你的设备，主要家具", pro: "云端读图，整间房" },
  { feature: "清单", free: "基础摆放清单", pro: "保留、挪动、量尺、添置，四张" },
  { feature: "每月次数", free: "不限", pro: "60 次分析" },
  { feature: "填回尺寸后重算", free: "可以", pro: "可以，再分析一次" },
  { feature: "添置物品尺寸范围", free: "品类与尺寸范围", pro: "每件给出尺寸范围" },
  { feature: "零成本改善", free: "—", pro: "有" },
  { feature: "登录", free: "不用", pro: "要" },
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
        <div className="rb-container rb-page-head">
          <h1>{content.h1}</h1>
          {content.heroText ? <p className="rb-lede"><Copy text={content.heroText} /></p> : null}
        </div>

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
        </section>

        <section className="rb-container rb-compare" aria-labelledby="rb-compare-h">
          <h2 id="rb-compare-h">{t.pricingCompareTitle}</h2>
          <div className="rb-table-wrap">
            <table className="rb-table rb-compare-table">
              <thead><tr><th scope="col">{t.pricingCompareFeature}</th><th scope="col">免费版</th><th scope="col">专业版</th></tr></thead>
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
