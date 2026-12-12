"use client";
import * as React from "react";
import { Key, MADE, PIC, RATIO, Row, SPOTS, Slide, copyWord, fill, picBox, useCopy, SANS } from "./ui";

/* ---- Drawing: the picture drawn again from plain shapes, 700 by 330 ---- */
const tower = (x: number, y: number, w: number, h: number) => (
  <g key={x}>
    <path d={`M${x} ${y + 8}v-8h${w / 5}v8h${w / 5}v-8h${w / 5}v8h${w / 5}v-8h${w / 5}v${h}h${-w}z`} fill="#d9c384" />
    <path d={`M${x + w} ${y}l10 5v${h - 5}h-10z`} fill="#a8935c" />
    <rect x={x + w / 2 - 4} y={y + 22} width="8" height="9" fill="#2b2a3a" />
  </g>
);
const tree = (x: number, y: number, s = 1) => (
  <g key={x} transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-4 50V30H4V16H14V-4H22V20H12V34H4V50Z" fill="#4a3a33" /><path d="M-12 -14H46V-4H54V4H-20V-6H-12Z" fill="#4f7d24" /><path d="M-2 -20H36V-14H-2Z" fill="#6b9c31" />
  </g>
);
const LAYERS: { id: string; name: string; art: React.ReactNode }[] = [
  { id: "sky", name: "Sky", art: <><rect width="700" height="330" fill="#9cc8ef" /><path d="M470 40h90v10h34v10H440V50h30zM60 62h70v8h24v8H40v-8h20z" fill="#e5f2fc" /></> },
  { id: "trees", name: "Trees", art: <>{[tree(112, 100), tree(206, 100, 0.8), tree(252, 104), tree(318, 102, 0.8), tree(470, 96, 1.05), tree(606, 112, 0.9)]}</> },
  { id: "land", name: "Land", art: <><path d="M84 146H240V130H640V150H700V330H110Z" fill="#6f9c34" /><path d="M84 146H240V196H140V184H90Z" fill="#6e4526" /><path d="M240 158H700V196H640V220H600V204H410V190H300V200H240Z" fill="#d9c79a" /><path d="M90 184H140V196H240V200H300V190H410V204H600V220H640V196H700V330H110Z" fill="#6c6a67" /><path d="M150 224h9v9h-9zM400 216h9v9h-9zM516 270h9v9h-9zM290 276h9v9h-9zM610 250h9v9h-9zM210 300h9v9h-9z" fill="#4b4a48" /></> },
  { id: "towers", name: "Towers", art: <>{[tower(308, 118, 42, 62), tower(430, 122, 36, 46), tower(532, 116, 42, 52)]}</> },
  { id: "cave", name: "Cave", art: <><path d="M204 216H244V208H300V212H356V240H220V232H204Z" fill="#26242b" /><path d="M204 232H356V240H204Z" fill="#8b8782" /><circle cx="346" cy="216" r="30" fill="#ffb347" opacity=".35" /><rect x="342" y="210" width="9" height="11" fill="#ffd98a" /></> },
  { id: "spider", name: "Spider", art: <g fill="none" stroke="#1a0f10" strokeWidth="2.4"><path d="M326 230l-7-8-5 14M330 230l-5-10-5 16M338 230l5-10 6 16M342 230l7-8 6 14" /><rect x="325" y="226" width="19" height="10" fill="#341718" stroke="none" /><rect x="339" y="228" width="3" height="3" fill="#ff4b3a" stroke="none" /></g> },
];
export function Drawing() {
  const [off, setOff] = React.useState<string[]>([]);
  return (<>
    <svg viewBox="0 0 700 330" role="img" aria-label="The village, drawn from shapes" style={{ width: "100%", borderRadius: 8, display: "block" }}>{LAYERS.filter((l) => !off.includes(l.id)).map((l) => <g key={l.id} data-layer={l.id}>{l.art}</g>)}</svg>
    <Row>{LAYERS.map((l) => <Key key={l.id} on={!off.includes(l.id)} colour="#ff9d5c" onClick={() => setOff((o) => (o.includes(l.id) ? o.filter((x) => x !== l.id) : [...o, l.id]))}>{l.name}</Key>)}</Row>
  </>);
}

