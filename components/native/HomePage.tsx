import type { SiteConfig } from "../../lib/site-config";
import type { PageContent } from "../../lib/content";
import { uiStringsFor } from "../../lib/ui-strings";
import HomeExperience from "./HomeExperience";
import { Sections } from "./PageSections";
import { SiteShell } from "../site/SiteChrome";

export default function HomePage({ config, content }: { config: SiteConfig; content: PageContent }) {
  const t = uiStringsFor("en");
  return (
    <SiteShell config={config} lastUpdated={config.routes.find((route) => route.path === "/")?.lastModified}>
      <HomeExperience
        strings={t}
        h1="See your room transformed before moving a single piece."
        heroText="Keep your sofa and walls intact. Preview realistic renter-friendly makeovers and check real walkway clearances to scale — free, no account needed."
      />
      <div className="rb-home-notes"><Sections content={content} /></div>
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
