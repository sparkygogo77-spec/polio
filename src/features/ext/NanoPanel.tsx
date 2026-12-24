"use client";
/**
 * 🍌 NANOLINK (J, 9 Dec: "connect … Nano banana 3 capabilities urgently and use it to generate images through the biulder
 * through my plan", "with the addition of the importing images into every prompt"): Nano Banana 3 from the Builder, on J's
 * own Gemini plan. The Helper drives Gemini's page in a Brave window J signs in to once (helper/server/nanolink.ts).
 *
 *   Words and pictures: paste (Ctrl+V), drop, or Add pictures; any number up to ten, each with its ×.
 *   New chat / Keep going: keep going sends the next prompt into the same Gemini chat, which is how Gemini edits.
 *   Edit this: under every picture it made; puts that picture in the tray and switches to Keep going, so the next words
 *   change it (Gemini's edit system, with pictures you add beside it).
 *   Background (J, 9 Dec: "seamlessly run in the back within builder"): on by default; Gemini's window stays minimised
 *   behind the Builder and comes forward only to sign in or when J presses Show.
 *   Chats prepare theirs with `node agents/nano.mjs "words" --pic file`; each waits at the top for J's Send (🧳 GEMPACK, GeminiWaiting.tsx).
 *   🤖 GEMINIMAKE (J, 11 Dec: "add a model design we have for a polish design, new variations, or new designs for completely
 *   new ideas … use the same chat for it or allow me to select chats … im not sure what its going to do when i press
 *   make"): Add a model (our models as pictures, NanoModels.tsx); Just my words · Polish · Variations · New ideas (the
 *   words each adds, nanoMake.ts); a chat picker (new, the same chat, any earlier chat; "Use this chat" on every run);
 *   and one line under Make saying what it will do.
 */
import * as React from "react";
import { HELPER_ORIGIN } from "../agents/context";
import { pollHelper } from "../agents/since";
import { NanoModels } from "./NanoModels";
import { GeminiWaiting, type Held } from "./GeminiWaiting";
import { NeonPanel } from "./NeonPanel";
import { NanoReview, reviewable, type NanoDrawing } from "./NanoReview";
import { KINDS, canMake, chatOptions, chatUrlFor, fullPrompt, makeWill, type ChatOption, type ChatPick, type MakeKind } from "./nanoMake";

const INK = "#f6f1ff", DIM = "#a9b6c8", BAN = "#facc15", GOOD = "#3ef08a", WARN = "#ffb020";
const mono = "ui-monospace, 'JetBrains Mono', Menlo, Consolas, monospace";
const chip: React.CSSProperties = { height: 26, padding: "0 10px", borderRadius: 7, fontSize: 11.5, fontWeight: 800, color: INK, background: "rgba(255,255,255,.12)", border: "1px solid rgba(255,255,255,.28)", cursor: "pointer", whiteSpace: "nowrap" };
const field: React.CSSProperties = { boxSizing: "border-box", fontFamily: mono, fontSize: 12.5, color: INK, background: "rgba(0,0,0,.45)", border: "1px solid rgba(255,255,255,.22)", borderRadius: 6, padding: "6px 8px" };

type Run = { id: string; at: string; prompt: string; picturesIn: string[]; fresh: boolean; from: string; state: "waiting" | "working" | "done" | "failed"; step?: string; pictures: string[]; text?: string; drawings?: NanoDrawing[]; error?: string; ms?: number; chatUrl?: string; intoChat?: string; title?: string };
type NanoState = { ok: boolean; error?: string; open: boolean; signedIn: boolean | null; browser: boolean; background: boolean; hidden: boolean; now: Run | null; waiting: Run[]; runs: Run[]; chats?: boolean; chatNow?: string | null; held?: Held[] };
/** `model`: the name of our model whose picture this is (Add a model). */
type Pic = { key: string; mime: string; data?: string; path?: string; src: string; model?: string };

const picUrl = (p: string) => `${HELPER_ORIGIN}/ext/nano/pic?p=${encodeURIComponent(p)}`;
/** False once the panel is gone: an answer that arrives after that changes nothing. */
function useAlive() {
  const alive = React.useRef(true);
  React.useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  return alive;
}
/** Older runs sometimes timed out after saving PNGs, before recording any paths.
 * Use only the local Helper and the run's own numbered files. Never rerun a prompt. */
