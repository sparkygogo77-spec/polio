"use client";
/**
 * 🪞 MIRROR (J, 2 Dec: "i expect to see the tray task icon exactly as i see it, with the code being recognized and the
 * pathways within instead of just the surface shell of it"). The Helper tray icon page: J's tray menu drawn 1 to 1
 * from its own code (ps1Map.ts reads it, trayView.ts fills it with the Helper's live data), every line clickable to
 * show its pathway (the code line, the data it reads and where that comes from, the action it runs), and every
 * line remappable: rename, recolour, rebind, move. Export writes the program back with the changes, working.
 */
import * as React from "react";
import { pollHelper } from "@/features/agents/since";
import { Download, RotateCcw, ArrowUp, ArrowDown, Copy } from "lucide-react";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { parseTray, exportPs1, editedOrder, type MapEdits, type ProgramMap, type MapItem } from "./ps1Map";
import { rowsFor, stateFromHelper, sampleState, tooltipFor, type TrayState } from "./trayView";
import { SOURCE as POLIO_TRAY } from "./programs/polioTraySource";
import { SOURCE as HELPER_TRAY } from "./programs/helperTraySource";

const PROGRAMS = {
  polio: { name: "Polio tray", file: "agents/tray/polio-tray.ps1", out: "polio-tray.ps1", source: POLIO_TRAY, note: "The icon by the clock with the number running and the CPU bar" },
  helper: { name: "Helper's own tray", file: "helper/install/tray.ps1", out: "tray.ps1", source: HELPER_TRAY, note: "The Polio Helper's icon: Open, Pause all, Quit" },
} as const;
type ProgId = keyof typeof PROGRAMS;
/** Any other app's screens (a till, a kiosk, a menu). Its code is fetched when its tab is first opened. */
const ExternalMirror = React.lazy(() => import("./ExternalMirror"));

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.16)", AMBER = "#f0b43c";
const SANS = "Inter, system-ui, sans-serif", MONO = "ui-monospace, Consolas, monospace";
const KEY = (p: ProgId) => `polio.mirror.edits.${p}`;

function readEdits(p: ProgId): MapEdits { try { return JSON.parse(localStorage.getItem(KEY(p)) ?? "{}") as MapEdits; } catch { return {}; } }
function saveEdits(p: ProgId, e: MapEdits) { try { localStorage.setItem(KEY(p), JSON.stringify(e)); } catch { /* this visit only */ } }

/** The Helper's routes the tray's reader matches, every 5 s; null while it isn't answering. */
function useLiveState(): { state: TrayState | null; up: boolean | null } {
  const [got, setGot] = React.useState<{ state: TrayState | null; up: boolean | null }>({ state: null, up: null });
  React.useEffect(() => {
    return pollHelper(async (signal) => {
    const get = (p: string) => fetch(`${HELPER_ORIGIN}${p}`, { cache: "no-store", signal }).then((r) => (r.ok ? r.json() : null), () => null);
      const health = await get("/health");
      if (signal.aborted) return false;
      if (!health) { setGot({ state: null, up: false }); return false; }
      const [lanes, watch, bench] = await Promise.all([get("/lanes"), get("/lanes/watch"), get("/bench")]);
      if (!signal.aborted) setGot({ state: stateFromHelper({ lanes, watch, bench, health, helperUp: true }), up: true });
      return true;
    }, { every: 5000 });
  }, []);
  return got;
}

/** Sections in the edited order: split at separators, named by their first line. */
function sectionsNow(map: ProgramMap, edits: MapEdits) {
  const out: { name: string; blocks: string[] }[] = [];
  let cur: { name: string; blocks: string[] } | null = null;
  for (const b of editedOrder(map, edits)) {
    if (b.kind === "sep") { cur = null; continue; }
    if (!cur) { cur = { name: (map.sections.find((s) => s.blocks.includes(b.id))?.name ?? b.label).slice(0, 30), blocks: [] }; out.push(cur); }
    cur.blocks.push(b.id);
  }
  return out;
}

