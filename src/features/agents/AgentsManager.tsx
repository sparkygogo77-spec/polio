"use client";
/**
 * THE AGENTS MANAGER (J's drawing, 2026-11-10/11): the whole screen for the
 * chats, a toggle from the Agents dock. On the Builder's nebula: tall framed
 * columns side by side, one per coordinator, in J's design blocks (the Finish
 * timeline's molten boxes, `core/ui/molten`), each with a thick outside ring
 * in its coordinator's colour; and the orb system beside them, in its own
 * corner at the right, each ring in its coordinator's colour.
 *
 *   · a column: a head band (C-number big, badge and name, what the column
 *     costs the PC, the question count as a plain red disc, a red button per
 *     question of the coordinator's own, the cube, its age, its turn out of
 *     5), chats stacked as compact panes, a foot of finished chats by age;
 *   · a pane: one head row (name, state dot, memory pill, kind icons, CPU and
 *     running time, a red button per question, the cube, age, turns, the
 *     model chip), two lines of words, the say-something bar. Hovering the
 *     pill or an icon shows each kind's share. A parked or done chat is one
 *     line until opened;
 *   · a question opens over its coordinator's column, whole, every Choose
 *     showing; only a decision with pictures takes the full width, as slides
 *     stepped up and down;
 *   · one press archives a chat (with Undo; never deleted), and the model
 *     chip asks the coordinator for another model.
 *
 * Hovering a column lights its ring and the other way round; hovering an orb
 * shows that chat in its column, a press pins it.
 *
 * Everything shown here was read from the helper on J's PC and stays on this
 * page: nothing is written into the site, an export or a request other than
 * the presses themselves, which go to the helper (tests/agents-manager.mjs).
 * The rules, with sizes: Pleo/handovers/open/columns-rules.md.
 */
import { useLiveTalk } from "./livework/talk";
import { useClock } from "@/core/lib/useClock";
import * as React from "react";
import { createPortal } from "react-dom";
import { AppWindow, Archive, ChevronDown, ChevronUp, ChevronsDownUp, ChevronsUpDown, Circle, CornerDownLeft, Crosshair, EyeOff, Globe, Hexagon, Images, MessageSquarePlus, Package, PanelLeft, Pencil, PictureInPicture2, Plus, Reply, SquareTerminal, StickyNote, Type, Undo2, X } from "lucide-react";
import { cn } from "@/core/lib/cn";
import { moltenClass, moltenKeyClass, moltenSeed, type MoltenKind } from "@/core/ui/molten";
import { openMarkup, useMarkup, withIterations } from "@/features/markup/store";
import { LineMarkKeys } from "@/features/markup/LineMark";
import { EditsButton, NotePrompt } from "@/features/markup/NotePrompt";
import { GraphsKey } from "./graphs/GraphsPage";
import { DriveKeys, DriveWatch } from "./drive/Drive";
import { inkOf, skillsOf } from "./panel/skills";
import { usePartLook } from "./panel/partLook";
import { LookedB } from "./panel/LookedB";
import { clearKept, pressOf, refusedRename, sentWords, useKept, withoutRenames } from "@/features/markup/kept";
import { keepSent } from "@/features/markup/pending";
import { toPage } from "@/features/markup/register";
import { HELPER_ORIGIN } from "./context";
import { usePanePictures } from "./panel/panePictures";
import { toggleFloat, useFloat } from "./FloatPanel";
import { ANSWER_URL, ASK_URL, PageFrame } from "./Decisions";
import { HeadButtons, RightSpace } from "./inbox/HeadButtons";
import { UsageAllKey, UsageStrip } from "../usage/UsageStrip";
import { deleteQuestion, keepHiddenOnly, useDismissed } from "./inbox/dismiss";
import { DeleteQuestion } from "./inbox/DeleteQuestion";
import { EmojiDrop } from "./coordpanel/EmojiDrop";
import { LanesBoard } from "./LanesBoard";
import { ExtColumns, ExtDock } from "../ext/ExtSlot";
import { paneShown, useRingView } from "./ringView";
import { OpenInSandbox } from "@/features/hub/sandui/OpenInSandbox";
import { roundMaker, RoundGrid, RoundSwap, SafePicture, SwapButton, hasTakes, hoverTake, openAllTakes, openTake, optionsOf, pickPicture, publishTakes, rateKey, slideKind, type OnAnswer } from "./RoundSwap";
import { bareLabel, tally } from "@/features/rounds/rateRules";
import type { AllAsk } from "./panel/PaneQuestionAll";
import { heldKind } from "@/features/models/held/fit";
import { bigOnOpen, withWordQuestions, useShownOption, useWantOption, wantOption } from "./shownOption";
import { QuestionInChat } from "./coordpanel/QuestionInChat";
import { SandboxWork } from "./taskline/SandboxWork";
import { TaskLine } from "./taskline/TaskLine";
import { HeadControlsKey, HeadTasks, HeadTasksKey, PanePeek, useHeadControls } from "./replies/HeadTasks";
import { SmallQuestions } from "./replies/SmallQuestions";
import { wantSmallAsk } from "./replies/SmallAsk";
import { Workspace } from "@/features/studio/Workspace";
import { answeredHere, managerShown, readLanes, setPrivate, useLive, usePrivate } from "./feed";
import { MARKED, scrapWords } from "../hub/askState";
import { badgeOf, scrub } from "./privacy";
import { closeDock, closeManager, useAgents } from "./store";
import { ColourDrop } from "./coordpanel/ColourDrop";
import { OrbitPress, RingsFilter } from "./coordpanel/HeadRight";
import { RenameLabel } from "./coordpanel/RenameLabel";
import { setOrbitEmpty, useOrbitState } from "./coordpanel/orbit";
import { LineCard, LineQueue } from "./coordpanel/LineQueue";
import { TopEdge, useTopHeight } from "./coordpanel/TopEdge";
import { PaneQueue, QueueLine, StartCards } from "./queue/QueueLine";
import { StartPage } from "./queue/start/StartPage";
import { AllInOneCoordPanel } from "./cpages/AllInOneCoordPanel";
import { startCardsOf } from "./queue/queue";
import { AgentChatsPage } from "./cpages/agentchats/AgentChatsPage";
import { usePostTarget } from "./cpages/agentchats/ChatPosts";
import { NO_NAME, isRawId, withoutEmoji } from "./cpages/agentchats/rules";
import { leadingIcon } from "./desktopTitle";
import { deskTitleOf, useDesktopTitles } from "./cpages/agentchats/store";
import { NotesPage, PagesFrame, PanelGuard, QuestionsPage, UsagePage, lastWrote, useCPages } from "./cpages";
import { useStartSwap } from "./queue/start/swap";
import { ColumnGraph } from "./graphs/ColumnGraph";
import { FilesPanel } from "./coordpanel/files/FilesPanel";
import { loadMapInPanel, useMapInPanel } from "@/features/animmap/place";
/* 🐂 BULLMAP: the animation map, loaded only once J puts it in the C-Panel. */
const AnimMapInPanel = React.lazy(() => import("@/features/animmap/AnimMap").then((m) => ({ default: m.AnimMapInPanel })));
import { KitBadge } from "./skilltree/KitIcon";
import { oppositeDark } from "./panel/paneFill";
import { nameFontFor } from "./panel/fontboard/picks";
import { loadStack } from "./panel/fontboard/loadFont";
import { NameThumb } from "./naming/NameThumb";
import { kitById, kitsOf, useKits } from "./skilltree/kits";
import { KitText } from "./skilltree/KitText";
import { useFiles } from "./coordpanel/files/store";
import { useWorkspaceSlot } from "./workspace";
import { PanelCycler } from "./coordpanel/cycler/Cycler";
import { ChatRoom, StuckMark } from "./limits/ChatRoom";
import { BrowserRoom } from "./limits/BrowserRoom";
import { ChatSize } from "./limits/ChatSize";
import { useSeatPick } from "./limits/SeatSwitch";
import { RunningOnPc } from "./running/RunningOnPc";
import { TimelineKey } from "./panel/timeline/TimelineKey";
import type { Who } from "./running/running";
import { WatchLine } from "./watch/WatchLine";
import { isStartLine, jobsOf, summaryOf, terminalOf } from "./watch/watch";
import {
  HELPER_COLOUR, STATE_COLOUR, STATE_WORD, ageOf, carriedWords, chatLink, chatsAbout, helperWords, NOTE_KEY, isMultiSet, pictureKind, pictureUrl, productNow, productsBefore, setOf, veilFeed, whenOf, withSetPicks,
  type ChatState, type Decision, type LaneChat, type LaneCoordinator, type LanesFeed, type MergeLine, type PictureRound,
  isArchived,
  BEAT_MS,
} from "./lanes";
import {
  EFFORTS, KIND_WORD, MODELS, RING, asksOf, columnCost, columnWidth, columnsOf, costOf, cpuWords, cubeOf, cutAt, hasPictures, memWords, modelOf, pillShare, shareLines,
  slidesOf, stepSlide, unowned, upWords,
  SAY_WHEN, LEGEND, areasIn, askerName, askerWords, coordLabel, currentOf, endWords, labelOf as rowLabel, labelParts as rowParts, layoutOf, newestFirst, nucleusChats, paneCount, questionGroups, ringSlots, withoutDeleted,
  type Column, type CostKind, type OwnerCost, type PcCost, type QuestionGroups, type SayKind, type Slide,
  coordName,
} from "./manager";
import { cubesOf, rimLook, stepsOf } from "./manager";
import { chatColours, iconOf } from "./chatLook";
import { allRounds, askChips, roundsByChat } from "./askRow";
import { optionLabel } from "./panel/paneQuestionText";
import { setColumns as setModelColumns } from "../models/float/store";
import { backdropColour, useBackdrop } from "@/core/ui-state/backdrop";
import { leaveHome, useHome } from "@/features/home/store";
import { askTime } from "./inbox/inbox.ts";
import { modelTake as takeOf } from "./shownOption";
import { ColumnInspiration } from "@/features/feed/Inspiration";
import { chatColour as ownColour } from "./chatLook";
import { setAskChips, setAskOn, setRoundFiles, useAskAnswer, useAsks } from "./askStore";
import { ChatColours, useChatColour } from "./chatTone";
import { onRing as ridesRing, ringCount } from "./ringtidy";
import { RimLight, useRimPrefs } from "./rimlight/RimLight";
import { RIM_COLOUR, rimHidden } from "./rimlight/rim";
import type { Ask } from "./inbox/inbox";
import { ThemedBlock } from "./panel/Themed";
import { TakeBoard, type TurnOption } from "./panel/TakeBoard";
import { paneFace } from "./panel/paneFace";
import { LOOKS_CSS } from "./panel/paneLook";
import { usePaneLooks, useAskLine, type AskHover } from "./panel/PaneNews";
import { FeedBox } from "./panel/FeedBox";
import { oneFeed } from "./panel/oneFeed";
import { teachOf } from "./panel/teach";
import { useWatch, useWatching } from "./watch/store";
import { openNaming } from "./naming/store";
import { MessageVoid, Parts, ProductsPage, emptyWords, keepUnit, readUnit, stepParts, useConnect, withWholeLines, type ContextUnit, type VoidLook } from "./panel";
import { DownloadCard } from "./panel/DownloadCard";
import { GenFeed } from "./gen/GenFeed";
import { FeedKey, FeedLine, useFeedPicks, useFeeds } from "./panel/FeedLine";
import { calmLine, isHousekeeping, plainWords, runningLine } from "./panel/feedWords";
import { newsOf, statusSentence } from "./panel/ticker";
import { StatusSentence, StopSign, ThinkingLine } from "./panel/TickerBits";
import { isWorkingChat, stopPress } from "./queue/queue";
import { InfoLine, ModelMark } from "./panel/InfoLine";
import { ChatLine, chatTextStyle, keepMine, readMine, useChatTextPrefs } from "./panel/ChatText";
import { useRunParts } from "./running/useRunMb";
import { useOwnText } from "./panel/textPrefs";
import { CHAT_FONTS } from "./panel/textPrefs";
import { MERGE_COLOUR, mergeState, useMergePress, wentLive, type MergeState } from "./panel/merge";
import { VerdictButtons } from "@/features/verdict/VerdictButtons";
import { SendRound } from "@/features/verdict/SendRound";
import { TOOK_BACK_EVENT } from "@/features/verdict/roundSend";
import { SettingsHeadKey } from "@/features/console/settingsKey";
import { PlusKey } from "./panel/LineGrid";
import { useDraft, usePromptPictures } from "./park/promptPictures";
import { answerWithPictures } from "./panel/inlineTokens";
import { AgeMark, BuildIcons, HEAD_FONT, IconKey, PANE_POLISH_CSS, PcBar, longChip, shortChip, PicturePeek, SolidCube, readPcBarLook, usageOf, type PcBarLook, type PeekPictures } from "./panel/PanePolish";
import { PaneAdds } from "@/features/whatsnew/PaneAdds";
import { listOpenNow, openList, shutList, useListOpen } from "@/features/rounds/boxRules";

const mono = "ui-monospace, 'JetBrains Mono', Menlo, Consolas, monospace";
/** 🪪 CARD mark 1: the chat's terminal box at most this tall (about ten lines); it scrolls past that. */
const TERMINAL_H = 160;
/** 🧹 WAVE22: an open pane's feed fills out in one press: room for about two dozen lines before it scrolls. */
const OPEN_FEED_H = TERMINAL_H * 3;
const INK = "#f6f1ff", SOFT = "#d9d0ee", DIM = "#a9b6c8";
/** 🧹 PANEL3: the size of a tab-row icon. */
const ICON: React.CSSProperties = { width: 13, height: 13 };
const EDGE = "0 1px 2px rgba(0,0,0,.95), 0 0 3px rgba(0,0,0,.7)";
const RED = STATE_COLOUR.need;
const GONE_KEY = "polio.manager.gone", MODEL_KEY = "polio.manager.models", OPEN_KEY = "polio.manager.open.v2";
/** BAM: the questions J has opened here (what "new since you last looked" is measured from), and what J typed in the terminal. */
/** 🧩 SETPICK: the choices J pressed in several-set rounds, a round id to { set: option }, until the feed says the same. */
const SET_PICKS_KEY = "polio.manager.setPicks";
const SEEN_KEY = "polio.manager.seen", SAID_KEY = "polio.manager.said";
/** BAM mark 40: Words on or off (the console's switch), and the order J gave the head's blocks (mark 10/41). */
const WORDS_KEY = "polio.manager.words", BLOCKS_KEY = "polio.manager.headBlocks";
const LIVE_BUILDER = "https://polio-two.vercel.app";

const kept = <T,>(key: string, fallback: T): T => { try { const v = JSON.parse(localStorage.getItem(key) ?? "null"); return v && typeof v === "object" ? (v as T) : fallback; } catch { return fallback; } };
const keep = (key: string, v: unknown) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* not kept, still live */ } };

type Reply = { ok: true; j: Record<string, unknown> } | { ok: false; says: string };
/** One press to the helper. A refusal says why in plain words; an older helper doesn't know the newer presses. */
/** ✏ MARKPROMPT: a pane's words with their pictures, as one press to the chat ("" when it went). */
const sendPress = async (press: Record<string, unknown>): Promise<string> => { const r = await post(`${HELPER_ORIGIN}/lanes/press`, press, true, 20_000); return r.ok ? "" : `${r.says} Nothing is lost: it is still in the line.`; };
async function post(url: string, body: Record<string, unknown>, newer = false, wait = 4000): Promise<Reply> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), wait);
  try {
    const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store", signal: stop.signal });
    const j = (await r.json().catch(() => null)) as ({ ok?: boolean; error?: string } & Record<string, unknown>) | null;
    if (r.ok && j?.ok) return { ok: true, j };
    return { ok: false, says: r.status === 403 && newer ? "Not saved on your PC: the Helper there is older than this Builder. It takes this press once it is updated." : `Not sent: ${j?.error ?? `the helper answered ${r.status}`}.` };
  } catch {
    if (window.location.origin !== LIVE_BUILDER) return { ok: false, says: "Not sent: the helper takes presses from the live Builder only, while it runs." };
    return { ok: false, says: newer ? "Not saved on your PC: the Helper is off, or older than this Builder (it takes this press once it is updated)." : "Not sent: the helper isn't running. Start it from the panel's Start the helper, then press again." };
  } finally { clearTimeout(timer); }
}

/** ☀️ SUNMERGE: the head's Merge button: purple when a finished chat waits, red while sent, yellow when live, grey otherwise. */
function MergeButton({ m, onPress }: { m: MergeState; onPress: () => void }) {
  const c = MERGE_COLOUR[m.look], lit = m.look !== "plain";
  const ink = m.look === "live" ? "#1a1200" : "#fff";
  return (
    <button type="button" data-merge-button={m.look} data-merge-n={m.n ?? undefined} aria-disabled={!lit} title={m.title} onClick={onPress}
      className="inline-flex shrink-0 items-center gap-1 rounded-full font-bold"
      style={{ height: 22, padding: "0 9px", fontSize: 11, color: lit ? ink : "rgba(255,255,255,.55)", background: lit ? c : "rgba(255,255,255,.06)", border: `1px solid ${lit ? c : "rgba(255,255,255,.2)"}`, boxShadow: lit ? `0 0 12px ${c}aa` : "none", cursor: lit ? "pointer" : "default", transition: "background .2s, box-shadow .2s" }}>
      <span aria-hidden className="inline-block size-1.5 rounded-full" style={{ background: lit ? ink : "rgba(255,255,255,.4)" }} />
      {m.words}
    </button>
  );
}

/** 🪐 SKY: how tall the ring board stands above the docked coordinator (J, 18 Nov, edit 4). */
export const RING_TOP_H = 190;
/** 🪐 SKY round 2: the terminal shut is one line this tall at the foot of the panel. */
export const TERM_LINE_H = 32;

/** A small part that shows seconds, on its own one second clock. */
function Tick({ children }: { children: (now: number) => React.ReactNode }) { return <>{children(useClock())}</>; }
function useWidth<T extends HTMLElement>(): [React.RefObject<T | null>, number, number] {
  const ref = React.useRef<T>(null);
  const [w, setW] = React.useState(0);
  const [h, setH] = React.useState(0);
  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => { setW(el.clientWidth); setH(el.clientHeight); };
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w, h];
}

/** One of J's design blocks, shared with pages that are not a coordinator's (`panel/Themed.tsx`). */
const Block = ThemedBlock;
const SANS_Q = "'Inter', 'Segoe UI', system-ui, -apple-system, sans-serif";

/** 📝 NOTEANSWER (J, 12 Dec: "is it accurate? … im not even running that many chats"): the numbers are programs, and say so. */
const kindTitle = (k: { kind: CostKind; count: number }) => `${k.count} ${KIND_WORD[k.kind]} program${k.count === 1 ? "" : "s"} running on your PC (programs, not chats: one chat starts several)`;
const KIND_ICON: Record<CostKind, typeof Circle> = { shell: SquareTerminal, host: AppWindow, node: Hexagon, browser: Globe, other: Circle };
const KIND_TINT: Record<CostKind, string> = { shell: "#6fb6ff", host: "#e8e2f6", node: "#6ee58a", browser: "#ffc94d", other: "#b9b3c9" };

/**
 * What a chat (or a column) costs the PC, in one run of the head row (J:
 * "memory and CPU and time and the type of programs running … and on hover it
 * displays how much of the total value it is contributing"): the memory pill
 * with its bar on one scale for every chat, the kind icons with a count where
 * a kind occurs more than once, then CPU now and running time. Hovering the
 * pill tells every kind's share; hovering an icon, that kind's.
 */
function Cost({ cost, heaviest, now, priv, onShares }: { cost: OwnerCost; heaviest: number; now: number; priv: boolean; onShares: (k: CostKind | "all" | null) => void }) {
  const cpu = cpuWords(cost.cpu), up = upWords(cost.startedAt, now);
  return (
    <span data-manager-cost="" className="inline-flex min-w-0 max-w-full flex-wrap items-center gap-x-1.5 gap-y-0.5" onMouseLeave={() => onShares(null)}>
      <span data-manager-pill="" tabIndex={0} title="What it runs on this PC: hover for each kind's share" onMouseEnter={() => onShares("all")} onFocus={() => onShares("all")} onBlur={() => onShares(null)}
        className="inline-flex shrink-0 flex-col justify-center" style={{ width: 84, height: 16, borderRadius: 999, background: "#d9dbe2", color: "#101418", textShadow: "none", padding: "0 8px", cursor: "help" }}>
        <span data-manager-mem="" className="text-center font-bold" style={{ fontSize: 9.5, lineHeight: "10px" }}>{priv ? "memory" : memWords(cost.memBytes)}</span>
        <span aria-hidden className="block" style={{ height: 2.5, borderRadius: 2, background: "#9aa0ab" }}><span data-manager-pill-bar="" className="block h-full" style={{ width: `${Math.round(pillShare(cost.memBytes, heaviest) * 100)}%`, borderRadius: 2, background: "#1fa650" }} /></span>
      </span>
      {cost.kinds.map((k) => {
        const Icon = KIND_ICON[k.kind];
        return (
          <span key={k.kind} data-manager-kind={k.kind} tabIndex={0} title={kindTitle(k)} aria-label={`${KIND_WORD[k.kind]}${k.count > 1 ? `, ${k.count}` : ""}`} className="inline-flex shrink-0 items-center" style={{ color: KIND_TINT[k.kind], cursor: "help", fontSize: 10 }}
            onMouseEnter={() => onShares(k.kind)} onFocus={() => onShares(k.kind)} onBlur={() => onShares(null)}>
            <Icon style={{ width: 14, height: 14 }} />{k.count > 1 ? <b>{k.count}</b> : null}
          </span>
        );
      })}
      {cpu || up ? <span data-manager-cpu="" title={[cpu ? `${cpu} of the whole PC, now` : "", up ? `running: ${up}` : ""].filter(Boolean).join(" · ")} className="shrink-0" style={{ fontSize: 10.5, color: SOFT }}>{[cpu, up.replace(/^up /, "")].filter(Boolean).join(" · ")}</span> : null}
    </span>
  );
}
function Shares({ cost, show, of, priv }: { cost: OwnerCost; show: CostKind | "all"; of: string; priv: boolean }) {
  const lines = shareLines(cost, of, priv).filter((l) => show === "all" || l.kind === show);
  return (
    <ul data-manager-shares={show} className="m-0 flex list-none flex-col p-0" style={{ fontSize: 10.5, lineHeight: 1.35, color: INK, background: "rgba(0,0,0,.45)", borderRadius: 6, padding: "3px 8px" }}>
      {lines.map((l) => <li key={l.kind} data-manager-share={l.kind} style={{ color: KIND_TINT[l.kind] }}>{l.words}</li>)}
    </ul>
  );
}

/**
 * One question button with its count (BAM mark 11, the console's marks 18 and 19): never a row of "!n" pills. On a
 * head it opens every open question of the column, grouped; on a pane, that chat's newest question.
 */
function QuestionsButton({ count, total, words, label, big, shown, onOpen }: { count: number; total?: number; words: string; label: string; big?: boolean; /** ❓ PANEQ2: docked, whether the pane shows its questions (the button toggles them). */ shown?: boolean; onOpen: () => void }) {
  /* Mark 41: the count is the panes' questions; the button stays whenever the column has any, so its list is always one press away. */
  if (!count && !total) return null;
  return (
    <button type="button" data-manager-questions={count} data-manager-questions-shown={shown === undefined ? undefined : shown ? "1" : "0"} aria-pressed={shown} title={`${count} ${count === 1 ? "question" : "questions"} for ${label}${words ? `: ${words}` : ""}`} aria-label={`${count} ${count === 1 ? "question" : "questions"} for ${label}${words ? `: ${words}` : ""}`}
      onClick={(e) => { e.stopPropagation(); onOpen(); }}
      className="inline-flex shrink-0 items-center gap-1 font-black" style={{ height: big ? 26 : 22, padding: big ? "0 10px" : "0 8px", borderRadius: 999, background: RED, color: "#fff", border: "1.5px solid #fff", fontSize: big ? 13 : 11.5, textShadow: "none", boxShadow: "0 0 8px rgba(255,77,77,.7)" }}>
      <span aria-hidden>?</span>{count || "All"}{big && words ? <span data-manager-questions-words="" style={{ fontWeight: 700, fontSize: 10.5, opacity: 0.92 }}>· {words}</span> : null}
    </button>
  );
}
/** Mark 40: the turns ring of the console: how far through its five turns a chat is, as a ring with its words. */
/** Steps against the budget and the context used (KITBUILD's fields): a ring and its words, amber past the budget; never a cut-off. */
function StepsRing({ s, chat }: { s: { words: string; share: number; over: boolean; ctx: number | null }; chat: LaneChat }) {
  const r = 6, c = 2 * Math.PI * r, tint = s.over ? "#ffb84d" : "#b9f2c8";
  /* QUOTE C: values that keep their unit and their field; the context flips between percent and tokens, remembered. */
  const [unit, setUnit] = React.useState<ContextUnit>("pct");
  React.useEffect(() => setUnit(readUnit()), []);
  const flip = () => setUnit((u) => { const n: ContextUnit = u === "pct" ? "tokens" : "pct"; keepUnit(n); return n; });
  return (
    <span data-manager-steps={s.over ? "over" : "ok"} data-manager-context={s.ctx ?? ""} title="Steps taken against the step budget, and the context used. Shown only; nothing is cut off." className="inline-flex shrink-0 items-center gap-1" style={{ fontSize: 10.5, fontWeight: 700, color: tint }}>
      <svg width={16} height={16} viewBox="0 0 16 16" aria-hidden><circle cx={8} cy={8} r={r} fill="none" stroke="rgba(255,255,255,.25)" strokeWidth={2.5} /><circle cx={8} cy={8} r={r} fill="none" stroke={tint} strokeWidth={2.5} strokeDasharray={`${(c * s.share).toFixed(2)} ${c.toFixed(2)}`} transform="rotate(-90 8 8)" /></svg>
      <span data-manager-steps-words="">{(() => { const parts = stepParts(chat, unit, flip); return parts.length ? <Parts parts={parts} /> : s.words; })()}</span>
    </span>
  );
}

/**
 * Marks 10 and 41: the head's details are blocks J moves himself: what it is doing, its latest line, what it runs on.
 * A block is dragged onto another, or moved with its ▲ ▼; the order is kept in this browser.
 */
export type HeadBlock = "doing" | "latest" | "model";
const HEAD_BLOCKS: HeadBlock[] = ["doing", "latest", "model"];
const BLOCK_WORDS: Record<HeadBlock, string> = { doing: "Doing now", latest: "Latest", model: "Runs on" };
function HeadBlocks({ order, onOrder, render }: { order: HeadBlock[]; onOrder: (o: HeadBlock[]) => void; render: (b: HeadBlock) => React.ReactNode }) {
  const drag = React.useRef<HeadBlock | null>(null);
  const move = (b: HeadBlock, to: number) => { const o = order.filter((x) => x !== b); o.splice(Math.max(0, Math.min(o.length, to)), 0, b); onOrder(o); };
  return (
    <div data-manager-head-blocks={order.join(",")} className="mt-1 flex flex-col gap-1">
      {order.map((b, i) => {
        const body = render(b);
        if (!body) return null;
        return (
          <div key={b} data-manager-head-block={b} draggable onDragStart={() => { drag.current = b; }} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); if (drag.current && drag.current !== b) move(drag.current, i); drag.current = null; }}
            className="flex items-start gap-1.5 rounded-md" style={{ background: "rgba(0,0,0,.28)", border: "1px solid rgba(255,255,255,.14)", padding: "3px 6px", cursor: "grab", fontSize: 11, color: SOFT }}>
            <b className="shrink-0" style={{ color: "#fff", fontSize: 10.5 }}>{BLOCK_WORDS[b]}</b>
            <div className="min-w-0 flex-1">{body}</div>
            <span className="flex shrink-0 gap-0.5">
              <button type="button" data-manager-block-up={b} aria-label={`Move ${BLOCK_WORDS[b]} up`} disabled={i === 0} onClick={() => move(b, i - 1)} style={{ opacity: i === 0 ? 0.3 : 1, color: INK }}>▲</button>
              <button type="button" data-manager-block-down={b} aria-label={`Move ${BLOCK_WORDS[b]} down`} disabled={i === order.length - 1} onClick={() => move(b, i + 1)} style={{ opacity: i === order.length - 1 ? 0.3 : 1, color: INK }}>▼</button>
            </span>
          </div>
        );
      })}
    </div>
  );
}

/** Mark 40: the Merges list from the feed, each line saying its state in words; a ready one has Merge now (a press). */
function MergesList({ merges, onMerge, onClose }: { merges: MergeLine[]; onMerge: (m: MergeLine) => Promise<string>; onClose: () => void }) {
  const [said, setSaid] = React.useState<Record<number, string>>({});
  const word = (st: string) => (st === "ready" ? "ready" : st === "sent" ? "sent, waiting for the merge chat" : st === "live" ? "live" : st || "noted");
  return (
    <div data-manager-merges-list={merges.length} className="absolute right-3 top-10 z-50 flex max-h-[70%] w-[min(460px,90vw)] flex-col overflow-hidden rounded-xl" style={{ background: "rgba(8,4,16,.96)", border: "1px solid rgba(255,255,255,.25)", fontSize: 12 }}>
      <div className="flex items-center gap-2 px-3 py-1.5" style={{ borderBottom: "1px solid rgba(255,255,255,.12)" }}><b style={{ color: "#fff" }}>Merges · {merges.length}</b><button type="button" data-manager-merges-close="" className="ml-auto rounded px-2" style={{ color: INK, background: "rgba(255,255,255,.12)" }} onClick={onClose}>Close</button></div>
      <ul className="m-0 flex min-h-0 list-none flex-col gap-1 overflow-y-auto p-2">
        {merges.map((m) => (
          <li key={m.n} data-manager-merge={m.n} data-state={m.state} className="flex flex-wrap items-baseline gap-2 px-1">
            <b style={{ color: "#fff" }}>Merges {m.n}</b><span className="min-w-0 flex-1" style={{ color: SOFT }}>{m.title}</span>
            <span data-manager-merge-state="" style={{ color: m.state === "ready" ? "#3dffae" : DIM }}>{word(m.state)}</span>
            {m.state === "ready" ? <button type="button" data-manager-merge-now={m.n} className="rounded-md font-black" style={{ padding: "1px 9px", fontSize: 11, color: "#04121c", background: "#fff" }} onClick={() => void onMerge(m).then((x) => setSaid((o) => ({ ...o, [m.n]: x || "Saved: the coordinator sends it to the merge chat." })))}>Merge now</button> : null}
            {said[m.n] ? <span role="status" className="w-full" style={{ color: DIM, fontSize: 11 }}>{said[m.n]}</span> : null}
          </li>
        ))}
        {!merges.length ? <li style={{ color: SOFT }}>The Helper on your PC passes the merges once it is updated.</li> : null}
      </ul>
    </div>
  );
}

/** Mark 42: Delete on a question or a picture round: it leaves the view at once; the coordinator closes it with a backup. */
function DeleteButton({ id, what, onDelete }: { id: string; what: string; onDelete: (id: string) => void }) {
  return (
    <button type="button" data-manager-delete={id} title={`Delete this ${what}: it goes at once, Undo for a few seconds, then the coordinator closes it, with a backup`} aria-label={`Delete this ${what}`}
      onClick={(e) => { e.stopPropagation(); onDelete(id); }}
      className="inline-flex shrink-0 items-center justify-center rounded font-black" style={{ height: 22, padding: "0 7px", fontSize: 11, color: "#ffd0d0", background: "rgba(0,0,0,.4)", border: "1px solid rgba(255,140,140,.6)", textShadow: "none" }}>
      ✕ Delete
    </button>
  );
}

/** 🎨 CHATLOOK: every chat's own colour, by id (`chatLook.ts#chatColours`), for its pane, its icon and its question. */
/**
 * Mark 26: an emoji never disappears into its pane: a chip behind it, one step larger than the words. 🎨 CHATLOOK (J,
 * 29 Nov: blank white squares on SPIDER and WEBSWING8): always a colour emoji (`iconOf`), on the chat's own colour.
 */
