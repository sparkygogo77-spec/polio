"use client";
/**
 * 👁️ WATCH (J, 22 Nov): one line on every chat's row that says what you are watching.
 *
 *   [mark] chat · Fable 5.2 medium · context now 164k (16%) · spent so far 8.3M · last step 5 s ago  ▸
 *
 *   · the kind of agent, in a word with its own drawn mark; hover or press the word for one line on what it means;
 *   · the model; the tokens, each number labelled for what it is;
 *   · how live it is: "last step N s ago" from the row's newest log line; a working row silent past two minutes says
 *     "quiet for N min" in a plain grey, not an alarm;
 *   · one press opens its newest steps (the row's log: one line per tool call) and what it is on now. Nothing opens
 *     by itself. Thinking is not in the chat's file, so none is shown or promised;
 *   · helpers (subagents) and background jobs are small rows under the chat that started them.
 *
 * 🪪 CARD (J's Builder marks, 24 Nov 2026): on a chat's card the line says less. No kind word or explainer ("redundant
 * info"), no "quiet for 2 h" (the card's age says it), the model once (here while the card is shut; the model chip
 * shows it open), no coordinator line over the first chat ("why is a coordinator in a coordinator"), and how many
 * times it was compacted once anything records that.
 *
 * Kind, model, context, last step and the newest steps come with the lanes feed, so they show with any Helper.
 * Tokens spent, helpers and background jobs need the Helper's GET /lanes/watch: with an older Helper the opened line
 * says they stay unseen until the Helper on the PC is updated.
 */
import * as React from "react";
import type { LaneChat } from "../lanes";
import { scrub } from "../privacy";
import { TypeMark } from "./marks";
import { useWatch, useWatching } from "./store";
import { TYPE_MEANS, TYPE_TINT, TYPE_WORD, compactionsOf, jobsOf, liveWords, logOf, modelWords, tokens, typeOf, type AgentType, type HelperRow, type JobRow } from "./watch";

const SOFT = "#c9d3e6";
const DIM = "#8e9bb3";
const LINES = 6;
const sep = <span aria-hidden style={{ opacity: 0.45 }}>·</span>;

function TypeWord({ type }: { type: AgentType }) {
  const [said, setSaid] = React.useState(false);
  return (
    <>
      <button type="button" data-watch-type-word={type} title={TYPE_MEANS[type]} aria-label={TYPE_MEANS[type]} aria-expanded={said} onClick={(e) => { e.stopPropagation(); setSaid((s) => !s); }}
        className="inline-flex shrink-0 items-center gap-1 font-bold" style={{ color: TYPE_TINT[type], cursor: "help" }}>
        <TypeMark type={type} />{TYPE_WORD[type]}
      </button>
      {said ? <span data-watch-means={type} className="basis-full" style={{ color: SOFT }}>{TYPE_MEANS[type]}</span> : null}
    </>
  );
}

function SubHelper({ h, now, priv }: { h: HelperRow; now: number; priv: boolean }) {
  const live = h.finished ? { words: "finished", quiet: false } : liveWords(h.at, now, true);
  return (
    <li data-watch-helper={h.id} data-finished={h.finished ? "1" : "0"} className="flex flex-wrap items-center gap-x-1.5">
      <TypeWord type="helper" />
      {h.what ? <><span data-watch-what="" className="min-w-0 truncate" style={{ color: SOFT, maxWidth: "16em" }} title={scrub(priv, h.what)}>{scrub(priv, h.what)}</span>{sep}</> : sep}
      {modelWords(h.model) ? <><span data-watch-model="">{modelWords(h.model)}</span>{sep}</> : null}
      <span data-watch-spent="" title="Every token of every request this helper has made so far (mostly reading), summed from its own file.">spent so far {tokens(h.tokens)}</span>{sep}
      <span data-watch-live="" data-quiet={live.quiet ? "1" : "0"}>{live.words}</span>
    </li>
  );
}

function SubJob({ j, now, priv }: { j: JobRow; now: number; priv: boolean }) {
  return (
    <li data-watch-job={j.port ?? ""} className="flex flex-wrap items-center gap-x-1.5">
      <TypeWord type="job" />
      {j.purpose ? <span data-watch-what="" className="min-w-0 truncate" style={{ color: SOFT, maxWidth: "22em" }} title={scrub(priv, j.purpose)}>{scrub(priv, j.purpose)}</span> : null}
      {j.port ? <>{sep}<span>port {j.port}</span></> : null}
      {j.created ? <>{sep}<span data-watch-live="">{liveWords(j.created, now, false).words.replace("last step", "started")}</span></> : null}
      {sep}<span title="A script or server: it does no thinking, so it spends no tokens.">no tokens</span>
    </li>
  );
}

