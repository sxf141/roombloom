import type { SiteConfig } from "../../lib/site-config";
import type { PageContent } from "../../lib/content";
import { uiStringsFor } from "../../lib/ui-strings";
import { Sections } from "./PageSections";
import ContactForm from "./ContactForm";
import RoomTool from "./RoomTool";
import { Copy } from "./Copy";
import { SiteShell } from "../site/SiteChrome";

export default function ContactPage({ config, content }: { config: SiteConfig; content: PageContent }) {
  const t = uiStringsFor("en");
  return (
    <SiteShell config={config}>
      <main className="rb-page rb-legal" id="main">
        <div className="rb-container rb-legal-grid">
          <h1>{content.h1}</h1>
          <p className="rb-lede ss-container"><Copy text={content.heroText?.replace("the form", "[the form](#contact-form)")} /></p>
        </div>
        <section lang="en" className="rb-tone" aria-labelledby="rb-contact-tool">
          <div className="rb-container">
            <div className="rb-legal-grid"><h2 id="rb-contact-tool">{t.contactToolTitle}</h2></div>
            <RoomTool strings={t} />
          </div>
        </section>
        <div className="rb-container rb-contact-grid">
          <div id="contact-form" className="rb-contact-form"><ContactForm language={config.language} /></div>
          <div className="rb-contact-side"><Sections content={content} narrow alignText /></div>
        </div>
      </main>
    </SiteShell>
  );
}
