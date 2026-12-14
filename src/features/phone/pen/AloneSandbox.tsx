"use client";
/**
 * ✒️ PENPHONE (J, 14 Dec 2026: "or some way on my phone while also watching on my pc or seperately"): `/phone/draw`, the
 * sandbox on the phone by itself, the PC off or far away. The same pen and finger rules as with the PC (`gestures.ts`,
 * `hands.ts`), the model in its world, keys along the top (or down the side, the phone on its side). Marks wait here and
 * go to the PC's notes when he sends them.
 */
import * as React from "react";
import type { Hands as HandsType, HandState } from "./hands";
import { TOOLS, type Key } from "./gestures";
import { HandOver } from "./PhoneHand";
import { giveToPc, keepPc, keepWaiting, pcFrom, pcHere, pcNow, waiting, type WaitNote } from "./waiting";

const MODELS = [
  { name: "1911 A", url: "/models/gun1911b_A.glb" },
  { name: "1911 B", url: "/models/gun1911b_B.glb" },
  { name: "1911 C", url: "/models/gun1911b_C.glb" },
  { name: "1911 D", url: "/models/gun1911b_D.glb" },
  { name: "1911 E", url: "/models/gun1911b_E.glb" },
  { name: "1911 F", url: "/models/gun1911b_F.glb" },
  { name: "Dark lantern", url: "/models/dark_lantern.glb" },
  { name: "Village", url: "/samples/village.glb" },
];
const CSS = `
html,body{overflow:hidden;overscroll-behavior:none}
.pen-app{position:fixed;inset:0;display:grid;grid-template-rows:auto minmax(0,1fr) auto;color:#eef1ff;font:15px/1.3 system-ui,sans-serif;background:radial-gradient(120% 70% at 70% 0%,#2a1650 0%,#120a2a 45%,#05040d 100%);padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);user-select:none;-webkit-user-select:none}
.pen-bar,.pen-foot{display:flex;gap:6px;padding:6px;align-items:center;min-width:0}
.pen-bar{overflow-x:auto}
.pen-app button,.pen-app select{flex:0 0 auto;min-width:44px;height:44px;padding:0 12px;border-radius:12px;border:1px solid rgba(150,170,255,.28);background:#1d1238;color:#eef1ff;font:700 14px/1 inherit}
.pen-app .pen-key{flex:1 1 44px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;height:48px;padding:0 2px;font-size:11px}.pen-key b{font-size:17px;line-height:1}
.pen-app button[aria-pressed=true]{background:rgba(61,139,255,.34);border-color:#3d8bff}
.pen-view{position:relative;overflow:hidden;touch-action:none}
.pen-foot input{flex:1;min-width:0;height:44px;border-radius:12px;border:1px solid rgba(150,170,255,.28);background:rgba(0,0,0,.4);color:#fff;padding:0 12px;font:15px inherit;user-select:text;-webkit-user-select:text}
@media (orientation:landscape) and (max-height:520px){.pen-app{grid-template-rows:minmax(0,1fr);grid-template-columns:128px minmax(0,1fr) 160px}.pen-bar{flex-direction:column;align-items:stretch;overflow:hidden auto}.pen-app .pen-key{flex:1 1 38px;min-height:38px}.pen-foot{flex-direction:column;align-items:stretch;justify-content:flex-end}.pen-foot input{flex:0 0 44px;width:100%}}
`;
const KIND: Record<string, "d" | "m" | "u" | "c"> = { pointerdown: "d", pointermove: "m", pointerup: "u", pointercancel: "c" };

