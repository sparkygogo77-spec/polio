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
  columns: {
    label: "two made-up pieces side by side (the board has none to show)",
    on: () => STEPS.columns!({ demo: true }),
    off: () => undoSteps(),
  },
};
