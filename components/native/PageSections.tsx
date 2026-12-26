import { Section } from "../Layout";
import type { PageContent } from "../../lib/content";
import { Copy } from "./Copy";

import room from "../../lib/example-room.json";


type S = PageContent["sections"][number];

/** Renders content.<page>.sections in the array's order, each by its own shape. */
export function Sections({ content, narrow = false, alignText = false, splitText = false, faqTitle = "Frequently asked questions" }: { content: PageContent; narrow?: boolean; alignText?: boolean; splitText?: boolean; faqTitle?: string }) {
  const faq = content.faq ?? [];
  return (
    <div className={narrow ? "rb-reading" : undefined}>
      {content.sections.map((s: S, i: number) => {
        const items = (s as { items?: unknown }).items as (string | { title?: string; text?: string; name?: string })[] | undefined;
        const steps = (s as { steps?: unknown }).steps as (string | { title?: string; text?: string })[] | undefined;
        const table = (s as { table?: { columns?: string[]; caption?: string; rows?: { cells?: string[] }[] } }).table;
        const image = (s as { image?: { src?: string; alt?: string } | string }).image;
        const img = typeof image === "string" ? { src: image, alt: s.title } : image;
        const text = (v: string | { title?: string; body?: string; text?: string }) => typeof v === "string" ? v : `${v.title ? v.title + ": " : ""}${v.body ?? v.text ?? ""}`;
        const copy = (v: string) => <Copy text={v} />;
        if (s.id === "free-value") return (
          <Section key={s.id} id={s.id} title={s.title} className="rb-section">
            <p className="rb-body">{copy(s.body)}</p>
          </Section>
        );
        if (s.id === "free-lists" || s.id === "free-steps") {
          const rows = items ?? steps;
          if (rows?.length) return (
            <section key={s.id} id={s.id} className="rb-section rb-container">
              <h2>{s.title}</h2>
              {s.body && <p className="rb-body">{copy(s.body)}</p>}
              <div className="ss-scroll"><table className="rb-measure-sheet"><tbody>
                {rows.map((row, index) => typeof row === "string" ? (
                  <tr key={row}>
                    <th scope="row">{steps ? `${index + 1}.` : row.split("**")[1]}</th>
                    <td>{copy(steps ? row : row.replace(/^\*\*[^*]+\*\*\s*/, ""))}</td>
                  </tr>
                ) : <tr key={row.title}>
                  <th scope="row">{steps && `${index + 1}. `}{row.title}</th>
                  <td>{copy(text({...row, title: undefined}))}</td>
                </tr>)}
              </tbody></table></div>
            </section>
          );
        }
        const intro = img?.src ? null : (
          <>
            <h2>{s.title}</h2>
            {s.body ? <p className="rb-body">{copy(s.body)}</p> : null}
          </>
        );
        return (
          <section key={s.id || i} id={s.id} className={"rb-section rb-container" + (alignText && !img ? " rb-legal-grid" : "") + (i % 2 ? " rb-tone" : "")}>
            {img?.src ? (
              <div className="rb-two">
                <div>
                  <h2>{s.title}</h2>
                  {s.body ? <p>{copy(s.body)}</p> : null}
                </div>
                <figure className="rb-figure"><img src={img.src} alt={img.alt ?? ""} loading="lazy" />{img.src === room.src && <figcaption><a href="#rb-example-credit">About the example photo</a></figcaption>}</figure>
              </div>
            ) : splitText ? <div className="ss-switcher">{intro}</div> : alignText ? <div className="ss-container ss-lines">{intro}</div> : intro}
            {steps?.length ? <ol className="rb-steps">{steps.map((st, k) => <li key={k}>{copy(text(st))}</li>)}</ol> : null}
            {items?.length ? <ul className="rb-items">{items.map((it, k) => <li key={k}>{copy(text(it))}</li>)}</ul> : null}
            {table?.rows?.length ? (
              <div className="rb-table-wrap"><table className="rb-table">
                {table.caption ? <caption>{table.caption}</caption> : null}
                <thead><tr>{(table.columns ?? []).map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
                <tbody>{table.rows.map((r, k) => <tr key={k}>{(r.cells ?? []).map((c, j) => (j === 0 ? <th scope="row" key={j}>{String(c)}</th> : <td key={j}>{String(c)}</td>))}</tr>)}</tbody></table></div>
            ) : null}
          </section>
        );
      })}
      {faq.length ? (
        <section className="rb-section rb-container rb-faq" id="faq">
          <h2>{faqTitle}</h2>
          {faq.map((f, i) => (<details key={i}><summary>{f.question}</summary><p><Copy text={f.answer} /></p></details>))}
        </section>
      ) : null}
    </div>
  );
}
