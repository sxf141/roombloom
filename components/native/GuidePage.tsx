import type { NativePageProps } from './registry';
import { SiteShell } from '../site/SiteChrome';
import { Copy } from './Copy';

export default function GuidePage({ config, content, route }: NativePageProps) {
  return <SiteShell config={config}><article className="rb-guide">
    <header className="rb-guide-head"><div className="rb-guide-inner">
      <h1>{content.h1}</h1><p>{content.heroText}</p>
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