export function AloneSandbox() {
  const host = React.useRef<HTMLDivElement>(null), view = React.useRef<HTMLDivElement>(null);
  const [at, setAt] = React.useState(0);
  const [hands, setHands] = React.useState<HandsType | null>(null);
  const [state, setState] = React.useState<HandState | null>(null);
  const [said, setSaid] = React.useState("Loading the sandbox…");
  const [notes, setNotes] = React.useState<WaitNote[]>([]);
  const [pc, setPc] = React.useState<string | null>(null);

  React.useEffect(() => {
    setNotes(waiting());
    const given = pcFrom(window.location.hash) ?? pcHere(window.location);
    if (given) { keepPc(given); window.history.replaceState(null, "", window.location.pathname); }
    setPc(given ?? pcNow());
  }, []);

  React.useEffect(() => {
    let gone = false, shut = () => {};
    const m = MODELS[at]!;
    setHands(null); setState(null); setSaid("Loading the sandbox…");
    void Promise.all([import("@/features/models/viewer"), import("@/features/markup/model/session"), import("./hands")]).then(async ([{ ModelStage }, { Mark3d }, { Hands }]) => {
      if (gone || !host.current || !view.current) return;
      const stage = new ModelStage(host.current, { floating: true }), mark = new Mark3d(stage), el = view.current;
      shut = () => { mark.dispose(); stage.dispose(); };
      try { await stage.load(m.url, m.name); } catch { if (!gone) setSaid("That model did not load. Is the phone online?"); return; }
      if (gone) return;
      const world = await stage.setWorld({ envUrl: "", water: false, anchor: [0, 0, 0], floor: true, person: [2.6, 0, -1.4], look: "_root" }).then(() => true, () => false);
      if (gone) return;
      mark.setModel({ name: m.name });
      const visit = `${Date.now().toString(36)}-${at}`;
      let frame = 0, keeping = 0;
      const paint = () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; if (!gone) setState(h.state()); }); };
      const h = new Hands(stage, mark, m.name, paint);
      stage.onChange = () => mark.look();
      /* every mark is kept as it is made, so closing the page loses none */
      const keep = async () => {
        keeping = 0;
        const { sentence, whereWords } = await import("@/features/markup/model/correction");
        const mine: WaitNote[] = [];
        const old = waiting();
        for (const c of [...mark.corrections]) {
          const s = c.strokes[0], id = `${visit}-${c.n}`;
          const moment = s?.take ? `, at ${s.take.time.toFixed(2)} s` : "";
          const what = `${s?.picked ? s.picked.what : s?.parts.length ? `the ${s.parts.join(", ").replace(/[_-]+/g, " ").replace(/ mesh\b/g, "")}` : s ? whereWords(s) : sentence(c)}${moment}`;
          mine.push({ id, at: old.find((n) => n.id === id)?.at ?? new Date().toISOString(), model: m.name, what, words: c.words, picture: (await mark.thumbOf(c.n)) ?? "" });
        }
        if (gone) return;
        const list = [...waiting().filter((n) => !n.id.startsWith(`${visit}-`)), ...mine.filter((n) => !given.has(n.id))];
        if (keepWaiting(list)) setNotes(list); else setSaid("This phone is out of room for notes: send these to your PC");
      };
      const off = mark.subscribe(() => { paint(); if (!keeping) keeping = window.setTimeout(() => void keep(), 500); });
      /* caught before the view's own orbit control hears it: one finger is the hand here, never both */
      const on = (e: PointerEvent) => {
        e.preventDefault();
        e.stopPropagation();
        (document.activeElement as HTMLElement | null)?.blur?.();
        const r = stage.renderer.domElement.getBoundingClientRect();
        if (e.type === "pointerdown") try { el.setPointerCapture(e.pointerId); } catch { /* gone already */ }
        const few = e.type === "pointermove" ? (e.getCoalescedEvents?.() ?? []) : [];
        h.feed((few.length ? few : [e]).map((p) => ({ k: KIND[e.type]!, id: e.pointerId, pen: e.pointerType !== "touch", x: (p.clientX - r.left) / r.width, y: (p.clientY - r.top) / r.height, p: p.pressure, b: p.buttons, t: e.timeStamp, w: (p.width || 0) / r.width })));
      };
      const no = (e: Event) => e.preventDefault();
      for (const k of Object.keys(KIND)) el.addEventListener(k, on as EventListener, true);
      for (const k of ["contextmenu", "touchstart", "touchmove"]) el.addEventListener(k, no, { passive: false });
      const beat = window.setInterval(() => h.tick(performance.now()), 60);
      shut = () => { window.clearInterval(beat); window.clearTimeout(keeping); cancelAnimationFrame(frame); off(); for (const k of Object.keys(KIND)) el.removeEventListener(k, on as EventListener, true); for (const k of ["contextmenu", "touchstart", "touchmove"]) el.removeEventListener(k, no); h.dispose(); mark.dispose(); stage.dispose(); };
      /* for tests/penphone.mjs: where a part is on the glass */
      (window as unknown as { __penAlone?: unknown }).__penAlone = { stage, hands: h };
      setHands(h); setState(h.state()); setSaid(world ? "" : "The world did not load: the model shows alone");
    });
    return () => { gone = true; shut(); };
  }, [at]);

  const key = (k: Key, icon: string, words: string) => <button key={k} type="button" className="pen-key" data-alone-key={k} aria-pressed={TOOLS.some((t) => t.id === k) ? state?.tool === k : undefined} disabled={!hands} onClick={() => hands?.press(k)}><b>{icon}</b>{words}</button>;
  const send = () => {
    if (!pc) { setSaid("First open the pen page on your PC’s address once, then press Alone there: this phone then knows your PC."); return; }
    const ok = giveToPc(pc, waiting(), (ids) => { for (const id of ids) given.add(id); const left = waiting().filter((n) => !ids.includes(n.id)); keepWaiting(left); setNotes(left); setSaid(ids.length ? `${ids.length} on your PC` : "Your PC has no room yet: they stay here"); });
    if (!ok) setSaid("The browser blocked your PC’s page: allow pop-ups for this site, then press again.");
  };
  const line = said || state?.said || (state?.tool === "move" ? state.what : "");
  return (
    <main className="pen-app" data-alone={hands ? "ready" : "loading"}>
      <style>{CSS}</style>
      <div className="pen-bar">
        {TOOLS.map((t) => key(t.id, t.icon, t.words))}{key("undo", "↶", "Undo")}
        <select data-alone-model="" style={{ flex: "1 1 84px", minWidth: 0 }} aria-label="Model" value={at} onChange={(e) => setAt(Number(e.target.value))}>{MODELS.map((m, i) => <option key={m.url} value={i}>{m.name}</option>)}</select>
      </div>
      <div ref={view} className="pen-view">
        <div ref={host} style={{ position: "absolute", inset: 0 }} />
        {hands && state ? <HandOver hands={hands} state={state} /> : null}
      </div>
      <div className="pen-foot">
        <input data-alone-words="" maxLength={500} placeholder="Words for this note" aria-label="Words for this note" value={state?.words ?? ""} disabled={!hands} onChange={(e) => hands?.setWords(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.currentTarget.blur(); hands?.press("next"); } }} />
        {line ? <span data-alone-said="" aria-live="polite" style={{ flex: "0 1 auto", minWidth: 0, fontSize: 12.5 }}>{line}</span> : null}
        {notes.length ? <button type="button" data-alone-send={notes.length} onClick={send}>Send {notes.length} to my PC</button> : null}
      </div>
    </main>
  );
}
/** Notes the PC already has from this visit: never put back on the waiting list. */
const given = new Set<string>();