function Emoji({ e, size, tone }: { e: string; size: number; tone?: string | null }) {
  if (!e) return null;
  return <span data-manager-emoji="" data-chat-tone={tone ?? ""} aria-hidden className="inline-flex shrink-0 items-center justify-center" style={{ fontSize: size + 2, lineHeight: 1, padding: "2px 1px", textShadow: "none", verticalAlign: "middle" }}>{iconOf(e)}</span>;
}
/** 📖 C129PAGE (J, 23 Dec: "I need my chats in the cpanel to match the names of the ones in the desktop apps"): a chat the desktop
 * app lists wears that title; every other one, and one J named himself, its row's own name. */
function labelParts(x: LaneChat): { emoji: string; words: string } {
  const t = deskTitleOf(x), emoji = (x.emoji ?? "").trim();
  if (t) {
    /* A title that opens with an icon of its own shows that one, not the row's beside it. */
    const words = withoutEmoji(t, emoji), own = words === t ? leadingIcon(t) : "";
    return own ? { emoji: own, words: withoutEmoji(t, own) } : { emoji, words };
  }
  /* A row named by its bare id says its code word, or that it has no name. */
  return isRawId(x.realName ?? x.name) ? { emoji, words: x.code && !isRawId(x.code) ? x.code : NO_NAME } : rowParts(x);
}
function labelOf(x: LaneChat): string {
  if (!deskTitleOf(x) && !isRawId(x.realName ?? x.name)) return rowLabel(x);
  const p = labelParts(x);
  return [p.emoji, p.words].filter(Boolean).join(" ");
}
/** "🎛️ STAGE · Console stage", the emoji on its chip. `short`: one line, a long desktop title cut (whole on hover). */
function NameLabel({ x, size, href, ink, heavy, short }: { x: LaneChat; size: number; short?: boolean; href?: string | null; ink?: string; /** 🔤 PANELFONT: the look's Thickness. */ heavy?: React.CSSProperties["fontWeight"] }) {
  const p = labelParts(x);
  const tone = useChatColour(x);
  /* 🟡 GOLDTEXT (J, 8 Dec 21:09: "remove the color for each chat and instead make the font thicker and color matched
     instead of the indicator"): no colour chip or pane fill; the name itself wears the chat's colour, heavier. */
  const words = <span data-manager-name-words="" data-chat-tone={tone ?? ""} title={deskTitleOf(x) || (short ? p.words : undefined)} style={{ color: ink ?? tone ?? undefined, fontWeight: heavy ?? 800, ...(short && deskTitleOf(x) ? { display: "inline-block", maxWidth: "24ch", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", verticalAlign: "bottom", lineHeight: 1.3 } : {}) }}>{p.words}</span>;
  /* 💠 POLISH2 (16:42, mark 8): the chat's own icon opens it in the desktop app; there is no separate "Open" link. */
  if (href) return <><a data-manager-open-chat="" href={href} title="Open this chat in the desktop app" aria-label={`Open ${x.name} in the desktop app`} onClick={(e) => e.stopPropagation()} style={{ textDecoration: "none", cursor: "pointer" }}><Emoji e={p.emoji || (x.emoji ?? "").trim() || "💬"} size={size} tone={tone} /></a>{" "}{words}</>;
  return <>{p.emoji ? <><Emoji e={p.emoji} size={size} tone={tone} />{" "}</> : null}{words}</>;
}
/**
 * The cube: everything to look at that is not a question, with a count. 💠 POLISH2 (J's mark 5): a solid cube with
 * red, green and light blue faces, standing on the pane itself (no yellow chip behind it), a little shorter than the
 * old 20 px button.
 */
function CubeButton({ count, checks = 0, label, shown, onOpen }: { count: number; checks?: number; label: string; /** 🧊 CUBEQ: docked pane, whether its questions show. */ shown?: boolean; onOpen: () => void }) {
  if (!count && !checks) return null;
  /* 🧩 SETPICK 4 part G3: the number is the questions and rounds only, so the cubes add up to the Questions count; things to tick show as ✓. */
  const words = `${count} ${count === 1 ? "thing" : "things"} waiting (questions, pictures, models)${checks ? `, ${checks} to tick` : ""} for ${label}`;
  return (
    <button type="button" data-manager-cube={count} data-manager-cube-checks={checks || undefined} aria-pressed={shown} title={words} aria-label={words} onClick={(e) => { e.stopPropagation(); onOpen(); }}
      className="inline-flex shrink-0 items-center gap-1 font-black" style={{ height: 18, padding: 0, border: 0, background: "transparent", color: "#fff", fontSize: 11.5, textShadow: EDGE }}>
      <SolidCube size={18} />{count || null}{checks ? <span style={{ color: STATE_COLOUR.done, fontSize: 10.5 }}>✓{checks}</span> : null}
    </button>
  );
}

/** The model chip (rules §7): what it runs on; a press opens the choices in place; "Use" asks the coordinator, who alone can set it. */
function ModelChip({ chat, asked, priv, onAsk }: { chat: LaneChat; asked: { model: string; effort: string } | null; priv: boolean; onAsk: (model: string, effort: string) => Promise<string> }) {
  const now = modelOf(chat);
  const [open, setOpen] = React.useState(false);
  const [model, setModel] = React.useState<string>(asked?.model ?? now?.model ?? MODELS[1]);
  const [effort, setEffort] = React.useState<string>(asked?.effort ?? (now?.effort || "medium"));
  const [said, setSaid] = React.useState("");
  const pick = (on: boolean): React.CSSProperties => ({ padding: "1px 7px", borderRadius: 999, fontSize: 10.5, fontWeight: 700, textShadow: "none", color: on ? "#04121c" : INK, background: on ? "#9fe3ff" : "rgba(255,255,255,.12)", border: "1px solid rgba(255,255,255,.3)" });
  return (
    <span data-manager-chip={chat.id} data-open={open ? "1" : "0"} style={{ display: "contents" }} onClick={(e) => e.stopPropagation()}>
      <button type="button" data-manager-chip-open="" aria-expanded={open} title={longChip(now, asked)} data-manager-chip-words={shortChip(now, asked)} onClick={() => setOpen((o) => !o)}
        className="inline-flex min-w-0 max-w-full items-center text-left" style={{ minHeight: 18, padding: "1px 7px", borderRadius: 9, fontSize: 10.5, lineHeight: "14px", fontWeight: 800, letterSpacing: ".02em", color: INK, background: "rgba(255,255,255,.1)", border: "1px solid rgba(255,255,255,.35)", textShadow: "none", whiteSpace: "nowrap" }}>
        {/* 💠 POLISH2 (16:42, mark 7): the short name, "O5.5M"; the whole words on hover. A short code names nobody, so Private leaves it. */}
        {shortChip(now, asked)}
      </button>
      {open ? (
        <span data-manager-chip-choices="" className="flex w-full flex-col gap-1" style={{ flexBasis: "100%", order: 9, background: "rgba(0,0,0,.5)", borderRadius: 8, padding: 6 }}>
          <span className="flex flex-wrap gap-1">{MODELS.map((m) => <button key={m} type="button" data-manager-model={m} aria-pressed={model === m} style={pick(model === m)} onClick={() => setModel(m)}>{m}{now?.model === m ? " ·now" : ""}</button>)}</span>
          <span className="flex flex-wrap gap-1">{EFFORTS.map((e) => <button key={e} type="button" data-manager-effort={e} aria-pressed={effort === e} style={pick(effort === e)} onClick={() => setEffort(e)}>{e}{now?.effort === e ? " ·now" : ""}</button>)}</span>
          <button type="button" data-manager-model-use="" className={cn(moltenKeyClass("azure"), "self-start rounded-md px-2 py-0.5 font-bold")} style={{ ...(moltenSeed(chat.id) as React.CSSProperties), fontSize: 11, color: INK }}
            onClick={() => void onAsk(model, effort).then((s) => { setSaid(s); if (!s) setOpen(false); })}>
            <span data-molten="" /><span>Use {model} · {effort}</span>
          </button>
          <span style={{ fontSize: 10, color: DIM }}>Saved for the coordinator, who sets it; no message is sent.</span>
          {said ? <span data-manager-chip-said="" role="status" style={{ fontSize: 10.5, color: "#ffc9c9" }}>{said}</span> : null}
        </span>
      ) : null}
    </span>
  );
}

type PaneProps = {
  chat: LaneChat; asks: Decision[]; cube: number; /** 🧩 SETPICK 4: its checks not yet ticked (shown as ✓ on the cube, not in its number). */ checks?: number; cost: OwnerCost | null; heaviest: number; now: number; priv: boolean; at: number;
  open: boolean; shown: boolean; pinned: boolean; peek?: boolean; asked: { model: string; effort: string } | null;
  /** Mark 27: the question opened in place on this pane (its id), or null when J folded it; `nudge` changes when it was asked for from elsewhere. */
  qOpen?: string | null; nudge?: number; /** 🧊 CUBEQ: bumped when a question of this pane is opened from anywhere: its boxes show again. */ reveal?: number; width?: number;
  /** ❓ PANEQ: docked, this chat's open questions, drawn in its own pane. */ boxes?: React.ReactNode;
  onFlip: () => void; onPoint: (id: string | null) => void; onAsk: (id: string) => void; /** 🧊 CUBEQ: docked, "open" (its questions shown in the pane, one open in the workspace) or "shut". */ onCube: () => "open" | "shut" | void; onModel: (model: string, effort: string) => Promise<string>;
  onFold?: () => void; onAnswered?: (d: Decision) => void; onSay?: (words: string) => Promise<string>; onSlides?: (id: string) => void;
  onDelete?: (id: string) => void; onEnd?: () => void; pcKnown?: boolean;
  /** 💬 QHUB4 Part 3 (J, 29 Nov ~06:55): this chat's question card, at the pane's bottom while it is open. */
  questionCard?: React.ReactNode;
  /** Mark 40: Words off hides the chat's sentences; `onPress` saves the line as a note or a new chat's brief. */
  words?: boolean; onPress?: (kind: "note" | "new-chat", text: string) => Promise<string>;
  /** 💠 POLISH2: what the PC-use bar holds; the first open question's pictures (mark 13), shown right of the column while the info row is under the pointer. */
  barLook?: PcBarLook; pics?: Omit<PeekPictures, "right" | "top"> | null; onPeek?: (p: PeekPictures | null) => void;
  /** 💬 CHATBOX: one question's pictures for the "Asking you" popup, read only while the pointer is on that line. */
  picsFor?: (d: Decision) => Omit<PeekPictures, "right" | "top">;
};
/**
 * One chat, compact (rules §4): the head row, two lines of words, the bar.
 * A closed pane is the head row alone. Its ring is its state's colour, its
 * fill its state's design block.
 */

/** 💬 QHUB5 Part 2: questions no longer draw in a chat's pane (J, 29 Nov); the one card is in the coordinator's chat. */
const QUESTIONS_IN_PANES = false;
/** 🧩 PANELCLICK: what keeps its own press inside a pane (the rest of the pane opens or closes it). */
const PANE_KEEPS = 'button, a, input, textarea, select, summary, details, form, label, [role="button"], [role="slider"], [role="tooltip"], [contenteditable="true"], [data-one-line="ask"], [data-pane-asks-under], [data-manager-meta], [data-no-flip]';

function Pane({ boxes, chat, asks, cube, checks = 0, cost, heaviest, now, priv, at, open, shown, pinned, peek, asked, qOpen = null, nudge = 0, reveal = 0, width = 300, onFlip, onPoint, onAsk, onCube, onModel, onFold, onAnswered, onSay, onSlides, onDelete, onEnd, pcKnown = false, words = true, onPress, barLook = "a", pics = null, onPeek, picsFor, questionCard = null }: PaneProps) {
  const [shares, setShares] = React.useState<CostKind | "all" | null>(null);
  /* 🪪 CARD (J, 24 Nov: "unnecessary bottomless pit of death"): the terminal is a box of its own height that scrolls,
     no longer stretched to the foot of the column (POLISH2 mark 13). */
  const termRef = React.useRef<HTMLOListElement>(null);
  /* 🪪 CARD mark 2: the name's hover card, small and short, placed under the name. */
  const [card, setCard] = React.useState<{ x: number; y: number } | null>(null);
  const [more, setMore] = React.useState(false);
  /* ❓ PANEQ2 job 2: this pane's questions hidden by its question button. */
  /* 🗳 ROUNDTIDY2: one question list open in the whole Builder (`boxRules.ts` openList): this pane's is open only while it is that one. */
  const qHere = useListOpen(chat.id), qHide = !qHere;
  const setQHide = (h: boolean | ((was: boolean) => boolean)) => { const hide = typeof h === "function" ? h(!listOpenNow() || listOpenNow() !== chat.id) : h; if (hide) shutList(chat.id); else openList(chat.id); };
  React.useEffect(() => { if (reveal) openList(chat.id); }, [reveal, chat.id]);
  const [text, setText] = useDraft(`pane:${chat.id}`);
  /* ✏ MARKPROMPT (J, 19:44: "dont think my image sent with the prompt"): pictures pasted or dropped on the line go with the words. */
  const box = usePanePictures(text, setText, `pane:${chat.id}`);
  const [said, setSaid] = React.useState("");
  const me = React.useRef<HTMLDivElement>(null);
  /* 🧊 CUBESWAP steady: only a pinned pane is brought into view; pointing at one used to scroll the column under the pointer. */
  React.useEffect(() => { if (pinned) me.current?.scrollIntoView({ block: "nearest" }); }, [pinned]);
  /* Asked for from the head's list or an orb: the pane comes into view with its question open. */
  React.useEffect(() => { if (nudge) me.current?.scrollIntoView({ block: "start" }); }, [nudge]);
  /* 📡 FEEDLINE 3: its helpers and servers, from the Helper's watch read (the feed shows them; a working helper keeps the chat blue). */
  useWatching();
  const watchMine = useWatch((s) => s.read?.chats[chat.id] ?? null);
  const watchRead = useWatch((s) => s.read);
  /* 📡 FEEDLINE 3 (J, 2 Dec: "contact is still working but its red?"): the glow means one thing, the state; a chat the
     feed calls idle while one of its helpers wrote in the last two minutes is working, and glows blue. */
  const helperBusy = (watchMine?.helpers ?? []).some((h) => !h.finished && now - h.at < BEAT_MS);
  const glow = chat.state === "rest" && helperBusy ? "work" : chat.state;
  const face = paneFace(glow);
  /* 🪟 PANEPOLISH: the take this pane wears ("now" = as it is today). */
  const looks = usePaneLooks();
  /* 🎨 CHATLOOK (J, 29 Nov: "each chat has a unique color and icon"): the frame is the chat's own colour; its state
     stays in the pane's ground (`PANE_BLOCK`) and its words. */
  /* 📡 FEEDLINE 4 (J, 3 Dec: "this one is blue outline but hasnt been working"): the frame says the state too, the same
     colour as the glow, so a card never wears two meanings. The chat's own colour stays on its tone for its other parts. */
  const own = useChatColour(chat);
  const rimPrefs = useRimPrefs();
  /* 💡 RIMLIGHT (J, 6 Dec: "all the edge rings are purple"): red, blue and green say the state; the ring on the edge is `RimLight`. */
  const colour = RIM_COLOUR[glow];
  /* 🎨 PANERIM (J, 4 Dec: "the color of the whole pane except the rim ... just the rim to indicate ... status"). */
  useKits((st) => st.kits);
  const kitTone = kitById(kitsOf(chat.kit)[0] ?? "")?.colour;
  const age = ageOf(chat.lastSeen || chat.sentAt, now), steps = stepsOf(chat);
  /* 📡 FEEDLINE 2 (J, 26 Nov, AGENTS mark 1: "clicking on the box it becomes way too large for nothing in it"): the
     pointer over a card, or a press on it, no longer swells it with its whole words and timeline; "▸ more" does. */
  /* 🧩 PANELCLICK: only J opens a pane whole; a pinned one (its question open in the workspace) is lit, not opened. */
  const full = open;
  /* 📡 FEEDLINE 2 (J, 26 Nov, AGENTS mark 1: "clicking on the box it becomes way too large for nothing in it"): a press
     on the head only folds or opens the card; the terminal box opens from the terminal line alone. */
  const flipHere = () => onFlip();
  /* 🧹 WAVE22 (J: "theres also some issues with expanding a chat pane, theres one click at the top then one in the bottom of the
     pane to get it to fully fill out"): one press opens the pane whole. Its chat box opens with it (Words off only quiets
     shut panes), its feed gets the room of an open pane, and the column scrolls so the whole pane is in view, foot and all.
     The same one press folds it. */
  const wasFull = React.useRef(full);
  React.useEffect(() => {
    const grew = full && !wasFull.current;
    wasFull.current = full;
    if (!grew || peek) return;
    const id = requestAnimationFrame(() => me.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" }));
    return () => cancelAnimationFrame(id);
  }, [full, peek]);
  /* 🖥 CPANEL7: the pane's name wears its look (colour, font) by name, live: the right-click hue / font menu writes it. */
  const headLook = usePartLook(`head:${chat.id}`);
  /* 🔤 PANELFONT (J, 10 Dec: "i picked the ones i liked and sized and colored them appropriately, make them the default …
     match the name of the font to the icon"): a name with no look of J's own wears one of his faces, picked by its icon. */
  const nameFace = React.useMemo(() => nameFontFor(labelParts(chat).emoji, chat.code ?? chat.lane ?? chat.name), [chat]);
  React.useEffect(() => { if (!headLook.fontFamily) loadStack(nameFace.fontFamily); }, [nameFace.fontFamily, headLook.fontFamily]);
  const peekAt = (on: boolean) => {
    if (!onPeek) return;
    const el = me.current, col = el?.closest("[data-manager-column]");
    if (!on || !pics || !el || !col) { onPeek(null); return; }
    onPeek({ ...pics, right: col.getBoundingClientRect().right, top: el.getBoundingClientRect().top });
  };
  const use = usageOf(chat);
  /* 📡 FEEDLINE: J's checklist of what every chat card shows. */
  const feeds = useFeedPicks();
  /* 📡 FEEDLINE 2 (J, 26 Nov: "The context is redundant info we have it at the bottom"): context is never on the watch line. */
  /* 📊 INFOLINE (J, 26 Nov: "I want iterations on what my single info line should look like"; he chose A): one line
     under the name carries every ticked fact, so the watch line under it says none of them a second time. */
  const markSet = useFeeds((s) => s.marks);
  const hide = { model: true, context: true, compacted: true, spent: true };
  /* 🪪 CARD mark 9 ("delete the start date line"): a note that only says who started it and when is not shown. */
  const note = isStartLine(chat.note) ? "" : scrub(priv, chat.note ?? ""), last = scrub(priv, chat.report || chat.last || "");
  /* Mark 20: a pane opens at its full size, its words whole up to a long paragraph. */
  /* 📡 FEEDLINE: the running line already ends on the row's last words: they are not said twice. */
  const onLine = !!last && !last.includes("\n") && runningLine(chat).endsWith(plainWords(last));
  const one = cutAt(note, more ? 4000 : 420), two = cutAt(last && last !== note && !onLine ? last : "", more ? 4000 : 420);
  const list = newestFirst(asks);
  const newest = list[0];
  const q = qOpen ? list.find((d) => d.id === qOpen) ?? null : null;
  /* Mark 27, then 🪪 CARD marks 1 and 7: the chat's own terminal once pressed: its messages, timeline and steps
     ("Edited header.md"), oldest first, in a box that scrolls; it opens at the newest. */
  const earlier = React.useMemo(() => terminalOf(chat), [chat]);
  /* 🔤 CHATTEXT (J, 27 Nov, mark 2 by "End this chat"): J's own lines to this chat sit in its terminal too, told apart
     from the chat's as he chose, at the size and font he set. */
  const textPrefs = useChatTextPrefs(chat.id);
  const ownText = useOwnText((s) => !!s[chat.id]?.font);
  const [mineAt, setMineAt] = React.useState(0);
  const mine = React.useMemo(() => (typeof window === "undefined" ? [] : readMine(chat.id)), [chat.id, mineAt]); // eslint-disable-line react-hooks/exhaustive-deps
  const termLines = React.useMemo(() => [
    ...earlier.map((h, i) => ({ key: `t${i}`, at: h.at, who: (h.kind === "step" ? "log" : "them") as "log" | "them", text: h.text, kind: h.kind })),
    ...mine.map((m, i) => ({ key: `y${i}`, at: Date.parse(m.at), who: "you" as const, text: m.text, kind: m.kind === "note" ? "note" : "you" })),
  ].sort((a, b) => a.at - b.at), [earlier, mine]);
  const keptMine = (kind: string, words: string) => { keepMine({ at: new Date().toISOString(), kind, text: words, to: chat.id }); setMineAt(Date.now()); };
  React.useEffect(() => { const el = termRef.current; if (el) el.scrollTop = el.scrollHeight; }, [open, pinned, termLines.length]);
  /* 📡 FEEDLINE 3 (J, 2 Dec: "converge all of them so they update in order"): its helpers' lines, the black box of steps
     and the three newest status lines are one feed now, oldest first, newest at the bottom, every line with its mark. */
  const feedLines = React.useMemo(() => oneFeed({
    steps: earlier.map((h) => ({ at: h.at, text: scrub(priv, h.text), kind: h.log ?? "", source: h.kind })),
    mine: mine.map((m) => ({ at: Date.parse(m.at), text: scrub(priv, m.text), kind: m.kind })).filter((m) => Number.isFinite(m.at)),
    helpers: (watchMine?.helpers ?? []).map((h) => ({ ...h, what: scrub(priv, h.what) })),
    jobs: jobsOf(watchRead, chat).map((j) => ({ ...j, purpose: scrub(priv, j.purpose) })),
    now,
  }, (t) => teachOf(t).kind), [earlier, mine, watchMine, watchRead, chat, priv, now]);
  const rounds = cube;
  /* 💬 CHATBOX (J, 1 Dec: "when I'm hovering over the 'asking you' red alert: it should open its recent iterations variation
     like so on hover, scroll wheel cycles its questions, and clicking on the box while one is open takes you to the full
     workspace question of it"): the pictures are read only while the pointer is on the line, never while the box is shut. */
  const askEl = React.useRef<HTMLElement | null>(null);
  const [askAt, setAskAt] = React.useState<number | null>(null);
  const showAsk = (i: number | null) => {
    const el = askEl.current, col = el?.closest("[data-manager-column]");
    const d = i === null ? undefined : list[i];
    if (!onPeek) return;
    if (!d || !el || !col) { onPeek(null); setAskAt(null); return; }
    const p = picsFor ? picsFor(d) : { id: d.id, chat: chat.id, title: d.question, pictures: [] };
    onPeek({ ...p, title: d.question, right: col.getBoundingClientRect().right, top: el.getBoundingClientRect().top, at: i ?? 0, of: list.length });
    setAskAt(i);
  };
  const ask: AskHover | undefined = list.length && onPeek ? {
    hover: (el) => { askEl.current = el; showAsk(el ? 0 : null); },
    wheel: (by) => { if (askAt === null || list.length < 2) return; showAsk((askAt + by + list.length) % list.length); },
    press: () => { const d = list[askAt ?? 0]; if (!d) return; onPeek?.(null); setAskAt(null); onAsk(d.id); },
  } : undefined;
  const askProps = useAskLine(ask);
  const askedAt = asks.map((d) => d.askedAt).filter(Boolean);
  /* 📊 INFOLINE (J: "without these lines that always mention merging and all that is the space of it"): the card's
     words are what J must act on (its newest question, pictures to look at); else its newest real step, never its
     housekeeping (pushed, waits to merge, tests pass). */
  /* Open, the card shows its newest question right under the line, so the line does not say it a second time. */
  const act = newest ? (full ? "" : cutAt(scrub(priv, newest.question), 110).words) : ""; /* 💬 COORDCHAT: what waits is the cube's count alone; its words are in the coordinator's chat. */
  const leadKeys = (
    <>
      {/* 🔣 ICONSETS (J, 6 Dec: "no need for two question buttons"): the head button, next to the name, is the only one. */}
      {/* 💬 QHUB6 (J, 29 Nov 18:52: "duplicate cube buttons on each panel, keep the one in the top"): the cube is the head's only, next to the name. */}
    </>
  );
  const link = chatLink(chat.id);
  /* The words go to the chat as a press through the Helper, read on its next turn (the same as the coordinator's terminal). */
  const say = async () => {
    const words = text.trim();
    if (!words || !onSay) return;
    const withPics = box.press(words, chat.id, chat.name);
    const r = withPics ? await sendPress(withPics) : await onSay(words);
    setSaid(r || (withPics ? `${SAY_WHEN} Its ${box.pics.length === 1 ? "picture went" : "pictures went"} with it.` : SAY_WHEN));
    if (!r) { setText(""); box.clear(); keptMine("say", words); }
  };
  /* 🎛️ PANEL2: what the chat uses on the PC, as a row at the end of its conversation. */
  const pills = (
    <>
            {/* 💠 POLISH2 (marks 1, 2, 4, 6, 12): no state dot (the pane's colour says it), no area tag, no turns count. The
                long bar says what the chat uses on the PC, and the dot inside it whether the chat is using usage now. */}
            {feeds.pc ? <PcBar chat={chat} cost={cost} heaviest={heaviest} pcKnown={pcKnown} priv={priv} look={barLook} last={cutAt(scrub(priv, chat.history[chat.history.length - 1]?.text || chat.last || ""), 60).words} onOver={(on) => setShares(on ? "all" : null)} /> : null}
            {cost ? cost.kinds.map((k) => {
              const Icon = KIND_ICON[k.kind];
              return (
                <span key={k.kind} data-manager-kind={k.kind} tabIndex={0} title={kindTitle(k)} aria-label={`${KIND_WORD[k.kind]}${k.count > 1 ? `, ${k.count}` : ""}`} className="inline-flex shrink-0 items-center" style={{ color: KIND_TINT[k.kind], cursor: "help", fontSize: 10 }}
                  onMouseEnter={() => setShares(k.kind)} onMouseLeave={() => setShares(null)} onFocus={() => setShares(k.kind)} onBlur={() => setShares(null)}>
                  <Icon style={{ width: 14, height: 14 }} />{k.count > 1 ? <b>{k.count}</b> : null}
                </span>
              );
            }) : null}
    </>
  );
  /* 💬 CHATBOX: the box's parts, drawn in one place (the status lines, the input line, the chat's options). */
  /* 📡 FEEDLINE 3: shut, the feed's three newest lines (its open question last, in red); a press opens the whole feed. */
  const feedAsk = act ? { words: act, props: newest ? askProps : null } : null;
  /* Shut, no housekeeping (INFOLINE, J: "without these lines that always mention merging"); open, every line. */
  const shutLines = feedLines.filter((l) => !isHousekeeping(l.words));
  /* 🪧 PANESTATUS item 1 (J, 7 Dec: "why is this old status rotating line here instead of the new updating 3"): no
     rotating line any more; with no feed lines the head's status sentence says it. */
  const newsLine = shutLines.length || feedAsk
    ? <FeedBox lines={shutLines} open={false} working={glow === "work"} ask={feedAsk} />
    : null;
  /* 🪧 PANESTATUS item 1: the one status sentence on the head (what J must do, else its newest real step, else its job). */
  const status = React.useMemo(() => {
    const s = statusSentence({ state: glow, toMerge: chat.toMerge, sentAt: chat.sentAt, report: chat.report, last: chat.last, note: isStartLine(chat.note) ? "" : chat.note }, { question: newest?.question, pictures: cube }, earlier, { quiet: isHousekeeping, plain: plainWords });
    return { ...s, words: scrub(priv, s.words) };
  }, [glow, chat, newest, cube, earlier, priv]);
  /* 🪧 PANESTATUS item 2: the stop sign on the head, open or shut: while the chat works (or waits on J) it asks it to
     stop (it finishes its line and hands over); otherwise it ends the chat (to the archive, as End did). */
  const [stopSaid, setStopSaid] = React.useState("");
  const runParts = useRunParts(chat.id);
  const stopsNow = isWorkingChat(chat);
  /* 🧩 CPANELQ (J, 9 Dec): the stop square shows only while the chat runs, beside its newest-message time; End left the head. */
  const stopSign = stopsNow ? (
    <StopSign label={`Stop ${chat.name}: it finishes the line it is on, hands over and stops`} said={stopSaid} parts={runParts}
      onPress={() => void post(`${HELPER_ORIGIN}/lanes/press`, stopPress(chat), true).then((r) => setStopSaid(r.ok ? "stopping" : r.says))} />
  ) : null;
  const info = <InfoLine chat={chat} picks={feeds} set={markSet} now={now} age={age} askedAt={askedAt} lead={leadKeys} asked={asked} onEffort={(m, e) => void onModel(m, e)} end={stopSign} />;
  const bar = (
    <>
          {/* Mark 27, then 💠 POLISH2 (16:42, marks 9 and 11): the terminal line, slimmer, one black pill with no box inside
              a box; Note, New chat and Answer are one picture button each, named on hover, beside the send mark. */}
          <form data-manager-bar="" className="flex items-center" style={{ height: 20, background: "transparent", borderRadius: 0, padding: "0 3px 0 9px", gap: 1, textShadow: "none" }} onClick={(e) => e.stopPropagation()} onSubmit={(e) => { e.preventDefault(); void say(); }}>
            {/* 📝 NOTEANSWER: where the › was, what the chat is thinking, until J types here. */}
            <ThinkingLine item={status} typing={!!text}>
            <input data-manager-say="" aria-label={`Say something to ${chat.name}`} value={text} onChange={(e) => box.change(e.target.value)} {...box.keys}
              onKeyDown={(e) => e.stopPropagation()} onKeyUp={(e) => e.stopPropagation()}
              className="min-w-0 flex-1" style={{ boxSizing: "border-box", height: 18, padding: 0, border: 0, background: "transparent", color: "#fff", font: `11.5px ${mono}` }} />
            </ThinkingLine>
            {box.strip}
            <IconKey data-manager-say-as="note" label="Save as a note" look={{ ink: "oklch(0.9500 0.1400 0.00)", edge: "oklch(0.9800 0.1600 278.00)", fill: "oklch(0.8200 0.2600 336.00)" }} on={!!text.trim() && !!onPress} disabled={!text.trim() || !onPress}
              onClick={() => { const w = text.trim(); const withPics = box.press(w, chat.id, chat.name, true); void (withPics ? sendPress(withPics) : onPress!("note", w)).then((r) => { setSaid(r || SAY_WHEN); if (!r) { setText(""); box.clear(); keptMine("note", w); } }); }}><StickyNote style={{ width: 12, height: 12 }} /></IconKey>
            <IconKey data-manager-say-as="new-chat" label="Start a new chat with it" on={!!text.trim() && !!onPress} disabled={!text.trim() || !onPress}
              onClick={() => void onPress?.("new-chat", text.trim()).then((r) => { setSaid(r || SAY_WHEN); if (!r) setText(""); })}><MessageSquarePlus style={{ width: 12, height: 12 }} /></IconKey>
            {q ? <IconKey data-manager-say-as="answer" label="Answer the open question with it" on={!!text.trim()} disabled={!text.trim()}
              onClick={() => void post(ANSWER_URL, { id: q.id, answer: text.trim() }).then((r) => { if (!r.ok) { setSaid(r.says); return; } setSaid("Answered. The coordinator reads it on its next turn."); setText(""); onAnswered?.(q); })}><Reply style={{ width: 12, height: 12 }} /></IconKey> : null}
            <IconKey type="submit" data-manager-say-send="" label="Send: saved for this chat, read on its next turn" look={{ ink: "oklch(0.6200 0.1400 271.00)" }} on={!!text.trim()} disabled={!text.trim()}><CornerDownLeft style={{ width: 12, height: 12 }} /></IconKey>
          </form>
    </>
  );
  /* 🖥 CPANEL6 (J, 6 Dec: "i want the MB information to run in each chat"): this chat program's memory, live. */
  const meta = (
          <>
          <div data-manager-meta="" className="flex flex-wrap items-center gap-x-1.5 gap-y-1" onClick={(e) => e.stopPropagation()}>
            {feeds.model ? <ModelChip chat={chat} asked={asked} priv={priv} onAsk={onModel} /> : null}
            {/* 🪧 PANESTATUS item 2: the MB count and the stop sign sit on the head now, open or shut. */}
            {/* 🚀 STARTER: Stop while it works; "next: …" with Start once a follow-on is prepared; Start on a prepared pane. */}
            <PaneQueue chat={chat} noStop />
            {/* 🔤 CHATTEXT: the chat text's size, font and how J's lines are told apart, beside End (one setting for every terminal). */}
            {/* 🎨 HUEFONT: J removed this key from the chat panes (7 Dec 05:59, 06:00, 06:02); the side board (right-click a part) has its settings. */}
          </div>
          </>
  );
  const body = (
    <>
      {/* The head row, as drawn: name, dot, pill, question, cube at the left; the age always at the right of the first line. */}
      <div data-manager-pane-head="" role="button" tabIndex={0} aria-expanded={full} onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); flipHere(); } }}
        onMouseEnter={() => peekAt(true)} onMouseLeave={() => peekAt(false)} onFocus={() => peekAt(true)} onBlur={() => peekAt(false)}
        className="flex cursor-pointer items-stretch gap-x-2">
        <span data-manager-head-line={full ? "open" : "one"} className={cn("flex min-w-0 flex-1 items-center gap-x-1.5 gap-y-1", full ? "flex-wrap" : "flex-nowrap overflow-hidden")} style={{ minHeight: 20 }}>
          <b data-manager-name="" data-part-look={`head:${chat.id}`} data-manager-product={productNow(chat).code ?? ""} className={cn("min-w-0", !full && "shrink-0 whitespace-nowrap")} style={{ color: "#fff", overflowWrap: full ? "anywhere" : undefined, ...nameFace, lineHeight: 1.1, ...headLook }}
            onMouseEnter={(e) => { const r = e.currentTarget.getBoundingClientRect(); setCard({ x: r.left, y: r.bottom + 4 }); }} onMouseLeave={() => setCard(null)}><NameLabel x={productNow(chat, priv)} short={!full} size={14} href={link} ink={headLook.color} heavy={headLook.fontWeight} /><KitBadge kit={chat.kit} />
            {/* 🔤 PANELFONT: 👎 on a name, shown while the pointer is on it. */}
            {card && !chat.helper ? <NameThumb id={chat.id} code={(chat.code ?? chat.lane ?? "").toUpperCase()} task={summaryOf(chat).job ?? ""} coordinator={chat.runBy ?? ""} /> : null}
            {/* 🧾 PRODUCTS (J, 20 Nov): what the chat made before, oldest first, small icons right after its name (on its line); the name on hover. */}
            {productsBefore(chat).map((p, k) => {
              const said = priv ? `${p.emoji} ${p.code.toUpperCase()}`.trim() : [`${p.emoji} ${p.code}`.trim(), p.title].filter(Boolean).join(" · ");
              return (
                <span key={`${p.code}:${k}`} data-manager-product-old={p.code} tabIndex={0} title={`Made before: ${said}`} aria-label={`Made before: ${said}`}
                  className="inline-flex items-center align-middle" style={{ cursor: "help", opacity: 0.8, marginLeft: 4, fontWeight: 400 }}>
                  <Emoji e={p.emoji || "💬"} size={11} />
                </span>
              );
            })}
          </b>
          {/* 🚨 STUCK: the same red mark as by the chats counter, on the stuck chat's own card. */}
          {chat.stuck ? <StuckMark chats={[chat]} size={11} priv={priv} /> : null}
          {chat.veer ? (
            <span
              data-manager-veer={chat.id}
              title={[
                `Veered from ${chat.veer.fromModel} → Neon`,
                chat.veer.at ? whenOf(chat.veer.at) || chat.veer.at : "",
                chat.veer.reason ? scrub(priv, chat.veer.reason) : "",
              ].filter(Boolean).join(" · ")}
              className="inline-flex shrink-0 items-center gap-1 rounded-full px-1.5 font-bold"
              style={{ height: 17, fontSize: 10, color: "#00e5ff", background: "rgba(0, 229, 255, 0.14)", border: "1px solid rgba(0, 229, 255, 0.5)", textShadow: "none", whiteSpace: "nowrap" }}
            >
              ⚡ {chat.veer.fromModel} → Neon
            </span>
          ) : null}
          {/* 🎛️ PANEL2 (J, 24 Nov: "dont keep these up consuming space at all times … at the very bottom of the converstaion"): the memory bar and its kinds sit at the foot of this chat's own conversation now (`pills`). */}
          {/* ❓ PANEQ2 job 2 (J, 8 Dec 02:56: "make it the question button in each that currently isnt working, that toggles the
              question"): docked, the button shows or hides this pane's questions (a folded pane unfolds to show them). */}
          {/* 🧊 CUBEQ (J, 8 Dec 20:47: "the cube should open my questions … we have too many ways"): docked, the cube is the
              one way in. It shows this pane's questions here (a folded pane unfolds) and opens one in the workspace; a
              press again shuts both. PANEQ2's ? toggle folded into it; the ? stays only where a pane has no boxes. */}
          {boxes ? null : <QuestionsButton count={asks.length} words="" label={labelOf(chat)} onOpen={() => { if (q) onFold?.(); else if (newest) onAsk(newest.id); }} />}
          <CubeButton count={cube} checks={checks} label={chat.name} shown={boxes ? !qHide && full : undefined}
            onOpen={() => { const r = onCube(); if (!boxes) return; if (r === "shut") setQHide(true); else setQHide(false); }} />
          {/* 🪧 PANESTATUS item 1: one status sentence, one line, the whole of it on hover. */}
          {/* 📝 NOTEANSWER (J, 12 Dec: "put the thinking line on the top on the bottom"): the status sentence is the pane's bottom line now. */}
        </span>
      </div>
      {/* 📡 FEEDLINE (J, 26 Nov: "collapsed or not i should always see a line from the terminal describing its work"): one
          running line, newest words at the right; then any extra feeds J ticked on. */}
      {/* 📡 FEEDLINE 2 (J's moves, CTX marks 1 and 2: "Show its newest steps" and the watch line up about 21 px): open,
          the watch line sits right under the head, above the tracker. */}
      {/* 🪟 PANEPOLISH3: the steps show once, in the pane's news line (J: "no need for duplicate lines"). */}
      {full ? <Tick>{(t) => <WatchLine chat={chat} now={t} priv={priv} open hide={hide} steps={false} under={false} />}</Tick> : null}
      {/* 🛰 WORKPEEK: its task list and its background work, as the coordinator's head has them. */}
      {full && !chat.helper && !chat.id.startsWith("pending:") ? <PanePeek id={chat.id} scrub={(s) => scrub(priv, s)} /> : null}
      {/* 📊 INFOLINE: the info line (J's pick A), then the tracker: what J must act on, else the chat's real steps. */}
      {info}
      {/* 📊 STATUSLINE parts 2 and 3: one updating line in the chat's skill colours; a press drops its full list down; its skills ^ under it. */}
      {/* 💬 CHATBOX (J: "when I click the status box drop it down so I get an input line, terminal and options (they
          shouldn't be there unless I open it), and make the boxes the same, just the expanded version"): one box. Shut,
          its status lines only; pressed, the same box grows: history above, the news at its foot, then the input line
          and the chat's options. */}
      {/* 🧩 PANELCLICK (J, 11 Dec 08:56: "clicking lower on it did this and it cant be reclosed, give me only one expand option
          thats for the whole pane"): the box no longer opens on its own from the status lines; it is the open pane's, and a
          press anywhere on the pane (not on a key or the line J types in) opens or closes the whole pane. */}
      {full ? (
        <div data-chat-box="open" data-words={words ? "on" : "off"} className="flex min-w-0 flex-col" style={{ gap: 4 }}>
          {/* 📡 FEEDLINE 3: open, the same feed whole (it scrolls, newest at the bottom), its PC use at its foot. */}
          <div style={chatTextStyle(textPrefs, 11 / 13)} data-card-terminal="" data-manager-pane-past={feedLines.length}>
            <FeedBox lines={feedLines} open working={glow === "work"} ask={feedAsk} maxHeight={OPEN_FEED_H} tail={<li data-card-pills="" className="flex flex-wrap items-center gap-x-1.5 gap-y-1" style={{ marginTop: 3 }}>{pills}</li>} />
          </div>
          {bar}
          {chat.prompt ? (
            <details data-manager-prompt={chat.id} onClick={(e) => e.stopPropagation()} style={{ background: "rgba(47, 123, 255, 0.14)", border: "1px solid rgba(47, 123, 255, 0.4)", borderRadius: 6, padding: "4px 7px", fontSize: 10.5 }}>
              <summary className="cursor-pointer font-bold" style={{ color: "#9fd8ff" }}>Prompt sent · {chat.model || "Worker"}</summary>
              <pre className="m-0 mt-1 whitespace-pre-wrap break-words" style={{ color: "#e8f2ff", fontSize: 10.5, lineHeight: 1.35, fontFamily: "inherit" }}>{scrub(priv, chat.prompt)}</pre>
            </details>
          ) : null}
          {said ? <div data-manager-said="" role="status" style={{ fontSize: 10.5, color: DIM }}>{said}</div> : null}
          {meta}
        </div>
      ) : <div data-chat-box="shut" className="flex min-w-0 flex-col">{newsLine}{/* The thinking line, unless the newest step says the same words. */}{status.words && !feedAsk && shutLines[shutLines.length - 1]?.words.trim() !== status.words.trim() ? <span className="flex min-w-0"><StatusSentence item={status} /></span> : null}</div>}
      {/* ❓ PANEQ2 job 2 (J, 02:59: "more integrated with the status lines above it though so it doesnt look like a whole new
          box"): the questions sit right under the status lines. */}
      {/* 🗳 ROUNDTIDY (J, 9 Dec: "tnis little dropdown is usless, make a pane that is clickable do one thing, close the
          questions or open them, status line should always be visible"): one bar the width of the pane, under the status
          lines (which never fold away); a press anywhere on it opens or closes this chat's questions, nothing else. */}
      {/* 🧩 PANELCLICK (J, 11 Dec: "otherwise questions should be the cube button that extends them down"): the cube is the
          one way in; its questions drop down under the status lines, the pane open or folded. The pink bar is gone. */}
      {boxes && !qHide ? <div data-pane-asks-under="status">{boxes}</div> : null}
      {/* ✨ NEWSHOVER (J, 8 Dec: "whats new updates ... from the chat panes that on hover ... highlights the changed part"). */}
      <PaneAdds code={chat.code || chat.lane} />
      {/* 🎨 PANERIM (J, 4 Dec: "two icons ... keep the one at the top"): no second icon row; the kit badge after the name is the one. */}
      {card ? (() => {
        const sm = summaryOf(chat);
        return (
          <div data-card-hover={chat.id} role="tooltip" className="pointer-events-none fixed z-[80]" style={{ position: "fixed", left: card.x, top: card.y, maxWidth: 240, background: "rgba(8,10,18,.96)", border: "1px solid rgba(255,255,255,.28)", borderRadius: 6, padding: "4px 8px", fontSize: 11, lineHeight: 1.35, color: INK, textShadow: "none", boxShadow: "0 4px 14px rgba(0,0,0,.6)" }}>
            {sm.job ? <div data-card-hover-job="" style={{ color: "#fff" }}>{scrub(priv, sm.job)}</div> : null}
            {sm.stand ? <div data-card-hover-stand="" style={{ color: DIM, fontSize: 10.5 }}>{sm.stand}</div> : null}
          </div>
        );
      })() : null}
      {/* 🪪 CARD mark 7 ("put messages like this in respective chat terminals"): the newest step line (PANEL3) is no longer
          on the card; it is in the chat's own terminal below, with the rest of its steps. */}
      {shares === "all" ? <p data-manager-usage-words={use.on ? "on" : "off"} className="m-0" style={{ fontSize: 10.5, lineHeight: 1.35, color: use.on ? "#b9ffe2" : SOFT, background: "rgba(0,0,0,.45)", borderRadius: 6, padding: "3px 8px" }}>{use.words}{cost && upWords(cost.startedAt, now) ? ` · on your PC: ${upWords(cost.startedAt, now)}` : ""}</p> : null}
      {shares && cost ? <Shares cost={cost} show={shares} of="this chat" priv={priv} /> : null}
      {full ? (
        <>
          {/* 📡 FEEDLINE 2 (J, 26 Nov: "they should all display the same things"): no "needs you · 2 to look at" line on
              some cards only; the tracker's state icon, the head's question and cube counts say it on every card. */}
          {/* 💬 QHUB5 Part 2 (J, 29 Nov: "remove the question round controls that you put over everything i just want them
              in one place at the bottom of the most recent message of the coordinator right below its text"): no question
              in the pane; every one sits under the coordinator's newest message. (Mark 27's in-place question was here.) */}
          {boxes ? null : QUESTIONS_IN_PANES && q ? (
            <div data-manager-pane-question={q.id} data-in-place="1" onClick={(e) => e.stopPropagation()} style={{ background: "rgba(0,0,0,.34)", borderRadius: 8, padding: "8px 9px", borderLeft: "3px solid #fff" }}>
              <QuestionPage key={q.id} d={q} at={list.indexOf(q)} of={list.length} label={askerName(chat, priv)} who={labelOf(chat)} by={chat} now={now} width={width} back="▴ Fold"
                onBack={() => onFold?.()} onStep={(by) => { const n = list[list.indexOf(q) + by]; if (n) onAsk(n.id); }} onAnswered={(d) => onAnswered?.(d)} onSlides={onSlides ? () => onSlides(q.id) : undefined} onDelete={onDelete} />
            </div>
          ) : newest ? (
            <span className="flex items-start gap-1.5">
            <button type="button" data-manager-pane-question={newest.id} title="Open this question here" onClick={(e) => { e.stopPropagation(); onAsk(newest.id); }}
              className="m-0 min-w-0 flex-1 text-left font-bold" style={{ fontSize: 12.5, lineHeight: 1.3, color: "#fff", background: "rgba(0,0,0,.28)", borderRadius: 6, padding: "4px 8px", borderLeft: "3px solid #fff", overflowWrap: "anywhere" }}>
              {newest.question}
            </button>
            {/* 🏠 HOMEFIX item 3: Delete (with Undo) here too. */}
            <DeleteQuestion id={newest.id} title={newest.question} />
            </span>
          ) : null}
          {/* 🪧 PANESTATUS item 1 (J: "the status sentence on the bottom is poor and its in the wrong place"): it is the head's sentence now. */}
          {/* 📥 DOWNLOAD: the files this chat finished, one card each; it asks before saving. */}
          {chat.files?.length ? <DownloadCard files={chat.files} from={labelOf(chat)} /> : null}
          {/* 🎞 GENFEED: what this chat asked to have generated, queued and run from here; results feed in below. */}
          {chat.helper ? null : <GenFeed lane={(chat.code ?? chat.lane ?? "").toUpperCase()} />}
          <div className="flex flex-wrap items-start gap-x-2 gap-y-1" style={{ display: chat.history.length && more ? undefined : "none" }}>
            {chat.history.length && more ? (
              <details data-manager-history="" style={{ fontSize: 11, color: SOFT }} onClick={(e) => e.stopPropagation()}>
                <summary className="cursor-pointer" style={{ color: "#9fe3ff" }}>Timeline · {chat.history.length}</summary>
                <ol className="m-0 mt-1 flex list-none flex-col gap-0.5 p-0">{[...chat.history].reverse().slice(0, 12).map((h, i) => <li key={i}><span style={{ color: DIM }}>{whenOf(h.at)}</span> <KitText text={scrub(priv, h.text)} /></li>)}</ol>
              </details>
            ) : null}
          </div>
          {/* 🛞 DRIVE (J, 28 Nov: "SHOW ME what theyre doing"): open, its work in your Builder as numbered lines, lit as each runs. */}
          <DriveWatch pane={chat.id} />
        </>
      ) : null}
    </>
  );
  const frame: React.CSSProperties = {
    boxSizing: "border-box", borderRadius: RING.paneRadius, border: `${RING.pane + 1}px solid ${colour}`, padding: full ? "10px 12px 10px" : "7px 12px",
    display: "flex", flexDirection: "column", gap: 4, flexShrink: 0, ["--pane-tone" as string]: kitTone ?? "#f6f1ff",
    /* 🖥 CPANEL6c: this pane's font and size reach every line in it. */
    ["--pane-font" as string]: CHAT_FONTS[textPrefs.font].family, ["--pane-scale" as string]: String(textPrefs.size / 13), ...(ownText ? { ["--pane-font-own" as string]: CHAT_FONTS[textPrefs.font].family } : {}),
    boxShadow: shown ? `0 0 0 2px #fff, 0 0 22px ${colour}` : "0 2px 5px rgba(0,0,0,.5)",
  };
  const tell = { "data-pane-look": looks.pane, "data-manager-pane": chat.id, "data-chat-tone": own ?? colour, "data-state": chat.state, "data-glow": glow, "data-open": full ? "1" : "0", "data-shown": shown ? "1" : "0", "data-pinned": pinned ? "1" : "0", "data-peek": peek ? "1" : undefined };
  const point = { onMouseEnter: () => onPoint(chat.id), onMouseLeave: () => onPoint(null) };
  /* 🧩 PANELCLICK (J, 11 Dec 08:56: "clicking directly on the chat pane doesnt do anything"): one press anywhere on the pane
     opens or closes it whole; keys, links, the line J types in, the questions and words being selected keep their own press. */
  const paneClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.defaultPrevented || e.button !== 0) return;
    const t = e.target instanceof Element ? e.target : null;
    const own = t?.closest(PANE_KEEPS);
    if (own && own !== e.currentTarget && e.currentTarget.contains(own) && !own.hasAttribute("data-manager-pane-head")) return;
    if ((window.getSelection()?.toString() ?? "").trim()) return;
    flipHere();
  };
  /* 🪟 PANEPOLISH (J, 29 Nov: "these gray panels need to go"): every state has a glowing face; a parked or idle chat is no grey slab. */
  return <Block boxRef={me} kind={face.kind} turn={face.turn} tone={face.tone} fill={oppositeDark(headLook.color ?? own)} seed={chat.id} at={at} {...tell} {...point} onClick={paneClick} data-pane-press={full ? "close" : "open"} style={{ ...frame, cursor: "pointer" }}>{rimPrefs.on ? <span aria-hidden style={{ position: "absolute", inset: full ? "-10px -12px" : "-7px -12px", pointerEvents: "none", zIndex: 0 }}><RimLight state={glow} lastSeen={chat.lastSeen} sentAt={chat.sentAt} prefs={rimPrefs} now={now} id={chat.id} /></span> : null}{body}{QUESTIONS_IN_PANES && full && questionCard ? questionCard : null}</Block>;
}

