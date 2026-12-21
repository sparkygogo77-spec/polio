"use client";
/**
 * 🌙 MOON_RING_PARITY: the Ring Lab as a floating Builder panel, reading and writing the same file the game's Ring Lab
 * (H / K in mc-allin) does. Four tabs: Ring (corps, power, size/speed/glow, keys), Trip (Earth → orbit → Moon with the
 * air bubble and a low-G jump), Monolith (1–3 rings charging it, with the Lunar Stalker listening) and File (the JSON
 * to paste into the game, or paste the game's back).
 *
 * Mount: `<MoonRingLabPanel onClose={...} />` anywhere inside the Builder sandbox; it floats over the scene and can be dragged.
 */
import * as React from "react";
import {
  RING_CORPS, RING_POWERS, TUNE_AXES, TUNE_RANGE, RING_KEYBINDS, MOON_SETTINGS, initialRingLab, setTune, exportRingLab,
  importRingLab, moonCommands, modMoonValue, MoonFlight, LunarStalker, Monolith, MONOLITH, beamStrength, jumpHeight,
  type RingLabState, type RingPowerId, type TuneAxis, type MoonKey, type RingKeybind, type BeamOn,
} from "./moonRingLab";

const INK = "#f6f1ff", DIM = "rgba(235,238,255,.72)", ON = "#7dff8a", SHADOW = "0 1px 2px #000, 0 0 5px rgba(0,0,0,.75)";
const font = (w: number, s: number) => `${w} ${s}px Inter,system-ui,sans-serif`;
const chip: React.CSSProperties = { display: "inline-flex", alignItems: "center", gap: 4, color: INK, background: "rgba(12,14,24,.45)", border: "1px solid rgba(255,255,255,.16)", borderRadius: 12, padding: "2px 9px", height: 24, font: font(600, 11.5), cursor: "pointer", textShadow: SHADOW };
const pressed: React.CSSProperties = { color: "#06140a", background: ON, textShadow: "none" };
const head: React.CSSProperties = { font: font(700, 11), color: INK, textShadow: SHADOW, marginTop: 2 };
const small: React.CSSProperties = { font: font(500, 10.5), color: DIM, textShadow: SHADOW, lineHeight: 1.35 };
const KEY = "polio.moonRingLab.v1";
const TABS = ["Ring", "Trip", "Monolith", "File"] as const;
type Tab = typeof TABS[number];

function kept(): RingLabState { try { const raw = localStorage.getItem(KEY); return raw ? importRingLab(JSON.parse(raw)) : initialRingLab(); } catch { return initialRingLab(); } }
function keep(s: RingLabState) { try { localStorage.setItem(KEY, JSON.stringify(exportRingLab(s))); } catch { /* this visit only */ } }

function Slider({ label, min, max, step, value, onChange, show }: { label: string; min: number; max: number; step: number; value: number; onChange: (v: number) => void; show?: string }) {
  return (
    <label style={{ display: "grid", gridTemplateColumns: "96px 1fr 44px", alignItems: "center", gap: 6, ...small }}>
      <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} style={{ width: "100%", minWidth: 0, accentColor: ON, height: 14 }} />
      <span style={{ color: INK, textAlign: "right" }}>{show ?? value}</span>
    </label>
  );
}

function Bar({ value, max, color }: { value: number; max: number; color: string }) {
  return <div style={{ height: 6, borderRadius: 3, background: "rgba(255,255,255,.12)", overflow: "hidden" }}><div style={{ width: `${Math.max(0, Math.min(1, value / max)) * 100}%`, height: "100%", background: color }} /></div>;
}

