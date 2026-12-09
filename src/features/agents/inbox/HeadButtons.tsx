"use client";
/**
 * 🗂️ HEADER (J, 23 Nov 2026, note 1 on his picture: "remove these boxes/section and move the question and guides as a
 * single button into the above C25 coordinator with pictures as well … then in the C25 panel of this coordinator
 * every folder that is there should be clickable and directly in my space to the right").
 *
 * In the docked C-number head: the Files folder (📁 CPFILES: it opens in the panel itself, not here), then
 * Questions & guides (the open-question count as a badge) and Pictures (its count). Each press opens one view in the
 * space right of the panel, the board's own box, where picture rounds open too: its title on top, × and Escape close
 * it and the board comes back. One view at a time.
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { RotateCcw, X } from "lucide-react";
import { FilesIcon, ICON_COLOUR, PicturesIcon, QuestionsIcon } from "../icons";
import { toggleFiles, useFiles } from "../coordpanel/files/store";
import { plainRefusal, rehashOf, rehashWords } from "./rehash";
import { STATE_COLOUR, type LaneChat, type LanesFeed } from "../lanes";
import { InboxPage, InboxTabs, QG_TABS } from "./InboxShelf";
import { picturesOf, questionsWaiting } from "./inbox";
import { closeInbox, pressShelf, useInbox } from "./store";
import { LibraryIcon, LibraryView } from "@/features/modlib/LibraryView";
import { SkillTreeButton } from "../skilltree/SkillTreeButton";

const INK = "#f6f1ff", SOFT = "#d9d0ee", DIM = "#a9b6c8";
const SANS = "Inter, system-ui, sans-serif";
const mono = "ui-monospace, 'JetBrains Mono', Menlo, Consolas, monospace";

/* 🎨 ICONS (J, 28 Nov 01:23 and 01:33): no folder behind them; each button is its coloured icon, its count beside it. */
const keyStyle = (on: boolean, tone: string): React.CSSProperties => ({ position: "relative", display: "inline-flex", alignItems: "center", gap: 3, height: 24, padding: "0 2px", border: 0, borderRadius: 6, background: "transparent", color: INK, cursor: "pointer", outline: on ? `2px solid ${tone}` : undefined, outlineOffset: 1 });
const Count = ({ n, colour, kind }: { n: number; colour: string; kind: string }) => <b data-head-count={kind} style={{ fontSize: 11.5, fontWeight: 900, lineHeight: 1, color: colour, fontFamily: SANS, textShadow: "0 1px 2px #000" }}>{n > 99 ? "99+" : n}</b>;

