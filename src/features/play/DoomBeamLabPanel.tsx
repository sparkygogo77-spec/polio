"use client";
/**
 * 🎭 DOOM_BEAM_LAB: the Doom panel's test bench (B, the power tab): swap Doom abilities in one click (or load them all onto the
 * hotbar, keys 4 to 9), spawn the two real iron walls and a line of passing mobs, and tune the twin air-beam's orb: aim delay,
 * shoot angle, where it floats, how big it is in first and third person, and how much it widens with distance.
 */
import * as React from "react";
import { RotateCcw } from "lucide-react";
import { DOOM_ABILITIES, ITEMS } from "./hotbar";
import { AIR_DEFAULTS, AIR_RANGES, clampAir, type AirSettings } from "./doomBeamLab";
import { RUNE_STYLES, onRuneStyle, runeCanvas, runeStyle, setRuneStyle } from "../skins/doom/runes";
import { NIGHT_MOB_SPAWN_EGGS } from "./nightMobs";
import type { PlayKit } from "./kit";

const INK = "#f6f1ff", DIM = "rgba(235,238,255,.72)", ON = "#ffd27a", SHADOW = "0 1px 2px #000, 0 0 5px rgba(0,0,0,.75)";
const line: React.CSSProperties = { display: "flex", alignItems: "center", gap: 6, color: INK, background: "rgba(12,14,24,.3)", border: "1px solid rgba(255,255,255,.14)", borderRadius: 12, padding: "2px 8px 2px 6px", height: 24, font: "600 11.5px Inter,system-ui,sans-serif", cursor: "pointer", textShadow: SHADOW };
const pressed: React.CSSProperties = { color: "#1a1206", background: ON, textShadow: "none" };
const KEY = "polio.doomBeamLab.air.v1";
const DIALS: (keyof AirSettings)[] = ["aimDelay", "angle", "forward", "side", "orb1P", "orb3P", "visibility", "width", "widen", "reach"];

/** The kept air-beam dials (this browser). */
export function keptAir(): AirSettings { try { return clampAir(JSON.parse(localStorage.getItem(KEY) ?? "{}")); } catch { return { ...AIR_DEFAULTS }; } }

/** ☄️ C131DOOMBEAM: the rune at his hands, drawn small on its own button. Press: the next style, on at once and kept. */
function RuneButton() {
  const [, redraw] = React.useReducer((n: number) => n + 1, 0), pic = React.useRef<HTMLCanvasElement>(null), style = runeStyle();
  React.useEffect(() => onRuneStyle(redraw), []);
  React.useEffect(() => {
    const g = pic.current?.getContext("2d"); if (!g) return;
    g.clearRect(0, 0, 96, 96); g.globalCompositeOperation = "source-over"; g.drawImage(runeCanvas(12, style, 96), 0, 0);
    g.globalCompositeOperation = "source-in"; g.fillStyle = "#8dffb0"; g.fillRect(0, 0, 96, 96);
  }, [style]);
  return (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 4 }}>
      <button type="button" data-doom-rune={style} title="The next rune style" onClick={() => setRuneStyle(style + 1)} style={{ ...line, height: 54, padding: "2px 12px 2px 4px" }}><canvas ref={pic} width={96} height={96} aria-hidden style={{ width: 48, height: 48 }} />Rune: {RUNE_STYLES[style]}</button>
      {style !== 0 && <button type="button" data-doom-rune-cross="" onClick={() => setRuneStyle(0)} style={line}>Back to Cross</button>}
    </div>
  );
}