function SavedPictures({ runs, show }: { runs: Run[]; show: (path: string) => void }) {
  const [found, setFound] = React.useState<string[]>([]);
  const [message, setMessage] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const alive = useAlive();
  const failed = runs.filter(r => r.state === "failed" && !r.pictures.length && /^\d{14}-[a-z0-9]+$/i.test(r.id));
  if (!failed.length) return null;
  async function find() {
    setBusy(true);
    const paths: string[] = [];
    try {
      for (const run of failed) {
        for (let n = 1; n <= 30; n++) {
          const path = "agents/ext/nano/pics/" + run.id + "-" + n + ".png";
          const response = await fetch(picUrl(path), { signal: AbortSignal.timeout(10000) });
          if (!alive.current) return;
          if (response.status === 404) break;
          if (!response.ok || !response.headers.get("content-type")?.startsWith("image/")) throw Error();
          await response.blob();
          if (!alive.current) return;
          paths.push(path);
          setFound([...paths]);
        }
      }
      setMessage(paths.length + " PNGs found in " + failed.length + " recent failed runs.");
    } catch { if (alive.current) setMessage("Search incomplete. Check the Helper connection and try again."); }
    finally { if (alive.current) setBusy(false); }
  }
  return <section data-nano-saved={found.length} style={{ padding: 8, borderRadius: 8, background: "#15283c" }}>
    <button type="button" data-nano-recover="" disabled={busy} style={chip} onClick={() => void find()}>{busy ? "Checking saved files…" : "Find saved pictures"}</button>
    <div role="status" style={{ fontSize: 12, marginTop: 5 }}>{message || "Look for locally saved PNGs from interrupted runs. No prompts are sent."}</div>
    <div className="grid grid-cols-2 gap-2">{found.map((p, i) => <button key={p} type="button" onClick={() => show(p)} title={p.split("/").pop()}>
      <img loading="lazy" src={picUrl(p)} alt={"Saved picture " + (i + 1)} style={{ width: "100%", objectFit: "contain", maxHeight: 180 }} />
    </button>)}</div>
  </section>;
}

