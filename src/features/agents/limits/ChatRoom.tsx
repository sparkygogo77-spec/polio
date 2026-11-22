"use client";
/**
 * 🎚️ CHATS (J, 22 Nov): the chat limit as a slider, worded as room to use; since his second note the same day ("the
 * slider should be in the coordinator panel per instead of wasting space above the rings") ONE LINE INSIDE EACH
 * COORDINATOR'S OWN PANEL, the slider beside the words:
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
    const r = await fetch(`${HELPER_ORIGIN}/limits`, { cache: "no-store", ...init });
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
  const mine = working === null ? null : here ?? working;
  const said = [here !== undefined && working !== null && here !== working ? `${working} chats work in all, ${mine} of them this coordinator's.` : "", "The limit is one number for every coordinator.", slots > APP_RUNS ? APP_WORDS : "", COST_WORDS].filter(Boolean).join(" · ");
  return (
    <section data-chat-room="" data-chat-slots={slots} data-chat-working={working ?? ""} data-chat-here={mine ?? ""} data-chat-room-can={can} aria-label="Chats at once" title={said}
      className="flex shrink-0 flex-nowrap items-center gap-x-2 px-2 py-1" style={{ fontSize: 10.5, lineHeight: 1.3, borderBottom: `1px solid ${tone}55`, background: "rgba(0,0,0,.35)", color: "#d9f3ff" }} onClick={(e) => e.stopPropagation()}>
      <Users aria-hidden className="size-3.5 shrink-0" style={{ color: tone }} />
      <span data-chat-room-words="" className="min-w-0 truncate font-semibold">{roomWords(working, slots)}</span>
      {why
        ? <span data-chat-room-why="" className="min-w-0 truncate opacity-90">{why}</span>
        : <span data-chat-room-working="" className="shrink-0 whitespace-nowrap opacity-80 tabular-nums">{workingWords(mine, slots)}{saving ? " · saving…" : ""}</span>}
      <label className="ml-auto flex min-w-[72px] flex-1 items-center gap-1.5" style={{ maxWidth: 170 }}>
        <span className="sr-only">Chats at once</span>
        <input type="range" data-chat-room-slider="" min={SLOTS_MIN} max={SLOTS_MAX} step={1} value={slots} disabled={!editable}
          aria-valuetext={`${slots} chats at once`}
          onChange={(e) => { const n = clampSlots(Number(e.target.value)); dragging.current = true; setSlots(n); save(n); }}
          className="h-1.5 min-w-0 flex-1 cursor-pointer disabled:cursor-default disabled:opacity-60" style={{ accentColor: tone }} />
        <span className="w-4 text-right font-bold tabular-nums">{slots}</span>
      </label>
      {slots > APP_RUNS ? <span data-chat-room-app="" className="sr-only">{APP_WORDS}</span> : null}
      <span data-chat-room-cost="" className="sr-only">{COST_WORDS}</span>
    </section>
  );
}
