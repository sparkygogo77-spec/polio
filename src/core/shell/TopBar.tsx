"use client";
import * as React from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import { isWorkspacePath, openPage } from "./workspacePages";
import { Moon, MoreHorizontal, Search, Settings, Sparkle, Sun } from "lucide-react";
import { registry, resolveRoute } from "@/core/registry";
import { Guarded } from "./Guarded";
import { useActions } from "@/core/actions";
import { useUi } from "@/core/ui-state/store";
import { useSetting, useSettingValue } from "@/core/settings/useSetting";
import { cn } from "@/core/lib/cn";
import { play } from "@/core/audio/engine";
import { Button } from "@/core/ui/button";
import { Tooltip } from "@/core/ui/tooltip";
import { Kbd } from "@/core/ui/kbd";
import { setBackdrop, useBackdrop } from "@/core/ui-state/backdrop";
import { Badge } from "@/core/ui/badge";

export function TopBar() {
  const pathname = usePathname();
  const ctx = useActions();
  const panels = useUi((s) => s.panels);
  const [mode, setMode] = useSetting<string>("appearance.mode");
  const topTabs = useSettingValue<boolean>("appearance.topTabs");
  const router = useRouter();
  /* Only what belongs on this page: the open site's controls stay in the Builder. */
  /* 🖼 PASTEPIC2: `/home` is the Builder with Home up (every reload lands there), so the Builder's own items (Mark up…)
     belong on it too: without this, putting Home away after a reload left the board with no Mark up at all. */
  const items = registry.topBarItems.filter((i) => i.shows(pathname === "/home" ? "/builder" : pathname));
  const tabs = registry.nav.filter((n) => n.placement !== "side");
  const ownSearch = !!resolveRoute(pathname)?.route.ownSearch;
  const dark = mode !== "light";

  return (
    <header data-app-topbar="" className="relative z-[56] flex h-(--topbar-h) shrink-0 items-center gap-2 border-b border-border glass px-2">
      {/*
        No wordmark.
        
        It sat top left saying the name of the tool you were already inside,
        beside a tab row that has gone and above a bar that says which site is
        open. The way home is the Builds button at the head of that bar.

        What a page puts first goes first, at the far left (`slot: "lead"`):
        on the Builder that is the site's mark, Builds and the Agents key,
        where J dropped them in his Mark up of 17 Nov 2026.
      */}
      {items.some((i) => i.slot === "lead") ? (
        <div data-topbar-lead="" className="flex shrink-0 items-center gap-1">
          {items.filter((i) => i.slot === "lead").map((i) => (
            <Guarded key={i.id} id={i.id}><i.component /></Guarded>
          ))}
        </div>
      ) : null}

      {/* 🧭 ONEBAR (J, 2 Dec 2026: "convert the two top bars we have into one"): the Builder's page bar puts its
          navigation here (Home, the site, the pages, Panels) and its other tools in the ⋯ below (`studio/page/toolbar.tsx`). */}
      <div data-topbar-centre="" className="flex min-w-0 flex-1 items-center justify-center gap-1" />

      {/* What a module wants *shown* rather than pressed: work in flight, what is saved and waiting. A glance, so it
          stays on the bar beside the ⋯. The bar knows none by name. */}
      <div data-topbar-status="" className="flex shrink-0 items-center gap-1">
        {items.filter((i) => i.slot === "status").map((i) => (
          <Guarded key={i.id} id={i.id}><i.component /></Guarded>
        ))}
      </div>

      <MoreFold news={["/builder", "/home", "/studio", "/studio/design"].includes(pathname)}>
        {/* 🏠 HOMEFIX 2 (J, 2 Dec ~18:10: "reserach and live redners are still here and i want them in a workspace"): the
            route tabs (Research, Live renders) left the bar's left; here they open as a page in the workspace, a tab there. */}
        {topTabs && tabs.length ? (
          <nav data-topbar-pages="" aria-label="Pages" className="flex w-full flex-wrap items-center gap-1">
            {tabs.map((n) => {
              const Icon = n.icon;
              return (
                <Button key={n.href} variant="ghost" size="sm" data-topbar-page={n.href} onClick={() => { play("navigate"); if (!isWorkspacePath(n.href)) { router.push(n.href); return; } openPage(n.href, n.label); if (!pathname.startsWith("/builder") && !pathname.startsWith("/home")) router.push("/builder"); }}>
                  {Icon ? <Icon className="size-3.5" /> : null}
                  {n.label}
                  {n.badge ? <Badge variant="accent" size="sm">{n.badge}</Badge> : null}
                </Button>
              );
            })}
          </nav>
        ) : null}
        {/* A route that carries its own search does not get this one as well. */}
        {ownSearch ? null : (
          <>
            <button
              type="button"
              onClick={() => ctx.togglePanel("commands")}
              className="tactile hidden h-7 w-64 items-center gap-2 rounded-md border border-border bg-elevated px-2 text-plain text-fg-faint hover:border-border-strong hover:text-fg-muted sm:flex"
            >
              <Search className="size-3.5" />
              <span className="flex-1 truncate text-left">Search or run a command…</span>
              <Kbd>mod+k</Kbd>
            </button>
            <Tooltip content="Search" shortcut="mod+k">
              <Button variant="ghost" size="icon" className="sm:hidden" aria-label="Search" onClick={() => ctx.togglePanel("commands")}>
                <Search />
              </Button>
            </Tooltip>
          </>
        )}

        {/* There was a mute here. Nothing makes a sound now but the ping that
            says something is waiting on him, and that one is not for muting. */}
        <Tooltip content={dark ? "Light theme" : "Dark theme"} shortcut="mod+shift+l">
          <Button variant="ghost" size="icon" aria-label="Toggle theme" sound={false} onClick={() => setMode(dark ? "light" : "dark")}>
            {dark ? <Sun /> : <Moon />}
          </Button>
        </Tooltip>

        <BackdropPick />

        {/* What the modules put here: the repository, the keys panel. The bar
            knows none of them by name. */}
        {items.filter((i) => i.slot !== "status" && i.slot !== "lead").map((i) => (
          <Guarded key={i.id} id={i.id}><i.component /></Guarded>
        ))}

        <Tooltip content="Settings" shortcut="mod+,">
          <Button variant={panels.settings ? "subtle" : "ghost"} size="icon" aria-label="Settings" onClick={() => ctx.togglePanel("settings")}>
            <Settings />
          </Button>
        </Tooltip>
      </MoreFold>
    </header>
  );
}