async function call(path: string, body?: unknown, waitMs = 20_000, page?: AbortSignal): Promise<Record<string, unknown> & { ok?: boolean; error?: string }> {
  const stop = new AbortController();
  const t = setTimeout(() => stop.abort(), waitMs);
  try {
    const r = await fetch(`${HELPER_ORIGIN}/ext/nano${path}`, body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store", signal: stop.signal } : { cache: "no-store", signal: page ? AbortSignal.any([page, stop.signal]) : stop.signal });
    const j = await r.json().catch(() => null);
    if (!j) return { ok: false, error: r.status === 404 ? "the Helper on your PC is older than this Builder: press Update Polio Helper" : `the Helper answered ${r.status}` };
    return j;
  } catch { return { ok: false, error: stop.signal.aborted ? "the Helper took too long" : "the Polio Helper isn't answering on this PC" }; } finally { clearTimeout(t); }
}
const readFile = (f: File) => new Promise<Pic | null>((resolve) => {
  if (!/^image\/(png|jpe?g|webp|gif)$/.test(f.type) || f.size > 15 << 20) return resolve(null);
  const r = new FileReader();
  r.onload = () => { const u = String(r.result); resolve({ key: `${f.name}-${f.size}-${Math.random()}`, mime: f.type, data: u.slice(u.indexOf(",") + 1), src: u }); };
  r.onerror = () => resolve(null);
  r.readAsDataURL(f);
});

export function NanoPanel({ onClose }: { onClose: () => void }) {
  const [st, setSt] = React.useState<NanoState | null>(null);
  const [said, setSaid] = React.useState("");
  const [prompt, setPrompt] = React.useState("");
  const [pics, setPics] = React.useState<Pic[]>([]);
  const [pick, setPick] = React.useState<ChatPick>("new");
  const [kind, setKind] = React.useState<MakeKind>("words");
  const [models, setModels] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [big, setBig] = React.useState<string | null>(null);
  /* ♊ GEMREVIEW: the review view at the side, closed until J opens it (the run it shows). */
  const [review, setReview] = React.useState<string | null>(null);
  const [reviewBranch, setReviewBranch] = React.useState("");
  const [preparing, setPreparing] = React.useState(false);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const alive = useAlive();
  /** For the sections below: their calls can answer after the panel is closed. */
  const sayIfAlive = React.useCallback((s: string) => { if (alive.current) setSaid(s); }, [alive]);

  const read = React.useCallback(async (check = false, page?: AbortSignal) => {
    const j = await call(check ? "?check=1" : "", undefined, 20_000, page);
    if (page?.aborted || !alive.current) return false;
    if (j.ok) setSt(j as unknown as NanoState); else { setSt(null); setSaid(`Not reached: ${j.error}.`); }
    return !!j.ok;
  }, [alive]);
  React.useEffect(() => {
    let first = true;
    return pollHelper((signal) => { const check = first; first = false; return read(check, signal); }, { every: 2000, max: 15_000, wait: 25_000 });
  }, [read]);

  const add = async (files: FileList | File[] | null) => {
    if (!files) return;
    const got = (await Promise.all([...files].map(readFile))).filter((p): p is Pic => !!p);
    if (!alive.current) return;
    if (got.length < [...files].length) setSaid("Some files were skipped: pictures only (png, jpg, webp, gif), up to 15 MB.");
    setPics((p) => [...p, ...got].slice(0, 10));
  };
  const open = async (show: boolean) => { setSaid(show ? "Bringing Gemini forward…" : "Starting Gemini in the background…"); const j = await call("/open", { show }, 60_000); if (!alive.current) return; setSaid(j.ok ? String(j.says ?? "") : `Not opened: ${j.error}.`); void read(); };
  const win = async (b: { hide?: boolean; background?: boolean }) => { const j = await call("/window", b); if (!alive.current) return; if (!j.ok) setSaid(`Not changed: ${j.error}.`); else if (b.hide) setSaid("Gemini is back in the background."); void read(); };
  const runs = [...(st?.now ? [st.now] : []), ...(st?.waiting ?? []), ...(st?.runs ?? [])];
  /* Which chat: the Helper says it can open a picked chat (`chats`) and which chat its window shows now. */
  const helperPicks = !!st?.chats;
  const opts: ChatOption[] = React.useMemo(() => {
    const o = chatOptions(runs.filter((r) => r.state === "done"), helperPicks ? st?.chatNow : undefined);
    if (!o.some((x) => x.value === "here")) o.splice(1, 0, { value: "here", word: "Same chat as last time" });
    return o;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [st, helperPicks]);
  const pickOf = (url?: string): ChatPick => (!url || !opts.some((o) => o.value === url) || (helperPicks && st?.chatNow === url) ? "here" : url);
  const modelNames = pics.filter((p) => p.model).map((p) => p.model!);
  const ready = canMake(kind, prompt, pics.length);

  const make = async () => {
    if (!ready || busy) return;
    setBusy(true); setSaid("");
    /* Sending can take two minutes: only what was sent is cleared after it, never words, pictures or a chat picked meanwhile. */
    const sentPrompt = prompt, sentPick = pick, picKeys = new Set(pics.map((p) => p.key));
    const chatUrl = chatUrlFor(pick, opts, helperPicks);
    try {
      const j = await call("/make", { prompt: fullPrompt(kind, prompt, modelNames), fresh: pick === "new", ...(chatUrl ? { chatUrl } : {}), pictures: pics.map((p) => (p.path ? { path: p.path } : { mime: p.mime, data: p.data })) }, 120_000);
      if (!alive.current) return;
      if (!j.ok) { setSaid(`Not sent: ${j.error}.`); return; }
      setSaid("Sent to Gemini: it shows below while it works.");
      setPics((x) => x.filter((p) => !picKeys.has(p.key)));
      setPrompt((now) => (now === sentPrompt ? "" : now));
      setPick((now) => (now === sentPick ? "here" : now));
      void read();
    } finally { if (alive.current) setBusy(false); }
  };
  const prepareReview = async () => {
    const sent = reviewBranch, branch = sent.trim();
    if (!branch || preparing) return;
    setPreparing(true); setSaid(`Preparing Gemini's review of ${branch}: fetching the branch and taking private details out…`);
    try {
      const j = await call("/review", { branch }, 180_000);
      if (!alive.current) return;
      setSaid(j.ok ? String(j.says ?? "") : `Not prepared: ${j.error}.`);
      if (j.ok) { setReviewBranch((now) => (now === sent ? "" : now)); void read(); }
    } finally { if (alive.current) setPreparing(false); }
  };
  const editThis = (p: string, r: Run) => { setPics((x) => [...x, { key: `${p}-${Date.now()}`, mime: "image/png", path: p, src: picUrl(p) }].slice(0, 10)); setPick(pickOf(r.chatUrl)); setSaid("That picture is in your prompt, in the chat that made it: type the change (or pick Polish or Variations) and press Make."); };
  const addModel = (m: { name: string; data: string; mime: string; src: string }) => {
    setPics((x) => [...x, { key: `model-${m.name}-${Date.now()}`, mime: m.mime, data: m.data, src: m.src, model: m.name }].slice(0, 10));
    if (kind === "words") setKind("polish");
    setSaid(`${m.name} is in your prompt: pick Polish, Variations or New ideas, add words if you like, then Make.`);
  };

  const reviewRun = review ? runs.find((r) => r.id === review) : undefined;
  const lastReviewable = runs.find(reviewable);
  const state = !st ? { word: "…", c: DIM } : !st.browser ? { word: "no Brave found", c: WARN } : !st.open ? { word: "window closed", c: WARN } : st.signedIn === false ? { word: "sign in to Google in the window", c: WARN } : { word: st.hidden ? "ready · in the background" : "ready", c: GOOD };
  return (
    <section data-nano-panel="" aria-label="Nano Banana on your Gemini plan" className="flex h-full min-h-0 w-full flex-col" style={{ boxSizing: "border-box", fontFamily: mono, color: INK, border: `1px solid ${BAN}`, borderRadius: 12, boxShadow: `0 0 14px ${BAN}44`, background: "rgba(6,3,14,.82)", overflow: "hidden" }}
      onPaste={(e) => { const f = [...e.clipboardData.files]; if (f.length) { e.preventDefault(); void add(f); } }}
      onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void add(e.dataTransfer.files); }}>
      <header className="flex shrink-0 flex-wrap items-center gap-2 px-3 py-2" style={{ borderBottom: `1px solid ${BAN}55` }}>
        <b style={{ fontSize: 14, color: "#fff" }}>🍌 Nano Banana</b>
        <span style={{ fontSize: 11, color: DIM }}>Gemini, on your own plan</span>
        <span data-nano-state={state.word} className="rounded-full px-2" style={{ fontSize: 10.5, fontWeight: 800, color: "#04121c", background: state.c }}>{state.word}</span>
        {st?.open && !st.hidden && st.signedIn ? (
          <button type="button" data-nano-hide="" style={chip} title="Minimise Gemini's window: it keeps working behind the Builder" onClick={() => void win({ hide: true })}>Hide</button>
        ) : (
          <button type="button" data-nano-open="" style={chip} title="Brings the Brave window Gemini runs in to the front (sign in there once)" onClick={() => void open(true)}>{st?.open ? "Show Gemini window" : "Open Gemini window"}</button>
        )}
        {st && !st.open && st.browser ? <button type="button" data-nano-start="" style={chip} title="Start Gemini minimised, signed in from last time" onClick={() => void open(false)}>Start in background</button> : null}
        <label className="flex items-center gap-1" style={{ fontSize: 11, color: DIM, cursor: "pointer" }} title="Keep Gemini's window minimised behind the Builder while it works">
          <input type="checkbox" data-nano-background="" checked={st?.background ?? true} disabled={!st} onChange={(e) => void win({ background: e.target.checked })} />
          run in the background
        </label>
        {lastReviewable ? <button type="button" data-nano-review-open="" aria-pressed={!!reviewRun} style={{ ...chip, ...(reviewRun ? { color: "#04121c", background: BAN, borderColor: BAN } : {}) }} title="Gemini's last answer, its words and drawings, at the side" onClick={() => setReview(reviewRun ? null : lastReviewable.id)}>Review</button> : null}
        <button type="button" data-nano-close="" aria-label="Close Nano Banana" className="ml-auto" style={{ ...chip, padding: "0 8px" }} onClick={onClose}>×</button>
      </header>

      <div className="flex min-h-0 flex-1 flex-wrap overflow-y-auto">
      <div data-nano-main="" className="flex min-h-0 min-w-0 flex-col gap-3 overflow-y-auto px-3 py-2.5" style={{ flex: "1 1 340px", maxHeight: "100%" }}>
        {/* ♊ NEONLEAD: Neon, J's Gemini coordinator: on/off, Stop, its last round, and his scores of its prompts. */}
        <NeonPanel call={call} onSaid={sayIfAlive} gemini={st ? { open: st.open, signedIn: st.signedIn, held: (st.held ?? []).filter((h) => h.road === "nano" && !h.stop && !h.parts.length && !h.attached.some((a) => a.kind === "text")).length } : undefined} />
        {st?.held ? <GeminiWaiting held={st.held} call={call} onSaid={sayIfAlive} onChanged={() => void read()} /> : null}
        {/* ♊ GEMREVIEW2: prepare Gemini's review of any branch from here; it lands in Waiting for your yes, and only Send sends it. */}
        <form data-nano-review-branch="" className="flex shrink-0 flex-wrap items-center gap-1.5" style={{ fontSize: 11.5, color: DIM }}
          onSubmit={(e) => { e.preventDefault(); void prepareReview(); }}>
          <span>Ask Gemini to review a branch</span>
          <input data-nano-review-branch-name="" value={reviewBranch} onChange={(e) => setReviewBranch(e.target.value)} placeholder="claude/…" aria-label="Branch for Gemini to review" spellCheck={false}
            style={{ height: 26, minWidth: 0, flex: "1 1 140px", padding: "0 8px", borderRadius: 7, fontSize: 11.5, color: INK, background: "rgba(0,0,0,.35)", border: "1px solid rgba(255,255,255,.28)", fontFamily: mono }} />
          <button type="submit" data-nano-review-branch-go="" disabled={!reviewBranch.trim() || preparing} style={chip} title="Takes keys, emails and PC folders out of the branch's diff and puts it on your waiting list. Nothing is sent until you press Send.">{preparing ? "Preparing…" : "Prepare"}</button>
        </form>
        <div data-nano-ask="" className="flex shrink-0 flex-col gap-2">
          <textarea data-nano-prompt="" rows={3} value={prompt} onChange={(e) => setPrompt(e.target.value)} aria-label="What Nano Banana should make"
            placeholder="What to make (paste or drop pictures anywhere here)…" style={{ ...field, resize: "vertical", width: "100%" }}
            onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) void make(); }} />
          {pics.length ? (
            <ul data-nano-tray={pics.length} className="m-0 flex list-none flex-wrap gap-2 p-0">
              {pics.map((p) => (
                <li key={p.key} className="relative" style={{ width: 72, height: 72 }} title={p.model ? `Our model: ${p.model}` : undefined} data-nano-tray-model={p.model ?? undefined}>
                  {p.model ? <span className="absolute truncate" style={{ left: 2, right: 2, bottom: 2, fontSize: 9, fontWeight: 800, color: "#04121c", background: BAN, borderRadius: 3, padding: "0 3px" }}>{p.model}</span> : null}
                  <img src={p.src} alt="a picture in your prompt" className="h-full w-full rounded object-cover" style={{ border: "1px solid rgba(255,255,255,.3)" }} />
                  <button type="button" aria-label="Take this picture out" onClick={() => setPics((x) => x.filter((y) => y.key !== p.key))}
                    className="absolute" style={{ top: 2, right: 2, width: 20, height: 20, borderRadius: 99, fontSize: 12, fontWeight: 900, color: INK, background: "rgba(0,0,0,.75)", border: "1px solid rgba(255,255,255,.4)", cursor: "pointer" }}>×</button>
                </li>
              ))}
            </ul>
          ) : null}
          <span className="flex flex-wrap items-center gap-2">
            <button type="button" data-nano-add="" style={chip} onClick={() => fileRef.current?.click()}>Add pictures</button>
            <button type="button" data-nano-add-model="" aria-expanded={models} style={{ ...chip, ...(models ? { color: "#04121c", background: BAN, borderColor: BAN } : {}) }} title="One of our model designs, as a picture in the prompt" onClick={() => setModels((v) => !v)}>Add a model</button>
            <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple hidden onChange={(e) => { void add(e.target.files); e.target.value = ""; }} />
            <button type="button" data-nano-make="" disabled={!ready || busy} onClick={() => void make()}
              style={{ ...chip, height: 30, marginLeft: "auto", color: "#04121c", background: BAN, borderColor: BAN, opacity: !ready || busy ? 0.55 : 1 }}>{busy ? "Sending…" : "Make  (Ctrl+Enter)"}</button>
          </span>
          {models ? <NanoModels onPick={addModel} onClose={() => setModels(false)} /> : null}
          <span className="flex flex-wrap items-center gap-2">
            <span role="radiogroup" aria-label="What to make" className="flex flex-wrap overflow-hidden rounded-md" style={{ border: "1px solid rgba(255,255,255,.28)" }}>
              {KINDS.map((k) => (
                <button key={k.id} type="button" role="radio" aria-checked={kind === k.id} data-nano-kind={k.id} onClick={() => setKind(k.id)} title={k.tip}
                  style={{ ...chip, borderRadius: 0, border: "none", color: kind === k.id ? "#04121c" : INK, background: kind === k.id ? BAN : "transparent" }}>{k.word}</button>
              ))}
            </span>
            <label className="flex min-w-0 items-center gap-1.5" style={{ fontSize: 11.5, color: DIM, flex: "1 1 220px" }}>
              Chat
              <select data-nano-chat={pick === "new" ? "new" : pick === "here" ? "here" : "earlier"} aria-label="Which Gemini chat Make sends into" value={opts.some((o) => o.value === pick) ? pick : "here"} onChange={(e) => setPick(e.target.value)}
                style={{ ...field, padding: "3px 6px", fontSize: 11.5, minWidth: 0, flex: 1 }}>
                {opts.map((o) => <option key={o.value} value={o.value}>{o.word}</option>)}
              </select>
            </label>
          </span>
          <span data-nano-will="" style={{ fontSize: 11.5, color: INK, background: "rgba(250,204,21,.08)", borderLeft: `3px solid ${BAN}`, padding: "4px 8px", borderRadius: 4 }}>
            {makeWill({ kind, pick, opts, pictures: pics.length, models: modelNames.length, helperPicks, words: prompt })}
            {kind !== "words" ? <details style={{ marginTop: 2 }}><summary style={{ cursor: "pointer", color: DIM }}>the words it adds</summary><span data-nano-lead="" style={{ color: DIM, whiteSpace: "pre-wrap" }}>{fullPrompt(kind, prompt, modelNames)}</span></details> : null}
          </span>
          {said ? <span data-nano-said="" style={{ fontSize: 11.5, color: DIM }}>{said}</span> : null}
        </div>

        <SavedPictures runs={runs} show={setBig} />
        <ol data-nano-runs={runs.length} className="m-0 flex list-none flex-col gap-2.5 p-0">
          {runs.map((r) => (
            <li key={r.id} data-nano-run={r.state} className="flex flex-col gap-1.5 rounded-md p-2" style={{ background: "rgba(255,255,255,.04)", border: `1px solid ${r.state === "failed" ? WARN : r.state === "done" ? "rgba(255,255,255,.14)" : BAN}` }}>
              <span className="flex items-baseline gap-2" style={{ fontSize: 11 }}>
                <b style={{ color: r.state === "failed" ? WARN : r.state === "done" ? GOOD : BAN }}>{r.state === "working" ? r.step ?? "working" : r.state === "waiting" ? "waiting its turn" : r.state === "failed" ? "failed" : `${r.pictures.length} picture${r.pictures.length === 1 ? "" : "s"}`}</b>
                <span style={{ color: DIM }}>{r.from} · {new Date(r.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}{r.ms ? ` · ${Math.round(r.ms / 1000)}s` : ""}{r.fresh ? " · new chat" : r.intoChat ? " · a chat you picked" : " · same chat"}{r.picturesIn.length ? ` · ${r.picturesIn.length} picture${r.picturesIn.length === 1 ? "" : "s"} in` : ""}</span>
              </span>
              <span style={{ fontSize: 12, color: INK, whiteSpace: "pre-wrap", overflowWrap: "anywhere", maxHeight: 64, overflow: "hidden" }} title={r.prompt}>{r.title ?? r.prompt}</span>
              {r.error ? <span style={{ fontSize: 11.5, color: WARN }}>{r.error}</span> : null}
              {r.chatUrl && r.state === "done" && helperPicks ? (
                <span className="flex flex-wrap gap-1.5">
                  <button type="button" data-nano-use-chat={r.chatUrl} style={{ ...chip, height: 22, fontSize: 10.5, ...(pick === pickOf(r.chatUrl) ? { color: "#04121c", background: BAN, borderColor: BAN } : {}) }} title="The next Make goes into this Gemini chat" onClick={() => { setPick(pickOf(r.chatUrl)); setSaid("Make will send into this run's chat."); }}>{pick === pickOf(r.chatUrl) ? "✓ Next Make goes here" : "Use this chat"}</button>
                </span>
              ) : null}
              {reviewable(r) ? <span className="flex flex-wrap gap-1.5"><button type="button" data-nano-review-run={r.id} style={{ ...chip, height: 22, fontSize: 10.5, ...(review === r.id ? { color: "#04121c", background: BAN, borderColor: BAN } : {}) }} title="Read Gemini's words and see its drawings at the side" onClick={() => setReview(review === r.id ? null : r.id)}>{review === r.id ? "✓ In the review" : `Review${r.drawings?.length ? ` · ${r.drawings.length} drawing${r.drawings.length > 1 ? "s" : ""}` : ""}`}</button></span> : null}
              {r.state === "done" && !r.pictures.length && r.step ?<span style={{ fontSize: 11.5, color: DIM }}>{r.step}</span> : null}
              {r.pictures.length ? (
                <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.min(r.pictures.length, 2)}, minmax(0, 1fr))` }}>
                  {r.pictures.map((p) => (
                    <figure key={p} className="m-0 flex flex-col gap-1">
                      <img src={picUrl(p)} alt={`Nano Banana: ${r.prompt.slice(0, 80)}`} className="w-full cursor-zoom-in rounded" style={{ maxHeight: 460, objectFit: "contain", background: "rgba(0,0,0,.35)" }} onClick={() => setBig(p)} />
                      <span className="flex gap-1.5">
                        <button type="button" data-nano-edit={p} style={chip} title="Put this picture in your prompt and keep going in the same chat" onClick={() => editThis(p, r)}>Edit this</button>
                        <a href={picUrl(p)} target="_blank" rel="noreferrer" style={{ ...chip, display: "inline-flex", alignItems: "center", textDecoration: "none" }}>Full size</a>
                      </span>
                    </figure>
                  ))}
                </div>
              ) : null}
            </li>
          ))}
          {st && !runs.length ? <li style={{ fontSize: 11.5, color: DIM }}>Nothing made yet. Open the Gemini window, sign in once, then type and press Make.</li> : null}
        </ol>
      </div>
      {reviewRun ? <NanoReview run={reviewRun} call={call} onSaid={sayIfAlive} onClose={() => setReview(null)} /> : null}
      </div>
      {big ? (
        <div role="dialog" aria-label="Picture, full view" className="fixed inset-0 z-[80] flex items-center justify-center p-6" style={{ background: "rgba(0,0,0,.85)" }} onClick={() => setBig(null)}>
          <img src={picUrl(big)} alt="Nano Banana picture, full view" style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }} />
        </div>
      ) : null}
    </section>
  );
}