/** The head's folders and its two inbox buttons. `chats` are this coordinator's chats; `areas` their builds. */
export function HeadButtons({ areas, feed, tone, now = Date.now(), send }: { areas: { area: string; count: number }[]; feed: LanesFeed | null; tone: string; now?: number; send?: (body: Record<string, unknown>) => Promise<string> }) {
  const { inbox, open } = useInbox();
  const files = useFiles((s) => s.open);
  /* 🧩 SETPICK 2: the open picture rounds count with the written questions. */
  /* 🔠 QBOARD (J, 1 Dec): ? is the written questions only; the rounds (pictures, models) are behind the cube. */
  const asks = questionsWaiting(feed);
  const pics = React.useMemo(() => picturesOf(feed, inbox).length, [feed, inbox]);
  const qgOn = !!open && QG_TABS.includes(open);
  return (
    <span data-manager-builds={areas.length} data-head-buttons="" className="inline-flex shrink-0 flex-wrap items-center" style={{ gap: 5 }}>
      {/* 📁 CPFILES (J's note, 27 Nov 21:29): one blue folder, the C-Panel's files (every project, folders only until one
          opens), shown in the panel itself; the old folders that listed a build's chats are gone. */}
      <button type="button" data-icon-host="" data-head-files="" data-manager-builds={areas.length} aria-pressed={files} aria-label="Files: your projects and models, in this panel" title="Files: your projects and models (Lanterns first)" style={keyStyle(files, tone)} onClick={toggleFiles}>
        <FilesIcon size={22} />
      </button>
      <button type="button" data-icon-host="" data-head-open="questions" data-count={asks} aria-pressed={qgOn} aria-label={`Questions and guides: ${asks} questions wait on you, ${inbox.guides.length} guides`} title={`Questions & guides: ${asks} wait on you · ${inbox.guides.length} guides`} style={keyStyle(qgOn, tone)} onClick={() => (qgOn ? closeInbox() : pressShelf("questions"))}>
        <QuestionsIcon size={22} />
        {asks ? <Count n={asks} colour={ICON_COLOUR.questions} kind="questions" /> : null}
      </button>
      <button type="button" data-icon-host="" data-head-open="pictures" data-count={pics} aria-pressed={open === "pictures"} aria-label={`Pictures: ${pics}`} title={`Pictures each chat sent: ${pics}`} style={keyStyle(open === "pictures", tone)} onClick={() => pressShelf("pictures")}>
        <PicturesIcon size={22} />
        {pics ? <Count n={pics} colour={ICON_COLOUR.pictures} kind="pictures" /> : null}
      </button>
      {/* 🗂 MODLIB (J, 28 Nov): the model folders laid out, searchable and sorted, with the project's repo, in the space right of the panel. */}
      <button type="button" data-icon-host="" data-head-open="library" aria-pressed={open === "library"} aria-label="Library: your model folders, searchable, with each project's repo" title="Library: model folders, search, old takes, the mod's repo" style={keyStyle(open === "library", tone)} onClick={() => pressShelf("library")}>
        <LibraryIcon size={22} />
      </button>
      {/* 🌳 SKILLTREE: the kits as a skill tree, on the right workspace. */}
      <SkillTreeButton feed={feed} tone={tone} />
      {send ? <RehashButton feed={feed} now={now} tone={tone} send={send} /> : null}
    </span>
  );
}

/**
 * Step 5 (J, 23 Nov): a pill, not a folder. Its count is the questions open over a day. A press asks first, with the
 * estimate; Queue writes one `rehash` press for the coordinator to run on J's next message.
 */
