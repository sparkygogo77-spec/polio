"use client";
/**
 * ♊ NEONLEAD (J, 16 Dec: "neon … should be fed the notes, receive prompts for itself … and THEN prompt all the claude
 * chats itself"; "plan with me how to fix your prompts because im not sure if what you are sending is useful until i
 * review something it helped you create"): Neon's row in the 🍌 panel.
 *
 *   · On / Stop / Run now / New chat, the last round, today's count, and where every prompt went (which chat, which road).
 *   · Review: Neon's last three rounds, its prompt beside what came back, a 1-10 score and a note each. The Helper puts
 *     his scores into Neon's next prompt (the low ones as "do not write like this again"), so the prompts change by them.
 * Folded to one line until J opens it.
 */
import * as React from "react";

const INK = "#f6f1ff", DIM = "#a9b6c8", NEON = "#7dd3fc", GOOD = "#3ef08a", WARN = "#ffb020";
const chip: React.CSSProperties = { height: 26, padding: "0 10px", borderRadius: 7, fontSize: 11.5, fontWeight: 800, color: INK, background: "rgba(255,255,255,.12)", border: "1px solid rgba(255,255,255,.28)", cursor: "pointer", whiteSpace: "nowrap" };
type Call = (path: string, body?: unknown, waitMs?: number) => Promise<Record<string, unknown> & { ok?: boolean; error?: string }>;

type Sent = { to: string; code: string; road: string; prompt: string };
type ToJ = { sent: string; cameBack: string; next: string };
type Round = { toJ?: ToJ | null; id: string; at: string; why: string; notes: number; pictures: number; state: string; error?: string; sent: Sent[]; answers: number; ms?: number };
type Rating = { id: string; score: number; note: string };
export type NeonView = { ok: boolean; settings: { on: boolean; stopped: boolean; dailyCap: number; chatUrl: string; roundsInChat: number }; running: boolean; waitingNotes: number; roundsToday: number; last: Round | null; rounds: Round[]; dispatchWaiting: number; ratings: Rating[]; usage?: Usage };
/** ♊ NEONLEAD: Gemini's usage (agents/ext/nano/usage.json): out, until when, and whether what J pressed goes out by itself then. */
export type Usage = { state: "ok" | "out"; out: boolean; until?: string; untilSays: string; said?: string; held: number; withClaude?: number; made?: number; queued: boolean };

const ROAD: Record<string, string> = { mail: "into the chat at its next turn end", dispatch: "the coordinator delivers it", "new chat": "a new chat's brief", merge: "merge request", itself: "Neon does it itself" };
/** What Gemini's window says, from the 🍌 panel. */
export type GeminiNow = { open: boolean; signedIn: boolean | null; held: number };
/**
 * ♊ NEONLEAD (J, 16 Dec: "make sure it talks like a coordinator next idk what to do"): the ONE thing to do now, first
 * that applies: the window, signing in, the pile waiting, a round to score, notes to run, then Neon's own next step.
 */
export function whatNow(v: NeonView, g?: GeminiNow): { step: string; why: string } {
  const u = v.usage;
  if (u?.out) return { step: `Nothing to do: Gemini is out of usage until ${u.untilSays}, so Claude chats make your requests now.`, why: `${u.withClaude ? `${u.withClaude} with Claude chats` : "None waiting"}${u.made ? `, ${u.made} made` : ""}. At ${u.untilSays} Neon gets only what no Claude chat has made, in one Send all, by itself; it reads your notes then too.` };
  const unscored = v.rounds.find((r) => r.state === "done" && !v.ratings.some((x) => x.id === r.id));
  if (g && !g.open) return { step: "Press “Open Gemini window” at the top of this panel.", why: "Neon works in your Gemini, in Brave: it needs the window open (it can sit in the background)." };
  if (g && g.signedIn === false) return { step: "Sign in to Google in the Gemini window, once.", why: "Neon uses your own Gemini plan; it never sees your password." };
  if (g && g.held > 1) return { step: `Press “Send all ${g.held} to Neon” below.`, why: "One message: Neon sorts them, writes each picture prompt and makes the pictures in its chat." };
  if (unscored) return { step: "Open “Review Neon's prompts” and give its last round a score, 1 to 10.", why: "Your scores rewrite Neon's next prompts: low ones become “do not write like this again”." };
  if (v.waitingNotes && !v.settings.on) return { step: "Press Run now (or tick “by itself”).", why: `${v.waitingNotes} note${v.waitingNotes > 1 ? "s" : ""} of yours wait for Neon.` };
  if (v.last?.toJ?.next) return { step: v.last.toJ.next, why: "Neon's own next step for you, from its last round." };
  return { step: "Nothing to do: send a note when you want something.", why: v.settings.on ? "Neon reads it two quiet minutes after your last one." : "Then press Run now, or tick “by itself”." };
}

