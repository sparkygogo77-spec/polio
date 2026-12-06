"use client";
/**
 * 💡 RIMLIGHT settings: the chat pane's light ring, every part of it in J's hand. Six takes (close to bold) shown as live
 * samples in red, blue and green; red's blink, blue's breath, the sweep that loads a ring in (speed, where it starts,
 * which way, several points at once) and green's time-out and hide rule. Kept in this browser (`rim.ts#RIM_KEY`).
 */
import * as React from "react";
import { LIMITS, MAX_STARTS, RIM_WORD, START_ATS, TAKES, type Dir, type RimPrefs, type RimState, type Start, type StartAt } from "./rim";
import { RimLight, resetRim, setRim, useRimPrefs } from "./RimLight";

const row: React.CSSProperties = { display: "flex", alignItems: "center", gap: 8, fontSize: 12 };
const lab: React.CSSProperties = { width: 92, flexShrink: 0, opacity: 0.85 };
const btn = (on: boolean): React.CSSProperties => ({ padding: "2px 7px", borderRadius: 6, fontSize: 11.5, fontWeight: 700, cursor: "pointer", color: on ? "#04121c" : "inherit", background: on ? "#ffd98a" : "rgba(255,255,255,.08)", border: "1px solid rgba(255,255,255,.2)" });

function Num({ k, label, unit, step, p }: { k: keyof typeof LIMITS; label: string; unit: string; step: number; p: RimPrefs }) {
  const [lo, hi] = LIMITS[k];
  const v = p[k as keyof RimPrefs] as number;
  return (
    <label style={row} data-rim-setting={k}>
      <span style={lab}>{label}</span>
      <input type="range" min={lo} max={hi} step={step} value={v} onChange={(e) => setRim({ [k]: Number(e.target.value) } as Partial<RimPrefs>)} style={{ flex: 1, minWidth: 0 }} />
      <span style={{ width: 54, textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{Number.isInteger(step) ? v : v.toFixed(2).replace(/\.?0+$/, "")}{unit}</span>
    </label>
  );
}

function Sample({ state, p, take }: { state: RimState; p: RimPrefs; take: RimPrefs["take"] }) {
  return (
    <span style={{ position: "relative", display: "block", height: 26, borderRadius: 6, background: "rgba(10,10,40,.7)" }}>
      <RimLight state={state} prefs={{ ...p, take, starts: p.starts }} size={{ w: 74, h: 26 }} now={Date.now() - 4 * 60000} lastSeen={new Date(Date.now() - 4 * 60000).toISOString()} />
    </span>
  );
}

export function RimSettings() {
  const p = useRimPrefs();
  const [replay, setReplay] = React.useState(0);
  const setStart = (i: number, patch: Partial<Start>) => setRim({ starts: p.starts.map((s, j) => (j === i ? { ...s, ...patch } : s)) });
  return (
    <section data-rim-settings="" style={{ display: "flex", flexDirection: "column", gap: 7, padding: "8px 10px", fontSize: 12 }}>
      <div style={{ ...row, justifyContent: "space-between" }}>
        <b style={{ fontSize: 13 }}>Chat light ring</b>
        <span style={{ display: "flex", gap: 5 }}>
          <button type="button" style={btn(p.on)} aria-pressed={p.on} onClick={() => setRim({ on: !p.on })}>{p.on ? "On" : "Off"}</button>
          <button type="button" style={btn(false)} onClick={() => setReplay((n) => n + 1)} title="Play the load-in again on the samples">Replay</button>
          <button type="button" style={btn(false)} onClick={resetRim}>Reset</button>
        </span>
      </div>
      <p style={{ margin: 0, opacity: 0.75, lineHeight: 1.35 }}>{RIM_WORD.blink}. {RIM_WORD.breathe}. {RIM_WORD.wait}.</p>

      <div data-rim-takes="" key={replay} style={{ display: "grid", gridTemplateColumns: "1fr", gap: 5 }}>
        {TAKES.map((t) => (
          <button key={t.key} type="button" data-rim-take-pick={t.key} aria-pressed={p.take === t.key} onClick={() => setRim({ take: t.key })} title={t.gives}
            style={{ textAlign: "left", padding: 5, borderRadius: 8, cursor: "pointer", color: "inherit", background: p.take === t.key ? "rgba(255,217,138,.14)" : "rgba(255,255,255,.04)", border: `1px solid ${p.take === t.key ? "#ffd98a" : "rgba(255,255,255,.14)"}` }}>
            <span style={{ display: "block", fontWeight: 800, fontSize: 11.5, marginBottom: 3 }}>{t.label}</span>
            <span style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 6 }}>
              <Sample state="need" p={p} take={t.key} /><Sample state="work" p={p} take={t.key} /><Sample state="rest" p={p} take={t.key} />
            </span>
            <span style={{ display: "block", fontSize: 10.5, opacity: 0.7, marginTop: 3, lineHeight: 1.3 }}>{t.gives}</span>
          </button>
        ))}
      </div>

      <b style={{ marginTop: 4 }}>Red: blink</b>
      <Num k="blinkSec" label="Length" unit=" s" step={0.1} p={p} />
      <Num k="blinkLow" label="Dimmest" unit="" step={0.05} p={p} />
      <Num k="blinkHigh" label="Brightest" unit="" step={0.05} p={p} />
      <b style={{ marginTop: 4 }}>Blue: breathing</b>
      <Num k="breathSec" label="One breath" unit=" s" step={0.1} p={p} />
      <Num k="breathLow" label="Dimmest" unit="" step={0.05} p={p} />
      <b style={{ marginTop: 4 }}>Loading in</b>
      <Num k="loadSec" label="Speed" unit=" s" step={0.1} p={p} />
      {p.starts.map((s, i) => (
        <div key={i} style={row} data-rim-start={i}>
          <span style={lab}>Start {i + 1}</span>
          <select value={s.at} onChange={(e) => setStart(i, { at: e.target.value as StartAt })} style={{ flex: 1, minWidth: 0, background: "rgba(0,0,0,.4)", color: "inherit", borderRadius: 5 }}>
            {START_ATS.map((a) => <option key={a} value={a}>{a.replace("-", " ")}</option>)}
          </select>
          {(["cw", "ccw"] as Dir[]).map((d) => <button key={d} type="button" style={btn(s.dir === d)} onClick={() => setStart(i, { dir: d })} title={d === "cw" ? "Runs clockwise" : "Runs anticlockwise"}>{d === "cw" ? "↻" : "↺"}</button>)}
          <button type="button" style={btn(false)} disabled={p.starts.length < 2} onClick={() => setRim({ starts: p.starts.filter((_, j) => j !== i) })} aria-label="Take this start away">×</button>
        </div>
      ))}
      {p.starts.length < MAX_STARTS ? <button type="button" style={{ ...btn(false), alignSelf: "flex-start" }} onClick={() => setRim({ starts: [...p.starts, { at: "left", dir: "cw" }] })}>+ Another start</button> : null}
      <b style={{ marginTop: 4 }}>Green: time-out</b>
      <Num k="waitMin" label="Lit for" unit=" min" step={1} p={p} />
      <label style={row}><input type="checkbox" checked={p.hideIdle} onChange={(e) => setRim({ hideIdle: e.target.checked })} /><span>Hide an idle chat with no question once its time is up</span></label>
      <Num k="hideMin" label="Then hide after" unit=" min" step={1} p={p} />
    </section>
  );
}
