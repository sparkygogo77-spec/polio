#!/usr/bin/env node
/**
 * 🪟 WORKSPACE5 (J, 1 Dec 2026, looking at nine model columns side by side: "I only want THREE on one screen max, and
 * the others need to be off in the distance, barely visible when you're focused on the main one; every action is for
 * the focused one; to view or manipulate another you cycle to it and put it in focus so it has most of the view").
 *
 * Nine models in the workspace:
 *   1. three stand on screen at most (the rest are not drawn)
 *   2. the one in front takes most of the view; the two beside it stand far back (small, dim)
 *   3. actions reach only the one in front: the controls and the console's model are its own; the wheel over it
 *      zooms it, the wheel over a far one turns the ring instead of touching that one
 *   4. Alt + → turns the ring one step (the next one comes to the front, the order round the ring kept)
 *   5. a press on a far one brings it to the front
 *   6. the ones not in front stop their render loops (the front one keeps ticking)
 * Three pages in the workspace (tabs):
 *   7. one page drawn, the tabs either side far back as cards, Alt + → brings the next page to the front
 *
 *   npx next dev --webpack -p 3332
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/workspace5.mjs http://localhost:3332
 *
 * Red on base (1, 2, 4, 6, 7), green on the branch.
 * Covers: src/core/ui/focusRing.ts, src/features/models/split/SplitStage.tsx, src/features/models/float/store.ts,
 * src/features/models/float/FloatModels.tsx, src/features/models/viewer.ts, src/features/agents/pages/PagesHost.tsx
 */
import { chromium } from "playwright-core";
import { readBoard, seedBoard } from "./lib/board.mjs";
import { checker } from "./header-lib.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3332").replace(/\/$/, "");
const { check, done } = checker();
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1500, height: 950 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));

/* What of each column shows: on screen, not hidden, not see-through. */
const seen = () => page.evaluate(() => {
  const row = document.querySelector("[data-split-row]")?.getBoundingClientRect();
  return [...document.querySelectorAll("[data-split-col]")].map((el) => {
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    const on = cs.visibility !== "hidden" && +cs.opacity > 0.02 && r.width > 4 && r.right > (row?.left ?? 0) + 2 && r.left < (row?.right ?? innerWidth) - 2;
    return { key: el.getAttribute("data-split-col"), on, w: Math.round(r.width), share: row ? r.width / row.width : 0, opacity: +(+cs.opacity).toFixed(2), x: Math.round(r.left + r.width / 2) };
  });
});
const ids9 = () => page.evaluate(() => window.__floatModels.columns().columns.map((c) => c.id));
const widest = async () => { const s = await seen(); const top = s.filter((c) => c.on).sort((a, b) => b.w - a.w)[0]; return top?.key?.slice(2) ?? null; };
/* The one in front, once the move has settled (headless runs slowly with nine views): the widest on screen, when it is the store's middle one. */
const frontId = async () => {
  for (let i = 0; i < 20; i++) {
    const [w, mid] = await Promise.all([widest(), page.evaluate(() => { const c = window.__floatModels.columns().columns; return c[Math.floor(c.length / 2)]?.id ?? null; })]);
    if (w && w === mid) return w;
    await page.waitForTimeout(250);
  }
  return widest();
};

