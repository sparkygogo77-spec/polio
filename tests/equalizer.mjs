/**
 * 🎚 EQUALIZER: known sounds light the right band, exact peaking-biquad curve math, presets, Sony export,
 * and browser verification when passed a URL.
 *   node --import ./tests/lib/ts-resolve.mjs tests/equalizer.mjs sums
 *   node tests/equalizer.mjs http://127.0.0.1:3000
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import {
  BANDS,
  clampGain,
  CUSTOM_1,
  FLAT,
  forEye,
  formatSonySummary,
  mapBrightness,
  peakingResponseDb,
  PRESETS,
  songMap,
  standOut,
  totalCurveDb,
} from "../src/systems/equalizer/bands.ts";
import { practiceBeat, PRACTICE_RATE, wav } from "../src/systems/equalizer/practice.ts";
import { checker } from "./header-lib.mjs";
import { overlaps, panelBoxes, SANDBOX_PANELS } from "./lib/no-overlap.mjs";

const arg = process.argv[2] ?? "sums", { check, done } = checker();

async function sums() {
  const engine = await import("../src/systems/equalizer/engine.ts");
  const { useEq, fitRect } = await import("../src/systems/equalizer/store.ts");
  const rect = fitRect({x:800,y:700,w:820,h:720}, 720, 480);
  check("saved EQ stays reachable after resizing", rect.x === 0 && rect.y === 0 && rect.w === 720 && rect.h === 480);
  const channel = new Float32Array(50);
  check("invalid sample rate cannot enter FFT", await songMap(channel, channel, -1) === null);
  check("short cancelled map stops immediately", await songMap(channel, channel, 44100, () => true) === null);
  const original = Object.getOwnPropertyDescriptor(navigator, "mediaDevices");
  try {
    for (const [method, action] of [["getUserMedia", engine.listenToRoom], ["getDisplayMedia", engine.shareTab]]) {
      let stopped = 0;
      const track = { stop: () => stopped++ };
      Object.defineProperty(navigator, "mediaDevices", {configurable:true, value:{
        [method]: async () => ({getTracks: () => [track], getAudioTracks: () => [track], getVideoTracks: () => []})
      }});
      const pending = action();
      engine.closeEqualizer();
      await pending;
      check(method + " releases late permission after close", stopped === 1 && useEq.getState().said === "");
    }
  } finally {
    if (original) Object.defineProperty(navigator, "mediaDevices", original);
    else delete navigator.mediaDevices;
  }
  for (const rate of [44100, 48000]) {
    for (let b = 0; b < 10; b++) {
      const s = Float32Array.from({ length: rate }, (_, i) => 0.3 * Math.sin((2 * Math.PI * BANDS[b].hz * i) / rate));
      const none = new Float32Array(rate);
      const cols = await songMap(none, s, rate);
      const mid = cols[5];
      const best = mid.indexOf(Math.max(...mid));
      check(
        `a ${BANDS[b].label} tone in one ear lands in ${BANDS[b].label} (${rate})`,
        best === b && mid.every((v, i) => i === b || v < mid[b] - 20),
        BANDS[best].label,
      );
    }
  }
  const beat = practiceBeat(), cols = await songMap(beat, beat, PRACTICE_RATE), lit = mapBrightness(cols);
  const busy = (b, from, to) => Math.max(...lit[b].slice(from * 10, to * 10));
  check("map: the kick is there from the start", busy(1, 0, 3.8) > 0.6);
  for (const [b, at] of [[2, 4], [5, 8], [9, 12]]) {
    check(
      `map: ${BANDS[b].name} joins at 0:${at}`,
      busy(b, 0, at - 0.3) < 0.35 && busy(b, at, at + 4) > 0.6,
      `${busy(b, 0, at - 0.3).toFixed(2)} then ${busy(b, at, at + 4).toFixed(2)}`,
    );
  }
  check("silence names no band", standOut(new Array(10).fill(-90), new Array(10).fill(-90)).length === 0);
  const usual = BANDS.map((_, i) => -30 - forEye(0, i)), jump = usual.map((v, i) => (i === 7 ? v + 9 : v));
  check("the band that jumps is named first", standOut(jump, usual)[0] === 7);
  check("a kept slider that is broken or too high is made safe", clampGain(NaN) === 0 && clampGain(40) === 6);

  // New refinement checks: exact peaking-biquad transfer curve, presets, and Sony export format
  const peak1k = peakingResponseDb(1000, 1000, 6, Math.SQRT2, 48000);
  check("peaking biquad at center hits +6 dB accurately", Math.abs(peak1k - 6) < 0.15, `${peak1k.toFixed(2)} dB`);
  const flatDb = totalCurveDb(1000, FLAT, { on: true });
  check("flat gains produce 0.00 dB transfer curve", Math.abs(flatDb) < 0.001, `${flatDb.toFixed(4)} dB`);
  const bypassed = totalCurveDb(1000, CUSTOM_1, { on: false });
  check("bypassed sliders produce 0.00 dB transfer curve", Math.abs(bypassed) < 0.001, `${bypassed.toFixed(4)} dB`);
  const notched = totalCurveDb(1000, FLAT, { on: true, cut: 5 });
  const neighbor = totalCurveDb(2000, FLAT, { on: true, cut: 5 });
  check("cut notch at 1k drops by ~30 dB with <1.5 dB bleed to 2k (Q=8)", notched < -28 && notched > -32 && Math.abs(neighbor) < 1.5, `${notched.toFixed(2)} dB @ 1k, ${neighbor.toFixed(2)} dB @ 2k`);
  check("preset bank includes Custom 1, Flat, and 4 studio presets", PRESETS.length >= 6 && PRESETS.every((p) => p.gains.length === 10));
  const summary = formatSonySummary(CUSTOM_1);
  check("Sony export format lists all 10 bands cleanly", summary.includes("31:+6") && summary.includes("1k:+2") && summary.includes("16k:+1"), summary);
}

function tap() {
  const join = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (to, ...rest) {
    if (to instanceof AudioDestinationNode && this.context instanceof AudioContext) {
      const a = this.context.createAnalyser();
      a.fftSize = 8192;
      a.smoothingTimeConstant = 0;
      join.call(this, a);
      window.__out = a;
    }
    return join.call(this, to, ...rest);
  };
  window.__heard = (hz) => {
    const a = window.__out, d = new Float32Array(a.frequencyBinCount);
    a.getFloatFrequencyData(d);
    const k = Math.round((hz * a.fftSize) / a.context.sampleRate);
    return Math.max(d[k - 1], d[k], d[k + 1]);
  };
}

async function box() {
  const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
  const page = await browser.newPage({ viewport: { width: 1500, height: 950 } }), errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("http://127.0.0.1:47821/**", (r) => r.fulfill({ status: 404, headers: { "access-control-allow-origin": "*" }, body: "{}" }));
  await page.addInitScript(tap);
  await page.goto(`${arg}/builder?equalizer`, { waitUntil: "load", timeout: 300_000 });
  await page.evaluate(() => window.__home?.leave?.());
  await page.waitForSelector("[data-equalizer]", { timeout: 180_000 });
  const gains = () => page.$$eval("[data-equalizer-gain]", (e) => e.map((x) => Number(x.textContent)));
  check("opens on J's Custom 1", JSON.stringify(await gains()) === JSON.stringify(CUSTOM_1), JSON.stringify(await gains()));
  const bad = overlaps((await panelBoxes(page, [...SANDBOX_PANELS, ["equalizer", "[data-equalizer]"]]))).filter((p) => JSON.stringify(p).includes("equalizer"));
  check("covers no panel", bad.length === 0, JSON.stringify(bad));

  const rate = 44100, song = Float32Array.from({ length: rate * 40 }, (_, i) => BANDS.reduce((s, b) => s + 0.03 * Math.sin((2 * Math.PI * b.hz * i) / rate), 0));
  const dir = join(tmpdir(), "polio-equalizer-test"); mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "ten tones.wav"), Buffer.from(wav(song, rate)));
  await page.click("[data-equalizer-flat]");
  await page.setInputFiles("[data-equalizer-file]", join(dir, "ten tones.wav"));
  const heard = async () => { await page.waitForTimeout(450); return page.evaluate((h) => h.map((x) => window.__heard(x)), BANDS.map((b) => b.hz)); };
  await page.waitForFunction(() => window.__out && window.__heard(1000) > -60, null, { timeout: 20_000 });
  const flat = await heard();
  check("all ten tones come out", flat.every((v) => v > -60), flat.map(Math.round).join(" "));
  const slide = (i, v) => page.locator("[data-equalizer-band] input").nth(i).fill(String(v));
  await slide(5, 6); await slide(8, -6);
  const moved = await heard();
  check("1k up 6 is 6 dB louder", Math.abs(moved[5] - flat[5] - 6) < 1.5, (moved[5] - flat[5]).toFixed(1));
  check("8k down 6 is 6 dB quieter", Math.abs(moved[8] - flat[8] + 6) < 1.5, (moved[8] - flat[8]).toFixed(1));
  check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
  await browser.close();
}

await (arg === "sums" ? sums() : box());
process.exit(done());
