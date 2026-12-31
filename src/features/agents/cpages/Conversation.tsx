"use client";
import { inspectionChips, NoteUpload } from "./ModelNote";
import { usePromptPictures, picturesBody, sendPicturesAfter } from "../park/promptPictures";
import { MessageWords } from "../panel/MessageWords";
import { requestRound } from "@/features/previews/rounds";
import { InspoWikiCard } from "../inspo/InspoCard";
import { LaneSwitch } from "../coordpanel/RedundantPruner";
import * as React from "react";
import { bareLabel } from "@/features/rounds/rateRules";
import { pollHelper, readSince, sinceStart } from "../since";
import { saveSmall } from "@/core/keepSmall";
import { FullReportDrawer } from "../coordpanel/FullReportDrawer";
import { TermWords } from "@/features/terms/TermText";
import { WordsKey } from "@/features/terms/WordsKey";
import { boxRows, fillsLine, fullReportOf, hasJMention, ideaWordsFor, isOriginRef, mentionsJ, normalizeMessages, normalizeProfiles, originsOf, plainSummary, reportMeta, splitMentions, typedWords, type ChatMessage, type Origin } from "../coordpanel/groupChatModel";
import { askerLabel, chatFinder, chatName, isBareFamily, labelWithIcon, recipientName, replySender, replySpeaker, senderName, shownProfiles, type SenderInput } from "../coordpanel/senderName";
import { AT_J_GOLD, AtJFilter, OriginChips } from "../coordpanel/UnifiedGroupDeck";
import { useLive, usePrivate } from "../feed";
import { badgeOf, scrub } from "../privacy";
import { useTokenStore, useTokensLive } from "../graph/useTokens";
import { tok, type TokenChat } from "../graph/tokenLay";
import { dotsOf, doneWords } from "../coordpanel/taskDots";
import { chatsAbout, isOpen, pictureUrl, veilFeed, type LaneChat, type LanesFeed } from "../lanes";
import type { Slide } from "../manager";
import { chooseIn, useSlides } from "@/features/hub/sandui/Questions";
import { AnswerBar, CompactQuestion, LINE_BOX, sendAnswer, useAnswerBox } from "../coordpanel/QuestionInChat";
import { suggestAnswer, type AskFill } from "../askRow";
import { picTags } from "../panel/inlineTokens";
import { useChatHeader, usePollRows, StatusLineBadges, LiveDock, noteStyle, FontPicker, filterStatusEvents, triggers, type Trigger, type Profile, type GroupMessage } from "../coordpanel/CoordGroupChat";
import { askRoundFor, wantRound } from "@/features/sandrounds/store";
import { Button } from "@/core/ui";
import { CHAT_FONTS, useChatText } from "../panel/textPrefs";
import { hiddenOf } from "../coordpanel/noteOpen";
import { nowOf, stepsOf, PLAN_KEEP_MS, type LiveChat } from "../replies/coordLive";
import { useAnswers } from "../replies/NoteTicks";
import { HELPER_ORIGIN } from "../context";
import { keepSentNotes, loadSentNotes, useSentNotes } from "../coordpanel/sentNotes";
import { astraName } from "../taskline/GroupChat";
import { deskTitleOf } from "./agentchats/store";

const badgeName = (n:{icon:string;name:string}) => [n.icon,n.name].filter(Boolean).join(" ");
type Reply = { id:string; root:string; who:string; text:string };
type GroupMsg = Partial<GroupMessage> & { from?:string; id:string; at:string; text:string };
type TargetKey = "neon" | "astra" | "group";
const sessionKey="astra.notes.compose.v1";
export const defaultTarget: TargetKey = "group";

/** A chat's icon and its own label; the model's family word only when it has no label of its own. */
export function badge(id?: string | null, label?: string | null) {
  return labelWithIcon(id, label);
}

type Chat = TokenChat & LiveChat & { contextPct?: number; startedAt?: string | number; since?: string | number };
export function laneStatus(chat: Chat, now: number, contextPct?: number) {
  const live = nowOf(chat, now);
  return {
    running: !!live?.busy, doing: live?.doing,
    dots: dotsOf(chat, [], now).filter(d => !d.merge),
    tokens: chat.total, pct: chat.contextPct ?? contextPct,
  };
}

export function SenderUsage({id}:{id?:string|null}) {
  const safeId = String(id ?? "");
  const tokens = useTokenStore(s=>s.byId);
  const feed = useLive(s=>s.lanes.feed);
  const lane = React.useMemo(()=>{
    if (!safeId) return undefined;
    const people = feed?.coordinators?.flatMap(c=>c?.chats ?? []).filter(c=>c && !c.hidden && !c.archived);
    const key = safeId.toLowerCase();
    return people?.find(c=>c.id===safeId || c.code?.toLowerCase()===key)
      ?? people?.find(c=>(c.name ?? "").toLowerCase()===key || (key==="astra" && c.code==="C96"));
  },[feed,safeId]);
  if (!safeId) return null;
  const chat = tokens[safeId] ?? tokens[lane?.id ?? (safeId.toLowerCase()==="neon"?"antigravity-neon-1":"")];
  if (!chat) return null;
  const status = laneStatus(chat,Date.now(),lane?.contextPct);
  return <span className="text-plain tabular-nums"> · {tok(status.tokens)} tok{status.pct!=null && " · "+status.pct+"% ctx"}
    {status.running && <>{" "}<span className="inline-flex items-center whitespace-nowrap animate-pulse rounded-full bg-up/10 px-1.5 text-up">● Running</span></>}
  </span>;
}

/** A pane's recent activity in plain words; nothing at all stays nothing. */
export const laneLine = (words: string, max = 140) => words.trim() ? plainSummary(words,max) : "";

/** The feed as this screen may draw it: while private, badges in place of every name and desktop title. */
function useShownFeed(priv: boolean) {
  const read = useLive(s => s.lanes.feed);
  return React.useMemo(() => read && veilFeed(read, priv, badgeOf), [read, priv]);
}