export function MirrorTray() {
  const [other, setOther] = React.useState(false);
  const tab = (on: boolean): React.CSSProperties => ({ cursor: "pointer", height: 30, padding: "0 13px", borderRadius: 8, border: `1px solid ${on ? "#7dff8a88" : EDGE}`, background: "transparent", color: on ? INK : DIM, font: `700 12.5px ${SANS}` });
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div role="group" aria-label="What to mirror" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button type="button" data-mirror-tab="tray" aria-pressed={!other} onClick={() => setOther(false)} style={tab(!other)}>Tray icons</button>
        <button type="button" data-mirror-tab="external" aria-pressed={other} onClick={() => setOther(true)} style={tab(other)}>Another app or till</button>
      </div>
      {other ? <React.Suspense fallback={<p role="status" style={{ margin: 0, color: DIM, font: `600 12px ${SANS}` }}>Opening…</p>}><ExternalMirror /></React.Suspense> : <TrayPrograms />}
    </div>
  );
}

function TrayPrograms() {
  const [prog, setProg] = React.useState<ProgId>("polio");
  const P = PROGRAMS[prog];
  const map = React.useMemo(() => parseTray(P.source, P.file, P.name), [P]);
  const [edits, setEditsRaw] = React.useState<MapEdits>({});
  React.useEffect(() => { setEditsRaw(readEdits(prog)); setSel(null); }, [prog]);
  const setEdits = (f: (e: MapEdits) => MapEdits) => setEditsRaw((e) => { const n = f(e); saveEdits(prog, n); return n; });
  const live = useLiveState();
  const s = live.state ?? sampleState();
  const rows = rowsFor(map, edits, s);
  const [sel, setSel] = React.useState<string | null>(null);
  const item = sel ? map.items.find((i) => i.id === sel) ?? null : null;
  const changed = Object.keys(edits.items || {}).length + Object.keys(edits.literals || {}).length + Object.keys(edits.inputs || {}).length + (edits.order ? 1 : 0);
  const dark = !!map.colours.$null;
  const menuBg = dark ? "rgb(28, 30, 34)" : "#f2f2f2", menuLine = dark ? "rgb(72, 78, 86)" : "#cfcfcf", menuHi = dark ? "rgb(52, 58, 66)" : "#cde8ff";

  const exportNow = () => {
    const text = exportPs1(P.source, map, edits);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    a.download = P.out;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  const btn: React.CSSProperties = { cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6, height: 28, padding: "0 11px", borderRadius: 8, border: `1px solid ${EDGE}`, background: "transparent", color: DIM, font: `700 12px ${SANS}` };

  return (
    <div data-mirror={prog} data-mirror-items={map.items.length} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        {(Object.keys(PROGRAMS) as ProgId[]).map((id) => (
          <button key={id} type="button" data-mirror-program={id} onClick={() => setProg(id)} style={{ ...btn, color: id === prog ? INK : DIM, borderColor: id === prog ? "#7dff8a88" : EDGE }}>{PROGRAMS[id].name}</button>
        ))}
        <span style={{ flex: 1 }} />
        <button type="button" data-mirror-export="" onClick={exportNow} style={{ ...btn, color: INK, borderColor: "#7dff8a88" }}><Download size={13} />Export {P.out}{changed ? ` (${changed} change${changed === 1 ? "" : "s"})` : ""}</button>
        <button type="button" data-mirror-copy="" title="The changes as JSON, for: node scripts/mirror.mjs export" onClick={() => void navigator.clipboard?.writeText(JSON.stringify(edits, null, 1))} style={btn}><Copy size={13} />Copy changes</button>
        {changed ? <button type="button" data-mirror-reset="" onClick={() => setEdits(() => ({}))} style={btn}><RotateCcw size={13} />Undo all</button> : null}
      </div>
      <p data-mirror-live={live.up ? "live" : "sample"} style={{ margin: 0, color: live.up ? "#3dffae" : DIM, font: `600 12px ${SANS}` }}>
        {live.up ? "Live from the Helper on this PC." : live.up === null ? "Asking the Helper…" : "Sample data: the Helper on this PC is not answering."} Read from {P.file} ({map.lineCount} lines): {map.items.length} lines in {map.sections.length} parts, {map.actions.length} actions, {map.sources.length} data sources. Click a line for its pathway.
      </p>
      <div style={{ display: "flex", gap: 16, alignItems: "flex-start", flexWrap: "wrap" }}>
        {/* the menu, as Windows draws it */}
        <div style={{ display: "flex", flexDirection: "column", gap: 8, flex: "0 1 auto", minWidth: 0, maxWidth: "100%" }}>
          <TrayIcon map={map} edits={edits} s={s} dark={dark} />
          <div role="menu" data-mirror-menu="" style={{ background: menuBg, border: `1px solid ${menuLine}`, padding: "3px 0", boxShadow: "2px 4px 14px rgba(0,0,0,0.45)", font: `${dark ? 12.7 : 12}px "Segoe UI", ${SANS}`, color: dark ? "rgb(232, 234, 237)" : "#000", maxWidth: 760, overflowX: "auto" }}>
            {rows.map((r) => r.kind === "sep"
              ? <div key={r.key} data-mirror-sep="" style={{ height: 1, margin: "3px 4px", background: menuLine }} />
              : (
                <div key={r.key} role="menuitem" data-mirror-row={r.item} data-mirror-text={r.text} onClick={() => setSel(r.item)}
                  style={{ padding: "3px 22px 3px 10px", whiteSpace: "pre", cursor: "pointer", color: r.colour, background: sel === r.item ? menuHi : undefined, outline: sel === r.item ? `1px solid ${menuLine}` : undefined }}>
                  {r.text}{r.unknown.length ? <span style={{ color: AMBER }} title="This code is new: the Builder can't fill it, the exported tray will"> ⚠</span> : null}
                </div>
              ))}
          </div>
        </div>
        {/* the pathway and the remap */}
        <div style={{ flex: "1 1 300px", minWidth: 280, maxWidth: 520, display: "flex", flexDirection: "column", gap: 10 }}>
          {item ? <Pathway key={item.id} map={map} item={item} edits={edits} setEdits={setEdits} s={s} onClose={() => setSel(null)} /> : <InputsOutputs map={map} edits={edits} setEdits={setEdits} />}
        </div>
      </div>
    </div>
  );
}

function TrayIcon({ map, edits, s, dark }: { map: ProgramMap; edits: MapEdits; s: TrayState; dark: boolean }) {
  const n = (s.run?.jobs || []).filter((j: { alive: boolean }) => j.alive).length + (s.run?.unlabelled || []).length;
  const cpu = Number(s.cpu) || 0;
  const tip = tooltipFor(map, edits, s);
  return (
    <div data-mirror-icon="" title={tip} style={{ display: "flex", alignItems: "center", gap: 10, color: DIM, font: `600 12px ${SANS}` }}>
      {dark ? (
        <span aria-hidden style={{ position: "relative", width: 32, height: 32, flex: "none" }}>
          <span style={{ position: "absolute", left: 0, top: 0, width: 31, height: 27, borderRadius: "50%", background: n ? "#0b7f99" : "#3a4148", color: "#fff", display: "grid", placeItems: "center", font: `700 ${n > 9 ? 13 : 16}px "Segoe UI", ${SANS}` }}>{n > 99 ? 99 : n}</span>
          <span style={{ position: "absolute", left: 0, bottom: 0, width: 32, height: 4, background: "#000" }} />
          <span style={{ position: "absolute", left: 0, bottom: 0, width: Math.max(1, Math.round(32 * Math.min(100, cpu) / 100)), height: 4, background: cpu > 85 ? "#e74c3c" : cpu > 60 ? "#f1c40f" : "#2ecc71" }} />
        </span>
      ) : (
        <span aria-hidden style={{ width: 16, height: 16, borderRadius: "50%", background: "rgb(99,102,241)", display: "grid", placeItems: "center" }}><span style={{ width: 6, height: 6, borderRadius: "50%", background: "#fff" }} /></span>
      )}
      <span data-mirror-tip="">{tip || "Hover shows its tooltip"}</span>
    </div>
  );
}

const field: React.CSSProperties = { width: "100%", boxSizing: "border-box", padding: "6px 8px", borderRadius: 7, border: `1px solid ${EDGE}`, background: "rgba(10,8,26,0.6)", color: INK, font: `500 12px ${MONO}` };
const label: React.CSSProperties = { display: "flex", flexDirection: "column", gap: 4, color: DIM, font: `700 11px ${SANS}`, textTransform: "uppercase", letterSpacing: 0.4 };
const card: React.CSSProperties = { padding: "10px 12px", borderRadius: 10, border: `1px solid ${EDGE}`, background: "rgba(10,8,26,0.5)", display: "flex", flexDirection: "column", gap: 8 };
const code = (t: string) => <code style={{ display: "block", whiteSpace: "pre-wrap", wordBreak: "break-word", font: `500 11.5px/1.45 ${MONO}`, color: "#d7e3ff", background: "rgba(0,0,0,0.3)", padding: "5px 7px", borderRadius: 6 }}>{t}</code>;

function Pathway({ map, item, edits, setEdits, s, onClose }: { map: ProgramMap; item: MapItem; edits: MapEdits; setEdits: (f: (e: MapEdits) => MapEdits) => void; s: TrayState; onClose: () => void }) {
  const e = edits.items?.[item.id] || {};
  const block = map.blocks.find((b) => b.id === item.block)!;
  const act = e.action ? map.actions.find((a) => a.id === e.action) : item.action ? map.actions.find((a) => a.raw === item.action!.raw) : null;
  const choices = map.actions.filter((a) => a.scope === null || a.scope === item.block);
  const setItem = (patch: Record<string, string | undefined>) => setEdits((x) => {
    const cur = { ...(x.items?.[item.id] || {}), ...patch };
    for (const k of Object.keys(cur) as (keyof typeof cur)[]) if (cur[k] === undefined) delete cur[k];
    const items = { ...(x.items || {}), [item.id]: cur };
    if (!Object.keys(cur).length) delete items[item.id];
    return { ...x, items };
  });
  const order = editedOrder(map, edits).map((b) => b.id);
  const move = (d: -1 | 1) => setEdits((x) => {
    const o = editedOrder(map, x).map((b) => b.id);
    const i = o.indexOf(block.id), j = i + d;
    if (j < 0 || j >= o.length) return x;
    [o[i], o[j]] = [o[j]!, o[i]!];
    return { ...x, order: o };
  });
  const sections = sectionsNow(map, edits);
  const inSection = sections.findIndex((sc) => sc.blocks.includes(block.id));
  const toSection = (k: number) => setEdits((x) => {
    const o = editedOrder(map, x).map((b) => b.id).filter((id) => id !== block.id);
    const last = sections[k]!.blocks.filter((id) => id !== block.id).pop();
    o.splice(last ? o.indexOf(last) + 1 : 0, 0, block.id);
    return { ...x, order: o };
  });
  const colourNow = e.color ?? item.color?.raw ?? "";
  const named = Object.keys(map.colours).filter((c) => c !== "$null");
  const lab = e.label ?? item.label?.value ?? "";
  const sources = item.reads.map((k) => ({ k, src: map.sources.find((x) => x.key === k) })).filter((x) => x.src);
  const preview = (k: string) => { const v = s[k]; const t = typeof v === "object" ? JSON.stringify(v) : String(v ?? ""); return t.length > 80 ? t.slice(0, 79) + "…" : t; };
  return (
    <div data-mirror-pathway={item.id} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ ...card }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <b style={{ font: `800 14px ${SANS}`, color: INK, flex: 1 }}>Line {item.line} of {map.file}</b>
          <button type="button" onClick={onClose} style={{ cursor: "pointer", border: "none", background: "transparent", color: DIM, font: `700 12px ${SANS}` }}>Inputs and outputs</button>
        </div>
        {code(item.code)}
        <span style={{ color: DIM, font: `500 12px ${SANS}` }}>
          {block.kind === "group" ? <>Part of <b style={{ color: INK }}>{block.label}</b> (lines {block.from + 1} to {block.to + 1}): one line per element.</> : "One line."}
          {item.guard.length ? <> Shows when {item.guard.join(" and ")}.</> : null}
        </span>
      </div>
      <div style={card} data-mirror-reads={item.reads.join(",")}>
        <b style={{ font: `800 12px ${SANS}`, color: INK }}>Data in</b>
        {sources.length ? sources.map(({ k, src }) => (
          <div key={k} style={{ display: "flex", flexDirection: "column", gap: 3 }}>
            <span style={{ color: DIM, font: `600 12px ${SANS}` }}><b style={{ color: INK }}>$s.{k}</b> · now: {preview(k) || "(empty)"} · from line{src!.lines.length > 1 ? "s" : ""} {src!.lines.join(", ")}</span>
            {code(src!.code)}
          </div>
        )) : <span style={{ color: DIM, font: `500 12px ${SANS}` }}>None: fixed text.</span>}
      </div>
      <div style={card} data-mirror-action={act?.id ?? "none"}>
        <b style={{ font: `800 12px ${SANS}`, color: INK }}>Action out (click)</b>
        {act ? <><span style={{ color: DIM, font: `500 12px ${SANS}` }}>{act.words}{e.action ? <> · rebound from line {act.line}</> : null}</span>{code(act.raw)}</> : <span style={{ color: DIM, font: `500 12px ${SANS}` }}>None: clicking it closes the menu.</span>}
      </div>
      <div style={card}>
        <b style={{ font: `800 12px ${SANS}`, color: INK }}>Remap</b>
        {item.kind === "item" && item.label ? (
          <label style={label}>{item.label.quote === '"' ? "Text (the $( ) parts are filled from the data)" : "Text"}
            <input data-mirror-edit-label="" style={field} value={lab} onChange={(ev) => setItem({ label: ev.target.value === item.label!.value ? undefined : ev.target.value })} />
          </label>
        ) : null}
        {item.kind === "item" && (item.color || !map.menuVar || item.code.includes("Add-Item") || item.labelVar) ? (
          <label style={label}>Colour
            <span style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
              <select data-mirror-edit-colour="" style={{ ...field, width: "auto" }} value={colourNow.startsWith("#") ? "#" : colourNow} onChange={(ev) => setItem({ color: ev.target.value === (item.color?.raw ?? "") ? undefined : ev.target.value === "#" ? "#ffffff" : ev.target.value })}>
                <option value="">The menu's own</option>
                {item.color && !named.includes(item.color.raw) && item.color.raw !== "" ? <option value={item.color.raw}>{item.color.raw} (as written)</option> : null}
                {named.map((c) => <option key={c} value={c}>{c.slice(1)}</option>)}
                <option value="#">Pick…</option>
              </select>
              {colourNow.startsWith("#") ? <input type="color" value={colourNow} onChange={(ev) => setItem({ color: ev.target.value })} /> : null}
            </span>
          </label>
        ) : null}
        {item.kind === "item" ? (
          <label style={label}>Click runs
            <select data-mirror-edit-action="" style={field} value={e.action ?? (act?.id || "none")} onChange={(ev) => { const v = ev.target.value; const orig = item.action ? map.actions.find((a) => a.raw === item.action!.raw)?.id : "none"; setItem({ action: v === orig ? undefined : v }); }}>
              <option value="none">Nothing</option>
              {choices.map((a) => <option key={a.id} value={a.id}>{a.name} · {a.words}</option>)}
            </select>
          </label>
        ) : null}
        <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
          <button type="button" data-mirror-move="up" disabled={order.indexOf(block.id) <= 0} onClick={() => move(-1)} style={{ ...field, width: "auto", cursor: "pointer", display: "inline-flex", gap: 4, alignItems: "center", font: `700 12px ${SANS}` }}><ArrowUp size={12} />Up</button>
          <button type="button" data-mirror-move="down" disabled={order.indexOf(block.id) >= order.length - 1} onClick={() => move(1)} style={{ ...field, width: "auto", cursor: "pointer", display: "inline-flex", gap: 4, alignItems: "center", font: `700 12px ${SANS}` }}><ArrowDown size={12} />Down</button>
          <select data-mirror-edit-section="" aria-label="Move to part" style={{ ...field, width: "auto", font: `700 12px ${SANS}` }} value={inSection} onChange={(ev) => toSection(Number(ev.target.value))}>
            {sections.map((sc, k) => <option key={k} value={k}>In: {sc.name}</option>)}
          </select>
        </div>
        {block.kind === "group" ? <span style={{ color: DIM, font: `500 11.5px ${SANS}` }}>Moving it moves its whole {block.label} part.</span> : null}
      </div>
    </div>
  );
}

