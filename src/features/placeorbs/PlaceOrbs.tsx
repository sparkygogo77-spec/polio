"use client";
/**
 * 🔮 PLACE: the orbs, and the squares they turn into (the words and the pure half are in `orbs.ts`).
 *
 * An orb waits at the right edge for each feature J asked for with no place given. J drags it anywhere (the board, the
 * top bar, a panel); let go, it becomes a square with handles to stretch and a Send button. Send registers what is
 * under the square the way a Mark up area does, and posts one Mark up edit of kind `place` to the coordinator, so the
 * next update builds the feature there. A sent square stays as a soft outline until the coordinator gives it a place.
 */
import * as React from "react";
import { shownInterval } from "@/core/lib/atRest";
import { createPortal } from "react-dom";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { postPress } from "@/features/markup/MarkupLayer";
import { register, toPage, type Box, type Pt } from "@/features/markup/register";
import { orbsOf, placeEdit, placeWords, sizeWords, squareAt, stretch, usePlaced, type Grip, type Orb, type Placed } from "./orbs";

const HUE = "#b78bff";
const GLOW = "0 0 14px rgba(183,139,255,.85), 0 0 3px rgba(255,255,255,.9) inset";
const GRIPS: Grip[] = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];
const ringOf = (b: Box): Pt[] => [[b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.h], [b.x, b.y + b.h], [b.x, b.y]];
const view = () => ({ w: window.innerWidth, h: window.innerHeight });

/** The coordinator's unplaced features, read from the Helper every minute and when the Builder comes back into view. */
/** Null until the Helper has answered once (so a Helper that is off never clears J's squares). */
function useOrbs(): Orb[] | null {
  const [orbs, setOrbs] = React.useState<Orb[] | null>(null);
  React.useEffect(() => {
    let live = true;
    const read = async () => {
      try {
        const r = await fetch(`${HELPER_ORIGIN}/lanes/marks`, { cache: "no-store" });
        const j = (await r.json().catch(() => null)) as { groups?: unknown[] } | null;
        if (live && r.ok && j) setOrbs(orbsOf(j.groups));
      } catch { /* no Helper here: no orbs */ }
    };
    void read();
    const t = shownInterval(read, 60_000);
    const back = () => { if (document.visibilityState === "visible") void read(); };
    document.addEventListener("visibilitychange", back);
    return () => { live = false; window.clearInterval(t); document.removeEventListener("visibilitychange", back); };
  }, []);
  return orbs;
}

/** Follow the pointer from a press until it is let go. */
function follow(e: React.PointerEvent, move: (dx: number, dy: number, ev: PointerEvent) => void, done: (ev: PointerEvent, moved: boolean) => void) {
  e.preventDefault(); e.stopPropagation();
  const x0 = e.clientX, y0 = e.clientY;
  let moved = false;
  const mv = (ev: PointerEvent) => { const dx = ev.clientX - x0, dy = ev.clientY - y0; if (Math.hypot(dx, dy) > 4) moved = true; move(dx, dy, ev); };
  const up = (ev: PointerEvent) => {
    window.removeEventListener("pointermove", mv, true); window.removeEventListener("pointerup", up, true); window.removeEventListener("pointercancel", up, true);
    done(ev, moved);
  };
  window.addEventListener("pointermove", mv, true); window.addEventListener("pointerup", up, true); window.addEventListener("pointercancel", up, true);
}

export function PlaceOrbs() {
  const read = useOrbs();
  const orbs = read ?? [];
  const placed = usePlaced((s) => s.placed);
  const [mounted, setMounted] = React.useState(false);
  const [carry, setCarry] = React.useState<{ orb: Orb; x: number; y: number } | null>(null);
  const root = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => setMounted(true), []);
  /* A square whose feature the coordinator has since placed (or finished) goes; one being stretched stays. */
  const ids = read ? read.map((o) => o.id).join(",") : null;
  React.useEffect(() => { if (ids !== null) usePlaced.getState().keepOnly(ids ? ids.split(",") : []); }, [ids]);
  if (!mounted) return null;

  const waiting = orbs.filter((o) => !placed.some((p) => p.id === o.id));
  const grab = (orb: Orb) => (e: React.PointerEvent) =>
    follow(e, (_dx, _dy, ev) => setCarry({ orb, x: ev.clientX, y: ev.clientY }), (ev, moved) => {
      setCarry(null);
      if (moved) usePlaced.getState().put({ id: orb.id, title: orb.title, box: squareAt(ev.clientX, ev.clientY, view()) });
    });

  return createPortal(
    <div ref={root} data-place-orbs="" className="pointer-events-none fixed inset-0" style={{ zIndex: 85 }}>
      {!!waiting.length && (
        <div data-place-orb-shelf="" className="absolute flex flex-col items-center gap-3" style={{ right: 10, top: "34%" }}>
          {waiting.map((o) => (
            <button key={o.id} type="button" data-place-orb={o.id} aria-label={`${o.title}: drag it where it goes`} title={`${o.title}: drag it where it goes`}
              onPointerDown={grab(o)} className="group pointer-events-auto relative rounded-full"
              style={{ width: 30, height: 30, cursor: "grab", touchAction: "none", opacity: carry?.orb.id === o.id ? 0.25 : 1, background: `radial-gradient(circle at 35% 30%, #fff, ${HUE} 45%, #4b2a8a)`, boxShadow: GLOW }}>
              <span className="pointer-events-none absolute right-9 top-1/2 hidden -translate-y-1/2 whitespace-nowrap rounded px-2 py-1 text-[11px] text-white group-hover:block" style={{ background: "rgba(20,12,36,.92)" }}>{o.title}</span>
            </button>
          ))}
        </div>
      )}
      {carry && <div data-place-carry="" className="absolute rounded-full" style={{ left: carry.x - 15, top: carry.y - 15, width: 30, height: 30, background: `radial-gradient(circle at 35% 30%, #fff, ${HUE} 45%, #4b2a8a)`, boxShadow: GLOW }} />}
      {placed.map((p) => <Square key={p.id} p={p} root={root} />)}
    </div>,
    document.body,
  );
}

