"use client";
import * as React from "react";
import { DIM, EDGE, INK, Key, Row, SANS, Slide } from "@/features/samples/ui";
import { SETTINGS, Stage, type Readout, type Settings } from "./stage";
import type { Power } from "./rig";

const KEEP = "polio.doom.v1", GREEN = "#5dff8f", GOLD = "#ffd84d";
const POWERS: { id: Power; name: string; what: string }[] = [
  { id: "gauntlet", name: "Gauntlet beam", what: "Hold: one hand, one beam." }, { id: "twin", name: "Twin beam", what: "Hold: both hands, two beams that meet and run on as one." },
  { id: "sphere", name: "Sphere", what: "Hold to gather it over his head, let go to throw it." }, { id: "nova", name: "Burst", what: "Hold to draw it in, let go and it goes off all round him." },
];
const read = (): Settings => { try { return { ...SETTINGS, ...(JSON.parse(localStorage.getItem(KEEP) ?? "{}") as Partial<Settings>) }; } catch { return { ...SETTINGS }; } };
const box: React.CSSProperties = { border: `1px solid ${EDGE}`, borderRadius: 12, padding: 12, background: "rgba(8,10,26,.55)", minWidth: 0, display: "grid", gap: 10, alignContent: "start" };
const head: React.CSSProperties = { margin: 0, font: `800 13px ${SANS}`, color: GREEN };

function Well({ name, value, set }: { name: string; value: string; set: (v: string) => void }) {
  return <label style={{ display: "flex", gap: 8, alignItems: "center", font: `600 12.5px ${SANS}`, cursor: "pointer" }}><span style={{ position: "relative", width: 30, height: 24, borderRadius: 6, background: value, border: `1px solid ${EDGE}` }}><input data-doom-colour={name} type="color" aria-label={name} value={value} onChange={(e) => set(e.target.value)} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0, cursor: "pointer" }} /></span>{name}</label>;
}

