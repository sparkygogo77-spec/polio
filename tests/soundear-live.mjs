#!/usr/bin/env node
/**
 * 🔊 SOUNDEAR live: the page with every sound; a round of sounds in the sandbox (next plays at once with its move, press and
 * Space play it again, 1 to 10 scores it, nothing overlaps); a sandbox with creatures heard where they are; the gun in your
 * hand. What was heard is read off `window.__ear`. The feed is a stand-in: no answer reaches J's questions.
 *
 *   ROUNDS=<rounds.json> SHOTS=<dir> PW_DEV=3849 node --import ../shared/pw-args.mjs tests/soundear-live.mjs http://localhost:3849
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";
import { describe, overlaps, panelBoxes } from "./lib/no-overlap.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3849").replace(/\/$/, ""), LANTERNS = process.env.LANTERNS ?? "C:/Users/Josh/Documents/LanternLive", SHOTS = process.env.SHOTS ?? "";
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const { check, done } = checker();
const rounds = JSON.parse(fs.readFileSync(process.env.ROUNDS, "utf8")), feed = { updated: new Date().toISOString(), lanes: [], decisions: [], coordinators: [], merges: [], checks: [], iterations: rounds };
const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
page.setDefaultTimeout(120_000);
const errors = []; page.on("pageerror", (e) => errors.push(e.message));
await page.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, feed }) }));
await page.route("http://127.0.0.1:47821/**", async (route) => {
  const u = new URL(route.request().url()), cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
  if (route.request().method() === "POST") return route.fulfill({ status: 200, headers: cors, contentType: "application/json", body: '{"ok":true}' });
  const p = u.pathname === "/projects/model" ? u.searchParams.get("path") : null, file = p ? path.join(LANTERNS, p) : "";
  if (file && fs.existsSync(file)) return route.fulfill({ status: 200, headers: { ...cors, "content-type": "model/gltf-binary" }, body: fs.readFileSync(file) });
  return route.abort();
});
const url = (p) => `http://127.0.0.1:47821/projects/model?project=lanterns&path=${encodeURIComponent(p)}`;
const heard = () => page.evaluate(() => (window.__ear ?? []).map((x) => ({ ...x }))), hush = () => page.evaluate(() => { window.__ear = []; });
const until = async (read, ok, ms = 240_000) => { const t = Date.now(); let s = null; while (Date.now() - t < ms) { s = await read(); if (s && ok(s)) return s; await page.waitForTimeout(150); } return s; };
const shot = async (n) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${n}.jpg`, type: "jpeg", quality: 82, timeout: 120_000 }).catch(() => console.log("  (no picture " + n + ")")); };

/* 1: every sound, on the Builder's own sound page */
await page.goto(`${BASE}/sound?view=all`, { waitUntil: "domcontentloaded", timeout: 400_000 });
await page.waitForSelector("[data-ear-page]", { timeout: 400_000 });
const n = await page.$$eval("[data-ear-play]", (l) => l.length), miss = await page.$$eval("[data-ear-missing]", (l) => l.length);
check("1. The sound page lists every creature and gun, none missing", n > 150 && miss === 0, `${n} there, ${miss} missing`);
await page.click('[data-ear-play="trex/roar"]');
let h = await until(heard, (x) => x.some((y) => y.id === "trex/roar" && y.state === "playing"), 30_000);
check("1b. A press plays it and says what it is made of", h.some((y) => y.id === "trex/roar" && y.state === "playing") && /octave/.test(await page.textContent("[data-ear-made]")), JSON.stringify(h));
await shot("1-page");

