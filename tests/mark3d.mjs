#!/usr/bin/env node
/**
 * 🎯 MARK3D: CORRECTIONS DRAWN ON A 3D MODEL FROM EVERY ANGLE, IN A FORM AN AI CAN ACT ON (J, 15 Nov 2026: "a
 * system that allows me to draw and encourages me to give the most in depth interpretable corrections for the
 * AI to understand"; brief Pleo/handovers/open/mark3d-brief.md, contract Pleo/handovers/open/mark3d.md).
 *
 * Red on the base (the Models view draws on the screen only, there is no `__mark3d`, and the Helper has no
 * `markup-model` press); green with src/features/markup/model:
 *
 *   1. pure: a correction's sentence, its gaps and nudges ("How much thinner?"), directions in words, the angle
 *      stops; the Helper's `markup-model` press writes a data file and pictures and refuses a bad body;
 *   2. J's in-game Dark Lantern L1 opens from `/models?model=…` and its surface is ready;
 *   3. a loop on a known face registers that face, from the front and again from 35° round;
 *   4. a line's anchors lie on the surface, and after the model turns 40° the line is still drawn through them
 *      and its visible part still lies on the surface where it now shows on screen;
 *   5. a correction with no amount shows the nudge; the drag handle gives a real distance and the nudge goes;
 *   6. an arrow says move, this far, this way; "draw target" takes the next stroke as the target; a colour is
 *      picked off the model; J's own wording of a sentence is kept;
 *   7. the meter: front marked, behind never looked at, nudged;
 *   8. Send saves one press with each correction's camera (as Blender takes it), anchors, sentence and picture,
 *      and the Helper's row for it is written;
 *   9. no page errors.
 *
 *   npx next dev --webpack -p 3104     (or a build: npx next start -p 3104)
 *   node tests/mark3d.mjs http://localhost:3104   (next dev blocks its own scripts to 127.0.0.1)
 *
 * Covers: src/features/markup/model/*, src/features/models/ModelsPage.tsx, src/features/models/viewer.ts, helper/server/markup-model.ts, helper/server/lanes.ts
 */
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";

const BASE = (process.argv[2] ?? "http://localhost:3104").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const tryImport = async (p) => { try { return await import(p); } catch (e) { check(`${p} loads`, false, String(e?.message ?? e).split("\n")[0].slice(0, 140)); return null; } };

