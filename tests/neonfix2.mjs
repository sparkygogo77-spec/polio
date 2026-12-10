#!/usr/bin/env node
/**
 * ♊ NEONFIX2 (the follow-on of ♊ NEONFIX; handovers/open/neonfix2-brief.md). One group per job:
 *
 *   1. J, 10 Dec 2026 06:12, on a black "This page couldn't load" screen: "right clicking certain parts crashed the
 *      builder?". The sweep that right-clicks everything is its own file (tests/neonfix2-sweep.mjs). Here: a part that
 *      throws while the board draws it is a dashed box in its place, still a part (right-click, delete), and the
 *      Builder stands.
 *   2. A part saved with a colour that is not words (`colour: { surface: 42 }`) took the Builder down as the board
 *      drew it ("v.trim is not a function"). The reader (`overrideTheme`) reads it as no colour, and a document is
 *      healed as it opens: any field of the wrong kind becomes "nothing set".
 *   3. "make icons apart of a art library" (J, 03:41): the Builder's other icons are in it: the Library's own, the four
 *      model marks, seven keys of the line's grid. The variation picked is drawn where that icon is drawn.
 *
 * Part A, no browser. Part B, the Builder with a stand-in Helper (tests/lib/bezel-panel.mjs).
 *
 *   npx next dev --webpack -p 3289
 *   node --import "file:///C:/Users/Josh/Downloads/New folder/shared/pw-args.mjs" tests/neonfix2.mjs http://localhost:3289
 *   node tests/neonfix2.mjs            (Part A only)
 *
 * Covers: src/features/studio/docTake.ts, src/features/studio/board/store/persist.ts, src/features/studio/board/PartGuard.tsx,
 *         src/features/studio/board/DesktopCanvas.tsx, src/features/studio/shelf/parts/{theme.ts,spans.ts},
 *         src/features/studio/look/{siteColours.ts,lookparts/motion.ts}, src/features/studio/partNames.ts,
 *         src/features/agents/icons/{iconRules.ts,chosen.tsx,index.tsx,built.tsx,IconShelf.tsx},
 *         src/features/agents/panel/LineGrid.tsx, src/features/modlib/LibraryView.tsx
 */
import { readFileSync, existsSync } from "node:fs";

