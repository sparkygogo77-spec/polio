#!/usr/bin/env node
/**
 * 🎭 DOOMSKIN: the skin editor. First the sums (no browser): every design is a whole 64 x 64 skin, painting stays where it
 * should, old files open. Then, given an address, the page itself: opens a file, paints on the body and on the flat skin,
 * undoes, keeps it over a reload, saves a file that opens again, and nothing overlaps at 1400, 900 or 620 wide.
 *
 *   node tests/doomskin.mjs                                  (sums only)
 *   node --import ../shared/pw-args.mjs tests/doomskin.mjs http://localhost:3777 [picture folder]
 */
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { SIDES, mirrorOf, parts, rectOf, spotAt } from "../src/features/skins/layout.ts";
import { BARE, blank, colourAt, dab, fromPicture, line, looksSlim, toSave } from "../src/features/skins/pixels.ts";

const BASE = process.argv[2], SHOTS = process.argv[3] || "";
let fail = 0;
const ok = (c, m) => { console.log(`${c ? "ok  " : "FAIL"} ${m}`); if (!c) fail++; };
const root = new URL("..", import.meta.url), file = (p) => readFileSync(new URL(p, root));
const raw = async (buf) => { const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { data: new Uint8ClampedArray(data), w: info.width, h: info.height }; };
const designs = JSON.parse(file("src/features/skins/designs.json"));

/* ---- sums ---- */
{
  const owned = new Map(); let twice = 0, out = 0;
  for (const p of parts()) for (const l of ["base", "over"]) for (const s of SIDES) { const r = rectOf(p, l, s); for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) { if (x > 63 || y > 63) out++; if (owned.has(y * 64 + x)) twice++; owned.set(y * 64 + x, `${p.id} ${l} ${s}`); } }
  ok(!twice && !out && owned.size === 3264, `the map: ${owned.size} pixels, none shared, none off the file`);
  ok([...owned.keys()].every((k) => { const m = mirrorOf(k % 64, Math.floor(k / 64)), b = mirrorOf(...m); return b[0] === k % 64 && b[1] === Math.floor(k / 64); }), "the other half of the other half is where you started");
  ok(designs.length === 9, "nine designs");
  for (const d of designs) { const p = await raw(file(`public/skins/${d.id}.png`)), holes = [...owned].filter(([k, v]) => v.includes(" base ") && p.data[k * 4 + 3] !== 255).length, stray = [...Array(4096).keys()].filter((k) => !owned.has(k) && p.data[k * 4 + 3]).length; ok(p.w === 64 && p.h === 64 && !holes && !stray && !looksSlim(p.data), `${d.name}: a whole skin (${holes} holes, ${stray} stray)`); }
  const o = { tool: "draw", colour: "#ff0000", size: 1, both: false, slim: false, layer: "base" }, b = blank();
  ok(dab(b, 10, 10, o) === 1 && colourAt(b, 10, 10) === "#ff0000", "draw: one pixel");
  ok(dab(b, 40, 10, o) === 0, "painting skin never touches clothes");
  ok(dab(b, 8, 8, { ...o, size: 3, colour: "#00ff00" }) === 4 && colourAt(b, 7, 8) !== "#00ff00", "a wide brush stops at the side's edge");
  ok(dab(b, 44, 20, { ...o, both: true, colour: "#0000ff" }) === 2 && colourAt(b, ...mirrorOf(44, 20)) === "#0000ff" && spotAt(...mirrorOf(44, 20)).part.id === "leftArm", "both halves: the other arm too");
  ok(dab(b, 20, 22, { ...o, tool: "fill", colour: "#123456" }) === 96 && colourAt(b, 19, 22) !== "#123456", "fill: one side, no further");
  dab(b, 10, 10, { ...o, tool: "rub" }); ok(colourAt(b, 10, 10) === "#" + BARE.map((v) => v.toString(16)).join(""), "rubbing skin leaves no hole");
  ok(line(0, 0, 9, 4).length === 10, "a fast stroke has no gaps");
  const old = new Uint8ClampedArray(64 * 32 * 4).fill(0); old.set([9, 8, 7, 255], (20 * 64 + 4) * 4); const up = fromPicture(old, 64, 32);
  ok("px" in up && colourAt(up.px, 23, 52) === "#090807", "an old 64 by 32 file gets its other leg, mirrored");
  ok("wrong" in fromPicture([], 128, 128), "a picture that is no skin is refused");
  const s = toSave(new Uint8ClampedArray(64 * 64 * 4), false); ok(colourAt(s, 10, 10) && !colourAt(s, 42, 10) && !colourAt(s, 0, 0), "saved files have no holes in the skin");
}

