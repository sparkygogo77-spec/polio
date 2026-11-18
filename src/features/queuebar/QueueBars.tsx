"use client";
/**
 * 📶 QBAR: A RAINBOW BAR PER WAITING CHANGE, BESIDE THE GREEN COORDINATOR BUTTON (J, 18 Nov 2026: "give me something
 * like this per task and put it next to the green coordinator button"; his picture, a rounded bar with a grey outline
 * and diagonal candy stripes in rainbow order: Pleo/handovers/open/qbar/j-rainbow-bar.png).
 *
 *   · "7 of 11" says how many of J's changes are still waiting, then one small bar per waiting change;
 *   · the stripes fill a bar from the left as its change moves on (sent → a chat took it → building → merging); the
 *     rest of the bar is plain;
 *   · the stripes slide only while its chat is working on it; still when no chat is on it, or it is held;
 *   · the chat's emoji sits on the bar; pressing a bar opens its card (what it is, how far, its edits, its chat).
 *
 * It never leaves the top: it stands with the key, and says "0 of 11" when nothing waits. The changes come from the
 * coordinator's marks-status.json through the Helper (`/lanes/marks`, 🌱 GROW); the chats from lanes.json.
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { Tooltip } from "@/core/ui/tooltip";
import { play } from "@/core/audio/engine";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { startLive, useLive } from "@/features/agents/feed";
import { pressCoordinator, useAgents } from "@/features/agents/store";
import { columnsOf } from "@/features/agents/manager";
import { ghostKey, lightGhost, loadPending, pressOf, readStatus, showGhosts, usePending } from "@/features/markup/pending";
import { RAINBOW, STAGES, chatOf, countWords, editsIn, stageOf, waitingOf, type StageChat, type StageGroup } from "./stage";

const READ_EVERY = 8_000;
/** Each bar: small, so several sit beside the key (J: "per task"). */
const BAR_W = 46, BAR_H = 12;

/* J's picture: the whole rainbow runs left to right under white candy stripes, so a full bar shows every colour and a
   part-full one shows how far along the rainbow it got. Only the white stripes slide. */
const PERIOD = 8;
const stripes = `repeating-linear-gradient(-45deg, transparent 0 ${PERIOD / 2}px, #fff ${PERIOD / 2}px ${PERIOD}px), linear-gradient(90deg, ${RAINBOW.map((c, i) => `${c} ${Math.round((i / RAINBOW.length) * 100)}% ${Math.round(((i + 1) / RAINBOW.length) * 100)}%`).join(", ")})`;
const STRIPES_CSS = `@keyframes qbar-slide { from { background-position: 0 0, 0 0; } to { background-position: ${(PERIOD * Math.SQRT2).toFixed(2)}px 0, 0 0; } }
[data-qbar-fill][data-moving="1"] { animation: qbar-slide 6s linear infinite; }
@media (prefers-reduced-motion: reduce) { [data-qbar-fill][data-moving="1"] { animation-duration: 24s; } }`;

function useChats(): StageChat[] {
  const feed = useLive((s) => s.lanes.feed);
  return React.useMemo(() => (feed?.coordinators ?? []).flatMap((c) => c.chats ?? []).map((x) => ({ id: x.id, code: x.code, state: x.state, steps: x.steps, budget: x.budget })), [feed]);
}

export function QueueBars() {
  const [here, setHere] = React.useState(false);
  React.useEffect(() => { loadPending(); startLive(); setHere(true); }, []);
  /* The coordinator's file, read now and every few seconds (PendingMarks reads it too only while it has ghosts). */
  React.useEffect(() => {
    if (!here) return;
    void readStatus(HELPER_ORIGIN);
    const t = setInterval(() => void readStatus(HELPER_ORIGIN), READ_EVERY);
    return () => clearInterval(t);
  }, [here]);
  const status = usePending((s) => s.status);
  const said = usePending((s) => s.said);
  const chats = useChats();
  const [open, setOpen] = React.useState<{ id: string; x: number; y: number } | null>(null);
  /* For the check and a look in the console: what the bars were drawn from. */
  if (typeof window !== "undefined") (window as unknown as { __qbar?: unknown }).__qbar = { chats, groups: status?.groups ?? [] };
  if (!here) return null;
  const groups = (status?.groups ?? []) as StageGroup[];
  const count = countWords(groups);
  const waiting = waitingOf(groups);
  const card = open ? groups.find((g) => g.id === open.id) ?? null : null;
  return (
    <span data-qbar="" data-qbar-waiting={count.waiting} data-qbar-all={count.all} className="ml-1 inline-flex shrink-0 items-center gap-1.5">
      <style>{STRIPES_CSS}</style>
      <Tooltip content={status ? `${count.waiting} of your ${count.all} changes are still waiting to go live.` : said || "Reading your changes from the Helper…"}>
        <span data-qbar-count="" className="num flex items-baseline gap-1 text-[12px] font-semibold leading-none tabular-nums text-fg" aria-label={`${count.waiting} of ${count.all} changes waiting`}>
          <span style={{ color: count.waiting ? "#ffd60a" : "#5dff9a" }}>{status ? count.waiting : "…"}</span>
          <span className="text-fg-muted">of {status ? count.all : "…"}</span>
        </span>
      </Tooltip>
      {waiting.map((g) => {
        const st = stageOf(g, chatOf(g, chats));
        return (
          <Tooltip key={g.id} content={`${g.title} · ${st.words}`}>
            <button type="button" data-qbar-bar={g.id} data-stage={st.stage} data-moving={st.moving ? "1" : "0"} aria-label={`${g.chat ? `${g.chat.code}: ` : ""}${g.title}. ${st.words}. Press for its card.`}
              aria-expanded={open?.id === g.id}
              onClick={(e) => { play("select"); const r = e.currentTarget.getBoundingClientRect(); setOpen((o) => (o?.id === g.id ? null : { id: g.id, x: r.left, y: r.bottom + 6 })); }}
              className="tactile relative flex shrink-0 items-center gap-1 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-accent">
              <span aria-hidden className="text-[11px] leading-none" style={{ filter: st.moving ? undefined : "grayscale(0.6)" }}>{g.chat?.emoji || "·"}</span>
              <span aria-hidden className="relative block overflow-hidden rounded-full" style={{ width: BAR_W, height: BAR_H, background: "#f4f4f6", boxShadow: "inset 0 0 0 1.5px #9a9aa3" }}>
                <span data-qbar-fill="" data-moving={st.moving ? "1" : "0"} className="absolute inset-y-0 left-0 block"
                  style={{ width: `${Math.round(st.fill * 100)}%`, backgroundImage: stripes, backgroundSize: `auto, ${BAR_W}px 100%`, filter: st.moving ? undefined : st.held ? "saturate(0.35)" : "saturate(0.55)", borderRight: st.fill < 1 ? "1px solid #9a9aa3" : undefined }} />
                <span className="absolute inset-0 rounded-full" style={{ boxShadow: "inset 0 0 0 1.5px #9a9aa3" }} />
              </span>
            </button>
          </Tooltip>
        );
      })}
      {card && open ? createPortal(<Card g={card} chats={chats} at={open} onClose={() => setOpen(null)} />, document.body) : null}
    </span>
  );
}