const when = (iso: string) => { const d = new Date(iso); return Number.isNaN(+d) ? iso : d.toLocaleString(undefined, { hour: "2-digit", minute: "2-digit", day: "numeric", month: "short" }); };

export function NeonPanel({ call, onSaid, gemini }: { call: Call; onSaid: (s: string) => void; gemini?: GeminiNow }) {
  const [v, setV] = React.useState<NeonView | null>(null);
  const [open, setOpen] = React.useState(false);
  const [review, setReview] = React.useState(false);
  /** Only the newest read, on a panel still shown, may change it. */
  const aliveRef = React.useRef(true);
  const readSeqRef = React.useRef(0);
  const readsOutRef = React.useRef(0);
  const read = React.useCallback(async () => {
    const seq = ++readSeqRef.current;
    readsOutRef.current++;
    const j = await call("/neon").finally(() => { readsOutRef.current--; });
    if (aliveRef.current && seq === readSeqRef.current) setV(j.ok ? (j as unknown as NeonView) : null);
  }, [call]);
  React.useEffect(() => {
    aliveRef.current = true;
    void read();
    /* One timed read at a time: with a slow Helper each new one would make the last too old to show, and nothing ever showed. */
    const t = setInterval(() => { if (!readsOutRef.current) void read(); }, 4000);
    return () => { aliveRef.current = false; clearInterval(t); };
  }, [read]);
  const post = async (path: string, body: unknown = {}) => { const j = await call(`/neon${path}`, body); if (!aliveRef.current) return; onSaid(j.ok ? String(j.says ?? "") : `Not done: ${j.error}.`); void read(); };
  if (!v) return null;
  const s = v.settings;
  const state = v.running ? { w: "reading your notes", c: NEON } : s.stopped ? { w: "stopped", c: WARN } : s.on ? { w: "on", c: GOOD } : { w: "off", c: DIM };
  const last = v.last;
  const now = whatNow(v, gemini);
  return (
    <section data-neon-panel={state.w} aria-label="Neon, your Gemini coordinator" className="flex shrink-0 flex-col gap-1.5 rounded-md px-2 py-1.5" style={{ border: `1px solid ${NEON}88`, background: "rgba(125,211,252,.06)" }}>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" data-neon-open="" aria-expanded={open} onClick={() => setOpen((o) => !o)} style={{ ...chip, background: "none", border: "none", padding: 0, color: "#fff", fontSize: 12.5 }}>♊ Neon {open ? "▾" : "▸"}</button>
        <span data-neon-state={state.w} className="rounded-full px-2" style={{ fontSize: 10.5, fontWeight: 800, color: "#04121c", background: state.c }}>{state.w}</span>
        <span style={{ fontSize: 11, color: DIM }}>{v.waitingNotes ? `${v.waitingNotes} new note${v.waitingNotes > 1 ? "s" : ""}` : "no new notes"} · {v.roundsToday}/{s.dailyCap} rounds today{v.dispatchWaiting ? ` · ${v.dispatchWaiting} for the coordinator to deliver` : ""}</span>
        <span className="ml-auto flex gap-1.5">
          <label className="flex items-center gap-1" style={{ fontSize: 11, color: DIM, cursor: "pointer" }} title="On: your new notes start a Neon round by themselves, two quiet minutes after the last">
            <input type="checkbox" data-neon-on="" checked={s.on} onChange={(e) => void post("", { on: e.target.checked })} /> by itself
          </label>
          <button type="button" data-neon-run="" disabled={v.running || !v.waitingNotes} style={{ ...chip, opacity: v.running || !v.waitingNotes ? 0.5 : 1 }} title="Neon reads your new notes now and prompts the chats" onClick={() => void post("/round")}>Run now</button>
          <button type="button" data-neon-stop="" disabled={s.stopped && !s.on} style={{ ...chip, color: WARN }} title="Nothing new goes to Neon until you turn it on again" onClick={() => void post("/stop")}>Stop</button>
        </span>
      </div>
      {v.usage?.out ? (
        <div data-neon-out={v.usage.until} role="status" className="rounded-md px-2 py-1" style={{ fontSize: 11.5, color: "#1a1000", background: WARN, fontWeight: 700 }}>
          Gemini is out of usage until {v.usage.untilSays}. Claude chats make your requests meanwhile{v.usage.withClaude ? ` (${v.usage.withClaude} with them)` : ""}; what none has made goes to Neon then, by itself.{v.usage.said ? <span style={{ fontWeight: 400 }}> Gemini said: “{v.usage.said.slice(0, 160)}”</span> : null}
        </div>
      ) : null}
      {/* ♊ NEONLEAD: what to do now, always shown, one step; then Neon's own words to J (what it sent, what came back) */}
      <div data-neon-now="" className="flex flex-col gap-0.5 rounded-md px-2 py-1.5" style={{ background: "rgba(125,211,252,.12)", border: `1px solid ${NEON}55` }}>
        <span style={{ fontSize: 10.5, color: NEON, fontWeight: 800, letterSpacing: ".04em" }}>WHAT TO DO NOW</span>
        <b data-neon-now-step="" style={{ fontSize: 13, color: "#fff" }}>{now.step}</b>
        <span style={{ fontSize: 11, color: DIM }}>{now.why}</span>
        {last?.toJ ? (
          <span data-neon-said="" className="flex flex-col" style={{ fontSize: 11.5, color: INK, marginTop: 3 }}>
            {last.toJ.sent ? <span><b style={{ color: NEON }}>Neon sent:</b> {last.toJ.sent}</span> : null}
            {last.toJ.cameBack ? <span><b style={{ color: NEON }}>Came back:</b> {last.toJ.cameBack}</span> : null}
          </span>
        ) : null}
      </div>
      {open ? (
        <div className="flex flex-col gap-1.5" style={{ fontSize: 11.5 }}>
          <span style={{ color: DIM }}>
            One Gemini chat for Neon{s.chatUrl ? <> (<a href={s.chatUrl} target="_blank" rel="noreferrer" style={{ color: NEON }}>open it</a>, {s.roundsInChat} rounds)</> : ": made at the first round"}.
            {" "}<button type="button" data-neon-newchat="" style={{ ...chip, height: 22 }} title="The next round starts a fresh Gemini chat" onClick={() => void post("", { newChat: true })}>New chat</button>
          </span>
          {last ? (
            <div data-neon-last={last.state} className="flex flex-col gap-1">
              <span style={{ color: last.state === "failed" ? WARN : INK }}>Last round {when(last.at)}: {last.notes} note{last.notes === 1 ? "" : "s"}{last.pictures ? `, ${last.pictures} picture${last.pictures > 1 ? "s" : ""}` : ""} · {last.state}{last.error ? `: ${last.error}` : ""}{last.answers ? ` · ${last.answers} answers to your notes` : ""}</span>
              {last.sent.map((x, i) => (
                <details key={i} data-neon-sent={x.code || x.to} style={{ color: INK }}>
                  <summary style={{ cursor: "pointer" }}><b>{x.code || x.to}</b> <span style={{ color: DIM }}>· {ROAD[x.road] ?? x.road}</span> · {x.prompt.slice(0, 90).replace(/\s+/g, " ")}{x.prompt.length > 90 ? "…" : ""}</summary>
                  <pre className="m-0 overflow-auto" style={{ maxHeight: 220, padding: 6, whiteSpace: "pre-wrap", overflowWrap: "anywhere", fontSize: 11, background: "rgba(0,0,0,.4)", borderRadius: 6 }}>{x.prompt}</pre>
                </details>
              ))}
            </div>
          ) : <span style={{ color: DIM }}>No round yet. Turn on “by itself”, or press Run now after a note.</span>}
          <button type="button" data-neon-review-open="" aria-expanded={review} style={{ ...chip, alignSelf: "flex-start" }} onClick={() => setReview((r) => !r)}>{review ? "Close the review" : "Review Neon's prompts (score them 1-10)"}</button>
          {review ? <NeonReview rounds={v.rounds.filter((r) => r.state === "done").slice(0, 3)} ratings={v.ratings} call={call} onSaid={onSaid} onChanged={() => void read()} /> : null}
        </div>
      ) : null}
    </section>
  );
}

