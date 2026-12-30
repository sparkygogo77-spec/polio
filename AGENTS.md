# AGENTS.md — how to extend this template

This repository is a **UI foundation**, not a finished product. It is designed
so that a prompt-driven agent (Claude Code, Cursor, Codex, a custom script) can
turn it into almost any kind of website by adding *feature modules* on top of
a shell that already handles navigation, right-click menus, a command palette,
keyboard shortcuts, tactile feedback, audio cues, settings, theming, and
toasts that never repeat themselves.

Everything below is the contract. Follow it and the shell picks up your work
automatically. Break it and the site still runs, but it stops feeling good.

---

## 1. Mental model

```
site.config.ts            ← one declarative spec: name, copy, theme, nav style, demos
src/core/                 ← the shell. You rarely edit this.
src/features/studio/      ← the visual builder (see §2b)
src/features/<id>/        ← one folder per feature. This is where you build.
src/features/index.ts     ← the module list (npm run new:feature edits it)
```

The template is **not terminal-specific**. Dense, keyboard-first UI is one
category in the feature catalog, not the house style — the same foundation is
meant to carry a portfolio, a shop, a documentation site or a toy.

A **feature module** is a plain object (`defineFeature({...})`) declaring:

| Field           | What the shell does with it                                     |
|-----------------|-----------------------------------------------------------------|
| `routes`        | Rendered via the catch-all route. Supports `/a/:id` and `/a/*`. |
| `nav`           | Top tabs and sidebar entries (grouped, ordered, badged).        |
| `commands`      | Show up in ⌘K with fuzzy search.                                |
| `shortcuts`     | Global hotkeys, including two-key chords (`"g p"`).             |
| `contextMenus`  | Items for a right-click *scope* (see §4).                       |
| `settingGroups` / `settings` | Appear in the settings drawer, persisted, searchable. |
| `onMount`       | Start streams/timers on the client. Return a cleanup.           |
| `demo: true`    | Module only loads if listed in `site.demoModules`.              |

The full type is in `src/core/types.ts`. Read it once.

---

## 2. Adding a feature (the happy path)

```bash
npm run new:feature orders --name "Orders" --icon ListOrdered
npm run dev
```

Then fill in `src/features/orders/index.ts`. The complete, realistic example is
`src/features/studio/` — the Builder itself (routes, commands, shortcuts, context
menus, module settings). A component reference is `src/features/showcase/`,
hidden from nav but routable at `/showcase`.

Checklist before you say a feature is done:

- [ ] `npm run typecheck` and `npm run build` pass.
- [ ] Every interactive element is a `Button`, `Switch`, `Segmented`, etc. from `@/core/ui`, so it has sound + press feedback for free.
- [ ] Anything a user might right-click carries `{...ctxProps(scope, id, data)}` and the module contributes items for that scope.
- [ ] Every event you emit goes through `ctx.publish({ key, ... })` **with a stable key** (§3).
- [ ] Any list that can exceed ~100 rows uses `VirtualList`.
- [ ] New options are `settings` on the manifest; most of them `advanced: true`.
- [ ] Useful actions are also `commands` (so ⌘K finds them) and, if frequent, `shortcuts`.
- [ ] A feature with a new control a person can find on screen adds one line to `src/features/whatsnew/registry.ts` (`id`, `find`, short `text`, `since`: the PR). The Builder points it out once after the update, and ⌘K "What's new" replays them all.
- [ ] Sensitive numbers are wrapped in `<Blur>`; identifiers get the `streamer-hidden` class.
- [ ] Nothing imports a store directly from a page when `useActions()` can do it.

---

## 2b. The Builder (`/builder`) — Quick Reference

