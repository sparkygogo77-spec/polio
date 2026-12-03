#!/usr/bin/env node
/**
 * 💾 SCENEFILE (J, 2 Dec: "my megaladon from another interface is bleeding into my sandbox"; "im pretty sure my picks
 * arent saving"), in a real Builder with the real Helper:
 *   1. a sandbox (megalodon + spider) gets a name, a sense and a fight setting; the pane's head shows the name;
 *   2. after a reload it is the same: same scene, same creatures, same name, the sense and the setting kept;
 *   3. a second sandbox (the spider on its own) has none of the first one's creatures, and the first scene is untouched;
 *   4. Open lists both, newest first, and opening the first brings its creatures back into this view.
 *
 *   node --import ../shared/pw-args.mjs tests/scenefile-live.mjs http://localhost:3375
 *
 * Red on base: no `sceneNow` hook and no `data-scene-name`; the second sandbox shares the one global `polio.sandbox.v1`.
 */
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3375").replace(/\/$/, "");
const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=";
const SHOTS = process.env.SHOTS ?? "";
const { check, done } = checker();
const browser = await chromium.launch();
const watchdog = setTimeout(() => { console.log("watchdog: 900 s"); void browser.close(); process.exit(1); }, 900_000);
const errors = [];
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
page.on("pageerror", (e) => errors.push(e.message));
await page.route("http://127.0.0.1:47821/**", async (route) => {
  try {
    const req = route.request();
    const r = await fetch(req.url(), { method: req.method(), body: req.method() === "POST" ? req.postData() : undefined, headers: { Origin: "https://polio-two.vercel.app", "content-type": req.headers()["content-type"] ?? "application/json" } });
    await route.fulfill({ status: r.status, headers: { "content-type": r.headers.get("content-type") ?? "application/octet-stream", "access-control-allow-origin": "*" }, body: Buffer.from(await r.arrayBuffer()) });
  } catch { await route.abort(); }
});
const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
const shot = (name) => (SHOTS ? page.screenshot({ path: `${SHOTS}/${name}`, timeout: 90_000, animations: "disabled", caret: "initial" }).catch((e) => console.log("picture not taken:", e.message.split("\n")[0])) : null);
const ready = async () => {
  /* Home can open a moment after the page does (after a reload it does): keep leaving it until the board is there. */
  await page.waitForFunction(() => { window.__home?.leave?.(); return !!window.__floatModels?.sandbox; }, null, { timeout: 300_000, polling: 2000 });
  await page.waitForTimeout(1500);
};

await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
await seedBoard(page, readBoard("pst"));
await page.evaluate(() => { try { for (const k of Object.keys(localStorage)) if (/^polio\.(sandbox|scene)\./.test(k)) localStorage.removeItem(k); } catch { /* fresh */ } });
await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
await ready();

const take = (name, path) => ({ name, url: H + encodeURIComponent(path), ext: "glb" });
const SHARK = take("megalodon_r3_t1", "creatures/shark/megalodon_r3_t1.glb");
const LOOK7 = take("spider_look_7", "creatures/spider/looks/spider_look_7.glb");
const sandboxOf = (id, n) => page.waitForFunction(([i, n]) => { const s = window.__floatModels.sandboxState(i); return s && s.guests.length === n && s.mainAt ? s : null; }, [id, n], { timeout: 300_000, polling: 1000 }).then((h) => h.jsonValue()).catch(() => null);

/* 1. The first sandbox: megalodon with the spider; a name, a sense and a fight setting. */
const id = await F("sandbox", [SHARK, LOOK7]);
const st0 = await sandboxOf(id, 1);
const spider = st0?.guests[0]?.id;
check("0. The first sandbox opens with the spider in it", !!spider, JSON.stringify(st0 && { members: st0.members }));
await F("sceneRename", "Shark and spider");
const sense = await F("senseSet", id, spider, { see: 7.5 });
const tune = await F("tuneSet", id, { reach: 2.5 });
const s1 = await F("sceneNow");
check("1. The scene has the name, the spider, its sense and the setting", s1?.scene?.name === "Shark and spider" && s1.scene.creatures.length === 1 && s1.scene.senses?.[spider]?.see === 7.5 && s1.scene.fight?.tune?.reach === 2.5,
  JSON.stringify({ name: s1?.scene?.name, creatures: s1?.scene?.creatures?.length, senses: s1?.scene?.senses, tune: s1?.scene?.fight?.tune, sense: sense?.own, reach: tune?.reach }));
const head = await page.waitForSelector("[data-scene-name]", { timeout: 60_000 }).then((h) => h.getAttribute("data-scene-name")).catch(() => null);
check("1b. The pane's head shows the sandbox's name", head === "Shark and spider", String(head));
await shot("1-named.png");

