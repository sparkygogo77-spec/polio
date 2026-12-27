"use client";
/**
 * 🧹 SWEEP (J, 25 Nov): "Running on this PC": every Claude chat program and test server on J's PC, in the Agents
 * area, so he never has to find them in Task Manager again.
 *
 *   [cpu 3 · 1.4 GB]                       the key: always there while the Agents area shows; amber when a program
 *                                          sits idle or a server was left behind. A press opens the list under it.
 *   Running on this PC · 3 programs · 1.4 GB
 *   ● 🧹 SWEEP        busy · 339 MB                                   [Stop]
 *   ● 🧭 C4           idle 4 min · 380 MB · stops in 6 min            [Stop]
 *                     still running: bash.exe
 *       test server · port 3114   in use · 3.4 GB · stops in 5 min  [Stop]   (🧹 SWEEP3: under the chat that started it)
 *   ● Test server · port 3131   its chat is gone · on 12 min · …      [Stop]   (no chat on the list: at the bottom)
 *   An idle program stops after 10 min (60 with something still running under it). …
 *
 *   · the rows come from the Helper (GET /lanes/chats), which reads the file Pleo's idle watch writes every minute
 *     and starts that watch itself when the file has gone old;
 *   · a chat the lanes board knows shows its emoji, code word and its coordinator's colour; any other, its own name;
 *   · Stop asks the Helper to stop that one program now (POST /lanes/chats/stop): the Helper checks the number is
 *     still a Claude Code program or a `next` server first. A busy chat asks once more before it stops;
 *   · 🛑 RUNSTOP (J, 9 Dec): working chats first, then idle ones, then finished ones, most recent first in each; Stop
 *     is one press and the row goes at once (the Helper kills the tree); a working chat or a coordinator keeps a greyed
 *     Stop ("working: stop it from its chat"); "Stop all idle" at the top says what it frees; the list reads every 4 s
 *     while open, and an old Helper's old list says how old it is instead of passing it off as now;
 *   · 🖥 PROCVIEW (J, 9 Dec: "all of these processes in the builder … assorting terminals to the chat thats running them
 *     so i can stop ones that grow too big"): under each chat, every job it started (test server, build, Gradle, test
 *     browser, shell), heaviest first, each with its memory, a bar against the heaviest row, and its own Stop, which
 *     works under a working chat too (the chat keeps going). Past 1.5 GB a job is "big" (red) and the key turns amber.
 *     Jobs whose chat is gone sit under "Left behind". One row kind for all of them (test servers included);
 *   · nothing here opens on its own: the list shows on J's press and shuts on the next;
 *   · the list is drawn on the page itself, under the key (a portal): the coordinator panel clips what hangs out of
 *     it, and the list is wider than the panel.
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { Cpu, X } from "lucide-react";
import { HELPER_ORIGIN } from "../context";
import { pollHelper, READ_WAIT_MS } from "../since";
import { useLive } from "../feed";
import {
  GONE_WORDS, STOPPED_WORDS, canAfter, canWords, keepsList, type Can, TITLE, groupRunning, keyWords, mbWords, APPS_WORDS, appWords, badgeWords, nameWords, readRunning, stopsWords,
  type RunJob, BIG_WORDS, JOB_STOP_WORDS, LOOSE_WORDS, barShare, isBig, jobName, jobWords, namesWords,
  totalWords, underWords, watcherWords, worthALook, guardWords, waitingWords, lastStopWords, type RunningNow, type Who,
  idleToStop, freeRamPicks, freeRamWords, RAM_WHY, keptWhy, keptWords, memNow, orderChats, rankOf, staleWords, stateNow, stopAllWords, BACKGROUND_TIP, isWorkingChat, onItsOwnWork, elapsedWords, plainTitle,
} from "./running";

const READ_EVERY_MS = 15_000, READ_OPEN_MS = 4_000, STOP_WAIT_MS = 10_000;
const LIST_W = 420, EDGE_GAP = 8;
type Place = { top: number; left: number; width: number; maxHeight: number; font: string };
const AMBER = "#ffc46b", SOFT = "rgba(255,255,255,.72)", INK = "#f4f1fa";
const STATE_TINT: Record<string, string> = { busy: "#35c8ff", idle: AMBER, waiting: "#ff8f8f" };
const DONE_TINT = "rgba(255,255,255,.55)";
const BIG = "#ff7b7b";

/** The running time, counted by the second here so the rest of the list is not drawn again for it. */
function Elapsed({ since }: { since: number }) {
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => { const t = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(t); }, []);
  return <span data-running-elapsed="" className="shrink-0 tabular-nums" style={{ color: SOFT }} title={`Started ${new Date(since).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`}>{elapsedWords(since, now)}</span>;
}