/**
 * 🧩 SETPICK (J, 26 Nov 2026: "a better way of seeing which questions i have open are associated with the ones of a chat
 * with the icon in the corner maybe or a coordinator pane housing the question above the showcase of options"): whose
 * question this is, as that chat's own pane: its icon, code word and state colour, then the question whole (`children`).
 */
function AskedBy({ chat, who, children }: { chat?: LaneChat; who: string; children: React.ReactNode }) {
  const face = chat ? paneFace(chat.state) : null, kind = face?.kind ?? null;
  const tone = useChatColour(chat);
  const head = (
    <div data-manager-owner-head="" className="flex min-w-0 items-center gap-2" style={{ fontSize: 12.5, lineHeight: 1.2 }}>
      {chat ? <span aria-hidden className="shrink-0 rounded-full" style={{ width: 8, height: 8, background: STATE_COLOUR[chat.state], boxShadow: `0 0 6px ${STATE_COLOUR[chat.state]}` }} /> : null}
      <b data-manager-owner-name="" className="min-w-0 truncate" style={{ color: "#fff" }}>{chat ? <NameLabel x={chat} size={13} /> : who || "the coordinator"}</b>
      {/* 🗳 ROUNDTIDY2 (J, 10 Dec, drag mode: Remove "done · asks"): the name alone. */}
    </div>
  );
  const pad = { padding: "8px 8px 9px" };
  if (chat && face && kind) return <Block kind={kind} turn={face.turn} tone={face.tone} seed={`owner:${chat.id}`} data-manager-owner={chat.id} data-manager-owner-state={chat.state} data-chat-tone={tone ?? ""} className="flex shrink-0 flex-col gap-1 rounded-lg" style={pad}>{head}{children}</Block>;
  return <div data-manager-owner={chat?.id ?? ""} data-manager-owner-state={chat?.state ?? ""} className="flex shrink-0 flex-col gap-1 rounded-lg" style={{ ...pad, background: "rgba(0,0,0,.45)", border: "1px solid rgba(255,255,255,.16)", textShadow: EDGE }}>{head}{children}</div>;
}

/** 🧊 CUBEQ: the slide (workspace view) of one waiting question or round: its picture slide, else its words. */
function askSlide(a: Ask, chat: LaneChat, feed: LanesFeed | null, slides: Slide[]): Slide {
  const sl = slides.find((x) => x.id === a.id);
  if (sl) return sl;
  const who = (feed ? chatsAbout(feed, a.kind === "round" ? a.r.lane : (a.d.askedBy || a.d.about))[0] : undefined) ?? chat;
  return a.kind === "question" ? { kind: "question", id: a.id, title: a.d.question, who: who.name, chat: who, d: a.d } : { kind: "round", id: a.id, title: a.r.title, who: who.name, chat: who, r: a.r };
}

