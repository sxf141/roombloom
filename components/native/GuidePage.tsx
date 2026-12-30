import { Points } from '../Layout';
import type { NativePageProps } from './registry';
import { SiteShell } from '../site/SiteChrome';
import { Copy, CopyParagraphs } from './Copy';
import GuideRoomWidget from './GuideRoomWidget';
import type { PageSection } from '../../lib/content';
import SofaClearanceComparison, { type WalkwayExample } from './SofaClearanceComparison';
import styles from './SofaClearanceComparison.module.css';

export default function GuidePage({ config, content, route }: NativePageProps) {
  const shortMeasure = route.contentKey === 'living-room' || route.contentKey === 'measure';
  const furniture = route.contentKey === 'try-furniture-in-my-room' && /^\/try-furniture-in-my-room\/?$/.test(route.path);
  const updated = <small>Updated: <time dateTime={route.lastModified}>{route.lastModified}</time></small>;
  const actions = content.ctas.length > 0 && <p className="rb-guide-ctas">{content.ctas.map(cta => <a key={cta.href + cta.label} className={"rb-btn " + (cta.primary === false ? "rb-btn-secondary" : "rb-btn-primary")} href={cta.href}>{cta.label}</a>)}</p>;
  return <SiteShell config={config}><article className={shortMeasure ? 'rb-guide rb-short-prose' : furniture ? `rb-guide ${styles.page}` : 'rb-guide'}>
    <header className="rb-guide-head"><div className="rb-guide-inner">
      <h1>{content.h1}</h1><p>{renderCopy(content.heroText)}</p>
      {!furniture && <>{updated}{actions}</>}
    </div></header>
    <div className="rb-guide-inner">
      <GuideRoomWidget contentKey={route.contentKey} entryActions={furniture ? actions : undefined} />
      {furniture && updated}
      {content.sections.map((section: PageSection & { walkwayExample?: WalkwayExample }) => <section key={section.id} id={section.id}>
      <h2>{section.title}</h2>
      {furniture && section.id === 'sofa-walkway' && section.walkwayExample?.unit === 'cm' && section.walkwayExample.sofas?.length === 2 && <>
        <SofaClearanceComparison example={section.walkwayExample} studioHref={content.ctas.find(cta => cta.primary)?.href ?? '/?mode=ai#tool'} />
        <h3>How the original example works</h3>
      </>}
      <div className="ss-stack">{section.body.split("\n\n").map((paragraph, i) => (
        paragraph.includes("  \n") ? (
          <p key={i}>{paragraph.split(/  \n/).map((line, j) => (
            <span key={j}>{j > 0 && <br/>}<Copy text={line}/></span>
          ))}</p>
        ) : <p key={i}><Copy text={paragraph}/></p>
      ))}</div>
      {section.id === 'verify' && section.title === 'Test both layouts with two people' && (
        <div className="ss-scroll"><table className="rb-measure-sheet">
          <thead><tr><th scope="col">Layout</th><th scope="col">Entrance to seat</th><th scope="col">Entrance to balcony</th></tr></thead>
          <tbody>{['Against the wall', 'Away from the wall'].map(label => <tr key={label}>
            <th scope="row">{label}</th><td>___ cm</td><td>___ cm</td>
          </tr>)}</tbody>
        </table></div>
      )}
      {section.table && <table className="rb-measure-sheet">
        <caption>{section.table.caption}</caption>
        <thead><tr>{section.table.columns.map(column => <th key={column} scope="col">{column}</th>)}</tr></thead>
        <tbody>{section.table.rows.map(({cells}) => <tr key={cells[0]}><th scope="row">{cells[0]}</th>{cells.slice(1).map((cell,i) => <td key={i}>{cell}</td>)}</tr>)}</tbody>
      </table>}
      {section.image && <img className="rb-guide-diagram" src={section.image.src} alt={section.image.alt} />}
      {section.steps && (section.id === 'trial' || (route.contentKey === 'living-room' && section.id === 'verify')) ? (
        <Points ordered items={section.steps.map(step => ({
          key: step.title,
          title: `${step.title}:`,
          text: <Copy text={step.body}/>,
        }))}/>
      ) : section.steps && <ol>{section.steps.map(step => <li key={step.title}><strong>{step.title}{step.title.endsWith("?") ? "" : ":"}</strong>{" "}{step.body.includes("\n\n") ? <CopyParagraphs text={step.body}/> : <Copy text={step.body}/>}</li>)}</ol>}
      {section.items && route.contentKey === 'small-apartment' && section.id === 'decision' ? (
        <Points items={section.items.map(item => ({
          key: item.title,
          title: `${item.title}:`,
          text: <Copy text={item.body}/>,
        }))}/>
      ) : section.items && <ul>{section.items.map(item => <li key={item.title}><strong>{item.title}: </strong><Copy text={item.body}/></li>)}</ul>}
    </section>)}
      {content.faq && content.faq.length > 0 && <section className="rb-faq" id="faq">
        <h2>Frequently asked questions</h2>
        {content.faq.map((entry, i) => <details key={i}><summary>{entry.question}</summary><p><Copy text={entry.answer}/></p></details>)}
      </section>}
    </div>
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
