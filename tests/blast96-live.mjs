#!/usr/bin/env node
/**
 * 💥 BLAST96 in a real Builder (J, 17 Dec 2026: "i should be shredding whatever i shoot apart with the physics properly with my
 * shotgun for sure, same with explosions for everything"): a throwaway sandbox (its own browser, nothing saved kept), Play,
 * the 1911 in hand, looking at the ground ahead.
 *   - intact: a picture; then the 1911 three times on one spot: its hits add up, the block breaks, a round goes on through;
 *   - as the Olympia (its family's numbers): 9 pellets a shot, each lands on its own, blocks shredded, pieces fly;
 *   - G: a charge goes off, a crater, the World you walk on has the holes (collision), pieces bounded;
 *   - reset clears the damage and the pieces; ten blasts never pass the piece pool;
 *   - frame time from the sandbox's frame meter and the page's own frames, intact vs shredding;
 *   - the saved sandbox is the same before and after the shooting; no page errors.
 *   node --import ../shared/pw-args.mjs tests/blast96-live.mjs http://localhost:3897
 */
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";

const BASE = (process.argv[2] ?? "http://localhost:3897").replace(/\/$/, "");
const SHOTS = process.env.SHOTS ?? "";
const { check, done } = checker();
const browser = await chromium.launch({ args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"] });
const watchdog = setTimeout(() => { console.log("watchdog: 900 s"); void browser.close(); process.exit(1); }, 900_000);
const errors = [];
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
page.on("pageerror", (e) => errors.push(e.message));
/* the creature comes the way the Helper serves it; with no Helper on, straight from LanternLive on disk (read only) */
const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=", LL = `${homedir()}/Documents/LanternLive/`;
await page.route("**/*", route => ["GET","HEAD","OPTIONS"].includes(route.request().method()) ? route.continue() : route.abort());
if (new URL(BASE).hostname === "polio-two.vercel.app") {
  await page.context().grantPermissions(["local-network-access"],{origin:BASE}).catch(()=>{});
} else {
  await page.route("http://127.0.0.1:47821/**", async route=>{
    const url=route.request().url(), p=new URL(url).searchParams.get("path");
    if(route.request().method()!=="GET" || !url.startsWith(H) || !p || !/^creatures\/(?:[a-zA-Z0-9_-]+\/)+[a-zA-Z0-9_-]+\.glb$/.test(p) || !existsSync(LL+p)) return route.abort();
    return route.fulfill({status:200,headers:{"content-type":"model/gltf-binary","access-control-allow-origin":"*"},body:readFileSync(LL+p)});
  });
}
await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
await seedBoard(page, readBoard("pst"));
await page.evaluate(() => { try { localStorage.removeItem("polio.sandbox.sizes.v1"); localStorage.removeItem("polio.sandbox.v1"); } catch { /* fresh */ } });
await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
const ready = await page.waitForFunction(() => { window.__home?.leave?.(); return !!window.__floatModels?.view; }, null, { timeout: 300_000, polling: 1000 }).then(() => true, () => false);
check("0. The Builder's model view is ready", ready);
if (!ready) { clearTimeout(watchdog); await browser.close(); process.exit(done()); }
await page.waitForTimeout(1500);
const shot = (n) => SHOTS ? page.screenshot({ path: `${SHOTS}/${n}.png`, timeout: 90_000 }).catch((e) => console.log("picture not taken:", e.message.split("\n")[0])) : null;
const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
const until = async (fn, ms = 20000) => { const t0 = Date.now(); let v; while (Date.now() - t0 < ms) { v = await fn(); if (v) return v; await page.waitForTimeout(200); } return v; };
const id = await F("sandbox", [{ name: "mammoth_r3_t1_a100", url: H + encodeURIComponent("creatures/mammoth/mammoth_r3_t1_a100.glb"), ext: "glb" }]);
const st0 = await until(() => F("sandboxState", id).then((s) => (s && s.mainAt ? s : null)).catch(() => null), 180_000);
await page.waitForTimeout(2500);
await F("fly", id, "walk");
await until(() => F("playHand", id), 30000);
for (let i = 0; i < 14 && (await F("playHand", id))?.item !== "gun1911b_D"; i++) { await F("playSlot", id, 0); await page.waitForTimeout(150); }
const hand = () => F("playHand", id), gun = async () => (await hand())?.gun ?? null, shred = async () => (await gun())?.shred ?? null;
const loaded = await until(async () => { const g = await gun(); return g?.modelLoaded ? g : null; }, 60000);
check("1. A throwaway sandbox opens in Play with the 1911 in hand", !!st0 && !!loaded, JSON.stringify({ st0: !!st0, loaded: loaded?.take }));
/* frames: the page's own frame intervals over a window, and the sandbox frame meter's reading */
const frames = (ms) => page.evaluate((ms) => new Promise((res) => { const t = []; let last = performance.now(); const t0 = last; const f = (now) => { t.push(now - last); last = now; if (now - t0 < ms) requestAnimationFrame(f); else { t.sort((a, b) => a - b); res({ n: t.length, median: Math.round(t[t.length >> 1] * 10) / 10, p95: Math.round(t[Math.floor(t.length * 0.95)] * 10) / 10, max: Math.round(t.at(-1)) }); } }; requestAnimationFrame(f); }), ms);
const meter = () => page.locator("[data-frame-meter]").first().textContent({ timeout: 2000 }).catch(() => "");
const saved = () => page.evaluate(() => Object.keys(localStorage).filter((k) => /sandbox|world|save/i.test(k)).sort().map((k) => k + ":" + localStorage.getItem(k)?.length + ":" + [...(localStorage.getItem(k) ?? "")].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7)).join("|"));
/* look at the ground a few blocks ahead */
await F("playLook", id, 0, -0.55);
await page.waitForTimeout(1200);
await shot("1-intact");
const intact = await frames(2000), meterIntact = await meter();
const save0 = await saved();
await F("playShredReset", id);
/* each shot from the same look (the kick climbs the view; the test holds it on the spot as a hand would) */
const fire = async (n, gap = 240) => { for (let i = 0; i < n; i++) { await until(async () => { const g = await gun(); return g && !g.act ? g : null; }, 3000); await F("playLook", id, 0, -0.55); await page.waitForTimeout(60); await F("playAttack", id, true); await F("playAttack", id, false); await page.waitForTimeout(gap); if (process.env.DEBUG) console.log("   shot", i, JSON.stringify(await shred()), JSON.stringify((await F("flyState", id))?.look ?? null)); } };
await fire(3, 260);
const s1 = await until(async () => { const s = await shred(); return s && s.shots >= 3 ? s : null; }, 6000);
check("2. The 1911 on one spot: each round lands on a block, hits add up and a block breaks, pieces fly", !!s1 && s1.blocks >= 3 && s1.broke >= 1 && s1.thrown > 0 && s1.pellets === 3, JSON.stringify(s1));
const broken1 = (await hand())?.broken ?? 0;
/* as the Olympia */
await F("playKey", id, "KeyR"); await page.waitForTimeout(2500);
await F("playGunAs", id, "olympia_laurel shotgun");
await F("playShredReset", id);
await fire(3, 450);
const s2 = await until(async () => { const s = await shred(); return s && s.shots >= 3 ? s : null; }, 8000);
const during = frames(1500);
await page.waitForTimeout(150); await shot("2-shot");
const shooting = await during, meterShooting = await meter();
check("3. As the Olympia: 9 pellets a shot, each its own impact; blocks shredded (more broken than the 1911's three rounds); pieces in the air", !!s2 && s2.pellets === 27 && s2.blocks >= 18 && s2.broke > s1.broke && s2.debris > 10, JSON.stringify(s2));
const e = s2?.energy ?? [];
check("4. Each pellet carries its own energy at its range (a share, not one big round)", e.length > 0 && Math.max(...e) <= 0.56 && Math.min(...e) > 0, JSON.stringify(e));
/* G: a charge */
await F("playGunAs", id, null);
const before = (await hand())?.broken ?? 0;
await F("playKey", id, "KeyG");
const s3 = await until(async () => { const s = await shred(); return s && s.blasts >= 1 ? s : null; }, 4000);
await page.waitForTimeout(250); await shot("3-blasted");
const after = (await hand())?.broken ?? 0;
check("5. G throws a charge: it spreads, breaks many blocks (a crater) and throws their pieces", !!s3 && s3.lastBlast && s3.lastBlast.broke >= 10 && after - before >= 10, JSON.stringify({ last: s3?.lastBlast, broken: [before, after] }));
const p0 = await F("pose", id);
await page.waitForTimeout(2500);
const p1 = await F("pose", id);
check("6. Collision updates: the World you walk on counts the holes (the blocks layer reports them broken)", after > broken1, `broken ${broken1} → ${after}; pose ${JSON.stringify(p0?.p)} → ${JSON.stringify(p1?.p)}`);
/* bounded */
for (let i = 0; i < 10; i++) { await F("playKey", id, "KeyG"); await page.waitForTimeout(120); }
const s4 = await shred();
const blasting = await frames(1500), meterBlasting = await meter();
check("7. Ten blasts in a row: the pieces stay within the pool (360) and the damage list within its cap", !!s4 && s4.debris <= 360 && s4.damaged <= 4000 && s4.blasts >= 11, JSON.stringify({ debris: s4?.debris, thrown: s4?.thrown, damaged: s4?.damaged, blasts: s4?.blasts }));
await page.waitForTimeout(3500);
const s5 = await shred();
check("8. Pieces settle and go (none left a few seconds on)", !!s5 && s5.debris < (s4?.debris ?? 0) && s5.debris <= 40, `debris ${s4?.debris} → ${s5?.debris}`);
await F("playLook", id, 0, -0.35); await page.waitForTimeout(400); await shot("4-crater");
await F("playShredReset", id);
const s6 = await shred();
check("9. Reset forgets the damage and the pieces", !!s6 && s6.debris === 0 && s6.damaged === 0 && s6.blocks === 0, JSON.stringify(s6));
console.log("  frames (ms) intact", JSON.stringify(intact), "meter", meterIntact, "· shotgun", JSON.stringify(shooting), "meter", meterShooting, "· blasting", JSON.stringify(blasting), "meter", meterBlasting);
check("10. Frame time: shredding and blasting stay near the intact scene (median within 1.6x and under 34 ms)", shooting.median <= Math.max(intact.median * 1.6, 18) && blasting.median <= Math.max(intact.median * 1.6, 18) && blasting.median < 34, JSON.stringify({ intact, shooting, blasting }));
const save1 = await saved();
check("11. The saved sandbox and world are unchanged by the shooting", save0 === save1, `${save0.slice(0, 200)} vs ${save1.slice(0, 200)}`);
check("12. No page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
clearTimeout(watchdog);
await browser.close();
process.exit(done());
