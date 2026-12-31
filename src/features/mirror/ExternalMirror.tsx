"use client";
/**
 * MIRROR for any app: bring in a till's, kiosk's or menu's layout, see it working, click any button to see where it is in the
 * file, what it does and where the result goes, change any of that live, and take it away as the same JSON, a page or a
 * PowerShell window. The rules are in externalMap.ts; the programs it writes in externalExport.ts.
 */
import * as React from "react";
import { ArrowDown, ArrowLeft, ArrowUp, Download, FileUp, RotateCcw } from "lucide-react";
import { VirtualList } from "@/core/ui";
import {
  ACTIONS, OUTPUTS, SAMPLE, canMove, cleanEdits, countEdits, editNode, editedNodes, exportJson, money, moveNode, press, readApp, readPrice, runtimeOf, safeColour, safeUrl, startState, totalOf,
  type ActionType, type ExtEdits, type ExtMap, type ExtNode, type NodeEdit, type OutputId, type RunNode, type RunState,
} from "./externalMap";
import { exportHtml, exportPs1App } from "./externalExport";

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.16)", GREEN = "#7dff8a", AMBER = "#f0b43c";
const SANS = "Inter, system-ui, sans-serif", MONO = "ui-monospace, Consolas, monospace";
const KEY = "polio.mirror.external.v1";
const btn: React.CSSProperties = { cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6, minHeight: 28, padding: "0 11px", borderRadius: 8, border: `1px solid ${EDGE}`, background: "transparent", color: INK, font: `700 12px ${SANS}` };
const field: React.CSSProperties = { width: "100%", boxSizing: "border-box", padding: "6px 8px", borderRadius: 7, border: `1px solid ${EDGE}`, background: "rgba(10,8,26,0.6)", color: INK, font: `500 12px ${SANS}` };
const card: React.CSSProperties = { padding: "10px 12px", borderRadius: 10, border: `1px solid ${EDGE}`, background: "rgba(10,8,26,0.5)", display: "flex", flexDirection: "column", gap: 8 };
const tag: React.CSSProperties = { display: "flex", flexDirection: "column", gap: 4, color: DIM, font: `600 12px ${SANS}` };
const head: React.CSSProperties = { font: `800 12px ${SANS}`, color: INK };

type Loaded = { map: ExtMap; edits: ExtEdits };
function saved(): Loaded | null {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null") as { source?: unknown; edits?: unknown } | null;
    if (typeof raw?.source !== "string") return null;
    const map = readApp(raw.source);
    return { map, edits: cleanEdits(map, raw.edits) };
  } catch { return null; }
}
/** Black or white, whichever reads on this colour. Named colours fall back to white. */
function inkOn(c: string): string {
  const h = /^#(..)(..)(..)$/.exec(c.replace(/^#(.)(.)(.)$/, "#$1$1$2$2$3$3")), v = h ? h.slice(1).map((x) => parseInt(x, 16)) : (/^rgb/.test(c) ? c.match(/\d+/g)!.map(Number) : null);
  return v && v[0]! * 0.299 + v[1]! * 0.587 + v[2]! * 0.114 > 150 ? "#111" : "#fff";
}
function download(text: string, name: string, type: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name; a.click();
  window.setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export default function ExternalMirror() {
  const [app, setApp] = React.useState<Loaded | null>(saved);
  const [draft, setDraft] = React.useState("");
  const [error, setError] = React.useState("");
  const [bringing, setBringing] = React.useState(false);
  const picker = React.useRef<HTMLInputElement>(null);
  const [unsaved, setUnsaved] = React.useState(false);
  const keep = (next: Loaded) => { setApp(next); try { localStorage.setItem(KEY, JSON.stringify({ source: next.map.source, edits: next.edits })); setUnsaved(false); } catch { setUnsaved(true); } };
  const bring = (source: string) => {
    try { keep({ map: readApp(source), edits: {} }); setError(""); setDraft(""); setBringing(false); }
    catch (e) { setError(e instanceof Error ? e.message : "This file cannot be read"); }
  };
  const open = !app || bringing;
  return (
    <div data-ext-mirror={app ? app.map.format : "empty"} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      {open ? (
        <section aria-label="Bring in an app" style={card} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) void f.text().then(bring); }}>
          <b style={head}>Bring in an app&apos;s layout</b>
          <span style={{ color: DIM, font: `500 12px ${SANS}` }}>Drop or paste a JSON layout from a till, kiosk or menu, or a menu tree as indented lines (<code style={{ fontFamily: MONO }}>Coffee $3.20 -&gt; add_item</code>). It stays in this browser.</span>
          <textarea data-ext-paste="" aria-label="Layout to bring in" rows={7} value={draft} onChange={(e) => setDraft(e.target.value)} spellCheck={false} style={{ ...field, fontFamily: MONO, resize: "vertical" }} />
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" data-ext-read="" style={{ ...btn, borderColor: `${GREEN}88`, opacity: draft.trim() ? 1 : 0.5 }} disabled={!draft.trim()} onClick={() => bring(draft)}>Read it</button>
            <button type="button" style={btn} onClick={() => picker.current?.click()}><FileUp size={13} />Choose a file</button>
            <button type="button" data-ext-sample="" style={btn} onClick={() => bring(SAMPLE)}>Try a cafe till</button>
            {app && <button type="button" style={btn} onClick={() => { setBringing(false); setError(""); }}>Cancel</button>}
            <input ref={picker} hidden type="file" data-ext-file="" accept=".json,.txt,.tree,.menu,application/json,text/plain" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void f.text().then(bring); }} />
          </div>
          {error && <p role="alert" data-ext-error="" style={{ margin: 0, color: "#ffb3b3", font: `600 12px ${SANS}` }}>{error}.</p>}
        </section>
      ) : null}
      {app && !bringing ? <Bench key={app.map.source} app={app} keep={keep} unsaved={unsaved} another={() => setBringing(true)} /> : null}
    </div>
  );
}

