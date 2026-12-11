#!/usr/bin/env node
/**
 * ♊ NEONFIX (coordinator 81's brief, J's sends of 10 Dec 2026; handovers/open/neonfix-brief.md). One group per job:
 *
 *   1. "right clicking certain parts crashed the builder?": both right-click menus draw inside a guard, so a menu that
 *      throws closes itself and the Builder stands; the wheel's colour readers take a colour that is not words as none;
 *   2. "give me a button for it here inthe terminal with my grid of other buttons (they should fill their right hand
 *      space better)": Gemini's audit and its Create from research are two squares in the line's grid; a press puts
 *      the chip in the box, Send spells the ask; the squares grow with the line as the words make it taller;
 *   3. "make icons apart of a art library … the variation i choose should become the representative one": Library →
 *      Icons; an option, then a variation, and that is the icon in the C-Panel's head from then on (kept over a reload).
 *
 * Gemini's serious findings have their own checks: tests/neonfix-findings-{a,b,c}.mjs (Node only).
 *
 * Part A, no browser (the rules and the source). Part B, the Builder with a stand-in Helper (tests/lib/bezel-panel.mjs).
 *
 *   npx next dev --webpack -p 3289
 *   node --import "file:///C:/Users/Josh/Downloads/New folder/shared/pw-args.mjs" tests/neonfix.mjs http://localhost:3289
 *   node tests/neonfix.mjs            (Part A only)
 *
 * Covers: src/core/context-menu/{MenuGuard.tsx,ContextMenuProvider.tsx}, src/features/studio/page/StudioPage.tsx,
 *         src/features/studio/look/lookparts/colour.ts, src/features/studio/radial/partLook.ts,
 *         src/features/agents/panel/{cpanelBits.ts,LineGrid.tsx,inlineTokens.ts,MessageVoid.tsx,mention/GeminiKey.tsx,mention/TokenChip.tsx},
 *         src/features/agents/icons/{iconRules.ts,chosen.tsx,IconShelf.tsx,index.tsx}, src/features/modlib/LibraryView.tsx
 */
import { readFileSync, existsSync } from "node:fs";