export function LaneStrip({profiles=[],enabled=triggers}:{profiles?:Profile[];enabled?:Trigger[]} = {}) {
  useTokensLive();
  const tokens = useTokenStore(s => s.byId);
  const priv = usePrivate(s => s.on), feed = useShownFeed(priv);
  const people = React.useMemo(() => new Map(feed?.coordinators?.flatMap(c => (c?.chats ?? []).filter(x=>x?.id).map(x => [x.id, x] as const))), [feed]);
  const now = Date.now();
  const lead = "antigravity-neon-1";
  const [peek,setPeek]=React.useState(false);
  const profilesById = new Map(shownProfiles(profiles.filter(p=>p?.id), id => id ? people.get(id) : undefined, priv).map(p=>[p.id,p]));
  const ids = new Set([...people.keys(),...Object.keys(tokens),...profilesById.keys()]);
  const lanes = [...ids].flatMap(id=>{
    const chat: Chat | undefined = tokens[id];
    const person = people.get(id);
    const profile = profilesById.get(id);
    if (id!==lead && (person?.hidden || person?.archived)) return [];
    const live = nowOf(chat,now);
    const state=person as {state?:string; status?:string; busy?:boolean; running?:boolean}|undefined;
    const running = !!(live?.busy || state?.busy || state?.running || [profile?.state,state?.state,state?.status].some(s=>/^(running|work|busy)$/i.test(s??"")));
    if (!running && !person && !profile && !live && (!chat || now-chat.at>PLAN_KEEP_MS)) return [];
    const start = chat?.startedAt ?? profile?.startedAt ?? chat?.since ?? profile?.since
      ?? chat?.live?.turnAt ?? chat?.turns?.[0]?.at ?? chat?.steps[0]?.at ?? live?.since ?? chat?.at ?? 0;
    const since = typeof start==="number" ? start : Date.parse(start) || 0;
    const steps = filterStatusEvents(chat?.steps ?? [],enabled);
    const log = chat ? stepsOf({...chat,steps},since,12).map(s=>laneLine(s.words,240)).filter(Boolean) : [];
    const latest=chat?.steps.at(-1);
    const current = filterStatusEvents([
      {kind:chat?.live ? "tool" : latest?.kind, what:chat?.live?.doing ?? latest?.what, text:live?.doing},
      {text:live?.said}, {text:profile?.statusLine},
    ],enabled).map(e=>e.text).filter(Boolean);
    const line = laneLine([...new Set([...current, log.at(-1)])].filter(Boolean).join(" · "));
    const dots = dotsOf(chat,[],now).filter(d=>!d.merge);
    const desktop = profile?.desktopTitle || (person ? deskTitleOf(person) : "");
    const rawLabel = desktop || (profile?.name && !isBareFamily(profile.name) ? profile.name : "") || chatName(person) || profile?.name || person?.name;
    return [{id, since, name:desktop || badge(id,rawLabel), running, dots, line, log,
      tokens:chat?.total, pct:chat?.contextPct ?? person?.contextPct}];
  }).sort((a,b)=>a.since-b.since);
  const idle=lanes.filter(l=>!l.running).length;
  const visible=peek?lanes:lanes.filter(l=>l.running);
  return <>
    {!!idle && <Button size="xs" variant="ghost" className="rounded-full text-fg-muted" aria-pressed={peek} onClick={()=>setPeek(!peek)}>{peek?"Hide idle":"Show idle ("+idle+")"}</Button>}
    {!!visible.length && <details open data-chat-panes="">
    <summary className="cursor-pointer text-fg-muted">Chat panes</summary>
    <div aria-label="Live lanes" className="flex flex-col gap-2 w-full pb-1 text-plain">
    {visible.map(l => <div key={l.id} data-live-lane={l.id} className="w-full min-w-0 rounded-xl border border-border bg-panel px-2 py-1 text-fg">
      <div className="flex flex-wrap items-center gap-2">
        <b className="min-w-0 truncate" title={scrub(priv,l.name)}>{scrub(priv,l.name)}</b>
        <span className={"inline-flex items-center gap-1 whitespace-nowrap "+(l.running?"text-up":"text-fg-muted")}><span className={l.running?"animate-pulse":""}>●</span> {l.running?"Running":"Idle"}</span>
        <span className="rounded-full bg-accent-soft px-2 tabular-nums text-fg-muted">{l.tokens==null?"—":tok(l.tokens)} tok{l.pct != null && " · "+l.pct+"% ctx"}</span>
      </div>
      {l.line && <details>
        <summary className="cursor-pointer break-words text-fg-muted" title="Recent activity">{scrub(priv,l.name+" · "+l.line)}</summary>
        {l.log.map((line,i)=><div key={i} className="break-words">{scrub(priv,line)}</div>)}
      </details>}
      {!!l.dots.length && <details open={l.running}>
        <summary className="cursor-pointer text-accent">{doneWords(l.dots)} · Tasks</summary>
        <ul className="max-h-28 overflow-auto whitespace-normal">
          {l.dots.map(d => <li key={d.key} className="flex gap-1.5"><span aria-label={d.state} className={d.state==="completed"?"text-up":d.state==="in_progress"?"animate-pulse text-accent":"text-fg-muted"}>{d.state==="pending"?"○":"●"}</span>{scrub(priv,d.words)}</li>)}
        </ul>
      </details>}
    </div>)}
  </div></details>}</>;
}

export function questionCards(feed: LanesFeed, slides: Slide[], tokens: Record<string, TokenChat>) {
  const unique = new Map(slides.filter(s=>s?.id).map(s => [s.id, s]));
  for (const d of feed.questions) {
    if (!d?.id) continue;
    if (!isOpen(d)) { unique.delete(d.id); continue; }
    if (!unique.has(d.id)) unique.set(d.id, {kind:"question", id:d.id, title:d.question, who:d.about, chat:d.about ? chatsAbout(feed,d.about)[0] : undefined, d});
  }
  return [...unique.values()].flatMap(s => {
    if (s.kind==="round" && s.r.chosen) return [];
    const options = s.kind==="round" ? s.r.options : s.d.options;
    const at = Date.parse(s.kind==="round" ? s.r.at || "" : s.d.asked || s.d.askedAt);
    const owner = (s.kind==="question" && s.d.owner) || s.chat?.id || (s.kind==="round" ? s.r.lane : s.d.about);
    const run = tokens[owner ?? '']?.turns?.findLast(t => t.at <= at);
    return [{s, owner, at, options, picture:options.find(o => o.picture)?.picture, model:options.find(o => o.glb), usage:run?.tokens}];
  }).sort((a,b) => (a.at || 0)-(b.at || 0));
}

