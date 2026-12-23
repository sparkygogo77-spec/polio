// node tests/c117-wave3-rmb-clutter.mjs (BASE=http://127.0.0.1:3749 adds the real 1911 walk)
// Covers: src/features/play/adsInput.ts, src/features/play/kit.ts, src/features/hub/sandui/sandboxMenu.ts, src/features/hub/sandui/SandUi.tsx, src/features/hub/sandui/SandWheel.tsx, src/features/models/ViewBar.tsx, src/features/play/charge.ts, src/features/play/chargeRig.ts, src/features/rig/RigBench.tsx, helper/server/server.ts
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { JSDOM } from "jsdom";
import { startHelperServer, BUILDER_ORIGIN } from "../helper/server/server.ts";
import { Pairing } from "../helper/server/pairing.ts";
import { chargeSettings, playCamera, setCharge, toggleView } from "../src/features/play/charge.ts";

const root = mkdtempSync(join(tmpdir(), "wave3-"));
let helper;
try {
  writeFileSync(join(root, "test.png"), "fixture");
  helper = await startHelperServer({
    port: 0, pairing: new Pairing({ show() {} }), modelHome: root, blender: null,
    lanes: { file: join(root, "lanes.json"), beats: join(root, "beats") },
    runner: { subscribe: () => () => {}, snapshot: () => [] },
  });
  const get = (path, origin, method = "GET") => fetch("http://127.0.0.1:" + helper.port + path, {
    method, redirect: "manual", headers: origin ? { Origin: origin } : {},
  });
  for (const [path, status] of [["/lanes/file/test.png", 200], ["/lanes/file/missing.png", 404],
    ["/projects/models", 200], ["/dock", 302], ["/dock/", 200]]) {
    for (const method of ["GET", "OPTIONS"]) {
      const r = await get(path, BUILDER_ORIGIN, method);
      assert.equal(r.status, method === "GET" ? status : 204, path);
      assert.equal(r.headers.get("cross-origin-resource-policy"), "cross-origin", path);
      assert.equal(r.headers.get("access-control-allow-origin"), "https://polio-two.vercel.app", path);
      assert.match(r.headers.get("vary"), /Origin/i);
      if (r.status === 302) assert.equal(r.headers.get("location"), "/dock/");
      if (path === "/dock/" && method === "GET") assert.match(r.headers.get("content-security-policy"), /frame-ancestors/);
      await r.arrayBuffer();
    }
    const bad = await get(path, "https://untrusted.invalid");
    assert.equal(bad.status, 403);
    assert.equal(bad.headers.get("access-control-allow-origin"), null);
    if (path !== "/projects/models") assert.equal((await get(path)).headers.get("access-control-allow-origin"), BUILDER_ORIGIN);
  }
  assert.equal((await get("/lanes/all-pc", BUILDER_ORIGIN)).status, 403);
  console.log("ok  Helper GET, preflight, missing file, dock redirect, frame and origin restrictions");
} finally {
  await helper?.close();
  rmSync(root, { recursive: true, force: true });
}

await import("./lib/ts-resolve.mjs");
const { bindSandboxMenu } = await import("../src/features/hub/sandui/sandboxMenu.ts");
const { consumeAimMenu, aimMenuActive } = await import("../src/features/play/adsInput.ts");
const { Flyer } = await import("../src/features/models/fly.ts");
const { window } = new JSDOM('<main role="img"><canvas></canvas><div></div><button></button></main><aside></aside>');
const { document } = window;
Object.assign(globalThis, { window, document });
const wrap = document.querySelector("main"), [canvas, overlay, button] = wrap.children;
const flyer = new Flyer(canvas, () => {});
let guard, aim = false, menus = 0;
flyer.kit = {
  holdsGun: () => true,
  use() { aim = true; guard = consumeAimMenu(canvas); return true; },
  useUp() { aim = false; guard?.release(); },
};
flyer.on = flyer.play = true;
const stage = { renderer: { domElement: canvas }, flyer, wakeFights() {} };
const unbind = bindSandboxMenu(wrap, () => stage, () => menus++);
flyer.listen();
function fire(type, target = canvas, clientX = 0) {
  const e = new window.MouseEvent(type, { button: 2, clientX, bubbles: true, cancelable: true });
  Object.defineProperty(e, "pointerId", { value: 1 });
  target.dispatchEvent(e);
  return e.defaultPrevented;
}
for (const lock of [canvas, null]) {
  document.pointerLockElement = lock;
  for (const target of [canvas, overlay, button, document.body, document.querySelector("aside")]) {
    fire("pointerdown", lock ?? overlay);
    assert.ok(aim && !flyer.menu);
    assert.ok(fire("contextmenu", target));
    fire("pointerup", target);
    assert.ok(!aim);
    assert.ok(fire("contextmenu", target));
    assert.equal(menus, 0);
  }
}
flyer.play = false;
fire("pointerdown");
fire("contextmenu");
guard = consumeAimMenu(canvas); // late claim after the sandbox queued the menu
fire("pointerup");
assert.equal(menus, 0);
fire("pointerdown");
assert.ok(!aimMenuActive(window));
fire("contextmenu");
fire("pointerup");
assert.equal(menus, 1, "fresh ordinary click still opens the wheel once");
fire("pointerdown");
fire("contextmenu");
fire("pointerup", canvas, 12);
assert.equal(menus, 1, "drag never opens it");
unbind();
flyer.off();
window.close();
delete globalThis.window;
delete globalThis.document;
console.log("ok  locked/unlocked aim, retargeted press and release, pending wheel, fresh click and drag");

