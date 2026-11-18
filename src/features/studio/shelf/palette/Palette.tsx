"use client";
/**
 * The parts shelf, under the board.
 *
 * You walk in from the top: a row of planets, one per category. Pick one and
 * it becomes a crumb with its sub-groups beside it, each with its own moon in
 * the same line-art; pick one of those and the list gets out of the way,
 * leaving the parts themselves.
 *
 * The parts are grouped by what they are for (the sub-groups), each card
 * the same shape: the thing on the site's own page, its name, one line of
 * what it does, and whether it works now or needs building.
 *
 * Nothing here is interactive — every preview is `inert` — so a part only
 * comes alive once it is on the board. Drag it straight out, or click it to
 * open its detail card, where Add to page puts it on the page.
 *
 * The cards themselves, their words and badges, the detail card and the
 * whole-site switches are `ShelfCards.tsx` and `shelfFacts.ts`; this file is
 * the shelf they stand in.
 */
import * as React from "react";
import { useShallow } from "zustand/react/shallow";
import { ChevronDown, EyeOff, Plus, Search, Sparkles, X } from "lucide-react";
import { allCategories, getFeature, searchFeatures, shelfCategoryOf, type CategoryId, type FeatureDef } from "../catalog";
import { useStudio } from "../../board/store";
import { planetOf } from "../../planets";
import { shapeOf } from "../../showcase";
import { switchOf } from "../../shelfFacts";
import { PartDetail, UsedByPicked, useSiteVersions, useSiteWords } from "../../ShelfCards";
import { isFinished, itemOf, shelfOf } from "../shelfPlan";
import { FromYourSites, YOURS, YoursPlanet } from "./yours";
import { isWorkKey } from "../shelfGroups";
import { allWorks } from "../library/works";
import { play } from "@/core/audio/engine";
import { SCREEN, screenFace } from "@/core/ui/void";
import { cn } from "@/core/lib/cn";
import { Tooltip } from "@/core/ui/tooltip";
import { addFeatureToCanvas, RemovedCard, OPEN_AT_MOST, CARD_MIN, PLANET_DISC, PLANET_MARK, PLANET_CELL, shelfOpen, setShelfOpen, SHELF_MIN, shelfMax, shelfTall, setShelfTall, setShelfFolded, useShelfFolded } from "./shelf";
import { CategorySection, EntryCard, Band } from "./cards";
import { ShelfGrip, onThisPage, OnThisPage } from "./onPage";
import { useMarkup } from "@/features/markup/store";

const SKETCHES_KEY = "builder.shelf.sketches";

/** A category asked for while the shelf was folded: the open shelf takes it on mounting. */
let askedWhileFolded: string | null = null;

export function Palette() {
  const folded = useShelfFolded();
  /* The open shelf listens for `studio:shelf` itself; folded, nothing is mounted to, so this unfolds it and leaves the category for it. */
  React.useEffect(() => {
    if (!folded) return;
    const go = (e: Event) => {
      const id = (e as CustomEvent<string>).detail;
      if (typeof id !== "string") return;
      askedWhileFolded = id;
      setShelfFolded(false);
    };
    window.addEventListener("studio:shelf", go);
    return () => window.removeEventListener("studio:shelf", go);
  }, [folded]);
  if (folded) return <ShelfStrip />;
  return <OpenShelf />;
}

/** The shelf folded away: one "+ Add" button, which opens the categories. */
function ShelfStrip() {
  const marking = useMarkup((m) => m.on);
  return (
    <div data-drawer="" data-shelf-folded="" className="flex h-full items-center gap-2 border-t border-border bg-panel/50 px-3">
      <button
        type="button"
        data-shelf-add=""
        onClick={() => { play("select"); setShelfFolded(false); }}
        aria-label="Open the parts shelf"
        className="tactile flex items-center gap-1 rounded-md px-2 py-0.5 text-small font-medium text-fg hover:bg-hover"
      >
        <Plus className="size-3.5 text-accent" />
        Add
      </button>
      {/* ✍️ WORDS (J, 18 Nov 2026, 7:47 pm): Mark up's tools sit at the Add bar's foot while marking; folded, the ones used last. */}
      {marking ? <div data-markup-dock="folded" className="ml-auto flex min-w-10 items-center" style={{ minHeight: 24 }} /> : null}
    </div>
  );
}

