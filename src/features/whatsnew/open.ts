/**
 * ✨ NEWSGO (J, 28 Nov 2026: "clicking on this also never always takes me to an example").
 *
 * A What's new line names what to open (`open`), in order, before its part is outlined: each name is one of the
 * STEPS below (open the coordinator panel, its terminal, its Settings, a picture round, two columns side by side), or
 * a selector to press. A step already done is skipped, so nothing open is pressed shut. When the part is still not
 * drawn after the steps, its place stays open and the line says nothing is there (🎚 RATESEND: a line's `demo` is ignored).
 *
 * Steps press real buttons, the way J would; only `columns` calls the board's own side-by-side hook (there is no one
 * button for "two pieces beside each other").
 */
import { besideFloating, focusFloating, removeFloating, setColumns, useFloatModels, viewModel, type Column } from "@/features/models/float/store";
import { useBuilds } from "@/features/builds/store";
import { useStudio } from "@/features/studio/board/store";
import { leaveHome, openHome, useHome, homeShows } from "@/features/home/store";
import { isWorkspacePath, openPage } from "@/core/shell/workspacePages";
import { PAGE_GROUPS, type BuilderPage } from "@/features/home/pages";
import { openBuilderPage } from "@/features/home/AllPages";
import { drawn } from "./show";

const wait = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));

/** Wait up to `ms` for `sel` to be drawn. */
export async function until(sel: string, ms = 2500): Promise<Element | null> {
  const end = Date.now() + ms;
  for (;;) {
    const el = drawn(sel);
    if (el || Date.now() > end) return el;
    await wait(80);
  }
}

/** Press `press` unless `shown` is drawn already; then wait for `shown`. */
async function ensure(shown: string, press: string, ms = 3000): Promise<boolean> {
  if (drawn(shown)) return true;
  const el = await until(press, ms);
  if (!el) return false;
  (el as HTMLElement).click?.();
  return !!(await until(shown, ms));
}

const PANEL = "[data-agents-left]";

/*
 * 🖼 PASTEPIC (J, 11 Dec: "take me to every example"): how far a press got. Each step that opened something leaves the
 * place it opened here, so a line whose own part is not on this PC right now (no question waiting, no chat running)
 * still ends at the nearest place it lives, outlined and said plainly, instead of nowhere.
 */
let reached: Element[] = [];
export const resetReached = () => { reached = []; };
/** A place by its selectors, the closest first (the first one drawn is the place). */
const reach = (sel: readonly string[] | Element | null | undefined) => {
  const el = Array.isArray(sel) ? (sel as readonly string[]).map((s) => drawn(s)).find(Boolean) : (sel as Element | null | undefined);
  if (el) reached.push(el);
};
/** The deepest place the last press opened that is still drawn. */
export function placeReached(): Element | null {
  for (let i = reached.length - 1; i >= 0; i--) {
    const el = reached[i]!;
    if (el.isConnected && drawn("*", { querySelector: () => el })) return el;
  }
  return GROUND.map((s) => drawn(s)).find(Boolean) ?? null;
}
/** Where each known step ends. */
const STEP_PLACE: Record<string, readonly string[]> = {
  agents: [PANEL], terminal: [`${PANEL} [data-void-input]`, PANEL], settings: [`${PANEL} [data-settings-page]`, "[data-panel-slot='settings']", PANEL],
  round: ["[data-swap-in-stage]", "[data-pictures-round]", PANEL], columns: ["[data-split-col]"], model: ["[data-model-stage]", "[data-float-model]"],
  play: ["[data-playtest-menu]", "[data-model-stage]", "[data-float-model]"], home: ["[data-home-layer]"], questions: [PANEL],
  lightsaber: ["[data-lightsaber-lab]", "[data-workspace-page]"],
};
/** With nothing opened at all: the Builder's own ground (Home when it is up, else the workspace). */
const GROUND = ["[data-home-layer]", "[data-workspace-page]", "[data-studio-pane]", "main"];

/** What to put back when the card clears (columns opened only to show a line). */
let undo: (() => void) | null = null;
/** 💬 QHUB7: a model brought up only to show a line leaves with the card. */
let undoModel: (() => void) | null = null;
export function undoSteps() { try { undo?.(); undoModel?.(); } finally { undo = null; undoModel = null; } }
/** 💬 QHUB7: while a line's walk presses Esc, the card itself must not take it as "close". */
let walking = false;
export const walkingIn = () => walking;