export function DoomBeamLabBody({ kit }: { kit: PlayKit }) {
  const [, redraw] = React.useReducer((n: number) => n + 1, 0);
  const [note, say] = React.useState("");
  /* the kept dials onto the beam once, and the numbers below kept fresh while it fires */
  React.useEffect(() => { kit.beamLab.air.set(keptAir()); redraw(); const id = window.setInterval(redraw, 250); return () => window.clearInterval(id); }, [kit]);
  const held = kit.hotbar.held.id, s = kit.beamLab.air.settings, info = kit.beamLab.info();
  const swap = (id: string) => { const item = ITEMS.find((x) => x.id === id); if (item) { kit.equip(item); redraw(); } };
  const setDial = (k: keyof AirSettings, v: number) => { kit.beamLab.air.set({ [k]: v }); try { localStorage.setItem(KEY, JSON.stringify(kit.beamLab.air.settings)); } catch { /* this visit */ } redraw(); };
  const ctx = (kit as unknown as { ctx: import("./kit").PlayCtx | null }).ctx;
  const wall = () => {
    if (!ctx) { say("Press Play first."); return; }
    const look = ctx.camera.getWorldDirection(ctx.eye.clone());
    const { placed } = kit.beamLab.spawnWall(kit.edits, ctx.world, ctx.eye, look);
    say(`${placed} iron blocks: a wall 9 ahead, another 16 ahead.`);
  };
  const mobs = () => {
    if (!ctx) { say("Press Play first."); return; }
    const before = kit.night.targets.length;
    kit.spawnNight(NIGHT_MOB_SPAWN_EGGS.slice(0, 4));
    /* they start between and behind the walls, off to one side, and walk across toward you */
    const look = ctx.camera.getWorldDirection(ctx.eye.clone()).setY(0).normalize(), side = { x: -look.z, z: look.x };
    kit.night.targets.slice(before).forEach((m, i) => { const ahead = 12 + (i % 2) * 7, off = 6 + i; const x = ctx.eye.x + look.x * ahead + side.x * off, z = ctx.eye.z + look.z * ahead + side.z * off; const h = ctx.world.heightAt(x, z); m.root.position.set(x, Number.isFinite(h) ? h : ctx.eye.y - 1.62, z); });
    say("Four mobs walking in past the walls.");
  };
  return (
    <div data-doom-beam-lab="" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <RuneButton />
      <div style={{ font: "700 11px Inter,system-ui,sans-serif", color: INK, textShadow: SHADOW }}>Doom abilities</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
        {DOOM_ABILITIES.map((a) => <button key={a.id} type="button" data-doom-ability={a.id} aria-pressed={held === a.id} onClick={() => swap(a.id)} style={{ ...line, ...(held === a.id ? pressed : {}) }}>{a.name}</button>)}
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
        <button type="button" data-doom-load-bar="" title="Every Doom ability onto keys 4 to 9" onClick={() => { kit.hotbar.loadDoom(); kit.equip(kit.hotbar.held); redraw(); say("Keys 4 to 9: lance, air-beam, sphere, lift, joined twin, burst."); }} style={line}>Doom hotbar (4–9)</button>
        <button type="button" data-doom-iron-wall="" onClick={wall} style={line}>Spawn Iron Test Wall</button>
        <button type="button" data-doom-mobs="" onClick={mobs} style={line}>Passing mobs</button>
        <button type="button" data-doom-clear-wall="" onClick={() => { if (ctx) say(`${kit.beamLab.clearWall(kit.edits, ctx.world)} iron blocks taken away.`); }} style={line}>Clear iron</button>
      </div>
      {note && <div role="status" style={{ font: "500 11px Inter,system-ui,sans-serif", color: DIM, textShadow: SHADOW }}>{note}</div>}
      {held === "doom_air" && <>
        <div style={{ font: "700 11px Inter,system-ui,sans-serif", color: INK, textShadow: SHADOW }}>Air-beam orb</div>
        {DIALS.map((k) => { const [min, max, step, label] = AIR_RANGES[k]; return (
          <label key={k} style={{ display: "grid", gridTemplateColumns: "92px 1fr 38px", alignItems: "center", gap: 6, font: "500 11px Inter,system-ui,sans-serif", color: DIM, textShadow: SHADOW }}>
            <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{label}</span>
            <input type="range" data-air-dial={k} min={min} max={max} step={step} value={s[k]} onChange={(e) => setDial(k, Number(e.target.value))} style={{ width: "100%", minWidth: 0, accentColor: ON, height: 14 }} />
            <span style={{ color: INK, textAlign: "right" }}>{Math.round(s[k] * 100) / 100}</span>
          </label>); })}
        <button type="button" data-air-reset="" onClick={() => { kit.beamLab.air.set(AIR_DEFAULTS); try { localStorage.removeItem(KEY); } catch { /* this visit */ } redraw(); }} style={{ ...line, height: 22, alignSelf: "flex-start" }}><RotateCcw style={{ width: 12, height: 12 }} />As made</button>
      </>}
      <div style={{ font: "500 10.5px Inter,system-ui,sans-serif", color: DIM, textShadow: SHADOW, lineHeight: 1.35 }}>
        Broke {info.broke} (iron {info.iron}) · struck {info.struck} · crackle {info.motes}{held === "doom_air" ? ` · lag ${info.lag}°` : ""}
      </div>
    </div>
  );
}
