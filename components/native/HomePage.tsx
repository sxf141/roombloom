import type { SiteConfig } from "../../lib/site-config";
import type { PageContent } from "../../lib/content";
import { uiStringsFor } from "../../lib/ui-strings";
import RoomTool from "./RoomTool";
import { Sections } from "./PageSections";
import { Copy } from "./Copy";
import { SiteShell } from "../site/SiteChrome";
import { latestCheckedAt } from "../../lib/last-checked";

export default function HomePage({ config, content }: { config: SiteConfig; content: PageContent }) {
  const t = uiStringsFor("en");
  return (
    <SiteShell config={config} lastUpdated={latestCheckedAt(content)}>
      <section className="rb-first">
        <div className="rb-container rb-first-grid">
          <div className="rb-intro">
            <h1>{content.h1}</h1>
            <p className="rb-lede"><Copy text={content.heroText} /></p>
          </div>
          <section id="tool" aria-label="Room planner"><RoomTool strings={t} /></section>
        </div>
      </section>
      <div className="rb-home-notes"><Sections content={content} /></div>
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
