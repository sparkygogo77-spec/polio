"use client";
/**
 * The coordinator panel's mock page (`/showcase/agents-panel`): the void in its three looks and the finished-work
 * page, drawn from a made-up feed (`fixture.ts`), so they can be judged before LEFTDOCK wires them into the Builder.
 * `?look=pour` (or rim, ember) shows one look alone at the panel's size; `?only=products` the products page alone.
 * `?w=660&h=760` sizes the panel. "Add a message" writes a new coordinator message, to see the void stick to the bottom.
 */
import * as React from "react";
import type { RouteProps } from "@/core/types";
import { readFeed } from "../lanes";
import { RANK_COLOURS } from "../manager";
import { FIXTURE_COORD_ID, FIXTURE_COORD_ROW, FIXTURE_RAW } from "./fixture";
import { MessageVoid } from "./MessageVoid";
import { AgentsLeftPanel } from "../AgentsLeft";
import { openDock, useAgents } from "../store";
import { ProductsPage } from "./ProductsPage";
import { LOOK_WORDS, VOID_LOOKS, withWholeLines, type VoidLook } from "./voidFeed";

const mono = "ui-monospace, 'JetBrains Mono', Menlo, Consolas, monospace";

export function PanelMockPage(_: RouteProps) {
  const feed = React.useMemo(() => readFeed(FIXTURE_RAW)!, []);
  const [added, setAdded] = React.useState<{ at: string; text: string }[]>([]);
  const [q, setQ] = React.useState<{ look: VoidLook | null; only: string; colour: number; w: number; h: number; ready: boolean }>({ look: null, only: "", colour: 0, w: 380, h: 640, ready: false });
  React.useEffect(() => {
    const s = new URLSearchParams(window.location.search);
    const look = s.get("look") as VoidLook | null;
    setQ({ look: look && VOID_LOOKS.includes(look) ? look : null, only: s.get("only") ?? "", colour: Number(s.get("colour") ?? 0) || 0, w: Number(s.get("w")) || 380, h: Number(s.get("h")) || 640, ready: true });
  }, []);
  const chat = feed.coordinators[0]!.chats.find((x) => x.id === FIXTURE_COORD_ID)!;
  const coord = React.useMemo(() => {
    const c = withWholeLines(chat, FIXTURE_COORD_ROW);
    return { ...c, messages: [...(c.messages ?? []), ...added] };
  }, [chat, added]);
  const colour = RANK_COLOURS[q.colour % RANK_COLOURS.length]!;
  const add = () => setAdded((a) => [...a, { at: new Date(Date.UTC(2026, 10, 15, 13, a.length)).toISOString(), text: `New message ${a.length + 1}: a lane finished and its merge request is queued.` }]);
  const panel: React.CSSProperties = { width: q.w, height: q.h, flex: "0 0 auto", border: `7px solid ${colour.outer}`, borderRadius: 14, boxShadow: `0 0 0 3px ${colour.inner}` };

  if (!q.ready) return <div style={{ minHeight: "100vh", background: "#06030c" }} />;
  /* QUOTE: `?only=left` is the real left panel, docked, reading the feed like the Builder does (the tests fake the Helper). */
  if (q.only === "left") return <LeftOnly h={q.h} collapsed={new URLSearchParams(window.location.search).get("collapsed") !== "0"} />;
  if (q.only === "products") return <div data-mock-ready="" style={{ padding: 16, background: "#06030c", minHeight: "100vh" }}><ProductsPage coord={coord} feed={feed} colour={colour} priv={false} base="" style={{ ...panel, width: 420 }} /></div>;
  const looks = q.look ? [q.look] : VOID_LOOKS;
  return (
    <div data-panel-mock="" data-mock-ready="" style={{ minHeight: "100vh", padding: 16, background: "#06030c", color: "#f6f1ff", fontFamily: mono }}>
      <p style={{ margin: "0 0 10px", fontSize: 12.5 }}>
        Coordinator panel mock: the void in {looks.length === 1 ? "one look" : "three looks"} and the finished-work page, from a made-up feed.{" "}
        <button type="button" data-mock-add="" onClick={add} style={{ padding: "2px 10px", borderRadius: 6, border: "1px solid rgba(255,255,255,.35)" }}>Add a message</button>
      </p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 18, alignItems: "flex-start" }}>
        {looks.map((look) => (
          <figure key={look} data-mock-look={look} style={{ margin: 0, display: "flex", flexDirection: "column", gap: 6 }}>
            <MessageVoid coord={coord} feed={feed} colour={colour} priv={false} look={look} style={panel} />
            <figcaption style={{ width: q.w, fontSize: 11.5, color: "#d9d0ee" }}>{LOOK_WORDS[look]}</figcaption>
          </figure>
        ))}
        {q.look ? null : <ProductsPage coord={coord} feed={feed} colour={colour} priv={false} base="" style={{ ...panel, width: 420 }} />}
      </div>
    </div>
  );
}

function LeftOnly({ h, collapsed }: { h: number; collapsed: boolean }) {
  /* The view (Messages or Every chat) is set before the panel mounts: the manager reads it once. */
  const [ready, setReady] = React.useState(false);
  React.useEffect(() => { try { localStorage.setItem("polio.agents.collapsed", JSON.stringify({ on: collapsed })); } catch { /* default */ } openDock(); useAgents.setState({ left: "" }); setReady(true); }, [collapsed]);
  if (!ready) return null;
  return <div data-mock-ready="" data-mock-left="" style={{ display: "flex", height: h, marginTop: "var(--topbar-h, 48px)", background: "#06030c" }}><AgentsLeftPanel /></div>;
}
