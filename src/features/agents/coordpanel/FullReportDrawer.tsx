"use client";
/**
 * 📋 A coordinator's whole report inside its message (J, 23 Dec 2026: "i want coordinators to report to me in the cpanel
 * with a message that expands everything they would give me in the app"). The message stays one line; the press opens the
 * report under it: headings, lists, tables, bold and code, with a copy key.
 *
 * Every piece is a React element (no HTML strings), so nothing an agent writes can run in the page.
 */
import * as React from "react";
import { TermWords, type Mark } from "@/features/terms/TermText";

const MONO = "ui-monospace, Menlo, Consolas, monospace";

/* ------------------------------------------------------------ reading the text */
export type ReportItem = { depth: number; marker: string; done?: boolean; text: string };
export type ReportBlock =
  | { kind: "heading"; level: number; text: string }
  | { kind: "text"; text: string }
  | { kind: "quote"; text: string }
  | { kind: "code"; lang: string; text: string }
  | { kind: "list"; items: ReportItem[] }
  | { kind: "table"; head: string[]; align: ("left" | "right" | "center")[]; rows: string[][] }
  | { kind: "rule" };

const HEADING = /^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/;
const FENCE = /^\s*(`{3,}|~{3,})\s*([\w+-]*)/;
const RULE = /^\s{0,3}(?:-(?:\s*-){2,}|\*(?:\s*\*){2,}|_(?:\s*_){2,})\s*$/;
const ITEM = /^(\s*)([-*+•]|\d{1,3}[.)])\s+(.*)$/;
const DIVIDER = /^\s*\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?\s*$/;

/** One table line's cells: a `|` inside `code` or written `\|` stays in its cell. */
export function tableCells(line: string): string[] {
  const s = line.trim().replace(/^\|/, "");
  const cells: string[] = [];
  let cell = "", code = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i]!;
    if (c === "\\" && s[i + 1] === "|") { cell += "|"; i++; continue; }
    if (c === "`") code = !code;
    if (c === "|" && !code) { cells.push(cell.trim()); cell = ""; } else cell += c;
  }
  if (cell.trim() || !cells.length) cells.push(cell.trim());
  return cells;
}

export function parseReport(source: string): ReportBlock[] {
  const lines = (source ?? "").replace(/\r\n?/g, "\n").split("\n");
  const out: ReportBlock[] = [];
  const isTable = (i: number) => !!lines[i]?.includes("|") && !!lines[i + 1]?.includes("|") && DIVIDER.test(lines[i + 1]!);
  const starts = (i: number) => { const l = lines[i]!; return HEADING.test(l) || FENCE.test(l) || RULE.test(l) || ITEM.test(l) || /^\s*>/.test(l) || isTable(i); };
  let i = 0;
  while (i < lines.length) {
    const line = lines[i]!;
    if (!line.trim()) { i++; continue; }
    const fence = FENCE.exec(line);
    if (fence) {
      const body: string[] = [];
      for (i++; i < lines.length && !lines[i]!.trim().startsWith(fence[1]!); i++) body.push(lines[i]!);
      i++;
      out.push({ kind: "code", lang: fence[2] ?? "", text: body.join("\n") });
      continue;
    }
    const heading = HEADING.exec(line);
    if (heading) { out.push({ kind: "heading", level: heading[1]!.length, text: heading[2]! }); i++; continue; }
    if (RULE.test(line)) { out.push({ kind: "rule" }); i++; continue; }
    if (isTable(i)) {
      const head = tableCells(line);
      const align = tableCells(lines[i + 1]!).map((c) => (/^:-+:$/.test(c) ? "center" : /-:$/.test(c) ? "right" : "left") as "left" | "right" | "center");
      const rows: string[][] = [];
      for (i += 2; i < lines.length && lines[i]!.trim() && lines[i]!.includes("|"); i++) rows.push(tableCells(lines[i]!));
      out.push({ kind: "table", head, align, rows });
      continue;
    }
    if (ITEM.test(line)) {
      const items: ReportItem[] = [], indents: number[] = [];
      for (; i < lines.length; i++) {
        const l = lines[i]!, m = ITEM.exec(l);
        if (m && !RULE.test(l)) {
          const indent = m[1]!.replace(/\t/g, "    ").length;
          while (indents.length && indent < indents.at(-1)!) indents.pop();
          if (!indents.length || indent > indents.at(-1)!) indents.push(indent);
          const box = /^\[([ xX])\]\s+(.*)$/.exec(m[3]!);
          items.push({ depth: Math.min(indents.length - 1, 5), marker: /\d/.test(m[2]!) ? m[2]! : "•", ...(box ? { done: box[1] !== " " } : {}), text: box ? box[2]! : m[3]! });
        } else if (l.trim() && !starts(i)) items.at(-1)!.text += "\n" + l.trim();
        /* A blank line inside a list: it goes on when another item follows. */
        else if (!l.trim() && lines[i + 1] !== undefined && ITEM.test(lines[i + 1]!) && !RULE.test(lines[i + 1]!)) continue;
        else break;
      }
      out.push({ kind: "list", items });
      continue;
    }
    if (/^\s*>/.test(line)) {
      const body: string[] = [];
      for (; i < lines.length && /^\s*>/.test(lines[i]!); i++) body.push(lines[i]!.replace(/^\s*>\s?/, ""));
      out.push({ kind: "quote", text: body.join("\n") });
      continue;
    }
    const body = [line.trim()];
    for (i++; i < lines.length && lines[i]!.trim() && !starts(i); i++) body.push(lines[i]!.trim());
    out.push({ kind: "text", text: body.join("\n") });
  }
  return out;
}