/** A model in view: the one in view, else the board's first, else the sample lantern (taken away when the card clears). */
async function openModel(): Promise<boolean> {
  const st = useFloatModels.getState();
  if (st.focused || st.columns.length) return true;
  const had = st.models[0];
  if (had) focusFloating(had.id);
  else {
    const id = viewModel({ name: "dark_lantern", url: "/models/dark_lantern.glb", ext: "glb" }, null);
    if (id) undoModel = () => removeFloating(id);
  }
  return !!(await until("[data-model-game], [data-model-follow]", 8000));
}

/** Two of the board's own pieces side by side; made-up ones when the board is empty (they show as named columns). */
function openColumns(demo: boolean): boolean {
  const was = useFloatModels.getState().columns;
  if (was.length >= 2) return true;
  const build = useBuilds.getState().activeId ?? "demo";
  const nodes = useStudio.getState().nodes ?? [];
  /* A piece is a box that holds two or more parts (the way the side-by-side check picks them). */
  const inside = (a: (typeof nodes)[number], b: (typeof nodes)[number]) => b.id !== a.id && b.pageId === a.pageId && b.x >= a.x && b.y >= a.y && b.x + b.w <= a.x + a.w && b.y + b.h <= a.y + a.h;
  const pieces = nodes.filter((a) => a.w > 200 && a.h > 80 && nodes.filter((b) => inside(a, b)).length >= 2).slice(0, 2);
  const cols: Column[] = pieces.length >= 2 && !demo
    ? pieces.map((p) => ({ kind: "piece", build, piece: p.id, name: p.label || "Piece" }))
    : [{ kind: "piece", build: "demo", piece: "demo-a", name: "Demo A" }, { kind: "piece", build: "demo", piece: "demo-b", name: "Demo B" }];
  if (!demo && pieces.length < 2) return false;
  const sizes = useFloatModels.getState().sizes;
  for (const c of cols) besideFloating(c);
  undo = () => setColumns(was, sizes);
  return true;
}

/**
 * 🖼 PASTEPIC (J, 11 Dec 2026: "whats new needs to actually take me to every example its not for most"). Home is a
 * layer over the Builder that veils the board and every model view: a line about Home needs Home up, and every other
 * line needs it put away, or its part is hidden under Home and the press finds nothing.
 */
export const isHomeLine = (it: { in?: string; open?: readonly string[] }) => !!it.open?.includes("home") || /^\s*home\b/i.test(it.in ?? "");
/** Home up for a Home line, away for any other; true when something changed. */
export async function homeFor(it: { in?: string; open?: readonly string[] }): Promise<boolean> {
  const want = isHomeLine(it), open = useHome.getState().open;
  if (want === open) return false;
  if (want) openHome(); else leaveHome();
  await wait(250);
  return true;
}
/**
 * The pages a line's words can name: every page Home lists (`home/pages.ts`), by its name there or a few other words
 * for it, opened the way its key on Home opens it. A page that is its own address (a page load) is left out: the card
 * would not survive the trip.
 */
const PAGE_WORDS: Record<string, string> = {
  research: "research", "research library": "research", "research page": "research", lanterns: "mod", "lanterns page": "mod", "lantern ring": "mod",
  animations: "animmap", "animations page": "animmap", studio: "live-studio", "usage page": "usage", "graphs page": "usage", graphs: "usage", "draw pad": "draw", "drawing pad": "draw",
};
/** The mod's own pages show inside Home. */
const IN_HOME = new Set(["mod", "models", "sandbox", "animmap", "modfeed", "modquestions", "console", "tray", "docs"]);
export function inPage(part: string): BuilderPage | null {
  const all = PAGE_GROUPS.flatMap((g) => g.pages);
  for (const n of inNames(part)) {
    const p = all.find((x) => x.id === PAGE_WORDS[n] || bare(x.name) === n);
    /* Not the board (it would put a model in view away) and not Mark up (it freezes the page under the card). */
    if (p && p.id !== "board" && p.id !== "markup" && (!("route" in p.open) || isWorkspacePath(p.open.route))) return p;
  }
  return null;
}
async function openInPage(p: BuilderPage): Promise<void> {
  openBuilderPage(p.open);
  await wait(400);
  /* Asked for with Home away: the mod's pages need Home up to show. */
  if ("view" in p.open && IN_HOME.has(p.open.view) && !useHome.getState().open && !drawn("[data-hub-mod], [data-sandbox], [data-interface-page]")) { openHome(); await wait(300); }
  reach(["[data-hub-mod]", "[data-workspace-page]", "[data-home-layer]"]);
}