const src = (p) => (existsSync(new URL(`../${p}`, import.meta.url)) ? readFileSync(new URL(`../${p}`, import.meta.url), "utf8") : "");
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const done = () => { const bad = results.filter((x) => !x).length; console.log(`\n${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0); };
const load = async (p) => { try { return await import(p); } catch (e) { console.log("   (could not load " + p + ": " + String(e.message).slice(0, 140) + ")"); return null; } };
const safe = (fn) => { try { return fn(); } catch (e) { return `threw: ${e.message}`; } };

/* ------------------------------------------------------------------ part A */
/* job 2: the colour that is not words, and every other field of the wrong kind */
const theme = src("src/features/studio/shelf/parts/theme.ts");
check("A2. the board's colour reader takes only words as a colour", /const resolve = \(v: unknown\): string \| null => \{\s*if \(typeof v !== "string"\) return null;/.test(theme) && /const colour: NodeColour = given && typeof given === "object" \? given : \{\};/.test(theme));
const take = await load("../src/features/studio/docTake.ts");
if (take?.healPart) {
  const { healPart, healParts } = take;
  const sound = { id: "a", label: "Title", prompt: "", content: [{ text: "hi" }], colour: { text: "text", surface: "#101010" }, aura: null, worn: { pts: [[0, 0], [1, 1]] }, x: 1, y: 2, w: 3, h: 4, options: {} };
  check("A2. a sound part is left as it is (the same object: no copies on a sound board)", healPart(sound) === sound && healParts([sound, sound])[0] === sound);
  const h = healPart({ id: "b", colour: { surface: 42, text: "#fff", bg: { a: 1 } } });
  check("A2. colour: { surface: 42 } keeps its real colours and drops what is not words", JSON.stringify(h.colour) === '{"text":"#fff"}', JSON.stringify(h.colour));
  check("A2. a colour that is itself a number, a list or words is no colour", healPart({ colour: 42 }).colour === null && healPart({ colour: [1] }).colour === null && healPart({ colour: "red" }).colour === null && healPart({ colour: null }).colour === null);
  const odd = healPart({ id: "c", label: 42, prompt: { a: 1 }, data: [1], content: 42, aura: 7, glyph: { a: 1 }, priority: { a: 1 }, worn: "zzz", font: "Arial", hooks: 3, options: "x", x: "left", y: NaN, w: null, h: Infinity });
  check("A2. a name, a prompt, words, a glow, a glyph, a priority of the wrong kind become nothing set", odd.label === "" && odd.prompt === "" && odd.data === "" && odd.content === "" && odd.aura === null && odd.glyph === null && odd.priority === "must", JSON.stringify(odd).slice(0, 200));
  check("A2. a shape with no points, a font that is words, hooks that are a number, a box that is not numbers: the same", odd.worn === null && odd.font === null && odd.hooks === null && JSON.stringify(odd.options) === "{}" && odd.x === 0 && odd.y === 0 && odd.w === 120 && odd.h === 40, JSON.stringify(odd).slice(0, 260));
  check("A2. words as a list of runs, and a shape made of pieces, are kept", Array.isArray(healPart({ content: [{ text: "a" }] }).content) && !!healPart({ worn: { poly: [[[0, 0]]] } }).worn);
  check("A2. something on the board that is not a part at all is left out", healParts([sound, null, 42, "x", [1]]).length === 1 && safe(() => healParts(undefined).length) === 0);
} else check("A2. the healer loads", false);
check("A2. both ways a document opens heal it (a load, and this browser's own save)", /giveCopies\(healParts\(nodes\)/.test(src("src/features/studio/docTake.ts")) && /withOptions\(healParts\(p\.nodes \?\? current\.nodes\)\)/.test(src("src/features/studio/board/store/persist.ts")));
const spans = await load("../src/features/studio/shelf/parts/spans.ts");
check("A2. words that are a number or a record are no words, not a throw", !!spans && safe(() => spans.spansOf(42).length + spans.spansOf({ a: 1 }).length + spans.spansOf("hi").length) === 1);
const motion = await load("../src/features/studio/look/lookparts/motion.ts");
check("A2. a glow that is not words is no glow", !!motion && safe(() => motion.auraColour(42, undefined)) === null && safe(() => motion.auraColour({ a: 1 }, undefined)) === null && safe(() => motion.auraColour("oklch(0.7 0.1 20)", undefined)) === "oklch(0.7 0.1 20)");
const site = await load("../src/features/studio/look/siteColours.ts");
check("A2. the wheel's colour key reads only words", site ? safe(() => site.colourKey(42)) === "" && safe(() => site.colourKey({ a: 1 })) === "" : /const s = \(typeof v === "string" \? v : ""\)\.trim\(\)\.toLowerCase\(\);/.test(src("src/features/studio/look/siteColours.ts")));
const names = src("src/features/studio/partNames.ts");
check("A2. a name that is not words names nothing", /const s = \(typeof label === "string" \? label : ""\)\.trim\(\);/.test(names) && !/(?<!String)\(n\.label \?\? ""\)\.trim\(\)/.test(names + src("src/features/studio/partList.ts") + src("src/features/studio/look/styleKits.ts")));

/* job 1: the floor under every part */
const canvas = src("src/features/studio/board/DesktopCanvas.tsx"), guard = src("src/features/studio/board/PartGuard.tsx");
check("A1. every part on the board draws inside its own guard", /<PartGuard key=\{n\.id\} raw=\{n\}>\s*<NodeView/.test(canvas) && /<\/PartGuard>/.test(canvas));
check("A1. a part that threw is a box that is still the part, and is tried again when it changes", /getDerivedStateFromError/.test(guard) && /data-node-id=\{raw\.id\} data-part-guard-caught=\{raw\.id\}/.test(guard) && /props\.raw !== state\.deadRaw/.test(guard));

/* job 3: the other icons */
const rules = await load("../src/features/agents/icons/iconRules.ts");
if (rules) {
  const { SLOTS, GROUPS, keySlot, modelSlot, optionsFor, choose, readChoices, shownFor, roundWords, isSlot } = rules;
  const ids = SLOTS.map((s) => s.id);
  check("A3. sixteen icons in the library, in three groups, none twice", ids.length === 16 && new Set(ids).size === 16 && GROUPS.map((g) => g.id).join() === "head,models,keys" && SLOTS.every((s) => GROUPS.some((g) => g.id === s.group)));
  check("A3. the head's: the four, and the Library's own tree", SLOTS.filter((s) => s.group === "head").map((s) => s.id).join() === "files,pictures,questions,iterations,library");
  check("A3. the model marks: Opus, Sonnet, Fable, Haiku (any other model keeps its grey ring)", ["opus", "sonnet", "fable", "haiku"].every((k) => modelSlot(k) === `model-${k}`) && modelSlot("other") === null && SLOTS.filter((s) => s.group === "models").length === 4);
  const bits = await load("../src/features/agents/panel/cpanelBits.ts");
  const cells = bits?.GRID ?? [];
  check("A3. every key of the line's grid has its icon in the library (Iterations has the head's)", cells.length === 8 && cells.every((c) => (c === "iterations" ? keySlot(c) === null && isSlot("iterations") : keySlot(c) === `key-${c}`)) && SLOTS.filter((s) => s.group === "keys").length === 7, cells.map((c) => `${c}:${keySlot(c)}`).join(" "));
  const index = JSON.parse(src("public/icons/index.json") || "[]");
  check("A3. each new icon has its options: as shipped, the drawn icons, emoji of its own", SLOTS.every((s) => { const o = optionsFor(s.id, index); return o[0].kind === "built" && o.filter((x) => x.kind === "emoji").length === 4 && new Set(o.map((x) => x.id)).size === o.length; }));
  const picked = choose(choose({}, "model-opus", "emoji:🌟", "neon"), "key-notes", "emoji:📋", "plain");
  check("A3. a pick for a model mark and for a key is kept and read back", JSON.stringify(readChoices(JSON.stringify(picked))) === JSON.stringify(picked) && shownFor("model-opus", picked, index).variant === "neon" && shownFor("key-notes", picked, index).option.kind === "emoji" && shownFor("key-plus", picked, index).option.kind === "built");
  check("A3. a new round can be asked for any of them", /new round for the Opus icon/.test(roundWords("model-opus")) && /new round for the Notes icon/.test(roundWords("key-notes")));
  const built = src("src/features/agents/icons/built.tsx");
  check("A3. the shelf can draw every one of the sixteen as it shipped", ids.every((id) => (["files", "pictures", "questions", "iterations"].includes(id) ? /\.\.\.BUILT,/.test(built) : new RegExp(`(^|\\s)"?${id}"?: `, "m").test(built))), ids.filter((id) => !["files", "pictures", "questions", "iterations"].includes(id) && !new RegExp(`(^|\\s)"?${id}"?: `, "m").test(built)).join());
} else check("A3. the icon library's rules load", false);
const icons = src("src/features/agents/icons/index.tsx"), grid = src("src/features/agents/panel/LineGrid.tsx"), lib = src("src/features/modlib/LibraryView.tsx"), shelf = src("src/features/agents/icons/IconShelf.tsx");
check("A3. a model's mark is drawn through the library, with its effort dots kept", /const shown = useChosen\(modelSlot\(kind\)\);\s*if \(!shown\) return <BuiltModel/.test(icons) && /data-effort-dot=""[^\n]*\n[^\n]*<\/svg>\s*\) : null\}\s*<\/span>/.test(icons));
check("A3. the Library's tree is drawn through the library it opens", /export function LibraryIcon\(p: P\) \{ return <ChosenIcon slot="library" Built=\{BuiltLibrary\}/.test(icons) && /export \{ LibraryIcon \} from "@\/features\/agents\/icons";/.test(lib) && !/<svg data-icon="library"/.test(lib));
check("A3. a key of the grid wears the icon picked, the key itself untouched", /\{all\[cell\] \? <KeyFace cell=\{cell\} size=\{size\} \/> : null\}/.test(grid) && /useChosen\(keySlot\(cell\)\)/.test(grid) && /pointerEvents: "none"/.test(grid));
check("A3. the shelf lists them by group", /GROUPS\.map\(\(g\) =>/.test(shelf) && /data-icon-group=\{g\.id\}/.test(shelf) && /SLOTS\.filter\(\(s\) => s\.group === g\.id\)/.test(shelf));

/* ------------------------------------------------------------------ part B */
const BASE = process.argv[2];
if (!BASE) done();
const { openPanel } = await import("./lib/bezel-panel.mjs");
const { browser, page, errors } = await openPanel(BASE, null, { kept: false });
const P = "[data-agents-left] ";
const crashed = () => page.evaluate(() => /couldn.t load|Application error/i.test(document.body.innerText));
const act = (name, ...args) => page.evaluate(([name, args]) => window.__studioHistory.act(name, ...args), [name, args]);
try {
  await page.waitForTimeout(1200);
  /* a part in view, nothing over it */
  const target = await page.evaluate(() => {
    const left = document.querySelector("[data-agents-left]")?.getBoundingClientRect().right ?? 0;
    for (const n of window.__studioNodes()) {
      if (n.label === "frame") continue;
      const r = document.querySelector(`[data-node-id="${CSS.escape(n.id)}"]`)?.getBoundingClientRect();
      if (!r || r.width < 40 || r.height < 20 || r.width > 600) continue;
      const x = r.x + r.width / 2, y = r.y + r.height / 2;
      if (x < left + 60 || x > innerWidth - 60 || y < 120 || y > innerHeight - 160) continue;
      if (document.elementFromPoint(x, y)?.closest("[data-node-id]")?.getAttribute("data-node-id") !== n.id) continue;
      return { id: n.id, x, y };
    }
    return null;
  });
  check("B. a part in view", !!target);
  if (target) {
    /* job 2: the document, with that part gone odd, opened the way a save is */
    await page.evaluate((id) => {
      const doc = window.__studioHistory.doc();
      window.__studioLoadDoc({ ...doc, nodes: doc.nodes.map((n) => (n.id === id ? { ...n, colour: { surface: 42, text: n.colour?.text ?? "text" }, aura: 7, prompt: { a: 1 }, worn: "zzz" } : n)) });
    }, target.id);
    await page.waitForTimeout(900);
    const healed = await page.evaluate((id) => { const n = window.__studioNodes().find((x) => x.id === id); return n ? { colour: n.colour, aura: n.aura, prompt: n.prompt, worn: n.worn } : null; }, target.id);
    check("B2. a document whose part carries colour: { surface: 42 } opens, the Builder standing", !(await crashed()) && (await page.locator("[data-agents-left]").count()) === 1 && errors.length === 0, errors.slice(0, 1).join().slice(0, 200));
    check("B2. …the part healed as it opened: its real colour kept, the rest nothing set", !!healed && healed.colour?.surface === undefined && typeof healed.colour?.text === "string" && healed.aura === null && healed.prompt === "" && healed.worn === null, JSON.stringify(healed));
    check("B2. …and it is drawn as a part, not as a guard's box", (await page.locator(`[data-node-id="${target.id}"]`).count()) >= 1 && (await page.locator("[data-part-guard-caught]").count()) === 0);
    /* past the healer (a change made while the page is open): the reader itself holds */
    await act("updateNodeQuiet", target.id, { colour: { surface: 42 } });
    await page.waitForTimeout(500);
    check("B2. the same colour put on a part while the board is up: the board draws it, no throw", !(await crashed()) && errors.length === 0 && (await page.locator("[data-part-guard-caught]").count()) === 0, errors.slice(0, 1).join().slice(0, 200));
    await page.mouse.click(target.x, target.y, { button: "right" });
    await page.waitForTimeout(800);
    check("B2. …and its right-click wheel opens on it", !(await crashed()) && (await page.locator("[data-radial] [data-shard='look']").count()) === 1 && (await page.locator("[data-menu-guard-caught]").count()) === 0 && errors.length === 0, errors.slice(0, 1).join().slice(0, 200));
    await page.keyboard.press("Escape"); await page.keyboard.press("Escape");
    await act("updateNodeQuiet", target.id, { colour: null });

    /* job 1: a part that does throw while it draws (a record where a word is drawn) */
    const before = errors.length;
    await act("updateNodeQuiet", target.id, { priority: { not: "a word" } });
    await page.waitForTimeout(700);
    const box = await page.evaluate((id) => { const e = document.querySelector(`[data-part-guard-caught="${CSS.escape(id)}"]`); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height, others: document.querySelectorAll("[data-node-id]:not([data-part-guard-caught])").length }; }, target.id);
    check("B1. a part that throws while the board draws it is a dashed box in its place; the Builder and every other part stand", !(await crashed()) && !!box && box.w > 20 && box.others > 20 && (await page.locator("[data-agents-left]").count()) === 1, JSON.stringify(box));
    if (box) {
      await page.mouse.click(box.x, box.y, { button: "right" });
      await page.waitForTimeout(800);
      check("B1. the box is still the part: a right-click on it opens the wheel", !(await crashed()) && (await page.locator("[data-radial] [data-shard]").count()) > 0);
      await page.keyboard.press("Escape"); await page.keyboard.press("Escape");
    }
    await act("updateNodeQuiet", target.id, { priority: "must" });
    await page.waitForTimeout(600);
    check("B1. put right, the part is drawn again", (await page.locator("[data-part-guard-caught]").count()) === 0 && (await page.locator(`[data-node-id="${target.id}"]`).count()) >= 1 && !(await crashed()));
    errors.splice(before);
  }

  /* job 3: the other icons, in the library and where they are drawn */
  await page.locator(P + '[data-head-open="library"]').click();
  await page.locator('[data-lib-tab="icons"]').click();
  await page.locator("[data-icon-shelf]").waitFor();
  check("B3. Library → Icons lists sixteen icons under three headings", (await page.locator("[data-icon-slot]").count()) === 16 && (await page.locator("[data-icon-group]").count()) === 3);
  const drawn = await page.evaluate(() => [...document.querySelectorAll("[data-icon-slot]")].map((e) => { const i = e.querySelector("svg, img, [data-icon-chosen]"); const r = i?.getBoundingClientRect(); return [e.getAttribute("data-icon-slot"), Math.round(r?.width ?? 0)]; }));
  check("B3. each is drawn as it shipped", drawn.every(([, w]) => w >= 12), JSON.stringify(drawn.filter(([, w]) => w < 12)));
  /* a key of the line's grid */
  await page.locator('[data-icon-slot="key-notes"]').scrollIntoViewIfNeeded();
  await page.locator('[data-icon-slot="key-notes"]').click();
  await page.locator('[data-icon-option="emoji:📋"]').click();
  await page.locator('[data-icon-variant-pick="plain"]').click();
  await page.waitForTimeout(300);
  const face = await page.evaluate((p) => { const cell = document.querySelector(p + '[data-line-cell="notes"]'); const f = cell?.querySelector('[data-line-cell-face="notes"] [data-icon-chosen]'); const own = cell?.querySelector("button svg"); const b = cell?.querySelector("button")?.getBoundingClientRect(), r = f?.getBoundingClientRect(); return f ? { id: f.getAttribute("data-icon-chosen"), ownHidden: own ? getComputedStyle(own).visibility === "hidden" : null, inside: !!b && !!r && r.left >= b.left - 1 && r.right <= b.right + 1 && r.top >= b.top - 1 && r.bottom <= b.bottom + 1, w: Math.round(r.width) } : null; }, P);
  check("B3. the emoji picked for Notes is on the Notes key, inside its square, the key's own drawing put away", !!face && face.id === "emoji:📋" && face.ownHidden === true && face.inside && face.w >= 8, JSON.stringify(face));
  const pressedBefore = await page.locator(P + "[data-line-notes]").getAttribute("aria-pressed");
  await page.locator(P + "[data-line-notes]").click();
  await page.waitForTimeout(300);
  check("B3. …and the key still presses (the icon is not in the way)", (await page.locator(P + "[data-line-notes]").getAttribute("aria-pressed")) !== pressedBefore);
  await page.locator(P + "[data-line-notes]").click();
  /* a variation of a key's own drawing is that drawing, treated */
  await page.locator('[data-icon-slot="key-plus"]').click();
  await page.locator('[data-icon-option="built"]').click();
  await page.locator('[data-icon-variant-pick="neon"]').click();
  await page.waitForTimeout(300);
  const plus = await page.evaluate((p) => { const s = document.querySelector(p + '[data-line-cell="plus"] button svg'); return s ? { filter: getComputedStyle(s).filter, vis: getComputedStyle(s).visibility } : null; }, P);
  check("B3. a variation of the + key's own drawing is that drawing with the treatment on it", !!plus && plus.filter !== "none" && plus.vis === "visible", JSON.stringify(plus));
  /* the Library's own tree, in the head */
  await page.locator('[data-icon-slot="library"]').click();
  await page.locator('[data-icon-option="emoji:📚"]').click();
  await page.locator('[data-icon-variant-pick="bright"]').click();
  await page.waitForTimeout(300);
  check("B3. the icon picked for the Library is the one in the C-Panel's head", (await page.locator(P + '[data-head-open="library"] [data-icon-chosen="emoji:📚"]').count()) === 1 && (await page.locator('[data-icon-slot="library"]').getAttribute("data-icon-slot-shows")) === "emoji:📚");
  /* a model's mark: picked in the shelf, kept */
  await page.locator('[data-icon-slot="model-opus"]').click();
  await page.locator('[data-icon-option="emoji:🌟"]').click();
  await page.locator('[data-icon-variant-pick="neon"]').click();
  await page.waitForTimeout(300);
  const kept = await page.evaluate(() => JSON.parse(localStorage.getItem("polio.icon-library.v1") ?? "{}"));
  check("B3. the pick for Opus is its mark in the library and is kept on this PC", (await page.locator('[data-icon-slot="model-opus"]').getAttribute("data-icon-slot-shows")) === "emoji:🌟" && kept["model-opus"]?.variant === "neon" && kept["key-notes"]?.option === "emoji:📋" && kept.library?.option === "emoji:📚", JSON.stringify(kept));
  const marks = await page.evaluate(() => [...document.querySelectorAll('[data-icon="model"][data-model-kind="opus"]')].filter((e) => !e.closest("[data-icon-shelf]")).map((e) => !!e.querySelector('[data-icon-chosen="emoji:🌟"]')));
  check("B3. every Opus mark on the page (if any is in view) wears it", marks.every(Boolean), `${marks.length} in view`);
  /* no overlap in the shelf with sixteen in the list */
  const { overlaps } = await import("./lib/no-overlap.mjs");
  for (const w of [1500, 1100]) {
    await page.setViewportSize({ width: w, height: 950 });
    await page.waitForTimeout(400);
    const boxes = await page.evaluate(() => [["icons list", "[data-icon-shelf-slots]"], ["options", "[data-icon-options]"], ["variations", "[data-icon-variants]"], ["library tabs", "[data-lib-tabs] > [role=tablist]"], ["C-Panel", "[data-agents-left]"]].map(([name, sel]) => { const e = document.querySelector(sel); const r = e?.getBoundingClientRect(); return r ? { name, x: r.x, y: r.y, w: r.width, h: r.height } : null; }).filter(Boolean));
    const bad = overlaps(boxes);
    const list = await page.evaluate(() => { const n = document.querySelector("[data-icon-shelf-slots]"); const r = n.getBoundingClientRect(); const rows = [...n.querySelectorAll("[data-icon-slot]")].map((e) => e.getBoundingClientRect()); return { inside: r.bottom <= innerHeight + 1, scrolls: n.scrollHeight >= n.clientHeight, rows: rows.every((b, i) => i === 0 || b.top >= rows[i - 1].bottom - 0.5) && rows.every((b) => b.height >= 24) }; });
    check(`B3. at ${w} px wide nothing in the Icons tab covers anything else, and the sixteen rows keep their height`, boxes.length === 5 && bad.length === 0 && list.inside && list.rows, bad.length ? JSON.stringify(bad).slice(0, 200) : JSON.stringify(list));
  }
  await page.setViewportSize({ width: 1500, height: 950 });
  /* kept over a reload; then put back as shipped */
  await page.reload();
  await page.locator("[data-agents-key]").first().waitFor({ timeout: 60_000 });
  if (!(await page.locator(P + "[data-terminal-line]").count())) await page.locator("[data-agents-key]").first().click();
  await page.locator(P + '[data-line-cell="notes"]').waitFor({ timeout: 60_000 });
  await page.waitForTimeout(900);
  check("B3. after a reload the Notes key and the Library's head icon are still the ones picked", (await page.locator(P + '[data-line-cell-face="notes"] [data-icon-chosen="emoji:📋"]').count()) === 1 && (await page.locator(P + '[data-head-open="library"] [data-icon-chosen="emoji:📚"]').count()) === 1);
  await page.evaluate(() => { for (const s of ["key-notes", "key-plus", "library", "model-opus"]) window.__iconLibrary.choose(s, "built", "plain"); });
  await page.waitForTimeout(300);
  check("B3. put back as shipped, each is exactly as it was", (await page.locator(P + "[data-line-cell-face]").count()) === 0 && (await page.locator(P + "[data-line-cell-look]").count()) === 0 && (await page.locator(P + '[data-head-open="library"] svg[data-icon="library"]').count()) === 1 && (await page.evaluate(() => localStorage.getItem("polio.icon-library.v1"))) === "{}");
  check("B. no page errors", errors.length === 0, errors.slice(0, 2).join(" | ").slice(0, 300));
} catch (e) {
  check("B. the run finished", false, String(e.message).slice(0, 400));
} finally {
  await browser.close();
}
done();
