import type { SiteConfig } from "../../lib/site-config";
import type { PageContent } from "../../lib/content";
import { uiStringsFor } from "../../lib/ui-strings";
import { Sections } from "./PageSections";
import ContactForm from "./ContactForm";
import RoomTool from "./RoomTool";
import { Copy } from "./Copy";
import { SiteShell } from "../site/SiteChrome";

export default function LegalPage({ config, content }: { config: SiteConfig; content: PageContent }) {
  return (
    <SiteShell config={config}>
      <main className="rb-page rb-legal" id="main">
        <div className="rb-container rb-page-head">
          <h1>{content.h1}</h1>
          {content.heroText ? <p className="rb-lede"><Copy text={content.heroText} /></p> : null}
        </div>
        <Sections content={content} narrow />
      </main>
    </SiteShell>
  );
}

export function ContactPage({ config, content }: { config: SiteConfig; content: PageContent }) {
  const t = uiStringsFor(config.language);
  return (
    <SiteShell config={config}>
      <main className="rb-page rb-legal" id="main">
        <div className="rb-container rb-page-head">
          <h1>{content.h1}</h1>
          <p className="rb-lede"><Copy text={content.heroText} /></p>
        </div>
        <div className="rb-container rb-contact-grid">
          <div className="rb-contact-form"><ContactForm language={config.language} /></div>
          <div className="rb-contact-side"><Sections content={content} narrow /></div>
        </div>
        <section className="rb-tone" aria-labelledby="rb-contact-tool">
          <div className="rb-container">
            <h2 id="rb-contact-tool">{t.contactToolTitle}</h2>
            <RoomTool strings={t} />
          </div>
        </section>
      </main>
    </SiteShell>
  );
}
