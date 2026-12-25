// node --import ./tests/lib/ts-resolve.mjs tests/c129-gun-settings.mjs   (BASE=http://localhost:3936 adds the browser walks; GUN=pistol|rifle|sniper picks one; SHOTS=<folder> keeps pictures)
/**
 * 🔧 C129GUNSET (J, 22 Dec 2026: "all of my gun settings should be one button"): one Gun settings panel with every setting the older
 * places had, none twice; first and third person apart; five hand fits; what he saved still applies; clear of the sights.
 * Covers: src/features/play/gunSettings, src/features/play/SniperAdsPanel.tsx, src/features/play/AdsViewmodelPanel.tsx,
 * src/features/play/RecoilPelletsPanel.tsx, src/features/play/HandPanel.tsx, src/features/models/held/GunTune.tsx
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import { registerHooks } from "node:module";
/* the site's own config, which the shared resolver does not know */
registerHooks({ resolve: (spec, ctx, next) => next(spec === "@site" ? new URL("../site.config.ts", import.meta.url).href : /^next\/[\w-]+$/.test(spec) ? `${spec}.js` : spec, ctx) });
const kept = new Map();
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => void kept.set(k, String(v)), removeItem: (k) => void kept.delete(k) };
const React = (await import("react")).default, { renderToStaticMarkup } = await import("react-dom/server");
const { GunSettingsBody } = await import("../src/features/play/gunSettings/GunSettingsBody.tsx");
const R = await import("../src/features/play/gunSettings/rules.ts");
const { controls } = await import("../src/features/play/sniperAds.ts");
const { SniperAds } = await import("../src/features/play/SniperAdsPanel.tsx");

let bad = 0, n = 0;
const ok = async (name, f) => { n++; try { await f(); console.log(`PASS ${name}`); } catch (e) { bad++; console.log(`FAIL ${name}\n     ${String(e?.stack ?? e).split("\n").slice(0, 8).join("\n     ")}`); } };

