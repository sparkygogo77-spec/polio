/**
 * 🎨 TEXMAKE (J, 11 Dec 2026): from the right-click wheel he makes a spectrum or a texture, it is the ground behind his long
 * prompt and his notes at once, and it keeps.
 *
 *   node --experimental-strip-types tests/texmake.mjs                          part A, no browser
 *   node --experimental-strip-types tests/texmake.mjs http://localhost:3751 [shots folder]
 *
 * Covers: src/features/texmake/**, src/features/agents/coordpanel/{noteBox.ts,NotesGround.tsx,NoteStack.tsx},
 * src/features/agents/panel/{MessageVoid.tsx,fontboard/LookMenu.tsx}.
 */
import { FIRST_SPECTRUM, FIRST_TEXTURE, PATTERNS, colourAt, paintOf, patternAt, spectrumCss, tileDots, toPad } from "../src/features/texmake/paint.ts";
import { shelfOf } from "../src/features/texmake/shelf.ts";
import { BOX_DEFAULT, boxOf, edgeOn, groundOf } from "../src/features/agents/coordpanel/noteBox.ts";
import { checker, openPanel } from "./lib/bezel-panel.mjs";

const { check, done } = checker();

/* ------------------------------------------------------------------ part A */
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
check("A1. a paint reads back as it was kept; a broken one is none", same(paintOf(JSON.parse(JSON.stringify(FIRST_TEXTURE))), FIRST_TEXTURE) && same(paintOf(FIRST_SPECTRUM), FIRST_SPECTRUM) && paintOf({ kind: "texture", pattern: "nope", colors: ["#000000", "#ffffff"] }) === null && paintOf({ kind: "spectrum", stops: [{ c: "url(x)", at: 0 }] }) === null);
check("A2. a box kept before this opens on its plain colour", boxOf({ ground: "#101418", solid: 0.5 }).paint === null && groundOf(boxOf({ ground: "#101418", solid: 1 })) === "#101418ff" && !edgeOn(BOX_DEFAULT));
const drawnP = { ...FIRST_TEXTURE, pattern: "draw", draw: toPad({ ...FIRST_TEXTURE, pattern: "blocks" }) };
check("A3. every pattern has its own look, the same each time", new Set(PATTERNS.map((pattern) => tileDots({ ...drawnP, pattern }, 32).join())).size === PATTERNS.length && same([...tileDots(FIRST_TEXTURE, 32)], [...tileDots(FIRST_TEXTURE, 32)]));
check("A3. a drawing can start from any pattern, never from a flat tile", PATTERNS.filter((p) => p !== "draw").every((pattern) => new Set(toPad({ ...FIRST_TEXTURE, pattern })).size > 1));
/* Across the tile's edge a pattern steps no more than it does inside. */
const torn = PATTERNS.filter((p) => !["draw", "blocks", "grain"].includes(p)).filter((p) => {
  const n = 192, f = (x, y) => patternAt(p, ((x % n) + 0.5) / n, ((y % n) + 0.5) / n, 3);
  const step = (x) => { let s = 0; for (let y = 0; y < n; y++) s += Math.abs(f(x, y) - f(x + 1, y)) + Math.abs(f(y, x) - f(y, x + 1)); return s; };
  const inside = Math.max(...Array.from({ length: n - 1 }, (_, x) => step(x)));
  return step(n - 1) > inside * 1.05 + 0.01;
});
check("A4. tiles meet themselves with no seam", torn.length === 0, torn.join());
check("A5. a spectrum's colours come in bar order, darkened, at its strength", spectrumCss({ ...FIRST_SPECTRUM, dark: 0, stops: [{ c: "#ffffff", at: 1 }, { c: "#ff0000", at: 0 }] }, 0.5) === "linear-gradient(90deg, rgba(255, 0, 0, 0.5) 0%, rgba(255, 255, 255, 0.5) 100%)" && colourAt([{ c: "#000000", at: 0 }, { c: "#ffffff", at: 1 }], 0.5) === "#808080");
check("A6. the shelf drops what is not a paint", shelfOf({ mine: [FIRST_SPECTRUM, 3, null, { kind: "x" }], pad: "7" }).mine.length === 1);

const BASE = process.argv[2]?.replace(/\/$/, "");
if (!BASE) done();

