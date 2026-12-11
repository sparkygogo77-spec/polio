"use client";
/**
 * 🗂 ENVSPACES (J, 11 Dec 2026: "I want dynamic environments and workspaces as another subsection under the builder
 * itself ... a dynamic environment that actively generates worlds in which our mod has a gauranteed chance to spawn in
 * the dynamics that i ask for").
 *
 * /builder/environments: workspaces down the left (each keeps its name, J's words and its seed in this browser); on the
 * right J names the dynamics in his own words ("a spider and some villagers"), presses Generate, and gets the world in
 * 3D with a list of everything it holds and where (the spider in the cave nearest to straight under the village).
 */
import * as React from "react";
import type { RouteProps } from "@/core/types";
import { closePage } from "@/core/shell/workspacePages";
import { KINDS, allHeld, generateEnv, readDynamics, type Env } from "./envgen";
import { EnvView } from "./EnvView";

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.16)", GOOD = "#7dff8a", SANS = "Inter, system-ui, sans-serif";
const KEY = "polio.envspaces.v1";

export type Workspace = { id: string; name: string; words: string; seed: number; made: string };

const FIRST: Workspace = { id: "village-spider", name: "Village over a spider cave", words: "a spider and some villagers", seed: 1, made: "2026-12-11" };

function load(): Workspace[] {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? "null"); if (Array.isArray(v) && v.length) return v as Workspace[]; } catch { /* private window */ }
  return [FIRST];
}
function save(list: Workspace[]) { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* private window */ } }

const press: React.CSSProperties = { cursor: "pointer", transition: "transform 90ms ease, border-color 120ms ease, background 120ms ease" };
const down = { onPointerDown: (e: React.PointerEvent<HTMLElement>) => { e.currentTarget.style.transform = "scale(0.97)"; }, onPointerUp: (e: React.PointerEvent<HTMLElement>) => { e.currentTarget.style.transform = ""; }, onPointerLeave: (e: React.PointerEvent<HTMLElement>) => { e.currentTarget.style.transform = ""; } };
const key = (on = false): React.CSSProperties => ({ ...press, height: 28, padding: "0 11px", borderRadius: 8, border: `1px solid ${on ? INK : EDGE}`, background: on ? "rgba(255,255,255,0.1)" : "transparent", color: INK, font: `700 12px ${SANS}`, whiteSpace: "nowrap" });
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
const ADD = [...KINDS.map((k) => (k === "villager" ? "some villagers" : `a ${k}`)), "in a jungle", "in a swamp", "in the mountains", "a cave"];

