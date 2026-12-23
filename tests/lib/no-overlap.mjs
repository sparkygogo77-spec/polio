/**
 * 🧱 SANDFIX2: "overlapping layouts should be an instant no no" (J, 6 Dec). Any lane that adds a panel to the sandbox (or
 * any other workspace) calls this: it reads the box of every VISIBLE panel inside a root and returns the pairs that share
 * pixels. Nothing is allowed to cover another panel at any window width.
 *
 *   import { panelBoxes, overlaps, SANDBOX_PANELS } from "./lib/no-overlap.mjs";
 *   const boxes = await panelBoxes(page, SANDBOX_PANELS);
 *   const bad = overlaps(boxes);            // [] when every panel has its own pixels
 *
 * A panel is a selector; `inside` lists panels that are meant to sit inside another one (a chip row in a bar), which are not
 * compared with their parent. Two boxes overlap when the shared area is wider and taller than `slack` px (default 2).
 */

/** Every panel a sandbox shows over its view: [name, selector]. Add yours here when you add a panel. */
export const SANDBOX_PANELS = [
  ["take panel", "[data-behaviour-pane]"],
  ["Home", "[data-home-layer]"], // 🏠 HOMEFLOAT: Home floats over the sandbox; its panels move aside
  ["lab (Charge)", "[data-charge-pane]"],
  ["hotbar", "[data-play-hotbar]"],
  ["hand panel (B, Doom)", "[data-hand-panel]"], // 🎭 DOOMBEAM
  ["model bar", "[data-model-board-foot]"],
  ["mark bar", "[data-model-board-markup]"],
  ["focus head", "[data-float-focus-head]"],
  ["background picker", "[data-model-bg-picker]"],
  ["map", "[data-minimap]"],
  ["picker", "[data-sim-swap-list]"],
  ["play menu", "[data-model-play-menu]"],
  ["placed button", "[data-sandui-placed]"],
  ["rig timeline", "[data-rig-timeline]"], // 🖼 SANDFRAME: Rig and New model have their own places too
  ["rig pane", "[data-rig-pane]"],
  ["rig bone list", "[data-rig-bone]"],
  ["big tool (Every setting, lab, map)", "[data-sandbox-wide]"], // 🐂 SANDLAB
  ["panel icons", "[data-sandbox-panels]"],
  ["new model words", "[data-modelpipe-form]"], // 🧭 SANDUI (the pop-ups float over on purpose: J, "it should popup over")
  ["anvil bar", "[data-anvil-bar]"], // 🔨 ANVIL
  ["rounds bar", "[data-sandrounds-bar]"], // 🧱 SANDROUNDS: the question and option cycler, the person's line
  ["round card", "[data-sandrounds-card]"],
  ["round moves", "[data-sandrounds-moves]"],
  ["round three views", "[data-held-view]"], // 🎭 SKINFIT
  ["round rating", "[data-rate-rail]"], // ⭐ RATEPLUS
  ["round rating sheet", "[data-rate-sheet]"],
  ["play mode", "[data-model-play-mode]"],
  ["focus", "[data-focus-bar]"], // 🪟 SANDFACE: in the top bar now; here so it can never float back over the sandbox
  ["models list", "[data-anvil-menu]"],
  ["zombies HUD", "[data-zombies-hud]"], // 🧟 ZOMBIESAND: round, points, health, the 1911
  ["rate drawer", "[data-rate-drawer]"], // 🗂 RATEDRAWER: the right edge; the model view steps over for it
  ["change boxes", "[data-change-boxes]"], // 🗂 RATEDRAWER: what is new on the take, beside the model
];

/** 📈 TOKENRISE2: the Usage page's sections, one under the other (Builder → C-Panel → Usage). */
export const USAGE_PANELS = [
  ["live chart", '[data-usage-section="rise"]'],
  ["chat graph", '[data-usage-section="chatgraph"]'], // 🕸 CHATGRAPH
  ["now", '[data-usage-section="now"]'],
  ["cost", '[data-usage-section="cost"]'],
  ["running", '[data-usage-section="running"]'],
  ["kits", '[data-usage-section="kits"]'],
];
/** 📈 USAGELIVE: the live chart's own parts; on the Usage page what it says on hover has a place of its own under it. */
export const LIVE_PANELS = [
  ["live bar", "[data-usage-live-bar]"],
  ["live stage", "[data-live-stage]"],
  ["live card", "[data-live-card]"],
];

/** 📊 USAGEPANES: every chat's usage cards extend out right of the C-Panel, never over it. */
export const USAGEPANES_PANELS = [
  ["C-Panel", "[data-agents-left]"],
  ["usage cards", "[data-usage-strip]"],
];

/** The visible boxes for the panels in `list` (one entry per matching visible element). */
/** ♊ GEMREVIEW2: the 🍌 panel's make column and its Review view, side by side or the review below, never over. */
export const NANO_PANELS = [
  ["make column", "[data-nano-main]"],
  ["review", "[data-nano-review]"],
  ["panel head", "[data-nano-panel] > header"],
];

export async function panelBoxes(page, list = SANDBOX_PANELS) {
  return page.evaluate((list) => {
    const out = [];
    for (const [name, sel] of list) {
      document.querySelectorAll(sel).forEach((el, i) => {
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        if (r.width < 4 || r.height < 4 || cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) === 0) return;
        out.push({ name: i ? `${name} #${i + 1}` : name, x: r.left, y: r.top, w: r.width, h: r.height });
      });
    }
    return out;
  }, list);
}

