/**
 * 🏠 HOMEHUB (J, 10 Dec 2026, on /builder: "I need to be able to see every single page that the builder has and what
 * it is for within some category in home ... sandbox can arguably be outside of home because it is not meant for those
 * models but they are the only ones so i wouldnt mind"; "EVERY SINGLE PAGE THAT WE HAVE INCLUDING THE SANDBOX IS TO BE
 * A MOD IN THE HOME ring of projects or within the lanterns ringmod").
 *
 * Every page of the Builder, sorted into categories, each with what it is for and how it opens. The sandbox and the
 * animation map sit inside the Lantern Ring mod (they were made for its models). A route registered later that is not
 * listed here still shows, under "Other pages" (`otherRoutes`), so Home never misses a page.
 *
 * Plain data (no React, no store) so a Node test reads it.
 */

/** How a page opens: a route address, or one of the Builder's own views (resolved in `AllPages.tsx`). */
export type PageOpen =
  | { route: string }
  | { view: "mod" | "sandbox" | "animmap" | "modfeed" | "modquestions" | "console" | "tray" | "manager" | "markup" | "graphs" | "usage" | "board" };

export type BuilderPage = { id: string; name: string; icon: string; what: string; open: PageOpen };
export type PageGroup = { id: string; label: string; colour: string; pages: BuilderPage[] };

