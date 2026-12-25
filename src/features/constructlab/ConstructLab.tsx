"use client";
/**
 * 🐂 CONSTRUCTLAB: one construct's page, Lanterns → Red ring → Rage Bull (J, 6 Dec: "every single setting mapped",
 * "a metric overhead of how far it runs", "a sample of the simulation loop ... ramming into a completely natural wall").
 *
 * Left: every setting, grouped, a slider each with its value, unit, where it lives in the mod and one plain line.
 * Right: the run from above in blocks (the old run ghosted while dragging) and the destruction loop, which starts
 * again whenever a slider moves. Save writes J's lanternring-tuning.json with the settings the mod reads from it;
 * the rest go in a wish list for a mod chat. A new construct is one more JSON in `constructs/` (see CONSTRUCTS).
 */
import * as React from "react";
import { ArrowLeft, Download, FileUp, Pause, Play, RotateCcw } from "lucide-react";
import rageBull from "./constructs/rage_bull.json";
import wallBarrier from "./constructs/wall_barrier.json";
import shieldAegis from "./constructs/shield_aegis.json";
import fistHammer from "./constructs/fist_hammer.json";
import beamLance from "./constructs/beam_lance.json";
import cageDome from "./constructs/cage_dome.json";
import { Forming } from "./Forming";
import { gameValues, mergeTuning, proposal, show, track, type Construct, type Setting, type Values, type Where } from "./model";
import { makeScene, step, type Scene } from "./sim";
import { drawScene, drawStrip } from "./draw";

/** Every construct with a page: add one JSON here. 🫨 FEELPACK: the bull and five of the green ring's (from J's Gemini pack, set to the mod's own numbers). */
export const CONSTRUCTS: Construct[] = [rageBull, wallBarrier, shieldAegis, fistHammer, beamLance, cageDome].map((c) => c as unknown as Construct);

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.16)";
const SANS = "Inter, system-ui, sans-serif";
const RED = "#ff3b3b";
const press: React.CSSProperties = { cursor: "pointer", transition: "transform 90ms ease, border-color 120ms ease" };
const down = { onPointerDown: (e: React.PointerEvent<HTMLElement>) => { e.currentTarget.style.transform = "scale(0.97)"; }, onPointerUp: (e: React.PointerEvent<HTMLElement>) => { e.currentTarget.style.transform = ""; }, onPointerLeave: (e: React.PointerEvent<HTMLElement>) => { e.currentTarget.style.transform = ""; } };

const WHERE: Record<Where, { tag: string; colour: string; hint: string }> = {
  file: { tag: "game file", colour: "#5be37d", hint: "In lanternring-tuning.json: Save puts it in your game." },
  code: { tag: "mod code", colour: "#ffb23b", hint: "A number in the mod's Java: goes on the wish list for a mod chat." },
  new: { tag: "new", colour: "#b28cff", hint: "Not in the mod yet: a what-if for the loop, on the wish list." },
  page: { tag: "page", colour: "#7fc8ff", hint: "Only this page." },
};

const storeKey = (id: string) => `polio.constructlab.${id}.v1`;

function readSaved(c: Construct): Values {
  const v = gameValues(c);
  try {
    const raw = JSON.parse(localStorage.getItem(storeKey(c.id)) ?? "{}") as Record<string, number | undefined>;
    for (const s of c.settings) { const n = raw[s.key]; if (typeof n === "number" && Number.isFinite(n)) v[s.key] = n; }
  } catch { /* first visit */ }
  return v;
}