/* 2. Reload: the same sandbox. */
await page.reload({ waitUntil: "domcontentloaded", timeout: 300_000 });
await ready();
const again = await page.waitForFunction((sid) => { const n = window.__floatModels.sceneNow(); return n?.scene?.id === sid ? n : null; }, s1?.scene?.id, { timeout: 300_000, polling: 1000 }).then((h) => h.jsonValue()).catch(() => null);
const id2 = again?.view ?? id;
const st2 = await sandboxOf(id2, 1);
const sense2 = await page.waitForFunction(([i, m]) => { const s = window.__floatModels.senseState(i, m); return s?.own?.see === 7.5 ? s : null; }, [id2, spider], { timeout: 120_000, polling: 1000 }).then((h) => h.jsonValue()).catch(() => null);
const tune2 = await F("tuneSet", id2, {});
check("2. After a reload it is the same sandbox: its name, its spider, the spider's sense and the setting", again?.scene?.name === "Shark and spider" && st2?.guests?.length === 1 && sense2?.own?.see === 7.5 && tune2?.reach === 2.5,
  JSON.stringify({ name: again?.scene?.name, guests: st2?.guests?.length, see: sense2?.own?.see, reach: tune2?.reach }));
await shot("2-reloaded.png");

/* 3. A second sandbox: only its own model. */
const other = await F("sandbox", [LOOK7]);
const st3 = await sandboxOf(other, 0);
const s3 = await F("sceneNow");
const first = await page.evaluate((sid) => JSON.parse(localStorage.getItem(`polio.scene.${sid}`) ?? "null"), s1?.scene?.id);
check("3. A second sandbox has none of the first one's creatures, and the first scene is untouched", other !== id2 && !!st3 && s3?.scene?.id !== s1?.scene?.id && s3?.scene?.creatures?.length === 0 && first?.creatures?.length === 1,
  JSON.stringify({ other, guests: st3?.guests?.length, scene: s3?.scene?.id, firstCreatures: first?.creatures?.length }));
const tune3 = await F("tuneSet", other, {});
check("3b. The second sandbox does not carry the first one's fight setting", tune3?.reach === 1, JSON.stringify(tune3));
await shot("3-second.png");

/* 4. Open: both listed, newest first; opening the first brings its spider into this view. */
const list = await F("sceneList");
check("4. Open lists both sandboxes, newest first", list.length >= 2 && list[0].id === s3.scene.id && list.some((e) => e.id === s1.scene.id), JSON.stringify(list.map((e) => e.name)));
await F("sceneOpen", s1.scene.id);
/* the view steps to the scene's first model (the megalodon): it may come back under another id, the sandbox with it */
const here = await page.waitForFunction((sid) => { const n = window.__floatModels.sceneNow(); return n?.scene?.id === sid && n.view && /megalodon/.test(n.scene.main) && window.__floatModels.list().some((m) => m.id === n.view && /megalodon/.test(m.url ?? "")) ? n.view : null; }, s1.scene.id, { timeout: 300_000, polling: 1000 }).then((h) => h.jsonValue()).catch(() => other);
const st4 = await sandboxOf(here, 1);
check("4b. Opening the first sandbox here brings its spider back", st4?.guests?.length === 1, JSON.stringify(st4 && st4.members));
await shot("4-opened.png");

/* 5. J (3 Dec 01:40): a model pressed elsewhere (the C-Panel's view) joins the sandbox in view, no new sandbox. */
const CRAB = take("spidercrab_clips", "creatures/spidercrab/spidercrab_clips.glb");
const viewsBefore = await page.evaluate(() => window.__floatModels.list().length);
const joined = await F("view", CRAB);
const st5 = await sandboxOf(here, 2);
const viewsAfter = await page.evaluate(() => window.__floatModels.list().length);
check("5. A model pressed elsewhere joins this sandbox instead of opening a new one", joined === here && st5?.guests?.length === 2 && viewsAfter === viewsBefore, JSON.stringify({ joined, here, guests: st5?.members, viewsBefore, viewsAfter }));

/* 6. Every model can be taken out, the first one too: the next one leads. */
const del = await page.click('[data-sandbox-delete="main"]', { timeout: 60_000 }).then(() => true).catch((e) => e.message.split("\n")[0]);
const st6 = await page.waitForFunction((i) => { const n = window.__floatModels.sceneNow(); const s = window.__floatModels.sandboxState(i); const s2 = n?.view ? window.__floatModels.sandboxState(n.view) : s; return n?.scene && !/megalodon/.test(n.scene.main) && s2 && s2.guests.length === 1 ? { main: n.scene.main, members: s2.members } : null; }, here, { timeout: 300_000, polling: 1000 }).then((h) => h.jsonValue()).catch(() => null);
check("6. The first model has a delete; taking it out leaves the next one leading", del === true && !!st6, JSON.stringify({ del, st6 }));
await shot("6-deleted.png");
const cyclerModels = await page.locator("[data-cpanel-cycler-model-row]").count();
check("7. The orange model card lists no models (the sandbox holds them)", cyclerModels === 0, String(cyclerModels));

check("8. No page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
clearTimeout(watchdog);
await browser.close();
done();
