/**
 * 📑 PROPERPAGES 2 in the Builder (J, 11 Dec: "i shouldnt be seeing this screens page or the cycler in the top bar if im
 * not in a website or putting interfaces on a board"): the Screens page, the build cycle and the page chips show on a
 * website or a board with interfaces on it and nowhere else; in an empty board's place what he last used opens.
 *
 *   node tests/screensgate.mjs [url] [shots folder]
 * Covers: src/features/home/boardShows.ts, src/features/studio/page/head.tsx, src/features/builds/switcher/CycleSwitch.tsx
 */
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";

const BASE = (process.argv[2] ?? "http://localhost:3765").replace(/\/$/, ""), SHOTS = process.argv[3] ?? null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const browser = await chromium.launch({ args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1500, height: 950 } });
page.setDefaultTimeout(150_000);
page.setDefaultNavigationTimeout(180_000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.route(/^http:\/\/127\.0\.0\.1:47821\/.*/, (r) => r.fulfill({ status: 404, body: "" }));
await page.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));

/** The bar and the board as J sees them. */
const see = () => page.evaluate(() => {
  const seen = (s) => [...document.querySelectorAll(s)].some((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility === "visible" && !(e.closest("[data-studio-pane]") && document.querySelector("[data-workspace-pages]")); /* a workspace page stands over the whole pane */ });
  const centre = document.querySelector("[data-topbar-centre]");
  const kids = centre ? [...centre.querySelectorAll("button, .bg-border")].filter((e) => e.getBoundingClientRect().width > 0).map((e) => e.getBoundingClientRect()) : [];
  let gap = 0; kids.sort((a, b) => a.left - b.left).reduce((p, r) => { gap = Math.max(gap, r.left - p); return Math.max(p, r.right); }, kids[0]?.right ?? 0);
  return { home: !!document.querySelector("[data-home-layer]"), cycle: seen("[data-build-cycle]"), chips: seen("[data-page-strip]"), hop: seen("[data-kind-hop]"), screens: seen("[data-iface-board-label]"), frame: seen("[data-frame]"), pages: !!document.querySelector("[data-workspace-pages]"), gap: Math.round(gap) };
});
const quiet = (s) => !s.cycle && !s.chips && !s.hop && !s.screens && !s.frame;
const on = (id) => page.evaluate((id) => document.querySelector(`[data-workspace-page="${id}"]`) !== null, id);
const home = async (up) => { await page.evaluate((up) => window.__home[up ? "open" : "leave"](), up); await page.waitForTimeout(300); };
const active = (id) => page.waitForFunction((id) => JSON.parse(localStorage.getItem("builder.builds") ?? "{}").state?.activeId === id, id);
const shot = (n) => (SHOTS ? page.screenshot({ path: `${SHOTS}/${n}.png` }) : null);