The Builder lives in `src/features/studio/`, `src/features/agents/`, `src/features/models/`, `src/features/hub/`, and `src/features/previews/`.
- **Full historical Builder changelog & feature notes (3,500 lines):** archived in `docs/BUILDER-HISTORY.md` (read only when debugging an older feature).
- **Start here, not in the big parent folder.** This checkout is the whole Builder. Reach into another project only when the task names it: `../New folder/agents/project-repos.json` (or `../agents/project-repos.json`) says which folder holds each project's source, `../New folder/agents/model-folders.json` (or `../agents/model-folders.json`) which folders hold its models. Open that one folder; never scan `../New folder` or old `work-*` checkouts.
- **Team rules (v4.1; the full text is `../New folder/handovers/COORDINATOR-PLAYBOOK.md`):**
  1. Talk to J in the symbol checklist: `✓` done, `→` running or next, `?` needs J; one subject a line, plain words, no file names, hashes or lane codes. Show screenshots for visual changes.
  2. Who does what: **Neon** leads and may edit code; **Opus 5.6 Low** codes, reviews and polishes 3D; **Opus 5.6 Medium** plans multi-file work and reviews deep diffs; **Fable 5.2 Medium** does periodic architecture and risk checks; **Astra** reviews, fixes and tests code, never 3D modelling; **Helium** scouts and drafts geometry, never alone on a hero model.
  3. 3D box budgets: pistols 1,000–1,350; SMGs 1,350–1,650; rifles and shotguns 1,600–2,000; snipers 1,900–2,400; rings and props 320–650; large props and vehicles 8k–25k+; maps and bosses 40k–160k+. Guns carry all 7 clips (`idle`, `fire`, `fire_last`, `reload`, `reload_empty`, `inspect`, `sprint`), a `NearestFilter` pixel atlas, no smooth meshes. Gate: `node ../agents/round-check.mjs --file <glb> --expect-clips`.
  4. 3D rounds are staged live in `../handovers/lanes.json` with `"view": "model"`, never as still pictures.
  5. Playable work goes into the Builder's existing sandbox, never a separate test plane or server. Optional simulators live in `src/systems/<id>/` and load on demand.
  6. Look up `../knowledge/INDEX.md` before changing maps, 3D models, game or physics, website or design, or controls.
  7. In a `work-*` checkout set `POLIO_TURBO_ROOT` to the parent folder before `npm run build`, and never run `npm ci`.

## 3. Toasts: never repeat yourself

`ctx.publish(input)` is the only way to tell the user something happened. The
rule that makes it feel right:

> **Same `key` → same card.** A second publish with the same key while its
> toast is still up updates that card in place (body replaced, `×N` count,
> `diff.from` kept from the *original*). Identical content is suppressed
> entirely. If a value reverts to where it started while the card is up, the
> card goes with it.

**Nothing is kept.** There was a notification centre here — a bell, an unread
count, a panel of everything ever published — and it was removed on the
owner's word: buggy, and nobody read it. So a publish with no `toast` says
nothing at all. If the user should know, say `toast: true`; if they should be
able to go somewhere, give it an `href` and the card's title becomes the
link.

Key conventions:

| Event                              | Key                               |
|------------------------------------|-----------------------------------|
| A setting changed                  | `setting:<setting id>` (automatic)|
| An entity's field changed          | `<module>:<field>:<entity id>`    |
| An action on an entity             | `<module>:<verb>:<entity id>`     |
| A module-wide status               | `<module>:<status>`               |

Use `diff: { from, to, format }` for value changes so the card reads
"Slippage 1% → 3%". Use `coalesceMs: Infinity` for settings-like state. Set
`sound: false` when the caller already played a cue.

Per-source rate limiting (30/s) protects the corner from runaway streams, and
costs its slot whether or not the publish asked for a card.

---

## 4. Right-click scopes

```tsx
<div {...ctxProps("token", token.address, token)}>…</div>
```

```ts
contextMenus: [{
  scope: "token",
  items: (target, ctx) => {
    const t = target.data as Token;
    return [
      { type: "label", label: t.ticker },
      { id: "buy", label: "Quick buy", icon: Zap, children: [...] },
      { id: "copy", label: "Copy CA", icon: Copy, shortcut: "mod+c", onSelect: () => void ctx.copy(t.address) },
      { type: "separator" },
      { id: "hide", label: "Hide", danger: true, onSelect: ... },
    ];
  },
}]
```

- Nested scopes stack: right-clicking a row inside a column shows row items,
  then column items, then the core page items. Don't repeat page-level items.
- `checked` renders a checkbox item; `children` renders a submenu; `hint`
  is a dim trailing note; `danger` colours red and plays the deny cue.
- Text inputs keep the native menu unless they sit inside a scope.

---

## 5. Feedback and sound

- `Button` plays `tap` on pointer-down and vibrates where supported. Override
  with `sound="confirm"`, `sound={false}`. `optimistic` + `doneLabel` shows a
  done state instantly.