/** The Iron Monarch, live: move him, watch the cape, fire. */
export function DoomStage() {
  const view = React.useRef<HTMLDivElement>(null), stage = React.useRef<Stage | null>(null), out = React.useRef<HTMLDivElement>(null);
  const [s, setS] = React.useState<Settings>(read), [power, setPower] = React.useState<Power>("gauntlet"), [state, setState] = React.useState<"loading" | "ready" | "bad">("loading"), [run, setRun] = React.useState(false), first = React.useRef(s);
  React.useEffect(() => {
    let g: Stage; try { g = new Stage(view.current!); } catch { setState("bad"); return; }
    stage.current = g; g.settings = { ...first.current }; g.tint(); g.onReady = () => setState("ready"); g.onBad = () => setState("bad");
    g.onRead = (r: Readout) => { const o = out.current; if (!o) return; o.dataset.speed = r.speed.toFixed(1); o.dataset.lift = String(r.lift); o.dataset.power = String(r.power); o.dataset.hits = String(r.hits); o.dataset.air = String(r.air); o.dataset.frame = String(r.frame); o.textContent = `${r.speed.toFixed(1)} blocks a second, cape at ${r.lift}°`; };
    return () => { g.dispose(); stage.current = null; };
  }, []);
  const set = (p: Partial<Settings>) => { const n = { ...s, ...p }; setS(n); try { localStorage.setItem(KEEP, JSON.stringify(n)); } catch { /* private window */ } const g = stage.current; if (!g) return; g.settings = n; g.tint(); if ("cloth" in p || "steel" in p || "gold" in p) g.recolour(); };
  const pick = (p: Power) => { setPower(p); const g = stage.current; if (g) { g.fire(false); g.power = p; } view.current?.focus({ preventScroll: true }); };
  const back = () => view.current?.focus({ preventScroll: true });
  return (
    <div data-doom={state} style={{ color: INK, font: `500 13px ${SANS}` }}>
      <style>{`[data-doom-in]{display:grid;grid-template-columns:minmax(0,1fr) 268px;gap:14px;padding:0 18px 22px;align-items:start}[data-doom-view]{height:clamp(420px,calc(100vh - 205px),920px);outline:none;border-radius:12px;overflow:hidden;border:1px solid ${EDGE}}[data-doom-view]:focus{border-color:${GREEN}88}@container (max-width:860px){[data-doom-in]{grid-template-columns:minmax(0,1fr)}[data-doom-view]{height:440px}}`}</style>
      <div data-doom-in="">
        <div data-doom-panel="stage" style={{ minWidth: 0, display: "grid", gap: 9 }}>
          <div ref={view} data-doom-view="" tabIndex={0} aria-label="The Iron Monarch. W A S D to move, hold the left button to fire." onKeyDown={(e) => { const p = POWERS[Number(e.key) - 1]; if (p) pick(p.id); }}>{state === "bad" ? <p style={{ padding: 14 }}>This browser will not draw 3D here.</p> : null}</div>
          <Row style={{ justifyContent: "space-between" }}>
            <Row>{POWERS.map((p, i) => <Key key={p.id} data-doom-power={p.id} title={p.what} on={power === p.id} colour={GREEN} onClick={() => pick(p.id)}><span style={{ color: DIM }}>{i + 1}</span> {p.name}</Key>)}</Row>
            <div ref={out} data-doom-out="" style={{ color: DIM, fontVariantNumeric: "tabular-nums" }} />
          </Row>
          <p style={{ margin: 0, color: DIM, font: `500 12.5px/1.45 ${SANS}` }}>{POWERS.find((p) => p.id === power)!.what} Hold the left button to fire at the pointer. W A S D moves, W twice runs, Space jumps, Space twice flies (Shift comes down). Drag with the right button to look round, Ctrl and the wheel to come closer.</p>
        </div>
        <aside data-doom-panel="settings" style={box}>
          <Row><Key on={run} colour={GOLD} onClick={() => { setRun(stage.current?.toggleRun() ?? false); back(); }}>Run</Key><Key onClick={() => { stage.current?.toggleFly(); back(); }}>Fly</Key><Key data-doom-hood="" data-doom-mask="" onClick={() => { stage.current?.toggleSuit(); back(); }}>Mask</Key></Row>
          <h2 style={head}>Power</h2><Row><Well name="Energy" value={s.energy} set={(v) => set({ energy: v })} /><Well name="Middle" value={s.core} set={(v) => set({ core: v })} /></Row><Slide label="Size" value={s.size} min={40} max={220} set={(v) => set({ size: v })} />
          <h2 style={head}>Cape</h2><Row>{(["red", "green"] as const).map((c) => <Key key={c} on={s.cape === c} colour={GOLD} data-doom-cape={c} onClick={() => { stage.current?.wear(c); set({ cape: c }); back(); }}>{c === "red" ? "Red and gold" : "Green"}</Key>)}</Row><Slide label="Wind" value={s.wind} min={0} max={200} set={(v) => set({ wind: v })} /><Slide label="Weight" value={s.weight} min={30} max={220} set={(v) => set({ weight: v })} /><Slide label="Stiffness" value={s.stiff} min={0} max={100} set={(v) => set({ stiff: v })} /><Slide label="Catches air" value={s.air} min={20} max={250} set={(v) => set({ air: v })} />
          <h2 style={head}>Him</h2><Slide label="Speed" value={s.speed} min={40} max={220} set={(v) => set({ speed: v })} /><Row><Well name="Cloth" value={s.cloth} set={(v) => set({ cloth: v })} /><Well name="Steel" value={s.steel} set={(v) => set({ steel: v })} /><Well name="Gold" value={s.gold} set={(v) => set({ gold: v })} /></Row>
          <Row><Key onClick={() => set({ ...SETTINGS })}>As he came</Key></Row>
        </aside>
      </div>
    </div>
  );
}
