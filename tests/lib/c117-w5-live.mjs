/** 🏷 C117 wave 5 in a real browser with the stand-in Helper of wave 2. Called by tests/c117-wave5-projects-banner.mjs when BASE is set. */
import assert from "node:assert/strict";
import { builder, F, FEED, open, ROUNDS, takesOf, until } from "./c117-w2-live.mjs";

const parts = new Set((process.env.PART ?? "tab,find,title").split(","));
const WIZ = "neon_mob_villager_wizard_v3", at = new Date().toISOString();
/* a round that is closed (picked): its model opens by itself */
FEED.iterations = [...ROUNDS, { id: "c117-wiz", title: "Wizard villager", view: "model", kind: "model", createdAt: at, updatedAt: at, at, chosen: "A", options: [{ key: "A", title: "A", label: WIZ, model: WIZ, glb: `C:/Users/Josh/Documents/LanternLive/exp-mob/${WIZ}.glb` }] }];
const GUN = ROUNDS[1].options[0].model;

/* the strip writes a gun's name in words */
const plain = (s) => (s ?? "").toLowerCase().replace(/_/g, " ");
const state = (page) => page.evaluate(() => {
  const s = window.__floatModels?.selection?.();
  return { path: location.pathname, home: !!document.querySelector("[data-home-layer]"), tab: document.querySelector("[data-home-tab][aria-pressed=true]")?.dataset.homeTab ?? "", kept: window.__floatModels?.sceneNow?.().scene?.name ?? "",
    banner: [...document.querySelectorAll("[data-split-col] > header")].map((e) => e.innerText.split("\n")[0].trim()).join("|"),
    title: document.querySelector("[data-scene-name]")?.dataset.sceneName ?? "", actors: s?.actors.map((a) => a.name) ?? [], focus: s?.focus?.name ?? "" };
});
const gunUp = async (page, BASE) => { await builder(page, BASE); await F(page, "sandbox", takesOf(ROUNDS[1]).slice(0, 1)); const s = await until(page, () => state(page), (x) => x.title === `${GUN} sandbox`); assert.equal(s?.title, `${GUN} sandbox`, JSON.stringify(s)); };

export async function run(BASE, ok) {
  const walk = async (kind, f) => { if (!parts.has(kind)) return; const b = await open({ w: 1400 }); try { await f(b); assert.deepEqual(b.errors, [], "page errors"); } catch (e) { await b.shot(`${kind}-failed`); console.log("   page errors:", b.errors.slice(0, 4)); throw e; } finally { await b.browser.close(); } };

  await walk("tab", async ({ page, shot }) => ok("L1. /home?tab=projects stays on Projects while the kept sandbox comes up behind it, typed or from Builds", async () => {
    await gunUp(page, BASE);
    const stays = async (what) => {
      const up = await until(page, () => state(page), (x) => !x.home && x.path !== "/builds" && !!x.kept || x.actors.length > 0, 60_000);
      await page.waitForTimeout(2500);
      const s = await state(page);
      assert.deepEqual([s.path, s.home, s.tab], ["/home", true, "projects"], `${what}: ${JSON.stringify(s)}`);
      assert.ok(up?.actors.length, `${what}: the sandbox is up behind Home`);
    };
    await page.goto(`${BASE}/home?tab=projects`, { waitUntil: "domcontentloaded" });
    await stays("typed"); await shot("tab-typed");
    /* only the scene is kept: the sandbox comes from the queue */
    await page.evaluate(() => { for (const k of ["polio.float-models.v1", "polio.workspace.last"]) localStorage.removeItem(k); });
    await page.goto(`${BASE}/home?tab=projects`, { waitUntil: "domcontentloaded" });
    await stays("scene only");
    await page.goto(`${BASE}/builds`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("[data-start-row] [data-start]"); await page.waitForTimeout(1500);
    await page.locator("[data-builds-projects]").click({ noWaitAfter: true });
    await page.waitForSelector('[data-home-tab="projects"][aria-pressed="true"]');
    await stays("from Builds");
    /* J opening a model still takes Home down */
    await page.locator('[data-home-tab="models"]').click(); await page.locator("[data-home-model='c117-wiz:A']").click({ noWaitAfter: true });
    const s = await until(page, () => state(page), (x) => !x.home, 20_000);
    assert.equal(s?.home, false);
  }));

  await walk("find", async ({ page, shot }) => ok("L2. the search narrows by name and kind and puts New away; P4 has its strip", async () => {
    await page.addInitScript(() => { try { localStorage.setItem("polio.home.projects", "P4"); } catch { /* no storage */ } });
    await page.goto(`${BASE}/home?tab=projects`, { waitUntil: "domcontentloaded", timeout: 240_000 });
    const box = page.locator("[data-find-input='projects']"), ids = () => page.$$eval("[data-hub-project]", (l) => l.map((e) => e.dataset.hubProject));
    await box.waitFor(); await page.waitForSelector("[data-strip='projects'] [data-hub-project]");
    await page.setViewportSize({ width: 620, height: 860 }); await page.waitForSelector('[data-strip-more="right"]'); await shot("strip");
    const all = (await ids()).length;
    await page.locator("[data-hub-new]").click(); await page.waitForFunction(() => !document.querySelector("[data-hub-project]"));
    await box.fill("tray"); await page.waitForSelector("[data-hub-project='ui:tray']");
    assert.deepEqual(await ids(), ["ui:tray"]); await shot("find");
    await box.fill("zzz"); await page.waitForSelector("[data-hub-projects-none]");
    await box.press("Escape"); await page.waitForFunction((k) => document.querySelectorAll("[data-hub-project]").length === k, all);
    /* the rings narrow too */
    await page.setViewportSize({ width: 1400, height: 900 }); await page.locator("[data-hub-take='P2']").click(); await box.fill("tray"); await page.waitForTimeout(800); await shot("find-rings");
  }));

  await walk("title", async ({ page, shot }) => ok("L3. the strip over the sandbox names the model pressed on Home, and the first one again when it leaves; the saved sandbox keeps its name", async () => {
    await gunUp(page, BASE);
    /* its world is built: a model pressed now joins it */
    await page.waitForFunction(() => { const v = window.__floatModels.selection().view; return !!v && !!window.__floatModels.world(v); }, null, { timeout: 60_000 });
    const press = async (id) => { await page.evaluate(() => window.__home.open()); await page.locator('[data-home-tab="models"]').click(); await page.locator(`[data-home-model='${id}']`).click({ noWaitAfter: true }); };
    const says = async (want, why) => { const s = await until(page, () => state(page), (x) => plain(x.banner) === plain(want) && !x.home, 45_000); assert.equal(plain(s?.banner), plain(want), `${why}: ${JSON.stringify(s)}`); return s; };
    await says(GUN, "at first");
    await press("c117-wiz:A");
    const s = await says(WIZ, "a closed round's model");
    assert.deepEqual([s.focus, s.kept, s.actors.length], [WIZ, `${GUN} sandbox`, 2], JSON.stringify(s)); await shot("title-wizard");
    await page.evaluate((w) => window.__floatModels.sandboxRemove(window.__floatModels.selection().actors.find((x) => x.name === w).id), WIZ);
    await says(GUN, "the wizard left");
    await press("c117-dsr50:B");
    await says(ROUNDS[0].options[1].model, "a round's model"); await shot("title-round");
    await press("c117-wiz:A");
    await says(WIZ, "after a round");
  }));
}