export function MoonRingLabBody() {
  const [lab, setLabRaw] = React.useState<RingLabState>(() => (typeof window === "undefined" ? initialRingLab() : kept()));
  const setLab = (s: RingLabState) => { setLabRaw(s); keep(s); };
  const [tab, setTab] = React.useState<Tab>("Ring");
  const [, redraw] = React.useReducer((n: number) => n + 1, 0);

  /* the live sims: one trip, one stalker, one monolith, all on the lab's numbers */
  const sim = React.useRef<{ flight: MoonFlight; stalker: LunarStalker; mono: Monolith; thrust: number; bubble: boolean; ringers: number; jump: boolean; struck: number } | null>(null);
  if (!sim.current) sim.current = { flight: new MoonFlight(lab.moon.gravity), stalker: new LunarStalker(30, 0), mono: new Monolith(), thrust: 0, bubble: true, ringers: 0, jump: false, struck: 0 };
  React.useEffect(() => { sim.current!.flight.moonGravity = lab.moon.gravity; }, [lab.moon.gravity]);
  React.useEffect(() => {
    const dt = 0.1;
    const id = window.setInterval(() => {
      const s = sim.current!;
      s.flight.step(dt, { thrust: s.thrust, bubble: s.bubble, jump: s.jump }); s.jump = false;
      /* Monolith co-op: J plus up to two stand-in rings at the crater, each a few blocks off */
      const players: Record<string, { x: number; z: number }> = { j: { x: 0, z: 0 }, p2: { x: 4, z: 3 }, p3: { x: -4, z: 3 } };
      const ids = ["j", "p2", "p3"].slice(0, s.ringers);
      const beams: BeamOn[] = ids.map((p) => ({ player: p, distance: 8, tune: p === "j" ? beamStrength(lab) : 1 }));
      s.mono.step(dt, beams);
      if (beams.length && lab.moon.life > 0) s.stalker.hear("beam", players.j!, ids[Math.floor(Math.random() * ids.length)]!);
      if (s.stalker.step(dt, Object.fromEntries(ids.map((p) => [p, players[p]!])))) s.struck++;
      redraw();
    }, dt * 1000);
    return () => window.clearInterval(id);
  }, [lab]);

  const s = sim.current, f = s.flight.s, mono = s.mono.snapshot();
  const [note, say] = React.useState("");
  const [paste, setPaste] = React.useState("");
  const out = exportRingLab(lab);
  const power = RING_POWERS.find((p) => p.id === lab.power)!;

  return (
    <div data-moon-ring-lab="" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <div style={{ display: "flex", gap: 4 }}>
        {TABS.map((t) => <button key={t} type="button" aria-pressed={tab === t} onClick={() => setTab(t)} style={{ ...chip, ...(tab === t ? pressed : {}) }}>{t}</button>)}
      </div>

      {tab === "Ring" && <>
        <div style={head}>Corps</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
          {RING_CORPS.map((c) => <button key={c} type="button" data-ring-corps={c} aria-pressed={lab.corps === c} onClick={() => setLab({ ...lab, corps: c })} style={{ ...chip, ...(lab.corps === c ? pressed : {}) }}>{c}</button>)}
        </div>
        <div style={head}>Power</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
          {RING_POWERS.map((p) => <button key={p.id} type="button" data-ring-power={p.id} aria-pressed={lab.power === p.id} title={p.inMod ? "In the game's Ring Lab too" : "Builder only until the game learns it"} onClick={() => setLab({ ...lab, power: p.id as RingPowerId })} style={{ ...chip, ...(lab.power === p.id ? pressed : {}) }}>{p.name}{p.inMod ? "" : " •"}</button>)}
        </div>
        <div style={small}>{power.note}{power.inMod ? "" : " (• the game doesn't read this row yet.)"}</div>
        {TUNE_AXES.map((a) => <Slider key={a} label={a[0]!.toUpperCase() + a.slice(1)} min={TUNE_RANGE.min} max={TUNE_RANGE.max} step={TUNE_RANGE.step} value={lab.tune[lab.power + "." + a]!} show={lab.tune[lab.power + "." + a] + "%"} onChange={(v) => setLab(setTune(lab, lab.power, a as TuneAxis, v))} />)}
        <div style={head}>Keys (same as the game)</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "2px 8px", ...small }}>
          {(Object.keys(RING_KEYBINDS) as RingKeybind[]).map((k) => <span key={k}>{k.replace("_", " ")}: <b style={{ color: INK }}>{lab.keybinds[k]}</b></span>)}
        </div>
      </>}

      {tab === "Trip" && <>
        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
          {(["earth", "upper_atmosphere", "orbit", "moon_surface"] as const).map((p) => <span key={p} data-trip-phase={p} style={{ ...chip, cursor: "default", ...(f.phase === p ? pressed : {}) }}>{p.replace("_", " ")}</span>)}
        </div>
        <div style={small}>Height {Math.round(f.altitude)} · gravity {Math.round(f.gravity * 100)}% · jump goes {Number.isFinite(jumpHeight(f.gravity)) ? jumpHeight(f.gravity).toFixed(1) + " blocks" : "forever (free fall)"}</div>
        <div style={small}>Air {Math.round(f.oxygen)}%</div><Bar value={f.oxygen} max={100} color="#7ad7ff" />
        <div style={small}>Ring charge {Math.round(f.ringCharge)}% · health {f.health.toFixed(1)}</div><Bar value={f.ringCharge} max={100} color={ON} />
        <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
          <button type="button" data-trip-fly="" aria-pressed={s.thrust > 0} onClick={() => { s.thrust = s.thrust ? 0 : 400; redraw(); }} style={{ ...chip, ...(s.thrust ? pressed : {}) }}>{s.thrust ? "Stop climbing" : "Fly up (V)"}</button>
          <button type="button" data-trip-bubble="" aria-pressed={s.bubble} onClick={() => { s.bubble = !s.bubble; redraw(); }} style={{ ...chip, ...(s.bubble ? pressed : {}) }}>Air bubble</button>
          <button type="button" data-trip-jump="" onClick={() => { s.jump = true; }} style={chip}>Jump</button>
          <button type="button" data-trip-moon="" onClick={() => { s.flight.arrive(); redraw(); }} style={chip}>Skip to Moon</button>
          <button type="button" data-trip-reset="" onClick={() => { s.flight = new MoonFlight(lab.moon.gravity); s.thrust = 0; redraw(); }} style={chip}>Back to Earth</button>
        </div>
        <div style={head}>Moon numbers (/moon set)</div>
        {(Object.keys(MOON_SETTINGS) as MoonKey[]).map((k) => { const [label, unit, , min, max, step] = MOON_SETTINGS[k]; const v = lab.moon[k]; return (
          <Slider key={k} label={label} min={min} max={max} step={k === "gravity" ? 0.01 : step} value={v} show={unit === "%" ? Math.round(v * 100) + "%" : unit === "on" ? (v ? "On" : "Off") : v + (unit === "x" ? "×" : "")} onChange={(nv) => setLab({ ...lab, moon: { ...lab.moon, [k]: nv } })} />); })}
        {modMoonValue("gravity", lab.moon.gravity) !== lab.moon.gravity && <div style={small}>The game rounds gravity to 5% steps: it will use {Math.round(modMoonValue("gravity", lab.moon.gravity) * 100)}%.</div>}
      </>}

      {tab === "Monolith" && <>
        <div style={small}>Rings beaming the Monolith (you plus stand-in friends). Two rings charge 25% faster each than one alone.</div>
        <div style={{ display: "flex", gap: 4 }}>
          {[0, 1, 2, 3].map((n) => <button key={n} type="button" data-mono-ringers={n} aria-pressed={s.ringers === n} onClick={() => { s.ringers = n; redraw(); }} style={{ ...chip, ...(s.ringers === n ? pressed : {}) }}>{n === 0 ? "None" : n === 1 ? "Just me" : `${n} rings`}</button>)}
          <button type="button" data-mono-reset="" onClick={() => { s.mono = new Monolith(); s.stalker = new LunarStalker(30, 0); s.struck = 0; redraw(); }} style={chip}>Reset</button>
        </div>
        <div style={small}>Charge {Math.round(mono.charge)} / {MONOLITH.full}{mono.charged ? " · CHARGED" : ""}</div>
        <Bar value={mono.charge} max={MONOLITH.full} color={mono.charged ? "#fff" : ON} />
        <div style={small}>{Object.entries(mono.contributors).map(([p, v]) => `${p === "j" ? "you" : p} ${Math.round(v)}`).join(" · ") || "Nobody has beamed yet."}</div>
        <div style={head}>Lunar Stalker</div>
        <div data-stalker-mode={s.stalker.mode} style={small}>{({ idle: "Still. Waiting for a sound.", listen: "Heard something, listening…", stalk: "Crawling toward the noise.", ambush: "Lunging!", recover: "Pulling back." } as const)[s.stalker.mode]} · {Math.round(Math.hypot(s.stalker.pos.x, s.stalker.pos.z))} blocks off · hit you {s.struck}×</div>
        <div style={small}>No air on the Moon: it feels the ground. Beams are loud, sneaking is silent. Turn Moon creatures off on the Trip tab to keep it away.</div>
      </>}

      {tab === "File" && <>
        <div style={small}>Same file as the game's Ring Lab: sliders you changed (100% ones left out) plus the moon numbers.</div>
        <textarea readOnly data-ring-export="" value={JSON.stringify(out, null, 2)} style={{ height: 150, font: font(500, 10.5), background: "rgba(0,0,0,.45)", color: INK, border: "1px solid rgba(255,255,255,.16)", borderRadius: 8, padding: 6, resize: "vertical" }} />
        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
          <button type="button" onClick={() => { void navigator.clipboard?.writeText(JSON.stringify(out, null, 2)); say("Copied."); }} style={chip}>Copy file</button>
          <button type="button" onClick={() => { void navigator.clipboard?.writeText(moonCommands(lab).join("\n")); say("Copied the /moon set lines."); }} style={chip}>Copy /moon commands</button>
          <button type="button" onClick={() => { setLab(initialRingLab()); say("Back to as made."); }} style={chip}>As made</button>
        </div>
        <textarea data-ring-import="" placeholder="Paste a Ring Lab file from the game here" value={paste} onChange={(e) => setPaste(e.target.value)} style={{ height: 60, font: font(500, 10.5), background: "rgba(0,0,0,.45)", color: INK, border: "1px solid rgba(255,255,255,.16)", borderRadius: 8, padding: 6 }} />
        <button type="button" data-ring-import-go="" onClick={() => { try { setLab(importRingLab(JSON.parse(paste), lab)); setPaste(""); say("Read it in."); } catch (e) { say("Couldn't read that: " + (e as Error).message); } }} style={{ ...chip, alignSelf: "flex-start" }}>Read it in</button>
        {out.notInMod.length > 0 && <div style={small}>The game ignores these rows for now: {out.notInMod.join(", ")}.</div>}
      </>}

      {note && <div role="status" style={small}>{note}</div>}
    </div>
  );
}

