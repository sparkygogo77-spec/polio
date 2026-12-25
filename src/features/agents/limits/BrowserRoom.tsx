"use client";
/**
 * 🎚 USAGELIVE (J, 11 Dec: "let me control the lock … if i lower the setting to 2 … from 3 then the 1st one that finishes
 * should wait again until the one of 2 slots frees up, make this the slider in my c panel"; "its the browser runs"):
 * how many browser tests run at once, on its own thin line under the C-Panel's head.
 *
 *   [browser] 3 / 2  [==o---]  ANVIL 4m · NOTELINE 1m  |  ⏳ CROSSCHIP
 *
 *   · "3 / 2" is how many run now and the most that may: over the number means it was lowered and nothing was cut off;
 *   · dragging saves through the Helper (POST /limits {browserSlots}); a waiting test reads the number again every second;
 *   · running chats are bright, waiting ones dim after the hourglass; what each tests is on the hover.
 */
import * as React from "react";
import { pollHelper } from "../since";
import { AppWindow, Hourglass } from "lucide-react";
import { HELPER_ORIGIN } from "../context";
import { useLive } from "../feed";
import { reachCase, useConnect } from "../panel/connect";
import { CHROME_WORDS, NO_HELPER_WORDS, OLD_HELPER_WORDS } from "./room";

type Run = { lane: string; what: string; forMin: number };
type Line = { slots: number; min: number; max: number; running: Run[]; waiting: Run[] };
const READ_EVERY_MS = 4_000;
const SAVE_AFTER_MS = 200;
const GIVE_UP_MS = 10_000;

const runs = (v: unknown): Run[] => (Array.isArray(v) ? v.filter((x): x is Run => !!x && typeof x.lane === "string") : []);
/** The line, null when the Helper answers without one (an older Helper), undefined when nothing answers in time or the caller called it off. */
async function call(init?: RequestInit): Promise<Line | null | undefined> {
  const ctl = new AbortController(), outer = init?.signal, stop = () => ctl.abort();
  if (outer?.aborted) return undefined;
  outer?.addEventListener("abort", stop, { once: true });
  const giveUp = setTimeout(stop, GIVE_UP_MS);
  try {
    const r = await fetch(`${HELPER_ORIGIN}/limits`, { cache: "no-store", ...init, signal: ctl.signal });
    const b = (await r.json().catch(() => null))?.browser as Partial<Line> | undefined;
    /* Cut off halfway through its answer: silence, not an older Helper. */
    if (ctl.signal.aborted) return undefined;
    if (!r.ok || typeof b?.slots !== "number") return null;
    return { slots: b.slots, min: b.min ?? 1, max: b.max ?? 4, running: runs(b.running), waiting: runs(b.waiting) };
  } catch { return undefined; } finally {
    clearTimeout(giveUp);
    outer?.removeEventListener("abort", stop);
  }
}

