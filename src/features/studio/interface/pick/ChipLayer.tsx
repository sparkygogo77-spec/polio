"use client";
/**
 * 🎯 CROSSCHIP (J, 11 Dec 2026 19:15: "lets make right click delete images and chips well call all of the inputs available
 * beside text in the terminal line, left click should open it over the workspace and allow me to draw"; 20:11: "hovering it as
 * a preview chip should highlight where it exists in the builder"; 22:40: "mini document preview chips in the prompt line that
 * on hover shows the entire document over the workspace, clicking it left click would keep it open for editing").
 *
 * One layer for every chip in a prompt box or a note, wherever it is:
 *   hover       a Builder part: its picture over the chip (drag its corner: the size is kept) and the part lit up where it is;
 *               a dropped document: the whole of it over the workspace
 *   left click  a part or a picture opens in the picture editor over the workspace; a document stays open to edit
 *   right click opens the chip's looks, with "Take it out" next to the chip; a second right click on the chip takes it out
 *               (🏷 CHIPSNEXT, 12 Dec: J's 11 Dec "right click delete" stays, one press on)
 *
 * A prompt box draws its chips under see-through letters that take no pointer, so a chip is found by its place.
 */
import * as React from "react";
import { shownInterval } from "@/core/lib/atRest";
import { createPortal } from "react-dom";
import { useMarkup } from "@/features/markup/store";
import { openChip, openPastePic, usePastePic } from "@/features/studio/pastepic/store";
import { CHIP_OUT } from "@/features/agents/coordpanel/PicChip";
import { DocOver, useDocOver } from "@/features/agents/coordpanel/files/DocOver";
import { chipMeta, useChips, wantPicture } from "./chipStore";
import { dropChip } from "./dropChip";
import { findPart } from "./partPicture";
import { usePick } from "./PickMode";
import { ChipMenu, useChipMenu } from "@/features/agents/panel/chips/ChipMenu";
import { CHIP_KINDS } from "@/features/agents/panel/chips/look";

const BOX = "textarea[data-void-text-input]";
const CHIP = "[data-void-inline]";
const LIT = "#9fe3ff";
const SIZE_KEY = "polio.uichip.width";

interface Hit { raw: string; kind: string; el: HTMLElement; box: HTMLTextAreaElement | null }

/** The chip at a point: under a prompt box's letters, or one drawn in a note. */
function chipAt(x: number, y: number, target: EventTarget | null): Hit | null {
  const t = target instanceof Element ? target : null;
  if (!t) return null;
  const box = t.closest<HTMLTextAreaElement>(BOX);
  const at = (el: HTMLElement) => [...el.getClientRects()].some((r) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom);
  const el = box ? [...(box.parentElement?.querySelectorAll<HTMLElement>(CHIP) ?? [])].find((e) => getComputedStyle(e).visibility !== "hidden" && at(e)) : t.closest<HTMLElement>(CHIP);
  if (!el) return null;
  return { raw: el.dataset.chipRaw ?? "", kind: el.dataset.voidInline ?? "", el, box: box ?? null };
}

/** The picture a chip's face shows (a pasted picture is drawn as its face's background). */
const faceOf = (el: HTMLElement): string => /url\("([^"]+)"\)/.exec(el.querySelector<HTMLElement>(":scope > span")?.style.backgroundImage ?? "")?.[1] ?? "";
/** A picture that is not a part of the prompt yet, opened as a paste is: Done puts it at the caret. False when it could not be read. */
const openCopy = async (src: string): Promise<boolean> => {
  if (!src) return false;
  try {
    const r = await fetch(src);
    if (!r.ok) return false;
    return await openPastePic(await r.blob(), "from the prompt");
  } catch { return false; }
};
/** Pasted pictures being opened: a second press on one meanwhile does not open it twice. */
const opening = new Set<string>();
/** A pasted picture's chip opens in the editor, and leaves the prompt only once it is open there. */
const openPic = async (hit: Hit) => {
  const src = faceOf(hit.el);
  if (!src || opening.has(hit.raw)) return;
  opening.add(hit.raw);
  try { if (await openCopy(src)) dropChip(hit.raw, hit.box); } finally { opening.delete(hit.raw); }
};