/** The floating, draggable window. */
export function MoonRingLabPanel({ onClose }: { onClose?: () => void }) {
  const [pos, setPos] = React.useState({ x: 24, y: 96 });
  const drag = React.useRef<{ dx: number; dy: number } | null>(null);
  return (
    <div data-moon-ring-panel="" style={{ position: "fixed", left: pos.x, top: pos.y, width: 340, maxHeight: "80vh", overflow: "auto", zIndex: 60, background: "rgba(10,14,22,.62)", backdropFilter: "blur(8px)", border: "1px solid rgba(125,255,138,.35)", borderRadius: 14, padding: 10, boxShadow: "0 8px 30px rgba(0,0,0,.45)" }}>
      <div
        onPointerDown={(e) => { drag.current = { dx: e.clientX - pos.x, dy: e.clientY - pos.y }; (e.target as HTMLElement).setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => { if (drag.current) setPos({ x: e.clientX - drag.current.dx, y: e.clientY - drag.current.dy }); }}
        onPointerUp={() => { drag.current = null; }}
        style={{ display: "flex", alignItems: "center", justifyContent: "space-between", cursor: "grab", marginBottom: 6, userSelect: "none" }}>
        <span style={{ font: font(700, 12.5), color: INK, textShadow: SHADOW }}>Ring Lab · Moon</span>
        {onClose && <button type="button" aria-label="Close" onClick={onClose} style={{ ...chip, height: 20, padding: "0 7px" }}>×</button>}
      </div>
      <MoonRingLabBody />
    </div>
  );
}
