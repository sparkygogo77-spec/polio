"use client";
/** 📖 C129PAGE: one chat to read, as in its own app: newest at the bottom, older words loaded above without a jump. */
import * as React from "react";
import { usePartLook } from "../../panel/partLook";
import { ReportBody } from "../../coordpanel/FullReportDrawer";
import { HELPER_ORIGIN } from "../../context";
import { pollHelper, READ_WAIT_MS } from "../../since";
import { ago } from "../pages";
import { INK, SOFT, smallKey } from "../parts";
import { STATE_TONE, STATE_WORD, atBottom, childAgentLabel, groupReaderItems, joinNewest, joinOlder, keepPlace, modelWords, nameOf, neonWords, readItems, readTrouble, resumeWords, samePage, shutWords, starterColour, starterWords, statusOf, troubleWords, type AgentChat, type Item, type PanelName, type ReadPage, type ReaderBlock, type Trouble, tokenWords } from "./rules";
import { PostCard, useChatPosts } from "./ChatPosts";
import { placePosts } from "./posts";
import { ask } from "./store";

const PAGE_OF = 40, WORKING_MS = 2_500, RESTING_MS = 10_000, FILL_MOST = 5;
const urlOf = (id: string, before?: string | null) => `${HELPER_ORIGIN}/lanes/agent-chats/read?id=${encodeURIComponent(id)}&limit=${PAGE_OF}${before ? `&before=${encodeURIComponent(before)}` : ""}`;

type Got = { page: ReadPage } | { trouble: Trouble };
async function readPage(id: string, before: string | null, signal: AbortSignal): Promise<Got> {
  const { status, body, up, door } = await ask(urlOf(id, before), signal);
  const trouble = readTrouble(status, body, up, door);
  if (trouble) return { trouble };
  const b = body as { items: unknown; older?: unknown };
  return { page: { items: readItems(b.items), older: typeof b.older === "string" && b.older ? b.older : null } };
}

