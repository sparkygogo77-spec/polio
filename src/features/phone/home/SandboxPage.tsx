"use client";
/**
 * 📱 PHONEBUILD: the one sandbox, walked with two thumbs: a stick on the left, the view turns under the other thumb
 * anywhere else, big keys for use, aim, jump and swap. Mark up freezes the world; what he draws goes to the coordinator
 * with the frame. A model he brings in joins the scene he is in.
 */
import * as React from "react";
import type { ModelStage } from "../../models/viewer";
import { press, usePhone } from "./data";
import { ModelList, useModels, type Model } from "./ModelsPage";
import { Page } from "./parts";
import type { Walker } from "./walk";

const CSS = `
.ph-pad{position:absolute;touch-action:none}
.ph-stick{left:18px;bottom:22px;width:132px;height:132px;border-radius:50%;background:rgba(20,12,48,.45);border:2px solid rgba(170,190,255,.45)}
.ph-stick i{position:absolute;left:50%;top:50%;width:58px;height:58px;margin:-29px;border-radius:50%;background:rgba(120,150,255,.75)}
.ph-thumbs{position:absolute;right:14px;bottom:22px;display:grid;grid-template-columns:72px 72px;gap:10px}
.ph .ph-thumbs button{width:72px;height:66px;padding:0;border-radius:20px;background:rgba(32,20,70,.72);touch-action:none;font-size:15px}
.ph .ph-thumbs button.go{background:rgba(47,85,230,.85)}
.ph-dot{position:absolute;left:50%;top:50%;width:6px;height:6px;margin:-3px;border-radius:50%;background:#fff;box-shadow:0 0 3px #000;pointer-events:none}`;
type Line = { points: [number, number][] };

/** At most 200 points a line: the PC keeps no more. */
const thin = (p: [number, number][]) => { const k = Math.ceil(p.length / 200); return k < 2 ? p : p.filter((_, i) => i % k === 0 || i === p.length - 1); };

const NO_PICTURE = "Not sent: the picture could not be made. Try again.";

/** Mark up: the frame stands still, a finger draws on it, the words and the picture go as one note. */
function MarkUp({ stage, onDone }: { stage: ModelStage; onDone: (said: string) => void }) {
  const { home } = usePhone(), lead = home?.chats.find((c) => c.lead);
  const ink = React.useRef<HTMLCanvasElement>(null), now = React.useRef<Line | null>(null);
  const [lines, setLines] = React.useState<Line[]>([]), [words, setWords] = React.useState(""), [said, setSaid] = React.useState(""), [busy, setBusy] = React.useState(false);
  /* Still on screen, and one note on its way at a time (a second tap can land before the button greys out). */
  const aliveRef = React.useRef(true), inFlightRef = React.useRef(false);
  React.useEffect(() => { aliveRef.current = true; return () => { aliveRef.current = false; }; }, []);
  const paint = React.useCallback((list: Line[]) => {
    const c = ink.current, g = c?.getContext("2d");
    if (!c || !g) return;
    const k = Math.min(2, window.devicePixelRatio || 1);
    c.width = c.clientWidth * k; c.height = c.clientHeight * k;
    g.scale(k, k); g.lineWidth = 5; g.lineCap = g.lineJoin = "round"; g.strokeStyle = "#ff3b6b";
    for (const l of list) { g.beginPath(); l.points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }
  }, []);
  React.useEffect(() => { const ro = new ResizeObserver(() => paint(lines)); paint(lines); if (ink.current) ro.observe(ink.current); return () => ro.disconnect(); }, [lines, paint]);
  const at = (e: React.PointerEvent): [number, number] => { const r = e.currentTarget.getBoundingClientRect(); return [Math.round(e.clientX - r.left), Math.round(e.clientY - r.top)]; };
  const end = () => { const l = now.current; now.current = null; if (l && l.points.length > 1) setLines((a) => [...a, l].slice(-40)); };
  const send = async () => {
    if (inFlightRef.current) return;
    const c = ink.current;
    if (!c || !lead) { setSaid("No coordinator is working: nothing to send it to."); return; }
    inFlightRef.current = true;
    setBusy(true); setSaid("");
    try {
      const img = new Image(), flat = document.createElement("canvas");
      /* The world is drawn at its own size: the part under the ink is what he marked. */
      img.src = stage.snapshot(null);
      await img.decode().catch(() => {});
      if (!aliveRef.current) return;
      if (!(img.width > 0 && img.height > 0)) { setSaid(NO_PICTURE); return; }
      const host = stage.renderer.domElement, kx = img.width / Math.max(1, host.clientWidth), ky = img.height / Math.max(1, host.clientHeight);
      const k = Math.min(1, 1400 / Math.max(c.clientWidth * kx, c.clientHeight * ky, 1));
      flat.width = Math.round(c.clientWidth * kx * k); flat.height = Math.round(c.clientHeight * ky * k);
      const g = flat.getContext("2d");
      if (!g) { setSaid(NO_PICTURE); return; }
      g.drawImage(img, 0, 0, c.clientWidth * kx, c.clientHeight * ky, 0, 0, flat.width, flat.height);
      g.drawImage(c, 0, 0, flat.width, flat.height);
      const f = stage.flyState(), where = f ? ` (at ${f.pos.map((v) => v.toFixed(1)).join(", ")}, looking ${f.yaw}, ${f.pitch})` : "";
      const why = await press("/lanes/press", {
        kind: "markup", target: lead.id, note: `[phone sandbox] ${words.trim() || "Marked"}${where}`,
        view: { w: c.clientWidth, h: c.clientHeight, page: "/phone/home#sandbox" },
        picture: { mime: "image/jpeg", data: flat.toDataURL("image/jpeg", 0.85).split(",")[1] },
        strokes: lines.map((l) => ({ shape: "line", points: thin(l.points), elements: [] })),
      });
      if (!aliveRef.current) return;
      if (why) setSaid(why); else onDone(`Sent to ${lead.badge}`);
    } catch { if (aliveRef.current) setSaid(NO_PICTURE); } finally {
      inFlightRef.current = false;
      if (aliveRef.current) setBusy(false);
    }
  };
  return (
    <div data-ph-markup={lines.length} style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column" }}>
      <canvas ref={ink} style={{ flex: "1 1 0", minHeight: 0, width: "100%", touchAction: "none" }}
        onPointerDown={(e) => { if (now.current) return; try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* gone already */ } now.current = { points: [at(e)] }; }}
        onPointerMove={(e) => { if (now.current) { now.current.points.push(at(e)); paint([...lines, now.current]); } }} onPointerUp={end} onPointerCancel={end} />
      <div className="ph-said" role="status">{said}</div>
      <div className="ph-foot" style={{ background: "rgba(8,5,20,.9)" }}>
        <button type="button" data-ph-undo="" aria-label="Undo" disabled={!lines.length} onClick={() => setLines((a) => a.slice(0, -1))}>↶</button>
        <input type="text" value={words} onChange={(e) => setWords(e.target.value)} aria-label="Words for this mark" placeholder="What should change?" />
        <button type="button" className="go" data-ph-marksend="" disabled={busy || !lines.length} onClick={() => void send()}>Send</button>
      </div>
    </div>
  );
}