const src = (p) => (existsSync(new URL(`../${p}`, import.meta.url)) ? readFileSync(new URL(`../${p}`, import.meta.url), "utf8") : "");
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const done = () => { const bad = results.filter((x) => !x).length; console.log(`\n${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0); };
const load = async (p) => { try { return await import(p); } catch (e) { console.log("   (could not load " + p + ": " + String(e.message).slice(0, 120) + ")"); return null; } };

/* ------------------------------------------------------------------ part A */
/* job 1 */
const colour = await load("../src/features/studio/look/lookparts/colour.ts");
check("A1. a colour that is not words is no colour, not a throw", !!colour && (() => { try { return colour.parseColor(42) === null && colour.parseColor(undefined) === null && colour.parseColor({}) === null && !!colour.parseColor("#ff0000"); } catch { return false; } })());
const look = await load("../src/features/studio/radial/partLook.ts");
check("A1. the Looks piece of a part with such a colour wears the site's own", !!look && (() => { try { const p = look.lookOfPart({ colour: { surface: 42 }, featureId: "box" }, { bg: "#000", surface: "#111", text: "#fff", muted: "#888", accent: "#0af", highlight: "#f0a" }); return p.fill === "#111" && typeof p.ink === "string"; } catch { return false; } })());
const guard = src("src/core/context-menu/MenuGuard.tsx"), provider = src("src/core/context-menu/ContextMenuProvider.tsx"), studio = src("src/features/studio/page/StudioPage.tsx");
check("A1. a guard that closes the menu that threw and starts clean on the next opening", /getDerivedStateFromError/.test(guard) && /this\.props\.onError\(\)/.test(guard) && /props\.resetKey !== state\.deadAt/.test(guard));
check("A1. the wheel and the list menu both draw inside it", /<MenuGuard id="wheel"[^>]*onError=\{closeRadial\}><RadialMenu \/>/.test(studio) && /<MenuGuard id="list"[^\n]{0,80}><MenuEntries/.test(provider) && !/^\s*<RadialMenu \/>/m.test(studio));
check("A1. one scope's items throwing leaves the rest of the menu", /try \{ return c\.items\(t, ctx\)/.test(provider));
check("A1. (found beside Gemini's link finding) the Preview opens a link by the board's rule too", /const href = linkOpens\(link\.target\)/.test(src("src/features/studio/live/LiveSite.tsx")) && !/window\.open\(link\.target/.test(src("src/features/studio/live/LiveSite.tsx")));

/* job 2 */
const bits = await load("../src/features/agents/panel/cpanelBits.ts");
if (bits) {
  const { GRID, GRID_COLUMNS, GRID_ROWS, CELL_COLOUR, cellSize, fillSize, CELL_MAX } = bits;
  const at = (c) => { const i = GRID.indexOf(c); return [Math.floor(i / GRID_COLUMNS), i % GRID_COLUMNS]; };
  check("A2. Gemini's two squares are in the grid, one over the other", GRID.includes("gemini") && GRID.includes("create") && at("gemini")[1] === at("create")[1] && at("gemini")[0] === 0 && at("create")[0] === 1);
  check("A2. the six keys J placed keep their places (+ bottom right, Iterations left of it, Notes on it)", GRID.length === GRID_COLUMNS * GRID_ROWS && at("plus")[0] === 1 && at("plus")[1] === GRID_COLUMNS - 1 && at("iterations")[1] === GRID_COLUMNS - 2 && at("notes")[0] === 0 && at("notes")[1] === at("plus")[1]);
  check("A2. every key its own colour", new Set(Object.values(CELL_COLOUR)).size === GRID.length);
  /* 📝 NOTES2 (J, 10 Dec 18:50: "i dont want it any bigger than these so in between the two sizes"): one size now, bigger than the old resting square. */
  check("A2. the squares keep one size, bigger than the line's resting square, under the cap", fillSize(32, 0) > cellSize(32) && fillSize(32, 60) === fillSize(32, 0) && fillSize(32, 400) === fillSize(32, 0) && fillSize(32, 0) < CELL_MAX);
} else check("A2. the grid's rules load", false);
const tok = await load("../src/features/agents/panel/inlineTokens.ts");
if (tok) {
  const { setGemini, tokensIn, expandRefs, GEMINI_ASK, geminiToken, healTokens } = tok;
  const a = setGemini("look at the board first", 23, "audit", true);
  check("A2. a press puts the chip at the caret; a second takes it out", a.text === "look at the board first [gemini audit]" && setGemini(a.text, a.caret, "audit", false).text === "look at the board first");
  check("A2. one of each at most, and the two do not replace each other", setGemini(a.text, 0, "audit", true).text === a.text && tokensIn(setGemini(a.text, 0, "create", true).text).filter((t) => t.kind === "gemini").map((t) => t.job).sort().join() === "audit,create");
  check("A2. Send spells the audit: Gemini evaluates the Builder, serious fixed at once, the rest queued", expandRefs(a.text) === `look at the board first ${GEMINI_ASK.audit}` && /Gemini \(Neon\)/.test(GEMINI_ASK.audit) && /fix[^.]*at once/.test(GEMINI_ASK.audit) && /queue the rest in handovers\/next-lanes-queue\.md/.test(GEMINI_ASK.audit));
  check("A2. …and Create from research: research, then Create (a web page unless named)", expandRefs(geminiToken("create")) === GEMINI_ASK.create && /research/.test(GEMINI_ASK.create) && /Create/.test(GEMINI_ASK.create) && /web page/.test(GEMINI_ASK.create));
  check("A2. a chip cut into goes whole, as the others do", healTokens("x [gemini audit] y", "x [gemini audi] y") === "x  y" || healTokens("x [gemini audit] y", "x [gemini audi] y") === "x y");
} else check("A2. the chips' rules load", false);
const mv = src("src/features/agents/panel/MessageVoid.tsx"), grid = src("src/features/agents/panel/LineGrid.tsx");
check("A2. the message box hands both keys to the grid", /gemini: <GeminiKey job="audit"/.test(mv) && /create: <GeminiKey job="create"/.test(mv));
check("A2. the grid takes its one size", /fillSize\(height, 0\)/.test(grid));

/* job 3 */
const rules = await load("../src/features/agents/icons/iconRules.ts");
if (rules) {
  const { SLOTS, VARIANTS, optionsFor, choose, readChoices, shownFor, filterOf, roundWords } = rules;
  const index = JSON.parse(src("public/icons/index.json") || "[]");
  const q = optionsFor("questions", index);
  check("A3. four icons in the library (♊ NEONFIX2 added twelve after them: tests/neonfix2.mjs)", SLOTS.slice(0, 4).map((s) => s.id).join() === "files,pictures,questions,iterations");
  check("A3. options: as shipped first, then the icons drawn for it, then the other sets, then emoji", q[0].kind === "built" && q[1].kind === "file" && q[1].set === "questions" && q.some((o) => o.kind === "file" && o.set !== "questions") && q.at(-1).kind === "emoji" && new Set(q.map((o) => o.id)).size === q.length, `${q.length} options`);
  check("A3. every option comes in six variations", VARIANTS.length === 6 && new Set(VARIANTS.map((v) => v.id)).size === 6 && filterOf("plain") === "" && filterOf("neon").length > 0);
  const picked = choose({}, "questions", q[1].id, "neon");
  const shown = shownFor("questions", picked, index);
  check("A3. the variation picked is the icon's representative", shown.option.id === q[1].id && shown.variant === "neon" && shownFor("files", picked, index).option.kind === "built");
  check("A3. it is kept and read back; the shipped icon as drawn is no choice", JSON.stringify(readChoices(JSON.stringify(picked))) === JSON.stringify(picked) && Object.keys(choose(picked, "questions", "built", "plain")).length === 0);
  check("A3. a kept choice that is not one never breaks an icon", Object.keys(readChoices('{"questions":{"option":"file:../../x","variant":"neon"},"nope":{"option":"built","variant":"plain"},"files":7}')).length === 0 && Object.keys(readChoices("not json")).length === 0);
  check("A3. an icon whose file is gone falls back to the shipped one", shownFor("questions", { questions: { option: "file:questions/gone", variant: "neon" } }, index).option.kind === "built");
  check("A3. an index line that is not a file under /icons is left out", optionsFor("files", [{ set: "files", id: "x", name: "x", file: "https://elsewhere/x.svg" }, { set: "files", id: "y", name: "y", file: "/icons/../secret.svg" }]).every((o) => o.kind !== "file"));
  check("A3. a new round is asked of Gemini for the icon named", !!tok && /new round for the Files icon/.test(roundWords("files")) && /public\/icons\/index\.json/.test(tok.GEMINI_ASK.icons) && /Gemini/.test(tok.GEMINI_ASK.icons));
} else check("A3. the icon library's rules load", false);
const icons = src("src/features/agents/icons/index.tsx"), lib = src("src/features/modlib/LibraryView.tsx");
check("A3. the four icons are drawn through the library", ["files", "pictures", "questions", "iterations"].every((s) => new RegExp(`<ChosenIcon slot="${s}"`).test(icons)));
check("A3. the Library has an Icons tab that needs no Helper", /data-lib-tab=\{t\}/.test(lib) && /tab === "icons" \? [^\n]{0,120}<IconShelf \/>/.test(lib));

/* ------------------------------------------------------------------ part B */
const BASE = process.argv[2];
if (!BASE) done();
const { openPanel } = await import("./lib/bezel-panel.mjs");
const { browser, page, errors, posts } = await openPanel(BASE, null, { kept: false });
const P = "[data-agents-left] ";
const crashed = () => page.evaluate(() => /couldn.t load|Application error/i.test(document.body.innerText));
try {
  await page.waitForTimeout(1200);
  /* job 2: the grid */
  const cellsNow = () => page.evaluate((p) => [...document.querySelectorAll(p + "[data-line-cell]")].map((e) => { const r = e.getBoundingClientRect(); const k = e.firstElementChild?.getBoundingClientRect(); return { cell: e.getAttribute("data-line-cell"), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), kw: k ? Math.round(k.width) : 0 }; }), P);
  const rest = await cellsNow();
  const by = Object.fromEntries(rest.map((c) => [c.cell, c]));
  check("B2. eight equal squares, each with its key; Gemini over Create at the left", rest.length === 8 && rest.every((c) => c.w === rest[0].w && c.h === c.w && c.kw > 0) && by.gemini.x === by.create.x && by.gemini.y < by.create.y && by.gemini.x < by.crosshair.x, JSON.stringify(rest.map((c) => [c.cell, c.x, c.y, c.w])));
  const line = page.locator(P + "[data-terminal-line]");
  await line.click();
  await page.locator(P + "[data-gemini-key=audit]").click();
  await page.waitForTimeout(200);
  check("B2. a press on Gemini puts its chip in the box, drawn as a chip", (await line.inputValue()) === "[gemini audit]" && (await page.locator(P + '[data-void-inline="gemini"][data-void-inline-ref="audit"]').count()) === 1 && (await page.locator(P + "[data-gemini-key=audit]").getAttribute("aria-pressed")) === "true");
  await page.locator(P + "[data-gemini-key=create]").click();
  await page.waitForTimeout(150);
  check("B2. Create from research goes in beside it", /\[gemini audit\]/.test(await line.inputValue()) && /\[gemini create\]/.test(await line.inputValue()));
  await page.locator(P + "[data-gemini-key=create]").click();
  await page.waitForTimeout(150);
  check("B2. a second press takes it out", (await line.inputValue()).trim() === "[gemini audit]");
  /* the line grows with the words: the squares fill it */
  await line.fill("one\ntwo\nthree\nfour\nfive\nsix [gemini audit]");
  await page.waitForTimeout(500);
  const tall = await cellsNow();
  const rowH = await page.evaluate((p) => Math.round(document.querySelector(p + "[data-line-grid]").parentElement.getBoundingClientRect().height), P);
  const gridBox = await page.evaluate((p) => { const g = document.querySelector(p + "[data-line-grid]").getBoundingClientRect(), row = document.querySelector(p + "[data-line-grid]").parentElement.getBoundingClientRect(), box = document.querySelector(p + "[data-void-type-box]").getBoundingClientRect(); return { top: g.top - row.top, bottom: row.bottom - g.bottom, clear: g.left >= box.right - 1 }; }, P);
  check("B2. with the line grown by the words, the squares grow to fill its right-hand space", tall[0].w > rest[0].w && tall.every((c) => c.w === tall[0].w && c.h === c.w && c.kw === c.w) && tall[0].w * 2 + 2 <= rowH && (tall[0].w === 40 || rowH - (tall[0].w * 2 + 2) <= 6), `square ${rest[0].w} → ${tall[0].w} px in a ${rowH} px line`);
  check("B2. …inside the line and beside the words, never over them", gridBox.top >= -1 && gridBox.bottom >= -1 && gridBox.clear, JSON.stringify(gridBox));
  await line.press("Enter");
  await page.waitForTimeout(900);
  const sent = posts.filter((p) => p.path === "/lanes/press").map((p) => String(p.text ?? "")).find((t) => /gemini audit:/.test(t));
  check("B2. Send spells the ask out for the coordinator", !!sent && /evaluate the Builder's code again/.test(sent) && /^one\ntwo/.test(sent), sent ? sent.slice(0, 60) : JSON.stringify(posts.slice(-2)).slice(0, 200));
  await line.fill("");
  await page.waitForTimeout(300);
  check("B2. the box empty again, the squares are back to their resting size", (await page.locator(P + "[data-line-grid-grown]").count()) === 0 && (await cellsNow())[0].w <= rest[0].w);

  /* job 3: the icon library */
  await page.locator(P + '[data-head-open="library"]').click();
  await page.locator('[data-lib-tab="icons"]').click();
  await page.locator("[data-icon-shelf]").waitFor();
  check("B3. Library → Icons shows the icons (the four, and NEONFIX2's twelve), each as drawn now", (await page.locator("[data-icon-slot]").count()) === 16 && (await page.locator('[data-icon-slot="questions"]').getAttribute("data-icon-slot-shows")) === "built");
  await page.locator('[data-icon-slot="questions"]').click();
  await page.locator('[data-icon-option^="file:questions/"]').first().waitFor();
  const opt = await page.locator('[data-icon-option^="file:questions/"]').first().getAttribute("data-icon-option");
  await page.locator(`[data-icon-option="${opt}"]`).click();
  check("B3. picking an option shows its six variations, and keeps nothing yet", (await page.locator(`[data-icon-variants="${opt}"] [data-icon-variant-pick]`).count()) === 6 && (await page.locator(P + '[data-head-open="questions"] svg[data-icon="questions"]').count()) === 1);
  await page.locator('[data-icon-variant-pick="neon"]').click();
  await page.waitForTimeout(300);
  const head = () => page.evaluate((p) => { const i = document.querySelector(p + '[data-head-open="questions"] [data-icon-chosen]'); return i ? { id: i.getAttribute("data-icon-chosen"), variant: i.getAttribute("data-icon-variant"), src: i.getAttribute("src"), filter: getComputedStyle(i).filter, w: Math.round(i.getBoundingClientRect().width) } : null; }, P);
  const h1 = await head();
  check("B3. the variation pressed is the Questions icon in the C-Panel's head at once", !!h1 && h1.id === opt && h1.variant === "neon" && /^\/icons\/questions\//.test(h1.src ?? "") && h1.filter !== "none" && h1.w === 22, JSON.stringify(h1));
  check("B3. …and the library says so", (await page.locator('[data-icon-slot="questions"]').getAttribute("data-icon-slot-shows")) === opt && (await page.locator('[data-icon-variant-pick="neon"]').getAttribute("aria-pressed")) === "true");
  /* a new round through Gemini: the ask goes in the coordinator's line */
  await page.locator("[data-icon-round]").click();
  await page.waitForTimeout(200);
  check("B3. New round from Gemini puts the ask in the coordinator's line", (await line.inputValue()) === "[gemini icons] a new round for the Questions icon");
  await line.fill("");
  /* no overlap: the shelf's parts each have their own pixels */
  const { overlaps } = await import("./lib/no-overlap.mjs");
  for (const w of [1500, 1100]) {
    await page.setViewportSize({ width: w, height: 950 });
    await page.waitForTimeout(400);
    const boxes = await page.evaluate(() => [["icons list", "[data-icon-shelf-slots]"], ["options", "[data-icon-options]"], ["variations", "[data-icon-variants]"], ["library tabs", "[data-lib-tabs] > [role=tablist]"], ["C-Panel", "[data-agents-left]"]].map(([name, sel]) => { const e = document.querySelector(sel); const r = e?.getBoundingClientRect(); return r && r.width > 0 ? { name, x: r.x, y: r.y, w: r.width, h: r.height } : null; }).filter(Boolean));
    const bad = overlaps(boxes);
    check(`B3. at ${w} px wide nothing in the Icons tab covers anything else`, boxes.length === 5 && bad.length === 0, bad.length ? JSON.stringify(bad).slice(0, 200) : `${boxes.length} boxes`);
  }
  await page.setViewportSize({ width: 1500, height: 950 });
  await page.locator(P + '[data-head-open="library"]').click();
  await page.waitForTimeout(600);

  /* job 1: the part that took the page down */
  const target = await page.evaluate(() => {
    const nodes = window.__studioNodes?.() ?? [];
    const left = document.querySelector("[data-agents-left]")?.getBoundingClientRect().right ?? 0;
    for (const n of nodes) {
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
  check("B1. a part in view to right-click", !!target);
  if (target) {
    await page.mouse.click(target.x, target.y, { button: "right" });
    await page.waitForTimeout(900);
    const wheel = await page.locator("[data-radial] [data-shard='look']").count();
    check("B1. right-clicking a part opens the wheel inside its guard; the Builder stands", !(await crashed()) && wheel === 1 && (await page.locator("[data-agents-left]").count()) === 1, `wheel ${wheel}`);
    await page.locator("[data-radial] [data-shard='look']").click({ force: true }).catch(() => {});
    await page.waitForTimeout(600);
    check("B1. …and its Looks opens too", !(await crashed()) && (await page.locator("[data-menu-guard-caught]").count()) === 0);
    await page.keyboard.press("Escape");
  }
  check("B. no page errors", errors.length === 0, errors.slice(0, 2).join(" | ").slice(0, 300));
} catch (e) {
  check("B. the run finished", false, String(e.message).slice(0, 400));
} finally {
  await browser.close();
}
done();
