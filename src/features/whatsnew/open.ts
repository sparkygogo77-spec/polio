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
import { besideFloating, setColumns, useFloatModels, type Column } from "@/features/models/float/store";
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
export function undoSteps() { try { undo?.(); } finally { undo = null; } }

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
};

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
