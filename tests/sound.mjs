#!/usr/bin/env node
/**
 * 🔊 SOUNDSTUDIO (J, 30 Nov 2026: "sound effect tracks created from a sound studio program built into the builder
 * (fable 5.2 high job)" and, per mod project, "sound effects of the creatures").
 *
 *   0. pure (no server): every starting sound renders (not silent, never clipped, the same twice); the spider's bite
 *      is tied to the strike clip's hit (0.17 s); the .wav and the .zip are well formed; the files land in a
 *      Minecraft resource pack's layout (assets/lanterns/sounds/entity/spider/bite.wav + sounds.json); a looping
 *      clip passing a cue is seen once a loop.
 *   1. the studio (/sound): the four round-1 arrangements all show the same working parts; pressing the bite plays
 *      it; dragging a track along the timeline moves it; Save .wav downloads a real .wav.
 *   2. the Model view (/models): a model whose clip is `spider_strike` plays the bite as the clip passes 0.17 s, again
 *      each loop, and not while paused; the speaker turns it off.
 *
 *   POLIO_TURBO_ROOT=<Pleo> npx next dev --turbopack -p 3281
 *   node tests/sound.mjs http://localhost:3281
 *
 * Covers: src/features/sound/synth.ts, src/features/sound/presets.ts, src/features/sound/SoundStudio.tsx, src/features/sound/ClipSounds.tsx, src/features/sound/player.ts, src/features/sound/store.ts, src/features/models/ModelsPage.tsx
 */
import { existsSync } from "node:fs";

const BASE = (process.argv[2] ?? "").replace(/\/$/, "");
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

/* ------------------------------------------------------------ 0. pure */
const S = await import("../src/features/sound/synth.ts").catch((e) => { check("synth.ts loads", false, String(e?.message ?? e).split("\n")[0]); return null; });
const P = await import("../src/features/sound/presets.ts").catch((e) => { check("presets.ts loads", false, String(e?.message ?? e).split("\n")[0]); return null; });
if (S && P) {
  const bad = [];
  for (const s of P.PRESETS) {
    const a = S.render(s), b = S.render(s);
    let peak = 0, nan = false, same = a.length === b.length;
    for (let i = 0; i < a.length; i++) { const v = Math.abs(a[i]); if (!(v >= 0)) nan = true; if (v > peak) peak = v; if (a[i] !== b[i]) same = false; }
    if (nan || peak < 0.2 || peak > 0.9001 || !same || Math.abs(a.length / S.RATE - S.soundLength(s)) > 0.01) bad.push(`${s.id} peak ${peak.toFixed(2)}${nan ? " NaN" : ""}${same ? "" : " differs"}`);
  }
  check("0: every starting sound renders: heard, never clipped, the same twice", bad.length === 0, bad.join("; ") || `${P.PRESETS.length} sounds`);
  const need = ["spider-bite", "spider-hiss", "spider-web-spin", "spider-sleep", "spider-feeding"];
  const creatures = new Set(P.PRESETS.map((s) => s.creature));
  check("0: the spider's bite, hiss, web spin, sleep and feeding; a shark and a mammoth too", need.every((id) => P.presetOf(id)) && creatures.has("shark") && creatures.has("mammoth"), [...creatures].join(", "));
  const bite = P.presetOf("spider-bite");
  check("0: the bite is tied to the strike clip's hit at 0.17 s, and is layered", bite.cues.some((c) => c.clip === "spider_strike" && c.at === 0.17) && bite.layers.length >= 3, JSON.stringify(bite.cues));
  const len = S.soundLength(bite);
  check("0: the bite is a short hit (under 0.9 s)", len > 0.15 && len < 0.9, `${len.toFixed(2)} s`);
  const moved = S.render({ ...bite, layers: bite.layers.map((l, i) => (i === 0 ? { ...l, start: l.start + 0.2 } : l)) });
  check("0: moving a track along the timeline changes the sound", moved.length !== S.render(bite).length || moved.some((v, i) => v !== S.render(bite)[i]));
  const wav = S.wavBytes(S.render(bite));
  const dv = new DataView(wav.buffer);
  const tag = (o) => String.fromCharCode(...wav.slice(o, o + 4));
  check("0: the .wav is well formed (RIFF/WAVE, one channel, 16 bit, 44.1 kHz)", tag(0) === "RIFF" && tag(8) === "WAVE" && tag(36) === "data" && dv.getUint16(22, true) === 1 && dv.getUint16(34, true) === 16 && dv.getUint32(24, true) === 44100 && dv.getUint32(40, true) === wav.length - 44);
  check("0: files land in the resource pack's layout", S.packPath("lanterns", bite) === "assets/lanterns/sounds/entity/spider/bite.wav" && S.eventName(bite) === "entity.spider.bite", S.packPath("lanterns", bite));
  const sj = S.soundsJson("lanterns", P.PRESETS);
  check("0: sounds.json names each sound's file", sj["entity.spider.bite"]?.sounds[0] === "lanterns:entity/spider/bite" && Object.keys(sj).length === P.PRESETS.length);
  const zip = S.zipStore([{ name: "assets/lanterns/sounds/entity/spider/bite.wav", bytes: wav }, { name: "assets/lanterns/sounds.json", bytes: new TextEncoder().encode(JSON.stringify(sj)) }]);
  const zv = new DataView(zip.buffer);
  check("0: the .zip is well formed (two files, a directory at its end)", zv.getUint32(0, true) === 0x04034b50 && zv.getUint32(zip.length - 22, true) === 0x06054b50 && zv.getUint16(zip.length - 12, true) === 2 && zv.getUint32(zv.getUint32(zip.length - 6, true), true) === 0x02014b50);
  /* A 0.75 s clip looping at 20 frames a second for three loops: the 0.17 s cue is seen once a loop. */
  let prev = -1, hits = 0;
  for (let f = 0; f < 45; f++) { const now = (f * 0.05) % 0.75; if (S.cueCrossed(prev, now, 0.17)) hits++; prev = now; }
  check("0: a looping clip passes its cue once a loop", hits === 3, `${hits} in three loops`);
  check("0: a take named for a clip counts as that clip; another model does not", S.cueClip({ clip: "spider_bite_a", at: 4.5 }, ["leg_L1Action"], "spiderhunt_spider_bite_a") === "" && S.cueClip({ clip: "spider_strike", at: 0.17 }, ["spider_strike", "spider_idle"], "spider_clips") === "spider_strike" && S.cueClip({ clip: "spider_strike", at: 0.17 }, ["charge"], "dark_lantern") === null);
}