/** ❓ PANEQ: Background = nebula / off / plain colour, for the board and the coordinator column alike. */
function BackdropPick() {
  const { mode, colour } = useBackdrop();
  return (
    <div data-backdrop-pick={mode} role="radiogroup" aria-label="Background" className="flex items-center gap-1 text-plain text-fg-muted">
      <span>Background</span>
      {(["nebula", "off", "plain"] as const).map((m) => (
        <Button key={m} variant={mode === m ? "subtle" : "ghost"} size="sm" role="radio" aria-checked={mode === m} data-backdrop={m} onClick={() => setBackdrop({ mode: m })}>
          {m === "nebula" ? "Nebula" : m === "off" ? "Off" : "Plain"}
        </Button>
      ))}
      {mode === "plain" ? <input type="color" data-backdrop-colour="" aria-label="Plain background colour" value={colour} onChange={(e) => setBackdrop({ colour: e.target.value })} className="h-6 w-8 cursor-pointer rounded border border-border bg-transparent" /> : null}
    </div>
  );
}

/** Pressed inside these, the ⋯ stays open: its own menus, dialogs and pickers are drawn in portals. */
const KEEPS_OPEN = "[data-topbar-more], [data-topbar-more-toggle], [data-radix-popper-content-wrapper], [role=dialog], [role=menu], [role=listbox]";

/**
 * 🧭 ONEBAR: the one bar's ⋯. Every control that is not navigation, Builds or the changes count sits in it (J: "everything
 * else folds into the bar's ⋯ menu"). The controls stay mounted while it is shut, so their own state and shortcuts
 * carry on; the Builder's tools join them in their own row (`data-topbar-more-tools`).
 */
function MoreFold({ children, news }: { children: React.ReactNode; news: boolean }) {
  const [open, setOpen] = React.useState(false);
  /* 🖥 CPANEL6 (J, 6 Dec: the ⋯ forced a bottom scroll bar, half off screen): the popup is fixed to the window's right edge, never wider than it. */
  const [anchor, setAnchor] = React.useState<HTMLDivElement | null>(null);
  const [top, setTop] = React.useState(44);
  React.useLayoutEffect(() => {
    if (!open || !anchor) return;
    const position = () => setTop(Math.round(anchor.getBoundingClientRect().bottom + 4));
    position();
    window.addEventListener("resize", position);
    return () => window.removeEventListener("resize", position);
  }, [open, anchor]);
  React.useEffect(() => {
    if (!open) return;
    const off = (e: PointerEvent) => { if (!(e.target as Element | null)?.closest?.(KEEPS_OPEN)) setOpen(false); };
    window.addEventListener("pointerdown", off, true);
    return () => window.removeEventListener("pointerdown", off, true);
  }, [open]);
  return (
    <div ref={setAnchor} data-topbar-more-wrap="" className="relative mx-auto flex shrink-0 items-center">
      <Tooltip content={open ? "Fold the tools" : "Every other tool"}>
        <Button variant={open ? "subtle" : "ghost"} size="icon" data-topbar-more-toggle="" aria-label="More" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          <MoreHorizontal />
        </Button>
      </Tooltip>
      {/* The sandbox is mounted on body at 46. The shell's stacking context clips
          the menu behind it. Keep the tools mounted, above the sandbox and below
          their own popovers (70), even when switching between board and Play. */}
      {anchor && createPortal(
        <div data-topbar-more="" data-open={open ? "" : undefined} role="group" aria-label="Every other tool" style={{ top }}
          className={cn("fixed right-2 z-[56] w-[min(760px,calc(100vw-16px))] max-h-[calc(100dvh-56px)] overflow-y-auto overflow-x-hidden flex-col gap-2 rounded-lg border border-border bg-panel p-2 shadow-lg", open ? "flex" : "hidden")}>
          <div className="flex flex-wrap items-center gap-1">
            {news && <Button variant="subtle" size="sm" data-topbar-news="" onClick={() => {
              setOpen(false);
              window.dispatchEvent(new Event("studio:whats-new"));
            }}><Sparkle className="size-3.5" />What&apos;s new</Button>}
            {children}
          </div>
          <div data-topbar-more-tools="" className="flex flex-wrap items-center gap-1 empty:hidden" />
        </div>, anchor.ownerDocument.body)}
    </div>
  );
}
