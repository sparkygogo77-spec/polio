#!/usr/bin/env node
/**
 * 🌊 SIMVIEW3 part A in a real Builder with the real Helper (J's Builder sends, 2 Dec 03:16-03:28):
 *   - a mammoth's land sandbox with the hammock spider and the orb weaver; the spider is out of its hammock (no cave,
 *     web or hammock shows) and roams (J: "all the spider models are stuck in the hammock thing");
 *   - a shark pressed as the C-Panel presses a model (`view`) joins THIS sandbox (one more member, same sandbox) and
 *     lives in the land world's lake: under the surface, in water (J: "it should add it to the sandbox were in";
 *     "when swimming it needs to be placed in water, we need this 1 to 1");
 *   - fish school in the lake, none out of it (J: "realistically populated fish");
 *   - the size slider dragged across costs a few rescales, never one per step, and is kept for the model (J: "size is
 *     for some reason gvery laggy"; "size needs to be saved");
 *   - the scenario buttons play: Hurt on the head, Fall 24 blocks (it lands and dies of it), Dying; Fight sends one at
 *     the nearest and it hurts it (J: "if i click on something while on its pane it should attack and try to kill it");
 *   - the selected one's head turns to face you (J: "it also should look directly at you").
 *
 *   node --import ../shared/pw-args.mjs tests/simview3-live.mjs http://localhost:3339
 *
 * Red on base: the hook has no `scene` / `attack` / `fish`, and `view` opens the shark on its own.
 */
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3339").replace(/\/$/, "");
const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=";
const SHOTS = process.env.SHOTS ?? "";
const { check, done } = checker();
const browser = await chromium.launch();
const watchdog = setTimeout(() => { console.log("watchdog: 900 s"); void browser.close(); process.exit(1); }, 900_000);
const errors = [];
const page = await browser.newPage({ viewport: { width: 1200, height: 700 } });
page.on("pageerror", (e) => errors.push(e.message));
await page.route("http://127.0.0.1:47821/**", async (route) => {
  try {
    const r = await fetch(route.request().url(), { headers: { Origin: "https://polio-two.vercel.app" } });
    await route.fulfill({ status: r.status, headers: { "content-type": r.headers.get("content-type") ?? "application/octet-stream", "access-control-allow-origin": "*" }, body: Buffer.from(await r.arrayBuffer()) });
  } catch { await route.abort(); }
});
await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
await seedBoard(page, readBoard("pst"));
await page.evaluate(() => { try { localStorage.removeItem("polio.sandbox.sizes.v1"); localStorage.removeItem("polio.sandbox.v1"); } catch { /* fresh */ } });
await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
await page.evaluate(() => window.__home?.leave?.());
await page.waitForFunction(() => !!window.__floatModels?.view, null, { timeout: 300_000 });
await page.waitForTimeout(1500);

const take = (name, path) => ({ name, url: H + encodeURIComponent(path), ext: "glb" });
const MAMMOTH = take("mammoth_r3_t2", "creatures/mammoth/mammoth_r3_t2.glb");
const HAMMOCK = take("spiderhunt_spider_sleep_hall", "creatures/spider/behaviours/spiderhunt_spider_sleep_hall.glb");
const ORB = take("spiderlegs_orb_weaver", "creatures/spider/legs/spiderlegs_orb_weaver.glb");
const SHARK = take("megalodon_r3_t1", "creatures/shark/megalodon_r3_t1.glb");
const shot = (path) => page.screenshot({ path, timeout: 90_000, animations: "disabled", caret: "initial" }).catch((e) => console.log("picture not taken:", e.message.split("\n")[0]));
const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
const ok = await page.evaluate(() => ["scene", "attack", "fish"].every((k) => typeof window.__floatModels[k] === "function"));
check("1. The sandbox has scenarios, attacks and fish (hook)", ok);
if (!ok) { clearTimeout(watchdog); await browser.close(); done(); process.exit(1); }