export function ChipLayer() {
  const [on, setOn] = React.useState<{ raw: string; at: DOMRect } | null>(null);
  const card = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    let leave = 0, raf = 0, last: PointerEvent | null = null, waitDoc = 0;
    const idle = () => usePick.getState().on || (useMarkup.getState().on && useMarkup.getState().mode === "builder");
    const gone = () => { window.clearTimeout(leave); leave = window.setTimeout(() => setOn(null), 180); };
    const look = () => {
      raf = 0;
      const e = last;
      if (!e) return;
      if (idle()) { setOn(null); return; }
      if (card.current && e.target instanceof Node && card.current.contains(e.target)) { window.clearTimeout(leave); return; }
      const hit = chipAt(e.clientX, e.clientY, e.target);
      if (hit?.kind === "ui" && chipMeta(hit.raw) && usePastePic.getState().chip !== hit.raw) {
        window.clearTimeout(leave);
        wantPicture(hit.raw);
        const at = hit.el.getClientRects()[0] ?? hit.el.getBoundingClientRect();
        setOn((was) => (was?.raw === hit.raw ? was : { raw: hit.raw, at }));
      } else gone();
      const doc = useDocOver.getState();
      window.clearTimeout(waitDoc);
      if (hit?.kind === "files") { if (!doc.pinned && doc.token !== hit.raw) useDocOver.setState({ token: hit.raw }); }
      else if (doc.token && !doc.pinned) waitDoc = window.setTimeout(() => { if (!useDocOver.getState().pinned) useDocOver.setState({ token: null }); }, 180);
    };
    const move = (e: PointerEvent) => { last = e; raf ||= requestAnimationFrame(look); };

    /* A left press on a chip opens it; the caret stays where it was. */
    const mine = (h: Hit | null): h is Hit => !!h && (h.kind === "ui" ? !!chipMeta(h.raw) : h.kind === "files" || (h.kind === "pic" && !!h.box && !!faceOf(h.el)));
    let pressed: Hit | null = null;
    const down = (e: PointerEvent) => {
      pressed = null;
      if (e.button !== 0 || idle() || e.shiftKey || e.ctrlKey || e.metaKey) return;
      const hit = chipAt(e.clientX, e.clientY, e.target);
      if (!mine(hit)) return;
      pressed = hit;
      e.preventDefault(); e.stopPropagation();
    };
    /* The caret is put by the mouse press, not the pointer's. */
    const mouse = (e: MouseEvent) => { if (pressed) { e.preventDefault(); e.stopPropagation(); } };
    const click = (e: MouseEvent) => {
      const hit = pressed;
      pressed = null;
      if (!hit) return;
      e.preventDefault(); e.stopPropagation();
      setOn(null);
      if (hit.kind === "files") { useDocOver.setState({ token: hit.raw, pinned: true }); return; }
      if (hit.kind === "pic") { void openPic(hit); return; }
      /* In the prompt, the chip itself is edited; in a note that has gone, a copy of its picture is. */
      const inPrompt = hit.box ?? [...document.querySelectorAll<HTMLTextAreaElement>(BOX)].find((b) => b.value.includes(hit.raw));
      const url = useChips.getState().urls[hit.raw] ?? "";
      if (inPrompt) void openChip(hit.raw); else void openCopy(url);
    };
    const menu = (e: MouseEvent) => {
      if (idle()) return;
      const hit = chipAt(e.clientX, e.clientY, e.target);
      const line = e.target instanceof Element ? e.target.closest<HTMLElement>("[data-void-line-pics] [data-void-picture]") : null;
      if (line) { e.preventDefault(); e.stopPropagation(); line.click(); return; }
      /* Every chip there is: in a box (found by its place), a note, a sent message, a round's answer, a picture row. */
      const drawn = hit?.el.querySelector<HTMLElement>("[data-chip-kind]") ?? (e.target instanceof Element ? e.target.closest<HTMLElement>("[data-chip-kind]") : null);
      const kind = CHIP_KINDS.find((k) => k === drawn?.dataset.chipKind);
      if (!drawn || !kind || drawn.closest("[data-chip-menu]")) return;
      e.preventDefault(); e.stopPropagation();
      setOn(null);
      if (useDocOver.getState().token && !useDocOver.getState().pinned) useDocOver.setState({ token: null });
      const noted = drawn.closest("[data-pic-chip-out]"), row = drawn.closest("[data-prompt-pic]")?.querySelector<HTMLElement>("[data-void-picture]");
      const out = noted ? () => void noted.dispatchEvent(new Event(CHIP_OUT))
        : row ? () => row.click()
        : hit?.box && hit.raw ? () => { if (useDocOver.getState().token === hit.raw) useDocOver.setState({ token: null, pinned: false }); dropChip(hit.raw, hit.box); }
        : null;
      const was = useChipMenu.getState().menu;
      if (was?.el === drawn && was.out) { was.out(); useChipMenu.setState({ menu: null }); return; }
      useChipMenu.setState({ menu: { el: drawn, kind, word: drawn.querySelector("b")?.textContent?.trim() ?? "", ink: drawn.style.getPropertyValue("--c"), x: e.clientX, y: e.clientY, out } });
    };
    const away = () => setOn(null);
    window.addEventListener("pointermove", move, { passive: true, capture: true });
    window.addEventListener("pointerdown", down, true);
    window.addEventListener("mousedown", mouse, true);
    window.addEventListener("click", click, true);
    window.addEventListener("contextmenu", menu, true);
    window.addEventListener("keydown", away, true);
    return () => {
      cancelAnimationFrame(raf); window.clearTimeout(leave); window.clearTimeout(waitDoc);
      window.removeEventListener("pointermove", move, true);
      window.removeEventListener("pointerdown", down, true);
      window.removeEventListener("mousedown", mouse, true);
      window.removeEventListener("click", click, true);
      window.removeEventListener("contextmenu", menu, true);
      window.removeEventListener("keydown", away, true);
    };
  }, []);

  if (typeof document === "undefined") return null;
  return (
    <>
      {on ? createPortal(<ChipCard key={on.raw} token={on.raw} at={on.at} hold={card} />, document.body) : null}
      <DocOver />
      <ChipMenu />
    </>
  );
}