- `play(cue)` from `@/core/audio` for anything else. Cue names are in
  `CueName` (core/types.ts). Categories (ui / feedback / alerts / feed) map to
  the Audio settings so users can mute just the feed.
- `useFlashOnChange(value)` returns a ref; the element flashes green/red by
  direction. `NumberTicker` does this plus tweening.
- Respect `effects.motion`: use the `tactile` utility and the `animate-*`
  classes; they collapse to zero duration when motion is off.

---

## 6. Settings

Declare, don't build UI:

```ts
settings: [
  { id: "orders.confirm", group: "orders", label: "Confirm before sending", type: "toggle", default: true },
  { id: "orders.defaultSlippage", group: "orders", label: "Default slippage", type: "slider", default: 1, min: 0.1, max: 50, step: 0.1, format: (v) => `${v}%`, advanced: true },
]
```

Read with `useSetting<T>(id)` in components or `ctx.getSetting(id)` in
callbacks. Changing a setting automatically plays a cue and publishes a
coalesced feed line ("Default slippage 1% → 2.5%").

**Put most options under `advanced: true`.** The default drawer should look
calm. "Every option possible" and "options hidden away" both hold because
the drawer is searchable and has an Advanced switch.

---

## 7. Theming

Tokens live in `src/app/globals.css` as CSS variables and are exposed to
Tailwind as `bg-panel`, `text-fg-muted`, `border-border`, `text-up`,
`text-down`, `bg-accent-soft`, etc. The accent is a single hue
(`--accent-h`) so one setting recolours everything. Never hard-code colours
in components; use the tokens so light mode, contrast and accent changes
keep working.

Radius is a token too (`--radius`). There is no density mode: compact
against comfortable moved the body's font size by one pixel and nothing
else, so it was removed rather than kept as a control that does nothing.

**The four sizes the Builder is written in are tokens** (`--text-fine`
0.5625rem, `--text-small` 0.625rem, `--text-plain` 0.6875rem,
`--text-large` 0.75rem — 9, 10, 11 and 12px at the default scale), used as
`text-fine`, `text-small`, `text-plain`, `text-large`. **In rem, so Font
scale reaches them**: `html` takes `font-size: calc(100% * var(--font-scale))`,
so a px size is one that setting cannot touch, and the Builder's own chrome
was 578 of them. Each fraction is exact in binary, so at scale 1 they are
exactly the pixel counts they replaced; at the ends of the slider they run
7.65 to 11.25px (85%) and 11.25 to 15px (125%). They were 578
arbitrary values across 66 files, which is not a scale, it is one decision
taken 578 times. Use a name; do not write `text-[10px]` in a component.
Two things go with them:

- **A new named size must be declared in `src/core/lib/cn.ts` as well.**
  `tailwind-merge` knows Tailwind's own scale and nothing else, so it reads
  an unknown `text-*` name as a text COLOUR and drops the size as a
  duplicate wherever a component sets both in one `cn` call. The text then
  inherits 13px silently. `tests/type-scale.mjs` holds it, in both merge
  orders, and measures the four on screen.
- **`src/features/studio/parts/` keeps its arbitrary values on purpose.**
  A part is what the exported site is made of, and the export writes its own
  stylesheet from the document's tokens rather than shipping this one, so a
  name that stylesheet has never heard of is a size that goes missing in
  somebody's built site.

---

## 8. Routing

Pages are client components rendered through `app/(builder)/[...slug]/page.tsx`. The
registry matches `path` patterns in order: static first, then `:param`, then
`/*`. You do not create files under `src/app/` for new pages. If you need a
server component or an API route, add it under `src/app/api/` as normal
Next.js code and call it from your module.

The one exception is the published site: `/site` and `/site/*` have their own
root layout (`src/app/(site)/`) and render `PublishedPage` directly, so a
visitor never loads the registry, the shell or the Builder. Anything the
published page needs from the shell goes in `(site)/SiteShell.tsx`;
`tests/site-script.mjs` holds the line.

---

## 9. Removing the demos

Set `demoModules: []` in `site.config.ts` and `showcase` will no longer load.
The Builder is not a demo; it always loads. Delete the showcase folder and
remove it from `src/features/index.ts` when you're sure.

---

## 10. Things not to do