/** A question whole, over its coordinator's column (rules §5): everything needed to answer, every Choose showing. */
function QuestionPage({ d, at, of, label, who, chat, by, now, width, back = "◂ Back to the chats", base = "", onBack, onStep, onAnswered, onSlides, onDelete }: { d: Decision; at: number; of: number; label: string; who: string; /** 🎨 CHATLOOK: the chat that asks, for the "asked by" line only (in its own pane). */ by?: LaneChat; /** 🧩 SETPICK: shown away from its chat's pane, the question sits in that chat's pane here. */ chat?: LaneChat; now: number; width: number; back?: string; /** 💬 QHUB3: where pictures are read; with it each option shows its picture. */ base?: string; onBack: () => void; onStep: (by: number) => void; onAnswered: (d: Decision) => void; /** Open the pictures full screen on the board, on option `key` when given. */ onSlides?: (key?: string) => void; onDelete?: (id: string) => void }) {
  const [busy, setBusy] = React.useState(false);
  const [said, setSaid] = React.useState("");
  const [text, setText] = useDraft(`qpage:${d.id}`);
  const [ask, setAsk] = useDraft(`qpage:${d.id}:ask`);
  const [askedFor, setAskedFor] = React.useState(d.ask);
  /* 💬 QHUB4 Part 2 (J, 29 Nov: "make it multi selectable"): Choose adds to the picks; one Send answers with all of them. */
  const multi = d.multi !== false;
  const press = async (answer: string) => {
    if (busy || !answer.trim()) return;
    setBusy(true); setSaid("");
    const r = await post(ANSWER_URL, { id: d.id, answer });
    setBusy(false);
    if (!r.ok) { setSaid(r.says); return; }
    onAnswered(d);
  };
  const tweak = async () => {
    const w = ask.trim();
    if (busy || !w) return;
    setBusy(true); setSaid("");
    /* 🎯 PANELPICKS: the option on screen goes with the Tweak, as the swap view's own Tweak does. */
    const sh = useShownOption.getState().shown;
    const r = await post(ASK_URL, { id: d.id, ask: sh && sh.id === d.id ? `${sh.key.toUpperCase()} (${sh.label}): ${w}` : w });
    setBusy(false);
    if (!r.ok) { setSaid(r.says); return; }
    setAskedFor(w); setAsk("");
  };
  const across = Math.max(1, Math.min(d.options.length, Math.floor(width / 260)));
  const field: React.CSSProperties = { boxSizing: "border-box", minWidth: 0, flex: 1, height: 26, padding: "0 10px", borderRadius: 8, border: "1px solid rgba(255,255,255,.28)", background: "rgba(0,0,0,.5)", color: "#fff", font: `12px ${mono}` };
  const small: React.CSSProperties = { height: 26, padding: "0 10px", borderRadius: 8, fontSize: 11.5, fontWeight: 700, color: INK, background: "rgba(255,255,255,.14)", border: "1px solid rgba(255,255,255,.3)" };
  return (
    <article data-manager-question={d.id} className="flex flex-col gap-2" style={{ color: INK, opacity: busy ? 0.75 : 1 }}>
      <div className="flex flex-wrap items-center gap-2" style={{ fontSize: 11.5 }}>
        <button type="button" data-manager-back="" style={small} onClick={onBack}>{back}</button>
        <span data-manager-question-at="" style={{ color: SOFT }}>Question {at + 1} of {of}{label ? ` · ${label}` : ""}</span>
        <span className="ml-auto flex gap-1">
          {onDelete ? <DeleteButton id={d.id} what="question" onDelete={onDelete} /> : null}
          <button type="button" data-manager-prev="" disabled={at <= 0} style={{ ...small, opacity: at <= 0 ? 0.4 : 1 }} onClick={() => onStep(-1)}>◀ Prev</button>
          <button type="button" data-manager-next="" disabled={at >= of - 1} style={{ ...small, opacity: at >= of - 1 ? 0.4 : 1 }} onClick={() => onStep(1)}>Next ▶</button>
        </span>
      </div>
      {chat
        ? <AskedBy chat={chat} who={who}><h3 data-manager-question-words="" className="m-0 font-bold" style={{ fontSize: 21, lineHeight: 1.25, color: "#fff", textShadow: EDGE }}>{d.question}</h3></AskedBy>
        : <h3 data-manager-question-words="" className="m-0 font-bold" style={{ fontSize: 21, lineHeight: 1.25, color: "#fff", textShadow: EDGE }}>{d.question}</h3>}
      <p className="m-0" style={{ fontSize: 11, color: DIM }}>{d.carried || carriedWords(d, who) || ((chat ?? by) ? <>asked by <span data-manager-asked-by={(chat ?? by)!.id}><NameLabel x={(chat ?? by)!} size={10} /></span></> : `asked by ${who || d.about || "the coordinator"}`)}{d.asked ? ` · ${whenOf(d.asked)} (${ageOf(d.asked, now)} ago)` : ""}</p>
      <dl data-manager-question-whole="" className="m-0 grid gap-x-2 gap-y-0.5" style={{ gridTemplateColumns: "3.2em 1fr", fontSize: 12, lineHeight: 1.3, color: SOFT }}>
        {d.what ? <><dt className="font-bold text-white">What</dt><dd className="m-0">{d.what}</dd></> : null}
        {d.why ? <><dt className="font-bold text-white">Why</dt><dd className="m-0">{d.why}</dd></> : null}
        {d.how ? <><dt className="font-bold text-white">How</dt><dd className="m-0">{d.how}</dd></> : null}
      </dl>
      {/* A question with pictures: they need the whole view, one press away. */}
      {onSlides && hasPictures(d) ? <button type="button" data-manager-open-slides={d.id} className="self-start rounded-md font-black" style={{ padding: "3px 12px", fontSize: 12, color: "#04121c", background: "#fff", textShadow: "none" }} onClick={() => onSlides()}>Compare the pictures across the screen</button> : null}
      {d.context ? <details data-manager-question-background="" style={{ fontSize: 12, color: SOFT }}><summary className="cursor-pointer" style={{ color: "#9fe3ff" }}>Background</summary><p className="m-0 mt-1 whitespace-pre-wrap">{d.context}</p></details> : null}
      <div data-manager-options={across} className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${across}, minmax(0, 1fr))` }}>
        {d.options.map((o, i) => (
          <Block key={o.key} kind={o.pick ? "verdant" : "azure"} seed={`${d.id}:${o.key}`} at={i} data-manager-option={o.key} {...hoverTake(o)} className="flex flex-col gap-1 rounded-lg" style={{ padding: "11px 13px 11px" }}>
            {/* 💬 QHUB3 (J, 29 Nov): the option's picture; a press opens it full screen on the board, where ‹ › swap the others. */}
            {base && o.picture && pictureKind(o.picture) === "image" ? (
              <button type="button" data-manager-option-picture={o.key} title={onSlides ? "Full screen on the board: ‹ › swap the others" : o.label} disabled={!onSlides} onClick={() => onSlides?.(o.key)} style={{ display: "block", width: "100%", padding: 0, border: 0, background: "none", cursor: onSlides ? "zoom-in" : "default" }}>
                <SafePicture src={pictureUrl(base, o.picture)} alt={o.label} style={{ display: "block", width: "100%", aspectRatio: "3 / 2", objectFit: "contain", borderRadius: 4, background: "rgba(0,0,0,.4)" }} />
              </button>
            ) : null}
            {/* 🧩 CPANELQ (J, 9 Dec: "redesign these boxes and fonts … the choices are poorly explained"): letter, label, then its words, then Pick, each on its own line. */}
            <div data-manager-option-body={o.key} className="flex flex-col" style={{ gap: 5, fontFamily: SANS_Q }}>
            <span className="flex items-start gap-2" style={{ fontSize: 13.5, lineHeight: 1.3, fontWeight: 700, textShadow: "none" }}><b aria-hidden className="grid shrink-0 place-items-center rounded" style={{ width: 20, height: 20, fontSize: 11.5, fontWeight: 900, color: "#04121c", background: "#fff" }}>{o.key.toUpperCase()}</b><span className="min-w-0">{optionLabel(o.key, o.label)}{o.pick ? <span data-manager-pick="" className="ml-1 rounded-full px-1.5 font-bold" style={{ fontSize: 10, color: "#04140b", background: STATE_COLOUR.done, textShadow: "none" }}>pick</span> : null}</span>
</span>
            {o.desc ? <span data-manager-option-words={o.key} style={{ fontSize: 12, lineHeight: 1.45, color: "#e6e0f5", textShadow: "none" }}>{o.desc}</span> : null}
            <span className="mt-auto self-start"><VerdictButtons question={d.id} option={o.key} words={!d.options.some((x) => !!(x.picture || x.glb))} disabled={busy} size="tiny" subject={`${d.question ?? ""} ${o.label}`} /></span>
            </div>
          </Block>
        ))}
      </div>
      <SendRound id={d.id} title={d.question} several={multi} onPicks={async (p) => { const r = await post(ANSWER_URL, { id: d.id, answer: Object.values(p).flat().join(", ") }); if (!r.ok) return /^Not/.test(r.says) ? r.says : `Not sent: ${r.says}`; onAnswered(d); return ""; }} />
      <form className="flex gap-1.5" onSubmit={(e) => { e.preventDefault(); void press(text); }}>
        <input data-manager-type="" aria-label={`Or type an answer to: ${d.question}`} placeholder="Or type an answer" value={text} onChange={(e) => setText(e.target.value)} style={field} />
        <button type="submit" disabled={busy || !text.trim()} style={{ ...small, opacity: busy || !text.trim() ? 0.5 : 1 }}>Send</button>
      </form>
      <form className="flex gap-1.5" onSubmit={(e) => { e.preventDefault(); void tweak(); }}>
        <input data-manager-tweak="" aria-label="New options, because" placeholder="New options, because…" value={ask} onChange={(e) => setAsk(e.target.value)} style={field} />
        <button type="submit" disabled={busy || !ask.trim()} style={{ ...small, opacity: busy || !ask.trim() ? 0.5 : 1 }}>Ask</button>
      </form>
      {askedFor ? <p data-manager-asked-for="" className="m-0" style={{ fontSize: 11.5, color: "#9fe3ff" }}>Asked for new options: <span style={{ color: SOFT }}>{askedFor}</span></p> : null}
      {said ? <p data-manager-question-said="" role="status" className="m-0" style={{ fontSize: 12, color: "#ffc9c9" }}>{said}</p> : null}
    </article>
  );
}

/** One thing in a chat's "To look at" stack: a picture round or an open question; `slide` when it has pictures to show on the right. */
interface LookItem { id: string; kind: "round" | "question"; title: string; src: string; pictures: number; slide: boolean }
/**
 * 🧩 SETPICK 3, part B (J, 26 Nov: "the questions to be grouped by a single thumbnail where it says open in the pane,
 * when you hover it shows you how many there are … scrollwheel slides them in from the side once per line scrolled
 * (only one in frame at a time), hovering it should open the grid like on the right unless i hover another, clicking it
 * uses that entire space on the right instead of the grid and you can go back to grid by clicking on the left side
 * preview thumbnail open /delete thing which should also have the +line"): a chat's open rounds and questions as ONE
 * card. The pointer over it shows how many there are and opens the one in the middle as its grid on the right; a press
 * fills the right with it; a press again goes back to the grid. Under the picture: Open, Delete and + line.
 *
 * Part D, item 10 (J, about 7:25 pm, newer: "that slideshow scrollfrom the side and you can only see 1 in the middle ur
 * on and the 2 on the sides a little out at once"): a slideshow. The one J is on sits in the middle, whole; the one
 * before and the one after peek in a little at each side. The wheel or the arrow keys move one step; a press on a
 * peeking one steps to it.
 */
/** The slideshow's measures, as shares of the frame: the middle one's width, and the gap between two. The rest is the peek. */
const LOOK_MID = 0.8, LOOK_GAP = 0.03;
function LookStack({ chat, items, shown, filled, onShow, onFill, onQuestion, onLine, onDelete }: { chat: LaneChat; items: LookItem[]; shown: string | null; filled: boolean; onShow: (id: string) => void; onFill: (id: string, on: boolean) => void; onQuestion: (id: string) => void; onLine: (id: string) => void; onDelete: (id: string) => void }) {
  const [at, setAt] = React.useState(0);
  const [over, setOver] = React.useState(false);
  const frame = React.useRef<HTMLDivElement>(null);
  const n = items.length, i = Math.min(at, n - 1), it = items[i];
  /* One step along: the next one comes to the middle, and (the pointer on the card) its grid opens on the right. */
  const step = (by: number) => {
    const to = Math.max(0, Math.min(n - 1, i + by));
    if (to === i) return;
    setAt(to);
    const next = items[to];
    if (over && next?.slide) onShow(next.id);
  };
  const live = React.useRef({ i, n, step });
  live.current = { i, n, step };
  React.useEffect(() => {
    const el = frame.current;
    if (!el) return;
    let last = 0;
    /* One a wheel step, and the page behind does not scroll while the pointer is on the card. */
    const wheel = (e: WheelEvent) => {
      const L = live.current;
      if (L.n < 2) return;
      e.preventDefault(); e.stopPropagation();
      if (Math.abs(e.deltaY) < 4 || Date.now() - last < 160) return;
      last = Date.now();
      L.step(e.deltaY > 0 ? 1 : -1);
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, []);
  if (!it) return null;
  const isFilled = filled && shown === it.id;
  const press = () => { if (it.slide) onFill(it.id, !isFilled); else onQuestion(it.id); };
  const white: React.CSSProperties = { padding: "3px 12px", fontSize: 12, color: "#04121c", background: "#fff", textShadow: "none" };
  const quiet: React.CSSProperties = { padding: "3px 10px", fontSize: 12, color: INK, background: "rgba(255,255,255,.14)", border: "1px solid rgba(255,255,255,.3)", textShadow: "none" };
  return (
    <div data-look-stack={n} data-look-at={i} data-look-item={it.id} data-look-filled={isFilled ? "1" : "0"} data-manager-round={it.kind === "round" ? it.id : undefined} data-manager-round-away="" className="flex flex-col gap-1.5 rounded-lg"
      style={{ padding: 8, background: "rgba(0,0,0,.35)", border: `1px solid ${shown === it.id ? STATE_COLOUR[chat.state] : "rgba(255,255,255,.16)"}` }}
      /* ❓ QFIX item 3: pointing only lights it; a press shows it. */ onMouseEnter={() => setOver(true)} onMouseLeave={() => setOver(false)}>
      <div ref={frame} data-look-frame="" tabIndex={0} role="group" aria-roledescription="slideshow" aria-label={`${n} to look at; ${i + 1} is in the middle. Arrow keys or the wheel move one step.`}
        onKeyDown={(e) => { if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); e.stopPropagation(); step(e.key === "ArrowRight" ? 1 : -1); } }}
        className="relative overflow-hidden rounded-md" style={{ aspectRatio: "16 / 9", background: "rgba(0,0,0,.5)", outline: "none" }}>
        {/* Every one in a row; the row slides so the one J is on is in the middle, its neighbours a little in at each side. */}
        <div data-look-track="" className="absolute inset-y-0 left-0 flex w-full" style={{ gap: `${LOOK_GAP * 100}%`, transform: `translateX(${((1 - LOOK_MID) / 2 - i * (LOOK_MID + LOOK_GAP)) * 100}%)`, transition: "transform .22s ease-out" }}>
          {items.map((x, k) => {
            const pos = k === i ? "mid" : Math.abs(k - i) === 1 ? "side" : "off";
            return (
              <button key={x.id} type="button" data-look-thumb={x.id} data-look-pos={pos} tabIndex={pos === "mid" ? 0 : -1} aria-hidden={pos === "off" ? true : undefined}
                aria-label={pos === "mid" ? (isFilled ? `Back to the grid: ${x.title}` : `Open: ${x.title}`) : `Go to: ${x.title}`} title={pos === "mid" ? (x.slide ? (isFilled ? "Back to the grid" : "Fill the right side with this one") : "Open this question") : x.title}
                onClick={() => (k === i ? press() : step(k - i))}
                className="block h-full shrink-0 overflow-hidden rounded-md p-0" style={{ flex: `0 0 ${LOOK_MID * 100}%`, border: 0, background: "#000", cursor: "pointer", opacity: pos === "mid" ? 1 : 0.5, transition: "opacity .22s" }}>
                {x.src ? <SafePicture src={x.src} alt={x.title} style={{ display: "block", width: "100%", height: "100%", objectFit: "cover" }} />
                  : <span className="grid h-full place-items-center px-3 text-center" style={{ fontSize: 12, lineHeight: 1.3, color: INK }}>{x.title}</span>}
              </button>
            );
          })}
        </div>
        <span className="pointer-events-none absolute left-1.5 top-1.5"><Emoji e={labelParts(chat).emoji || (chat.emoji ?? "").trim() || "💬"} size={12} /></span>
        {/* How many there are, while the pointer is on it. */}
        {over ? <span data-look-count="" className="pointer-events-none absolute right-1.5 top-1.5 rounded-full font-bold" style={{ padding: "1px 8px", fontSize: 11.5, color: "#04121c", background: "#fff", textShadow: "none" }}>{i + 1} of {n}{n > 1 ? " · scroll" : ""}</span> : null}
      </div>
      <span data-look-title="" className="truncate font-bold" title={it.title} style={{ fontSize: 12.5, color: "#fff" }}>{it.title}{it.pictures ? <span style={{ fontWeight: 400, color: SOFT }}> · {it.pictures} pictures</span> : null}</span>
      <div className="flex items-center gap-1.5">
        <button type="button" data-manager-round-open={it.id} data-look-open={it.id} className="shrink-0 rounded-md font-black" style={white} title={it.slide ? "Fill the right side with this one" : "Open this question"} onClick={press}>{isFilled ? "▦ Grid" : "Open ▸"}</button>
        <button type="button" data-look-line={it.id} className="shrink-0 rounded-md font-bold" style={quiet} title="Type a line about this one, for its chat" onClick={() => onLine(it.id)}>+ line</button>
        <span className="flex-1" />
        <DeleteButton id={it.id} what={it.kind === "round" ? "picture round" : "question"} onDelete={onDelete} />
      </div>
    </div>
  );
}

/* 🧩 SETPICK 4 part F1 (J's mark 1, 27 Nov: "the terminal should be inside this coordinator box not under the question,
   wasting space"): the chat's line box that SETPICK 3 put under an open round is gone; the column's own message box
   addresses that chat while its round is open (`toChat` on MessageVoid). */

/** The cube opened over the column: the things to look at, and the picture rounds (which open as slides). */
function CubePage({ feed, chat, asks: waiting, onAsk, base, away, picked = null, onPick, onBack, onSlide, onCheck, onChoose, onDelete, slides = [] }: { /** 🧩 SETPICK 3: the open slides (for each one's thumbnail), and what the one card's presses do. */ slides?: Slide[]; /** 🧩 SETPICK 4 part G: what this cube holds, newest first (`cubesOf`), and how a question of it opens. */ asks: Ask[]; onAsk?: (id: string) => void; feed: LanesFeed; chat: LaneChat; base: string; away?: boolean; picked?: string | null; onPick?: (id: string) => void; onBack: () => void; onSlide: (id: string) => void; onCheck: (id: string) => Promise<string>; onChoose: (roundId: string, key: string) => Promise<string>; onDelete: (id: string) => void }) {
  const { checks } = cubeOf(feed, chat);
  const rounds = React.useMemo(() => waiting.flatMap((a) => (a.kind === "round" ? [a.r] : [])), [waiting]);
  const [said, setSaid] = React.useState<Record<string, string>>({});
  /* 🧩 SETPICK 4 part G2 (J, 27 Nov: "sorted by most recent first"): every open question and round on this cube in one
     list, newest first (the order `cubesOf` gives), questions of finished chats included. */
  const items = React.useMemo<LookItem[]>(() => {
    const byId = new Map(slides.map((x) => [x.id, x] as const));
    return waiting.map((a): LookItem => {
      const sl = byId.get(a.id);
      return a.kind === "round" ? { id: a.id, kind: "round", title: a.r.title, src: sl ? pickPicture(sl, base) : "", pictures: a.r.options.length, slide: !!sl }
        : { id: a.id, kind: "question", title: a.d.question, src: sl ? pickPicture(sl, base) : "", pictures: sl ? a.d.options.filter((o) => !!o.picture).length : 0, slide: !!sl };
    });
  }, [slides, waiting, base]);
  const small: React.CSSProperties = { height: 26, padding: "0 10px", borderRadius: 8, fontSize: 11.5, fontWeight: 700, color: INK, background: "rgba(255,255,255,.14)", border: "1px solid rgba(255,255,255,.3)" };
  return (
    <article data-manager-cube-page={chat.id} className="flex flex-col gap-2" style={{ color: INK }}>
      <div className="flex items-center gap-2"><button type="button" data-manager-back="" style={small} onClick={onBack}>◂ Back to the chats</button><span data-manager-cube-owner="" style={{ fontSize: 11.5, color: SOFT }}>To look at · <NameLabel x={chat} size={11} /></span></div>
      {/* 💬 CARDLINE item 3: the "Looks right" confirmation checks are gone; 🧪 SANDBOXQ 3: a lane's own try list (a jar, Blender takes) shows here as things to try. */}
      {checks.length ? (
        <Block kind="lantern" seed={`try-${chat.id}`} at={0} data-manager-tries={checks.length} className="flex flex-col gap-1 rounded-lg" style={{ padding: "9px 12px" }}>
          <b style={{ fontSize: 12.5 }}>To try ({checks.length})</b>
          {checks.map((c) => <span key={c.id} data-manager-try={c.id} style={{ fontSize: 12, lineHeight: 1.35 }}>✓ {c.what}</span>)}
        </Block>
      ) : null}
      {/* 🔀 SWAP (J, 7:55 pm: "they should match the one open … the images also shouldnt stay within the coordinator panel"):
          docked, a round is one line here and opens in place of the board, the same view as everywhere else. */}
      {/* 🧩 SETPICK 4 part G: undocked, the cube's written questions too, newest first, each opening as its question. */}
      {away ? null : waiting.flatMap((a, i) => (a.kind === "question" ? [(
        <Block key={a.id} kind="lantern" seed={a.id} at={i} data-manager-cube-question={a.id} className="flex items-center gap-2 rounded-lg" style={{ padding: "9px 12px" }}>
          <span className="min-w-0 flex-1" style={{ fontSize: 12.5, lineHeight: 1.3 }}>{a.d.question}</span>
          {onAsk ? <button type="button" data-manager-cube-question-open={a.id} className="shrink-0 rounded-md font-black" style={{ padding: "3px 12px", fontSize: 12, color: "#04121c", background: "#fff", textShadow: "none" }} onClick={() => onAsk(a.id)}>Open ▸</button> : null}
        </Block>
      )] : []))}
      {/* Mark 45: a pressed cube is one wide column: each round's words and choices on the left, its pictures on the right half. */}
      {away ? null : rounds.map((r, i) => (
        <Block key={r.id} kind="azure" seed={r.id} at={i} data-manager-round={r.id} className="grid gap-3 rounded-lg" style={{ padding: "11px 13px 11px", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)" }}>
          <div data-manager-round-words="" className="flex min-w-0 flex-col gap-1.5">
            <span className="flex items-start gap-2"><span className="min-w-0 flex-1" style={{ fontSize: 13, fontWeight: 700 }}>{r.title}</span><DeleteButton id={r.id} what="picture round" onDelete={onDelete} /></span>
            {/* 🧩 SETPICK: a several-set round lists each set under its own line; each takes its own choice. */}
            {r.sets.map((set) => (
              <React.Fragment key={set.key}>
                {isMultiSet(r) ? <span data-manager-round-set={set.key} data-manager-round-set-chosen={set.chosen} className="mt-1 flex items-center gap-2" style={{ fontSize: 12, fontWeight: 700, color: "#9fe3ff" }}><span className="min-w-0 flex-1">{set.label}</span><span className="shrink-0" style={{ color: set.chosen ? STATE_COLOUR.done : RED }}>{set.chosen ? `✓ ${set.options.includes(set.chosen) ? set.chosen.toUpperCase() : r.closedWhy ?? "answered"}` : "choose one"}</span></span> : null}
                {r.options.filter((o) => set.options.includes(o.key)).map((o) => { const on = isMultiSet(r) && set.chosen === o.key; return (
                  <span key={o.key} className="flex flex-wrap items-start gap-2" style={{ fontSize: 12 }}>
                    <b>{o.key.toUpperCase()}</b><span className="min-w-0 flex-1">{bareLabel(o)}{(isMultiSet(r) ? set.pick : r.pick) === o.key ? <span className="ml-1 rounded-full px-1.5 font-bold" style={{ fontSize: 10, color: "#04140b", background: STATE_COLOUR.done, textShadow: "none" }}>pick</span> : null}{on ? <span data-round-chosen="" className="ml-1 rounded-full px-1.5 font-bold" style={{ fontSize: 10, color: "#04140b", background: STATE_COLOUR.done, textShadow: "none" }}>✓ Chosen</span> : null}</span>
                    <VerdictButtons question={isMultiSet(r) ? `${r.id}/${set.key}` : r.id} option={o.key} size="tiny" subject={`${r.title} ${o.label}`} />
                  </span>
                ); })}
              </React.Fragment>
            ))}
            <SendRound id={r.id} title={r.title} onPicks={async (p) => { for (const keys of Object.values(p)) { const x = await onChoose(r.id, keys.join(", ")); if (/^Not/.test(x)) return x; } return ""; }} />
            <button type="button" data-manager-open-slides={r.id} className="self-start rounded-md font-bold underline" style={{ fontSize: 11.5, color: "#9fe3ff" }} onClick={() => onSlide(r.id)}>Across the whole screen</button>
            {said[r.id] ? <span role="status" style={{ fontSize: 11, color: SOFT }}>{said[r.id]}</span> : null}
          </div>
          <div data-manager-round-pictures="" className="flex min-w-0 flex-col gap-1.5">
            {r.options.map((o) => pictureKind(o.picture) === "image"
              /* 🎨 ICONS (J, 28 Nov 01:38): a press on a picture opens its round on the board, where it zooms, not in a void. */
              ? <figure key={o.key} className="m-0"><button type="button" data-manager-round-picture={o.key} title="Open on the board: zoom with the wheel" onClick={() => onSlide(r.id)} style={{ display: "block", width: "100%", padding: 0, border: 0, background: "none", cursor: "zoom-in" }}><SafePicture src={pictureUrl(base, o.picture)} alt={o.label} style={{ display: "block", width: "100%", aspectRatio: "3 / 2", objectFit: "contain", borderRadius: 4 }} /></button><figcaption style={{ fontSize: 10.5, color: SOFT }}>{o.key.toUpperCase()} · {bareLabel(o)}</figcaption></figure>
              : <span key={o.key} className="grid place-items-center rounded" style={{ aspectRatio: "3 / 2", background: "rgba(0,0,0,.5)", fontSize: 11 }}>{o.label}</span>)}
          </div>
        </Block>
      ))}
      {!checks.length && !(away ? items.length : waiting.length) ? <p className="m-0" style={{ fontSize: 12, color: SOFT }}>Nothing left to look at here.</p> : null}
    </article>
  );
}

/**
 * Pictures across the whole view (rules §5), one round a slide, stepped up
 * and down: the buttons, the arrow keys, and the wheel once the slide itself
 * has no further to scroll. Each option as large as fits, its Choose showing.
 */
function Slides({ slides, at, base, onStep, onBack, onChoose, onAnswer, onDelete, back = "◂ Back to the columns", expand, fill = false, onFill }: { /** 🧩 SETPICK 3: `fill`: one option fills this space instead of the grid. */ fill?: boolean; onFill?: (on: boolean) => void; slides: Slide[]; at: number; base: string; onStep: (by: number) => void; onBack: () => void; onChoose: (s: Slide, key: string) => Promise<string>; onAnswer?: OnAnswer; onDelete: (id: string) => void; back?: string; expand?: { on: boolean; toggle: () => void } }) {
  const [box] = useWidth<HTMLDivElement>();
  const s = slides[at];
  React.useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
      /* 🔀 SWAP: the full-screen view has these keys while it is open. */
      if (document.querySelector("[data-swap]")) return;
      if (e.key === "ArrowDown" || e.key === "PageDown") { e.preventDefault(); e.stopPropagation(); onStep(1); }
      else if (e.key === "ArrowUp" || e.key === "PageUp") { e.preventDefault(); e.stopPropagation(); onStep(-1); }
      else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onBack(); }
    };
    /* Heard first, and not passed on: the Builder under the manager has its own use for these keys. */
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [onStep, onBack]);
  const wheelAt = React.useRef(0);
  const wheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const el = e.currentTarget, down = e.deltaY > 0;
    const edge = down ? el.scrollTop + el.clientHeight >= el.scrollHeight - 2 : el.scrollTop <= 0;
    if (!edge || Math.abs(e.deltaY) < 8 || Date.now() - wheelAt.current < 450) return;
    wheelAt.current = Date.now();
    onStep(down ? 1 : -1);
  };
  if (!s) return null;
  const small: React.CSSProperties = { height: 28, padding: "0 12px", borderRadius: 8, fontSize: 12, fontWeight: 700, color: INK, background: "rgba(255,255,255,.14)", border: "1px solid rgba(255,255,255,.3)" };
  return (
    <div ref={box} data-manager-slides={slides.length} data-slide-at={at} onWheel={wheel} className="absolute inset-0 z-30 flex flex-col gap-2 overflow-y-auto p-3" style={{ background: expand ? "transparent" : "rgba(6,3,12,.9)", color: INK, fontFamily: "var(--font-body, ui-sans-serif, system-ui, sans-serif)" /* ⭐ RATEPANEL, note 84: his font */, textShadow: expand ? EDGE : undefined }}>
      <div data-slide-main="" className="relative flex min-h-0 flex-1 flex-col gap-2">
      {/* 🔀 SWAP (J, 7:55 pm: the title wrapped a word a line between the buttons): the buttons in one row, the title and question full width under them. */}
      <div data-manager-slides-bar="" className="flex shrink-0 items-center gap-2 overflow-x-auto" style={{ whiteSpace: "nowrap", scrollbarWidth: "none" }}>
        {/* ⭐ RATEPANEL (note 1): the Back press is gone; Esc still goes back. */}
        {/* 🪐 SKY round 2, item 9: one press grows the stage over nearly the whole nebula, the coordinator too; the same press shrinks it. */}
        {expand ? <button type="button" data-manager-slides-expand={expand.on ? "on" : "off"} aria-pressed={expand.on} style={small} title={expand.on ? "Back to the board's place" : "Over the whole nebula"} onClick={expand.toggle}>{expand.on ? "⤡ Smaller" : "⤢ Expand"}</button> : null}
        {/* 🧭 SANDUI (J, 11 Dec): this question interface, popped up in the sandbox (where it is the sandbox's own once dropped in) */}
        <OpenInSandbox id="questions" compact onOpened={onBack} />
        <span className="flex-1" />
        <DeleteButton id={s.id} what={s.kind === "round" ? "picture round" : "question"} onDelete={onDelete} />
        <span data-manager-slide-count="" style={{ fontSize: 12, color: SOFT }}>{s.who} · picture round {at + 1} of {slides.length}</span>
        <button type="button" data-manager-slide-step="up" disabled={at <= 0} style={{ ...small, opacity: at <= 0 ? 0.4 : 1 }} onClick={() => onStep(-1)}>▲ Previous</button>
        <button type="button" data-manager-slide-step="down" disabled={at >= slides.length - 1} style={{ ...small, opacity: at >= slides.length - 1 ? 0.4 : 1 }} onClick={() => onStep(1)}>▼ Next</button>
      </div>
      {/* 🧩 SETPICK: whose question it is, as that chat's pane, holding the question whole above its options. */}
      <div data-review-header="" style={{padding:"10px 14px",borderRadius:12,background:"linear-gradient(115deg,#122337,#171e32)",border:"1px solid #31475e",boxShadow:"inset 3px 0 #64d8c6",display:"flex",flexWrap:"wrap",gap:6,alignItems:"center"}}>
        <span style={{color:"#8ddbd4",fontSize:11,letterSpacing:1.4,fontWeight:800}}>{s.kind==="round"?"REVIEW":"QUESTION"}</span>
        <span data-round-author="" style={{marginLeft:"auto",color:"#c8d7f5",fontSize:12}}>{s.id.startsWith("astra96-")?"Made by ":"Owner · "}{roundMaker(s)}</span>
        <div style={{width:"100%"}}>
        <h3 data-manager-slide={s.id} className="m-0 shrink-0 font-bold" style={{ fontSize: 17, lineHeight: 1.3, color: "#fff", overflowWrap: "anywhere" }}>{s.title}</h3>
        {s.kind === "question" && [s.d.what, s.d.why, s.d.how].some(Boolean) ? <p data-manager-slide-words="" className="m-0 shrink-0" style={{ fontSize: 12.5, lineHeight: 1.35, color: SOFT }}>{[s.d.what, s.d.why, s.d.how].filter(Boolean).join(" · ")}</p> : null}
      </div></div>
      {/* 🔀 SWAP item 6: the options as a plain grid on the nebula, as large as fits; a picture opens full screen. */}
      <RoundGrid slide={s} base={base} onChoose={onChoose} onAnswer={onAnswer} />
      {/* 🧩 SETPICK 3, part B: a press on the left thumbnail fills this space with the one item; again, the grid. */}
      {fill && onFill ? <RoundSwap key={s.id} inStage slide={s} base={base} onChoose={onChoose} onAnswer={onAnswer} onClose={() => onFill(false)} /> : null}
      </div>
    </div>
  );
}

/**
 * Every open question of a column, from its head's one button (BAM mark 11, the console's mark 19): new since J
 * last looked, then by chat, then older ones carried over; newest first in each, each with its age and who asked.
 */
function AllQuestions({ feed, groups, label, now, onBack, onOpen, onDelete }: { feed: LanesFeed; groups: QuestionGroups; label: string; now: number; onBack: () => void; onOpen: (d: Decision, list: Decision[]) => void; onDelete: (id: string) => void }) {
  const small: React.CSSProperties = { height: 26, padding: "0 10px", borderRadius: 8, fontSize: 11.5, fontWeight: 700, color: INK, background: "rgba(255,255,255,.14)", border: "1px solid rgba(255,255,255,.3)" };
  const all = [...groups.fresh, ...groups.byChat.flatMap((g) => g.list), ...groups.older];
  const row = (d: Decision, list: Decision[], isNew: boolean) => {
    const x = chatsAbout(feed, d.about)[0];
    return (
      <li key={d.id} className="flex items-start gap-1">
        <button type="button" data-manager-all-row={d.id} onClick={() => onOpen(d, list)} className="flex min-w-0 flex-1 flex-col gap-0.5 rounded-lg text-left" style={{ padding: "7px 10px", background: "rgba(0,0,0,.35)", border: "1px solid rgba(255,255,255,.16)", color: INK }}>
          <span className="flex flex-wrap items-baseline gap-x-2" style={{ fontSize: 10.5, color: SOFT }}>
            {isNew ? <b data-manager-new="" style={{ color: "#04140b", background: STATE_COLOUR.done, borderRadius: 999, padding: "0 6px", textShadow: "none" }}>new</b> : null}
            <span data-manager-all-owner={x?.id ?? ""}>{x ? <NameLabel x={x} size={10} /> : d.askedBy || "the coordinator"}</span>
            {d.asked ? <span>{ageOf(d.asked, now)} ago</span> : null}
            {d.carried ? <span>{d.carried}</span> : null}
          </span>
          <span style={{ fontSize: 12.5, lineHeight: 1.3, fontWeight: 700, color: "#fff", overflowWrap: "anywhere" }}>{d.question}</span>
        </button>
        <DeleteButton id={d.id} what="question" onDelete={onDelete} />
      </li>
    );
  };
  const section = (key: string, title: string, list: Decision[], isNew = false) => list.length ? (
    <section key={key} data-manager-all-group={key} className="flex flex-col gap-1">
      <h4 className="m-0 font-bold" style={{ fontSize: 11.5, letterSpacing: ".04em", color: "#9fe3ff", textTransform: "uppercase" }}>{title} · {list.length}</h4>
      <ul className="m-0 flex list-none flex-col gap-1 p-0">{list.map((d) => row(d, list, isNew))}</ul>
    </section>
  ) : null;
  return (
    <article data-manager-all={all.length} className="flex flex-col gap-2.5" style={{ color: INK }}>
      <div className="flex items-center gap-2"><button type="button" data-manager-back="" style={small} onClick={onBack}>◂ Back to the chats</button><span style={{ fontSize: 11.5, color: SOFT }}>All questions · {label}</span></div>
      {section("new", "New since you last looked", groups.fresh, true)}
      {groups.byChat.map((g) => section(`chat:${g.who}`, g.who, g.list))}
      {section("older", "Older, carried over", groups.older)}
      {!all.length ? <p className="m-0" style={{ fontSize: 12, color: SOFT }}>No question waits on you here.</p> : null}
    </article>
  );
}

type Said = { at: string; kind: SayKind | "answer"; text: string; to: string };
/**
 * The coordinator's terminal (BAM marks 1, 9 and 14): under the ring, the rest of the rail's height. The
 * coordinator's latest messages in line, oldest above newest, with what J typed here between them; J types at the
 * bottom with the real keyboard (Enter sends, Shift+Enter a new line). Send says it to the coordinator; Note saves
 * it on the open question (or the coordinator); New chat makes it the brief of a new chat; with a question open,
 * Answer answers it. Every press is saved through the Helper and read on the coordinator's next turn.
 */
function Terminal({ coord, name: named, question, qLabel, priv, now, onAnswered }: { coord: LaneChat | null; name: string; question: Decision | null; qLabel: string; priv: boolean; now: number; onAnswered: (d: Decision) => void }) {
  const [text, setText] = useDraft(coord ? `manager:${coord.id}` : null);
  const [busy, setBusy] = React.useState(false);
  const [says, setSays] = React.useState("");
  const [mine, setMine] = React.useState<Said[]>(() => { const v = kept<Said[]>(SAID_KEY, []); return Array.isArray(v) ? v : []; });
  const list = React.useRef<HTMLOListElement>(null);
  /* 🖍️ MARKUP4 Part 0 (J, 24 Nov: "One Send: the message box"; "Above the message box"): while J marks up, the tool row
     sits in a slot right above this box (as in the panel), and this box's Send carries the marks with the words. */
  const marking = useMarkup((s) => s.on);
  const marks = useKept((s) => s.edits);
  const markPics = useKept((s) => s.pics);
  const sendMarks = async (words: string, ask?: "new-chat") => {
    if (busy || !coord || !marks.length) return;
    setBusy(true); setSays("");
    const press = pressOf(marks, markPics, withIterations(words), coord.id, { w: window.innerWidth, h: window.innerHeight, page: window.location.pathname }, ask);
    let r = await post(`${HELPER_ORIGIN}/lanes/press`, press, true, 20_000);
    if (!r.ok && refusedRename(r.says)) r = await post(`${HELPER_ORIGIN}/lanes/press`, withoutRenames(press), true, 20_000);
    setBusy(false);
    if (!r.ok) { useKept.setState({ failed: r.says }); setSays(`${r.says} Your words and edits are kept: press Send again.`); return; }
    const row: Said = { at: new Date().toISOString(), kind: ask ?? "say", text: sentWords(marks, words), to: coord.id };
    setMine((m) => { const n = [...m, row].slice(-30); keep(SAID_KEY, n); return n; });
    keepSent(marks, typeof r.j.at === "string" ? r.j.at : undefined, (bx) => toPage(bx));
    clearKept(marks); setText("");
    setSays(SAY_WHEN);
  };
  const lines = React.useMemo(() => {
    const theirs = (coord?.messages ?? []).map((m) => ({ at: m.at, who: "them" as const, text: m.text, kind: "" }));
    const ours = mine.filter((m) => !coord || m.to === coord.id || m.kind === "answer").map((m) => ({ at: m.at, who: "you" as const, text: m.text, kind: m.kind }));
    return [...theirs, ...ours].sort((a, b) => (Date.parse(a.at) || 0) - (Date.parse(b.at) || 0)).slice(-40);
  }, [coord, mine]);
  React.useEffect(() => { const el = list.current; if (el) el.scrollTop = el.scrollHeight; }, [lines.length]);
  const pp = usePromptPictures(text, setText, coord ? `manager:${coord.id}` : null);
  const send = async (kind: SayKind | "answer") => {
    const words = text.trim();
    if ((kind === "say" || kind === "new-chat") && marks.length) return sendMarks(words, kind === "new-chat" ? "new-chat" : undefined);
    if (busy || !words || !coord) return;
    if (kind === "answer" && !question) return;
    setBusy(true); setSays("");
    /* 🖼 PROMPTPICS: pictures on the words go with them (an answer: ahead as a note, the answer naming them). */
    if (pp.count && kind === "answer") {
      const n = await post(`${HELPER_ORIGIN}/lanes/press`, pp.press({ kind: "note", target: coord.id, text: `Pictures for my answer to ${question!.id}: ${words}` }), true);
      if (!n.ok) { setBusy(false); setSays(n.says); return; }
    }
    const r = kind === "answer"
      ? await post(ANSWER_URL, { id: question!.id, answer: pp.count ? answerWithPictures(words) : words })
      : await post(`${HELPER_ORIGIN}/lanes/press`, pp.press({ kind, target: kind === "note" && question ? question.id : coord.id, text: words }), true);
    setBusy(false);
    if (!r.ok) { setSays(r.says); return; }
    pp.clear();
    const row: Said = { at: new Date().toISOString(), kind, text: words, to: coord.id };
    setMine((m) => { const n = [...m, row].slice(-30); keep(SAID_KEY, n); return n; });
    setText("");
    /* 🏷️ NAMETAG: the press is saved first and never waits; the naming card opens beside it for 30 s. */
    if (kind === "new-chat") openNaming({ key: `press:${String(r.j.at)}`, task: words, coordinator: named || coord.code || "the coordinator", options: [], target: { kind: "press", at: String(r.j.at) }, at: Date.now() });
    setSays(kind === "answer" ? "Answered. The coordinator reads it on its next turn." : SAY_WHEN);
    if (kind === "answer" && question) onAnswered(question);
  };
  const KIND_WORDS: Record<string, string> = { say: "", note: "note", "new-chat": "new chat", answer: "answer" };
  const button = (kind: SayKind | "answer", words: string, primary = false) => (
    <button key={kind} type="button" data-manager-term-send={kind} disabled={busy || !coord || (!text.trim() && !((kind === "say" || kind === "new-chat") && marks.length))} onClick={() => void send(kind)}
      className="shrink-0 rounded-md font-bold" style={{ height: 26, padding: "0 10px", fontSize: 11.5, color: primary ? "#04121c" : INK, background: primary ? "#9fe3ff" : "rgba(255,255,255,.12)", border: "1px solid rgba(255,255,255,.3)", opacity: busy || !text.trim() || !coord ? 0.5 : 1 }}>
      {words}
    </button>
  );
  const name = coord ? named : "the coordinator";
  return (
    <section data-manager-terminal={coord?.id ?? ""} aria-label={`Talk to ${name}`} className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl"
      style={{ background: "rgba(3,2,8,.86)", border: "1px solid rgba(159,227,255,.35)", boxShadow: "0 0 18px rgba(0,0,0,.6)", fontFamily: mono }}>
      <header className="flex shrink-0 items-center gap-2 px-3" style={{ height: 30, borderBottom: "1px solid rgba(255,255,255,.12)", fontSize: 11.5 }}>
        <span aria-hidden className="inline-block size-2 rounded-full" style={{ background: coord ? STATE_COLOUR[coord.state] : DIM }} />
        <b data-manager-term-name="" style={{ color: "#fff" }}>{name}</b>
        <span style={{ color: DIM }}>· terminal</span>
      </header>
      <ol ref={list} data-manager-term-lines={lines.length} className="m-0 flex min-h-0 flex-1 list-none flex-col gap-1.5 overflow-y-auto p-0 px-3 py-2" style={{ fontSize: 12, lineHeight: 1.4 }}>
        {!lines.length ? <li data-manager-term-empty="" style={{ color: DIM }}>{coord ? "No message from the coordinator here yet. Its messages show once the Helper on your PC is updated (Start the helper, at the top of the panel)." : "No live coordinator."}</li> : null}
        {lines.map((l, i) => (
          <li key={`${l.at}:${i}`} data-manager-term-line={l.who} style={{ color: l.who === "you" ? "#c9f7ff" : INK, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
            <span style={{ color: DIM }}>{whenOf(l.at)} {l.who === "you" ? `you${KIND_WORDS[l.kind] ? ` (${KIND_WORDS[l.kind]})` : ""} ›` : `${coord?.code || "coordinator"} ›`}</span> {scrub(priv, l.text)}
            {l.who === "you" && ageOf(l.at, now) && Date.now() - Date.parse(l.at) < 3600_000 && i === lines.length - 1 ? <span style={{ color: DIM }}> · saved, read on its next turn</span> : null}
          </li>
        ))}
      </ol>
      {question ? <p data-manager-term-question={question.id} className="m-0 shrink-0 px-3 py-1" style={{ fontSize: 11, color: "#ffd0d0", borderTop: "1px solid rgba(255,255,255,.1)" }}>Open: {qLabel} · {question.question}</p> : null}
      <form data-void-input="" data-manager-term-form="" className="flex shrink-0 flex-col gap-1.5 px-2 pb-2 pt-1.5" style={{ borderTop: "1px solid rgba(255,255,255,.12)" }} onSubmit={(e) => { e.preventDefault(); void send(question ? "answer" : "say"); }}>
        {marking ? <div data-markup-dock="open" className="shrink-0" style={{ minHeight: 26 }} /> : null}
        {marking ? <NotePrompt tone="#9fe3ff" /> : null}
        <span data-void-type="" className="flex items-start gap-1.5">
          <span aria-hidden style={{ color: "#9fe3ff", fontSize: 13, lineHeight: "26px" }}>›</span>
          <textarea data-manager-term-input="" data-void-text-input="" aria-label={question ? `Answer, or say something to ${name}` : `Say something to ${name}`} placeholder={question ? "Type an answer, a note, or a new chat's brief" : `Say something to ${coord?.code || "the coordinator"}`}
            value={text} rows={2} onChange={(e) => setText(e.target.value)} {...pp.field}
            onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(question ? "answer" : "say"); } }}
            onKeyUp={(e) => e.stopPropagation()}
            className="min-w-0 flex-1 resize-none" style={{ boxSizing: "border-box", minHeight: 44, maxHeight: 140, padding: "5px 8px", borderRadius: 6, border: "1px solid rgba(255,255,255,.22)", background: "#040208", color: "#fff", font: `12.5px ${mono}`, outlineOffset: -1 }} />
        </span>
        {pp.row}
        <span data-void-keys="" className="flex flex-wrap items-center justify-end gap-1.5">
          {question ? button("answer", "Answer", true) : button("say", `Send to ${coord?.code || "coordinator"}${marks.length ? ` · ${marks.length}` : ""}`, true)}
          {button("note", "Note")}
          {button("new-chat", "New chat")}
        </span>
        <span data-manager-term-says="" role="status" style={{ fontSize: 10.5, color: says && !says.startsWith("Saved") && !says.startsWith("Answered") ? "#ffc9c9" : DIM }}>{says || "Enter sends · Shift+Enter a new line · read on the coordinator's next turn"}</span>
      </form>
    </section>
  );
}

/**
 * Mark 45: New coordinator, open under the terminal (the console's own box): its brief, Fresh or Carry, the model, and
 * one press that saves `{kind: "new-coordinator", mode, text, model, effort}` for the coordinator to start it.
 */
function NewCoordinator() {
  const [text, setText] = useDraft("newcoord");
  const pp = usePromptPictures(text, setText, "newcoord");
  const [mode, setMode] = React.useState<"fresh" | "carry">("carry");
  const [model, setModel] = React.useState<string>("Opus 5.5");
  const [effort, setEffort] = React.useState<string>("medium");
  const [says, setSays] = React.useState("");
  /* ⚡ GROUNDWORK: one press starts one: a second press while the first is being saved does nothing. */
  const going = React.useRef(false), [busy, setBusy] = React.useState(false);
  const pick = (on: boolean): React.CSSProperties => ({ height: 20, padding: "0 7px", borderRadius: 999, fontSize: 10.5, fontWeight: 700, color: on ? "#04121c" : INK, background: on ? "#9fe3ff" : "rgba(255,255,255,.1)", border: "1px solid rgba(255,255,255,.3)" });
  const start = async () => {
    if (going.current) return;
    going.current = true; setBusy(true);
    try { await save(); } finally { going.current = false; setBusy(false); }
  };
  const save = async () => {
    /* 🖼 PROMPTPICS: pictures on the brief go ahead as a note; the brief names them. */
    if (pp.count) {
      const n = await post(`${HELPER_ORIGIN}/lanes/press`, pp.press({ kind: "note", target: "coordinator", text: `Pictures for the new coordinator's brief: ${text.trim()}` }), true);
      if (!n.ok) { setSays(n.says); return; }
    }
    const r = await post(`${HELPER_ORIGIN}/lanes/press`, { kind: "new-coordinator", target: "new", mode, text: pp.count ? answerWithPictures(text.trim()) : text.trim(), model, effort }, true);
    setSays(r.ok ? "Saved: the coordinator starts the new one on its next turn." : r.says);
    if (r.ok) { setText(""); pp.clear(); }
    /* 🏷️ NAMETAG: the new coordinator gets its naming card too, beside the saved press. */
    if (r.ok) openNaming({ key: `press:${String(r.j.at)}`, task: text.trim() || "A new coordinator", coordinator: "a new coordinator seat", options: [], target: { kind: "press", at: String(r.j.at) }, at: Date.now() });
  };
  return (
    <section data-manager-new-coord="" className="flex shrink-0 flex-col gap-1.5 rounded-xl p-2" style={{ background: "rgba(3,2,8,.86)", border: "1px solid rgba(159,227,255,.25)", fontSize: 11 }}>
      <b style={{ color: "#fff", fontSize: 11.5 }}>New coordinator</b>
      <textarea data-manager-new-coord-text="" aria-label="The new coordinator's brief (optional)" rows={2} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.stopPropagation()} onKeyUp={(e) => e.stopPropagation()} {...pp.field}
        className="resize-none" style={{ boxSizing: "border-box", padding: "4px 7px", borderRadius: 6, border: "1px solid rgba(255,255,255,.22)", background: "#000", color: "#fff", font: `11.5px ${mono}` }} />
      {pp.row}
      <span className="flex flex-wrap items-center gap-1">
        {(["fresh", "carry"] as const).map((m) => <button key={m} type="button" data-manager-new-coord-mode={m} aria-pressed={mode === m} style={pick(mode === m)} onClick={() => setMode(m)}>{m === "fresh" ? "Fresh" : "Carry"}</button>)}
        <span style={{ color: DIM }}>·</span>
        {/* 🎛️ PANEL2 (J, 24 Nov: "all the models and efforts not being one dropdown is a waste of space"): one dropdown. */}
        <select data-manager-new-coord-runs="" aria-label="What the new coordinator runs on" value={`${model}|${effort}`} onChange={(e) => { const [m, ef] = e.target.value.split("|"); if (m && ef) { setModel(m); setEffort(ef); } }}
          style={{ height: 20, padding: "0 4px", borderRadius: 6, fontSize: 10.5, fontWeight: 700, color: INK, background: "#000", border: "1px solid rgba(255,255,255,.3)", fontFamily: mono }}>
          {MODELS.flatMap((m) => EFFORTS.map((ef) => <option key={`${m}|${ef}`} value={`${m}|${ef}`}>{m} · {ef}</option>))}
        </select>
        <button type="button" data-manager-new-coord-start="" disabled={busy} className="ml-auto rounded-md font-black" style={{ height: 22, padding: "0 10px", fontSize: 11, color: "#04121c", background: "#fff", opacity: busy ? 0.5 : 1 }} onClick={() => void start()}>Start a coordinator</button>
      </span>
      {says ? <span data-manager-new-coord-says="" role="status" style={{ color: says.startsWith("Saved") ? DIM : "#ffc9c9" }}>{says}</span> : null}
    </section>
  );
}

