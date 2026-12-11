"use client";
/**
 * 🏠 HOMEHUB: every page of the Builder on Home, in categories, each with what it is for (`pages.ts` has J's words
 * and the list). A press opens the page; the Lantern Ring mod's own pages (sandbox, animation map, feed) open in the
 * mod here in Home, or over the sandbox when one is up.
 */
import * as React from "react";
import { registry } from "@/core/registry";
import { openPage, isWorkspacePath } from "@/core/shell/workspacePages";
import { focusFloating } from "@/features/models/float/store";
import { useSandbox } from "@/features/creatures/sandbox";
import { openWideInSandbox } from "@/features/hub/pane/panels";
import { openMod, useMod } from "@/features/hub/ModPage";
import { openInterface } from "@/features/hub/InterfacePage";
import { openManager } from "@/features/agents/store";
import { openMarkup } from "@/features/markup/store";
import { openGraphs } from "@/features/agents/graphs/GraphsPage";
import { openUsage } from "@/features/usage/UsageStrip";
import { leaveHome } from "./store";
import { PAGE_GROUPS, otherRoutes, type BuilderPage, type PageOpen } from "./pages";

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.16)";
const SANS = "Inter, system-ui, sans-serif";
const MOD = "lanterns";

/** A page that is not a workspace tab is its own address: the browser goes there (Home closes on the way). */
function go(path: string) {
  if (isWorkspacePath(path)) { leaveHome(() => openPage(path)); return; }
  leaveHome(() => { window.location.assign(path); });
}

/** Open one of the Builder's pages the way its key on Home does (What's new uses it to take J to a line's place). */
export const openBuilderPage = (o: PageOpen) => openOf(o);
function openOf(o: PageOpen) {
  if ("route" in o) return go(o.route);
  const sandboxUp = !!useSandbox.getState().view;
  const modAt = (section: "models" | "animations" | "feed" | "questions") => { openInterface(null); openMod(MOD); useMod.setState({ section }); };
  switch (o.view) {
    case "board": return leaveHome(() => focusFloating(null));
    case "mod": return modAt("models");
    /* The sandbox opens round a creature: up already → show it; else the mod's cards, whose Open puts one in it. */
    case "sandbox": return sandboxUp ? leaveHome() : modAt("models");
    case "animmap": return openWideInSandbox("animmap", sandboxUp) ? leaveHome() : modAt("animations");
    case "modfeed": return modAt("feed");
    case "modquestions": return modAt("questions");
    case "console": case "tray": openMod(null); return openInterface(o.view);
    case "manager": return leaveHome(() => openManager());
    case "markup": return leaveHome(() => openMarkup());
    case "graphs": return leaveHome(() => { openManager(); openGraphs(true); });
    case "usage": return leaveHome(() => { openManager(); openUsage("all"); });
  }
}

const press: React.CSSProperties = { cursor: "pointer", transition: "transform 90ms ease, border-color 120ms ease, background 120ms ease" };
const down = { onPointerDown: (e: React.PointerEvent<HTMLElement>) => { e.currentTarget.style.transform = "scale(0.97)"; }, onPointerUp: (e: React.PointerEvent<HTMLElement>) => { e.currentTarget.style.transform = ""; }, onPointerLeave: (e: React.PointerEvent<HTMLElement>) => { e.currentTarget.style.transform = ""; } };

function PageKey({ p, colour }: { p: BuilderPage; colour: string }) {
  return (
    <button type="button" data-home-page={p.id} title={p.what} onClick={() => openOf(p.open)} {...down}
      onMouseEnter={(e) => { e.currentTarget.style.borderColor = colour; e.currentTarget.style.background = `${colour}14`; }}
      onMouseLeave={(e) => { e.currentTarget.style.borderColor = EDGE; e.currentTarget.style.background = "rgba(8,6,20,0.5)"; }}
      style={{ ...press, display: "flex", alignItems: "flex-start", gap: 10, padding: "8px 10px", borderRadius: 10, border: `1px solid ${EDGE}`, background: "rgba(8,6,20,0.5)", color: INK, textAlign: "left", minWidth: 0 }}>
      <span aria-hidden style={{ width: 26, flex: "none", font: `400 18px ${SANS}`, lineHeight: "22px", textAlign: "center" }}>{p.icon}</span>
      <span style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
        <span style={{ font: `700 13px ${SANS}` }}>{p.name}</span>
        <span style={{ color: DIM, font: `500 11px ${SANS}`, lineHeight: 1.35 }}>{p.what}</span>
      </span>
    </button>
  );
}

/** Every page, in its category: one tier on Home under My projects. */
export function AllPages() {
  const others = React.useMemo(() => otherRoutes(registry.routes), []);
  const groups = others.length
    ? [...PAGE_GROUPS, { id: "other", label: "Other pages", colour: "#a9b6c8", pages: others.map((r) => ({ id: `route:${r.path}`, name: r.title, icon: "📄", what: r.path, open: { route: r.path } as PageOpen })) }]
    : PAGE_GROUPS;
  return (
    <section data-home-pages="" style={{ display: "flex", flexDirection: "column", gap: 12, padding: "10px 36px 6px" }}>
      <span style={{ color: DIM, font: `700 11px ${SANS}`, letterSpacing: 1.2, textTransform: "uppercase" }}>Every page</span>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 12, alignItems: "start" }}>
        {groups.map((g) => (
          <div key={g.id} data-home-page-group={g.id} style={{ display: "flex", flexDirection: "column", gap: 8, padding: 12, borderRadius: 12, border: `1px solid ${EDGE}`, boxShadow: `inset 0 3px 0 ${g.colour}`, background: "rgba(10,8,26,0.42)", minWidth: 0 }}>
            <span style={{ color: g.colour, font: `800 13px ${SANS}` }}>{g.label}</span>
            {g.pages.map((p) => <PageKey key={p.id} p={p} colour={g.colour} />)}
          </div>
        ))}
      </div>
    </section>
  );
}

if (typeof window !== "undefined") {
  (window as unknown as { __homePages?: unknown }).__homePages = {
    list: () => [...document.querySelectorAll("[data-home-page]")].map((e) => e.getAttribute("data-home-page")),
    groups: () => [...document.querySelectorAll("[data-home-page-group]")].map((e) => e.getAttribute("data-home-page-group")),
  };
}
