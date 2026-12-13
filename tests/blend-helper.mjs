#!/usr/bin/env node
/**
 * 📁 CPFILES: J'S MODEL FOLDERS AND .BLEND THROUGH THE HELPER (J, 27 Nov 2026: "I just need to be able to access
 * blender models"; his .blend folders openable straight in the Builder, converted quietly and back to .blend on export).
 *
 *   1. GET /projects/models lists Lanterns with its models grouped by folder, newest first; "_" folders, safety
 *      copies and other files stay out; only the Builder's origin gets an answer;
 *   2. a path outside the project, or not a model, is refused (404);
 *   3. a .glb comes back as it is; a .blend comes back as a .glb made by Blender in the background (no window),
 *      made once and kept; back to .blend: a .blend as it is, a .glb made into one;
 *   4. with no Blender, a .blend says so in words (503) and the list says blender: false;
 *   5. (when Blender is on this PC) a real .blend becomes a real .glb.
 *
 *   node tests/blend-helper.mjs
 *
 * Covers: helper/server/projects.ts, helper/server/server.ts
 */
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, existsSync, rmSync, copyFileSync, utimesSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

let failed = 0;
const ok = (cond, name, extra = "") => { console.log(`${cond ? "  ok  " : "  FAIL"} ${name}${cond || !extra ? "" : `  (${extra})`}`); if (!cond) failed++; };

const Sv = await import("../helper/server/server.ts");
const Pa = await import("../helper/server/pairing.ts");
const P = await import("../helper/server/projects.ts");
const B = "https://builder.test";
/** Asks again while the Helper says it is still drawing (202), 15 s at most: on a busy PC a fixed 100 ms was sometimes too short. */
const drawn = async (ask) => { for (let i = 0; ; i++) { const r = await ask(); if (r.status !== 202 || i >= 150) return r; await new Promise((done) => setTimeout(done, 100)); } };

const home = mkdtempSync(join(tmpdir(), "cpfiles-"));
const root = join(home, "Documents", "LanternLive");
const put = (rel, body = "x", at = Date.now()) => { const f = join(root, rel); mkdirSync(join(f, ".."), { recursive: true }); writeFileSync(f, body); const t = at / 1000; utimesSync(f, t, t); };
put("lanterns/dark_lantern.blend", "BLENDER-v1", Date.parse("2026-11-20"));
put("lanterns/dark_lantern_g3.glb", "glTF-bytes", Date.parse("2026-11-26"));
put("lanterns/dark_lantern.bridge-1.blend", "copy");
put("constructs/wall.blend", "BLENDER-wall", Date.parse("2026-11-01"));
put("_to_delete/old.blend", "old");
put("renders/orb.blend", "render");
put("notes.txt", "words");
put("root_scene.blend", "BLENDER-root");
mkdirSync(join(home, "pleo", "handovers"), { recursive: true });
const lanesFile = join(home, "pleo", "handovers", "lanes.json");
writeFileSync(lanesFile, "{}");