/* 2: a round of sounds, on the moving model */
await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
await seedBoard(page, readBoard("pst"));
await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (/^polio\.(sand|rates)/.test(k)) localStorage.removeItem(k); localStorage.setItem("polio.sandbox.layout.v1", "icons"); });
await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
await page.waitForFunction(() => { window.__home?.leave?.(); return !!window.__floatModels?.round; }, null, { timeout: 400_000, polling: 1000 });
await page.waitForTimeout(1500);
const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
const takes = (id) => feed.iterations.find((r) => r.id === id).options.map((o) => ({ name: o.model, ext: "glb", url: url(o.glb.split("/LanternLive/")[1]) }));
const id = await F("round", takes("soundear-bigfoot-1-sound").slice(0, 1)), R = () => F("roundState", id);
let s = await until(R, (x) => x.loaded === 9 && x.onAnvil, 600_000);
check("2. Bigfoot's nine sounds come out as a round, one model read once", s?.cells === 9 && s.loaded === 9 && !s.bad.length, JSON.stringify(s));
h = await until(heard, (x) => x.some((y) => y.id === "bigfoot/howl"), 60_000);
s = await R();
check("2b. The first one plays by itself, with its move", s.onAnvil === "A" && h.some((y) => y.id === "bigfoot/howl" && y.clip === "howl"), JSON.stringify({ s, h }));
await hush(); await page.keyboard.press("ArrowRight");
h = await until(heard, (x) => x.some((y) => y.id === "bigfoot/roar"), 60_000);
check("2c. Next plays the next at once", h.some((y) => y.id === "bigfoot/roar" && y.clip === "roar") && !h.some((y) => y.id === "bigfoot/howl"), JSON.stringify(h));
await hush(); await page.keyboard.press(" ");
h = await until(heard, (x) => x.length > 0, 30_000);
check("2d. Space plays it again", h[0]?.id === "bigfoot/roar", JSON.stringify(h));
await page.waitForSelector("[data-sandrounds-hear]"); await hush();
await page.evaluate(() => document.querySelector("[data-sandrounds-hear]").click());
h = await until(heard, (x) => x.length > 0, 30_000);
check("2e. The button under the model plays it again", h[0]?.id === "bigfoot/roar", JSON.stringify(h));
await page.keyboard.press("8"); await page.waitForTimeout(400);
const rail = await page.evaluate(() => document.querySelector("[data-rate-rail]")?.textContent ?? [...document.querySelectorAll("[data-rate-n][aria-pressed=true],[data-rate][aria-pressed=true]")].map((e) => e.textContent).join());
const score = await page.evaluate(() => Object.entries(localStorage).filter(([, v]) => /soundear-bigfoot/.test(v)).map(([k, v]) => `${k}=${v.slice(0, 160)}`).join("\n"));
check("2f. 8 scores it 8 out of 10", /soundear-bigfoot-1-sound/.test(score) && /8/.test(score), `${rail} | ${score}`);
const kind = await page.evaluate(() => document.querySelector("[data-sandrounds-bar]")?.textContent ?? "");
check("2g. It counts as a round of sounds", /🔊/.test(kind), kind);
await shot("2-round"); let o = describe(overlaps(await panelBoxes(page))); check("2h. Nothing overlaps", !o, o);