const time = (at: number) => (at ? new Date(at).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" }) : "");

const ToolStep = React.memo(function ToolStep({ it }: { it: Item }) {
  const trimmed = it.text.trim(), nl = trimmed.indexOf("\n");
  const head = nl >= 0 ? trimmed.slice(0, nl) : trimmed;
  const body = nl >= 0 ? trimmed.slice(nl + 1).trim() : trimmed;
  return (
    <details data-ac-tool-step="" data-failed={it.failed ? "1" : undefined}>
      <summary><b>{it.failed ? "✕ " : ""}{it.tool ?? "Tool"}</b>{head ? <span> {head}</span> : null}</summary>
      {body ? <pre>{body}</pre> : null}
    </details>
  );
});

const NestedAgents = React.memo(function NestedAgents({ agents, typed, onOpenChat, heading }: { agents: readonly AgentChat[]; typed: readonly PanelName[]; onOpenChat?: (id: string) => void; heading?: string }) {
  const working = agents.filter((a) => a.state === "working").length;
  const [open, setOpen] = React.useState(working > 0);
  const prevWorking = React.useRef(working);
  React.useEffect(() => {
    if (working > 0 && prevWorking.current === 0) setOpen(true);
    prevWorking.current = working;
  }, [working]);
  if (!agents.length) return null;
  const done = agents.filter((a) => a.state === "done").length;
  const failed = agents.filter((a) => a.state === "failed").length;
  const bits = [working ? `${working} working` : "", done ? `${done} done` : "", failed ? `${failed} failed` : ""].filter(Boolean).join(" · ");
  return (
    <details data-ac-nested-agents="" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>
        <span data-ac-caret="" aria-hidden="true">▸</span>
        <b>{heading ?? `${agents.length} ${agents.length === 1 ? "agent" : "agents"}`}</b>
        {bits ? <span>{bits}</span> : null}
      </summary>
      <div data-ac-nested-list="">
        {agents.map((a) => {
          const live = statusOf(a), full = nameOf(a, typed), label = childAgentLabel(a, typed);
          const dot = a.state === "working" ? "●" : a.state === "done" ? "✓" : a.state === "failed" ? "✕" : "■";
          const right = live?.time || STATE_WORD[a.state];
          return (
            <button key={a.id} type="button" data-ac-child-agent={a.id} data-state={a.state} onClick={() => onOpenChat?.(a.id)} title={`${full}${live?.words ? ` — ${live.words}` : ""}`}>
              <span data-ac-child-dot="" style={{ color: STATE_TONE[a.state] }}>{dot}</span>
              <span data-ac-child-name="">{label}</span>
              <span data-ac-child-status="">{live?.words ? `▸ ${live.words}` : modelWords(a.model, a.effort) || STATE_WORD[a.state]}</span>
              <span data-ac-child-time="" style={{ color: STATE_TONE[a.state] }}>{right}</span>
            </button>
          );
        })}
      </div>
    </details>
  );
});

const ToolGroup = React.memo(function ToolGroup({ block, typed, onOpenChat }: { block: Extract<ReaderBlock, { kind: "tools" }>; typed: readonly PanelName[]; onOpenChat?: (id: string) => void }) {
  const { items, label, time: elapsed, failed, active, agents } = block;
  const dotColor = failed ? "#ff6b6b" : active ? STATE_TONE.working : "#9fb3cc";
  const countText = items.length > 1 ? `${items.length} steps` : "";
  const failText = failed ? `${failed} failed` : "";
  const meta = [failText, countText, elapsed].filter(Boolean).join(" · ");
  return (
    <div data-ac-group-wrap="">
      <details data-cp-item="tool" data-ac-tool-group="" data-active={active ? "1" : undefined} data-failed={failed ? "1" : undefined}>
        <summary title={label}>
          <span data-ac-pill-dot="" style={{ color: dotColor }}>{failed ? "✕" : active ? "●" : "▸"}</span>
          <span data-ac-pill-label="">{label}</span>
          {meta ? <span data-ac-pill-meta="">{meta}</span> : null}
          <span data-ac-pill-chev="" aria-hidden="true">›</span>
        </summary>
        <div data-ac-tool-steps="">
          {items.map((it) => <ToolStep key={it.key} it={it} />)}
        </div>
      </details>
      <NestedAgents agents={agents} typed={typed} onOpenChat={onOpenChat} />
    </div>
  );
});

const Message = React.memo(function Message({ it, agent, asker }: { it: Item; agent: string; asker: string }) {
  /* A right-click on a reply opens the font wheel, as on every other reply in the panel, and they share one look. */
  const reply = it.who === "agent", look = usePartLook("responses");
  return (
    <article data-cp-item={it.who} data-failed={it.failed ? "1" : undefined}>
      <header><b data-ac-who={it.who}>{it.who === "prompt" ? asker : agent}</b> <time>{time(it.at)}</time></header>
      <div data-ac-words="" {...(reply ? { "data-part-look": "responses", style: look } : {})}><ReportBody text={it.text} /></div>
    </article>
  );
});

function CopyResume({ words, folder }: { words: string; folder: string }) {
  const [said, setSaid] = React.useState("");
  const press = async () => {
    try { await navigator.clipboard.writeText(words); setSaid(`Copied. Paste it in a terminal opened in ${folder || "the chat's folder"}.`); }
    catch { setSaid("Could not copy. Select the words and copy them yourself."); }
  };
  return <div className="flex min-w-0 flex-wrap items-center" style={{ gap: 6 }}>
    <button type="button" data-ac-resume={words} title={`${words}\nCopies this. Paste it in a terminal to carry the chat on.`} onClick={() => void press()} style={{ ...smallKey("#3dffae"), maxWidth: "100%", overflowWrap: "anywhere", userSelect: "text" }}>Copy resume line</button>
    <span role="status" style={{ fontSize: 12, color: SOFT }}>{said}</span>
  </div>;
}

export function ChatReader({ chat, name, now, shown, onBack, allChats = [], typed = [], onOpenChat, returnTo }: {
  chat: AgentChat; name: string; now: number; shown: boolean; onBack: () => void;
  allChats?: readonly AgentChat[]; typed?: readonly PanelName[]; onOpenChat?: (id: string) => void;
  returnTo?: { id: string; name: string } | null;
}) {
  const [page, setPage] = React.useState<ReadPage | null>(null);
  const [trouble, setTrouble] = React.useState<Trouble | null>(null);
  const [older, setOlder] = React.useState<"" | "busy" | "failed">("");
  const [below, setBelow] = React.useState(false);
  const held = React.useRef<ReadPage | null>(null), box = React.useRef<HTMLDivElement>(null), inner = React.useRef<HTMLDivElement>(null);
  const follow = React.useRef(true), place = React.useRef<{ top: number; whole: number } | null>(null), road = React.useRef<AbortController | null>(null);
  const stableKeys = React.useRef<Map<string, string>>(new Map());
  const { id, readable } = chat, working = chat.state === "working";

  const show = React.useCallback((next: ReadPage) => { if (samePage(held.current, next)) return; held.current = next; setPage(next); }, []);

  React.useEffect(() => { const c = new AbortController(); road.current = c; return () => c.abort(); }, []);
  React.useEffect(() => {
    if (!readable || !shown) return;
    return pollHelper(async (signal) => {
      const got = await readPage(id, null, signal);
      if (signal.aborted) return false;
      if ("trouble" in got) { setTrouble(got.trouble); return false; }
      let next = got.page, join = joinNewest(held.current, next);
      /* More came than one page holds: read back until it meets the words already here, so none is skipped. */
      for (let n = 0; join.gap && n < FILL_MOST; n++) {
        const more = await readPage(id, next.older, signal);
        if (signal.aborted || "trouble" in more) return false;
        next = joinOlder(next, more.page); join = joinNewest(held.current, next);
      }
      setTrouble(null);
      const last = held.current?.items.at(-1);
      if (last && !follow.current && join.page.items.at(-1)?.key !== last.key) setBelow(true);
      show(join.page);
      return true;
    }, { every: working ? WORKING_MS : RESTING_MS });
  }, [id, readable, working, shown, show]);

  const loadOlder = async () => {
    const from = held.current?.older, stop = road.current;
    if (!from || older === "busy" || !stop) return;
    setOlder("busy");
    const got = await readPage(id, from, AbortSignal.any([stop.signal, AbortSignal.timeout(READ_WAIT_MS)]));
    if (stop.signal.aborted) return;
    if ("trouble" in got || !held.current) { setOlder("failed"); return; }
    setOlder("");
    /* The newest page may have replaced everything meanwhile: this older page then belongs to nothing here. */
    if (held.current.older !== from) return;
    const el = box.current;
    if (el) place.current = { top: el.scrollTop, whole: el.scrollHeight };
    follow.current = false;
    show(joinOlder(held.current, got.page));
  };

  const toEnd = React.useCallback(() => { const el = box.current; if (el) el.scrollTop = el.scrollHeight; follow.current = true; setBelow(false); }, []);
  React.useLayoutEffect(() => {
    const el = box.current;
    if (!el || !page) return;
    if (place.current) { el.scrollTop = keepPlace(place.current, el.scrollHeight); place.current = null; follow.current = atBottom(el.scrollTop, el.clientHeight, el.scrollHeight); }
    else if (follow.current) toEnd();
  }, [page, toEnd]);
  /* The panel dragged wider, or the words made bigger: at the bottom stays at the bottom. */
  React.useEffect(() => {
    if (!box.current || !inner.current) return;
    const see = new ResizeObserver(() => { if (follow.current && box.current?.clientHeight) box.current.scrollTop = box.current.scrollHeight; });
    see.observe(box.current); see.observe(inner.current);
    return () => see.disconnect();
  }, []);

  const resume = resumeWords(chat), agent = modelWords(chat.model, null) || "The chat";
  const grouped = React.useMemo(() => groupReaderItems(page?.items ?? [], chat, allChats, stableKeys.current), [page?.items, chat, allChats]);
  const { posts, sent } = useChatPosts(chat, shown), sentWas = React.useRef(sent);
  /* A message just sent from the terminal line is shown, wherever he had scrolled to. */
  React.useEffect(() => { if (sentWas.current !== sent) { sentWas.current = sent; toEnd(); } }, [sent, toEnd]);
  const placed = React.useMemo(() => placePosts(posts, grouped.blocks.map((b) => (b.kind === "tools" ? b.items[0]?.at : b.item.at) ?? 0), !!page?.older), [posts, grouped, page?.older]);
  const none = !readable ? shutWords(chat)
    : trouble && !page ? (trouble.k === "says" ? `This chat can't be read. ${trouble.words}` : troubleWords(trouble))
      : !page ? "Opening the chat…" : !page.items.length ? "Nothing has been said in this chat yet." : "";
  return (
    <section data-ac-reader={chat.id} aria-label={name}>
      <div data-ac-head="">
        <div className="flex min-w-0 items-start" style={{ gap: 8 }}>
          <button type="button" data-ac-back="" onClick={onBack} style={smallKey("#a78bfa")}>◂ Back</button>
          {returnTo && onOpenChat ? <button type="button" data-ac-parent="" onClick={() => onOpenChat(returnTo.id)} style={{ ...smallKey("#3dffae"), flex: "none", maxWidth: "46%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>◂ {returnTo.name}</button> : null}
          <h3 className="m-0 min-w-0 flex-1" style={{ fontSize: 16, lineHeight: 1.3, fontWeight: 800, color: "#fff", overflowWrap: "anywhere" }}>{name}</h3>
        </div>
        <div className="flex min-w-0 flex-wrap items-center" style={{ columnGap: 10, rowGap: 3 }}><Facts chat={chat} now={now} />{resume ? <CopyResume words={resume} folder={chat.folder} /> : null}</div>
        {chat.startedBy === "neon" ? <p data-ac-neon="" className="m-0" style={{ fontSize: 13, lineHeight: 1.4, color: SOFT }}>{neonWords(chat)}.</p> : null}
      </div>
      <div ref={box} data-ac-scroll="" tabIndex={0} role="log" aria-live="off" aria-label="The chat"
        onScroll={(e) => { const el = e.currentTarget; if (!el.clientHeight) return; follow.current = atBottom(el.scrollTop, el.clientHeight, el.scrollHeight); if (follow.current) setBelow(false); }}>
        {/* Opening a step or a folded prompt makes the page longer: the place he pressed stays, it does not jump to the end. */}
        <div ref={inner} data-ac-inner="" onClickCapture={(e) => { const t = e.target as Element; if (t.closest("summary") || (t.closest('[data-cp-item="prompt"]') && t.closest('[data-cp-prompts="fold"]'))) follow.current = false; }}>
          {page?.older ? <button type="button" data-ac-older="" disabled={older === "busy"} onClick={() => void loadOlder()} style={{ ...smallKey("#a78bfa"), alignSelf: "center" }}>{older === "busy" ? "Loading…" : older === "failed" ? "Older words did not load. Try again" : "Older"}</button> : null}
          {none ? <p data-ac-none="" className="m-0" style={{ fontSize: 14, lineHeight: 1.5, color: SOFT }}>{none}</p> : null}
          {grouped.blocks.map((b, k) => (
            <React.Fragment key={b.key}>
              {placed.before[k]?.map((p) => <PostCard key={p.id} post={p} />)}
              {b.kind === "tools"
                ? <ToolGroup block={b} typed={typed} onOpenChat={onOpenChat} />
                : <Message it={b.item} agent={agent} asker={chat.startedBy === "neon" ? "Neon asked" : "Asked"} />}
            </React.Fragment>
          ))}
          <NestedAgents agents={grouped.trailingAgents} typed={typed} onOpenChat={onOpenChat} heading={grouped.trailingHeading} />
          {placed.after.map((p) => <PostCard key={p.id} post={p} />)}
        </div>
      </div>
      {below || (trouble && page) ? <div data-ac-foot="" className="flex flex-wrap items-center" style={{ gap: 8, color: INK, fontSize: 12.5 }}>
        {below ? <button type="button" data-ac-new="" onClick={toEnd} style={smallKey("#35c8ff", true)}>New words below ↓</button> : null}
        {trouble && page ? <span style={{ color: "#ffc83d" }}>{troubleWords(trouble)}</span> : null}
      </div> : null}
    </section>
  );
}

/** Who started it, model, state and how long ago, on one wrapping line. */
export function Facts({ chat, now }: { chat: AgentChat; now: number }) {
  const model = modelWords(chat.model, chat.effort), when = ago(chat.at, now);
  return <span data-ac-facts="" className="flex min-w-0 flex-wrap items-center" style={{ columnGap: 10, rowGap: 2, fontSize: 12.5, lineHeight: "17px", color: SOFT }}>
    <b data-ac-fact="who" style={{ color: starterColour(chat) }}>{starterWords(chat)}</b>
    {model ? <span data-ac-fact="model" style={{ overflowWrap: "anywhere" }}>{model}</span> : null}
    <span data-ac-fact={chat.state} style={{ color: STATE_TONE[chat.state], fontWeight: 700 }}>{STATE_WORD[chat.state]}</span>
    {when ? <span data-ac-fact="when" title={time(chat.at)}>{when === "now" ? "just now" : `${when} ago`}</span> : null}
    {chat.contextTokens ? <span data-ac-fact="tokens" className="tabular-nums" title={`${chat.contextTokens.toLocaleString("en-US")} tokens in this chat now`} style={{ color: "#9fe3ff" }}>{tokenWords(chat.contextTokens)} tokens</span> : null}
  </span>;
}