- Don't add a toast for every event. Toast only what needs eyes now.
- Don't publish without a key from a loop or a stream.
- Don't render more than ~100 DOM rows without `VirtualList`.
- Don't add a global provider for feature state; a zustand store inside the
  module folder is the pattern (see `studio/board/store.ts`).
- Don't put feature logic in `site.config.ts` or `src/core/`.
- Don't hard-code shortcut labels in UI; pass `shortcut="mod+k"` and `Kbd`
  formats it per platform.

---

## 11. Keys, and the top bar

- **A module can put a control in the top bar.** `topBarItems: [{ id, order,
  component }]` on a feature module. The bar renders
  whatever is registered and imports no feature; anything that has to live up
  there arrives this way. `keys` contributes the key, `studio` the GitHub mark.
  An item that acts on the open site names its pages, `routes: ["/builder",
  "/builder/*"]`, and the bar leaves it off everywhere else: on Builds the
  bar never shows the last site's Publish or live link. No `routes`, every
  page.
- **Keys are read on the server and never prefixed for the browser.**
  `ANTHROPIC_API_KEY`, `REPLICATE_API_TOKEN`, `GITHUB_TOKEN`, `VERCEL_TOKEN`,
  the four `X_*`, `VERCEL_DEPLOY_HOOK`: read in route handlers, never
  returned. `/api/keys/status` answers only which names are set, plus the
  repository name, which is not a secret. Anything added there must pass the
  same test: a name and a yes or no.
- **A key the person is billed or credited for is held in their browser.**
  Claude, Replicate, GitHub and Vercel, each riding to its own route as its
  own header (`x-anthropic-key`, `x-replicate-key`, `x-github-token`,
  `x-vercel-token`) and never to any other, because a route with no use for a
  key should never be handed one. The environment variable of the same name
  stays as a silent fallback: every route picks through `keyFor`
  (`src/app/api/keyFor.ts`), the browser's key first, the server's when the
  browser offers none. This file used to say a GitHub token in a
  browser would do nothing; that was wrong, and Publish now pushes with the
  person's own. Adding a
  service to `SERVICES` means adding a header a route reads (with its
  variable in `KEY_ENV`, `keyFor.ts`) and an arm to
  `/api/keys/test`, which asks each service the smallest question it answers
  — one answer per service, never one standing in for another.
- **Nothing writes a key down in the clear. Ever, under any name.** One
  entry, `builder.keys`, always a sealed box: under this browser's own
  non-extractable key when there is no PIN (`keyring.ts`), under the PIN when
  there is one (`crypto.ts`). The tab's own record in sessionStorage is
  sealed the same way, and where a browser can seal nothing it writes
  nothing. There was a second entry, `builder.keys.plain`, keeping a readable
  copy so a reload did not lose the key — which made the sealed one pointless
  while it existed; it is read, folded in and deleted on the next load. If a
  caller ever cannot read the sealed one, fix that caller. Do not add a
  readable copy for its convenience. `tests/no-plain-key.mjs` searches every
  name and value in both stores for a pasted key rather than checking the
  entry it expects. Say what the browser's key is worth in the same breath as
  claiming it: real against anything that reads the disk, worth nothing
  against code running on the page.
- **The keys panel is the fallback, not the pattern.** `src/features/keys` holds
  the key in this browser, open on arrival and across reloads and tabs, with
  one way out: **Forget the key**, which takes the entry and the wrapping key
  with it. There is no PIN on the way in. Four digits was a speed bump in front of something
  anything running on the page could read the moment it was unlocked, and it cost
  an unattended run every five minutes and every reload. The panel says
  plainly what holding a key here means and that the server is where a key
  belongs — do not restyle that warning away. The sealed keys is still
  there behind **Seal the key under a PIN** (`keys.pin`, off, advanced):
  PBKDF2 at 310,000 rounds into an AES-GCM box, only the box stored, never
  the PIN or a hash of it, with the tab-held and kept-for-this-tab modes
  beside it. A key sealed before the setting existed is brought across by
  typing the PIN once in the panel; a key held for the tab comes across on
  its own. A held key is sent as a header and used for that one call,
  before the server's (`keyFor`).
- **Never widen what a status route says.** A length, a prefix, a first
  character: each narrows a guess. Name and boolean, nothing else.