function OpenShelf() {
  const marking = useMarkup((m) => m.on);
  const [query, setQuery] = React.useState("");
  /*
   * Which category is open. One at a time, and it may be none.
   *
   * It used to be one `cat`, and choosing it took the whole shelf: the row of
   * planets vanished and was replaced by that category's parts, so there was
   * no way back except back. Then it was two stacked under a row of planets
   * that stayed put, which is the right shape and the wrong number — see
   * `OPEN_AT_MOST`. It is one now, and the planets neither vanish nor stay
   * full size: they shrink to a rail, so the category that opens is already
   * on screen and nothing has to scroll to show it.
   *
   * Still an array rather than `CategoryId | null` because everything that
   * reads it — the lit state, the stacking, the section list — reads it as a
   * set, and a set of one is the same code as a set of two.
   */
  const [open, setOpen] = React.useState<CategoryId[]>([]);
  /* The band outside needs to know, and a state set during render is not a
     thing to notify from — so it is told after the paint that follows. */
  React.useEffect(() => { setShelfOpen(open.length > 0); }, [open]);
  React.useEffect(() => () => setShelfOpen(false), []);
  const [showRemoved, setShowRemoved] = React.useState(false);
  /* Sketches (`shelfPlan.ts#isFinished`) are hidden until asked for, and the choice is kept. */
  const [showSketches, setShowSketchesState] = React.useState(() => { try { return localStorage.getItem(SKETCHES_KEY) === "1"; } catch { return false; } });
  const setShowSketches = (v: boolean) => { setShowSketchesState(v); try { localStorage.setItem(SKETCHES_KEY, v ? "1" : "0"); } catch { /* kept for this visit */ } };
  /*
   * ESCAPE PUTS THE OPEN CATEGORY AWAY.
   *
   * It did nothing here. The board's own Escape steps out of a picked part,
   * so the shelf answers first only when it was the last thing touched, or
   * when the board has nothing picked to step out of. Escape in the search
   * clears it first. Listened to in the capture phase so it is asked before
   * the board, and it says it took the key (`preventDefault`).
   */
  const rootRef = React.useRef<HTMLDivElement>(null);
  const touched = React.useRef(false);
  React.useEffect(() => {
    const down = (e: PointerEvent) => { touched.current = !!rootRef.current?.contains(e.target as Node); };
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      /* The wheel, words being typed and a part's detail card each answer their own Escape first. */
      if (document.querySelector("[data-radial], [data-words-in-place], [data-part-detail-backdrop]")) return;
      const t = e.target as HTMLElement | null;
      const inShelf = !!t && !!rootRef.current?.contains(t);
      if (inShelf && t instanceof HTMLInputElement && t.value) return;   // the field's own: clears it
      const s = useStudio.getState();
      const boardIdle = !s.selection.length && s.tool === "select";
      if (!shelfOpen || !(inShelf || touched.current || boardIdle)) return;
      e.preventDefault();
      play("close");
      setOpen([]);
      if (inShelf) t?.blur();
    };
    window.addEventListener("pointerdown", down, true);
    window.addEventListener("keydown", key, true);
    return () => { window.removeEventListener("pointerdown", down, true); window.removeEventListener("keydown", key, true); };
  }, []);
  const toggleCat = React.useCallback((id: CategoryId) => {
    play("select");
    setOpen((was) => (was.includes(id) ? was.filter((c) => c !== id) : [...was, id].slice(-OPEN_AT_MOST)));
  }, []);
  React.useEffect(() => {
    if (askedWhileFolded === null) return;
    setOpen([askedWhileFolded]);
    askedWhileFolded = null;
  }, []);
  /* Another panel asking for a category (the Motion tab's link to the shelf's Motion). Opens it; never closes it. */
  React.useEffect(() => {
    const go = (e: Event) => {
      const id = (e as CustomEvent<string>).detail;
      if (typeof id !== "string") return;
      setQuery("");
      setOpen([id]);
    };
    window.addEventListener("studio:shelf", go);
    return () => window.removeEventListener("studio:shelf", go);
  }, []);

  /* Full discs, or the rail. One reading, so the cell, the disc and the mark
     can never disagree about which of the two the row is in. */
  const anyOpen = open.length > 0;
  const cell = anyOpen ? PLANET_CELL.open : PLANET_CELL.shut;
  const disc = anyOpen ? PLANET_DISC.open : PLANET_DISC.shut;
  const mark = anyOpen ? PLANET_MARK.open : PLANET_MARK.shut;

  const hidden = useStudio(useShallow((s) => s.hiddenFeatures));
  const hiddenSet = React.useMemo(() => new Set(hidden), [hidden]);
  const searching = query.trim().length > 0;
  /*
   * The repositories connected to this site. Their elements are in the
   * catalogue already — the store put them there — so this is subscribed
   * to for one reason: so the shelf redraws when one arrives or leaves.
   */
  const brought = useStudio(useShallow((s) => s.brought));

  const all = React.useMemo(() => searchFeatures(query), [query, brought]);
  /*
   * ONE CARD PER THING. A part that is a version of another shelf item is
   * shown as that item (a search for "questions" finds Folding rows, whose
   * versions hold Questions and answers), and one taken off the shelf is not
   * shown at all (`shelfPlan.ts`). A repository's parts are their own.
   */
  const [live, heldIn] = React.useMemo(() => {
    const out = new Map<string, FeatureDef>();
    const held = new Map<string, string>();
    for (const f of all) {
      if (hiddenSet.has(f.id)) continue;
      if (f.basedOn || String(f.category).startsWith("repo:")) { out.set(f.id, f); continue; }
      const item = itemOf(f.id);
      if (!item || isWorkKey(item) || hiddenSet.has(item)) continue;
      /* A search finds sketches too, so nothing named is ever out of reach. */
      const it = getFeature(item);
      if (!it) continue;
      if (!isFinished(item) && !showSketches && !searching) { held.set(item, shelfCategoryOf(it.category)); continue; }
      out.set(item, it);
    }
    /* How many sketches each category holds back. */
    const by = new Map<string, number>();
    for (const c of held.values()) by.set(c, (by.get(c) ?? 0) + 1);
    return [[...out.values()], by] as const;
  }, [all, hiddenSet, showSketches, searching]);
  /* The library's working features the shelf places, matched the same way: by their name, what they do and the words that attach them. */
  const liveWorks = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    const keys = new Set<string>();
    for (const w of allWorks()) {
      const m = w.manifest;
      if (q && ![m.name, m.blurb, m.id, ...m.says].some((x) => x.toLowerCase().includes(q))) continue;
      const item = itemOf(`work:${m.id}`);
      if (item) keys.add(item);
    }
    return keys;
  }, [query]);
  const siteVersions = useSiteVersions();

  const shelf = React.useMemo(() => allCategories(), [brought]);
  /* A category's items as the shelf shows them: the plan's groups, what the search left in each. */
  const itemsOf = React.useCallback((categoryId: string): { id: string; label: string; keys: string[] }[] => {
    const plan = shelfOf(categoryId);
    if (!plan.length) return [{ id: categoryId, label: "", keys: live.filter((f) => f.category === categoryId).map((f) => f.id) }];
    return plan.map(({ group, entries }) => ({
      id: group.id,
      label: group.label,
      keys: entries.map((e) => e.key).filter((k) => (isWorkKey(k) ? liveWorks.has(k) : live.some((f) => f.id === k)) || (!isWorkKey(k) && liveWorks.has(k))),
    })).filter((g) => g.keys.length);
  }, [live, liveWorks]);
  const sketches = React.useMemo(() => [...heldIn.values()].reduce((a, b) => a + b, 0), [heldIn]);
  /* A category whose every card is a sketch keeps its planet: opened, it says so and offers them. */
  const categories = React.useMemo(
    () => shelf.filter((c) => itemsOf(c.id).length || heldIn.get(c.id)),
    [itemsOf, shelf, heldIn],
  );
  const removed = showRemoved ? all.filter((f) => hiddenSet.has(f.id)) : [];

  /* Searching is the one view that is not the accordion: a name typed in
     crosses every category, so the results are one flat list — grouped the
     same way an open category is, by size and shape. */
  /* Searching crosses every category, so the results are grouped by the category each belongs to: by purpose, like an open one. */
  const found = React.useMemo(
    () => (searching ? shelf.map((category) => ({ category, keys: itemsOf(category.id).flatMap((g) => g.keys) })).filter((g) => g.keys.length) : []),
    [searching, itemsOf, shelf],
  );
  const words = useSiteWords();
  const removeCard = React.useCallback((id: string) => { play("deny"); useStudio.getState().hideFeature(id); }, []);
  /* What is already on this page answers first (`onThisPage`). */
  const pageNodes = useStudio(useShallow((s) => s.nodes.filter((n) => n.pageId === s.activePageId)));
  const here = React.useMemo(() => (searching ? onThisPage(pageNodes, query) : []), [searching, pageNodes, query]);

  // One measurement for the shelf: previews are real components, so they need
  // a pixel width, and three columns of it is what a page's middle looks like.
  const shelfRef = React.useRef<HTMLDivElement>(null);
  /*
   * The wheel over the shelf: first the divider, then the list.
   *
   * Attached by hand rather than with `onWheel`, because taking the gesture
   * means `preventDefault` and React's wheel handler is passive — a passive
   * listener that calls it is ignored with a warning, so the page would have
   * scrolled underneath anyway.
   *
   * The rule in one line: the wheel resizes while resizing is possible in
   * the direction it is going, and scrolls otherwise. Going down that means
   * grow until the cap and then scroll; going up it means scroll to the top
   * and then shrink. So a long scroll up always ends with the categories
   * back down, which is the thing he could not do.
   */
  React.useEffect(() => {
    const el = shelfRef.current;
    if (!el) return;
    /*
     * ONE GESTURE DOES ONE JOB, which is what the first version got wrong.
     *
     * Measured: scrolling up took the shelf 648 → 168 and then stuck there,
     * 36px short of the floor, no matter how long the scroll went on. The
     * reason is that shrinking the shelf makes its own content scrollable
     * again — the cards reflow into a shorter box — so `scrollTop` lifted
     * off zero, the "have the cards reached their top" test started saying
     * no, and the wheel handed itself back to the list. It converged on the
     * height where the content exactly fills, and "it stays up no matter
     * what" was still true at the bottom of the travel.
     *
     * So a gesture latches. The first notch decides whether this scroll is a
     * resize or a scroll, and the rest of it does that one thing until the
     * hand stops for a moment. A long scroll up now runs the shelf all the
     * way down to `SHELF_MIN`, and a scroll that began in the card list goes
     * on scrolling the card list.
     */
    let mode: "resize" | "list" | null = null;
    let last = 0;

    const onWheel = (e: WheelEvent) => {
      if (!shelfOpen) { mode = null; return; }      // shut, it is a row of planets
      /* What is ASKED FOR and what is DRAWN are not the same number once the
         shelf is near its floor, and the difference is the signal used below. */
      /*
       * THE BAND'S HEIGHT, NOT THE LIST'S. The list sits under the search row
       * inside the band, so it is always shorter than the band, and measured
       * against the cap (a third of the canvas) it always "could grow": every
       * wheel was taken as a resize that changed nothing, and the open
       * category could not be scrolled at all (`tests/shelf-wheel.mjs`).
       */
      const band = el.closest<HTMLElement>("[data-studio-band]") ?? el;
      const now = Math.round(band.getBoundingClientRect().height);
      const down = e.deltaY > 0;
      /* A pause ends the gesture: 220ms is longer than the gap between
         notches of one flick and shorter than a person changing their mind. */
      if (e.timeStamp - last > 220) mode = null;
      last = e.timeStamp;
      if (mode === null) {
        const canGrow = down && now < shelfMax() - 1;
        const canShrink = !down && el.scrollTop <= 0 && now > SHELF_MIN;
        mode = canGrow || canShrink ? "resize" : "list";
      }
      if (mode === "list") return;                  // the cards have it
      if (down && now >= shelfMax() - 1) { mode = "list"; return; }
      /*
       * THE BOTTOM OF THE TRAVEL PUTS THE CATEGORIES AWAY.
       *
       * `SHELF_MIN` is a number and the shelf has a floor of its own that is
       * higher: the search screen, the rail of planets and the open
       * category's header come to 168px at 1440×900, and the band cannot be
       * drawn shorter than the things inside it. So a scroll up ran out at
       * 168 and "it stays up no matter what" was still true down there.
       *
       * Reaching the floor closes the open category instead, which is what
       * "force the categories back down" actually means: the shelf goes back
       * to being the row of planets it is when nothing is open. The last
       * notch of the gesture does something rather than nothing.
       */
      /*
       * WHERE THE BOTTOM OF THE TRAVEL IS, said plainly because it is not
       * where the constant says. `SHELF_MIN` is 132 and the shelf has a
       * floor of its own that is higher: the search screen, the rail of
       * planets and the open category's header come to 171px at 1440×900,
       * and the band cannot be drawn shorter than what is inside it. So a
       * long scroll up ends at 171, not 132.
       *
       * That is still the whole of what he asked for — the preview goes from
       * 252px of the window to 729 — but it is not the same as the
       * categories going away. The X on the category's header is what does
       * that, and a wheel gesture that closed the category at the floor was
       * tried here and did not fire reliably, so it is not pretended at.
       */
      /* A resize that would change nothing is not a resize: the list has the wheel. */
      const was = shelfTall;
      setShelfTall(now + e.deltaY);
      if (shelfTall === was && Math.abs((was ?? now) - now) < 2) { mode = "list"; return; }
      e.preventDefault();
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);
  const [shelfW, setShelfW] = React.useState(900);
  React.useEffect(() => {
    const el = shelfRef.current;
    if (!el) return;
    const measure = () => setShelfW(Math.max(320, el.clientWidth - 24));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // How wide a part is drawn: as much of the shelf as it would take of a page.
  // Full-width parts get the row to themselves; the rest sit two, three or
  // four across with a thin gap, because a preview you cannot read is not a
  // preview. The height cap follows, so a wide part is also a tall one.
  const GAP = 10;
  /*
   * ONE SLOT WIDTH PER GROUP, chosen so the group's tallest card fits the cap.
   *
   * The old rule sized every card on its own: a span decided how many would
   * go across, a cap decided how tall the card could be, and a card too tall
   * for the cap was narrowed inside its slot until it fitted. The narrowing
   * is where the wasted space came from — a full-width part drawn at 630 of
   * an 1188 slot leaves 558 of that row bare, and nothing can fill it,
   * because the slot is still a whole row wide.
   *
   * So the cap decides the COLUMN COUNT now, not the card's width. Start at
   * the count the shape asks for, and while the group's tallest natural
   * preview is over the cap, put one more across — a narrower slot makes
   * every card in the group shorter in proportion, and they all stay exactly
   * their slot. A row is therefore always full, and a group tiles.
   *
   * Six across is the floor: past that a preview is a thumbnail of a
   * thumbnail, and an unreadable preview is worse than a scroll.
   */
  /*
   * ONE CARD WIDTH FOR THE WHOLE SHELF, and a wide part takes two.
   *
   * Cards used to be sized from the part's footprint, grouped by it, and a
   * group of full-width parts was a row of 1188px boxes each showing a
   * sliver. The owner chooses by purpose, so the groups are purpose and
   * every card is the same shape: a preview the thing is fitted whole into,
   * its name, one line of what it does, and its badges. Something as wide
   * as the page gets two columns, so a header can still be read as one.
   */
  const layout = React.useMemo(() => {
    const per = Math.max(2, Math.floor((shelfW + GAP) / (CARD_MIN + GAP)));
    const width = Math.floor((shelfW - GAP * (per - 1)) / per);
    return { per, width, wide: width * 2 + GAP };
  }, [shelfW]);
  const widthOf = React.useCallback(
    (f: FeatureDef) => (layout.per >= 4 && !switchOf(f.id) && (shapeOf(f) === "strip" || shapeOf(f) === "block") ? layout.wide : layout.width),
    [layout],
  );

  /*
   * THE FIELD THE PREVIEWS FLOAT ON IS THE BUILDER'S, NOT THE SITE'S.
   *
   * This was the site's SURFACE role, dimmed and spun half a turn round the
   * wheel, on the reasoning that a surface-coloured part would then separate
   * from it without needing a border. What that actually did was paint the
   * Builder's own furniture out of his site's palette: the shelf is the
   * Builder, not the page, and a role is about the page.
   *
   * MEASURED, the same shelf with nothing else changed. Set Surface to a
   * blue at hue 263.6 and the band came out at hue 83.6, which is gold; set
   * it to a grey and the band came out at hue 180. That is his report
   * exactly, and the half-turn is the whole of the mechanism — a complement
   * is by definition the one colour furthest from what he chose, so the
   * better he picked, the louder the shelf shouted back at him.
   *
   * The reason it was derived does not survive either. Every preview already
   * carries `border-border/70` of its own — the Builder's border, not the
   * site's — so a part the colour of its own surface separates from this
   * field whatever colour the field is. The tint was buying something that
   * was already paid for.
   *
   * So: the void the rest of the chrome is built from, and no site role
   * read here at all. `--bg` rather than the drawer's own `--panel`, so the
   * field still sits a shade under the band it is set into and the shelf
   * keeps its depth.
   */
  const behind = "var(--bg)";

  return (
    <div ref={rootRef} data-drawer="" className="relative flex h-full flex-col border-t border-border bg-panel/50">
      <ShelfGrip />
      {/*
        The search, across the whole shelf and on a screen of its own.
        
        It was a hundred and sixty pixels of dark box at the end of a dark
        row, which is how you build a search field nobody can find. Anywhere
        words are typed in this app is a screen — teal glass, scanlines,
        phosphor lettering, the same as the command palette's field — so this
        is the one colour on the shelf that is not the shelf, and it is as
        wide as the thing it searches.
      */}
      <div data-parts-search="" className="flex shrink-0 items-center gap-1 px-2 pt-2">
        <div className="relative flex min-w-0 flex-1 items-center gap-2 rounded-md px-2.5 py-1.5" style={{ ...screenFace, color: SCREEN.ink }}>
          <Search className="size-4 shrink-0" style={{ color: SCREEN.dim }} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search parts"
            placeholder="Search parts…"
            onKeyDown={(e) => { if (e.key === "Escape" && query) { e.preventDefault(); e.stopPropagation(); setQuery(""); } }}
            className="min-w-0 flex-1 bg-transparent font-mono text-large tracking-tight outline-none placeholder:opacity-45"
            style={{ color: SCREEN.ink }}
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear the search"
              className="tactile shrink-0 rounded-sm p-0.5"
              style={{ color: SCREEN.dim }}
            >
              <X className="size-3.5" />
            </button>
          ) : null}
          {/* Room at the screen's end for the fold key, drawn here but last in the shelf's order (below). */}
          <span aria-hidden className="w-6 shrink-0" />
        </div>
      </div>

      {/* --------------------------------------- only what is not a category */}
      <div className={cn("flex shrink-0 items-center gap-2 px-3", hidden.length || sketches || showSketches ? "border-b border-border py-1.5" : "h-0 overflow-hidden")}>
        <span className="ml-auto" />
        {sketches || showSketches ? (
          <Tooltip content="Sketches are parts whose job the published page does not do yet: a press, a timer or a backend with nothing behind it" side="top">
            <button
              type="button"
              data-shelf-sketches={showSketches ? "shown" : "hidden"}
              onClick={() => { play("select"); setShowSketches(!showSketches); }}
              aria-pressed={showSketches}
              className="tactile flex shrink-0 items-center gap-1 rounded-sm px-1 py-0.5 text-small text-fg-muted hover:bg-hover hover:text-fg"
            >
              {showSketches ? "Hide sketches" : `Show ${sketches} sketches`}
            </button>
          </Tooltip>
        ) : null}
        {hidden.length ? (
          <button
            type="button"
            onClick={() => { play("select"); setShowRemoved((v) => !v); }}
            aria-pressed={showRemoved}
            className="tactile flex shrink-0 items-center gap-1 rounded-sm px-1 py-0.5 text-small text-fg-muted hover:bg-hover hover:text-fg"
          >
            <EyeOff className="size-3" />
            {hidden.length} removed
          </button>
        ) : null}
      </div>

      {/* ------------------------------------------------ the parts */}
      <div data-parts-field="" className="relative min-h-0 flex-1" style={{ background: behind }}>
        {/*
          One scroller for the whole shelf, and nothing inside it scrolls.

          Not a correction of a nested scroller — there never was one, and an
          earlier version of this comment said there was. What there was: a
          fixed crumb row with a 173px box of cards scrolling beneath it, so
          the elements moved while the header sat still and the thing read as
          a box scrolling inside a box. The planets, the open categories and
          their parts are all in this one flow now, and a section's header
          pins with `sticky` rather than being a separate fixed row, so one
          wheel moves everything and the pointer never has to be anywhere in
          particular.
        */}
        <div ref={shelfRef} data-shelf=""
          /* `overscroll-y-contain` so the wheel stops here. Without it the
             gesture chained: eight notches over an open category took the
             shelf to its end and then carried the site up behind it, the
             pane going 261 to 635 under a pointer that never left the
             shelf. Two scroll regions that never push each other is the
             rule; this is the half of it the shelf owns. */
          className="no-bars relative z-[1] flex h-full flex-col overflow-y-auto overflow-x-hidden overscroll-y-contain">
        {/* R14: with one part picked, what on the shelf that part uses; its cards wear a mark too. */}
        <UsedByPicked />
        {searching ? (
          found.length || here.length ? (
            <div className="relative z-[1] px-3 py-3">
              {here.length ? <OnThisPage hits={here} /> : null}
              {found.length && here.length ? (
                <div data-shelf-results="" className="mb-2 mt-1 text-small font-medium text-fg-muted">Add from the shelf</div>
              ) : null}
              {found.map(({ category, keys }) => (
                <Band key={category.id} title={category.label} hue={category.hue}>
                  <div className="flex flex-wrap items-stretch" style={{ gap: GAP }}>
                    {keys.map((k) => <EntryCard key={k} entry={k} widthOf={widthOf} cardWidth={layout.width} words={words} onRemove={removeCard} site={siteVersions} />)}
                  </div>
                </Band>
              ))}
              <div className="h-10" />
            </div>
          ) : (
            <div className="relative z-[1] flex h-full items-center justify-center px-6 text-center text-plain text-fg-muted">
              Nothing by that name. Drop a <span className="text-accent">&nbsp;New idea&nbsp;</span> and describe it.
            </div>
          )
        ) : (
          <>
            {/*
              The planets stay put.

              Choosing one used to remove them all, which is what made this a
              drill-down rather than a shelf. They are the way in and they are
              also the way to the *second* thing you want to look at, so they
              do not go anywhere; the one you have open is simply lit.
            */}
            <div
              data-planets={anyOpen ? "rail" : "full"}
              className={cn(
                "relative z-[1] flex flex-wrap justify-center px-4 transition-[padding] duration-200",
                anyOpen ? "gap-x-1.5 gap-y-1 py-1.5" : "gap-x-3 gap-y-2 py-3",
              )}
            >
              <YoursPlanet open={open.includes(YOURS)} cell={cell} disc={disc} mark={mark} compact={anyOpen} onToggle={() => toggleCat(YOURS)} />
              {[...categories].map((c) => {
                const isOpen = open.includes(c.id);
                return (
                  <Tooltip key={c.id} content={c.blurb} side="top">
                    <button
                      type="button"
                      data-category={c.id}
                      aria-expanded={isOpen}
                      aria-label={c.label}
                      onClick={() => toggleCat(c.id)}
                      className="group/cat tactile flex shrink-0 flex-col items-center gap-1 transition-[width] duration-200"
                      style={{ color: `oklch(0.84 0.13 ${c.hue})`, minWidth: cell, maxWidth: 104 }}
                    >
                      <span
                        className="flex items-center justify-center rounded-full transition-[box-shadow,transform,width,height] duration-200 group-hover/cat:-translate-y-0.5 group-hover/cat:shadow-[var(--lit)]"
                        style={{
                          width: disc,
                          height: disc,
                          // The disc carries the colour, so it has to have
                          // some: at a chroma of 0.045 every one of these was
                          // black with a rumour of a hue in it, and the row
                          // read as thirteen identical circles.
                          background: `oklch(0.22 0.1 ${c.hue} / ${isOpen ? 0.85 : 0.6})`,
                          // Under the hand it lifts and its rim brightens; open,
                          // it stays lit. It does not change colour: the colour
                          // is what says which kind of part this is.
                          boxShadow: isOpen
                            ? `inset 0 0 0 1.5px oklch(0.8 0.17 ${c.hue}), 0 3px 12px oklch(0.5 0.14 ${c.hue} / 0.4)`
                            : `inset 0 0 0 1px oklch(0.62 0.14 ${c.hue} / 0.42), 0 1px 0 oklch(0 0 0 / 0.5)`,
                          "--lit": `inset 0 0 0 1.5px oklch(0.78 0.16 ${c.hue} / 0.85), 0 3px 12px oklch(0.5 0.14 ${c.hue} / 0.35)`,
                        } as React.CSSProperties}
                      >
                        {React.createElement(planetOf(c.id), { size: mark })}
                      </span>
                      {/* HIS REPORT: once a category opened the row was icons
                          with no names. The rail gives back the disc's size
                          and the count, never the name. */}
                      <span data-category-name="" className={cn("text-center leading-tight", anyOpen ? "text-fine" : "text-small")}>{c.label}</span>
                      {anyOpen ? null : <span className="num text-fine text-fg-faint">{itemsOf(c.id).reduce((n, g) => n + g.keys.length, 0)}</span>}
                    </button>
                  </Tooltip>
                );
              })}
              {/*
                And one that is not a kind of part: something the library does
                not have, which you describe yourself. Same shape as the rest,
                drawn in a dashed rim so it reads as an opening rather than a
                thing.
              */}
              <Tooltip content="Something the library has not got: describe it and place it" side="top">
                <button
                  type="button"
                  data-category="custom-idea"
                  aria-label="New idea"
                  /*
                   * CARRIED LIKE EVERY OTHER PART, because it is one.
                   *
                   * Every tile on the shelf can be dragged onto the board and
                   * let go where it is wanted. This one could only be pressed,
                   * and a press puts a part at the foot of whatever is already
                   * on the page — so the one part whose whole point is that
                   * you are describing something new was also the one part you
                   * could not put anywhere in particular. It carries the same
                   * payload a tile carries, so the board needs nothing new to
                   * receive it.
                   */
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData("application/x-studio-feature", "custom-idea");
                    e.dataTransfer.effectAllowed = "copy";
                    play("tap");
                  }}
                  onClick={() => addFeatureToCanvas("custom-idea")}
                  className="group/cat tactile flex shrink-0 cursor-grab flex-col items-center gap-1 text-accent transition-[width] duration-200 active:cursor-grabbing"
                  style={{ minWidth: cell, maxWidth: 104 }}
                >
                  <span
                    className="flex items-center justify-center rounded-full border border-dashed border-accent/55 transition-[box-shadow,transform,width,height] duration-200 group-hover/cat:-translate-y-0.5 group-hover/cat:shadow-[0_3px_12px_var(--accent-soft)]"
                    style={{ width: disc, height: disc, background: "oklch(0.2 0.04 265 / 0.45)" }}
                  >
                    <Sparkles style={{ width: mark * 0.8, height: mark * 0.8 }} />
                  </span>
                  <span className={cn("text-center leading-tight", anyOpen ? "text-fine" : "text-small")}>New idea</span>
                  {anyOpen ? null : <span className="num text-fine text-fg-faint">yours</span>}
                </button>
              </Tooltip>
            </div>

            {/* The open ones, stacked, in the catalogue's order so that
                opening a second never shuffles the first out from under the
                pointer. */}
            {open.includes(YOURS) ? <FromYourSites onClose={() => toggleCat(YOURS)} /> : null}
            {shelf.filter((c) => open.includes(c.id)).map((c) => (
              <CategorySection
                key={c.id}
                category={c}
                groups={itemsOf(c.id)}
                sketches={heldIn.get(c.id) ?? 0}
                onShowSketches={() => { play("select"); setShowSketches(true); }}
                site={siteVersions}
                widthOf={widthOf}
                cardWidth={layout.width}
                words={words}
                onRemove={removeCard}
                gap={GAP}
                onClose={() => toggleCat(c.id)}
              />
            ))}

            {removed.length ? (
              <div className="relative z-[1] px-3 pb-3">
                <Band title="Removed">
                  <div className="flex flex-wrap items-start" style={{ gap: GAP }}>
                    {removed.map((f) => <RemovedCard key={f.id} feature={f} width={layout.width} />)}
                  </div>
                </Band>
              </div>
            ) : null}

            {/* The room at the end of the list: inside the open category (its
                own foot), so the category reaches the shelf's; here only for
                the removed parts with nothing open. */}
            {!open.length && removed.length ? <div className="h-10" /> : null}
          </>
        )}
        </div>
      </div>
      <PartDetail add={addFeatureToCanvas} />
      {/* The fold key: at the search row's end on screen, last in the order,
          so the shelf's first control is still its first category. */}
      <div className="absolute right-3.5 top-3 z-[3]">
        <Tooltip content="Fold the shelf down to a strip" side="top">
          <button
            type="button"
            onClick={() => { play("select"); setShelfFolded(true); }}
            data-shelf-fold=""
            aria-label="Fold the parts shelf away"
            className="tactile rounded-sm p-1 hover:bg-hover"
            style={{ color: SCREEN.dim }}
          >
            <ChevronDown className="size-4" />
          </button>
        </Tooltip>
      </div>
      {/* ✍️ WORDS: open, every Mark up tool and the edit list, at the shelf's lower edge. */}
      {marking ? <div data-markup-dock="open" className="shrink-0 border-t border-border px-2 py-1" style={{ minHeight: 30 }} /> : null}
    </div>
  );
}