function Bench({ app: { map, edits }, keep, unsaved, another }: { app: Loaded; keep: (x: Loaded) => void; unsaved: boolean; another: () => void }) {
  const now = React.useMemo(() => editedNodes(map, edits), [map, edits]);
  const run = React.useMemo(() => runtimeOf(map, edits), [map, edits]);
  const [held, setHeld] = React.useState<RunState>(() => startState(run));
  const [sel, setSel] = React.useState<string | null>(null);
  const [works, setWorks] = React.useState(true);
  const [find, setFind] = React.useState("");
  const [failed, setFailed] = React.useState("");
  /* a screen hidden while it is showing sends the view home */
  const state = Object.hasOwn(run.nodes, held.screen) ? held : { ...held, screen: run.root, trail: [] };
  const edit = (id: string, patch: NodeEdit) => keep({ map, edits: editNode(map, edits, id, patch) });
  const changes = countEdits(edits), screen = run.nodes[state.screen]!, kids = screen.children.map((id) => run.nodes[id]!);
  const tap = (id: string) => {
    setSel(id);
    if (!works) return;
    const next = press(run, state, id);
    setHeld(next);
    if (next.url) window.open(next.url, "_blank", "noopener,noreferrer");
  };
  const file = run.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "app";
  const out = (kind: "json" | "html" | "ps1") => {
    try {
      if (kind === "json") download(exportJson(map, edits), `${file}.json`, "application/json");
      else if (kind === "html") download(exportHtml(run), `${file}.html`, "text/html");
      else download(exportPs1App(run), `${file}.ps1`, "text/plain");
      setFailed("");
    } catch (e) { setFailed(e instanceof Error ? e.message : "That could not be exported"); }
  };
  const q = find.trim().toLowerCase();
  const list = map.order.slice(1).filter((id) => !q || `${now[id]!.label} ${ACTIONS[now[id]!.action.type].name} ${now[id]!.action.target}`.toLowerCase().includes(q));
  return (
    <>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <b style={{ font: `800 15px ${SANS}` }}>{run.name}</b>
        <span data-ext-count={map.order.length - 1} style={{ color: DIM, font: `600 12px ${SANS}` }}>{map.order.length - 1} buttons and screens{changes ? ` · ${changes} change${changes === 1 ? "" : "s"}` : ""}</span>
        <span style={{ flex: 1 }} />
        {(["json", "html", "ps1"] as const).map((k) => <button key={k} type="button" data-ext-export={k} style={{ ...btn, borderColor: `${GREEN}88` }} onClick={() => out(k)}><Download size={13} />{{ json: "JSON", html: "Web page", ps1: "PowerShell" }[k]}</button>)}
        {changes ? <button type="button" data-ext-undo="" style={btn} onClick={() => keep({ map, edits: {} })}><RotateCcw size={13} />Undo all</button> : null}
        <button type="button" data-ext-another="" style={btn} onClick={another}>Bring in another</button>
      </div>
      {failed && <p role="alert" style={{ margin: 0, color: "#ffb3b3", font: `600 12px ${SANS}` }}>{failed}.</p>}
      {unsaved && <p role="status" style={{ margin: 0, color: AMBER, font: `600 12px ${SANS}` }}>This app is too big to keep in the browser: export it before you leave.</p>}
      <div style={{ display: "flex", gap: 16, alignItems: "flex-start", flexWrap: "wrap" }}>
        <div style={{ flex: "2 1 420px", minWidth: 0, display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ ...card, background: "#12151c" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              {state.screen !== run.root && <button type="button" data-ext-back="" aria-label="Back" style={btn} onClick={() => setHeld({ ...state, screen: state.trail.at(-1) ?? screen.parent ?? run.root, trail: state.trail.slice(0, -1), message: "" })}><ArrowLeft size={13} /></button>}
              <b data-ext-screen={state.screen} style={{ flex: 1, font: `800 14px ${SANS}` }}>{state.screen === run.root ? run.name : screen.label}</b>
              <label style={{ display: "flex", gap: 6, alignItems: "center", color: DIM, font: `600 12px ${SANS}`, cursor: "pointer" }}><input type="checkbox" data-ext-works="" checked={works} onChange={(e) => setWorks(e.target.checked)} />Clicks work</label>
            </div>
            <Pad kids={kids} sel={sel} state={state} tap={tap} />
            {state.message && <p role="status" data-ext-message="" style={{ margin: 0, padding: "8px 10px", borderRadius: 8, background: "#3d3413", color: "#ffe9a8", font: `600 12px ${SANS}`, whiteSpace: "pre-wrap" }}>{state.message}</p>}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 10 }}>
            <div style={card} data-ext-order={state.order.length}>
              <b style={{ ...head, display: "flex", justifyContent: "space-between" }}><span>Order</span><span data-ext-total="">{money(totalOf(state))}</span></b>
              <div style={{ maxHeight: 130, overflow: "auto", overscrollBehavior: "contain", color: DIM, font: `500 12px ${SANS}` }}>
                {state.order.slice(-60).map((x, i) => <div key={i} style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><span>{x.label}</span><span>{money(x.price)}</span></div>)}
                {!state.order.length && "Empty"}
              </div>
            </div>
            {state.receipt && <div style={card}><b style={head}>Receipt</b><pre data-ext-receipt="" style={{ margin: 0, whiteSpace: "pre-wrap", maxHeight: 130, overflow: "auto", font: `500 11.5px ${MONO}`, color: INK }}>{state.receipt}</pre></div>}
            {state.commands.length > 0 && <div style={card}><b style={head}>Commands it would send</b><pre data-ext-commands="" style={{ margin: 0, whiteSpace: "pre-wrap", maxHeight: 130, overflow: "auto", font: `500 11.5px ${MONO}`, color: INK }}>{state.commands.join("\n")}</pre></div>}
          </div>
        </div>
        <div style={{ flex: "1 1 300px", minWidth: 270, maxWidth: 460, display: "flex", flexDirection: "column", gap: 10 }}>
          {sel !== null && now[sel] ? <Inspect key={sel} map={map} now={now} node={now[sel]!} edits={edits} edit={edit} move={(by) => keep({ map, edits: moveNode(map, edits, sel, by) })} /> : <p style={{ ...card, margin: 0, color: DIM, font: `500 12px ${SANS}` }}>Click a button to see where it is in the file, what it does and where the result goes. All of it can be changed.</p>}
          <div style={card}>
            <input type="search" data-ext-find="" aria-label="Find a button" placeholder="Find a button or action" value={find} onChange={(e) => setFind(e.target.value)} style={field} />
            <VirtualList items={list} getKey={(id) => id} estimateSize={30} className="h-60" empty={<span style={{ color: DIM, font: `500 12px ${SANS}` }}>Nothing matches.</span>} renderItem={(id) => {
              const n = now[id]!;
              return <button type="button" data-ext-row={id} onClick={() => setSel(id)} style={{ width: "100%", height: 28, display: "flex", gap: 8, alignItems: "center", padding: "0 8px", border: 0, borderRadius: 6, cursor: "pointer", background: sel === id ? "rgba(125,255,138,0.14)" : "transparent", color: n.hidden ? DIM : INK, font: `600 12px ${SANS}`, textAlign: "left" }}>
                <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", textDecoration: n.hidden ? "line-through" : undefined }}>{n.label}</span><span style={{ color: edits.nodes?.[id] ? AMBER : DIM, fontWeight: 500, whiteSpace: "nowrap" }}>{ACTIONS[n.action.type].name}</span></button>;
            }} />
          </div>
        </div>
      </div>
    </>
  );
}

