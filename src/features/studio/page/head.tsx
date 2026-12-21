"use client";
import { closePanelsPage, openPanelsPage, usePanelsPageOpen } from "../states/ui";
import { useSceneKeys } from "../states/ui";
import * as React from "react";
import { useRouter } from "next/navigation";
import { AppWindow, ChevronDown, FileText, Layers, LayoutTemplate, Plus } from "lucide-react";
import { kindOf, useBuilds } from "@/features/builds/store";
import { useInterfaceOpen } from "../interface/onBoard";
import { resolvePalette } from "../shelf/run";
import { usePicture } from "../pictures";
import { siteLogo } from "../siteMark";
import { useHeldStudio, useStudio } from "../board/store";
import { cn } from "@/core/lib/cn";
import { headSlotRef } from "./headSlots";
import { AgentsKey } from "@/features/agents/AgentsLeft";
import { CycleSwitch } from "@/features/builds/switcher/CycleSwitch";
import { useBoardShows } from "@/features/home/boardShows";
import { ctxProps } from "@/core/context-menu/ctx";
import { play } from "@/core/audio/engine";
import { Button } from "@/core/ui/button";
import { Tooltip } from "@/core/ui/tooltip";
import { Popover } from "@/core/ui/popover";

/**
 * Where you are.
 *
 * The bar used to read Builds · the site's mark · its build · its pages. In
 * his Mark up of 17 Nov 2026 J moved the mark, Builds and the Agents key up
 * into the app's top bar, at the far left and in that order (`BuilderLead`,
 * shown there through `slot: "lead"`), and asked, just under them, for a way
 * to cycle back and forth between the builds this Builder opens. So the head
 * of this bar is that cycle now, with the open build's name between its
 * arrows (`builds/switcher`), and its pages after it.
 */
export function SiteHead() {
  const brief = useHeldStudio((s) => s.brief);
  const projects = useBuilds((s) => s.projects);
  const activeId = useBuilds((s) => s.activeId);
  const project = projects.find((p) => p.id === activeId) ?? null;
  const name = brief.name.trim() || project?.name?.trim() || "This site";
  /* 📑 PROPERPAGES 2 (J, 11 Dec: "i shouldnt be seeing … the cycler in the top bar if im not in a website or putting interfaces on a board"). */
  const onBoard = useBoardShows((s) => s.shows);
  return (
    /* 🏠 HOMEHUB2 (J's drag mode, 10 Dec): the Outside models keys before the build cycle, Focus's three keys after
       it; with Focus's card here the build's own name gives way to it (his move 8), so nothing is said twice. */
    <span data-site-head="" className="contents [&:has([data-focus-cycler])_[data-site-build]]:hidden">
      <span ref={headSlotRef("before")} data-head-slot="before" className="flex shrink-0 items-center gap-1.5 empty:hidden" />
      {onBoard ? <CycleSwitch name={name} /> : null}
      <span ref={headSlotRef("after")} data-head-slot="after" className="flex shrink-0 items-center empty:hidden" />
      {onBoard ? <KindHop /> : null}
    </span>
  );
}

/* The build of each kind last open on this board, kept in this browser so the hop comes back to it. */
const LAST_KEY = "builder.lastOfKind";
type Last = { site?: string; interface?: string };
const readLast = (): Last => {
  try { return JSON.parse(localStorage.getItem(LAST_KEY) ?? "{}") as Last; } catch { return {}; }
};

/**
 * 🔀 SWITCH (J's Mark up, 19 Nov 2026: "once i go to site i cant goback to
 * interfaces"). One press beside the build's name goes across: from a site
 * to the Interface you were last on, from an Interface back to the site you
 * left. It opens through the Builds store's own `open`, so the board you
 * leave is saved first and comes back exactly as it was.
 */
