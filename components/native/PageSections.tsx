import type { PageContent } from "../../lib/content";
import { Copy } from "./Copy";

import room from "../../lib/example-room.json";


type S = PageContent["sections"][number];

/** Renders content.<page>.sections in the array's order, each by its own shape. */
export function Sections({ content, narrow = false, english = false }: { content: PageContent; narrow?: boolean; english?: boolean }) {
  const faq = content.faq ?? [];
  return (
    <div className={narrow ? "rb-reading" : undefined}>
      {content.sections.map((s: S, i: number) => {
        const items = (s as { items?: unknown }).items as (string | { title?: string; text?: string; name?: string })[] | undefined;
        const steps = (s as { steps?: unknown }).steps as (string | { title?: string; text?: string })[] | undefined;
        const table = (s as { table?: { columns?: string[]; caption?: string; rows?: { cells?: string[] }[] } }).table;
        const image = (s as { image?: { src?: string; alt?: string } | string }).image;
        const img = typeof image === "string" ? { src: image, alt: s.title } : image;
        const text = (v: string | { title?: string; body?: string; text?: string }) => typeof v === "string" ? v : `${v.title ? v.title + "：" : ""}${v.body ?? v.text ?? ""}`;
        const copy = (v: string) => <Copy text={v} />;
        return (
          <section key={s.id || i} id={s.id} className={"rb-section rb-container" + (i % 2 ? " rb-tone" : "")}>
            {img?.src ? (
              <div className="rb-two">
                <div>
                  <h2>{s.title}</h2>
                  {s.body ? <p>{copy(s.body)}</p> : null}
                </div>
                <figure className="rb-figure"><img src={img.src} alt={img.alt ?? ""} loading="lazy" />{img.src === room.src && <figcaption><a href="#rb-example-credit">{english ? "Photo source and licence" : "查看这张示例照片的来源与许可"}</a></figcaption>}</figure>
              </div>
            ) : (
              <>
                <h2>{s.title}</h2>
                {s.body ? <p className="rb-body">{copy(s.body)}</p> : null}
              </>
            )}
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
          <h2>{english ? "Frequently asked questions" : "常见问题"}</h2>
          {faq.map((f, i) => (<details key={i}><summary>{f.question}</summary><p><Copy text={f.answer} /></p></details>))}
        </section>
      ) : null}
    </div>
  );
}