export const STEPS: Record<string, (o: { demo: boolean }) => Promise<boolean>> = {
  /** 🖼 PASTEPIC: Home, the layer over the Builder. */
  home: async () => { if (!homeShows()) openHome(); return !!(await until("[data-home-layer]")); },
  /** The coordinator panel (the C-Panel), on the left of the board. */
  agents: () => ensure(PANEL, "[data-agents-button]"),
  /** Its terminal: the coordinator's conversation, where questions sit. */
  terminal: async () => (await STEPS.agents!({ demo: false })) && ensure(`${PANEL} [data-void-lines]`, `${PANEL} [data-terminal-toggle]`),
  /** Settings, opened inside the coordinator panel. */
  settings: async () => (await STEPS.agents!({ demo: false })) && ensure(`${PANEL} [data-settings-page], [data-panel-slot='settings']`, "[data-settings-head-key]"),
  /** The newest picture round's first picture, alone on the board. */
  round: async () => {
    if (!(await STEPS.agents!({ demo: false }))) return false;
    if (drawn("[data-swap-in-stage]")) return true;
    if (!(await ensure("[data-pictures-round]", '[data-head-open="pictures"]'))) return false;
    if (!(await ensure("[data-round-open]", "[data-pictures-round]"))) return false;
    return ensure("[data-swap-in-stage]", "[data-round-open]");
  },
  /** Two pieces side by side on the board. */
  columns: async ({ demo }) => openColumns(demo) && !!(await until("[data-split-col]")),
  /** 💬 QHUB7: a model (or take) in view. */
  model: () => openModel(),
  /** 💬 QHUB7: Play, the game, on the model in view. */
  play: async () => (await openModel()) && ensure("[data-playtest-take-control], [data-playtest-menu], [data-creatures-open]", "[data-model-game]", 8000),
  /** ⚔️ Lightsaber Physics Lab in a workspace tab beside the C-Panel. */
  lightsaber: async () => { openPage("/systems/lightsaber-lab", "Lightsaber Lab"); return !!(await until("[data-lightsaber-lab]", 6000)); },
};

/*
 * 💬 QHUB7 (J, 30 Nov 2026: "i cant click and be taken to the things mentioned in whats new still"): 91 of 96 lines
 * have no `open` steps, only the words J reads (`in`: "Builder → the coordinator box", "Play → Esc → 🕷 Creatures").
 * A press follows those words: each part is a known step (the C-Panel, its terminal, Settings, a picture round, the
 * Questions button), Esc, or a button whose own words start the same way. A part with no button to match (`any model`)
 * is passed over, and the walk stops as soon as the part is drawn.
 */
