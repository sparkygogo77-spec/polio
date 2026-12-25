"use client";
/** 💎 LIGHTLAB: the light workshop's panel (Sandbox › Light): the light on or off, what each technique costs, the split, the sun, lamps and lava, the new blocks. */
import * as React from "react";
import { viewInterval } from "@/core/lib/atRest";
import { setDay, useDay } from "../engine/day";
import { clockOf } from "../engine/daylight";
import { KIT, pixelsOf } from "./kit/kit";
import { LAMPS, galleryOf, setShow, useShow, type LampKind } from "./gallery";
import { frontLab } from "./lab";
import { TECHS, TIER_NAME, setLab, setTech, useLab, type Cost, type Tech, type Tier } from "./store";

const INK = "#f6f1ff", DIM = "#a9b6c8", GOLD = "#7fe8ff", FONT = "600 12.5px Inter, system-ui, sans-serif";
const key = (on: boolean, hue = GOLD): React.CSSProperties => ({ height: 26, padding: "0 9px", borderRadius: 7, color: "#fff", background: on ? `color-mix(in srgb, ${hue} 34%, transparent)` : "rgba(255,255,255,.08)", border: `1px solid ${on ? hue : "rgba(255,255,255,.18)"}`, font: FONT, cursor: "pointer", whiteSpace: "nowrap" });
const row: React.CSSProperties = { display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" };
const PART: Record<Tech, string> = { round: "round", lamps: "lamps", mirror: "mirror", sun: "sun", air: "air", bumps: "" };

/** A block's own picture, small. */
function Swatch({ block, take, size = 30 }: { block: string; take: string; size?: number }) {
  const ref = React.useRef<HTMLCanvasElement>(null);
  React.useEffect(() => {
    const c = ref.current, x = c?.getContext("2d"); if (!c || !x) return;
    const p = pixelsOf(block, take), im = x.createImageData(p.n, p.n); c.width = c.height = p.n;
    for (let i = 0; i < p.n * p.n; i++) { for (let k = 0; k < 3; k++) im.data[i * 4 + k] = p.colour[i * 3 + k]! * 255; im.data[i * 4 + 3] = 255; }
    x.putImageData(im, 0, 0);
  }, [block, take]);
  return <canvas ref={ref} aria-hidden style={{ width: size, height: size, imageRendering: "pixelated", borderRadius: 4, display: "block" }} />;
}

export function LightPanel() {
  const s = useLab(), show = useShow(), { hour, run } = useDay();
  const [cost, setCost] = React.useState<Cost | null>(null);
  React.useEffect(() => { const t = viewInterval(() => setCost(frontLab()?.active ? frontLab()!.cost() : null), 500); return () => window.clearInterval(t); }, []);
  const stage = () => { const l = frontLab(); return l ? galleryOf(l.st) : null; };
  const pick = (block: string | null) => { const first = !useShow.getState().block; setShow({ block }); if (block && !s.on) setLab({ on: true }); if (block) window.setTimeout(() => { if (first || block === "all") stage()?.look(); }, 250); };
  const now = KIT.find((b) => b.id === show.block), ms = (t: Tech) => (cost && PART[t] ? cost.parts[PART[t]] : undefined);
  return (
    <div data-light-panel="" style={{ padding: 12, color: INK, font: FONT, display: "grid", gap: 12, overflowY: "auto", maxHeight: "100%" }}>
      <div style={row}>
        <button type="button" data-light-on="" aria-pressed={s.on} className="tactile" title="Trace the light in this world" onClick={() => setLab({ on: !s.on })} style={{ ...key(s.on), height: 32, fontSize: 14, padding: "0 14px" }}>{s.on ? "Light on" : "Light off"}</button>
        <span data-light-cost="" data-tier={cost?.tier ?? ""} style={{ marginLeft: "auto", color: cost && cost.frame > 17.5 ? "#ffb070" : INK, fontVariantNumeric: "tabular-nums" }} title="The time from one frame to the next, and what the graphics card spends of it (16.7 ms is 60 a second)">
          {cost ? <>{cost.frame.toFixed(1)} ms · {cost.fps} a second{cost.timed ? <span style={{ color: DIM }}> · card {cost.gpu.toFixed(1)} ms</span> : null}</> : s.on ? "…" : ""}
        </span>
      </div>
      <div style={row}>
        {(["auto", "best", "half", "light"] as const).map((t) => <button key={t} type="button" data-light-tier={t} aria-pressed={s.want === t} className="tactile" onClick={() => setLab({ want: t })} style={key(s.want === t)}
          title={t === "auto" ? "Best while it holds 60 frames a second; steps down by itself when it does not" : t === "best" ? "Two rays from every dot" : t === "half" ? "One ray from one dot in four" : "The fewest rays: light all round and lamps only"}>{t === "auto" ? `Auto${cost && s.want === "auto" ? ` · ${TIER_NAME[cost.tier]}` : ""}` : TIER_NAME[t as Tier]}</button>)}
        <button type="button" data-light-split="" aria-pressed={s.split} className="tactile" onClick={() => setLab({ split: !s.split })} style={{ ...key(s.split, "#ffd166"), marginLeft: "auto" }} title="Left without, right with: drag the line in the view">Split{s.split ? ` · ${s.against === "all" ? "all" : TECHS.find((t) => t.id === s.against)!.name.toLowerCase()}` : ""}</button>
      </div>
      <div style={{ display: "grid", gap: 5 }}>
        {TECHS.map((t) => {
          const v = ms(t.id), only = s.split && s.against === t.id;
          return (
            <div key={t.id} title={t.gives} style={{ display: "grid", gridTemplateColumns: "1fr 92px 46px 30px", alignItems: "center", gap: 8 }}>
              <label style={{ display: "flex", gap: 8, alignItems: "center", cursor: "pointer" }}><input type="checkbox" data-light-tech={t.id} checked={s.tech[t.id]} onChange={(e) => setTech(t.id, e.target.checked)} style={{ accentColor: GOLD }} />{t.name}</label>
              <span aria-hidden style={{ height: 5, borderRadius: 3, background: "rgba(255,255,255,.1)", overflow: "hidden" }}><span style={{ display: "block", height: "100%", width: `${Math.min(100, ((v ?? 0) / 8) * 100)}%`, background: GOLD }} /></span>
              <span data-light-ms={t.id} style={{ textAlign: "right", color: DIM, fontVariantNumeric: "tabular-nums" }}>{v !== undefined ? `${v.toFixed(1)} ms` : ""}</span>
              <button type="button" data-light-against={t.id} aria-pressed={only} className="tactile" aria-label={`Split the view: left without ${t.name.toLowerCase()}`} title={`Split the view: left without ${t.name.toLowerCase()}`} onClick={() => setLab(only ? { against: "all" } : { split: true, against: t.id })} style={{ ...key(only, "#ffd166"), height: 22, padding: 0 }}>◐</button>
            </div>
          );
        })}
      </div>
      <div style={{ display: "grid", gap: 6 }}>
        <label style={{ display: "flex", gap: 8, alignItems: "center" }}><span style={{ width: 54 }}>Sun</span><input type="range" data-light-hour="" aria-label="Time of day" min={0} max={23.95} step={0.05} value={hour} onChange={(e) => setDay({ hour: Number(e.target.value) })} style={{ flex: 1, minWidth: 0, accentColor: "#ffd166" }} /><b style={{ width: 42, textAlign: "right" }}>{clockOf(hour)}</b><button type="button" aria-pressed={run} className="tactile" title="The sun goes round by itself" onClick={() => setDay({ run: !run })} style={{ ...key(run, "#ffd166"), height: 22 }}>{run ? "Moving" : "Move"}</button></label>
        <label style={{ display: "flex", gap: 8, alignItems: "center" }}><span style={{ width: 54 }}>Turn</span><input type="range" data-light-turn="" aria-label="Which way the sun stands" min={0} max={360} step={1} value={s.turn} onChange={(e) => setLab({ turn: Number(e.target.value) })} style={{ flex: 1, minWidth: 0, accentColor: "#ffd166" }} /><b style={{ width: 42, textAlign: "right" }}>{s.turn}°</b></label>
        <label style={{ display: "flex", gap: 8, alignItems: "center" }}><span style={{ width: 54 }}>Sky</span><input type="range" data-light-sky="" aria-label="How bright the sky is" min={0} max={2} step={0.05} value={s.sky} onChange={(e) => setLab({ sky: Number(e.target.value) })} style={{ flex: 1, minWidth: 0, accentColor: GOLD }} /><b style={{ width: 42, textAlign: "right" }}>{Math.round(s.sky * 100)}%</b></label>
      </div>
      <div style={row}>
        {(Object.keys(LAMPS) as LampKind[]).map((k) => <button key={k} type="button" data-light-add={k} className="tactile" title="Put one in the world, then drag it; Shift lifts it" onClick={() => { setLab({ on: true }); window.setTimeout(() => stage()?.add(k), 60); }} style={key(false)}><span aria-hidden style={{ display: "inline-block", width: 9, height: 9, borderRadius: 2, marginRight: 6, background: { warm: "#ffd27a", cold: "#bdf4ee", green: "#4ff08f", lava: "#ff7a1c" }[k] }} />{LAMPS[k].name}</button>)}
        {show.puts.length ? <button type="button" data-light-clear="" className="tactile" onClick={() => setShow({ puts: [] })} style={{ ...key(false), marginLeft: "auto" }}>Take all away</button> : null}
      </div>
      <div style={{ display: "grid", gap: 8 }}>
        <div style={row}>
          <button type="button" data-light-block="all" aria-pressed={show.block === "all"} className="tactile" onClick={() => pick("all")} style={key(show.block === "all")}>Every block</button>
          {show.block ? <><button type="button" className="tactile" data-light-here="" title="Stand the blocks where you look now" onClick={() => setShow({ at: null })} style={key(false)}>Bring here</button><button type="button" className="tactile" data-light-look="" onClick={() => stage()?.look()} style={key(false)}>Look at them</button><button type="button" className="tactile" data-light-block="none" onClick={() => pick(null)} style={key(false)}>Away</button></> : null}
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
          {KIT.map((b) => <button key={b.id} type="button" data-light-block={b.id} aria-pressed={show.block === b.id} aria-label={b.name} title={b.name} className="tactile" onClick={() => pick(b.id)} style={{ padding: 2, borderRadius: 7, cursor: "pointer", background: "transparent", border: `2px solid ${show.block === b.id ? GOLD : "transparent"}` }}><Swatch block={b.id} take="C" /></button>)}
        </div>
        {now ? (
          <div data-light-takes={now.id} style={{ display: "grid", gap: 5 }}>
            <b>{now.name}</b>
            {now.takes.map((t, i) => <button type="button" key={t.id} data-light-take={t.id} className="tactile" title={`Look at it close: ${t.why}`} onClick={() => stage()?.look(i)} style={{ display: "flex", gap: 8, alignItems: "center", textAlign: "left", background: "transparent", border: 0, padding: 0, color: INK, font: FONT, cursor: "pointer" }}><Swatch block={now.id} take={t.id} size={22} /><b style={{ width: 14 }}>{t.id}</b>{t.name}<span style={{ color: DIM, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1 }}>{t.why}</span></button>)}
          </div>
        ) : null}
      </div>
    </div>
  );
}