/* ------------------------------------------------------------------ 1. pure */
const C = await tryImport("../src/features/markup/model/correction.ts");
const HL = await tryImport("../helper/server/lanes.ts");
const cam0 = { location: [0, -4, 1], target: [0, 0, 1], up: [0, 0, 1], rotation_quaternion: [0.7071, 0.7071, 0, 0], rotation_euler: [1.5708, 0, 0], lens: 50, sensor_width: 36, fov_y: 40, resolution: [900, 600], azimuth: 0, polar: 90, distance: 4, stop: "front" };
if (C) {
  const stroke = { id: 1, shape: "loop", role: "mark", screen: [[0.5, 0.5], [0.6, 0.6]], anchors: [{ p: [0, -0.3, 1], n: [0, -1, 0], part: "geometry_0", tri: 10, zone: "front middle", on: true }], faces: [{ part: "geometry_0", tri: 10, centre: [0, -0.3, 1], normal: [0, -1, 0], zone: "front middle", hits: 4 }], parts: ["geometry_0"], zones: ["front middle"], camera: cam0 };
  const c = { n: 1, strokes: [stroke], verb: "thinner", words: "" };
  check("a correction with no amount lacks one, and the nudge asks it", C.gaps(c).includes("how much") && C.nudgeFor(c) === "How much thinner?", `${C.gaps(c)} · ${C.nudgeFor(c)}`);
  const full = { ...c, amount: { kind: "distance", value: 0.125, unit: "units" } };
  const s = C.sentence(full);
  check("with an amount it reads as one plain sentence, and lacks nothing", !C.gaps(full).length && /^Make the front middle \(1 face\) thinner by 0\.13 units \(drawn from the front\)\.$/.test(s), s);
  check("an exporter's part name is left out of the words", !/geometry_0/.test(s));
  check("directions read in Blender's axes", C.directionWords([0, 1, 0.6]) === "toward the back and up" && C.directionWords([-1, 0, 0]) === "to the left", `${C.directionWords([0, 1, 0.6])} · ${C.directionWords([-1, 0, 0])}`);
  check("the angle stops", C.stopsOf(180, 90).includes("back") && C.stopsOf(45, 70).includes("three-quarter") && C.stopsOf(0, 10).includes("top"));
  const m = C.meter([c], new Set(["front"]));
  check("the meter nudges the amount first, then an angle never looked from", m.nudges[0] === "How much thinner?" && m.nudges.includes("No view from behind yet.") && m.angles.front === "marked" && m.angles.back === "none", m.nudges.join(" | "));
}
const tmp = mkdtempSync(join(tmpdir(), "mark3d-"));
if (HL) {
  const file = join(tmp, "console-presses.json");
  const bad = HL.pressLanes(file, { kind: "markup-model", target: "coordinator", model: { name: "x.glb" }, corrections: [] });
  check("the Helper refuses a model mark-up with no correction", !bad.ok && bad.status === 400, bad.error);
  const noCam = HL.pressLanes(file, { kind: "markup-model", target: "coordinator", model: { name: "x.glb" }, corrections: [{ sentence: "Move it.", strokes: [{ shape: "line", anchors: [{ p: [0, 0, 0], n: [0, 0, 1] }], camera: cam0 }] }] });
  check("and one whose correction has no camera", !noCam.ok && /camera/.test(noCam.error), noCam.error);
}

/* ------------------------------------------------------------------ the browser */
const AT = process.env.PLAYWRIGHT_CHROMIUM;
const browser = await chromium.launch({ args: ["--disable-gpu", "--use-angle=swiftshader", "--in-process-gpu"], ...(AT ? { executablePath: AT } : {}) });
const errors = [];
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on("pageerror", (e) => errors.push(String(e)));
const M = (f, ...a) => page.evaluate(([src, args]) => (0, eval)(src)(window.__mark3d, ...args), [f.toString(), a]);
const settle = (ms = 500) => page.waitForTimeout(ms);
const loop = async (x, y, r) => {
  await page.mouse.move(x + r, y);
  await page.mouse.down();
  for (let i = 1; i <= 36; i++) await page.mouse.move(x + r * Math.cos((i / 36) * 2 * Math.PI), y + r * Math.sin((i / 36) * 2 * Math.PI));
  await page.mouse.up();
  await settle(300);
};
const line = async (x0, y0, x1, y1, steps = 20) => {
  await page.mouse.move(x0, y0);
  await page.mouse.down();
  for (let i = 1; i <= steps; i++) await page.mouse.move(x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps);
  await page.mouse.up();
  await settle(300);
};
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

let pressBody = null;
await page.route(`${HELPER}/lanes/press`, async (route) => {
  try { pressBody = JSON.parse(route.request().postData() ?? "null"); } catch { pressBody = "unparsable"; }
  await route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ ok: true, at: new Date().toISOString(), kind: "markup-model", target: "coordinator" }) });
});

