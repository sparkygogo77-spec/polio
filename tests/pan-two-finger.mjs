/**
 * 🖐️ PAN: TWO FINGERS MOVE ROUND THE WORKSPACE.
 *
 * J (24 Nov 2026): "my workspace should be traversable or draggable when
 * just 2 finger dragging like regular scrolling on a website but not
 * limited to just up and down but side to side full action as well".
 *
 * Held here, on a real Builder, with real input (Playwright's wheel and
 * Chrome's own touch events, not a dispatched event the browser ignores):
 *
 *   · a trackpad's diagonal two-finger drag moves the board across AND
 *     down, both ways (before: only the bigger of the two moved);
 *   · a pinch (ctrl+wheel) zooms about the pointer: the page point under it
 *     stays under it (before: about the board's corner);
 *   · a wheel over something inside the board that scrolls on its own
 *     scrolls that, and the board stays put;
 *   · two fingers on a touch screen pan, and spreading them zooms in;
 *   · a plain mouse wheel still scrolls the pane down and nothing across.
 *
 *   node tests/pan-two-finger.mjs http://127.0.0.1:3167
 */
import { existsSync } from "node:fs";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const URL_ = process.argv[2] ?? "http://127.0.0.1:3167";
const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
const results = [];
const check = (name, ok, detail = "") => {
  results.push(ok === true);
  console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`);
};
const near = (a, b, e = 2) => Math.abs(a - b) <= e;
const f2 = (v) => +v.toFixed(2);

const node = (id, x, y, w, h, bg) => ({
  id, pageId: "page_home", featureId: "box", label: id, prompt: "", content: "", data: "", x, y, w, h, groupId: null, options: {},
  priority: "must", custom: false, glyph: null, hue: null, locked: false, link: null, colour: { bg }, font: null,
  anim: null, animSpeed: 1, animDelay: 0, animEase: "smooth", aura: null, auraSize: 1, auraStyle: "glow", texture: null, sketch: null,
  radius: 20, edge: { width: 4, style: "solid", colour: "rgb(26, 15, 11)" },
});
/* A tall page, so the pane has room to scroll both ways. */
const doc = JSON.stringify({ state: {
  pages: [{ id: "page_home", name: "Home", path: "/", prompt: "", scroll: "inherit" }],
  nodes: [node("a", 304, 200, 240, 88, "rgb(166, 216, 111)"), node("b", 704, 1400, 200, 120, "rgb(120, 180, 240)"), node("c", 304, 3000, 240, 88, "rgb(240, 180, 120)")],
  groups: [], shapes: [], format: {}, brief: { name: "PAN", gimmick: "", master: "" },
  frameWidth: 1440, activePageId: "page_home", trail: [], swept: 999,
}, version: 0 });

const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
const ctx = await browser.newContext({ viewport: { width: 1523, height: 1000 }, deviceScaleFactor: 1, hasTouch: true });
await ctx.addInitScript((d) => { if (!sessionStorage.getItem("seeded")) { localStorage.setItem("builder.studio", d); sessionStorage.setItem("seeded", "1"); } }, doc);
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.goto(`${URL_}/builder`, { waitUntil: "networkidle" });
await page.waitForSelector("[data-frame]", { timeout: 60000 });
await page.waitForTimeout(2500);

/** Where the frame is on screen and how big, and how far down the pane is. */
const view = () => page.evaluate(() => {
  const r = document.querySelector("[data-frame]").getBoundingClientRect();
  const pane = document.querySelector("[data-studio-pane]");
  return { x: r.left, y: r.top, z: r.width / 1440, top: pane.scrollTop };
});
const settle = () => page.waitForTimeout(250);
const setTop = async (t) => { await page.evaluate((t) => { document.querySelector("[data-studio-pane]").scrollTop = t; }, t); await settle(); };
/* A spot on bare page, inside the pane and the frame, right of every part (they end at page x 904). */
const spot = () => page.evaluate(() => { const r = document.querySelector("[data-studio-pane]").getBoundingClientRect(); const f = document.querySelector("[data-frame]").getBoundingClientRect(); const z = f.width / 1440; return { x: Math.min(f.left + 1200 * z, r.right - 60), y: r.top + r.height / 2 }; });

/* 1. A diagonal two-finger drag (mostly down, a little across): both move. */
{
  await setTop(600);
  const s = await spot();
  await page.mouse.move(s.x, s.y);
  const v0 = await view();
  await page.mouse.wheel(60, 80); await settle();
  const v1 = await view();
  check("a mostly-down diagonal drag moves the board across", near(v1.x - v0.x, -60), `frame moved ${f2(v1.x - v0.x)} across, wanted -60`);
  check("…and down", near(v1.top - v0.top, 80), `pane moved ${v1.top - v0.top} down, wanted 80`);
  await page.mouse.wheel(-60, -80); await settle();
  const v2 = await view();
  check("the same drag back brings it back, both ways", near(v2.x, v0.x) && near(v2.top, v0.top), `frame ${f2(v2.x)} / ${f2(v0.x)}, pane ${v2.top} / ${v0.top}`);
}

/* 2. Mostly across, a little down: both move too (before: the down was dropped). */
{
  const v0 = await view();
  await page.mouse.wheel(80, 50); await settle();
  const v1 = await view();
  check("a mostly-across diagonal drag moves the board across and down", near(v1.x - v0.x, -80) && near(v1.top - v0.top, 50), `across ${f2(v1.x - v0.x)}, down ${v1.top - v0.top}`);
  await page.mouse.wheel(-80, -50); await settle();
}

/* 3. A plain mouse wheel (no across): the pane scrolls down, nothing goes across. */
{
  const v0 = await view();
  await page.mouse.wheel(0, 100); await page.waitForTimeout(600);
  const v1 = await view();
  check("a mouse wheel still scrolls the pane down and nothing across", v1.top > v0.top && near(v1.x, v0.x, 0.5), `down ${v1.top - v0.top}, across ${f2(v1.x - v0.x)}`);
}

/* 4. ctrl+wheel (a pinch): zooms about the pointer. */
{
  await setTop(600);
  const s = await spot();
  const p = { x: s.x - 200, y: s.y + 60 };
  await page.mouse.move(p.x, p.y);
  const v0 = await view();
  const at0 = { x: (p.x - v0.x) / v0.z, y: (p.y - v0.y) / v0.z };
  await page.keyboard.down("Control");
  await page.mouse.wheel(0, -100);
  await page.keyboard.up("Control");
  await page.waitForTimeout(500);
  const v1 = await view();
  const at1 = { x: (p.x - v1.x) / v1.z, y: (p.y - v1.y) / v1.z };
  check("ctrl+wheel zooms in", v1.z > v0.z * 1.03, `zoom ${f2(v0.z)} → ${f2(v1.z)}`);
  check("…about the pointer: the page point under it stays under it", near(at1.x, at0.x, 2) && near(at1.y, at0.y, 2), `page point ${[at0.x, at0.y].map(f2)} → ${[at1.x, at1.y].map(f2)}`);
  /* A small pinch step is its share of a zoom (Chrome sends a pinch as scale = e^(-deltaY/100)), not a whole 8% notch. */
  const z1 = v1.z;
  await page.keyboard.down("Control");
  await page.mouse.wheel(0, 4);
  await page.keyboard.up("Control");
  await page.waitForTimeout(400);
  const v2 = await view();
  check("a 4px pinch step zooms out about 4% (not a whole 8% notch)", near(v2.z / z1, Math.exp(-0.04), 0.004), `zoom ${f2(z1)} → ${v2.z.toFixed(4)}, ratio ${(v2.z / z1).toFixed(4)}`);
  await page.evaluate(() => window.__studioZoom?.("fit")); await page.waitForTimeout(600);
}

/* 5. A wheel over something inside the board that scrolls on its own. */
{
  await setTop(600);
  const s = await spot();
  await page.evaluate(({ x, y }) => {
    const board = document.querySelector("[data-studio-pane] [data-board-tool]");
    const r = board.getBoundingClientRect();
    const box = document.createElement("div");
    box.id = "pan-own-scroll";
    box.style.cssText = `position:absolute;left:${x - r.left - 100}px;top:${y - r.top - 100}px;width:200px;height:200px;overflow:auto;background:#222;z-index:50`;
    box.innerHTML = `<div style="width:900px;height:900px"></div>`;
    box.addEventListener("pointerdown", (e) => e.stopPropagation());
    board.appendChild(box);
  }, s);
  await settle();
  await page.mouse.move(s.x, s.y);
  const v0 = await view();
  await page.mouse.wheel(60, 20); await settle();
  const v1 = await view();
  const own = await page.evaluate(() => { const b = document.getElementById("pan-own-scroll"); return { l: b.scrollLeft, t: b.scrollTop }; });
  check("a wheel over a scrolling box inside the board scrolls that box", own.l > 0, `box scrolled ${own.l} across, ${own.t} down`);
  check("…and the board stays put", near(v1.x, v0.x, 0.5) && near(v1.top, v0.top, 0.5), `board across ${f2(v1.x - v0.x)}, down ${v1.top - v0.top}`);
  await page.evaluate(() => document.getElementById("pan-own-scroll")?.remove());
}