/* a gun in hand, as far as the panel asks: a sight, a magazine and a grip on it */
const names = ["a_sight", "a_mag", "a_gripL"];
const fake = (name, sniper = false) => {
  const ads = new SniperAds(); if (sniper) { ads.enabled = ads.held = true; }
  return { itemNow: () => ({ url: "x.glb", name, root: { traverse: (f) => names.forEach((x) => f({ name: x })) } }), lookOver: null,
    gun: { ads, gunName: () => name, gunId: () => "x.glb", info: () => ({ clips: ["g_idle", "g_fire", "g_reload"], locked: false }), state: { w: { damage: 40, rpm_max: 630 }, len: { g_fire: 0.1 } } } };
};
const draw = (p) => renderToStaticMarkup(React.createElement(GunSettingsBody, { url: "x.glb", name: "Test gun", group: "size", setGroup() {}, query: "", setQuery() {}, ...p }));
const ids = (html, attr = "data-gun-setting") => [...html.matchAll(new RegExp(`${attr}="([^"]*)"`, "g"))].map((m) => m[1]);
const section = (html, g) => html.split(/data-gun-group="/).find((s) => s.startsWith(`${g}"`)) ?? "";

await ok("1. six groups in J's order, one search box, a reset in each", () => {
  const html = draw({ kit: fake("Test gun") });
  assert.deepEqual(ids(html, "data-gun-group"), ["size", "aim", "sights", "kick", "fire", "hands"]);
  assert.deepEqual(R.GROUPS.map((g) => g.label), ["Size and place", "Aiming", "Sights", "Kick", "Firing", "Hands"]);
  assert.equal(ids(html, "data-gun-group-reset").length, 6); assert.equal(html.match(/type="search"/g).length, 1);
});
/* every setting the Gun Panel (Fire, Ballistics, Feel, Tuning & Finish), GunTune, the sight editor and the sniper panel had */
const WHERE = {
  size: ["fpScale", "fpWidth", "tpScale", "tpWidth", "handX", "handY", "handZ", "finish"], aim: ["adsScope", "adsSize", "adsDist", "adsPersp", "adsX", "adsY", "aim"],
  sights: ["sightEditor"], kick: ["kick", "kickScale", "kickPreview"],
  fire: ["mode", "rpm", "damage", "rate", "rounds", "reload", "range", "volume", "bulletMm", "power", "chipScale", "flashScale", "presets", "moves", "stats"],
  hands: ["oneHand", "hold-size", "hold-out", "hold-down", "hold-reach", "hold-pitch", "hold-yaw", "hold-roll"],
};
await ok("2. every old setting is there, in its group, and none twice", () => {
  const html = draw({ kit: fake("Test gun") }), all = ids(html);
  assert.equal(new Set(all).size, all.length, "no row twice");
  for (const [g, want] of Object.entries(WHERE)) { const have = ids(section(html, g)); for (const id of want) assert.ok(have.includes(id), `${id} in ${g}`); }
  assert.equal(new Set(ids(html, "data-gun-part")).size, 3, "each attachment once");
  assert.deepEqual(ids(html, "data-hand-knob").filter((k) => ["damage", "rate"].includes(k)), [], "the finish knobs do not repeat the shooting numbers");
  for (const w of ["Front style", "Rear style", "Front width", "Rear gap", "Elevation", "Windage", "Glow colour", "Merge with"]) assert.ok(section(html, "sights").includes(`"${w}"`), w);
});
await ok("2b. the sight editor names the gun itself, in Play and in a gun view with no kit", () => {
  for (const kit of [fake("BO2 AN-94"), undefined]) {
    const html = section(draw({ kit, name: "BO2 AN-94" }), "sights");
    assert.ok(html.includes("Sight for BO2 AN-94") && html.includes("wear on BO2 AN-94<"), kit ? "in Play" : "no kit");
  }
});
await ok("3. Burst brings its shots and gap; a sniper brings every scope number", async () => {
  const { useBallistics } = await import("../src/features/play/ballistics.ts");
  const html = draw({ kit: fake("AN-94 rifle") }); assert.ok(ids(html).includes("burstCount") && ids(html).includes("gapMs"));
  const scope = section(draw({ kit: fake("DSR-50 sniper", true) }), "aim");
  for (const [label] of Object.values(controls)) assert.ok(scope.includes(`"${label}"`), label);
  assert.ok(!section(html, "aim").includes("Sniper ADS")); void useBallistics;
});
await ok("4. first and third person each under their own heading; a gun in a view has them too", () => {
  for (const kit of [fake("Test gun"), null]) {
    const s = section(draw({ kit }), "size"), a = s.indexOf("First person · what you see"), b = s.indexOf("Third person · what others see"), at = (id) => s.indexOf(`data-gun-setting="${id}"`);
    assert.ok(a > 0 && b > a); assert.ok(at("fpScale") > a && at("fpWidth") < b && at("tpScale") > b && at("tpWidth") > b);
  }
});
await ok("5. at least three different hand fits, each kept by the stores as it is", () => {
  assert.ok(R.HAND_FITS.length >= 4); assert.equal(new Set(R.HAND_FITS.map((f) => JSON.stringify([f.hand, f.size]))).size, R.HAND_FITS.length);
  for (const f of R.HAND_FITS) { assert.equal(R.fitOf({ ...f.hand, ...f.size })?.id, f.id); for (const v of Object.values(f.hand)) assert.ok(Math.abs(v) <= 0.25); assert.ok(f.size.fpScale >= 0.4 && f.size.fpScale <= 2 && f.size.fpWidth >= 0.6); }
});
await ok("6. search finds by plain words, across the groups", () => {
  const find = (q) => ids(draw({ kit: fake("Test gun"), query: q }));
  assert.deepEqual(find("muzzle flash"), ["flashScale"]); assert.ok(find("recoil").includes("kick")); assert.ok(find("others see").includes("tpScale")); assert.deepEqual(find("zzz"), []);
});
await ok("7. it stands clear of the sights, the Rounds bar, the hotbar and the map", () => {
  for (const [w, h] of [[1280, 800], [1500, 900], [900, 640]]) {
    const map = { left: 8, right: 168, top: h - 210, bottom: h - 50 }, s = R.placePanel({ w, h }, [], [map], { left: 56, top: 48 }, 1200);
    assert.ok(s.left + s.width <= w / 2 - 80, `${w}: the middle is free`); assert.ok(s.top + s.maxHeight <= map.top - 8, `${w}: above the map`);
  }
});

const BASE = process.env.BASE;
if (BASE) {
  /* on the graphics card: drawn in software this scene runs at 1 fps (SOFT=1 keeps that, for a PC without one) */
  const { chromium } = await import("playwright-core"), launch = chromium.launch.bind(chromium);
  if (!process.env.SOFT) chromium.launch = (o) => launch({ ...o, args: ["--no-sandbox", "--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
  const L = await import("./lib/c117-w2-live.mjs"), LIVE = "C:/Users/Josh/Documents/LanternLive/", SHOTS = process.env.SHOTS;
  const GUNS = { pistol: "exp-pistol-1200/gun_b23r_1200_neon_xhigh_v1.glb", rifle: "creatures/arsenal/arsenal_an94_1_1.glb", sniper: "neon-foundry/helium_high_gun_dsr50_v2.glb" };
  const pick = process.env.GUN ? [process.env.GUN] : Object.keys(GUNS);
  for (const kind of pick) await ok(`L. ${kind}: in hand in the Builder`, async () => {
    const file = GUNS[kind], base = file.split("/").pop().replace(".glb", "");
    if (!fs.existsSync(LIVE + file)) throw new Error(`no ${file} on this PC`);
    const { browser, page, errors } = await L.open({ w: 1500, h: 900 });
    const shot = (name) => SHOTS ? page.screenshot({ path: `${SHOTS}/${kind}-${name}.jpg`, type: "jpeg", quality: 70, timeout: 60_000 }).catch(() => {}) : null;
    try {
      await page.context().route("http://127.0.0.1:47821/projects/model?**", (r) => r.fulfill({ status: 200, contentType: "model/gltf-binary", headers: { "access-control-allow-origin": "*" }, body: fs.readFileSync(LIVE + file) }));
      /* what J saved with the older panels */
      await page.addInitScript((b) => { if (!localStorage.getItem("polio.anvil.tune.v1")) localStorage.setItem("polio.anvil.tune.v1", JSON.stringify({ [b]: { off: [], words: {}, base: {}, on: { gun: { damage: 77, adsSize: 0.66, fpScale: 0.8, tpScale: 1.25 } } } })); }, base);
      await L.builder(page, BASE);
      await L.F(page, "sandbox", [{ name: base, ext: "glb", url: `http://127.0.0.1:47821/projects/model?project=lanterns&path=${encodeURIComponent(file)}` }]);
      const st = (src) => page.evaluate((s) => { const id = document.querySelector("[data-float-model]")?.getAttribute("data-float-model"), v = id && window.__floatModels.smart(id); return v ? (0, eval)(`(${s})`)(v) : null; }, src);
      await L.until(page, () => st("(s) => !!s.anvil?.now"), (x) => x, 120_000);
      await L.until(page, () => st("(s) => { if (!(s.flyer?.on && s.flyer.play)) s.holdItem(); return !!document.querySelector('[data-gun-settings-button]'); }"), (x) => x, 60_000);
      const KEYS = ["[data-gun-settings]", "[data-play-hotbar]", "[data-sandrounds-bar]", "[data-minimap]", "[data-sandbox-panels]", "[data-mod-physics]", "[data-model-board-foot]"];
      const box = (s) => page.evaluate((q) => { const r = document.querySelector(q)?.getBoundingClientRect(); return r && r.width ? { l: r.left, r: r.right, t: r.top, b: r.bottom } : null; }, s);
      const click = async (s) => { await page.waitForSelector(s, { state: "attached" }); await page.locator(s).first().scrollIntoViewIfNeeded(); assert.equal(await L.onTop(page, s), "yes", s); await page.locator(s).first().click(); };
      assert.equal(await page.locator("[data-gun-settings-button]").count(), 1, "one button");
      assert.equal(await page.evaluate(() => [...document.querySelectorAll("[data-ballistics],[data-gun-tune],[data-hand-panel]")].filter((e) => e.getBoundingClientRect().width).length), 1, "and no older gun panel beside it");
      await page.waitForTimeout(700); await shot("shut");
      assert.deepEqual((await L.clashes(page, KEYS)).out.filter((x) => /gun settings/i.test(x)), [], "the button has its own place");
      await click("[data-gun-settings-button]"); await page.waitForSelector("[data-gun-settings=open]");
      const val = (id) => page.evaluate((k) => Number(document.querySelector(`[data-gun-setting="${k}"] input[type=range]`)?.value), id);
      assert.deepEqual([await val("damage"), await val("adsSize"), await val("fpScale"), await val("tpScale")], [77, 0.66, 0.8, 1.25], "what he saved shows");
      assert.equal(await st("(s) => s.playKit().gun.info().set.damage"), 77, "and the gun wears it");
      const slide = (id, v) => page.evaluate(([k, x]) => { const e = document.querySelector(`[data-gun-setting="${k}"] input[type=range]`); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(e, String(x)); e.dispatchEvent(new Event("input", { bubbles: true })); }, [id, v]);
      const store = (k) => page.evaluate(([b, id]) => JSON.parse(localStorage.getItem("polio.anvil.tune.v1"))[b].on.gun[id], [base, k]);
      await slide("fpScale", 1.1); assert.deepEqual([await store("fpScale"), await store("tpScale")], [1.1, 1.25], "first person moves alone");
      for (const f of ["close", "out", "centre", "small"]) { await click(`[data-gun-fit=${f}]`); await page.waitForTimeout(900); await shot(`fit-${f}`); assert.equal(await page.locator(`[data-gun-fit=${f}][aria-pressed=true]`).count(), 1); }
      await click("[data-gun-fit=mine]"); assert.equal(await store("fpScale"), 1.1, "his own place comes back");
      /* aiming, at both sizes */
      await click("[data-gun-tab=aim]");
      for (const [w, h] of [[1280, 800], [1500, 900]]) {
        await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(1500);
        const aim = await L.until(page, () => st("(s) => s.playKit().state().gun.aim"), (x) => x > 0.95, 20_000); assert.ok(aim > 0.95, `aiming (${aim})`);
        const p = await box("[data-gun-settings]"), c = await st("(s) => { const r = s.playKit().gun.hudHost.getBoundingClientRect(); return { x: r.left + r.width / 2, w: r.width }; }");
        assert.ok(p.r <= c.x - 75, `${w}: clear of the sights ${JSON.stringify([p, c])}`);
        for (const g of ["aim", "sights", "fire", "size"]) { await click(`[data-gun-tab=${g}]`); await page.waitForTimeout(700); assert.deepEqual((await L.clashes(page, KEYS)).out.filter((x) => /gun setting/i.test(x)), [], `${w} ${g}`); }
        await click("[data-gun-tab=aim]"); await page.waitForTimeout(1500); await shot(`aim-${w}`);
      }
      const size = () => st("(s) => s.playKit().gun.adsScale"), was = await size();
      await slide("adsSize", 1.3); await page.waitForTimeout(900); assert.ok(await size() > was * 1.3, "bigger while he aims");
      if (kind !== "sniper") { await click("[data-gun-aim-look=small]"); await page.waitForTimeout(1200); await shot("aim-small-gun"); assert.equal(await store("adsPersp"), 1); }
      await click("[data-gun-group-reset=aim]"); assert.equal(await store("adsSize"), undefined); assert.equal(await store("damage"), 77, "the reset is for its own group");
      if (kind === "sniper") assert.ok(await page.locator('[data-gun-setting=scope] [aria-label="Sniper ADS"]').count(), "the scope's numbers");
      await click("[data-gun-settings-button]"); assert.equal(await page.locator("[data-gun-settings=shut]").count(), 1);
      await page.waitForTimeout(500); assert.equal(await st("(s) => s.playKit().gun.info().locked"), false, "the gun comes down again");
      await page.keyboard.press("b"); await page.waitForSelector("[data-gun-settings=open]"); await page.keyboard.press("b"); await page.waitForSelector("[data-gun-settings=shut]");
      /* the Rounds bar's own gun key leads to the same panel */
      await st("(s) => s.flyer.freeMouse()"); await page.waitForTimeout(400); /* Play holds the mouse until Esc */
      if (await page.locator("[data-sandrounds-tune]").count()) { await click("[data-sandrounds-tune]"); await page.waitForSelector("[data-gun-settings=open]"); assert.equal(await page.locator("[data-gun-tune]").count(), 0); await page.keyboard.press("b"); await page.waitForSelector("[data-gun-settings=shut]"); } else console.log("     (no gun key on the Rounds bar here)");
      /* third person: still there, and its own size moves the gun others see */
      await page.keyboard.press("F5"); await L.until(page, () => st("(s) => s.playKit().gun.outside"), (x) => x, 10_000); assert.equal(await st("(s) => !!s.playKit().gun.outside"), true, "seen from outside");
      await page.keyboard.press("b"); await page.waitForSelector("[data-gun-settings=open]"); await click("[data-gun-tab=size]");
      await slide("tpScale", 0.6); await page.waitForTimeout(900); await shot("third-small"); await slide("tpScale", 1.8); await page.waitForTimeout(900); await shot("third-big");
      assert.deepEqual([await store("tpScale"), await store("fpScale")], [1.8, 1.1], "third person moves alone");
      assert.deepEqual(errors, [], "page errors");
    } catch (e) { await shot("failed"); throw e; } finally { await browser.close(); }
  });
}
console.log(`\n${n - bad} passed, ${bad} failed${BASE ? "" : " (no BASE: the browser walks did not run)"}`);
process.exit(bad ? 1 : 0);