function download(name: string, text: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function Row({ s, value, onChange, onGrab }: { s: Setting; value: number; onChange: (n: number) => void; onGrab: (on: boolean) => void }) {
  const w = WHERE[s.where];
  const changed = Math.abs(value - s.game) > 1e-9;
  return (
    <div data-cl-setting={s.key} data-where={s.where} title={`${w.hint}${s.code ? ` (${s.code})` : ""}${s.fileKey ? ` (${s.fileKey})` : ""}`}
      style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: "2px 10px", padding: "7px 10px", borderRadius: 9, background: changed ? "rgba(255,59,59,0.08)" : "transparent" }}>
      <span style={{ display: "flex", alignItems: "center", gap: 6, color: INK, font: `700 13px ${SANS}` }}>
        {s.label}
        <span style={{ color: w.colour, border: `1px solid ${w.colour}66`, borderRadius: 5, padding: "0 4px", font: `700 9px ${SANS}`, letterSpacing: 0.3 }}>{w.tag}</span>
      </span>
      <button type="button" data-cl-value={s.key} title={changed ? `Back to your game: ${show(s.game, s)}` : "Your game's value"} onClick={() => onChange(s.game)}
        style={{ ...press, border: "none", background: "transparent", color: changed ? "#fff" : DIM, font: `800 13px ${SANS}`, textAlign: "right" }}>
        {show(value, s)}{s.bool || s.unit === "%" || s.unit === "×" ? "" : <span style={{ color: DIM, font: `600 11px ${SANS}` }}> {s.unit}</span>}
      </button>
      {s.bool ? (
        <label style={{ display: "flex", alignItems: "center", gap: 8, gridColumn: "1 / -1", color: DIM, font: `600 12px ${SANS}` }}>
          <input type="checkbox" data-cl-input={s.key} checked={value >= 0.5} onChange={(e) => onChange(e.target.checked ? 1 : 0)} style={{ accentColor: RED, width: 16, height: 16 }} />
          {s.explain}
        </label>
      ) : (
        <>
          <input type="range" data-cl-input={s.key} min={s.min} max={s.max} step={s.step} value={value}
            onPointerDown={() => onGrab(true)} onPointerUp={() => onGrab(false)} onChange={(e) => onChange(Number(e.target.value))}
            style={{ gridColumn: "1 / -1", width: "100%", accentColor: RED }} />
          <span style={{ gridColumn: "1 / -1", color: DIM, font: `500 11.5px ${SANS}` }}>{s.explain}</span>
        </>
      )}
    </div>
  );
}

function Strip({ c, v, ghost }: { c: Construct; v: Values; ghost: Values | null }) {
  const ref = React.useRef<HTMLCanvasElement>(null);
  const t = track(c, v);
  const g = ghost ? track(c, ghost) : null;
  React.useEffect(() => {
    const cv = ref.current; if (!cv) return;
    const W = cv.clientWidth || 800, H = 190, dpr = window.devicePixelRatio || 1;
    cv.width = W * dpr; cv.height = H * dpr;
    const ctx = cv.getContext("2d"); if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawStrip(ctx, c, v, t, g, W, H);
  });
  return (
    <div data-cl-strip="" data-tunnel-end={t.tunnelEnd.toFixed(3)} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 14, flexWrap: "wrap" }}>
        <span style={{ color: INK, font: `800 22px ${SANS}` }}>{Math.round(t.travelled)} blocks</span>
        <span style={{ color: DIM, font: `600 13px ${SANS}` }}>run in {t.seconds.toFixed(1)} s · {(t.speed * 20).toFixed(1)} blocks/s · tunnel reaches {t.tunnelEnd.toFixed(1)} blocks from you · {v.diameter} wide · bull {t.size.length.toFixed(1)} long, {t.size.width.toFixed(1)} across the horns · {t.cost.toFixed(1)}% charge</span>
        {g && Math.abs(g.tunnelEnd - t.tunnelEnd) > 0.01 ? <span data-cl-ghost="" style={{ color: DIM, font: `600 12px ${SANS}` }}>was {Math.round(g.travelled)}</span> : null}
      </div>
      <canvas ref={ref} style={{ width: "100%", height: 190, display: "block" }} />
    </div>
  );
}

