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
  | { view: "mod" | "models" | "sandbox" | "animmap" | "modfeed" | "modquestions" | "console" | "tray" | "docs" | "manager" | "markup" | "board" };

/**
 * 📈 USAGEGRAPH (J, 11 Dec 2026: "i need every page that doesnt have a designated area to be pointed out"): `door` is
 * where the page's own key lives in the Builder, besides Home and the Builder pages grid. A page with none is pointed
 * out on the grid. A route in the bar's ⋯ (registry nav) gets its door from there (`doorOf`).
 */
export type BuilderPage = { id: string; name: string; icon: string; what: string; open: PageOpen; door?: string };
export type PageGroup = { id: string; label: string; colour: string; pages: BuilderPage[] };

export const PAGE_GROUPS: PageGroup[] = [
  {
    id: "make", label: "Make sites and screens", colour: "#38d6ff", pages: [
      { id: "pages", name: "Builder pages", icon: "🔲", what: "Every page of the Builder as a grid of keys, each with where its own key lives.", open: { route: "/builder/pages" }, door: "Home → Every page, and the bar's ⋯" },
      { id: "board", name: "Builder board", icon: "🧱", what: "The open site's pages and parts: edit, drag, mark up.", open: { view: "board" }, door: "The Builder itself" },
      { id: "builds", name: "Builds", icon: "🗂", what: "Every site this browser holds, where each publishes, and the swap between them.", open: { route: "/builds" }, door: "Builds key on the bar" },
      { id: "concepts", name: "Concepts", icon: "💡", what: "Looks for a new site, side by side, before one is picked.", open: { route: "/builder/concepts" }, door: "Builds → Start row" },
      { id: "variations", name: "Variations", icon: "🎛", what: "Better versions of one site, each beside the original; the original is never touched.", open: { route: "/builder/variations" }, door: "Builds → Start row and the theme panel" },
      { id: "compare", name: "Compare", icon: "⚖", what: "Two sites at the same width, scrolling as one.", open: { route: "/builder/compare" } },
      { id: "preview", name: "Live preview", icon: "👁", what: "The site as a visitor sees it, with no Builder around it.", open: { route: "/builder/preview" } },
      { id: "audit", name: "Audit and optimize", icon: "🩺", what: "Every feature on one dated line, what each costs a deployment, and the cuts on offer.", open: { route: "/builder/audit" }, door: "Finish key → timeline, its fourth tab" },
      { id: "draw", name: "Draw", icon: "🖌", what: "Draw over what is on screen: pen, colours, shapes, text and undo; Done puts it in your prompt.", open: { route: "/draw" }, door: "Draw key in the bar's ⋯" },
      { id: "choices", name: "Choices lab", icon: "🧪", what: "Nine ways to see options and pick from them, tried on example fruits.", open: { route: "/choices-lab" } },
    ],
  },
  {
    id: "models", label: "Models and animation", colour: "#ffb454", pages: [
      { id: "models", name: "Models", icon: "📦", what: "A 3D model from every side, Blender's way, to mark up for the modeller.", open: { view: "models" }, door: "A chat's download card, and Gemini's door" },
      { id: "mob", name: "New mob", icon: "🧬", what: "Tick a new mob's kind, behaviour, look and style, then start its modelling chat.", open: { route: "/mob" } },
      { id: "loadout", name: "Loadout", icon: "🎒", what: "A create-a-class menu with the chosen item floating over a workbench.", open: { route: "/loadout" } },
      { id: "live-studio", name: "Studio", icon: "🎛", what: "Watch a modelling chat's iterations and the part it is looking at, beside your own terminals.", open: { route: "/live-studio" } },
      { id: "renders", name: "Live renders", icon: "🎬", what: "Each Blender job a modelling chat runs: its newest frame, frame n of m and minutes.", open: { route: "/renders" } },
      { id: "sound", name: "Sound studio", icon: "🔊", what: "Creature sound effects from tracks on a timeline, heard on the model, saved into the mod.", open: { route: "/sound" } },
      { id: "samples", name: "Samples", icon: "🖼", what: "One of everything a chat can make from a picture, each in its own interface, to rate.", open: { route: "/builder/samples" }, door: "The bar's ⋯ (Builder)" },
      { id: "skins", name: "Skins", icon: "🎭", what: "Open a Minecraft skin, paint it on the body or laid flat, and save the file you wear.", open: { route: "/builder/skins" }, door: "The bar's ⋯ (Builder)" },
    ],
  },
  {
    id: "lanterns", label: "Lantern Ring mod", colour: "#ffcf6a", pages: [
      { id: "mod", name: "Lantern Ring mod", icon: "🏮", what: "The mod's models as cards: play their moves, mark them, finish them.", open: { view: "mod" }, door: "Home → Lantern Ring mod" },
      { id: "sandbox", name: "Sandbox", icon: "⛰", what: "The one world with the game's rules: put a creature in, fight, tune its sliders and settings.", open: { view: "sandbox" }, door: "Home → Lantern Ring mod" },
      { id: "mobs", name: "Size chart", icon: "📏", what: "Every mob at true size beside who kills whom: drag one taller, change who wins, stand two together.", open: { route: "/mobs" } },
      { id: "animmap", name: "Animation map", icon: "🗺", what: "Every move a model has and which can follow which, with the camera on each.", open: { view: "animmap" }, door: "Home → Lantern Ring mod" },
      { id: "fplab", name: "First-person lab", icon: "🔦", what: "Hold an item in 1st and 3rd person and play its animations: the Dark Lantern's charge first.", open: { route: "/fplab" }, door: "Lantern Ring mod → first-person key" },
      { id: "testbox", name: "Test box", icon: "🧪", what: "Watch a game test: resize, full screen, freeze, step tick by tick, mark up.", open: { route: "/testbox" } },
      { id: "modfeed", name: "Mod feed", icon: "📡", what: "Rounds and questions about the mod, with pictures, to pick and answer.", open: { view: "modfeed" }, door: "Home → Lantern Ring mod" },
      { id: "modquestions", name: "Mod questions", icon: "❓", what: "Questions the chats have for you about the mod.", open: { view: "modquestions" }, door: "Home → Lantern Ring mod" },
    ],
  },
  {
    id: "learning", label: "3D Learning studio", colour: "#38e8b0", pages: [
      { id: "learning", name: "Learning Studio", icon: "🎓", what: "Launch interactive 3D learning models and explore, star, and conceptualize the next learning models for the Builder.", open: { route: "/learn" }, door: "The bar's ⋯" },
      { id: "anatomy", name: "Human Anatomy 3D", icon: "❤️", what: "Adult 3D body with clickable glowing blood vessel and nervous system lines, plain-English explanations, and floating research sources.", open: { route: "/anatomy" }, door: "The bar's ⋯" },
      { id: "ocmap", name: "Orange County 3D Map", icon: "⛰", what: "Interactive 3D Orange County terrain, elevations, live and storm weather/rain zones, and population by all 34 cities or 86 ZIP codes.", open: { route: "/oc-map" }, door: "The bar's ⋯" },
    ],
  },
  {
    id: "research", label: "Research and writing", colour: "#b28cff", pages: [
      { id: "research", name: "Library", icon: "📚", what: "Live reports and timelines the research chats compile as they think.", open: { route: "/research" }, door: "Home → My projects" },
      { id: "docs", name: "Documents", icon: "📄", what: "Your document editor: every document you opened, its font and its colours.", open: { view: "docs" }, door: "Home → My projects" },
      { id: "folio", name: "Folio", icon: "📓", what: "One small paper file, read as a page, as slides, or as a 3D object.", open: { route: "/folio" } },
      { id: "helix", name: "Helix", icon: "🧬", what: "A research report's sources as rungs on a turning 3D helix.", open: { route: "/helix" } },
      { id: "showcase", name: "Showcase", icon: "🖼", what: "Every component in one page: buttons, menus, sound board, effects, lists.", open: { route: "/showcase" } },
    ],
  },
  {
    id: "chats", label: "Chats and checking", colour: "#7dff8a", pages: [
      { id: "manager", name: "Coordinator panel", icon: "🧭", what: "Every chat at work, its questions, rounds and merges.", open: { view: "manager" }, door: "The C-Panel left of the board" },
      { id: "markup", name: "Mark up", icon: "✏", what: "Draw on any part of the Builder and send it to a chat.", open: { view: "markup" }, door: "Mark up key in the C-Panel's head" },
      { id: "usage", name: "Usage", icon: "⏱", what: "Every chat on one graph: tokens over time, tokens a minute, model and effort, and each turn's steps in order.", open: { route: "/builder/usage" }, door: "Usage key in the C-Panel's head" },
      { id: "panelmock", name: "Coordinator panel mock", icon: "🧩", what: "A still copy of the coordinator panel to mark up safely.", open: { route: "/showcase/agents-panel" } },
    ],
  },
  {
    id: "helpers", label: "Helpers and account", colour: "#ff5fd2", pages: [
      { id: "console", name: "Console helper", icon: "🖥", what: "The console beside your chats: its look and buttons.", open: { view: "console" }, door: "Home → My projects" },
      { id: "tray", name: "Helper tray icon", icon: "🔔", what: "The tray icon on your PC and what it shows.", open: { view: "tray" }, door: "Home → My projects" },
      { id: "account", name: "Account", icon: "👤", what: "Sign in with a key to keep boards, textures and the shelf in any browser.", open: { route: "/account" }, door: "Account key on the bar" },
    ],
  },
];

/** Addresses that are the same page as one listed (aliases) or are Home itself: never shown under "Other pages". */
const SAME_AS_LISTED = new Set(["/", "/home", "/builder", "/studio", "/studio/design", "/models", "/studio/models", "/builder/preview/*"]);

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

/** Where a page's own key lives: its `door`, else the bar's ⋯ when a route is in the registry's nav; null when none. */
export function doorOf(p: BuilderPage, navHrefs: ReadonlySet<string>): string | null {
  if (p.door) return p.door;
  if ("route" in p.open && navHrefs.has(p.open.route)) return "The bar's ⋯";
  return null;
}
