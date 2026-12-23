"use client";
/**
 * 🎚️ CHATS (J, 22 Nov): the chat limit as a slider, one small row INSIDE EACH COORDINATOR'S OWN PANEL;
 * 🪶 SLIM (J, later on 22 Nov): a counter ("9 / 12") and a short slider; every line below shows under the counter
 * on a hover or a press.
 *
 *   [icon] 2 more chats can start · 3 of 5 working  [====o-----] 5
 *
 *   · "N more chats can start" is the room left for everyone: the limit is one number for all coordinators;
 *   · "W of S working" counts THIS coordinator's chats and the coordinator itself (`here`): a coordinator is a
 *     chat too and takes a place; the hover says how many work in all;
 *   · at the limit it says "all 5 working: drag up for more room", in the same calm colour: never a scold;
 *   · dragging saves through the Helper (POST /limits), which writes `chatSlots` in Pleo's agents/limits.json;
 *   · with no Helper, or one too old to have /limits, the slider shows the last number it knew, read-only, and the
 *     words beside it say why;
 *   · 🧹 ROOM STRIP (J, 24 Nov: a line across it, then "Remove that strip"): the strip that opened under the counter
 *     (the room left, "N working: drag up for more room", the app's 5 at once, "more chats is faster, not cheaper")
 *     is gone. The counter and slider stay; the room left and why it is read-only are said by the counter's label.
 *   · 🚨 STUCK (J, 28 Nov: "a red symbol where the 5/5 chats is, help me identify the issue"): when something stops one of
 *     this panel's chats, a small red mark with the count sits right after the counter; hovering it shows a short card
 *     per stuck chat (emoji and code word, what stopped it in plain words, the fix). The chat's own card has the same
 *     mark. Red here means stuck only.
 *   · 🔢 NO SLIDER (J, 12 Dec: "this little slider is constantly flickering end to end lol i think we might need to
 *     completely remove it"): the slider took whatever width its row had left, so it moved whenever a neighbour changed. The
 *     counter is the control now, always as wide: press it, press a number (1 to 5).
 */
import * as React from "react";
import { pollHelper } from "../since";
import { createPortal } from "react-dom";
import { OctagonAlert, Users } from "lucide-react";
import type { LaneChat, LaneStuck } from "../lanes";
import { HELPER_ORIGIN } from "../context";
import { useLive } from "../feed";
import { reachCase, useConnect } from "../panel/connect";
import { CHROME_WORDS, NO_HELPER_WORDS, OLD_HELPER_WORDS, SLOTS_DEFAULT, SLOTS_MAX, SLOTS_MIN, clampSlots, roomWords, workingNow, workingWords } from "./room";

const KEEP_KEY = "polio.chatSlots";
const SAVE_AFTER_MS = 350;
const READ_EVERY_MS = 30_000;

type Can = "checking" | "yes" | "no-helper" | "no-reach" | "old-helper";

const kept = () => { try { const n = Number(localStorage.getItem(KEEP_KEY)); return Number.isInteger(n) && n >= SLOTS_MIN ? clampSlots(n) : null; } catch { return null; } };
const keep = (n: number) => { try { localStorage.setItem(KEEP_KEY, String(n)); } catch { /* private window */ } };

async function call(init?: RequestInit): Promise<{ status: number; chatSlots: number | null } | null> {
  try {
    const r = await fetch(`${HELPER_ORIGIN}/limits`, { cache: "no-store", ...init });
    const b = (await r.json().catch(() => null)) as { ok?: boolean; chatSlots?: unknown } | null;
    return { status: r.status, chatSlots: r.ok && typeof b?.chatSlots === "number" ? b.chatSlots : null };
  } catch { return null; }
}

/** 🚨 STUCK: the one red; nothing else in the counter's row uses it. */
export const STUCK_RED = "#ff3b4e";
/** What stopped it, in J's words (the rule's name is how it was made, not what it is for him). */
const STUCK_WORDS: Record<string, string> = {
  "own-folder": "kept out of a folder",
  "no-browser-pane": "stopped from using the browser",
  "no-kill-pid": "stopped from closing a program",
  "no-kill": "stopped from closing a program",
  labels: "left a program running unnamed",
  "no-merge": "stopped from merging",
  "no-keys": "stopped near a key",
  "no-credentials": "stopped near a password",
  "heavy-lock": "waiting long for the build turn",
  permission: "refused by the app's own check",
};
export const stuckWords = (st: LaneStuck) => STUCK_WORDS[st.rule] ?? `stopped by ${st.rule.replace(/-/g, " ")}`;
const hhmm = (iso?: string) => { const t = iso ? Date.parse(iso) : NaN; if (!Number.isFinite(t)) return ""; const d = new Date(t); return `${String(d.getHours()).padStart(2, "0")} ${String(d.getMinutes()).padStart(2, "0")}`; };
const cut = (t: string, n: number) => (t.length > n ? t.slice(0, n - 1).trimEnd() + "…" : t);