function Loop({ c, v }: { c: Construct; v: Values }) {
  const ref = React.useRef<HTMLCanvasElement>(null);
  const [paused, setPaused] = React.useState(false);
  const [stats, setStats] = React.useState({ broken: 0, blast: 0, hits: 0, down: 0, tick: 0 });
  const scene = React.useRef<Scene | null>(null);
  const [round, setRound] = React.useState(0);
  const sig = JSON.stringify(v);
  /* 🧰 SANDPANELS (J: "make sure all slider bars in the biulder dont cause lag"): the hillside is rebuilt once the slider
     rests (150 ms), not on every step of a drag; the first one at once. */
  const built = React.useRef(false);
  React.useEffect(() => {
    const make = () => { scene.current = makeScene(track(c, v), v, 7 + round); built.current = true; };
    if (!built.current) { make(); return; }
    const t = window.setTimeout(make, 150);
    return () => window.clearTimeout(t);
  }, [sig, round]); // eslint-disable-line react-hooks/exhaustive-deps
  React.useEffect(() => {
    let raf = 0, acc = 0, last = performance.now(), shown = 0;
    const frame = (now: number) => {
      const s = scene.current, cv = ref.current;
      if (s && cv) {
        if (!paused) {
          acc += Math.min(0.1, (now - last) / 1000) * 20 * (s.p.v.simSpeed ?? 1);
          while (acc >= 1) { acc -= 1; step(s); if (s.done) { scene.current = makeScene(track(c, s.p.v), s.p.v, s.p.seed); break; } }
        }
        const W = cv.clientWidth || 800, H = cv.clientHeight || 340, dpr = window.devicePixelRatio || 1;
        if (cv.width !== W * dpr) { cv.width = W * dpr; cv.height = H * dpr; }
        const ctx = cv.getContext("2d");
        if (ctx) { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); drawScene(ctx, c, scene.current!, W, H); }
        if (now - shown > 200) { shown = now; const t = scene.current!; setStats({ broken: t.broken, blast: t.brokenByBlast, hits: t.hits, down: t.mobs.filter((m) => m.dead).length, tick: t.tick }); }
      }
      last = now;
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [c, paused]);
  const btn: React.CSSProperties = { ...press, display: "flex", alignItems: "center", gap: 5, height: 26, padding: "0 10px", borderRadius: 7, border: `1px solid ${EDGE}`, background: "transparent", color: INK, font: `700 12px ${SANS}` };
  return (
    <div data-cl-loop="" data-broken={stats.broken} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <span style={{ color: INK, font: `800 15px ${SANS}` }}>The ram, from the side</span>
        <span style={{ color: DIM, font: `600 12px ${SANS}` }}>{stats.broken} blocks broken{stats.blast ? ` (${stats.blast} by blasts)` : ""} · {stats.hits} hits · {stats.down} of 3 mobs down · {(stats.tick / 20).toFixed(1)} s</span>
        <span style={{ flex: 1 }} />
        <button type="button" data-cl-pause="" onClick={() => setPaused(!paused)} {...down} style={btn}>{paused ? <Play size={12} /> : <Pause size={12} />}{paused ? "Play" : "Pause"}</button>
        <button type="button" data-cl-newwall="" title="Another natural wall (a new seed)" onClick={() => setRound(round + 1)} {...down} style={btn}><RotateCcw size={12} />New wall</button>
      </div>
      <canvas ref={ref} style={{ width: "100%", height: 340, display: "block", borderRadius: 10 }} />
    </div>
  );
}

/** `compact`: 🧰 SANDPANELS, inside the sandbox's tool (one column, no page title, Close in place of the way back home). */
export function ConstructLab({ id = "rage_bull", onBack, compact = false }: { id?: string; onBack: () => void; compact?: boolean }) {
  /* 🫨 FEELPACK: one page for every construct; the chips swap which (each keeps its own sliders). */
  const [cur, setCur] = React.useState(id);
  React.useEffect(() => setCur(id), [id]);
  return <LabFor key={cur} id={cur} onPick={setCur} onBack={onBack} compact={compact} />;
}

function Picker({ now, onPick }: { now: string; onPick: (id: string) => void }) {
  return (
    <div data-cl-picker="" role="tablist" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
      {CONSTRUCTS.map((x) => {
        const on = x.id === now, col = x.form?.colour ?? RED;
        return <button key={x.id} type="button" role="tab" aria-selected={on} data-cl-pick={x.id} title={`${x.ring} · ${x.name}: ${x.level}`} onClick={() => onPick(x.id)} {...down}
          style={{ ...press, display: "flex", alignItems: "center", gap: 6, height: 30, padding: "0 11px", borderRadius: 8, border: `1px solid ${on ? col : EDGE}`, background: on ? `${col}22` : "transparent", color: on ? INK : DIM, font: `700 12.5px ${SANS}` }}>
          <span>{x.emoji}</span>{x.name}</button>;
      })}
    </div>
  );
}

function LabFor({ id, onPick, onBack, compact }: { id: string; onPick: (id: string) => void; onBack: () => void; compact: boolean }) {
  const c = CONSTRUCTS.find((x) => x.id === id) ?? CONSTRUCTS[0]!;
  const ringCol = c.form?.colour ?? RED, ram = c.sim === "ram", inFile = c.settings.some((s) => s.where === "file");
  const [v, setV] = React.useState<Values>(() => (typeof window === "undefined" ? gameValues(c) : readSaved(c)));
  const [ghost, setGhost] = React.useState<Values | null>(null);
  const [open, setOpen] = React.useState<string[]>(ram ? ["run", "destruction"] : ["form", "shatter"]);
  const [file, setFile] = React.useState<{ name: string; data: Record<string, unknown> } | null>(null);
  const [said, setSaid] = React.useState("");
  const picker = React.useRef<HTMLInputElement>(null);
  React.useEffect(() => { const t = window.setTimeout(() => { try { localStorage.setItem(storeKey(c.id), JSON.stringify(v)); } catch { /* this visit only */ } }, 300); return () => window.clearTimeout(t); }, [c, v]);
  /* 🧰 SANDPANELS: the strip and the ram follow the sliders a beat behind, so a drag never waits on their drawing. */
  const later = React.useDeferredValue(v);
  const ghostTimerRef = React.useRef<number | null>(null);
  const clearGhostTimer = () => {
    if (ghostTimerRef.current !== null) window.clearTimeout(ghostTimerRef.current);
    ghostTimerRef.current = null;
  };
  React.useEffect(() => clearGhostTimer, []);
  const grab = (on: boolean) => {
    clearGhostTimer();
    if (on) setGhost(v);
    else ghostTimerRef.current = window.setTimeout(() => { ghostTimerRef.current = null; setGhost(null); }, 1200);
  };
  const fileChanged = c.settings.filter((s) => s.where === "file" && Math.abs((v[s.key] ?? s.game) - s.game) > 1e-9);
  const wish = proposal(c, v);

  const save = () => {
    const merged = mergeTuning(c, v, file?.data ?? null);
    download("lanternring-tuning.json", JSON.stringify(merged, null, 2));
    setSaid(file
      ? `Saved: put it over ${c.tuningFile} and start Minecraft again (the mod reads it when it starts), or set the same on the Ring Lab's Durations page.`
      : `Saved with only the bull's numbers: open your own file first, or it would put your other durations back to the mod's.`);
  };
  const openFile = async (f: File | undefined) => {
    if (!f) return;
    try {
      const data = JSON.parse(await f.text()) as Record<string, unknown>;
      setFile({ name: f.name, data });
      const next = { ...v };
      for (const s of c.settings) if (s.where === "file" && s.fileKey) { const n = data[s.fileKey]; next[s.key] = typeof n === "number" ? n : s.modDefault; }
      setV(next);
      setSaid(`Read ${f.name}: the game-file sliders show what is in it.`);
    } catch { setSaid("That file isn't the tuning JSON."); }
  };

  const btn: React.CSSProperties = { ...press, display: "flex", alignItems: "center", gap: 6, height: 30, padding: "0 12px", borderRadius: 8, border: `1px solid ${EDGE}`, background: "transparent", color: INK, font: `700 12.5px ${SANS}` };
  return (
    <div data-construct-lab={c.id} style={{ display: "flex", flexDirection: "column", gap: compact ? 10 : 14 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        {compact ? null : <><button type="button" data-cl-back="" onClick={onBack} {...down} style={{ ...btn, color: DIM }}><ArrowLeft size={13} />Lanterns</button>
        <span style={{ color: DIM, font: `700 13px ${SANS}` }}>› <span style={{ color: ringCol }}>{c.ring}</span> ›</span>
        <span style={{ color: INK, font: `800 24px ${SANS}` }}>{c.emoji} {c.name}</span></>}
        <span style={{ color: DIM, font: `600 12px ${SANS}` }}>{c.level} · your game read {c.gameRead}</span>
        <span style={{ flex: 1 }} />
        <input ref={picker} type="file" accept=".json,application/json" hidden data-cl-file="" onChange={(e) => void openFile(e.target.files?.[0])} />
        {inFile ? <><button type="button" data-cl-open="" title={`Open ${c.tuningFile} so Save keeps your other durations`} onClick={() => picker.current?.click()} {...down} style={btn}><FileUp size={13} />{file ? file.name : "Open my tuning file"}</button>
        <button type="button" data-cl-save="" title="Download lanternring-tuning.json with the game-file sliders in it" onClick={save} {...down}
          style={{ ...btn, border: `1px solid ${RED}`, background: `${RED}22` }}><Download size={13} />Save to game{fileChanged.length ? ` · ${fileChanged.length}` : ""}</button></> : null}
        <button type="button" data-cl-wish="" title="The mod-code and new settings you changed, for a mod chat to wire in" disabled={!wish.settings.length}
          onClick={() => download(`constructlab-${c.id}-wishlist.json`, JSON.stringify(wish, null, 2))} {...down} style={{ ...btn, opacity: wish.settings.length ? 1 : 0.45 }}>Wish list · {wish.settings.length}</button>
        <button type="button" data-cl-reset="" title="Every slider back to your game" onClick={() => setV(gameValues(c))} {...down} style={{ ...btn, color: DIM }}><RotateCcw size={13} />My game</button>
      </div>
      <Picker now={c.id} onPick={onPick} />
      {said ? <span data-cl-said="" style={{ color: INK, font: `600 12.5px ${SANS}` }}>{said}</span> : null}
      <div style={{ display: "grid", gridTemplateColumns: compact ? "1fr" : "minmax(300px, 380px) 1fr", gap: compact ? 12 : 18, alignItems: "start" }}>
        <div data-cl-settings="" style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: compact ? undefined : "calc(100vh - 220px)", overflowY: "auto", paddingRight: 4 }}>
          {c.groups.map((g) => {
            const list = c.settings.filter((s) => s.group === g.id);
            const isOpen = open.includes(g.id);
            const moved = list.filter((s) => Math.abs((v[s.key] ?? s.game) - s.game) > 1e-9).length;
            return (
              <div key={g.id} data-cl-group={g.id} style={{ borderRadius: 11, border: `1px solid ${EDGE}`, background: "rgba(10,8,26,0.45)" }}>
                <button type="button" data-cl-group-toggle={g.id} aria-expanded={isOpen} onClick={() => setOpen(isOpen ? open.filter((x) => x !== g.id) : [...open, g.id])} {...down}
                  style={{ ...press, display: "flex", alignItems: "center", gap: 8, width: "100%", height: 34, padding: "0 12px", border: "none", background: "transparent", color: INK, font: `800 13.5px ${SANS}`, textAlign: "left" }}>
                  <span style={{ color: DIM, width: 10 }}>{isOpen ? "▾" : "▸"}</span>{g.label}
                  <span style={{ color: DIM, font: `600 11px ${SANS}` }}>{list.length}</span>
                  {moved ? <span style={{ color: RED, font: `700 11px ${SANS}` }}>{moved} changed</span> : null}
                </button>
                {isOpen ? list.map((s) => <Row key={s.key} s={s} value={v[s.key] ?? s.game} onGrab={grab} onChange={(n) => setV((old) => ({ ...old, [s.key]: n }))} />) : null}
              </div>
            );
          })}
        </div>
        {/* 🫨 FEELPACK: one column (over the sandbox): the construct first, its sliders under it */}
        <div style={{ display: "flex", flexDirection: "column", gap: 16, minWidth: 0, order: compact ? -1 : 0 }}>
          {c.form ? <Forming c={c} v={later} /> : null}
          {ram ? <><Strip c={c} v={later} ghost={ghost} />
          <Loop c={c} v={later} /></> : null}
        </div>
      </div>
    </div>
  );
}

export default ConstructLab;