/** Mark 38: the chat under the pointer (or pressed) on the ring, named, with End (mark 43); and the legend under the ring. */
function OrbCard({ chat, ring, onEnd }: { chat: LaneChat | null; ring: { label: string; count: number } | null; onEnd: (x: LaneChat) => void }) {
  return (
    <div className="pointer-events-none absolute bottom-2 left-2 z-20 flex max-w-[70%] flex-col gap-1">
      {chat ? (
        <div data-manager-orb-card={chat.id} className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-lg px-2 py-1" style={{ background: "rgba(8,4,16,.9)", border: `1px solid ${STATE_COLOUR[chat.state]}`, fontSize: 11.5 }}>
          <b style={{ color: "#fff" }}><NameLabel x={chat} size={11.5} /></b>
          <span style={{ color: STATE_COLOUR[chat.state] }}>· {chat.state === "need" ? "waiting for you" : STATE_WORD[chat.state]}</span>
          {chat.veer ? (
            <span data-manager-orb-veer={chat.id} className="rounded-full px-1.5 font-bold" style={{ fontSize: 10, color: "#00e5ff", background: "rgba(0, 229, 255, 0.14)", border: "1px solid rgba(0, 229, 255, 0.5)" }}>
              ⚡ {chat.veer.fromModel} → Neon
            </span>
          ) : null}
          <button type="button" data-manager-orb-end={chat.id} className="rounded font-bold" style={{ height: 18, padding: "0 6px", fontSize: 10.5, color: "#ffd0d0", background: "rgba(0,0,0,.35)", border: "1px solid rgba(255,140,140,.55)" }} onClick={() => onEnd(chat)}>End</button>
        </div>
      ) : ring ? (
        <div data-manager-orb-card="ring" className="rounded-lg px-2 py-1" style={{ background: "rgba(8,4,16,.9)", border: "1px solid rgba(255,255,255,.3)", fontSize: 11.5, color: "#fff" }}>
          <b>{ring.label}</b> <span style={{ color: SOFT }}>· the coordinator: this ring{ring.count ? ` · ${ring.count} ${ring.count === 1 ? "question" : "questions"}` : ""}</span>
        </div>
      ) : null}
      <div data-manager-legend="" className="flex flex-wrap gap-2 rounded-lg px-2 py-0.5" style={{ background: "rgba(8,4,16,.7)", fontSize: 10.5, color: SOFT }}>
        {LEGEND.map((l) => <span key={l.state} data-manager-legend-item={l.state} className="inline-flex items-center gap-1"><span aria-hidden className="inline-block size-2 rounded-full" style={{ background: STATE_COLOUR[l.state] }} />{l.words}</span>)}
      </div>
    </div>
  );
}

/** The archived chats behind the nucleus (mark 16): loaded only when J presses the sun, newest first. */
function NucleusList({ chats, now, onClose, onPutBack }: { chats: LaneChat[]; now: number; onClose: () => void; onPutBack: (x: LaneChat) => void }) {
  return (
    <div data-manager-nucleus-list={chats.length} className="absolute inset-x-3 bottom-3 z-30 flex max-h-[60%] flex-col overflow-hidden rounded-xl" style={{ background: "rgba(8,4,16,.92)", border: "1px solid rgba(176,124,255,.5)" }}>
      <div className="flex shrink-0 items-center gap-2 px-3 py-1.5" style={{ fontSize: 12, borderBottom: "1px solid rgba(255,255,255,.12)" }}>
        <b style={{ color: "#d9c2ff" }}>Archived · {chats.length}</b>
        <span style={{ color: DIM, fontSize: 10.5 }}>finished a day ago with nothing waiting, or archived by you</span>
        <button type="button" data-manager-nucleus-close="" className="ml-auto rounded px-2" style={{ color: INK, background: "rgba(255,255,255,.12)" }} onClick={onClose}>Close</button>
      </div>
      <ul className="m-0 flex min-h-0 list-none flex-col gap-0.5 overflow-y-auto p-2" style={{ fontSize: 11.5 }}>
        {chats.slice(0, 120).map((x) => (
          <li key={x.id} data-manager-nucleus-chat={x.id} className="flex items-baseline gap-2 px-1">
            <span aria-hidden className="inline-block size-2 shrink-0 rounded-full" style={{ background: STATE_COLOUR[x.state] }} />
            <span className="min-w-0 flex-1 truncate" style={{ color: "#fff" }}>{labelOf(x)}</span>
            <span style={{ color: SOFT }}>{ageOf(x.lastSeen || x.sentAt, now)}</span>
            {x.archived ? <button type="button" className="underline" style={{ color: "#9fe3ff" }} onClick={() => onPutBack(x)}>Put back</button> : null}
            {chatLink(x.id) ? <a href={chatLink(x.id)!} className="underline" style={{ color: "#9fe3ff" }}>Open</a> : null}
          </li>
        ))}
        {!chats.length ? <li style={{ color: SOFT }}>Nothing archived.</li> : null}
      </ul>
    </div>
  );
}

type Opened = { col: string; kind: "question"; id: string; list: string[]; label: string } | { col: string; kind: "all" } | { col: string; kind: "cube"; chat: string } | null;

/**
 * `docked` (LEFTDOCK, J 2026-11-15): the one coordinator's column, standing in the panel on the left of the board
 * (`AgentsLeft.tsx`), with the ring small at the top right over the board. Without it, the whole-screen manager.
 */
