"use client";
import * as React from "react";
import type { RouteProps } from "@/core/types";
import { DIM, EDGE, INK, Key, Row, SANS } from "@/features/samples/ui";
import { SIDES, SIZE, parts, rectOf, spotAt, type Layer, type PartId } from "./layout";
import { blank, colourAt, coloursOf, dab, line, looksSlim, toSave, type Px, type Tool } from "./pixels";
import { KEEP, readPicture, readStore, setWorn, useWorn, wearNow, type Kept, type Store } from "./worn";
import { PEOPLE } from "./people";
import { SkinView } from "./SkinView";
import designs from "./designs.json";

const GOLD = "#ffd84d", TEAL = "#4be3c8";

const TOOLS: { id: Tool; icon: string; name: string; key: string; what: string }[] = [
  { id: "draw", icon: "✏️", name: "Draw", key: "B", what: "Paint pixels" }, { id: "rub", icon: "🧽", name: "Rub out", key: "E", what: "Clear clothes, or go back to bare skin" },
  { id: "fill", icon: "🎨", name: "Fill", key: "F", what: "Fill one patch of one colour" }, { id: "pick", icon: "💧", name: "Pick", key: "I", what: "Take a colour off the skin" },
  { id: "light", icon: "☀️", name: "Lighter", key: "L", what: "Lift what is there" }, { id: "dark", icon: "🌑", name: "Darker", key: "D", what: "Shade what is there" }, { id: "speckle", icon: "✨", name: "Speckle", key: "S", what: "Rough up a flat colour" }, { id: "dye", icon: "🧪", name: "Dye", key: "Y", what: "Recolour everything of one kind, all his greens say, and keep the shading" },
];

/* ---- files ---- */
function canvasOf(px: Px): HTMLCanvasElement { const c = document.createElement("canvas"); c.width = c.height = SIZE; c.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(px), SIZE, SIZE), 0, 0); return c; }
const writeStore = (s: Store): boolean => { try { localStorage.setItem(KEEP, JSON.stringify(s)); return true; } catch { return false; } };
const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** A skin's face, hood and all, as its little picture. */
export function Head({ src, size = 38 }: { src: string; size?: number }) {
  const k = size / 8, cut = (x: number): React.CSSProperties => ({ position: "absolute", inset: 0, backgroundImage: `url(${src})`, backgroundSize: `${64 * k}px ${64 * k}px`, backgroundPosition: `${-x * k}px ${-8 * k}px`, imageRendering: "pixelated" });
  return <span aria-hidden style={{ position: "relative", width: size, height: size, flex: "none", borderRadius: 5, overflow: "hidden", display: "block" }}><span style={cut(8)} /><span style={cut(40)} /></span>;
}