function Pad({ kids, sel, state, tap }: { kids: RunNode[]; sel: string | null; state: RunState; tap: (id: string) => void }) {
  const placed = kids.length > 0 && kids.every((k) => k.rect);
  /* a screen with hundreds of buttons shows them a page at a time */
  const [page, setPage] = React.useState(0);
  const PAGE = 100, pages = Math.ceil(kids.length / PAGE), at = Math.min(page, Math.max(0, pages - 1)), shown = kids.slice(at * PAGE, (at + 1) * PAGE);
  return (
    <>
      <div data-ext-pad={placed ? "placed" : "grid"} style={placed ? { position: "relative", height: "clamp(300px, 52vh, 560px)" } : { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(112px, 1fr))", gridAutoRows: 72, gap: 8, maxHeight: 520, overflow: "auto", overscrollBehavior: "contain" }}>
        {shown.map((k) => {
          const bg = safeColour(k.colour) || (k.kind === "label" ? "transparent" : "#2b3342"), on = k.action.type === "set_value" && state.values[k.action.target || k.label];
          return (
            <button key={k.id} type="button" data-ext-button={k.id} aria-pressed={k.action.type === "set_value" ? !!on : undefined} title={k.key || undefined} onClick={() => tap(k.id)}
              style={{ ...(placed ? { position: "absolute", left: `${k.rect![0] * 100}%`, top: `${k.rect![1] * 100}%`, width: `${k.rect![2] * 100}%`, height: `${k.rect![3] * 100}%` } : {}), cursor: "pointer", border: 0, borderRadius: 9, padding: 6, overflow: "hidden", overflowWrap: "anywhere", background: bg, color: bg === "transparent" ? INK : inkOn(bg), font: `700 13px ${SANS}`, outline: sel === k.id ? `2px solid ${GREEN}` : on ? `2px solid ${AMBER}` : undefined, outlineOffset: -2 }}>
              {k.label}{k.price !== null && <span style={{ display: "block", fontWeight: 500, opacity: 0.85 }}>{money(k.price)}</span>}
            </button>
          );
        })}
        {!kids.length && <span style={{ color: DIM, font: `500 12px ${SANS}` }}>This screen is empty.</span>}
      </div>
      {pages > 1 && <div style={{ display: "flex", gap: 8, alignItems: "center", color: DIM, font: `600 12px ${SANS}` }}><button type="button" style={btn} disabled={!at} onClick={() => setPage(at - 1)}>Previous</button>{at + 1} of {pages}<button type="button" style={btn} disabled={at >= pages - 1} onClick={() => setPage(at + 1)}>Next</button></div>}
    </>
  );
}

function Inspect({ map, now, node: n, edits, edit, move }: { map: ExtMap; now: Record<string, ExtNode>; node: ExtNode; edits: ExtEdits; edit: (id: string, p: NodeEdit) => void; move: (by: -1 | 1) => void }) {
  const was = map.nodes[n.id]!, from = map.src[n.id]?.node, text = from ? map.source.slice(from.start, from.end) : map.source.split(/\r?\n/)[was.line - 1] ?? "";
  const brothers = n.parent === null ? [] : now[n.parent]!.children, i = brothers.indexOf(n.id), A = ACTIONS[n.action.type];
  const bare = from?.t === "arr";
  const [price, setPrice] = React.useState(n.price === null ? "" : money(n.price));
  const screens = map.order.filter((id) => now[id]!.kind === "screen");
  const setAction = (patch: Partial<ExtNode["action"]>) => edit(n.id, { action: { ...n.action, ...patch } });
  return (
    <section aria-label={`About ${n.label}`} data-ext-inspect={n.id} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={card}>
        <b style={head}>Line {was.line} of the file{edits.nodes?.[n.id] ? <span style={{ color: AMBER }}> · changed</span> : null}</b>
        <code style={{ display: "block", whiteSpace: "pre-wrap", wordBreak: "break-word", maxHeight: 110, overflow: "auto", overscrollBehavior: "contain", font: `500 11.5px/1.45 ${MONO}`, color: "#d7e3ff" }}>{text.length > 600 ? `${text.slice(0, 600)}…` : text}</code>
      </div>
      <div style={card}>
        <label style={tag}>Name<input data-ext-label="" style={field} value={n.label} onChange={(e) => edit(n.id, { label: e.target.value })} /></label>
        {bare ? <span style={{ color: DIM, font: `500 12px ${SANS}` }}>This is a plain list in the file, so only its name and order can change.</span> : <>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
            <label style={tag}>Price<input data-ext-price="" inputMode="decimal" placeholder="None" style={field} value={price} onChange={(e) => { setPrice(e.target.value); const v = readPrice(e.target.value); if (v !== null || !e.target.value.trim()) edit(n.id, { price: v }); }} /></label>
            <label style={tag}>Colour<input data-ext-colour="" type="color" style={{ ...field, padding: 2, height: 30 }} value={/^#[0-9a-f]{6}$/i.test(n.colour) ? n.colour : "#2b3342"} onChange={(e) => edit(n.id, { colour: e.target.value })} /></label>
            <label style={tag}>Key<input data-ext-key="" placeholder="None" maxLength={40} style={field} value={n.key} onChange={(e) => edit(n.id, { key: e.target.value })} /></label>
          </div>
          <label style={tag}>When pressed
            <select data-ext-action="" style={field} value={n.action.type} onChange={(e) => { const type = e.target.value as ActionType; edit(n.id, { action: { type, target: type === was.action.type ? was.action.target : type === "navigate" ? screens.find((x) => x !== n.parent && x !== n.id) ?? map.root : "", output: ACTIONS[type].output } }); }}>
              {(Object.keys(ACTIONS) as ActionType[]).map((k) => <option key={k} value={k}>{ACTIONS[k].name}</option>)}
            </select>
          </label>
          {n.action.type === "navigate" ? (
            <label style={tag}>Screen<select data-ext-target="" style={field} value={n.action.target} onChange={(e) => setAction({ target: e.target.value })}>
              {!screens.includes(n.action.target) && <option value={n.action.target}>{n.action.target} (not in this file)</option>}
              {screens.map((id) => <option key={id} value={id}>{now[id]!.label}</option>)}
            </select></label>
          ) : A.target ? <label style={tag}>{A.target}<input data-ext-target="" style={field} value={n.action.target} onChange={(e) => setAction({ target: e.target.value })} />{n.action.type === "open_url" && n.action.target && !safeUrl(n.action.target) ? <span style={{ color: AMBER }}>Only web, mail and phone links open.</span> : null}</label> : null}
          <label style={tag}>The result shows in
            <select data-ext-output="" style={field} value={n.action.output} onChange={(e) => setAction({ output: e.target.value as OutputId })}>
              {(Object.keys(OUTPUTS) as OutputId[]).filter((k) => k === A.output || k === n.action.output || ["none", "message", "receipt", "command"].includes(k)).map((k) => <option key={k} value={k}>{OUTPUTS[k]}</option>)}
            </select>
          </label>
        </>}
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {canMove(map, n.id) && <><button type="button" data-ext-move="up" style={{ ...btn, opacity: i > 0 ? 1 : 0.45 }} disabled={i <= 0} onClick={() => move(-1)}><ArrowUp size={12} />Earlier</button>
            <button type="button" data-ext-move="down" style={{ ...btn, opacity: i < brothers.length - 1 ? 1 : 0.45 }} disabled={i >= brothers.length - 1} onClick={() => move(1)}><ArrowDown size={12} />Later</button></>}
          {!bare && n.parent !== null && <button type="button" data-ext-hide="" aria-pressed={n.hidden} style={btn} onClick={() => edit(n.id, { hidden: !n.hidden })}>{n.hidden ? "Show it again" : "Hide it"}</button>}
        </div>
      </div>
    </section>
  );
}
