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
import { openMod, useMod } from "@/features/hub/modStore";
import { openInterface } from "@/features/hub/InterfacePage";
import { openDock, useAgents } from "@/features/agents/store";
import { openMarkup } from "@/features/markup/store";
import { leaveHome } from "./store";
import { sandboxBehind } from "./boardShows";
import { openInSandbox } from "@/features/hub/sandui/OpenInSandbox";
import { PAGE_GROUPS, doorOf, otherRoutes, type BuilderPage, type PageGroup, type PageOpen } from "./pages";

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
  const sandboxUp = !!useSandbox.getState().view;
  /* 🏠 HOMEFLOAT: model work opens in the sandbox when one is up (J: "leaving all the model, animation, item work to the sandbox"). */
  if ("route" in o) { const inWorld = sandboxUp ? ({ "/mob": "mob", "/mobs": "mobs" } as Record<string, string>)[o.route] : undefined; if (inWorld) { openInSandbox(inWorld); return; } return go(o.route); }
  const modAt = (section: "models" | "animations" | "feed" | "questions") => { openInterface(null); openMod(MOD); useMod.setState({ section }); };
  switch (o.view) {
    case "board": return leaveHome(() => focusFloating(null));
    /* 🧯 AUDITFIX: Models was /models, which came straight back to Home: every model as a card; a press opens it in the workspace. */
    case "mod": case "models": return modAt("models");
    /* The sandbox opens round a creature: up already → show it; else the mod's cards, whose Open puts one in it. */
    case "sandbox": if (sandboxUp) return leaveHome(); if (!sandboxBehind()) modAt("models"); return;
    case "animmap": return openWideInSandbox("animmap", sandboxUp) ? leaveHome() : modAt("animations");
    case "modfeed": return modAt("feed");
    case "modquestions": return modAt("questions");
    case "console": case "tray": case "docs": openMod(null); return openInterface(o.view);
    /* 📈 USAGEGRAPH (J, 11 Dec: "it took me to this old page that shouldnt exist"): the docked C-Panel, never the old whole-screen manager. */
    case "manager": return leaveHome(() => { if (!useAgents.getState().open) openDock(); useAgents.setState({ manager: false }); });
    case "markup": return leaveHome(() => openMarkup());
  }
}

const press: React.CSSProperties = { cursor: "pointer", transition: "transform 90ms ease, border-color 120ms ease, background 120ms ease" };
const down = { onPointerDown: (e: React.PointerEvent<HTMLElement>) => { e.currentTarget.style.transform = "scale(0.97)"; }, onPointerUp: (e: React.PointerEvent<HTMLElement>) => { e.currentTarget.style.transform = ""; }, onPointerLeave: (e: React.PointerEvent<HTMLElement>) => { e.currentTarget.style.transform = ""; } };

function PageKey({ p, colour, door }: { p: BuilderPage; colour: string; door?: string | null }) {
  return (
    <button type="button" data-home-page={p.id} data-page-door={door === undefined ? undefined : door ?? ""} title={p.what} onClick={() => openOf(p.open)} {...down}
      onMouseEnter={(e) => { e.currentTarget.style.borderColor = colour; e.currentTarget.style.background = `${colour}14`; }}
      onMouseLeave={(e) => { e.currentTarget.style.borderColor = EDGE; e.currentTarget.style.background = "rgba(8,6,20,0.5)"; }}
      style={{ ...press, display: "flex", alignItems: "flex-start", gap: 10, padding: "8px 10px", borderRadius: 10, border: `1px solid ${EDGE}`, background: "rgba(8,6,20,0.5)", color: INK, textAlign: "left", minWidth: 0 }}>
      <span aria-hidden style={{ width: 26, flex: "none", font: `400 18px ${SANS}`, lineHeight: "22px", textAlign: "center" }}>{p.icon}</span>
      <span style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
        <span style={{ font: `700 13px ${SANS}` }}>{p.name}</span>
        <span style={{ color: DIM, font: `500 11px ${SANS}`, lineHeight: 1.35 }}>{p.what}</span>
        {door === undefined ? null : door
          ? <span style={{ color: colour, font: `600 10.5px ${SANS}` }}>Its key: {door}</span>
          : <span data-page-no-door="" style={{ alignSelf: "flex-start", marginTop: 2, padding: "1px 6px", borderRadius: 6, background: "rgba(255,122,89,0.16)", border: "1px solid #ff7a59", color: "#ffb09a", font: `700 10.5px ${SANS}` }}>No designated area yet: only Home and this grid open it</span>}
      </span>
    </button>
  );
}