export const PAGE_GROUPS: PageGroup[] = [
  {
    id: "make", label: "Make sites and screens", colour: "#38d6ff", pages: [
      { id: "board", name: "Builder board", icon: "🧱", what: "The open site's pages and parts: edit, drag, mark up.", open: { view: "board" } },
      { id: "builds", name: "Builds", icon: "🗂", what: "Every site this browser holds, where each publishes, and the swap between them.", open: { route: "/builds" } },
      { id: "concepts", name: "Concepts", icon: "💡", what: "Looks for a new site, side by side, before one is picked.", open: { route: "/builder/concepts" } },
      { id: "variations", name: "Variations", icon: "🎛", what: "Better versions of one site, each beside the original; the original is never touched.", open: { route: "/builder/variations" } },
      { id: "compare", name: "Compare", icon: "⚖", what: "Two sites at the same width, scrolling as one.", open: { route: "/builder/compare" } },
      { id: "preview", name: "Live preview", icon: "👁", what: "The site as a visitor sees it, with no Builder around it.", open: { route: "/builder/preview" } },
      { id: "audit", name: "Audit and optimize", icon: "🩺", what: "Every feature on one dated line, what each costs a deployment, and the cuts on offer.", open: { route: "/builder/audit" } },
      { id: "draw", name: "Draw", icon: "🖌", what: "Draw over what is on screen: pen, colours, shapes, text and undo; Done puts it in your prompt.", open: { route: "/draw" } },
      { id: "choices", name: "Choices lab", icon: "🧪", what: "Nine ways to see options and pick from them, tried on example fruits.", open: { route: "/choices-lab" } },
    ],
  },
  {
    id: "models", label: "Models and animation", colour: "#ffb454", pages: [
      { id: "models", name: "Models", icon: "📦", what: "A 3D model from every side, Blender's way, to mark up for the modeller.", open: { route: "/models" } },
      { id: "mob", name: "New mob", icon: "🧬", what: "Tick a new mob's kind, behaviour, look and style, then start its modelling chat.", open: { route: "/mob" } },
      { id: "loadout", name: "Loadout", icon: "🎒", what: "A create-a-class menu with the chosen item floating over a workbench.", open: { route: "/loadout" } },
      { id: "live-studio", name: "Studio", icon: "🎛", what: "Watch a modelling chat's iterations and the part it is looking at, beside your own terminals.", open: { route: "/live-studio" } },
      { id: "renders", name: "Live renders", icon: "🎬", what: "Each Blender job a modelling chat runs: its newest frame, frame n of m and minutes.", open: { route: "/renders" } },
      { id: "sound", name: "Sound studio", icon: "🔊", what: "Creature sound effects from tracks on a timeline, heard on the model, saved into the mod.", open: { route: "/sound" } },
    ],
  },
  {
    id: "lanterns", label: "Lantern Ring mod", colour: "#ffcf6a", pages: [
      { id: "mod", name: "Lantern Ring mod", icon: "🏮", what: "The mod's models as cards: play their moves, mark them, finish them.", open: { view: "mod" } },
      { id: "sandbox", name: "Sandbox", icon: "⛰", what: "The one world with the game's rules: put a creature in, fight, tune its sliders and settings.", open: { view: "sandbox" } },
      { id: "animmap", name: "Animation map", icon: "🗺", what: "Every move a model has and which can follow which, with the camera on each.", open: { view: "animmap" } },
      { id: "fplab", name: "First-person lab", icon: "🔦", what: "Hold an item in 1st and 3rd person and play its animations: the Dark Lantern's charge first.", open: { route: "/fplab" } },
      { id: "testbox", name: "Test box", icon: "🧪", what: "Watch a game test: resize, full screen, freeze, step tick by tick, mark up.", open: { route: "/testbox" } },
      { id: "modfeed", name: "Mod feed", icon: "📡", what: "Rounds and questions about the mod, with pictures, to pick and answer.", open: { view: "modfeed" } },
      { id: "modquestions", name: "Mod questions", icon: "❓", what: "Questions the chats have for you about the mod.", open: { view: "modquestions" } },
    ],
  },
  {
    id: "research", label: "Research and writing", colour: "#b28cff", pages: [
      { id: "research", name: "Library", icon: "📚", what: "Live reports and timelines the research chats compile as they think.", open: { route: "/research" } },
      { id: "folio", name: "Folio", icon: "📓", what: "One small paper file, read as a page, as slides, or as a 3D object.", open: { route: "/folio" } },
      { id: "helix", name: "Helix", icon: "🧬", what: "A research report's sources as rungs on a turning 3D helix.", open: { route: "/helix" } },
      { id: "showcase", name: "Showcase", icon: "🖼", what: "Every component in one page: buttons, menus, sound board, effects, lists.", open: { route: "/showcase" } },
    ],
  },
  {
    id: "chats", label: "Chats and checking", colour: "#7dff8a", pages: [
      { id: "manager", name: "Coordinator panel", icon: "🧭", what: "Every chat at work, its questions, rounds and merges.", open: { view: "manager" } },
      { id: "markup", name: "Mark up", icon: "✏", what: "Draw on any part of the Builder and send it to a chat.", open: { view: "markup" } },
      { id: "graphs", name: "Graphs", icon: "📈", what: "Each coordinator's chat lengths as a 3D trendline, its chats' tokens as bars.", open: { view: "graphs" } },
      { id: "usage", name: "Usage", icon: "⏱", what: "One card per chat: tokens, turns, time worked, memory and what it did last.", open: { view: "usage" } },
      { id: "panelmock", name: "Coordinator panel mock", icon: "🧩", what: "A still copy of the coordinator panel to mark up safely.", open: { route: "/showcase/agents-panel" } },
    ],
  },
  {
    id: "helpers", label: "Helpers and account", colour: "#ff5fd2", pages: [
      { id: "console", name: "Console helper", icon: "🖥", what: "The console beside your chats: its look and buttons.", open: { view: "console" } },
      { id: "tray", name: "Helper tray icon", icon: "🔔", what: "The tray icon on your PC and what it shows.", open: { view: "tray" } },
      { id: "account", name: "Account", icon: "👤", what: "Sign in with a key to keep boards, textures and the shelf in any browser.", open: { route: "/account" } },
    ],
  },
];

/** Addresses that are the same page as one listed (aliases) or are Home itself: never shown under "Other pages". */
const SAME_AS_LISTED = new Set(["/", "/home", "/builder", "/studio", "/studio/design", "/studio/models", "/builder/preview/*"]);

/** Every route address listed above. */
export const LISTED_ROUTES: ReadonlySet<string> = new Set(PAGE_GROUPS.flatMap((g) => g.pages.flatMap((p) => ("route" in p.open ? [p.open.route] : []))));

/**
 * The registry's routes that Home does not list yet: plain addresses (no `:id` and no `*`, which need something
 * picked first), not aliases. They show under "Other pages" by their own title.
 */
export function otherRoutes(routes: readonly { path: string; title?: string }[]): { path: string; title: string }[] {
  const seen = new Set<string>();
  const out: { path: string; title: string }[] = [];
  for (const r of routes) {
    if (r.path.includes(":") || r.path.includes("*") || SAME_AS_LISTED.has(r.path) || LISTED_ROUTES.has(r.path) || seen.has(r.path)) continue;
    seen.add(r.path);
    out.push({ path: r.path, title: r.title || r.path });
  }
  return out;
}
