"use client";
/**
 * 🏮 CHARGE: the slim pane beside Play: one line a setting (label, slider, value), groups that fold. Every change acts at
 * once and is kept in this browser (`play/charge.ts`).
 */
import * as React from "react";
import { viewInterval } from "@/core/lib/atRest";
import { createPortal } from "react-dom";
import { MODELS, TAKES, type ChargeRig } from "@/features/play/chargeRig";
import { RANGES, chargeSettings, gameValues, onCharge, setCharge, times, type ChargeSettings } from "@/features/play/charge";

type Num = keyof typeof RANGES;
const row: React.CSSProperties = { display: "flex", alignItems: "center", gap: 6, height: 22 };
const name: React.CSSProperties = { width: 56, flex: "none", opacity: 0.85 };
const btn: React.CSSProperties = { background: "rgba(255,255,255,.1)", borderRadius: 5, padding: "1px 6px" };
const on: React.CSSProperties = { ...btn, background: "rgba(93,255,168,.35)" };

function Slide({ id, label, value, digits = 2, unit = "" }: { id: Num; label: string; value: number; digits?: number; unit?: string }) {
  const [min, max] = RANGES[id];
  return (
    <label style={row}>
      <span style={name}>{label}</span>
      <input type="range" data-charge={id} min={min} max={max} step={max - min > 20 ? 1 : 0.01} value={value} style={{ flex: 1, minWidth: 0, accentColor: "#5dffa8" }}
        onChange={(e) => setCharge({ [id]: Number(e.target.value) })} onPointerUp={(e) => e.currentTarget.blur()} />
      <span style={{ width: 34, flex: "none", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{value.toFixed(digits)}{unit}</span>
    </label>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details open>
      <summary style={{ cursor: "pointer", fontWeight: 600, padding: "3px 0" }}>{title}</summary>
      {children}
    </details>
  );
}

/** The lab's slot: its width and how far down it starts: under the focus head (top 38), and under the rating corner with
 * Models here open (RateCorner says where it ends and never looks at this pane). */
const LAB_W = 208;
const LAB_TOP = "max(72px, var(--rate-corner-bottom, 0px))";

export function ChargePane({ host, rig }: { host: HTMLElement; rig: () => ChargeRig | null }) {
  const [, tick] = React.useReducer((n: number) => n + 1, 0);
  /* 🎡 WHEELBACK (J, 12 Dec: "why is the menu doing this on the right"): shut until pressed; its settings are the wheel's Held. */
  const [folded, setFolded] = React.useState(true);
  /* 🧱 SANDFIX2 (J: "overlapping layouts should be an instant no no"): the lab has its own slot, the column left of the take
     pane (`--pane-right` on the model's box), under the focus head. It tells the box how wide it is (`--lab-w`: the hotbar
     centres in what is left) and stops short of the bars along the bottom, so it never lies over another panel. */
  const [maxH, setMaxH] = React.useState(360), pane = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const root = host.closest<HTMLElement>("[data-float-model]") ?? host;
    const fit = () => {
      const h = host.getBoundingClientRect();
      let low = h.bottom;
      root.querySelectorAll<HTMLElement>("[data-model-board-foot],[data-model-board-markup]").forEach((b) => { const r = b.getBoundingClientRect(); if (r.height > 0) low = Math.min(low, r.top); });
      setMaxH(Math.max(28, Math.floor(low - (pane.current?.getBoundingClientRect().top ?? h.top + 72) - 8)));
    };
    fit();
    const off = onCharge(tick), timer = viewInterval(() => { tick(); fit(); }, 200);
    return () => { off(); window.clearInterval(timer); root.style.removeProperty("--lab-w"); };
  }, [host]);
  React.useEffect(() => {
    const root = host.closest<HTMLElement>("[data-float-model]") ?? host;
    root.style.setProperty("--lab-w", `${(folded ? 96 : LAB_W) + 8}px`);
  }, [host, folded]);
  const s: ChargeSettings = chargeSettings();
  const take = TAKES.find((t) => t.id === s.take) ?? TAKES[0]!;
  const t = times(take, s);
  const r = rig();
  const playing = r?.charger.mode === "play";
  const act = (f: (c: ChargeRig["charger"]) => void) => { const now = rig(); if (now) { f(now.charger); now.wake(); tick(); } };
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  return createPortal(
    <div ref={pane} data-charge-pane="" onPointerDown={stop} onWheel={stop} onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); }}
      style={{ position: "absolute", top: LAB_TOP, right: "var(--pane-right, 8px)", width: folded ? 96 : LAB_W, maxHeight: maxH, overflowY: "auto", zIndex: 30, padding: "4px 8px", borderRadius: 8, background: "rgba(10,14,18,.82)", color: "#e8f2ec", fontSize: 11 }}>
      <button type="button" data-charge-fold="" aria-expanded={!folded} style={{ fontWeight: 700 }} onClick={() => setFolded((f) => !f)}>🏮 Charge {folded ? "▸" : "▾"}</button>
      {folded ? null : (
        <>
          <div style={row}>
            <button type="button" data-charge-play="" style={playing ? on : btn} onClick={() => act((c) => (playing ? c.pause() : c.play()))}>{playing ? "Pause" : "Play"}</button>
            <button type="button" data-charge-loop="" aria-pressed={s.loop} style={s.loop ? on : btn} onClick={() => setCharge({ loop: !s.loop })}>Loop</button>
            <input type="range" data-charge="scrub" aria-label="Scrub" min={0} max={1} step={0.001} value={r?.charger.progress(take, s) ?? 0} style={{ flex: 1, minWidth: 0, accentColor: "#5dffa8" }}
              onChange={(e) => act((c) => c.scrub(take, s, Number(e.target.value)))} onPointerUp={(e) => e.currentTarget.blur()} />
          </div>
          <Slide id="speed" label="Speed" value={s.speed} unit="×" />
          {/* 🔨 ANVIL (J, 11 Dec: "lets fix the menu layout here there is a ton of overlap"): these words wrap, so the row is as tall as they are */}
          <span style={{ display: "block", lineHeight: 1.3, padding: "2px 0 4px", opacity: 0.85 }} data-charge-controls="">Charge as in the game: hold left + right click together</span>
          <label style={row}><span style={name}>Take</span>
            <select data-charge="take" value={take.id} style={{ flex: 1, minWidth: 0, background: "#141b20" }} onChange={(e) => { act((c) => c.stop()); setCharge({ take: e.target.value, charge: null, hold: null, release: null }); e.target.blur(); }}>
              {TAKES.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
            </select>
          </label>
          <label style={row}><span style={name}>Lantern</span>
            <select data-charge="model" value={s.model} style={{ flex: 1, minWidth: 0, background: "#141b20" }} onChange={(e) => { setCharge({ model: e.target.value }); e.target.blur(); }}>
              {MODELS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
            </select>
          </label>
          <Group title="Timing">
            <Slide id="charge" label="Charge" value={t.charge} digits={1} unit="s" />
            <Slide id="hold" label="Hold" value={t.hold} digits={1} unit="s" />
            <Slide id="release" label="Release" value={t.release} digits={1} unit="s" />
          </Group>
          <Group title="Light">
            <Slide id="glow" label="Glow" value={s.glow} unit="×" />
            <label style={row}><span style={name}>Colour</span><input type="color" data-charge="colour" value={s.colour} style={{ flex: 1, height: 18 }} onChange={(e) => setCharge({ colour: e.target.value })} /></label>
            <Slide id="reach" label="Reach" value={s.reach} digits={0} />
            <Slide id="motes" label="Motes" value={s.motes} />
          </Group>
          <Group title="Arm">
            <Slide id="shake" label="Shake" value={s.shake} unit="×" />
            <Slide id="raise" label="Raise" value={s.raise} />
            <Slide id="gripX" label="Grip →" value={s.gripX} />
            <Slide id="gripY" label="Grip ↑" value={s.gripY} />
            <Slide id="gripZ" label="Grip ↓z" value={s.gripZ} />
            <Slide id="turn" label="Turn" value={s.turn} digits={0} unit="°" />
          </Group>
          <Group title="View">
            <div style={row}>
              <button type="button" data-charge-view="fp" aria-pressed={s.view === "fp"} style={s.view === "fp" ? on : btn} onClick={() => setCharge({ view: "fp" })}>First person</button>
              <button type="button" data-charge-view="shoulder" aria-pressed={s.view === "shoulder"} style={s.view === "shoulder" ? on : btn} onClick={() => setCharge({ view: "shoulder" })}>Over shoulder</button>
            </div>
            <Slide id="dist" label="Distance" value={s.dist} digits={1} />
            <Slide id="side" label="Side" value={s.side} />
          </Group>
          <button type="button" data-charge-game="" style={{ ...btn, margin: "4px 0 2px", width: "100%" }} onClick={gameValues}>Game values</button>
        </>
      )}
    </div>,
    host,
  );
}