/** The red mark: an alert icon and, for more than one, the count; the hover card says, per chat, what stopped it and the fix.
 *  `chats`: the stuck ones (the caller filters); nothing is drawn when there are none. */
export function StuckMark({ chats, size = 12, priv = false }: { chats: LaneChat[]; size?: number; priv?: boolean }) {
  /* Where the card opens: below the mark, over everything (the chat card's head line clips what overflows it). */
  const [at, setAt] = React.useState<{ x: number; y: number } | null>(null);
  const open = !!at;
  const show = (el: HTMLElement) => { const r = el.getBoundingClientRect(); setAt({ x: Math.max(8, Math.min(r.left, window.innerWidth - 288)), y: r.bottom + 4 }); };
  const setOpen = (on: boolean, el?: HTMLElement | null) => (on && el ? show(el) : setAt(null));
  const list = chats.filter((c) => c.stuck);
  if (!list.length) return null;
  const said = list.map((c) => `${(c.code || c.name).toUpperCase()}: ${stuckWords(c.stuck!)}`).join(". ");
  return (
    <span data-stuck-mark={list.length} tabIndex={0} role="img" aria-label={`Stuck: ${said}`}
      onMouseEnter={(e) => setOpen(true, e.currentTarget)} onMouseLeave={() => setOpen(false)} onFocus={(e) => setOpen(true, e.currentTarget)} onBlur={() => setOpen(false)}
      onClick={(e) => { e.stopPropagation(); setOpen(!open, e.currentTarget); }}
      className="relative inline-flex shrink-0 items-center gap-0.5 rounded-full font-black tabular-nums"
      style={{ color: STUCK_RED, padding: "0 4px", height: size + 8, border: `1px solid ${STUCK_RED}`, background: "rgba(40,0,6,.7)", boxShadow: `0 0 6px ${STUCK_RED}88`, fontSize: size - 1, cursor: "help" }}>
      <OctagonAlert aria-hidden style={{ width: size, height: size }} />
      {list.length > 1 ? list.length : null}
      {at && typeof document !== "undefined" ? createPortal(
        <span data-stuck-card="" role="tooltip" onClick={(e) => e.stopPropagation()}
          className="pointer-events-none flex flex-col gap-1.5 rounded-lg p-2 text-left font-normal"
          style={{ position: "fixed", left: at.x, top: at.y, zIndex: 9999, width: 280, maxHeight: 260, overflowY: "auto", background: "rgba(8,2,6,.94)", border: `1px solid ${STUCK_RED}`, color: "#ffe9ec", fontSize: 11.5, lineHeight: 1.3, whiteSpace: "normal" }}>
          {list.map((c) => {
            const st = c.stuck!;
            const back = hhmm(st.until);
            return (
              <span key={c.id} data-stuck-chat={c.code || c.id} className="flex flex-col gap-0.5">
                <b style={{ color: "#fff" }}>{`${c.emoji || "💬"} ${(c.code || c.name).toUpperCase()}`} <span style={{ color: STUCK_RED }}>· {stuckWords(st)}</span>{hhmm(st.since) ? <span style={{ opacity: 0.7, fontWeight: 400 }}> · since {hhmm(st.since)}</span> : null}</b>
                {priv || !st.why ? null : <span data-stuck-why="" style={{ opacity: 0.85 }}>{cut(st.why, 140)}</span>}
                {st.fix ? <span data-stuck-fix=""><b style={{ color: "#7dffb0" }}>Fix:</b> {cut(priv ? st.fix.replace(/[A-Z]:[\/]S+|work-[w-]+/g, "…") : st.fix, 160)}</span> : null}
                {back ? <span style={{ opacity: 0.7 }}>back to a warning at {back}</span> : null}
              </span>
            );
          })}
        </span>, document.body) : null}
    </span>
  );
}

/** `here`: how many of this coordinator's own chats work now; without it the line counts every chat. `tone`: the panel's line colour.
 *  `stuck`: this panel's chats that something stops (🚨 STUCK), drawn as a red mark after the counter. */