const readWidth = () => { try { const n = Number(localStorage.getItem(SIZE_KEY)); return n >= 120 ? n : 340; } catch { return 340; } };

/** The chip's picture over the chip, and the part itself lit up in the Builder. */
function ChipCard({ token, at, hold }: { token: string; at: DOMRect; hold: React.RefObject<HTMLDivElement | null> }) {
  const meta = useChips((s) => s.metas[token]);
  const url = useChips((s) => s.urls[token]);
  const failed = useChips((s) => s.failed[token]);
  const [want, setWant] = React.useState(readWidth);
  const [there, setThere] = React.useState<DOMRect | null>(null);
  const grab = React.useRef<{ x: number; y: number; w: number } | null>(null);

  React.useEffect(() => {
    if (!meta) return;
    const read = () => {
      const r = findPart(meta.path)?.getBoundingClientRect();
      if (!r) { setThere(null); return; }
      const b = meta.area ? new DOMRect(r.left + meta.area.x, r.top + meta.area.y, meta.area.w, meta.area.h) : r;
      setThere((was) => (was && was.left === b.left && was.top === b.top && was.width === b.width && was.height === b.height ? was : b));
    };
    read();
    const t = shownInterval(read, 200);
    return () => window.clearInterval(t);
  }, [meta]);
  if (!meta) return null;

  const ratio = meta.h / Math.max(1, meta.w);
  const room = Math.max(80, at.top - 40);
  /* As wide as J left it, never past twice the part's own size (that is all the pixels there are) or the room over the line. */
  const w = Math.round(Math.max(48, Math.min(want, meta.w * 2, window.innerWidth - 24, room / Math.max(0.01, ratio))));
  const h = Math.max(12, Math.round(w * ratio));
  const left = Math.max(8, Math.min(window.innerWidth - Math.max(w, 160) - 12, at.left));
  const seen = there && there.right > 0 && there.bottom > 0 && there.left < window.innerWidth && there.top < window.innerHeight;
  return (
    <>
      {seen ? <div data-uichip-there={meta.name} aria-hidden className="pointer-events-none fixed" style={{ zIndex: 96, left: there.left - 3, top: there.top - 3, width: there.width + 6, height: there.height + 6, boxSizing: "border-box", borderRadius: 6, border: `3px solid ${LIT}`, background: "rgba(159,227,255,.14)", boxShadow: `0 0 0 2px #04121c, 0 0 18px 4px ${LIT}` }} /> : null}
      <div ref={hold} data-uichip-card={token} className="fixed" style={{ zIndex: 97, left, top: Math.max(4, at.top - h - 26), minWidth: 160, borderRadius: 8, overflow: "hidden", background: "#0a0813", border: `1px solid ${LIT}`, boxShadow: "0 10px 30px rgba(0,0,0,.6)" }}>
        <div style={{ position: "relative", width: w, height: h, margin: "0 auto" }}>
          {url
            ? <img data-uichip-picture="" src={url} alt={meta.name} draggable={false} style={{ display: "block", width: "100%", height: "100%" }} />
            : <span style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", fontSize: 11, color: "#d9d0ee" }}>{failed ? "No picture" : "…"}</span>}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6, height: 20, padding: "0 6px", fontSize: 10.5, fontWeight: 700, color: "#f6f1ff", whiteSpace: "nowrap" }} title={[meta.where, meta.moved].filter(Boolean).join("\n")}>
          <span style={{ maxWidth: Math.max(130, w) - 24, overflow: "hidden", textOverflow: "ellipsis" }}>{meta.name}{seen ? "" : " · not on screen"}</span>
        </div>
        <span data-uichip-size="" role="presentation" title="Drag to size the preview (kept)"
          onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); grab.current = { x: e.clientX, y: e.clientY, w }; }}
          onPointerMove={(e) => { const g = grab.current; if (g) setWant(Math.max(120, g.w + (e.clientX - g.x) + (g.y - e.clientY))); }}
          onPointerUp={() => { grab.current = null; try { localStorage.setItem(SIZE_KEY, String(want)); } catch { /* this visit only */ } }}
          style={{ position: "absolute", right: 0, top: 0, width: 16, height: 16, cursor: "nesw-resize", background: `linear-gradient(45deg, transparent 50%, ${LIT} 50%)` }} />
      </div>
    </>
  );
}

/** The chip in the line itself: the part's own picture, then its name. */
export function ChipFace({ token, name, n }: { token: string; name: string; n: number }) {
  const url = useChips((s) => s.urls[token]);
  React.useEffect(() => wantPicture(token), [token]);
  return (
    <>
      {url ? <img data-uichip-thumb="" src={url} alt="" draggable={false} /> : null}
      <span>{name || `part ${n}`}</span>
    </>
  );
}