try {
  const NOW = Date.now();
  await page.goto(`${BASE}/builds`, { waitUntil: "domcontentloaded" });
  await page.evaluate((NOW) => {
    localStorage.clear();
    localStorage.setItem("polio.helper.seen", "1");
    const env = (s) => JSON.stringify({ state: s, version: 0 });
    const doc = (name, nodes) => env({ brief: { name }, pages: [{ id: "page_home", name: "Home", path: "/", prompt: "", scroll: "inherit" }], activePageId: "page_home", groups: [], selection: [], threads: [], spaces: [], shapes: [], nodes });
    const part = { id: "n1", pageId: "page_home", featureId: "prose", label: "n1", prompt: "", content: "words", data: "", x: 40, y: 40, w: 200, h: 40, groupId: null, options: {}, priority: "must", custom: false };
    localStorage.setItem("builder.builds", env({ projects: [
      { id: "a", name: "Sol face", updatedAt: NOW }, { id: "e", name: "Bare screens", updatedAt: NOW - 1e5, kind: "interface" }, { id: "f", name: "Full screens", updatedAt: NOW - 2e5, kind: "interface" },
    ], activeId: "e" }));
    localStorage.setItem("builder.studio", doc("Bare screens", []));
    localStorage.setItem("builder.doc:e", doc("Bare screens", []));
    localStorage.setItem("builder.doc:a", doc("Sol face", [part]));
    localStorage.setItem("builder.doc:f", doc("Full screens", [part]));
  }, NOW);
  await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.__home && !!window.__homefall);
  await page.locator("[data-home-key]").first().waitFor();
  await page.waitForTimeout(2500);

  let s = await see();
  check("on Home: no cycle, no page chips, no Screens page", s.home && quiet(s), JSON.stringify(s));
  check("and the bar keeps no empty place for them", s.gap <= 24, `widest gap ${s.gap}px`);
  check("Home does not list the empty board as open", !(await page.locator("[data-home-layer]").innerText()).includes("Bare screens") || (await page.locator("[data-home-close]").count()) === 0);
  await shot("home");

  /* Nothing used yet and an empty Interface under Home: the cards a sandbox opens from. */
  await home(false);
  let flashed = false;
  for (let i = 0; i < 14; i++) { const x = await see(); flashed ||= x.screens || x.frame || x.cycle; await page.waitForTimeout(90); }
  await page.waitForTimeout(900);
  s = await see();
  check("the empty Screens page never shows, not even for a moment", !flashed && quiet(s), JSON.stringify(s));
  check("with nothing used yet, the mod's page (where a sandbox opens) stands there", s.home && /lives on your PC/.test(await page.locator("[data-home-layer]").innerText()));

  /* He uses a page, goes Home, and leaves Home again: that page, not the empty board. */
  await page.evaluate(() => { const a = document.createElement("a"); a.href = "/research"; a.textContent = "go"; document.body.append(a); a.click(); a.remove(); });
  await page.locator('[data-workspace-page="/research"]').waitFor();
  await page.waitForTimeout(500);
  s = await see();
  check("on a workspace page the cycle is gone too", s.pages && quiet(s), JSON.stringify(s));
  await home(true);
  s = await see();
  check("Home opens over the page, with one × to go back", s.home && !s.pages && (await page.locator("[data-home-close]").count()) === 1 && (await page.locator("[data-workspace-pages-back]").count()) === 0, JSON.stringify(s));
  await page.locator("[data-home-close]").click();
  await page.waitForTimeout(1800);
  check("leaving Home opens what he last used", await on("/research"), JSON.stringify(await see()));

  /* A website, and interfaces on a board: both back, with the cycle. */
  for (const [id, name] of [["a", "a website"], ["f", "a board with interfaces on it"]]) {
    await home(true);
    const up = page.locator("[data-hub-mod-back]").first();
    if (await up.count()) await up.click();
    await page.locator("[data-home-layer]").getByText(id === "a" ? "Sol face" : "Full screens").first().click();
    await active(id);
    await page.waitForTimeout(1800);
    s = await see();
    check(`${name}: its board and the cycle show`, !s.home && s.cycle && s.frame && (id === "a" ? s.chips : s.screens), JSON.stringify(s));
    await shot(id === "a" ? "site" : "screens");
  }
  /* Emptied by hand, the board he is working on stays. */
  /* The kept copy in localStorage is a stub without its parts (the whole board is in the browser's database), so the empty lists are said. */
  await page.evaluate(() => window.__studioLoadDoc({ ...JSON.parse(localStorage.getItem("builder.doc:e")).state, nodes: [], shapes: [], spaces: [], groups: [] }));
  await page.waitForTimeout(1500);
  s = await see();
  check("emptied while he is on it, the board stays", s.cycle && s.screens, JSON.stringify(s));
  await home(true);
  s = await see();
  check("back on Home they are gone again", quiet(s), JSON.stringify(s));
  /* Nothing used last but a kept sandbox: it opens, where the empty board would have stood. */
  await page.evaluate(() => {
    localStorage.removeItem("polio.workspace.last");
    localStorage.setItem("polio.scene.index.v1", JSON.stringify([{ id: "scene-old", name: "Old", at: 1, main: "http://127.0.0.1:47821/models/file?project=lanterns&path=old.glb" }, { id: "scene-new", name: "Spider", at: 9, main: "http://127.0.0.1:47821/models/file?project=lanterns&path=spider.glb" }]));
  });
  await home(false);
  await page.waitForFunction(() => window.__workspace?.who() === "model").catch(() => {});
  s = await see();
  const last = await page.evaluate(() => JSON.parse(localStorage.getItem("polio.workspace.last") ?? "null"));
  check("with no last thing, his newest sandbox opens", !s.home && quiet(s) && last?.kind === "model" && /spider\.glb/.test(last.url ?? ""), JSON.stringify({ ...s, last, board: await page.evaluate(() => window.__boardShows()) }));
  const flips = await page.evaluate(() => window.__boardShows().flips);
  check("the board comes and goes only as he moves, never flickering", flips <= 8, `${flips} changes`);
  check("no page errors", errors.length === 0, errors.join(" | ").slice(0, 300));
} catch (e) { check("ran to the end", false, e.message.slice(0, 500)); await shot("failed"); }
await browser.close();
console.log(results.filter(Boolean).length + "/" + results.length + " passed");
process.exit(results.every(Boolean) ? 0 : 1);
