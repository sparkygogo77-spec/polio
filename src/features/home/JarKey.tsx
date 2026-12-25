"use client";
/**
 * 🔨 JARNOW (J, 16 Dec 2026: "i need everything updated now why cant i force an updated jar from my product folder on
 * demand of everything, go"): the mod jar on one press, in the top bar beside the Helper key, on every page.
 *
 * Quiet: a small cube key, "Update mod". A press asks the Polio Helper (POST /jars/now, helper/server/jarNow.ts) to get
 * the newest mod code, build it with its tests and put the jar in his game's mods folder, keeping the old one. While it
 * works the key spins and says the step; at the end a card says what happened in plain words (and what to press in the
 * game). When the game was open, the card offers "Restart the game with it". A Helper without the door shows nothing.
 */
import * as React from "react";
import { Box, Check, RefreshCw, TriangleAlert, X } from "lucide-react";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { pollHelper } from "@/features/agents/since";

const GREEN = "#5be39a", AMBER = "#ffcf6a", RED = "#ff8a8a", TEAL = "#31e3d2", DIM = "#a9b6c8";
type Status = { ok?: boolean; error?: string; state?: "idle" | "running" | "done" | "failed"; says?: string; steps?: { at: number; words: string }[]; result?: "installed" | "waiting" | "same"; inGame?: string; backup?: string; tests?: string; endedAt?: number; startedAt?: number };
const URL_NOW = `${HELPER_ORIGIN}/jars/now`;

