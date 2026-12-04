"use client";
/**
 * 🪟 WORKSPACE4 (J, 1 Dec 2026: "I want EVERY SINGLE WORKSPACE WE ARE WORKING ON TO OPEN BESIDE THE COORDINATOR IN A
 * WORKSPACE THAT IS CLOSABLE SO I CAN EDIT ... BY MARKUP OR THE SELECT CROSSHAIR").
 *
 * The Builder's one host for pages (`core/shell/workspacePages.ts`): it stands over the board's column, right of the
 * coordinator column, which stays where it is and usable. Each page is a tab with its own ×, the only way to close it
 * (J, 1 Dec ~19:30: "esc shouldn't close out my workspace, it was meant to back me out of markup / colour round": Esc
 * is left to Mark up, the crosshair and rounds); the last one closed gives the board back. Mark up and the crosshair work on it as on the rest of the
 * Builder, and a page that names its chat (`useWorkspaceOwner`) has its marks sent for that chat.
 *
 * A link to a workspace page pressed anywhere in the Builder opens here instead of leaving the Builder. Another view
 * taking the workspace (a round, the Library, a model) hides the pages; the "pages" chip brings them back.
 */
import * as React from "react";
import { X } from "lucide-react";
import { resolveRoute } from "@/core/registry";
import {
  closePage, isWorkspacePath, openPage, pickPage, showPages, useWorkspacePages, WorkspacePageContext,
} from "@/core/shell/workspacePages";
import { ringShown, ringSpot, ringStyle, ringWheel, useRingKeys } from "@/core/ui/focusRing";
import { openDock, useAgents } from "../store";
import { Workspace } from "@/features/studio/Workspace";

/** The page a tab shows, drawn by its route's own component. */
function PageBody({ path }: { path: string }) {
  const hit = resolveRoute(path);
  if (!hit) return <div style={{ padding: 24, color: "var(--fg-muted)" }}>Nothing lives at {path} any more: close this tab.</div>;
  const C = hit.route.component;
  return <C path={path} params={hit.params} />;
}

