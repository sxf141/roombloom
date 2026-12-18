import type { SiteConfig } from "../../lib/site-config";
import type { PageContent } from "../../lib/content";
import { uiStringsFor } from "../../lib/ui-strings";
import HomeExperience from "./HomeExperience";
import { PhotoChecklist } from "./RoomTool";
import { Sections } from "./PageSections";
import { SiteShell } from "../site/SiteChrome";


export default function HomePage({ config, content }: { config: SiteConfig; content: PageContent }) {
  const t = uiStringsFor("en");
  return (
    <SiteShell config={config} lastUpdated={config.routes.find(route => route.path === "/")?.lastModified}>
      <HomeExperience strings={t} h1={content.h1} heroText={content.heroText} />
      <div className="rb-first">
        <div className="rb-container"><h2>Christmas room photo checklist</h2>
          <section aria-label="Room planner"><PhotoChecklist strings={t} /></section>
        </div>
      </div>
      <div className="rb-home-notes"><Sections faqTitle="Free planner FAQ" content={content} /></div>
      <section className="rb-section rb-closing">
        <div className="rb-container">
          <h2>{t.closingTitle}</h2>
          <p>{t.closingBody}</p>
          <a className="rb-btn rb-btn-primary" href="#tool">{t.closingBtn}</a>
        </div>
      </section>
    </SiteShell>
  );
}
