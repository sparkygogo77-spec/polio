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
 *   · the two small notes (the app runs 5 at once; more chats is faster, not cheaper) are on the line's hover and
 *     read out, not drawn: the line stays one line.
 */
import * as React from "react";
import { helperFetch } from "@/features/agents/connect/relay";
import { PairFirst } from "@/features/agents/connect/PairFirst";
import { Users } from "lucide-react";
import { HELPER_ORIGIN } from "../context";
import { useLive } from "../feed";
import { reachCase, useConnect } from "../panel/connect";
import { APP_RUNS, APP_WORDS, CHROME_WORDS, COST_WORDS, NO_HELPER_WORDS, OLD_HELPER_WORDS, SLOTS_DEFAULT, SLOTS_MAX, SLOTS_MIN, clampSlots, roomWords, workingNow, workingWords } from "./room";

const KEEP_KEY = "polio.chatSlots";
const SAVE_AFTER_MS = 350;
const READ_EVERY_MS = 30_000;

type Can = "checking" | "yes" | "no-helper" | "no-reach" | "old-helper";

const kept = () => { try { const n = Number(localStorage.getItem(KEEP_KEY)); return Number.isInteger(n) && n >= SLOTS_MIN ? n : null; } catch { return null; } };
const keep = (n: number) => { try { localStorage.setItem(KEEP_KEY, String(n)); } catch { /* private window */ } };

async function call(init?: RequestInit): Promise<{ status: number; chatSlots: number | null } | null> {
  try {
    const r = await helperFetch(`${HELPER_ORIGIN}/limits`, { cache: "no-store", ...init });
    const b = (await r.json().catch(() => null)) as { ok?: boolean; chatSlots?: unknown } | null;
    return { status: r.status, chatSlots: r.ok && typeof b?.chatSlots === "number" ? b.chatSlots : null };
  } catch { return null; }
}

/** `here`: how many of this coordinator's own chats work now; without it the line counts every chat. `tone`: the panel's line colour. */
export function ChatRoom({ here, tone = "#35c8ff" }: { here?: number; tone?: string }) {
  const helper = useLive((s) => s.helper.state);
  const working = useLive((s) => workingNow(s.lanes.feed));
  /* Chrome's own answer, read again after every failed read (connect.ts): blocked or not yet allowed is not "the Helper is off". */
  const reach = reachCase(useConnect((c) => c.access));
  const [slots, setSlots] = React.useState<number>(SLOTS_DEFAULT);
  const [can, setCan] = React.useState<Can>("checking");
  const [saving, setSaving] = React.useState(false);
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const dragging = React.useRef(false);

  React.useEffect(() => { const k = kept(); if (k) setSlots(k); }, []);

  const read = React.useCallback(async () => {
    if (helper === "off") { setCan(reach === "off" ? "no-helper" : "no-reach"); return; }
    if (helper === "checking") return;
    const r = await call();
    /* The Helper answers /health but not /limits: an older Helper refuses the path with no CORS, so the read fails. */
    if (!r || r.chatSlots === null) { setCan("old-helper"); return; }
    setCan("yes");
    if (!dragging.current) { setSlots(r.chatSlots); keep(r.chatSlots); }
  }, [helper, reach]);

  React.useEffect(() => {
    void read();
    const t = setInterval(() => void read(), READ_EVERY_MS);
    return () => clearInterval(t);
  }, [read]);

  const save = (n: number) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      setSaving(true);
      const r = await call({ method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ chatSlots: n }) });
      setSaving(false);
      dragging.current = false;
      if (r?.chatSlots != null) { setSlots(r.chatSlots); keep(r.chatSlots); } else void read();
    }, SAVE_AFTER_MS);
  };
  React.useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const editable = can === "yes";
  const why = can === "no-helper" ? NO_HELPER_WORDS : can === "no-reach" ? CHROME_WORDS : can === "old-helper" ? OLD_HELPER_WORDS : null;
  /* 🪶 SLIM (J, 22 Nov: "the slider chat should be very small and maybe just a number counter with a small slider"):
     one row, the counter and a short slider. The words (room left, why it is read-only, the app's 5 at once, the
     cost) open under the counter on a hover or a press; they stay in the page either way. */
  const mine = working === null ? null : here ?? working;
  const [over, setOver] = React.useState(false);
  const [pinned, setPinned] = React.useState(false);
  /* 🔐 PAIRLOCK: a refused move keeps the words open, with the pair line in them. */
  const refused = useConnect((c) => c.refused);
  const open = over || pinned || refused;
  return (
    <section data-chat-room="" data-chat-slots={slots} data-chat-working={working ?? ""} data-chat-here={mine ?? ""} data-chat-room-can={can} data-chat-room-open={open ? "1" : "0"} aria-label="Chats at once"
      onClick={(e) => e.stopPropagation()} onMouseEnter={() => setOver(true)} onMouseLeave={() => setOver(false)}
      className="relative flex h-6 shrink-0 items-center gap-1.5 text-[11.5px]" style={{ color: "#d9f3ff" }}>
      <button type="button" data-chat-room-count="" aria-expanded={open} aria-label={`${[workingWords(mine, slots), roomWords(working, slots), why].filter(Boolean).join(". ")}`}
        onClick={() => setPinned((p) => !p)}
        className="inline-flex h-6 shrink-0 items-center gap-1 rounded-md px-1.5 font-bold tabular-nums" style={{ background: "rgba(6,20,32,.6)", border: "1px solid rgba(53,200,255,.35)", opacity: editable ? 1 : 0.6 }}>
        <Users aria-hidden className="size-3 shrink-0" style={{ color: tone }} />
        {mine === null ? slots : `${Math.min(mine, slots)} / ${slots}`}
      </button>
      <label className="flex items-center">
        <span className="sr-only">Chats at once</span>
        <input type="range" data-chat-room-slider="" min={SLOTS_MIN} max={SLOTS_MAX} step={1} value={slots} disabled={!editable}
          aria-valuetext={`${slots} chats at once`}
          onChange={(e) => { const n = clampSlots(Number(e.target.value)); dragging.current = true; setSlots(n); save(n); }}
          className="h-1.5 cursor-pointer disabled:cursor-default disabled:opacity-50" style={{ width: 90, accentColor: tone }} />
      </label>
      <div data-chat-room-more="" hidden={!open} className="absolute right-0 top-full z-40 w-64 flex-col gap-1 rounded-md px-2.5 py-2 text-[11.5px]" style={{ display: open ? "flex" : "none", background: "rgba(6,16,28,.96)", border: "1px solid rgba(53,200,255,.35)", boxShadow: "0 8px 24px rgba(0,0,0,.5)" }}>
        <span data-chat-room-words="" className="font-semibold">{roomWords(working, slots)}</span>
        <span data-chat-room-working="" className="opacity-80 tabular-nums">{workingWords(working, slots)}{saving ? " · saving…" : ""}</span>
        {why ? <span data-chat-room-why="" className="opacity-90">{why}</span> : null}
        {slots > APP_RUNS ? <span data-chat-room-app="" className="text-[10.5px] opacity-70">{APP_WORDS}</span> : null}
        <PairFirst where="chat-room" />
        <span data-chat-room-cost="" className="text-[10.5px] opacity-60">{COST_WORDS}</span>
      </div>
    </section>
  );
}
