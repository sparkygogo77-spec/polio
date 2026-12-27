"use client";
/**
 * 📨 INBOX: THE SHELF AND ITS PAGES (J, 22 Nov 2026: "I can jump to the most recent instruction guide (like the
 * pleo laptop setup) as well as most recent photos uploaded or received or special types of messages shouldnt be
 * drowned out or atleast easily accessed").
 *
 * 🗂️ HEADER (J, 23 Nov): the shelf row under the panel's tab bar is gone. Two buttons in the C-number head open these
 * pages in the space right of the panel (`HeadButtons.tsx`): Questions & guides (tabs Since, Questions, Guides) and
 * Pictures. The newest guide opens whole, the newest picture big, every open question as a card. Ordinary chat
 * messages never move them. Nothing opens on its own.
 */
import * as React from "react";
import { BookOpen, CircleHelp, History, Images, FolderTree } from "lucide-react";
import { STATE_COLOUR, isOpen, pictureUrl, type Decision, type LanesFeed } from "../lanes";
import { QuestionCard, RoundCard, SinceCard } from "./InboxCard";
import { useStudio } from "@/features/studio/board/store";
import { designFromBoard, designWords, keepDesign, loadDesign, useCardDesign } from "./design";
import { QUESTION_SORTS, askerOf, dayOf, guideBlocks, isMerged, isQuestionSort, openRounds, picturesByChat, picturesOf, roundChat, shelfOf, sortAsks, type Guide, type QuestionSort, type ShelfKey } from "./inbox";
import { pressShelf, useInbox } from "./store";
import { askerName } from "../manager";
import { usePrivate } from "../feed";
import { BoardLookBar, useBoardLook } from "./BoardLookBar";
import { sizesOf } from "./qboardLook";

const INK = "#f6f1ff", SOFT = "#d9d0ee", DIM = "#a9b6c8", BLUE = "#9fe3ff";
const mono = "ui-monospace, 'JetBrains Mono', Menlo, Consolas, monospace";
const ICONS: Record<ShelfKey, typeof History> = { since: History, questions: CircleHelp, guides: BookOpen, pictures: Images, library: FolderTree };
const small: React.CSSProperties = { height: 26, padding: "0 10px", borderRadius: 8, fontSize: 11.5, fontWeight: 700, color: INK, background: "rgba(255,255,255,.14)", border: "1px solid rgba(255,255,255,.3)" };

/**
 * 🗂️ HEADER (J, 23 Nov: "move the question and guides as a single button into the above C25 coordinator with pictures
 * as well"): the tabs along the top of the Questions & guides view. Since stands first: it is the same inbox, short.
 */
export const QG_TABS: ShelfKey[] = ["since", "questions", "guides"];
export function InboxTabs({ feed, tone = BLUE }: { feed: LanesFeed | null; tone?: string }) {
  const inbox = useInbox((s) => s.inbox);
  const open = useInbox((s) => s.open);
  const items = React.useMemo(() => shelfOf(feed, inbox).filter((s) => QG_TABS.includes(s.key)), [feed, inbox]);
  return (
    <nav data-inbox-tabs="" role="tablist" aria-label="Questions and guides" className="flex shrink-0 flex-wrap gap-1" style={{ fontFamily: mono }}>
      {items.map((s) => {
        const Icon = ICONS[s.key], on = open === s.key;
        return (
          <button key={s.key} type="button" role="tab" data-inbox-tab={s.key} data-inbox-count={s.count} aria-selected={on} title={s.newest ? `Newest: ${s.newest}` : `${s.label}: none yet`} onClick={() => pressShelf(s.key, false)}
            className="inline-flex items-center gap-1.5 rounded-lg" style={{ height: 28, padding: "0 10px", fontSize: 12, fontWeight: 700, color: on ? "#04121c" : INK, background: on ? tone : "rgba(255,255,255,.08)", border: `1px solid ${on ? tone : "rgba(255,255,255,.18)"}` }}>
            <Icon style={{ width: 14, height: 14 }} />{s.label}
            <b style={{ color: on ? "#04121c" : s.count && (s.key === "questions" || s.key === "since") ? STATE_COLOUR[s.key === "questions" ? "need" : "done"] : SOFT }}>{s.count}</b>
          </button>
        );
      })}
    </nav>
  );
}

