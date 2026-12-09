#!/usr/bin/env node
/**
 * 📦 GITSHELF: MODELS UPLOADED TO A GITHUB REPO SHOW UP IN THE BUILDER BY THEMSELVES (J, 9 Dec 2026: "can we make it
 * uploadable to a git that the biulder reads?"). A local bare repo stands in for GitHub:
 *
 *   1. Refresh (GET /projects/models?refresh=1) clones the repo; a plain list after a push does not fetch (no timer);
 *   2. a creature pushed to the repo shows up after Refresh, listed as the "GitHub shelf" project with its card;
 *   3. it opens: /projects/model serves its .glb whole, every clip in it (the croc example: J's own croc when it is on
 *      this PC, else a small stand-in with the same clip names);
 *   4. a broken folder (no clips, no card, no poses, made in centimetres) is listed with what it is missing, in words;
 *   5. a repo that can't be reached says so, and the list still answers.
 *
 *   node tests/gitshelf.mjs
 *
 * Covers: helper/server/gitshelf.ts, helper/server/projects.ts, helper/server/server.ts
 */
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";

let failed = 0;
const ok = (cond, name, extra = "") => { console.log(`${cond ? "  ok  " : "  FAIL"} ${name}${cond || !extra ? "" : `  (${extra})`}`); if (!cond) failed++; };

const Sv = await import("../helper/server/server.ts");
const Pa = await import("../helper/server/pairing.ts");
const B = "https://builder.test";

const home = mkdtempSync(join(tmpdir(), "gitshelf-"));
const bare = join(home, "polio-models.git");
const work = join(home, "upload");
const git = (cwd, ...args) => execFileSync("git", args, { cwd, stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, GIT_TERMINAL_PROMPT: "0" } }).toString();
execFileSync("git", ["init", "--bare", "-b", "main", bare]);
execFileSync("git", ["init", "-b", "main", work]);
git(work, "config", "user.email", "shelf@test"); git(work, "config", "user.name", "shelf test");
git(work, "remote", "add", "origin", bare);
const push = (words) => { git(work, "add", "-A"); git(work, "commit", "-q", "-m", words); git(work, "push", "-q", "origin", "main"); };
writeFileSync(join(work, "README.md"), "# Polio models\n");
push("readme");

mkdirSync(join(home, "pleo", "handovers"), { recursive: true });
mkdirSync(join(home, "pleo", "agents"), { recursive: true });
const lanesFile = join(home, "pleo", "handovers", "lanes.json");
writeFileSync(lanesFile, "{}");
const shelfFile = join(home, "pleo", "agents", "model-shelf.json");
const clone = join(home, "clone");
writeFileSync(shelfFile, JSON.stringify({ url: bare, dir: clone }));