/** Every group, with any route Home does not list yet under "Other pages". */
function useGroups(): PageGroup[] {
  return React.useMemo(() => {
    const others = otherRoutes(registry.routes);
    return others.length
      ? [...PAGE_GROUPS, { id: "other", label: "Other pages", colour: "#a9b6c8", pages: others.map((r) => ({ id: `route:${r.path}`, name: r.title, icon: "📄", what: r.path, open: { route: r.path } as PageOpen })) }]
      : PAGE_GROUPS;
  }, []);
}

/** 🏠 HOMEFLOAT (J: "I dont like having to scroll for the tabs below in home make them panes"): one category at a time, small keys, what each is for on hover. */
export function PagesPane() {
  const groups = useGroups();
  const [at, setAt] = React.useState("lanterns");
  const g = groups.find((x) => x.id === at) ?? groups[0]!;
  return (
    <section data-home-pages="" style={{ display: "flex", flexDirection: "column", gap: 10, padding: 12 }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
        {groups.map((x) => <button key={x.id} type="button" data-home-page-tab={x.id} aria-pressed={x.id === g.id} onClick={() => setAt(x.id)} {...down} style={{ ...press, height: 26, padding: "0 9px", borderRadius: 8, border: `1px solid ${x.id === g.id ? x.colour : EDGE}`, background: x.id === g.id ? `${x.colour}1c` : "transparent", color: x.id === g.id ? x.colour : DIM, font: `700 11px ${SANS}` }}>{x.label}</button>)}
      </div>
      <div data-home-page-group={g.id} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(118px, 1fr))", gap: 6 }}>
        {g.pages.map((p) => (
          <button key={p.id} type="button" data-home-page={p.id} title={p.what} onClick={() => openOf(p.open)} {...down}
            style={{ ...press, display: "flex", alignItems: "center", gap: 7, height: 34, padding: "0 8px", borderRadius: 9, border: `1px solid ${EDGE}`, background: "rgba(8,6,20,0.5)", color: INK, font: `600 11.5px ${SANS}`, minWidth: 0, textAlign: "left" }}>
            <span aria-hidden>{p.icon}</span><span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{p.name}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

/** Every page, in its category: one tier on Home under My projects. */
export function AllPages() {
  const groups = useGroups();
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

/**
 * 🔲 USAGEGRAPH (J, 11 Dec 2026: "i need every page in the builder to be accessible in a grid of buttons so i can
 * manage the builder itself better, put them all under builder tho"; "every page that doesnt have a designated area to
 * be pointed out"): /builder/pages. Every page as one key in a grid, grouped as on Home, each saying where its own key
 * lives; a page with none says so in orange, and the count of those sits at the top.
 */
export function BuilderPagesGrid() {
  const groups = useGroups();
  const nav = React.useMemo(() => new Set(registry.nav.map((n) => n.href)), []);
  const all = groups.flatMap((g) => g.pages.map((p) => ({ p, g, door: doorOf(p, nav) })));
  const lost = all.filter((x) => !x.door);
  const [only, setOnly] = React.useState(false);
  const shown = only ? lost : all;
  return (
    <section data-builder-pages={all.length} data-builder-pages-lost={lost.length} style={{ display: "flex", flexDirection: "column", gap: 12, padding: "16px 22px 24px", color: INK }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 12, flexWrap: "wrap" }}>
        <h2 style={{ margin: 0, font: `800 17px ${SANS}` }}>Builder pages</h2>
        <span style={{ color: DIM, font: `500 12px ${SANS}` }}>{all.length} pages · <b style={{ color: lost.length ? "#ffb09a" : DIM }}>{lost.length} with no designated area</b></span>
        <span style={{ marginLeft: "auto", display: "inline-flex", gap: 6 }}>
          {[false, true].map((v) => (
            <button key={String(v)} type="button" data-builder-pages-only={v ? "lost" : "all"} aria-pressed={only === v} onClick={() => setOnly(v)} {...down}
              style={{ ...press, height: 26, padding: "0 10px", borderRadius: 8, border: `1px solid ${only === v ? INK : EDGE}`, background: only === v ? "rgba(255,255,255,0.1)" : "transparent", color: INK, font: `700 12px ${SANS}` }}>
              {v ? "Only those with no area" : "Every page"}
            </button>
          ))}
        </span>
      </div>
      <div data-builder-pages-grid="" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 8 }}>
        {shown.map(({ p, g, door }) => <PageKey key={p.id} p={p} colour={g.colour} door={door} />)}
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