function InputsOutputs({ map, edits, setEdits }: { map: ProgramMap; edits: MapEdits; setEdits: (f: (e: MapEdits) => MapEdits) => void }) {
  const lit = (id: string) => map.literals.find((l) => l.id === id)!;
  const setLit = (id: string, v: string) => setEdits((x) => { const l = { ...(x.literals || {}) }; if (v === lit(id).value) delete l[id]; else l[id] = v; return { ...x, literals: l }; });
  const forInput = map.actions.filter((a) => a.scope === null || a.scope === "input").filter((a) => !a.needsState);
  return (
    <div data-mirror-io="" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={card}>
        <b style={{ font: `800 12px ${SANS}`, color: INK }}>Inputs</b>
        {map.inputs.map((i) => (
          <div key={i.id} data-mirror-input={i.id} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <span style={{ color: DIM, font: `600 12px ${SANS}` }}><b style={{ color: INK }}>{i.event}</b> · line {i.line} · {i.does}</span>
            {i.span ? (
              <select data-mirror-edit-input={i.id} style={field} value={edits.inputs?.[i.id] ?? i.action ?? ""} onChange={(ev) => setEdits((x) => { const n = { ...(x.inputs || {}) }; if (ev.target.value === i.action) delete n[i.id]; else n[i.id] = ev.target.value; return { ...x, inputs: n }; })}>
                {forInput.map((a) => <option key={a.id} value={a.id}>{a.id === i.action ? `${a.words} (as written)` : `${a.name} · ${a.words}`}</option>)}
              </select>
            ) : null}
          </div>
        ))}
      </div>
      <div style={card}>
        <b style={{ font: `800 12px ${SANS}`, color: INK }}>Outputs</b>
        {map.outputs.map((o) => (
          <div key={o.id} data-mirror-output={o.id} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <span style={{ color: DIM, font: `600 12px ${SANS}` }}><b style={{ color: INK }}>{o.what}</b> · line {o.line}</span>
            {o.literals.map((id) => <input key={id} data-mirror-edit-literal={id} style={field} value={edits.literals?.[id] ?? lit(id).value} onChange={(ev) => setLit(id, ev.target.value)} />)}
            {!o.literals.length ? code(o.code) : null}
          </div>
        ))}
      </div>
      <div style={card}>
        <b style={{ font: `800 12px ${SANS}`, color: INK }}>Where the data comes from</b>
        {map.sources.map((d) => <div key={d.key} style={{ color: DIM, font: `500 11.5px ${SANS}` }}><b style={{ color: INK, fontFamily: MONO }}>$s.{d.key}</b> · line{d.lines.length > 1 ? "s" : ""} {d.lines.join(", ")}</div>)}
        {!map.sources.length ? <span style={{ color: DIM, font: `500 12px ${SANS}` }}>This program reads no data: its lines are fixed.</span> : null}
      </div>
    </div>
  );
}
