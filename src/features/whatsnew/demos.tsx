"use client";
/**
 * ✨ NEWSGO: a made-up example of a What's new line, for when there is no real one on this PC right now (no chat
 * asking a question, no chat working, nothing on the board to put side by side). Each is labelled "Demo" on screen
 * and goes away when the card is cleared.
 *
 * A demo either draws the real component with sample words in a small framed box on the board (`View`), or switches
 * a feature's own sample on (`on`/`off`), the same sample that feature's test uses.
 */
import * as React from "react";
import { AskCard, AskDone, AskJump, type AskItem, type DoneItem } from "@/features/agents/panel/TurnAsk";
import { sampleAsks, sampleEvents, useLiveWork } from "@/features/agents/livework/live";
import { undoSteps, STEPS } from "./open";
import { discardPastePic, isOpen as pastePicOpen, openPastePic } from "@/features/studio/pastepic/store";

/** 🖼 PASTEPIC: a made-up picture, opened over the workspace the way a pasted one is (only when none is open). */
let demoPic = false;
async function pastePicOn() {
  if (pastePicOpen()) return;
  const c = document.createElement("canvas");
  c.width = 640; c.height = 400;
  const g = c.getContext("2d")!;
  const sky = g.createLinearGradient(0, 0, 0, 400);
  sky.addColorStop(0, "#2a1b5a"); sky.addColorStop(1, "#e0734a");
  g.fillStyle = sky; g.fillRect(0, 0, 640, 400);
  g.fillStyle = "#ffd97a"; g.beginPath(); g.arc(470, 150, 54, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#14101f"; g.beginPath(); g.moveTo(0, 400); g.lineTo(0, 300); g.lineTo(170, 190); g.lineTo(320, 310); g.lineTo(450, 230); g.lineTo(640, 330); g.lineTo(640, 400); g.fill();
  g.fillStyle = "#fff"; g.font = "700 22px sans-serif"; g.fillText("A made-up picture", 24, 44);
  const blob = await new Promise<Blob | null>((ok) => c.toBlob((b) => ok(b), "image/png"));
  if (blob && (await openPastePic(blob, "a made-up picture"))) demoPic = true;
}

export interface Demo {
  /** What the label says after "Demo · ". */
  label: string;
  View?: React.FC;
  on?: () => void | Promise<unknown>;
  off?: () => void;
}

const TONE = "#5fd4ff";

function Questions() {
  const list = React.useRef<HTMLOListElement>(null);
  const now = Date.now();
  const ask = (id: string, label: string, q: string, options: string[], at: number): AskItem => ({ kind: "ask", key: `demo-${id}`, at, who: { id: `demo_${id}`, label }, ask: { ask: q, recap: "", options, at } });
  const items: AskItem[] = [
    ask("shelf", "📚 SHELF", "Which shelf look?", ["A, the plain one", "B, with labels"], now - 120_000),
    ask("lamp", "🪔 LAMP", "Keep the warm light?", ["Keep it", "Cooler"], now - 60_000),
  ];
  const done: DoneItem = { kind: "done", key: "demo-done", at: now - 300_000, done: { key: "demo-done", id: "demo_icons", label: "🎨 ICONS", ask: "Colour the icons?", answer: "Yes, each its own", at: now - 300_000 } };
  return (
    <div style={{ position: "relative", width: 380 }}>
      <ol ref={list} style={{ display: "flex", flexDirection: "column", gap: 8, margin: 0, padding: "4px 40px 4px 4px", maxHeight: 260, overflow: "auto" }}>
        <AskDone item={done} tone={TONE} />
        {items.map((it) => <AskCard key={it.key} item={it} tone={TONE} busy="" onPress={() => {}} />)}
      </ol>
      <AskJump list={list} count={items.length} tone={TONE} onBottom={() => {}} />
    </div>
  );
}

export const DEMOS: Record<string, Demo> = {
  questions: { label: "two made-up questions and one answered, as they sit in the coordinator's conversation", View: Questions },
  livework: {
    label: "three made-up chats at work over your workspace",
    on: () => useLiveWork.setState({ demo: true, events: sampleEvents(), asks: sampleAsks(), readAt: Date.now() }),
    off: () => useLiveWork.setState({ demo: false, events: [], asks: [], readAt: 0 }),
  },
  pastepic: {
    label: "a made-up picture, as one you paste opens over your workspace (Remove takes it away)",
    on: () => pastePicOn(),
    off: () => { if (demoPic) { demoPic = false; discardPastePic(); } },
  },
  columns: {
    label: "two made-up pieces side by side (the board has none to show)",
    on: () => STEPS.columns!({ demo: true }),
    off: () => undoSteps(),
  },
};