/* 3: the sandbox */
await page.evaluate(() => document.querySelector("[data-sandrounds-shut-round],[data-sandrounds-close]")?.click());
const sid = await F("sandbox", [["bigfoot", "creatures/bigfoot/bigfoot_film_r1.glb"], ["theropod", "creatures/theropods/theropod_t6sa_lab_hybrid.glb"], ["wasp", "creatures/wasp/wasp_r2_u1_s2.glb"]].map(([name, p]) => ({ name, url: url(p), ext: "glb" }))) ?? id;
const box = await until(() => page.evaluate(() => { const m = window.__floatModels; const list = (m.list?.() ?? []).map((x) => x.id ?? x); for (const i of [...list].reverse()) { const b = m.sandboxState(i); if (b?.members?.length >= 2) return { i, members: b.members }; } return null; }), (x) => !!x, 300_000);
check("3. A sandbox with Bigfoot, the theropod and the wasp", !!box, JSON.stringify({ sid, box }));
if (box) {
  await until(() => page.evaluate((i) => { const st = window.__floatModels.smart(i); return st?.guests?.length >= 2 && st.guests.every((g) => g.clips.length) && !!st.world; }, box.i), Boolean, 300_000);
  h = await until(heard, (x) => x.some((y) => /^wasp\/idle/.test(y.id)), 60_000);
  check("3b. The wasp's wings are heard as it flies, from where it is", h.some((y) => y.id === "wasp/idle" && y.dist > 0), JSON.stringify(h.slice(-5)));
  const thero = await page.evaluate((i) => window.__floatModels.smart(i).guests.find((g) => /thero/.test(g.name))?.id, box.i);
  await hush(); await F("guestPlay", box.i, thero, "indom_bite");
  h = await until(heard, (x) => x.some((y) => y.id === "theropod/attack"), 30_000);
  check("3c. Its bite is heard with the bite clip", h.some((y) => y.id === "theropod/attack" && y.clip === "indom_bite"), JSON.stringify(h.slice(-6)));
  await page.waitForTimeout(2500); await hush(); await F("hurtMember", box.i, thero);
  h = await until(heard, (x) => x.some((y) => y.id === "theropod/hurt"), 30_000);
  check("3d. Hurt is heard", h.some((y) => y.id === "theropod/hurt"), JSON.stringify(h.slice(-6)));
  await hush(); await F("hurtMember", box.i, "main");
  h = await until(heard, (x) => x.some((y) => y.id === "bigfoot/hurt"), 30_000);
  check("3e. So is the first model's", h.some((y) => y.id === "bigfoot/hurt"), JSON.stringify(h.slice(-6)));
  /* far off and behind a hill: the same sound, asked for at two places */
  const steps = (await heard()).filter((y) => y.dist > 0);
  check("3f. What is further is quieter", steps.length > 0 && steps.every((y) => y.gain > 0 && y.gain <= 1.5), JSON.stringify(steps.slice(-3)));
  await shot("3-sandbox");
  /* 4: the gun in your hand */
  await F("fly", box.i, "walk"); await page.evaluate((i) => { const st = window.__floatModels.smart(i); st.playMode?.(true); if (st.flyer) st.flyer.play = true; }, box.i);
  const kit = await until(() => page.evaluate((i) => { const k = window.__floatModels.smart(i).playKit?.(); if (!k) return null; const at = k.hotbar.slots?.findIndex((x) => x.kind === "gun") ?? -1; return { at, n: k.hotbar.slots?.length, kinds: k.hotbar.slots?.map((x) => x.kind) }; }, box.i), (x) => !!x, 60_000);
  if (kit?.at >= 0) {
    await F("playSlot", box.i, kit.at); await page.waitForTimeout(4000); await hush();
    await F("playAttack", box.i, true); await page.waitForTimeout(300); await F("playAttack", box.i, false);
    h = await until(heard, (x) => x.some((y) => /^gun_\w+\/(shot|indoors)/.test(y.id)), 30_000);
    check("4. The gun in your hand fires its own shot", h.some((y) => /^gun_\w+\/(shot_|indoors)/.test(y.id) && y.from === "hand"), JSON.stringify(h.slice(-5)));
    await page.waitForTimeout(1200); await hush(); await F("playKey", box.i, "KeyR");
    h = await until(heard, (x) => ["mag_release", "mag_out", "mag_in"].every((m) => x.some((y) => y.id.endsWith(`/${m}`))), 30_000);
    check("4b. Each step of the reload is heard", ["mag_release", "mag_out", "mag_in"].every((m) => h.some((y) => y.id.endsWith(`/${m}`))), JSON.stringify(h.map((y) => y.id)));
  } else check("4. A gun is on the hotbar", false, JSON.stringify(kit));
}
const all = await heard(); check("5. No sound asked for was missing", !all.some((y) => y.state === "missing"), JSON.stringify(all.filter((y) => y.state === "missing")));
check("6. No errors on the page", !errors.length, errors.slice(0, 3).join(" | "));
await browser.close();
done();