/** The whole file, laid flat. The layer being painted is bright, the other one dim. */
function Flat({ px, version, slim, layer, onPaint, onDone, onOver }: { px: Px; version: number; slim: boolean; layer: Layer; onPaint: (x: number, y: number, first: boolean) => void; onDone: () => void; onOver: (words: string) => void }) {
  const ref = React.useRef<HTMLCanvasElement>(null), last = React.useRef<[number, number] | null>(null);
  React.useEffect(() => { ref.current?.getContext("2d")?.putImageData(new ImageData(new Uint8ClampedArray(px), SIZE, SIZE), 0, 0); }, [px, version]);
  const at = (e: React.PointerEvent): [number, number] => { const b = ref.current!.getBoundingClientRect(), f = (v: number) => Math.max(0, Math.min(SIZE - 1, Math.floor(v * SIZE))); return [f((e.clientX - b.left) / b.width), f((e.clientY - b.top) / b.height)]; };
  const all = parts(slim), rects = (l: Layer) => all.flatMap((p) => SIDES.map((s) => ({ k: `${p.id}-${s}`, ...rectOf(p, l, s) })));
  const end = () => { if (last.current) { last.current = null; onDone(); } };
  return (
    <div style={{ position: "relative", width: "100%", aspectRatio: "1", borderRadius: 6, overflow: "hidden", background: "repeating-conic-gradient(#161a30 0% 25%, #101426 0% 50%) 0 0 / 12.5% 12.5%" }}>
      <canvas ref={ref} data-skin-flat="" width={SIZE} height={SIZE} role="img" aria-label="The skin laid flat. Press to paint." style={{ position: "absolute", inset: 0, width: "100%", height: "100%", imageRendering: "pixelated", cursor: "crosshair", touchAction: "none" }}
        onPointerDown={(e) => { if (e.button !== 0) return; e.currentTarget.setPointerCapture(e.pointerId); const p = at(e); last.current = p; onPaint(p[0], p[1], true); }}
        onPointerMove={(e) => { const p = at(e), s = spotAt(p[0], p[1], slim); onOver(s ? `${s.layer === "base" ? s.part.name : s.part.over}, ${s.side}` : ""); if (!last.current) return; for (const [x, y] of line(last.current[0], last.current[1], p[0], p[1]).slice(1)) onPaint(x, y, false); last.current = p; }}
        onPointerUp={end} onPointerCancel={end} onPointerLeave={() => onOver("")} />
      <svg viewBox="0 0 64 64" aria-hidden style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        {rects(layer === "base" ? "over" : "base").map((r) => <rect key={r.k} x={r.x} y={r.y} width={r.w} height={r.h} fill="rgba(8,10,26,.66)" />)}
        {rects(layer).map((r) => <rect key={r.k} x={r.x} y={r.y} width={r.w} height={r.h} fill="none" stroke={layer === "base" ? TEAL : GOLD} strokeOpacity=".75" strokeWidth=".22" />)}
      </svg>
    </div>
  );
}

/** A little man: press a part to take it off so you can reach behind it. */
function Doll({ hidden, flip }: { hidden: PartId[]; flip: (p: PartId) => void }) {
  const shape: [PartId, number, number, number, number][] = [["head", 5, 0, 8, 8], ["body", 5, 9, 8, 12], ["rightArm", 0, 9, 4, 12], ["leftArm", 14, 9, 4, 12], ["rightLeg", 5, 22, 3.7, 12], ["leftLeg", 9.3, 22, 3.7, 12]];
  return (
    <svg viewBox="-1 -1 20 36" width={62} height={112} role="group" aria-label="Parts shown">
      {shape.map(([id, x, y, w, h]) => { const off = hidden.includes(id), name = parts().find((p) => p.id === id)!.name; return (
        <rect key={id} data-skin-part={id} x={x} y={y} width={w} height={h} rx={0.8} role="button" tabIndex={0} aria-pressed={!off} aria-label={`${name}: ${off ? "hidden" : "shown"}`} fill={off ? "transparent" : "#7fb2ff"} fillOpacity={0.75} stroke="#7fb2ff" strokeWidth={0.5} style={{ cursor: "pointer" }}
          onClick={() => flip(id)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); flip(id); } }}><title>{`${name}: press to ${off ? "show" : "hide"}`}</title></rect>); })}
    </svg>
  );
}

const panel: React.CSSProperties = { border: `1px solid ${EDGE}`, borderRadius: 12, padding: 12, background: "rgba(8,10,26,.55)", minWidth: 0, display: "grid", gap: 10, alignContent: "start" };
const head: React.CSSProperties = { margin: 0, font: `800 13px ${SANS}` };
const CSS = `[data-skin-in]{display:grid;grid-template-columns:214px minmax(0,1fr) 312px;gap:14px;padding:14px 18px 22px;align-items:start}
[data-skin-panel=figure]{height:clamp(440px,calc(100vh - 190px),860px)}[data-skin-panel=shelf] [data-skin-list]{max-height:calc(100vh - 330px);min-height:220px;overflow:auto;scrollbar-width:thin}
@container (max-width:1040px){[data-skin-in]{grid-template-columns:minmax(0,1fr) 300px}[data-skin-panel=shelf]{grid-column:1/-1}[data-skin-panel=shelf] [data-skin-list]{max-height:none;min-height:0;grid-template-columns:repeat(auto-fill,minmax(190px,1fr))!important}}
@container (max-width:680px){[data-skin-in]{grid-template-columns:minmax(0,1fr)}[data-skin-panel=figure]{height:440px}}`;