function RehashButton({ feed, now, tone, send }: { feed: LanesFeed | null; now: number; tone: string; send: (body: Record<string, unknown>) => Promise<string> }) {
  const r = React.useMemo(() => rehashOf(feed, now), [feed, now]);
  const [asking, setAsking] = React.useState(false);
  const [said, setSaid] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  /* 🎯 BOARDIN (J, 27 Nov: "the box is also stuck within the coordinator pane"): the box floats on the page, under the pill, never clipped by the pane. */
  const pillRef = React.useRef<HTMLButtonElement>(null);
  const [at, setAt] = React.useState<{ top: number; left: number } | null>(null);
  const showing = asking || !!said;
  React.useLayoutEffect(() => {
    if (!showing) return;
    const place = () => {
      const b = pillRef.current?.getBoundingClientRect();
      if (!b) return;
      const w = 250, vw = window.innerWidth;
      setAt({ top: Math.round(b.bottom + 6), left: Math.round(Math.max(8, Math.min(b.left, vw - w - 8))) });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => { window.removeEventListener("resize", place); window.removeEventListener("scroll", place, true); };
  }, [showing]);
  React.useEffect(() => {
    if (!asking) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); setAsking(false); } };
    window.addEventListener("keydown", esc, true);
    return () => window.removeEventListener("keydown", esc, true);
  }, [asking]);
  const queue = async () => {
    setBusy(true);
    const says = await send({ kind: "rehash", target: "old-questions", questions: r.questions, chats: r.chats, estTokens: r.estTokens });
    setBusy(false); setAsking(false);
    setSaid(says ? `Not queued. ${plainRefusal(says)}` : "Queued: the coordinator rehashes them on your next message.");
    setTimeout(() => setSaid(""), 6000);
  };
  const pill: React.CSSProperties = { display: "inline-flex", alignItems: "center", gap: 5, height: 22, padding: "0 9px", borderRadius: 999, fontSize: 11, fontWeight: 800, fontFamily: SANS, color: asking ? "#04121c" : INK, background: asking ? tone : "rgba(255,255,255,.1)", border: `1px solid ${asking ? tone : "rgba(255,255,255,.35)"}`, opacity: r.questions ? 1 : 0.55 };
  return (
    <span className="relative inline-flex">
      <button ref={pillRef} type="button" data-head-rehash={r.questions} aria-expanded={asking} disabled={!r.questions} title={r.questions ? `Rehash: ${r.questions} questions open over a day` : "Rehash: no question has waited over a day"} style={pill} onClick={() => setAsking((a) => !a)}>
        <RotateCcw style={{ width: 12, height: 12 }} />Rehash<b data-head-rehash-count="" style={{ color: asking ? "#04121c" : r.questions ? STATE_COLOUR.need : SOFT }}>{r.questions}</b>
      </button>
      {asking && at ? createPortal(
        <span data-head-rehash-confirm="" role="alertdialog" aria-label="Queue a rehash" className="fixed z-[200] flex flex-col gap-2 rounded-xl" style={{ top: at.top, left: at.left, width: 250, padding: "9px 11px", background: "rgba(10,6,20,.97)", border: `1px solid ${tone}`, fontSize: 12, lineHeight: 1.4, color: INK, fontFamily: SANS, boxShadow: "0 8px 24px rgba(0,0,0,.5)" }}>
          <span data-head-rehash-words="">{rehashWords(r)}</span>
          <span className="flex gap-1.5">
            <button type="button" data-head-rehash-queue="" disabled={busy} onClick={() => void queue()} className="rounded-md font-black" style={{ height: 24, padding: "0 12px", color: "#04121c", background: "#fff", opacity: busy ? 0.6 : 1 }}>Queue</button>
            <button type="button" data-head-rehash-cancel="" onClick={() => setAsking(false)} className="rounded-md font-bold" style={{ height: 24, padding: "0 10px", color: INK, background: "rgba(255,255,255,.14)" }}>Cancel</button>
          </span>
        </span>, document.body,
      ) : null}
      {said && at ? createPortal(<span data-head-rehash-said="" role="status" className="fixed z-[200] rounded-lg" style={{ top: at.top, left: at.left, width: 250, padding: "6px 9px", fontSize: 11.5, background: "rgba(10,6,20,.97)", border: "1px solid rgba(255,255,255,.3)", color: /^Not/.test(said) ? "#ffc9c9" : "#b8f5c8", fontFamily: SANS }}>{said}</span>, document.body) : null}
    </span>
  );
}

/** The view open in the space right of the panel, or nothing. `chats` are this coordinator's, for its folders. */
/** An open picture round, as the head's Pictures view lists it: `at` is its place among the slides the swap view steps through. */
export interface RoundLine { id: string; title: string; who: string; count: number; at: number }

