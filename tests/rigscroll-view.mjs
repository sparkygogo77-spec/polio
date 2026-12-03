/**
 * 🦀 RIGSCROLL in the Builder, on the spider crab and the orb-weaver spider (both from the Helper).
 *
 * J (3 Dec 2026, on spidercrab_clips in Rig mode): "when im hovering a leg here i want it to slowly and carefully select
 * and scroll down and up the leg with my scroll wheel each section being one scroll, i like big sections where i can
 * fully stretch a crabs leg out and Im just having trouble while im in rigging mode i shouldnt be able to ping this its
 * unnecessary I only really want to see the rigging settings"
 *
 * For each creature:
 *   1. Rig opens; the right pane is the rig's own settings only (no World / Creature / Fight, no behaviour pane);
 *   2. a leg is cut in big sections (2 to 5, each at least a tenth of the leg);
 *   3. with the pointer on that leg, the first wheel notch picks the section under it, each notch down walks one
 *      section toward the foot, each notch up one toward the body, and the camera does not zoom;
 *   4. the glow glides to the new section (still moving just after the notch) and settles on its joint;
 *   5. a click on the ground in Rig sends nothing (no "you sent it there" ring); closed, the same click does (control),
 *      and the behaviour pane is back.
 *
 *   node --import "file:///C:/Users/Josh/Downloads/New folder/shared/pw-args.mjs" tests/rigscroll-view.mjs [http://localhost:3395] [shots dir]
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3395").replace(/\/$/, "");
const SHOTS = process.argv[3] ?? null;
const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=";
const MODELS = [
  { name: "spidercrab_clips", path: "creatures/spidercrab/spidercrab_clips.glb" },
  { name: "spider_orb", path: "creatures/spider/orb/spider_orb.glb" },
];
const { check, done } = checker();

const browser = await chromium.launch();
const watchdog = setTimeout(() => { console.log("watchdog: 900 s"); void browser.close(); process.exit(1); }, 900_000);
const errors = [];
let page = null;
/* Each creature on its own fresh Builder (its own browser store), so the Rig key and the pane are its own. */
async function fresh() {
  if (page) await page.context().close();
  page = await (await browser.newContext({ viewport: { width: 1280, height: 760 } })).newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("http://127.0.0.1:47821/**", async (route) => {
    try {
      const r = await fetch(route.request().url(), { headers: { Origin: "https://polio-two.vercel.app" } });
      await route.fulfill({ status: r.status, headers: { "content-type": r.headers.get("content-type") ?? "application/octet-stream", "access-control-allow-origin": "*" }, body: Buffer.from(await r.arrayBuffer()) });
    } catch { await route.abort(); }
  });
  await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
  await seedBoard(page, readBoard("pst"));
  await page.addInitScript(() => { try { localStorage.setItem("polio.rig.guide.v1", "1"); } catch { /* no store */ } });
  await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
  await page.waitForFunction(() => !!window.__home || !!window.__floatModels, null, { timeout: 300_000 });
  await page.evaluate(() => window.__home?.leave?.());
  await page.waitForFunction(() => !!window.__floatModels?.view, null, { timeout: 300_000 });
  await page.waitForTimeout(2000);
}

const R = (fn, ...a) => page.evaluate(([f, a]) => (typeof window.__rig?.[f] === "function" ? window.__rig[f](...a) : "__missing"), [fn, a]);
const shot = async (name) => { if (SHOTS) { mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: join(SHOTS, name) }); } };
const lerp = (a, b, f) => a.map((x, k) => x + (b[k] - x) * f);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

