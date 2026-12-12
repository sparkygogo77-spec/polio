"use client";
/**
 * ❓ PANEQ (J, 8 Dec 02:03: "get rid of this questions page of the coordinator and sorted by newest, instead lets put
 * these questions fit into each chat pane just like this but without some things in the next line"): one box per open
 * question or round, inside the pane of the chat that asked, newest first. No head row, no "+ line", no "Mark answered".
 * The box ends in one terminal line (the question's words are its placeholder; type an answer there), with Send and
 * Scrap all as icons at its right. A press on an option picks it (several OK); 🧊 opens a model take.
 *
 * ❓ PANEQ2 (J, 8 Dec):
 *   · 02:33 / 02:59: no chat name and icon in front of the question ("already obvious"); the box sits with the status
 *     lines, not as a whole new box; a press on the terminal line opens the question whole, typing shrinks it back.
 *   · 20:21 picture 3: pointing at a question opens its full view in the workspace (the view he only reached through
 *     the folder); a press keeps it open, a press again lets it go.
 *   · 20:30: each question shows its age.
 *   · 02:28 / 20:28: the pictures a question names show inline, right-aligned, at full size; pink kept, less blue.
 *   · 17:44 / 20:38: six looks, close to bold (`paneQuestionText.ts` Q_LOOKS), picked by J's round; kept in this browser.
 */
import * as React from "react";
import { shownInterval } from "@/core/lib/atRest";
import { createPortal } from "react-dom";
import { SendHorizontal, Trash2 } from "lucide-react";
import { sendPicturesAfter, useDraft, usePromptPictures } from "@/features/agents/park/promptPictures";
import { useBoardLook } from "../inbox/BoardLookBar";
import { sizesOf } from "../inbox/qboardLook";
import { SHOWN_OPTIONS, flipPick, judgedOf, picksWords, scrapWords, type Judge, type Judged } from "../../hub/askState";
import { useVerdicts } from "../../verdict/verdictStore";
import { VerdictButtons } from "../../verdict/VerdictButtons";
import { sameFile, spawnAsk, useSpawn } from "../../models/spawn";
import { Q_LOOKS, ageWords, bareQuestion, lookOf, optionLabel, type QLook } from "./paneQuestionText";
import { emoteOf } from "../../rounds/clipEmote";
import { EmoteIcon, useEmoteLook } from "../../rounds/EmoteIcon";
import { autoAnswer, closeTags, openTags, useTagsOpen } from "../../rounds/boxRules";
import { poseTile } from "../../models/poseTile";
import { TurnTake } from "./TurnTake";
import { LockedView, OverheadKey } from "@/features/hub/stage/LockedView";
import type { GridView } from "@/features/hub/stage/body";

export type QOption = { key: string; label: string; desc: string; still: string; take: { name: string; url: string } | null; /** 🦶 GROUNDUP: the clip this option shows. */ clip?: string };
/** ❓ QFIX2: `old` when its chat is over (done, archived, or its coordinator retired): it folds under "Old chats". */
/** ❓ PANEQ2: `words` the question whole (its pictures' names taken out), `pictures` the addresses of the pictures it names. */
export type QBox = { id: string; kind: "question" | "round"; title: string; chat: string; code: string; icon: string; tone: string; at: number; multi: boolean; old?: boolean; options: QOption[]; words?: string; pictures?: string[] };

const SOFT = "#d9cfe8";
/* ❓ QFIX2 item 8: a take's judgement, as the model view and the round view gave it. */
const JUDGE: Record<Judge, { mark: string; word: string; tone: string }> = { pick: { mark: "✓", word: "Pick", tone: "#3dffae" }, bad: { mark: "✗", word: "Bad", tone: "#ff8a8a" }, again: { mark: "↻", word: "Try again", tone: "#ffd166" } };

const QSANS = "'Inter', 'Segoe UI', system-ui, -apple-system, sans-serif";
/* ❓ PANEQ2 job 5: the box look, kept in this browser; `?qlook=q3` on the address shows one look (pictures for the round). */
const LOOK_KEY = "polio.paneq.look";
const lookSubs = new Set<() => void>();
function readLook(): string {
  try { const q = new URLSearchParams(window.location.search).get("qlook"); if (q && Q_LOOKS.some((l) => l.id === q)) return q; return localStorage.getItem(LOOK_KEY) ?? "q1"; } catch { return "q1"; }
}
/** Set the question boxes' look (one of Q_LOOKS' ids). */
export function setQuestionLook(id: string) { try { localStorage.setItem(LOOK_KEY, id); } catch { /* this page only */ } lookSubs.forEach((f) => f()); }
export function useQuestionLook(): QLook {
  const id = React.useSyncExternalStore((f) => { lookSubs.add(f); return () => { lookSubs.delete(f); }; }, readLook, () => "q1");
  return lookOf(id);
}

/* Ages tick once a minute, all boxes from one clock. */
function useMinute(): number {
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => { const t = shownInterval(() => setNow(Date.now()), 30_000); return () => window.clearInterval(t); }, []);
  return now;
}

/**
 * ❓ QFIX2 (J, 2 Dec 03:14: "every one i hover over changes my answer and clicking does nothing … too many options and
 * i can only select one and it doesnt even let me click to select one or multiple at all"): pointing at an option only
 * previews it (its row lights, its picture grows); a press anywhere on the row (its picture, its letter, its words)
 * picks it or un-picks it, several at once on every question; Send sends them all as one answer ("B, D"). Four options
 * show; any more fold under "More (n)". Scrap all (03:19: "I didnt like any of them, it should be a scrap all") closes
 * it with "none of these, try again" and J's optional why.
 */