type Fill = { onFill?:(s:Slide,fill:AskFill)=>void; filled?:AskFill|null };
function QuestionCard({card, base, onReply, onFill, filled}: Fill & {onReply?:(q:Reply)=>void; card: ReturnType<typeof questionCards>[number]; base:string}) {
  const {s, owner, options, picture, model, usage} = card;
  const priv = usePrivate(s=>s.on);
  const [notice, say] = React.useState(""), [picked, pick] = React.useState<string[]>([]);
  const [busy, pending] = React.useState(false);
  const visual = !!model || !!picture || s.kind==="round";
  /* A letter puts its answer in the message box, as in the group chat; a question that takes several keeps its ticks. */
  const inLine = !!onFill && fillsLine({visual, multi:s.kind==="question" && s.d.multi!==false});
  const [lettered, letter] = React.useState("");
  async function open() {
    if (model) {
      const {openAllTakes, optionsOf} = await import("../RoundSwap");
      const reason = openAllTakes(optionsOf(s).filter(o => o.key===model.key));
      if (reason) return say(reason);
      askRoundFor(s.id, model.key);
    } else {
      wantRound([]);
      askRoundFor(s.id, "");
      requestRound("rounds");
    }
  }
  const [expanded, setExpanded] = React.useState(false);
  const title = scrub(priv,s.title ?? ""), asker = askerLabel(s,priv,badge(owner,s.who));
  return <article data-chat-question={s.id} className="min-w-0 shrink-0">
    <CompactQuestion title={title} src={picture ? pictureUrl(base,picture) : undefined}
      badge={asker}
      hint={visual ? "Open in sandbox" : "Show question and options"}
      onOpen={visual ? open : ()=>setExpanded(!expanded)}>
      {options.map(o => inLine
        ? <Button key={o.key} size="xs" data-chat-question-letter={o.key} aria-pressed={filled?.id===s.id && lettered===o.key} variant={filled?.id===s.id && lettered===o.key?"primary":"outline"} title={scrub(priv,o.label ?? "")}
            onClick={()=>{letter(o.key);onFill(s,suggestAnswer(s.id,o.key,scrub(priv,o.label ?? "")))}}>{visual ? o.key : <>{o.key} · {scrub(priv,bareLabel({ key: o.key, label: o.label ?? "" }))}</>}</Button>
        : visual
        ? <span key={o.key} title={scrub(priv,o.label ?? "")} className="rounded bg-accent-soft px-1.5 text-plain text-accent">{o.key}</span>
        : <Button key={o.key} size="xs" disabled={busy} aria-pressed={picked.includes(o.key)} variant={picked.includes(o.key)?"primary":"outline"}
            onClick={()=>pick(picked.includes(o.key)?picked.filter(k=>k!==o.key):s.kind==="question" && s.d.multi===false?[o.key]:[...picked,o.key])}>{o.key} · {scrub(priv,bareLabel({ key: o.key, label: o.label ?? "" }))}</Button>)}
      {!visual && !inLine && <Button size="xs" disabled={!picked.length || busy} onClick={async()=>{pending(true); const error=await chooseIn(s,picked.join(", ")); say(error || "Sent"); pending(false)}}>Send answer</Button>}
      <InspoWikiCard modelId={model&&!priv?title+" "+model.glb:""}><span className="text-plain text-fg-muted">{model?"3D model":picture?"Image":"Question"}{usage!=null && " · "+tok(usage)+" tok/run"}</span></InspoWikiCard>
      {onReply && <Button size="xs" onClick={()=>onReply({id:s.id,root:s.id,who:asker,text:title})}>Reply</Button>}
    </CompactQuestion>
    {expanded && <p className="break-words text-large">{title}</p>}
    {notice && <small role="status">{notice}</small>}
  </article>;
}

/** Who J is replying to, looked up again when drawn, so switching private mode renames it at once. `said`: the message's own sender. */
function QuotedName({quote,said}:{quote:Reply;said?:string}) {
  const priv = usePrivate(s=>s.on), {slides} = useSlides(), feed = useLive(s=>s.lanes.feed);
  const card = React.useMemo(()=>said || !feed ? undefined : questionCards(feed,slides,{}).find(c=>c.s.id===quote.id),[said,feed,slides,quote.id]);
  return <>{said ? scrub(priv,said) : card ? askerLabel(card.s,priv,badge(card.owner,card.s.who)) : askerLabel({who:quote.who},priv,quote.who)}</>;
}