export function BrowserRoom({ tone = "#35c8ff" }: { tone?: string }) {
  const helper = useLive((s) => s.helper.state);
  const reach = reachCase(useConnect((c) => c.access));
  const [line, setLine] = React.useState<Line | null>(null);
  const [old, setOld] = React.useState(false);
  const [drag, setDrag] = React.useState<number | null>(null);
  const dragging = React.useRef(false);
  /* An answer to a read that left before the newest drag is old: it would throw the knob back (J, 12 Dec: "flickering"). */
  const picks = React.useRef(0);
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const aliveRef = React.useRef(true);
  const saveAbortRef = React.useRef<AbortController | null>(null);

  const read = React.useCallback(async (signal?: AbortSignal): Promise<boolean> => {
    if (helper === "off" || helper === "checking") return true;
    const mine = picks.current, l = await call(signal ? { signal } : undefined);
    if (signal?.aborted || !aliveRef.current) return false;
    if (dragging.current || mine !== picks.current) return true;
    setOld(l === null);
    if (l) setLine(l);
    return l !== undefined;
  }, [helper]);
  React.useEffect(() => pollHelper(read, { every: READ_EVERY_MS }), [read]);
  React.useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
      if (timer.current) clearTimeout(timer.current);
      saveAbortRef.current?.abort();
      dragging.current = false;
    };
  }, []);

  const save = (n: number) => {
    const mine = ++picks.current;
    dragging.current = true; setDrag(n);
    if (timer.current) clearTimeout(timer.current);
    /* A newer pick replaces a save still on its way. */
    saveAbortRef.current?.abort();
    timer.current = setTimeout(async () => {
      const ctl = new AbortController();
      saveAbortRef.current = ctl;
      const newest = () => mine === picks.current && aliveRef.current;
      let l: Line | null | undefined;
      try {
        l = await call({ method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ browserSlots: n }), signal: ctl.signal });
      } finally {
        if (newest()) { dragging.current = false; setDrag(null); }
      }
      if (!newest()) return;
      if (l) setLine(l); else void read(ctl.signal);
    }, SAVE_AFTER_MS);
  };

  const why = helper === "off" ? (reach === "off" ? NO_HELPER_WORDS : CHROME_WORDS) : old ? OLD_HELPER_WORDS : null;
  const editable = !why && !!line;
  const slots = drag ?? line?.slots ?? null;
  const running = why ? [] : line?.running ?? [], waiting = why ? [] : line?.waiting ?? [];
  const label = [slots === null ? "Browser tests at once" : `${running.length} browser test${running.length === 1 ? "" : "s"} running, ${slots} at most`,
    running.length > (slots ?? 4) ? "none is cut off; the next starts when fewer run" : "", waiting.length ? `${waiting.length} waiting` : ""].filter(Boolean).join(". ");
  const chip = (r: Run, i: number, waits: boolean) => (
    <span key={`${r.lane}-${i}`} data-browser-run={waits ? "waits" : "runs"} title={`${r.lane} ${waits ? "waits" : "runs"}, ${r.forMin} min: ${r.what}`}
      className="shrink-0 font-semibold tabular-nums" style={{ color: waits ? "#8fb3c7" : tone }}>{r.lane}{r.forMin > 0 ? ` ${r.forMin}m` : ""}</span>
  );
  return (
    <section data-browser-room="" data-browser-slots={slots ?? ""} data-browser-running={running.length} data-browser-waiting={waiting.length} aria-label="Browser tests at once"
      onClick={(e) => e.stopPropagation()} className="relative flex h-7 shrink-0 items-center gap-1.5 px-2 text-[11.5px]" style={{ color: "#d9f3ff" }}>
      <span role="img" data-browser-room-count="" aria-label={why ? `${label}. ${why}` : label} title={why ? `${label}. ${why}` : label}
        className="inline-flex h-6 shrink-0 items-center justify-center gap-1 rounded-md px-1.5 font-bold tabular-nums" style={{ minWidth: 54, background: "rgba(6,20,32,.6)", border: "1px solid rgba(53,200,255,.35)", opacity: editable ? 1 : 0.6 }}>
        <AppWindow aria-hidden className="size-3 shrink-0" style={{ color: tone }} />
        {slots === null ? "–" : `${running.length} / ${slots}`}
      </span>
      {/* No knob until the number is known: it would start at 1 and jump. */}
      {slots === null ? null : <label className="flex shrink-0 items-center">
        <span className="sr-only">Browser tests at once</span>
        <input type="range" data-browser-room-slider="" min={line?.min ?? 1} max={line?.max ?? 4} step={1} value={slots} disabled={!editable} aria-valuetext={`${slots} browser tests at once`}
          onChange={(e) => save(Number(e.target.value))} className="h-1.5 cursor-pointer disabled:cursor-default disabled:opacity-50" style={{ width: 72, accentColor: tone }} />
      </label>}
      {why ? <span data-browser-room-why="" className="min-w-0 truncate" style={{ color: "#8fb3c7" }}>{why}</span> : (
        <span data-browser-room-line="" className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto whitespace-nowrap" style={{ scrollbarWidth: "none" }}>
          {running.map((r, i) => chip(r, i, false))}
          {waiting.length ? <Hourglass aria-hidden className="size-3 shrink-0" style={{ color: "#ffc46b" }} /> : null}
          {waiting.map((r, i) => chip(r, i, true))}
        </span>
      )}
    </section>
  );
}
