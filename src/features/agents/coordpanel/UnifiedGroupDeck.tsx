"use client";
/**
 * Decked-Out Unified C-Panel Group Chat Deck (C123).
 *
 * Embeds messages, live/warm chat panes, all active coordinators, tasks, sub-documents,
 * code diffs, status indicator boxes, and real per-(model × effort) token & relative $ costs
 * into ONE collapsible, stacked view.
 *
 * - "Now" stands above the list and never scrolls: what waits on J, then what runs.
 * - Coordinators are the groups. Each holds its active waves, its loose messages, and one
 *   folded "Completed (N)" row for the waves and lanes that are finished.
 * - Swarms, waves, threads, and coordinator turns automatically stack & collapse together
 *   with combined status boxes, token/cost rollups, diff counts, and model×effort pills.
 * - Expanding a stack (or clicking "Expand all") reveals every individual pane/message
 *   with inline Code diffs, sub-Documents, Task checklists, and per-item token/cost tags.
 */
import * as React from "react";
import {
  EFFORT_INFO,
  FEED_BOTTOM_PAD,
  MODEL_INFO,
  atBottom,
  bubbleColorFor,
  diffLines,
  isOriginRef,
  mentionsJ,
  plainTitle,
  splitMentions,
  type ChatMessage,
  type ChatProfile,
  type ChatRef,
  type ColorMap,
  type Effort,
  type ModelKey,
  type Origin,
} from "./groupChatModel";
import {
  fmtCompactTokens,
  fmtRelWeight,
  fmtUsd,
  summarizeTokenCosts,
  type TokenCostInput,
} from "./tokenCostModel";
import {
  buildUnifiedStacks,
  filterCoordinatorGroup,
  groupStacksByCoordinator,
  stackIsActive,
  stackWaitsOnJ,
  type CoordinatorGroup,
  type ItemStatus,
  type SenderLook,
  type StackKind,
  type UnifiedItem,
  type UnifiedPaneInput,
  type UnifiedStack,
} from "./swarmStackModel";
import { withSingleEmoji } from "../desktopTitle";
import { openDoc } from "./files/DocOver";
import { FullReportDrawer } from "./FullReportDrawer";
import { PLAIN, TermWords, type Mark } from "@/features/terms/TermText";

/** A row that never wraps: it scrolls sideways, so the stacks under it keep the height. */
const ONE_ROW: React.CSSProperties = { display: "flex", flexWrap: "nowrap", alignItems: "center", minWidth: 0, overflowX: "auto", overflowY: "hidden", scrollbarWidth: "thin", whiteSpace: "nowrap" };
const countWords = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

/** J's words behind a note's id; empty when there is no such note. */
export type FindIdea = (id: string) => Promise<string>;

const MONO = "ui-monospace, Menlo, Consolas, monospace";

const STATUS_STYLE: Record<ItemStatus, { label: string; dot: string; bg: string; border: string }> = {
  running: { label: "Running", dot: "#34e3a2", bg: "rgba(52,227,162,.14)", border: "rgba(52,227,162,.45)" },
  live: { label: "Live", dot: "#60a5fa", bg: "rgba(96,165,250,.14)", border: "rgba(96,165,250,.4)" },
  review: { label: "Review", dot: "#fbbf24", bg: "rgba(251,191,36,.14)", border: "rgba(251,191,36,.45)" },
  blocked: { label: "Blocked", dot: "#ff6b6b", bg: "rgba(255,107,107,.16)", border: "rgba(255,107,107,.5)" },
  warm: { label: "Warm", dot: "#c084fc", bg: "rgba(192,132,252,.14)", border: "rgba(192,132,252,.4)" },
  idle: { label: "Idle", dot: "#94a3b8", bg: "rgba(148,163,184,.12)", border: "rgba(148,163,184,.3)" },
};

const STACK_ICON: Record<StackKind, string> = {
  swarm: "🐝",
  wave: "🌊",
  turn: "⚡",
  thread: "💬",
  single: "•",
};

/** 🔔 J, 23 Dec 2026: "let the chats @ me as coordinator as @J". One gold, for the pill, the card's ring and the filter. */
export const AT_J_GOLD = "#fbbf24";
const AT_J_PILL: React.CSSProperties = { display: "inline-block", padding: "0 5px", borderRadius: 999, background: AT_J_GOLD, color: "#1c1300", fontWeight: 900, fontSize: "0.92em", lineHeight: 1.35, whiteSpace: "nowrap" };
export const atJRing = (on: boolean): React.CSSProperties => (on ? { boxShadow: `0 0 0 1.5px ${AT_J_GOLD}` } : {});

/** A card's words with every @J as a gold pill. */
export const mentionWords = (text: string, mark: Mark) => splitMentions(text).map((p, i) => (p.mention ? <mark key={i} data-at-j="" style={AT_J_PILL}>@J</mark> : <React.Fragment key={i}>{mark(p.text)}</React.Fragment>));
export function MentionText({ text }: { text: string }) {
  return <>{mentionWords(text, PLAIN)}</>;
}
/** The same, with the software words that are new to J marked (📖 TERMTABS). */
export function TaughtText({ text }: { text: string }) {
  return <TermWords text={text}>{(mark) => mentionWords(text, mark)}</TermWords>;
}
export function AtJBadge({ count }: { count?: number }) {
  return <span data-at-j-badge="" title={count && count > 1 ? `${count} messages here are for you` : "This one is for you"} style={{ ...AT_J_PILL, fontSize: 9.5 }}>@J{count && count > 1 ? ` ×${count}` : ""}</span>;
}
export function AtJFilter({ count, on, onToggle }: { count: number; on: boolean; onToggle: () => void }) {
  return (
    <button type="button" data-at-j-filter="" aria-pressed={on} onClick={onToggle} title={on ? "Show every message again" : "Show only the messages that say @J"}
      style={{ flex: "none", padding: "2px 8px", borderRadius: 999, fontSize: 10.5, fontWeight: 900, cursor: "pointer", border: `1px solid ${AT_J_GOLD}${on || count ? "" : "66"}`, background: on ? AT_J_GOLD : AT_J_GOLD + "1a", color: on ? "#1c1300" : AT_J_GOLD, opacity: count || on ? 1 : 0.65 }}>
      @J · {count}
    </button>
  );
}

