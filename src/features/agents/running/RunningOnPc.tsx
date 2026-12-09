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
 *   · nothing here opens on its own: the list shows on J's press and shuts on the next;
 *   · the list is drawn on the page itself, under the key (a portal): the coordinator panel clips what hangs out of
 *     it, and the list is wider than the panel.
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { Cpu, X } from "lucide-react";
import { HELPER_ORIGIN } from "../context";
import { useLive } from "../feed";
import {
  GONE_WORDS, NO_HELPER_WORDS, OLD_HELPER_WORDS, STOPPED_WORDS, TITLE, childName, groupRunning, keyWords, mbWords, nameWords, readRunning, serverName, serverWords, stateWords, stopsWords,
  type RunServer,
  totalWords, underWords, watcherWords, worthALook, guardWords, waitingWords, lastStopWords, type RunningNow, type Who,
} from "./running";

const READ_EVERY_MS = 15_000;
const LIST_W = 440, EDGE_GAP = 8;
type Place = { top: number; left: number; width: number; maxHeight: number; font: string };
const AMBER = "#ffc46b", SOFT = "rgba(255,255,255,.72)", INK = "#f4f1fa";
const STATE_TINT: Record<string, string> = { busy: "#35c8ff", idle: AMBER, waiting: "#ff8f8f" };

type Can = "checking" | "yes" | "no-helper" | "old-helper";
type Said = { words: string; bad: boolean };