/* ------------------------------------------------------------------ part B */
const { browser, page, errors, shoot, rectOf } = await openPanel(BASE, process.argv[3] ?? null, { kept: false });
const P = "[data-agents-left] ";
const box = page.locator(P + "[data-terminal-line]");
const ground = (sel = P + "[data-void-type-box]") => page.locator(sel).first().evaluate((e) => getComputedStyle(e).backgroundImage);
const key = (id) => page.locator(`[data-small-wheel] [data-shard="${id}"]`).click();
const back = () => page.locator("[data-small-wheel-middle]").click();
const kept = () => page.evaluate(() => JSON.parse(localStorage.getItem("polio.noteBox.v2") ?? "{}").paint);
const inside = (r) => r.x >= 0 && r.y >= 0 && r.r <= 1500 && r.b <= 950;
const LONG = "a very long prompt that goes on and on until it rises over the line ".repeat(9);
try {
  await box.click(); await page.keyboard.type(LONG); await page.waitForTimeout(400);
  check("B1. a long prompt starts on the plain ground", (await ground()) === "none");
  await box.click({ button: "right" });
  await key("ground");
  const ring = await page.$$eval("[data-small-wheel] [data-shard]", (els) => els.map((e) => e.getAttribute("aria-label")));
  check("B2. the wheel's Ground is a ring: Plain, Spectrum, Texture, Mine", ring.join() === "Plain,Spectrum,Texture,Mine", ring.join());
  await shoot("1-ring");

  await key("spectrum"); await page.waitForTimeout(300);
  check("B3. looking changes nothing yet", (await ground()) === "none");
  await page.locator('[data-texmake-ready="Dusk"]').click();
  const dusk = await ground();
  check("B3. a spectrum is behind the long prompt at once", /^linear-gradient/.test(dusk), dusk.slice(0, 80));
  check("B3. the prompt is still there, still over the line", (await box.inputValue()) === LONG);
  const b = await rectOf("[data-texmake-bar]");
  await page.mouse.click(b.x + b.w * 0.5, b.y + b.h / 2);
  check("B4. a press on the bar adds a colour", (await page.locator("[data-texmake-stop]").count()) === 5);
  const s = await rectOf('[data-texmake-stop="4"]');
  await page.mouse.move(s.x + s.w / 2, s.y + s.h / 2); await page.mouse.down(); await page.mouse.move(b.x + b.w * 0.8, b.y + 8, { steps: 6 }); await page.mouse.up();
  const at = (await kept()).stops[4].at;
  check("B4. and it slides along it", Math.abs(at - 0.8) < 0.03, String(at));
  await page.locator('[data-texmake="spectrum"] [data-huefont-hex]').fill("#00ff88");
  check("B4. its colour is his to pick", (await kept()).stops[4].c === "#00ff88");
  check("B5. the maker stands whole inside the window", inside(await rectOf("[data-small-wheel-tag]")), JSON.stringify(await rectOf("[data-small-wheel-tag]")));
  await shoot("2-spectrum");
  await page.locator("[data-texmake-keep]").click();

  await back(); await key("texture"); await page.waitForTimeout(300);
  for (const k of ["scales", "weave", "cracks", "marble"]) { await page.locator(`[data-texmake-pattern="${k}"]`).click(); await shoot(`3-${k}`); }
  check("B6. a texture is behind the long prompt at once", /^url\("data:image\/png/.test(await ground()));
  const m0 = await ground(); await page.locator("[data-texmake-again]").click();
  check("B6. the dice make another one", (await ground()) !== m0);
  await page.locator('[data-texmake-pattern="draw"]').click(); await page.waitForTimeout(200);
  const pad = await rectOf("[data-texmake-pad]");
  const before = (await kept()).draw;
  await page.locator('[data-texmake-colour="2"]').click();
  await page.mouse.move(pad.x + 6, pad.y + 6); await page.mouse.down(); await page.mouse.move(pad.r - 6, pad.b - 6, { steps: 2 }); await page.mouse.up();
  const drawn = (await kept()).draw;
  check("B7. he paints his own tile, a quick stroke with no gaps", Array.from({ length: 16 }, (_, i) => drawn[i * 17]).join("") === "2".repeat(16) && drawn !== before, drawn);
  check("B7. the maker with the pad stands whole inside the window", inside(await rectOf("[data-small-wheel-tag]")), JSON.stringify(await rectOf("[data-small-wheel-tag]")));
  await shoot("4-draw");
  await page.locator("[data-texmake-keep]").click();
  await page.locator('[data-texmake-pattern="dots"]').click(); await page.locator('[data-texmake-pattern="draw"]').click();
  check("B7. looking at another pattern loses no drawing", (await kept()).draw === drawn);
  await back(); await key("mine"); await page.waitForTimeout(200);
  check("B8. Mine holds both he kept", (await page.locator("[data-texmake-mine]").count()) === 2);
  await page.locator('[data-texmake-mine="spectrum"]').click();
  check("B8. a press wears one again", /^linear-gradient/.test(await ground()));
  await page.locator('[data-texmake-mine="texture"]').click();
  await shoot("5-mine");
  await page.keyboard.press("Escape");

  /* It keeps. */
  await page.reload(); await page.locator("[data-agents-key]").first().waitFor({ timeout: 60_000 });
  if (!(await box.count())) await page.locator("[data-agents-key]").first().click();
  await box.waitFor({ timeout: 60_000 }); await page.waitForTimeout(1500);
  await box.click(); await page.keyboard.press("Control+a"); await page.keyboard.type(LONG); await page.waitForTimeout(500);
  check("B9. after a reload it is still behind a long prompt", /^url\("data:image\/png/.test(await ground()) && (await kept()).draw === drawn);
  await shoot("6-after-reload");
  await page.keyboard.press("Control+a"); await page.keyboard.press("Delete");
  await page.keyboard.type("a note for the ground"); await page.keyboard.press("Enter"); await page.waitForTimeout(1500);
  const r = await rectOf(P + "[data-void-type-box]");
  await page.mouse.move(1000, 300); await page.mouse.move(r.x + 30, r.b - 8, { steps: 4 }); await page.mouse.move(r.x + 40, r.b - 10, { steps: 2 });
  await page.locator("[data-note-stack]").waitFor({ timeout: 5000 }); await page.waitForTimeout(1200);
  check("B10. the notes stand on it too", /^url\("data:image\/png/.test(await ground("[data-note-stack]")));
  await shoot("7-notes");
  await box.click({ button: "right" }); await key("ground"); await key("plain"); await page.locator("[data-notes-ground-pick='#0d1a14']").click();
  check("B11. Plain takes it off; Mine still holds both", (await kept()) === null && (await page.evaluate(() => JSON.parse(localStorage.getItem("polio.texmake.v1")).mine.length)) === 2);
  check("B12. no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} catch (e) { check("the run", false, String(e).slice(0, 600)); await shoot("stopped"); }
await browser.close();
done();