/** What J asked for that a card answers. His own words open under the chip; a link with none opens its page, or is looked up. */
export function OriginChips({ origins, onOpenRef, findIdea }: { origins: readonly Origin[]; onOpenRef?: (ref: ChatRef) => void; findIdea?: FindIdea }) {
  const [open, setOpen] = React.useState<number | null>(null);
  const [found, setFound] = React.useState<Record<string, string>>({});
  const [failed, setFailed] = React.useState(false);
  if (!origins.length) return null;
  const shown = open == null ? null : origins[open];
  const words = shown ? shown.quote || found[shown.id] : "";
  const press = (o: Origin, i: number) => {
    if (!o.quote && o.ref && onOpenRef) return onOpenRef(o.ref);
    setOpen(open === i ? null : i);
    if (o.quote || found[o.id] || open === i) return;
    const none = "Your words did not come with this link" + (o.id ? ` (${o.id}).` : ".");
    if (!findIdea || !o.id) return setFound((f) => ({ ...f, [o.id]: none }));
    setFailed(false);
    void findIdea(o.id).then((w) => setFound((f) => ({ ...f, [o.id]: w || none })), () => setFailed(true));
  };
  return (
    <div data-origins="" style={{ display: "flex", flexWrap: "wrap", gap: 4, minWidth: 0 }}>
      {origins.map((o, i) => {
        const opens = !o.quote && !!o.ref && !!onOpenRef;
        return (
          <button key={i} type="button" data-origin={o.id || o.kind} aria-expanded={opens ? undefined : open === i} onClick={() => press(o, i)} title={opens ? "Open what you asked for" : "Read what you asked for"}
            style={{ maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", padding: "1px 7px", borderRadius: 999, fontSize: 10, fontWeight: 700, cursor: "pointer", border: "1px solid rgba(122,233,194,.4)", background: open === i ? "rgba(122,233,194,.2)" : "rgba(122,233,194,.08)", color: "#7ae9c2" }}>
            💡 Origin: {o.label}{opens ? " ↗" : open === i ? " ▴" : " ▾"}
          </button>
        );
      })}
      {shown ? (
        <blockquote data-origin-quote="" style={{ flex: "1 0 100%", minWidth: 0, margin: 0, padding: "4px 8px", maxHeight: 160, overflowY: "auto", borderLeft: "2px solid #7ae9c2", borderRadius: 6, background: "rgba(0,0,0,.3)", color: "#dbe4f5", fontSize: 11, lineHeight: 1.4, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
          {words || (failed ? "Could not reach the Helper (the background app on your PC). Close this and press again to retry." : "Looking for your words…")}
          {shown.ref && onOpenRef ? <button type="button" data-origin-open="" onClick={() => onOpenRef(shown.ref!)} style={{ marginLeft: 6, padding: 0, background: "none", border: 0, color: "#7dd3fc", cursor: "pointer", fontSize: 10, fontWeight: 700 }}>Open ↗</button> : null}
        </blockquote>
      ) : null}
    </div>
  );
}

/** "Thread · OPUS_B18_X": the lane's words after the kind. */
const plainStackTitle = (title: string) => (title.startsWith("Thread · ") ? "Thread · " + plainTitle(title.slice(9)) : plainTitle(title));

function StatusBox({ status, count }: { status: ItemStatus; count?: number }) {
  const s = STATUS_STYLE[status];
  return (
    <span
      data-status-box={status}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 4,
        padding: "1px 6px",
        borderRadius: 999,
        fontSize: 10,
        fontWeight: 800,
        color: s.dot,
        background: s.bg,
        border: `1px solid ${s.border}`,
        whiteSpace: "nowrap",
      }}
    >
      <span aria-hidden style={{ fontSize: 8 }}>●</span>
      {count != null ? `${count} ${s.label}` : s.label}
    </span>
  );
}

function EffortPill({ effort }: { effort: Effort }) {
  const e = EFFORT_INFO[effort];
  return (
    <span
      data-effort-pill={effort}
      title={e.words}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 2,
        padding: "0 5px",
        borderRadius: 999,
        fontSize: 9.5,
        fontWeight: 800,
        textTransform: "uppercase",
        color: e.color,
        border: `1px solid ${e.color}66`,
        background: "#090f1d",
        whiteSpace: "nowrap",
      }}
    >
      {"▮".repeat(e.bars)} {e.label}
    </span>
  );
}