- **Undo names its step, and the steps are a list** (`HistoryControls.tsx`,
  `historyNames.ts`). A step is named by comparing the two documents either
  side of it, never by the action that took the checkpoint, so every kind
  of edit has a name without saying one: "Undo: move COPY CA". The list
  beside the keys shows the last fifty, newest first; a press goes there in
  one change of state (`travel`), not fifty undos. A new kind of edit that
  reads as "an edit" wants a line in `stepName`. `tests/undo-history.mjs`.
  A step that changes more than the document keeps those fields beside it
  (`Step.aside`, `history.ts#stepTo`): a bring-in's frame width, learned
  record, stand-in, sweep mark, states and shelf come back with its undo,
  and no other step touches them (`tests/undo-bring-in.mjs`).
- **The save line** (`SaveLine.tsx`, a `status` item in the top bar, only in
  the Builder) says "Saved in this browser, 12:04" off `docStore.ts`'s
  `onSave`, never "Saving…" on every edit, and red when the browser would
  not keep it. It opens the backups, and once per site that was never
  backed up or published it opens by itself after ten edits (`nudged`).
  **A tab never saves over another tab's newer work**: every saved document
  carries the stamp of the tab that wrote it (`docStore.ts`), and a tab
  behind another's save writes nothing. With nothing of its own unsaved it
  takes the newer work; otherwise the line goes red and a bubble asks for
  the newer work or this tab's, or, when the other tab opened a different
  site, a reload (`board/store/load.ts`, "Another tab"; `tests/two-tabs.mjs`).
- **One molten surface, not two reds that nearly match**
  (`src/core/ui/molten.css`, handle in `src/core/ui/molten.ts`). Glowing
  constructs — the timeline's iteration boxes, the element cards — are one
  language, and it is defined in that file and nowhere else. It holds the
  five stops (`--molten-white`, `-hot`, `-body`, `-deep`, `-char`, and the
  `--ember-*` set for the hotter temperature), the five keyframes
  (`molten-drift`, `molten-churn`, `molten-breathe`, `molten-flare`,
  `molten-ember`) and the two classes. **Nothing else may declare a
  `--molten-*` property or a `molten-*` keyframe**: import `moltenClass` and
  `moltenSeed` and use what is there, or add a stop to that file. Two
  branches render these, so a second definition is not a variation, it is a
  bug. **The palette is seven stops, and their relationship is the
  agreement** — taken from a photograph of green enamel under a bright edge,
  not from any one value: `char`/`field` is the field and most of a construct
  is this, very dark and low in colour; `body`/`lit` is the lit body, seen in
  a few places rather than across the face; `edge`/`edge-hot` is the edge
  only, the brightest thing there is, and it turns toward yellow as it
  lightens; `vein` is fine bright filaments at low coverage. The green must
  never wash out to pale. The red side is the same structure at a red hue.
  **Nothing plays**: two keyframes, both minutes long and travelling two per
  cent, so a construct looks the same whenever you glance at it. **Which temperature means what is part of the agreement**: `verdant`
  is an iteration (the timeline's boards, and the Finish key that opens
  them), `ember` is a drawing and anything that came off one, `lantern` is
  the base set. Green holds, red was drawn. A construct that is green on one
  branch and red on the other is worse than either colour. A construct is `<div className={moltenClass(kind)} style={moltenSeed(id)}>`
  with one `<span data-molten="" />` inside it carrying the edge, the flare
  and the ember. `tests/molten.mjs` holds the whole of it, including that
  no other file declares one.