for (const M of MODELS) {
  const tag = M.name;
  await fresh();
  await page.evaluate((src) => window.__floatModels.view(src), { name: M.name, url: H + encodeURIComponent(M.path), ext: "glb" });
  const rigKey = page.locator("[data-model-rig]:visible").first();
  await rigKey.waitFor({ timeout: 300_000 });
  await page.waitForTimeout(3000);
  if ((await rigKey.getAttribute("data-model-rig")) === "on") { await rigKey.click(); await page.waitForTimeout(500); }
  await rigKey.click();
  const up = await page.waitForFunction(() => window.__rig?.state?.().bones > 0, null, { timeout: 120_000 }).then(() => true).catch(() => false);
  if (!up) { check(`${tag} 1. Rig opens`, false, errors.join(" | ")); continue; }
  await page.waitForTimeout(800);

  /* 1 */
  const pane = await page.evaluate(() => ({
    rig: !!document.querySelector("[data-rig-pane]"), mirror: !!document.querySelector('[data-rig-pane] [data-rig-setting="rig.mirror"]'),
    behaviour: !!document.querySelector("[data-behaviour-pane]"), tabs: document.querySelectorAll("[data-pane-tab]").length,
  }));
  check(`${tag} 1. In Rig the right pane is the rig settings only`, pane.rig && pane.mirror && !pane.behaviour && pane.tabs === 0, JSON.stringify(pane));

  /* 2: the legs and their big sections. */
  /* A leg: the far end of a limb of two or more joints (both creatures have eight; the crab's claws and the spider's
     palps are limbs too, so it is at least eight). */
  const bones = await R("bones");
  const leaves = Array.isArray(bones) ? bones.filter((b, i) => !b.hidden && !bones.some((c) => c.link === i && !c.hidden)).map((b) => b.name) : [];
  const cut = [];
  for (const h of leaves) cut.push({ h, s: await R("sections", h), limb: await R("limb", h) });
  const legs = cut.filter((c) => Array.isArray(c.s) && c.s.length >= 2 && /leg|[LR]\d/i.test(c.h)).map((c) => c.h);
  const legOk = cut.filter((c) => legs.includes(c.h) && c.s.length <= 5);
  let big = legOk.length > 0;
  for (const c of legOk.slice(0, 2)) {
    const at = await Promise.all(c.s.map((n) => R("joint", n))), tip = await R("tip", c.limb.tip);
    const seg = at.map((p, k) => dist(p, k + 1 < at.length ? at[k + 1] : tip)), total = seg.reduce((a, b) => a + b, 0);
    if (seg.slice(0, -1).some((x) => x < total * 0.1)) big = false;
  }
  check(`${tag} 2. Each of the eight legs is a few big sections`, big && legs.length >= 8 && legOk.length === legs.length, `${legs.length} legs; ${cut.slice(0, 3).map((c) => `${c.h}: ${Array.isArray(c.s) ? c.s.join(" > ") : c.s}`).join(" | ")}`);

  /* 3: hover a leg (try points along each section until the pointer is on it), then walk it with the wheel. */
  let leg = null, at = null;
  for (const c of legOk) {
    const pts = [...(await Promise.all(c.s.map((n) => R("joint", n)))), await R("tip", c.limb.tip)];
    for (let k = 0; k + 1 < pts.length && !leg; k++) for (const f of [0.5, 0.35, 0.65, 0.2, 0.8]) {
      const xy = await R("onScreen", lerp(pts[k], pts[k + 1], f));
      await page.mouse.move(xy[0] + 3, xy[1] + 3); await page.mouse.move(xy[0], xy[1]); await page.waitForTimeout(140);
      const hov = (await R("state")).hover;
      if (hov && (c.limb.joints.includes(hov))) { leg = c; at = xy; break; }
    }
    if (leg) break;
  }
  if (!leg) { check(`${tag} 3. The pointer lands on a leg`, false, `tried ${legOk.length} legs`); await rigKey.click(); continue; }
  const cam0 = await R("camera");
  const pick = async (dy) => { await page.mouse.wheel(0, dy); await page.waitForTimeout(260); return (await R("state")).selected; };
  const first = await pick(100);
  /* The second notch: read the glow at once, while it is still on its way. */
  await page.mouse.wheel(0, 100);
  const glide = await R("glow");
  await page.waitForTimeout(260);
  const path = [first, (await R("state")).selected];
  for (let k = 0; k < leg.s.length - 1; k++) path.push(await pick(100));
  const down = path.slice();
  for (let k = 0; k < leg.s.length; k++) path.push(await pick(-100));
  const cam1 = await R("camera");
  const i0 = leg.s.indexOf(first);
  const wantDown = [first, ...leg.s.slice(i0 + 1), ...Array(leg.s.length).fill(leg.s.at(-1))].slice(0, leg.s.length + 1);
  const downOk = down.every((x, k) => x === wantDown[k]);
  const n = leg.s.length, wantUp = Array.from({ length: n }, (_, k) => leg.s[Math.max(0, n - 2 - k)]);
  const upOk = path.slice(n + 1).every((x, k) => x === wantUp[k]);
  check(`${tag} 3. The wheel walks the leg one section a notch (down to the foot, up to the body)`, leg.s.includes(first) && downOk && upOk, `${leg.s.join(" > ")} · walked ${path.join(", ")}`);
  check(`${tag} 3b. The camera does not zoom while over the leg`, dist(cam0, cam1) < 1e-6, `${cam0} → ${cam1}`);
  await page.waitForTimeout(500);
  const settled = await R("glow"), j = await R("joint", (await R("state")).selected);
  check(`${tag} 4. The glow glides, then settles on the picked joint`, !!glide?.at && (glide.gliding || path[1] === path[0]) && !!settled?.at && !settled.gliding && dist(settled.at, j) < 1e-3, `${JSON.stringify(glide)} · ${JSON.stringify(settled)}`);
  await page.mouse.move(at[0], at[1]);
  await shot(`${tag}-1-walked.png`);

  /* 5: the ground. Far to the side of the creature, on its feet's level. */
  const feet = await Promise.all(legOk.map((c) => R("tip", c.limb.tip)));
  const mid = feet.reduce((a, p) => a.map((x, k) => x + p[k] / feet.length), [0, 0, 0]);
  const span = Math.max(...feet.map((p) => dist(p, mid)));
  const canvas = await R("canvas");
  /* Several spots, so one that lands on a prop or off the ground does not decide it: every one in Rig sends nothing,
     and out of Rig at least one of the same spots does (the control). */
  const spots = [];
  for (const d of [[2.2, 0], [-2.2, 0], [0, 2.2], [0, -2.2], [3.5, 0], [1.6, 1.6], [-1.6, -1.6]]) {
    const xy = await R("onScreen", [mid[0] + d[0] * span, Math.min(...feet.map((p) => p[1])), mid[2] + d[1] * span]);
    if (xy[0] > canvas[0] + 40 && xy[0] < canvas[0] + canvas[2] - 340 && xy[1] > canvas[1] + 80 && xy[1] < canvas[1] + canvas[3] - 60) spots.push(xy);
  }
  spots.push([canvas[0] + canvas[2] * 0.3, canvas[1] + canvas[3] * 0.8], [canvas[0] + canvas[2] * 0.2, canvas[1] + canvas[3] * 0.7]);
  const id = await page.evaluate((n) => window.__floatModels.list().filter((m) => m.name === n).at(-1)?.id, M.name);
  const ping0 = await page.evaluate((i) => window.__floatModels.pingState(i), id);
  for (const g of spots) { await page.mouse.click(g[0], g[1]); await page.waitForTimeout(250); }
  const pingRig = await page.evaluate((i) => window.__floatModels.pingState(i), id);
  await rigKey.click();
  await page.waitForTimeout(800);
  let pingOff = null;
  for (const g of spots) { await page.mouse.click(g[0], g[1]); await page.waitForTimeout(300); pingOff = await page.evaluate((i) => window.__floatModels.pingState(i), id); if (pingOff) break; }
  const back = await page.evaluate(() => !!document.querySelector("[data-behaviour-pane]") && !document.querySelector("[data-rig-pane]"));
  const same = (a, b) => JSON.stringify(a?.at ?? null) === JSON.stringify(b?.at ?? null);
  check(`${tag} 5. In Rig a click on the ground sends nothing; out of Rig it does`, same(ping0, pingRig) && !!pingOff && !same(pingOff, pingRig), `${JSON.stringify(ping0)} · rig ${JSON.stringify(pingRig)} · off ${JSON.stringify(pingOff)}`);
  check(`${tag} 5b. Out of Rig the behaviour pane is back`, back);
}

check("No page errors", !errors.length, errors.slice(0, 3).join(" | "));
clearTimeout(watchdog);
await browser.close();
done();
