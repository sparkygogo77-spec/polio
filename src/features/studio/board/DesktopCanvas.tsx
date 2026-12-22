"use client";
import { pageGround } from "../pageGround";
import { seenBox } from "../pageClip";
import { holdersFirst } from "../paintOrder";
import { partUnder } from "../states";
import { clampMove,frameRiders,inside,keepInFrame,stateFrames } from "../states";
import * as React from "react";
import { tryOn,useTryLook } from "../tryLook";
import { useShallow } from "zustand/react/shallow";
import { getFeature } from "../shelf";
import { isLinkable } from "../shelf/ui";
import { isBehaviour, onScreenButton, MIN_INSET } from "../live/behaviours";
import { SiteWideRow } from "./SiteWideRow";
import { useActions } from "@/core/actions";
import { leadsOf,withLead } from "../shelf";
import { themeFrom } from "../blocks";
import { resolvePageLink } from "../live/LiveSite";
import { pictureOf } from "../reshapeRun";
import { describeSketch } from "../pictures";
import { resolvePalette } from "../shelf/run";
import { Scissors,Sparkles,Ungroup } from "lucide-react";
import { inkGroups,nearestTo,type InkGroup } from "../inkGroups";
import { complementOf,washCss } from "../look";
import { LiveKeyframes, TextureDrift } from "../TextureDrift";
import { CarriedFonts } from "../live/CarriedFonts";
import type { CarriedFont } from "../look";
import { SpaceForming,SpaceInk,SpaceMarks,SpaceRefused,SpaceSide } from "../SpaceLayer";
import { BringHost } from "../bring-in/ui";
import { LearnBadge } from "../LearnPanel";
import { FloatPanel } from "@/features/agents/FloatPanel";
import { FloatModels } from "@/features/models/float/FloatModelsLazy";
import { addFloating, modelsIn } from "@/features/models/float/store";
import { partLearned } from "../learn";
import { useDecideAll } from "../states/ui";
import { useImportPreview } from "../ImportFlow";
import { hasPicture,pictureFrom,readDrop } from "../pictureDrop";
import { put as putPicture } from "../pictures";
import { isBoundary,spaceAtLine } from "../space";
import { BASE_ZOOM,BACKGROUND_ID,FIT_MIN,holdSaves,useSteady } from "./store";
import { boardViewWaiting, doneWithBoardView, takeBoardView, watchBoardView } from "./store/keptBoardView";
import { interfaceOpen, useInterfaceOpen } from "../interface/onBoard";
import { aimFocus, focusTopAt, useFocus, useFocusView, viewOf } from "../interface/focus/focus";
import { rightMost, useRoomDown } from "./boardFit";
import { useDrawKit } from "../DrawKits";
import { insideOutline,lineFromStroke,nearlyClosed,PATH_WORDS,PATH_WORDS_SAMPLE,shapeFromLine,toBox,wornFor,type Worn } from "../wornModel";
import { SmallBoard } from "../SmallBoard";
import { partName } from "../partNames";
import { inAppAreaIds,isWrapper,liftToAppArea,ridersOf,wordsIn,wordsOf } from "../owner";
import { rereadComponents,resizedWith } from "../components";
import { editingWords,openWords,WordsInPlace } from "../WordsInPlace";
import {
activePage,frameHeight,frameTopReach,groupBounds,pageGroups,pageNodes,pageShapes,pageSpaces,shapeBounds,
useStudio,type StudioNode
} from "./store";
import { ctxProps } from "@/core/context-menu/ctx";
import { tradePlaces } from "./tradePlaces";
import { play } from "@/core/audio/engine";
import { haptic } from "@/core/feedback/haptics";
import { openRadial,pageSpot } from "../RadialMenu";
import { decisions } from "../shelf";
import { useBoardSettled, useSettleToWords } from "../textFit";
import { useSettingValue } from "@/core/settings/useSetting";
import { pulledBox,scaleHeld } from "../groupScale";
import { pageFeatures } from "../shelf";
import { ON_BOARD } from "../shelf";
import { codesWorn, motionCss, pathCodes } from "../shelf/parts/capturedMotion";
import { svgUnder } from "../live/svgUnder";
import { HOT, setHotHosts, useHoverHot, type HotHost } from "./hoverHot";
import { useHoverOutlines } from "./hoverOutlines";
import { PickBar } from "./PickBar";
import { clickSpot, oneLevelIn, setClickSpot } from "./selectTools";
import { STEP_GESTURE, forgetPath, keyStep, stepArea, stepIn, stepOut, wheelStep } from "./stepPick";
import { useRestFar } from "./restFar";
import { useSkipFar } from "./skipFar";
import { useDrawNear } from "./drawNear";
import { BOARD_MOTION_CSS, groundLayersOf, PageGroundLayers, stacksOf, useBoardMotion, useViewTop, type Stack } from "./themeDraw";
import { runWorks } from "../live/runWorks";
import { followsOf, placeFollowers } from "../live/follow";

import { DOUBLE_SLOP,shownOnBoard,placedOnBoard,boxOf,WEARS_AN_ICON,FRAME_GUTTER,TOP_GUTTER,LABEL_LINE,LABEL_GAP,SITE_TOP_MAX,SCREEN_H,snapGrid,ERASE_REACH,MIN_W,MIN_H,type Handle,type Drag,type Guides } from "./helpers";
import { midOf,edgePoint,hitNode,hitShape,hitAlong } from "./geometry";
import { isChain,reasonOn,ShapeView,GROUP_HANDLES,HANDLE_CURSOR } from "./ShapeView";
import { NodeView } from "./NodeView";
import { PartGuard } from "./PartGuard";
import { startEdgeScroll } from "./edgeScroll";
import { Fingers, ownScroller, pinchFactor, wheelPixels, type Pair } from "./twoFinger";
import { afterWordsDeclined, linkOpens, pressRule } from "./press";
import { groupDrag, moveDrag, readPress, resizeDrag, SELECTION_FRAME } from "./pressRead";
import { pulled } from "./stretch";
import { wholePick } from "./stretchPlan";

/**
 * The board: the desktop page with its boxes, or the page on a tablet or a
 * phone (`SmallBoard.tsx`), as the switch in the bar says.
 */
export function Canvas() {
  const view = useStudio((s) => s.view);
  /* 🔀 SWITCH (J, 19 Nov 2026): an Interface's screens are one board, never a site's tablet or phone frame. */
  const iface = useInterfaceOpen();
  return !iface && (view === "tablet" || view === "phone") ? <SmallBoard device={view} /> : <DesktopCanvas />;
}