export function Retouch() {
  const [at, setAt] = React.useState(50);
  return (
    <div style={picBox}>
      <img src={PIC} alt="The picture as it was" style={fill} />
      <img src="/samples/night.webp" alt="The same picture at night" style={{ ...fill, clipPath: `inset(0 0 0 ${at}%)` }} />
      <span aria-hidden style={{ position: "absolute", top: 0, bottom: 0, left: `calc(${at}% - 1.5px)`, width: 3, background: "#ffd98a", pointerEvents: "none" }} />
      <input type="range" min={0} max={100} value={at} aria-label="Day to night" onChange={(e) => setAt(Number(e.target.value))} style={{ ...fill, opacity: 0, cursor: "ew-resize", margin: 0 }} />
    </div>
  );
}

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const INKS = [...MADE.palette, "#6b9c31", "#d9c79a", "#6e4526", "#ffb85c", "#26242b"].map(rgb);
export function Pixels() {
  const ref = React.useRef<HTMLCanvasElement>(null);
  const [wide, setWide] = React.useState(96);
  const [img, setImg] = React.useState<HTMLImageElement | null>(null);
  React.useEffect(() => { const i = new Image(); i.onload = () => setImg(i); i.src = PIC; return () => { i.onload = null; }; }, []);
  React.useEffect(() => {
    const c = ref.current, g = c?.getContext("2d", { willReadFrequently: true });
    if (!c || !g || !img) return;
    c.width = wide; c.height = Math.round(wide / RATIO);
    g.drawImage(img, 0, 0, c.width, c.height);
    const d = g.getImageData(0, 0, c.width, c.height), p = d.data;
    for (let i = 0; i < p.length; i += 4) {
      let best = INKS[0]!, far = Infinity;
      for (const k of INKS) { const n = (k[0]! - p[i]!) ** 2 + (k[1]! - p[i + 1]!) ** 2 + (k[2]! - p[i + 2]!) ** 2; if (n < far) { far = n; best = k; } }
      p[i] = best[0]!; p[i + 1] = best[1]!; p[i + 2] = best[2]!;
    }
    g.putImageData(d, 0, 0);
  }, [img, wide]);
  return (<>
    <canvas ref={ref} role="img" aria-label="The village as pixel art" style={{ width: "100%", aspectRatio: String(RATIO), imageRendering: "pixelated", borderRadius: 8, display: "block" }} />
    <Slide label="Pixels across" value={wide} min={32} max={220} step={4} set={setWide} />
  </>);
}

const ICONS: { name: string; d: string }[] = [
  { name: "Tower", d: "M5 21V7M19 21V7M5 7V4h3v3h2.5V4h3v3H16V4h3v3M3 21h18M10 21v-5h4v5M11 11h2" },
  { name: "Acacia", d: "M12 21v-6l4-4V8M12 15l-4-3M4 8h16M7 5h9M3 8c0 2 3 2 4 2h3M21 8c0 1-1 2-3 2h-2M9 21h6" },
  { name: "Cave", d: "M2 20h20M4 20c0-9 3-14 8-14s8 5 8 14M8.5 20c0-5 1-8 3.5-8s3.5 3 3.5 8M8 9l1 2M16 10l-1 1.500" },
  { name: "Spider", d: "M12 8a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7M9 10 5 7 3 10M9 12H4l-2 3M9.500 14 6 16v4M15 10l4-3 2 3M15 12h5l2 3M14.500 14l3.500 2v4M12 8V2" },
  { name: "Lantern", d: "M8 9h8v9H8zM7 18h10v2H7zM9 9l1-3h4l1 3M12 6V3M12 12v3M4 12H2M22 12h-2M5 7 4 6M19 7l1-1" },
  { name: "Layers", d: "M3 7l9-4 9 4-9 4zM3 12l9 4 9-4M3 17l9 4 9-4" },
];
export function Icons() {
  const [hue, setHue] = React.useState(38);
  const [done, copy] = useCopy();
  const svg = (d: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="hsl(${hue} 95% 66%)" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
  return (<>
    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8 }}>
      {ICONS.map((i) => (
        <Key key={i.name} onClick={() => copy(i.name, svg(i.d))} style={{ padding: "12px 4px 8px", display: "grid", justifyItems: "center", gap: 5 }}>
          <svg viewBox="0 0 24 24" width="50" height="50" fill="none" stroke={`hsl(${hue} 95% 66%)`} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={i.d} /></svg>
          {copyWord(done, i.name, i.name)}
        </Key>
      ))}
    </div>
    <Slide label="Hue" value={hue} min={0} max={359} set={setHue} />
  </>);
}

