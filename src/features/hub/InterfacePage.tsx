"use client";
/**
 * 🏠 HOMEFIX item 4 (J's Builder sends, 2 Dec 04:00-04:01: the Helper tray icon "this is what i was taken to … fix",
 * "actually its wrongfully empty"; "console helper takes me to my models too"): the Console helper and the Helper tray
 * icon each open their own page here in Home, like a mod does, instead of dropping Home onto whatever was under it.
 * The page says what the interface is, where it lives, what is in it and whether the Helper is answering; "Ask for a
 * change" writes the start of a message in the line beside it, and Home stays.
 */
import * as React from "react";
import { ArrowLeft, FileText, MessageSquarePlus, MonitorDot, SquareTerminal } from "lucide-react";
import { create } from "zustand";
import { sayInLine } from "@/features/home/kinds";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { MirrorTray } from "@/features/mirror/MirrorTray";
import { DocsList } from "@/features/docs/DocsList";

export type InterfaceId = "console" | "tray" | "docs";
export const useInterfacePage = create<{ open: InterfaceId | null }>()(() => ({ open: null }));
export const openInterface = (open: InterfaceId | null) => useInterfacePage.setState({ open });

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.16)";
const SANS = "Inter, system-ui, sans-serif";

type Page = { name: string; colour: string; where: string; what: string; parts: { name: string; what: string }[]; ask: string };
const PAGES: Record<InterfaceId, Page> = {
  docs: {
    name: "Documents", colour: "#7fd3ff", ask: "Change the Documents editor: ",
    where: "Over the workspace, beside your chats.",
    what: "Every document you opened, in the editor a chat's document opens in. What you type is kept in your copy; the file itself is not touched.",
    parts: [],
  },
  console: {
    name: "Console helper", colour: "#b28cff", ask: "Change the Console helper: ",
    where: "Beside the chats in the Claude app (the polio-console mod).",
    what: "The live view of every coordinator and its chats: what each is doing, its questions, picture rounds and merges.",
    parts: [
      { name: "Coordinator columns", what: "One tall column per live coordinator, newest in the centre" },
      { name: "Chat panes", what: "Each chat in its state colour, with its questions and finished work" },
      { name: "Running now", what: "Every process left running and its memory" },
      { name: "The top bar", what: "Send, Merges, Rounds, Trash, Scan, Files, Tools, Loose" },
    ],
  },
  tray: {
    name: "Helper tray icon", colour: "#7dff8a", ask: "Change the Helper tray icon: ",
    where: "The Polio icon by the clock on this PC (Windows tray).",
    what: "Your tray menu read from its own code, 1 to 1: click a line for the code, the data and the action behind it, change any line, then Export writes the program back, working (MIRROR).",
    parts: [
      { name: "Open", what: "Opens the dock" },
      { name: "Pause all / Resume all", what: "Pauses every chat the Helper runs, or lets them go on" },
      { name: "Quit", what: "Stops the Helper and the icon" },
      { name: "Pairing window", what: "Shows the code that pairs this Builder with the Helper" },
    ],
  },
};

function useHelperUp(): boolean | null {
  const [up, setUp] = React.useState<boolean | null>(null);
  React.useEffect(() => {
    let live = true;
    /* A Helper that takes the call but never replies counts as not answering after 5 seconds. */
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 5000);
    void fetch(`${HELPER_ORIGIN}/health`, { cache: "no-store", signal: controller.signal })
      .then((r) => r.ok, () => false)
      .then((ok) => { if (live) setUp(ok); })
      .finally(() => window.clearTimeout(timeout));
    return () => { live = false; window.clearTimeout(timeout); controller.abort(); };
  }, []);
  return up;
}

export function InterfacePage() {
  const id = useInterfacePage((s) => s.open);
  const up = useHelperUp();
  if (!id) return null;
  const p = PAGES[id];
  const Icon = id === "console" ? SquareTerminal : id === "docs" ? FileText : MonitorDot;
  const btn: React.CSSProperties = { cursor: "pointer", display: "flex", alignItems: "center", gap: 6, height: 28, padding: "0 12px", borderRadius: 8, border: `1px solid ${EDGE}`, background: "transparent", color: DIM, font: `700 12px ${SANS}` };
  return (
    <section data-hub-interface={id} aria-label={p.name} style={{ padding: "18px 28px 40px", display: "flex", flexDirection: "column", gap: 16, color: INK, fontFamily: SANS, maxWidth: id === "tray" ? 1320 : 900 }}>
      <button type="button" data-hub-interface-back="" onClick={() => openInterface(null)} style={{ ...btn, alignSelf: "flex-start", height: 26 }}><ArrowLeft size={13} />My projects</button>
      <header style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <span aria-hidden style={{ width: 54, height: 54, borderRadius: 14, display: "grid", placeItems: "center", color: p.colour, border: `1px solid ${p.colour}88`, boxShadow: `0 0 22px ${p.colour}33` }}><Icon size={26} /></span>
        <span style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <h1 data-hub-interface-name="" style={{ margin: 0, font: `800 26px ${SANS}` }}>{p.name}</h1>
          <span style={{ color: DIM, font: `500 13px ${SANS}` }}>Interface · {p.where}</span>
        </span>
      </header>
      <p style={{ margin: 0, font: `500 14px/1.45 ${SANS}`, color: INK }}>{p.what}</p>
      <p data-hub-interface-helper={up === null ? "checking" : up ? "up" : "down"} style={{ margin: 0, font: `600 12.5px ${SANS}`, color: up ? "#3dffae" : up === null ? DIM : "#ffb3b3" }}>
        {up === null ? "Asking the Helper…" : up ? "The Helper on this PC is answering." : "The Helper on this PC is not answering (start it from the tray icon, or the dock's Connect)."}
      </p>
      {id === "docs" ? <DocsList /> : id === "tray" ? <div data-hub-interface-parts={p.parts.length}><MirrorTray /></div> : <ul data-hub-interface-parts={p.parts.length} style={{ margin: 0, padding: 0, listStyle: "none", display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 8 }}>
        {p.parts.map((x) => (
          <li key={x.name} style={{ padding: "10px 12px", borderRadius: 10, border: `1px solid ${EDGE}`, background: "rgba(10,8,26,0.5)", boxShadow: `inset 0 2px 0 ${p.colour}` }}>
            <b style={{ display: "block", font: `700 13px ${SANS}` }}>{x.name}</b>
            <span style={{ color: DIM, font: `500 12px ${SANS}` }}>{x.what}</span>
          </li>
        ))}
      </ul>}
      <button type="button" data-hub-interface-ask={id} onClick={() => sayInLine(p.ask)} style={{ ...btn, alignSelf: "flex-start", color: INK, borderColor: `${p.colour}88` }}>
        <MessageSquarePlus size={14} />Ask for a change
      </button>
    </section>
  );
}
