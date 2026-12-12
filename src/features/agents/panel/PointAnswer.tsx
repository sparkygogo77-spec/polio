"use client";
/**
 * 🟡 GOLDTEXT: a coordinator's answer drawn one line per point J made (`pointLines.ts`), each line in the colour of the
 * chat that does it and a link to that chat's pane on the C-Panel's chats page: a press opens the dock on its chats
 * page (the start cards swapped back), opens the pane and brings it into view.
 */
import * as React from "react";
import { useLive } from "../feed";
import { chatColour } from "../chatLook";
import { ChatColours } from "../chatTone";
import { openDock, setDockTab, useAgents } from "../store";
import { setStartSwap } from "../queue/start/swap";
import { chatOfCode, type PointLine } from "./pointLines";

const paneSel = (id: string) => `[data-manager-pane="${typeof CSS !== "undefined" && CSS.escape ? CSS.escape(id) : id.replace(/"/g, '\\"')}"]`;

/** Show the chat's pane: the dock open on its chats page, the start cards swapped back, the pane open and in view. */
export function jumpToPane(id: string) {
  if (typeof window === "undefined") return;
  if (!useAgents.getState().open) openDock(); else setDockTab("chats");
  setStartSwap(false);
  const until = Date.now() + 2500;
  const look = () => {
    const el = document.querySelector<HTMLElement>(paneSel(id));
    if (!el) { if (Date.now() < until) window.setTimeout(look, 80); return; }
    if (el.getAttribute("data-open") !== "1") el.querySelector<HTMLElement>("[data-manager-pane-head]")?.click();
    try { el.scrollIntoView({ block: "center", inline: "nearest", behavior: "smooth" }); } catch { el.scrollIntoView(); }
    el.setAttribute("data-jumped", String(Date.now()));
  };
  look();
}

export function PointLines({ lines }: { lines: readonly PointLine[] }) {
  const feed = useLive((s) => s.lanes.feed);
  const tones = React.useContext(ChatColours);
  const chats = React.useMemo(() => (feed?.coordinators ?? []).flatMap((c) => c.chats ?? []), [feed]);
  return (
    <span data-chat-text-body="" data-point-lines={lines.filter((l) => l.kind === "point").length} style={{ minWidth: 0, flex: "1 1 auto", display: "flex", flexDirection: "column", gap: 3 }}>
      {lines.map((l, i) => {
        if (l.kind === "text") return <span key={i} style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", minHeight: l.text.trim() ? undefined : "0.5em" }}>{l.text}</span>;
        const chat = chatOfCode(chats, l.code);
        const tone = chat ? tones.get(chat.id) ?? chatColour(chat) : null;
        const words = <>{l.n ? `${l.n}. ` : ""}<b style={{ fontWeight: 800 }}>{l.code}</b> · {l.words}</>;
        if (!chat) return <span key={i} data-point-line={l.code} data-point-chat="" style={{ fontWeight: 700, overflowWrap: "anywhere" }}>{words}</span>;
        return (
          <a key={i} href={`#chat-${chat.id}`} data-point-line={l.code} data-point-chat={chat.id} data-chat-tone={tone ?? ""}
            title={`Open ${chat.name || l.code}'s pane on the C-Panel`}
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); jumpToPane(chat.id); }}
            style={{ color: tone ?? undefined, fontWeight: 700, textDecoration: "none", overflowWrap: "anywhere", cursor: "pointer" }}
            onMouseEnter={(e) => { e.currentTarget.style.textDecoration = "underline"; }} onMouseLeave={(e) => { e.currentTarget.style.textDecoration = "none"; }}>
            {words}
          </a>
        );
      })}
    </span>
  );
}
