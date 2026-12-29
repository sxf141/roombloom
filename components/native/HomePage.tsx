import type { SiteConfig } from "../../lib/site-config";
import type { PageContent } from "../../lib/content";
import { uiStringsFor } from "../../lib/ui-strings";
import HomeExperience from "./HomeExperience";
import { Sections } from "./PageSections";
import { SiteShell } from "../site/SiteChrome";

const SEO_HUB_GROUPS = [
  {
    title: "Plan by Room Type",
    links: [
      { label: "L-Shaped Living Room Planner", href: "/l-shaped-living-room/", note: "Wall cutouts + sectional fit" },
      { label: "Small Bedroom Planner (10×10)", href: "/bedroom-layout-planner/", note: "Queen bed & closet swings" },
      { label: "Studio Apartment Layout", href: "/studio-apartment-layout/", note: "Separate sleep & lounge zones" },
      { label: "Small Home Office Planner", href: "/home-office-layout/", note: "Desk glare & chair roll-out" },
    ],
  },
  {
    title: "Free AI & 3D Tools",
    links: [
      { label: "Free 3D Room Planner Online", href: "/free-3d-room-planner/", note: "Instant 3D dollhouse, no signup" },
      { label: "AI Virtual Staging (Empty Rooms)", href: "/empty-room-virtual-staging/", note: "Furnish bare rentals & listings" },
      { label: "AI Room Declutter Tool", href: "/ai-room-declutter/", note: "1-click clear boxes & wires" },
      { label: "Try Furniture in My Room", href: "/try-furniture-in-my-room/", note: "Preview any store screenshot" },
    ],
  },
  {
    title: "Compare Alternatives",
    links: [
      { label: "Free Planner 5D Alternative", href: "/alternatives/planner-5d-free/", note: "No locked furniture catalog" },
      { label: "IKEA Kreativ Alternative", href: "/alternatives/ikea-kreativ-alternative/", note: "Works with any brand + owned sofa" },
      { label: "REimagineHome Alternative", href: "/alternatives/reimaginehome-alternative/", note: "$9 one-time pass + 2D scale check" },
      { label: "Simple Homestyler Alternative", href: "/alternatives/homestyler-alternative/", note: "Fast browser 2D/3D for renters" },
    ],
  },
];

export default function HomePage({ config, content }: { config: SiteConfig; content: PageContent }) {
  const t = uiStringsFor("en");
  return (
    <SiteShell config={config} lastUpdated={config.routes.find((route) => route.path === "/")?.lastModified}>
      <HomeExperience
        strings={t}
        h1="Free AI Room Redesign & 2D/3D Floor Planner"
        heroText="See your room transformed before moving a single piece. Keep your sofa and walls intact, preview realistic renter-friendly makeovers, and verify walkway clearances to scale — free, no account needed."
      />
      <div className="rb-home-notes"><Sections content={content} /></div>
      <section className="rb-section rb-seo-hub" aria-labelledby="rb-seo-hub-h">
        <div className="rb-container">
          <div className="rb-seo-hub-head">
            <span className="st-section-eyebrow">ROOM TEMPLATES &amp; FREE TOOLS</span>
            <h2 id="rb-seo-hub-h">Start from your exact room shape or goal</h2>
          </div>
          <div className="rb-seo-grid">
            {SEO_HUB_GROUPS.map((group) => (
              <div key={group.title} className="rb-seo-col">
                <h3>{group.title}</h3>
                <ul>
                  {group.links.map((item) => (
                    <li key={item.href}>
                      <a href={item.href} className="rb-seo-card">
                        <strong>{item.label} →</strong>
                        <span>{item.note}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="rb-section rb-closing">
        <div className="rb-container">
          <div>
            <h2>{t.closingTitle}</h2>
            <p>{t.closingBody}</p>
          </div>
          <a className="rb-btn rb-btn-primary" href="#tool">{t.closingBtn}</a>
        </div>
      </section>
    </SiteShell>
  );
}