/* ------------------------------------------------------------ 1 and 2: the Builder */
/** A tiny model: one triangle whose only clip is `spider_strike`, 0.75 s. */
function strikeGlb() {
  const bin = Buffer.alloc(84);
  [0, 0, 0, 1, 0, 0, 0, 1, 0].forEach((v, i) => bin.writeFloatLE(v, i * 4));
  [0, 0.375, 0.75].forEach((v, i) => bin.writeFloatLE(v, 36 + i * 4));
  [0, 0, 0, 0, 0.5, 0, 0, 0, 0].forEach((v, i) => bin.writeFloatLE(v, 48 + i * 4));
  const json = {
    asset: { version: "2.0" }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ name: "spider_body", mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
    buffers: [{ byteLength: 84 }],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: 36 }, { buffer: 0, byteOffset: 36, byteLength: 12 }, { buffer: 0, byteOffset: 48, byteLength: 36 }],
    accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: "VEC3", min: [0, 0, 0], max: [1, 1, 0] }, { bufferView: 1, componentType: 5126, count: 3, type: "SCALAR", min: [0], max: [0.75] }, { bufferView: 2, componentType: 5126, count: 3, type: "VEC3" }],
    animations: [{ name: "spider_strike", samplers: [{ input: 1, output: 2, interpolation: "LINEAR" }], channels: [{ sampler: 0, target: { node: 0, path: "translation" } }] }],
  };
  let j = Buffer.from(JSON.stringify(json));
  if (j.length % 4) j = Buffer.concat([j, Buffer.alloc(4 - (j.length % 4), 0x20)]);
  const head = Buffer.alloc(12);
  head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + j.length + 8 + bin.length, 8);
  const jh = Buffer.alloc(8); jh.writeUInt32LE(j.length, 0); jh.writeUInt32LE(0x4e4f534a, 4);
  const bh = Buffer.alloc(8); bh.writeUInt32LE(bin.length, 0); bh.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([head, jh, j, bh, bin]);
}