type Said = { words: string; bad: boolean };

/** 📈 USAGEVIEW: the usage page reads the same list. */
export async function readRunningNow(signal?: AbortSignal): Promise<RunningNow | null> { return (await read(signal)).now; }
async function read(signal: AbortSignal = AbortSignal.timeout(READ_WAIT_MS)): Promise<{ now: RunningNow | null; status: number | null }> {
  try {
    const r = await fetch(`${HELPER_ORIGIN}/lanes/chats`, { cache: "no-store", signal });
    return { now: r.ok ? readRunning(await r.json().catch(() => null)) : null, status: r.status };
  } catch { return { now: null, status: null }; }
}
/** One stop ask, answer and all inside `STOP_WAIT_MS`: a Helper that hangs, or stalls partway through its answer, throws. */
async function askStop<T>(body: { pid: number } | { pids: number[] }): Promise<{ ok: boolean; b: T | null }> {
  const cut = new AbortController();
  const timer = setTimeout(() => cut.abort(), STOP_WAIT_MS);
  try {
    const r = await fetch(`${HELPER_ORIGIN}/lanes/chats/stop`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: cut.signal });
    const b = (await r.json().catch((e: unknown) => { if (cut.signal.aborted) throw e; return null; })) as T | null;
    return { ok: r.ok, b };
  } finally { clearTimeout(timer); }
}
async function stop(pid: number): Promise<Said> {
  try {
    const { ok, b } = await askStop<{ ok?: boolean; gone?: boolean; error?: string }>({ pid });
    if (ok && b?.ok) return { words: b.gone ? GONE_WORDS : STOPPED_WORDS, bad: false };
    return { words: b?.error || "the Helper did not stop it", bad: true };
  } catch { return { words: "the Helper did not answer", bad: true }; }
}
/** 🛑 RUNSTOP: every pid in one ask ({pids}); a Helper from before RUNSTOP refuses that, so then one ask each, together. */
async function stopMany(pids: number[]): Promise<Record<number, Said>> {
  try {
    const { ok, b } = await askStop<{ ok?: boolean; results?: { pid: number | null; ok: boolean; gone?: boolean; error?: string }[] }>({ pids });
    if (ok && b?.ok && Array.isArray(b.results)) {
      const out: Record<number, Said> = {};
      for (const x of b.results) if (x.pid) out[x.pid] = x.ok ? { words: x.gone ? GONE_WORDS : STOPPED_WORDS, bad: false } : { words: x.error || "the Helper did not stop it", bad: true };
      return out;
    }
  } catch { /* the one-at-a-time asks below say what went wrong */ }
  const each = await Promise.all(pids.map(async (p) => [p, await stop(p)] as const));
  return Object.fromEntries(each);
}

/**
 * `who`: a chat program's badge and colour from the lanes board, by its chat id. `look`: "head" is the manager bar's
 * worded key, "icon" the coordinator panel's small one. `side`: which edge of the key the list hangs from.
 */