export function PagesHost() {
  const tabs = useWorkspacePages((s) => s.tabs);
  const active = useWorkspacePages((s) => s.active);
  const shown = useWorkspacePages((s) => s.shown);

  React.useEffect(() => {
    /* Opening a page puts the coordinator column beside it. */
    const beside = () => { if (!useAgents.getState().open) openDock(); };
    if (useWorkspacePages.getState().shown && Date.now() - (useWorkspacePages.getState().opened ?? 0) < 15_000) beside();
    const off = useWorkspacePages.subscribe((s, prev) => { if (s.shown && (s.opened ?? 0) !== (prev.opened ?? 0)) beside(); });
    /* A link to a workspace page opens it here, in the Builder, rather than loading a page of its own. */
    const click = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      let u: URL;
      try { u = new URL(a.href, window.location.href); } catch { return; }
      if (u.origin !== window.location.origin || u.searchParams.get("full") === "1" || !isWorkspacePath(u.pathname)) return;
      e.preventDefault();
      e.stopPropagation();
      openPage(u.pathname);
    };
    document.addEventListener("click", click, true);
    return () => { off(); document.removeEventListener("click", click, true); };
  }, []);

  /*
   * 🪟 WORKSPACE5 (J, 1 Dec 2026: "I only want THREE on one screen max … to view or manipulate another you cycle to it"):
   * two pages or more stand as a ring (`core/ui/focusRing.ts`): the one in front takes most of the view, the tabs either
   * side of it stand far back as dim cards (not drawn: they read nothing), Alt + ← / →, the wheel or a press on a card
   * turns it. The tab strip stays.
   */
  const turn = React.useCallback((by: 1 | -1) => {
    const s = useWorkspacePages.getState();
    const n = s.tabs.length;
    if (n < 2) return;
    const at = Math.max(0, s.tabs.findIndex((t) => t.path === s.active));
    pickPage(s.tabs[(at + by + n) % n]!.path);
  }, []);
  useRingKeys(shown && tabs.length >= 2, turn);
  const toward = React.useMemo(() => ringWheel(turn), [turn]);

  /* The tabs are read from this browser: drawn after the first paint, so the server's page and the first client one match. */
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);

  if (!tabs.length || !mounted) return null;
  if (!shown) {
    return (
      <button type="button" data-workspace-pages-back="" onClick={() => showPages(true)} title="Bring the open pages back into the workspace"
        style={{ position: "absolute", top: 8, right: 10, zIndex: 46, padding: "4px 10px", borderRadius: 999, border: "1px solid var(--border, rgba(255,255,255,0.18))", background: "var(--bg)", color: "var(--fg)", fontSize: 12, cursor: "pointer" }}>
        {tabs.length} {tabs.length === 1 ? "page" : "pages"} open
      </button>
    );
  }
  const front = tabs.find((t) => t.path === active) ?? tabs[0]!;
  const at = tabs.indexOf(front);
  const ring = tabs.length >= 2;
  return (
    <section data-workspace-pages="" aria-label="Pages in the workspace"
      style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: "var(--console-h, 0px)", zIndex: 46, display: "flex", flexDirection: "column", background: "#06030c", color: "var(--fg)" }}>
      {/* 📄 PAPERVIEW (J, 4 Dec: "like all workspaces should"): the board's own nebula under every page, never a page of its own. */}
      <Workspace />
      <div role="tablist" data-workspace-tabs="" style={{ position: "relative", display: "flex", gap: 4, padding: "6px 8px 0", borderBottom: "1px solid var(--border, rgba(255,255,255,0.12))", overflowX: "auto", flex: "none" }}>
        {tabs.map((t) => {
          const on = t.path === front.path;
          return (
            <div key={t.path} data-workspace-tab={t.path} data-on={on ? "" : undefined}
              style={{ display: "flex", alignItems: "center", gap: 2, maxWidth: 280, borderRadius: "8px 8px 0 0", padding: "0 2px 0 10px", background: on ? "var(--accent-soft, rgba(124,92,255,0.18))" : "transparent", border: "1px solid var(--border, rgba(255,255,255,0.12))", borderBottom: "none" }}>
              <button type="button" role="tab" aria-selected={on} onClick={() => pickPage(t.path)} title={t.path}
                style={{ all: "unset", cursor: "pointer", fontSize: 12.5, padding: "6px 0", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", minWidth: 0 }}>
                {t.title}{t.owner ? <span style={{ color: "var(--fg-muted)" }}> · {t.owner}</span> : null}
              </button>
              <button type="button" data-workspace-close={t.path} aria-label={`Close ${t.title}`} title="Close this page" onClick={() => closePage(t.path)}
                style={{ all: "unset", cursor: "pointer", display: "grid", placeItems: "center", width: 22, height: 22, borderRadius: 6, color: "var(--fg-muted)" }}>
                <X style={{ width: 13, height: 13 }} />
              </button>
            </div>
          );
        })}
      </div>
      {/* Only the page in front is drawn: the others keep their place in the tabs and read nothing meanwhile. */}
      <div data-workspace-ring={ring ? at : undefined} style={{ flex: 1, minHeight: 0, position: "relative", overflow: "hidden" }}>
        {ring ? tabs.map((t, i) => {
          const d = ringSpot(i, at, tabs.length);
          if (d === 0 || !ringShown(d)) return null;
          return (
            <button key={t.path} type="button" data-ring-card={t.path} data-ring-spot={d} aria-label={`Bring ${t.title} to the front`}
              title={`${t.title}: press to bring it to the front (Alt + ← / → turns the ring)`}
              onClick={() => pickPage(t.path)} onWheel={() => toward(d)}
              style={{ ...ringStyle(d), position: "absolute", cursor: "pointer", borderRadius: 12, border: "1px solid var(--border, rgba(255,255,255,0.14))", background: "var(--bg-subtle, rgba(255,255,255,0.04))", color: "var(--fg)", display: "flex", alignItems: "flex-start", justifyContent: "center", padding: 28, fontSize: 30, fontWeight: 600, overflow: "hidden" }}>
              <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "100%" }}>{t.title}</span>
            </button>
          );
        }) : null}
        <div key={front.path} data-workspace-page={front.path} data-workspace-owner={front.owner || undefined} data-ring-spot={ring ? 0 : undefined}
          style={ring ? { ...ringStyle(0), position: "absolute", overflow: "auto", borderRadius: 12, border: "1px solid var(--border, rgba(255,255,255,0.14))", boxShadow: "0 18px 60px rgba(0,0,0,.45)" } : { position: "absolute", inset: 0, overflow: "auto" }}>
          <WorkspacePageContext.Provider value={front.path}>
            <PageBody path={front.path} />
          </WorkspacePageContext.Provider>
        </div>
      </div>
    </section>
  );
}
