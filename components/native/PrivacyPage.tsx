import type { SiteConfig } from "../../lib/site-config";
import type { PageContent } from "../../lib/content";
import { uiStringsFor } from "../../lib/ui-strings";
import { Sections } from "./PageSections";
import { Copy } from "./Copy";
import { SiteShell } from "../site/SiteChrome";

// 隐私政策: approved copy in content/, rendered in its own order.
export default function PrivacyPage({ config, content }: { config: SiteConfig; content: PageContent }) {
  return (
    <SiteShell config={config}>
      <main className="rb-page rb-legal rb-privacy" id="main">
        <div className="rb-container rb-page-head">
          <h1>{content.h1}</h1>
          {content.heroText ? <p className="rb-lede"><Copy text={content.heroText} /></p> : null}
        </div>
        <Sections content={content} narrow />
      </main>
    </SiteShell>
  );
}