function Box({ b, j, hot, open, now, look, onHot, onPin, onOpenOne, onChoose, onScrap }: { b: QBox; /** ❓ QFIX2 item 8: its takes' judgements from the one store. */ j: Judged; hot: boolean; open: boolean; now: number; look: QLook; onHot: (on: boolean) => void; onPin: () => void; onOpenOne: (key: string) => void; onChoose: (answer: string) => Promise<string>; onScrap: (why: string) => Promise<string> }) {
  /* 🗳 ROUNDTIDY (J, 9 Dec: "tags shouldnt open UNLESS i click an option and only then only one set of tags open at once"):
     pointing at an option only lights it (`lit`); a press opens its Judge row and tags (`at`), and shuts any other set
     in every pane. */
  const [lit, setLit] = React.useState<string | null>(null);
  const at = useTagsOpen(b.id);
  /* 🗳 ROUNDTIDY2 (J, 10 Dec 03:54): the option whose model square is under the pointer shows its big model in place of its
     words; a press on the square keeps it (`at`, one in the whole Builder), and its terminal line opens the Judge row. */
  const [peek, setPeek] = React.useState<string | null>(null);
  const [talk, setTalk] = React.useState<string | null>(null);
  React.useEffect(() => { if (at !== talk) setTalk(null); }, [at, talk]);
  const emote = useEmoteLook();
  /* 🧩 CPANELQ (J, 9 Dec: "when i hover questions here if anything expand a explanation box for each choice directly to
     the right over the workspace"): a words choice under the pointer is explained whole in a box right of the C-Panel. */
  const [tip, setTip] = React.useState<{ key: string; top: number; left: number } | null>(null);
  const [picks, setPicks] = React.useState<string[]>([]);
  const [more, setMore] = React.useState(false);
  const [own, setOwn] = useDraft(`qbox:${b.id}`);
  /* 🖼 PROMPTPICS3: pictures pasted on the answer line go after the answer to the chat that asked. */
  const pp = usePromptPictures(own, setOwn, `qbox:${b.id}`);
  const [scrap, setScrap] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [said, setSaid] = React.useState("");
  /* ❓ PANEQ2 job 2: a press on the terminal line opens the question whole; typing shrinks it back. */
  const [wide, setWide] = React.useState(false);
  const z = sizesOf(useBoardLook());
  const keys = b.options.map((x) => x.key);
  const extra = Math.max(0, b.options.length - SHOWN_OPTIONS);
  const shown = more ? b.options : b.options.slice(0, SHOWN_OPTIONS);
  const bare = bareQuestion(b.words || b.title, b.code);
  const short = bareQuestion(b.title, b.code);
  const age = ageWords(b.at, now);
  const pics = b.pictures ?? [];
  const send = async (go: () => Promise<string>, done: string) => {
    if (busy) return;
    setBusy(true);
    const r = await go();
    setBusy(false);
    setSaid(r || done);
    if (!r) { setPicks([]); setOwn(""); setScrap(null); }
  };
  const pick = (key: string) => setPicks((p) => flipPick(p, key, keys));
  const ink = look.option;
  const btn = (on: boolean): React.CSSProperties => ({ height: Math.round(z.fs(24)), padding: "0 9px", borderRadius: 6, fontSize: z.fs(11.5), fontWeight: 800, color: on ? "#14030f" : ink, background: on ? "#fff" : "rgba(255,255,255,.1)", border: `1px solid ${on ? "#fff" : "rgba(255,255,255,.26)"}`, cursor: "pointer", textShadow: "none" });
  const answer = picksWords(picks.map((k) => k.toUpperCase()));
  /* 🗳 ROUNDTIDY (J, 9 Dec: "when all of the options are mark it should be auto sent"): once every option is judged (or
     every option is ticked), the answer goes by itself, once, a moment later (a mark taken back in that moment stops it). */
  /* 🗳 ROUNDTIDY2 (J, 10 Dec 07:51: "when i like an attempt i cant even click pick because it sends immedaitely"): a box of
     one option never sends by itself (its one Pick is a mark, not the answer), and the wait is 3 s with Wait to stop it. */
  const auto = keys.length > 1 ? autoAnswer(keys, picks, j.marks) : "";
  const sentAuto = React.useRef("");
  const [held, setHeld] = React.useState("");
  React.useEffect(() => {
    if (!auto || sentAuto.current === auto || busy || held === auto) return;
    const t = window.setTimeout(() => { sentAuto.current = auto; void send(() => onChoose(auto), `Every option marked: sent ${auto}.`); }, 3000);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto, held]);
  /* The words show whole when the question has no options, or once the terminal line was pressed. */
  const wordsShown = !b.options.length || wide;
  /* A hover in the box opens the full view; a press on the box (not on an option, a button or the line) keeps it. */
  const onBoxClick = (e: React.MouseEvent) => { if ((e.target as HTMLElement).closest("[data-qbox-option],form,button,input,a")) return; onPin(); };
  const flat = look.id === "q1" || look.id === "q3";
  return (
    <div data-qbox={b.id} data-qbox-kind={b.kind} data-qbox-chat={b.code} data-qbox-hot={hot ? "1" : "0"} data-qbox-open={open ? "1" : "0"} data-qbox-at={at ?? ""} data-qbox-picks={picks.join(",")} data-qbox-old={b.old ? "1" : "0"} data-qbox-look={look.id} data-qbox-wide={wide ? "1" : "0"}
      title={short} onMouseEnter={() => onHot(true)} onMouseLeave={() => { onHot(false); setLit(null); setTip(null); }} onClick={onBoxClick}
      className="relative flex flex-col gap-1.5" style={{ padding: look.pad, borderRadius: look.radius, background: look.box, cursor: "pointer",
        border: flat ? "0" : `1px solid ${open || hot ? look.edgeHot : look.edge}`,
        borderLeft: flat ? `3px solid ${open ? look.caret : hot ? look.edgeHot : "rgba(255,111,216,.32)"}` : undefined,
        boxShadow: open ? `0 0 12px ${look.caret}55` : "none" }}>
      {/* ❓ PANEQ2 job 4: the pictures the question names, inline at the right, full size (a press opens the file). */}
      {pics.length ? (
        <div data-qbox-pics={pics.length} className="flex flex-col items-end gap-1">
          {pics.map((src) => <a key={src} href={src} target="_blank" rel="noreferrer" data-qbox-pic="" onClick={(e) => e.stopPropagation()} style={{ display: "block", maxWidth: "100%", marginLeft: "auto" }}><img src={src} alt="" draggable={false} style={{ display: "block", maxWidth: "100%", height: "auto", borderRadius: 6, border: `1px solid ${look.edgeHot}` }} /></a>)}
        </div>
      ) : null}
      {/* 🧩 CPANELQ (J, 9 Dec: "the questions on the explained extremely poorly"): the question always reads first, three lines
          at most until the line is pressed, in the panel's plain sans type. */}
      <span data-qbox-words="" data-qbox-words-whole={wordsShown ? "1" : "0"} style={{ fontFamily: QSANS, fontSize: 12.5, lineHeight: 1.4, color: look.words, fontWeight: 600, whiteSpace: "pre-wrap", overflowWrap: "anywhere", ...(wordsShown ? {} : { display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical" as const, overflow: "hidden" }) }}>{bare}</span>
      {auto && !said ? <span data-qbox-auto={auto} data-qbox-auto-held={held === auto ? "1" : "0"} role="status" className="flex items-center gap-2" style={{ fontSize: 11.5, fontWeight: 800, color: look.picked }}>
        {held === auto ? "Every option marked: press Send when ready." : "Every option marked: sending in 3 s…"}
        {held === auto ? null : <button type="button" data-qbox-auto-wait="" onClick={(e) => { e.stopPropagation(); setHeld(auto); }} style={{ ...btn(false), height: 20, fontSize: 10.5 }}>Wait</button>}
      </span> : null}
      {j.done ? <span data-qbox-done="" role="status" style={{ fontSize: 11.5, fontWeight: 800, color: look.picked }}>Done: waiting for the chat to make the next grid.</span> : null}
      <ul data-qbox-lines={b.options.length} data-qbox-shown={shown.length} className="m-0 flex list-none flex-col gap-1 p-0">
        {shown.map((x) => {
          const on = picks.includes(x.key), lighted = lit === x.key || at === x.key, em = emoteOf(x.clip, x.label);
          /* 🗳 ROUNDTIDY2: a model take is a square of its model; its big view takes the words' place while pointed at or kept. */
          const big = !!x.take && (peek === x.key || at === x.key), sq = Math.round(z.fs(44));
          return (
            <React.Fragment key={x.key}>
            <li data-qbox-option={x.key} data-qbox-picked={on ? "1" : "0"} data-qbox-pos={lighted ? "mid" : "off"} data-qbox-tags-open={at === x.key ? "1" : "0"} role="checkbox" aria-checked={on} tabIndex={0}
              aria-label={`${on ? "Picked" : "Pick"} ${x.key.toUpperCase()} ${x.label}`} title={`${x.key.toUpperCase()} ${x.label}${x.desc ? `: ${x.desc}` : ""}. Press to ${on ? "un-pick" : "pick"} it (several OK).`}
              onMouseEnter={(e) => {
                setLit(x.key);
                if (x.still || x.take || em) { setTip(null); return; }
                const r = e.currentTarget.getBoundingClientRect(), col = e.currentTarget.closest("[data-manager-column]")?.getBoundingClientRect();
                const left = (col?.right ?? r.right) + 10;
                setTip(left + 300 <= window.innerWidth ? { key: x.key, top: Math.max(8, Math.min(r.top - 6, window.innerHeight - 220)), left } : null);
              }} onClick={() => { pick(x.key); if (!x.take) openTags(b.id, x.key); }}
              onKeyDown={(e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); e.stopPropagation(); pick(x.key); openTags(b.id, x.key); } }}
              data-qbox-unchecked={on ? undefined : ""}
              className={`flex cursor-pointer select-none gap-2 rounded-md ${big ? "items-start" : "items-center"}`}
              style={{ padding: "4px 6px", fontFamily: QSANS, background: on ? look.pickedBg : lighted ? "rgba(255,255,255,.08)" : "transparent", border: `1px solid ${on ? look.picked : "transparent"}` }}>
              {/* 🗳 ROUNDTIDY2 (J, 10 Dec 07:40: "a red glow on hover indicating no checkmark on a box that appears on hover"):
                  the tick box shows only on a pointed-at or ticked option; pointed at and not ticked, the row glows red. */}
              <span aria-hidden data-qbox-tick={x.key} className="grid shrink-0 place-items-center rounded" style={{ width: 16, height: 16, fontSize: 11, fontWeight: 900, color: "#14030f", background: on ? look.picked : "transparent", border: `1.5px solid ${on ? look.picked : "#ff5470"}` }}>{on ? "✓" : ""}</span>
              {/* 🗳 ROUNDTIDY2 (J, 10 Dec 03:54: "that should be the model 3d view good camera angle"): the left square is the model. */}
              {x.take ? (<ModelSquare url={x.take.url} clip={x.clip ?? ""} k={x.key} label={x.label} px={sq} kept={at === x.key} edge={on ? look.picked : "rgba(255,255,255,.25)"}
                  onPoint={(p) => setPeek((k) => (p ? x.key : k === x.key ? null : k))} onPress={() => openTags(b.id, x.key)} />
              ) : x.still ? (
                <span data-qbox-thumb={x.key} className="relative shrink-0 overflow-hidden rounded" style={{ width: Math.round(z.fs(56)), height: Math.round(z.fs(35)), border: `1px solid ${on ? look.picked : "rgba(255,255,255,.25)"}`, background: "#000" }}>
                  {x.still ? <img data-qbox-still={x.key} src={x.still} alt="" draggable={false} style={{ display: "block", width: "100%", height: "100%", objectFit: "cover" }} /> : null}
                </span>
              ) : null}
              {/* 🗳 ROUNDTIDY2 (J, 10 Dec 03:54: "the little white and grey icon before the hang and drop words thats where the icon
                  should be to represent the movement / emoji"): the motion's emote stands in the letter's place, its letter on its corner. */}
              {em ? (
                <span data-qbox-letter={x.key} data-qbox-letter-emote={em.id} title={`${x.key.toUpperCase()}: ${em.word}`} className="relative shrink-0" style={{ alignSelf: big ? "flex-start" : undefined }}>
                  <EmoteIcon e={em} look={emote} k={x.key} size={Math.round(z.fs(22))} />
                  <b aria-hidden style={{ position: "absolute", right: -4, bottom: -4, minWidth: 12, height: 12, borderRadius: 3, fontSize: 8.5, lineHeight: "12px", textAlign: "center", fontWeight: 900, color: "#14030f", background: on ? look.picked : "rgba(255,255,255,.9)" }}>{x.key.toUpperCase()}</b>
                </span>
              ) : <b data-qbox-letter={x.key} aria-hidden className="grid shrink-0 place-items-center rounded" style={{ width: 18, height: 18, fontSize: z.fs(11), fontWeight: 900, color: "#14030f", background: on ? look.picked : "rgba(255,255,255,.82)" }}>{x.key.toUpperCase()}</b>}
              {big && x.take ? (
                <span data-qbox-big={x.key} data-qbox-big-kept={at === x.key ? "1" : "0"} className="flex min-w-0 flex-1 flex-col" style={{ gap: 3 }} onClick={(e) => e.stopPropagation()}>
                  <BigModel k={x.key} url={x.take.url} clip={x.clip ?? ""} label={`${x.key.toUpperCase()} ${x.label}`} edge={look.caret} />
                  <span className="flex min-w-0 items-center gap-1">
                    <span className="min-w-0 flex-1 truncate" style={{ fontSize: z.fs(11.5), color: "#fff", fontWeight: 700 }}>{optionLabel(x.key, x.label)}</span>
                    {x.clip ? <SpawnButton take={x.take} clip={x.clip} k={x.key} label={x.label} style={btn(false)} onOpen={() => onOpenOne(x.key)} /> : null}
                    <button type="button" data-qbox-one={x.key} title={`Open ${x.key.toUpperCase()} alone in the workspace`} aria-label={`Open ${x.key.toUpperCase()} ${x.label} alone in the workspace`} onClick={(e) => { e.stopPropagation(); onOpenOne(x.key); }} style={{ ...btn(false), width: 26, padding: 0, flexShrink: 0 }}>🧊</button>
                  </span>
                </span>
              ) : (
                <span className="flex min-w-0 flex-1 flex-col" style={{ gap: 1 }}>
                  <span data-qbox-label={x.key} className="truncate" style={{ fontSize: z.fs(12.5), color: "#fff", fontWeight: 700 }}>{optionLabel(x.key, x.label)}</span>
                  {x.desc ? <span data-qbox-desc={x.key} className="truncate" style={{ fontSize: z.fs(11), color: SOFT, fontWeight: 400 }}>{x.desc}</span> : null}
                </span>
              )}
              {j.marks[x.key] ? <span data-qbox-judged={j.marks[x.key]} title={`You judged it: ${JUDGE[j.marks[x.key]!].word}`} className="shrink-0 rounded" style={{ padding: "1px 5px", fontSize: 10.5, fontWeight: 900, color: "#04140b", background: JUDGE[j.marks[x.key]!].tone }}>{JUDGE[j.marks[x.key]!].mark} {JUDGE[j.marks[x.key]!].word}</span> : null}
              {/* 🦶 GROUNDUP (J: "force the crab to do one of the questions or spawn in a model starting with the animation i clicked on"). */}
              {/* 🗳 ROUNDTIDY2 (J, 07:40: "saves the options for when youre already on it"): Spawn and 🧊 show on the pointed-at option only. */}
              {x.take && x.clip && lighted && !big ? <SpawnButton take={x.take} clip={x.clip} k={x.key} label={x.label} style={btn(false)} onOpen={() => onOpenOne(x.key)} /> : null}
              {x.take && lighted && !big ? <button type="button" data-qbox-one={x.key} title={`Open ${x.key.toUpperCase()} alone in the workspace`} aria-label={`Open ${x.key.toUpperCase()} ${x.label} alone in the workspace`}
                onClick={(e) => { e.stopPropagation(); onOpenOne(x.key); }} style={{ ...btn(false), width: 26, padding: 0, flexShrink: 0 }}>🧊</button> : null}
            </li>
            {/* 🗳 ROUNDTIDY2 (J, 03:54: "the prompting settings come up once you click a terminal line under that big box"). */}
            {x.take && at === x.key && talk !== x.key ? (
              <button type="button" data-qbox-talk={x.key} onClick={(e) => { e.stopPropagation(); setTalk(x.key); }} className="flex min-w-0 items-center gap-1 rounded-md text-left"
                style={{ height: 24, margin: "0 6px 0 30px", padding: "0 8px", border: `1px solid ${look.termEdge}`, background: look.term, fontFamily: "ui-monospace, Consolas, monospace", fontSize: 11, color: SOFT, cursor: "text" }}>
                <span aria-hidden style={{ color: look.caret, fontWeight: 900 }}>›</span><span className="truncate">Judge {x.key.toUpperCase()} or say something about it…</span>
              </button>
            ) : null}
            {/* ✏️ MARKSNAP (J, 8 Dec 02:16: "i have C selected here and once i stop hovering D becomes the one it wants me to make
                a note for … make it within its box instead of all sharing the same"): an option's Judge row, its tags and its
                words sit right under that option, never in one row at the box's foot that follows the pointer. */}
            {at === x.key && (!x.take || talk === x.key) ? (
              <li data-qbox-judge={x.key} data-qbox-judge-under={x.key} className="flex flex-wrap items-center gap-1" style={{ fontSize: 11, color: SOFT, margin: "0 6px 2px 30px", padding: "4px 6px", borderRadius: 6, borderLeft: `2px solid ${look.caret}`, background: "rgba(255,255,255,.04)" }} onClick={(e) => e.stopPropagation()}>
                <span>Judge <b style={{ color: "#fff" }}>{x.key.toUpperCase()}</b>:</span>
                <button type="button" data-qbox-tags-shut="" aria-label="Put these tags away" title="Put these tags away" onClick={() => closeTags()} style={{ marginLeft: "auto", order: 99, border: 0, background: "transparent", color: SOFT, cursor: "pointer", fontSize: 12, padding: "0 4px" }}>×</button>
                <VerdictButtons question={b.id} option={x.key} answer={false} size="tiny" subject={`${b.title} ${x.label}`} />
              </li>
            ) : null}
            </React.Fragment>
          );
        })}
      </ul>
      {tip && typeof document !== "undefined" ? (() => {
        const x = b.options.find((o) => o.key === tip.key);
        if (!x) return null;
        return createPortal(
          <div data-qbox-explain={x.key} role="tooltip" className="pointer-events-none" style={{ position: "fixed", left: tip.left, top: tip.top, zIndex: 80, width: 300, boxSizing: "border-box", padding: "10px 12px", borderRadius: 10, background: "rgba(10,8,20,.96)", border: `1px solid ${look.caret}`, boxShadow: "0 8px 28px rgba(0,0,0,.6)", fontFamily: QSANS, color: "#f6f1ff" }}>
            <div style={{ fontSize: 10.5, color: SOFT, marginBottom: 6, overflowWrap: "anywhere" }}>{short}</div>
            <div className="flex items-start gap-2">
              <b aria-hidden className="grid shrink-0 place-items-center rounded" style={{ width: 22, height: 22, fontSize: 12, fontWeight: 900, color: "#14030f", background: look.caret }}>{x.key.toUpperCase()}</b>
              <div className="flex min-w-0 flex-col" style={{ gap: 4 }}>
                <b style={{ fontSize: 14, lineHeight: 1.3 }}>{optionLabel(x.key, x.label)}</b>
                <span data-qbox-explain-words="" style={{ fontSize: 12.5, lineHeight: 1.45, color: x.desc ? "#e6e0f5" : SOFT, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{x.desc || "Its chat gave no more words for this choice."}</span>
              </div>
            </div>
            <div style={{ fontSize: 10.5, color: SOFT, marginTop: 8 }}>{picks.includes(x.key) ? "Picked. Press it again to un-pick." : "Press it to pick it (several OK), then send."}</div>
          </div>, document.body);
      })() : null}
      {extra ? <button type="button" data-qbox-more={extra} aria-expanded={more} onClick={() => setMore((m) => !m)} style={{ ...btn(false), alignSelf: "flex-start" }}>{more ? "Fewer" : `More (${extra})`}</button> : null}
      <form data-qbox-controls="" className="flex min-w-0 items-center gap-1" onSubmit={(e) => { e.preventDefault(); if (own.trim()) { const w = own.trim(); void send(async () => (await onChoose(w)) || (await sendPicturesAfter(pp, b.chat, `Pictures with J's answer to "${b.title}": ${w}`)), "Answered in your words."); } else if (picks.length) void send(() => onChoose(answer), `Sent ${answer}.`); }}>
        <span data-qbox-terminal="" className="flex min-w-0 flex-1 items-center gap-1 rounded-md" onClick={() => { if (!own) setWide((w) => !w); }}
          style={{ height: 26, padding: "0 8px", border: `1px solid ${look.termEdge}`, background: look.term, fontFamily: "ui-monospace, Consolas, monospace", cursor: "text" }}>
          <span aria-hidden style={{ color: look.caret, fontSize: 12, fontWeight: 900 }}>›</span>
          <input data-qbox-own-words="" aria-label={`Or type your answer to: ${short}`} placeholder={short} value={own}
            onChange={(e) => { setOwn(e.target.value); if (e.target.value) setWide(false); }} onKeyDown={(e) => e.stopPropagation()} {...pp.field}
            style={{ flex: 1, minWidth: 0, border: 0, outline: "none", background: "transparent", color: "#fff", fontSize: 11 }} />
          {age ? <span data-qbox-age={age} title={`Asked ${age === "now" ? "just now" : `${age} ago`}`} className="shrink-0" style={{ fontSize: 10.5, fontWeight: 700, color: look.age, fontFamily: "Inter, system-ui, sans-serif" }}>{age}</span> : null}
        </span>
        <button type="submit" data-qbox-choose={answer} disabled={busy || (!picks.length && !own.trim())} title={own.trim() ? "Send your words as the answer" : picks.length ? `Send ${answer}` : "Press options to pick, or type an answer"} aria-label={own.trim() || !picks.length ? "Send your answer" : `Send ${answer}`}
          className="grid shrink-0 place-items-center" style={{ ...btn(!!picks.length || !!own.trim()), width: 28, height: 26, padding: 0, opacity: picks.length || own.trim() ? 1 : 0.5 }}><SendHorizontal size={14} /></button>
        <button type="button" data-qbox-scrap="" aria-expanded={scrap !== null} title="Scrap all: none of these, close it and ask for new ones" aria-label="Scrap all: none of these" onClick={() => setScrap((s) => (s === null ? "" : null))}
          className="grid shrink-0 place-items-center" style={{ ...btn(false), width: 28, height: 26, padding: 0, color: "#ffc9c9", borderColor: "rgba(255,140,140,.45)" }}><Trash2 size={14} /></button>
      </form>
      {pp.row}
      {scrap !== null ? (
        <form data-qbox-scrap-form="" className="flex min-w-0 flex-wrap items-center gap-1" onSubmit={(e) => { e.preventDefault(); void send(() => onScrap(scrap), "Scrapped: its chat will try again."); }}>
          <input data-qbox-scrap-why="" aria-label="Why none of these (optional)" placeholder="Why none of these? (optional)" value={scrap} onChange={(e) => setScrap(e.target.value)} onKeyDown={(e) => e.stopPropagation()} autoFocus
            style={{ flex: "1 1 150px", minWidth: 0, height: 24, padding: "0 8px", borderRadius: 6, border: "1px solid rgba(255,140,140,.45)", background: "rgba(0,0,0,.55)", color: "#fff", fontSize: 11 }} />
          <button type="submit" data-qbox-scrap-send={scrapWords(scrap)} disabled={busy} style={{ ...btn(true), background: "#ff8c8c", borderColor: "#ff8c8c" }}>Scrap it</button>
          <button type="button" onClick={() => setScrap(null)} style={btn(false)}>Keep</button>
        </form>
      ) : null}
      {said ? <span data-qbox-said="" role="status" style={{ fontSize: 11, color: /^Not/.test(said) ? "#ffc9c9" : "#b8f5c8" }}>{said}</span> : null}
    </div>
  );
}

/** 🦶 GROUNDUP: "Spawn" adds the option's model to the sandbox starting on its clip; "Do it" when that model is already there. */
function SpawnButton({ take, clip, k, label, style, onOpen }: { take: { name: string; url: string }; clip: string; k: string; label: string; style: React.CSSProperties; onOpen: () => void }) {
  const here = useSpawn((s) => s.here.some((u) => sameFile(u, take.url)));
  const word = here ? "Do it" : "Spawn";
  return (
    <button type="button" data-qbox-spawn={k} data-spawn-clip={clip} title={here ? `The ${take.name} in the sandbox does ${label} now` : `Add ${take.name} to the sandbox, starting on ${label}; then it lives like any added model`}
      onClick={(e) => { e.stopPropagation(); spawnAsk(take, clip); const at = useSpawn.getState().ask?.at; /* no model view took it: the take opens alone and starts on the clip */ window.setTimeout(() => { if (at && useSpawn.getState().ask?.at === at) onOpen(); }, 600); }} style={{ ...style, padding: "0 6px", flexShrink: 0, whiteSpace: "nowrap" }}>{word}</button>
  );
}

/**
 * ❓ PANEQ2 job 3 (J, 20:21: "this view needs to come up whenever there is any question hovered over in the chat panes …
 * expand or stay open on click"): `onShow(id, true)` after a short dwell on a box opens its full view; leaving it
 * `onShow(id, false)` takes it away unless a press kept it (`onPin`, a press again lets it go).
 */
export function QuestionStack({ boxes, open, away = null, onOpenOne, onChoose, onScrap, onShow, onPin }: { boxes: QBox[]; open: string | null; /** 🧊 CUBESWAP: the question open in the workspace; its box gives up its place to a slot. */ away?: string | null; /** 🔍 ONE TAKE: a 🧊 on an option opens that one take only. */ onOpenOne: (id: string, key: string) => void; onChoose: (id: string, answer: string) => Promise<string>; /** ❓ QFIX2: none of these, try again. */ onScrap: (id: string, why: string) => Promise<string>; onShow?: (id: string, on: boolean) => void; onPin?: (id: string) => void }) {
  const verdicts = useVerdicts((s) => s.all);
  const [hot, setHot] = React.useState<string | null>(null);
  const look = useQuestionLook();
  const now = useMinute();
  const dwell = React.useRef<number | null>(null);
  const shownId = React.useRef<string | null>(null);
  const point = (id: string, on: boolean) => {
    setHot(on ? id : null);
    if (dwell.current) { window.clearTimeout(dwell.current); dwell.current = null; }
    if (on) dwell.current = window.setTimeout(() => { dwell.current = null; shownId.current = id; onShow?.(id, true); }, 220);
    else if (shownId.current === id) { shownId.current = null; onShow?.(id, false); }
  };
  React.useEffect(() => () => { if (dwell.current) window.clearTimeout(dwell.current); }, []);
  /* 🧊 CUBESWAP steady (J, 9 Dec: "my c panel keeps jumping a round when im trying to interact with multiple questions at
     once it shouldnt shake so much"): while the pointer is on the questions nothing moves. Their order is held (feed
     updates add new ones at the foot, never above), an answered one stays as a faded spot of its own height until the
     pointer leaves, and a box open in the workspace keeps its height as a slot. */
  const [held, setHeld] = React.useState(false);
  const order = React.useRef<string[]>([]);
  const tall = React.useRef(new Map<string, number>());
  const last = React.useRef(new Map<string, QBox>());
  /* 🗳 ROUNDTIDY2 (J, 10 Dec 04:00: "already answered questions and its still here something wrong"): an answered box leaves
     its spot as one slim "✓ Answered" line (not its whole height), and that goes too after 1.5 s. */
  const [, bump] = React.useReducer((n: number) => n + 1, 0);
  const goneAt = React.useRef(new Map<string, number>());
  for (const id of order.current) if (!byIdHas(boxes, id) && !goneAt.current.has(id)) goneAt.current.set(id, Date.now());
  React.useEffect(() => { for (const [id, t] of goneAt.current) if (Date.now() - t > 1500 && !byIdHas(boxes, id)) goneAt.current.delete(id); if (!goneAt.current.size) return; const t = window.setTimeout(bump, 1600); return () => window.clearTimeout(t); });
  const fresh = [...boxes].sort((a, b) => b.at - a.at).map((b) => b.id);
  const ids = (held ? [...order.current, ...fresh.filter((id) => !order.current.includes(id))] : fresh).filter((id) => { const t = goneAt.current.get(id); return t === undefined || byIdHas(boxes, id) || Date.now() - t < 1500; });
  order.current = ids;
  const byId = new Map(boxes.map((b) => [b.id, b]));
  for (const b of boxes) last.current.set(b.id, b);
  /* A height is taken while the pointer is away (or the first time a box is seen): a box growing as it is answered does not grow its spot. */
  const measure = (id: string) => (el: HTMLDivElement | null) => { if (el && el.offsetHeight && (!held || !tall.current.has(id))) tall.current.set(id, el.offsetHeight); };
  if (!ids.length) return null;
  return (
    <div data-question-stack={boxes.length} data-question-look={look.id} data-question-held={held ? "1" : "0"} className="flex flex-col gap-2"
      onPointerEnter={() => setHeld(true)} onPointerLeave={() => setHeld(false)}>
      {/* ❓ QFIX item 2: pointing at an option's picture only makes it bigger, in place. */}
      <style>{"[data-qbox-thumb]{transition:transform 140ms ease;transform-origin:left center}[data-qbox-option]:hover [data-qbox-thumb]{transform:scale(2.4);z-index:5;box-shadow:0 8px 28px rgba(0,0,0,.75)}[data-qbox-option][data-qbox-unchecked] [data-qbox-tick]{visibility:hidden}[data-qbox-option][data-qbox-unchecked]:hover [data-qbox-tick],[data-qbox-option][data-qbox-unchecked]:focus-visible [data-qbox-tick]{visibility:visible}[data-qbox-option][data-qbox-unchecked]:hover{box-shadow:0 0 0 1px #ff5470,0 0 12px rgba(255,84,112,.55)}"}</style>
      {ids.map((id) => byId.get(id) ?? last.current.get(id)!).map((b) => !byId.has(b.id) ? (
        <div key={b.id} data-qbox-gone={b.id} aria-hidden className="rounded-md" style={{ height: 22, opacity: 0.45, transition: "opacity 300ms ease", border: `1px dashed ${look.edge}`, display: "grid", placeItems: "center", fontSize: 10.5, color: "rgba(255,255,255,.7)" }}>✓ Answered</div>
      ) : b.id === away ? (
        /* 🧊 CUBESWAP (J, 9 Dec: "the question should swap with the one in the c panel by the chat"): one place per
           question. While it is open in the workspace its box here is only a slot; a press brings it back (and opening
           another one swaps them: that one goes to the workspace, this one comes back). */
        <div key={b.id} data-qbox={b.id} data-qbox-slot="1" data-qbox-kind={b.kind} role="button" tabIndex={0} title="Open in the workspace. Press to bring it back here."
          onClick={() => { shownId.current = null; onPin?.(b.id); }} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPin?.(b.id); } }}
          className="flex min-w-0 items-center gap-2 rounded-md" style={{ /* 📝 NOTES4 (J, 11 Dec 08:29: "remove this big waste of space box"): one slim line, not the question's whole height. */ height: 24, padding: "0 8px", cursor: "pointer", border: `1px dashed ${look.edgeHot}`, background: "rgba(255,111,216,.06)", fontSize: 11, color: "rgba(255,255,255,.75)" }}>
          <span aria-hidden style={{ color: look.caret, fontWeight: 900 }}>↗</span>
          <span data-qbox-lines="" className="min-w-0 flex-1 truncate">{bareQuestion(b.title, b.code)}</span>
          <span className="shrink-0" style={{ fontSize: 10, fontWeight: 700, color: look.caret }}>in the workspace</span>
        </div>
      ) : (
        <div key={b.id} ref={measure(b.id)} data-qbox-wrap={b.id}><Box b={b} j={judgedOf(b.id, b.options.map((x) => x.key), verdicts)} hot={hot === b.id} open={open === b.id} now={now} look={look}
          onHot={(on) => point(b.id, on)} onPin={() => { shownId.current = null; onPin?.(b.id); }} onOpenOne={(key) => onOpenOne(b.id, key)} onChoose={(a) => onChoose(b.id, a)} onScrap={(why) => onScrap(b.id, why)} /></div>
      ))}
    </div>
  );
}

const byIdHas = (boxes: QBox[], id: string) => boxes.some((b) => b.id === id);

/**
 * 🗳 ROUNDTIDY2 (J, 10 Dec 03:54: "make them all just a camera angle that on hover plays the animations but you cant drag";
 * 07:51: "i dont want to see this version of the image only the fully rendered rotatable animation models"): an option's
 * model as a square, drawn once at its best angle and light (the Home cards' picture); pointed at, the same angle plays
 * the option's clip (no drag, no turning). A press keeps its big view open.
 */
function ModelSquare({ url, clip, k, label, px, kept, edge, onPoint, onPress }: { url: string; clip: string; k: string; label: string; px: number; kept: boolean; edge: string; onPoint: (on: boolean) => void; onPress: () => void }) {
  const [still, setStill] = React.useState<string | null>(null);
  const [hot, setHot] = React.useState(false);
  React.useEffect(() => { let live = true; void poseTile(url, 128).then((p) => { if (live) setStill(p); }); return () => { live = false; }; }, [url]);
  return (
    <span data-qbox-model={k} data-qbox-model-playing={hot ? "1" : "0"} role="button" tabIndex={-1} title={`${k.toUpperCase()} ${label}: point to play it, press to keep it big`}
      onMouseEnter={() => { setHot(true); onPoint(true); }} onMouseLeave={() => { setHot(false); onPoint(false); }}
      onClick={(e) => { e.stopPropagation(); onPress(); }}
      className="relative grid shrink-0 place-items-center overflow-hidden rounded-md" style={{ width: px, height: px, background: "radial-gradient(circle at 50% 35%, #2a2440, #0b0714 75%)", border: `1px solid ${kept ? "#ff6fd8" : edge}`, boxShadow: kept ? "0 0 8px #ff6fd888" : undefined, cursor: "pointer" }}>
      {hot ? <TurnTake url={url} clip={clip} w={px} h={px} drag={false} spin={false} best label={label} />
        : still ? <img data-qbox-model-still={k} src={still} alt="" draggable={false} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        : <span aria-hidden style={{ fontSize: 10, color: "#a9b6c8" }}>…</span>}
    </span>
  );
}

/**
 * The big model, in the words' place, playing its clip. 🏠 HOMEHUB4 (J, 10 Dec, asked whether it should stop turning
 * by itself: "draggable 3d"): the camera is locked to the body at the move's best shot (`LockedView`), a drag turns
 * the model, a double-click puts the shot back, Overhead is one key in its corner.
 */
function BigModel({ url, clip, label, edge, k }: { url: string; clip: string; label: string; edge: string; k: string }) {
  const [box, setBox] = React.useState(0);
  const [view, setView] = React.useState<GridView>("best");
  const ref = React.useCallback((el: HTMLSpanElement | null) => { if (el) setBox(Math.floor(el.getBoundingClientRect().width)); }, []);
  const h = Math.max(110, Math.min(220, Math.round(box * 0.62)));
  return (
    <span ref={ref} data-qbox-big-model="" className="relative block overflow-hidden rounded-md" onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()} onMouseDown={(e) => e.stopPropagation()} style={{ width: "100%", height: h, background: "radial-gradient(circle at 50% 30%, #2a2440, #0b0714 78%)", border: `1px solid ${edge}` }}>
      {box > 20 ? <LockedView id={`qbox:${k}`} url={url} wants={[clip]} w={box - 2} h={h - 2} view={view} sky={false} label={label} /> : null}
      {box > 20 ? <OverheadKey view={view} onView={setView} style={{ position: "absolute", right: 6, top: 6, height: 22, padding: "0 8px", fontSize: 11 }} /> : null}
    </span>
  );
}