export function SandboxPage({ bring }: { bring: string }) {
  const host = React.useRef<HTMLDivElement>(null), walker = React.useRef<Walker | null>(null), knob = React.useRef<HTMLElement>(null);
  const [stage, setStage] = React.useState<ModelStage | null>(null), [said, setSaid] = React.useState("Building the world…"), [held, setHeld] = React.useState("");
  const [mode, setMode] = React.useState<"walk" | "mark" | "pick">("walk");
  const guests = React.useRef<{ id: string; name: string; url: string; floor: boolean; y: number }[]>([]);
  const { list } = useModels(), brought = React.useRef("");

  React.useEffect(() => {
    let gone = false, s: ModelStage | null = null, heldTimer = 0;
    void Promise.all([import("../../models/viewer"), import("./light"), import("./walk")]).then(async ([{ ModelStage }, { lighten }, { Walker }]) => {
      if (gone || !host.current) return;
      s = new ModelStage(host.current, { floating: true });
      lighten(s);
      try {
        await s.load("/models/gun1911b_D.glb", "gun1911b_D");
        if (gone) return;
        await s.setWorld({ envUrl: "", water: false, anchor: [0, 0, 0], floor: true, person: [2.6, 0, -1.4], look: "_root" });
      } catch { if (!gone) setSaid("The sandbox did not load. Is the phone online?"); return; }
      if (gone) return;
      s.setViewAt([4, 3, 7], [0, 1, 0]);
      s.fly("walk");
      const w = (walker.current = new Walker(s));
      (window as unknown as { __phone?: ModelStage }).__phone = s;
      setStage(s); setSaid("");
      heldTimer = window.setTimeout(() => { if (!gone) setHeld(w.held()); }, 600);
    });
    return () => { gone = true; window.clearTimeout(heldTimer); walker.current?.letGo(); walker.current = null; if (s?.flyer?.on) s.land(true); s?.dispose(); };
  }, []);
  /* "Sent to…" goes after a while. */
  const saidTimer = React.useRef(0);
  React.useEffect(() => () => window.clearTimeout(saidTimer.current), []);
  React.useEffect(() => { if (!stage) return; stage.paused = mode === "mark"; walker.current?.letGo(); stage.dirty = true; }, [mode, stage]);

  const join = React.useCallback(async (m: Model) => {
    if (!stage) return;
    setMode("walk"); setSaid(`Bringing in ${m.name}…`);
    const was = guests.current;
    guests.current = [...was, { id: `phone-${Date.now().toString(36)}`, name: m.name, url: m.url, floor: true, y: 0 }].slice(-6);
    const bad = await stage.setGuests(guests.current).catch(() => ["x"]);
    if (bad.length) guests.current = was;
    setSaid(bad.length ? `${m.name} did not load` : "");
    walker.current?.wake();
  }, [stage]);
  /* From a model's page: it joins once, when the world stands and the list names it. */
  React.useEffect(() => {
    const m = bring ? list.find((x) => x.id === bring) : undefined;
    if (stage && m && brought.current !== bring) { brought.current = bring; void join(m); }
  }, [bring, list, stage, join]);

  const last = React.useRef<{ id: number; x: number; y: number } | null>(null), stickId = React.useRef<number | null>(null);
  const push = (e: React.PointerEvent | null) => {
    const el = knob.current;
    if (!el) return;
    if (!e) { el.style.transform = ""; walker.current?.stick(0, 0); return; }
    const r = el.parentElement!.getBoundingClientRect(), reach = r.width / 2;
    let x = (e.clientX - r.left - reach) / reach, y = (e.clientY - r.top - reach) / reach;
    const far = Math.hypot(x, y);
    if (far > 1) { x /= far; y /= far; }
    el.style.transform = `translate(${x * reach * 0.7}px,${y * reach * 0.7}px)`;
    walker.current?.stick(x, y);
  };
  const letStick = () => { stickId.current = null; push(null); };
  const letLook = (e: React.PointerEvent) => { if (last.current?.id === e.pointerId) last.current = null; };
  const grab = (e: React.PointerEvent) => { e.preventDefault(); try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* gone already */ } };
  const thumb = (name: string, words: string, on: (down: boolean) => void, cls = "") => (
    <button type="button" className={cls} data-ph-thumb={name} onContextMenu={(e) => e.preventDefault()} onPointerDown={(e) => { grab(e); on(true); }} onPointerUp={() => on(false)} onPointerCancel={() => on(false)}>{words}</button>
  );
  return (
    <Page name="sandbox" title={mode === "mark" ? "Draw on it" : held || "Sandbox"} right={
      <>
        <button type="button" data-ph-bring="" aria-pressed={mode === "pick"} disabled={!stage} onClick={() => setMode(mode === "pick" ? "walk" : "pick")}>＋ Model</button>
        <button type="button" data-ph-mark="" aria-pressed={mode === "mark"} disabled={!stage} onClick={() => setMode(mode === "mark" ? "walk" : "mark")}>{mode === "mark" ? "Walk" : "Mark up"}</button>
      </>
    }>
      <style>{CSS}</style>
      <div className="ph-stage" data-ph-sand={stage ? "ready" : "wait"}>
        <div ref={host} className="host" />
        {mode === "walk" ? (
          <>
            <div className="ph-pad" data-ph-look="" style={{ inset: 0 }} onPointerUp={letLook} onPointerCancel={letLook}
              onPointerDown={(e) => { grab(e); last.current ??= { id: e.pointerId, x: e.clientX, y: e.clientY }; }}
              onPointerMove={(e) => { const l = last.current; if (l?.id !== e.pointerId) return; walker.current?.look(e.clientX - l.x, e.clientY - l.y); last.current = { id: e.pointerId, x: e.clientX, y: e.clientY }; }} />
            <span className="ph-dot" />
            <div className="ph-pad ph-stick" data-ph-stick="" onPointerDown={(e) => { grab(e); stickId.current = e.pointerId; push(e); }} onPointerMove={(e) => { if (stickId.current === e.pointerId) push(e); }} onPointerUp={letStick} onPointerCancel={letStick}><i ref={knob} /></div>
            <div className="ph-thumbs">
              {thumb("swap", "Swap", (d) => { if (d) setHeld(walker.current?.swap() ?? ""); })}
              {thumb("jump", "Jump", (d) => walker.current?.key("Space", d))}
              {thumb("aim", "Aim", (d) => walker.current?.second(d))}
              {thumb("use", "Use", (d) => walker.current?.use(d), "go")}
            </div>
          </>
        ) : null}
        {mode === "mark" && stage ? <MarkUp stage={stage} onDone={(w) => { setMode("walk"); setSaid(w); window.clearTimeout(saidTimer.current); saidTimer.current = window.setTimeout(() => setSaid((x) => (x === w ? "" : x)), 4000); }} /> : null}
        {mode === "pick" ? <div style={{ position: "absolute", inset: 0, display: "flex", background: "#0e0820" }}><ModelList onPick={(m) => void join(m)} /></div> : null}
        {said ? <p data-ph-sandsaid="" style={{ position: "absolute", left: 12, top: 4, margin: 0, textShadow: "0 1px 3px #000", pointerEvents: "none" }}>{said}</p> : null}
      </div>
    </Page>
  );
}