/** 🔀 SORT: J's last pick of how the questions are sorted, kept in this browser. */
const SORT_KEY = "polio.inbox.sort";
function useQuestionSort(): [QuestionSort, (s: QuestionSort) => void] {
  const [by, setBy] = React.useState<QuestionSort>("chat");
  React.useEffect(() => { try { const v = localStorage.getItem(SORT_KEY); if (isQuestionSort(v)) setBy(v); } catch { /* private window */ } }, []);
  const pick = (v: QuestionSort) => { setBy(v); try { localStorage.setItem(SORT_KEY, v); } catch { /* private window */ } };
  return [by, pick];
}

/** 🔀 SORT (J, 24 Nov: "make sure questions can be sorted by chat or type or date"): three small keys, one press each. */
function SortKeys({ by, onPick }: { by: QuestionSort; onPick: (s: QuestionSort) => void }) {
  return (
    <div data-inbox-sort={by} role="radiogroup" aria-label="Sort the questions by" className="flex items-center gap-1 self-end" style={{ fontSize: 10.5 }}>
      <span aria-hidden style={{ color: DIM }}>Sort</span>
      {QUESTION_SORTS.map((o) => {
        const on = o.key === by;
        return (
          <button key={o.key} type="button" role="radio" aria-checked={on} data-inbox-sort-key={o.key} onClick={() => onPick(o.key)}
            className="rounded-full font-bold" style={{ height: 20, padding: "0 8px", color: on ? "#04121a" : INK, background: on ? BLUE : "rgba(255,255,255,.1)", border: `1px solid ${on ? BLUE : "rgba(255,255,255,.28)"}` }}>
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** What the open inbox view holds, in the space right of the panel. `onAnswered` reads the feed again. */
export function InboxPage({ feed, base, now, onAnswered, onRound }: { feed: LanesFeed | null; base: string; now: number; onAnswered: () => void; /** 🧩 SETPICK 2: open a picture round (by its id) in the round view. */ onRound?: (id: string) => void }) {
  const { inbox, open, guide, picture } = useInbox();
  const priv = usePrivate((s) => s.on);
  /* What J answered here folds away at once, until the feed says the same. */
  const [answered, setAnswered] = React.useState<Record<string, string>>({});
  const [showDone, setShowDone] = React.useState(false);
  const [by, setBy] = useQuestionSort();
  const look = useBoardLook();
  const z = sizesOf(look);
  if (!open || open === "library") return null;
  /* 🔀 SORT (J, 24 Nov): a question closed as "Merged into …" (two chats asked the same) shows nowhere, not even as answered. */
  const questions = (feed?.questions ?? []).filter((d) => !isMerged(d));
  const waits = (d: Decision) => isOpen(d) && !answered[d.id];
  /* 🔠 QBOARD (J, 1 Dec: "take the cube models or everything out of the questions button"): the ? board holds the
     written questions only; picture and model rounds live behind the cube (and Pictures). SETPICK 2 put them here. */
  const rounds: ReturnType<typeof openRounds> = [];
  const waiting = questions.filter(waits).length;
  const groups = feed ? sortAsks(feed, questions.filter(waits), rounds, by) : [];
  const done = questions.filter((d) => !waits(d));
  const pics = open === "pictures" ? picturesOf(feed, inbox) : [];
  const title = open === "since" ? "Since your last message" : open === "questions" ? `Questions · ${waiting} wait on you` : open === "guides" ? `Guides · ${inbox.guides.length}` : `Pictures · ${pics.length}`;
  return (
    <div data-inbox-page={open} aria-label={title} className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto" style={{ padding: 8, fontFamily: mono, color: INK }}>
      {open === "since" ? <SinceCard untold={inbox.since.untold} told={inbox.since.told} /> : null}
      {open === "questions" ? (
        <>
          {/* The first part of every message: what landed since the last one, short; the whole list is under Since. */}
          {/* 🔠 QBOARD 2 (J: "too many words"): with only the question showing, Since is one line; its press opens the Since tab. */}
          {look.detail === "question"
            ? <button type="button" data-qboard-since={inbox.since.untold.length} onClick={() => pressShelf("since", false)} className="self-start rounded-lg" style={{ padding: "5px 10px", fontSize: z.fs(11.5), fontWeight: 700, color: inbox.since.untold.length ? "#04140b" : SOFT, background: inbox.since.untold.length ? STATE_COLOUR.done : "rgba(255,255,255,.08)", border: "1px solid rgba(255,255,255,.2)" }}>Since your last message · {inbox.since.untold.length ? `${inbox.since.untold.length} not yet told` : "nothing new"} ▸</button>
            : <SinceCard untold={inbox.since.untold} told={[]} folded />}
          <DesignLine />
          <div className="flex flex-wrap items-start justify-between gap-2">
            <BoardLookBar />
            {groups.length ? <SortKeys by={by} onPick={setBy} /> : null}
          </div>
          {groups.map((g) => (
            <section key={g.key} data-inbox-group={g.key} data-inbox-group-who={g.who} className="flex flex-col" style={{ gap: z.gap }}>
              <h4 className="m-0 font-bold" style={{ fontSize: z.fs(11.5), letterSpacing: ".04em", color: BLUE, textTransform: "uppercase" }}>{g.who} · {g.list.length}</h4>
              {g.list.map((x) => {
                if (x.kind === "round") {
                  const chat = g.chat ?? (feed ? roundChat(feed, x.r) : null);
                  return <RoundCard key={`round:${x.id}`} r={x.r} who={chat ? askerName(chat, priv) : x.r.lane} colour={chat ? STATE_COLOUR[chat.state] : STATE_COLOUR.need} base={base} now={now} onOpen={() => onRound?.(x.id)} />;
                }
                const d = x.d, asker = feed ? askerOf(feed, d) : null, chat = g.chat ?? asker?.chat ?? null;
                return <QuestionCard key={d.id} d={d} who={by === "chat" ? g.who : asker?.who ?? g.who} colour={chat ? STATE_COLOUR[chat.state] : STATE_COLOUR.need} now={now} base={base} onPicture={onRound && d.options.some((o) => !!o.picture || !!o.glb) ? () => onRound(d.id) : undefined} onAnswered={(q, a) => { setAnswered((m) => ({ ...m, [q.id]: a })); onAnswered(); }} />;
              })}
            </section>
          ))}
          {!groups.length ? <p data-inbox-none="" className="m-0" style={{ fontSize: 12, color: SOFT }}>No question waits on you.</p> : null}
          {done.length && !look.hideAnswered ? (
            <section data-inbox-answered={done.length} className="flex flex-col gap-1">
              <button type="button" data-inbox-answered-toggle="" aria-expanded={showDone} className="self-start underline" style={{ fontSize: 11.5, color: BLUE }} onClick={() => setShowDone((o) => !o)}>{showDone ? "Hide the answered ones" : `Answered · ${done.length}`}</button>
              {showDone ? done.map((d) => {
                const a = answered[d.id] ?? d.answer, o = d.options.find((x) => x.key === a);
                return <p key={d.id} data-inbox-answered-row={d.id} className="m-0 rounded-lg" style={{ padding: "6px 9px", fontSize: 12, background: "rgba(61,255,174,.07)", color: SOFT }}><span style={{ color: STATE_COLOUR.done }}>✓</span> {d.question} <b style={{ color: "#fff" }}>{o ? `${o.key.toUpperCase()} · ${o.label}` : `“${a}”`}</b></p>;
              }) : null}
            </section>
          ) : null}
        </>
      ) : null}
      {open === "guides" ? <Guides guides={inbox.guides} at={guide} /> : null}
      {open === "pictures" ? <Pictures pics={pics} base={base} at={picture} /> : null}
    </div>
  );
}

function Guides({ guides, at }: { guides: Guide[]; at: number | null }) {
  const g = at !== null ? guides[at] : undefined;
  if (!guides.length) return <p data-inbox-none="" className="m-0" style={{ fontSize: 12, color: SOFT }}>No guide has been written yet. Each one is listed here the moment it is.</p>;
  return (
    <>
      {g ? <GuideWhole g={g} newest={at === 0} /> : null}
      <section data-inbox-guide-list={guides.length} className="flex flex-col gap-1">
        <h4 className="m-0 font-bold" style={{ fontSize: 11.5, letterSpacing: ".04em", color: BLUE, textTransform: "uppercase" }}>{g ? "Every guide, newest first" : "Guides, newest first"}</h4>
        {guides.map((x, i) => (
          <button key={`${x.title}:${i}`} type="button" data-inbox-guide-row={i} aria-pressed={at === i} onClick={() => useInbox.setState({ guide: at === i ? null : i })} className="flex flex-col gap-0.5 rounded-lg text-left" style={{ padding: "6px 9px", background: at === i ? "rgba(159,227,255,.16)" : "rgba(0,0,0,.35)", border: `1px solid ${at === i ? BLUE : "rgba(255,255,255,.16)"}`, color: INK }}>
            <span style={{ fontSize: 12.5, fontWeight: 700, color: "#fff" }}>{x.title}{i === 0 ? <span className="ml-1.5 rounded-full px-1.5" style={{ fontSize: 10, color: "#04140b", background: STATE_COLOUR.done }}>newest</span> : null}</span>
            <span style={{ fontSize: 10.5, color: DIM }}>{[x.date, x.what].filter(Boolean).join(" · ")}</span>
          </button>
        ))}
      </section>
    </>
  );
}

/** A guide whole: its name, what J must do, then every line of it as words. */
function GuideWhole({ g, newest }: { g: Guide; newest: boolean }) {
  const blocks = React.useMemo(() => guideBlocks(g.body), [g.body]);
  return (
    <article data-inbox-card="guide" data-inbox-guide={g.title} data-newest={newest ? "1" : undefined} aria-label={`Guide: ${g.title}`} className="flex flex-col gap-1.5 rounded-2xl" style={{ padding: "12px 13px", background: "#161126", border: `1px solid ${BLUE}` }}>
      <header data-inbox-part="guide-head" data-label="Guide name" className="flex flex-col gap-0.5">
        <b style={{ fontSize: 15, color: "#fff" }}>{g.title}</b>
        <span style={{ fontSize: 10.5, color: DIM }}>{[g.date, g.what].filter(Boolean).join(" · ")}</span>
      </header>
      {g.todo ? <p data-inbox-part="guide-todo" data-label="What you do" className="m-0 rounded-lg" style={{ padding: "6px 9px", fontSize: 12, lineHeight: 1.35, background: "rgba(61,255,174,.1)", borderLeft: `3px solid ${STATE_COLOUR.done}` }}><b>You do:</b> {g.todo}</p> : null}
      {blocks.length ? (
        <div data-inbox-part="guide-body" data-label="The guide" data-inbox-guide-blocks={blocks.length} className="flex flex-col gap-1.5" style={{ fontSize: 12, lineHeight: 1.45, color: SOFT, overflowWrap: "anywhere" }}>
          {blocks.map((b, i) => b.kind === "h" ? <b key={i} style={{ fontSize: b.level <= 1 ? 14 : 12.5, color: "#fff", marginTop: i ? 4 : 0 }}>{b.text}</b>
            : b.kind === "li" ? <span key={i} className="flex gap-1.5"><span aria-hidden style={{ color: BLUE }}>•</span><span className="min-w-0 flex-1">{b.text}</span></span>
            : b.kind === "code" ? <pre key={i} className="m-0 overflow-x-auto rounded-lg" style={{ padding: "6px 9px", fontSize: 11, background: "rgba(0,0,0,.5)", color: INK, whiteSpace: "pre-wrap" }}>{b.text}</pre>
            : b.kind === "quote" ? <span key={i} style={{ paddingLeft: 9, borderLeft: "3px solid rgba(255,255,255,.3)", color: INK }}>{b.text}</span>
            : <span key={i}>{b.text}</span>)}
        </div>
      ) : <p data-inbox-guide-nobody="" className="m-0" style={{ fontSize: 12, color: SOFT }}>{g.file ? `This guide is a file the Builder can't read here: ${g.file}. Type "guides" in a coordinator chat to have it shown.` : "This guide has no file of its own."}</p>}
    </article>
  );
}

function Pictures({ pics, base, at }: { pics: ReturnType<typeof picturesOf>; base: string; at: string | null }) {
  if (!pics.length) return <p data-inbox-none="" className="m-0" style={{ fontSize: 12, color: SOFT }}>No picture has been sent or received yet.</p>;
  /* The jump opens the newest one; a press on another opens that. */
  const big = pics.find((p) => p.path === at) ?? pics[0]!;
  const src = pictureUrl(base, big.path);
  return (
    <>
      <figure data-inbox-card="picture" data-inbox-picture-open={big.path} data-newest={big === pics[0] ? "1" : undefined} className="m-0 flex flex-col gap-1 rounded-2xl" style={{ padding: 8, background: "#161126", border: `1px solid ${BLUE}` }}>
        <a href={src} target="_blank" rel="noopener noreferrer" title="Open at full size"><img data-inbox-picture-img="" src={src} alt={big.name} draggable={false} className="block w-full rounded-lg" style={{ maxHeight: 420, objectFit: "contain", background: "#000" }} /></a>
        <figcaption style={{ fontSize: 11, color: SOFT }}><b style={{ color: "#fff" }}>{big.name}</b> · {big.from}{big.at ? ` · ${dayOf(big.at)}` : ""}</figcaption>
      </figure>
      {/* 🗂️ HEADER (J, 23 Nov: "pictures given from each chat terminal"): under the chat that sent them, newest chat first. */}
      <div data-inbox-picture-list={pics.length} className="flex flex-col gap-2">
        {picturesByChat(pics.slice(0, 96)).map((g) => (
          <section key={g.from} data-inbox-picture-group={g.from} className="flex flex-col gap-1">
            <h4 className="m-0 font-bold" style={{ fontSize: 11.5, letterSpacing: ".04em", color: BLUE, textTransform: "uppercase" }}>{g.from} · {g.list.length}</h4>
            <div className="grid gap-1.5" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(96px, 1fr))" }}>
              {g.list.map((p) => (
                <button key={p.path} type="button" data-inbox-picture={p.path} aria-pressed={p === big} title={`${p.name} · ${p.from}${p.at ? ` · ${dayOf(p.at)}` : ""}`} onClick={() => useInbox.setState({ picture: p.path })} className="overflow-hidden rounded-lg p-0" style={{ border: `2px solid ${p === big ? BLUE : "rgba(255,255,255,.16)"}`, background: "#000" }}>
                  <img src={pictureUrl(base, p.path)} alt={p.name} loading="lazy" draggable={false} style={{ display: "block", width: "100%", aspectRatio: "4 / 3", objectFit: "cover" }} />
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}

/**
 * Piece two: the question card J picked onto the open board, read back as his design. One press keeps the order the
 * card's parts stand in there (and leaves off a part he deleted) for every question from then on; another goes back.
 */
function DesignLine() {
  const design = useCardDesign((s) => s.design);
  React.useEffect(() => loadDesign(), []);
  const onBoard = useStudio((s) => s.nodes.some((n) => /^Question:/.test((n as { hooks?: Record<string, string> | null }).hooks?.["data-iface-pick"] ?? "")));
  const [said, setSaid] = React.useState("");
  if (!design && !onBoard) return <p data-inbox-design-hint="" className="m-0" style={{ fontSize: 11, lineHeight: 1.35, color: DIM }}>To arrange these cards your way: press the pick button in the top bar, click a card, then move its parts on the board.</p>;
  const use = () => {
    const d = designFromBoard(useStudio.getState().nodes as Parameters<typeof designFromBoard>[0]);
    if (!d) { setSaid("No picked question card is on this board."); return; }
    keepDesign(d); setSaid("");
  };
  return (
    <div data-inbox-design-line={design ? "mine" : "default"} className="flex flex-col gap-1 rounded-lg" style={{ padding: "6px 9px", fontSize: 11.5, lineHeight: 1.35, background: "rgba(159,227,255,.08)", border: "1px solid rgba(159,227,255,.3)", color: SOFT }}>
      <span data-inbox-design-words="">{design ? <><b style={{ color: "#fff" }}>Your card design is on:</b> {designWords(design)}</> : "A question card is on this board. Move its parts there, or delete one, then use it for every question."}</span>
      <span className="flex flex-wrap gap-1.5">
        {onBoard ? <button type="button" data-inbox-design-use="" style={small} onClick={use}>{design ? "Read the board again" : "Use this board's card design"}</button> : null}
        {design ? <button type="button" data-inbox-design-clear="" style={small} onClick={() => { keepDesign(null); setSaid(""); }}>Back to the default</button> : null}
      </span>
      {said ? <span role="status" style={{ color: "#ffc9c9" }}>{said}</span> : null}
    </div>
  );
}
