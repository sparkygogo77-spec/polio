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
import { KIND_NAME, sampleKind, type DemoFor, type SampleKind } from "./sampleKind";
export { sampleKind, type DemoFor } from "./sampleKind";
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
  label: string | ((it: DemoFor) => string);
  View?: React.FC<{ it?: DemoFor }>;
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

/** A blocky creature (cube body, cube head, pixel face) standing in a strip of made-up sea. */
function Creature() {
  const px = (c: string) => ({ background: c, boxShadow: "inset -3px -3px 0 rgba(0,0,0,0.25)" });
  return (
    <div aria-hidden style={{ position: "relative", height: 70, borderRadius: 6, overflow: "hidden", background: "linear-gradient(#1b2a44 0 55%, #1f6f8b 55%)" }}>
      <div className="mn-bob" style={{ position: "absolute", left: 40, top: 14, width: 64, height: 44 }}>
        <div style={{ position: "absolute", left: 0, top: 14, width: 44, height: 26, ...px("#5a8a3a") }} />
        <div style={{ position: "absolute", left: 36, top: 2, width: 26, height: 26, ...px("#6fa246") }} />
        <div style={{ position: "absolute", left: 48, top: 10, width: 5, height: 5, background: "#111" }} />
        <div style={{ position: "absolute", left: 56, top: 10, width: 5, height: 5, background: "#111" }} />
        {[4, 30].map((x) => <div key={x} style={{ position: "absolute", left: x, top: 38, width: 8, height: 8, ...px("#3e6528") }} />)}
      </div>
    </div>
  );
}

function Row({ kind, lit, it, children }: { kind: SampleKind; lit: boolean; it?: DemoFor; children: React.ReactNode }) {
  return (
    <li data-merge-news-sample-row={kind} data-lit={lit ? "1" : "0"} style={{ listStyle: "none", padding: 8, borderRadius: 6, border: `1px ${lit ? "solid" : "dashed"} ${lit ? TONE : "rgba(255,255,255,0.15)"}`, opacity: lit ? 1 : 0.55 }}>
      <div style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: 0.4, color: lit ? TONE : undefined, marginBottom: 4 }}>{KIND_NAME[kind]}</div>
      {children}
      {lit && it ? <div style={{ marginTop: 6, fontSize: 12 }}>Here is where this shows: <b>{it.words}</b></div> : null}
    </li>
  );
}

/** The made-up feed: a question, a note, a chat at work, a creature; the line's kind first and lit. */
function Sample({ it }: { it?: DemoFor }) {
  const now = React.useMemo(() => Date.now(), []);
  const kind = (it && sampleKind(it)) ?? "running";
  const ask: AskItem = { kind: "ask", key: "demo-sample", at: now - 90_000, who: { id: "demo_shelf", label: "📚 SHELF" }, ask: { ask: "Which shelf look?", recap: "", options: ["A, the plain one", "B, with labels"], at: now - 90_000 } };
  const rows: Record<SampleKind, React.ReactNode> = {
    question: <AskCard item={ask} tone={TONE} busy="" onPress={() => {}} />,
    note: <div style={{ fontSize: 13 }}>📝 <b>🪔 LAMP</b>: the warm light stays; the shelf labels are next.</div>,
    running: (
      <div style={{ fontSize: 13, display: "flex", alignItems: "center", gap: 6 }}>
        <span className="mn-dot" style={{ width: 8, height: 8, borderRadius: 4, background: "#3fd47a", flex: "none" }} />
        <span><b>🎨 ICONS</b> is editing <code>MarkupButton.tsx</code> · 2 lines in, 1 out · 1.2k tokens</span>
      </div>
    ),
    creature: <Creature />,
  };
  const order = [kind, ...(["question", "note", "running", "creature"] as const).filter((k) => k !== kind)];
  return (
    <div data-merge-news-sample={kind} style={{ width: 380 }}>
      <style>{"@keyframes mn-bob{50%{transform:translateY(-3px)}}@keyframes mn-blink{50%{opacity:.3}}.mn-bob{animation:mn-bob 1.2s steps(2) infinite}.mn-dot{animation:mn-blink 1s infinite}@media (prefers-reduced-motion: reduce){.mn-bob,.mn-dot{animation:none}}"}</style>
      <ol style={{ display: "flex", flexDirection: "column", gap: 6, margin: 0, padding: 0, maxHeight: 340, overflow: "auto" }}>
        {order.map((k) => <Row key={k} kind={k} lit={k === kind} it={it}>{rows[k]}</Row>)}
      </ol>
    </div>
  );
}

export const DEMOS: Record<string, Demo> = {
  sample: { label: (it) => `${KIND_NAME[sampleKind(it) ?? "running"]}, made up: none on this PC right now`, View: Sample },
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