export function AgentsManager({ docked, look = "pour", twin = false }: { docked?: string; look?: VoidLook; twin?: boolean } = {}) {
  const isDocked = docked !== undefined;
  /* 🪟 PANEPOLISH: the take the docked head wears ("now" = as it is today). */
  const headLook = usePaneLooks().head;
  /* 💍 RINGS: the ring J pressed is the only pane; a colour he turned off has none. */
  const ringView = useRingView();
  /* ↕ The rings at the top of the docked panel take the height J dragged them to. */
  const [topH, setTopH] = useTopHeight(RING_TOP_H);
  /* 🎛️ PANEL2: the orbit's fold stands in the head now; shut, its drag edge goes too (no empty line across the panel). */
  const orbitOpen = useOrbitState((s) => s.open);
  /* ⚡ ROWSONLY: the store's objects are new on every read (3 to 5 s); taking only what is drawn, a quiet board draws nothing. */
  const read = useLive((s) => s.lanes.feed), base = useLive((s) => s.lanes.base);
  const helperState = useLive((s) => s.helper.state), helperPaired = useLive((s) => s.helper.paired);
  const helper = React.useMemo(() => ({ state: helperState, paired: helperPaired }), [helperState, helperPaired]);
  const lanesAsked = useLive((s) => !!s.lanes.asked), lanesReached = useLive((s) => s.lanes.reached);
  const access = useConnect((s) => s.access);
  const cost = useLive((s) => s.cost);
  const priv = usePrivate((s) => s.on) && !isDocked; /* 🪟 PANEPOLISH2 (J's 21:34 mark 2: "privacy doesnt matter for now"): never private when docked */
  /* 🪐 SKY round 2 (J, 18 Nov, 7:00 pm): every chat always shows; the terminal is one line at the panel's foot that opens
     upward over the chats, its darkness spreading over the green, and shuts the same way (the line again, or Esc). */
  const [termOpen, setTermOpen] = React.useState(false);
  /* 🪟 BEZEL part 2: a mark's note is typed in this box, so asking for one opens it (the line itself never moves). */
  /* Item 9: the board-place stage grown over nearly the whole nebula. */
  const [stageWide, setStageWide] = React.useState(false);
  /* Line 10: what each coordinator made, a page of its own in place of the Age foot. */
  const [products, setProducts] = React.useState(false);
  const filesOpen = useFiles((s) => s.open);
  /* 🐂 BULLMAP (J, 9 Dec): the animation map put in the C-Panel stands here, in place of the chats, one animation at a time. */
  const mapHere = useMapInPanel((s) => s.on) && isDocked && !twin;
  React.useEffect(() => { loadMapInPanel(); }, []);
  /* 🕹 CONSOLE3 Part 5: the Settings section, open in the docked panel's body. */
  const settingsHere = false as boolean /* 🪟 PANEPOLISH2 (J's 21:34 mark 6): no Settings page in the panel */;
  /* 🧰 MBAR: Mark up's tool row lives above the message box, so a panel Mark up opened itself shows Messages (not kept:
     J's view comes back on the next visit). ✍️ WORDS (J, 18 Nov 2026: "the terminal which changes up while in markup mode
     which is an issue"): a panel J had open already stays as it is, so whatever state it is in can be marked; with no
     message box on screen the tool row floats under the top bar. */
  const marking = useMarkup((s) => s.on);
  React.useEffect(() => { if (marking && isDocked && useMarkup.getState().openedDock) { setTermOpen(true); setProducts(false); } }, [marking, isDocked]);
  React.useEffect(() => {
    if (!termOpen || !isDocked) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape" && !e.defaultPrevented && !useMarkup.getState().on) setTermOpen(false); /* ✍️ WORDS: not the Esc that left Mark up */ };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [termOpen, isDocked]);
  const lit = useAgents((s) => s.lit);
  const floatOn = useFloat((s) => s.on);
  /* 📨 INBOX: the shelf page open over the chats (Since, Questions, Guides, Pictures), from a press on the shelf only. */
  /* ⚡ GROUNDWORK: the panel's own clock is slow (which lists a question sits in, minutes and hours); what shows seconds
     keeps its own clock (`Tick`, the info line), so the whole C-Panel is not drawn again every second. */
  const now = useClock(15_000);
  const rimAll = useRimPrefs();
  React.useEffect(() => managerShown(), []);

  const [gone, setGone] = React.useState<Record<string, boolean>>(() => kept(GONE_KEY, {}));
  const [models, setModels] = React.useState<Record<string, { model: string; effort: string }>>(() => kept(MODEL_KEY, {}));
  const [flipped, setFlipped] = React.useState<Record<string, boolean>>(() => kept(OPEN_KEY, {}));
  const [opened, setOpened] = React.useState<Opened>(null);
  /* ❓ PANEQ2 job 1: the all-in-one list, opened by a cube (the chat whose cube it was comes first). */
  /* ❓ PANEQ: Background off or plain paints the column too, the same colour as the board's ground. */
  const flat = useBackdrop(backdropColour);
  /* 🧩 SETPICK 3: one item filling the right side (instead of its grid), and a press on "+ line" (focuses the chat's line box). */
  const [fill, setFill] = React.useState(false);
  const [lineFocus, setLineFocus] = React.useState(0);
  /* 👾 LIVEWORK: a press on a chat's cursor in the workspace puts that chat in this line (livework/talk.ts). */
  const liveTalk = useLiveTalk();
  const liveChat = React.useMemo(() => { if (!liveTalk.chat || !read) return null; for (const k of read.coordinators) for (const x of k.chats) if (x.id === liveTalk.chat) return x; return null; }, [liveTalk.chat, read]);
  const [slideAt, setSlideAt] = React.useState<number | null>(null);
  /* 🔀 SWAP (J, 7:55 pm): docked, a round shows in one place only: opening one on the board shuts the panel's "To look at" page. */
  /* 🧩 SETPICK 3 (J, 26 Nov, newer: "you can go back to grid by clicking on the left side preview thumbnail"): the "To look at" page now stays
     while its round is open on the right; its one card is how he steps between them and back. The options still show in one place only. */
  const [point, setPoint] = React.useState<string | null>(null);
  const [over, setOver] = React.useState<string | null>(null);
  /* 🧩 CPANELQ (J, 9 Dec: "the chat stops but nothing moves in the c panel like is consistently happening for 0 reason"):
     panes rank by state (asking first, then working), so a stop or a new step moved them under the pointer. While the
     pointer is in a column its panes keep the order they had; a new one joins at the foot, a gone one leaves; the
     column re-ranks once the pointer leaves. */
  const heldOrder = React.useRef<Record<string, string[]>>({});
  const steadyPanes = (colId: string, panes: LaneChat[], hold: boolean): LaneChat[] => {
    const was = heldOrder.current[colId];
    if (!hold || !was) { heldOrder.current[colId] = panes.map((x) => x.id); return panes; }
    const at = (x: LaneChat) => { const i = was.indexOf(x.id); return i < 0 ? was.length : i; };
    const out = panes.map((x, i) => ({ x, i })).sort((a, b) => at(a.x) - at(b.x) || a.i - b.i).map((o) => o.x);
    heldOrder.current[colId] = out.map((x) => x.id);
    return out;
  };
  const [pin, setPin] = React.useState<string | null>(null);
  const [footOpen, setFootOpen] = React.useState<Record<string, boolean>>({});
  const [undo, setUndo] = React.useState<{ id: string; name: string; says: string; at: number } | null>(null);
  const [said, setSaid] = React.useState("");
  const [seenIds, setSeenIds] = React.useState<Set<string>>(() => { const v = kept<string[]>(SEEN_KEY, []); return new Set(Array.isArray(v) ? v : []); });
  const [nucleusOpen, setNucleusOpen] = React.useState(false);
  /* Mark 27: which question each pane has open in place (undefined: its newest, null: folded), and a nudge to bring it into view. */
  const [inPane, setInPane] = React.useState<Record<string, string | null>>({});
  const [nudges, setNudges] = React.useState<Record<string, number>>({});
  /* 🧊 CUBEQ: a question revealed in its pane shows that pane's boxes, even after its cube shut them. */
  const [focusQ, setFocusQ] = React.useState<string | null>(null);
  /* Mark 25: the area each column shows ("" for all). */
  /* Mark 42: what J deleted here, gone from view until the feed drops it too. */
  /* 🏠 HOMEFIX item 3: one hidden list for every Delete (inbox/dismiss.ts, the same `polio.manager.deleted`), with Undo. */
  const deleted = useDismissed((s) => s.hidden);
  /* Mark 44: the chat waiting for a second press before it is ended. */
  const [ending, setEnding] = React.useState<LaneChat | null>(null);
  /* Mark 40: Words on or off, the merges list, the head's ⋯, and the head blocks' order. */
  const [wordsKept, setWords] = React.useState<boolean>(() => kept<{ on?: boolean }>(WORDS_KEY, { on: true }).on !== false);
  /* 🪟 PANEPOLISH2 (J's 21:34 mark 3: "on by default, remove button"): docked, every chat's words always show. */
  const words = isDocked || wordsKept;
  const [mergesOpen, setMergesOpen] = React.useState(false);
  const [blocks, setBlocks] = React.useState<HeadBlock[]>(() => { const v = kept<HeadBlock[]>(BLOCKS_KEY, HEAD_BLOCKS); return Array.isArray(v) && v.length === HEAD_BLOCKS.length && HEAD_BLOCKS.every((b) => v.includes(b)) ? v : HEAD_BLOCKS; });
  /* 💠 POLISH2: the pictures showing right of the column (mark 13), and what the PC-use bar holds (mark 6). */
  const [peekPics, setPeekPics] = React.useState<PeekPictures | null>(null);
  const [barLook, setBarLook] = React.useState<PcBarLook>("b");
  React.useEffect(() => setBarLook(readPcBarLook()), []);
  const markSeen = React.useCallback((id: string) => setSeenIds((x) => { if (x.has(id)) return x; const n = new Set(x); n.add(id); keep(SEEN_KEY, [...n].slice(-400)); return n; }), []);

  const [setPicks, setSetPicks] = React.useState<Record<string, Record<string, string>>>(() => kept(SET_PICKS_KEY, {}));
  const plainFeed = React.useMemo(() => {
    const f = withoutDeleted(read ? veilFeed(read, priv, badgeOf) : null, deleted);
    /* 🧩 SETPICK: a several-set round shows each choice J pressed at once, and closes only when every set has one. */
    return f && f.rounds?.some((r) => setPicks[r.id]) ? { ...f, rounds: f.rounds.map((r) => withSetPicks(r, setPicks[r.id])) } : f;
  }, [read, priv, deleted, setPicks]);
  const feed = useDesktopTitles(plainFeed, priv);
  React.useEffect(() => {
    if (!read) return;
    const there = new Set([...read.questions.map((d) => d.id), ...(read.rounds ?? []).map((r) => r.id)]);
    keepHiddenOnly(there);
    /* 🧩 SETPICK 2: a choice J pressed is kept only while its round is still in the feed. */
    setSetPicks((m) => { const n = Object.fromEntries(Object.entries(m).filter(([id]) => there.has(id))); if (Object.keys(n).length === Object.keys(m).length) return m; keep(SET_PICKS_KEY, n); return n; });
  }, [read]);
  /* What this browser archived or put back holds until the feed says the same. */
  React.useEffect(() => {
    if (!read) return;
    const all = new Map(read.coordinators.flatMap((c) => c.chats).map((x) => [x.id, x]));
    setGone((g) => { const n = Object.fromEntries(Object.entries(g).filter(([id, v]) => all.has(id) && (all.get(id)!.archived === true) !== v)); if (Object.keys(n).length === Object.keys(g).length) return g; keep(GONE_KEY, n); return n; });
    setModels((m) => { const n = Object.fromEntries(Object.entries(m).filter(([id, a]) => { const x = all.get(id), is = x ? modelOf(x) : null; return x && !(is && is.model === a.model && is.effort === a.effort); })); if (Object.keys(n).length === Object.keys(m).length) return m; keep(MODEL_KEY, n); return n; });
  }, [read]);
  /* 🎚 COORDSWITCH: the seat J shows is the current coordinator (questions and sends follow it). */
  const seat = useSeatPick();
  const cols = React.useMemo(() => columnsOf(feed, gone, seat), [feed, gone, seat]);
  /* 🎨 CHATLOOK: one colour per chat across every column (`chatLook.ts`), handed to every pane, icon and question. */
  const tones = React.useMemo(() => chatColours(cols.flatMap((c) => [...c.panes, ...c.foot])), [cols]);
  const toneOf = (x?: { id: string } | null) => (x ? tones.get(x.id) ?? null : null);
  /* 🔀 STARTSWAP: one button (on the queue line) swaps every column's panes for its start cards, and back. */
  const startSwap = useStartSwap();
  /* 📑 PROPERPAGES: which of the docked panel's pages is open, which are hidden, and the look of their keys. */
  const cpages = useCPages();
  /* 📖 C129PAGE: the names J typed himself; on the All chats page they win over the apps' titles. */
  const typedNames = React.useMemo(() => (feed?.coordinators ?? []).flatMap((c) => c.chats).filter((x) => x.namedAt).map((x) => ({ id: x.id, code: x.code, name: [x.emoji, x.code || (x.realName ?? x.name)].filter(Boolean).join(" ") })), [feed]);
  /* ✉️ CHATPOST: the chat open on All chats; the terminal line sends to it while it is on screen. */
  const postTarget = usePostTarget(typedNames);
  const controlsOpen = useHeadControls();
  /* 🧩 SETPICK 4 part G: every open question and round on one cube, newest first; none left behind. */
  /* 🧪 SANDBOXQ (J, 6 Dec 10:51: "questions are not being added to the cube"): the cube holds every open question and round of its chat, as before QBOARD split them. */
  const cubes = React.useMemo(() => cubesOf(feed, cols), [feed, cols]);
  const slides = React.useMemo(() => slidesOf(feed, cols), [feed, cols]);
  /* 💬 QHUB5 Part 2: every open question, the picture ones (slides) and the word-only ones, for the one card under the coordinator's newest message. */
  const askedAll = React.useMemo(() => withWordQuestions(slides, cols.flatMap((c) => c.questions), (d) => (feed ? chatsAbout(feed, d.about)[0] : undefined)), [slides, cols, feed]);
  /* 💬 COORDCHAT (J, 12 Dec: "take the questions out the coordinator panel"): docked, every open question and round, the
     ended chats' too, is one small row in the coordinator's chat, once each. */
  const endedAsks = React.useMemo(() => new Map(cols.flatMap((c) => c.carried.map(({ d, from }) => [d.id, from] as const))), [cols]);
  const smallAsks = React.useMemo((): Slide[] => {
    const out = new Map<string, Slide>((askedAll as Slide[]).map((s) => [s.id, s]));
    const chats = cols.flatMap((c) => [...(c.coord ? [c.coord] : []), ...c.panes]);
    for (const [owner, list] of cubes) { const x = chats.find((y) => y.id === owner); if (x) for (const a of list) if (!out.has(a.id)) out.set(a.id, askSlide(a, x, feed, slides)); }
    for (const c of cols) for (const { d, from } of c.carried) if (!out.has(d.id)) out.set(d.id, { kind: "question", id: d.id, title: d.question, who: from.name, chat: from, d });
    return [...out.values()];
  }, [askedAll, cubes, cols, feed, slides]);
  /* ⭐ RATEPLUS (J, 12 Dec: "put an indicator of how many of the questions of a chat are answered"): what each chat asked, open and
     answered, under the name its open ones show. */
  const askTally = React.useMemo(() => {
    const nameOf = new Map<string, string>(), who = (x: Slide) => (x.chat ? askerName(x.chat, priv) : x.who);
    for (const x of smallAsks) nameOf.set((x.kind === "question" ? x.d.about : x.r.lane).toLowerCase(), who(x));
    const open = new Set(smallAsks.map((x) => x.id));
    return tally([
      ...smallAsks.map((x) => ({ id: x.id, who: who(x), open: true })),
      ...(feed?.rounds ?? []).filter((r) => r.chosen && !open.has(r.id)).map((r) => ({ id: r.id, who: nameOf.get(r.lane.toLowerCase()) ?? "", open: false })),
      ...(feed?.questions ?? []).filter((d) => (d.answer || d.answeredAt) && !open.has(d.id)).map((d) => ({ id: d.id, who: nameOf.get(d.about.toLowerCase()) ?? "", open: false })),
    ]);
  }, [smallAsks, feed, priv]);
  const pc: PcCost | null = cost.pc;
  const everyChat = React.useMemo(() => cols.flatMap((c) => [...(c.coord ? [c.coord] : []), ...c.panes, ...c.foot]), [cols]);
  /* 🧹 SWEEP: a chat program on the PC, by its chat id: its badge, in its coordinator's colour. */
  const whoRuns = React.useCallback((id: string | null): Who | null => {
    if (!id) return null;
    for (const c of cols) {
      const x = [...(c.coord ? [c.coord] : []), ...c.panes, ...c.foot, ...c.archived, ...c.retired].find((y) => y.id === id);
      /* 🛑 RUNSTOP: a coordinator is never stopped from Running on this PC; a finished, archived or retired chat sits at its bottom. */
      if (x) return { emoji: x.emoji ?? "", code: x.code ?? (x === c.coord ? c.label : ""), name: x.realName ?? x.name, desktopTitle: deskTitleOf(x), namedAt: x.namedAt, colour: c.colours.inner, coord: x === c.coord || c.retired.includes(x), done: c.foot.includes(x) || c.archived.includes(x) || c.retired.includes(x) };
      if (c.id === id) return { emoji: "", code: c.label, name: c.name, colour: c.colours.inner, coord: true };
    }
    return null;
  }, [cols]);
  /* 🖼️ SCREEN (J, 25 Nov: a check's picture should show in Screens): docked, with a chat's "To look at" open and no round
     open, the picked check's picture (the first with one, until another is pressed) fills the board's space. */
  const [checkPick, setCheckPick] = React.useState<string | null>(null);
  const shownCheck = React.useMemo(() => {
    if (!isDocked || !feed || opened?.kind !== "cube" || slideAt !== null) return null;
    const chat = everyChat.find((x) => x.id === opened.chat);
    const withPicture = chat ? cubeOf(feed, chat).checks.filter((c) => !!c.picture) : [];
    return withPicture.find((c) => c.id === checkPick) ?? withPicture[0] ?? null;
  }, [isDocked, feed, opened, slideAt, everyChat, checkPick]);
  const heaviest = React.useMemo(() => Math.max(0, ...everyChat.map((x) => costOf(pc, x)?.memBytes ?? 0)), [pc, everyChat]);
  /* Mark 16: what has left the ring for the nucleus; read once a minute is plenty for "a day ago". */
  const minute = Math.floor(now / 60_000);
  const inNucleus = React.useMemo(() => nucleusChats(feed, minute * 60_000), [feed, minute]);

  /* The board beside the columns: a ring per column, in its colour; the retired coordinators by the sun. */
  /* ☀️ SUNMERGE: one merge state for the head's Merge button and the orrery's sun. */
  const mergeKept = useMergePress();
  React.useEffect(() => useMergePress.getState().load(), []);
  const mergeWatched = React.useRef(new Set<number>());
  const merge = React.useMemo(() => mergeState(feed, mergeKept, now), [feed, mergeKept, now]);
  React.useEffect(() => {
    if (merge.look === "sending" && merge.n !== null) mergeWatched.current.add(merge.n);
    const went = wentLive(feed, useMergePress.getState(), mergeWatched.current);
    if (went.length) useMergePress.getState().went(went, Date.now());
  }, [feed, merge.look, merge.n]);
  const pressMerge = React.useCallback(async (m: MergeState) => {
    const store = useMergePress.getState();
    if (m.look === "sending" && m.n !== null) { setSaid(`Merges ${m.n} was sent already: it is being checked, and turns yellow when it is live.`); return; }
    if (m.look === "live" && m.n !== null) { store.see(m.n); return; }
    const w = m.look === "ready" ? m.waiting[0] : undefined;
    if (!w) { setSaid("Nothing to merge: no finished chat is waiting."); return; }
    if (store.pressed[w.n]) { setSaid(`Merges ${w.n} was sent already.`); return; }
    store.press(w.n);
    const r = await post(`${HELPER_ORIGIN}/lanes/press`, { kind: "merge", target: String(w.n), text: w.code, sent: true }, true);
    if (r.ok) setSaid(`Sent: Merges ${w.n} (${w.code}). The coordinator sends it to be merged now.`);
    else { useMergePress.getState().unpress(w.n); setSaid(r.says); }
  }, []);
  const beside = React.useMemo(() => {
    if (!feed) return { feed: null as LanesFeed | null, colours: {}, names: {}, counts: {} as Record<string, number>, slots: new Map<string, number>() };
    /* Mark 16: the chats in the nucleus are off the rings; mark 18: the rest each have their own place by when they began. */
    const away = new Set(inNucleus.map((x) => x.id));
    /* Mark 36: the ring IS the coordinator: its own orb is not on it. */
    /* 🧹 RINGTIDY (J, 29 Nov 05:25: "all of my old chats are remaining on the ring making it unnecessarily crowded"): only working and waiting chats ride the ring; finished, resting and archived ones leave it. */
    const rings: LaneCoordinator[] = cols.map((c) => ({ id: c.id, name: c.name, retired: false, chats: [...c.panes, ...c.foot].filter((x) => !away.has(x.id) && ridesRing(x)) }));
    const slots = new Map<string, number>();
    for (const r of rings) for (const [id, f] of ringSlots(r.chats.filter((x) => x.state !== "done"))) slots.set(id, f);
    const now0 = currentOf(cols);
    const old: LaneCoordinator[] = now0?.coord ? (now0.retired ?? []).map((x) => ({ id: `ring:${x.id}`, name: x.name, retired: true, chats: [x] })) : feed.coordinators.filter((c) => c.retired);
    return {
      feed: { ...feed, coordinators: [...rings, ...old] },
      colours: Object.fromEntries(cols.map((c) => [c.id, [c.colours.outer, c.colours.inner] as [string, string]])),
      names: Object.fromEntries(cols.map((c) => [c.id, coordLabel(c)])),
      counts: Object.fromEntries(cols.map((c) => [c.id, paneCount(feed, c)])),
      slots,
    };
  }, [feed, cols, inNucleus]);
  /* 🧿 PANEICONS: the orbit counts the chats its rings draw (this coordinator's, working or waiting on J); with none it folds away. */
  const ringN = ringCount(beside.feed?.coordinators, docked);
  React.useEffect(() => { if (isDocked && feed) setOrbitEmpty(ringN === 0); }, [isDocked, feed, ringN]);

  const colOf = React.useCallback((id: string | null) => (id ? cols.find((c) => c.id === id || c.coord?.id === id || c.panes.some((x) => x.id === id) || c.foot.some((x) => x.id === id)) ?? null : null), [cols]);
  /**
   * A question opens over its column, stepping through the list it was opened from (the console's mark 18: the
   * counter is per button): by default that chat's own questions, newest first, named by its code word.
   */
  /* 💬 COORDCHAT: a question asked for from anywhere opens the coordinator's chat at its small row. */
  const revealAsk = React.useCallback((id: string) => {
    if (!smallAsks.some((s) => s.id === id)) return false;
    setOpened(null);
    setProducts(false);
    setTermOpen(true);
    wantSmallAsk(id);
    return true;
  }, [smallAsks]);
  const openQuestionHere = React.useCallback((id: string, list?: Decision[], label?: string) => {
    const at = slides.findIndex((s) => s.id === id);
    /* 🏠 HOMEFIX item 2: the question opened is what shows; Home goes. */
    if (useHome.getState().open) leaveHome();
    markSeen(id);
    const col = cols.find((c) => c.questions.some((d) => d.id === id));
    const d0 = col?.questions.find((q) => q.id === id);
    const x0 = d0 && feed ? chatsAbout(feed, d0.about)[0] : undefined;
    /* A picture question opens as slides unless its chat has a pane, where it opens in place with a press to the slides. */
    /* 🔀 SWAP (J, 7:55 pm: "the images also shouldnt stay within the coordinator panel anymore"): docked, a picture question always opens in place of the board. */
    if (at >= 0 && (isDocked || !(x0 && col?.panes.some((y) => y.id === x0.id)))) { if (isDocked) setOpened(null); setSlideAt(at); return; }
    if (isDocked && revealAsk(id)) return;
    if (!col || !feed) return;
    const d = d0!;
    const x = x0;
    setFocusQ(id);
    /* A question opens on its chat's pane: an open terminal shuts to show it. */
    /* ✉ MSGBOX P3.1 (J, 28 Nov: "clicking things is still seeming to save the previous line i had open … manual thing
       from now on"): while he has a line written, a click elsewhere leaves his open box as it is. */
    const writing = !!document.querySelector<HTMLTextAreaElement>("[data-agents-left] [data-void-text-input]")?.value.trim();
    if (isDocked) { if (!writing) setTermOpen(false); setProducts(false); }
    /* Mark 27: a chat's question opens in place on its pane, which stretches down; never over the column. */
    if (x && col.panes.some((y) => y.id === x.id)) {
      setOpened(null);
      setInPane((m) => ({ ...m, [x.id]: id }));
      setNudges((n) => ({ ...n, [x.id]: (n[x.id] ?? 0) + 1 }));
      return;
    }
    const mine = list ?? newestFirst(col.questions.filter((q) => (x ? chatsAbout(feed, q.about).some((y) => y.id === x.id) : !chatsAbout(feed, q.about).length)));
    setOpened({ col: col.id, kind: "question", id, list: mine.map((q) => q.id), label: label ?? (x ? askerName(x, priv) : col.label) });
  }, [cols, slides, feed, markSeen, isDocked, revealAsk, priv]);
  /* A slice of the pie, a moon or an orb asked for a question: it opens over its column here. */
  React.useEffect(() => { if (lit && Date.now() - lit.at < 2000) openQuestionHere(lit.id); }, [lit, openQuestionHere]);
  React.useEffect(() => {
    if (slideAt !== null) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape" && opened) { e.preventDefault(); e.stopPropagation(); setOpened(null); } };
    window.addEventListener("keydown", esc, true);
    return () => window.removeEventListener("keydown", esc, true);
  }, [opened, slideAt]);

  /** A press on an orb: its chat is pinned in its column; if a question waits about it, that question opens. */
  const pressOrb = (id: string) => {
    const col = colOf(id);
    if (!col) return;
    const chat = everyChat.find((x) => x.id === id);
    if (!chat) return;
    setPin((p) => (p === id ? null : id));
    const q = feed ? asksOf(feed, col, chat)[0] ?? (col.coord?.id === id ? col.own[0] : undefined) : undefined;
    if (q) openQuestionHere(q.id);
  };

  const archive = async (chat: LaneChat, archived: boolean) => {
    setGone((g) => { const n = { ...g, [chat.id]: archived }; keep(GONE_KEY, n); return n; });
    if (pin === chat.id) setPin(null);
    const r = await post(`${HELPER_ORIGIN}/lanes/archive`, { id: chat.id, archived }, true);
    if (archived) setUndo({ id: chat.id, name: chat.name, says: r.ok ? "" : `Off this screen. ${r.says}`, at: Date.now() });
    else { setUndo(null); if (!r.ok) setSaid(r.says); }
    if (r.ok) setTimeout(() => void readLanes(), 300);
  };
  React.useEffect(() => { if (!undo) return; const t = setTimeout(() => setUndo(null), 12_000); return () => clearTimeout(t); }, [undo]);
  React.useEffect(() => { if (!said) return; const t = setTimeout(() => setSaid(""), 8000); return () => clearTimeout(t); }, [said]);

  /* 🎛 CPANELBAR (J, 8 Dec 03:25: "i need new model icons and there needs to be one in the coordinator panel up top"). */
  const headMarks = useFeeds((s) => s.marks);
  const askModel = async (chat: LaneChat, model: string, effort: string): Promise<string> => {
    const r = await post(`${HELPER_ORIGIN}/lanes/press`, { kind: "model", target: chat.id, model, effort }, true);
    if (!r.ok) return r.says;
    setModels((m) => { const n = { ...m, [chat.id]: { model, effort } }; keep(MODEL_KEY, n); return n; });
    return "";
  };
  /**
   * 🧩 SETPICK: one choice in a several-set round. It is saved on its own (as the answer to the set's own question, or
   * a choose press naming the option), and the round stays until every set has one. Returns what to say and how many
   * sets still wait; null for a plain round, which goes the old way.
   */
  const chooseInSet = async (round: PictureRound, key: string): Promise<{ says: string; ok: boolean; left: number } | null> => {
    if (!isMultiSet(round)) return null;
    const set = setOf(round, key);
    if (!set) return { says: "Not saved: that picture is in none of this round's sets.", ok: false, left: round.sets.length };
    const r = set.question ? await post(ANSWER_URL, { id: set.question, answer: key }) : await post(`${HELPER_ORIGIN}/lanes/press`, { kind: "choose", target: round.id, option: key }, true);
    if (!r.ok) return { says: r.says, ok: false, left: round.sets.filter((x) => !x.chosen).length };
    setSetPicks((m) => { const n = { ...m, [round.id]: { ...m[round.id], [set.key]: key } }; keep(SET_PICKS_KEY, n); return n; });
    setTimeout(() => void readLanes(), 300);
    const left = round.sets.filter((x) => x.key !== set.key && !x.chosen).length;
    return { says: left ? `Saved ${key.toUpperCase()} for "${set.label}". ${left} more to choose.` : "", ok: true, left };
  };
  /**
   * 🧩 SETPICK 3 (J, 26 Nov: "combine the answer 19 and 49 or choose both as my winners while also prompting a line
   * specifically for it"): several picks in a set and J's own line, from the zoomed view's answer line. Each set is
   * saved on its own (its question's answer, or a choose press naming the keys "19, 49"); the line goes as a note on
   * the round (with a set's own question, inside its answer). The round is done when every set has a choice.
   */
  const answerRound: OnAnswer = async (s, picks, note) => {
    if (s.kind !== "round") return "Not saved: only a picture round takes several picks.";
    const round = s.r, mine: Record<string, string> = {};
    for (const set of round.sets) {
      const keys = (picks[set.key] ?? []).filter((k) => set.options.includes(k));
      if (!keys.length) continue;
      const said = keys.join(", ");
      const r = set.question ? await post(ANSWER_URL, { id: set.question, answer: note ? `${said} — ${note}` : said }) : await post(`${HELPER_ORIGIN}/lanes/press`, { kind: "choose", target: round.id, option: said }, true);
      if (!r.ok) return r.says;
      mine[set.key] = said;
    }
    if (!Object.keys(mine).length) return "Not saved: nothing was added to the answer.";
    if (note && round.sets.some((set) => mine[set.key] && !set.question)) {
      const r = await post(`${HELPER_ORIGIN}/lanes/press`, { kind: "note", target: round.id, text: `J's line for ${Object.values(mine).join(", ")}: ${note}` }, true);
      if (!r.ok) return r.says;
    }
    setSetPicks((m) => { const n = { ...m, [round.id]: { ...m[round.id], ...mine, ...(note ? { [NOTE_KEY]: note } : {}) } }; keep(SET_PICKS_KEY, n); return n; });
    setTimeout(() => void readLanes(), 300);
    const left = round.sets.filter((set) => !set.chosen && !mine[set.key]).length;
    if (!left && slideAt !== null && slideAt >= slides.length - 1) setSlideAt(null);
    return left ? `Saved ${Object.values(mine).join(", ")}. ${left} more to choose.` : "";
  };
  React.useEffect(() => { if (slideAt === null) setFill(false); }, [slideAt]);
  /* ❓ QFIX item 3 (J, 2 Dec 00:34: "the question shouldnt overlay the home, it should overtake it no point of both, home
     will always be the fallback"): a question or round opening in the workspace takes Home down (Home is not drawn
     behind it); when it closes, Home comes back if it was up when the question opened. */
  /* 🏠 HOMEFIX (J, 2 Dec: Home "should automatically be closed when something else is opened"): newer than QFIX's
     return: every question or round opened (a new one too, not only the first) takes Home down, and closing it does
     not bring Home back; Home opens again only from its own button. */
  React.useEffect(() => { if (slideAt !== null && useHome.getState().open) leaveHome(); }, [slideAt]);
  /* The one card's presses: the "To look at" page stays where it is, the item opens on the right. */
  const showSlide = (id: string) => { const at = slides.findIndex((x) => x.id === id); if (at >= 0) setSlideAt(at); return at >= 0; };
  /* 🧩 SETPICK 4 part F1: the round or picture question open in the board's place; its chat is who the column's box talks to. */
  const openSlide = isDocked && slideAt !== null ? slides[Math.min(slideAt, slides.length - 1)] ?? null : null;
  /* 🧭 WORKSPACE2: a round or question, or a check's picture, is the one thing in the workspace: opening the Library,
     Graphs, the skill tree or a model shuts it, and opening it shuts them. */
  /* 🧩 CPANELQ (J, 9 Dec): a question's model takes stand still in the workspace, each turning slowly (TakeBoard). */
  const [turnBoard, setTurnBoard] = React.useState<{ id: string; title: string; options: TurnOption[] } | null>(null);
  useWorkspaceSlot("round", (slideAt !== null && slides.length > 0) || !!turnBoard, () => { setSlideAt(null); setStageWide(false); setTurnBoard(null); });
  useWorkspaceSlot("check", !!shownCheck, () => { if (shownCheck) setOpened(null); });
  /* 💬 QHUB4 (J, 29 Nov ~06:15: "questions still small?"): a question with pictures opens with one option filling the
     board, its pick or A, no press first; the card's and the page's letters and ‹ › swap it from there. */
  const bigSlide = slideAt !== null ? slides[Math.min(slideAt, slides.length - 1)] ?? null : null;
  React.useEffect(() => {
    if (!bigSlide) return;
    const choices = optionsOf(bigSlide); const key = bigOnOpen(bigSlide.kind, choices) ?? choices.find(o => heldKind(o.model ?? "", o.glb ?? "") === "gun")?.key;
    if (!key) return;
    setFill(true);
    if (useWantOption.getState().want?.id !== bigSlide.id) wantOption(bigSlide.id, key);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bigSlide?.id]);
  /* 💬 QHUB6 (J, 29 Nov 18:58): the question row in the model view's bar and the big view's strip: one chip per asking
     chat in its colour; the question shown last stays "on" (its model take in the model view keeps the colour). */
  React.useEffect(() => { setAskChips(askChips(askedAll, (id) => tones.get(id) ?? "#ffd479", (e) => iconOf(e))); }, [askedAll, tones]);
  React.useEffect(() => { if (bigSlide) setAskOn(bigSlide.id); }, [bigSlide?.id]);
  /* 💬 QHUB6 item 5: the files' takes by chat and round. */
  React.useEffect(() => {
    setRoundFiles(roundsByChat(allRounds(feed?.rounds ?? [], feed?.questions ?? []), (lane) => {
      const c = feed ? chatsAbout(feed, lane)[0] : undefined;
      return c ? { code: askerWords(c, priv), icon: c.emoji ? iconOf(c.emoji) : "💬", tone: tones.get(c.id) ?? "#9fe3ff" } : null;
    }));
  }, [feed, tones, priv]);
  /* ❓ QFIX2 item 7 (J, 03:33: "there is no proper question page for these questions from the chats"): a round's
     "Answer" in the Lanterns folder opens its whole question box (what it asks, every option with its picture, picks,
     Send, Scrap all, Mark answered) in its chat's "To look at", with Files shut so it is in view. */
  const boxWant = useAsks((x) => x.box);
  React.useEffect(() => {
    if (!boxWant) return;
    useFiles.setState({ open: false });
    useAsks.setState({ boxSaid: revealAsk(boxWant.id) ? "" : "That round is answered already, or its chat is gone." });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boxWant?.n]);
  const askWant = useAsks((x) => x.want);
  React.useEffect(() => {
    if (!askWant) return;
    /* 🏠 HOMEFIX item 2: a question asked for from anywhere is the thing on show, never Home over it. */
    if (useHome.getState().open) leaveHome();
    const at = slides.findIndex((x) => x.id === askWant.id);
    setAskOn(askWant.id);
    if (at >= 0) showInChat(at, null); else openQuestionHere(askWant.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [askWant?.n]);
  const [pinnedAsk, setPinnedAsk] = React.useState<string | null>(null);
  const previewed = React.useRef<string | null>(null);
  /* 🧩 CPANELQ (J, 9 Dec: "switching between hovering questions goes back to the board before swapping causing a little
     delay"; "hovering it should be enough to move off the question and it stay open anyway"; "should not close when i move
     off the coordinator panel directly to the right into the expanded view"): leaving a question no longer drops its view
     at once. The view stays while the pointer is out in the workspace; pointing at another question swaps straight to it;
     it shuts only once the pointer has rested 350 ms in the C-Panel away from any question. */
  const leaveT = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const leaveOff = React.useRef<(() => void) | null>(null);
  const keepPreview = () => { if (leaveT.current) clearTimeout(leaveT.current); leaveT.current = null; leaveOff.current?.(); leaveOff.current = null; };
  const shutLater = (id: string, shut: () => void) => {
    keepPreview();
    const arm = () => { if (!leaveT.current) leaveT.current = setTimeout(() => { leaveT.current = null; leaveOff.current?.(); leaveOff.current = null; if (previewed.current === id) { previewed.current = null; shut(); } }, 350); };
    const move = (e: PointerEvent) => {
      const el = e.target instanceof Element ? e.target : null;
      if (el?.closest("[data-manager-column]")) arm();
      else if (leaveT.current) { clearTimeout(leaveT.current); leaveT.current = null; }
    };
    window.addEventListener("pointermove", move);
    leaveOff.current = () => window.removeEventListener("pointermove", move);
    arm();
  };
  React.useEffect(() => () => keepPreview(), []);
  /* ❓ QFIX2 item 4 (J, 03:18: "i cant see the entirety of the pane because of the growing prompt"): the line at the
     column's foot grows as J types (up to 160 px) and lies over the column; the column keeps that much room under its
     last part, so everything above the line can still be scrolled to. */
  const footWatch = React.useCallback((el: HTMLDivElement | null) => {
    const host = el?.parentElement;
    if (!el || !host || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => host.style.setProperty("--void-h", `${el.offsetHeight}px`));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const stack = {
    shown: slideAt !== null ? slides[Math.min(slideAt, slides.length - 1)]?.id ?? null : null, filled: fill,
    onShow: (id: string) => { if (showSlide(id)) setFill(false); },
    onFill: (id: string, on: boolean) => { if (showSlide(id)) setFill(on); },
    onQuestion: (id: string) => openQuestionHere(id),
    onLine: (id: string) => { if (showSlide(id)) { setFill(false); setLineFocus((k) => k + 1); } else openQuestionHere(id); },
    /* 💬 QHUB6 Part 3 (J: "it should ONLY open on hover unless clicked not open permanently"): pointing previews a
       picture question on the board and leaving takes it away again; a press opens it for good (model takes in the model
       view), a press again closes it. Model-take questions preview inside their own box only (a live model there). */
    pinned: pinnedAsk,
    /* ✏️ MARKSNAP (J, 8 Dec 02:13: "the floating panel is opening this screen for some reason?"): the floating twin sits
       over the workspace, so pointing at its questions never swaps the workspace behind it; a press still opens one. */
    onPreview: (id: string | null) => {
      if (pinnedAsk || twin) return;
      if (id === null) { const was = previewed.current; if (was) shutLater(was, () => setSlideAt(null)); return; }
      const sl = slides.find((x) => x.id === id);
      if (!sl || hasTakes(optionsOf(sl))) return;
      keepPreview();
      if (showSlide(id)) { setFill(false); previewed.current = id; }
    },
    /* ❓ PANEQ2 job 3 (J, 8 Dec 20:21: "this view needs to come up whenever there is any question hovered over in the chat
       panes … expand or stay open on click"): pointing at a pane's question box opens its full view, model takes too
       (the round's view in the workspace); leaving takes it away unless a press kept it (onOpen). */
    onHover: (sl: Slide, on: boolean) => {
      if (pinnedAsk || twin) return;
      const takes = hasTakes(optionsOf(sl));
      if (!on) {
        if (previewed.current !== sl.id) return;
        shutLater(sl.id, () => { setSlideAt(null); if (takes) { setModelColumns([]); setTurnBoard(null); } });
        return;
      }
      keepPreview();
      const was = previewed.current ? slides.find((x) => x.id === previewed.current) ?? null : null;
      if (was && was.id !== sl.id && hasTakes(optionsOf(was)) && !takes) { setModelColumns([]); setTurnBoard(null); }
      const at = slides.findIndex((x) => x.id === sl.id);
      if (at >= 0) { showInChat(at, null); setFill(false); previewed.current = sl.id; return; }
      if (takes) { showWordQuestion(sl, null); previewed.current = sl.id; }
    },
    onOpen: (sl: Slide) => {
      keepPreview();
      previewed.current = null;
      if (pinnedAsk === sl.id) { setPinnedAsk(null); setSlideAt(null); setTurnBoard(null); return; }
      setPinnedAsk(sl.id);
      const at = slides.findIndex((x) => x.id === sl.id);
      if (at < 0) { if (hasTakes(optionsOf(sl))) showWordQuestion(sl, null); return; }
      showInChat(at, null);
      const choices = optionsOf(sl); if (!hasTakes(choices) || choices.some(o => heldKind(o.model ?? "", o.glb ?? "") === "gun")) setFill(true);
    },
    /* 🔍 ONE TAKE (J, 1 Dec: "Clicking on the image here should only open the SINGLE one I clicked on instead of every
       single one in the round"): a press on one take's picture opens that take alone (a model take in the model view, a
       picture big on the board), never the round's every take as workspace columns. */
    onOpenOne: (sl: Slide, key: string) => {
      previewed.current = null;
      setPinnedAsk(sl.id);
      const at = slides.findIndex((x) => x.id === sl.id);
      if (at < 0) { showWordQuestion(sl, key); return; }
      showInChat(at, key);
    },
    onAnswer: async (sl: Slide, answer: string) => {
      /* A round takes its letters (❓ QFIX2: several, "B, D"); J's own words on a round go to its chat as a note (a round has no free answer). */
      const keys = optionsOf(sl).map((o) => o.key.toLowerCase());
      const letters = answer.split(",").map((k) => k.trim().toLowerCase()).filter(Boolean);
      if (sl.kind === "round" && !(letters.length && letters.every((k) => keys.includes(k)))) {
        const r = await post(`${HELPER_ORIGIN}/lanes/press`, { kind: "note", target: sl.id, text: `J's answer to "${sl.title}": ${answer}` }, true);
        if (!r.ok) return r.says;
        answeredHere(sl.id, answer);
        if (pinnedAsk === sl.id) setPinnedAsk(null);
        return "";
      }
      const r = await choose(sl, answer);
      if (r) return r;
      /* ❓ QFIX2 item 6: kept in this browser, so it leaves every list now, whatever Helper J runs. */
      answeredHere(sl.id, answer);
      if (pinnedAsk === sl.id) setPinnedAsk(null);
      return "";
    },
    /* ❓ QFIX2 item 5 (J, 03:19: "I didnt like any of them, it should be a scrap all"): none of these, try again. A
       question gets it as its answer; a round gets a note with J's why and a "none" choice, both read by its chat. */
    onScrap: async (sl: Slide, why: string) => {
      const words = scrapWords(why);
      if (sl.kind === "round") {
        const n = await post(`${HELPER_ORIGIN}/lanes/press`, { kind: "note", target: sl.id, text: `Scrap all on "${sl.title}": ${words}` }, true);
        if (!n.ok) return n.says;
        const c = await post(`${HELPER_ORIGIN}/lanes/press`, { kind: "choose", target: sl.id, option: "none" }, true);
        if (!c.ok) return c.says;
      } else {
        const r = await post(ANSWER_URL, { id: sl.id, answer: words });
        if (!r.ok) return r.says;
      }
      answeredHere(sl.id, sl.kind === "round" ? "none" : words);
      if (pinnedAsk === sl.id) setPinnedAsk(null);
      setTimeout(() => void readLanes(), 300);
      return "";
    },
  };
  /* 🎚 RATESEND: a round he took back is in the lists again. */
  React.useEffect(() => { const back = (e: Event) => setSetPicks((m) => { const n = { ...m }; delete n[(e as CustomEvent<string>).detail]; keep(SET_PICKS_KEY, n); return n; }); window.addEventListener(TOOK_BACK_EVENT, back); return () => window.removeEventListener(TOOK_BACK_EVENT, back); }, []);
  const notePlainPick = (id: string, key: string) => setSetPicks((m) => { const n = { ...m, [id]: { "": key } }; keep(SET_PICKS_KEY, n); return n; });
  /* 📋 QHUB2: the coordinator chat's question card opens a question on the board, one at a time, and a letter there shows that option big. */
  const showInChat = (at: number, key: string | null) => {
    const sl = slides[at];
    if (!sl) return;
    markSeen(sl.id);
    /* 💬 QHUB6 Part 2 (J, 29 Nov 19:18: "I would prefer the model view was the default view instead of these images when
       clicking on a question … I want model view to instantly swap between each on hover of options and all 4 show when
       i click on a question"): a question whose options are model takes opens them all side by side in the model view;
       pointing at a letter brings that take up alone at once (it is already loaded). */
    const opts = optionsOf(sl);
    if (hasTakes(opts)) {
      setAskOn(sl.id);
      publishTakes(opts);
      const o = key ? opts.find((x) => x.key === key) : null;
      const said = o ? openTake(o) : openAllTakes(opts);
      if (!said) { setSlideAt(null); return; }
    }
    if (isDocked) setOpened(null);
    setSlideAt(at);
    if (key) { setFill(true); wantOption(sl.id, key); }
  };
  /* 💬 QHUB6 Part 2 (J, 19:18: "the how quick may a flip turn speed up … one has 4 abcd options but i cant see any when i
     click on it"): a question with no pictures has no board slide; its model takes open in the model view, else a press
     opens its page (every option with its words) in the C-Panel. Pointing at its letters opens nothing then. */
  const showWordQuestion = (sl: Slide | undefined, key: string | null) => {
    if (!sl) return;
    const opts = optionsOf(sl);
    if (hasTakes(opts)) {
      setAskOn(sl.id);
      publishTakes(opts);
      const o = key ? opts.find((x) => x.key === key) : null;
      if (o) { setTurnBoard(null); openTake(o); return; }
      const turn = opts.flatMap((x) => { const t = takeOf(x, HELPER_ORIGIN); return t ? [{ key: x.key, label: x.label, desc: x.desc, url: t.url, clip: x.clip ?? "" }] : []; });
      if (turn.length) { setSlideAt(null); setTurnBoard({ id: sl.id, title: sl.title ?? "", options: turn }); } else openAllTakes(opts);
      return;
    }
    if (!key) { setAskOn(sl.id); openQuestionHere(sl.id); }
  };
  /* 💬 QHUB4 Part 3: one question card for `list` (indexes into it), opening its slide on the board. */
  const cardFor = (list: Slide[], tone: string, inLine = false) => {
    if (!list.length) return null;
    const on = openSlide ? list.findIndex((x) => x.id === openSlide.id) : -1;
    const g = (at: number) => slides.findIndex((x) => x.id === list[at]?.id);
    /* A press on the card is the card's, not the pane's (no fold, no flip). */
    return <div data-pane-question="" onClick={(e) => e.stopPropagation()}><QuestionInChat inLine={inLine} slides={list} openAt={on >= 0 ? on : null} tone={tone}
      onShow={(at, key) => { const i = g(at); if (i >= 0) showInChat(i, key); else showWordQuestion(list[at], key); }} onChoose={choose} onTweak={(at) => { showInChat(g(at), null); setLineFocus((k) => k + 1); }} onDone={() => setSlideAt(null)} /></div>;
  };
  const choose = async (s: Slide, key: string): Promise<string> => {
    if (s.kind === "round") {
      const one = await chooseInSet(s.r, key);
      if (one) {
        /* The last set chosen: the round leaves the list, so the same place is the next round (or the columns). */
        if (one.ok && !one.left && slideAt !== null && slideAt >= slides.length - 1) setSlideAt(null);
        return one.says;
      }
    }
    const r = s.kind === "question" ? await post(ANSWER_URL, { id: s.id, answer: key }) : await post(`${HELPER_ORIGIN}/lanes/press`, { kind: "choose", target: s.id, option: key }, true);
    if (!r.ok) return r.says;
    /* 🧩 SETPICK 2: a plain round J chose leaves every list at once (as an answered question does), until the feed says the same. */
    if (s.kind === "round") notePlainPick(s.id, key);
    setTimeout(() => void readLanes(), 300);
    /* The next one, or the columns after the last: a chosen round has left the list, so the same place is the next. */
    if (slideAt !== null && slideAt < slides.length - 1) setSlideAt(slideAt); else setSlideAt(null);
    return "";
  };
  const answerRef = React.useRef<(id: string, text: string) => Promise<string>>(async () => "");
  /* 💬 QHUB6 Part 5: the model view's Tweak answers through here: a question's answer is saved (and it leaves at
     once, as a choice does), a round's words go to its chat as a note. */
  React.useEffect(() => {
    answerRef.current = async (id: string, text: string) => {
      const sl = (askedAll as Slide[]).find((x) => x.id === id);
      if (sl?.kind === "round") { const r = await post(`${HELPER_ORIGIN}/lanes/press`, { kind: "note", target: id, text }, true); return r.ok ? "" : r.says; }
      if (sl) return choose(sl, text);
      const r = await post(ANSWER_URL, { id, answer: text });
      return r.ok ? "" : r.says;
    };
  });
  /* ⚡ GROUNDWORK: one function for as long as the panel stands (a new one each draw drew every question again), gone with it. */
  React.useEffect(() => {
    const answer = (id: string, text: string) => answerRef.current(id, text);
    useAskAnswer.setState({ answer });
    return () => { if (useAskAnswer.getState().answer === answer) useAskAnswer.setState({ answer: null }); };
  }, []);
  const check = async (id: string): Promise<string> => { const r = await post(`${HELPER_ORIGIN}/lanes/press`, { kind: "check", target: id }, true); return r.ok ? "" : r.says; };

  const [body, width, height] = useWidth<HTMLDivElement>();
  /* J's drawing (marks 12 and 13): the column off the left wall, the ring top right with the terminal under it. */
  const lay = isDocked ? { stacked: false, gap: 8, rail: 0, col: Math.max(240, width - 16), orbsH: 0 } : layoutOf(width, height, cols.length);
  const stacked = lay.stacked;
  const colW = lay.col;
  /* Docked: only the pressed coordinator's column (the first live one when the id is "" or gone). */
  const dockedId = isDocked ? (cols.some((c) => c.id === docked) ? docked : cols[0]?.id ?? "") : "";
  const current = currentOf(cols);
  const allOpen = cols.flatMap((c) => c.questions);
  const openQ = (opened?.kind === "question" ? allOpen.find((d) => d.id === opened.id) : focusQ ? allOpen.find((d) => d.id === focusQ) : undefined) ?? null;
  const qLabel = opened?.kind === "question" ? opened.label : openQ && feed ? (chatsAbout(feed, openQ.about)[0]?.code ?? "") : "";
  /* Mark 42: Delete a question or a round: gone from view at once, a press for the coordinator. */
  const deleteItem = (id: string) => {
    deleteQuestion(id, slides.find((x) => x.id === id)?.title ?? "");
    if (opened?.kind === "question" && opened.id === id) setOpened(null);
    if (focusQ === id) setFocusQ(null);
    setSlideAt((a) => (a === null ? a : slides.filter((x) => x.id !== id).length ? Math.min(a, slides.filter((x) => x.id !== id).length - 1) : null));
  };
  /* Mark 43: End a chat: off the ring and the column at once (to the archive), a press for the coordinator; mark 44: ask first while it works. */
  const endChat = (x: LaneChat, sure = false) => {
    if (!sure && endWords(x)) { setEnding(x); return; }
    setEnding(null);
    setGone((g) => { const n = { ...g, [x.id]: true }; keep(GONE_KEY, n); return n; });
    if (pin === x.id) setPin(null);
    void post(`${HELPER_ORIGIN}/lanes/press`, { kind: "end", target: x.id }, true).then((r) => setSaid(r.ok ? `Ended ${labelOf(x)}: off the ring now; its open questions stay with the coordinator.` : `Off this screen only. ${r.says}`));
  };
  const continueIn = async (d: Decision): Promise<string> => { const r = await post(`${HELPER_ORIGIN}/lanes/press`, { kind: "continue", target: d.id, text: "" }, true); return r.ok ? "Saved: the coordinator starts a chat to carry it on." : r.says; };
  const pressFor = async (kind: string, target: string, text: string): Promise<string> => { const r = await post(`${HELPER_ORIGIN}/lanes/press`, { kind, target, text }, true); return r.ok ? "" : r.says; };
  const firstRound = slides.findIndex((x) => x.kind === "round");
  /* 🪐 SKY (edit 13): the open picture questions and rounds go to the message box's boxes; a press opens its slide.
     🎞️ STRIP (J, 18 Nov): newest first, each in the border of the chat that made it, with that chat's icon. */
  const boxPictures = React.useMemo(() => {
    const chats = cols.flatMap((c) => [...(c.coord ? [c.coord] : []), ...c.panes, ...c.foot]);
    /* 🪡 MEND: `slidesOf` already sorts newest first, so the strip and Previous / Next share one order. */
    return slides.map((x) => {
      const chat = chats.find((c) => c.name === x.who);
      const icon = chat ? labelParts(chat).emoji || (chat.emoji ?? "").trim() || "💬" : undefined;
      /* 🔀 SWAP item 8: the thumbnail is Claude's pick alone; a press opens the round's grid. */
      return { id: x.id, kind: x.kind, title: x.title, src: pickPicture(x, base), ...(chat ? { frame: STATE_COLOUR[chat.state], icon, who: labelOf(chat) } : {}) };
    });
  }, [slides, cols, base]);
  const sayTo = async (x: LaneChat, words: string): Promise<string> => { const r = await post(`${HELPER_ORIGIN}/lanes/press`, { kind: "say", target: x.id, text: words }, true); return r.ok ? "" : r.says; };
  /* 💠 POLISH2 (mark 13): a chat's first open question with pictures. 🎞️ STRIP (J, 18 Nov): rounds show only in the
     message box's strip now, never by their chat. */
  const picsOf = (x: LaneChat, asks: Decision[]): Omit<PeekPictures, "right" | "top"> | null => {
    const shots = (o: { key: string; label: string; picture: string }[]) => o.filter((p) => pictureKind(p.picture) === "image").map((p) => ({ key: p.key, label: p.label, src: pictureUrl(base, p.picture) }));
    const d = newestFirst(asks).find(hasPictures);
    return d ? { id: d.id, chat: x.id, title: d.question, pictures: shots(d.options) } : null;
  };
  /* 💬 CHATBOX: one question's pictures for the "Asking you" popup (none when it has none). */
  const picsOne = (x: LaneChat, d: Decision): Omit<PeekPictures, "right" | "top"> => ({ id: d.id, chat: x.id, title: d.question,
    pictures: d.options.filter((p) => p.picture && pictureKind(p.picture) === "image").map((p) => ({ key: p.key, label: p.label, src: pictureUrl(base, p.picture!) })) });
  const loose = unowned(pc, cols);
  /* ❓ PANEQ: a pane's cube shows its questions where they are; a chat with only things to try still opens that list. */
  /* ❓ PANEQ2 job 1 (J, 8 Dec 20:47 / 20:49): docked, a cube opens the all-in-one list (every question and round, every
     page, every button); a press on a question there opens its full view and its box in its pane. */
  /* 🧊 CUBEQ (J, 8 Dec 20:47: "the cube in the cpanel is taking me to the top of the chat pane questions that should be
     within the respective existing chat panes, and they arent opening anything in the workspace"): docked, a pane's
     cube shows that chat's questions in its own pane and opens one in the workspace (its picture round first, else the
     newest); pressed again while one of its own is open, it shuts. The coordinator's head cube keeps PANEQ2's
     all-in-one list; a question pressed there takes this same route. */
  const chatById = (id: string) => cols.flatMap((c) => [...(c.coord ? [c.coord] : []), ...c.panes, ...c.foot]).find((y) => y.id === id);
  const firstAskOf = (owner: string) => [...(cubes.get(owner) ?? [])].sort((a, b) => askTime(b) - askTime(a))[0]?.id ?? smallAsks[0]?.id;
  const openCube = (colId: string, chat: string) => { if (isDocked) { const first = firstAskOf(chat); if (first) revealAsk(first); return; } setOpened({ col: colId, kind: "cube", chat }); };
  const flip = (x: LaneChat, was: boolean) => setFlipped((f) => { const n = { ...f, [x.id]: !was }; keep(OPEN_KEY, n); return n; });
  const tab: React.CSSProperties = { height: 21, padding: "0 6px", borderRadius: 7, fontSize: 10.5, fontWeight: 700, color: INK, background: "rgba(255,255,255,.1)", border: "1px solid rgba(255,255,255,.26)" };
  /* J, 22 Nov ("I can hardly read the button"): each tab is its icon and its word, tall enough to press. */
  const iconTab: React.CSSProperties = { ...tab, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 4, minWidth: 30, height: 26, padding: "0 8px", fontSize: 11.5, fontWeight: 700 };
  const head: React.CSSProperties = { height: 24, padding: "0 9px", borderRadius: 7, fontSize: 11.5, fontWeight: 700, color: INK, background: "rgba(255,255,255,.1)", border: "1px solid rgba(255,255,255,.26)" };

  return (<ChatColours.Provider value={tones}>
    <section data-agents-manager={isDocked ? undefined : ""} data-agents-docked={isDocked ? dockedId : undefined} data-agents-twin={twin ? dockedId : undefined} data-manager-columns={cols.length} aria-label={isDocked ? "Coordinator panel" : "Agents manager"} className={isDocked ? "relative flex min-h-0 flex-1 flex-col" : "fixed inset-x-0 bottom-0 top-(--topbar-h) z-[65] flex flex-col"} style={{ fontFamily: mono, color: INK, background: isDocked ? "transparent" : "#06030c" }}>
      {/* Mark 32: the same nebula the boards stand on (the workspace's own ground), not a background of its own. Docked, the board's own ground is beside it. */}
      {isDocked ? null : <div aria-hidden data-manager-nebula="workspace" className="pointer-events-none absolute inset-0"><Workspace /></div>}
      <style data-pane-polish="">{PANE_POLISH_CSS}{LOOKS_CSS}</style>
      <PicturePeek peek={peekPics} />
      {/* 🚀 STARTER: the status line at the very top: prepared, working of the limit, each prepared chat with Start. */}
      <QueueLine feed={feed} />
      {isDocked ? (
        /* 🪐 SKY (J, 18 Nov, edit 4): the whole ring board at the top left, above the coordinator, on the nebula. */
        feed ? (
          <>
          <div data-manager-orbs="" data-ring-top="" className="relative z-10 shrink-0" style={{ height: topH, width: "100%", maxWidth: Math.max(420, Math.round(topH * 2.2)) }}>
            <LanesBoard beside={{ feed: beside.feed, colours: beside.colours, names: beside.names, counts: beside.counts, lit: point ?? over ?? pin, onPoint: setPoint, onPress: pressOrb, slots: beside.slots, archived: inNucleus.length, onNucleus: () => setNucleusOpen((o) => !o) }} />
            {nucleusOpen ? <NucleusList chats={inNucleus} now={now} onClose={() => setNucleusOpen(false)} onPutBack={(x) => void archive(x, false)} /> : null}
          </div>
          {orbitOpen ? <TopEdge height={topH} onHeight={setTopH} dflt={RING_TOP_H} /> : null}
          </>
        ) : null
      ) : <header className="relative z-10 flex h-9 shrink-0 items-center gap-3 px-3" style={{ borderBottom: "1px solid rgba(255,255,255,.14)", background: "rgba(6,3,12,.55)" }}>
        <span className="text-xs font-semibold tracking-wide">AGENTS MANAGER</span>
        <span data-manager-helper={helper.state} className="inline-flex items-center gap-1.5" style={{ fontSize: 11, color: SOFT }}>
          <span aria-hidden className="inline-block size-2 rounded-full" style={{ background: HELPER_COLOUR[helper.state] }} />{helperWords(helper.state, helper.paired)}
        </span>
        {/* What runs on the PC for no chat here: by its label's own word, never "no session". */}
        <span data-manager-loose={loose.length} className="flex min-w-0 items-center gap-2 overflow-hidden" style={{ fontSize: 10.5, color: SOFT }}>
          {loose.slice(0, 4).map((o) => <span key={o.key} data-manager-loose-owner={o.key} className="shrink-0 rounded-full px-2" style={{ background: "rgba(255,255,255,.08)", border: "1px solid rgba(255,255,255,.16)" }} title={shareLines(o, "its total", priv).map((l) => l.words).join("\n")}><b style={{ color: "#fff" }}>{priv && /^local_|^[0-9a-f-]{20,}$/i.test(o.key) ? "a chat" : (o.title || o.key)}</b>{priv ? "" : ` · ${memWords(o.memBytes)}`}{upWords(o.startedAt, now) ? ` · ${upWords(o.startedAt, now)}` : ""}</span>)}
          {cost.asked && !pc ? <span data-manager-no-cost="">PC cost shows once the Helper on your PC is on and updated</span> : null}
        </span>
        <span className="ml-auto flex items-center gap-1.5">
          {/* Mark 40: the console's bar, what the Helper can serve: Words, Rounds, Merges. */}
          <button type="button" data-manager-words={words ? "on" : "off"} aria-pressed={words} style={head} title={words ? "Words on: every chat's sentences show. Press to hide them." : "Words off: press to show every chat's sentences."} onClick={() => setWords((w) => { keep(WORDS_KEY, { on: !w }); return !w; })}>{words ? "Words on" : "Words off"}</button>
          <button type="button" data-manager-rounds={slides.filter((x) => x.kind === "round").length} style={{ ...head, opacity: firstRound >= 0 ? 1 : 0.5 }} disabled={firstRound < 0} title="Every open picture round, across the screen" onClick={() => setSlideAt(firstRound)}>Rounds · {slides.filter((x) => x.kind === "round").length}</button>
          <button type="button" data-manager-merges={feed?.merges?.length ?? 0} aria-expanded={mergesOpen} style={head} onClick={() => setMergesOpen((o) => !o)}>Merges{feed?.merges?.[0] ? ` · ${feed.merges[0].n} ${feed.merges[0].state}` : ""}</button>
          {/* 🧹 SWEEP: every Claude chat program and test server on this PC; the list opens on a press. */}
          <RunningOnPc who={whoRuns} priv={priv} look="head" side="right" keyStyle={head} />
          <button type="button" data-manager-markup="" style={head} title="Mark up: draw on the screen to show the coordinator what is wrong; each stroke names what it touches" onClick={() => openMarkup()}>✍️ Mark up</button>
          <button type="button" data-manager-private={priv ? "on" : "off"} aria-pressed={priv} style={head} title={priv ? "Private: names are badges, memory and models are hidden. Press to show them." : "Private is off: press to hide names, memory and models for a screenshot."} onClick={() => setPrivate(!priv)}>{priv ? "👤 Private" : "Private off"}</button>
          <button type="button" data-manager-to-dock="" style={head} title="Back to the coordinator's panel beside the board" onClick={closeManager}><PanelLeft className="mr-1 inline size-3.5" />Panel</button>
          <button type="button" data-manager-close="" aria-label="Close agents" style={{ ...head, padding: "0 6px" }} onClick={closeDock}><X className="size-3.5" /></button>
        </span>
      </header>}
      <div ref={body} data-manager-body="" className={cn("relative z-10 flex min-h-0 flex-1 gap-2 p-2", stacked ? "flex-col overflow-y-auto" : "flex-row")} style={{ paddingLeft: stacked || isDocked ? 8 : lay.gap }}>
        {/* QUOTE A: never "isn't answering" before a read has come back; Chrome's block in its own words. */}
        {!feed ? <p data-manager-empty={lanesAsked ? "answered" : "reading"} className="m-auto max-w-md text-center" style={{ fontSize: 13, color: SOFT }}>{emptyWords({ asked: lanesAsked, helperState: helper.state, access, reached: lanesReached })}</p> : null}
        {cols.map((col, ci) => {
          const cc = col.colours;
          const on = !!point && colOf(point)?.id === col.id;
          const sum = columnCost(pc, col);
          const page = opened && opened.col === col.id ? opened : null;
          const q = page?.kind === "question" ? col.questions.find((d) => d.id === page.id) ?? null : null;
          const cubeChat = page?.kind === "cube" ? everyChat.find((x) => x.id === page.chat) ?? null : null;
          const coordCube = col.coord ? cubes.get(col.coord.id)?.length ?? 0 : 0, coordChecks = col.coord && feed ? cubeOf(feed, col.coord).checks.length : 0;
          /* 💠 POLISH2 (mark 8): the head says the name once: "C15" is not followed by "🧭 C15". */
          /* 🕹 CONSOLE3: a coordinator's head shows its one name (`coordName`), the same as its C badge, so it is said once. */
          const headName = col.coord ? coordName(col) : col.name;
          const nameTwice = headName.trim().toLowerCase() === coordName(col).trim().toLowerCase();
          const coordAge = col.coord ? ageOf(col.coord.lastSeen || col.coord.sentAt, now) : "";
          const peek = [pin, point].map((id) => (id && !col.panes.some((p) => p.id === id) ? col.foot.find((x) => x.id === id) : undefined)).find(Boolean); /* 🗳 ROUNDTIDY2: never a second copy of a pane already shown */
          /* Docked, the foot is one press to the page of what this coordinator made (line 10), not the list. */
          const foot = isDocked ? false : footOpen[col.id] ?? true;
          const ages = col.foot.map((x) => ageOf(x.lastSeen || x.sentAt, now)).filter(Boolean);
          /* 🔤 PANELFONT (J, 10 Dec 08:13: "these questions couldnt have just been put in the coordinator? i dont want them
             with chats put it in the coordinators part of the terminal"): docked, the questions of chats that ended sit in
             the coordinator's terminal (its open message box), under its newest message; never among the chat panes. */
          const carried = col.carried.length && !isDocked ? <SmallQuestions slides={smallAsks.filter((s) => col.carried.some(({ d }) => d.id === s.id))} ended={endedAsks} onChoose={choose} onContinue={(s) => (s.kind === "question" ? continueIn(s.d) : Promise.resolve(""))}
            onShow={(s, key) => { const at = slides.findIndex((y) => y.id === s.id); if (at >= 0) showInChat(at, key); else showWordQuestion(s, key); }} /> : null;
          const groups = feed ? questionGroups(feed, col.questions, seenIds, now) : null;
          const qList = q && page?.kind === "question" ? page.list.map((id) => col.questions.find((d) => d.id === id)).filter((d): d is Decision => !!d) : [];
          const areas = areasIn(col.panes);
          const wideCol = opened?.kind === "cube" ? opened.col : null;
          /* 📑 PROPERPAGES: what the page keys and the Notes, Questions and Usage pages read (docked only). */
          const pageChats = isDocked ? col.panes.filter((x) => !x.id.startsWith("pending:")) : [];
          /* 💬 COORDCHAT: the Questions page lists what the coordinator's chat lists, once each. */
          const pageAsks = isDocked ? smallAsks.map((x): AllAsk => {
            const opts = x.kind === "question" ? x.d.options : x.r.options, p = opts.find((o) => o.picture && pictureKind(o.picture) === "image")?.picture;
            return { id: x.id, kind: x.kind, title: x.title, code: x.chat ? askerName(x.chat, priv) : x.who, at: Date.parse((x.kind === "question" ? x.d.askedAt || x.d.asked : x.r.at) ?? "") || 0, tone: (x.chat && tones.get(x.chat.id)) || "#ff6fd8", mine: false, about: slideKind(x), options: optionsOf(x).map((o) => [rateKey(x, o), o.key]), chatDone: askTally.get(x.chat ? askerName(x.chat, priv) : x.who), ...(p && base ? { pic: pictureUrl(base, p) } : {}) };
          }) : [];
          const pageLast = lastWrote([...(col.coord ? [col.coord] : []), ...everyChat]);
          const cpage = isDocked && cpages.open !== "chats" && cpages.open !== "start" ? cpages.open : null;
          if (wideCol && wideCol !== col.id) return null;
          if (isDocked && col.id !== dockedId) return null;
          /* Mark 45: the cube's column takes all the room left of the rail. */
          const thisW = isDocked ? colW : wideCol ? (stacked ? colW : Math.max(colW, width - lay.gap - lay.rail - 32)) : colW;
          return (
            <section key={col.id} data-manager-column={col.id} data-wide={wideCol ? "1" : undefined} data-label={col.label} data-current={col.current ? "1" : "0"} data-outer={cc.outer} data-inner={cc.inner} data-lit={on || over === col.id ? "1" : "0"}
              onMouseEnter={() => setOver(col.id)} onMouseLeave={() => setOver((o) => (o === col.id ? null : o))}
              className={cn("flex min-h-0 shrink-0 flex-col", isDocked && "relative")} style={{ boxSizing: "border-box", width: thisW, minHeight: stacked ? 480 : undefined, border: isDocked ? 0 : `${RING.outer}px solid ${cc.outer}`, padding: isDocked ? RING.rim : undefined, borderRadius: isDocked ? RING.paneRadius + 2 : RING.radius, boxShadow: isDocked ? `0 0 7px ${cc.glow ?? cc.outer}55` : on || over === col.id ? `0 0 0 1px #fff, 0 0 30px ${cc.glow ?? cc.outer}` : `${cc.edge ? `0 0 0 1px ${cc.edge}, ` : ""}0 0 16px ${cc.glow ?? cc.outer}66`, transition: "box-shadow .15s", background: flat ?? undefined }}>
              {/* 💠 RIM (J, 24 Nov: "the true rim that has been covering or surrounding all of these motion boxes"): docked, the
                  panel wears the motion boxes' own rim in the coordinator's colour, one slow light travelling round it. */}
              {isDocked ? <span aria-hidden data-coord-rim={cc.block} data-kind={cc.block} className="coord-rim" style={rimLook(cc) as React.CSSProperties} /> : null}
              {/* 💠 POLISH2 (mark 11): one border all round the column, the same beside the head and beside the chats: the second, inner ring is gone. */}
              <div data-manager-ring-inner="" className="flex min-h-0 flex-1 flex-col overflow-hidden" style={{ boxSizing: "border-box", border: 0, borderRadius: RING.innerRadius, background: cc.fill, backdropFilter: "saturate(1.2)" }}>
                {/* The head band: a design block in the column's colour, divided from the chats by a line in the ring's inner colour. */}
                <Block kind={cc.block} turn={cc.turn} tone={cc.filter} seed={col.id} at={ci} data-manager-head={col.id} data-head-look={isDocked ? headLook : undefined} className="shrink-0" style={{ ["--head-tone" as string]: cc.inner, borderBottom: `${RING.inner}px solid ${cc.inner}`, padding: "11px 13px 10px" }}
                  onMouseEnter={() => setPoint(col.coord?.id ?? col.id)} onMouseLeave={() => setPoint(null)}>
                  {/* As drawn: the C-number big at the left, the turn number at the right of the first line. */}
                  <div className="flex items-start gap-x-2">
                    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2.5 gap-y-1">
                    {/* 🎛️ PANEL2 (J's e4): docked, the C-number is a press to rename the coordinator, and its colour button stands right after it. */}
                    {isDocked && col.coord ? (
                      <span data-head-label="" className="inline-flex shrink-0 items-center" style={{ gap: 4 }}>
                        {/* 🪟 PANEPOLISH2 (J's 21:34 mark 1): the emoji first, before the C number; a press picks another. */}
                        <EmojiDrop id={col.coord.id} label={coordName(col)} emoji={col.coord.emoji ?? ""} tone={cc.inner} size={22} face={(e, s) => <Emoji e={e} size={s} />} />
                        <RenameLabel id={col.coord.id} label={coordName(col)} emoji={col.coord.emoji ?? ""} tone={cc.inner} style={{ fontFamily: HEAD_FONT, fontSize: 31, lineHeight: "30px", fontWeight: 700, color: cc.inner, letterSpacing: ".01em", fontVariantNumeric: "lining-nums" }} />
                      </span>
                    ) : <b data-manager-cnumber="" style={{ fontFamily: HEAD_FONT, fontSize: 31, lineHeight: "30px", fontWeight: 700, color: cc.inner, letterSpacing: ".01em", fontVariantNumeric: "lining-nums" }}>{coordName(col)}</b>}
                    {/* 💠 POLISH2 (16:42, mark 3): after it, a folder for each build its chats work on. */}
                    {/* 🗂️ HEADER (J, 23 Nov): docked, each folder opens on the right, with Questions & guides and Pictures beside them. */}
                    {isDocked ? <HeadButtons areas={areas} feed={feed} tone={cc.inner} now={now} send={async (b) => { const r = await post(`${HELPER_ORIGIN}/lanes/press`, b, true); return r.ok ? "" : r.says; }} /> : <BuildIcons areas={areas} />}
                    {/* 🪟 PANEPOLISH2 (J's 21:34 mark 4: "questions that are not text like the ? mark or models like the cube
                        that should be up here as a button"): beside Pictures and its ? (Questions & guides), the cube (models and rounds). */}
                    {isDocked && col.coord ? <span data-head-asks="" className="inline-flex shrink-0 items-center" style={{ gap: 6 }}>
                      <CubeButton count={coordCube} checks={coordChecks} label={col.name} onOpen={() => openCube(col.id, col.coord!.id)} />
                      <HeadTasksKey id={col.coord.id} coord />
                    </span> : null}
                    {/* 📡 FEEDLINE: the checklist of what every chat card shows; it opens only on a press. */}
                    {isDocked ? null : <FeedKey tone={cc.inner} />}
                    {/* ☀️ SUNMERGE (J, 18 Nov: "a merge button in the builder in the coordinator panel at the top"). */}
                    {/* J, 22 Nov: "if merges arent handled by me remove the merge inbox": no merge pill in his docked panel (the merge state still reaches the row; the whole-screen manager keeps its button). */}
                    {col.coord && !isDocked && col.current ? <MergeButton m={merge} onPress={() => void pressMerge(merge)} /> : null}
                    {/* 🕹 CONSOLE3 (J, 28 Nov: "The coordinator name here should be the same one as the C"): the name is the C
                        badge's alone (`coordName`); the head keeps the coordinator's emoji after it, not a second name. */}
                    {col.coord ? (col.coord.emoji && !isDocked ? (
                      <LookedB look="head:coordinator" data-manager-head-name="" data-manager-coord-label={coordLabel(col)} className="min-w-0" style={{ fontSize: 15, color: "#fff" }}><Emoji e={col.coord.emoji} size={15} /></LookedB>
                    ) : null) : nameTwice ? null : (
                      <b data-manager-head-name="" data-manager-coord-label={coordLabel(col)} className="min-w-0" style={{ fontSize: 15, color: "#fff", overflowWrap: "anywhere" }}>
                        {col.name}
                      </b>
                    )}
                    {sum ? <HeadCost cost={sum} heaviest={Math.max(heaviest, sum.memBytes)} now={now} priv={priv} /> : null}
                    {/* 💠 POLISH2 (marks 7, 10, 15): no question button and no turns count on the head; the chats' own question buttons stay. */}
                    <span data-manager-count={feed ? paneCount(feed, col) : 0} hidden />
                    {col.coord && !isDocked ? <CubeButton count={coordCube} checks={coordChecks} label={col.name} onOpen={() => setOpened({ col: col.id, kind: "cube", chat: col.coord!.id })} /> : null}
                    </div>
                    {/* 🎨 The coordinators' colours: one dropdown box, top right of the panel. */}
                    {/* 🎛️ PANEL2 (J's e3, e9): top right, Show chats by colour and the orbit's fold (no row of their own above the panel). */}
                    {isDocked ? <span data-head-right="" className="inline-flex shrink-0 items-center" style={{ gap: 6, minHeight: 30 }}>{/* 📝 NOTES (J, 10 Dec, drag mode 13: Remove "Showing the day to day coordinator"): the seat switch is gone from the head. */}{col.coord ? <HeadControlsKey /> : <><ChatSize tone={cc.outer} /><RingsFilter /><OrbitPress count={ringN} /></>}</span> : null}
                  </div>
                  {/* 📊 PANEL96 (J, note 2388: "all of these should be one dynamic status line interface"): the work log, the
                      task list, the background work and the Latest block are one task line, every agent in its colour. */}
                  {isDocked && col.coord ? col.coord.code === "C96" ? <SandboxWork dock /> : <TaskLine coord={col.coord} chats={everyChat} tones={tones} coordTone={cc.inner} priv={priv} nameOf={askerWords} scrub={(s) => scrub(priv, s)}><HeadTasks coord id={col.coord.id} scrub={(s) => scrub(priv, s)} /></TaskLine> : null}
                  {isDocked && col.coord && col.coord.code!=="C96" && <SandboxWork dock />}
                  {col.coord ? (
                    <>
                      {/* Marks 10 and 41: the head's details as blocks J moves himself. */}
                      <HeadBlocks order={blocks} onOrder={(o) => { setBlocks(o); keep(BLOCKS_KEY, o); }} render={(b) => {
                        const k = col.coord!;
                        /* 🪐 SKY (6:30 pm): docked, the model is a very small drop-down by the message box instead. */
                        if (b === "model" && isDocked) return null;
                        /* 📊 PANEL96: docked, Doing now and Latest are rows of the one task line above. */
                        if (isDocked) return null;
                        if (b === "model") return <ModelChip chat={k} asked={models[k.id] ?? null} priv={priv} onAsk={(m, e) => askModel(k, m, e)} />;
                        const t = b === "doing" ? k.note : k.last;
                        return words && t ? <p data-manager-head-details="" className="m-0" style={{ fontSize: 11.5, color: INK, overflowWrap: "anywhere" }}>{scrub(priv, t)}</p> : null;
                      }} />
                      {/* 🧹 PANEL3 (J's 23:53 mark 9): the head's ⋯, its note box and Note are gone; folding every chat is
                          one toggle at the foot of the chat list (his line 10). */}
                      {/* 💬 COORDCHAT (J, 12 Dec: "all of the controls should be hid behind the settings"): docked, this row shows on the one key; hidden, not unmounted, so what a control opened stays open. */}
                      <div data-head-controls={isDocked ? (controlsOpen ? "open" : "shut") : undefined} className="mt-1 flex-wrap items-center gap-1" style={{ fontSize: 10.5, display: isDocked && !controlsOpen ? "none" : "flex" }}>
                        {/* 🗂️ HEADER Part 3 (J's Builder note, 23 Nov, edits 2 to 7): Words, Private, Made, Float and the
                            chats-at-once slider live in the head, icons only (the name on hover; lit when on). The tab row
                            they came from and its Rounds button are gone: Pictures opens the rounds now. */}
                        {isDocked ? (() => {
                          const lit = (on: boolean): React.CSSProperties => ({ ...iconTab, color: on ? "#04121c" : INK, background: on ? cc.inner : iconTab.background });
                          return (
                            <span data-head-icons="" className="flex min-w-0 flex-wrap items-center gap-1">
                              {/* J's marks 6 to 9, in his order: how full, the model, chats at once with its age, the colours, the orbit. */}
                              <span data-head-first="" style={{ display: "contents" }}>
                              <ChatSize tone={cc.outer} />
                              {col.coord ? <span data-head-model={col.coord.id} className="inline-flex shrink-0 items-center"><ModelMark chat={col.coord} set={headMarks} asked={models[col.coord.id] ?? null} onEffort={(m, e) => askModel(col.coord!, m, e)} /></span> : null}
                              <span data-head-room="" className="inline-flex shrink-0 items-center" style={{ gap: 6, whiteSpace: "nowrap" }}>
                              <ChatRoom here={col.panes.filter((x) => x.state === "work").length + (col.coord?.state === "work" ? 1 : 0)} tone={cc.inner} priv={priv}
                                stuck={[...(col.coord ? [col.coord] : []), ...col.panes].filter((x) => x.stuck)} />
                              <AgeMark age={coordAge} style={{ alignSelf: "center", lineHeight: "24px" }} />
                              </span>
                              <ColourDrop cols={cols} col={col} />
                              <OrbitPress count={ringN} />
                              </span>
                              <RingsFilter />
                              <FeedKey tone={cc.inner} />
                              {/* 🪟 FLOAT (J's mark 4): the same panel, live, floating over the board's nebula; the twin itself has no Float. */}
                              {twin ? null : <button type="button" data-float-toggle={floatOn ? "on" : "off"} data-panel-icon="float" aria-pressed={floatOn} style={lit(floatOn)} title={floatOn ? "Put the floating panel away" : "Float this panel over the board: a live twin you can move and size, taking no board space"} aria-label="Float" onClick={toggleFloat}><PictureInPicture2 style={ICON} /></button>}
                              {/* ⚙️ CPANEL5 (J, 6 Dec: "move this settings button into the top of the c panel as a single icon cog wheel"): the cog, first in the head. */}
                              <SettingsHeadKey style={lit(false)} />
                              {/* 🧹 SWEEP: what runs on this PC, as a count; the list opens on a press. */}
                              <RunningOnPc who={whoRuns} priv={priv} keyStyle={lit(false)} />
                              {/* 📈 GRAPHS (J, 28 Nov): chat lengths over time and what each chat spent, in the workspace beside the panel. */}
                              <GraphsKey lit={lit} feed={feed} />
                              {/* 🎛 STUDIO (J, 10 Dec): Live, every chat's steps as they happen, in a pane on its own line under the head. */}
                              <TimelineKey lit={lit} />
                              {/* 📊 USAGEPANES (J, 9 Dec): one button, every chat's usage at once, right of the panel. */}
                              <UsageAllKey lit={lit} owner={col.coord?.id ?? ""} />
                              {/* 🛞 DRIVE: Stop halts every chat acting in this Builder at once (the cursors obey LIVEWORK's switch beside it). */}
                              <DriveKeys lit={lit} />
                            </span>
                          );
                        })() : null}
                        {/* 💠 POLISH2 (mark 9): the age, small, in the bottom right of the head (docked, it sits after the slider). */}
                        {isDocked ? null : <AgeMark age={coordAge} style={{ marginLeft: "auto" }} />}
                      </div>
                      {/* 🎯 CPFILES part 4 (J's mark 1): Focus's cycler, here in the C-Panel, in the colour of the piece's project. */}
                      {isDocked && !twin ? <PanelCycler /> : null}
                    </>
                  ) : null}
                </Block>
                {/* 🗂️ HEADER (J, 23 Nov: "remove these boxes"; Part 3: "delete the pane these buttons all came from"): no shelf
                    row and no tab row; the head's buttons open what they held on the right. */}
                {/* 🎚 USAGELIVE (J, 11 Dec: "make this the slider in my c panel"): browser tests at once, who runs, who waits. */}
                {isDocked && !twin ? <div style={{ display: controlsOpen || !col.coord ? "block" : "none", flexShrink: 0 }}><BrowserRoom tone={cc.inner} /></div> : null}
                {/* 📑 PROPERPAGES: the live usage chart is the Usage page's (its key's thumbnail is the last hour's line). */}
                {/* 📊 USAGEPANES: every chat's usage card (or one pane's), right of the panel. */}
                {isDocked ? <UsageStrip owner={col.coord?.id ?? ""} chats={[...(col.coord ? [col.coord] : []), ...col.panes]} tone={cc.inner} /> : null}
                {isDocked ? <RightSpace feed={feed} chats={[...(col.coord ? [col.coord] : []), ...col.panes]} base={base} now={now} tone={cc.inner} onAnswered={() => setTimeout(() => void readLanes(), 300)}
                  rounds={slides.flatMap((s, at) => (s.kind === "round" ? [{ id: s.id, title: s.title, who: s.who, count: s.r.options.length, at }] : []))} onRound={(at) => setSlideAt(at)} onOpen={showSlide} /> : null}
                {/* The body: the chats, or the question that opened over them; docked, the terminal line stands over its foot. */}
                <div data-docked-stage={isDocked ? (termOpen ? "terminal" : "chats") : undefined} className={isDocked ? "relative flex min-h-0 flex-1 flex-col" : "contents"}>
                {/* 📁 CPFILES: the head's blue folder opens J's projects and models here, in place of the chats. */}
                {isDocked && filesOpen && !products ? (
                  <div data-panel-slot="files" className="flex min-h-0 flex-1 flex-col" style={{ paddingBottom: TERM_LINE_H }}>
                    <FilesPanel tone={cc.inner} />
                  </div>
                ) : null}
                {isDocked && mapHere && !filesOpen && !products ? (
                  <div data-panel-slot="animmap" className="flex min-h-0 flex-1 flex-col" style={{ paddingBottom: TERM_LINE_H }}>
                    <React.Suspense fallback={null}><AnimMapInPanel /></React.Suspense>
                  </div>
                ) : null}
                {isDocked && products ? (
                  <div data-panel-slot="products" data-docked-products-page="" className="flex min-h-0 flex-1 flex-col">
                    <ProductsPage coord={col.coord} feed={feed} colour={cc} priv={priv} base={base || undefined} onBack={() => setProducts(false)} style={{ flex: 1, minHeight: 0 }} />
                  </div>
                ) : null}
                <PagesFrame on={isDocked} s={cpages} away={products || filesOpen || mapHere} covered={termOpen}
                  from={{ chats: pageChats, tones, asks: pageAsks, start: startCardsOf([...col.panes, ...col.foot]).length, lastAt: pageLast, now }}>
                <div data-manager-column-body="" data-fifth={isDocked ? "" : undefined} hidden={isDocked && (products || filesOpen || settingsHere || mapHere)} aria-hidden={isDocked && termOpen ? true : undefined} className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto" style={{ padding: RING.pad, paddingBottom: isDocked ? (termOpen ? TERM_LINE_H + RING.pad : `calc(var(--void-h, ${TERM_LINE_H}px) + ${RING.pad}px)`) : RING.pad }}>
                  {q && feed ? (
                    <QuestionPage key={q.id} d={q} at={Math.max(0, qList.indexOf(q))} of={Math.max(1, qList.length)} label={page?.kind === "question" ? page.label : ""} who={chatsAbout(feed, q.about)[0] ? labelOf(chatsAbout(feed, q.about)[0]!) : ""} chat={chatsAbout(feed, q.about)[0]} now={now} width={colW - 2 * (RING.outer + RING.inner + RING.pad)}
                      onBack={() => setOpened(null)} onStep={(by) => { const n = qList[qList.indexOf(q) + by]; if (n && page?.kind === "question") openQuestionHere(n.id, qList, page.label); }}
                      onAnswered={() => { setOpened(null); setTimeout(() => void readLanes(), 300); }} onDelete={deleteItem}
                      base={base} onSlides={slides.some((x) => x.id === q.id) ? (key) => showInChat(slides.findIndex((x) => x.id === q.id), key ?? null) : undefined} />
                  ) : page?.kind === "all" && feed && groups ? (
                    <AllQuestions feed={feed} groups={groups} label={coordLabel(col)} now={now} onBack={() => setOpened(null)} onOpen={(d, list) => openQuestionHere(d.id, list, list === groups.fresh ? "new" : list === groups.older ? "older" : (chatsAbout(feed, d.about)[0]?.code || col.label))} onDelete={deleteItem} />
                  ) : cubeChat && feed ? (
                    <CubePage feed={feed} chat={cubeChat} asks={cubes.get(cubeChat.id) ?? []} onAsk={(id) => openQuestionHere(id)} base={base} away={isDocked} slides={slides} picked={shownCheck?.id ?? null} onPick={setCheckPick} onBack={() => setOpened(null)} onSlide={(id) => { const at = slides.findIndex((s) => s.id === id); if (at >= 0) { if (isDocked) setOpened(null); setSlideAt(at); } }} onCheck={check}
                      onChoose={async (rid, key) => { const round = feed.rounds?.find((x) => x.id === rid), one = round ? await chooseInSet(round, key) : null; if (one) return one.says || "All chosen: saved for the coordinator."; const r = await post(`${HELPER_ORIGIN}/lanes/press`, { kind: "choose", target: rid, option: key }, true); if (r.ok) notePlainPick(rid, key); if (r.ok) setTimeout(() => void readLanes(), 300); return r.ok ? "" : r.says; }} onDelete={deleteItem} />
                  ) : cpage ? (
                    /* 🧯 C117: a page that throws shows a card here and is forgotten, so the panel still opens next time. */
                    <PanelGuard key={cpage} id={cpage}>{cpage === "agents" ? <AgentChatsPage priv={priv} now={now} typed={typedNames} shown={!(isDocked && (products || filesOpen || settingsHere || mapHere || termOpen))} />
                      : cpage === "hub" ? <AllInOneCoordPanel />
                      : cpage === "notes" ? <NotesPage lastAt={pageLast} now={now} />
                      : cpage === "questions" ? <QuestionsPage asks={pageAsks} now={now} onRound={(id) => openQuestionHere(id)} onAnswered={() => setTimeout(() => void readLanes(), 300)}
                        decisionOf={(id) => { for (const list of cubes.values()) for (const a of list) if (a.kind === "question" && a.id === id) return a.d; return undefined; }} />
                        : <UsagePage tone={cc.inner} now={now} chats={[...(col.coord ? [col.coord] : []), ...pageChats].map((x) => ({ id: x.id, label: x === col.coord ? coordLabel(col) : labelOf(x), emoji: x.emoji ?? "", colour: tones.get(x.id) ?? cc.inner }))} />}</PanelGuard>
                  ) : (
                    <>
                      {peek && feed ? <Pane key={`peek:${peek.id}`} peek chat={peek} asks={[]} cube={0} cost={costOf(pc, peek)} heaviest={heaviest} now={now} priv={priv} at={0} open shown pinned={pin === peek.id} asked={models[peek.id] ?? null}
                        onFlip={() => setPin(null)} onPoint={() => {}} onAsk={openQuestionHere} onCube={() => {}} onModel={(m, e) => askModel(peek, m, e)} /> : null}
                      {/* ❓ PANEQ: the coordinator's own questions (and any whose chat has no pane) sit in a pane of its own, first.
                          ❓ PANEQ2 job 3 (J, 8 Dec 02:19: "these questions should be removed … here is where ill interact with
                          the coordinator alone"): docked, no such list; those questions are in the cube's all-in-one list. */}
                      {/* 🧭 COORDFLOW: on the whole screen the coordinator's task dots head its column. */}
                      {/* 💠 POLISH2 (16:42, marks 5 and 6): no area chips; every chat shows, and the head's folders say the builds. */}
                      {/* 🔀 STARTSWAP: swapped, the column shows its prepared chats as start cards, newest at the bottom, in place of its panes. */}
                      {/* 🚀 STARTPAGE: docked, that is the Start page: coordinator, merge, every card; nothing of the chats under it. */}
                      {!startSwap ? null : isDocked ? <PanelGuard id="start"><StartPage feed={feed} coordId={col.coord?.id ?? ""} /></PanelGuard> : <StartCards chats={[...col.panes, ...col.foot]} />}
                      {/* 🧩 CPANELQ (J, 9 Dec: "we have an excess amount of these the cards should be put in a toggle able page not whatever
                          these are here not real chat panes"): a prepared chat that never started is a start card only (the ⇅ Start cards page). */}
                      {(startSwap ? [] : steadyPanes(col.id, col.panes, over === col.id)).filter((x) => !x.id.startsWith("pending:") && paneShown(x, ringView) && !rimHidden({ state: x.state, lastSeen: x.lastSeen, sentAt: x.sentAt, asks: Math.max(feed ? asksOf(feed, col, x).length : 0, cubes.get(x.id)?.length ?? 0), stuck: x.stuck }, now, rimAll)).map((x, i) => {
                        /* Mark 20: a pane opens at its full size unless J folded it. */
                        const openNow = flipped[x.id] ?? false;
                        /* 💬 COORDCHAT: docked, a pane holds no question, only its cube's count (a press opens the row in the chat). */
                        const asks = feed && !isDocked ? asksOf(feed, col, x) : [];
                        /* Mark 27: its newest question open first, unless J folded it or opened another. */
                        const was = inPane[x.id];
                        /* 🔀 SWAP (J, 7:55 pm): docked, a picture question never opens on the pane; pressed, it opens in place of the board. */
                        const inPlace = isDocked ? asks.filter((d) => !slides.some((sl) => sl.id === d.id)) : asks;
                        const qOpen = was === null ? null : was && inPlace.some((d) => d.id === was) ? was : newestFirst(inPlace)[0]?.id ?? null;
                        return <Pane key={x.id} chat={x} asks={asks} cube={cubes.get(x.id)?.length ?? 0} checks={feed ? cubeOf(feed, x).checks.length : 0} cost={costOf(pc, x)} heaviest={heaviest} now={now} priv={priv} at={i}
                          open={openNow} shown={point === x.id || pin === x.id} pinned={pin === x.id} asked={models[x.id] ?? null}
                          qOpen={qOpen} nudge={nudges[x.id] ?? 0} width={colW - 2 * (RING.outer + RING.inner + RING.pad) - 46}
                          onFlip={() => flip(x, openNow)} onPoint={setPoint} onAsk={(id) => openQuestionHere(id)} onCube={() => openCube(col.id, x.id)} onModel={(m, e) => askModel(x, m, e)}
                          onFold={() => { setInPane((m) => ({ ...m, [x.id]: null })); setFocusQ((f) => (f && asks.some((d) => d.id === f) ? null : f)); }} onAnswered={(d) => { markSeen(d.id); setInPane((m) => ({ ...m, [x.id]: undefined as unknown as string })); setTimeout(() => void readLanes(), 300); }} onSay={(w) => sayTo(x, w)} words={words} onPress={(k, t) => pressFor(k, x.id, t)} onDelete={deleteItem} onEnd={() => endChat(x, true)} pcKnown={!!pc} barLook={barLook} pics={picsOf(x, asks)} picsFor={(d) => picsOne(x, d)} onPeek={setPeekPics} questionCard={!isDocked && x.id !== col.coord?.id ? cardFor(slides.filter((sl) => sl.chat?.id === x.id), toneOf(x) ?? STATE_COLOUR[x.state]) : null} onSlides={(id) => { const at = slides.findIndex((sl) => sl.id === id); if (at >= 0) { markSeen(id); setSlideAt(at); } }} />;
                      })}
                      {/* Mark 33/34: a gone chat's open questions, carried to this coordinator, each a pane with Continue. */}
                      {/* 🧩 CPANELQ (J, 9 Dec: "panels at the bottom of all my chat panes they shouldnt be here in the c panel as tex[t]
                          … too many and they arent quality information"): carried questions fold into one line; a press lists them,
                          one line each (the question and the chat it came from), and a line opens its question. */}
                      {carried}
                      {/* 🧹 PANEL3 (J's 23:53 mark 9, line 10): Fold every chat and Open every chat as one toggle at the list's foot. */}
                      {col.panes.length > 1 && !(startSwap && isDocked) ? (() => {
                        const anyOpen = col.panes.some((x) => flipped[x.id] ?? false);
                        const words = anyOpen ? "Fold every chat" : "Open every chat";
                        return (
                          <button type="button" data-manager-fold-toggle={anyOpen ? "fold" : "open"} aria-pressed={!anyOpen} title={words} aria-label={words}
                            className="inline-flex shrink-0 items-center justify-center self-center" style={{ ...iconTab, marginTop: 2 }}
                            onClick={() => setFlipped((f) => { const n = { ...f, ...Object.fromEntries(col.panes.map((x) => [x.id, !anyOpen])) }; keep(OPEN_KEY, n); return n; })}>
                            {anyOpen ? <ChevronsDownUp style={ICON} /> : <ChevronsUpDown style={ICON} />}
                          </button>
                        );
                      })() : null}
                      {/* 🧭 COORDFLOW: every chat of this column (the coordinator first) one line of one live token graph, under the panes. */}
                      {isDocked ? null : <ColumnGraph tone={cc.inner} chats={[...(col.coord ? [col.coord] : []), ...col.panes].filter((x) => !x.id.startsWith("pending:")).map((x) => ({ id: x.id, label: x === col.coord ? coordLabel(col) : labelOf(x), emoji: x.emoji ?? "", colour: tones.get(x.id) ?? cc.inner }))} />}
                      {!col.panes.length && !(startSwap && isDocked) ? <p data-manager-no-panes="" className="m-0 px-1 py-2" style={{ fontSize: 12, color: SOFT }}>No chat is working under {col.label} just now.</p> : null}
                    </>
                  )}
                </div>
                </PagesFrame>
                {/* VOID's slot (⬛ VOID lane), as 🪐 SKY round 2 has it: one line at the foot; pressed, it rises over the chats. */}
                {/* 📎 CLIP: with the terminal shut, what J picked on the board stands just above its line, over the chats. */}
                {/* J, 22 Nov: his changes are chips at the right of the bottom line (LineQueue); a pressed one opens here, over the line, as its own picture or details. Nothing lies over the messages unasked. */}
                {isDocked ? <LineCard tone={cc.inner} priv={priv} bottom={TERM_LINE_H + 6} /> : null}
                {isDocked ? (
                  <div ref={footWatch} data-panel-slot="void" data-terminal={termOpen ? "open" : "shut"} className="absolute inset-x-0 bottom-0 z-20 flex flex-col overflow-hidden"
                    style={{ height: termOpen ? "100%" : "auto", maxHeight: "100%", background: "#000", borderTop: `1px solid ${cc.outer}`, boxShadow: `0 -1px 0 ${cc.outer}66, 0 -2px 7px ${cc.outer}44` }}>
                    {/* 🪟 BEZEL (J, 23 Nov): "keep it at the bottom and expand the black of it above and slide the green outline
                        toward the top … terminal line stays at the bottom always". The slot is pinned to the stage's foot, so
                        whatever grows (the messages, the edit stack, more lines of words) grows upward, under one thin lit edge.
                        Part 3 (J's Builder note, 23 Nov: "this textbox im currently texting from should actually be the bottom
                        terminal line"): the message box is always here and its typing row IS the line: a click types at once,
                        the chevron opens the messages above it, Esc shuts them. Edits fold into +N at the line's left. */}
                    <MessageVoid bare open={termOpen} toAgent={cpage === "agents" && !page && !cubeChat && !priv && !(products || filesOpen || settingsHere || mapHere || termOpen) ? postTarget : null} onEscape={() => setTermOpen(false)} onOpen={() => setTermOpen(true)} lineH={TERM_LINE_H}
                      lineStart={null /* 📝 NOTES: the notes always stand above the line now; the +N key that folded them is gone (undo: put <EditsButton tone={cc.outer} /> back) */}
                      lineEnd={(
                        <>
                          {/* ✏️ MARKCREATE (J, 8 Dec): the crosshair beside Iterations, Mark up on top of the +; marking, the tool row takes the chips' place and the + is Back. */}
                          {/* J, 22 Nov: no Mark up button in the panel ("having to see the coordinator panel to make a change is a design flaw"): the Builder's top-right pencil is the one. */}
                            {/* 🎛️ PANEL2 (J, 24 Nov: "combine the + and ^ button … make it the plus one"): one +. It opens the send screen over the chats (the messages, Send, where Send goes, the model); a new coordinator is one choice there, typed in this same line. Open, it turns to × and shuts it. */}
                          <LineMarkKeys tint={cc.outer} height={TERM_LINE_H} queue={<LineQueue tone={cc.inner} lineTone={cc.outer} priv={priv} edits={false} />}
                            plus={<PlusKey height={TERM_LINE_H} open={termOpen} onClick={() => setTermOpen((o) => !o)} />} />
                        </>
                      )}
                      card={col.current && !isDocked ? cardFor(askedAll, cc.outer, true) : isDocked ? <SmallQuestions slides={smallAsks} ended={endedAsks} onChoose={choose} onContinue={(s) => (s.kind === "question" ? continueIn(s.d) : Promise.resolve(""))}
                        onShow={(s, key) => { const at = slides.findIndex((y) => y.id === s.id); if (at >= 0) showInChat(at, key); else showWordQuestion(s, key); }} /> : null}
                      answerTo={col.current && openSlide?.kind === "question" ? { id: openSlide.id } : null}
                      toChat={col.current && openSlide?.chat ? { chat: openSlide.chat, about: { id: openSlide.id, title: openSlide.title }, focus: lineFocus } : col.current && liveChat ? { chat: liveChat, about: { id: "livework", title: liveTalk.file || "what it is doing now" }, focus: liveTalk.focus } : null}
                      coord={col.coord ? withWholeLines(col.coord, col.coord.whole ?? null) : null} feed={feed} colour={cc} priv={priv} look={look} name={coordLabel(col)} asked={col.coord ? models[col.coord.id] ?? null : null} onModel={col.coord ? (m, e) => askModel(col.coord!, m, e) : undefined} pictures={boxPictures} onPicture={(id) => { const at = slides.findIndex((sl) => sl.id === id); if (at >= 0) { markSeen(id); setSlideAt(at); } }} style={{ flex: termOpen ? 1 : "0 0 auto", minHeight: 0 }} />
                  </div>
                ) : null}
                
                </div>
                {/* 📡 FEEDIN 3 (J, 1 Dec): the reference pictures this column's chats work from. */}
                {isDocked ? null : <ColumnInspiration codes={[...col.panes, ...col.foot].map((x) => x.code ?? "")} />}
                {/* The foot: finished chats by age, newest first; the archived ones, findable, never deleted. */}
                <Block kind={cc.block} turn={cc.turn} tone={cc.filter} seed={`${col.id}:foot`} at={ci + 1} data-manager-foot={col.id} hidden={isDocked} data-open={foot ? "1" : "0"} className="shrink-0" style={{ borderTop: `${RING.inner}px solid ${cc.inner}`, padding: "10px 13px 10px" }}>
                  <button type="button" data-manager-foot-toggle="" aria-expanded={foot} className="flex w-full items-baseline gap-2 text-left" style={{ fontSize: 12, color: INK }} onClick={() => (isDocked ? setProducts(true) : setFootOpen((f) => ({ ...f, [col.id]: !foot })))}>
                    <LookedB look="foot:coordinator" style={{ color: cc.inner, fontSize: 14 }}>{isDocked ? "What it made" : "Age"}</LookedB>
                    <span>{foot ? "▾" : "▸"} {col.foot.length} finished{ages.length ? ` · newest ${ages[0]}, oldest ${ages[ages.length - 1]}` : ""}{col.retired.length ? ` · ${col.retired.length} retired ${col.retired.length === 1 ? "coordinator" : "coordinators"}` : ""}{col.archived.length ? ` · ${col.archived.length} archived` : ""}</span>
                  </button>
                  {foot ? (
                    <ul data-manager-foot-list="" className="m-0 mt-1 flex max-h-56 list-none flex-col gap-0.5 overflow-y-auto p-0" style={{ fontSize: 11.5 }}>
                      {col.foot.map((x) => (
                        <li key={x.id} data-manager-foot-chat={x.id} className="flex items-baseline gap-2 rounded px-1" style={{ background: pin === x.id ? "rgba(255,255,255,.14)" : "transparent" }} onMouseEnter={() => setPoint(x.id)} onMouseLeave={() => setPoint(null)}>
                          <span aria-hidden className="inline-block size-2 shrink-0 rounded-full" style={{ background: STATE_COLOUR.done }} />
                          <button type="button" className="min-w-0 flex-1 truncate text-left font-bold" style={{ color: "#fff" }} onClick={() => setPin((p) => (p === x.id ? null : x.id))}>{x.name}</button>
                          <span style={{ color: SOFT }}><Tick>{(t) => ageOf(x.lastSeen || x.sentAt, t)}</Tick></span>
                          <button type="button" data-manager-archive={x.id} title="Archive: off the board, kept in the feed" aria-label={`Archive ${x.name}`} onClick={() => void archive(x, true)}><Archive style={{ width: 12, height: 12 }} /></button>
                        </li>
                      ))}
                      {col.retired.map((x) => <li key={x.id} data-manager-retired={x.id} className="flex items-baseline gap-2 px-1" style={{ color: SOFT }}><span aria-hidden className="inline-block size-2 shrink-0 rounded-full" style={{ background: "#b07cff" }} /><span className="min-w-0 flex-1 truncate">{x.name} · retired</span><span>{ageOf(x.lastSeen || x.sentAt, now)}</span></li>)}
                      {col.archived.length ? (
                        <li>
                          <details data-manager-archived={col.archived.length}>
                            <summary className="cursor-pointer" style={{ color: "#9fe3ff" }}>Archived · {col.archived.length}</summary>
                            <ul className="m-0 mt-0.5 flex list-none flex-col gap-0.5 p-0">
                              {col.archived.slice(0, 60).map((x) => (
                                <li key={x.id} data-manager-archived-chat={x.id} className="flex items-baseline gap-2 px-1" style={{ color: SOFT }}>
                                  <span className="min-w-0 flex-1 truncate">{x.name}</span><span>{ageOf(x.lastSeen || x.sentAt, now)}</span>
                                  <button type="button" data-manager-unarchive={x.id} className="underline" style={{ color: "#9fe3ff" }} onClick={() => void archive(x, false)}>Put back</button>
                                </li>
                              ))}
                            </ul>
                          </details>
                        </li>
                      ) : null}
                    </ul>
                  ) : null}
                </Block>
              </div>
            </section>
          );
        })}
        {/* 🛰 EXTPANEL: the outside models (Ergo, Gemini): columns here on the whole screen, chips beside the docked panel. */}
        {isDocked ? (twin ? null : <ExtDock Stage={BoardStage} />) : <ExtColumns stacked={stacked} />}
        {/* The nebula shows between the columns and the rail. */}
        {!stacked && !isDocked ? <div aria-hidden data-manager-gap="" className="min-w-0 flex-1" /> : null}
        {/* The rail (marks 9, 13): the ring in the top right, the coordinator's terminal under it, the rest of the height. */}
        {feed && !isDocked ? (
          <div data-manager-rail="" className="flex min-h-0 shrink-0 flex-col gap-2" style={{ width: stacked ? "100%" : lay.rail, minHeight: stacked ? 760 : undefined }}>
            <div data-manager-orbs="" className="relative shrink-0" style={{ height: lay.orbsH }}>
              <LanesBoard beside={{ feed: beside.feed, colours: beside.colours, names: beside.names, counts: beside.counts, lit: point ?? over ?? pin, onPoint: setPoint, onPress: pressOrb, slots: beside.slots, archived: inNucleus.length, onNucleus: () => setNucleusOpen((o) => !o), merge: { look: merge.look, words: merge.words, title: merge.title, onPress: () => void pressMerge(merge) } }} />
              <OrbCard chat={(() => { const id = point ?? pin; return id ? everyChat.find((x) => x.id === id && !x.kind?.includes("coordinator")) ?? null : null; })()}
                ring={(() => { const id = point ?? over; const c = id ? cols.find((k) => k.id === id || k.coord?.id === id) : null; return c && feed ? { label: coordLabel(c), count: paneCount(feed, c) } : null; })()} onEnd={(x) => endChat(x)} />
              {nucleusOpen ? <NucleusList chats={inNucleus} now={now} onClose={() => setNucleusOpen(false)} onPutBack={(x) => void archive(x, false)} /> : null}
            </div>
            {/* the terminal, then New coordinator open under it (mark 45) */}
            <Terminal coord={current?.coord ?? null} name={current ? coordLabel(current) : ""} question={openQ} qLabel={qLabel} priv={priv} now={now} onAnswered={() => { setOpened(null); setTimeout(() => void readLanes(), 300); }} />
            <NewCoordinator />
          </div>
        ) : null}
        {turnBoard && isDocked && slideAt === null ? (
          <BoardStage wide={false}><TakeBoard title={turnBoard.title} options={turnBoard.options} onBack={() => { setTurnBoard(null); setPinnedAsk(null); }} /></BoardStage>
        ) : null}
        {slideAt !== null && slides.length ? (
          /* 🪐 SKY round 2, item 8 (J's edit 13, 6:17 pm): docked, a picture round or question opens in place of the board,
             on the nebula right of the panel, never inside the coordinator's column. */
          isDocked ? (
            <BoardStage wide={stageWide}>
              <Slides onDelete={deleteItem} slides={slides} at={Math.min(slideAt, slides.length - 1)} base={base} back="◂ Back to the board" expand={{ on: stageWide, toggle: () => setStageWide((w) => !w) }}
                onStep={(by) => setSlideAt((a) => stepSlide(Math.min(a ?? 0, slides.length - 1), by, slides.length))} onBack={() => { setSlideAt(null); setStageWide(false); }} onChoose={choose} onAnswer={answerRound} fill={fill} onFill={setFill} />
            </BoardStage>
          ) : (
            <Slides onDelete={deleteItem} slides={slides} at={Math.min(slideAt, slides.length - 1)} base={base} onStep={(by) => setSlideAt((a) => stepSlide(Math.min(a ?? 0, slides.length - 1), by, slides.length))} onBack={() => setSlideAt(null)} onChoose={choose} onAnswer={answerRound} fill={fill} onFill={setFill} />
          )
        ) : null}
        {shownCheck ? (
          <BoardStage wide={false}>
            <figure data-manager-check-screen={shownCheck.id} className="m-0 flex h-full min-h-0 flex-col gap-2" style={{ padding: 12, color: INK, fontFamily: mono }}>
              <figcaption style={{ fontSize: 12.5, lineHeight: 1.35 }}><b style={{ color: "#fff" }}>To look at</b> · {shownCheck.what}</figcaption>
              <SafePicture src={pictureUrl(base, shownCheck.picture!)} alt={shownCheck.what} style={{ display: "block", flex: 1, minHeight: 0, width: "100%", objectFit: "contain", borderRadius: 6, background: "#000" }} />
            </figure>
          </BoardStage>
        ) : null}
      </div>
      {mergesOpen && feed ? <MergesList merges={feed.merges ?? []} onClose={() => setMergesOpen(false)} onMerge={(m) => pressFor("merge", String(m.n), m.title)} /> : null}
      {ending ? (
        <div data-manager-end-confirm={ending.id} role="alertdialog" aria-label={endWords(ending)} className="absolute left-1/2 top-16 z-50 flex -translate-x-1/2 items-center gap-3 rounded-xl px-4 py-2" style={{ background: "rgba(10,6,20,.96)", border: "1px solid rgba(255,140,140,.6)", fontSize: 12.5 }}>
          <span>{endWords(ending)}</span>
          <button type="button" data-manager-end-sure="" className="rounded-md px-2.5 py-1 font-black" style={{ color: "#fff", background: RED }} onClick={() => endChat(ending, true)}>End it</button>
          <button type="button" data-manager-end-keep="" className="rounded-md px-2.5 py-1 font-bold" style={{ color: INK, background: "rgba(255,255,255,.14)" }} onClick={() => setEnding(null)}>Keep it</button>
        </div>
      ) : null}
      {undo ? (
        <div data-manager-undo={undo.id} role="status" className="absolute bottom-4 left-1/2 z-40 flex -translate-x-1/2 items-center gap-3 rounded-xl px-4 py-2" style={{ background: "rgba(10,6,20,.94)", border: "1px solid rgba(255,255,255,.3)", fontSize: 12.5, maxWidth: "80%" }}>
          <span>Archived <b>{undo.name}</b>. Nothing is deleted.{undo.says ? ` ${undo.says}` : ""}</span>
          <button type="button" data-manager-undo-press="" className="inline-flex shrink-0 items-center gap-1 rounded-md px-2.5 py-1 font-black" style={{ color: "#04121c", background: "#fff" }} onClick={() => { const x = read?.coordinators.flatMap((c) => c.chats).find((c) => c.id === undo.id); if (x) void archive(x, false); }}><Undo2 className="size-3.5" />Undo</button>
        </div>
      ) : null}
      {said ? <div data-manager-said="" role="status" className="absolute bottom-4 right-4 z-40 rounded-xl px-4 py-2" style={{ background: "rgba(10,6,20,.94)", border: "1px solid rgba(255,140,140,.5)", fontSize: 12.5, maxWidth: "50%" }}>{said}</div> : null}
    </section></ChatColours.Provider>
  );
}

/**
 * 🪐 SKY round 2 (items 8 and 9): where a docked coordinator's picture rounds and question pictures open: the board's
 * own box, on the nebula right of the panel; `wide`, nearly the whole nebula, the panel included (12 px in from its
 * edges). It follows the boxes as the panel is sized or the window changes.
 */
function BoardStage({ wide, children }: { wide: boolean; children: React.ReactNode }) {
  const [at, setAt] = React.useState<{ left: number; top: number; width: number; height: number } | null>(null);
  React.useEffect(() => {
    const board = document.querySelector<HTMLElement>("[data-studio-scroll]");
    const panel = document.querySelector<HTMLElement>("[data-agents-left]");
    if (!board) return;
    const fit = () => {
      const b = board.getBoundingClientRect();
      const p = panel?.getBoundingClientRect();
      const left = wide && p ? p.left : b.left, top = wide && p ? Math.min(p.top, b.top) : b.top;
      const right = b.right, bottom = wide && p ? Math.max(p.bottom, b.bottom) : b.bottom;
      const inset = wide ? 12 : 0;
      setAt({ left: Math.round(left + inset), top: Math.round(top + inset), width: Math.round(right - left - 2 * inset), height: Math.round(bottom - top - 2 * inset) });
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(board);
    if (panel) ro.observe(panel);
    window.addEventListener("resize", fit);
    return () => { ro.disconnect(); window.removeEventListener("resize", fit); };
  }, [wide]);
  /* 🔀 SWAP item 6: the options sit straight on the nebula, so the board's page (and, expanded, the panel) steps out of sight. */
  React.useEffect(() => {
    const st = document.createElement("style");
    st.setAttribute("data-board-stage-veil", "");
    st.textContent = `[data-studio-scroll]{visibility:hidden!important}${wide ? "[data-agents-left]>*{visibility:hidden!important}" : ""}`;
    document.head.append(st);
    return () => st.remove();
  }, [wide]);
  if (!at) return null;
  return createPortal(
    <div data-board-stage={wide ? "wide" : "board"} className="fixed z-[46] overflow-hidden" style={{ ...at, borderRadius: wide ? 14 : 0, /* ❓ QFIX2 item 10 (J, ~03:50: "weird overlap"): solid, so the page behind (Lanterns › Models) neither shows nor takes presses. */ background: "radial-gradient(120% 90% at 50% 0%, #1a1233 0%, #0b0818 55%, #05040b 100%)", isolation: "isolate", transition: "left .35s ease, top .35s ease, width .35s ease, height .35s ease" }}>{children}</div>,
    document.body,
  );
}

/** The head's cost: the same run as a pane's, with its shares under it on hover ("… of this column"). */
function HeadCost({ cost, heaviest, now, priv }: { cost: OwnerCost; heaviest: number; now: number; priv: boolean }) {
  const [shares, setShares] = React.useState<CostKind | "all" | null>(null);
  return (
    <span className="inline-flex flex-col gap-0.5">
      <Cost cost={cost} heaviest={heaviest} now={now} priv={priv} onShares={setShares} />
      {shares ? <Shares cost={cost} show={shares} of="this column" priv={priv} /> : null}
    </span>
  );
}

export type { ChatState };