export function RightSpace({ feed, chats, base, now, tone, onAnswered, rounds = [], onRound, onOpen }: { feed: LanesFeed | null; chats: LaneChat[]; base: string; now: number; tone: string; onAnswered: () => void; rounds?: RoundLine[]; onRound?: (at: number) => void; /** 💬 QHUB7: open any slide by id (a round shown as its question too); true when it opened. */ onOpen?: (id: string) => boolean }) {
  const { open } = useInbox();
  const shown = !!open;
  React.useEffect(() => {
    if (!shown) return;
    /* Captured, so the board's own Escape (step out of a pick) does not also run. */
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape" && !(e.target as HTMLElement)?.closest?.("input,textarea")) { e.preventDefault(); e.stopImmediatePropagation(); closeInbox(); } };
    window.addEventListener("keydown", esc, true);
    return () => window.removeEventListener("keydown", esc, true);
  }, [shown]);
  if (!shown) return null;
  const title = open === "pictures" ? "Pictures" : open === "library" ? "Library" : "Questions & guides";
  return (
    <Stage>
      <section data-right-space={open ?? ""} aria-label={title} className="flex h-full flex-col" style={{ background: "rgba(10,6,20,.94)", color: INK, fontFamily: mono, borderLeft: `2px solid ${tone}` }}>
        <header className="flex shrink-0 items-center gap-2" style={{ padding: "10px 12px", borderBottom: `1px solid ${tone}55` }}>
          <b data-right-space-title="" className="min-w-0 flex-1 truncate" style={{ fontSize: 15, color: "#fff" }}>{title}</b>
          <button type="button" data-right-space-close="" aria-label="Close (Esc)" title="Close (Esc): the board comes back" onClick={closeInbox}
            className="inline-flex items-center justify-center rounded-md" style={{ width: 30, height: 28, color: INK, background: "rgba(255,255,255,.12)", border: "1px solid rgba(255,255,255,.3)" }}><X style={{ width: 16, height: 16 }} /></button>
        </header>
        {open && open !== "pictures" && open !== "library" ? <div className="shrink-0" style={{ padding: "8px 8px 0" }}><InboxTabs feed={feed} tone={tone} /></div> : null}
        {/* Part 3 (J: on Rounds, "if this one has anything the other doesn't combine them in the other's place"): the old
            Rounds button opened a round's swap view (Choose, Tweak); each open round is one line here that does that. */}
        {open === "pictures" && rounds.length && onRound ? (
          <section data-pictures-rounds={rounds.length} className="flex shrink-0 flex-col gap-1" style={{ padding: "8px 8px 0" }}>
            <h4 className="m-0 font-bold" style={{ fontSize: 11.5, letterSpacing: ".04em", color: tone, textTransform: "uppercase" }}>Rounds to choose from · {rounds.length}</h4>
            {rounds.map((r) => (
              <button key={r.id} type="button" data-pictures-round={r.id} onClick={() => { closeInbox(); onRound(r.at); }} title="Open it: swap the options, Choose or Tweak"
                className="flex items-center gap-2 rounded-lg text-left" style={{ padding: "6px 9px", fontSize: 12.5, color: INK, background: "rgba(255,255,255,.07)", border: "1px solid rgba(255,255,255,.18)" }}>
                <b className="min-w-0 flex-1 truncate" style={{ color: "#fff" }}>{r.title}</b>
                <span style={{ fontSize: 11, color: DIM }}>{r.who ? `${r.who} · ` : ""}{r.count} pictures ▸</span>
              </button>
            ))}
          </section>
        ) : null}
        {open === "library" ? <LibraryView /> : null}
        <InboxPage feed={feed} base={base} now={now} onAnswered={onAnswered} onRound={onRound || onOpen ? (id) => { const r = rounds.find((x) => x.id === id); if (r && onRound) { closeInbox(); onRound(r.at); } else if (onOpen?.(id)) closeInbox(); } : undefined} />
      </section>
    </Stage>
  );
}

/**
 * The board's own box, on the nebula right of the panel, as picture rounds use: it follows the board as the panel is
 * sized or the window changes, and the board steps out of sight while a view is open.
 */
export function Stage({ children }: { children: React.ReactNode }) {
  const [at, setAt] = React.useState<{ left: number; top: number; width: number; height: number } | null>(null);
  React.useEffect(() => {
    const board = document.querySelector<HTMLElement>("[data-studio-scroll]");
    const panel = document.querySelector<HTMLElement>("[data-agents-left]");
    const fit = () => {
      if (board) { const b = board.getBoundingClientRect(); setAt({ left: Math.round(b.left), top: Math.round(b.top), width: Math.round(b.width), height: Math.round(b.height) }); return; }
      /* No board on this page: the room right of the panel. */
      const p = panel?.getBoundingClientRect();
      const left = Math.round(p ? p.right + 8 : window.innerWidth / 2);
      setAt({ left, top: Math.round(p?.top ?? 0), width: Math.max(320, window.innerWidth - left - 8), height: Math.round(p?.height ?? window.innerHeight) });
    };
    fit();
    const ro = new ResizeObserver(fit);
    if (board) ro.observe(board);
    if (panel) ro.observe(panel);
    window.addEventListener("resize", fit);
    const veil = document.createElement("style");
    veil.setAttribute("data-right-space-veil", "");
    veil.textContent = "[data-studio-scroll]{visibility:hidden!important}";
    document.head.append(veil);
    return () => { ro.disconnect(); window.removeEventListener("resize", fit); veil.remove(); };
  }, []);
  if (!at) return null;
  return createPortal(<div data-right-space-stage="" className="fixed z-[47] overflow-hidden" style={at}>{children}</div>, document.body);
}