async function ask(body?: unknown, page: AbortSignal = AbortSignal.timeout(body === undefined ? 10_000 : 15_000)): Promise<Status | null> {
  try {
    const r = await fetch(URL_NOW, body === undefined ? { cache: "no-store", signal: page } : { method: "POST", signal: page, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    if (r.status === 404 || r.status === 403) return null;
    /* 409 is the Helper's own refusal (a jar is already being built): keep its words for the card. Any other failure is no answer. */
    if (r.status === 409) return (await r.json().catch(() => null)) as Status | null;
    if (!r.ok) return null;
    return (await r.json().catch(() => null)) as Status | null;
  } catch { return null; }
}

const pill = (colour: string): React.CSSProperties => ({
  display: "inline-flex", alignItems: "center", gap: 6, height: 28, padding: "0 10px", borderRadius: 8, fontSize: 12.5, fontWeight: 600, whiteSpace: "nowrap",
  border: `1px solid ${colour}66`, background: `${colour}1c`, color: colour, cursor: "pointer",
});
const Word = ({ children }: { children: React.ReactNode }) => <span className="hidden lg:inline">{children}</span>;
const clock = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

export function JarKey() {
  const [s, setS] = React.useState<Status | null>(null);
  const [open, setOpen] = React.useState(false);
  const [refused, setRefused] = React.useState("");
  const look = React.useCallback(async (page?: AbortSignal) => { const r = await ask(undefined, page); if (page?.aborted) return null; setS(r && r.ok !== false ? r : null); return r; }, []);
  React.useEffect(() => { const page = new AbortController(); void look(AbortSignal.any([page.signal, AbortSignal.timeout(10_000)])); return () => page.abort(); }, [look]);
  /* While a build runs, look every 2 s; the card opens by itself when it ends. */
  const running = s?.state === "running";
  React.useEffect(() => {
    if (running) return;
    const refresh = () => { void look(); };
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [look, running]);
  React.useEffect(() => {
    if (!running) return;
    return pollHelper(async (signal) => { const r = await look(signal); if (r && r.state !== "running") setOpen(true); return !!r; }, { every: 2000, wait: 10_000 });
  }, [running, look]);
  if (!s) return null;

  const press = async (body: Record<string, boolean>) => {
    setRefused(""); setOpen(false);
    const r = await ask(body);
    if (!r) { setRefused("The Polio Helper didn't answer."); setOpen(true); return; }
    if (r.ok === false) { setRefused(r.error ?? "The Helper said no."); setOpen(true); }
    await look();
  };

  let key: React.ReactNode;
  if (running) key = <button type="button" data-jar-key="running" style={pill(AMBER)} title={`${s.says ?? "Building the mod"} Press to see the steps`} onClick={() => setOpen((o) => !o)}><RefreshCw size={14} className="animate-spin" /><Word>{s.says && s.says.length < 34 ? s.says : "Building the mod…"}</Word></button>;
  else if (s.state === "failed") key = <button type="button" data-jar-key="failed" style={pill(RED)} title={s.says} onClick={() => setOpen((o) => !o)}><TriangleAlert size={14} /><Word>Mod jar didn't update</Word></button>;
  else if (s.state === "done" && s.result === "waiting") key = <button type="button" data-jar-key="waiting" style={pill(AMBER)} title={s.says} onClick={() => setOpen((o) => !o)}><Box size={14} /><Word>New jar waiting</Word></button>;
  else key = <button type="button" data-jar-key="ready" style={pill(TEAL)} onClick={() => void press({})}
    title={`Build the Lantern Ring mod from the newest code and put it in your game (your current jar is kept as a copy).${s.state === "done" && s.endedAt ? ` Last: ${clock(s.endedAt)}, ${s.says}` : ""}`}><Box size={14} /><Word>Update mod</Word></button>;

  const tone = s.state === "failed" || refused ? RED : s.state === "done" && s.result !== "waiting" ? GREEN : AMBER;
  return (
    <div data-jar-now="" data-state={s.state} style={{ position: "relative", display: "flex", alignItems: "center" }}>
      {key}
      {open ? (
        <div data-jar-card="" role="status" style={{ position: "absolute", top: 36, right: 0, zIndex: 60, width: 320, padding: "10px 30px 10px 12px", borderRadius: 10, border: `1px solid ${tone}66`, background: "rgba(10,12,22,0.97)", color: "#eef2ff", fontSize: 12.5, lineHeight: 1.45 }}>
          <div style={{ display: "flex", gap: 6, alignItems: "flex-start", fontWeight: 700, color: tone }}>
            {refused || s.state === "failed" ? <TriangleAlert size={14} style={{ flexShrink: 0, marginTop: 2 }} /> : s.state === "done" ? <Check size={14} style={{ flexShrink: 0, marginTop: 2 }} /> : <RefreshCw size={14} className="animate-spin" style={{ flexShrink: 0, marginTop: 2 }} />}
            <span data-jar-says="">{refused || s.says}</span>
          </div>
          {!refused && s.inGame ? <div data-jar-ingame="" style={{ marginTop: 6 }}>{s.inGame}</div> : null}
          {!refused && s.tests ? <div style={{ marginTop: 4, color: DIM }}>The mod&apos;s tests: {s.tests}.</div> : null}
          {!refused && s.backup ? <div title={s.backup} style={{ marginTop: 4, color: DIM }}>Your previous jar is kept in LanternLive\jars\backups.</div> : null}
          {!refused && s.steps?.length ? (
            <ol data-jar-steps="" style={{ margin: "8px 0 0", paddingLeft: 18, color: DIM, maxHeight: 160, overflowY: "auto" }}>
              {s.steps.map((x, i) => <li key={i}>{clock(x.at)} · {x.words}</li>)}
            </ol>
          ) : null}
          <div style={{ display: "flex", gap: 6, marginTop: 10, flexWrap: "wrap" }}>
            {s.state === "done" && s.result === "waiting" ? <button type="button" data-jar-relaunch="" style={pill(AMBER)} onClick={() => void press({ noBuild: true, relaunch: true })} title="Closes the game, puts the new jar in and starts the game again; the mod goes back into your world">Restart the game with it</button> : null}
            {!running ? <button type="button" data-jar-again="" style={pill(TEAL)} onClick={() => void press({})}>{s.state === "failed" ? "Try again" : "Build again"}</button> : null}
          </div>
          <button type="button" aria-label="Close" onClick={() => setOpen(false)} style={{ position: "absolute", top: 5, right: 5, width: 22, height: 22, display: "grid", placeItems: "center", border: 0, background: "transparent", color: "inherit", cursor: "pointer" }}><X size={13} /></button>
        </div>
      ) : null}
    </div>
  );
}
