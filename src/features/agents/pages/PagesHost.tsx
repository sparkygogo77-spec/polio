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
import { ChevronDown, ChevronUp, X } from "lucide-react";
import { resolveRoute } from "@/core/registry";
import {
  closePage, isWorkspacePath, openPage, pickPage, showPages, useWorkspacePages, WorkspacePageContext,
} from "@/core/shell/workspacePages";
import { useRingKeys } from "@/core/ui/focusRing";
import { openDock, useAgents } from "../store";
import { useHome } from "@/features/home/store";
import { Workspace } from "@/features/studio/Workspace";

/** The page a tab shows, drawn by its route's own component. */
function PageBody({ path }: { path: string }) {
  const hit = resolveRoute(path);
  /* 🏠 HOMEFIX 3: a kept tab whose page is gone (Environments) closes itself: no tab ever opens on an empty page. */
  React.useEffect(() => { if (!hit) closePage(path); }, [hit, path]);
  if (!hit) return null;
  const C = hit.route.component;
  return <C path={path} params={hit.params} />;
}

const PAGES_VEIL_CSS = "[data-home-layer],[data-home-layer] *,[data-model-focus-stage]:not([data-workspace-pages] *){visibility:hidden!important}";

export function PagesHost() {
  const tabs = useWorkspacePages((s) => s.tabs);
  const active = useWorkspacePages((s) => s.active);
  const shown = useWorkspacePages((s) => s.shown);
  const home = useHome((s) => s.open);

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
   * 📄 PAPERVIEW2 (J, 4 Dec 2026, marked up: "put the swapper off to the side", "this library butto seems weird nad ot
   * of place"): the open pages are one narrow rail down the left edge, so the page in front has the whole height and
   * nothing stands behind it. WORKSPACE5's ring of far-back cards went with it (they also cost the frames). Alt + ← / →
   * still goes to the next page.
   */
  const turn = React.useCallback((by: 1 | -1) => {
    const s = useWorkspacePages.getState();
    const n = s.tabs.length;
    if (n < 2) return;
    const at = Math.max(0, s.tabs.findIndex((t) => t.path === s.active));
    pickPage(s.tabs[(at + by + n) % n]!.path);
  }, []);
  useRingKeys(shown && tabs.length >= 2, turn);

  /* The tabs are read from this browser: drawn after the first paint, so the server's page and the first client one match. */
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);

  /* Scroll-indicator state for the vertical tab rail so lower tabs (/oc-map, /learn) are never silently clipped off. */
  const railRef = React.useRef<HTMLDivElement | null>(null);
  const [railScroll, setRailScroll] = React.useState({ up: false, down: false });
  const syncRailScroll = React.useCallback(() => {
    const el = railRef.current;
    if (!el) return;
    const up = el.scrollTop > 4;
    const down = el.scrollTop + el.clientHeight < el.scrollHeight - 4;
    setRailScroll((prev) => (prev.up === up && prev.down === down ? prev : { up, down }));
  }, []);
  React.useLayoutEffect(() => {
    if (!mounted || !shown) return;
    const el = railRef.current;
    if (!el) return;
    syncRailScroll();
    const ro = new ResizeObserver(syncRailScroll);
    ro.observe(el);
    return () => ro.disconnect();
  }, [mounted, shown, tabs.length, syncRailScroll]);
  React.useEffect(() => {
    if (!mounted || !shown || !active) return;
    const el = railRef.current;
    if (!el) return;
    const activeTab = el.querySelector<HTMLElement>("[data-workspace-tab][data-on]");
    activeTab?.scrollIntoView?.({ block: "nearest" });
    syncRailScroll();
  }, [mounted, shown, active, tabs.length, syncRailScroll]);

  /* ⚡ BUILDERFAST: a page covers the whole column, so Home and the models under it are hidden, not only covered: their
     rings, glows and worlds stop (`watchInFrame` sees this style come and go) and are there again when it shuts. */
  const covers = mounted && shown && tabs.length > 0;
  React.useLayoutEffect(() => {
    if (!covers) return;
    const veil = document.createElement("style");
    veil.setAttribute("data-pages-veil", "");
    veil.textContent = PAGES_VEIL_CSS;
    document.head.append(veil);
    return () => veil.remove();
  }, [covers]);

  if (!tabs.length || !mounted) return null;
  if (!shown) {
    /* 📑 PROPERPAGES 2: on Home its own × stands here, and goes back to the page. */
    if (home) return null;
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
      style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: "var(--console-h, 0px)", zIndex: 46, display: "flex", flexDirection: "row", background: "#06030c", color: "var(--fg)" }}>
      {/* 📄 PAPERVIEW (J, 4 Dec: "like all workspaces should"): the board's own nebula under every page, never a page of its own. */}
      <Workspace />
      <div className="relative flex flex-none" style={{ width: 34 }}>
        <div ref={railRef} role="tablist" aria-orientation="vertical" data-workspace-tabs="" data-tabs-overflow={railScroll.up || railScroll.down ? "1" : "0"} className="no-bars"
          onScroll={syncRailScroll}
          onWheel={(e) => e.stopPropagation()}
          style={{ position: "relative", display: "flex", flexDirection: "column", gap: 6, padding: `${railScroll.up ? 22 : 6}px 3px ${railScroll.down ? 22 : 6}px`, width: 34, height: "100%", flex: "none", overflowY: "auto", overflowX: "hidden", scrollBehavior: "smooth", overscrollBehavior: "contain" }}>
          {tabs.map((t) => {
            const on = t.path === front.path;
            const name = t.owner ? `${t.title} · ${t.owner}` : t.title;
            return (
              <div key={t.path} data-workspace-tab={t.path} data-on={on ? "" : undefined}
                style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2, flex: "none", borderRadius: 8, padding: "8px 0 2px", background: on ? "var(--accent-soft, rgba(124,92,255,0.18))" : "transparent", border: "1px solid var(--border, rgba(255,255,255,0.12))" }}>
                <button type="button" role="tab" aria-selected={on} onClick={() => pickPage(t.path)} title={name}
                  className="appearance-none border-0 bg-transparent p-0 text-left [text-shadow:inherit] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
                  style={{ cursor: "pointer", fontSize: 12.5, writingMode: "vertical-rl", transform: "rotate(180deg)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxHeight: tabs.length > 6 ? Math.max(84, Math.floor(540 / tabs.length)) : 150 }}>
                  {t.title}
                </button>
                <button type="button" data-workspace-close={t.path} aria-label={`Close ${t.title}`} title="Close this page" onClick={() => closePage(t.path)}
                  className="appearance-none border-0 bg-transparent p-0 text-left [text-shadow:inherit] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
                  style={{ cursor: "pointer", display: "grid", placeItems: "center", width: 22, height: 22, borderRadius: 6, color: "var(--fg-muted)" }}>
                  <X style={{ width: 13, height: 13 }} />
                </button>
              </div>
            );
          })}
        </div>
        {railScroll.up && (
          <button type="button" data-workspace-tabs-scroll="up" aria-label="Scroll workspace tabs up" title="More open tabs above"
            onClick={() => railRef.current?.scrollBy({ top: -160, behavior: "smooth" })}
            style={{ position: "absolute", top: 0, left: 0, right: 0, height: 20, zIndex: 2, display: "grid", placeItems: "center", border: 0, padding: 0, cursor: "pointer", color: "var(--fg)", background: "linear-gradient(180deg, rgba(6,3,12,0.96) 55%, rgba(6,3,12,0))" }}>
            <ChevronUp style={{ width: 13, height: 13 }} />
          </button>
        )}
        {railScroll.down && (
          <button type="button" data-workspace-tabs-scroll="down" aria-label="Scroll workspace tabs down" title="More open tabs below"
            onClick={() => railRef.current?.scrollBy({ top: 160, behavior: "smooth" })}
            style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: 20, zIndex: 2, display: "grid", placeItems: "center", border: 0, padding: 0, cursor: "pointer", color: "var(--fg)", background: "linear-gradient(0deg, rgba(6,3,12,0.96) 55%, rgba(6,3,12,0))" }}>
            <ChevronDown style={{ width: 13, height: 13 }} />
          </button>
        )}
      </div>
      {/* Only the page in front is drawn: the others keep their place in the rail and read nothing meanwhile. */}
      <div style={{ flex: 1, minWidth: 0, minHeight: 0, position: "relative", overflow: "hidden" }}>
        <div key={front.path} data-workspace-page={front.path} data-workspace-owner={front.owner || undefined} style={{ position: "absolute", inset: 0, overflow: "auto" }}>
          <WorkspacePageContext.Provider value={front.path}>
            <PageBody path={front.path} />
          </WorkspacePageContext.Provider>
        </div>
      </div>
    </section>
  );
}