function Square({ p, root }: { p: Placed; root: React.RefObject<HTMLDivElement | null> }) {
  const [said, setSaid] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const put = (box: Box) => usePlaced.getState().put({ ...p, box });
  const moveBy = (e: React.PointerEvent) => { if (p.sent) return; const b0 = p.box; follow(e, (dx, dy) => put({ ...b0, x: Math.round(b0.x + dx), y: Math.round(b0.y + dy) }), () => {}); };
  const gripBy = (g: Grip) => (e: React.PointerEvent) => { const b0 = p.box; follow(e, (dx, dy) => put(stretch(b0, g, dx, dy)), () => {}); };

  const send = async () => {
    if (busy) return;
    setBusy(true); setSaid("Saving…");
    /* What is under the square, as a Mark up area registers it, with the orbs and squares out of the way. */
    const el = root.current;
    if (el) el.style.visibility = "hidden";
    let targets: Record<string, unknown>[] = [];
    try {
      const r = register(ringOf(p.box), "circle");
      targets = [...r.elements.map((x) => ({ ...x, how: "in-area" })), ...r.near];
    } finally { if (el) el.style.visibility = ""; }
    const edit = placeEdit({ id: p.id, title: p.title }, p.box, targets, toPage(p.box));
    const words = placeWords(p.title, p.box);
    const r = await postPress({ kind: "markup", format: 3, target: "coordinator", summary: words, order: [1], edits: [edit], picture: null, missing: [], view: view() });
    setBusy(false);
    if (r) { setSaid(r); return; }
    usePlaced.getState().put({ ...p, sent: new Date().toISOString() });
    setSaid("");
  };

  const b = p.box;
  if (p.sent) {
    return (
      <div data-place-square={p.id} data-place-sent="" className="absolute rounded-md" style={{ left: b.x, top: b.y, width: b.w, height: b.h, border: `1.5px dashed ${HUE}`, background: "rgba(183,139,255,.06)" }}>
        <div className="absolute left-1 top-1 flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-white" style={{ background: "rgba(20,12,36,.8)" }}>
          <span>{p.title}: sent, builds here on the next update</span>
          <button type="button" data-place-clear="" aria-label="Take it back to an orb" className="pointer-events-auto px-1 text-white/70 hover:text-white" onClick={() => usePlaced.getState().drop(p.id)}>×</button>
        </div>
      </div>
    );
  }
  return (
    <div data-place-square={p.id} className="pointer-events-auto absolute rounded-md" onPointerDown={moveBy}
      style={{ left: b.x, top: b.y, width: b.w, height: b.h, border: `2px solid ${HUE}`, background: "rgba(183,139,255,.14)", boxShadow: GLOW, cursor: "move", touchAction: "none" }}>
      <div className="absolute left-1 top-1 right-1 flex flex-wrap items-center gap-1 text-[11px] text-white">
        <span className="rounded px-1.5 py-0.5" style={{ background: "rgba(20,12,36,.85)" }}>{p.title} · {sizeWords(b)}</span>
      </div>
      <div className="absolute bottom-1 left-1 right-1 flex flex-wrap items-center gap-1" onPointerDown={(e) => e.stopPropagation()}>
        <button type="button" data-place-send="" disabled={busy} onClick={send} className="rounded px-2 py-0.5 text-[11px] font-medium text-white" style={{ background: HUE, color: "#1a0f2e" }}>Send</button>
        <button type="button" data-place-back="" aria-label="Back to an orb" onClick={() => usePlaced.getState().drop(p.id)} className="rounded px-1.5 py-0.5 text-[11px] text-white" style={{ background: "rgba(20,12,36,.85)" }}>×</button>
        {said && <span data-place-said="" className="rounded px-1.5 py-0.5 text-[11px] text-white" style={{ background: "rgba(20,12,36,.85)" }}>{said}</span>}
      </div>
      {GRIPS.map((g) => (
        <span key={g} data-place-grip={g} onPointerDown={gripBy(g)} className="absolute rounded-sm bg-white"
          style={{ width: 10, height: 10, boxShadow: `0 0 0 1.5px ${HUE}`, left: g.includes("w") ? -5 : g.includes("e") ? "calc(100% - 5px)" : "calc(50% - 5px)", top: g.includes("n") ? -5 : g.includes("s") ? "calc(100% - 5px)" : "calc(50% - 5px)", cursor: `${g}-resize` }} />
      ))}
    </div>
  );
}