export function TokenCostStrip({
  sessions,
  colors,
  selectedModel,
  onSelectModel,
}: {
  sessions: readonly TokenCostInput[];
  colors: ColorMap;
  selectedModel: ModelKey | "all";
  onSelectModel: (k: ModelKey | "all") => void;
}) {
  const [showTable, setShowTable] = React.useState(false);
  const ledger = React.useMemo(() => summarizeTokenCosts(sessions), [sessions]);

  if (!ledger.buckets.length) return null;

  return (
    <div
      data-token-cost-ledger=""
      style={{
        display: "flex",
        flexDirection: "column",
        flexShrink: 0,
        minWidth: 0,
        gap: 4,
        padding: "4px 8px",
        borderRadius: 10,
        background: "rgba(15,23,42,.88)",
        border: "1px solid rgba(96,165,250,.28)",
        fontSize: 10.5,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0, whiteSpace: "nowrap" }}>
        <b title="Tokens & relative cost" style={{ color: "#e2e8f0" }}>💰 Tokens</b>
        <button
          type="button"
          data-cost-table-toggle=""
          aria-expanded={showTable}
          onClick={() => setShowTable((v) => !v)}
          style={{
            marginLeft: "auto",
            flex: "none",
            padding: "1px 7px",
            borderRadius: 6,
            border: "1px solid rgba(148,163,184,.32)",
            background: showTable ? "rgba(96,165,250,.2)" : "transparent",
            color: "#cbd5e1",
            fontSize: 10,
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          {showTable ? "Hide costs ▴" : "Costs ▾"}
        </button>
      </div>

      {/* Compact per-(model × effort) token + relative cost pills */}
      <div data-cost-pills="" style={{ ...ONE_ROW, gap: 4 }}>
        {ledger.buckets.slice(0, 10).map((b) => {
          const col = bubbleColorFor(b.modelKey, colors);
          const on = selectedModel === b.modelKey;
          return (
            <button
              key={b.key}
              type="button"
              data-cost-bucket={b.key}
              aria-pressed={on}
              onClick={() => onSelectModel(on ? "all" : b.modelKey)}
              title={`${b.modelName} (${b.effort}): ${b.tokens.toLocaleString()} tok · ${fmtUsd(b.usd)} (${b.measuredRuns}/${b.runs} measured) · ${fmtRelWeight(b.relativeWeight)} vs Neon High`}
              style={{
                display: "inline-flex",
                flex: "none",
                alignItems: "center",
                gap: 4,
                padding: "2px 7px",
                borderRadius: 999,
                border: `1px solid ${col}${on ? "" : "66"}`,
                background: on ? col + "2c" : col + "12",
                color: "#eef2ff",
                fontSize: 10,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              <span style={{ color: col }}>{b.icon} {b.modelName}</span>
              <span style={{ opacity: 0.75, textTransform: "uppercase", fontSize: 9 }}>{b.effort}</span>
              <span className="tabular-nums" style={{ color: "#bae6fd" }}>{fmtCompactTokens(b.tokens)}</span>
              <span className="tabular-nums" style={{ color: "#86efac" }}>{fmtUsd(b.usd)}</span>
              <span className="tabular-nums" style={{ color: "#fcd34d", fontSize: 9.5 }}>{fmtRelWeight(b.relativeWeight)}</span>
              {b.active > 0 ? <span style={{ color: "#34e3a2" }}>●{b.active}</span> : null}
            </button>
          );
        })}
      </div>

      {showTable && (
        <div data-cost-table="" style={{ overflow: "auto", maxHeight: 150, marginTop: 2 }}>
          <div data-cost-total="" className="tabular-nums" style={{ padding: "2px 0", fontWeight: 800, color: "#93c5fd" }}>
            All runs together: {fmtCompactTokens(ledger.totalTokens)} tok · <span style={{ color: "#34e3a2" }}>{fmtUsd(ledger.totalUsd)} est</span>
            <span title="1× is what Neon High costs per token" style={{ color: "#94a3b8", fontWeight: 400 }}> · {ledger.activeRuns} live / {ledger.totalRuns} runs · baseline 1× = Neon High</span>
          </div>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 10, fontFamily: MONO }}>
            <thead>
              <tr style={{ color: "#94a3b8", borderBottom: "1px solid rgba(148,163,184,.25)", textAlign: "left" }}>
                <th style={{ padding: "3px 4px" }}>Model · Effort</th>
                <th style={{ padding: "3px 4px", textAlign: "right" }}>Runs</th>
                <th style={{ padding: "3px 4px", textAlign: "right" }}>Tokens</th>
                <th style={{ padding: "3px 4px", textAlign: "right" }}>Est. $</th>
                <th style={{ padding: "3px 4px", textAlign: "right" }}>$/Run</th>
                <th style={{ padding: "3px 4px", textAlign: "right" }}>Rel ×</th>
                <th style={{ padding: "3px 4px", textAlign: "right" }}>Spend %</th>
              </tr>
            </thead>
            <tbody>
              {ledger.buckets.map((b) => (
                <tr key={b.key} style={{ borderBottom: "1px solid rgba(148,163,184,.12)" }}>
                  <td style={{ padding: "3px 4px", color: bubbleColorFor(b.modelKey, colors), fontWeight: 700 }}>
                    {b.icon} {b.modelName} · {b.effort}
                  </td>
                  <td style={{ padding: "3px 4px", textAlign: "right" }}>
                    {b.runs}{b.active ? ` (${b.active}●)` : ""}
                  </td>
                  <td style={{ padding: "3px 4px", textAlign: "right", color: "#bae6fd" }}>{fmtCompactTokens(b.tokens)}</td>
                  <td style={{ padding: "3px 4px", textAlign: "right", color: "#86efac" }}>{fmtUsd(b.usd)}</td>
                  <td style={{ padding: "3px 4px", textAlign: "right", color: "#cbd5e1" }}>{fmtUsd(b.usdPerRun)}</td>
                  <td style={{ padding: "3px 4px", textAlign: "right", color: "#fcd34d" }}>{fmtRelWeight(b.relativeWeight)}</td>
                  <td style={{ padding: "3px 4px", textAlign: "right", color: "#94a3b8" }}>{b.shareCostPct}%</td>
                </tr>
              ))}
            </tbody>
          </table>
          {ledger.heliumVsOpusHighRatio > 0 && (
            <div style={{ marginTop: 4, color: "#94a3b8", fontSize: 9.5 }}>
              Relative scale: 1.0× = Neon High. Helium Low is ~{ledger.heliumVsOpusHighRatio}× cheaper per effort-weighted token than Opus High.
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function UnifiedItemCard({
  item,
  colors,
  onReply,
  onOpenRef,
  findIdea,
}: {
  item: UnifiedItem;
  colors: ColorMap;
  onReply?: (m: ChatMessage) => void;
  onOpenRef?: (ref: { kind: string; id: string; label: string }) => void;
  findIdea?: FindIdea;
}) {
  const [subTab, setSubTab] = React.useState<"code" | "doc" | "tasks" | null>(null);
  const col = bubbleColorFor(item.modelKey, colors);
  const time = item.atMs ? new Date(item.atMs).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "";

  return (
    <article
      data-unified-item={item.id}
      data-item-source={item.source}
      data-for-j={item.mentionsJ ? "" : undefined}
      style={{
        ...atJRing(item.mentionsJ),
        padding: "7px 9px",
        borderRadius: 10,
        background: col + "12",
        border: `1px solid ${col}4a`,
        borderLeft: `3px solid ${col}`,
        flexShrink: 0,
        display: "flex",
        flexDirection: "column",
        gap: 4,
      }}
    >
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 5, fontSize: 10.5, minWidth: 0 }}>
        <b title={item.speaker} style={{ color: col, maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {plainTitle(withSingleEmoji(MODEL_INFO[item.modelKey].icon, item.speaker))}
        </b>
        {item.coordinator && item.coordinator !== "Group" && item.coordinator !== item.speaker && (
          <span style={{ padding: "0 5px", borderRadius: 5, background: "rgba(255,255,255,.08)", color: "#cbd5e1", fontSize: 9.5, fontWeight: 700 }}>
            {plainTitle(item.coordinator)}
          </span>
        )}
        {item.mentionsJ && <AtJBadge />}
        <StatusBox status={item.status} />
        <EffortPill effort={item.effort} />
        {item.tokens > 0 && (
          <span className="tabular-nums" style={{ color: "#bae6fd", fontSize: 10, fontWeight: 700 }}>
            {fmtCompactTokens(item.tokens)} tok
          </span>
        )}
        {item.costUsd > 0 && (
          <span
            className="tabular-nums"
            title={`${item.costMeasured ? "Measured" : "Estimated"} cost · ${fmtRelWeight(item.relativeWeight)} vs Neon High`}
            style={{ color: "#86efac", fontSize: 10, fontWeight: 700 }}
          >
            {item.costMeasured ? "" : "~"}{fmtUsd(item.costUsd)} ({fmtRelWeight(item.relativeWeight)})
          </span>
        )}
        {item.contextPct != null && (
          <span className="tabular-nums" style={{ color: "#cbd5e1", fontSize: 9.5 }}>{item.contextPct}% ctx</span>
        )}
        {time && <span style={{ marginLeft: "auto", color: "#94a3b8", fontSize: 9.5 }}>{time}</span>}
      </div>

      <div style={{ fontSize: 11.5, color: "#eef2ff", lineHeight: 1.4, overflowWrap: "anywhere" }}>
        <TaughtText text={item.summary} />
      </div>
      <OriginChips origins={item.origins} onOpenRef={onOpenRef} findIdea={findIdea} />
      <FullReportDrawer text={item.fullReport} meta={item.reportMeta} />

      {/* Inline metadata / sub-doc / diff / task toggles */}
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 5, fontSize: 10 }}>
        {(item.added > 0 || item.removed > 0 || item.files > 0) && (
          <span className="tabular-nums" style={{ color: "#94a3b8" }}>
            {item.added > 0 && <b style={{ color: "#4ee08a" }}>+{item.added} </b>}
            {item.removed > 0 && <b style={{ color: "#ff6b6b" }}>−{item.removed} </b>}
            {item.files > 0 && <span>· {item.files}f</span>}
          </span>
        )}
        {item.code.length > 0 && (
          <button
            type="button"
            onClick={() => setSubTab(subTab === "code" ? null : "code")}
            style={{ padding: "1px 6px", borderRadius: 6, border: `1px solid ${subTab === "code" ? col : "rgba(255,255,255,.16)"}`, background: subTab === "code" ? col + "22" : "transparent", color: "#cbd5e1", cursor: "pointer", fontSize: 10 }}
          >
            ⟨/⟩ Code · {item.code.length}
          </button>
        )}
        {item.docs.length > 0 && (
          <button
            type="button"
            onClick={() => setSubTab(subTab === "doc" ? null : "doc")}
            style={{ padding: "1px 6px", borderRadius: 6, border: `1px solid ${subTab === "doc" ? col : "rgba(255,255,255,.16)"}`, background: subTab === "doc" ? col + "22" : "transparent", color: "#cbd5e1", cursor: "pointer", fontSize: 10 }}
          >
            📄 Docs · {item.docs.length}
          </button>
        )}
        {item.tasks.length > 0 && (
          <button
            type="button"
            onClick={() => setSubTab(subTab === "tasks" ? null : "tasks")}
            style={{ padding: "1px 6px", borderRadius: 6, border: `1px solid ${subTab === "tasks" ? col : "rgba(255,255,255,.16)"}`, background: subTab === "tasks" ? col + "22" : "transparent", color: "#cbd5e1", cursor: "pointer", fontSize: 10 }}
          >
            ☑ Tasks · {item.tasks.filter((t) => t.state === "completed").length}/{item.tasks.length}
          </button>
        )}
        {item.refs.filter((r) => !isOriginRef(r)).map((r, i) => (
          <button
            key={i}
            type="button"
            onClick={() => onOpenRef?.(r)}
            style={{ padding: "1px 6px", borderRadius: 6, border: "1px solid rgba(142,197,255,.35)", background: "rgba(0,0,0,.3)", color: "#8ec5ff", cursor: "pointer", fontSize: 10 }}
          >
            {r.kind}: {r.label}
          </button>
        ))}
        {item.originalMessage && onReply && (
          <button
            type="button"
            onClick={() => onReply(item.originalMessage!)}
            style={{ marginLeft: "auto", background: "none", border: 0, color: "#94a3b8", cursor: "pointer", fontSize: 10 }}
          >
            ↩ Reply
          </button>
        )}
      </div>

      {subTab === "code" && (
        <div style={{ display: "grid", gap: 4, marginTop: 2 }}>
          {item.code.map((c) => (
            <div key={c.file} style={{ padding: "4px 6px", borderRadius: 6, background: "rgba(0,0,0,.38)", fontFamily: MONO, fontSize: 10 }}>
              <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                <span style={{ color: "#e2e8f0", overflowWrap: "anywhere" }}>{c.file}</span>
                {c.added ? <span style={{ color: "#4ee08a" }}>+{c.added}</span> : null}
                {c.removed ? <span style={{ color: "#ff6b6b" }}>−{c.removed}</span> : null}
                <button
                  type="button"
                  onClick={() => {
                    const i = c.file.lastIndexOf("/");
                    openDoc(i < 0 ? { file: c.file, folder: "" } : { file: c.file.slice(i + 1), folder: c.file.slice(0, i) }, c.diff ?? "");
                  }}
                  style={{ marginLeft: "auto", background: "none", border: 0, color: "#7dd3fc", cursor: "pointer", fontSize: 10 }}
                >
                  Open
                </button>
              </div>
              {c.diff && (
                <pre style={{ margin: "4px 0 0", maxHeight: 140, overflow: "auto", fontSize: 9.5 }}>
                  {diffLines(c.diff).map((l, idx) => (
                    <div key={idx} style={{ color: l.kind === "add" ? "#4ee08a" : l.kind === "del" ? "#ff6b6b" : "#cbd5e1" }}>
                      {l.line || " "}
                    </div>
                  ))}
                </pre>
              )}
            </div>
          ))}
        </div>
      )}

      {subTab === "doc" && (
        <div style={{ display: "grid", gap: 3, marginTop: 2 }}>
          {item.docs.map((d) => (
            <div key={d.folder + "/" + d.file} style={{ display: "flex", alignItems: "center", gap: 6, padding: "4px 6px", borderRadius: 6, background: "rgba(0,0,0,.35)", fontSize: 10.5 }}>
              <span>📄 {d.title || d.file}</span>
              <span style={{ color: "#64748b", fontFamily: MONO, fontSize: 9.5 }}>{d.folder}</span>
              <button
                type="button"
                onClick={() => openDoc({ file: d.file, folder: d.folder }, d.text ?? "")}
                style={{ marginLeft: "auto", background: "none", border: 0, color: "#7dd3fc", cursor: "pointer", fontWeight: 700, fontSize: 10 }}
              >
                Open / Edit
              </button>
            </div>
          ))}
        </div>
      )}

      {subTab === "tasks" && (
        <ul style={{ margin: "2px 0 0", paddingLeft: 14, display: "grid", gap: 2, fontSize: 10.5 }}>
          {item.tasks.map((t, i) => (
            <li key={i} style={{ color: t.state === "completed" ? "#86efac" : t.state === "in_progress" ? "#7dd3fc" : "#94a3b8" }}>
              {t.state === "completed" ? "✓ " : t.state === "in_progress" ? "● " : "○ "}
              {t.title}
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

function StackCard({
  stack,
  expanded,
  onToggle,
  colors,
  onReply,
  onOpenRef,
  findIdea,
}: {
  stack: UnifiedStack;
  expanded: boolean;
  onToggle: () => void;
  colors: ColorMap;
  onReply?: (m: ChatMessage) => void;
  onOpenRef?: (ref: { kind: string; id: string; label: string }) => void;
  findIdea?: FindIdea;
}) {
  if (stack.items.length === 1 && stack.kind === "single") {
    return <UnifiedItemCard item={stack.items[0]!} colors={colors} onReply={onReply} onOpenRef={onOpenRef} findIdea={findIdea} />;
  }

  const newestReport = stack.items.findLast((it) => it.fullReport);
  const statuses: ItemStatus[] = ["running", "blocked", "review", "live", "warm", "idle"];

  return (
    <section
      data-unified-stack={stack.id}
      data-stack-kind={stack.kind}
      data-stack-open={expanded ? "1" : "0"}
      style={{
        borderRadius: 12,
        background: "rgba(13,20,38,.92)",
        border: `1px solid ${stack.counts.running > 0 ? "rgba(52,227,162,.45)" : stack.counts.blocked > 0 ? "rgba(255,107,107,.5)" : "rgba(125,211,252,.3)"}`,
        overflow: "hidden",
        flexShrink: 0,
        ...atJRing(stack.mentionsJCount > 0),
      }}
    >
      <button
        type="button"
        aria-expanded={expanded}
        onClick={onToggle}
        style={{
          width: "100%",
          textAlign: "left",
          background: "transparent",
          border: 0,
          padding: "8px 10px",
          color: "#eef2ff",
          cursor: "pointer",
          display: "flex",
          flexDirection: "column",
          gap: 5,
        }}
      >
        {/* Row 1: Stack title + live status indicator boxes */}
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
          <span title={stack.title} style={{ fontWeight: 800, fontSize: 11.5, minWidth: 0, overflowWrap: "anywhere" }}>
            {expanded ? "▾" : "▸"} {STACK_ICON[stack.kind]} {plainStackTitle(stack.title)}
          </span>
          <span style={{ padding: "0 6px", borderRadius: 6, background: "rgba(255,255,255,.08)", color: "#cbd5e1", fontSize: 10, fontWeight: 700 }}>
            {countWords(stack.counts.total, "item")}
          </span>
          {stack.mentionsJCount > 0 && <AtJBadge count={stack.mentionsJCount} />}
          {statuses.map((st) =>
            stack.counts[st] > 0 ? <StatusBox key={st} status={st} count={stack.counts[st]} /> : null,
          )}
        </div>

        {/* Folded, a stack says what happened, not only how much: its newest message for J, else its newest. */}
        {!expanded && (
          <span data-stack-headline="" style={{ display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden", fontSize: 11.5, lineHeight: 1.4, overflowWrap: "anywhere" }}>
            <b style={{ color: bubbleColorFor(stack.headline.modelKey, colors) }}>{plainTitle(stack.headline.speaker)}: </b>
            <MentionText text={stack.headline.summary} />
          </span>
        )}

        {/* Row 2: Rolled-up tokens, relative $ cost, diff/doc/task summary, and model×effort breakdown */}
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6, fontSize: 10 }}>
          {stack.tokens > 0 && (
            <span className="tabular-nums" style={{ color: "#bae6fd", fontWeight: 800 }}>
              {fmtCompactTokens(stack.tokens)} tok
            </span>
          )}
          {stack.costUsd > 0 && (
            <span className="tabular-nums" style={{ color: "#86efac", fontWeight: 800 }}>
              {fmtUsd(stack.costUsd)} ({fmtRelWeight(stack.avgRelativeWeight)} avg)
            </span>
          )}
          {(stack.added > 0 || stack.removed > 0 || stack.files > 0) && (
            <span className="tabular-nums" style={{ color: "#cbd5e1" }}>
              +{stack.added} −{stack.removed} · {stack.files}f
            </span>
          )}
          {stack.docsCount > 0 && <span style={{ color: "#c4b5fd" }}>📄 {countWords(stack.docsCount, "doc")}</span>}
          {stack.reportsCount > 0 && <span style={{ color: "#bae6fd" }}>📋 {countWords(stack.reportsCount, "report")}</span>}
          {stack.tasksTotal > 0 && <span style={{ color: "#7dd3fc" }}>☑ {stack.tasksDone}/{stack.tasksTotal}</span>}
          {stack.modelPills.map((p) => (
            <span
              key={p.key}
              style={{
                padding: "0 6px",
                borderRadius: 999,
                border: `1px solid ${bubbleColorFor(p.modelKey, colors)}55`,
                background: bubbleColorFor(p.modelKey, colors) + "14",
                color: bubbleColorFor(p.modelKey, colors),
                fontWeight: 700,
              }}
            >
              {p.icon} {p.modelName} {p.effort} ×{p.count}
              {p.tokens > 0 ? ` · ${fmtCompactTokens(p.tokens)}` : ""}
            </span>
          ))}
        </div>
      </button>

      {/* A folded stack still offers its newest report, so J reads it without opening the stack first. */}
      {!expanded && newestReport ? (
        <div data-stack-report="" style={{ padding: "0 10px 8px" }}>
          <FullReportDrawer key={newestReport.id} text={newestReport.fullReport} meta={[plainTitle(newestReport.speaker), newestReport.reportMeta].filter(Boolean).join(" · ")} />
        </div>
      ) : null}

      {expanded && (
        <div
          data-stack-children={stack.id}
          style={{
            padding: "0 8px 8px",
            display: "flex",
            flexDirection: "column",
            gap: 6,
            borderTop: "1px solid rgba(255,255,255,.08)",
            paddingTop: 7,
          }}
        >
          {stack.items.map((item) => (
            <UnifiedItemCard key={item.id} item={item} colors={colors} onReply={onReply} onOpenRef={onOpenRef} findIdea={findIdea} />
          ))}
        </div>
      )}
    </section>
  );
}

const LOOSE_SHOWN = 4;
const OPEN_GROUPS = 5;
const HEAD_BUTTON: React.CSSProperties = { width: "100%", textAlign: "left", background: "transparent", border: 0, color: "#eef2ff", cursor: "pointer", display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6 };

function TokenCost({ of }: { of: UnifiedStack }) {
  return (
    <>
      {of.tokens > 0 && <span className="tabular-nums" style={{ color: "#bae6fd", fontSize: 10, fontWeight: 800 }}>{fmtCompactTokens(of.tokens)} tok</span>}
      {of.costUsd > 0 && <span className="tabular-nums" style={{ color: "#86efac", fontSize: 10, fontWeight: 800 }}>{fmtUsd(of.costUsd)}</span>}
    </>
  );
}

/** One line of "Now": where it is, and which rows have to open to show it. */
type NowRow = { id: string; forJ: boolean; item: UnifiedItem; opens: string[] };
const NOW_SHOWN = 4;
/** What waits on J first, then every lane that works, the newest first in each. */
function nowRowsOf(groups: readonly CoordinatorGroup[]): NowRow[] {
  const forJ: NowRow[] = [], runs: NowRow[] = [];
  for (const g of groups) for (const s of [...g.active, ...g.completed, ...g.loose]) {
    const opens = [g.rollup.id, ...(g.completed.includes(s) && g.completedRollup ? [g.completedRollup.id] : []), s.id];
    const asks = s.items.filter((it) => it.waitsOnJ);
    for (const item of asks) forJ.push({ id: item.id, forJ: true, item, opens });
    const works = stackIsActive(s, g.newestMs) ? s.items.findLast((it) => it.source === "pane" && it.status === "running") ?? s.items.findLast((it) => !it.waitsOnJ && stackIsActive({ items: [it] }, g.newestMs)) : undefined;
    if (works) runs.push({ id: works.id, forJ: false, item: works, opens });
  }
  const newest = (a: NowRow, b: NowRow) => b.item.atMs - a.item.atMs;
  return [...forJ.sort(newest), ...runs.sort(newest)];
}
function NowStrip({ rows, colors, onGo }: { rows: readonly NowRow[]; colors: ColorMap; onGo: (r: NowRow) => void }) {
  const [all, setAll] = React.useState(false);
  if (!rows.length) return null;
  const shown = all ? rows : rows.slice(0, NOW_SHOWN), more = rows.length - NOW_SHOWN;
  return (
    <div data-now-strip={rows.length} role="group" aria-label="Needs you and running now" style={{ flexShrink: 0, minWidth: 0, maxHeight: 190, overflowX: "hidden", overflowY: "auto", display: "flex", flexDirection: "column", gap: 3 }}>
      {shown.map((r) => {
        const s = STATUS_STYLE[r.item.status === "blocked" || r.item.status === "review" ? r.item.status : "running"], tint = r.forJ ? AT_J_GOLD : s.dot;
        return (
          <button key={r.id} type="button" data-now-row={r.id} data-now-kind={r.forJ ? "for-j" : "running"} onClick={() => onGo(r)} title={`${r.item.speaker}: ${r.item.summary}`}
            style={{ flex: "none", display: "flex", alignItems: "center", gap: 6, width: "100%", minWidth: 0, padding: "3px 8px", borderRadius: 8, border: `1px solid ${tint}66`, background: tint + "14", color: "#eef2ff", fontSize: 11, textAlign: "left", cursor: "pointer" }}>
            <b style={{ flex: "none", color: tint, fontSize: 10 }}>{r.forJ ? "Needs you" : `● ${s.label}`}</b>
            <b style={{ flex: "0 1 auto", maxWidth: "40%", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: bubbleColorFor(r.item.modelKey, colors) }}>{plainTitle(r.item.speaker)}</b>
            <span style={{ flex: "1 1 0%", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.item.summary}</span>
          </button>
        );
      })}
      {more > 0 && <button type="button" data-now-more="" aria-expanded={all} onClick={() => setAll(!all)} style={{ flex: "none", alignSelf: "flex-start", padding: "0 8px", border: 0, background: "none", color: "#bae6fd", fontSize: 10, fontWeight: 700, cursor: "pointer" }}>{all ? "Show fewer ▴" : `${more} more ▾`}</button>}
    </div>
  );
}

/** One coordinator: what works or waits on J, then the loose messages, the newest last, then everything finished in one row. */
function CoordinatorCard({ group, open, isOpen, onToggle, showAll, card }: {
  group: CoordinatorGroup;
  open: boolean;
  isOpen: (id: string, otherwise: boolean) => boolean;
  onToggle: (id: string, open: boolean) => void;
  /** A search or a filter is on: every match shows. */
  showAll: boolean;
  card: (s: UnifiedStack) => React.ReactNode;
}) {
  const [limit, setLimit] = React.useState(LOOSE_SHOWN);
  const { rollup, active, completed, completedRollup, loose } = group;
  const working = active.length > 0;
  const newestLoose = new Set(showAll ? loose : loose.slice(-limit));
  const first = (s: UnifiedStack) => stackWaitsOnJ(s) || stackIsActive(s, group.newestMs);
  const looseShown = loose.filter((s) => newestLoose.has(s) || first(s) || s.items.some((it) => it.source === "pane" && it.status === "running"));
  const hidden = loose.length - looseShown.length;
  const byTime = (a: UnifiedStack, b: UnifiedStack) => a.latestMs - b.latestMs;
  const onTop = [...active, ...looseShown.filter(first)].sort((a, b) => Number(stackWaitsOnJ(b)) - Number(stackWaitsOnJ(a)) || byTime(a, b));
  const rest = looseShown.filter((s) => !first(s)).sort(byTime);
  const doneOpen = !!completedRollup && isOpen(completedRollup.id, false);
  const report = completedRollup?.items.findLast((it) => it.fullReport);

  return (
    <section data-coord-group={group.key} data-coord-open={open ? "1" : "0"} style={{ flexShrink: 0, borderRadius: 14, background: "rgba(8,13,26,.72)", border: `1px solid ${working ? "rgba(52,227,162,.45)" : "rgba(148,163,184,.28)"}` }}>
      <button type="button" data-coord-head="" aria-expanded={open} onClick={() => onToggle(rollup.id, !open)} style={{ ...HEAD_BUTTON, padding: "8px 10px" }}>
        <b data-coord-name="" title={group.label} style={{ fontSize: 12.5, maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}><span aria-hidden>{open ? "▾" : "▸"}</span>{group.icon ? ` ${group.icon}` : ""} {plainTitle(group.label)}</b>
        <span style={{ color: "#94a3b8", fontSize: 10, fontWeight: 700 }}>
          {working ? `${countWords(active.length, "active wave")} ` : ""}· {countWords(rollup.counts.total, "item")}
        </span>
        {rollup.mentionsJCount > 0 && <AtJBadge count={rollup.mentionsJCount} />}
        <TokenCost of={rollup} />
        {!open && (
          <span data-coord-headline="" style={{ flex: "1 0 100%", minWidth: 0, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", fontSize: 11, lineHeight: 1.4, color: "#cbd5e1", overflowWrap: "anywhere" }}>
            <MentionText text={rollup.headline.summary} />
          </span>
        )}
      </button>
      {open && (
        <div style={{ display: "flex", flexDirection: "column", gap: 6, padding: "0 7px 7px" }}>
          {onTop.map(card)}
          {hidden > 0 && (
            <button type="button" data-earlier-loose="" onClick={() => setLimit((n) => n + 15)} style={{ alignSelf: "center", padding: "2px 9px", borderRadius: 999, border: "1px solid rgba(125,211,252,.3)", background: "transparent", color: "#bae6fd", fontSize: 10, fontWeight: 700, cursor: "pointer" }}>
              ↑ Show earlier messages ({hidden} more)
            </button>
          )}
          {rest.map(card)}
          {completedRollup && (
            <div data-completed-waves={group.key} data-completed-open={doneOpen ? "1" : "0"} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", minWidth: 0, borderRadius: 10, border: "1px solid rgba(148,163,184,.22)", background: "rgba(148,163,184,.07)" }}>
              <button type="button" data-completed-toggle="" title="Finished, or quiet for over 2 hours" aria-expanded={doneOpen} onClick={() => onToggle(completedRollup.id, !doneOpen)} style={{ ...HEAD_BUTTON, width: "auto", flex: "1 1 auto", padding: "5px 9px" }}>
                <b style={{ fontSize: 11, color: "#cbd5e1" }}><span aria-hidden>{doneOpen ? "▾" : "▸"}</span> ✓ {completedRollup.title}</b>
                {completedRollup.mentionsJCount > 0 && <AtJBadge count={completedRollup.mentionsJCount} />}
                <TokenCost of={completedRollup} />
              </button>
              {!doneOpen && report ? (
                <div data-stack-report="" style={{ minWidth: 0, maxWidth: "100%", padding: "0 9px 5px" }}>
                  <FullReportDrawer key={report.id} text={report.fullReport} meta={[plainTitle(report.speaker), report.reportMeta].filter(Boolean).join(" · ")} />
                </div>
              ) : null}
              {doneOpen && <div style={{ flex: "1 0 100%", minWidth: 0, boxSizing: "border-box", display: "flex", flexDirection: "column", gap: 6, padding: "0 6px 6px" }}>{completed.map(card)}</div>}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export function UnifiedGroupDeck({
  messages,
  panes,
  profiles,
  usageSessions,
  colors,
  onReply,
  onOpenRef,
  findIdea,
  feed = messages,
  look,
  onlyJ,
  onOnlyJ,
}: {
  messages: readonly ChatMessage[];
  panes: readonly UnifiedPaneInput[];
  profiles: readonly ChatProfile[];
  usageSessions: readonly TokenCostInput[];
  colors: ColorMap;
  onReply?: (m: ChatMessage) => void;
  onOpenRef?: (ref: { kind: string; id: string; label: string }) => void;
  findIdea?: FindIdea;
  /** The whole feed, when `messages` is a filtered part of it. */
  feed?: readonly ChatMessage[];
  /** What names a sender besides its profile, and who runs each lane. */
  look?: SenderLook;
  /** The @J filter, when the panel around the deck holds it. */
  onlyJ?: boolean;
  onOnlyJ?: (on: boolean) => void;
}) {
  const [ownOnlyJ, setOwnOnlyJ] = React.useState(false);
  const forJ = onlyJ ?? ownOnlyJ;
  const setForJ = onOnlyJ ?? setOwnOnlyJ;
  const messagesForJ = React.useMemo(() => messages.filter(mentionsJ), [messages]);
  const [modelFilter, setModelFilter] = React.useState<ModelKey | "all">("all");
  const [coordFilter, setCoordFilter] = React.useState<string>("all");
  const [search, setSearch] = React.useState("");
  const [expandedMap, setExpandedMap] = React.useState<Record<string, boolean>>({});
  /** What Expand all / Collapse all last said; null until it is pressed. */
  const [allOpen, setAllOpen] = React.useState<boolean | null>(null);

  const stacks = React.useMemo(
    () => (forJ ? buildUnifiedStacks(messagesForJ, [], profiles, feed, look) : buildUnifiedStacks(messages, panes, profiles, feed, look)),
    [forJ, messagesForJ, messages, panes, profiles, feed, look],
  );

  const groups = React.useMemo(() => groupStacksByCoordinator(stacks, profiles), [stacks, profiles]);
  const coordinators = React.useMemo(() => groups.filter((g) => g.key !== "group").sort((a, b) => a.key.localeCompare(b.key, undefined, { numeric: true })), [groups]);

  const q = search.trim().toLowerCase();
  const visibleGroups = React.useMemo(() => groups.flatMap((g) => {
    if (coordFilter !== "all" && g.key !== coordFilter) return [];
    const kept = filterCoordinatorGroup(g, (st) =>
      (modelFilter === "all" || st.items.some((it) => it.modelKey === modelFilter)) &&
      (!q || `${st.title} ${g.label} ${st.items.map((x) => x.summary + " " + x.speaker + " " + x.coordinator + " " + x.taskCode + " " + x.rawText + " " + x.fullReport).join(" ")}`.toLowerCase().includes(q)));
    return kept ? [kept] : [];
  }), [groups, coordFilter, modelFilter, q]);
  const stackCount = visibleGroups.reduce((n, g) => n + g.active.length + g.completed.length + g.loose.length, 0);

  /* A search or the @J filter opens what it finds; what was folded by hand before it starts afresh. */
  const narrowed = forJ || !!q;
  React.useEffect(() => { setAllOpen(null); setExpandedMap({}); }, [narrowed]);
  const isOpen = (id: string, otherwise: boolean) => expandedMap[id] ?? allOpen ?? (narrowed || otherwise);
  const setOpen = (id: string, open: boolean) => setExpandedMap((m) => ({ ...m, [id]: open }));

  /* The newest coordinator stands last: the list opens there and follows it, until J scrolls up to read. */
  const [groupLimit, setGroupLimit] = React.useState(12);
  const shownGroups = q ? visibleGroups : visibleGroups.slice(-groupLimit);
  const hiddenCount = visibleGroups.length - shownGroups.length;
  const list = React.useRef<HTMLDivElement>(null);
  const pinned = React.useRef(true);
  const newest = `${messages.at(-1)?.id ?? ""}:${stackCount}:${forJ}`;
  React.useLayoutEffect(() => {
    if (list.current && pinned.current) list.current.scrollTop = list.current.scrollHeight;
  }, [newest]);

  /* "Now" follows the coordinator and model pills; a search or @J already shows only what it found. */
  const nowRows = React.useMemo(() => (narrowed ? [] : nowRowsOf(visibleGroups)), [narrowed, visibleGroups]);
  const [goTo, setGoTo] = React.useState<{ id: string } | null>(null);
  const go = (r: NowRow) => {
    pinned.current = false;
    setGroupLimit((n) => Math.max(n, visibleGroups.length));
    setExpandedMap((m) => ({ ...m, ...Object.fromEntries(r.opens.map((id) => [id, true])) }));
    setGoTo({ id: r.id });
  };
  React.useEffect(() => {
    if (goTo) [...(list.current?.querySelectorAll<HTMLElement>("[data-unified-item]") ?? [])].find((e) => e.dataset.unifiedItem === goTo.id)?.scrollIntoView?.({ block: "center" });
  }, [goTo]);

  const toggleAll = () => {
    setAllOpen(!allOpen);
    setExpandedMap({});
  };

  return (
    <div data-unified-group-deck="" style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 0, minHeight: 0, flex: "1 1 auto" }}>
      <TokenCostStrip
        sessions={usageSessions}
        colors={colors}
        selectedModel={modelFilter}
        onSelectModel={setModelFilter}
      />

      {/* Stack controls: Coordinator pills, Expand/Collapse All, Search */}
      <div style={{ display: "flex", alignItems: "center", gap: 5, minWidth: 0, flexShrink: 0, whiteSpace: "nowrap", fontSize: 10.5 }}>
        <button
          type="button"
          data-expand-all-stacks=""
          onClick={toggleAll}
          style={{
            flex: "none",
            padding: "2px 8px",
            borderRadius: 999,
            border: "1px solid rgba(125,211,252,.45)",
            background: allOpen ? "rgba(125,211,252,.22)" : "rgba(255,255,255,.06)",
            color: "#bae6fd",
            fontWeight: 800,
            cursor: "pointer",
          }}
        >
          {allOpen ? "Collapse all ▴" : `Expand all (${stackCount}) ▾`}
        </button>

        <div data-coord-strip="" style={{ ...ONE_ROW, flex: "1 1 0%", gap: 5 }}>
        <AtJFilter count={messagesForJ.length} on={forJ} onToggle={() => setForJ(!forJ)} />
        <button
          type="button"
          aria-pressed={coordFilter === "all"}
          onClick={() => setCoordFilter("all")}
          style={{
            flex: "none",
            padding: "2px 7px",
            borderRadius: 999,
            border: "1px solid rgba(255,255,255,.16)",
            background: coordFilter === "all" ? "rgba(52,227,162,.2)" : "transparent",
            color: coordFilter === "all" ? "#86efac" : "#cbd5e1",
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          All Coords ({coordinators.length})
        </button>
        {coordinators.map((c) => (
          <button
            key={c.key}
            type="button"
            data-coord-pill={c.key}
            title={c.label}
            aria-pressed={coordFilter === c.key}
            onClick={() => setCoordFilter(coordFilter === c.key ? "all" : c.key)}
            style={{
              flex: "none",
              maxWidth: 200,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              padding: "2px 7px",
              borderRadius: 999,
              border: "1px solid rgba(255,255,255,.16)",
              background: coordFilter === c.key ? "rgba(96,165,250,.24)" : "transparent",
              color: coordFilter === c.key ? "#bae6fd" : "#94a3b8",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            {plainTitle(c.label)}
          </button>
        ))}
        </div>

        <input
          type="search"
          aria-label="Filter unified stacks"
          placeholder="Filter…"
          title="Filter stacks, panes, reports and docs"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.stopPropagation()}
          style={{
            flex: "0 1 84px",
            minWidth: 56,
            padding: "3px 8px",
            borderRadius: 999,
            border: "1px solid rgba(255,255,255,.18)",
            background: "rgba(0,0,0,.35)",
            color: "#eef2ff",
            fontSize: 10.5,
          }}
        />
      </div>

      <NowStrip rows={nowRows} colors={colors} onGo={go} />

      {/* Coordinators, the newest last */}
      <div ref={list} data-stack-list="" onScroll={(e) => { pinned.current = atBottom(e.currentTarget, FEED_BOTTOM_PAD); }} style={{ display: "flex", flexDirection: "column", gap: 7, overflowY: "auto", minHeight: 0, flex: "1 1 0%", paddingBottom: 76 }}>
        {hiddenCount > 0 && (
          <button
            type="button"
            data-earlier-stacks=""
            onClick={() => setGroupLimit((n) => n + 12)}
            style={{ alignSelf: "center", padding: "3px 10px", borderRadius: 999, border: "1px solid rgba(125,211,252,.35)", background: "rgba(15,23,42,.8)", color: "#bae6fd", fontSize: 10.5, fontWeight: 700, cursor: "pointer" }}
          >
            ↑ Show earlier coordinators ({hiddenCount} more)
          </button>
        )}
        {!visibleGroups.length && (
          <div style={{ color: "#94a3b8", fontSize: 11, padding: 8 }}>{forJ && !messagesForJ.length ? "Nothing here says @J right now." : "No stacks match the current filters."}</div>
        )}
        {shownGroups.map((g, i) => (
          <CoordinatorCard
            key={g.key}
            group={g}
            open={isOpen(g.rollup.id, g.active.length > 0 || coordFilter === g.key || i >= shownGroups.length - OPEN_GROUPS)}
            isOpen={isOpen}
            onToggle={setOpen}
            showAll={narrowed}
            card={(st) => {
              const wave = st.kind === "wave" || st.kind === "swarm";
              const open = isOpen(st.id, wave ? g.active.includes(st) : st.counts.running > 0);
              return (
                <StackCard
                  key={st.id}
                  stack={st}
                  expanded={open}
                  onToggle={() => setOpen(st.id, !open)}
                  colors={colors}
                  onReply={onReply}
                  onOpenRef={onOpenRef}
                  findIdea={findIdea}
                />
              );
            }}
          />
        ))}
      </div>
    </div>
  );
}
