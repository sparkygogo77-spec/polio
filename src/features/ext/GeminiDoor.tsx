"use client";
/**
 * 🔌 GEMINIDOOR (J, 9 Dec: "give me an apparatus within the builder to import my agents"): the ＋ Models door beside the
 * outside models' chips. Three parts, top to bottom:
 *   Key: J pastes his Google AI Studio key once; the Helper tests it with Google and keeps it in Windows Credential
 *        Manager. The field empties at once; the Builder never holds or shows the key again, only "key set".
 *   Models: every model his key can use, read from Google (Neon, Hydrogen, …), with its token limits. "Agent" turns one
 *        into an outside model with its own chip and panel; ticking two or more picks them for Compare.
 *   Compare: one prompt to the picked models at once, the answers side by side (AI Studio's Playground, here).
 * All of it through the Helper's /ext/door doors (helper/server/gemini.ts).
 */
import * as React from "react";
import { HELPER_ORIGIN } from "../agents/context";
import { readSoon } from "./extData";
import { GeminiBench } from "./GeminiBench";

const INK = "#f6f1ff", SOFT = "#d9d0ee", DIM = "#a9b6c8", TEAL = "#22d3ee";
const mono = "ui-monospace, 'JetBrains Mono', Menlo, Consolas, monospace";
const chip: React.CSSProperties = { height: 24, padding: "0 9px", borderRadius: 7, fontSize: 11.5, fontWeight: 800, color: INK, background: "rgba(255,255,255,.12)", border: "1px solid rgba(255,255,255,.28)", cursor: "pointer", whiteSpace: "nowrap" };
const field: React.CSSProperties = { boxSizing: "border-box", fontFamily: mono, fontSize: 12, color: INK, background: "rgba(0,0,0,.45)", border: "1px solid rgba(255,255,255,.22)", borderRadius: 6, padding: "4px 7px" };

export type DoorModel = { model: string; name: string; description: string; inputTokenLimit: number | null; outputTokenLimit: number | null; methods: string[] };
export type DoorAgent = { agent: string; model: string; name: string; colour: string };
type DoorState = { keySet: boolean; keyFrom: "store" | "env" | null; agents: DoorAgent[] };
type Answer = { ok: boolean; model: string; text?: string; error?: string; images?: { mime: string; data: string }[]; tokensIn?: number; tokensOut?: number; ms: number };

