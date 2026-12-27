"use client";
/**
 * 📊 USAGEVIEW4 (J, 30 Nov 2026): one chat's own skill tree, in one small screen over the bars at the top of the usage
 * page (it replaces the coordinator-to-chats molecule). The chat at the root, the rules every chat keeps, its kits, and
 * the add-ons hung off the kit they extend; beside it, what each carries and what its rule card costs in words, with the
 * chat's tokens and uptime on top. Hover or click a bar to put that chat here. Tree shape: treeShape.ts.
 */
import { useState } from "react";
import { KitIcon } from "../skilltree/KitIcon";
import { kitById, wordsLabel } from "../skilltree/kits";
import { chatTree, treeLayout, treeLook } from "./treeShape";
import { uptimeWords } from "./cost";
import type { NowBar } from "./now";
import { short } from "./model";
import { withSingleEmoji } from "../desktopTitle";

const INK = "#ece6ff", MUTED = "#a99fc4", LINE = "rgba(190,170,255,0.22)";
const W = 360, H = 150;

export function ChatTree({ bar, coord, pinned, onUnpin }: { bar: NowBar | null; coord: string; pinned: boolean; onUnpin: () => void }) {
  const [hover, setHover] = useState<string>();
  const [focus, setFocus] = useState<string>();
  if (!bar) return null;
  const nodes = chatTree(bar.kits, (id) => kitById(id)?.extends);
  const at = treeLayout(nodes, W, H);
  const look = (id: string) => treeLook(nodes, id, hover, focus);
  const kits = nodes.filter((n) => n.depth >= 1).map((n) => ({ n, k: kitById(n.id) }));
  const words = kits.reduce((s, { k }) => s + (k?.words ?? 0), 0);
  return (
    <div data-chat-tree={bar.label} data-tree-kits={nodes.filter((n) => n.depth >= 2).map((n) => n.id).join(" ")} style={{ marginTop: 8, display: "flex", flexWrap: "wrap", gap: 12, padding: "8px 10px", borderRadius: 12, border: `1px solid ${bar.colour}88`, background: "rgba(8,3,20,0.9)", boxShadow: `0 0 18px ${bar.colour}22` }}>
      <div style={{ flex: "0 0 auto" }}>
        <div className="flex items-center" style={{ gap: 6, fontSize: 12 }}>
          <span style={{ width: 9, height: 9, borderRadius: 9, background: bar.colour, boxShadow: `0 0 6px ${bar.colour}` }} />
          <b title={bar.label} style={{ fontSize: 13, maxWidth: 260, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{withSingleEmoji(bar.emoji, bar.label)}</b>
          <span data-tree-tokens={bar.tokens} style={{ fontWeight: 700 }}>{bar.measured ? `${short(bar.tokens)} tokens` : "not read yet"}</span>
          <span data-tree-uptime={bar.uptime ?? ""} style={{ color: MUTED }}>⏱ {uptimeWords(bar.uptime)}</span>
          <span style={{ color: MUTED }}>· {coord}</span>
        </div>
        <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} style={{ display: "block", marginTop: 4 }}>
          {nodes.filter((n) => n.parent).map((n) => { const a = at.get(n.parent!)!, b = at.get(n.id)!; const c = n.id === "core" ? "#f6f1ff" : kitById(n.id)?.colour ?? MUTED; return (
            <path key={`l-${n.id}`} d={`M${a.x},${a.y} C${(a.x + b.x) / 2},${a.y} ${(a.x + b.x) / 2},${b.y} ${b.x},${b.y}`} fill="none" stroke={c} strokeWidth={1.6} opacity={look(n.id).opacity} />
          ); })}
          {nodes.map((n) => { const p = at.get(n.id)!; const k = n.depth ? kitById(n.id) : null; const c = n.depth === 0 ? bar.colour : k?.colour ?? MUTED; return (
            <g key={n.id} data-tree-node={n.id} tabIndex={0} role="img" aria-label={n.depth === 0 ? bar.label : k?.name ?? n.id} style={{ outline: "none" }}
              onMouseEnter={() => setHover(n.id)} onMouseLeave={() => setHover(undefined)} onFocus={() => setFocus(n.id)} onBlur={() => setFocus(undefined)}>
              <title>{n.depth === 0 ? withSingleEmoji(bar.emoji, bar.label) : `${k?.name ?? n.id}: ${k?.carries ?? ""}`}</title>
              <circle cx={p.x} cy={p.y} r={n.depth === 0 ? 15 : 13} fill={n.depth === 0 ? c : "rgba(14,8,30,.95)"} stroke={n.depth === 0 ? "#fff" : c} strokeWidth={1.6} style={{ filter: `drop-shadow(0 0 5px ${c})` }} />
              {n.depth === 0
                ? <text x={p.x} y={p.y + 5} textAnchor="middle" fontSize={14} style={{ pointerEvents: "none" }}>{bar.emoji || "·"}</text>
                : <foreignObject x={p.x - 8} y={p.y - 8} width={16} height={16} style={{ pointerEvents: "none" }}><KitIcon id={n.id} size={16} /></foreignObject>}
              {look(n.id).showName ? <text data-tree-name="" x={p.x} y={p.y + 26} textAnchor="middle" fill={INK} fontSize={9.5} fontWeight={700} style={{ pointerEvents: "none" }}>{n.depth === 0 ? bar.label : k?.name ?? n.id}</text> : null}
            </g>
          ); })}
        </svg>
      </div>
      <div style={{ flex: 1, minWidth: 200, fontSize: 11.5 }}>
        <div className="flex items-center" style={{ gap: 6, color: MUTED }}>
          <span>Its kits: {kits.length - 1 || "none known"}{words ? ` · rule cards ${wordsLabel(words)}` : ""}</span>
          {pinned ? <button type="button" data-tree-unpin="" aria-label="Let hover choose again" onClick={onUnpin} title="Let hover choose again" style={{ marginLeft: "auto", border: `1px solid ${LINE}`, borderRadius: 6, background: "transparent", color: INK, fontSize: 11, padding: "1px 7px", cursor: "pointer" }}>✕</button> : null}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 3, marginTop: 4 }}>
          {kits.map(({ n, k }) => (
            <div key={n.id} data-tree-row={n.id} className="flex items-start" style={{ gap: 6, paddingLeft: (n.depth - 1) * 12 }}>
              <KitIcon id={n.id} size={13} />
              <span><b>{k?.name ?? n.id}</b> <span style={{ color: MUTED }}>{k?.carries ?? ""}{k?.words ? ` · ${wordsLabel(k.words)}` : ""}</span></span>
            </div>
          ))}
          {bar.kits.length ? null : <div style={{ color: MUTED }}>Its kit is not on the lanes list (an old chat), so only the rules every chat keeps are known.</div>}
        </div>
      </div>
    </div>
  );
}