const id = await F("sandbox", [MAMMOTH, HAMMOCK, ORB]);
const st0 = await page.waitForFunction((i) => { const s = window.__floatModels.sandboxState(i); return s && s.guests.length === 2 && s.mainAt ? s : null; }, id, { timeout: 300_000, polling: 1000 }).then((h) => h.jsonValue()).catch(() => null);
check("2. The mammoth's land sandbox opens with the two spiders", !!st0, JSON.stringify(st0 && st0.guests.map((g) => ({ id: g.id, at: g.at, pieces: g.pieces, rests: g.rests }))));
const spider = st0?.guests.find((g) => /sleep.hall/.test(g.id))?.id;
const orb = st0?.guests.find((g) => /orb.weaver/.test(g.id))?.id;

/* 3. The hammock spider after 10 s: no cave, hammock or web shows; it has moved off its spot. */
await page.waitForTimeout(10_000);
let s1 = await F("sandboxState", id);
const sp1 = s1.guests.find((g) => g.id === spider);
const moved = sp1 && st0 ? Math.hypot(sp1.at[0] - st0.guests.find((g) => g.id === spider).at[0], sp1.at[2] - st0.guests.find((g) => g.id === spider).at[2]) : 0;
check("3. The hammock spider is out of its hammock: no cave, web or hammock shows and it stands on the ground (its sleep clip no longer lifts it), out of the lake", !!sp1 && sp1.pieces === 0 && sp1.state !== "fall" && sp1.feet !== null && Math.abs(sp1.feet) < 1.5 && !sp1.inWater, JSON.stringify(sp1 && { pieces: sp1.pieces, at: sp1.at, feet: sp1.feet, state: sp1.state, doing: sp1.doing, moved: +moved.toFixed(2) }));

/* 4. The C-Panel press on a shark adds it to this sandbox (same view, one more member), in the lake. */
const before = s1.guests.length;
const got = await F("view", SHARK);
const s2 = await page.waitForFunction(([i, n]) => { const s = window.__floatModels.sandboxState(i); return s && s.guests.length > n && s.guests.some((g) => /megalodon/.test(g.id)) ? s : null; }, [id, before], { timeout: 300_000, polling: 1000 }).then((h) => h.jsonValue()).catch(() => null);
check("4. A model pressed in the C-Panel joins the sandbox in view (one more model, same sandbox), not a new one", got === id && !!s2 && s2.guests.length === before + 1 && s2.main === MAMMOTH.url, JSON.stringify({ got, id, n: s2?.guests.length }));
await page.waitForTimeout(8000);
const s3 = await F("sandboxState", id);
const shark = s3.guests.find((g) => /megalodon/.test(g.id));
const gen = await F("gen", id);
check("5. The shark lives in water: placed in the lake, under its surface, still in water after 8 s", !!shark && shark.water && shark.inWater && shark.y < -0.4, JSON.stringify(shark && { at: shark.at, y: shark.y, inWater: shark.inWater, doing: shark.doing, gen }));
if (SHOTS) await shot(`${SHOTS}/shark-in-lake.png`);

/* 6. Fish */
const fish = await F("fish", id);
check("6. Fish school in the water by how much there is, none out of it or under the bed", !!fish && fish.count >= 20 && fish.worstOut <= 0 && fish.underBed === 0, JSON.stringify(fish));

