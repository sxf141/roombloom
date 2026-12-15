import { HeroTool } from "../Layout";
import type { SiteConfig } from "../../lib/site-config";
import type { PageContent } from "../../lib/content";
import { uiStringsFor } from "../../lib/ui-strings";
import RoomTool from "./RoomTool";
import { Sections } from "./PageSections";
import { Copy } from "./Copy";
import { SiteShell } from "../site/SiteChrome";


export default function HomePage({ config, content }: { config: SiteConfig; content: PageContent }) {
  const t = uiStringsFor("en");
  return (
    <SiteShell config={config} lastUpdated={config.routes.find(route => route.path === "/")?.lastModified}>
      <div className="rb-first">
        <HeroTool className="rb-container" title={content.h1} intro={<Copy text={content.heroText} />}>
          <section id="tool" aria-label="Room planner"><RoomTool strings={t} /></section>
        </HeroTool>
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