export function Palette() {
  const [done, copy] = useCopy();
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 8 }}>
      {MADE.palette.map((c) => { const [r, g, b] = rgb(c); const dark = r! * 0.3 + g! * 0.59 + b! * 0.11 < 120; return (
        <button key={c} type="button" onClick={() => copy(c, c)} className="active:scale-95" style={{ cursor: "pointer", height: 84, borderRadius: 8, border: 0, background: c, color: dark ? "#fff" : "#10131c", font: `700 12.5px ${SANS}`, display: "flex", alignItems: "end", padding: 8 }}>{copyWord(done, c, c)}</button>
      ); })}
    </div>
  );
}

export function Diagram() {
  const [at, setAt] = React.useState<string>("cave");
  const s = SPOTS.find((x) => x.id === at)!, [x, y, w, h] = s.box;
  return (<>
    <div style={picBox}>
      <img src={PIC} alt="" style={fill} />
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={fill} aria-hidden><path fillRule="evenodd" d={`M0 0H100V100H0ZM${x} ${y}V${y + h}H${x + w}V${y}Z`} fill="rgba(6,9,22,.6)" /></svg>
      {SPOTS.map((p, i) => <span key={p.id} aria-hidden style={{ position: "absolute", left: `${p.x}%`, top: `${p.y}%`, transform: "translate(-50%,-50%)", width: 20, height: 20, borderRadius: 10, display: "grid", placeItems: "center", background: p.id === at ? "#ffd84d" : "#1b2340", color: p.id === at ? "#141006" : "#fff", font: `800 11.5px ${SANS}` }}>{i + 1}</span>)}
    </div>
    <Row>{SPOTS.map((p, i) => <Key key={p.id} on={p.id === at} colour="#ffd84d" onPointerEnter={() => setAt(p.id)} onFocus={() => setAt(p.id)} onClick={() => setAt(p.id)}>{i + 1} {p.name}</Key>)}</Row>
  </>);
}

export function Chart() {
  const rows = [...MADE.shares].sort((a, b) => b.share - a.share), top = rows[0]!.share;
  return (
    <div role="list" style={{ display: "grid", gap: 8, font: `600 13px ${SANS}` }}>
      {rows.map((r) => (
        <div role="listitem" key={r.name} style={{ display: "grid", gridTemplateColumns: "116px minmax(0, 1fr)", gap: 9, alignItems: "center" }}>
          <span>{r.name}</span>
          <span style={{ display: "flex", alignItems: "center", gap: 7 }}><i style={{ height: 20, width: `${(r.share / top) * 78}%`, minWidth: 3, background: "#ff9d5c", borderRadius: "0 4px 4px 0" }} /><b style={{ fontVariantNumeric: "tabular-nums" }}>{r.share}%</b></span>
        </div>
      ))}
    </div>
  );
}

const TEX = ["sandstone", "stone", "grass", "acacia"];
export function Textures() {
  const [t, setT] = React.useState("sandstone");
  return (<>
    <div role="img" aria-label={`${t}, tiled`} style={{ height: 190, borderRadius: 8, background: `url(/samples/tex-${t}.png) 0 0 / 64px 64px`, imageRendering: "pixelated" }} />
    <Row>{TEX.map((x) => <Key key={x} on={x === t} colour="#ff9d5c" onClick={() => setT(x)} style={{ display: "inline-flex", gap: 7, alignItems: "center" }}><img src={`/samples/tex-${x}.png`} alt="" width={20} height={20} style={{ imageRendering: "pixelated" }} />{x[0]!.toUpperCase() + x.slice(1)}</Key>)}</Row>
  </>);
}

export function Poster() {
  const [big, setBig] = React.useState(false);
  return <button type="button" aria-expanded={big} onClick={() => setBig((b) => !b)} style={{ padding: 0, border: 0, background: "none", cursor: big ? "zoom-out" : "zoom-in", width: "100%" }}><img src="/samples/poster.webp" alt="Poster: Below the well. Three towers. One thin roof." style={{ display: "block", margin: "0 auto", borderRadius: 8, maxWidth: "100%", ...(big ? { width: "100%" } : { height: 250 }) }} /></button>;
}