export function ChatRoom({ here, tone = "#35c8ff", stuck = [], priv = false }: { here?: number; tone?: string; stuck?: LaneChat[]; priv?: boolean }) {
  const helper = useLive((s) => s.helper.state);
  const working = useLive((s) => workingNow(s.lanes.feed));
  /* Chrome's own answer, read again after every failed read (connect.ts): blocked or not yet allowed is not "the Helper is off". */
  const reach = reachCase(useConnect((c) => c.access));
  const [slots, setSlots] = React.useState<number>(SLOTS_DEFAULT);
  const [can, setCan] = React.useState<Can>("checking");
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  /* Counts J's picks: an answer to a read that left before the newest pick is old and changes nothing. */
  const picks = React.useRef(0), saving = React.useRef(false);
  const [at, setAt] = React.useState<{ x: number; y: number } | null>(null);
  const pop = React.useRef<HTMLSpanElement>(null), count = React.useRef<HTMLButtonElement>(null);
  React.useEffect(() => {
    if (!at) return;
    const away = (e: PointerEvent) => { if (!pop.current?.contains(e.target as Node) && !count.current?.contains(e.target as Node)) setAt(null); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); setAt(null); count.current?.focus(); } };
    window.addEventListener("pointerdown", away, true); window.addEventListener("keydown", esc, true);
    return () => { window.removeEventListener("pointerdown", away, true); window.removeEventListener("keydown", esc, true); };
  }, [at]);

  React.useEffect(() => { const k = kept(); if (k) setSlots(k); }, []);

  const read = React.useCallback(async (signal?: AbortSignal): Promise<boolean> => {
    if (helper === "off") { setCan(reach === "off" ? "no-helper" : "no-reach"); return true; }
    if (helper === "checking") return true;
    const mine = picks.current, r = await call(signal ? { signal } : undefined);
    if (signal?.aborted) return false;
    /* The Helper answers /health but not /limits: an older Helper refuses the path with no CORS, so the read fails. */
    if (!r || r.chatSlots === null) { setCan("old-helper"); return false; }
    setCan("yes");
    if (!saving.current && mine === picks.current) { const n = clampSlots(r.chatSlots); setSlots(n); keep(n); }
    return true;
  }, [helper, reach]);

  React.useEffect(() => pollHelper(read, { every: READ_EVERY_MS }), [read]);

  const save = (n: number) => {
    const mine = ++picks.current;
    saving.current = true; setSlots(n); setAt(null); count.current?.focus();
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      const r = await call({ method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ chatSlots: n }) });
      if (mine !== picks.current) return;
      saving.current = false;
      if (r?.chatSlots != null) { setSlots(r.chatSlots); keep(r.chatSlots); } else void read();
    }, SAVE_AFTER_MS);
  };
  React.useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const editable = can === "yes";
  const why = can === "no-helper" ? NO_HELPER_WORDS : can === "no-reach" ? CHROME_WORDS : can === "old-helper" ? OLD_HELPER_WORDS : null;
  /* 🪶 SLIM, 🧹 ROOM STRIP, 🔢 NO SLIDER: one counter and nothing else; the numbers show only while J picks one. */
  const mine = working === null ? null : here ?? working;
  return (
    <section data-chat-room="" data-chat-slots={slots} data-chat-working={working ?? ""} data-chat-here={mine ?? ""} data-chat-room-can={can} aria-label="Chats at once"
      onClick={(e) => e.stopPropagation()}
      className="relative flex h-6 shrink-0 items-center gap-1.5 text-[11.5px]" style={{ color: "#d9f3ff" }}>
      <button type="button" ref={count} data-chat-room-count="" aria-haspopup="true" aria-expanded={!!at} aria-disabled={!editable} title={why ?? "Chats at once: press to change"}
        onClick={() => { if (!editable) return; const r = count.current!.getBoundingClientRect(); setAt((v) => (v ? null : { x: Math.max(8, Math.min(r.left, window.innerWidth - 150)), y: r.bottom + 4 })); }}
        aria-label={`${[workingWords(mine, slots), roomWords(working, slots), why].filter(Boolean).join(". ")}`}
        className="inline-flex h-6 shrink-0 items-center justify-center gap-1 rounded-md px-1.5 font-bold tabular-nums" style={{ minWidth: 54, color: "inherit", background: "rgba(6,20,32,.6)", border: "1px solid rgba(53,200,255,.35)", cursor: editable ? "pointer" : "default" }}>
        <Users aria-hidden className="size-3 shrink-0" style={{ color: tone }} />
        {mine === null ? slots : `${Math.min(mine, slots)} / ${slots}`}
      </button>
      <StuckMark chats={stuck} priv={priv} />
      {at ? createPortal(
        <span ref={pop} role="group" aria-label="Chats at once" data-chat-room-pick="" onClick={(e) => e.stopPropagation()}
          style={{ position: "fixed", zIndex: 95, left: at.x, top: at.y, display: "flex", gap: 3, padding: 4, borderRadius: 8, background: "rgba(6,20,32,.97)", border: `1px solid ${tone}` }}>
          {Array.from({ length: SLOTS_MAX - SLOTS_MIN + 1 }, (_, i) => SLOTS_MIN + i).map((n) => (
            <button key={n} type="button" data-chat-room-set={n} aria-pressed={n === slots} aria-label={`${n} chat${n === 1 ? "" : "s"} at once`} onClick={() => save(n)}
              style={{ width: 24, height: 24, borderRadius: 6, border: 0, cursor: "pointer", fontSize: 12, fontWeight: 800, color: n === slots ? "#06141f" : "#d9f3ff", background: n === slots ? tone : "rgba(255,255,255,.08)" }}>{n}</button>
          ))}
        </span>, document.body) : null}
    </section>
  );
}