const runs = [];
const fakeRun = async (exe, args) => {
  runs.push(args);
  const expr = args[args.indexOf("--python-expr") + 1];
  const out = JSON.parse([...expr.matchAll(/filepath\s*=\s*("[^"]+")/g)].pop()[1]);
  writeFileSync(out, /render\.render/.test(expr) ? "PNG-PREVIEW" : /export_scene/.test(expr) ? "GLB-FROM-BLEND" : "BLEND-FROM-GLB");
  return { code: 0, err: "" };
};
const cache = join(home, "cache");
const start = (blender, run = fakeRun) => Sv.startHelperServer({ runner: { control: async () => ({ ok: false }), subscribe: () => () => {}, snapshot: () => [], submit: () => ({}) }, pairing: new Pa.Pairing({ show: () => {} }), port: 0, builderOrigin: B, lanes: { file: lanesFile, beats: join(home, "beats") }, modelHome: home, blender, modelCache: cache, blenderRun: run });

const helper = await start("C:/fake/blender.exe");
const at = (p) => `http://127.0.0.1:${helper.port}${p}`;
const get = (p, origin = B) => fetch(at(p), { headers: origin ? { origin } : {} });
try {
  console.log("1. the folders");
  const r = await get("/projects/models");
  const j = await r.json();
  ok(r.status === 200 && r.headers.get("access-control-allow-origin") === B, "the Builder's origin gets the list");
  const lan = j.projects?.find((p) => p.id === "lanterns");
  ok(lan?.name === "Lanterns", "Lanterns is a project", JSON.stringify(j).slice(0, 200));
  const names = lan?.groups.map((g) => g.name) ?? [];
  ok(names.join(",") === "lanterns,constructs,Loose", "grouped by folder, newest group first, Loose last", names.join(","));
  const g = lan?.groups[0];
  ok(g?.models.map((m) => m.name).join(",") === "dark_lantern_g3,dark_lantern", "newest model first; no safety copy", g?.models.map((m) => m.name).join(","));
  ok(!JSON.stringify(j).includes("_to_delete") && !JSON.stringify(j).includes("renders") && !JSON.stringify(j).includes("notes"), "no _ folders, render folders or other files");
  ok(!JSON.stringify(j).includes(home.replace(/\\/g, "\\\\")), "no path on the PC goes to the page");
  ok(j.blender === true && lan.count === 4, "Blender found, 4 models", `${j.blender} ${lan?.count}`);
  ok((await get("/projects/models", "https://evil.test")).status === 403, "another origin is refused");
  ok((await fetch(at("/projects/models"), { method: "POST", headers: { origin: B } })).status === 405, "GET only");

  console.log("2. only models inside the project");
  for (const bad of ["../pleo/handovers/lanes.json", "notes.txt", "..%2F..%2Fx.blend", "C:/Windows/x.blend", "lanterns/none.blend"]) {
    ok((await get(`/projects/model?project=lanterns&path=${bad}`)).status === 404, `refused: ${bad}`);
  }
  ok((await get("/projects/model?project=other&path=lanterns/dark_lantern.blend")).status === 404, "an unknown project is refused");

  console.log("3. opened as a .glb, back as a .blend");
  const glb = await get("/projects/model?project=lanterns&path=lanterns/dark_lantern_g3.glb");
  ok(glb.status === 200 && (await glb.text()) === "glTF-bytes" && runs.length === 0, "a .glb as it is, no Blender");
  const fromBlend = await get("/projects/model?project=lanterns&path=lanterns/dark_lantern.blend");
  ok(fromBlend.status === 200 && fromBlend.headers.get("content-type") === "model/gltf-binary" && (await fromBlend.text()) === "GLB-FROM-BLEND", "a .blend comes back as a .glb");
  ok(runs.length === 1 && runs[0][0] === "-b" && runs[0].includes("--factory-startup"), "Blender ran in the background", JSON.stringify(runs[0]));
  await get("/projects/model?project=lanterns&path=lanterns/dark_lantern.blend");
  ok(runs.length === 1, "kept: the second open runs no Blender");
  const both = await Promise.all([get("/projects/model?project=lanterns&path=constructs/wall.blend"), get("/projects/model?project=lanterns&path=constructs/wall.blend")]);
  ok(both.every((x) => x.status === 200) && runs.length === 2, "asked twice at once, one run", String(runs.length));
  const back = await get("/projects/blend?project=lanterns&path=root_scene.blend");
  ok(back.status === 200 && /attachment; filename="root_scene.blend"/.test(back.headers.get("content-disposition") ?? "") && (await back.text()) === "BLENDER-root", "a .blend downloads as it is");
  const made = await get("/projects/blend?project=lanterns&path=lanterns/dark_lantern_g3.glb");
  ok(made.status === 200 && (await made.text()) === "BLEND-FROM-GLB" && runs.length === 3, "a .glb is made into a .blend");
  ok(!existsSync(join(root, "lanterns", "dark_lantern.glb")), "nothing written into J's folder");

  console.log("6. a picture of each model (Part 2)");
  const before = runs.length;
  const first = await get("/projects/preview?project=lanterns&path=constructs/wall.blend");
  ok(first.status === 202, "the first ask: Blender is drawing it (202)", String(first.status));
  const pic = await drawn(() => get("/projects/preview?project=lanterns&path=constructs/wall.blend"));
  ok(pic.status === 200 && pic.headers.get("content-type") === "image/png" && (await pic.text()) === "PNG-PREVIEW", "then the picture", String(pic.status));
  const pr = runs.slice(before);
  ok(pr.length === 1 && pr[0][0] === "-b" && /BLENDER_WORKBENCH/.test(pr[0][pr[0].indexOf("--python-expr") + 1]) && pr[0].some((a) => a.endsWith("wall.blend")), "drawn once, by Blender in the background, from the .blend itself", String(pr.length));
  await get("/projects/preview?project=lanterns&path=constructs/wall.blend");
  ok(runs.length === before + 1, "kept: asked again, nothing redrawn");
  const glbPic = await get("/projects/preview?project=lanterns&path=lanterns/dark_lantern_g3.glb");
  ok(glbPic.status === 202 && /import_scene\.gltf/.test(runs.at(-1)?.[runs.at(-1).indexOf("--python-expr") + 1] ?? ""), "a .glb is brought into an empty scene first");
  ok((await get("/projects/preview?project=lanterns&path=../x.blend")).status === 404, "a picture only of a model in the project");
} finally { await helper.close(); }

console.log("4. no Blender");
{
  const h = await start(null);
  try {
    const j = await (await fetch(`http://127.0.0.1:${h.port}/projects/models`, { headers: { origin: B } })).json();
    ok(j.blender === false, "the list says there is no Blender");
    const r = await fetch(`http://127.0.0.1:${h.port}/projects/model?project=lanterns&path=root_scene.blend`, { headers: { origin: B } });
    const b = await r.json();
    ok(r.status === 503 && /Blender isn't on this PC/.test(b.error), "a .blend says why in words", b.error);
  } finally { await h.close(); }
}

console.log("7. a picture Blender cannot draw says so, once");
{
  let tries = 0;
  const h = await start("C:/fake/blender.exe", async () => { tries++; return { code: 1, err: "Error: cannot read file" }; });
  try {
    const u = `http://127.0.0.1:${h.port}/projects/preview?project=lanterns&path=root_scene.blend`;
    const a = await fetch(u, { headers: { origin: B } });
    const b = await drawn(() => fetch(u, { headers: { origin: B } }));
    const j = await b.json();
    await fetch(u, { headers: { origin: B } });
    ok(a.status === 202 && b.status === 404 && /cannot read file/.test(j.error) && tries === 1, "404 in words, never tried again", `${a.status} ${b.status} ${tries} ${j.error}`);
  } finally { await h.close(); }
}

console.log("5. a real .blend through Blender");
{
  const exe = P.findBlender();
  const real = [join(process.env.USERPROFILE ?? "", "Documents", "LanternLive", "bridge", "test", "scene.blend")].find((f) => existsSync(f));
  if (!exe || !real) console.log("  skip (no Blender or no test scene on this PC)");
  else {
    const src = join(home, "real.blend");
    copyFileSync(real, src);
    const t0 = Date.now();
    const out = await P.convert(src, "glb", { blender: exe, dir: join(home, "real-cache") });
    const head = readFileSync(out).subarray(0, 4).toString("latin1");
    ok(head === "glTF", "Blender made a real .glb", `${head} in ${Date.now() - t0} ms`);
    const png = await P.convert(src, "png", { blender: exe, dir: join(home, "real-cache") });
    ok(readFileSync(png).subarray(1, 4).toString("latin1") === "PNG", "and a real picture of it");
    console.log(`  (${Math.round((Date.now() - t0) / 100) / 10} s)`);
  }
}

rmSync(home, { recursive: true, force: true });
console.log(failed ? `\n${failed} failed` : "\nall ok");
process.exit(failed ? 1 : 0);
