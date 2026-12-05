/**
 * 📄 BUILDER PAPER (J, 5 Dec: "a research paper for my builder"): a report about the Builder itself, written from this
 * repository's own docs. Every source is a file in the repo (linked on GitHub); every claim names the file it came from.
 * Import-free, so node runs it as is. Open it at /research/builder-paper.
 */
const T0 = Date.UTC(2026, 11, 5, 3, 0, 0);
const at = (s: number) => T0 + s * 1000;
const REPO = "https://github.com/sparkygogo77-spec/polio/blob/main/";
const f = (id: string, path: string, title: string, gist: string) => ({ id, title, url: REPO + path, publisher: "polio repository", publisherKind: "own docs", gist });

const SOURCES = [
  f("readme", "README.md", "README: the Builder", "What the Builder is: parts, a board, a page frame, a blueprint."),
  f("agents", "AGENTS.md", "AGENTS.md: how to extend the template", "The contract for feature modules and the Builder's panels."),
  f("arch", "docs/ARCHITECTURE.md", "Architecture", "Folder map and data flow of the shell and the Builder."),
  f("design", "docs/DESIGN.md", "DESIGN.md: the menu's design language", "Palette, rules and how the owner works."),
  f("motion", "docs/MOTION.md", "Motion assets", "Keyframes in, smooth motion out: the numbers behind motion parts."),
  f("resp", "docs/RESPONSIVE.md", "Tablet and phone layouts", "One plan, one renderer for 834 and 390 pixel widths."),
  f("export", "docs/HANDOVER-EXPORT.md", "Handover: the HTML and CSS export", "How a board becomes files, and where Publish goes."),
  f("loop", "docs/PRODUCTION-LOOP.md", "The production loop", "Every call from a drawn line to a finished element, with costs."),
  f("deploy", "docs/DEPLOY-CHECK.md", "The deploy check", "What the live site was serving the last time anyone asked."),
  f("vercel", "vercel.json", "vercel.json", "Which branches are allowed to deploy."),
  f("prompts", "docs/PROMPTS.md", "Prompt recipes", "How to turn the template into a specific site."),
];