/* 6. Two fingers on a touch screen: a slide pans, a spread zooms in. */
{
  await setTop(600);
  const cdp = await ctx.newCDPSession(page);
  const s = await spot();
  const touch = (type, pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i + 1 })) });
  const a = [s.x - 60, s.y], b = [s.x + 60, s.y];
  const v0 = await view();
  await touch("touchStart", [a]);
  await touch("touchStart", [a, b]);
  for (let i = 1; i <= 8; i++) await touch("touchMove", [[a[0] + 5 * i, a[1] - 5 * i], [b[0] + 5 * i, b[1] - 5 * i]]);
  await touch("touchEnd", []);
  await settle();
  const v1 = await view();
  check("two fingers sliding right and up move the board with them", near(v1.x - v0.x, 40, 3) && near(v1.top - v0.top, 40, 3), `across ${f2(v1.x - v0.x)} (want 40), pane down ${v1.top - v0.top} (want 40)`);
  const sel = await page.evaluate(() => (window.__studioHistory?.doc?.().selection ?? []).length);
  check("…and nothing was picked or moved by the first finger", sel === 0, `selection ${sel}`);

  const m = await spot();
  const v2 = await view();
  const at0 = { x: (m.x - v2.x) / v2.z, y: (m.y - v2.y) / v2.z };
  await touch("touchStart", [[m.x - 50, m.y]]);
  await touch("touchStart", [[m.x - 50, m.y], [m.x + 50, m.y]]);
  for (let i = 1; i <= 8; i++) await touch("touchMove", [[m.x - 50 - 5 * i, m.y], [m.x + 50 + 5 * i, m.y]]);
  await touch("touchEnd", []);
  await page.waitForTimeout(500);
  const v3 = await view();
  const at1 = { x: (m.x - v3.x) / v3.z, y: (m.y - v3.y) / v3.z };
  check("spreading two fingers zooms in", v3.z > v2.z * 1.2, `zoom ${f2(v2.z)} → ${f2(v3.z)}`);
  check("…about the point between them", near(at1.x, at0.x, 3) && near(at1.y, at0.y, 3), `page point ${[at0.x, at0.y].map(f2)} → ${[at1.x, at1.y].map(f2)}`);
}

check("no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
await browser.close();
const failed = results.filter((r) => !r).length;
console.log(`\n${failed ? `${failed} FAILED` : "all good"} — ${results.length - failed}/${results.length}`);
process.exit(failed ? 1 : 0);
