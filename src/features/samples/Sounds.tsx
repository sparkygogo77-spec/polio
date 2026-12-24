"use client";
import * as React from "react";
import { DIM, Key, Row, SANS, Slide } from "./ui";

/** A sound as its own shape: press anywhere on it to play from there. */
function Wave({ src, label, words }: { src: string; label: string; words?: string }) {
  const audio = React.useRef<HTMLAudioElement>(null);
  const [bars, setBars] = React.useState<number[]>([]);
  const [at, setAt] = React.useState(0);
  const [on, setOn] = React.useState(false);
  const [bad, setBad] = React.useState(false);
  React.useEffect(() => {
    let dead = false;
    void (async () => {
      try {
        const raw = await (await fetch(src)).arrayBuffer(), v = new DataView(raw);
        let p = 12; while (p < raw.byteLength - 8 && v.getUint32(p) !== 0x64617461) p += 8 + v.getUint32(p + 4, true);
        const s = new Int16Array(raw.slice(p + 8, p + 8 + Math.floor((raw.byteLength - p - 8) / 2) * 2)), n = 90, step = Math.floor(s.length / n);
        const out = Array.from({ length: n }, (_, i) => { let m = 0; for (let j = i * step; j < (i + 1) * step; j += 4) m = Math.max(m, Math.abs(s[j]!)); return m / 32768; });
        if (!dead) setBars(out);
      } catch { if (!dead) setBad(true); }
    })();
    return () => { dead = true; };
  }, [src]);
  React.useEffect(() => {
    if (!on) return;
    let raf = 0; const f = () => { const a = audio.current; if (a?.duration) setAt(a.currentTime / a.duration); raf = requestAnimationFrame(f); }; f();
    return () => cancelAnimationFrame(raf);
  }, [on]);
  const play = () => { void audio.current?.play().catch(() => setBad(true)); };
  return (<>
    <audio ref={audio} src={src} preload="metadata" onPlay={() => setOn(true)} onPause={() => setOn(false)} onEnded={() => { setOn(false); setAt(0); }} />
    <div aria-hidden onClick={(e) => { const a = audio.current, b = e.currentTarget.getBoundingClientRect(); if (a?.duration) { a.currentTime = ((e.clientX - b.left) / b.width) * a.duration; play(); } }} style={{ height: 110, display: "flex", alignItems: "center", gap: 2, cursor: "pointer" }}>
      {bars.map((b, i) => <i key={i} style={{ flex: 1, height: `${Math.max(3, b * 100)}%`, borderRadius: 2, background: i / bars.length < at ? "#ffd84d" : "#5ce1d0" }} />)}
    </div>
    <Row><Key on={on} colour="#5ce1d0" aria-label={`${on ? "Stop" : "Play"} ${label}`} onClick={() => (on ? audio.current?.pause() : play())}>{on ? "Stop" : "Play"}</Key>{bad ? <span style={{ font: `600 12.5px ${SANS}` }}>It could not be played here.</span> : null}</Row>
    {words ? <p style={{ margin: 0, font: `500 13.5px/1.5 ${SANS}`, color: DIM }}>{words}</p> : null}
  </>);
}
export const SoundEffect = () => <Wave src="/samples/cave.wav" label="the cave" />;
export const Voice = () => <Wave src="/samples/voice.wav" label="the words" words="A desert village of three sandstone towers stands on a cut open cliff. Under it, a spider waits in a lit cave." />;

/* Rows top to bottom: a desert scale, then the low note and the feet. */
const ROWS = [{ n: "High", hz: 659.26 }, { n: "Light", hz: 622.25 }, { n: "Tower", hz: 523.25 }, { n: "Sand", hz: 493.88 }, { n: "Cave", hz: 164.81 }, { n: "Feet", hz: 0 }];
const START = ["1...........1...", "..1.......1...1.", "....1...1.......", "......1...1.1...", "1.......1.......", "..11..1...11.111"];
const COLOUR = ["#ffd84d", "#ffb85c", "#ff9d5c", "#ff6fae", "#b58cff", "#5ce1d0"];
export function Tune() {
  const [grid, setGrid] = React.useState(() => START.map((r) => [...r].map((c) => c === "1")));
  const [on, setOn] = React.useState(false);
  const [step, setStep] = React.useState(-1);
  const [pace, setPace] = React.useState(104);
  const live = React.useRef({ grid, pace }); live.current = { grid, pace };
  React.useEffect(() => {
    if (!on) { setStep(-1); return; }
    const ctx = new AudioContext(), out = ctx.createGain(); out.gain.value = 0.25; out.connect(ctx.destination); void ctx.resume();
    const hiss = ctx.createBuffer(1, 1200, ctx.sampleRate); hiss.getChannelData(0).forEach((_, i, a) => { a[i] = (Math.random() * 2 - 1) * Math.exp(-i / 180); });
    let i = 0, next = ctx.currentTime + 0.06; const shown = new Set<ReturnType<typeof setTimeout>>();
    const tick = () => {
      while (next < ctx.currentTime + 0.15) {
        const s = i % 16, t = next;
        ROWS.forEach((r, k) => {
          if (!live.current.grid[k]![s]) return;
          const g = ctx.createGain(); g.connect(out);
          if (!r.hz) { const b = ctx.createBufferSource(); b.buffer = hiss; b.connect(g); b.start(t); return; }
          const o = ctx.createOscillator(), len = r.hz < 200 ? 0.9 : 0.4; o.type = r.hz < 200 ? "sine" : "triangle"; o.frequency.value = r.hz;
          g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(r.hz < 200 ? 0.9 : 0.6, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g); o.start(t); o.stop(t + len + 0.02);
        });
        const h = setTimeout(() => { shown.delete(h); setStep(s); }, Math.max(0, (t - ctx.currentTime) * 1000)); shown.add(h);
        next += 60 / live.current.pace / 4; i++;
      }
    };
    tick(); const id = setInterval(tick, 40);
    return () => { clearInterval(id); shown.forEach((h) => clearTimeout(h)); shown.clear(); void ctx.close(); };
  }, [on]);
  return (<>
    <div style={{ display: "grid", gap: 4 }}>
      {ROWS.map((r, k) => (
        <div key={r.n} style={{ display: "grid", gridTemplateColumns: "50px repeat(16, minmax(0, 1fr))", gap: 4, alignItems: "center" }}>
          <span style={{ font: `600 12.5px ${SANS}` }}>{r.n}</span>
          {grid[k]!.map((v, s) => <button key={s} type="button" aria-pressed={v} aria-label={`${r.n}, beat ${s + 1}`} onClick={() => setGrid((g) => g.map((x, a) => (a === k ? x.map((y, b) => (b === s ? !y : y)) : x)))} style={{ height: 25, padding: 0, cursor: "pointer", borderRadius: 4, border: `1px solid ${s === step ? "#fff" : "rgba(190,200,255,.18)"}`, background: v ? COLOUR[k] : s % 4 ? "rgba(140,160,255,.06)" : "rgba(140,160,255,.15)" }} />)}
        </div>
      ))}
    </div>
    <Row style={{ flexWrap: "nowrap" }}><Key on={on} colour="#5ce1d0" onClick={() => setOn((x) => !x)}>{on ? "Stop" : "Play"}</Key><Key onClick={() => setGrid(ROWS.map(() => Array(16).fill(false)))}>Clear</Key><Slide label="Pace" value={pace} min={60} max={180} set={setPace} /></Row>
  </>);
}