if (BASE) {
  const live = await fetch(BASE, { method: "HEAD" }).then(() => true, () => false);
  if (!live) check("1: a Builder to open", false, `${BASE} is down`);
  else {
    const { chromium } = await import("playwright-core");
    const exe = [process.env.PW_CHROMIUM, "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"].find((p) => p && existsSync(p));
    const browser = await chromium.launch({ headless: true, ...(exe ? { executablePath: exe } : {}), args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required"] });
    const errors = [];
    try {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
      const page = await ctx.newPage();
      page.on("pageerror", (e) => errors.push(String(e.message).split("\n")[0]));
      const plays = () => page.evaluate(() => (window.__soundPlays ?? []).map((p) => ({ ...p })));

      /* 1. the studio */
      const seen = [];
      for (const l of ["a", "b", "c", "d"]) {
        await page.goto(`${BASE}/sound?layout=${l}`, { waitUntil: "domcontentloaded" });
        await page.locator(`[data-sound-studio="${l}"]`).waitFor({ timeout: 90_000 });
        const parts = await page.evaluate(() => ({
          rows: document.querySelectorAll("[data-sound-row]").length,
          bite: !!document.querySelector('[data-sound-row="spider-bite"]'),
          head: document.querySelector("[data-sound-head]")?.getAttribute("data-sound-head"),
          tracks: document.querySelectorAll("[data-sound-block], [data-sound-strip]").length,
          inspector: !!document.querySelector("[data-sound-inspector]"),
          save: !!document.querySelector("[data-sound-save-all]"),
          fits: document.documentElement.scrollWidth <= window.innerWidth + 1,
        }));
        seen.push(`${l}:${parts.rows}/${parts.tracks}`);
        check(`1: arrangement ${l.toUpperCase()} shows the sounds, the bite's tracks, the track picked and Save`, parts.rows >= 9 && parts.bite && parts.head === "spider-bite" && parts.tracks >= 4 && parts.inspector && parts.save && parts.fits, JSON.stringify(parts));
      }
      await page.goto(`${BASE}/sound`, { waitUntil: "domcontentloaded" });
      await page.locator('[data-sound-studio="a"]').waitFor({ timeout: 60_000 });
      await page.locator('[data-sound-head] [data-sound-play="spider-bite"]').click();
      await page.waitForFunction(() => (window.__soundPlays ?? []).length > 0, null, { timeout: 5000 }).catch(() => {});
      const first = await plays();
      check("1: pressing the bite plays it", first.length === 1 && first[0].id === "spider-bite", JSON.stringify(first));
      const block = page.locator("[data-sound-block]").nth(1);
      const before = await block.evaluate((el) => el.getBoundingClientRect().left);
      const box = await block.boundingBox();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width / 2 + 120, box.y + box.height / 2, { steps: 6 });
      await page.mouse.up();
      const after = await block.evaluate((el) => el.getBoundingClientRect().left);
      const kept = await page.evaluate(() => JSON.parse(localStorage.getItem("polio.sound-studio.v1") ?? "{}")?.state?.sounds?.find((s) => s.id === "spider-bite")?.layers?.[1]?.start);
      check("1: dragging a track along the timeline moves it, and it is kept", after > before + 40 && kept > 0.05, `left ${Math.round(before)} → ${Math.round(after)}, starts at ${kept} s`);
      const [dl] = await Promise.all([page.waitForEvent("download", { timeout: 10_000 }), page.locator("[data-sound-save]").click()]);
      const file = await dl.path();
      const { readFileSync } = await import("node:fs");
      const bytes = readFileSync(file);
      check("1: Save .wav downloads a real .wav", dl.suggestedFilename() === "spider_bite.wav" && bytes.subarray(0, 4).toString() === "RIFF" && bytes.length > 5000, `${dl.suggestedFilename()} ${bytes.length} bytes`);
      await page.evaluate(() => localStorage.removeItem("polio.sound-studio.v1"));

      /* 2. the Model view */
      const glb = strikeGlb();
      await page.route("**/__soundtest/spider_strike_take.glb", (r) => r.fulfill({ status: 200, contentType: "model/gltf-binary", body: glb }));
      await page.goto(`${BASE}/models?model=${encodeURIComponent("/__soundtest/spider_strike_take.glb")}&name=spider_strike_take`, { waitUntil: "domcontentloaded" });
      await page.locator("[data-model-play]").waitFor({ timeout: 90_000 });
      await page.locator('[data-clip-sounds="on"]').waitFor({ timeout: 20_000 }).catch(() => {});
      check("2: a model with the strike clip shows its sounds are on", (await page.locator("[data-clip-sounds]").getAttribute("data-clip-sounds-tied").catch(() => "")) === "spider-bite");
      await page.evaluate(() => { window.__soundPlays = []; });
      if ((await page.locator("[data-model-play]").getAttribute("data-model-play")) === "paused") await page.locator("[data-model-play-toggle]").click();
      await page.waitForFunction(() => (window.__soundPlays ?? []).length >= 2, null, { timeout: 30_000 }).catch(() => {});
      const onModel = await plays();
      const inStep = onModel.length >= 2 && onModel.every((p) => p.id === "spider-bite" && p.clip === "spider_strike" && p.clipTime >= 0.17);
      check("2: the bite plays as the strike passes 0.17 s, again each loop", inStep, JSON.stringify(onModel.slice(0, 3)));
      await page.locator("[data-model-play-toggle]").click();
      const paused = (await plays()).length;
      await page.waitForTimeout(1600);
      check("2: paused, nothing plays", (await plays()).length === paused && (await page.locator("[data-model-play]").getAttribute("data-model-play")) === "paused");
      await page.locator("[data-clip-sounds]").click();
      await page.locator("[data-model-play-toggle]").click();
      await page.waitForTimeout(2200);
      check("2: the speaker turns the sounds off", (await plays()).length === paused && (await page.locator("[data-clip-sounds]").getAttribute("data-clip-sounds")) === "off");
      check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
    } finally { await browser.close(); }
  }
} else console.log("  (no Builder URL given: the pure checks only)");

const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
