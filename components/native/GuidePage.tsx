import type { NativePageProps } from './registry.tsx';
import { SiteShell } from '../site/SiteChrome.tsx';
import { Copy } from './Copy.tsx';

export default function GuidePage({ config, content, route }: NativePageProps) {
  return <SiteShell config={config}><article className="rb-guide">
    <header className="rb-guide-head"><div className="rb-guide-inner">
      <h1>{content.h1}</h1><p>{renderCopy(content.heroText)}</p>
      <small>内容更新：<time dateTime={route.lastModified}>{route.lastModified}</time></small>
    </div></header>
    <div className="rb-guide-inner">{content.sections.map(section => <section key={section.id} id={section.id}>
      <h2>{section.title}</h2><p><Copy text={section.body}/></p>
      {section.image && <img className="rb-guide-diagram" src={section.image.src} alt={section.image.alt} />}
      {section.steps && <ol>{section.steps.map(step => <li key={step.title}><strong>{step.title}：</strong>{step.body}</li>)}</ol>}
      {section.items && <ul>{section.items.map(item => <li key={item.title}><strong>{item.title}：</strong>{item.body}</li>)}</ul>}
    </section>)}</div>
  </article></SiteShell>;
}


function renderCopy(value: string) {
  const text = String(value ?? "");
  const chunks = text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/g);
  return chunks.map((chunk, index) => {
    const bold = /^\*\*([^*]+)\*\*$/.exec(chunk);
    if (bold) return <strong key={index}>{bold[1]}</strong>;
    const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(chunk);
    if (!link) return chunk;
    const label = link[1];
    const href = link[2];
    if (href.startsWith("https://")) {
      return <a key={index} href={href} data-prose-link="" rel="nofollow noopener" target="_blank">{label}</a>;
    }
    return <a key={index} href={href} data-prose-link="">{label}</a>;
  });
}