/* ---- the page ---- */
if (BASE) {
  const { chromium } = await import("playwright-core"), { describe, overlaps, panelBoxes } = await import("./lib/no-overlap.mjs");
  if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch({ args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  try {
    const ctx = await browser.newContext({ viewport: { width: 1400, height: 950 }, acceptDownloads: true }); await ctx.route(/127\.0\.0\.1:47821|localhost:47821/, (r) => r.abort());
    const page = await ctx.newPage(), errs = []; page.on("pageerror", (e) => errs.push(String(e)));
    const shot = async (n) => { if (SHOTS) await page.screenshot({ path: join(SHOTS, n), timeout: 90000 }).catch((e) => console.log(`     (no picture: ${String(e).split("\n")[0]})`)); };
    const open = async () => { await page.goto(`${BASE}/builder/skins?full=1`, { waitUntil: "load", timeout: 240000 }); await page.waitForSelector("[data-skins]", { timeout: 240000 }); await page.waitForFunction(() => Number(document.querySelector("[data-skins]").dataset.skinVersion) > 0, null, { timeout: 60000 }); await page.waitForTimeout(600); };
    const pixel = (x, y) => page.$eval("[data-skin-flat]", (c, [x, y]) => [...c.getContext("2d").getImageData(x, y, 1, 1).data].join(), [x, y]);
    const flat = async (x, y) => { await page.locator("[data-skin-flat]").scrollIntoViewIfNeeded(); const b = await page.locator("[data-skin-flat]").boundingBox(); return [b.x + ((x + 0.5) / 64) * b.width, b.y + ((y + 0.5) / 64) * b.height]; };
    const press = async (x, y) => { await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.up(); await page.waitForTimeout(250); };
    await open();
    ok(await page.locator("[data-skin-design]").count() === 9 && await page.inputValue("[data-skin-name]") === designs[0].name, `opens on ${designs[0].name}, nine on the shelf`);
    ok(await page.getAttribute("[data-skin-view]", "data-skin-view") === "ready", "he stands there in 3D"); await shot("editor.png");

    const mine = await sharp({ create: { width: 64, height: 64, channels: 4, background: { r: 10, g: 20, b: 30, alpha: 1 } } }).png().toBuffer();
    await page.setInputFiles("[data-skin-file]", { name: "my blue.png", mimeType: "image/png", buffer: mine }); await page.waitForFunction(() => document.querySelector("[data-skin-name]").value === "my blue", null, { timeout: 15000 });
    ok(await pixel(10, 10) === "10,20,30,255", "opens your own file");
    await page.setInputFiles("[data-skin-file]", { name: "big.png", mimeType: "image/png", buffer: await sharp(mine).resize(100, 100).png().toBuffer() }); await page.waitForTimeout(400);
    ok((await page.textContent("[data-skin-say]")).includes("100 by 100") && await pixel(10, 10) === "10,20,30,255", "a picture that is no skin is refused in plain words");

    await page.click('[data-skin-layer="base"]'); await page.fill("[data-skin-colour]", "#ff3300");
    await press(...(await flat(10, 10))); ok(await pixel(10, 10) === "255,51,0,255", "paints on the flat skin");
    await page.focus("[data-skins]"); await page.keyboard.press("Control+z"); await page.waitForTimeout(200); ok(await pixel(10, 10) === "10,20,30,255", "Ctrl+Z takes it back");
    await page.click("[data-skin-redo]"); await page.waitForTimeout(200); ok(await pixel(10, 10) === "255,51,0,255", "Redo puts it on again");
    await page.locator("[data-skin-view]").scrollIntoViewIfNeeded(); const v = await page.locator("[data-skin-view]").boundingBox(), red = () => page.$eval("[data-skin-flat]", (c) => { const d = c.getContext("2d").getImageData(0, 0, 64, 64).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] === 255 && d[i + 1] === 51 && d[i + 2] === 0) n++; return n; });
    const before = await red(); await page.mouse.move(v.x + v.width / 2 - 20, v.y + v.height * 0.5); await page.mouse.down(); await page.mouse.move(v.x + v.width / 2 + 24, v.y + v.height * 0.52, { steps: 5 }); await page.mouse.up(); await page.waitForTimeout(300);
    const after = await red(); ok(after > before + 1, `paints on the body (${before} to ${after} pixels)`);
    await page.mouse.move(v.x + 14, v.y + 30); await page.mouse.down(); await page.mouse.move(v.x + 90, v.y + 30, { steps: 4 }); await page.mouse.up(); ok(await red() === after, "a drag beside him turns him and paints nothing");

    const [dl] = await Promise.all([page.waitForEvent("download", { timeout: 30000 }), page.click("[data-skin-save]")]), saved = await raw(readFileSync(await dl.path()));
    ok(dl.suggestedFilename() === "my-blue.png" && saved.w === 64 && saved.h === 64 && colourAt(saved.data, 10, 10) === "#ff3300" && !saved.data[3], "saves a 64 by 64 skin with the paint on it");
    ok((await page.textContent("[data-skin-say]")).includes("Minecraft Launcher"), "says how to wear it");
    await open(); ok(await page.inputValue("[data-skin-name]") === "my blue" && await pixel(10, 10) === "255,51,0,255", "still there after a reload");
    await page.click('[aria-label="Remove my blue"]'); await page.click("[data-skin-back]"); ok(await page.locator("[data-skin-mine]").count() === 1, "removed, and brought back");
    for (const w of [1400, 900, 620]) {
      await page.setViewportSize({ width: w, height: 950 }); await page.waitForTimeout(500);
      const over = overlaps(await panelBoxes(page, ["shelf", "figure", "tools"].map((n) => [n, `[data-skin-panel="${n}"]`]))), spill = await page.$$eval("[data-skin-panel]", (e) => e.filter((x) => x.scrollWidth > x.clientWidth + 2).map((x) => x.dataset.skinPanel));
      ok(!over.length && !spill.length, `no overlap at ${w} ${describe(over)} ${spill}`); await shot(`editor-${w}.png`);
    }
    ok(!errs.length, `no page errors ${errs.slice(0, 2).join(" | ")}`);
  } finally { await browser.close(); }
}
console.log(fail ? `\n${fail} failed` : "\nall passed");
process.exit(fail ? 1 : 0);