/* ------------------------------------------------------------ drawing it */
const INLINE = /(`+)(.+?)\1|\*\*(.+?)\*\*|__(.+?)__|~~(.+?)~~|\*([^\s*](?:[^*\n]*[^\s*])?)\*|\[([^[\]\n]+)\]\(([^)\s]+)\)/g;

/** `mark`: draws a run of plain words with the new ones marked (📖 TERMTABS); code and links stay as they are. */
function inline(text: string, mark: Mark): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  let at = 0;
  for (const m of text.matchAll(INLINE)) {
    if (m.index > at) out.push(<React.Fragment key={`t${at}`}>{mark(text.slice(at, m.index))}</React.Fragment>);
    const key = m.index, strong = m[3] ?? m[4];
    if (m[2] !== undefined) out.push(<code key={key} style={{ padding: "0 4px", borderRadius: 4, background: "rgba(0,0,0,.45)", color: "#bae6fd", fontFamily: MONO, fontSize: ".93em", overflowWrap: "anywhere" }}>{m[2]}</code>);
    else if (strong !== undefined) out.push(<strong key={key} style={{ color: "#fff", fontWeight: 800 }}>{inline(strong, mark)}</strong>);
    else if (m[5] !== undefined) out.push(<s key={key}>{inline(m[5], mark)}</s>);
    else if (m[6] !== undefined) out.push(<em key={key}>{inline(m[6], mark)}</em>);
    /* Only a web address becomes a link; any other target stays as its words. */
    else if (/^https?:\/\//i.test(m[8]!)) out.push(<a key={key} href={m[8]} target="_blank" rel="noopener noreferrer" style={{ color: "#7dd3fc", textDecoration: "underline" }}>{m[7]}</a>);
    else out.push(m[7]);
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push(<React.Fragment key={`t${at}`}>{mark(text.slice(at))}</React.Fragment>);
  return out;
}

const CELL: React.CSSProperties = { padding: "3px 7px", border: "1px solid rgba(148,163,184,.25)", verticalAlign: "top" };

/** Called in reading order (not as a component), so the first time a word turns up is the one marked. */
function block(b: ReportBlock, mark: Mark) {
  if (b.kind === "heading") return <div role="heading" data-reply-head={b.level} aria-level={Math.min(6, b.level + 2)} style={{ marginTop: b.level < 3 ? 6 : 3, fontWeight: 800, color: b.level < 3 ? "#fff" : "#bae6fd", fontSize: b.level === 1 ? 15 : b.level === 2 ? 14 : 12.5, lineHeight: 1.3 }}>{inline(b.text, mark)}</div>;
  if (b.kind === "rule") return <hr style={{ width: "100%", margin: "2px 0", border: 0, borderTop: "1px solid rgba(148,163,184,.3)" }} />;
  if (b.kind === "code") return <pre data-lang={b.lang || undefined} style={{ margin: 0, padding: "6px 8px", overflowX: "auto", borderRadius: 7, background: "rgba(0,0,0,.45)", fontFamily: MONO, fontSize: 11, lineHeight: 1.45, whiteSpace: "pre" }}>{b.text}</pre>;
  if (b.kind === "quote") return <blockquote style={{ margin: 0, paddingLeft: 8, borderLeft: "2px solid #7dd3fc", color: "#cbd5e1", whiteSpace: "pre-line" }}>{inline(b.text, mark)}</blockquote>;
  if (b.kind === "text") return <p style={{ margin: 0, whiteSpace: "pre-line" }}>{inline(b.text, mark)}</p>;
  if (b.kind === "list") return <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "grid", gap: 3 }}>
    {b.items.map((it, i) => <li key={i} style={{ display: "flex", gap: 6, marginLeft: it.depth * 14 }}>
      <span aria-label={it.done === undefined ? undefined : it.done ? "Done" : "Not done"} style={{ flex: "none", minWidth: 9, color: it.done ? "#86efac" : "#7dd3fc", fontVariantNumeric: "tabular-nums" }}>{it.done === undefined ? it.marker : it.done ? "☑" : "☐"}</span>
      <span style={{ minWidth: 0, whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{inline(it.text, mark)}</span>
    </li>)}
  </ul>;
  return <div style={{ overflowX: "auto" }}>
    <table style={{ borderCollapse: "collapse", fontSize: 11, minWidth: "100%" }}>
      <thead><tr>{b.head.map((c, i) => <th key={i} scope="col" style={{ ...CELL, whiteSpace: "nowrap", textAlign: b.align[i] ?? "left", background: "rgba(148,163,184,.14)", color: "#fff" }}>{inline(c, mark)}</th>)}</tr></thead>
      <tbody>{b.rows.map((r, y) => <tr key={y}>{b.head.map((_, i) => <td key={i} style={{ ...CELL, textAlign: b.align[i] ?? "left" }}>{inline(r[i] ?? "", mark)}</td>)}</tr>)}</tbody>
    </table>
  </div>;
}

export const ReportBody = React.memo(function ReportBody({ text }: { text: string }) {
  const blocks = React.useMemo(() => parseReport(text), [text]);
  return <TermWords text={text}>{(mark) => blocks.map((b, i) => <React.Fragment key={i}>{block(b, mark)}</React.Fragment>)}</TermWords>;
});

async function copyWords(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}

const KEY: React.CSSProperties = { flex: "none", padding: "2px 9px", borderRadius: 999, fontSize: 10.5, fontWeight: 800, whiteSpace: "nowrap", cursor: "pointer", border: "1px solid rgba(125,211,252,.5)", background: "rgba(125,211,252,.14)", color: "#bae6fd" };

/** The press and, once pressed, the report under it. Draws nothing without a report. `meta`: who made it and what it cost. */
export function FullReportDrawer({ text, meta = "", initialOpen = false }: { text: string; meta?: string; initialOpen?: boolean }) {
  const [open, setOpen] = React.useState(initialOpen);
  const [said, setSaid] = React.useState("");
  const id = React.useId();
  React.useEffect(() => {
    if (!said) return;
    const t = window.setTimeout(() => setSaid(""), 2000);
    return () => window.clearTimeout(t);
  }, [said]);
  if (!text.trim()) return null;
  return <div data-full-report={open ? "open" : "shut"} style={{ marginTop: 5, minWidth: 0, maxWidth: "100%", whiteSpace: "normal" }}>
    <button type="button" data-report-toggle="" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)} style={KEY}>
      {open ? "📋 Collapse full report ▴" : "📋 Expand full report ▾"}
    </button>
    {open ? <div id={id} data-report-body="" role="region" aria-label="Full report" style={{ marginTop: 5, padding: "8px 10px", borderRadius: 9, background: "rgba(4,8,18,.72)", border: "1px solid rgba(125,211,252,.3)", color: "#e2e8f0", fontSize: 12, lineHeight: 1.5, overflowWrap: "anywhere", userSelect: "text" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6 }}>
        <span data-report-meta="" style={{ flex: "1 1 auto", minWidth: 0, color: "#94a3b8", fontSize: 10.5 }}>{meta}</span>
        <button type="button" data-report-copy="" onClick={() => void copyWords(text).then((ok) => setSaid(ok ? "Copied" : "Could not copy"))} style={KEY}><span role="status">{said || "Copy"}</span></button>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 7, minWidth: 0 }}><ReportBody text={text} /></div>
      <button type="button" onClick={() => setOpen(false)} style={{ ...KEY, marginTop: 8 }}>Collapse ▴</button>
    </div> : null}
  </div>;
}