try {
  /* The saved board (openBoard waits for a quiet network, which a busy dev server never gives): seeded, then opened. */
  await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 180_000 });
  await seedBoard(page, readBoard("solface"));
  await page.goto(`${BASE}/builder`, { waitUntil: "load", timeout: 180_000 });
  await page.waitForFunction(() => !!window.__floatModels, null, { timeout: 90_000 });
  const ids = await page.evaluate(() => window.__floatModels.add(Array.from({ length: 9 }, (_, i) => ({ name: `Lantern ${i + 1}`, url: `/models/dark_lantern.glb?n=${i + 1}`, ext: "glb" }))));
  await page.evaluate((x) => window.__floatModels.takes(x), ids);
  await page.waitForFunction(() => document.querySelectorAll("[data-split-col]").length >= 8, null, { timeout: 30_000 });
  await page.waitForTimeout(4000);

  /* 1. Three at most. */
  let s = await seen();
  const onScreen = s.filter((c) => c.on);
  check("1. nine models open: three on screen at most", s.length === 9 && onScreen.length <= 3 && onScreen.length >= 1, JSON.stringify({ columns: s.length, on: onScreen.length }));

  /* 2. The front one has most of the view; the others far back. */
  const sorted = onScreen.slice().sort((a, b) => b.w - a.w);
  const [big, ...rest] = sorted;
  check("2. the one in front takes most of the view, the ones beside it small and dim",
    !!big && big.share >= 0.6 && big.opacity === 1 && rest.every((c) => c.w < big.w * 0.6 && c.opacity < 0.6),
    JSON.stringify(sorted.map((c) => ({ share: +c.share.toFixed(2), opacity: c.opacity }))));

  /* 3. Actions for the front one only. */
  const front = await frontId();
  const order = await ids9();
  const feet = await page.evaluate(() => [...document.querySelectorAll("[data-split-host]")].filter((h) => h.querySelector("[data-model-board-foot]")).map((h) => h.getAttribute("data-split-host")));
  const focused = await page.evaluate(() => window.__floatModels.focused());
  const dist = (id) => page.evaluate((x) => { const c = window.__floatModels.camera(x); return c ? JSON.stringify(c) : null; }, id);
  const frontBox = await page.locator(`[data-split-col="m:${front}"]`).boundingBox();
  const camBefore = await dist(front);
  await page.mouse.move(frontBox.x + frontBox.width / 2, frontBox.y + frontBox.height / 2);
  await page.mouse.wheel(0, 240);
  await page.waitForTimeout(500);
  const camAfter = await dist(front);
  const stillFront = await frontId();
  check("3a. the controls and the console's model are the front one's only; the wheel over it zooms it",
    feet.length === 1 && feet[0] === front && focused === front && camAfter !== camBefore && stillFront === front, JSON.stringify({ feet, focused, front, zoomed: camAfter !== camBefore }));
  s = await seen();
  const right = s.filter((c) => c.on && c.key.slice(2) !== front).sort((a, b) => b.x - a.x)[0];
  const rightId = right?.key.slice(2);
  const camFar = rightId ? await dist(rightId) : null;
  await page.mouse.move(right ? right.x : 1480, 475);
  await page.waitForTimeout(500);
  await page.mouse.wheel(0, 120);
  await page.waitForTimeout(900);
  const afterWheel = await frontId();
  check("3b. the wheel over a far one turns the ring toward it and does not zoom it",
    !!rightId && afterWheel === rightId && (await dist(rightId)) === camFar, JSON.stringify({ right: rightId, front: afterWheel }));

  /* 4. Alt + → turns one step, keeping the order round the ring. */
  const before = await frontId();
  await page.mouse.move(750, 30);
  await page.keyboard.press("Alt+ArrowRight");
  await page.waitForTimeout(900);
  const after = await frontId();
  const ring = (a) => { const i = order.indexOf(a); return order[(i + 1) % order.length]; };
  check("4. Alt + → brings the next one round the ring to the front", !!before && after === ring(before), JSON.stringify({ before, after, want: before && ring(before) }));

  /* 5. A press on a far one brings it to the front. */
  s = await seen();
  const left = s.filter((c) => c.on && c.key.slice(2) !== after).sort((a, b) => a.x - b.x)[0];
  const leftId = left?.key.slice(2);
  if (leftId) await page.mouse.click(left.x, 475);
  await page.waitForTimeout(900);
  const pressed = await frontId();
  check("5. a press on a far one brings it to the front", !!leftId && pressed === leftId && (await page.evaluate(() => window.__floatModels.focused())) === leftId, JSON.stringify({ left: leftId, front: pressed }));

  /* 6. Only the front one keeps its loop. */
  await page.waitForTimeout(2500);
  const ticks = () => page.evaluate((all) => Object.fromEntries(all.map((id) => [id, window.__floatModels.engine(id)?.ticks ?? 0])), ids);
  const t0 = await ticks();
  await page.waitForTimeout(1500);
  const t1 = await ticks();
  const busy = ids.filter((id) => t1[id] > t0[id]);
  check("6. the ones not in front stop their render loops; the front one ticks", busy.length === 1 && busy[0] === pressed, JSON.stringify({ busy: busy.map((id) => order.indexOf(id)), front: order.indexOf(pressed) }));

  /* 7. Pages: one in front, the rest far back, Alt + → turns. */
  await page.evaluate(() => window.__floatModels.takes([]));
  await page.evaluate(() => {
    localStorage.setItem("polio.workspace.pages", JSON.stringify({ tabs: [{ path: "/account", title: "Account" }, { path: "/showcase", title: "Showcase" }, { path: "/choices-lab", title: "Choices lab" }], active: "/showcase", shown: true, opened: 0 }));
  });
  await page.reload();
  await page.waitForSelector("[data-workspace-pages]", { timeout: 60_000 });
  await page.waitForTimeout(1500);
  const pages = () => page.evaluate(() => ({
    drawn: [...document.querySelectorAll("[data-workspace-page]")].map((e) => e.getAttribute("data-workspace-page")),
    cards: [...document.querySelectorAll("[data-ring-card]")].filter((e) => getComputedStyle(e).visibility !== "hidden").map((e) => ({ path: e.getAttribute("data-ring-card"), opacity: +(+getComputedStyle(e).opacity).toFixed(2) })),
    share: (() => { const p = document.querySelector("[data-workspace-page]")?.getBoundingClientRect(), h = document.querySelector("[data-workspace-pages]")?.getBoundingClientRect(); return p && h ? +(p.width / h.width).toFixed(2) : 0; })(),
  }));
  const p0 = await pages();
  await page.mouse.move(750, 400);
  await page.keyboard.press("Alt+ArrowRight");
  await page.waitForTimeout(800);
  const p1 = await pages();
  check("7. three pages: one drawn in front with most of the view, two far back, Alt + → brings the next",
    p0.drawn.length === 1 && p0.drawn[0] === "/showcase" && p0.cards.length === 2 && p0.cards.every((c) => c.opacity < 0.6) && p0.share >= 0.6 && p1.drawn[0] === "/choices-lab",
    JSON.stringify({ p0, after: p1.drawn }));

  check("8. no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} finally {
  await browser.close();
}
done();