/** Three rounds: Neon's prompt beside what came back, a score and a note each. */
function NeonReview({ rounds, ratings, call, onSaid, onChanged }: { rounds: Round[]; ratings: Rating[]; call: Call; onSaid: (s: string) => void; onChanged: () => void }) {
  if (!rounds.length) return <span data-neon-review="0" style={{ color: DIM }}>Nothing to review yet: Neon's first finished round shows here.</span>;
  return <div data-neon-review={rounds.length} className="flex flex-col gap-2">{rounds.map((r) => <ReviewRow key={r.id} r={r} rated={ratings.find((x) => x.id === r.id)} call={call} onSaid={onSaid} onChanged={onChanged} />)}</div>;
}
function ReviewRow({ r, rated, call, onSaid, onChanged }: { r: Round; rated?: Rating; call: Call; onSaid: (s: string) => void; onChanged: () => void }) {
  const [prompt, setPrompt] = React.useState<string | null>(null);
  const [score, setScore] = React.useState<number>(rated?.score ?? 0);
  const [note, setNote] = React.useState(rated?.note ?? "");
  React.useEffect(() => { void call(`/neon/log?id=${encodeURIComponent(r.id)}&what=prompt`).then((j) => setPrompt(j.ok ? String(j.text ?? "") : `Not read: ${j.error}.`)); }, [call, r.id]);
  const came = r.sent.length ? r.sent.map((x) => `→ ${x.code || x.to} (${ROAD[x.road] ?? x.road})\n${x.prompt}`).join("\n\n") : "Neon sent nothing this round.";
  const save = async () => { const j = await call("/neon/rate", { id: r.id, score, note, prompt: r.sent.map((x) => x.prompt).join(" | ").slice(0, 1500) }); onSaid(j.ok ? `Scored ${score}/10: Neon's next prompt is told.` : `Not saved: ${j.error}.`); onChanged(); };
  const pre: React.CSSProperties = { margin: 0, maxHeight: 200, overflow: "auto", padding: 6, whiteSpace: "pre-wrap", overflowWrap: "anywhere", fontSize: 10.5, background: "rgba(0,0,0,.4)", borderRadius: 6, flex: "1 1 220px", minWidth: 0 };
  return (
    <div data-neon-review-row={r.id} className="flex flex-col gap-1 rounded-md p-1.5" style={{ border: "1px solid rgba(255,255,255,.18)" }}>
      <span style={{ color: DIM }}>{when(r.at)} · {r.notes} notes</span>
      <div className="flex flex-wrap gap-1.5">
        <div className="flex min-w-0 flex-col" style={{ flex: "1 1 220px" }}><span style={{ color: DIM, fontSize: 10.5 }}>What Neon was asked</span><pre style={pre}>{prompt ?? "…"}</pre></div>
        <div className="flex min-w-0 flex-col" style={{ flex: "1 1 220px" }}><span style={{ color: DIM, fontSize: 10.5 }}>What it wrote for the chats</span><pre style={pre}>{came}</pre></div>
      </div>
      <div className="flex flex-wrap items-center gap-1">
        {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
          <button key={n} type="button" data-neon-score={n} aria-pressed={score === n} onClick={() => setScore(n)} style={{ ...chip, height: 22, padding: "0 7px", ...(score === n ? { background: n <= 4 ? WARN : n >= 8 ? GOOD : NEON, color: "#04121c" } : {}) }}>{n}</button>
        ))}
        <input data-neon-note="" value={note} onChange={(e) => setNote(e.target.value)} onKeyDown={(e) => e.stopPropagation()} placeholder="What to change in Neon's prompts…" aria-label="Your note on this prompt"
          style={{ height: 24, minWidth: 0, flex: "1 1 160px", padding: "0 6px", borderRadius: 6, fontSize: 11, color: INK, background: "rgba(0,0,0,.35)", border: "1px solid rgba(255,255,255,.28)" }} />
        <button type="button" data-neon-rate="" disabled={!score} style={{ ...chip, height: 24, opacity: score ? 1 : 0.5 }} onClick={() => void save()}>{rated ? "Save again" : "Save"}</button>
      </div>
    </div>
  );
}
