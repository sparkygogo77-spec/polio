"use client";
/**
 * EVERY PART OF A PICKED PIECE CARRIES ITS OWN PIXELS (🧲 DRAGIMG, J, Mark up 28 Nov 2026: "currently cant drag the
 * assets on a imported interface and keep the image it gives me a new box and everything doesnt move its a still
 * picture").
 *
 * A pick was one picture of the whole piece with empty named boxes laid over it: a box dragged away left its
 * pixels painted on the piece. Here, while the pick is taken, each named part is drawn on its own (with the named
 * parts inside it left out, since they draw themselves), and the piece once more with every named part left out:
 * only its own ground and what no part claims. Laid back together on the board they look as the piece did; a part
 * moved, stretched or deleted takes its picture with it and leaves the piece's own ground behind.
 *
 * A part is left out of the piece only when it is drawn on its own: one that reaches past the piece (its box on the
 * board is cut to the piece) or whose drawing fails stays painted where it is, as before.
 */
import { put, type Picture } from "@/features/studio/pictures/pictures";
import { snapshot, type Snapshot } from "./snapshot";

export interface OwnPictures {
  /** The piece with every part that has a picture of its own left out. */
  back: Picture;
  /** Each part's own picture, by its number in the pick (`data-flow-n`). */
  own: Map<string, Picture>;
}

/** `els[i]` is the pick's part numbered `i`. Null when nothing could be drawn on its own. */
export async function ownPictures(piece: Element, els: Element[], name: string): Promise<OwnPictures | null> {
  const r = piece.getBoundingClientRect();
  /* Only parts wholly inside the piece: their box on the board is their whole picture. */
  const mine = els.map((e, i) => ({ e, n: String(i) })).filter(({ e }) => {
    const b = e.getBoundingClientRect();
    return getComputedStyle(e).visibility !== "hidden" && b.left >= r.left - 0.5 && b.top >= r.top - 0.5 && b.right <= r.right + 0.5 && b.bottom <= r.bottom + 0.5 && b.width >= 1 && b.height >= 1;
  });
  /*
   * A part that reaches past the part it sits in (an emoji wider than its key) is not held by it on the board, so a
   * drag of the outer one would leave it behind: it stays drawn in the outer one's picture instead. Parts come in
   * page order, so the outer one is settled first.
   */
  const kept: { e: Element; n: string }[] = [];
  const within = (a: DOMRect, b: DOMRect) => a.left >= b.left - 1 && a.top >= b.top - 1 && a.right <= b.right + 1 && a.bottom <= b.bottom + 1;
  for (const m of mine) {
    let up: Element | null = null;
    for (let p = m.e.parentElement; p && p !== piece; p = p.parentElement) if (kept.some((k) => k.e === p)) { up = p; break; }
    if (up && !within(m.e.getBoundingClientRect(), up.getBoundingClientRect())) continue;
    kept.push(m);
  }
  mine.splice(0, mine.length, ...kept);
  if (!mine.length) return null;
  const had = mine.map(({ e }) => {
    const st = (e as HTMLElement).style;
    return st ? { st, v: st.getPropertyValue("visibility"), p: st.getPropertyPriority("visibility") } : null;
  });
  const hide = (i: number, v: "hidden" | "visible") => had[i]?.st.setProperty("visibility", v, "important");
  /*
   * Every snapshot copies the live part as it stands before its first wait, so the parts are hidden and shown
   * between calls and put back before anything waits: the live page never draws them hidden.
   */
  const shots: Promise<Snapshot>[] = [];
  let back: Promise<Snapshot>;
  try {
    mine.forEach((_, i) => hide(i, "hidden"));
    back = snapshot(piece);
    for (let i = 0; i < mine.length; i++) {
      hide(i, "visible");
      shots.push(snapshot(mine[i]!.e, { ground: false }));
      hide(i, "hidden");
    }
  } finally {
    had.forEach((h) => { if (!h) return; if (h.v) h.st.setProperty("visibility", h.v, h.p); else h.st.removeProperty("visibility"); });
  }
  try {
    const [b, ...each] = await Promise.all([back!, ...shots]);
    const own = new Map<string, Picture>();
    const pics = await Promise.all(each.map((s, i) => put(s.blob, { alt: name, name: `${name} · part ${mine[i]!.n}` })));
    pics.forEach((p, i) => own.set(mine[i]!.n, { ...p, seeThrough: true } as Picture));
    const backPic = { ...(await put(b!.blob, { alt: name, name })), seeThrough: true } as Picture;
    console.info(`[dragimg] "${name}": ${own.size} of ${els.length} parts carry their own picture.`);
    return { back: backPic, own };
  } catch (e) {
    console.info(`[dragimg] "${name}": its parts could not be drawn on their own (${e instanceof Error ? e.message : String(e)}); it stays one picture.`);
    return null;
  }
}