const bare = (s: string) => s.normalize("NFKD").replace(/[^\p{L}\p{N}&' -]+/gu, " ").replace(/\s+/g, " ").trim().toLowerCase();
/** The words of one part of an `in` line J could press: the part itself and what its brackets name, without "the", "a" or "button". */
export function inNames(part: string): string[] {
  const inner = [...part.matchAll(/\(([^)]*)\)?/g)].map((m) => m[1] ?? "");
  return [part.replace(/\(.*$/, ""), ...inner].map((s) => bare(s).replace(/^(?:then |or |press |open )?(?:the |a |an |any |each |its )?/, "").replace(/ (?:button|key|icon)$/, "").trim()).filter((s) => s.length >= 2 && s !== "builder");
}
/** Which known step a part of an `in` line is, if any. */
export function inStep(part: string): string | null {
  const s = bare(part).replace(/^(?:then |or |press |open )+/, "");
  if (/^esc(ape)?$/.test(s)) return "esc";
  if (/^home$/.test(s)) return "home";
  if (/settings/.test(s)) return "settings";
  if (/^play$/.test(s)) return "play";
  if (/^(any |a |the )?(model|take)s?( in view| on the board)?$|take in view|model in view|model take in view|moon take|take'?s? in the model view/.test(s)) return "model";
  if (/^questions?$|questions?( &| and) guides|questions button|question'?s? page/.test(s)) return "questions";
  if (/picture round(?!'?s? open)|(question|round)( or round)? (opened|shown) big|^(a |the )?round\b/.test(s)) return "round";
  if (/coordinator'?s? (box|chat|typing|messages|column)|terminal|typing (line|box)|chat line/.test(s)) return "terminal";
  if (/c-?panel|coordinator panel|^agents$|coordinator/.test(s)) return "agents";
  return null;
}
/** The parts of an `in` line, in order. */
export const inParts = (line: string) => line.split(/\s*(?:→|->|>|;|,)\s*|\s+or\s+/).map((x) => x.trim()).filter(Boolean);

const PRESSABLE = "button, a[href], [role=button], [role=tab], [role=menuitem], summary";
/** A drawn button whose own words (text, label or title) are one of `names` or start with it. */
function pressableNamed(names: readonly string[]): HTMLElement | null {
  if (!names.length) return null;
  /* Best: the same words, a button rather than a link to another page (the side bar's "Creatures" page is not the
     game's 🕷 Creatures), and the newest on the page (what the last press opened sits over the rest). */
  let best: { el: HTMLElement; score: number } | null = null;
  for (const el of document.querySelectorAll<HTMLElement>(PRESSABLE)) {
    if (el.closest("[data-merge-news]")) continue;
    const words = [el.getAttribute("aria-label"), el.innerText, el.getAttribute("title")].map((x) => bare(x ?? "")).filter(Boolean);
    const exact = words.some((w) => names.includes(w));
    if (!exact && !words.some((w) => names.some((n) => w.startsWith(`${n} `)))) continue;
    if (!drawn("*", { querySelector: () => el })) continue;
    const score = (exact ? 2 : 0) + (el.matches("a[href]") ? 0 : 1);
    if (!best || score >= best.score) best = { el, score };
  }
  return best?.el ?? null;
}

/**
 * 🖼 PASTEPIC2: with Home up, Home's own key of that name wins over a Builder page of the same name ("Home → a mod →
 * Models" is the mod's Models tab, not the Models page, which would put Home away).
 */
function homeKey(part: string): HTMLElement | null {
  if (!useHome.getState().open) return null;
  const el = pressableNamed(inNames(part));
  return el?.closest("[data-home-layer]") ? el : null;
}

/** Follow J's `in` words until `target` is drawn; true when it is. */
export async function followIn(line: string, target: string | undefined): Promise<boolean> {
  if (target && drawn(target)) return true;
  /* A line with no part to outline still opens the place its words name: true when the walk pressed something. */
  if (!target) {
    let did = false;
    for (const part of inParts(line)) {
      const step = inStep(part), key = step ? null : homeKey(part), page = key ? null : inPage(part);
      if (step === "esc") continue;
      if (key) { key.click(); did = true; await wait(350); continue; }
      if (page && !step) { await openInPage(page); did = true; continue; }
      if (step === "questions") { await STEPS.agents!({ demo: false }); const q = await until('[data-head-open="questions"]', 1500); if (q && q.getAttribute("aria-pressed") !== "true") { (q as HTMLElement).click(); await wait(300); } did = did || !!q; continue; }
      if (step) { did = (await STEPS[step]!({ demo: false })) || did; continue; }
      const el = pressableNamed(inNames(part));
      if (el) { el.click(); did = true; await wait(350); }
    }
    return did;
  }
  /* A part of the model view needs a model in view first, whether or not the words say so ("Builder → 1st"). */
  if (/\[data-model-/.test(target)) await openModel();
  for (const part of inParts(line)) {
    const step = inStep(part);
    /* Esc in these lines means "the game's menu": when it is open already, a second Esc would shut the game. */
    if (step === "esc" && drawn("[data-playtest-menu]")) continue;
    if (step === "esc") {
      walking = true;
      const at = (document.activeElement as HTMLElement | null) ?? document.body;
      for (const type of ["keydown", "keyup"]) at.dispatchEvent(new KeyboardEvent(type, { key: "Escape", code: "Escape", bubbles: true }));
      await wait(300);
      walking = false;
    } else if (step === "questions") {
      await STEPS.agents!({ demo: false });
      const el = await until('[data-head-open="questions"]', 1500);
      if (el && el.getAttribute("aria-pressed") !== "true") { (el as HTMLElement).click(); await wait(300); }
    } else if (!step && homeKey(part)) {
      const key = homeKey(part)!;
      key.click(); await wait(350); reach(key);
    } else if (!step && inPage(part)) {
      await openInPage(inPage(part)!);
    } else if (step) {
      await STEPS[step]!({ demo: false });
      reach(STEP_PLACE[step]);
    } else {
      /* What the last press opened may still be loading (the creature sandbox): look for up to two seconds. */
      const names = inNames(part), end = Date.now() + 2000;
      let el = pressableNamed(names);
      while (!el && names.length && Date.now() < end && !drawn(target)) { await wait(150); el = pressableNamed(names); }
      if (el) { el.click(); await wait(350); reach(el); }
    }
    if (step === "questions") reach(STEP_PLACE.questions);
    if (drawn(target)) return true;
  }
  return !!(await until(target, 4000));
}

/** Run a line's steps in order; false as soon as one cannot be done. A name not in STEPS is a selector to press. */
export async function runSteps(steps: readonly string[], o: { demo: boolean } = { demo: false }): Promise<boolean> {
  for (const s of steps) {
    const step = STEPS[s];
    if (step) { const ok = await step(o); reach(STEP_PLACE[s]); if (!ok) return false; continue; }
    const el = await until(s);
    if (!el) return false;
    (el as HTMLElement).click?.();
    await wait(250);
    reach(el);
  }
  return true;
}