export function GroupQuestions({search="",onReply,onFill,filled}:Fill & {search?:string;onReply?:(q:Reply)=>void}) {
  const {slides,base} = useSlides();
  const feed = useLive(s=>s.lanes.feed), tokens = useTokenStore(s=>s.byId);
  const [count, setCount] = React.useState(2);
  const cards = React.useMemo(()=>feed ? questionCards(feed,slides,tokens).filter(c=>(c.s.title ?? "").toLowerCase().includes(search.toLowerCase())) : [],[feed,slides,tokens,search]);
  return <>
    {cards.length>count && <Button size="xs" onClick={()=>setCount(count+4)}>Earlier questions ({cards.length-count})</Button>}
    {cards.slice(-count).map(card=><QuestionCard key={card.s.id} card={card} base={base} onReply={onReply} onFill={onFill} filled={filled}/>)}
  </>;
}
const clean = (s:string) => s.replace(/^\[Thread [\w#:-]+\]\s*/, "").replace(/^\[Reply [\w#:-]+\]\s*/, "");
const thread = (s:string) => /^\[Thread ([\w#:-]+)\]/.exec(s)?.[1];
const ref = (s:string) => /^\[Thread [\w#:-]+\]\s*\[Reply ([\w#:-]+)\]/.exec(s)?.[1];
const clock = (s:string) => new Date(s).toLocaleString(undefined,{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"});

const chipPattern = /\[(?:Model|Part|Panel|Action|View|Held): [^\]]+\]/gi;
function chipsOf(text:string) { return text.match(chipPattern) ?? []; }

/** What an agent's bubble says, and whether that leaves any of its words out (then its full report always opens). */
export function agentWords(raw:string) {
  const letters=(s:string)=>s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,"");
  const words=raw.replace(chipPattern,"").trim();
  const said=plainSummary(words);
  return {said, shortened:!!words && letters(said)!==letters(words)};
}
/** The words with each @J as a gold pill. */
function Mentions({text}:{text:string}) {
  return <TermWords text={text}>{(words)=>splitMentions(text).map((p,i)=>p.mention
    ? <mark key={i} data-at-j="" className="inline-block whitespace-nowrap rounded-full px-1.5 font-black" style={{background:AT_J_GOLD,color:"#1c1300",fontSize:"0.92em",lineHeight:1.35}}>@J</mark>
    : <React.Fragment key={i}>{words(p.text)}</React.Fragment>)}</TermWords>;
}
/** J's words behind a note's id, from the Helper. Asked only when he presses an Origin chip. */
async function findIdea(id:string) {
  const r=await fetch(HELPER_ORIGIN+"/lanes/ideas?limit=1000",{cache:"no-store",signal:AbortSignal.timeout(10_000)});
  if(!r.ok)throw new Error("ideas "+r.status);
  return ideaWordsFor(id,((await r.json()) as {ideas?:unknown}|null)?.ideas);
}

type TimedRow = {at:string; note?:unknown; fromId?:string; who?:string; quick?:boolean};
export function groupConsecutiveNotes<T extends TimedRow>(rows: readonly T[]) {
  const groups: {at:string; rows:T[]}[] = [];
  const mine = (r:T)=>!!r.note || r.fromId==="j" || r.who==="You";
  for (const row of rows) {
    const last = groups.at(-1);
    const previous = last?.rows.at(-1);
    const gap = previous && Date.parse(row.at)-Date.parse(previous.at);
    if (last && previous && mine(previous) && mine(row) && (row.quick || (gap!=null && gap>=0 && gap<=90000))) {
      last.rows.push(row);
      last.at=row.at;
    } else groups.push({at:row.at,rows:[row]});
  }
  return groups;
}

function NoteFold({summary,initial,children}:{summary:string;initial:boolean;children:React.ReactNode}) {
  const [chosen,setOpen]=React.useState<boolean>();
  const open=chosen??initial;
  return <div className="min-w-0 shrink-0">
    <Button size="xs" variant="ghost" aria-expanded={open} className="w-full min-w-0 justify-end" onClick={()=>setOpen(!open)}>
      <span data-cascade="" className="truncate">{open?summary.split(" · click to expand")[0]:summary}</span> {open?"▴":"▾"}
    </Button>
    <div className="grid transition-[grid-template-rows] duration-150" inert={!open} style={{gridTemplateRows:open?"1fr":"0fr"}}>
      <div className="flex min-h-0 flex-col gap-2 overflow-hidden">{children}</div>
    </div>
  </div>;
}

// Hide prefixes with paint-only ranges. Wrapping, selection and scroll height stay intact.
function useCascade(pane:React.RefObject<HTMLDivElement|null>, messages:GroupMsg[], active:boolean, stick:React.RefObject<boolean>) {
  const previous=React.useRef<GroupMsg[] | null>(null);
  const key = "cascade"+React.useId().replace(/\W/g,"");
  React.useLayoutEffect(()=>{
    const el=pane.current;
    const before=previous.current;
    previous.current=messages;
    const newest=messages.at(-1);
    if (!stick.current || !before?.length || !newest || before.some(m=>m.id===newest.id) || !active || !el || typeof requestAnimationFrame==="undefined" || typeof Highlight==="undefined" ||
        !window.CSS?.highlights || el.closest('[data-motion="off"],[data-motion="reduced"]') ||
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const article=el.querySelector('[data-message-id="gc:'+CSS.escape(newest.id)+'"]');
    if (!article) return;
    const nodes=Array.from(article.querySelectorAll("[data-cascade]")).flatMap(span=>{
      if (span.closest("[inert]")) return [];
      /* An @J pill splits the words into several text nodes. */
      return Array.from(span.childNodes).map(n=>n instanceof Text ? n : n.firstChild).filter(n=>n instanceof Text);
    });
    const lengths=nodes.map(n=>n.length);
    const ranges=nodes.map(n=>{const range=new Range();range.selectNodeContents(n);return range});
    const start=performance.now();
    let frame=0;
    function tick(now:number) {
      const p=(now-start)/450;
      if(p>=1){CSS.highlights.delete(key);return}
      hiddenOf(lengths,Math.max(0,p)).forEach((count,i)=>ranges[i]!.setEnd(nodes[i]!,Math.min(count,nodes[i]!.length)));
      CSS.highlights.set(key,new Highlight(...ranges));
      frame=requestAnimationFrame(tick);
    }
    tick(start);
    return ()=>{cancelAnimationFrame(frame);CSS.highlights.delete(key)};
  },[pane,messages,active,key,stick]);
  return key;
}

export function Conversation({now,embedded=false}:{now:number;embedded?:boolean}) {
  const header = useChatHeader();
  const font=useChatText(s=>s.font);
  React.useEffect(loadSentNotes,[]);
  const [previews,setPreviews]=React.useState<Record<string,string[]>>({});
  const [readProfiles,setProfiles]=usePollRows<Profile>();
  const [recipient,setRecipient]=React.useState("all");
  const [context,setContext]=React.useState("");
  const [removed,remove]=React.useState<string[]>([]);
  React.useEffect(()=>{
    function update(){if(!document.hidden)setContext(inspectionChips())}
    update();
    const timer=window.setInterval(update,500);
    return ()=>window.clearInterval(timer);
  },[]);
  const priv=usePrivate(s=>s.on), feed=useShownFeed(priv);
  const tokens=useTokenStore(s=>s.byId);
  const answers=useAnswers(), sent=useSentNotes(s=>s.list);
  const people=feed?.coordinators?.flatMap(c=>c?.chats ?? []).filter(c=>c?.id&&!c.archived&&!c.hidden)??[];
  const astraCoord=people.find(c=>c.code==="C96");
  const neonCoord=people.find(c=>c.id==="antigravity-neon-1"||/\bneon\b/i.test(c.code??"")||/\bneon\b/i.test(c.realName??c.name??""));
  const [whoTo,setWhoTo]=React.useState<TargetKey>(defaultTarget);
  const [groupMsgs,setGroupMsgs]=usePollRows<GroupMsg>();
  const typedName=(c?:LaneChat)=>c?.namedAt?chatName(c):"";
  const astraLabel=typedName(astraCoord)||astraName(priv ? undefined : astraCoord?.name, astraCoord ? deskTitleOf(astraCoord) : undefined);
  const neonDesktop=neonCoord ? typedName(neonCoord)||deskTitleOf(neonCoord) : "";
  const activeId = whoTo==="neon" ? (neonCoord?.id||"antigravity-neon-1") : whoTo==="astra" ? (astraCoord?.id||"C96") : recipient;
  const activeName = whoTo==="neon" ? (neonDesktop || "⚡ NEON") : whoTo==="astra" ? (astraCoord && deskTitleOf(astraCoord) ? astraLabel : `✦ ${astraLabel}`) : recipient==="all"?"💬 All Coordinators":recipient;
  const opus=people.filter(c=>c.code==="RELAY96" && /opus/i.test(c.model??"") && nowOf(tokens[c.id] as LiveChat|undefined,now)?.busy);
  const line=useAnswerBox<Reply>(), {draft,setDraft:write,answering,replyTo:quote,reply}=line, [search,find]=React.useState("");
  const [limit,more]=React.useState(40),[busy,pending]=React.useState(false),[notice,notify]=React.useState("");
  const pictures = usePromptPictures(draft, write, sessionKey);
  const [onlyJ,setOnlyJ]=React.useState(false);
  const [loaded,ready]=React.useState(false);
  const pane=React.useRef<HTMLDivElement>(null),field=React.useRef<HTMLTextAreaElement>(null);
  const pollVersion=React.useRef(0);
  const saving=React.useRef(false),stick=React.useRef(true);
  React.useEffect(()=>{
    try {
      const old=JSON.parse(localStorage.getItem(sessionKey)||"{}");
      if(typeof old.draft==="string")write(old.draft);
      if(old.quote&&typeof old.quote.id==="string"&&typeof old.quote.text==="string")reply(old.quote);
      if (old.draft || old.quote) {
        const target = old.target ?? localStorage.getItem("polio.notes.target.v1");
        if (target==="neon" || target==="astra" || target==="group") setWhoTo(target);
        if (target==="group" && typeof old.recipient==="string" && old.recipient) setRecipient(old.recipient);
      }
    }catch{
      /* A saved note that cannot be read is dropped, so it does not fail again on every open. */
      try{localStorage.removeItem(sessionKey)}catch{/* storage is shut */}
    }
    ready(true);
  },[]);
  /* Only words he typed are kept over a reload: a suggested answer is not one of them. */
  const typed=typedWords(line.box), typedTo=quote ?? line.box.aside.findLast(h=>h.reply)?.reply ?? null;
  React.useEffect(()=>{if(loaded)saveSmall(sessionKey,JSON.stringify({draft:typed,quote:typedTo,target:whoTo,recipient}))},[typed,typedTo,whoTo,recipient,loaded]);
  React.useEffect(()=>{
    const since=sinceStart();
    return pollHelper(async signal=>{
      const version=pollVersion.current;
      const j=await readSince<{messages?:GroupMsg[];coordinators?:Profile[]}>(`${HELPER_ORIGIN}/lanes/groupchat`,since,{signal});
      if(!j)return false;
      if(j==="same")return true;
      /* Passed over for a send of his own: the next read must be whole again. */
      if(version!==pollVersion.current){since.tag="";return true}
      pollVersion.current++;
      if(Array.isArray(j.coordinators))setProfiles(normalizeProfiles<Profile>(j.coordinators));
      if(Array.isArray(j.messages))setGroupMsgs(normalizeMessages<GroupMsg>(j.messages));
      return true;
    },{every:2500});
  },[setProfiles,setGroupMsgs]);
  /* The words of every message; the senders' names come after, so a chat going busy or idle does not redo all this. */
  const unnamed=React.useMemo(()=>{
    const remote=groupMsgs.filter(m=>m?.id);
    const own=remote.filter(m=>(m.fromId||m.from)==="j");
    const aliases=new Map<string,string>();
    const mine=sent.filter(n=>n?.id).map(n=>{
      const match=own.findIndex(m=>(!n.to || (m.to||"all")===n.to.id) && m.text?.replace(/\n/g," ")===n.text && Math.abs(Date.parse(m.at)-Date.parse(n.at))<30000);
      const m=match<0?undefined:own.splice(match,1)[0];
      if(m) aliases.set("gc:"+m.id,n.id);
      return {id:n.id,sender:undefined,root:thread(n.text)||n.id,at:m?.at??n.at,who:"You",meta:"",raw:"",shortened:false,text:clean(m?.text??n.text),from:ref(n.text),mark:(!priv&&n.to?.label)||"Saved",accent:"",remote:m};
    });
    const replies=(answers??[]).map(a=>{
      const parent=sent.find(n=>n.replyNumber===a.n||n.at===a.at);
      const isNeon=/^⚡?\s*Neon\b/i.test(a.words ?? "")||(a.chats ?? []).some(c=>typeof c==="string" && !c.startsWith("neon:") && /neon/i.test(c));
      const words=replySpeaker(a.words).rest;
      const asks:SenderInput={fromId:a.chats?.[0],text:a.words};
      const raw=clean(words), {said,shortened}=agentWords(raw);
      return {note:undefined,asks,id:"#"+a.n,raw,shortened,root:thread(words)||(parent&&(thread(parent.text)||parent.id))||"#"+a.n,
        sender:a.chats?.[0],at:parent?.at?new Date(Date.parse(parent.at)+500).toISOString():a.at,who:"",meta:"",neon:isNeon,text:said,from:parent?.id||ref(words),mark:"#"+a.n+(a.done?"  ✓":""),accent:isNeon?"#143558":"#233650"};
    });
    const gc=remote.filter(m=>(m.fromId||m.from)!=="j" || own.includes(m)).map(m=>{
      const sender=m.fromId || m.from || "";
      const asks:SenderInput|undefined=sender==="j"?undefined:{...m,fromId:sender};
      const id="gc:"+m.id;
      const raw=sender==="j"?"":clean(m.text??"");
      const {said,shortened}=raw?agentWords(raw):{said:sender==="j"?clean(m.text??""):"Status updated",shortened:false};
      return {id,root:thread(m.text||"")||id,at:m.at,who:asks?"":"You",meta:"",asks,sender:sender==="j"?undefined:sender,
        raw,shortened,text:said,from:ref(m.text||""),mark:m.to && m.to!=="all"?(m.to.startsWith("antigravity:")?"@Antigravity chat":"@"+m.to):"Group",accent:"#233650",remote:m};
    });
    let number=0;
    /* normalizeMessages gave every message its id, time and words. */
    const byId=new Map(remote.map(m=>[m.id,m as ChatMessage]));
    const combined=[...mine,...replies,...gc].sort((a,b)=>Date.parse(a.at)-Date.parse(b.at));
    return combined.map(r=>{
      const remote="remote" in r?r.remote:undefined;
      const parent=remote?.replyTo ? "gc:"+remote.replyTo : r.from;
      const mine=r.who==="You", full=mine||!remote?undefined:{...remote,fromId:r.sender??"",text:r.raw} as ChatMessage;
      return {...r,remote,full,asks:"asks" in r ? r.asks : undefined,neon:"neon" in r && r.neon,
        forJ:!mine && (full ? mentionsJ(full) : hasJMention(r.raw)),
        origins:full ? originsOf(full,byId) : [] as Origin[],
        from:parent?(aliases.get(parent)??parent):r.from,
        note:r.who==="You"?noteStyle(r.text.replace(chipPattern,"").trim(),++number,font):undefined};
    });
  },[answers,sent,groupMsgs,font,priv]);
  /* Every chat of the feed names its messages, the archived ones too: they still sent them. */
  const chatOf=React.useMemo(()=>chatFinder<LaneChat>(feed?.coordinators?.flatMap(x=>x?.chats ?? []) ?? []),[feed]);
  const profiles=React.useMemo(()=>shownProfiles(readProfiles,chatOf,priv),[readProfiles,chatOf,priv]);
  const activeShort = whoTo==="neon" ? (neonDesktop || "Neon") : whoTo==="astra" ? astraLabel : recipientName(profiles,recipient);
  const rows=React.useMemo(()=>{
    const profileById=new Map(profiles.map(p=>[p.id,p]));
    return unnamed.map(r=>{
      if(!r.asks)return r;
      if(!r.remote)return {...r,who:badgeName(replySender(r.asks.fromId,r.asks.text,chatOf))};
      const id=r.asks.fromId ?? "", named=senderName({...r.asks,title:priv?undefined:r.asks.title,profile:profileById.get(id),chat:chatOf(id)}), who=badgeName(named);
      const neon=named.family==="neon";
      return {...r,who,meta:named.meta,neon,accent:neon?"#143558":r.accent};
    });
  },[unnamed,profiles,chatOf,priv]);
  const all=groupConsecutiveNotes(rows).filter(g=>g.rows.some(r=>
    (recipient==="all" || r.sender===recipient || r.remote?.to===recipient || r.remote?.to==="all") &&
    (!onlyJ || r.forJ) &&
    (!search||(r.text+" "+r.raw+" "+r.who+" "+r.meta+" "+r.mark).toLowerCase().includes(search.toLowerCase()))));
  const forJ=rows.filter(r=>r.forJ && (recipient==="all" || r.sender===recipient || r.remote?.to===recipient || r.remote?.to==="all")).length;
  const shown=all.slice(-limit);
  const newestId=shown.at(-1)?.rows.at(-1)?.id;
  const cascade=useCascade(pane,groupMsgs,whoTo==="group" && !search && !onlyJ,stick);
  function fillLine(s:Slide,fill:AskFill){line.fill(s,fill);notify("");field.current?.focus()}
  /* The answer's own pictures go after it; with words for something else put aside they may be those words', so they stay. */
  async function sendPictures(s:Slide){
    if(!pictures.count)return "";
    if(!picTags(draft).size || line.box.aside.some(h=>picTags(h.text).size))return "Your pictures are still here.";
    return sendPicturesAfter(pictures,s.chat?.id ?? s.id,`Pictures with J's answer to "${s.title}": ${draft.trim()}`);
  }
  async function answer(on:NonNullable<typeof answering>){
    if(saving.current||pictures.reading)return;
    saving.current=true;pending(true);notify("");
    try {
      const no=await sendAnswer(on,draft);
      if(no)return notify(no);
      const pics=await sendPictures(on.s);
      line.sent();notify([`Answered: ${scrub(priv,on.s.title)}`,pics].filter(Boolean).join(". "));
    } finally { pending(false);saving.current=false; }
  }
  function beginReply(q:Reply){reply(q);notify("");field.current?.focus()}
  React.useLayoutEffect(()=>{
    const el=pane.current;
    if(el&&stick.current)el.scrollTop=el.scrollHeight;
  },[newestId]);
  async function send(e:React.FormEvent){
    e.preventDefault();
    if(answering)return answer(answering);
    if(saving.current||pictures.reading||(!draft.trim()&&!pictures.count))return;
    const text=(quote?"[Thread "+quote.root+"] [Reply "+quote.id+"] ":"")+[...chipsOf(inspectionChips()).filter(c=>!removed.includes(c)), draft.trim() || "[picture 1]"].filter(Boolean).join(" ");
    saving.current=true;pending(true);notify("");
    try {
      if(whoTo==="group"){
        const r=await fetch(HELPER_ORIGIN+"/lanes/groupchat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({fromId:"j",to:recipient,replyTo:quote?.id.startsWith("gc:")?quote.id.slice(3):null,text,pictures:picturesBody(pictures.pics)}),signal:AbortSignal.timeout(12000)});
        if(!r.ok)throw Error();
        const j=(await r.json().catch(()=>null)) as {ok?:boolean;state?:{messages?:GroupMsg[]};message?:{refs?:{kind:string}[]}}|null;
        if(!j?.ok)throw Error();
        if(pictures.count && j.message?.refs?.filter(ref => ref.kind==="picture").length !== pictures.count) {
          notify("Group received the text only. Update Helper to send images. Draft kept.");
          return;
        }
        if(Array.isArray(j.state?.messages)){pollVersion.current++;setGroupMsgs(normalizeMessages<GroupMsg>(j.state.messages))}
      } else {
        const r=await fetch(HELPER_ORIGIN+"/lanes/press",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(pictures.press({kind:"say",target:activeId,text})),signal:AbortSignal.timeout(12000)});
        if(!r.ok||!(await r.json()).ok)throw Error();
      }
      stick.current=true;find("");
      const saved=keepSentNotes(text.replace(/\n/g," "),{id:activeId,label:activeName});
      const savedId=saved[0]?.id;
      if(whoTo!=="group" && savedId && pictures.count) {
        const urls=pictures.pics.map(p=>"data:"+p.mime+";base64,"+p.data);
        setPreviews(old=>({...Object.fromEntries(Object.entries(old).slice(-9)),[savedId]:urls}));
      }
      remove([]);pictures.clear();line.sent();notify(`Saved to ${activeShort}'s inbox`);
    } catch { notify("Delivery unconfirmed. Your draft is here."); }
    finally { pending(false);saving.current=false; }
  }
  return <section ref={header.ref} data-notes-conversation="" onWheel={(e) => e.stopPropagation()} style={{display:"flex",flexDirection:"column",flex: "1 1 auto", minHeight: 0, height: "100%", maxHeight: "100%", overflow:"hidden",background:"#0e1828",borderRadius:15,padding:10,gap:header.compact ? 4 : 8,fontFamily:CHAT_FONTS[font].family,fontWeight:CHAT_FONTS[font].weight,fontSize:13,lineHeight:1.42,color:"#e7f1ff",whiteSpace:"normal",minWidth:0}}>
    <style>{`
      ::highlight(${cascade}){color:transparent;text-shadow:none}
      [data-notes-conversation] button:not(.tactile){color:#9fe8ef;cursor:pointer;background:transparent;border:0;font:inherit}
      [data-notes-conversation] button:not(.tactile):hover{color:#fff;text-decoration:underline}
      [data-notes-conversation] button:not(.tactile):disabled{cursor:default;opacity:.55}
      [data-notes-conversation] :is(input,textarea){border-radius:15px;padding:7px 10px;min-width:0;font:inherit;background:#16273d;color:#f5f8ff;border:1px solid #364a62}
    `}</style>
    <header className="flex min-w-0 shrink-0 flex-wrap items-center gap-1">
      {header.compact ? (
        <select aria-label="Conversation destination" value={whoTo} className="min-w-0 flex-[1_1_9rem] rounded bg-panel text-fg"
          onChange={e=>{setRecipient("all");setWhoTo(e.target.value as typeof whoTo)}}>
          <option value="group">Group</option>
          <option value="neon">Neon</option>
          <option value="astra">{astraLabel}</option>
        </select>
      ) : <div className="flex flex-wrap gap-1">
      {([["group","💬 All Group Chat","#c9bdff"],["neon","⚡ NEON","#60a5fa"],["astra",`✦ ${astraLabel}`,"#34e3a2"]] as const).map(([k,lbl,col])=>(
        <Button key={k} size="xs" variant="outline" aria-pressed={whoTo===k} onClick={()=>{setRecipient("all");setWhoTo(k)}}
          className="rounded-full px-2 font-mono text-plain font-bold"
          style={{color:col,borderColor:col+(whoTo===k?"cc":"55"),background:col+(whoTo===k?"28":"0d")}}>
          {lbl}
        </Button>
      ))}
      </div>}
      {whoTo==="group" && (recipient!=="all" || (embedded && profiles.length>0)) && <select aria-label="Group recipient" className="min-w-0 max-w-full flex-[0_1_9rem] rounded-full border border-accent/40 bg-panel px-2 py-1 font-mono text-plain text-accent" value={recipient} onChange={e=>setRecipient(e.target.value)}>
        <option value="all">All</option>{recipient!=="all" && !profiles.some(p=>p.id===recipient) && <option value={recipient}>{recipientName(profiles,recipient)}</option>}{profiles.map(p=><option key={p.id} value={p.id}>{p.desktopTitle || p.name}</option>)}
      </select>}
      <AtJFilter count={forJ} on={onlyJ} onToggle={()=>{stick.current=true;setOnlyJ(!onlyJ)}}/>
      {header.toggle("options", search ? "Filtered" : "Options")}
      {whoTo==="group" && header.toggle("live", "Live")}
    </header>
    {header.options && <div className="flex max-h-[28%] min-h-0 shrink-0 flex-wrap items-center gap-1 overflow-y-auto [overflow-wrap:anywhere]">
      <FontPicker/><WordsKey height={22}/>{!embedded && <LaneSwitch/>}
      {opus.map(c=><span key={c.id} className="rounded-full border border-orange-400/40 bg-orange-400/10 px-2 py-1 font-mono text-plain text-orange-300">● {scrub(priv,c.model)}</span>)}
      <button type="button" data-preview-launch="" onClick={()=>requestRound("rounds")} style={{color:"#89dfc5",fontSize:11.5}}>Sandbox rounds</button>
      <button type="button" data-wounds-launch="" onClick={()=>requestRound("wounds")} style={{color:"#ffcf90",fontSize:11.5}}>Shoot mobs</button>
      <input type="search" aria-label="Search messages" placeholder="Search" value={search} onChange={e=>{stick.current=true;find(e.target.value)}} style={{width:86,marginLeft:"auto"}}/>
    </div>}
    {header.live && whoTo==="group" && <div className="max-h-[18%] min-h-0 shrink-0 overflow-y-auto overscroll-contain"><LiveDock profiles={profiles}/></div>}
    <div ref={pane} role="log" aria-label="Messages" onWheel={(e) => e.stopPropagation()} onScroll={e=>{const t=e.currentTarget;stick.current=t.scrollHeight-t.scrollTop-t.clientHeight<=1}} style={{flex: "1 1 0%", minHeight: 0, overflowY: "auto", touchAction: "pan-y",display:"flex",flexDirection:"column",gap:10,paddingRight:4,overscrollBehavior: "contain"}}>
      {all.length>limit&&<button type="button" onClick={()=>{const el=pane.current,old=el?.scrollHeight??0;more(limit+40);requestAnimationFrame(()=>{if(el)el.scrollTop+=el.scrollHeight-old})}}>Earlier messages</button>}
      {!shown.length&&(onlyJ||whoTo!=="group")&&<span>{onlyJ?"Nothing here says @J right now.":search?"No matches":"Messages will appear here."}</span>}
      {shown.map((group,index)=>{
        const first=group.rows[0]!, last=group.rows.at(-1)!;
        const articles=group.rows.map(r=>{
        const note=r.note, mine=!!note,parent=r.from&&rows.find(x=>x.id===r.from);
        return <article key={r.id} data-message-id={r.id} style={{alignSelf:mine?"flex-end":"flex-start",maxWidth:"91%",flexShrink:0,overflowWrap:"anywhere"}}>
          <small style={{display:"flex",alignItems:"center",gap:4,minWidth:0,whiteSpace:"nowrap",marginBottom:6,color:"#a8bbd4",fontSize:10,justifyContent:mine?"flex-end":"flex-start"}}>
            <b data-sender-name="" title={mine?undefined:scrub(priv,r.who)} className="min-w-0 truncate rounded-full bg-panel px-2 py-1 text-plain text-fg" style={{color:note?.color}}>{note && note.label+" · "}{scrub(priv,r.who)}</b>
            {r.meta && <span data-sender-meta="" title={scrub(priv,r.meta)} className="min-w-0 truncate" style={{fontSize:9,opacity:.85,flexShrink:20}}>{scrub(priv,r.meta)}</span>}
            <span data-sender-time="" className="min-w-0 truncate" title={clock(r.at)} style={{flexShrink:40}}>· {clock(r.at)}</span>
            <span className="min-w-0 truncate" title={scrub(priv,r.mark)} style={{flexShrink:80}}>· {scrub(priv,r.mark)}{r.sender && <SenderUsage id={r.sender}/>}</span>
          </small>
          <div style={{background:note?.background ?? r.accent,borderRadius:mine?"16px 16px 4px 16px":"16px 16px 16px 4px",padding:"10px 13px",whiteSpace:"pre-wrap",boxShadow:r.forJ?"0 0 0 1.5px "+AT_J_GOLD:undefined,border:r.neon?"1px solid var(--accent)":undefined}}>
            {parent&&<div style={{borderLeft:"2px solid #70e1d4",marginBottom:5,paddingLeft:7,color:"#cfe1ec",fontSize:11}}>{scrub(priv,parent.who+" · "+parent.text.slice(0,90))}</div>}
            {!mine && r.remote && <StatusLineBadges stats={r.remote.stats} text={r.remote.text}/>}
            {chipsOf(mine?r.text:r.raw).map((chip,i)=><InspoWikiCard key={i} modelId={priv?"":chip}><span className="mr-1 inline-block rounded-full bg-accent-soft px-2 text-plain">{scrub(priv,chip.slice(1,-1))}</span></InspoWikiCard>)}
            <MessageWords mine={mine}><span data-cascade="" style={{fontFamily:CHAT_FONTS[font].family,color:note?.color}}>{mine ? scrub(priv,r.text.replace(chipPattern,"").trim()) : <Mentions text={scrub(priv,r.text)}/>}</span></MessageWords>
            {!!r.origins.length && <div className="mt-1 whitespace-normal"><OriginChips findIdea={id=>findIdea(id).then(w=>scrub(priv,w))}
              origins={priv ? r.origins.map(o=>({...o,label:scrub(priv,o.label),quote:scrub(priv,o.quote)})) : r.origins}/></div>}
            {!mine && <FullReportDrawer text={scrub(priv,fullReportOf({fromId:r.sender??"",text:r.raw,fullReport:r.remote?.fullReport}) || (r.shortened?r.raw:""))} meta={r.full ? scrub(priv,reportMeta(r.full)) : ""}/>}
            {!priv && previews[r.id]?.map((url,i)=><img key={i} src={url} alt={"Picture "+(i+1)} className="inline-block size-14 rounded object-cover"/>)}
            {r.remote?.refs?.filter(ref=>mine||!isOriginRef(ref)).map((ref,i)=>{
              const src=pictureUrl(HELPER_ORIGIN+"/lanes/file",ref.id.replace(/^handovers\//,""));
              return ref.kind==="picture" && !priv ? <a key={i} href={src} target="_blank" rel="noreferrer" className="inline-block p-1">
                <img alt={ref.label} src={src} loading="lazy" className="size-14 rounded object-cover"/>
              </a> : <InspoWikiCard key={i} modelId={priv?"":ref.label+" "+ref.id}><span className="rounded-full bg-panel px-2">{scrub(priv,ref.label)}</span></InspoWikiCard>;
            })}
          </div>
          <button type="button" disabled={busy} onClick={()=>beginReply({id:r.remote?"gc:"+r.remote.id:r.id,root:r.root,who:r.who,text:r.text.slice(0,130)})} style={{fontSize:11}}>↩ Reply</button>
        </article>;
        });
        if(!first.note) return articles;
        const single=first===last;
        const summary=first.note.label+(single?" · "+scrub(priv,first.text):"–"+last.note?.label+" · "+group.rows.length+" notes · "+clock(group.at)+" · click to expand");
        return <NoteFold key={first.id+single} summary={summary} initial={single && index===shown.length-1 || !!search}>{articles}</NoteFold>;
      })}
      {whoTo==="group" && !onlyJ && <GroupQuestions search={search} onReply={beginReply} onFill={fillLine} filled={answering?.fill}/>}
    </div>
    {quote&&<div data-quoted-note="" className="max-h-[12%] overflow-y-auto" style={{borderLeft:"3px solid #7be7d3",paddingLeft:8,fontSize:11,overflowWrap:"anywhere"}}><button aria-label="Cancel reply" type="button" disabled={busy} onClick={()=>reply(null)} style={{float:"right"}}>✕</button><QuotedName quote={quote} said={rows.find(r=>(r.remote?"gc:"+r.remote.id:r.id)===quote.id)?.who}/>{" · "+scrub(priv,quote.text)}</div>}
    {context && <div className="flex min-h-0 shrink-0 overflow-x-auto whitespace-nowrap gap-1">{chipsOf(context).map(c=>
      <InspoWikiCard key={c} modelId={priv?"":c}><Button size="xs" variant="outline" aria-pressed={!removed.includes(c)}
        className={removed.includes(c)?"line-through opacity-60":"rounded-full"}
        onClick={()=>remove(removed.includes(c)?removed.filter(x=>x!==c):[...removed,c])}>
        {scrub(priv,c.slice(1,-1))} {removed.includes(c)?"+":"×"}
      </Button></InspoWikiCard>)}</div>}
    {pictures.row}
    <AnswerBar box={line.box} onUnfill={line.unfill} priv={priv} hide={t=>scrub(priv,t)}/>
    <form onSubmit={send} style={{display:"flex",alignItems:"center",gap:5}}>
      <NoteUpload pictures={pictures} busy={busy} />
      <textarea {...pictures.field} ref={field} aria-label={`Message ${activeShort}`} placeholder={answering?"Your answer…":quote?"Reply…":`Message ${activeShort}…`} rows={answering?boxRows(draft):1} value={draft} onChange={e=>{write(e.target.value);notify("")}} disabled={busy} onKeyDown={e=>{e.stopPropagation();if(e.key==="Enter"&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();e.currentTarget.form?.requestSubmit()}}} style={{flex:1,resize:"vertical",maxHeight:120,...(answering?LINE_BOX:null)}}/>
      <button type="submit" aria-label={answering?"Send this answer":`Send to ${activeShort}`} disabled={busy||pictures.reading||(!draft.trim()&&!pictures.count)} style={{background:"#75e5cb",borderRadius:"50%",width:34,height:34,fontSize:19,color:"#122739"}}>↑</button>
    </form>
    <small role="status" className="max-h-[12%] overflow-y-auto [overflow-wrap:anywhere]" style={{color:"#a8bbd4"}}>{notice||`${activeShort} reads & replies to notes live here.`}</small>
  </section>;
}