/** Pairs of boxes that share more than `slack` px both ways. */
export function overlaps(boxes, slack = 2) {
  const bad = [];
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i], b = boxes[j];
    const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
    const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
    if (w > slack && h > slack) bad.push({ a: a.name, b: b.name, w: Math.round(w), h: Math.round(h) });
  }
  return bad;
}

/**
 * 🪟 SANDFACE (J, 13 Dec: "stop putting panels or interfaces dead center i should be able to see the sandbox at all times"):
 * the panels that reach into the middle of the view. The middle is the centre third of its width and height.
 *   const view = await page.$eval("[data-float-focused]", (e) => e.getBoundingClientRect().toJSON());
 *   inCentre(await panelBoxes(page), view)   // [] when the middle is clear
 */
export function inCentre(boxes, view, share = 1 / 3) {
  const c = { name: "the middle", x: view.x + (view.width * (1 - share)) / 2, y: view.y + (view.height * (1 - share)) / 2, w: view.width * share, h: view.height * share };
  return boxes.flatMap((b) => overlaps([b, c]));
}

/** A readable line per overlapping pair, for a check's detail. */
export const describe = (bad) => bad.map((p) => `${p.a} × ${p.b} (${p.w}×${p.h}px)`).join("; ");

/** 🎛 STUDIO: the Studio tab's two sides and the model side's parts (Builder → Studio). */
export const STUDIO_PANELS = [
  ["model", "[data-studio-model]"],
  ["terminals", "[data-studio-terms]"],
];

/** 🏠 HOMEHUB5: what stands at the top of Home (J, 10 Dec: "overlapping here"): the board's Focus bar, the Helper strip, Close, the projects' head and their rings. */
export const HOME_PANELS = [
  ["focus bar", "[data-focus-bar]"],
  ["helper key", "[data-helper-key]"],
  ["close", "[data-home-close]"],
  ["projects head", "[data-hub-takes]"],
  ["project rings", "[data-hub-rings]"],
];

/** 🦕 MODELFLOOR: the floor's parts (Home → a mod → Models): its bar, the 3D stage, the pane of the mob in focus, the line under them. */
export const FLOOR_PANELS = [
  ["floor bar", "[data-floor-bar]"],
  ["floor stage", "[data-floor-stage]"],
  ["floor pane", "[data-floor-pane]"],
  ["floor line", "[data-floor-line]"],
];

/** 🗂 ENVSPACES: the Environments page (Builder → Environments): workspaces beside the ask, the holds list and the 3D view. */
export const ENV_PANELS = [
  ["workspaces", '[data-env-panel="workspaces"]'],
  ["ask", '[data-env-panel="ask"]'],
  ["holds", '[data-env-panel="holds"]'],
  ["view", '[data-env-panel="view"]'],
];

/** 📑 PROPERPAGES: the coordinator panel's page keys, the page, the head and the line. */
export const CPAGE_PANELS = [
  ["panel head", "[data-agents-left] [data-manager-head]"],
  ["page keys", "[data-agents-left] [data-cpage-keys]"],
  ["page", "[data-agents-left] [data-cpages] [data-cpage-page]"],
  ["message line", '[data-agents-left] [data-panel-slot="void"]'],
];

/** 🫨 FEELPACK: the construct lab's own panels (the construct chips, the sliders, the forming view, the bull's strip and loop). */
export const CONSTRUCTLAB_PANELS = [
  ["construct chips", "[data-cl-picker]"],
  ["sliders", "[data-cl-settings]"],
  ["forming view", "[data-cl-forming]"],
  ["strip", "[data-cl-strip]"],
  ["loop", "[data-cl-loop]"],
];

/**
 * CLEARPANELS: the same rule from J's side, with no list to keep: every button on screen can be pressed. Returns the
 * visible buttons whose middle is under something that is not theirs, each with what covers it. A button scrolled out of
 * its list is not on screen; one under an open dialog is meant to be.
 */
export async function blockedButtons(page) {
  return page.evaluate(() => {
    const tag = (el) => {
      for (let e = el; e && e !== document.body; e = e.parentElement) {
        const a = [...e.attributes].find((x) => x.name.startsWith("data-") && !/^data-(state|radix|slot|tip)/.test(x.name));
        if (a) return `${a.name}${a.value ? `=${a.value.slice(0, 30)}` : ""}`;
      }
      return el?.tagName.toLowerCase() ?? "nothing";
    };
    const out = [];
    for (const b of document.querySelectorAll("button, [role=button], a[href]")) {
      const r = b.getBoundingClientRect();
      if (r.width < 6 || r.height < 6 || !b.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
      if (getComputedStyle(b).pointerEvents === "none" || b.closest("[inert], [aria-hidden=true]")) continue;
      const x = r.left + r.width / 2, y = r.top + r.height / 2;
      if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) continue;
      let clipped = false;
      for (let p = b.parentElement; p && !clipped; p = p.parentElement) {
        if (getComputedStyle(p).overflow === "visible") continue;
        const c = p.getBoundingClientRect();
        clipped = x < c.left || x > c.right || y < c.top || y > c.bottom;
      }
      if (clipped) continue;
      const hit = document.elementFromPoint(x, y);
      if (hit?.closest("nextjs-portal, [data-nextjs-dev-overlay]")) continue; // the dev server's own badge
      if (!hit || b.contains(hit) || hit.contains(b) && hit.closest("button, a") === null && !hit.matches("canvas") || hit.closest("[role=dialog][aria-modal=true]")) continue;
      out.push({ button: (b.getAttribute("aria-label") || b.textContent || b.title || "").trim().slice(0, 28), in: tag(b), under: tag(hit), at: [Math.round(x), Math.round(y)] });
    }
    return out;
  });
}