try {
  /* 2. J's Dark Lantern L1, by its address. */
  await page.goto(`${BASE}/models?model=/models/dark_lantern_L1.glb`, { waitUntil: "domcontentloaded", timeout: 180_000 });
  const ready = await page.waitForFunction(() => window.__mark3d?.ready() && /dark_lantern_L1/.test(window.__mark3d.model()?.name ?? ""), null, { timeout: 120_000 }).then(() => true, () => false);
  check("Dark Lantern L1 opens from /models?model=… and its surface is ready", ready);
  if (!ready) throw new Error("no model");
  const hashed = await page.waitForFunction(() => /^[0-9a-f]{64}$/.test(window.__mark3d.model()?.hash ?? ""), null, { timeout: 20_000 }).then(() => true, () => false);
  check("the model's file is known by its hash", hashed, JSON.stringify(await M((k) => k.model())));

  const box = await page.locator("[data-model-canvas]").boundingBox();
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  await page.click('[data-model-view="front"]');
  await settle(800);
  await page.click('[data-model-tool="pen"]');

  /* 3. A known face, looped from the front and from 35° round. */
  const known = await M((k, x, y) => k.faceAt(x, y), cx, cy - 20);
  check("a face is under the middle of the front view", !!known && known.tri >= 0, JSON.stringify(known));
  await loop(cx, cy - 20, 16);
  let cs = await M((k) => k.corrections());
  const has = (s, f) => s.faces.some((x) => x.tri === f.tri && x.part === f.part);
  check("a loop round it from the front registers that face", cs.length === 1 && cs[0].strokes[0].shape === "loop" && has(cs[0].strokes[0], known), cs[0] ? `${cs[0].strokes[0].shape}, ${cs[0].strokes[0].faces.length} faces${known.quad !== undefined ? `, quad ${known.quad}` : ""}` : "no correction");
  await M((k) => k.spin(35));
  await settle(800);
  const there = await M((k, p) => k.toScreen(p), known.p);
  const still = await M((k, x, y) => k.faceAt(x, y), there.x, there.y);
  /* The lantern has faces lying on one another (a glass layer on the body): the same spot may answer with its twin. */
  check("after a 35° turn the face's spot shows where it moved to", !!still && dist(still.p, known.p) < 0.01, JSON.stringify(still));
  await loop(there.x, there.y, 16);
  cs = await M((k) => k.corrections());
  const az = cs.map((c) => c.strokes[0].camera.azimuth);
  check("a loop round it from the new angle registers the same face", cs.length === 2 && (has(cs[1].strokes[0], known) || (still && has(cs[1].strokes[0], still))) && Math.min(Math.abs(az[0] - az[1]), 360 - Math.abs(az[0] - az[1])) > 25, `azimuths ${az.join("°, ")}°`);

  /* 4. A line stays on the surface after a turn. */
  await page.click('[data-model-view="front"]');
  await settle(800);
  await line(cx - 70, cy + 60, cx + 70, cy + 40);
  cs = await M((k) => k.corrections());
  const ln = cs[2]?.strokes[0];
  const on = (ln?.anchors ?? []).filter((a) => a.on);
  const onSurface = await M((k, as) => as.filter((a) => k.onSurface(a.p, a.n)).length, on);
  check("a line's anchors lie on the model's surface", ln?.shape === "line" && on.length >= 8 && onSurface === on.length, `${onSurface} of ${on.length} on the surface, ${ln?.anchors.length} anchors`);
  const before = await M((k, as) => Promise.all(as.map((a) => k.toScreen(a.p))), on);
  await M((k) => k.spin(40));
  await settle(800);
  const after = await M((k, as) => Promise.all(as.map((a) => k.toScreen(a.p))), on);
  const moved = after.reduce((s, p, i) => s + Math.hypot(p.x - before[i].x, p.y - before[i].y), 0) / Math.max(1, after.length);
  /* 💡 LIGHTLOOP: a mark reads "as drawn" by default now; on the surface is the way this check is about. */
  await M((k, n) => k.setAdhere?.("surface", n), cs[2]?.n);
  const ink = await M((k, id) => k.inkPoints(id), ln.id);
  const lift = Math.max(...ink.map((p, i) => dist(p, ln.anchors[i].p)));
  check("the line is drawn through its anchors (a hair off the surface)", ink.length === ln.anchors.length && lift < 0.02, `${ink.length} points, furthest ${lift.toFixed(4)} units off`);
  const shows = await M((k, as, at) => as.filter((a, i) => { const f = k.faceAt(at[i].x, at[i].y); return f && Math.hypot(f.p[0] - a.p[0], f.p[1] - a.p[1], f.p[2] - a.p[2]) < 0.02; }).length, on, after);
  check("after a 40° turn it moved with the model and still lies on its surface", moved > 15 && shows >= Math.ceil(on.length * 0.3), `moved ${moved.toFixed(0)} px on screen, ${shows} of ${on.length} points show on the surface`);

  /* 5. No amount: the nudge; the handle gives a distance. */
  await page.click('[data-mark3d-verb="thinner"]');
  const nudge = await page.locator("[data-mark3d-nudge]").textContent().catch(() => "");
  const panelNudges = await page.locator("[data-mark3d-nudges]").textContent().catch(() => "");
  check("a correction with no amount shows the nudge (strip and meter)", nudge === "How much thinner?" && panelNudges.includes("How much thinner?") && (await page.locator('[data-mark3d-correction="3"] [data-mark3d-gap]').count()) === 1, `${nudge} · ${panelNudges}`);
  const h = await page.locator("[data-mark3d-handle]").boundingBox();
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
  await page.mouse.down();
  await page.mouse.move(h.x + h.width / 2 + 60, h.y + h.height / 2, { steps: 6 });
  await page.mouse.up();
  cs = await M((k) => k.corrections());
  const sentence3 = await page.locator('[data-mark3d-sentence="3"]').inputValue();
  check("the handle gives a real distance and the nudge goes", cs[2].amount?.kind === "distance" && cs[2].amount.value > 0 && (await page.locator("[data-mark3d-nudge]").count()) === 0 && /thinner by [\d.]+ units/.test(sentence3), sentence3);

  /* 6. An arrow; a target stroke; a colour; J's own words. */
  await page.click('[data-model-tool="arrow"]');
  await line(cx - 10, cy - 120, cx + 50, cy - 140, 12);
  cs = await M((k) => k.corrections());
  const ar = cs[3];
  check("an arrow says move, this far, this way", ar?.strokes[0].shape === "arrow" && ar.verb === "move" && ar.amount?.value > 0 && ar.toward?.kind === "direction" && /Move .* by [\d.]+ units (to the|toward|up|down)/.test(await page.locator('[data-mark3d-sentence="4"]').inputValue()), await page.locator('[data-mark3d-sentence="4"]').inputValue());
  await page.click('[data-mark3d-correction="2"] button >> nth=0');
  await page.click('[data-mark3d-verb="reshape"]');
  await page.click('[data-mark3d-toward="target"]');
  await page.click('[data-model-tool="pen"]');
  await line(cx + 30, cy - 60, cx + 60, cy - 20, 10);
  cs = await M((k) => k.corrections());
  check("draw target takes the next stroke as the target", cs.length === 4 && cs[1].strokes.length === 2 && cs[1].strokes[1].role === "target" && cs[1].toward?.kind === "stroke", JSON.stringify(cs[1].toward));
  await page.click('[data-mark3d-correction="1"] button >> nth=0');
  await page.click('[data-mark3d-verb="recolour"]');
  await page.click('[data-mark3d-toward="colour"]');
  await page.mouse.click(cx, cy);
  cs = await M((k) => k.corrections());
  check("a colour is picked off the model", cs[0].toward?.kind === "colour" && /^#[0-9a-f]{6}$/.test(cs[0].toward.hex), JSON.stringify(cs[0].toward));
  const mine = "Recolour this patch the darkest rib green, like the dashed middle lines.";
  await page.fill('[data-mark3d-sentence="1"]', mine);
  cs = await M((k) => k.corrections());
  check("J's own wording of a sentence is kept", cs[0].sentence === mine);

  /* 7. The meter. */
  const angles = Object.fromEntries(await Promise.all(["front", "back", "three-quarter"].map(async (a) => [a, await page.getAttribute(`[data-mark3d-angle="${a}"]`, "data-state")])));
  const meter = await M((k) => k.meter());
  check("the meter: marked from the front, never looked at from behind, and it says so", angles.front === "marked" && angles.back === "none" && meter.nudges.includes("No view from behind yet.") && meter.score > 0, `${JSON.stringify(angles)} · ${meter.score}% · ${meter.nudges.join(" | ")}`);

  /* 8. Send. */
  await page.fill("[data-model-note]", "Keep the handle as it is.");
  await page.click("[data-mark3d-send]");
  await page.waitForFunction(() => /Sent|Not saved/.test(document.querySelector("[data-mark3d-said]")?.textContent ?? ""), null, { timeout: 60_000 }).catch(() => {});
  const b = pressBody;
  const c0 = b?.corrections?.[0];
  const camOk = (c) => c && c.location?.length === 3 && c.target?.length === 3 && c.rotation_quaternion?.length === 4 && c.lens > 0 && c.resolution?.length === 2;
  check("Send saves one markup-model press with the model and its hash", b?.kind === "markup-model" && /dark_lantern_L1/.test(b.model?.name) && /^[0-9a-f]{64}$/.test(b.model?.hash ?? "") && b.model.axes === "blender", b ? `${b.kind}, ${b.model?.name}` : "nothing sent");
  check("each correction holds its camera, anchors, sentence and picture", b?.corrections?.length === 4 && b.corrections.every((c) => camOk(c.camera) && c.strokes.every((s) => camOk(s.camera) && s.anchors.length && s.anchors.every((a) => a.p.length === 3 && a.n.length === 3)) && c.sentence && c.picture?.data?.length > 2000),
    b?.corrections?.map((c) => `${c.n}: ${c.verb} · lens ${c.camera?.lens} · ${c.strokes.length} strokes · picture ${c.picture?.data?.length ?? 0}`).join(" | "));
  check("J's wording goes as the sentence, the made one beside it", c0?.sentence === mine && c0.edited === true && c0.made && c0.made !== mine);
  check("after Send the mark-up is cleared and says so", (await M((k) => k.corrections())).length === 0 && /Sent 4 corrections/.test(await page.locator("[data-mark3d-said]").textContent()));
  if (HL && b) {
    const file = join(tmp, "console-presses.json");
    const r = HL.pressLanes(file, b, new Date("2026-11-15T12:00:00Z"));
    const rows = r.ok ? JSON.parse(readFileSync(file, "utf8")) : [];
    const row = rows.at(-1) ?? {};
    const data = row.data && existsSync(join(tmp, row.data)) ? JSON.parse(readFileSync(join(tmp, row.data), "utf8")) : null;
    check("the Helper writes the row: model, sentences, data file, pictures", r.ok && row.kind === "markup-model" && row.sentences?.length === 4 && row.pictures?.length === 4 && row.pictures.every((p) => existsSync(join(tmp, p))) && !!data, r.ok ? `${row.sentences?.[0]} · ${row.data}` : r.error);
    check("its data file holds each correction's camera, anchors and sentence for Blender", !!data && data.corrections.every((c) => camOk(c.camera) && c.sentence && c.strokes[0].anchors[0].p.length === 3) && data.corrections[1].strokes[0].faces?.some((f) => f.tri === known.tri), data ? `${data.corrections.length} corrections, model ${data.model.name}` : "no data");
  }
} catch (e) {
  check("the run finished", false, String(e).slice(0, 300));
}

check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
await browser.close();
rmSync(tmp, { recursive: true, force: true });
const failed = results.filter((r) => !r).length;
console.log(failed ? `\n${failed} of ${results.length} failed` : `\nall ${results.length} passed`);
process.exit(failed ? 1 : 0);