export function DesktopCanvas() {
  const ref = React.useRef<HTMLDivElement>(null);
  /* What is being tried on the picked part (tryLook.ts): laid over it as it is drawn, never written. */
  const trying = useTryLook((s) => s.trying);
  const news = useActions();
  /* A carried face that will not load is said, once per face, with why:
     silence about a substitute face is what made his headings wrap in
     one without anybody knowing. */
  const fontFailed = React.useCallback((f: CarriedFont) => {
    const where = f.source.kind === "data" ? "the file in the document" : f.source.kind === "link" ? f.source.href : f.source.url || "nowhere named";
    news.publish({
      key: `studio:font:${f.id}`,
      title: `${f.family} is not drawing`,
      body: `${f.says ?? `It could not be loaded from ${where}`}. Its parts show in the nearest face this machine has.`,
      level: "warn",
      source: "studio",
      toast: { durationMs: 9000 },
    });
  }, [news]);
  const pageAll = useStudio(useShallow(pageNodes));
  /*
   * A WHOLE-SITE EFFECT IS NOT A BOX ON THE PAGE (J, 2026-10-10: Smooth
   * scrolling "should attach to something"). Smooth scrolling, a progress
   * bar, back to top, a cursor: each changes how the whole page moves and
   * takes no room in it (the Preview and Publish never draw it, `live/layout.ts`).
   * On the board it was a dark sketch box left over the panels, and it made
   * the page longer. It is a chip in the row over the page now (`SiteWideRow`),
   * and nothing else on the board sees it: not the page's length, a snap or a marquee.
   */
  /* Back to top is the exception: a button J puts where it goes, so it is drawn and dragged like a part (`onScreenButton`). */
  const siteWide = React.useMemo(() => pageAll.filter((n) => isBehaviour(n.featureId) && !onScreenButton(n)), [pageAll]);
  /* 🔍 FOCUS (J, 20 Nov 2026): one Interface piece on its own. Every other part is left out here, once, so nothing below (the drawing, a press, a snap, the lasso) sees them; the document is untouched (`interface/focus/focus.ts`). */
  const focus = useFocusView(pageAll, useInterfaceOpen());
  const nodes = React.useMemo(() => {
    const on = siteWide.length ? pageAll.filter((n) => !siteWide.includes(n)) : pageAll;
    return focus ? on.filter((n) => focus.ids.has(n.id)) : on;
  }, [pageAll, siteWide, focus]);
  /* The parts as they were when the hand went down, while one is under it (`store/hold.ts`): what is worked out from the whole page and does not change because a part is being carried — its features, its names, which parts ask a question, where a row's words start — is worked out once for the drag, not on every move (J, 2026-10-06, "dragging elements around is still laggy"). */
  const steadyNodes = useSteady(nodes);
  /* What moves on its own (a spin, a float, the dust) plays on the board too, softly, on the drawn layer inside each part: the part's box stays put and editable (`live/runWorks.ts`, board). Again only when what they are told changes. */
  const boardMoves = React.useMemo(() => JSON.stringify(pageFeatures(steadyNodes).bindings.filter((b) => ON_BOARD.includes(b.feature))), [steadyNodes]);
  /* Run once every part is drawn (`drawNear.ts`): the works find their parts in the page. Below, with `useDrawNear`. */
  /* The parts still waiting on a decision: each wears the orange ! (`library/badge.ts`). */
  /* A part whose held presses have all been learned loses its ! (`learn.ts`); every other ! is as it was. */
  const learnState = useStudio((s) => s.learn);
  /* The names the side panel prints, worked out once for the page: the tag over a part says the same. */
  /*
   * After an edit, after its frame. Every part's name looks at every other
   * part (its holders, the heading above it), so the whole map is 0.4 s at 4×
   * CPU on sol face's 800 parts, and it was worked out inside the frame that
   * answers the edit (Enter on typed words, a drag let go). The map follows
   * the parts as a deferred value: React draws the edit first and the names
   * the moment after. The picked parts' names, the tags in view, are worked
   * out with the edit (`pickedNames`, below). `tests/names-after-edit.mjs`.
   */
  const namedNodes = React.useDeferredValue(steadyNodes);
  const names = React.useMemo(() => {
    /* When the map was last worked out, for the test to see it come after the edit's own task. */
    if (typeof performance !== "undefined") performance.mark("studio:names");
    return new Map(namedNodes.map((n) => [n.id, partName(n, namedNodes, (id) => getFeature(id)?.name)]));
  }, [namedNodes]);
  /* Only the picked part wears its ! unless the top bar's count says show them all (`decideShown.ts`).
     Never in Preview: there the board is the site, and a published page cannot carry a ! (`NodeView.tsx`,
     `DecideBadge`). Preview clears the selection, which used to be enough; the count's "all" setting
     outlived it and left every ! standing on the live page (`tests/one-box.mjs`). */
  const mode = useStudio((s) => s.mode);
  const decideAll = useDecideAll() && mode !== "preview";
  /* Which parts ask a question does not change under the hand: read from the parts as they were when it went down (`store/hold.ts`). */
  const decide = React.useMemo(() => new Map(decisions(steadyNodes).filter((d) => !learnState || !partLearned(learnState, d.id)).map((d) => [d.id, d.why])), [steadyNodes, learnState]);
  /*
   * A BOX THAT GREW MOVES WHAT FOLLOWS IT, WHENEVER IT GROWS.
   *
   * The floor in `parts/primitives.tsx` keeps a box's words visible by
   * letting it draw taller than the document says; nothing moved what sat
   * under it unless a flex parent happened to be doing the moving, and on
   * his captured Documentation page twenty-one pairs of parts crossed each
   * other because of it. The arithmetic already existed and ran once, at
   * the end of one import; it is kept up here instead. Captured parts only,
   * and a board with nothing captured on it never settles at all.
   * See `useSettleToWords`.
   */
  const settleFrame = useStudio((s) => s.frameWidth);
  /* Settled once every part is drawn (`drawNear.ts`): below, with `useDrawNear`. */
  const shapes = useStudio(useShallow(pageShapes));
  /* Read here rather than off `getState()` in a handler, because the page's
     own height depends on it: a space drawn below the last part makes the
     page taller and the board must re-render when it does. */
  const spaces = useStudio(useShallow(pageSpaces));
  /*
   * Which strokes are one drawing.
   *
   * The door hangs on the drawing, not on the stroke: a bird is fifteen
   * strokes and one part, and before this every stroke grew its own button.
   */
  const drawings = React.useMemo(() => inkGroups(shapes.filter((sh) => sh.kind === "pen")), [shapes]);
  const groups = useStudio(useShallow(pageGroups));
  const page = useStudio(activePage);
  const selection = useStudio((s) => s.selection);
  /* The picked parts' names now, from the parts as they are: theirs are the tags shown while the map above catches up. */
  const pickedNames = React.useMemo(() => {
    if (namedNodes === steadyNodes || !selection.length) return null;
    const picked = new Set(selection);
    return new Map(steadyNodes.filter((n) => picked.has(n.id)).map((n) => [n.id, partName(n, steadyNodes, (id) => getFeature(id)?.name)]));
  }, [namedNodes, steadyNodes, selection]);
  const tool = useStudio((s) => s.tool);
  /* The select tool's option (`toolOptions.tsx`): a locked group's icons and words scale with it. */
  const scaleContents = useSettingValue<boolean>("studio.groupScaleContents") !== false;
  /* Where the last resize of a locked group met the text clamp, said on its frame. */
  const [ceiling, setCeiling] = React.useState<{ groupId: string; which: "largest" | "smallest" } | null>(null);
  /* The locked groups that are picked whole: each is framed and sized as one thing. */
  /* The box you see, for the snap guides, the marquee and a group's frame (`pageClip.ts#seenBox`, EDIT-ISSUES #36). */
  const lookSeen = useStudio((s) => s.look);
  const seen = React.useCallback((n: StudioNode) => seenBox(n, lookSeen), [lookSeen]);
  const held = React.useMemo(() => groups.flatMap((g) => {
    if (!g.locked) return [];
    const b = groupBounds(nodes, g.id, seen);
    return b && b.members.every((m) => selection.includes(m.id)) ? [{ g, b }] : [];
  }), [groups, nodes, selection, seen]);
  const heldIds = React.useMemo(() => new Set(held.flatMap(({ b }) => b.members.map((m) => m.id))), [held]);
  /*
   * Many picked (a lasso): one frame round them all, one tag, one set of handles.
   * Each part keeps only its thin outline (J, 20 Nov 2026: "this clutter is excessive and hard to read").
   */
  const lasso = React.useMemo(() => {
    if (selection.length < 2) return null;
    const picked = new Set(selection);
    const parts = nodes.filter((n) => picked.has(n.id));
    if (parts.length < 2) return null;
    const b = groupBounds(parts.map((n) => ({ ...n, groupId: SELECTION_FRAME })), SELECTION_FRAME, seen);
    return b ? { b, ids: picked, sizes: parts.slice(0, 40).map((n) => `${names.get(n.id) ?? n.label} ${n.w}×${n.h}`).join("\n") + (parts.length > 40 ? `\n…and ${parts.length - 40} more` : "") } : null;
  }, [selection, nodes, seen, names]);
  /* The parts inside an app area (kit rule 34) are sized by the area, not by handles of their own. */
  const appHeld = React.useMemo(() => inAppAreaIds(nodes), [nodes]);
  /*
   * `zoom` here is the *applied* scale, not the number in the bar.
   *
   * The bar's readout is nominal and the board is drawn at nominal times
   * `BASE_ZOOM`, so that the size J works at reads as 100%. Every use of
   * `zoom` below — the transform, turning a pointer into board coordinates,
   * the hit thresholds, and the 1/zoom counter-scaling that keeps a chip the
   * same size however far in you are — wants the applied one, so the
   * multiplication happens once, here, and nothing downstream has to know.
   */
  const nominalZoom = useStudio((s) => s.zoom);
  const zoom = nominalZoom * BASE_ZOOM;
  const pan = useStudio((s) => s.pan);
  /*
   * A part set right after a line's words follows them wherever they end,
   * on the board as in the Preview (`live/follow.ts`). PST's Balance note
   * read as two rows in the builder's own fonts; in his it wrapped "your"
   * down, and the "?" kept its read place over "matches." (J, 2026-10-10).
   */
  const zoomRef = React.useRef<HTMLDivElement>(null);
  const followers = React.useMemo(() => nodes.flatMap((n) => { const f = followsOf(n); return f && !(n as { state?: unknown }).state ? [{ id: n.id, follows: f }] : []; }), [nodes]);
  React.useLayoutEffect(() => {
    const root = zoomRef.current;
    if (!root || !followers.length) return;
    const find = (id: string) => `[data-node-id="${id.replace(/["\\]/g, "\\$&")}"]`;
    const opts = { words: (id: string) => `${find(id)} > [data-part-drawn]`, scale: zoom };
    let frame = 0;
    /* ♊ NEONFIX: it runs after every draw on purpose (any draw can move where the words end), and each run takes its
       own watcher off; `gone` stops the fonts' late answer from placing again for a run that is over (or unmounted). */
    let gone = false;
    const place = () => { if (gone) return; cancelAnimationFrame(frame); frame = requestAnimationFrame(() => placeFollowers(root, followers, find, opts)); };
    placeFollowers(root, followers, find, opts);
    const seen = new ResizeObserver(place);
    for (const f of followers) { const to = root.querySelector(opts.words(f.follows.id)); if (to) seen.observe(to); }
    void document.fonts?.ready.then(place);
    return () => { gone = true; cancelAnimationFrame(frame); seen.disconnect(); };
  });
  /**
   * Is the hand making a boundary rather than laying down ink?
   *
   * Two doors reach the same place — the shape tool, and the pen once
   * "surface" has been chosen — so the question is asked once here and both
   * the dashed line and the `addSpace` below read the same answer.
   */
  const drawKind = useStudio((s) => s.drawKind);
  const makingASpace = tool === "space" || (tool === "pen" && drawKind === "surface");
  const inkHue = useStudio((s) => s.inkHue);
  const inkWidth = useStudio((s) => s.inkWidth);
  const frameWidth = useStudio((s) => s.frameWidth);
  const showWires = useStudio((s) => s.showWires);
  const fitNonce = useStudio((s) => s.fitNonce);
  const format = useStudio((s) => s.format);
  const look = useStudio((s) => s.look);
  const siteName = useStudio((s) => s.brief.name);
  const theme = React.useMemo(() => themeFrom(format, look, siteName), [format, look, siteName]);
  const wash = React.useMemo(() => washCss(look.light), [look.light]);
  const palette = React.useMemo(() => resolvePalette(format, look), [format, look]);
  /* The page's own ground, where its body has one (`pageGround.ts`). */
  const ground = React.useMemo(() => pageGround(pageAll, palette.bg), [pageAll, palette.bg]);
  const pageMark = React.useMemo(() => complementOf(theme.backdrop), [theme.backdrop]);
  /* The frame being chosen in Import, if one is. Not in the document and
     not in the undo history — a preview is not an edit. */
  const importing = useImportPreview();
  /*
   * One height, where there were two.
   *
   * It had been two: `pageH` for the site and `frameH` for one screen of it,
   * with the site sliding behind the frame's edge as the wheel turned — a
   * window the shape of a visitor's viewport. J has asked for the opposite
   * and was specific about it: hovering the site and scrolling should move
   * down the entire length of the site, the whole of it rendered, *not*
   * scrolling within the same web frame. A window is a boundary, and he does
   * not want one.
   *
   * So the frame is the whole site again, as tall as the last part reaches,
   * and what moves is the surface it stands on — the pane in `StudioPage`.
   * There is no scrollbox inside the frame and no bar on it.
   *
   * The window existed for a reason worth recording, because it is the thing
   * that has to stay solved: a site that grows downwards used to push the
   * parts shelf below the workspace's horizon. It still goes below on a long
   * page — J asked for exactly that, one gesture "on into the categories" —
   * but it is in the same scroller as the board rather than below a second
   * one, so it is where carrying on takes you, and on a page that fits it
   * has not moved at all.
   *
   * A stock viewport height is still the floor, so an empty page is a page
   * rather than a sliver.
   */
  const stock = SCREEN_H[frameWidth] ?? Math.round(frameWidth * 0.625);
  /* Everything the page draws, not only its parts: ink and drawn spaces
     reach below the last part and the window is sized from this. */
  const [drag, setDrag] = React.useState<Drag | null>(null);
  /* A part under the hand is saved once, when it is let go (`store/create.ts#holdSaves`). */
  const holding = drag?.kind === "node" || drag?.kind === "resize";
  React.useEffect(() => {
    if (!holding) return;
    holdSaves(true);
    return () => holdSaves(false);
  }, [holding]);
  /*
   * The page's height does not follow a hand.
   *
   * It is `the lowest thing on the page, plus 160`, which shrink-wraps the
   * content with no slack in it: every pixel a part is dragged downward is
   * a pixel the page grows. That is fine as an answer and wrong as a live
   * one, and J caught both halves of what it does. The preview box resizes
   * under the hand — measured at a 1267x1354 window, one part dragged 240px
   * down took the page from 1960 to 2197 while the button was still held.
   * And the shelf, which is under the board in the same scroller, is pushed
   * down by exactly as much: 1456 to 1606, with the pane's travel going 349
   * to 499. Moving a part said how big the site is and where the categories
   * sit, and it should only ever have said where the part is.
   *
   * The timeline does not do it, which is the clue that narrowed it: it is
   * in the same pane but it is `h-full`, so it never grows and the band
   * below it never moves.
   *
   * So the height is held still for as long as something is being moved,
   * and settles when the hand comes off. Held in a ref rather than state
   * because it is derived — reading it must not cause the render that
   * would change it.
   */
  /* With a state on, the page holds what it draws: a step that grows a part, and moves what is under it down, grows the page (J, 2026-10-05: nothing outside the page). */
  const statesFoot = useStudio((s) => {
    if (!(s.statesOn ?? []).length) return 0;
    const places = placedOnBoard(s), shows = shownOnBoard(s);
    let m = 0;
    for (const n of nodes) { if (!shows(n)) continue; const b = places.get(n.id) ?? n; m = Math.max(m, b.y + b.h); }
    return Math.round(m);
  });
  /* 📐 FIT (J, 18 Nov): an Interface's Screens board runs down to the pane's foot (`boardFit.ts`); a site's does not. */
  const iface = useInterfaceOpen();
  const roomDown = useRoomDown(ref, iface);
  const fillDown = iface && roomDown > TOP_GUTTER ? Math.floor((roomDown - TOP_GUTTER) / zoom) : 0;
  const wanted = Math.max(stock, frameHeight(nodes, 900, { shapes, spaces }), statesFoot, fillDown);
  const settled = React.useRef(wanted);
  /* A drag that moves or resizes something. A pan is not one: it changes
     nothing about the document, so there is nothing to hold still. */
  const handOn = drag?.kind === "node" || drag?.kind === "resize";
  React.useLayoutEffect(() => {
    if (!handOn) settled.current = wanted;
  }, [handOn, wanted]);
  const pageH = handOn ? settled.current : wanted;
  /* The foot a snap aims at: the one on screen, held still for the length of
     a drag by the same ref the frame is drawn from. */
  const settledH = pageH;
  const frameH = pageH;
  /* Nothing scrolls inside the frame, and nothing pans down the ground:
     the pane does it. */
  /*
   * The board is as tall as the site it is showing.
   *
   * This is the measurement the last two attempts missed, and it is worth
   * stating as a number because it is checkable. The board's root was
   * `size-full`: it took the pane's height, whatever the site's height was,
   * and clipped. Measured at a 1267×1278 window with six parts on the page:
   * the root was 943 tall with 1841 of site in it — 898px of the page that
   * no gesture could reach — and the pane it stood in had a scrollHeight
   * equal to its clientHeight, so the pane did not scroll at all. What moved
   * was the board *inside* the root: a pan in a window, which is the box J
   * keeps reporting.
   *
   * So the root is the site's own drawn height plus the ground above and
   * below it, and the pane is what scrolls. The two numbers that say it
   * worked: the root's height is the site's rendered height plus a gutter,
   * and the pane's scrollHeight is that plus the shelf.
   */
  /*
   * Room above the page for anything drawn up there.
   *
   * Almost always zero. The page keeps its origin — y=0 is the site's top
   * and moving it would renumber the document — so when somebody draws
   * above the page the *board* grows to hold it instead. Without this a
   * stroke at y -520 sat 265px above the board's own top: uncut, since the
   * page stopped clipping, and still unreachable, because a scroller only
   * ever travels down. Sideways needs none of this: the board pans across,
   * so a thing off the left is a pan away rather than lost.
   *
   * INK, NOT PARTS. Parts counted too once, so that a captured badge at
   * y -11 stayed reachable zoomed right in. The owner then opened his
   * trumpmorty.fun (trunk 2849a20): the site's planet is a part at
   * (-355, -441), 1109 across, the room above came to 441 × zoom + 24, and
   * every fit — a load, a resize of the window or the pane — opened the page
   * halfway down the screen under an empty starfield. A part hanging off the
   * page is the site's decoration, drawn where the site drew it and cut
   * where the pane ends, like the site's own window cuts it; it never moves
   * where the page opens or how big it is drawn. What a person draws on
   * the ground above the page is theirs to reach, so ink and drawn spaces
   * still make room. `tests/board-overhang-fit.mjs`.
   */
  /*
   * THE SITE'S OWN TOP, when it reaches above the page's (J, 2026-10-06).
   * A site part drawn above y 0 (an import's nav a few pixels up, a screen
   * or a step that lifts the page's head) sat in the gutter under the
   * page's name and was cut by the pane's top as the board scrolled: "a
   * forced overhead barrier". The page is drawn from the highest site part
   * instead, the name above that. Only parts in the site's flow count: one
   * placed by the site itself (`position: absolute` or `fixed`, like
   * trumpmorty's planets) or reaching more than `SITE_TOP_MAX` up is
   * decoration hanging off, and moves nothing (`tests/board-overhang-fit.mjs`).
   */
  const siteTop = useStudio((s) => {
    const places = placedOnBoard(s), shows = shownOnBoard(s);
    let top = 0;
    for (const n of nodes) {
      const pos = (n as { from?: { position?: string } | null }).from?.position;
      if (!shows(n) || pos === "fixed" || pos === "absolute") continue;
      const b = places.get(n.id) ?? n;
      if (b.y >= 0 || b.y + b.h <= 0 || b.y < -SITE_TOP_MAX) continue;
      top = Math.min(top, b.y);
    }
    return Math.round(top);
  });
  /* 🔍 FOCUS: the piece stands in the middle of the pane, so the board is the pane's own height and what is "above" is whatever puts the piece's top there (it may be less than nothing). */
  const focusTop = focus && roomDown ? focusTopAt(focus.box, roomDown, zoom) : null;
  const above = focus && focusTop !== null ? Math.round(focusTop - focus.box.y * zoom) - TOP_GUTTER : Math.round(Math.max(frameTopReach({ shapes, spaces }), -siteTop) * zoom);
  const boardH = focus && roomDown ? roomDown : Math.round(pageH * zoom) + TOP_GUTTER + above;
  /* 🎯 BOARDIN (J, 27 Nov: "the board is also limited to only being dragged side to side while it shouldnt be limited"): an Interface's board stands in a pane as tall as itself, so there was no scroll for the down half of a drag to go to. It moves down and up by the pan, as it already moved across; a site keeps the pane's own scroll. Focus places the piece itself. */
  const lifts = iface && !focus;
  const lift = lifts ? Math.round(pan.y) : 0;
  const liftRef = React.useRef({ on: lifts, by: lift });
  liftRef.current = { on: lifts, by: lift };

  /*
   * Growing the surface upward must not move what you are looking at.
   *
   * `above` changes the moment a stroke crosses the page's top edge, and
   * everything below it shifts down by that much. Left alone, the page
   * jumps out from under the hand mid-stroke. The pane is scrolled by the
   * same amount in the same frame, so the ground appears where it was and
   * only the room above it is new.
   */
  const grown = React.useRef(above);
  React.useLayoutEffect(() => {
    const step = above - grown.current;
    grown.current = above;
    /*
     * Only while a hand is on the board.
     *
     * This exists for one moment: a stroke crossing the page's top edge
     * mid-draw, where the ground must not jump out from under the hand. It
     * was firing on load as well — the document hydrates after the first
     * paint, so `above` goes from nothing to its real size in a step or two
     * and the pane was nudged for each — and a Builder that opens 355px
     * down its own scroll is in the one place it must never be. A guard
     * that skipped the first step only halved it; the honest condition is
     * whether anybody is actually drawing.
     */
    if (!step || !drag) return;
    const pane = ref.current?.closest("[data-studio-pane]");
    if (pane instanceof HTMLElement) pane.scrollTop += step;
  }, [above]);


  /* `data-board-drag` used to be set here for the length of a drag, and the
     ground held still while it was. The ground does not stop for anything
     now — the pause was paying for a per-frame cloud repaint that no longer
     exists — so nothing reads the flag and nothing writes it. */
  const [marquee, setMarquee] = React.useState<{ x: number; y: number; w: number; h: number } | null>(null);
  /*
   * THE SAME RECTANGLE, WITHOUT WAITING FOR A RENDER. State draws it; this
   * is what the release reads. The release's handler is the one from the
   * last render, so reading state there needed a render to land between the
   * last move and the release: a dropped frame on a loaded machine and the
   * release saw the rectangle one move late, or not at all, and picked the
   * box the hand drew across instead of what it drew round. Written on every
   * move and cleared with the state. `tests/marquee-burst.mjs`.
   */
  const marqueeRef = React.useRef<{ x: number; y: number; w: number; h: number } | null>(null);
  const [ink, setInk] = React.useState<[number, number][] | null>(null);
  // The last line that was not a closed one, so the board can say so where it was drawn.
  const [refused, setRefused] = React.useState<{ points: [number, number][]; at: number; hand?: { x: number; y: number } } | null>(null);
  // A wire that has just joined two parts: the wire draws itself on and
  // both parts ring once. Kept for half a second, then forgotten.
  const [fresh, setFresh] = React.useState<{ wire: string; nodes: string[] } | null>(null);
  React.useEffect(() => {
    if (!fresh) return;
    const t = window.setTimeout(() => setFresh(null), 700);
    return () => window.clearTimeout(t);
  }, [fresh]);
  const [guides, setGuides] = React.useState<Guides>({ x: [], y: [] });

  /** The scroller the board stands in — the one thing that moves down. */
  const paneOf = React.useCallback(() => {
    const pane = ref.current?.closest("[data-studio-pane]");
    return pane instanceof HTMLElement ? pane : null;
  }, []);
  const paneTop = React.useCallback(() => paneOf()?.scrollTop ?? 0, [paneOf]);

  /** Screen → canvas coordinates. */
  /*
   * THE EDGE SCROLL.
   *
   * His words: "when i move an element up the website it should scroll for me
   * as i reach the boundary as well as downward". Measured before this: held
   * still against the foot of the pane with a part in hand, the pane went
   * 0 -> 0. There was no edge scroll in either direction.
   *
   * It is a loop rather than something done on each pointer move, because the
   * hand is *still* when it is against an edge \u2014 there are no more moves to
   * hang it off. Each tick nudges the pane and then re-applies the drag at the
   * same point on screen: the board's box moves with the pane's scroll, so the
   * same screen point maps a little further down the page each time and the
   * part travels with it, staying under the hand.
   */
  const handAt = React.useRef<{ x: number; y: number } | null>(null);
  const dragRef = React.useRef(drag);
  dragRef.current = drag;
  const carryRef = React.useRef<((x: number, y: number) => void) | null>(null);
  /**
   * The last press on a part, so a second press on the same one can be told
   * from a first.
   *
   * A pointer event carries no click count — `detail` is 0 on every
   * `pointerdown` by spec — and the `dblclick` that does carry one is
   * delivered to whatever captured the pointer, which is the board, never
   * the part. So the two presses are timed here.
   */
  const pressed = React.useRef<{ id: string; at: number; x: number; y: number } | null>(null);

  const toCanvas = React.useCallback(
    (clientX: number, clientY: number) => {
      const rect = ref.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0 };
      /* `rect` is the board's own box in the window, so the pane's scroll is
         already in it: there is nothing to add for how far down we are. */
      return { x: (clientX - rect.left - pan.x) / zoom, y: (clientY - rect.top - TOP_GUTTER - above - lift) / zoom };
    },
    [pan.x, zoom, above, lift],
  );

  /* ------------------------------------------------ 🖐️ PAN: move the view
   * One place moves the view for a pinch, ctrl+wheel and two fingers: it
   * puts the board point `p` back under the screen point (x, y), by panning
   * across (the pane's own scroll across on an Interface) and scrolling the
   * pane down. Read fresh each time (the store, the board's box), never from
   * a render's closure, because many moves land between two renders.
   */
  const aboveRef = React.useRef(above);
  aboveRef.current = above;
  /** A zoom asked for and not yet drawn: where its anchor must land once it is. */
  const zoomAt = React.useRef<{ x: number; y: number; p: { x: number; y: number } } | null>(null);
  const canvasAt = React.useCallback((x: number, y: number) => {
    const rect = ref.current?.getBoundingClientRect();
    const st = useStudio.getState();
    const z = st.zoom * BASE_ZOOM;
    if (!rect) return { x: 0, y: 0 };
    return { x: (x - rect.left - st.pan.x) / z, y: (y - rect.top - TOP_GUTTER - aboveRef.current - liftRef.current.by) / z };
  }, []);
  const placeAt = React.useCallback((a: { x: number; y: number; p: { x: number; y: number } }) => {
    const rect = ref.current?.getBoundingClientRect();
    const pane = ref.current?.closest("[data-studio-pane]");
    if (!rect) return;
    const st = useStudio.getState();
    const z = st.zoom * BASE_ZOOM;
    const offX = rect.left + st.pan.x + a.p.x * z - a.x;
    const offY = rect.top + TOP_GUTTER + aboveRef.current + liftRef.current.by + a.p.y * z - a.y;
    if (offX) {
      if (interfaceOpen() && pane instanceof HTMLElement) pane.scrollLeft += offX;
      else st.setPan({ x: st.pan.x - offX, y: st.pan.y });
    }
    /* 🎯 BOARDIN: an Interface's board moves down by its pan (the pane has no scroll down there). */
    if (offY && liftRef.current.on) { const y = useStudio.getState().pan.y - offY; liftRef.current = { on: true, by: Math.round(y) }; st.setPan({ x: useStudio.getState().pan.x, y }); }
    else if (offY && pane instanceof HTMLElement) pane.scrollTop += offY;
  }, []);
  /**
   * Zoom by `factor`, keeping the board point that was under `from` under
   * `to` (the same point for a wheel; the fingers' old and new midpoint for a
   * pinch, so a pinch that also slides pans as it zooms). The store keeps its
   * own limits (`view.ts#setZoom`).
   */
  const zoomBy = React.useCallback((factor: number, from: { x: number; y: number }, to: { x: number; y: number }) => {
    const st = useStudio.getState();
    /* A zoom still waiting to be drawn keeps its anchor: the box and the height above are the old zoom's until it is. */
    const p = zoomAt.current?.p ?? canvasAt(from.x, from.y);
    const was = st.zoom;
    if (factor !== 1) st.setZoom(was * factor);
    if (useStudio.getState().zoom !== was || zoomAt.current) zoomAt.current = { x: to.x, y: to.y, p };
    else placeAt({ x: to.x, y: to.y, p });
  }, [canvasAt, placeAt]);
  React.useLayoutEffect(() => {
    const a = zoomAt.current;
    zoomAt.current = null;
    if (a) placeAt(a);
  }, [zoom, placeAt]);
  /* Two fingers on a touch screen: a slide pans, a spread or pinch zooms about them. */
  const fingers = React.useRef(new Fingers());
  const twoAt = React.useRef<Pair | null>(null);

  /* ---------------------------------------------------- fit the frame
   *
   * TWO QUANTITIES, AND THEY ARE NOT THE SAME ONE.
   *
   * The page's SIZE is set by its content. It grows downward and outward to
   * hold everything drawn on it, and that is `pageH` and `frameTopReach`
   * above — a rule that took three goes to land and is not traded for
   * anything. Nothing here touches it.
   *
   * The ZOOM is set by the pane's WIDTH, and by nothing else. The page picks
   * a zoom so its width plus the gutter fits across, and if the page is then
   * taller than the pane the pane scrolls down over it at a size a person
   * can read.
   *
   * THE HEIGHT MUST NEVER BIND, and this is the third time round on it, so
   * the reasoning is written down rather than the answer. Fitting the height
   * too is superficially the same rule said twice, and it is not: the page's
   * height is its content's, so a height fit makes the zoom a function of
   * how much is on the page. Measured on the deploy with a 1440×2224 page in
   * a 1509×1191 pane — page window 567×899, a third of its size, every part
   * on screen at once and none of them readable, `scrollHeight` 2285 against
   * a `clientHeight` of 2285 and nothing to scroll. Adding one element low
   * on the page shrank everything already on it. A site is not a diagram and
   * is not meant to be seen all at once.
   *
   * What the height fit was reaching for was a real rule — he must never
   * load in unable to see the categories — and that rule has its own
   * mechanism now and does not need this one: the shelf's band is stuck to
   * the pane's bottom (`sticky bottom-0` in `StudioPage`), so the categories
   * are on screen from the first frame at any page length, and the site runs
   * up behind them as you scroll.
   */
  const fitZoom = React.useCallback(
    (vw: number) => {
      /* Across: the frame's two side edges on screen with a gutter either
         side. In nominal terms, because that is what the store holds — the
         width is divided by the base so the *drawn* frame is what is being
         fitted. */
      const across = (vw - FRAME_GUTTER) / (frameWidth * BASE_ZOOM);
      /*
       * ACROSS ONLY: THE PAGE'S WIDTH FILLS THE PANE. Fitting its first
       * screen down too (`SCREEN_H` above the shelf) opened an imported
       * 1440 page at 37 to 49%, and the owner read that as the board framing
       * something bigger than the page (2026-10-03: "fit-to-page to frame
       * the page itself"). The shelf stays stuck to the pane's foot, so the
       * categories are on screen whatever runs under it.
       */
      return Math.max(FIT_MIN, Math.min(1, across));
    },
    [frameWidth],
  );

  /*
   * What the frame was last fitted for: every input to the fit, not only the
   * pane's width. The height matters now, and so does the page's own grown
   * size — a part dropped at the foot of the page makes the page taller and
   * the fit has to answer that the same way it answers a narrower window.
   * If all of them are as they were, the fit is current; if any has moved,
   * the fit is stale, whoever failed to say so.
   */
  const fittedFor = React.useRef<string | null>(null);
  /* The fit's one input, so the whole of what has to be remembered. It was
     a composite while the height bound too; a page that grows no longer
     changes the zoom, so a page that grows must not re-fit. */
  /* The width alone: the fit is across only (`fitZoom`). The height was in
     the key, so the shelf lowering under a carried card (`cardCarry.ts`) or
     its grip re-fitted the board and threw the page back to its top. */
  /* The pane's width as last read where reading it is cheap: after a fit, in the observer, the window's resize and the clock below. The render-time check compares this, never the live width (`tests/drag-no-reflow.mjs`). */
  const paneSeen = React.useRef<string | null>(null);
  const fitKey = (pane: Element) => (paneSeen.current = `${pane.clientWidth}`);

  const fitTo = React.useCallback((pane: Element) => {
    const vw = pane.clientWidth;
    if (!vw) return;
    /* 🔍 FOCUS: while one piece is alone in frame the fit is to that piece, not to the page's frame. */
    const st = useStudio.getState();
    const alone = interfaceOpen() ? viewOf(st.nodes.filter((n) => n.pageId === st.activePageId), useFocus.getState()) : null;
    if (alone) { aimFocus(pane, alone.box); fittedFor.current = fitKey(pane); return; }
    const z = fitZoom(vw);
    /* Centred on the frame as *drawn*, which is `z` times the base and not
       `z`. Centring on the nominal size put a 1.21× frame in a 1× gap and
       hung it off the right of the pane — `board-layout` caught it: "frame
       324,149 677×437 in 752×733". */
    const drawn = z * BASE_ZOOM;
    /* Only across. Down is the gutter, and the gutter is a constant. */
    const x = Math.round((vw - frameWidth * drawn) / 2);
    const store = useStudio.getState();
    if (store.zoom !== z) store.setFitZoom(z);
    if (store.pan.x !== x || store.pan.y !== 0) store.setPan({ x, y: 0 });
    /*
     * Last, and that ordering is the fix rather than a detail.
     *
     * The version this replaces wrote the width down *before* fitting, in
     * the observer's own callback: `was = pane.clientWidth; apply()`. A
     * throw anywhere inside `apply` — and a throw inside a ResizeObserver
     * callback is swallowed by the browser, with nothing in the console and
     * nothing on the page — left the new width recorded and the fit undone,
     * so the next notification for that width was discarded as already
     * handled and the frame kept the zoom it had for ever. That is the
     * exact shape of what J is seeing, and it is unfalsifiable from here
     * because it leaves no trace. Written in this order the memory is only
     * ever of a fit that actually happened, so a fit that fails is retried
     * by the next render rather than remembered as done.
     */
    fittedFor.current = fitKey(pane);
  }, [fitZoom, frameWidth]);

  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    /*
     * Watch the pane, not the board.
     *
     * The board's own height is a function of the zoom now, so a board that
     * watched itself would fit, grow, notice it had grown, and fit again —
     * and a person zooming in would be zoomed back out by their own gesture.
     * The pane is the thing whose shape is an instruction.
     */
    const pane = el.closest("[data-studio-pane]") ?? el.parentElement ?? el;
    const apply = () => {
      /* 🎯 MARKVIEW part 3: a reload at the same width, on the same page, goes back to where J was. */
      const kept = pane instanceof HTMLElement ? takeBoardView(pane.clientWidth) : null;
      if (kept && pane instanceof HTMLElement) {
        const store = useStudio.getState();
        store.setFitZoom(fitZoom(pane.clientWidth));
        store.setZoom(kept.zoom);
        store.setPan(kept.pan);
        fittedFor.current = fitKey(pane);
        doneWithBoardView();
        /* The board's height follows the zoom, so the scroll waits for it to be drawn. */
        requestAnimationFrame(() => requestAnimationFrame(() => { pane.scrollTop = kept.top; pane.scrollLeft = kept.left; }));
        return;
      }
      fitTo(pane);
      if (pane instanceof HTMLElement) pane.scrollTop = 0;
    };
    apply();
    const unwatch = pane instanceof HTMLElement ? watchBoardView(pane) : () => {};
    /*
     * The frame's width is the pane's width less a gutter, so a pane that
     * changes width is a frame that changes width. Its *height* changing is
     * the shelf or the window growing, which the fit has no opinion about.
     *
     * Two witnesses to the same event, and a third below. J reported, off
     * the deploy, a frame keeping the zoom it had been fitted at for a 1509
     * pane while the pane was 772 — 1381 wide in 772 of room, 673 of the
     * site off the right edge. His pane widths are this layout's to the
     * pixel at all three of his window sizes, so the only thing that
     * differed was the zoom, and 1381 is exactly this fit at his widest.
     * The shape of it is a fit that ran once and never again.
     *
     * IT HAS NOT BEEN REPRODUCED HERE, and that is worth writing down
     * rather than papering over: not in dev, not in a clean production
     * build, not on a fresh load at 1000, 1300 or 1737, not through the
     * metrics override, not through a real window resize over CDP, not
     * through a fifty-pixel drag of the edge from 1700 to 950, not with the
     * tab hidden, not after a hand zoom, not after the frame-width keys,
     * and not across a Preview or a Finish round trip. Every one of those
     * tracked the pane.
     *
     * So these are not a diagnosis. They are three independent ways of
     * noticing the same thing, on the reasoning that a fault whose shape is
     * "the one notifier did not fire" is answered by not having one
     * notifier.
     */
    /* Under Preview the board is kept, hidden (`StudioPage`), and the pane is wider without the side panel: no fit for a width it is not shown at, so coming back needs none either. */
    /* The width is read first, whatever the view, so the render-time check below has it on coming back to design. */
    const again = () => {
      const key = fitKey(pane);
      if (useStudio.getState().mode !== "design") return;
      if (key !== fittedFor.current || (boardViewWaiting() && pane instanceof HTMLElement && takeBoardView(pane.clientWidth))) apply();
    };
    const ro = new ResizeObserver(again);
    ro.observe(pane);
    window.addEventListener("resize", again);
    /*
     * And one that is not told anything at all.
     *
     * The render-time check below was written as this third witness and it
     * is not one on its own: a render happens because something changed, and
     * a notification that goes missing changes nothing, so nothing renders
     * and nothing looks. Measured — with the observer's notification dropped
     * and the window's resize event taken away, the page sat 609px too wide
     * for two and a half seconds and would have sat there for ever.
     *
     * So the last witness is a clock. Four hundred milliseconds, one integer
     * read, and a comparison: well inside the second J asks the fit to come
     * right in, and nothing at all when the width has not moved, which is
     * almost always. `clientWidth` on an idle page whose layout is clean is
     * a read, not a reflow, and the cost was measured against a build that
     * does not have it — the deployment, put behind a local mirror — rather
     * than asserted: the Builder idle for three seconds, 60.2 fps there and
     * 60.3 here, no long tasks on either side.
     */
    const tick = window.setInterval(again, 400);
    return () => {
      ro.disconnect();
      unwatch();
      window.removeEventListener("resize", again);
      window.clearInterval(tick);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitNonce, frameWidth, fitZoom, fitTo]);

  /*
   * A page you have not seen starts at its top.
   *
   * The pane is one scroller for whichever page is on the board, so going
   * from one to another left the new one at the old one's scrollTop: with
   * five screens on each, switching from the home page 437px down landed
   * 437px down a page nobody had looked at yet. J's rule for anywhere that
   * is not the home page is downward movement only, and arriving part-way
   * down is not the top of that movement.
   *
   * Only on a change of page, so it cannot fight a person's own scrolling,
   * and in a layout effect so the new page is never painted at the old
   * offset first.
   */
  /* 🔍 FOCUS: a piece coming into frame (Focus turned on, the wheel turned) is fitted then; not while it is edited, so a part dragged out does not move the camera. */
  const focusRoot = focus?.root ?? null;
  React.useLayoutEffect(() => {
    const pane = ref.current?.closest("[data-studio-pane]");
    if (!focusRoot || !(pane instanceof HTMLElement)) return;
    const st = useStudio.getState();
    const v = viewOf(st.nodes.filter((n) => n.pageId === st.activePageId), useFocus.getState());
    if (v) { aimFocus(pane, v.box); pane.scrollTop = 0; pane.scrollLeft = 0; }
  }, [focusRoot, roomDown]);

  const pageId = page?.id ?? null;
  const cameFrom = React.useRef(pageId);
  React.useLayoutEffect(() => {
    if (cameFrom.current === pageId) return;
    cameFrom.current = pageId;
    const pane = ref.current?.closest("[data-studio-pane]");
    if (pane instanceof HTMLElement) pane.scrollTop = 0;
  }, [pageId]);

  /*
   * And the same comparison at render time, which is free and catches the
   * case a moment sooner than the clock would: the pane's width against the
   * width the frame was fitted for. A render happens for a hundred reasons
   * and the comparison is two numbers; if they agree, which is almost
   * always, it does nothing. On its own it is not a witness — see the clock
   * above for why — but beside one it costs nothing to keep.
   *
   * The condition is the *pane's width*, deliberately, and not whether the
   * frame overruns the pane. Those are different rules and only one of them
   * is right. A person who has zoomed in has asked for a frame wider than
   * the room — the board pans across, so nothing is out of reach — and
   * snapping that back would make the zoom-in key do nothing at all, which
   * is a fault of its own and one I caught this way: four presses took the
   * frame to 2022 in a 1509 pane, and the first version of this undid every
   * one of them. Only a pane that has changed width since the fit is stale,
   * and only a stale fit is put right.
   *
   * NOT FREE, AS IT TURNED OUT: the *comparison* is two numbers, but reading
   * `clientWidth` straight after React has written the DOM makes the
   * browser lay the whole board out there and then. On the sol face board
   * (800 parts, 13,500 elements) that was 3.9 s of a 5.5 s twenty-move drag,
   * a full layout on every move. So this compares the width last read where
   * reading is cheap (`paneSeen`). A fit that failed, or was skipped outside
   * the design view, is still retried at the next render.
   */
  React.useLayoutEffect(() => {
    const pane = ref.current?.closest("[data-studio-pane]");
    if (!(pane instanceof HTMLElement)) return;
    const seen = paneSeen.current;
    if (!seen || seen === "0" || seen === fittedFor.current || useStudio.getState().mode !== "design") return;
    fitTo(pane);
  });

  /* ------------------------------------------------------------- wheel */
  /*
   * The wheel is not handled here at all, down the page.
   *
   * Three goes at this, and the first two both ended in the same place: a
   * gesture that moved something *inside* a fixed box. First the site slid
   * behind the frame's edge; then the board panned under a `size-full` root.
   * Both are a scrollbox with the bar turned off, and both stop somewhere
   * that is not the end of the page.
   *
   * The board is as tall as the site now and stands in a pane that scrolls,
   * so the browser's own scroll is the whole mechanism: one gesture runs
   * from the head of the site, down every part of it, and on into the
   * categories below, because they are all in the same scroller. Nothing to
   * clamp, nothing to hand over, no floor to compute.
   *
   * What is left here is the two gestures that are not a scroll: zoom, and
   * moving the board *across* the ground, which has no scroller to fall to.
   */
  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      const store = useStudio.getState();
      /* With a part picked, the step gesture (`stepPick.ts#STEP_GESTURE`: the wheel over the stepping area) steps the pick out to the bigger box or back in; the page does not scroll there. Off the area the wheel scrolls as ever. */
      if (store.mode === "design" && store.tool === "select") {
        const area = stepArea();
        /* Over the area by its box, not by the DOM: the parts are a flat list, so what holds what is not an ancestor. */
        const box = area ? document.querySelector(`[data-node-id="${CSS.escape(area)}"]`)?.getBoundingClientRect() : null;
        const overArea = !!box && e.clientX >= box.left && e.clientX <= box.right && e.clientY >= box.top && e.clientY <= box.bottom;
        if (area) {
          const dir = wheelStep(e, overArea);
          if (dir) { e.preventDefault(); play((dir > 0 ? stepOut() : stepIn()) ? "tap" : "deny"); return; }
          if (STEP_GESTURE === "alt-wheel" ? e.altKey : STEP_GESTURE === "scroll-on-picked" && overArea && !e.altKey) { e.preventDefault(); return; }
        }
      }
      const pane = el.closest("[data-studio-pane]");
      const d = wheelPixels(e, pane instanceof HTMLElement ? pane.clientHeight : 800);
      /* 🎯 BOARDIN (J, 27 Nov: "while working on a interface the scroll wheel shouldnt need ctrl pressed to do its work and i should be able to scroll from off the actual board"): on an Interface the plain wheel zooms as Ctrl+wheel does, anywhere over the board's ground. Shift keeps it sideways; a list or text box under the pointer that still scrolls keeps its wheel. */
      /* ⌨️ CPANEL5 (J, 6 Dec 09:43: "scroll wheel on the builder board should only zoom when holding ctrl otherwise it should just go up and down vertically"): the plain wheel no longer zooms an Interface. */
      const ifaceZoom = false;
      if (e.ctrlKey || e.metaKey || ifaceZoom) {
        /* 🖐️ PAN: a pinch (a trackpad sends it as ctrl+wheel) or ctrl+wheel zooms about the pointer, by as much as the fingers moved; a mouse notch is the 8% it was. */
        e.preventDefault();
        const at = { x: e.clientX, y: e.clientY };
        zoomBy(pinchFactor(d.y), at, at);
        return;
      }
      /* Straight down (every mouse wheel): the pane's, untouched: no
         preventDefault, no clamp, no handover. Falling through to the
         browser is the fix. */
      /* 🖥 CPANEL6 (J, 6 Dec: "scrolling up and down with my scroll wheel doesnt go up and down like it should"): an Interface's board stands in a pane as tall as itself (nothing to scroll), so its plain wheel moves the board by its pan, down and up (Shift: sideways). A list or text box under the pointer that still scrolls keeps its wheel. */
      if (liftRef.current.on && (d.x || d.y) && !ownScroller(e.target, el, d.x, d.y)) {
        e.preventDefault();
        const s2 = useStudio.getState();
        s2.setPan({ x: s2.pan.x - d.x, y: s2.pan.y - d.y });
        return;
      }
      if (!d.x) return;
      /* 📐 FIT: an Interface's pane scrolls across on its own (Shift turns the wheel sideways in the browser). */
      if (interfaceOpen()) return;
      /* A text box or list under the pointer that still scrolls that way keeps its wheel. */
      if (ownScroller(e.target, el, d.x, d.y)) return;
      /* 🖐️ PAN: across AND down from the one gesture, as a page scrolls; it used to keep only the bigger of the two. */
      e.preventDefault();
      store.setPan({ x: store.pan.x - d.x, y: store.pan.y });
      if (d.y && !e.shiftKey && pane instanceof HTMLElement) pane.scrollTop += d.y;
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomBy]);

  /* ---------------------------------------------------------------- drop */
  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    /*
     * A PICTURE DRAGGED OFF THE GENERATE PANEL, AT THE SIZE IT REALLY IS.
     *
     * HIS WORDS: "the output should also be draggable off the output image
     * onto the web design 1 to 1". So the drag carries the picture's own
     * pixel size and the board uses it rather than guessing a box — one to
     * one is the point, and a picture landed in a default rectangle is a
     * picture that has been resized on the way in.
     *
     * It gives back proportionally when it is wider than the page, because
     * the alternative is a part standing off both edges, and it lands as an
     * ordinary Picture part he can select, move and resize like any other:
     * nothing generated is ever baked into the page behind his back.
     */
    /*
     * ANY PICTURE, FROM ANYWHERE, WHOLE (`pictureDrop.ts`). The Render panel's
     * own drag, a file from disk, a link or an <img> from another page: read
     * to the last byte, checked, and kept as a stored picture on a Picture
     * part at its own size. It was written into the part as a `data:` URL,
     * and Chrome will not load one past 2 MB: a 1024² PNG drew a strip.
     * Nothing is placed until all of it is here, and what cannot be is said.
     */
    const featureDrag = e.dataTransfer.getData("application/x-studio-feature");
    /* 🪐 FLOATMODEL: a .glb or .gltf floats on its own beside the page; several dropped together are takes, side by side (`models/float/store.ts`). */
    const models = featureDrag ? [] : modelsIn(Array.from(e.dataTransfer.files ?? []));
    if (models.length) {
      addFloating(models, toCanvas(e.clientX, e.clientY), { x: 0, y: siteTop, w: frameWidth, h: frameH - siteTop });
      play("confirm");
      haptic();
      return;
    }
    const got = featureDrag ? null : readDrop(e.dataTransfer);
    if (got && hasPicture(got)) {
      const p0 = toCanvas(e.clientX, e.clientY);
      /* 🧺 SWEEPUP (NEONBOARD): a failed read or upload says so instead of vanishing, and a new picture is one undo step. */
      const failed = (why: unknown) => {
        play("deny");
        news.publish({ key: "studio:picture-drop", title: "The picture was not kept", body: why instanceof Error ? why.message : "It could not be read or saved.", level: "warn", source: "studio", toast: { durationMs: 9000 } });
      };
      void pictureFrom(got).then(async (pic) => {
        if (!pic) return;
        if (!pic.ok) {
          play("deny");
          news.publish({ key: "studio:picture-drop", title: "The picture was not kept", body: pic.says, level: "warn", source: "studio", toast: { durationMs: 9000 } });
          return;
        }
        const made = await putPicture(pic.blob, { alt: pic.name === "Picture" ? "" : pic.name, from: "upload" });
        /*
         * DROPPED ONTO A DRAWN SHAPE: the shape is its mask. The picture goes
         * inside the outline, clipped to it, and the kit's border, light and
         * shadow stay round it. The topmost shape under the hand takes it.
         */
        const st0 = useStudio.getState();
        const into = st0.nodes.filter((n) => n.pageId === st0.activePageId && n.worn && n.worn.what !== "path" && insideOutline(n.worn, n, [p0.x, p0.y])).pop();
        if (into?.worn) {
          st0.updateNode(into.id, { picture: made, worn: { ...into.worn, what: into.worn.what === "button" ? "button" : "frame" } });
          st0.setSelection([into.id]);
          play("confirm");
          haptic();
          return;
        }
        const scale = Math.min(1, frameWidth / pic.w);
        const w = Math.round(pic.w * scale);
        const h = Math.round(pic.h * scale);
        const st = useStudio.getState();
        st.addNode("picture", snapGrid(p0.x - w / 2), snapGrid(p0.y - h / 2), { w, h, label: "Picture", picture: made });
        play("confirm");
        haptic();
      }).catch(failed);
      return;
    }
    if (featureDrag) placeFeature(featureDrag, e.clientX, e.clientY);
  };

  /* A new part where a shelf card was let go: the browser's drag, or a card carried by the hand (`cardCarry.ts`). */
  const placeFeature = (featureId: string, clientX: number, clientY: number) => {
    const p = toCanvas(clientX, clientY);
    const feature = getFeature(featureId);
    const w = feature?.w ?? 420;
    const h = feature?.h ?? 88;
    // Full-width parts land flush; everything else lands centred on the cursor.
    let x = w >= frameWidth ? 0 : snapGrid(p.x - w / 2);
    let y = snapGrid(p.y - h / 2);
    /* A button that stays on screen (back to top) never lands against the edge: 24px in at least. */
    if (onScreenButton({ featureId, w, h })) { const In = MIN_INSET + 8; x = Math.min(Math.max(In, x), frameWidth - w - In); y = Math.max(In, y); }
    useStudio.getState().addNode(featureId, x, y, { w: Math.min(w, frameWidth), h });
    play("confirm");
    haptic();
  };

  const placeRef = React.useRef(placeFeature);
  placeRef.current = placeFeature;
  React.useEffect(() => {
    const go = (e: Event) => {
      const d = (e as CustomEvent<{ featureId: string; clientX: number; clientY: number }>).detail;
      if (d?.featureId) placeRef.current(d.featureId, d.clientX, d.clientY);
    };
    window.addEventListener("studio:place-feature", go);
    return () => window.removeEventListener("studio:place-feature", go);
  }, []);

  /* ---------------------------------------------------------- snapping */
  const snapSelection = React.useCallback(
    (rects: { x: number; y: number; w: number; h: number }[], ids: Set<string>) => {
      const thr = 6 / zoom;
      const left = Math.min(...rects.map((r) => r.x));
      const right = Math.max(...rects.map((r) => r.x + r.w));
      const top = Math.min(...rects.map((r) => r.y));
      const bottom = Math.max(...rects.map((r) => r.y + r.h));
      const cx = (left + right) / 2;
      const cy = (top + bottom) / 2;
      const xs = [0, frameWidth / 2, frameWidth];
      /*
       * The page has a foot, and it is a target like any other edge.
       *
       * This was `[0]` — the top and nothing else — while the sides had left,
       * middle and right. His words: "i should be able to snap to bottom like
       * i can the top and sides." It is the settled height rather than the
       * wanted one, so what he snaps to is the foot he can see while his hand
       * is still down, not one recomputed from where the part has got to.
       */
      const ys = [0, settledH / 2, settledH];
      for (const n of nodes) {
        if (ids.has(n.id)) continue;
        const b = seen(n);
        xs.push(b.x, b.x + b.w / 2, b.x + b.w);
        ys.push(b.y, b.y + b.h / 2, b.y + b.h);
      }
      let dx = 0;
      let dy = 0;
      let bestX = thr;
      let bestY = thr;
      const gx: number[] = [];
      const gy: number[] = [];
      for (const c of xs) {
        for (const edge of [left, cx, right]) {
          const d = c - edge;
          if (Math.abs(d) < bestX) {
            bestX = Math.abs(d);
            dx = d;
            gx.length = 0;
            gx.push(c);
          }
        }
      }
      for (const c of ys) {
        for (const edge of [top, cy, bottom]) {
          const d = c - edge;
          if (Math.abs(d) < bestY) {
            bestY = Math.abs(d);
            dy = d;
            gy.length = 0;
            gy.push(c);
          }
        }
      }
      return { dx, dy, guides: { x: gx, y: gy }, snapped: gx.length > 0 || gy.length > 0 };
    },
    [nodes, zoom, frameWidth, settledH, seen],
  );

  /**
   * Put the parts in hand where the hand is, snapped.
   *
   * Pulled out of the move handler so the edge scroll can call it with the
   * hand standing still: the scroll changes what a fixed point on screen
   * means in the page, so the same call carries the part along with it.
   */
  const carry = React.useCallback((dx: number, dy: number) => {
    const d = dragRef.current;
    if (!d || d.kind !== "node" || !d.ids?.length || !d.origin) return;
    const ids = new Set(d.ids);
    /* Its own edges as drawn: a part its own translate shifts snaps by the edges you see (EDIT-ISSUES #36); the shift is fixed, so the hand's dx, dy still go onto the stored box below. */
    const byId = new Map(useStudio.getState().nodes.map((n) => [n.id, n]));
    const rects = d.ids.map((id) => { const o = d.origin![id]!, n = byId.get(id); const b = n ? seen({ ...n, ...o }) : o; return { ...b, x: b.x + dx, y: b.y + dy }; });
    const snap = snapSelection(rects, ids);
    /* A state stops at its frame's edge, and what moves with it stops there too (`stateFrames.ts#clampMove`). */
    const by = clampMove(useStudio.getState().nodes, d.ids, d.origin, dx + snap.dx, dy + snap.dy, d.frames);
    const positions: Record<string, { x: number; y: number }> = {};
    for (const id of d.ids) positions[id] = { x: Math.round(d.origin![id]!.x + by.dx), y: Math.round(d.origin![id]!.y + by.dy) };
    useStudio.getState().setPositions(positions);
    setGuides(snap.guides);
    /* ♊ NEONFIX: kept in `dragRef` at once, so the next move reads "moved" before the board has drawn again. */
    const held: Drag = { ...d, moved: true, snapped: snap.snapped };
    dragRef.current = held;
    setDrag(held);
  }, [snapSelection, seen]);

  carryRef.current = (clientX: number, clientY: number) => {
    const d = dragRef.current;
    if (!d) return;
    const p = toCanvas(clientX, clientY);
    carry(p.x - d.startX, p.y - d.startY);
  };

  /* Every drag but a pan (which scrolls the pane itself) scrolls at the edges, faster the further in (`edgeScroll.ts`). */
  const moveRef = React.useRef<((e: { clientX: number; clientY: number }) => void) | null>(null);
  React.useEffect(() => {
    const kind = drag?.kind;
    if (!kind || kind === "pan") { handAt.current = null; return; }
    return startEdgeScroll(() => handAt.current, (at) => {
      /* A move re-applied at the same point on screen: the part, the box or the line travels with the page. */
      if (kind === "node") carryRef.current?.(at.x, at.y);
      else moveRef.current?.({ clientX: at.x, clientY: at.y });
    }, paneOf);
  }, [drag?.kind, paneOf]);

  /* ------------------------------------------------------------- keys
   *
   * THE BOARD'S OWN KEYS, for what is picked on it.
   *
   *  · Escape steps out one level at a time: out of the words being typed
   *    (the editor's own), a drawing tool back to Select, then from a part
   *    to the part that holds it, then to nothing picked. It did nothing
   *    with a part picked, and Draw a space stayed in the hand.
   *  · Enter goes into the words: a part's own, or the words a button holds.
   *  · The arrows nudge what is picked a pixel, ten with Shift. A run of
   *    nudges, each within a second of the last, is one step of undo.
   *
   * Only when nothing else has the key: a field being typed in, the wheel,
   * a dialog, the lamp being placed and the shelf all answer Escape first.
   * `tests/board-keys.mjs`.
   */
  /* The last nudge, and how deep the undo history stood after it: an undo, a redo or any other edit since ends the run, whatever the clock says. */
  const lastNudge = React.useRef<{ at: number; depth: string }>({ at: -Infinity, depth: "" });
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      /* Alt only with ↑ or ↓: the picked part trades places up or down the page (below). */
      if (e.defaultPrevented || (e.altKey && e.key !== "ArrowUp" && e.key !== "ArrowDown") || e.metaKey || e.ctrlKey) return;
      if (!["Escape", "Enter", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "[", "]"].includes(e.key)) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if (editingWords()) return;
      /* Something standing over the board has the key. */
      /* A part on the page may draw a menu or a dialog of its own; those are the site's, not over the board. */
      /* A closed console or keys panel stays in the page, hidden and inert: only an open one counts. */
      const over = (el: Element) => !el.closest("[data-node-id], [aria-hidden='true'], [inert]") && (el as HTMLElement).getClientRects().length > 0;
      if ([...document.querySelectorAll("[data-radial], [role='dialog'], [role='menu']")].some(over)) return;
      const s = useStudio.getState();
      if (s.mode !== "design" || s.placingLight) return;
      const picked = s.selection.map((id) => s.nodes.find((n) => n.id === id)).filter((n): n is StudioNode => !!n && n.pageId === s.activePageId);

      if (e.key === "Escape") {
        if (s.tool !== "select") { s.setTool("select"); play("tap"); return; }
        if (s.handling) { s.hold(null); return; }
        if (!s.selection.length) return;
        /* Climbing out stops below the site's own wrapper (`stepPick.ts#stepOut`, the toolbar's step out and the wheel too; the path out is kept so a step in comes back the same way). Escape out to nothing drops the path (J: Esc resets). */
        stepOut();
        if (!useStudio.getState().selection.length) forgetPath();
        play("tap");
        return;
      }
      /* `[` steps the pick out to the bigger box, `]` back in along the way it came (`stepPick.ts`). Only with Select in hand, not while a key is typed into a field (above). */
      const way = keyStep(e.key);
      if (way) {
        if (s.tool !== "select") return;
        e.preventDefault();
        play((way > 0 ? stepOut() : stepIn()) ? "tap" : "deny");
        return;
      }
      if (e.key === "Enter") {
        if (picked.length !== 1 || e.shiftKey) return;
        const into = wordsIn(s.nodes, picked[0]!) ?? picked[0]!;
        if (openWords(into.id)) { e.preventDefault(); play("select"); }
        return;
      }
      /* The arrows. A page with nothing picked scrolls as it always did. */
      if (!picked.length) return;
      e.preventDefault();
      /* Alt+↑ / Alt+↓: the picked part trades places with the one beside it, up or down the page (`flowOrder.ts`). One step of undo. */
      if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
        if (picked.length !== 1) return;
        play(tradePlaces(picked[0]!.id, e.key === "ArrowUp" ? -1 : 1) ? "tap" : "deny");
        return;
      }
      const step = e.shiftKey ? 10 : 1;
      const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
      const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
      const ids = liftToAppArea(s.nodes, picked.map((n) => n.id));
      const held = [...ids, ...ridersOf(s.nodes, ids, resolvePalette(s.format, s.look))];
      /* A frame takes its states; a state stops at its frame's edge (`stateFrames.ts`). */
      const all = [...held, ...frameRiders(s.nodes, held)];
      if (e.timeStamp - lastNudge.current.at > 1000 || `${s.past.length}/${s.future.length}` !== lastNudge.current.depth) s.commit();
      /* The second runs from when this nudge is drawn, not from its key: on parasite's 18,851 parts the drawing after a nudge takes most of a second, and the next key started a step of its own. */
      const now = useStudio.getState();
      const run = { at: performance.now(), depth: `${now.past.length}/${now.future.length}` };
      lastNudge.current = run;
      requestAnimationFrame(() => { if (lastNudge.current === run) run.at = performance.now(); });
      const was: Record<string, { x: number; y: number; w: number; h: number }> = {};
      for (const n of s.nodes) if (all.includes(n.id)) was[n.id] = boxOf(n);
      const by = clampMove(s.nodes, all, was, dx, dy);
      const positions: Record<string, { x: number; y: number }> = {};
      for (const n of s.nodes) if (all.includes(n.id) && !n.locked) positions[n.id] = { x: n.x + by.dx, y: n.y + by.dy };
      /* One write, so one save of the document per press (two were 150 ms a press on PST). */
      useStudio.setState({ nodes: s.nodes.map((n) => (positions[n.id] ? { ...n, ...positions[n.id]!, ...(n.byHand ? {} : { byHand: true, handFrom: boxOf(n) }) } : n)) });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  /* ------------------------------------------------------------- pointer */
  /*
   * A SECOND CLICK ON THE SAME SPOT GOES ONE LEVEL IN (the design canvas's way, J 2026-11-03). The last click that
   * picked one part, and where (`selectTools.ts#clickSpot`); a press back on that spot, with that part still the one
   * picked, keeps it in hand (a drag moves it), and let go without a drag it picks the part it holds one level down
   * toward the point (`oneLevelIn`). Escape and the toolbar step back out and carry the spot up. Two quick presses
   * still do what they did (go in to the smallest part, open words, turn a solid, follow a link): this is the slow
   * second click.
   */
  const goingIn = React.useRef<{ picked: string; hitId: string | null; x: number; y: number } | null>(null);
  /* What a press starts is decided by the rules table (`board/press.ts`); here it is carried out. */
  const onPointerDown = (e: React.PointerEvent) => {
    const p = toCanvas(e.clientX, e.clientY);
    const store = useStudio.getState();
    /* A drag starts here. Words left selected anywhere in the Builder would be
       dragged by the browser instead, and its own drag cancels this one
       (the part let go after a few pixels), so the selection goes first. */
    const capture = () => { window.getSelection()?.removeAllRanges(); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); };
    const read = readPress(e, p, tool, store, pressed.current);
    const { hitId, id, node, ids } = read;
    let rule = pressRule(read.facts);
    if (rule === "open-words") {
      pressed.current = null;
      /* The press's own default would move the caret back off the words it just opened. */
      if (openWords(hitId!)) { e.preventDefault(); play("select"); return; }
      rule = pressRule(afterWordsDeclined(read.facts));
    }
    switch (rule) {
      case "ignore": return;
      case "group-resize": {
        /* A whole picked piece in hand (as it is when it lands): the frame's handles stretch it as its own do, by its layout (📐 STRETCH). */
        const piece = read.groupHandle!.dataset.groupId === SELECTION_FRAME ? wholePick(store) : null;
        if (piece) { capture(); setCeiling(null); setDrag(resizeDrag(store, piece, read.groupHandle!.dataset.groupResize as Handle, p)); return; }
        const d = groupDrag(store, read.groupHandle!.dataset.groupId ?? "", read.groupHandle!.dataset.groupResize as Handle, p);
        if (d) { capture(); setCeiling(null); setDrag(d); }
        return;
      }
      case "pan":
        /* A press on bare ground still means "away from what I had"; an alt-drag or middle-button pan keeps the selection. */
        if (tool === "select" && !read.facts.onPart && !read.facts.onPage && !read.facts.onShape && !e.shiftKey) store.clearSelection();
        capture();
        setDrag({ kind: "pan", startX: e.clientX, startY: e.clientY, startPan: pan, startTop: paneTop() });
        return;
      case "resize":
        if (read.hit) { capture(); setDrag(resizeDrag(store, read.hit, read.resizeHandle!.dataset.resize as Handle, p)); }
        return;
      case "go-in": {
        const inner = partUnder(store.nodes, read.hit!, p, shownOnBoard(store), ((places) => (n: StudioNode) => places.get(n.id))(placedOnBoard(store)));
        if (!inner) return;
        pressed.current = null;
        /* Two presses that go in to words open them: through a see-through holder over a line, the dig picked the line and the person then needed Enter, and a double-click again only picked the holder again (EDIT-ISSUES #50; `tests/press-through-inert.mjs`). */
        if (wordsOf(inner) && openWords(inner.id)) { e.preventDefault(); play("select"); return; }
        store.setSelection([inner.id]);
        store.want({ panel: "inspector", id: inner.id });
        play("select");
        e.preventDefault();
        return;
      }
      case "marquee-across":
        pressed.current = { id: hitId!, at: e.timeStamp, x: p.x, y: p.y };
        capture();
        marqueeRef.current = null;
        setDrag({ kind: "marquee", startX: p.x, startY: p.y, from: id! });
        return;
      case "hold-solid":
      case "follow-link":
      case "move": {
        const last = clickSpot();
        const again = rule === "move" && !e.shiftKey && !read.facts.twice && !!last && store.selection.length === 1 && store.selection[0] === last.id
          && Math.hypot(p.x - last.x, p.y - last.y) < DOUBLE_SLOP && (hitId === last.id || !!read.hit && !!oneLevelIn(store.nodes, store.nodes.find((n) => n.id === last.id) ?? read.hit, read.hit));
        goingIn.current = again ? { picked: last!.id, hitId, x: p.x, y: p.y } : null;
        if (again) {
          pressed.current = { id: hitId!, at: e.timeStamp, x: p.x, y: p.y };
          capture();
          setDrag(moveDrag(store, [last!.id], p));
          return;
        }
        if (e.shiftKey) store.toggleSelection(id!);
        else if (!store.selection.includes(id!)) store.setSelection(ids);
        play("select");
        /* One press on a part opens its panel, read off the press so a part picked as it lands keeps the panel it has. */
        if (node && ids.length === 1) store.want({ panel: "inspector", id: id! });
        pressed.current = { id: hitId!, at: e.timeStamp, x: p.x, y: p.y };
        if (rule === "hold-solid") { store.hold(id!); return; }
        if (rule === "follow-link") { followLink(node!); return; }
        capture();
        setDrag(moveDrag(store, ids, p));
        return;
      }
      case "pick-shape":
        if (e.shiftKey) store.toggleSelection(read.shapeId!);
        else store.setSelection([read.shapeId!]);
        play("select");
        return;
      case "marquee":
        if (!e.shiftKey) {
          if (read.facts.onPage) { store.setSelection([BACKGROUND_ID]); play("select"); }
          else store.clearSelection();
        }
        capture();
        marqueeRef.current = null;
        setDrag({ kind: "marquee", startX: p.x, startY: p.y });
        return;
      case "erase": {
        // A press erases what is under it — a drawing first, else a part. Then
        // the hold is a sweep: everything drawn that the pointer passes over
        // goes too, and the whole sweep is one step back for undo.
        const near = hitShape(shapes, p.x, p.y, 10 / zoom);
        const space = spaceAtLine(pageSpaces(store), p.x, p.y, 10 / zoom);
        let took = true;
        if (read.shapeId) store.removeShapes([read.shapeId]);
        else if (near) store.removeShapes([near.id]);
        else if (hitId) store.removeNodes([hitId]);
        else if (space) store.removeSpaces([space.id]);
        else took = false;
        if (took) play("deny");
        capture();
        // `moved` here means "a history step has been written": a press that
        // took something wrote one, and the sweep joins it; a press on nothing
        // leaves it to the sweep's first hit.
        setDrag({ kind: "erase", startX: p.x, startY: p.y, moved: took });
        return;
      }
      case "draw":
        capture();
        setRefused(null);
        setInk([[p.x, p.y]]);
        setDrag({ kind: "draw", startX: p.x, startY: p.y, points: [[p.x, p.y]] });
        return;
    }
  };

  /* Two presses on a part that points somewhere go there: a page by id or by name, the way the live page resolves it. */
  const followLink = (node: StudioNode) => {
    const store = useStudio.getState();
    const link = node.link!;
    if (link.kind === "url") {
      /* ♊ NEONFIX: only an address that is safe to open is opened (`press.ts#linkOpens`): a brought-in site's `javascript:` link runs nothing here. */
      const href = linkOpens(link.target);
      if (href) { play("confirm"); window.open(href, "_blank", "noopener"); }
      else news.publish({ key: `studio:link:${node.id}`, title: "That link is not opened here", body: "Only web, mail and phone addresses open from the board.", level: "warn", source: "studio", toast: { durationMs: 6000 } });
      return;
    }
    if (link.kind === "node") {
      const to = store.nodes.find((n) => n.id === link.target);
      if (to) { play("select"); store.setSelection([to.id]); }
      return;
    }
    const to = resolvePageLink(store.pages, link.target);
    if (to) { play("confirm"); store.setActivePage(to.id); }
    else news.publish({ key: `studio:link:${node.id}`, title: "That link points at no page", body: `Nothing here is called “${link.target}” yet.`, level: "warn", source: "studio", toast: { durationMs: 6000 } });
  };

  const onPointerMove = (e: React.PointerEvent | { clientX: number; clientY: number }) => {
    /* ♊ NEONFIX: the drag as the last move left it (`dragRef`), not as the last draw saw it: two moves before a
       redraw no longer both read "not moved yet" (two undo steps) or both add to the same old trail (a lost point). */
    const drag = dragRef.current;
    if (!drag) return;
    const keepDrag = (d: Drag) => { dragRef.current = d; setDrag(d); };
    /* Where the hand is, in window terms, for the edge scroll to read while
       it is standing still. */
    handAt.current = { x: e.clientX, y: e.clientY };
    const store = useStudio.getState();

    if (drag.kind === "pan") {
      /*
       * Across moves the board; down scrolls the pane.
       *
       * Dragging the ground upward and wheeling upward have to arrive at the
       * same place, and only one of them can own the vertical — so the drag
       * hands it to the same scroller the wheel falls through to. `startTop`
       * is where that scroller was when the hand went down, so a drag that
       * turns round returns to where it started rather than drifting.
       */
      /* 🎯 BOARDIN: an Interface's board moves down and up with the hand too (by its pan, `lift`); a site's down is the pane's scroll. */
      if (lifts) { store.setPan({ x: (drag.startPan?.x ?? 0) + (e.clientX - drag.startX), y: (drag.startPan?.y ?? 0) + (e.clientY - drag.startY) }); return; }
      store.setPan({ x: (drag.startPan?.x ?? 0) + (e.clientX - drag.startX), y: 0 });
      const pane = paneOf();
      if (pane) pane.scrollTop = (drag.startTop ?? 0) - (e.clientY - drag.startY);
      return;
    }

    const p = toCanvas(e.clientX, e.clientY);
    const dxRaw = p.x - drag.startX;
    const dyRaw = p.y - drag.startY;

    if (drag.kind === "node" && drag.ids?.length && drag.origin) {
      if (!drag.moved) {
        if (Math.abs(dxRaw) < 2 && Math.abs(dyRaw) < 2) return;
        store.commit(); // undo lands where the drag began
      }
      carry(dxRaw, dyRaw);
      return;
    }

    if (drag.kind === "resize" && drag.nodeId && drag.origin && drag.handle) {
      if (!drag.moved) store.commit();
      const o = drag.origin[drag.nodeId]!;
      const h = drag.handle;
      /* Shift keeps its shape, Alt pulls both sides about its middle (📐 STRETCH, `stretch.ts#pulled`). */
      const keys = { shift: "shiftKey" in e && e.shiftKey, alt: "altKey" in e && e.altKey };
      const pull = pulled(o, h, dxRaw, dyRaw, { w: Math.min(MIN_W, o.w), h: Math.min(MIN_H, o.h) }, keys);
      const x = pull.x, y = pull.y;
      let w = pull.w, hgt = pull.h;
      // Right and bottom edges snap to the frame and to neighbours.
      const thr = 6 / zoom;
      const xs = [frameWidth, frameWidth / 2, ...nodes.filter((n) => n.id !== drag.nodeId).flatMap((n) => [n.x, n.x + n.w])];
      const ys = nodes.filter((n) => n.id !== drag.nodeId).flatMap((n) => [n.y, n.y + n.h]);
      const gx: number[] = [];
      const gy: number[] = [];
      if (h.includes("e")) for (const c of xs) if (Math.abs(c - (x + w)) < thr) { w = c - x; gx.push(c); break; }
      if (h.includes("s")) for (const c of ys) if (Math.abs(c - (y + hgt)) < thr) { hgt = c - y; gy.push(c); break; }
      let to = { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(hgt) };
      /* A state resized by hand stays in its frame, when it started there. */
      const frameId = (drag.frames ?? stateFrames(store.nodes)).frameOf.get(drag.nodeId);
      const fr = frameId ? store.nodes.find((n) => n.id === frameId) : null;
      if (fr && inside(o, fr, 0)) to = keepInFrame(to, fr);
      /* What is inside goes where its layout puts it (📐 STRETCH, `stretchPlan.ts`); where the layout sizes the held part itself (a pick as tall as its words), that is its box. */
      const follow = drag.stretch?.follow(to, h) ?? null;
      if (follow?.[drag.nodeId]) to = follow[drag.nodeId]!;
      useStudio.setState({ nodes: store.nodes.map((n) => (n.id === drag.nodeId ? { ...n, ...to } : follow?.[n.id] ? { ...n, ...follow[n.id] } : drag.riders?.includes(n.id) && drag.origin?.[n.id] ? { ...n, ...resizedWith(o, to, drag.origin[n.id]!) } : n)) });
      setGuides({ x: gx, y: gy });
      keepDrag({ ...drag, moved: true, snapped: gx.length > 0 || gy.length > 0 });
      return;
    }

    if (drag.kind === "group" && drag.box && drag.held && drag.handle) {
      if (!drag.moved) {
        if (Math.abs(dxRaw) < 2 && Math.abs(dyRaw) < 2) return;
        store.commit(); // one undo for the whole resize
      }
      const to = pulledBox(drag.box, drag.handle, dxRaw, dyRaw, MIN_H);
      const { next, ceiling: clamped } = scaleHeld(drag.held, drag.box, to, scaleContents);
      const by = new Map(next.map((m) => [m.id, m]));
      useStudio.setState({
        nodes: store.nodes.map((n) => {
          const m = by.get(n.id);
          if (!m) return n;
          const geo = { x: m.x, y: m.y, w: m.w, h: m.h };
          // A part that never set a size and still reads 1× keeps its font as it was.
          if (m.size === undefined || (m.size === 1 && n.font?.size == null)) return { ...n, ...geo };
          return { ...n, ...geo, font: { ...(n.font ?? {}), size: m.size } };
        }),
      });
      keepDrag({ ...drag, moved: true, clamped });
      return;
    }

    if (drag.kind === "marquee") {
      const m = { x: Math.min(drag.startX, p.x), y: Math.min(drag.startY, p.y), w: Math.abs(dxRaw), h: Math.abs(dyRaw) };
      marqueeRef.current = m;
      setMarquee(m);
      return;
    }

    if (drag.kind === "draw") {
      /*
       * A trail for the tools that draw a line, two points for the one that
       * draws between two points.
       *
       * The space tool was on the wrong side of this. It kept only where the
       * press started and where the pointer is, so the loop a person drew was
       * thrown away as they drew it and `isBoundary` was handed a straight
       * two-point line — which is never closed, so every space drawn by hand
       * came back "A space is a closed line" however carefully it was closed.
       * It could not be found until the tool could be picked: nothing in the
       * bar or the menus reached it, so nothing had ever drawn with it.
       */
      const trail = tool === "pen" || tool === "space";
      const pts: [number, number][] = trail ? [...(drag.points ?? []), [p.x, p.y]] : [[drag.startX, drag.startY], [p.x, p.y]];
      keepDrag({ ...drag, points: pts });
      setInk(pts);
      return;
    }

    if (drag.kind === "erase") {
      // The sweep. Drawings only: a part under a passing eraser is not an
      // instruction, and a part is erased by pressing on it.
      const live = store.shapes.filter((sh) => sh.pageId === page.id);
      /* From where the hand was to where it is, at the same reach the vine
         gives a hand: half of `REACH_WIDTH`. Ten pixels was a good deal less
         generous than the thing he has already said was right. */
      const was: [number, number] = [drag.lastX ?? drag.startX, drag.lastY ?? drag.startY];
      const hits = hitAlong(live, was, [p.x, p.y], ERASE_REACH / zoom);
      keepDrag({ ...drag, lastX: p.x, lastY: p.y, moved: drag.moved || hits.length > 0 });
      if (!hits.length) return;
      // One step back for the whole sweep, written by whichever came first:
      // the press, or this hit.
      if (!drag.moved) store.commit();
      const gone = new Set(hits.map((h) => h.id));
      useStudio.setState((s) => ({ shapes: s.shapes.filter((sh) => !gone.has(sh.id)), selection: s.selection.filter((id) => !gone.has(id)) }));
      play("tap");
    }
  };

  /**
   * Ink becomes a part.
   *
   * The same road the drawing disc takes, from a different door: the
   * strokes are put in their own box as fractions, rasterised for the
   * reader, and queued exactly as `DrawBoard` queues them, so everything
   * downstream — the catalogue, the tracer, the queue counter, the
   * iteration on the timeline — is the machinery that was already there.
   * The ink goes, because it is the part now.
   */
  const makeInkReal = React.useCallback((group: InkGroup) => {
    const b = group.bounds;
    if (b.w < 2 && b.h < 2) return;
    const w = Math.max(b.w, 1);
    const h = Math.max(b.h, 1);
    /*
     * Every stroke in the drawing, in one box.
     *
     * It took a single stroke before, which is why a four-stroke gull came
     * back as three unrelated parts. The strokes are normalised against the
     * *group's* box rather than each stroke's own, so the wing stays where
     * it was drawn relative to the body.
     */
    const inGroup = useStudio.getState().shapes.filter((x) => group.strokeIds.includes(x.id));
    const strokes = inGroup.map((x) => x.points.map(([px, py]) => [(px - b.x) / w, (py - b.y) / h] as [number, number]));
    const drawn = { strokes, words: inGroup.map((x) => (x.label || x.prompt || "").trim()).filter(Boolean).join(" ") };
    play("confirm");
    useStudio.getState().enqueueDraw({
      nodeId: null,
      at: { x: b.x + b.w / 2, y: b.y + b.h / 2 },
      frameWidth,
      sketch: drawn,
      picture: pictureOf(strokes),
      // The size it was drawn at, so the part lands there rather than
      // filling the frame: the strokes above are fractions of this box.
      drawn: { w: b.w, h: b.h },
      /* Icon or Cube, chosen on the Draw row before drawing: carried, and
         honoured with or without a key (`tests/draw-kind-chips.mjs`). */
      want: (() => { const k = useStudio.getState().drawKind; return k === "icon" || k === "cube" ? k : null; })(),
      label: `Making ${drawn.words.slice(0, 40) || describeSketch({ strokes, words: "" })}`,
    });
    useStudio.getState().removeShapes(group.strokeIds);
    news.publish({
      key: "studio:queued",
      title: "The drawing is on the queue",
      body: "The counter on the toolbar says when it lands.",
      level: "info",
      source: "studio",
      toast: true,
    });
  }, [frameWidth, news]);

  moveRef.current = onPointerMove;

  const onPointerUp = (e?: React.PointerEvent) => {
    if (!drag) return;
    const store = useStudio.getState();
    if (drag.kind === "node" && !drag.moved) {
      /* A click, not a drag: the second on the same spot goes one level in (see `goingIn`). */
      const into = goingIn.current;
      const one = store.selection.length === 1 ? store.nodes.find((n) => n.id === store.selection[0]) ?? null : null;
      if (into && one && one.id === into.picked) {
        const hit = into.hitId && into.hitId !== one.id ? store.nodes.find((n) => n.id === into.hitId) ?? null : null;
        const inner = hit ?? partUnder(store.nodes, one, into, shownOnBoard(store), ((places) => (n: StudioNode) => places.get(n.id))(placedOnBoard(store)));
        const child = oneLevelIn(store.nodes, one, inner);
        if (child) {
          store.setSelection([child.id]);
          store.want({ panel: "inspector", id: child.id });
          play("select");
        }
      }
      const now = useStudio.getState().selection;
      setClickSpot(now.length === 1 ? { id: now[0]!, x: drag.startX, y: drag.startY } : null);
    } else setClickSpot(null);
    goingIn.current = null;
    // The rectangle as the last move left it, rendered or not (see `marqueeRef`).
    const marquee = marqueeRef.current;
    /*
     * Drawing the shape is the whole action.
     *
     * HIS WORDS: "'this space' should be for the shape i drew and it should
     * skip having to press that buutton once i draw it." The "This space"
     * button on a fresh hole is the way IN to its panel, and it only shows
     * while the space is not the picked one — so a space that picks itself
     * the moment it is drawn never puts that press between him and the
     * panel, and the button is still there for a space he comes back to.
     * Both doors to `addSpace` come through here, so both behave alike.
     */
    const madeASpace = (id: string) => store.setSelection([id]);

    if ((drag.kind === "node" || drag.kind === "resize") && drag.moved) {
      /*
       * A BOX HE MOVED IS HIS FROM NOW ON.
       *
       * The healing in `textFit.ts` writes grown heights down and lays what
       * follows under them; it must never move a part he put somewhere on
       * purpose. This is the moment that becomes true — a drag or a resize
       * that actually travelled — so it is marked here rather than guessed
       * at later from the geometry.
       */
      const moved = new Set(drag.ids ?? [drag.nodeId!]);
      useStudio.setState({
        nodes: useStudio.getState().nodes.map((n) => (moved.has(n.id) && !n.locked && !n.byHand ? { ...n, byHand: true, handFrom: boxOf(drag.origin?.[n.id] ?? n) } : n)),
      });
      /* What holds what may have changed: the components are read again (`components.ts`). */
      rereadComponents();
      // Grid-snap only when no guide claimed the position: a guide is more exact than the grid.
      if (drag.kind === "resize") drag.stretch?.done();
      if (drag.kind === "resize" && (drag.riders?.length || drag.stretch?.riders.length || drag.stretch?.how === "flow")) {
        /* A component resized whole is not snapped: its layers were placed on its box, and a snapped box would leave them a pixel off. */
      } else if (!drag.snapped && drag.kind === "node" && (drag.riders?.length || (drag.ids?.length ?? 0) > 1)) {
        /*
         * A control and what it holds, or several parts picked together,
         * snap as one: the lead's step to the grid, taken by all, so the
         * spacing between them (often the live site's own) is kept. The
         * lead is the first part that is not locked: a locked one never
         * moved, so its step would carry the others off.
         */
        const ids = new Set(drag.ids ?? []);
        const nodes = useStudio.getState().nodes;
        const leadId = drag.ids!.find((id) => !nodes.find((n) => n.id === id)?.locked);
        const lead = nodes.find((n) => n.id === leadId);
        const sx = lead ? snapGrid(lead.x) - lead.x : 0;
        const sy = lead ? snapGrid(lead.y) - lead.y : 0;
        useStudio.setState({ nodes: useStudio.getState().nodes.map((n) => (ids.has(n.id) && !n.locked ? { ...n, x: n.x + sx, y: n.y + sy } : n)) });
      } else if (!drag.snapped) {
        const ids = new Set(drag.ids ?? [drag.nodeId!]);
        useStudio.setState({
          nodes: useStudio.getState().nodes.map((n) =>
            ids.has(n.id) && !n.locked ? { ...n, x: snapGrid(n.x), y: snapGrid(n.y), w: drag.kind === "resize" ? snapGrid(n.w) : n.w, h: drag.kind === "resize" ? snapGrid(n.h) : n.h } : n,
          ),
        });
      }
      /*
       * A drawing used as an icon, let go on top of a button, becomes that
       * button's icon.
       *
       * The paths are copied onto the button rather than referenced,
       * because a button that shipped a pointer at another part would be a
       * button that breaks when that part is deleted; and the drawing is
       * taken off the board, because it is on the button now and two of it
       * would be a mistake nobody made. Nothing else on the board behaves
       * this way, and nothing happens silently: the news says what it did.
       */
      if (drag.kind === "node" && drag.ids?.length === 1) {
        const moved = useStudio.getState().nodes.find((n) => n.id === drag.ids![0]);
        if (moved?.role === "icon" && moved.vector) {
          const cx = moved.x + moved.w / 2;
          const cy = moved.y + moved.h / 2;
          const onto = useStudio.getState().nodes.find(
            (n) => n.id !== moved.id && n.pageId === moved.pageId && WEARS_AN_ICON.has(n.featureId)
              && cx > n.x && cx < n.x + n.w && cy > n.y && cy < n.y + n.h,
          );
          if (onto) {
            useStudio.getState().updateNode(onto.id, { vector: moved.vector });
            useStudio.getState().removeNodes([moved.id]);
            play("confirm");
          }
        }
      }
      play("tap");
    } else if (drag.kind === "marquee" && marquee && (marquee.w > 3 || marquee.h > 3)) {
      /*
       * ONLY WHAT IT FULLY COVERS. His ruling: a marquee takes the parts,
       * drawings and wires wholly inside it, so drawing a box over a region
       * never picks up what lies behind it. And one that catches nothing
       * picks nothing: the press that began it on the bare page had picked
       * the background, and that is let go rather than kept.
       */
      const inside = (b: { x: number; y: number; w: number; h: number }) =>
        b.x >= marquee.x && b.y >= marquee.y && b.x + b.w <= marquee.x + marquee.w && b.y + b.h <= marquee.y + marquee.h;
      const hits = [
        ...nodes.filter((n) => inside(seen(n)) && !isWrapper(nodes, n)).map((n) => n.id),
        ...shapes.filter((sh) => inside(shapeBounds(sh))).map((sh) => sh.id),
      ];
      if (hits.length) {
        store.setSelection(hits);
        play("select");
      } else store.clearSelection();
    } else if (drag.kind === "marquee" && drag.from) {
      // A press on a part that holds others, let go without a drag: it is picked, with its group.
      const n = store.nodes.find((x) => x.id === drag.from);
      if (n) {
        store.setSelection(n.groupId ? store.nodes.filter((m) => m.groupId === n.groupId).map((m) => m.id) : [n.id]);
        play("select");
      }
    } else if (drag.kind === "group" && drag.moved) {
      const held = new Set(drag.ids ?? []);
      useStudio.setState({ nodes: useStudio.getState().nodes.map((n) => (held.has(n.id) && !n.byHand ? { ...n, byHand: true, handFrom: boxOf(drag.origin?.[n.id] ?? n) } : n)) });
      setCeiling(drag.clamped && drag.groupId ? { groupId: drag.groupId, which: drag.clamped } : null);
      play("tap");
    } else if (drag.kind === "draw" && tool === "space" && drag.points && drag.points.length >= 2) {
      // The space tool: a closed line is a placeholder (`space.ts`), an open one is nothing, and says so.
      /*
       * WEARING A STYLE. With a kit picked (`DrawKits.tsx`), a closed line
       * is not a space: it is a part in that shape, wearing the kit
       * (`wornShape.ts`), closed if its end came back near its start, and
       * snapped clean when the hand nearly drew a circle, triangle, box or
       * star. Its own popover opens beside it for colour and motion.
       */
      const wearing = useDrawKit.getState().kit;
      if (wearing && nearlyClosed(drag.points)) {
        const line = shapeFromLine(drag.points, { snap: useDrawKit.getState().snap });
        const shaped = toBox(line.pts);
        const raw = line.snap ? toBox(line.raw) : null;
        const worn = wornFor(wearing, { pts: shaped.pts, smooth: line.smooth, snap: line.snap }, raw, null);
        const id = store.addNode("box", shaped.box.x, shaped.box.y, { w: Math.max(16, shaped.box.w), h: Math.max(16, shaped.box.h), worn, label: `${wearing.name} shape`, byHand: true });
        store.setSelection([id]);
        /* Its colour, style, lighting bar and motion are its part panel's Look and Motion: open it there. */
        store.want({ panel: "inspector", id });
        play("confirm");
        news.publish({ key: "studio:worn", title: `Drawn wearing ${wearing.name}`, body: line.snap ? `Snapped to a clean ${line.snap}; its panel's Look section can put the line back as drawn.` : "Its colour and motion are in its panel's Look and Motion.", level: "success", source: "studio", toast: false });
      } else if (wearing && lineFromStroke(drag.points)) {
        /*
         * AN OPEN LINE, WEARING A STYLE: words along it. The line is where
         * the words go; they are lettered in the kit, and the part panel
         * asks what it is with "Words along a path" already chosen.
         */
        const line = lineFromStroke(drag.points)!;
        const worn: Worn = { ...wornFor(wearing, { pts: line.pts, smooth: true, snap: null }, null, null), open: true, what: "path", pathWords: { ...PATH_WORDS }, hover: false, press: false };
        const id = store.addNode("box", line.box.x, line.box.y, { w: line.box.w, h: line.box.h, worn, label: "Words along a path", content: PATH_WORDS_SAMPLE, byHand: true });
        store.setSelection([id]);
        store.want({ panel: "inspector", id });
        play("confirm");
        news.publish({ key: "studio:worn", title: `Words along a line, in ${wearing.name}`, body: "Change the words, their font and size in its panel.", level: "success", source: "studio", toast: false });
      } else if (isBoundary(drag.points)) { madeASpace(store.addSpace({ pageId: store.activePageId, boundary: drag.points, prompt: "", label: "" })); play("confirm"); }
      else {
        /* Said where the hand was, not in the corner of the window: the
           feed still gets the line, and the message itself is drawn on the
           line that was refused (`SpaceRefused`). */
        play("deny");
        setRefused({ points: drag.points, at: Date.now(), hand: e ? { x: e.clientX, y: e.clientY } : handAt.current ?? undefined });
        news.publish({ key: "studio:space", title: "A space is a closed line", body: "Draw round the area and come back to where you started.", level: "info", source: "studio", toast: false });
      }
    } else if (drag.kind === "draw" && tool === "pen" && store.drawKind === "surface" && drag.points && drag.points.length >= 2) {
      /*
       * SURFACE, CHOSEN BEFORE THE LINE WAS DRAWN.
       *
       * His words: "i found the draw a space button which is cool but i
       * think it should also be this way in the menu like i said instead of
       * forcing the circle". The behaviour he liked is this one, so it is
       * reused rather than reinvented — the same `addSpace` the space tool
       * calls, reached by saying "surface" first and then drawing.
       *
       * A line that does not close is refused exactly as the space tool
       * refuses it, on the line itself, because a surface is a closed line
       * whichever door you came through.
       */
      if (isBoundary(drag.points)) { madeASpace(store.addSpace({ pageId: store.activePageId, boundary: drag.points, prompt: "", label: "" })); play("confirm"); }
      else {
        play("deny");
        setRefused({ points: drag.points, at: Date.now(), hand: e ? { x: e.clientX, y: e.clientY } : handAt.current ?? undefined });
        news.publish({ key: "studio:space", title: "A surface is a closed line", body: "Draw round the area and come back to where you started.", level: "info", source: "studio", toast: false });
      }
    } else if (drag.kind === "draw" && tool === "pen" && store.drawKind === "button" && drag.points && drag.points.length >= 2) {
      /*
       * BUTTON, CHOSEN BEFORE THE LINE WAS DRAWN, AND REAL THE MOMENT IT LANDS.
       *
       * "i would like some preset options like a button to be instantly coded
       * and pressable and linkable via the chain to either a link or multiple
       * options if not linked to another part of the site."
       *
       * So nothing is asked of a model and nothing is spent: the line he drew
       * is a box, and an ordinary `cta-primary` goes in it. It is pressable
       * from that moment because it is the same part the shelf drops, and the
       * chain links it because `link` is an ordinary field on an ordinary
       * node. A stroke too small to be a button gets a button's own minimum
       * rather than a sliver nobody could press.
       */
      const xs = drag.points.map((q) => q[0]);
      const ys = drag.points.map((q) => q[1]);
      const x0 = Math.min(...xs), y0 = Math.min(...ys);
      const w = Math.max(96, Math.round(Math.max(...xs) - x0));
      const h = Math.max(36, Math.round(Math.max(...ys) - y0));
      store.addNode("cta-primary", Math.round(x0), Math.round(y0), { w, h });
      play("confirm");
      news.publish({ key: "studio:button", title: "A button, ready to press", body: "Link it with the chain, to a page or an address.", level: "success", source: "studio", toast: false });
    } else if (drag.kind === "draw" && drag.points && drag.points.length >= 2) {
      const kind = tool === "pen" ? "pen" : "arrow";
      const pts = drag.points;
      const from = kind === "arrow" ? hitNode(nodes, pts[0]![0], pts[0]![1]) : null;
      const to = kind === "arrow" ? hitNode(nodes, pts[pts.length - 1]![0], pts[pts.length - 1]![1]) : null;
      const dist = Math.hypot(pts[pts.length - 1]![0] - pts[0]![0], pts[pts.length - 1]![1] - pts[0]![1]);
      if (kind === "pen" || dist > 16) {
        // A wire between two parts seats itself: its ends snap to the two
        // edges, it draws itself on, both parts ring, and the source now
        // sends people to the target when it is a thing that links.
        const joined = kind === "arrow" && from && to && from.id !== to.id ? { from, to } : null;
        const points = joined ? [edgePoint(joined.from, midOf(joined.to)), edgePoint(joined.to, midOf(joined.from))] : pts;
        const id = store.addShape({ pageId: store.activePageId, kind, points, hue: inkHue, width: inkWidth, label: "", prompt: "", relation: "flow",
          fromNodeId: from?.id ?? null, toNodeId: to?.id ?? null });
        if (joined) {
          play("confirm");
          setFresh({ wire: id, nodes: [joined.from.id, joined.to.id] });
          if (isLinkable(joined.from.featureId)) store.updateNode(joined.from.id, { link: { kind: "node", target: joined.to.id } });
        } else play("tap");
      }
    }

    setDrag(null);
    setMarquee(null);
    marqueeRef.current = null;
    setInk(null);
    setGuides({ x: [], y: [] });
  };

  /* Grabbing while a pan is under way, an arrow otherwise. There is no pan
     tool to point at any more, so the cursor follows the drag rather than a
     mode: it changes when you actually start pushing the ground. */
  /* Every part is a `React.memo`, so what it is handed has to keep its identity
     between renders. A pan re-renders the board on every move, and a fresh
     `{ w, h }` or a fresh lead-in copy made every part redraw each time
     (`tests/pan-no-redraw.mjs`). */
  const pageBox = React.useMemo(() => ({ w: frameWidth, h: frameH }), [frameWidth, frameH]);
  /* The site's theme on the board (`themeDraw.tsx`): its motion, played or held still by the toolbar's switch; its background layers; its fixed and sticky parts riding down with the view. */
  const motion = useBoardMotion();
  /*
   * A group's hover, press and focus rules name its host and the path its
   * parts stand under, as the published page's do (`motionCss#trigger`),
   * not every part of the group by id. Said by id, sol face's board sheet was
   * 1.6 MB with 35,546 `:hover`s inside 1,076 `:root:has(…)`, and every style
   * pass of the board matched all of it: a drag move went from 83 ms to
   * 217 ms with the sheet on (`tests/board-motion-light.mjs`). The parts
   * under a named path wear its code (`data-at`), as on the published page.
   */
  const { motionSheet, atOf, hotHosts } = React.useMemo(() => {
    const pathCode = pathCodes(pageAll);
    const used = new Set<string>();
    const hosts = new Map<string, HotHost>();
    /* A group's hover reads the board's `data-hot-<host>`, not `:root:has(…:hover)` (`hoverHot.ts`, `tests/board-hover-hot.mjs`). */
    const css = motionCss(pageAll, look.keyframes, (id) => `[data-node-id="${id}"]`, undefined, pathCode, used, HOT, hosts);
    return { motionSheet: css, atOf: codesWorn(pageAll, pathCode, used), hotHosts: hosts };
  }, [pageAll, look.keyframes]);
  /* The hosts the sheet reads, for the board to light as the pointer, the focus and a press move (`hoverHot.ts#litHosts`). */
  React.useEffect(() => { setHotHosts(hotHosts); }, [hotHosts]);
  const groundLayers = React.useMemo(() => groundLayersOf(page), [page]);
  /*
   * Each part's stack kept as the same object while it stands the same.
   * `stacksOf` makes every one anew, and a new object is a new `stack` for
   * the part's `NodeView`, which drew it again: on sol face, 536 parts redrawn
   * for words typed into one (`tests/board-few-redraw.mjs`). A stack is its
   * `translate` and its `z`; equal ones are kept.
   */
  const stackKept = React.useRef(new Map<string, Stack>());
  const stacks = React.useMemo(() => {
    const out = new Map<string, Stack>();
    for (const [id, s] of stacksOf(nodes, pageH)) {
      const had = stackKept.current.get(id);
      out.set(id, had && had.translate === s.translate && had.z === s.z ? had : s);
    }
    stackKept.current = out;
    return out;
  }, [nodes, pageH]);
  /* A drawing's own hooked shapes the page painted under it (a dial's face, a clock's rim) are drawn before it, so its ticks and hands stay over them, as the Preview draws them (`live/svgUnder.ts`). */
  const under = React.useMemo(() => svgUnder(nodes as unknown as Parameters<typeof svgUnder>[0]), [nodes]);
  const drawOrder = React.useMemo(() => {
    /* A part paints beneath what it holds, wherever the document lists it (`paintOrder.ts`, tests/holders-first.mjs). */
    const ordered = holdersFirst(nodes);
    if (!under.size) return ordered;
    const ids = new Set(ordered.map((n) => n.id));
    const before = new Map<string, typeof nodes>();
    for (const n of ordered) { const svg = under.get(n.id); if (svg && ids.has(svg)) before.set(svg, [...(before.get(svg) ?? []), n]); }
    return ordered.flatMap((n) => (under.has(n.id) && ids.has(under.get(n.id)!) ? [] : [...(before.get(n.id) ?? []), n]));
  }, [nodes, under]);
  /* Loops far from the view rest, and start again before they come into it (`restFar.ts`). Watched again when the parts drawn or the motion switch change. */
  /* The parts near the view are drawn first, the rest the frame after (`drawNear.ts`). */
  const rides = React.useMemo(() => new Set(stacks.keys()), [stacks]);
  /*
   * 🖐️ PAN: two fingers on a touch screen. Caught on the way down (the
   * capture phase), before a part or a label can stop the press, and only
   * for touch: a mouse or a pen leaves at the first line, so one finger, the
   * mouse and the pen do exactly what they did.
   */
  const onFingerDown = (e: React.PointerEvent) => {
    if (e.pointerType !== "touch") return;
    fingers.current.set(e.pointerId, e.clientX, e.clientY);
    if (fingers.current.count < 2) return;
    /* The second finger: what the first one started stops where it is, and the two move the view from here. */
    e.stopPropagation();
    e.preventDefault();
    if (drag) onPointerUp();
    try { ref.current?.setPointerCapture(e.pointerId); } catch { /* a finger already gone */ }
    twoAt.current = fingers.current.pair();
  };
  const onFingerMove = (e: React.PointerEvent) => {
    if (e.pointerType !== "touch" || !fingers.current.has(e.pointerId)) return;
    fingers.current.set(e.pointerId, e.clientX, e.clientY);
    const was = twoAt.current;
    if (!was) return;
    /* While two are down (or one is left of the two) nothing else reads the fingers. */
    e.stopPropagation();
    const now = fingers.current.pair();
    if (!now) return;
    twoAt.current = now;
    /* The point under the fingers stays under them: a slide pans, a spread zooms in, both at once if the hand does both. */
    zoomBy(was.d > 0 && now.d > 0 ? now.d / was.d : 1, was, now);
  };
  const onFingerUp = (e: React.PointerEvent) => {
    if (e.pointerType !== "touch") return;
    fingers.current.drop(e.pointerId);
    if (!twoAt.current) return;
    e.stopPropagation();
    /* The finger left behind does nothing until it too is lifted; a fresh second finger starts again. */
    if (!fingers.current.count) twoAt.current = null;
  };
  const near = useDrawNear(drawOrder, zoom, rides, page?.id ?? null);
  /* Nothing is settled round a part while a look is being tried on it (tryLook.ts): what is tried is drawn, never written. Nor before every part is drawn. */
  useSettleToWords(nodes, React.useCallback((f) => { if (!useTryLook.getState().trying) useStudio.getState().settleToWords(f); }, []), settleFrame, near.all);
  React.useEffect(() => {
    if (boardMoves === "[]" || !ref.current || !near.all) return;
    return runWorks(ref.current, useStudio.getState().nodes.filter((n) => n.pageId === useStudio.getState().activePageId), { board: true });
  }, [boardMoves, near.all]);
  const drawnIds = React.useMemo(() => near.drawn.map((n) => n.id).join(","), [near.drawn]);
  useRestFar(ref, `${motion}|${drawnIds}`);
  /* On a settled board, parts far from the view are left undrawn; any settle or tidy draws them all again first (`skipFar.ts`). */
  const boardSettled = useBoardSettled();
  useSkipFar(ref, boardSettled, drawnIds);
  useHoverHot(ref);
  useHoverOutlines(ref);
  const pageWindowRef = React.useRef<HTMLDivElement>(null);
  /* The view's top is written on the parts and layers that ride it, not on the board (`useViewTop`). */
  const viewReaders = React.useMemo(() => `${[...stacks].filter(([, s]) => s.translate).map(([id, s]) => `${id}:${s.translate}`).join(",")}|${groundLayers.length}`, [stacks, groundLayers]);
  useViewTop(zoomRef, pageWindowRef, paneOf, zoom, stacks.size > 0 || groundLayers.length > 0, viewReaders);
  /* Kept per part, so a part the hand is not on keeps the same object across a drag and its `NodeView` is not drawn again. */
  const leads = React.useMemo(() => leadsOf(steadyNodes), [steadyNodes]);
  const ledOf = React.useMemo(() => { const kept = new WeakMap<StudioNode, StudioNode>(); return (n: StudioNode) => { let v = kept.get(n); if (!v) { v = withLead(n, leads); kept.set(n, v); } return v; }; }, [leads]);
  const cursor = drag?.kind === "pan" ? "grabbing" : tool === "select" ? "default" : "crosshair";

  return (
    <div
      ref={ref}
      {...ctxProps("studio-canvas", page.id, page)}
      /* No background. The ground is mounted once behind all three views
         (`StudioPage`), and the contract written there is that each view is
         transparent over it. This root used to carry `bg-bg`, which was
         harmless while `<Workspace />` was rendered *inside* it — the ground
         sat above the fill. When the ground moved out to be shared, the fill
         stayed, and an opaque board painted straight over the nebula: the
         workspace went flat black in design mode while the timeline, which
         has no background of its own, kept its ground. Anything that needs
         an opaque surface here should paint it on the frame, not on the
         window the frame floats in. */
      /*
       * As tall as the site, and it does not clip.
       *
       * `size-full` was here, and it is the single fault behind every
       * report of "a box that fills the screen and scrolls inside itself":
       * `h-full` takes the pane's height whatever the site's height is, and
       * `overflow-hidden` throws the rest away. At a 1267×1278 window with
       * six parts, that was a 943px root holding 1841px of page.
       *
       * The height is the site as drawn plus the ground either side of it,
       * so the pane has the whole page to scroll and nothing here hides any
       * of it.
       */
      className="relative w-full shrink-0 touch-none select-none"
      data-board-tool={tool}
      /* A drag in hand: the hover outlines stand down (globals.css `[data-hover-depth]`). */
      data-board-drag={drag && drag.kind !== "pan" ? drag.kind : undefined}
      /* 📐 FIT: on an Interface, as wide as its right-most screen so the pane scrolls across to it (`boardFit.ts`). */
      data-board-focus={focus ? focus.root : undefined}
      data-focus-slide={focus?.slide ? `${focus.slide.way}${focus.slide.dir > 0 ? "-next" : "-prev"}` : undefined}
      style={{ cursor, height: boardH, minWidth: iface && !focus ? Math.ceil(pan.x + rightMost(nodes, frameWidth) * zoom + FRAME_GUTTER / 2) : undefined, overflow: focus ? "hidden" : undefined }}
      onDragOver={(e) => e.preventDefault()}
      onDrop={onDrop}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onPointerDownCapture={onFingerDown}
      onPointerMoveCapture={onFingerMove}
      onPointerUpCapture={onFingerUp}
      onPointerCancelCapture={onFingerUp}
    >
      {/*
        The ground: the same dark matter every other surface stands on, and
        the whole of the ground now.

        There used to be a dot grid over this — a hangover from when the
        workspace was the app's flat background and needed something to say
        it was scratch. The nebula says it. Two backgrounds arguing is one
        too many, and the dots read as a defect over cloud. Snapping still
        works to `GRID`; the grid is a rule, not a picture of one. A grid
        that belongs to the *site* being built is the site's own business and
        is drawn inside the frame, untouched by this.
      */}
      {/*
        The ground is not mounted here.

        It used to be, and the timeline mounted its own, and pressing Preview
        swapped between them — so the green button changed the weather, which
        is the one thing a button for "show me the site" must not do. There
        is one instance now, behind all three views in `StudioPage`, and this
        surface is transparent over it.
      */}

      {/* Across on the pan, down on the gutter plus whatever room the ground
          above the page needs: the pane owns down. */}
      {/*
        The page drawn AT the zoom, not drawn at 1:1 and shrunk.

        It was `scale(zoom)` on this box: the page laid out at its real size
        and the picture made smaller. At 0.79 a 4px border is 3.16 device
        pixels starting part-way into one, so each side of a box smeared
        differently — the owner's TG / X pills and BUY ON PUMP.FUN with
        stair-stepped, broken outlines, which the exported page never had.
        CSS `zoom` lays the page out at the zoomed size instead, so edges,
        borders and text land on whole pixels the way a browser at 79% draws
        a site. Every rectangle reads as it did (offsets stay unzoomed, the
        client rects zoomed), so turning a pointer into the page, the hit
        thresholds and the 1/zoom chips are unchanged. Words laid out zoomed
        never wrap onto more lines than at 1:1 (0 of 1824 widths × fonts ×
        zooms measured), so a part sized to its words stays one line. The pan
        stays a transform on the box outside, in screen pixels. What reads
        the words' drawn size back (the settle) reads it at 1:1
        (`textFit.ts#atFullSize`). `tests/board-crisp.mjs`.
      */}
      {/* The picked part's toolbar, drawn over the window (a portal), up once a press is let go (`PickBar.tsx`). */}
      <PickBar dragging={!!drag} pane={paneOf} />
      {/*
        🪐 FLOATMODEL: Blender models floating alone on the nebula, beside the page and never over it, out of the board
        doc (`models/float`). 💡 LIGHTLOOP: in a layer of their own, carried by the same pan, stacked over the board's
        corner windows (the companion preview's "Phone" window is z-20 beside the board, and the pan layer below is its
        own stacking context, so a model inside it could never rise over that window). Mark up (z 90) stays above.
      */}
      <div data-float-layer="" className="pointer-events-none absolute left-0 top-0" style={{ transform: `translate(${pan.x}px, ${TOP_GUTTER + above + lift}px)`, zIndex: 21 }}>
        <FloatModels zoom={zoom} page={{ x: 0, y: siteTop, w: frameWidth, h: frameH - siteTop }} />
      </div>
      <div className="absolute left-0 top-0" style={{ transform: `translate(${pan.x}px, ${TOP_GUTTER + above + lift}px)` }}>
      {/* `--chip-scale`: the 1/zoom a part's hover chips are drawn at (and `--point-z` the zoom a pointed part's glow is sized against, globals.css), set here once so a zoom does not redraw every part to tell it (`NodeView.tsx`). */}
      <div ref={zoomRef} data-board-zoom="" data-board-motion={motion} className="absolute left-0 top-0" style={{ zoom, "--chip-scale": Math.max(1, 1 / zoom), "--point-z": zoom } as React.CSSProperties}>
        {/*
          The page's box, which no longer clips to itself.

          It was a window: `overflow-hidden`, and everything outside the
          page's own rectangle thrown away. That was right while the frame
          was one screen of a site sliding behind its edge, and it is wrong
          now — the page is the whole site and the space round it is scratch,
          which the board has always said it is. Anything drawn out there
          belongs to the person and has to be visible.

          The fault it leaves is at the top and the left rather than the
          bottom and the right, and that asymmetry is exactly why it went
          unnoticed. `frameHeight` grows the page downward, so ink below the
          last part pushes the box out to meet it. Nothing grows it upward,
          because the page's origin is the site's top and moving it would
          renumber every coordinate in the document — so a stroke at y -34
          simply fell outside, and `scrollHeight`, which only ever measures
          overflow below and to the right, could not see that it had. It
          measured 900 against 900 while 28px of a drawn line sat above the
          edge, unreachable by any gesture.

          So the page keeps its origin and stops clipping. What is outside
          it shows on the ground where it was drawn, on all four sides.
          `tests/board-edges.mjs` reads the drawn things themselves rather
          than a scroll height, because two of the four sides cannot be
          measured that way at all.
        */}
        <div
          ref={pageWindowRef}
          data-page-window=""
          className="absolute left-0 top-0 rounded-[3px]"
          style={{ width: frameWidth, height: frameH }}
          data-site-top={siteTop || undefined}
        >
        {/* ---------- the page frame: this is the website ---------- */}
        <div
          data-frame=""
          data-selected={selection.includes(BACKGROUND_ID) ? "" : undefined}
          // The page's own wheel: a right press on the bare frame opens the
          // same wheel a part gets, about the background. Parts are siblings
          // of the frame, not children, so a press here is never on a part.
          onPointerDown={(e) => {
            if (e.button !== 2 || e.target !== e.currentTarget) return;
            e.preventDefault();
            e.stopPropagation();
            useStudio.getState().selectBackground();
            // The same spot on the page, so the wheel's Add lands a part where the hand was.
            openRadial(BACKGROUND_ID, e.clientX, e.clientY, pageSpot(e.currentTarget, e.clientX, e.clientY));
          }}
          onContextMenu={(e) => {
            if (e.target !== e.currentTarget) return;
            e.preventDefault();
            e.stopPropagation();
          }}
          className="absolute left-0 rounded-[3px] shadow-[0_20px_60px_oklch(0_0_0/0.45)]"
          style={{
            width: frameWidth,
            /* From the site's own top when a part of it reaches above the page's (`siteTop`). */
            top: siteTop,
            height: frameH - siteTop,
            /* No size patched on here. The backdrop carries its own now —
               a grid arrived unsized, so this tiled it at 24px while the
               swatch said 8 and the live page drew a hairline. */
            ...(ground ? { background: ground } : theme.surfaceStyle ?? { background: theme.backdrop }),
            // The page is marked in the far side of its own colour, like a
            // part: an accent-blue box round the whole frame was the loudest
            // thing on a board whose whole subject is what the page looks like.
            outline: selection.includes(BACKGROUND_ID) ? `${(1.5 / zoom).toFixed(2)}px solid ${pageMark}` : "1px solid var(--border-strong)",
          }}
        />
        {/* The page itself, sliding behind the window's edge. */}
        <div
          data-page-scroll=""
          /*
            Transparent to the hand.

            The layer covers the whole page, so with pointer events on it the
            bare page was never bare: a right press meant for the background's
            own wheel landed on this instead. The parts and the drawn shapes
            in it take their own presses back.
          */
          className="pointer-events-none absolute left-0 top-0"
          style={{ width: frameWidth, height: pageH }}
        >
        <PageGroundLayers layers={groundLayers} width={frameWidth} height={pageH} />
        {motionSheet ? <style data-board-motion-css="">{motionSheet}</style> : null}
        <style data-board-still="">{BOARD_MOTION_CSS}</style>
        <TextureDrift layers={look.texture} palette={palette} />
        {theme.surfaceDrift ? <style data-page-drift="">{theme.surfaceDrift}</style> : null}
        <LiveKeyframes />
        {/* The faces the site carries, drawn in the real file; one that will not load is said once. */}
        <CarriedFonts fonts={look.fonts} onFail={fontFailed} />
        <SpaceMarks zoom={zoom} />
        <SpaceInk zoom={zoom} />
        <SpaceRefused at={refused} zoom={zoom} />
        {/* The pool the lamp puts on the page, when it has been asked for. Under
            the parts, because a lamp lights a table and the things on it cast
            their shadows down on to it. */}
        {wash ? (
          <div
            aria-hidden
            data-frame-light=""
            className="pointer-events-none absolute left-0 top-0 rounded-[3px]"
            style={{ width: frameWidth, height: pageH, backgroundImage: wash }}
          />
        ) : null}
        {/*
          The frame Import is showing, live.

          Over the page's own background and under everything standing on
          it, which is where a background picture goes — so what is on the
          board while the scrubber moves is what "Fit to standard" will
          actually commit, rather than a thumbnail of it somewhere else.
        */}
        {importing ? (
          <div
            aria-hidden
            data-import-preview=""
            className="pointer-events-none absolute left-0 top-0 rounded-[3px]"
            style={{ width: frameWidth, height: pageH, backgroundImage: `url(${importing})`, backgroundSize: "cover", backgroundPosition: "center" }}
          />
        ) : null}
        {selection.includes(BACKGROUND_ID) ? (
          <div
            data-background-selected=""
            className="pointer-events-none absolute whitespace-nowrap rounded-sm px-1.5 py-0.5 font-medium"
            style={{ left: 8, top: 8, fontSize: 10 / zoom, background: "var(--accent)", color: "oklch(0.99 0 0)" }}
          >
            Background · ⌘X cuts it, ⌫ strips it
          </div>
        ) : null}
        {/*
          The page's name, standing on the page's top edge from outside.

          It was `top: -22` in page pixels with the words at 11 / zoom: the
          offset shrank with the zoom and the words did not, so at 51% the
          label sat 11 screen pixels up with 16 pixels of line, and its foot
          lay over the page's first row (PST's Home, its nav 8px down). Its
          foot is pinned to the page's top now and everything about it is
          sized in screen pixels, so it is the same 18px at every zoom and
          `TOP_GUTTER` always has room for it. `tests/board-top-edge.mjs`.
        */}
        <div
          data-page-label=""
          className="pointer-events-none absolute left-0 flex items-center gap-2 whitespace-nowrap text-fg-muted"
          style={{ bottom: `calc(100% + ${-siteTop}px)`, paddingBottom: LABEL_GAP / zoom, fontSize: 11 / zoom, lineHeight: `${LABEL_LINE / zoom}px` }}
        >
          {/* 🔀 SWITCH: an Interface's board is its screens, not a site's page at a width. */}
          {iface ? <span className="font-medium text-fg" data-iface-board-label="">Screens</span> : (
            <>
              <span className="font-medium text-fg">{page.name}</span>
              <span>{page.path}</span>
              <span className="num">{frameWidth} × {Math.round(frameH - siteTop)}</span>
            </>
          )}
          <SiteWideRow nodes={siteWide} selection={selection} />
        </div>
        {/*
          The fold is the window's own bottom edge now.

          A dashed line at 900px was how you were told where the first screen
          ended on a page drawn flat. The frame *is* the first screen, so the
          line would sit exactly on its edge and say nothing; what is worth
          saying is how much page there is below it, and that is on the
          caption above the frame.
        */}

        <svg className="pointer-events-none absolute left-0 top-0 overflow-visible" width={1} height={1}>
          <defs>
            <marker id="studio-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill="currentColor" />
            </marker>
          </defs>
          {groups.map((g) => {
            const b = groupBounds(nodes, g.id, seen);
            if (!b) return null;
            return <rect key={g.id} x={b.x - 14} y={b.y - 22} width={b.w + 28} height={b.h + 36} rx={12} fill={`oklch(0.7 0.15 ${g.hue} / 0.07)`} stroke={`oklch(0.7 0.15 ${g.hue} / 0.5)`} strokeDasharray="6 4" />;
          })}
          {shapes.filter((sh) => showWires || sh.kind !== "arrow").map((sh) => (
            <ShapeView
              key={sh.id}
              shape={sh}
              selected={selection.includes(sh.id)}
              fresh={fresh?.wire === sh.id}
              // Why this chain is here, worked out from what the two parts
              // already say about themselves. Not typed twice.
              reason={reasonOn(sh, nodes)}
            />
          ))}
          {/*
             A boundary being drawn is drawn as a boundary.

             HIS WORDS: "it should allow me to create the shape ... with
             dashes lines". Ink and a boundary were the same solid line
             under the hand, so nothing on screen said which of the two you
             were making until you let go. A space is dashed the whole way
             round, which is the same language the marquee and the frame
             already speak here: a dashed line is a line that is about to
             become something rather than a line that stays. */}
          {ink && ink.length >= 2 ? <ShapeView shape={{ id: "live", pageId: "", kind: tool === "arrow" ? "arrow" : "pen", points: ink, hue: inkHue, width: inkWidth, label: "", prompt: "" }} selected dashed={makingASpace} /> : null}
          {marquee ? <rect data-marquee="" x={marquee.x} y={marquee.y} width={marquee.w} height={marquee.h} fill="var(--accent-soft)" stroke="var(--accent)" strokeDasharray="4 3" /> : null}
          {guides.x.map((x) => <line key={`gx${x}`} x1={x} x2={x} y1={-40} y2={frameH + 40} stroke="var(--accent)" strokeWidth={1 / zoom} strokeDasharray={`${4 / zoom} ${3 / zoom}`} />)}
          {guides.y.map((y) => <line key={`gy${y}`} y1={y} y2={y} x1={-40} x2={frameWidth + 40} stroke="var(--accent)" strokeWidth={1 / zoom} strokeDasharray={`${4 / zoom} ${3 / zoom}`} />)}
        </svg>

        {groups.map((g) => {
          const b = groupBounds(nodes, g.id, seen);
          if (!b) return null;
          return (
            <div
              key={g.id}
              {...ctxProps("studio-group", g.id, g)}
              className="absolute cursor-default rounded-sm px-1.5 py-0.5 text-small font-medium"
              style={{ left: b.x - 14, top: b.y - 40, color: `oklch(0.75 0.15 ${g.hue})`, background: `oklch(0.7 0.15 ${g.hue} / 0.12)` }}
              onPointerDown={(e) => {
                e.stopPropagation();
                useStudio.getState().setSelection(nodes.filter((n) => n.groupId === g.id).map((n) => n.id));
                play("select");
              }}
            >
              {g.label}
              {g.prompt ? " ✎" : ""}
            </div>
          );
        })}

        {near.drawn.map((n) => (
          /* ♊ NEONFIX2: one part that throws while it draws is a dashed box in its place, not the end of the page (PartGuard.tsx). */
          <PartGuard key={n.id} raw={n}>
          <NodeView
            /* The words of a captured row start after what stands before them (`parts/leadIn.ts`). */
            node={tryOn(ledOf(n), trying)}
            selected={selection.includes(n.id)}
            many={!!lasso?.ids.has(n.id)}
            inHeldGroup={heldIds.has(n.id) || appHeld.has(n.id)}
            theme={theme}
            palette={palette}
            /* Only a picked part, or one wearing a question, draws anything sized by the zoom in script (its mark, handles, badge); every other
               part's chips read `--chip-scale`, so a zoom redraws the few that need it and not all of them (`tests/zoom-few-redraw.mjs`). */
            zoom={selection.includes(n.id) || ((decideAll || selection.includes(n.id)) && decide.has(n.id)) ? zoom : 1}
            light={look.light}
            page={pageBox}
            layers={look.texture}
            flash={!!fresh && fresh.nodes.includes(n.id)}
            decide={decideAll || (mode !== "preview" && selection.includes(n.id) && !lasso) ? decide.get(n.id) ?? null : null}
            name={pickedNames?.get(n.id) ?? names.get(n.id) ?? n.label}
            stack={stacks.get(n.id)}
            at={atOf.get(n.id)}
          />
          </PartGuard>
        ))}
        <PageGroundLayers layers={groundLayers} width={frameWidth} height={pageH} over />
        {/* Words typed where they are drawn (`WordsInPlace.tsx`). */}
        <WordsInPlace zoom={zoom} />

        {/*
          A held group, picked: one frame round the whole arrangement and
          eight handles on it, which resize every member as one thing
          (`groupScale.ts`). Over the parts, so its handles are never under
          one. Where the last resize met the text clamp it says so, under
          the frame, rather than the words quietly stopping.
        */}
        {held.map(({ g, b }) => (
          <div
            key={`held-${g.id}`}
            data-group-frame={g.id}
            className="pointer-events-none absolute z-20"
            style={{ left: b.x, top: b.y, width: b.w, height: b.h, outline: `${(1.5 / zoom).toFixed(2)}px solid oklch(0.78 0.15 ${g.hue})`, outlineOffset: `${(3 / zoom).toFixed(2)}px` }}
          >
            {GROUP_HANDLES.map(([h, left, top]) => (
              <span
                key={h}
                data-group-resize={h}
                data-group-id={g.id}
                className="pointer-events-auto absolute size-2.5 rounded-[2px] border bg-panel"
                style={{ left, top, transform: `translate(-50%, -50%) scale(${Math.max(1, 1 / zoom)})`, borderColor: `oklch(0.78 0.15 ${g.hue})`, cursor: HANDLE_CURSOR[h] }}
              />
            ))}
            {ceiling?.groupId === g.id ? (
              <span
                data-group-ceiling={ceiling.which}
                className="absolute left-0 origin-top-left whitespace-nowrap rounded-sm border border-border bg-panel/95 px-1.5 py-0.5 text-small text-fg-muted shadow-sm"
                style={{ top: "calc(100% + 8px)", transform: `scale(${Math.max(1, 1 / zoom)})` }}
              >
                {ceiling.which === "largest"
                  ? "Words at their largest: 2× the site's size. The boxes kept growing."
                  : "Words at their smallest: 0.6× the site's size. The boxes kept shrinking."}
              </span>
            ) : null}
          </div>
        ))}

        {/* A picture pulled by an edge has no layout to stretch, and says so while it is pulled (📐 STRETCH). */}
        {drag?.kind === "resize" && drag.moved && drag.stretch?.how === "picture" ? (() => {
          const held = nodes.find((n) => n.id === drag.nodeId);
          return held ? (
            <span
              data-stretch-note="picture"
              className="pointer-events-none absolute z-20 origin-top-left whitespace-nowrap rounded-sm border border-border bg-panel/95 px-1.5 py-0.5 text-small text-fg-muted shadow-sm"
              style={{ left: held.x, top: held.y + held.h + 8 / zoom, transform: `scale(${Math.max(1, 1 / zoom)})` }}
            >
              picture: scales
            </span>
          ) : null;
        })() : null}

        {/* Many picked: the one frame, its tag ("12 parts", each one's size on hover) and its eight handles, which size them all as one. */}
        {lasso ? (
          <div
            data-lasso-frame={lasso.ids.size}
            className="pointer-events-none absolute z-20"
            style={{ left: lasso.b.x, top: lasso.b.y, width: lasso.b.w, height: lasso.b.h, outline: `${(1.5 / zoom).toFixed(2)}px solid var(--accent)`, outlineOffset: `${(4 / zoom).toFixed(2)}px` }}
          >
            <span
              data-lasso-tag=""
              title={lasso.sizes}
              className="pointer-events-auto absolute left-0 origin-bottom-left whitespace-nowrap rounded-sm border border-border bg-panel/95 px-1.5 py-0.5 text-small text-fg shadow-sm"
              style={{ top: -6 / zoom, transform: `translateY(-100%) scale(${Math.max(1, 1 / zoom)})` }}
            >
              {lasso.b.members.length} parts
            </span>
            {GROUP_HANDLES.map(([h, left, top]) => (
              <span
                key={h}
                data-group-resize={h}
                data-group-id={SELECTION_FRAME}
                className="pointer-events-auto absolute size-2.5 rounded-[2px] border bg-panel"
                style={{ left, top, transform: `translate(-50%, -50%) scale(${Math.max(1, 1 / zoom)})`, borderColor: "var(--accent)", cursor: HANDLE_CURSOR[h] }}
              />
            ))}
            {ceiling?.groupId === SELECTION_FRAME ? (
              <span
                data-group-ceiling={ceiling.which}
                className="absolute left-0 origin-top-left whitespace-nowrap rounded-sm border border-border bg-panel/95 px-1.5 py-0.5 text-small text-fg-muted shadow-sm"
                style={{ top: "calc(100% + 8px)", transform: `scale(${Math.max(1, 1 / zoom)})` }}
              >
                {ceiling.which === "largest" ? "Words at their largest: 2× the site's size. The boxes kept growing." : "Words at their smallest: 0.6× the site's size. The boxes kept shrinking."}
              </span>
            ) : null}
          </div>
        ) : null}

        {/* A layer set to "over everything" washes across the finished page. */}
        {theme.overlayStyle ? (
          <div
            aria-hidden
            data-frame-wash=""
            className="pointer-events-none absolute left-0 top-0 rounded-[3px]"
            style={{ width: frameWidth, height: pageH, ...theme.overlayStyle }}
          />
        ) : null}
        {/* The veil: a dim over the whole page, set from the background's wheel. */}
        {theme.veil ? (
          <div
            aria-hidden
            data-frame-veil=""
            className="pointer-events-none absolute left-0 top-0 rounded-[3px]"
            style={{ width: frameWidth, height: pageH, background: theme.veil }}
          />
        ) : null}

        {/*
          The door.

          Make real used to live in exactly one place: right-press a part,
          pick Draw in the wheel, and press it in the tray under the disc.
          Someone who picked up the pencil and drew on the page — which is
          the obvious thing to do — got ink and no way to turn it into
          anything, and a person who spent an hour looking never found the
          door at all. Ink is not an annotation unless someone says it is.

          So the ink carries the control. One button, on the drawing, saying
          what it does, from the moment the stroke is finished.
        */}
        {drawings.map((g) => {
          const b = g.bounds;
          const many = g.strokeIds.length > 1;
          const other = drawings.length > 1;
          return (
            <React.Fragment key={`ink-${g.id}`}>
              {/*
                The grouping, drawn. A guess nobody can see is a guess nobody
                can correct, so the drawing this button is about is ringed
                before it is pressed — dashed while it is guessed, solid once
                a person has said.
              */}
              {many ? (
                <div
                  data-ink-group={g.id}
                  data-ink-strokes={g.strokeIds.length}
                  data-ink-decided={g.decided ? "" : undefined}
                  className="pointer-events-none absolute z-10 rounded-lg border"
                  style={{
                    left: b.x - 10,
                    top: b.y - 10,
                    width: b.w + 20,
                    height: b.h + 20,
                    borderColor: g.decided ? "oklch(0.62 0.17 250 / 0.75)" : "oklch(0.62 0.17 250 / 0.4)",
                    borderStyle: g.decided ? "solid" : "dashed",
                  }}
                />
              ) : null}
              <div
                className="pointer-events-auto absolute z-20 flex items-center gap-1 whitespace-nowrap"
                style={{
                  left: b.x + b.w + 12,
                  top: b.y - (many ? 10 : 0),
                  transform: `scale(${Math.max(1, 1 / zoom)})`,
                  transformOrigin: "0 0",
                }}
                onPointerDown={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  data-make-real={g.id}
                  title={many ? `Turn these ${g.strokeIds.length} strokes into one part` : "Turn this drawing into a part"}
                  onClick={(e) => { e.stopPropagation(); makeInkReal(g); }}
                  className="tactile flex items-center gap-1 rounded-md border px-1.5 py-1 text-small font-medium shadow-sm"
                  style={{ borderColor: "oklch(0.62 0.17 250)", background: "oklch(0.32 0.1 250)", color: "oklch(0.95 0.04 250)" }}
                >
                  <Sparkles className="size-3" />
                  Make real
                  {many ? <span style={{ opacity: 0.7 }}>· {g.strokeIds.length} strokes</span> : null}
                </button>
                {/* These belong together: take in whichever drawing is nearest. */}
                {other ? (
                  <button
                    type="button"
                    data-ink-join={g.id}
                    title="One drawing with the nearest one"
                    onClick={(e) => {
                      e.stopPropagation();
                      const mate = nearestTo(drawings, g.id);
                      if (!mate) return;
                      play("tick");
                      useStudio.getState().joinInk([...g.strokeIds, ...mate.strokeIds]);
                    }}
                    className="tactile flex items-center gap-1 rounded-md border px-1.5 py-1 text-small shadow-sm"
                    style={{ borderColor: "oklch(0.5 0.1 250)", background: "oklch(0.24 0.06 250)", color: "oklch(0.9 0.04 250)" }}
                  >
                    <Ungroup className="size-3" />
                    Join
                  </button>
                ) : null}
                {/* And apart again: every stroke its own drawing. */}
                {many ? (
                  <button
                    type="button"
                    data-ink-split={g.id}
                    title="Split these into separate drawings"
                    onClick={(e) => { e.stopPropagation(); play("tick"); useStudio.getState().splitInk(g.strokeIds); }}
                    className="tactile flex items-center gap-1 rounded-md border px-1.5 py-1 text-small shadow-sm"
                    style={{ borderColor: "oklch(0.5 0.1 250)", background: "oklch(0.24 0.06 250)", color: "oklch(0.9 0.04 250)" }}
                  >
                    <Scissors className="size-3" />
                    Split
                  </button>
                ) : null}
              </div>
            </React.Fragment>
          );
        })}

        {/*
          What a drawn thing is called, over its middle or above its corner.
          A chain is not in this layer: it says why it is there on itself, in
          its own colour, and a "⛓ data" chip beside a drawn chain was the
          same fact twice, printed on top of the reason, at that.
        */}
        {shapes.filter((sh) => (sh.label || sh.prompt || sh.relation === "data") && (showWires || sh.kind !== "arrow") && !isChain(sh)).map((sh) => {
          const b = shapeBounds(sh);
          const data = sh.relation === "data";
          return (
            <div key={`label-${sh.id}`} className="pointer-events-none absolute max-w-[180px] truncate rounded-sm px-1 text-small" style={{ left: b.x + (data ? b.w / 2 - 20 : 0), top: b.y + (data ? b.h / 2 - 8 : -16), color: `oklch(0.78 0.15 ${sh.hue})` }}>
              {data ? `⛓ ${sh.label || "data"}` : sh.label || "✎"}
            </div>
          );
        })}
        </div>
        </div>
      </div>
      </div>

      {/* The panel for the one part picked inside an open black hole, and the surfaces forming (`SpaceLayer.tsx`). */}
      <SpaceSide />
      <SpaceForming />
      {/* A repository's import, run out of sight: no space, no panel (`FromASite.tsx`). */}
      <BringHost />
      {/* The Learn queue, one press for all of it (`LearnPanel.tsx`). */}
      <LearnBadge />
      {/* 🪟 FLOAT (J's mark 4): the coordinator panel's live twin, floating over the nebula, out of the board doc (`agents/FloatPanel.tsx`). */}
      <FloatPanel />
    </div>
  );
}