export const SAMPLE_BUILDER = {
  version: 1, kind: "report", id: "builder-paper",
  title: "The Builder: lay out a site, then say what it is",
  subject: "The Builder",
  question: "What is the Builder, how is it put together, and what has to be true for it to work as a cloud tool people can publish from?",
  status: "done", startedAt: at(0), updatedAt: at(330), by: { code: "PAPER", emoji: "📄" },
  sources: SOURCES, events: [], eras: [],
  matrix: { scale: "time", group: "era", depth: 3, axis: "down" },
  premises: [{ id: "p1", text: "A person can describe a site by placing parts first and writing words second." }],
  thinking: [
    { at: at(0), kind: "plan", text: "Four questions: what it is, how it is built, how a board becomes a live site, and how you know the cloud copy is the current one.", learn: "A paper about a tool answers what, how, where it runs, and how you would know it broke." },
    { at: at(20), kind: "read", text: "The README says the Builder is one workspace: a library of plain-named parts, a board with a page frame, and a blueprint at the end.", fills: "what", sources: ["readme"] },
    { at: at(38), kind: "doubt", text: "The README counts 218 parts, AGENTS.md says 231 in 12 categories. Both are written by hand and one is stale.", fills: "what", sources: ["readme", "agents"], learn: "When two documents give different counts, report both and say which is likely newer." },
    { at: at(56), kind: "wrote", text: "Wrote part one: position is reading order, width is width, an arrow is a relationship; nothing is reflowed to fit.", fills: "what" },
    { at: at(80), kind: "read", text: "A feature module is one plain object: routes, nav, commands, shortcuts, right-click items, settings. The shell picks it up.", fills: "how", sources: ["agents", "arch"] },
    { at: at(102), kind: "found", text: "The parts are real components that take props only, so a generated site can ship the same folder the board draws from.", fills: "how", sources: ["agents"], learn: "Keeping the editor and the output on one set of components is what stops them drifting apart." },
    { at: at(124), kind: "wrote", text: "Wrote part two: the shell, the modules and the parts.", fills: "how" },
    { at: at(150), kind: "read", text: "Tablet and phone widths come from one plan and one renderer; the exported pages carry the same rules as CSS media queries.", fills: "layout", sources: ["resp", "export"] },
    { at: at(172), kind: "read", text: "Motion parts draw a small moving picture on the board and run for real on the live site; motion assets are keyframes interpolated by a model.", fills: "layout", sources: ["motion", "readme"] },
    { at: at(194), kind: "wrote", text: "Wrote part three: one page, three widths, motion that only runs where it should.", fills: "layout" },
    { at: at(220), kind: "read", text: "A drawn part is traced to an SVG, and Claude is called once to read what the drawing is; one to three picture-model calls per element.", fills: "cloud", sources: ["loop"] },
    { at: at(244), kind: "found", text: "The last recorded deploy check could not name the commit being served and could not open the Builder in a browser.", fills: "cloud", sources: ["deploy"], learn: "A page that answers 200 can still be the wrong, or an old, build. The check asks which commit it is." },
    { at: at(262), kind: "read", text: "Only the listed branches deploy: the rest are switched off in vercel.json.", fills: "cloud", sources: ["vercel"] },
    { at: at(284), kind: "wrote", text: "Wrote part four: cost, freshness and who is allowed to deploy.", fills: "cloud" },
    { at: at(306), kind: "check", text: "Checked every claim cites a file in the repository and every file link is to a real path.", learn: "A paper about your own tool can be checked against the tool; do it." },
    { at: at(330), kind: "wrote", text: "Wrote the summary, the consensus and the thesis.", fills: "closing" },
  ],
  sections: [
    { id: "what", heading: "1. What the Builder is", status: "done",
      body: "The Builder is one workspace where you lay out what a site should be before writing the prompt that says what it is. A library of plain-named parts sits beside a board with a page frame at desktop, tablet or phone width. Parts land inside the frame at real size and draw what they will be. Where you put something is part of the specification: vertical position is reading order, a shared band is a row, width in the frame is width on the site, a drawn region is a region and an arrow is a relationship. Nothing is reflowed to fit. When the board is done it compiles into a blueprint that any agent can act on, or that is handed to Claude from the page. The docs disagree on the size of the library: 218 parts in the README, 231 in twelve categories in AGENTS.md.",
      claims: [
        { id: "c1", text: "The Builder is one workspace with a parts library, a board with a page frame, and a compiled blueprint.", sources: ["readme", "agents"] },
        { id: "c2", text: "Position, width, regions and arrows are all part of the specification; nothing is reflowed.", sources: ["readme"] },
        { id: "c3", text: "The library size is given as 218 in one document and 231 in another.", sources: ["readme", "agents"] },
      ] },
    { id: "how", heading: "2. How it is put together", status: "done",
      body: "The template is a shell plus feature modules. The shell handles navigation, right-click menus, a command palette, shortcuts, sound, settings, themes and toasts that never repeat themselves. A feature is a plain object that declares its routes, commands, shortcuts and settings, and the shell registers them. The Builder is the largest module. Its parts are real components that take props only, with no store or shell imports, so a generated site can ship the very folder the board draws from. The editor and the output share one set of parts, which is why a search box on the board is the same search box on the site.",
      claims: [
        { id: "c4", text: "A feature module declares routes, nav, commands, shortcuts, context menus and settings; the shell registers them.", sources: ["agents", "arch"] },
        { id: "c5", text: "Parts take props only, so a generated site ships the same folder the board uses.", sources: ["agents"] },
      ] },
    { id: "layout", heading: "3. One page, three widths, and motion", status: "done",
      body: "Tablet (834 px) and phone (390 px) layouts come from one plan and one renderer: the Builder's own view, Preview, the companion window and the published site all use it. The exported pages carry the same rules as CSS media queries. Motion works in two ways. Parts that are behaviours, such as parallax or a custom cursor, draw a small moving picture on the board and run for real on the live site. Motion assets are made from about five keyframes at 30 frames a second over 1.5 seconds, with a model filling in the frames between.",
      claims: [
        { id: "c6", text: "One plan and one renderer lay out tablet and phone widths everywhere.", sources: ["resp"] },
        { id: "c7", text: "Exported pages carry the layout as CSS media queries.", sources: ["resp", "export"] },
        { id: "c8", text: "Motion parts preview on the board and run for real on the live site.", sources: ["readme"] },
        { id: "c9", text: "A motion asset defaults to five keyframes, 1.5 seconds and 30 fps.", sources: ["motion"] },
      ] },
    { id: "cloud", heading: "4. In the cloud: cost, freshness, permission", status: "done",
      body: "Three things decide whether the cloud copy can be trusted. First, cost: a drawn part is traced to an SVG and Claude is called once to read what it is, with one to three picture-model calls per element. Second, freshness: the deploy check records what the live site served, and its last entry could not name the commit it was serving, so nobody could say how old the build was. A page that answers 200 can still be a stale one. Third, permission: only the branches listed in vercel.json are allowed to deploy; everything else is switched off.",
      claims: [
        { id: "c10", text: "A drawn element costs one Claude call and one to three Replicate calls.", sources: ["loop"] },
        { id: "c11", text: "The deploy check's last record could not say which commit was being served.", sources: ["deploy"] },
        { id: "c12", text: "Only listed branches deploy to the live site.", sources: ["vercel"] },
      ] },
  ],
  closing: {
    summary: "The Builder turns a layout into a specification: place plain-named parts on a board at a real width, and the position, size and arrows are the brief. It shares one set of components between the editor and the published site, lays out three widths from one plan, and costs a handful of model calls per drawn element.",
    consensus: "The repository's documents agree on what the Builder is and how it is built. They disagree on the number of parts (218 or 231), and the deploy record is old enough that it cannot confirm what is live today.",
    thesis: "The Builder works as a cloud tool because the board and the site are made of the same parts; what keeps it trustworthy is the check that says which commit is live, which was the one thing the last record could not answer.",
  },
  glossary: [
    { id: "part", term: "Part", aliases: [], def: "A plain-named piece of a web page, such as a search box or a rotating headline, that is a real component.", field: "Builder", see: [], sources: ["readme"] },
    { id: "blueprint", term: "Blueprint", aliases: ["brief"], def: "The whole board written as a self-describing brief, in markdown or JSON, that an agent can build from.", field: "Builder", see: [], sources: ["agents"] },
  ],
  models: [],
  next: [
    { question: "Which count of parts is right, 218 or 231?", why: "The docs disagree; count the catalog and fix the stale one." },
    { question: "Does the live site now report its commit?", why: "The deploy check's last record said it did not." },
  ],
};