setCharge({ view: "front" });
for (const pitch of [-0.6, 0, 0.6]) {
  const [eye, look] = playCamera(chargeSettings(), pitch, 1.62);
  assert.ok(eye[2] < 0 && look[2] === 0 && look[1] < 1.62);
}
assert.equal(toggleView(), "fp");
assert.equal(toggleView(), "shoulder");
assert.ok(playCamera(chargeSettings(), 0, 1.62)[0][2] > 0);
const src = file => readFileSync(new URL("../src/features/" + file, import.meta.url), "utf8");
assert.match(src("models/ViewBar.tsx"), /"3P-FRONT": "front"/);
assert.match(src("models/ViewBar.tsx"), /fold === "cams" \? null : camWord/);
assert.match(src("hub/sandui/SandWheel.tsx"), /data-small-wheel-middle[\s\S]{0,100}onClose\(\)/);
assert.match(src("hub/sandui/SandUi.tsx"), /data-model-play-scrub.*data-rig-time/);
assert.match(src("rig/RigBench.tsx"), /data-rate-drawer/);
console.log("ok  front-facing player camera, F5, wheel close and HUD wiring");

if (process.env.BASE) await walk(process.env.BASE);

async function walk(base) {
  const { open, builder, F, clashes } = await import("./lib/c117-w2-live.mjs");
  const { browser, page, errors } = await open({ w: 1280, h: 760 });
  try {
    await builder(page, base);
    const id = await F(page, "view", { name: "gun1911b_A", ext: "glb", url: "/models/gun1911b_A.glb" });
    const click = selector => page.locator(selector).first().click({ timeout: 15000 });
    const checkFolder = async () => {
      const c = await clashes(page, ["[data-sandui-edit-folder]", "[data-model-play-scrub],[data-rig-timeline],[data-sandrounds-seek]"]);
      console.log("folder and animation", c.boxes);
      assert.ok(c.boxes.length >= 2);
      assert.deepEqual(c.out, []);
    };
    await page.waitForSelector("[data-sandui-edit-folder]");
    await page.waitForFunction(x => window.__floatModels.smart(x)?.anvil?.now, id);
    await click("[data-model-rig]");
    await page.waitForSelector("[data-rig-guide]");
    const models = page.getByRole("button", { name: "Models here", exact: true }).first();
    if (await models.getAttribute("aria-expanded") !== "true") await models.click();
    await page.waitForSelector("[data-one-panel-models]");
    await page.waitForTimeout(1100);
    const rig = await clashes(page, ["[data-rig-guide]", "[data-one-panel-models]", "[data-rig-bone]"]);
    console.log("Rig and Models here", rig.boxes);
    assert.deepEqual(rig.out, []);
    await checkFolder();
    await click("[data-model-rig]");
    await click("[data-model-cams]");
    assert.equal(await page.locator("[data-model-viewbar]").getByRole("button", { name: "Free", exact: true }).count(), 1);
    await click('[data-model-follow="1P"]');
    await page.waitForFunction(x => window.__floatModels.smart(x).flyer?.kit?.holdsGun(), id);
    await page.waitForTimeout(1000);
    await checkFolder();
    const point = await page.evaluate(x => {
      const el = window.__floatModels.smart(x).renderer.domElement, b = el.getBoundingClientRect();
      for (const u of [.45, .35, .55, .25]) for (const v of [.45, .55, .35, .65]) {
        const x = b.left + u * b.width, y = b.top + v * b.height;
        if (document.elementFromPoint(x, y) === el) return { x, y };
      }
    }, id);
    assert.ok(point, "exposed world");
    await page.mouse.move(point.x, point.y);
    for (const locked of [false, true]) {
      if (locked) {
        await page.mouse.click(point.x, point.y);
        await page.waitForFunction(() => !!document.pointerLockElement, null, { timeout: 10000 });
      }
      await page.mouse.down({ button: "right" });
      await page.waitForFunction(x => window.__floatModels.smart(x).playKit().gun.aimWant, id, { timeout: 10000 });
      await page.mouse.up({ button: "right" });
      await page.waitForTimeout(400);
      assert.equal(await page.locator("[data-sandui-menu],[data-model-play-menu]").count(), 0);
      assert.equal(await page.evaluate(x => window.__floatModels.smart(x).playKit().gun.aimWant, id), false);
      console.log("ok  1911 aim and release", { locked });
    }
    await page.evaluate(() => document.exitPointerLock());
    for (const [code, view] of [["3P-FRONT", "front"], ["3P-BACK", "shoulder"], ["1P", "fp"]]) {
      await click("[data-model-cams]");
      await click('[data-model-follow="' + code + '"]');
      await page.waitForFunction(([x, v]) => {
        const s = window.__floatModels.smart(x), c = s.chargeRig().state();
        return s.flyer.on && s.flyer.play && s.playKit().holdsGun() && c.view === v &&
          (v === "fp" || (c.third.on && (v === "front" ? c.third.at[2] < 0 : c.third.at[2] > 0)));
      }, [id, view], { timeout: 15000 });
      console.log("ok  Play camera", view);
    }
    await click("[data-model-game]");
    await page.mouse.click(point.x, point.y, { button: "right" });
    await page.getByRole("button", { name: "Close the wheel" }).click({ timeout: 15000 });
    assert.equal(await page.locator("[data-sandui-menu]").count(), 0);
    assert.deepEqual(errors, []);
    console.log("ok  first click closed the wheel");
  } finally {
    await browser.close();
  }
}