/** The card a bar opens: what the change is, how far it got, its edits, and its chat. */
function Card({ g, chats, at, onClose }: { g: StageGroup; chats: StageChat[]; at: { x: number; y: number }; onClose: () => void }) {
  const chat = chatOf(g, chats);
  const st = stageOf(g, chat);
  const ghosts = usePending((s) => s.ghosts);
  const groups = usePending((s) => s.status?.groups ?? []);
  const feed = useLive((s) => s.lanes.feed);
  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const away = (e: PointerEvent) => { if (ref.current && !ref.current.contains(e.target as Node) && !(e.target as Element)?.closest?.("[data-qbar-bar]")) onClose(); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("pointerdown", away); window.addEventListener("keydown", esc);
    return () => { window.removeEventListener("pointerdown", away); window.removeEventListener("keydown", esc); };
  }, [onClose]);
  /* Its edits drawn in this browser, as ghosts on the board. */
  const mine = ghosts.filter((x) => !x.cleared && (g.edits ?? []).some((e) => e.press === pressOf(x, groups) && (!(Array.isArray(e.n) ? e.n : [e.n]).length || (Array.isArray(e.n) ? e.n : [e.n]).includes(x.n))));
  const n = editsIn(g), sends = (g.edits ?? []).length;
  const openChat = () => {
    play("confirm");
    const cols = columnsOf(feed);
    const id = g.chat?.id ?? chat?.id ?? "";
    const col = cols.find((c) => c.panes.some((p) => p.id === id) || c.foot.some((p) => p.id === id) || c.coord?.id === id) ?? cols[0];
    if (col && !(useAgents.getState().open && useAgents.getState().left === col.id)) pressCoordinator(col.id);
    if (id) useAgents.setState({ tab: "chats", lit: { id, at: Date.now() } });
    onClose();
  };
  const seeEdits = () => { play("select"); showGhosts(true); if (mine[0]) lightGhost(ghostKey(mine[0])); onClose(); };
  const left = Math.max(8, Math.min(at.x, (typeof window === "undefined" ? 1440 : window.innerWidth) - 340));
  return (
    <div ref={ref} data-qbar-card={g.id} role="dialog" aria-label={g.title} className="fixed z-[80] w-[330px] rounded-lg border border-border bg-panel p-3 text-small text-fg shadow-xl" style={{ left, top: at.y }}>
      <div className="mb-1 flex items-start gap-2">
        <span className="font-semibold">{g.chat ? `${g.chat.emoji ?? ""} ${g.chat.code}` : "No chat yet"} · {STAGES[st.stage]}</span>
        <button type="button" aria-label="Close" onClick={onClose} className="tactile ml-auto rounded p-0.5 text-fg-muted hover:text-fg"><X className="size-3.5" /></button>
      </div>
      <div className="mb-2 leading-snug">{g.title}</div>
      <div className="flex gap-1">{[1, 2, 3, 4].map((i) => <div key={i} className="h-1.5 flex-1 rounded-sm" style={{ background: i <= st.stage ? RAINBOW[(i * 2 - 1) % RAINBOW.length] : "#2a2f3d" }} />)}</div>
      <div className="mt-0.5 flex justify-between text-[10px] text-fg-muted"><span>took it</span><span>building</span><span>merging</span><span>live</span></div>
      <div className="mt-2 flex justify-between text-fg-muted"><span>Your edits</span><span>{n} in {sends} send{sends === 1 ? "" : "s"}</span></div>
      <div className="flex justify-between gap-3 text-fg-muted"><span>Now</span><span className="text-right">{st.words}</span></div>
      <div className="mt-2.5 flex gap-1.5">
        <button type="button" data-qbar-edits="" onClick={seeEdits} disabled={!mine.length} className="tactile rounded-md border border-border bg-panel px-2 py-1 hover:border-border-strong disabled:opacity-50" title={mine.length ? "Show them on the board" : "Drawn in another browser: not on this board"}>See my edits</button>
        {g.chat ? <button type="button" data-qbar-chat="" onClick={openChat} className="tactile rounded-md border border-border bg-panel px-2 py-1 hover:border-border-strong">Open {g.chat.code}&apos;s chat</button> : null}
      </div>
    </div>
  );
}