function KindHop() {
  const projects = useBuilds((s) => s.projects);
  const activeId = useBuilds((s) => s.activeId);
  const active = projects.find((p) => p.id === activeId) ?? null;
  const kind = kindOf(active);
  const [busy, setBusy] = React.useState(false);
  React.useEffect(() => {
    if (!active || (kind !== "site" && kind !== "interface")) return;
    try { localStorage.setItem(LAST_KEY, JSON.stringify({ ...readLast(), [kind]: active.id })); } catch { /* a full store only forgets which one */ }
  }, [active, kind]);
  if (kind !== "site" && kind !== "interface") return null;
  const want = kind === "site" ? "interface" : "site";
  const ofKind = projects.filter((p) => kindOf(p) === want);
  if (!ofKind.length) return null;
  const last = readLast()[want];
  const to = ofKind.find((p) => p.id === last) ?? [...ofKind].sort((a, b) => b.updatedAt - a.updatedAt)[0];
  if (!to) return null;
  const Icon = want === "interface" ? AppWindow : LayoutTemplate;
  const go = async () => {
    if (busy) return;
    play("navigate");
    setBusy(true);
    try { await useBuilds.getState().open(to.id); } finally { setBusy(false); }
  };
  return (
    <Tooltip content={want === "interface" ? `Back to the Interface ${to.name}` : `Back to the site ${to.name}`}>
      <Button
        variant="ghost"
        size="xs"
        data-kind-hop={want}
        data-hop-to={to.id}
        aria-label={want === "interface" ? `Back to the Interface ${to.name}` : `Back to the site ${to.name}`}
        disabled={busy}
        onClick={() => void go()}
        className="shrink-0 gap-1"
      >
        <Icon />
        <span className="sr-only">{want === "interface" ? "Interface" : "Site"}</span>
      </Button>
    </Tooltip>
  );
}

/** The open site's mark: its own logo when it has one (`siteMark.ts`), else its first letter in its own accent. */
export function SiteMark() {
  const brief = useHeldStudio((s) => s.brief);
  const format = useHeldStudio((s) => s.format);
  const look = useHeldStudio((s) => s.look);
  const projects = useBuilds((s) => s.projects);
  const activeId = useBuilds((s) => s.activeId);
  const project = projects.find((p) => p.id === activeId) ?? null;
  const palette = React.useMemo(() => resolvePalette(format, look), [format, look]);
  // The favicon this site will ship: the wordmark's mark, which is its first
  // letter in its own accent — the same thing the brief promises.
  const name = brief.name.trim() || project?.name?.trim() || "This site";
  const initial = [...name][0]?.toUpperCase() ?? "S";
  const nodes = useHeldStudio((s) => s.nodes);
  /* The icon the head names, when it names one: that is what the published site ships (`siteHead.ts`). */
  const headIcon = brief.head?.icons?.find((i) => i.rel === "icon" || i.rel === "shortcut icon")?.picture ?? brief.head?.icons?.[0]?.picture ?? null;
  const logo = React.useMemo(() => headIcon ?? siteLogo(nodes), [nodes, headIcon]);
  const { src: logoSrc } = usePicture(logo);
  return (
    <span
      data-site-mark=""
      aria-hidden
      /* Not a control: the open site in one letter, or its logo. Out of the bar below md, where the room goes to the controls. */
      className="hidden size-[18px] shrink-0 items-center justify-center rounded-[5px] text-plain font-bold leading-none md:flex"
      style={logo && logoSrc ? undefined : { background: palette.accent, color: palette.bg }}
    >
      {logo && logoSrc ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logoSrc} alt="" data-picture-id={logo.id} className="size-full rounded-[5px] object-contain" />
      ) : initial}
    </span>
  );
}

/**
 * The top bar's far left on the Builder (J's Mark up, 17 Nov 2026): the
 * site's mark, Builds, then the Agents key. Builds keeps its word: it is the
 * only way out of the Builder, and a bare glyph there would be a guess.
 */
export function BuilderLead() {
  const router = useRouter();
  return (
    <span data-builder-lead="" className="flex shrink-0 items-center gap-1 pl-1">
      <SiteMark />
      <Tooltip content="Every site this browser is holding">
        <Button variant="ghost" size="xs" data-builds-key="" onClick={() => { play("navigate"); router.push("/builds"); }}>
          <Layers />
          Builds
        </Button>
      </Tooltip>
      <AgentsKey />
      <Button asChild variant="ghost" size="xs">
        <a href="/mobile" aria-label="Mobile Builder">📱 Mobile</a>
      </Button>
    </span>
  );
}

/**
 * The pages, on the toolbar as one control rather than a row of tabs.
 *
 * A tab per page cost the tools their room as the site grew. At a 1753px
 * window sink's nine tabs took 820px of the bar: "Search commands…" was cut
 * to nothing, the site's name to a sliver, and "Documentation 69" sat
 * scrolled out of sight. Each page added took another 60 to 120px. So the
 * bar carries the page you are on, with its part count, and the rest are a
 * press away; the room the control takes no longer grows with the pages.
 *
 * What a tab did, an entry still does: a press opens the page, a right-press
 * gives the page's own menu, and the count beside each name is the one the
 * board has (`tests/pages-dropdown.mjs`). Add page stays on the same edge.
 */