/** One call to a door; long ones (compare) get two minutes. */
async function door(path: string, body?: Record<string, unknown>, waitMs = 20_000): Promise<Record<string, unknown> & { ok?: boolean; error?: string }> {
  const stop = new AbortController();
  const t = setTimeout(() => stop.abort(), waitMs);
  try {
    const r = await fetch(`${HELPER_ORIGIN}/ext/door${path}`, body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store", signal: stop.signal } : { cache: "no-store", signal: stop.signal });
    const j = await r.json().catch(() => null);
    if (!j) return { ok: false, error: r.status === 404 ? "the Helper on your PC is older than this Builder: press Update Polio Helper" : `the Helper answered ${r.status}` };
    return j;
  } catch { return { ok: false, error: stop.signal.aborted ? "Google took too long" : "the Polio Helper isn't answering on this PC" }; } finally { clearTimeout(t); }
}

/** "1M in · 65k out": a model's limits in his words. */
export const limits = (m: Pick<DoorModel, "inputTokenLimit" | "outputTokenLimit">) => {
  const k = (n: number) => (n >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}k` : String(n));
  return [m.inputTokenLimit ? `${k(m.inputTokenLimit)} in` : "", m.outputTokenLimit ? `${k(m.outputTokenLimit)} out` : ""].filter(Boolean).join(" · ") || "limits not given";
};
/** Models that answer prompts first, newest-sounding names first within each. */
export const sortModels = (list: DoorModel[]) => [...list].sort((a, b) => Number(b.methods.includes("generateContent")) - Number(a.methods.includes("generateContent")) || b.model.localeCompare(a.model));

export function GeminiDoor({ onClose }: { onClose: () => void }) {
  const [st, setSt] = React.useState<DoorState | null>(null);
  const [said, setSaid] = React.useState("");
  const [key, setKey] = React.useState("");
  const [busy, setBusy] = React.useState("");
  const [models, setModels] = React.useState<DoorModel[] | null>(null);
  const [modelsSaid, setModelsSaid] = React.useState("");
  const [find, setFind] = React.useState("");
  const [picked, setPicked] = React.useState<string[]>([]);
  const [prompt, setPrompt] = React.useState("");
  const [answers, setAnswers] = React.useState<Answer[] | null>(null);
  const take = (j: Record<string, unknown>) => { if (typeof j.keySet === "boolean") setSt({ keySet: j.keySet, keyFrom: (j.keyFrom as DoorState["keyFrom"]) ?? null, agents: Array.isArray(j.agents) ? (j.agents as DoorAgent[]) : [] }); };
  /* Closed, or asked again since: an older answer is dropped, never written over a newer one. */
  const aliveRef = React.useRef(true);
  const modelsSeqRef = React.useRef(0);
  React.useEffect(() => { aliveRef.current = true; return () => { aliveRef.current = false; modelsSeqRef.current++; }; }, []);
  const loadModels = React.useCallback(async () => {
    const seq = ++modelsSeqRef.current;
    setModelsSaid("Reading your models from Google…");
    const j = await door("/models");
    if (!aliveRef.current || seq !== modelsSeqRef.current) return;
    take(j);
    if (j.ok && Array.isArray(j.models)) { setModels(sortModels(j.models as DoorModel[])); setModelsSaid(""); } else { setModels(null); setModelsSaid(j.error === "no key yet" ? "" : `Couldn't read them: ${j.error}.`); }
  }, []);
  React.useEffect(() => {
    let alive = true;
    void door("").then((j) => { if (!alive) return; take(j); if (!j.ok) setSaid(`Not reached: ${j.error}.`); else if (j.keySet) void loadModels(); });
    return () => { alive = false; };
  }, [loadModels]);

  const saveKey = async () => {
    const k = key.trim();
    setKey(""); // the field never keeps it
    if (!k) return;
    setBusy("key"); setSaid("Testing it with Google…");
    const j = await door("/key", { key: k });
    setBusy(""); take(j);
    setSaid(j.ok ? String(j.says ?? "") : `Not saved: ${j.error}.`);
    if (j.ok && j.works) void loadModels();
  };
  const test = async () => { setBusy("test"); const j = await door("/test", {}); setBusy(""); take(j); setSaid(j.ok ? String(j.says ?? "") : `Not tested: ${j.error}.`); };
  const forget = async () => { const j = await door("/forget", {}); take(j); setSaid(j.ok ? String(j.says ?? "") : `Not forgotten: ${j.error}.`); if (!j.keySet) setModels(null); };
  const toggle = async (m: DoorModel, on: boolean) => {
    const j = await door("/on", { model: m.model, on, name: m.name, inputTokenLimit: m.inputTokenLimit, outputTokenLimit: m.outputTokenLimit });
    take(j); readSoon();
    setSaid(j.ok ? (on ? `${m.name} is an agent now: its chip is beside the panel, and chats can hand it jobs.` : `${m.name} is off.`) : `Not changed: ${j.error}.`);
  };
  const compare = async () => {
    setBusy("compare"); setAnswers(null);
    const j = await door("/compare", { models: picked, prompt }, 120_000);
    setBusy("");
    if (j.ok && Array.isArray(j.answers)) setAnswers(j.answers as Answer[]); else setSaid(`Not run: ${j.error}.`);
  };

  const on = new Set(st?.agents.map((a) => a.model) ?? []);
  const shown = (models ?? []).filter((m) => !find.trim() || `${m.name} ${m.model}`.toLowerCase().includes(find.trim().toLowerCase()));
  return (
    <section data-gemini-door="" aria-label="Google AI Studio models" className="flex h-full min-h-0 w-full flex-col" style={{ boxSizing: "border-box", fontFamily: mono, color: INK, border: `1px solid ${TEAL}`, borderRadius: 12, boxShadow: `0 0 14px ${TEAL}55`, background: "rgba(6,3,14,.78)", overflow: "hidden" }}>
      <header className="flex shrink-0 items-center gap-2 px-3 py-2" style={{ borderBottom: `1px solid ${TEAL}55` }}>
        <b style={{ fontSize: 14, color: "#fff" }}>＋ Models</b>
        <span style={{ fontSize: 11, color: DIM }}>Google AI Studio</span>
        <span data-door-key={st?.keySet ? st.keyFrom ?? "set" : "unset"} className="rounded-full px-2" style={{ fontSize: 10.5, fontWeight: 800, color: "#04121c", background: st?.keySet ? "#3ef08a" : "#ffb020" }}>
          {!st ? "…" : st.keySet ? (st.keyFrom === "env" ? "key set (from your PC's settings)" : "key set") : "no key yet"}
        </span>
        <button type="button" data-door-close="" aria-label="Close the model door" className="ml-auto" style={{ ...chip, padding: "0 7px" }} onClick={onClose}>×</button>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-3 py-2.5">
        {/* Key */}
        <div data-door-keyrow="" className="flex shrink-0 flex-wrap items-center gap-2" style={{ fontSize: 12 }}>
          <input data-door-key-input="" type="password" autoComplete="off" spellCheck={false} value={key} onChange={(e) => setKey(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") void saveKey(); }}
            placeholder={st?.keySet ? "paste a new key to replace it" : "paste your AI Studio API key (aistudio.google.com › Get API key)"} aria-label="Google AI Studio API key" style={{ ...field, flex: "1 1 260px", minWidth: 0 }} />
          <button type="button" data-door-key-save="" disabled={!key.trim() || !!busy} style={{ ...chip, color: "#04121c", background: TEAL, borderColor: TEAL, opacity: !key.trim() || busy ? 0.55 : 1 }} onClick={() => void saveKey()}>Save &amp; test</button>
          <button type="button" data-door-key-test="" disabled={!st?.keySet || !!busy} style={{ ...chip, opacity: !st?.keySet || busy ? 0.55 : 1 }} onClick={() => void test()}>Test</button>
          {st?.keyFrom === "store" ? <button type="button" data-door-key-forget="" style={chip} onClick={() => void forget()}>Forget</button> : null}
        </div>
        {said ? <p data-door-said="" role="status" className="m-0 shrink-0" style={{ fontSize: 12, color: SOFT }}>{said}</p> : null}
        {st && !st.keySet ? (
          <p data-door-getkey="" className="m-0 shrink-0" style={{ fontSize: 12, color: SOFT }}>
            No key yet? Open <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer" style={{ color: TEAL, fontWeight: 800 }}>aistudio.google.com/apikey</a>, sign in, press <b>Create API key</b>, copy it and paste it above. It works the moment you press Save &amp; test. Until then, the practice run below shows how the bench works.
          </p>
        ) : null}
        <p className="m-0 shrink-0" style={{ fontSize: 10.5, color: DIM }}>The key goes to the Helper on this PC and into Windows Credential Manager. It is never kept in this page, a file or a chat.</p>

        {/* Models */}
        {st?.keySet ? (
          <div data-door-models={models?.length ?? 0} className="flex shrink-0 flex-col gap-1.5">
            <span className="flex items-center gap-2">
              <b style={{ fontSize: 12.5, color: "#fff" }}>Your models</b>
              <input data-door-find="" value={find} onChange={(e) => setFind(e.target.value)} placeholder="find (neon, hydrogen, image…)" aria-label="Find a model" style={{ ...field, flex: "0 1 220px", minWidth: 0 }} />
              <button type="button" data-door-reload="" style={chip} onClick={() => void loadModels()}>Reload</button>
              <span className="ml-auto" style={{ fontSize: 10.5, color: DIM }}>tick two or more to compare · Google's list gives no prices</span>
            </span>
            {modelsSaid ? <span data-door-models-said="" style={{ fontSize: 11.5, color: SOFT }}>{modelsSaid}</span> : null}
            <ol className="m-0 flex list-none flex-col gap-1 p-0" style={{ maxHeight: 300, overflowY: "auto" }}>
              {shown.map((m) => {
                const isOn = on.has(m.model), isPicked = picked.includes(m.model), canAsk = m.methods.includes("generateContent");
                return (
                  <li key={m.model} data-door-model={m.model} data-door-on={isOn ? "1" : "0"} className="flex items-center gap-2 rounded-md px-2 py-1" style={{ fontSize: 11.5, background: isOn ? `${TEAL}1f` : "rgba(255,255,255,.04)", border: `1px solid ${isOn ? TEAL : "rgba(255,255,255,.1)"}` }}>
                    <input type="checkbox" data-door-pick={m.model} disabled={!canAsk} checked={isPicked} aria-label={`Compare ${m.name}`} onChange={() => setPicked((p) => (isPicked ? p.filter((x) => x !== m.model) : [...p, m.model].slice(-4)))} />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <b className="truncate" style={{ color: "#fff" }} title={m.description || m.name}>{m.name}</b>
                      <span className="truncate" style={{ fontSize: 10.5, color: DIM }}>{m.model} · {limits(m)}{canAsk ? "" : " · not a chat model"}</span>
                    </span>
                    <button type="button" data-door-agent={m.model} aria-pressed={isOn} disabled={!canAsk} style={{ ...chip, color: isOn ? "#04121c" : INK, background: isOn ? TEAL : chip.background, borderColor: isOn ? TEAL : "rgba(255,255,255,.28)", opacity: canAsk ? 1 : 0.4 }}
                      title={isOn ? "Its chip and panel stay; press to turn it off" : "Make it an agent: its own chip and panel, and chats can hand it jobs"} onClick={() => void toggle(m, !isOn)}>{isOn ? "Agent ✓" : "Agent"}</button>
                  </li>
                );
              })}
              {models && !shown.length ? <li style={{ fontSize: 11.5, color: DIM }}>No model matches.</li> : null}
            </ol>
          </div>
        ) : null}

        {/* Compare */}
        {st?.keySet && models ? (
          <div data-door-compare={picked.length} className="flex shrink-0 flex-col gap-1.5">
            <b style={{ fontSize: 12.5, color: "#fff" }}>Compare {picked.length ? picked.join(" vs ") : "(tick two models above)"}</b>
            <span className="flex items-start gap-2">
              <textarea data-door-prompt="" rows={2} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="one prompt for all of them" aria-label="Prompt to compare" style={{ ...field, flex: 1, resize: "vertical" }}
                onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) void compare(); }} />
              <button type="button" data-door-run="" disabled={picked.length < 2 || !prompt.trim() || !!busy} style={{ ...chip, height: 30, color: "#04121c", background: TEAL, borderColor: TEAL, opacity: picked.length < 2 || !prompt.trim() || busy ? 0.55 : 1 }} onClick={() => void compare()}>{busy === "compare" ? "Running…" : "Run side by side"}</button>
            </span>
            {answers ? (
              <div data-door-answers={answers.length} className="grid gap-2" style={{ gridTemplateColumns: `repeat(${answers.length}, minmax(0, 1fr))` }}>
                {answers.map((a, i) => (
                  <article key={i} data-door-answer={a.model} className="flex min-w-0 flex-col gap-1 rounded-md p-2" style={{ fontSize: 12, background: "rgba(0,0,0,.4)", border: "1px solid rgba(255,255,255,.18)" }}>
                    <b className="truncate" style={{ color: "#fff" }}>{a.model}</b>
                    <span style={{ fontSize: 10.5, color: DIM }}>{(a.ms / 1000).toFixed(1)}s{a.ok ? ` · ${a.tokensIn ?? 0} in · ${a.tokensOut ?? 0} out` : ""}</span>
                    {a.ok ? <span style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", color: INK }}>{a.text}</span> : <span style={{ color: "#ffb020" }}>{a.error}</span>}
                    {a.images?.map((im, k) => <img key={k} alt={`${a.model}: picture ${k + 1}`} src={`data:${im.mime};base64,${im.data}`} className="w-full rounded" />)}
                  </article>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}

        {/* Rerun our jobs: works with no key (practice) */}
        {st ? <GeminiBench keySet={st.keySet} models={(models ?? []).filter((m) => m.methods.includes("generateContent")).map((m) => ({ model: m.model, name: m.name }))} /> : null}
      </div>
    </section>
  );
}
