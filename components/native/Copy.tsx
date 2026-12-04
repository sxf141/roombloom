import type { ReactNode } from "react";

// The one copy renderer the pages share: approved prose from content/*.json
// may carry [label](href) links and **bold**, and is printed through it.

const INLINE = /\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*/g;

export function renderCopy(text: string | undefined | null): ReactNode[] {
  if (!text) return [];
  const out: ReactNode[] = [];
  let last = 0;
  let key = 0;
  for (const m of text.matchAll(INLINE)) {
    const at = m.index ?? 0;
    if (at > last) out.push(text.slice(last, at));
    if (m[1]) {
      const href = m[2];
      const internal = href.startsWith("/") || href.startsWith("#");
      out.push(
        <a
          key={key++}
          href={href}
          className="rb-link"
          {...(internal ? {} : { target: "_blank", rel: "noopener noreferrer" })}
        >
          {m[1]}
        </a>,
      );
    } else if (m[3]) {
      out.push(<strong key={key++}>{m[3]}</strong>);
    }
    last = at + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** Paragraphs split on blank lines, each through renderCopy. */
export function CopyParagraphs({ text, className }: { text: string; className?: string }) {
  return (
    <>
      {text
        .split(/\n\s*\n/)
        .map((p, i) =>
          p.trim() ? (
            <p key={i} className={className}>
              {renderCopy(p.trim())}
            </p>
          ) : null,
        )}
    </>
  );
}

export function Copy({ text }: { text?: string | null }) {
  return <>{renderCopy(text)}</>;
}
