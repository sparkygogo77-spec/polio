/**
 * A PART PINNED TO THE WINDOW IS WHERE THE WINDOW HAD IT, IN EVERY STATE.
 *
 * MEASURED on the captures (sticky lane, 2026-11-15): the capture reads what
 * a press shows by pressing, scrolling back to the top and reading the page
 * again (`capture-route.mjs`). The press often scrolls the page (a link to a
 * section, a card scrolled into reach), and the read came before the page was
 * back at its top. A part in the flow does not care: its place is its window
 * place plus the scroll. A part pinned to the window does: it was written as
 * far down the page as the window had gone.
 *   · thesolface: in the states of its section links and art cards, the
 *     progress bar (fixed, top 0) at y 1,215 to 4,576, the back-to-top button
 *     2,000 to 5,400 down, the art viewer (a fixed 1440×900 dialog) at 3,528.
 *   · parasiteonsol: its dialogs (fixed, 868 tall in a 900 window) at y
 *     1,463 to 2,476.
 *   · sunkcoin: its sticky header's copies at y 377 to 2,210 (stuck to the
 *     window's top while the page was scrolled).
 * The board then rides a pinned part down with the view from its stored y
 * (`board/themeDraw.tsx#stacksOf`), so a copy stored at the scroll plus its
 * top rides that far below the window's top for good: J's sol face board
 * (15 Nov) showed its top bar about 650px down, over the hero, and scrolled,
 * still 650px below the top.
 *
 * Every copy a press made is put back where the page as it opened would have
 * it. The scroll of each press's read is found from the copy itself:
 *   · a fixed copy with a twin in the page as it opened: the distance between them;
 *   · a sticky copy stuck at its line (`top`) whose twin was not: its y less that line.
 * Taken when the copies agree, or when one sticky copy that starts at its own
 * line (a top bar) says so: a press can move a pinned part, but it cannot
 * move the page's whole window. Then each fixed copy, and each part held in
 * one, goes up by the scroll; each stuck sticky copy goes back to its twin,
 * and what it holds with it. A read made at the top finds no scroll and
 * changes nothing, so a document already put right is left as it is.
 * `tests/pinned-states.mjs` holds it on every captured site.
 */

interface Pinnable {
  id?: unknown;
  pageId?: unknown;
  y?: unknown;
  h?: unknown;
  w?: unknown;
  from?: { selector?: unknown; position?: unknown; inset?: { top?: unknown } | null } | null;
  state?: { group?: unknown; option?: unknown } | null;
}

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const selOf = (n: Pinnable) => (typeof n.from?.selector === "string" ? n.from.selector.trim() : "");
const posOf = (n: Pinnable) => n.from?.position;
/** A copy a press made (a part kept only for a width is not one: `pageParts.ts`, `hidden:`). */
const pressKey = (n: Pinnable): string | null => {
  const st = n.state;
  if (!st || typeof st !== "object") return null;
  const g = String(st.group ?? "");
  if (!g || g.startsWith("hidden:")) return null;
  return `${String(n.pageId ?? "")}|${g}|${String(st.option ?? "")}`;
};

/** The element that holds this one, by its path (`body > header > nav` → `body > header`; `x::after` → `x`). */
function holderOf(sel: string): string | null {
  const pseudo = /::?(before|after|marker|frames)$/.exec(sel);
  if (pseudo) return sel.slice(0, pseudo.index) || null;
  const at = sel.lastIndexOf(" > ");
  return at > 0 ? sel.slice(0, at) : null;
}

/** The read's scroll for one press, or 0 when nothing says the window had moved. */
export function scrollOfRead(copies: readonly Pinnable[], twinOf: (n: Pinnable) => Pinnable | undefined): number {
  const votes = new Map<number, number>();
  const vote = (s: number, w: number) => { if (s > 1) votes.set(s, (votes.get(s) ?? 0) + w); };
  for (const c of copies) {
    const y = num(c.y), t = twinOf(c), ty = num(t?.y);
    if (y === null || ty === null || !t) continue;
    if (posOf(c) === "fixed" && posOf(t) === "fixed") vote(Math.round(y - ty), 1);
    if (posOf(c) === "sticky" && posOf(t) === "sticky") {
      const top = num(c.from?.inset?.top) ?? num(t.from?.inset?.top);
      if (top === null || y <= ty + 1) continue;
      /* A bar that sits on its own line as the page opens can only leave it by the page scrolling under it. */
      vote(Math.round(y - top), ty <= top + 1 ? 2 : 1);
    }
  }
  let best = 0, most = 0;
  for (const [s, w] of votes) if (w > most || (w === most && s < best)) { best = s; most = w; }
  return most >= 2 ? best : 0;
}

export function unscrollPinned<T>(nodes: T[]): T[] {
  const all = nodes as unknown as Pinnable[];
  const byPress = new Map<string, number[]>();
  all.forEach((n, i) => { const k = n && typeof n === "object" ? pressKey(n) : null; if (k) { const l = byPress.get(k); if (l) l.push(i); else byPress.set(k, [i]); } });
  if (!byPress.size) return nodes;
  /* The page as it opened: each element's part, by page and path. */
  const asOpened = new Map<string, Pinnable>();
  for (const n of all) {
    if (!n || typeof n !== "object" || pressKey(n)) continue;
    const sel = selOf(n);
    const k = `${String(n.pageId ?? "")}|${sel}`;
    if (sel && !asOpened.has(k)) asOpened.set(k, n);
  }
  const twinOf = (n: Pinnable) => asOpened.get(`${String(n.pageId ?? "")}|${selOf(n)}`);
  let out: T[] | null = null;
  for (const idx of byPress.values()) {
    const copies = idx.map((i) => all[i]!);
    const pinned = copies.filter((c) => posOf(c) === "fixed" || posOf(c) === "sticky");
    if (!pinned.length) continue;
    const scroll = scrollOfRead(pinned, twinOf);
    if (!scroll) continue;
    /* How far each pinned element of this read stood off its place as the page opened: by element path. */
    const off = new Map<string, number>();
    const pageOf = String(copies[0]!.pageId ?? "");
    const pinnedAt = (sel: string): Pinnable | undefined => copies.find((c) => selOf(c) === sel && (posOf(c) === "fixed" || posOf(c) === "sticky")) ?? asOpened.get(`${pageOf}|${sel}`);
    const offOf = (sel: string): number | null => {
      if (off.has(sel)) return off.get(sel)!;
      const p = pinnedAt(sel);
      let v: number | null = null;
      if (p && posOf(p) === "fixed") v = scroll;
      else if (p && posOf(p) === "sticky") {
        const twin = asOpened.get(`${pageOf}|${sel}`), ty = num(twin?.y), top = num(p.from?.inset?.top) ?? num(twin?.from?.inset?.top);
        /* Stuck at the read: it stood at the scroll plus its line, where the page as it opened had it at its twin. */
        if (ty !== null && top !== null && scroll + top > ty + 1) v = scroll + top - ty;
      }
      if (v !== null) off.set(sel, v);
      return v;
    };
    /* Each copy goes up by the nearest pinned element that holds it (itself included). */
    for (const i of idx) {
      const n = all[i]!;
      const y = num(n.y);
      if (y === null) continue;
      let by: number | null = null;
      for (let s: string | null = selOf(n); s && by === null; s = holderOf(s)) by = offOf(s);
      if (!by) continue;
      out ??= nodes.slice();
      out[i] = { ...(n as object), y: Math.round((y - by) * 100) / 100 } as T;
    }
  }
  return out ?? nodes;
}