/** 📈 USAGEVIEW: the usage page reads the same list. */
export async function readRunningNow(): Promise<RunningNow | null> { return read(); }
async function read(): Promise<RunningNow | null> {
  try {
    const r = await fetch(`${HELPER_ORIGIN}/lanes/chats`, { cache: "no-store" });
    return r.ok ? readRunning(await r.json().catch(() => null)) : null;
  } catch { return null; }
}
async function stop(pid: number): Promise<Said> {
  try {
    const r = await fetch(`${HELPER_ORIGIN}/lanes/chats/stop`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pid }) });
    const b = (await r.json().catch(() => null)) as { ok?: boolean; gone?: boolean; error?: string } | null;
    if (r.ok && b?.ok) return { words: b.gone ? GONE_WORDS : STOPPED_WORDS, bad: false };
    return { words: b?.error || "the Helper did not stop it", bad: true };
  } catch { return { words: "the Helper did not answer", bad: true }; }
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
  const [armed, setArmed] = React.useState<number | null>(null);
  const [busy, setBusy] = React.useState<number | null>(null);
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
      const top = Math.round(r.bottom + 4);
      setPlace({ top, left: Math.round(left), width, maxHeight: Math.max(160, window.innerHeight - top - 12), font: getComputedStyle(k).fontFamily });
    };
    put();
    window.addEventListener("resize", put);
    window.addEventListener("scroll", put, true);
    return () => { window.removeEventListener("resize", put); window.removeEventListener("scroll", put, true); };
  }, [open, side]);

  const readNow = React.useCallback(async () => {
    if (helper === "checking") return;
    if (helper === "off") { setCan("no-helper"); return; }
    const r = await read();
    setTick(Date.now());
    /* The Helper answers /health but not /lanes/chats: an older Helper refuses the path, so the read fails. */
    if (!r) { setCan("old-helper"); return; }
    setCan("yes"); setNow(r);
    /* A stopped row stays, saying so, until the watch's next write leaves it out. */
    setSaid((s) => Object.fromEntries(Object.entries(s).filter(([p]) => [...r.chats, ...r.servers].some((x) => String(x.pid) === p))));
  }, [helper]);

  React.useEffect(() => {
    void readNow();
    const t = setInterval(() => { if (document.visibilityState !== "hidden") void readNow(); }, READ_EVERY_MS);
    return () => clearInterval(t);
  }, [readNow]);

  const press = async (pid: number, sure: boolean) => {
    if (!sure && armed !== pid) { setArmed(pid); return; }
    setArmed(null); setBusy(pid);
    const s = await stop(pid);
    setBusy(null);
    setSaid((m) => ({ ...m, [pid]: s }));
    void readNow();
  };

  const known = can === "yes" && now ? now : null;
  const grouped = known ? groupRunning(known) : null;
  const look2 = known ? worthALook(known) : false;
  const why = can === "no-helper" ? NO_HELPER_WORDS : can === "old-helper" ? OLD_HELPER_WORDS : null;
  const label = known ? `${TITLE}: ${totalWords(known)}` : `${TITLE}${why ? `: ${why}` : ""}`;
  const count = known ? known.chats.length + known.servers.length : null;
  const stopKey = (pid: number, sure: boolean, what: string) => {
    const done = said[pid];
    if (done && !done.bad) return <span data-running-said={pid} role="status" className="shrink-0 font-bold" style={{ fontSize: 11, color: "#3dffae" }}>{done.words}</span>;
    const ask = armed === pid;
    return (
      <button type="button" data-running-stop={pid} data-armed={ask ? "1" : "0"} disabled={busy === pid} title={ask ? `It is working: press again to stop ${what} now` : `Stop ${what} now. A chat stays in the sidebar and starts again when you type in it.`}
        aria-label={ask ? `Stop ${what}: press again, it is working` : `Stop ${what}`} onClick={() => void press(pid, sure)}
        className="shrink-0 rounded-md font-black" style={{ padding: "2px 10px", fontSize: 11, color: ask ? "#04121c" : "#fff", background: ask ? AMBER : "rgba(255,90,90,.28)", border: `1px solid ${ask ? AMBER : "rgba(255,120,120,.6)"}`, opacity: busy === pid ? 0.5 : 1 }}>
        {busy === pid ? "Stopping…" : ask ? "Working: stop?" : "Stop"}
      </button>
    );
  };

  /** One test server: under its chat (indented, small name) or, with no chat on the list, at the bottom as before. */
  const serverRow = (s: RunServer, under: boolean) => {
    const name = priv ? (under ? "test server" : "Test server") : under ? childName(s) : serverName(s), words = serverWords(s, 10, tick);
    const Tag = under ? "div" : "li";
    return (
      <Tag key={s.pid} data-running-row="server" data-running-pid={s.pid} data-running-orphan={s.orphan ? "1" : "0"} data-running-under-chat={under ? "1" : "0"} data-running-parts={s.parts} className="flex items-start gap-2" style={under ? { paddingLeft: 18 } : undefined}>
        <span aria-hidden className="mt-1 inline-block size-2 shrink-0 rounded-sm" style={{ background: s.orphan ? AMBER : s.inUse ? "#3dffae" : "rgba(255,255,255,.3)" }} />
        <span className="flex min-w-0 flex-1 flex-col" style={{ fontSize: under ? 11.5 : 12, lineHeight: 1.35 }}>
          <span className="flex min-w-0 flex-wrap items-baseline gap-x-1.5">
            <b data-running-name="" style={{ color: under ? SOFT : "#fff", fontWeight: under ? 600 : 700 }}>{name}</b>
            <span data-running-state="" className="min-w-0" style={{ color: s.orphan || (s.stopsAt !== null && !s.inUse) ? AMBER : SOFT }}>{words}</span>
            {priv ? null : <span data-running-mem="" className="shrink-0 tabular-nums" style={{ color: SOFT }} title={s.parts > 1 ? `${s.parts} programs together` : undefined}>{mbWords(s.mb)}</span>}
          </span>
          {said[s.pid]?.bad ? <span data-running-said={s.pid} role="status" style={{ fontSize: 11, color: "#ffc9c9" }}>{said[s.pid]?.words}</span> : null}
        </span>
        {stopKey(s.pid, true, priv ? "this test server" : childName(s))}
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
        <div data-running-list={count ?? 0} role="dialog" aria-label={TITLE} className="fixed flex flex-col overflow-hidden rounded-xl" onClick={(e) => e.stopPropagation()}
          style={{ top: place.top, left: place.left, width: place.width, maxHeight: place.maxHeight, zIndex: 200, fontFamily: place.font, background: "rgba(8,4,16,.97)", border: "1px solid rgba(255,255,255,.22)", boxShadow: "0 12px 34px rgba(0,0,0,.6)", color: INK, textShadow: "none", fontWeight: 400, whiteSpace: "normal" }}>
          <div className="flex items-center gap-2 px-3 py-1.5" style={{ borderBottom: "1px solid rgba(255,255,255,.12)" }}>
            <b style={{ fontSize: 12.5, color: "#fff" }}>{TITLE}</b>
            {known ? <span data-running-total="" className="tabular-nums" style={{ fontSize: 11.5, color: SOFT }}>{priv ? `${count} ${count === 1 ? "program" : "programs"}` : totalWords(known)}</span> : null}
            <button type="button" data-running-close="" aria-label={`Close ${TITLE}`} className="ml-auto" style={{ color: SOFT }} onClick={() => setOpen(false)}><X className="size-3.5" /></button>
          </div>
          {why ? <p data-running-why="" className="m-0 px-3 py-2" style={{ fontSize: 12, color: SOFT }}>{why}</p> : null}
          {known ? (
            <ul className="m-0 flex list-none flex-col gap-1.5 overflow-y-auto px-3 py-2">
              {grouped!.chats.map(({ chat: c, servers, mb }) => {
                const w = who(c.chat), name = nameWords(c, w, priv), stops = stopsWords(c, tick), under = underWords(c.running);
                return (
                  <li key={c.pid} data-running-row="chat" data-running-pid={c.pid} data-running-status={c.status} data-running-known={w ? "1" : "0"} data-running-servers={servers.length} className="flex flex-col gap-1">
                    <span className="flex items-start gap-2">
                      <span aria-hidden data-running-colour={w?.colour ?? ""} className="mt-1 inline-block size-2.5 shrink-0 rounded-full" style={{ background: w?.colour ?? "rgba(255,255,255,.3)" }} />
                      <span className="flex min-w-0 flex-1 flex-col" style={{ fontSize: 12, lineHeight: 1.35 }}>
                        <span className="flex min-w-0 flex-wrap items-baseline gap-x-1.5">
                          <b data-running-name="" className="min-w-0 truncate" style={{ color: w?.colour ?? "#fff", maxWidth: "100%" }} title={priv ? undefined : c.name}>{name}</b>
                          <span data-running-state="" className="shrink-0 font-bold" style={{ color: STATE_TINT[c.status] ?? SOFT }}>{stateWords(c)}</span>
                          {priv ? null : <span data-running-mem="" className="shrink-0 tabular-nums" style={{ color: SOFT }} title={servers.length ? `the chat ${mbWords(c.mb)}, its test ${servers.length === 1 ? "server" : "servers"} ${mbWords(mb - c.mb)}` : undefined}>{mbWords(mb)}</span>}
                          {stops ? <span data-running-stops="" className="shrink-0" style={{ color: AMBER }}>{stops}</span> : null}
                        </span>
                        {under ? <span data-running-under="" style={{ fontSize: 11, color: SOFT }}>{under}</span> : null}
                        {said[c.pid]?.bad ? <span data-running-said={c.pid} role="status" style={{ fontSize: 11, color: "#ffc9c9" }}>{said[c.pid]?.words}</span> : null}
                      </span>
                      {stopKey(c.pid, c.status === "idle", name)}
                    </span>
                    {servers.map((s) => serverRow(s, true))}
                  </li>
                );
              })}
              {grouped!.loose.map((s) => serverRow(s, false))}
              {count === 0 ? <li data-running-none="" style={{ fontSize: 12, color: SOFT }}>{totalWords(known)}</li> : null}
            </ul>
          ) : null}
          {known?.guard ? (
            <div data-running-guard={known.guard.paused ? "low" : "ok"} className="m-0 flex flex-col gap-0.5 px-3 py-1.5" style={{ fontSize: 11, lineHeight: 1.35, borderTop: "1px solid rgba(255,255,255,.12)" }}>
              <span data-running-guard-mem="" style={{ color: known.guard.paused ? AMBER : SOFT, fontWeight: known.guard.paused ? 700 : 400 }}>{guardWords(known.guard)}</span>
              {waitingWords(known.guard) ? <span data-running-guard-waiting={known.guard.waiting.length} style={{ color: AMBER }}>{waitingWords(known.guard)}</span> : null}
              {!priv && lastStopWords(known.guard, tick) ? <span data-running-guard-stopped="" style={{ color: SOFT }}>{lastStopWords(known.guard, tick)}</span> : null}
            </div>
          ) : null}
          {known ? <p data-running-watch={known.watcher} className="m-0 px-3 py-1.5" style={{ fontSize: 10.5, lineHeight: 1.35, color: known.watcher === "on" || known.watcher === "rest" ? SOFT : AMBER, borderTop: "1px solid rgba(255,255,255,.12)" }}>{watcherWords(known)}</p> : null}
        </div>, document.body,
      ) : null}
    </span>
  );
}
