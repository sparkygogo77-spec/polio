"use client";
/**
 * 🪟 WORKSPACE4 (J, 1 Dec 2026: "I want EVERY SINGLE WORKSPACE WE ARE WORKING ON TO OPEN BESIDE THE COORDINATOR IN A
 * WORKSPACE THAT IS CLOSABLE SO I CAN EDIT ... BY MARKUP OR THE SELECT CROSSHAIR").
 *
 * The Builder's one host for pages (`core/shell/workspacePages.ts`): it stands over the board's column, right of the
 * coordinator column, which stays where it is and usable. Each page is a tab with its own ×; Esc closes the one in
 * front; the last one closed gives the board back. Mark up and the crosshair work on it as on the rest of the
 * Builder, and a page that names its chat (`useWorkspaceOwner`) has its marks sent for that chat.
 *
 * A link to a workspace page pressed anywhere in the Builder opens here instead of leaving the Builder. Another view
 * taking the workspace (a round, the Library, a model) hides the pages; the "pages" chip brings them back.
 */
import * as React from "react";
import { X } from "lucide-react";
import { resolveRoute } from "@/core/registry";
import { isTypingTarget } from "@/core/lib/env";
import {
  closePage, isWorkspacePath, openPage, pickPage, showPages, useWorkspacePages, WorkspacePageContext,
} from "@/core/shell/workspacePages";
import { useMarkup } from "@/features/markup/store";
import { usePick } from "@/features/studio/interface/pick/PickMode";
import { openDock, useAgents } from "../store";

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
    /* Esc closes the page in front, unless Mark up, the crosshair or a box being typed in has it. */
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented || isTypingTarget(e.target)) return;
      const s = useWorkspacePages.getState();
      if (!s.shown || !s.active || useMarkup.getState().on || usePick.getState().on) return;
      e.preventDefault();
      closePage(s.active);
    };
    document.addEventListener("click", click, true);
    window.addEventListener("keydown", key);
    return () => { off(); document.removeEventListener("click", click, true); window.removeEventListener("keydown", key); };
  }, []);

  if (!tabs.length) return null;
  if (!shown) {
    return (
      <button type="button" data-workspace-pages-back="" onClick={() => showPages(true)} title="Bring the open pages back into the workspace"
        style={{ position: "absolute", top: 8, right: 10, zIndex: 46, padding: "4px 10px", borderRadius: 999, border: "1px solid var(--border, rgba(255,255,255,0.18))", background: "var(--bg)", color: "var(--fg)", fontSize: 12, cursor: "pointer" }}>
        {tabs.length} {tabs.length === 1 ? "page" : "pages"} open
      </button>
    );
  }
  const front = tabs.find((t) => t.path === active) ?? tabs[0]!;
  return (
    <section data-workspace-pages="" aria-label="Pages in the workspace"
      style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: "var(--console-h, 0px)", zIndex: 46, display: "flex", flexDirection: "column", background: "var(--bg)", color: "var(--fg)" }}>
      <div role="tablist" data-workspace-tabs="" style={{ display: "flex", gap: 4, padding: "6px 8px 0", borderBottom: "1px solid var(--border, rgba(255,255,255,0.12))", overflowX: "auto", flex: "none" }}>
        {tabs.map((t) => {
          const on = t.path === front.path;
          return (
            <div key={t.path} data-workspace-tab={t.path} data-on={on ? "" : undefined}
              style={{ display: "flex", alignItems: "center", gap: 2, maxWidth: 280, borderRadius: "8px 8px 0 0", padding: "0 2px 0 10px", background: on ? "var(--accent-soft, rgba(124,92,255,0.18))" : "transparent", border: "1px solid var(--border, rgba(255,255,255,0.12))", borderBottom: "none" }}>
              <button type="button" role="tab" aria-selected={on} onClick={() => pickPage(t.path)} title={t.path}
                style={{ all: "unset", cursor: "pointer", fontSize: 12.5, padding: "6px 0", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", minWidth: 0 }}>
                {t.title}{t.owner ? <span style={{ color: "var(--fg-muted)" }}> · {t.owner}</span> : null}
              </button>
              <button type="button" data-workspace-close={t.path} aria-label={`Close ${t.title}`} title="Close (Esc)" onClick={() => closePage(t.path)}
                style={{ all: "unset", cursor: "pointer", display: "grid", placeItems: "center", width: 22, height: 22, borderRadius: 6, color: "var(--fg-muted)" }}>
                <X style={{ width: 13, height: 13 }} />
              </button>
            </div>
          );
        })}
      </div>
      {/* Only the page in front is drawn: the others keep their place in the tabs and read nothing meanwhile. */}
      <div key={front.path} data-workspace-page={front.path} data-workspace-owner={front.owner || undefined} style={{ flex: 1, minHeight: 0, overflow: "auto", position: "relative" }}>
        <WorkspacePageContext.Provider value={front.path}>
          <PageBody path={front.path} />
        </WorkspacePageContext.Provider>
      </div>
    </section>
  );
}