export function EnvironmentsPage(_: RouteProps) {
  const [list, setList] = React.useState<Workspace[]>([FIRST]);
  const [openId, setOpenId] = React.useState(FIRST.id);
  React.useEffect(() => { const l = load(); setList(l); setOpenId(l[0]!.id); }, []);
  const ws = list.find((w) => w.id === openId) ?? list[0]!;
  const edit = (patch: Partial<Workspace>) => setList((was) => { const n = was.map((w) => (w.id === ws.id ? { ...w, ...patch } : w)); save(n); return n; });
  const [words, setWords] = React.useState(ws.words);
  React.useEffect(() => setWords(ws.words), [ws.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const [env, setEnv] = React.useState<Env | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [cut, setCut] = React.useState(true);
  const dyn = React.useMemo(() => readDynamics(words), [words]);
  const run = React.useCallback((w: string, seed: number) => {
    setBusy(true);
    setTimeout(() => { setEnv(generateEnv(readDynamics(w), seed)); setBusy(false); }, 20);
  }, []);
  /* a workspace opens with its world */
  React.useEffect(() => { run(ws.words, ws.seed); }, [ws.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const generate = (seed = ws.seed) => { edit({ words, seed }); run(words, seed); };
  const add = () => {
    const id = `ws-${Date.now().toString(36)}`, w: Workspace = { id, name: `Workspace ${list.length + 1}`, words: "", seed: Math.floor(Math.random() * 1e6), made: new Date().toISOString().slice(0, 10) };
    setList((was) => { const n = [...was, w]; save(n); return n; }); setOpenId(id); setEnv(null);
  };
  const drop = (id: string) => setList((was) => { const n = was.filter((w) => w.id !== id); const keep = n.length ? n : [FIRST]; save(keep); if (id === openId) setOpenId(keep[0]!.id); return keep; });
  const held = env ? allHeld(readDynamics(ws.words), env) : false;

  return (
    <section data-envspaces={list.length} style={{ display: "grid", gridTemplateColumns: "minmax(170px, 220px) minmax(0, 1fr)", gap: 14, padding: "16px 22px 24px", color: INK, font: `500 13px ${SANS}`, minHeight: "100%" }}>
      <aside data-env-panel="workspaces" style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <h2 style={{ margin: 0, font: `800 15px ${SANS}` }}>Workspaces</h2>
          <button type="button" data-env-new="" onClick={add} {...down} style={{ ...key(), marginLeft: "auto", height: 24 }}>+ New</button>
        </div>
        {list.map((w) => (
          <div key={w.id} data-env-ws={w.id} aria-current={w.id === ws.id} onClick={() => setOpenId(w.id)} {...down}
            style={{ ...press, display: "grid", gap: 2, padding: "8px 10px", borderRadius: 9, border: `1px solid ${w.id === ws.id ? INK : EDGE}`, background: w.id === ws.id ? "rgba(255,255,255,0.08)" : "transparent", minWidth: 0 }}>
            <span style={{ display: "flex", gap: 6, alignItems: "center" }}>
              <b style={{ font: `700 13px ${SANS}`, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1 }}>{w.name}</b>
              {list.length > 1 ? <button type="button" title="Delete this workspace" data-env-drop={w.id} onClick={(e) => { e.stopPropagation(); drop(w.id); }} style={{ ...press, border: 0, background: "transparent", color: DIM, font: `700 12px ${SANS}` }}>✕</button> : null}
            </span>
            <span style={{ color: DIM, font: `500 11px ${SANS}`, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{w.words || "nothing asked yet"}</span>
          </div>
        ))}
        <button type="button" onClick={() => closePage("/builder/environments")} {...down} style={{ ...key(), marginTop: 8, alignSelf: "flex-start", color: DIM }}>Close</button>
      </aside>

      <div style={{ display: "flex", flexDirection: "column", gap: 12, minWidth: 0 }}>
        <div data-env-panel="ask" style={{ display: "grid", gap: 8, padding: 12, borderRadius: 12, border: `1px solid ${EDGE}`, background: "rgba(255,255,255,0.03)" }}>
          <input data-env-name="" value={ws.name} onChange={(e) => edit({ name: e.target.value })} aria-label="Workspace name"
            style={{ background: "transparent", border: 0, color: INK, font: `800 17px ${SANS}`, outline: "none", minWidth: 0 }} />
          <label style={{ display: "grid", gap: 4 }}>
            <span style={{ color: DIM }}>What should be in the world, in your words</span>
            <textarea data-env-words="" value={words} rows={2} onChange={(e) => setWords(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); generate(); } }}
              placeholder="a spider and some villagers"
              style={{ resize: "vertical", borderRadius: 8, border: `1px solid ${EDGE}`, background: "rgba(0,0,0,0.25)", color: INK, font: `500 14px ${SANS}`, padding: "8px 10px" }} />
          </label>
          <div data-env-add="" style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
            {ADD.map((a) => <button key={a} type="button" onClick={() => setWords((w) => (w.trim() ? `${w.trim()} and ${a}` : a))} {...down} style={{ ...key(), height: 24, padding: "0 8px", font: `600 11px ${SANS}`, color: DIM }}>+ {a}</button>)}
          </div>
          <div data-env-reads="" style={{ color: DIM, font: `500 12px ${SANS}` }}>
            {dyn.mobs.length || dyn.biome ? <>Reads as: {[...dyn.mobs.map((m) => `${plural(m.count, m.kind)} ${m.where === "cave" ? (dyn.village ? "in the cave nearest under the village" : "in a cave") : m.kind === "villager" ? "in a village" : `on the ${m.where}`}`), dyn.biome ? `in ${dyn.biome.replace("_", " ")}` : null].filter(Boolean).join(" · ")}</>
              : "Name a creature (spider, villagers, creeper, cow, shark…), a biome or a cave."}
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
            <button type="button" data-env-generate="" disabled={busy || !words.trim()} onClick={() => generate()} {...down} style={{ ...key(true), background: "rgba(125,255,138,0.16)", borderColor: GOOD, opacity: busy || !words.trim() ? 0.5 : 1 }}>{busy ? "Generating…" : "Generate"}</button>
            <button type="button" data-env-another="" disabled={busy || !words.trim()} onClick={() => generate(Math.floor(Math.random() * 1e6))} {...down} style={key()}>Another world</button>
            <span style={{ color: DIM, font: `500 11px ${SANS}` }}>seed {ws.seed}</span>
          </div>
        </div>

        {env ? (
          <>
            <div data-env-panel="holds" data-env-held={held ? "all" : "missing"} style={{ display: "grid", gap: 4, padding: "10px 12px", borderRadius: 12, border: `1px solid ${held ? "rgba(125,255,138,0.4)" : "#ffb09a"}` }}>
              <b style={{ font: `700 13px ${SANS}` }}>{held ? "✓ This world holds everything you asked for" : "Something asked for is missing"}</b>
              <span style={{ color: DIM, font: `500 12px ${SANS}` }}>{env.biome} · cut at {env.found}</span>
              {env.village ? <span data-env-hold="village">✓ a village (well, bell, houses and paths) in the {env.biome}</span> : null}
              {env.holds.map((h) => <span key={h.kind} data-env-hold={h.kind}>{h.count ? "✓" : "✗"} {plural(h.count, h.kind)} {h.where}</span>)}
            </div>
            <div data-env-panel="view" style={{ display: "grid", gridTemplateRows: "auto minmax(320px, 58vh)", gap: 6 }}>
              <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                {(env.cave ? [true, false] : [false]).map((v) => <button key={String(v)} type="button" data-env-cut={v ? "cut" : "whole"} aria-pressed={(cut && !!env.cave) === v} onClick={() => setCut(v)} {...down} style={key((cut && !!env.cave) === v)}>{v ? "Cut through the cave" : "Whole world"}</button>)}
                <span style={{ color: DIM, font: `500 11px ${SANS}` }}>drag to turn · scroll to zoom</span>
              </div>
              <EnvView env={env} cut={cut && !!env.cave} />
            </div>
          </>
        ) : busy ? <div style={{ color: DIM }}>Generating…</div> : null}
      </div>
    </section>
  );
}