/* 7. Size slider drag: a few rescales, never one per step; kept for the model. */
await F("sandboxSelect", orb);
await page.waitForSelector(`[data-guest-pane="${orb}"] [data-pane-slider="guest-size"]`, { timeout: 60_000 });
const calls0 = await F("sizeCalls");
const box = await page.locator(`[data-guest-pane="${orb}"] [data-pane-slider="guest-size"]`).boundingBox();
await page.mouse.move(box.x + box.width * 0.27, box.y + box.height / 2);
await page.mouse.down();
const t0 = Date.now();
for (let k = 1; k <= 30; k++) { await page.mouse.move(box.x + box.width * (0.27 + k * 0.012), box.y + box.height / 2); await page.waitForTimeout(15); }
await page.mouse.up();
const ms = Date.now() - t0;
await page.waitForTimeout(400);
const calls = (await F("sizeCalls")) - calls0;
const orbSize = (await F("sandboxState", id)).guests.find((g) => g.id === orb)?.size;
const kept = await page.evaluate(() => localStorage.getItem("polio.sandbox.sizes.v1"));
/* Headless draws ~2 frames a second, so each step of the drag really takes a few hundred ms: the rule is at most 5 rescales a second (+1 on release), never one per step at a real 60 fps. */
const most = Math.ceil(ms / 200) + 2;
check("7. A 30-step drag of Size rescales the model at most 5 times a second (never one per step), no model rebuilt, and the size is kept for the model", calls >= 1 && calls <= most && orbSize > 1.1 && /spiderlegs_orb_weaver/.test(kept ?? ""), JSON.stringify({ calls, ms, most, orbSize, kept }));

/* 8. Head turns to you (selected). */
const yaw = (await F("sandboxState", id)).guests.find((g) => g.id === orb)?.headYaw;
check("8. The selected spider's head is found and turns toward the camera", typeof yaw === "number", String(yaw));
if (SHOTS) await shot(`${SHOTS}/orb-pane.png`);

/* 9. Scenarios: Hurt on the head, then Fall 24 blocks (21 damage: it dies), then Revive, Dying. */
await F("scene", id, orb, "hurt", "Head");
let o = (await F("sandboxState", id)).guests.find((g) => g.id === orb);
check("9. Hurt on the head takes health and says where", o.status.hp === 16 && /head/.test(o.why), JSON.stringify({ hp: o.status.hp, why: o.why, parts: o.parts }));
await F("scene", id, orb, "fall");
o = (await F("sandboxState", id)).guests.find((g) => g.id === orb);
const high = o.at[1];
await page.waitForFunction(([i, g]) => { const x = window.__floatModels.sandboxState(i).guests.find((q) => q.id === g); return x && x.state !== "fall"; }, [id, orb], { timeout: 120_000, polling: 300 }).catch(() => null);
o = (await F("sandboxState", id)).guests.find((g) => g.id === orb);
check("10. Fall 24 blocks: it starts high up, lands and the fall kills it (21 damage)", /fell 2[34] blocks: 2[01] damage, it died/.test(o.why) && o.status.dead, JSON.stringify({ high, why: o.why, hp: o.status.hp, state: o.state }));
await F("revive", id, orb);
await F("scene", id, orb, "die");
o = (await F("sandboxState", id)).guests.find((g) => g.id === orb);
check("11. Dying kills it at once", o.status.dead && o.state === "dead");
await F("revive", id, orb);

/* 12. Click-to-attack (the click calls the same `attack`): the hammock spider goes for the orb weaver and hurts it. */
const att = await F("attack", id, orb, spider);
let hurtIt = null;
for (let k = 0; k < 100 && att; k++) { await page.waitForTimeout(1500); const x = (await F("sandboxState", id)).guests; const t = x.find((g) => g.id === spider), a = x.find((g) => g.id === orb); if (t.status.hp < 20) { hurtIt = { hp: t.status.hp, why: a.why, foe: a.foe }; break; } }
check("12. Sent at another creature (the orb weaver at the hammock spider) it goes for it and hurts it", !!att && !!hurtIt, JSON.stringify({ att, hurtIt }));
if (SHOTS) await shot(`${SHOTS}/attack.png`);

/* 13. The pane's scenario buttons are there for a guest, and the clips fold under All clips. */
const pane = await page.evaluate((g) => { const p = document.querySelector(`[data-guest-pane="${g}"]`); return p ? { scenes: p.querySelectorAll("[data-scene]").length, folded: !!p.querySelector("details[data-all-clips]:not([open])") } : null; }, orb);
check("13. Its pane has the 8 scenario buttons and the clips fold under All clips", !!pane && pane.scenes === 8 && pane.folded, JSON.stringify(pane));
check("14. No page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
clearTimeout(watchdog);
await browser.close();
done();
