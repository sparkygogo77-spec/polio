/**
 * 🏷️ KINDS: each kind's icon, drawn (inline SVG, one colour, 16 by 16), never an emoji that may show as a box, so
 * it picks cleanly as an Interface part. `data-kind-icon` names the kind for Pick mode and the tests.
 */
import * as React from "react";
import { KIND_WORDS, type KindOrNone } from "./kinds";

const DRAWN: Record<KindOrNone, React.ReactNode> = {
  /* A sheet with a prompt mark and a line: commands you run. */
  script: <><path d="M3.5 1.5h6.2l2.8 2.8v10.2h-9z" /><path d="M9.5 1.5v3h3" /><path d="M5.6 8l1.8 1.6-1.8 1.6" /><path d="M8.4 11.4h2.2" /></>,
  /* A box with an arrow coming down into it. */
  installer: <><path d="M2 9.5v4.5h12V9.5" /><path d="M8 1.8v8" /><path d="M5 7l3 3 3-3" /></>,
  /* A browser window. */
  page: <><rect x="1.8" y="2.5" width="12.4" height="11" rx="1.4" /><path d="M1.8 5.6h12.4" /><path d="M4 9h5M4 11.2h7" /></>,
  /* A framed hill and a sun. */
  picture: <><rect x="1.8" y="2.8" width="12.4" height="10.4" rx="1.4" /><circle cx="5.4" cy="6.3" r="1.1" /><path d="M2.2 12.4l3.6-3.4 2.4 2 2.2-2.6 3.4 3.6" /></>,
  folder: <path d="M1.8 4.2c0-.7.5-1.2 1.2-1.2h3l1.5 1.7h5.5c.7 0 1.2.5 1.2 1.2v6c0 .7-.5 1.2-1.2 1.2H3c-.7 0-1.2-.5-1.2-1.2z" />,
  /* An open book. */
  guide: <><path d="M8 4.2C6.6 3.2 4.6 2.9 2 3v9.3c2.6-.1 4.6.2 6 1.2 1.4-1 3.4-1.3 6-1.2V3c-2.6-.1-4.6.2-6 1.2z" /><path d="M8 4.2v9.3" /></>,
  /* A cube. */
  model: <><path d="M8 1.8l5.6 3.1v6.2L8 14.2l-5.6-3.1V4.9z" /><path d="M2.4 4.9L8 8l5.6-3.1" /><path d="M8 8v6.2" /></>,
  /* Rows and columns. */
  data: <><rect x="2" y="2.5" width="12" height="11" rx="1.2" /><path d="M2 6.2h12M2 9.9h12M6.2 2.5v11" /></>,
  /* A dashed ring: no kind yet. */
  unsorted: <circle cx="8" cy="8" r="5.4" strokeDasharray="2.2 2.2" />,
};

export function KindIcon({ kind, size = 14, colour = "currentColor", title }: { kind: KindOrNone; size?: number; colour?: string; title?: string }) {
  const says = title ?? `${KIND_WORDS[kind].one}: ${KIND_WORDS[kind].says}`;
  return (
    <svg data-kind-icon={kind} role="img" aria-label={KIND_WORDS[kind].one} width={size} height={size} viewBox="0 0 16 16" fill="none" stroke={colour} strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "0 0 auto", verticalAlign: "-2px" }}>
      <title>{says}</title>
      {DRAWN[kind]}
    </svg>
  );
}