- **What has landed is read, not written, and current on its own**
  (`/api/updates`, `studio/landed.ts`). There is no changelog file and there
  will not be one. The Updates slide over asks `/api/updates` when it opens:
  GitHub's commits API from the very commit the deployment was built from
  (`VERCEL_GIT_COMMIT_SHA`, repository from `VERCEL_GIT_REPO_OWNER`/`SLUG`),
  so the list is exactly what is live whatever depth Vercel cloned at; a
  list for one commit is kept for the function's life and cached ten
  minutes at the edge. Where GitHub cannot answer it reads `git log`, and
  last the checked-in snapshot `passes.generated.ts` (`npm run passes`),
  saying which it used. One plain line per change, newest first, on a card
  per day (the timeline's `Row`), with the live version and build time on top; merges, a check
  committed red, repeats and lines about the making (`aboutTheSite`) are
  left out. `tests/updates-current.mjs`.
- **Ask the deployment, not a dev server** (`tests/deploy-check.mjs`, `npm run
  check:deploy`). Every other suite here talks to localhost, which is how a
  cube drawn on the live site did nothing: the work had never reached trunk
  and nothing said so. This one fetches the real URL, follows no redirect,
  and puts the commit the deployment is serving next to trunk's head in one
  line — stale, unmerged, or current. `/api/version` is what makes that
  answerable, and it may carry a commit, a branch, an environment and a build
  time and **nothing else**: it is public, so the rule for
  `/api/keys/status` applies to it.
  Then it opens the Builder and asks, **by visibility and never by
  existence**, for the things that have each broken at least once: the bar and
  every control in it, the category shelf, both searches, a side panel, the
  nebula, the Finish key, the Keys panel naming Claude and Replicate, and the
  cube findable by typing "cube" the way a person would. Anything absent names
  itself. It writes `docs/DEPLOY-CHECK.md` so there is a record rather than a
  scroll, and `.github/workflows/deploy-check.yml` runs it after every trunk
  push once the deployment is actually serving that commit.
  Two things to know before reading a red one. A failure part-way through the
  browser half is reported as a failure — an earlier draft only spoke up when
  the page never opened, which would have let the Builder's checks go missing
  under a green summary, which is this file's own bug in miniature. And an
  agent container behind an egress proxy cannot open the page at all: the HTTP
  rows still answer, the Builder's rows are absent rather than failed, and the
  record says so.
- **What the loop actually spends is written down**, in
  `docs/PRODUCTION-LOOP.md`: every call from a drawn line to a finished
  element, in order, with the model each one goes to, what is sent, what
  comes back, how the loop decides to go again, where the key comes from at
  each step, and what one element and one site cost. The payload sizes there
  are measured, not guessed, and the page says how to measure them again.
  Read it before changing anything about how a route is called. Two things it
  says that are easy to get backwards: the Claude half is **output-bound**, so
  moving a payload around is worth about a tenth of what changing the number
  of goes is worth; and the Replicate half is **flat per press**, so there the
  only lever is how many rungs of the ladder are climbed.

---

## 10b. Running the tests

`npm run test:all` runs every file in `tests/`, each on the server its own
header asks for (`scripts/test-all.mjs` says how it reads them). A run is
three phases: a parallel batch, longest first by the times the last runs
took (`scripts/test-timings.json`, then the untracked `.test-timings.json`);
anything that failed in the batch run again alone, and reported **flaky** if
it passes then; and last, one at a time, the tests whose header has a line
`Runs alone: <why>`. Tag a test that way when it measures time, frames or
motion and a busy machine changes what it measures, never to hide a
failure: its checks stay as they are and its result alone is the result.
The run ends with a summary: passed, failed, flaky, timed out, skipped, the
phases' times and the slowest ten.

`npm run test:changed` (`--changed [ref]`) runs only the tests that touch a
file changed since the ref (default: where the branch left trunk), picked by
path, import path or name, plus a header line `Covers: path, path` for files
a test exercises without naming them, and the smoke set (`SMOKE` in the
script), which always runs. Run it while working; run the whole suite before
asking for a merge.

## 11. More than one session works this repository

Sessions run in parallel on their own branches, so the code you are looking at
can be older than the code that is live. Before changing a shared file — the
Builder's canvas, wheel, panels and store are the ones that move — fetch the
default branch, read what is there now, and write your change to fit it.

`.claude/hooks/catch-up.sh` runs on every prompt and reports how far this branch
has drifted — from the default branch, and from up to 8 branches that moved in
the last 7 days, naming their newest work. It fetches only when the last fetch
is over 10 minutes old (`CATCHUP_FETCH=1` fetches now). It only reports:
whether to merge is yours to judge, because only you know what is half-finished
in your tree. Nothing about it is required for the app to build; delete it and
the rule above still stands.

**Check for updates before every commit, always.** The hook runs at the start
of a turn; a turn can be long. Before you commit — not after, not at the next
prompt — fetch again (`git fetch --prune origin`), compare against every remote
branch, read what arrived, merge what relates, run the checks on the merged
tree, and only then commit and push. A commit made against a branch that has
since moved is a merge someone has to referee.

When two sessions want the same file, the one already holding it wins. Hand
the other the change in words rather than editing behind it — a four-line fix
made twice is a merge someone has to referee.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