export function PageChips() {
  const pages = useHeldStudio((s) => s.pages);
  const activeId = useHeldStudio((s) => s.activePageId);
  const nodes = useHeldStudio((s) => s.nodes);
  const [open, setOpen] = React.useState(false);
  const panelsOpen = usePanelsPageOpen();
  const iface = useInterfaceOpen();
  const onBoard = useBoardShows((s) => s.shows);
  /* ← → step the declared scenes; the States button that carried this is gone (J: Panels and Page state cover it, `PanelsMore.tsx`). */
  useSceneKeys(activeId);
  const count = (id: string) => nodes.filter((n) => n.pageId === id).length;
  const current = pages.find((p) => p.id === activeId) ?? pages[0];
  /* 🔀 SWITCH (J, 19 Nov 2026): an Interface has no site pages or Panels; its screens are the board. */
  if (!current || iface || !onBoard) return null;
  const here = count(current.id);
  return (
    // One control, not a row of buttons with a stray plus after it: the pages
    // and the way to add one are the same thing, so they share an edge.
    <div
      data-page-strip=""
      /*
       * Out of the bar below md, and this is the duplicate that pays for the
       * third row.
       *
       * Not a copy of the site chrome — the header holds News, sound, theme,
       * Keys, GitHub and Settings and the bar shares none of them, so there
       * was nothing to drop there. It is a copy of the PANEL: Pages is one
       * of the side panel's five tabs, and the panel's own toggle is two
       * controls along in this bar. So switching pages and adding one are
       * both reachable at 375 without it, through a control that is on
       * screen.
       */
      className="hidden shrink-0 items-center rounded-md border border-border bg-elevated p-0.5 md:flex">
      <Popover
        open={open}
        onOpenChange={setOpen}
        align="start"
        className="w-auto min-w-[200px] max-w-[320px] p-1"
        content={
          <div data-page-menu="" className="flex flex-col gap-0.5">
            {pages.map((p) => {
              const n = count(p.id);
              const active = p.id === current.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  {...ctxProps("studio-page", p.id, p)}
                  aria-current={active ? "page" : undefined}
                  onClick={() => { play("navigate"); useStudio.getState().setActivePage(p.id); closePanelsPage(); setOpen(false); }}
                  className={cn(
                    "tactile flex h-7 w-full items-center gap-1.5 rounded-md px-2 text-left text-plain",
                    active ? "bg-accent-soft text-fg" : "text-fg-muted hover:bg-hover hover:text-fg",
                  )}
                >
                  <FileText className={cn("size-3 shrink-0", active && "text-accent")} />
                  <span className="min-w-0 flex-1 truncate">{p.name}</span>
                  {n ? <span className="num shrink-0 pl-2 text-fine text-fg-faint">{n}</span> : null}
                </button>
              );
            })}
          </div>
        }
      >
        <button
          type="button"
          data-page-current=""
          {...ctxProps("studio-page", current.id, current)}
          aria-label={`Page: ${current.name}${here ? `, ${here} parts` : ""}. Choose another page`}
          className={cn("tactile flex h-6 shrink-0 items-center gap-1 rounded-md px-1.5 text-plain", panelsOpen ? "text-fg-muted hover:bg-hover hover:text-fg" : "bg-accent-soft text-fg")}
        >
          <FileText className={cn("size-3 shrink-0", !panelsOpen && "text-accent")} />
          <span className="max-w-[160px] truncate">{current.name}</span>
          {here ? <span className="num text-fine text-fg-faint">{here}</span> : null}
          <ChevronDown className={cn("size-3 shrink-0 text-fg-faint transition-transform", open && "rotate-180")} />
        </button>
      </Popover>
      {/* The page's data panels and their states, on a page of their own beside this one (`PanelsPage.tsx`, J 2026-10-06). */}
      <button
        type="button"
        data-panels-tab=""
        aria-pressed={panelsOpen}
        aria-label={panelsOpen ? "Panels page is open. Back to the page" : "Panels: every data panel of this page and its states"}
        onClick={() => (panelsOpen ? closePanelsPage() : openPanelsPage(null))}
        className={cn("tactile flex h-6 shrink-0 items-center gap-1 rounded-md px-1.5 text-plain", panelsOpen ? "bg-accent-soft text-fg" : "text-fg-muted hover:bg-hover hover:text-fg")}
      >
        <Layers className={cn("size-3 shrink-0", panelsOpen && "text-accent")} />
        Panels
      </button>
      <span className="mx-0.5 h-4 w-px shrink-0 bg-border" />
      <Tooltip content="Add page">
        <Button variant="ghost" size="iconXs" aria-label="Add page" onClick={() => { const id = useStudio.getState().addPage(); useStudio.getState().want({ panel: "pages", focus: "name", id }); }}>
          <Plus />
        </Button>
      </Tooltip>
    </div>
  );
}
