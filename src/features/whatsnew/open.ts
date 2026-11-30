/**
 * ✨ NEWSGO (J, 28 Nov 2026: "clicking on this also never always takes me to an example").
 *
 * A What's new line names what to open (`open`), in order, before its part is outlined: each name is one of the
 * STEPS below (open the coordinator panel, its terminal, its Settings, a picture round, two columns side by side), or
 * a selector to press. A step already done is skipped, so nothing open is pressed shut. When the part is still not
 * drawn after the steps, the line's `demo` (`demos.tsx`) shows a made-up one, labelled as a demo.
 *
 * Steps press real buttons, the way J would; only `columns` calls the board's own side-by-side hook (there is no one
 * button for "two pieces beside each other").
 */
import { besideFloating, focusFloating, removeFloating, setColumns, useFloatModels, viewModel, type Column } from "@/features/models/float/store";
import { useBuilds } from "@/features/builds/store";
import { useStudio } from "@/features/studio/board/store";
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

export const STEPS: Record<string, (o: { demo: boolean }) => Promise<boolean>> = {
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
  if (/settings/.test(s)) return "settings";
  if (/^play$/.test(s)) return "play";
  if (/^(any |a |the )?(model|take)s?( in view| on the board)?$|take in view|model in view|model take in view|moon take|take'?s? in the model view/.test(s)) return "model";
  if (/^questions?$|questions?( &| and) guides|questions button|question'?s? page/.test(s)) return "questions";
  if (/picture round(?!'?s? open)|(question|round)( or round)? (opened|shown) big/.test(s)) return "round";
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

/** Follow J's `in` words until `target` is drawn; true when it is. */
export async function followIn(line: string, target: string): Promise<boolean> {
  if (drawn(target)) return true;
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
    } else if (step) {
      await STEPS[step]!({ demo: false });
    } else {
      /* What the last press opened may still be loading (the creature sandbox): look for up to two seconds. */
      const names = inNames(part), end = Date.now() + 2000;
      let el = pressableNamed(names);
      while (!el && names.length && Date.now() < end && !drawn(target)) { await wait(150); el = pressableNamed(names); }
      if (el) { el.click(); await wait(350); }
    }
    if (drawn(target)) return true;
  }
  return !!(await until(target, 4000));
}

/** Run a line's steps in order; false as soon as one cannot be done. A name not in STEPS is a selector to press. */
export async function runSteps(steps: readonly string[], o: { demo: boolean } = { demo: false }): Promise<boolean> {
  for (const s of steps) {
    const step = STEPS[s];
    if (step) { if (!(await step(o))) return false; continue; }
    const el = await until(s);
    if (!el) return false;
    (el as HTMLElement).click?.();
    await wait(250);
  }
  return true;
}