/** A small .glb: one box mesh `size` long, the named clips. */
function glb(clips, size = 2) {
  const j = {
    asset: { version: "2.0" }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
    accessors: [{ count: 3, componentType: 5126, type: "VEC3", min: [0, 0, 0], max: [size, size / 4, size / 8] }, { count: 2, componentType: 5126, type: "SCALAR", min: [0], max: [1] }],
    animations: clips.map((name) => ({ name, channels: [], samplers: [{ input: 1, output: 1 }] })),
  };
  let s = Buffer.from(JSON.stringify(j)); s = Buffer.concat([s, Buffer.alloc((4 - (s.length % 4)) % 4, 0x20)]);
  const h = Buffer.alloc(20); h.writeUInt32LE(0x46546c67, 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(20 + s.length, 8); h.writeUInt32LE(s.length, 12); h.writeUInt32LE(0x4e4f534a, 16);
  return Buffer.concat([h, s]);
}

const start = () => Sv.startHelperServer({ runner: { control: async () => ({ ok: false }), subscribe: () => () => {}, snapshot: () => [], submit: () => ({}) }, pairing: new Pa.Pairing({ show: () => {} }), port: 0, builderOrigin: B, lanes: { file: lanesFile, beats: join(home, "beats") }, modelHome: home, blender: null, modelCache: join(home, "cache") });
const helper = await start();
const get = (p) => fetch(`http://127.0.0.1:${helper.port}${p}`, { headers: { origin: B } });
const list = async (refresh) => (await get(`/projects/models${refresh ? "?refresh=1" : ""}`)).json();
const shelfOf = (l) => l.projects.find((p) => p.id === "shelf");

try {
  console.log("1. Refresh clones the shelf; a plain list doesn't fetch");
  let l = await list(true);
  ok(l.shelf?.there === true && !l.shelf.error, "the shelf is cloned on Refresh", JSON.stringify(l.shelf));
  ok(existsSync(join(clone, "README.md")), "the clone holds the repo");

  /* J's croc (LanternLive\creatures\croc) when it is on this PC: the croc example the brief names. */
  const real = "C:/Users/Josh/Documents/LanternLive/creatures/croc";
  const crocDir = join(work, "croc");
  mkdirSync(crocDir, { recursive: true });
  let glbName = "croc.glb", clipCount;
  if (existsSync(join(real, "croc_r1_t1.glb"))) {
    glbName = "croc_r1_t1.glb";
    for (const f of ["croc_r1_t1.glb", "croc_r1_t1.card.json", "croc_r1_t1.poses.json"]) copyFileSync(join(real, f), join(crocDir, f));
    clipCount = 20;
    console.log("     (J's own croc)");
  } else {
    const clips = ["croc_idle", "croc_walk", "croc_bite", "croc_hurt", "croc_death", "croc_swim"];
    writeFileSync(join(crocDir, glbName), glb(clips, 12.5));
    writeFileSync(join(crocDir, "croc.card.json"), JSON.stringify({ title: "Purussaurus, giant caiman", fps: 24, units: "blocks, seconds", clips: clips.map((name) => ({ name })) }));
    writeFileSync(join(crocDir, "croc.poses.json"), "{}");
    clipCount = clips.length;
  }
  push("croc");
  l = await list(false);
  ok(!shelfOf(l)?.count, "a plain list after the push doesn't fetch (no timer)", JSON.stringify(shelfOf(l)?.count));

  console.log("2. after Refresh the croc is on the shelf, with its card");
  l = await list(true);
  const sh = shelfOf(l);
  const croc = sh?.groups.flatMap((g) => g.models).find((m) => m.path === `croc/${glbName}`);
  ok(sh?.name === "GitHub shelf" && !!croc, "the croc shows in the GitHub shelf", JSON.stringify(sh?.groups.map((g) => g.models.map((m) => m.path))));
  ok(/Purussaurus/.test(croc?.card?.title ?? ""), "its card's title comes with it", JSON.stringify(croc?.card?.title));
  const cardClips = JSON.parse(readFileSync(join(crocDir, glbName.replace(/.glb$/, ".card.json")), "utf8")).clips.length;
  ok(croc?.card?.clips.length === cardClips && croc.stats?.clips === clipCount, `the card's ${cardClips} clips and the model's ${clipCount} are listed`, `${croc?.card?.clips.length} / ${croc?.stats?.clips}`);
  ok(!(sh?.problems ?? []).some((p) => p.folder === "croc"), "nothing is missing from the croc", JSON.stringify(sh?.problems));
  ok(/croc/.test(l.shelf.head ?? ""), "the shelf says which upload it is on", l.shelf.head);

  console.log("3. it opens with every clip");
  const r = await get(`/projects/model?project=shelf&path=${encodeURIComponent(`croc/${glbName}`)}`);
  const bytes = Buffer.from(await r.arrayBuffer());
  ok(r.status === 200 && r.headers.get("content-type") === "model/gltf-binary", "the .glb is served", String(r.status));
  ok(bytes.equals(readFileSync(join(crocDir, glbName))), "byte for byte what was uploaded");
  const n = bytes.readUInt32LE(12);
  const anims = JSON.parse(bytes.subarray(20, 20 + n).toString()).animations ?? [];
  ok(anims.length === clipCount && anims.some((a) => /idle/.test(a.name)) && anims.some((a) => /walk/.test(a.name)), `all ${clipCount} clips are in it`, String(anims.length));

  console.log("4. a broken folder says what it is missing");
  mkdirSync(join(work, "beetle"), { recursive: true });
  writeFileSync(join(work, "beetle", "beetle.glb"), glb([], 240));
  mkdirSync(join(work, "moth"), { recursive: true });
  writeFileSync(join(work, "moth", "moth.glb"), glb(["moth_idle", "moth_walk"], 1));
  writeFileSync(join(work, "moth", "moth.card.json"), JSON.stringify({ title: "Moth", fps: 30, clips: [{ name: "moth_idle" }, { name: "moth_fly" }] }));
  writeFileSync(join(work, "moth", "moth.poses.json"), "{}");
  mkdirSync(join(work, "empty", "images"), { recursive: true });
  writeFileSync(join(work, "empty", "images", "a.png"), "png");
  push("broken ones");
  l = await list(true);
  const probs = Object.fromEntries((shelfOf(l)?.problems ?? []).map((p) => [p.folder, p.says.join("; ")]));
  console.log("     " + JSON.stringify(probs));
  ok(/no animations/.test(probs.beetle ?? "") && /no card/.test(probs.beetle ?? "") && /no poses/.test(probs.beetle ?? "") && /wrong units/.test(probs.beetle ?? ""), "beetle: no clips, no card, no poses, wrong units");
  ok(/no attack/.test(probs.moth ?? "") && /no hurt/.test(probs.moth ?? "") && /no death/.test(probs.moth ?? "") && /30 fps/.test(probs.moth ?? "") && /moth_fly/.test(probs.moth ?? ""), "moth: missing attack, hurt, death; 30 fps; a card clip the model lacks");
  ok(/no model/.test(probs.empty ?? ""), "a folder of only pictures: no model");
  ok(!probs.croc, "the croc still has nothing missing");

  console.log("5. a repo that can't be reached says so");
  rmSync(bare, { recursive: true, force: true });
  l = await list(true);
  ok(!!l.shelf?.error && /reach|get/.test(l.shelf.error), "the error comes back in words", l.shelf?.error);
  ok(!!shelfOf(l)?.groups.length, "the shelf's last copy still lists");
} finally {
  await helper.close?.();
  try { rmSync(home, { recursive: true, force: true }); } catch { /* Windows may hold a file a moment */ }
}
console.log(failed ? `\n${failed} FAILED` : "\nall ok");
process.exit(failed ? 1 : 0);