export function RunningOnPc({ who, priv = false, look = "icon", side = "left", keyStyle }: { who: (chat: string | null) => Who | null; priv?: boolean; look?: "head" | "icon"; side?: "left" | "right"; keyStyle?: React.CSSProperties }) {
  const helper = useLive((s) => s.helper.state);
  const [now, setNow] = React.useState<RunningNow | null>(null);
  const [can, setCan] = React.useState<Can>("checking");
  const [open, setOpen] = React.useState(false);
  /** 🛑 RUNSTOP: rows J stopped leave the list the moment he presses; one the Helper could not stop comes back, saying why. */
  const [gone, setGone] = React.useState<Set<number>>(() => new Set());
  const [said, setSaid] = React.useState<Record<number, Said>>({});
  const [tick, setTick] = React.useState(() => Date.now());
  const keyRef = React.useRef<HTMLButtonElement | null>(null);
  const [place, setPlace] = React.useState<Place | null>(null);
  /* Where the list goes: under the key, from the edge `side` names, kept inside the window. */
  React.useLayoutEffect(() => {
    if (!open) { setPlace(null); return; }
    const put = () => {
      const k = keyRef.current;
      if (!k) return;
      const r = k.getBoundingClientRect(), width = Math.min(LIST_W, window.innerWidth - 2 * EDGE_GAP);
      const left = Math.max(EDGE_GAP, Math.min(side === "right" ? r.right - width : r.left, window.innerWidth - width - EDGE_GAP));
      const top = Math.max(EDGE_GAP, Math.min(Math.round(r.bottom + 4), window.innerHeight - 12 - 300));
      setPlace({ top, left: Math.round(left), width, maxHeight: window.innerHeight - top - 12, font: getComputedStyle(k).fontFamily });
    };
    put();
    window.addEventListener("resize", put);
    window.addEventListener("scroll", put, true);
    return () => { window.removeEventListener("resize", put); window.removeEventListener("scroll", put, true); };
  }, [open, side]);

  const asked = React.useRef(0);
  React.useEffect(() => () => { asked.current = -1e9; }, []);
  const readNow = React.useCallback(async (signal?: AbortSignal): Promise<boolean> => {
    if (helper === "checking") return true;
    if (helper === "off") { setCan("no-helper"); return true; }
    const mine = ++asked.current;
    const { now: r, status } = await read(signal);
    /* ⚡ GROUNDWORK: an answer that comes after a newer one, or after the list is gone, is dropped. */
    if (mine !== asked.current) return true;
    if (signal?.aborted) return false;
    setTick(Date.now());
    /* An older Helper refuses the path; any other miss is a slow or busy one, and the last list stays. */
    setCan(canAfter(status, !!r));
    if (!r) return false;
    setNow(r);
    /* A stopped row stays, saying so, until the watch's next write leaves it out. */
    const all = [...r.chats, ...r.servers, ...r.jobs];
    setSaid((s) => Object.fromEntries(Object.entries(s).filter(([p]) => all.some((x) => String(x.pid) === p))));
    setGone((g) => (g.size ? new Set([...g].filter((p) => all.some((x) => x.pid === p))) : g));
    return true;
  }, [helper]);

  React.useEffect(() => pollHelper(readNow, { every: open ? READ_OPEN_MS : READ_EVERY_MS }), [readNow, open]);

  const aliveRef = React.useRef(true);
  React.useEffect(() => { aliveRef.current = true; return () => { aliveRef.current = false; }; }, []);
  /** The programs being stopped right now: a second press on one of them asks nothing. */
  const stoppingRef = React.useRef<Set<number>>(new Set());
  const press = async (want: number[]) => {
    const stopping = stoppingRef.current, pids = want.filter((p) => !stopping.has(p));
    if (!pids.length) return;
    for (const p of pids) stopping.add(p);
    try {
      setGone((g) => new Set([...g, ...pids]));
      const s = await stopMany(pids);
      if (!aliveRef.current) return;
      const back = pids.filter((p) => s[p]?.bad);
      if (back.length) setGone((g) => new Set([...g].filter((p) => !back.includes(p))));
      setSaid((m) => ({ ...m, ...s }));
      void readNow();
    } finally { for (const p of pids) stopping.delete(p); }
  };

  const known = keepsList(can) && now ? now : null;
  const shown = known ? { ...known, chats: known.chats.filter((c) => !gone.has(c.pid)), servers: known.servers.filter((x) => !gone.has(x.pid) && !(x.owner !== null && gone.has(x.owner))), jobs: known.jobs.filter((x) => !gone.has(x.pid) && !(x.owner !== null && gone.has(x.owner))) } : null;
  const grouped = shown ? groupRunning(shown) : null;
  const ordered = grouped ? orderChats(grouped.chats, who, tick) : [];
  const idle = grouped ? idleToStop(grouped.chats, who) : { pids: [] as number[], mb: 0 };
  const free = grouped ? freeRamPicks(grouped, who) : { pids: [] as number[], mb: 0, chats: 0, gradle: 0 };
  const old = known ? staleWords(known) : "";
  const look2 = known ? worthALook(known) : false;
  const why = canWords(can);
  const label = known ? `${TITLE}: ${totalWords(known)}` : `${TITLE}${why ? `: ${why}` : ""}`;
  const count = shown ? shown.chats.length + shown.jobs.length : null;
  /** The heaviest row on the list: every memory bar is measured against it. */
  const most = grouped ? Math.max(0, ...grouped.chats.map((g) => g.mb), ...grouped.loose.map((j) => j.mb)) : 0;
  const bar = (mb: number, tint: string) => priv ? null : (
    <span aria-hidden data-running-bar={Math.round(barShare(mb, most) * 100)} className="block overflow-hidden rounded-full" style={{ height: 3, marginTop: 2, background: "rgba(255,255,255,.08)" }}>
      <span className="block h-full rounded-full" style={{ width: `${barShare(mb, most) * 100}%`, background: tint }} />
    </span>
  );
  /** One press stops it; `kept` greys it with the reason (a working chat or a coordinator: stop it from its chat). */
  const stopKey = (pid: number, what: string, kept = "", tip = `Stop ${what} now. A chat stays in the sidebar and starts again when you type in it.`) => {
    if (kept) return (
      <button type="button" data-running-stop={pid} data-running-kept="1" disabled aria-disabled="true" title={kept} aria-label={`${what}: ${kept}`}
        className="shrink-0 rounded-md font-black" style={{ padding: "2px 10px", fontSize: 11, color: "rgba(255,255,255,.4)", background: "rgba(255,255,255,.06)", border: "1px solid rgba(255,255,255,.16)", cursor: "not-allowed" }}>Stop</button>
    );
    return (
      <button type="button" data-running-stop={pid} data-running-kept="0" title={tip}
        aria-label={`Stop ${what}`} onClick={() => void press([pid])}
        className="shrink-0 rounded-md font-black" style={{ padding: "2px 10px", fontSize: 11, color: "#fff", background: "rgba(255,90,90,.28)", border: "1px solid rgba(255,120,120,.6)" }}>Stop</button>
    );
  };

  /** 🖥 PROCVIEW: one job (any kind): under its chat (indented, small name) or, with no chat on the list, under "Left behind". */
  const jobRow = (j: RunJob, under: boolean) => {
    const big = isBig(j), name = jobName(j, !under), what = namesWords(j.names);
    const Tag = under ? "div" : "li";
    return (
      <Tag key={j.pid} data-running-row="job" data-running-kind={j.kind} data-running-pid={j.pid} data-running-orphan={j.orphan ? "1" : "0"} data-running-under-chat={under ? "1" : "0"} data-running-parts={j.parts} data-running-big={big ? "1" : "0"} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2" style={under ? { paddingLeft: 10 } : undefined}>
        <span className="flex min-w-0 items-start gap-1.5 [overflow-wrap:anywhere]">
          <span aria-hidden className="mt-1 inline-block size-2 shrink-0 rounded-sm" style={{ background: big ? BIG : j.orphan ? AMBER : j.inUse ? "#3dffae" : "rgba(255,255,255,.3)" }} />
          <span className="flex min-w-0 flex-1 flex-col" style={{ fontSize: under ? 11.5 : 12, lineHeight: 1.35 }}>
            <span className="flex min-w-0 flex-wrap items-baseline gap-x-1.5">
              <b data-running-name="" style={{ color: under ? SOFT : "#fff", fontWeight: under ? 600 : 700 }}>{name}</b>
              <span data-running-state="" className="min-w-0" style={{ color: j.orphan || (j.stopsAt !== null && !j.inUse) ? AMBER : SOFT }}>{jobWords(j, tick)}</span>
              {priv ? null : <span data-running-mem="" className="min-w-0 tabular-nums" style={{ color: big ? BIG : SOFT, fontWeight: big ? 800 : 400 }} title={j.parts > 1 ? `${j.parts} programs together` : undefined}>{mbWords(j.mb)}{big ? ` · ${BIG_WORDS}` : ""}</span>}
            </span>
            {what && !priv ? <span data-running-names="" style={{ fontSize: 10.5, color: "rgba(255,255,255,.5)" }}>{what}</span> : null}
            {bar(j.mb, big ? BIG : "rgba(255,255,255,.35)")}
            {said[j.pid]?.bad ? <span data-running-said={j.pid} role="status" style={{ fontSize: 11, color: "#ffc9c9" }}>{said[j.pid]?.words}</span> : null}
          </span>
        </span>
        {stopKey(j.pid, priv ? "this program" : jobName(j), "", JOB_STOP_WORDS)}
      </Tag>
    );
  };

  return (
    <span data-running-on-pc="" data-running-can={can} data-running-count={count ?? ""} data-running-look={look2 ? "1" : "0"} data-running-watcher={known?.watcher ?? ""} className="relative inline-flex shrink-0 items-center" onClick={(e) => e.stopPropagation()}>
      <button type="button" ref={keyRef} data-running-key="" data-panel-icon={look === "icon" ? "running" : undefined} aria-expanded={open} aria-label={label} title={label} onClick={() => setOpen((o) => !o)}
        className="inline-flex shrink-0 items-center gap-1 tabular-nums" style={{ ...keyStyle, ...(look2 ? { color: AMBER, borderColor: "rgba(255,196,107,.7)" } : {}), ...(open ? { background: "rgba(255,255,255,.2)" } : {}), ...(can === "yes" ? {} : { opacity: 0.6 }) }}>
        <Cpu aria-hidden style={{ width: 13, height: 13 }} />
        {look === "head" ? <span>PC{known ? ` · ${keyWords(known)}` : ""}</span> : count !== null ? <span data-running-key-count="" style={{ fontSize: 10.5, fontWeight: 800 }}>{count}</span> : null}
      </button>
      {open && place ? createPortal(
        <div data-running-list={count ?? 0} role="dialog" aria-label={TITLE} className="fixed flex flex-col overflow-y-auto rounded-xl" onClick={(e) => e.stopPropagation()}
          style={{ top: place.top, left: place.left, width: place.width, maxHeight: place.maxHeight, zIndex: 200, fontFamily: place.font, background: "rgba(8,4,16,.97)", border: "1px solid rgba(255,255,255,.22)", boxShadow: "0 12px 34px rgba(0,0,0,.6)", color: INK, textShadow: "none", fontWeight: 400, whiteSpace: "normal" }}>
          <div className="flex min-w-0 items-center gap-2 px-3 py-1.5" style={{ borderBottom: "1px solid rgba(255,255,255,.12)" }}>
            <b className="shrink-0" style={{ fontSize: 12.5, color: "#fff" }}>{TITLE}</b>
            {known ? <span data-running-total="" className="min-w-0 truncate tabular-nums" style={{ fontSize: 11.5, color: SOFT }}>{priv ? `${count} ${count === 1 ? "program" : "programs"}` : totalWords(known)}</span> : null}
            <button type="button" data-running-close="" aria-label={`Close ${TITLE}`} className="ml-auto shrink-0" style={{ color: SOFT }} onClick={() => setOpen(false)}><X className="size-3.5" /></button>
          </div>
          {why ? <p data-running-why="" className="m-0 px-3 py-2" style={{ fontSize: 12, color: SOFT }}>{why}</p> : null}
          {old ? <p data-running-old="" role="status" className="m-0 px-3 py-1.5" style={{ fontSize: 11.5, lineHeight: 1.35, color: AMBER, borderBottom: "1px solid rgba(255,255,255,.12)" }}>{old}</p> : null}
          {known ? (
            <div data-running-free-wrap="" className="flex shrink-0 flex-wrap gap-1.5 px-2 py-1" style={{ borderBottom: "1px solid rgba(255,255,255,.12)" }}>
              {idle.pids.length ? (
                <button type="button" data-running-stop-all={idle.pids.length} data-running-stop-all-mb={Math.round(idle.mb)} onClick={() => void press(idle.pids)}
                  title="Stops every chat that is done and has nothing running. Working chats, chats waiting on a command or server of their own, and coordinators are kept. Each chat stays in the sidebar and starts again when you type in it."
                  className="min-w-0 flex-[1_1_170px] rounded-md leading-tight font-black" style={{ padding: "4px 5px", fontSize: 12, color: "#fff", background: "rgba(255,90,90,.34)", border: "1px solid rgba(255,120,120,.7)" }}>
                  {priv ? `Stop all ${idle.pids.length} idle` : stopAllWords(idle.pids.length, idle.mb)}
                </button>
              ) : null}
              <button type="button" data-running-free-ram={free.pids.length} data-running-free-mb={Math.round(free.mb)} disabled={!free.pids.length} onClick={() => void press(free.pids)}
                title={"Stops the chats the board finished or archived that sit idle, and every Gradle daemon no build is using. Working chats, coordinators and Minecraft are kept. " + RAM_WHY}
                className="min-w-0 flex-[1_1_170px] rounded-md leading-tight font-black" style={{ padding: "4px 5px", fontSize: 12, color: "#fff", background: free.pids.length ? "rgba(70,200,140,.3)" : "rgba(255,255,255,.06)", border: `1px solid ${free.pids.length ? "rgba(110,240,170,.7)" : "rgba(255,255,255,.18)"}`, opacity: free.pids.length ? 1 : 0.6 }}>
                {free.pids.length ? (priv ? `Free RAM · ${free.pids.length}` : freeRamWords(free)) : "Free RAM"}
              </button>
            </div>
          ) : null}
          {known ? (
            <ul className="m-0 flex min-h-24 list-none flex-col gap-1.5 overflow-x-hidden overflow-y-auto px-3 py-2">
              {ordered.map(({ chat: c, jobs, mb }, i) => {
                const w = who(c.chat), name = nameWords(c, w, priv), code = badgeWords(name, w, priv), stops = known!.live || known!.stale ? "" : stopsWords(c, tick), under = jobs.length ? "" : underWords(c.running);
                const kept = keptWhy(c, w), rank = rankOf(c, w), prev = ordered[i - 1], head = !prev || rankOf(prev.chat, who(prev.chat.chat)) !== rank;
                return (
                  <React.Fragment key={c.pid}>
                  {head ? <li aria-hidden data-running-section={rank} style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: ".06em", textTransform: "uppercase", color: rank === 0 ? STATE_TINT.busy : rank === 1 ? AMBER : DONE_TINT, marginTop: i ? 4 : 0 }}>{rank === 0 ? "Working" : rank === 1 ? "Idle" : "Finished"}</li> : null}
                  <li data-running-row="chat" data-running-pid={c.pid} data-running-status={c.status} data-running-rank={rank} data-running-kept={kept ?? ""} data-running-known={w ? "1" : "0"} data-running-servers={jobs.filter((j) => j.kind === "server").length} data-running-jobs={jobs.length} className="flex flex-col gap-1">
                    <span className="flex items-start gap-2">
                      <span aria-hidden data-running-colour={w?.colour ?? ""} className="mt-1 inline-block size-2.5 shrink-0 rounded-full" style={{ background: w?.colour ?? "rgba(255,255,255,.3)" }} />
                      <span className="flex min-w-0 flex-1 flex-col" style={{ fontSize: 12, lineHeight: 1.35 }}>
                        <span className="flex min-w-0 items-baseline gap-x-1.5">
                          <b data-running-name="" className="min-w-0 truncate" style={{ color: w?.colour ?? "#fff", maxWidth: "100%" }} title={priv ? undefined : name === c.name ? name : `${name} · ${c.name}`}>{name}</b>
                          {code ? <span data-running-code="" className="shrink-0" style={{ fontSize: 10, color: SOFT }}>{code}</span> : null}
                        </span>
                        <span className="flex min-w-0 flex-wrap items-baseline gap-x-1.5">
                          <span data-running-state="" className="shrink-0 font-bold" style={{ color: rank === 2 ? DONE_TINT : isWorkingChat(c) && c.status === "idle" ? STATE_TINT.busy : STATE_TINT[c.status] ?? SOFT }}>{stateNow(c, w)}</span>
                          {rank === 0 && c.startedAt ? <Elapsed since={c.startedAt} /> : null}
                          {priv ? null : <span data-running-mem="" className="shrink-0 tabular-nums" style={{ color: SOFT }} title={jobs.length ? `the chat ${mbWords(c.mb)}, what it started ${mbWords(mb - c.mb)}` : undefined}>{memNow(mb, w, c)}</span>}
                          {stops ? <span data-running-stops="" className="shrink-0" style={{ color: AMBER }}>{stops}</span> : null}
                        </span>
                        {kept ? <span data-running-kept-words="" style={{ fontSize: 11, color: SOFT }}>{keptWords(kept)}</span> : null}
                        {under ? <span data-running-under="" style={{ fontSize: 11, color: SOFT }}>{under}</span> : null}
                        {bar(mb, w?.colour ?? "rgba(255,255,255,.35)")}
                        {said[c.pid]?.bad ? <span data-running-said={c.pid} role="status" style={{ fontSize: 11, color: "#ffc9c9" }}>{said[c.pid]?.words}</span> : null}
                      </span>
                      {stopKey(c.pid, name, keptWords(kept), onItsOwnWork(c) ? BACKGROUND_TIP : undefined)}
                    </span>
                    {jobs.map((j) => jobRow(j, true))}
                  </li>
                  </React.Fragment>
                );
              })}
              {known.apps?.length ? <li aria-hidden data-running-section="apps" style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: ".06em", textTransform: "uppercase", color: STATE_TINT.busy, marginTop: ordered.length ? 4 : 0 }}>{APPS_WORDS}</li> : null}
              {known.apps?.map((a) => { const w = appWords(a, priv); return (
                <li key={a.id} data-running-row="app" data-running-app={a.app} className="flex min-w-0 flex-wrap items-baseline gap-x-2" style={{ fontSize: 12, lineHeight: 1.35 }}>
                  <span aria-hidden className="inline-block size-2.5 shrink-0 rounded-full" style={{ background: STATE_TINT.busy }} />
                  <b data-running-name="" className="min-w-0 truncate" style={{ color: "#fff" }} title={w.name}>{plainTitle(w.name)}</b>
                  <span className="shrink-0" style={{ color: SOFT }}>{w.app}</span>
                  <span data-running-state="" className="shrink-0 font-bold" style={{ color: STATE_TINT.busy }}>{w.state}</span>
                </li>
              ); })}
              {grouped!.loose.length ? <li aria-hidden data-running-section="loose" style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: ".06em", textTransform: "uppercase", color: AMBER, marginTop: 4 }}>{LOOSE_WORDS}</li> : null}
              {grouped!.loose.map((j) => jobRow(j, false))}
              {count === 0 && !known.apps?.length ? <li data-running-none="" style={{ fontSize: 12, color: SOFT }}>{totalWords(known)}</li> : null}
            </ul>
          ) : null}
          {known?.guard ? (
            <div data-running-guard={known.guard.paused ? "low" : "ok"} className="m-0 flex flex-col gap-0.5 px-3 py-1.5" style={{ fontSize: 11, lineHeight: 1.35, borderTop: "1px solid rgba(255,255,255,.12)" }}>
              <span data-running-guard-mem="" style={{ color: known.guard.paused ? AMBER : SOFT, fontWeight: known.guard.paused ? 700 : 400 }}>{guardWords(known.guard)}</span>
              {waitingWords(known.guard) ? <span data-running-guard-waiting={known.guard.waiting.length} style={{ color: AMBER }}>{waitingWords(known.guard)}</span> : null}
              {!priv && lastStopWords(known.guard, tick) ? <span data-running-guard-stopped="" style={{ color: SOFT }}>{lastStopWords(known.guard, tick)}</span> : null}
            </div>
          ) : null}
          {known && !old ? <p data-running-watch={known.watcher} className="m-0 px-3 py-1.5" style={{ fontSize: 10.5, lineHeight: 1.35, color: known.watcher === "on" || known.watcher === "rest" ? SOFT : AMBER, borderTop: "1px solid rgba(255,255,255,.12)" }}>{watcherWords(known)}</p> : null}
        </div>, document.body,
      ) : null}
    </span>
  );
}