/** 📡 FEEDLINE: which of the line's parts J's checklist turned off (all shown when not given). */
export interface WatchHide { model?: boolean; context?: boolean; compacted?: boolean; spent?: boolean }
function Row({ chat, now, priv, open: full = false, inline = false, hide = {}, steps = true, under = true }: { chat: LaneChat; now: number; priv: boolean; open?: boolean; inline?: boolean; hide?: WatchHide; steps?: boolean; under?: boolean }) {
  const [open, setOpen] = React.useState(false);
  const mine = useWatch((s) => s.read?.chats[chat.id] ?? null);
  const read = useWatch((s) => s.read);
  const old = useWatch((s) => s.old);
  const type = typeOf(chat);
  const working = chat.state === "work";
  /* The model shows with Private on too, as the row's own model chip does: it names nobody. Step words are scrubbed like every other sentence on the row. */
  const model = hide.model ? "" : modelWords(chat.model, chat.effort);
  const log = logOf(chat);
  const newest = log.slice(-LINES).reverse();
  const onNow = working ? [...log].reverse().find((l) => l.kind === "run") ?? log[log.length - 1] ?? null : null;
  const helpers = mine?.helpers ?? [];
  const jobs = jobsOf(read, chat);
  const spent = hide.spent ? null : mine?.spent ?? null;
  const squeezed = hide.compacted ? null : compactionsOf(chat, mine?.spent ?? null);
  const ctxOn = !hide.context && typeof chat.contextTokens === "number";
  /* One sep between the parts that show, none in front of the first. */
  const parts = [
    model && !full ? <span key="m" data-watch-model="">{model}</span> : null,
    ctxOn ? <span key="c" data-watch-context="" title="What it holds in its head at its last step. Not what it has spent.">context now {tokens(chat.contextTokens ?? 0)}{typeof chat.contextPct === "number" ? ` (${Math.round(chat.contextPct)}%)` : ""}</span> : null,
    squeezed !== null ? <span key="k" data-watch-compactions={squeezed} title="How many times its context was compacted (summed up and started again).">compacted {squeezed}×</span> : null,
    spent ? <span key="s" data-watch-spent="" title={`Every token of every request it has made (${spent.calls} requests), mostly re-reading its own context. It wrote ${tokens(spent.out)} of them.`}>spent so far {tokens(spent.total)}</span> : null,
  ].filter(Boolean) as React.ReactElement[];
  /* 💠 RIM (J, 24 Nov): a folded card is one line, so its watch words sit on the name's line, cut short with an
     ellipsis (the whole line on hover); the newest steps and the helpers under it open with the card. */
  if (inline) {
    const words = [model, ctxOn ? `context now ${tokens(chat.contextTokens ?? 0)}${typeof chat.contextPct === "number" ? ` (${Math.round(chat.contextPct)}%)` : ""}` : "", squeezed !== null ? `compacted ${squeezed}×` : "", spent ? `spent so far ${tokens(spent.total)}` : ""].filter(Boolean).join(" · ");
    if (!words) return null;
    return (
      <span data-watch={chat.id} data-watch-type={type} data-watch-inline="" title={words} className="min-w-0 flex-1 truncate" style={{ fontSize: 10.5, lineHeight: "16px", color: DIM, flexBasis: 40 }}>{words}</span>
    );
  }
  /* 🪟 PANEPOLISH3 (J, 30 Nov 02:44: "these three lines in the chat panel should be in the one pane where changing is,
     no need for duplicate lines"): where the pane's own news line already shows the steps (`steps` false), this line
     shows no "On now", no step list and no note about steps; it opens only for what the news line does not say. */
  /* 🗳 ROUNDTIDY (J, 9 Dec: "tnis little dropdown is usless"): in a chat pane (no steps here) the line has no ▾ of its
     own; what it opened (the whole spend, the Helper note) is the line's hover words now. */
  const more = !!spent || old;
  const press = steps;
  const hoverWords = !steps && more ? [spent ? `Spent so far ${tokens(spent.total)} over ${spent.calls} requests; it wrote ${tokens(spent.out)} of them.` : "", old ? "Tokens spent, helpers and background jobs stay unseen until the Helper on the PC is updated." : ""].filter(Boolean).join(" ") : undefined;
  return (
    <div data-watch={chat.id} data-watch-type={type} data-watch-open={open ? "1" : "0"} data-watch-steps={steps ? "1" : "0"} onClick={(e) => e.stopPropagation()}
      className="flex flex-col gap-0.5" style={{ fontSize: 10.5, lineHeight: 1.45, color: DIM }}>
      <div className="flex flex-wrap items-center gap-x-1.5" title={hoverWords}>
        {parts.map((p, k) => <React.Fragment key={k}>{k ? sep : null}{p}</React.Fragment>)}
        {press ? <button type="button" data-watch-press="" aria-expanded={open} aria-label={open ? (steps ? "Put its newest steps away" : "Put this away") : (steps ? "Show its newest steps" : "Show more on what it spent")} title={open ? (steps ? "Put its newest steps away" : "Put this away") : (steps ? "Show its newest steps and what it is on now" : "Show more on what it spent")} onClick={() => setOpen((o) => !o)}
          className="ml-auto inline-flex h-4 shrink-0 items-center rounded px-1" style={{ color: SOFT, background: "rgba(255,255,255,.1)" }}>{open ? "▾" : "▸"}</button> : null}
      </div>
      {open && press ? (
        <div data-watch-lines={steps ? newest.length : 0} className="flex flex-col gap-0.5 rounded" style={{ background: "rgba(0,0,0,.4)", padding: "4px 7px", color: SOFT }}>
          {steps && onNow ? <p data-watch-on-now="" className="m-0"><b>On now:</b> {scrub(priv, onNow.text)}</p> : null}
          {!steps ? null : newest.length ? (
            <ol className="m-0 flex list-none flex-col gap-0.5 p-0">
              {newest.map((l, k) => <li key={`${l.at}:${k}`} data-watch-line="" className="flex gap-2"><span className="shrink-0 tabular-nums" style={{ color: DIM }}>{liveWords(l.at, now, false).words.replace("last step ", "")}</span><span className="min-w-0" style={{ overflowWrap: "anywhere" }}>{scrub(priv, l.text)}</span></li>)}
            </ol>
          ) : <p data-watch-no-lines="" className="m-0">No steps written on its row yet.</p>}
          {spent ? <p data-watch-spent-long="" className="m-0" style={{ color: DIM }}>Spent so far {tokens(spent.total)} over {spent.calls} requests; it wrote {tokens(spent.out)} of them. The rest is reading, mostly its own context again.</p> : null}
          {steps ? <p data-watch-thinking="" className="m-0" style={{ color: DIM }}>These are its steps, one line per tool call. Its thinking is not saved in the chat&apos;s file, so it can&apos;t be shown.</p> : null}
          {old ? <p data-watch-old="" className="m-0" style={{ color: DIM }}>Tokens spent, helpers and background jobs stay unseen until the Helper on the PC is updated. Everything else on this line is live.</p> : null}
        </div>
      ) : null}
      {under && (helpers.length || jobs.length) ? (
        <ul data-watch-under={helpers.length + jobs.length} className="m-0 flex list-none flex-col gap-0.5 p-0" style={{ marginLeft: 10, paddingLeft: 7, borderLeft: "1px solid rgba(255,255,255,.2)" }}>
          {helpers.map((h) => <SubHelper key={h.id} h={h} now={now} priv={priv} />)}
          {jobs.map((j, k) => <SubJob key={`${j.port}:${k}`} j={j} now={now} priv={priv} />)}
        </ul>
      ) : null}
    </div>
  );
}

/** The chat card's watch line. `open`: the card is open, so its model chip names the model and this line does not. */
/** `steps` false: the pane's news line already shows its steps, so this line does not repeat them. */
/** `under` false (📡 FEEDLINE 3): its helpers and servers are lines in the card's one feed, not rows under this line. */
export function WatchLine({ chat, now, priv = false, open = false, inline = false, hide, steps = true, under = true }: { chat: LaneChat; now: number; priv?: boolean; open?: boolean; inline?: boolean; hide?: WatchHide; steps?: boolean; under?: boolean }) {
  useWatching();
  return <Row chat={chat} now={now} priv={priv} open={open} inline={inline} hide={hide} steps={steps} under={under} />;
}
