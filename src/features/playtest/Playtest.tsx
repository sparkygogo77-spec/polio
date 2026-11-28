"use client";
/**
 * 🎮 PLAYTEST part 2 and 3: the Play window. The web swing in 1st person, played with the mouse and keys, in one of
 * four small scenes, with the live numbers in a corner. Opened by Play in a model's bottom row (beside 1st / 3rd).
 * Esc gives the mouse back; Esc again (or ✕) closes.
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { RotateCcw, X } from "lucide-react";
import { SCENES, type SceneName } from "./physics";
import type { PlayStage } from "./PlayStage";

type Numbers = { speed: number; height: number; line: number | null; swingDeg: number | null; note: string; held: string | null };
const chip: React.CSSProperties = { height: 22, padding: "0 7px", borderRadius: 5, fontSize: 11, fontWeight: 600, color: "#fff", border: "1px solid rgba(255,255,255,.2)", whiteSpace: "nowrap" };
const ON = "rgba(63,182,255,.38)";

export function Playtest({ onClose, first = "tower" }: { onClose: () => void; first?: SceneName }) {
  const host = React.useRef<HTMLDivElement>(null);
  const stage = React.useRef<PlayStage | null>(null);
  const [name, setName] = React.useState<SceneName>(first);
  const [n, setN] = React.useState<Numbers | null>(null);
  const [locked, setLocked] = React.useState(false);

  React.useEffect(() => {
    let st: PlayStage | null = null, gone = false;
    void import("./PlayStage").then(({ PlayStage }) => {
      if (gone || !host.current) return;
      st = new PlayStage(host.current, first);
      stage.current = st;
      (window as unknown as { __playtest?: PlayStage }).__playtest = st;
    });
    const t = window.setInterval(() => {
      const s = stage.current;
      if (!s) return;
      setN(s.readout());
      setLocked(s.locked());
    }, 100);
    return () => { gone = true; window.clearInterval(t); st?.dispose(); stage.current = null; delete (window as unknown as { __playtest?: PlayStage }).__playtest; };
  }, [first]);

  /* Esc with the mouse free closes the window (with the mouse held, the browser's Esc lets it go first). */
  React.useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape" && !stage.current?.locked()) onClose(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);

  const pick = (s: SceneName) => { setName(s); stage.current?.load(s); };
  const f1 = (v: number | null | undefined, u = "") => (v === null || v === undefined ? "–" : `${v.toFixed(1)}${u}`);

  return createPortal(
    <div data-playtest="" role="dialog" aria-label="Play the web swing" className="fixed inset-0" style={{ zIndex: 2147483000, background: "#000", fontFamily: "Inter, system-ui, sans-serif" }}
      onPointerDown={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
      <div ref={host} className="absolute inset-0" />
      {/* The game's crosshair, dead centre. */}
      <div data-playtest-crosshair="" className="pointer-events-none absolute left-1/2 top-1/2" style={{ width: 16, height: 16, transform: "translate(-50%,-50%)" }}>
        <div style={{ position: "absolute", left: 0, top: 7, width: 16, height: 2, background: "#fff", boxShadow: "0 0 0 1px rgba(0,0,0,.55)" }} />
        <div style={{ position: "absolute", left: 7, top: 0, width: 2, height: 16, background: "#fff", boxShadow: "0 0 0 1px rgba(0,0,0,.55)" }} />
      </div>
      {/* Scenes, start again, close. */}
      <div className="absolute left-3 top-3 flex items-center gap-1" style={{ padding: "3px 4px", borderRadius: 7, background: "rgba(10,6,20,.82)", border: "1px solid rgba(255,255,255,.22)" }}>
        {SCENES.map((s) => (
          <button key={s.name} type="button" data-playtest-scene={s.name} aria-pressed={name === s.name} className="tactile" style={{ ...chip, background: name === s.name ? ON : "rgba(255,255,255,.08)" }} onClick={() => pick(s.name)}>{s.label}</button>
        ))}
        <button type="button" data-playtest-reset="" title="Start again (R)" className="tactile inline-flex items-center" style={{ ...chip, background: "rgba(255,255,255,.08)" }} onClick={() => stage.current?.reset()}><RotateCcw style={{ width: 12, height: 12 }} /></button>
        <button type="button" data-playtest-close="" title="Close (Esc)" className="tactile inline-flex items-center" style={{ ...chip, background: "rgba(255,255,255,.08)" }} onClick={onClose}><X style={{ width: 12, height: 12 }} /></button>
      </div>
      {/* The live numbers, small, top right. */}
      <div data-playtest-numbers="" className="pointer-events-none absolute right-3 top-3" style={{ padding: "5px 8px", borderRadius: 7, background: "rgba(10,6,20,.78)", border: "1px solid rgba(255,255,255,.22)", color: "#fff", fontSize: 11, lineHeight: "16px", fontVariantNumeric: "tabular-nums", minWidth: 150 }}>
        <div>speed <b data-n="speed">{f1(n?.speed)}</b> blocks/s</div>
        <div>height <b data-n="height">{f1(n?.height)}</b> blocks</div>
        <div>line <b data-n="line">{f1(n?.line)}</b>{n?.line != null ? " blocks" : ""}</div>
        <div>swing <b data-n="swing">{f1(n?.swingDeg, "°")}</b></div>
        {n?.note ? <div style={{ color: "#ffcf5d" }}>{n.note}</div> : null}
      </div>
      {/* How to play, until the mouse is taken. */}
      {!locked ? (
        <div data-playtest-help="" className="pointer-events-none absolute left-1/2 -translate-x-1/2" style={{ bottom: 24, padding: "6px 10px", borderRadius: 7, background: "rgba(10,6,20,.82)", border: "1px solid rgba(255,255,255,.22)", color: "#fff", fontSize: 12, whiteSpace: "nowrap" }}>
          Click to play · WASD walk · Ctrl sprint · Space jump · hold left click: web · Shift: reel in · R: again · Esc: mouse back
        </div>
      ) : null}
    </div>,
    document.body,
  );
}