export function SkinEditor(_: RouteProps) {
  const keepTool = (t: Tool) => (t === "fill" || t === "dye" ? t : "draw");
  const px = React.useRef<Px>(blank()), [version, bump] = React.useReducer((n: number) => n + 1, 0);
  const [id, setId] = React.useState<string | null>(null), [name, setName] = React.useState("My skin"), [slim, setSlim] = React.useState(false);
  const [mine, setMine] = React.useState<Kept[]>([]), [say, setSay] = React.useState(""), [gone, setGone] = React.useState<Kept | null>(null), [over, setOver] = React.useState("");
  const [tool, setTool] = React.useState<Tool>("draw"), [colour, setColour] = React.useState("#327c44"), [size, setSize] = React.useState(1), [both, setBoth] = React.useState(false);
  const [layer, setLayer] = React.useState<Layer>("over"), [clothes, setClothes] = React.useState(true), [hidden, setHidden] = React.useState<PartId[]>([]), [walk, setWalk] = React.useState(false), [face, setFace] = React.useState({ yaw: 0, n: 0 });
  const past = React.useRef<Px[]>([]), next = React.useRef<Px[]>([]), start = React.useRef<Px | null>(null), was = React.useRef<[number, number] | null>(null), file = React.useRef<HTMLInputElement>(null), [drag, setDrag] = React.useState(false);
  const ready = React.useRef(false);
  /* 🎭 SKINFIT: the shelf's skin this came from, and the one you wear in the rounds and the sandbox */
  const [from, setFrom] = React.useState(""), on = useWorn((s) => s.id);
  const asWorn = id ? `mine:${id}` : PEOPLE.some((p) => p.id === from) ? from : from ? `design:${from}` : "", wearing = !!asWorn && on === asWorn;
  const wearIt = () => { setWorn(asWorn || `mine:${keep(name, slim, null)}`); setSay(`You wear ${name.trim() || "it"} now: your arm in first person and your body in third, in the rounds and the sandbox.`); };

  const show = (p: Px, s: boolean, n: string, as: string | null) => { px.current = p; past.current = []; next.current = []; setSlim(s); setName(n); setId(as); bump(); };
  /** Keeps what is open, in this browser. A design is only kept once something on it changed. */
  const keep = React.useCallback((n: string, s: boolean, as: string | null) => {
    const one: Kept = { id: as ?? newId(), name: n, slim: s, png: canvasOf(toSave(px.current, s)).toDataURL("image/png"), at: Date.now() };
    const old = readStore().mine, list = old.some((m) => m.id === one.id) ? old.map((m) => (m.id === one.id ? one : m)) : [one, ...old];
    if (!writeStore({ open: one.id, mine: list })) setSay("This browser is full, so this skin is not kept here. Save the file now.");
    setMine(list); setId(one.id); void wearNow(); return one.id;
  }, []);

  /* Only the skin asked for last opens: a slow one that lands late, or after he left, is dropped. */
  const loadSeq = React.useRef(0), mounted = React.useRef(true);
  React.useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const openDesign = async (d: { id: string; name: string; why: string }) => { const seq = ++loadSeq.current, r = await readPicture(`/skins/${d.id}.png`); if (!mounted.current || seq !== loadSeq.current) return; if ("wrong" in r) { setSay("That design did not load. Try it again."); return; } show(r.px, false, d.name, null); setSay(d.why); setFrom(d.id); const s = readStore(); writeStore({ ...s, open: `design:${d.id}` }); };
  const openMine = async (m: Kept) => { const seq = ++loadSeq.current, r = await readPicture(m.png); if (!mounted.current || seq !== loadSeq.current) return; if ("wrong" in r) { setSay(r.wrong); return; } show(r.px, m.slim, m.name, m.id); setSay(""); const s = readStore(); writeStore({ ...s, open: m.id }); };
  const openFile = async (f: File | undefined) => {
    if (!f) return; const seq = ++loadSeq.current, url = URL.createObjectURL(f);
    let r: Awaited<ReturnType<typeof readPicture>>;
    try { r = await readPicture(url); } finally { URL.revokeObjectURL(url); }
    if (!mounted.current || seq !== loadSeq.current) return;
    if ("wrong" in r) { setSay(r.wrong); return; }
    const n = f.name.replace(/\.[a-z]+$/i, "") || "My skin"; show(r.px, r.slim, n, null); keep(n, r.slim, null); setSay(`${n} is open${r.slim ? ", with slim arms" : ""}.`);
  };
  const openers = React.useRef({ openDesign, openMine }); openers.current = { openDesign, openMine };
  React.useEffect(() => { if (ready.current) return; ready.current = true; const s = readStore(); setMine(s.mine); const m = s.mine.find((x) => x.id === s.open); if (m) void openers.current.openMine(m); else void openers.current.openDesign([...designs, ...PEOPLE].find((d) => `design:${d.id}` === s.open) ?? designs[0]!); }, []);

  /* ---- painting ---- */
  const paint = (x: number, y: number, first: boolean) => {
    if (tool === "pick") { const c = colourAt(px.current, x, y) ?? null; if (c && first) { setColour(c); setTool("draw"); } return; }
    if (first) { start.current = px.current.slice(); was.current = null; }
    if (!first && (tool === "fill" || tool === "dye" || (was.current && was.current[0] === x && was.current[1] === y))) return; // shading goes once over each pixel it crosses, not once a frame
    was.current = [x, y];
    if (dab(px.current, x, y, { tool, colour, size, both, slim, layer })) bump();
  };
  const done = () => {
    const s = start.current; start.current = null; if (!s || !s.some((v, i) => v !== px.current[i])) return;
    past.current = [...past.current.slice(-79), s]; next.current = []; keep(name, slim, id); bump();
  };
  const step = (from: React.RefObject<Px[]>, to: React.RefObject<Px[]>) => { const p = from.current.pop(); if (!p) return; to.current.push(px.current); px.current = p; bump(); keep(name, slim, id); };
  const undo = () => step(past, next), redo = () => step(next, past);
  const save = () => {
    const n = name.trim() || "My skin", a = document.createElement("a"); keep(n, slim, id);
    canvasOf(toSave(px.current, slim)).toBlob((b) => { if (!b) { setSay("The file could not be made. Try again."); return; } a.href = URL.createObjectURL(b); a.download = `${n.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "skin"}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); setSay(`Saved. To wear it: Minecraft Launcher, Skins, New skin, ${slim ? "Slim" : "Wide"}, Browse, then this file.`); }, "image/png");
  };
  const keys = (e: React.KeyboardEvent) => {
    if ((e.target as HTMLElement).matches("input:not([type=range]):not([type=color]), textarea")) return;
    const k = e.key.toLowerCase();
    if (e.ctrlKey || e.metaKey) { if (k === "z" || k === "y") { e.preventDefault(); e.stopPropagation(); (k === "y" || e.shiftKey ? redo : undo)(); } return; }
    const t = TOOLS.find((x) => x.key.toLowerCase() === k); if (t && !e.altKey) { e.stopPropagation(); setTool(t.id); }
  };
  const drop = (m: Kept) => { const list = readStore().mine.filter((x) => x.id !== m.id); writeStore({ open: null, mine: list }); setMine(list); setGone(m); if (id === m.id) setId(null); };
  const back = () => { if (!gone) return; const list = [gone, ...readStore().mine]; writeStore({ open: gone.id, mine: list }); setMine(list); setGone(null); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const used = React.useMemo(() => coloursOf(px.current), [version]);
  const now = px.current;
  const row = (on: boolean): React.CSSProperties => ({ display: "flex", gap: 9, alignItems: "center", textAlign: "left", minWidth: 0, width: "100%", padding: "4px 8px 4px 5px", ...(on ? {} : { borderColor: "transparent" }) });

  return (
    <section data-skins={id ?? "design"} data-skin-version={version} tabIndex={-1} onKeyDown={keys} style={{ containerType: "inline-size", color: INK, font: `500 13px ${SANS}`, minHeight: "100%", outline: drag ? `2px dashed ${GOLD}` : "none", outlineOffset: -8 }}
      onPointerDown={(e) => { if (!(e.target as HTMLElement).closest("input,button,[role=button]")) e.currentTarget.focus({ preventScroll: true }); }}
      onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setDrag(true); } }} onDragLeave={() => setDrag(false)} onDrop={(e) => { if (!e.dataTransfer.files.length) return; e.preventDefault(); e.stopPropagation(); setDrag(false); void openFile(e.dataTransfer.files[0]); }}>
      <style>{CSS}</style>
      <div data-skin-in="">
        <aside data-skin-panel="shelf" style={panel}>
          <Row><Key data-skin-open="" colour={TEAL} onClick={() => file.current?.click()}>Open a skin</Key><Key data-skin-new="" onClick={() => { setFrom(""); show(blank(slim), slim, "My skin", null); setLayer("base"); setSay("A bare body. Paint the skin, then Clothes over it."); }}>New</Key></Row>
          <input ref={file} data-skin-file="" type="file" accept="image/png" hidden onChange={(e) => { void openFile(e.target.files?.[0]); e.target.value = ""; }} />
          <div data-skin-list="" style={{ display: "grid", gap: 3, alignContent: "start" }}>
            {mine.length ? <h2 style={{ ...head, color: TEAL, gridColumn: "1/-1" }}>Yours</h2> : null}
            {mine.map((m) => <div key={m.id} style={{ display: "flex", gap: 2, minWidth: 0 }}><Key data-skin-mine={m.id} on={id === m.id} colour={TEAL} onClick={() => void openMine(m)} style={row(id === m.id)}><Head src={m.png} size={30} /><span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m.name}</span></Key><Key aria-label={`Remove ${m.name}`} title="Remove" onClick={() => drop(m)} style={{ borderColor: "transparent", padding: "3px 8px", color: DIM }}>×</Key></div>)}
            {gone ? <Key data-skin-back="" colour={GOLD} on onClick={back} style={{ gridColumn: "1/-1", justifySelf: "start" }}>Bring back {gone.name}</Key> : null}
            <h2 style={{ ...head, color: GOLD, gridColumn: "1/-1", marginTop: mine.length ? 8 : 0 }}>Plain people</h2>
            {PEOPLE.map((d) => <Key key={d.id} data-skin-person={d.id} title={d.why} on={!id && from === d.id} colour={GOLD} onClick={() => void openDesign(d)} style={row(!id && from === d.id)}><Head src={`/skins/${d.id}.png`} /><span style={{ minWidth: 0 }}>{d.name}</span></Key>)}
            <h2 style={{ ...head, color: GOLD, gridColumn: "1/-1", marginTop: 8 }}>Masked villains</h2>
            {designs.map((d) => <Key key={d.id} data-skin-design={d.id} title={d.why} on={!id && name === d.name} colour={GOLD} onClick={() => void openDesign(d)} style={row(!id && name === d.name)}><Head src={`/skins/${d.id}.png`} /><span style={{ minWidth: 0 }}>{d.name}</span></Key>)}
          </div>
        </aside>

        <main data-skin-panel="figure" style={{ ...panel, gridTemplateRows: "auto minmax(0,1fr) auto", alignContent: "stretch" }}>
          <Row style={{ justifyContent: "space-between" }}>
            <input data-skin-name="" aria-label="Name of this skin" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} onBlur={() => { if (id) keep(name.trim() || "My skin", slim, id); }} style={{ flex: "1 1 140px", minWidth: 0, background: "transparent", border: 0, borderBottom: `1px solid ${EDGE}`, color: INK, font: `800 17px ${SANS}`, padding: "3px 2px" }} />
            <Row><Key data-skin-undo="" disabled={!past.current.length} onClick={undo} title="Ctrl+Z">Undo</Key><Key data-skin-redo="" disabled={!next.current.length} onClick={redo} title="Ctrl+Y">Redo</Key><Key data-skin-wear={asWorn} on={wearing} colour={TEAL} title="Wear it in the rounds and in the sandbox" onClick={wearIt}>{wearing ? "You wear it" : "Wear it"}</Key><Key data-skin-save="" on colour="#7dff9a" onClick={save}>Save file</Key></Row>
          </Row>
          <SkinView px={now} version={version} slim={slim} layer={layer} over={clothes} hidden={hidden} walk={walk} face={face} onPaint={paint} onDone={done} />
          <div style={{ display: "grid", gap: 7 }}>
            <Row>{([["Front", -18], ["His right", -90], ["Back", 180], ["His left", 90]] as const).map(([n, yaw]) => <Key key={n} onClick={() => setFace((f) => ({ yaw, n: f.n + 1 }))}>{n}</Key>)}<Key data-skin-walk="" on={walk} colour={TEAL} onClick={() => setWalk(!walk)}>Walk</Key></Row>
            <p data-skin-say="" aria-live="polite" style={{ margin: 0, color: DIM, minHeight: 34, font: `500 12.5px/1.35 ${SANS}` }}>{say || "Press on him to paint. Drag beside him to turn him. Ctrl and the wheel brings him closer."}</p>
          </div>
        </main>

        <aside data-skin-panel="tools" style={panel}>
          <Row>{TOOLS.map((t) => <Key key={t.id} data-skin-tool={t.id} on={tool === t.id} colour={GOLD} title={`${t.what} (${t.key})`} onClick={() => setTool(t.id)} style={{ padding: "3px 9px" }}><span aria-hidden>{t.icon}</span> {t.name}</Key>)}</Row>
          <Row><span style={{ color: DIM }}>Brush</span>{[1, 2, 3].map((n) => <Key key={n} on={size === n} colour={GOLD} onClick={() => setSize(n)} aria-label={`Brush ${n} wide`}>{n}</Key>)}<Key data-skin-both="" on={both} colour={GOLD} title="What you paint on one half goes on the other" onClick={() => setBoth(!both)}>Both halves</Key></Row>
          <div style={{ display: "flex", gap: 10 }}>
            <label title="Any colour" style={{ position: "relative", width: 52, height: 52, flex: "none", borderRadius: 9, background: colour, border: `1px solid ${INK}`, cursor: "pointer" }}><input data-skin-colour="" type="color" aria-label="Colour" value={colour} onChange={(e) => { setColour(e.target.value); setTool(keepTool); }} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0, cursor: "pointer" }} /></label>
            <div aria-label="Colours in this skin" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, 24px)", gap: 3, flex: 1, alignContent: "start" }}>{used.map((c) => <button key={c} type="button" data-skin-swatch={c} aria-label={`Colour ${c}`} aria-pressed={c === colour} onClick={() => { setColour(c); setTool(keepTool); }} className="active:scale-90" style={{ width: 24, height: 24, borderRadius: 5, background: c, cursor: "pointer", border: c === colour ? `2px solid ${INK}` : `1px solid ${EDGE}` }} />)}</div>
          </div>
          <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
            <Doll hidden={hidden} flip={(p) => setHidden((h) => (h.includes(p) ? h.filter((x) => x !== p) : [...h, p]))} />
            <div style={{ display: "grid", gap: 8, minWidth: 0 }}>
              <Row><Key data-skin-layer="base" on={layer === "base"} colour={TEAL} onClick={() => { setLayer("base"); setClothes(false); }}>Skin</Key><Key data-skin-layer="over" on={layer === "over"} colour={GOLD} title="Hood, jacket, sleeves and trousers: a layer that stands off the body" onClick={() => { setLayer("over"); setClothes(true); }}>Clothes</Key></Row>
              {layer === "base" ? <Row><Key on={clothes} onClick={() => setClothes(!clothes)}>Show clothes</Key></Row> : null}
              <Row><span style={{ color: DIM }}>Arms</span>{[false, true].map((s) => <Key key={String(s)} data-skin-arms={s ? "slim" : "wide"} on={slim === s} onClick={() => { if (s === slim) return; setSlim(s); if (!s && looksSlim(px.current)) setSay("Wider arms have a new column to paint."); if (id) keep(name, s, id); }}>{s ? "Slim" : "Wide"}</Key>)}</Row>
            </div>
          </div>
          <Flat px={now} version={version} slim={slim} layer={layer} onPaint={paint} onDone={done} onOver={setOver} />
          <p style={{ margin: 0, color: DIM, minHeight: 17, font: `500 12.5px/1.35 ${SANS}` }}>{over || "The whole file, laid flat"}</p>
        </aside>
      </div>
    </section>
  );
}
