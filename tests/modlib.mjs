#!/usr/bin/env node
/**
 * 🗂 MODLIB: J'S MODEL FOLDERS LAID OUT, AND A PROJECT TIED TO ITS REPO (J, 28 Nov 2026).
 *
 *   1. the sorter: a take's number from its name (_r2, round3, suits4, a plain name is take 1); kind → area → action
 *      (series folder, else the word takes share); old = a newer take is there, or 30 days behind its area; search,
 *      Current / All / Old, Newest / Name / Oldest; the folder tree with counts
 *   2. repo links (repos.ts): a folder on the PC (its GitHub origin read), a GitHub address cloned once into
 *      PolioRepos (git faked), a bad address refused; Pull latest fast-forwards a real local git repo; the built mod
 *      is the newest .jar in build/libs (sources jars passed over); forget lets it go
 *   3. the Helper's routes: GET /repos, POST /repos/connect, /repos/pull, GET /repos/download, Builder origin only
 *   4. the C-Panel head has the Library button and the right space shows the Library (source check)
 *
 *   node tests/modlib.mjs
 *
 * Covers: src/features/modlib/sort.ts, helper/server/repos.ts, helper/server/server.ts, src/features/agents/inbox/HeadButtons.tsx
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync, utimesSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

let failed = 0;
const ok = (cond, name, extra = "") => { console.log(`${cond ? "  ok  " : "  FAIL"} ${name}${cond || !extra ? "" : `  (${extra})`}`); if (!cond) failed++; };
const tryImport = async (p) => { try { return await import(p); } catch (e) { return { missing: String(e.message).split("\n")[0] }; } };

const S = await tryImport("../src/features/modlib/sort.ts");
const R = await tryImport("../helper/server/repos.ts");
const DAY = 86_400_000, now = Date.parse("2026-11-28T03:00:00Z");

console.log("1. the sorter");
if (S.missing) ok(false, "src/features/modlib/sort.ts is there", S.missing);
else {
  const t = (n) => { const x = S.takeOf(n); return `${x.stem}:${x.take}`; };
  ok(t("super_jump_r2") === "super_jump:2" && t("super_jump_r1") === "super_jump:1", "_r2 / _r1", `${t("super_jump_r2")} ${t("super_jump_r1")}`);
  ok(t("reliquary_round3") === "reliquary:3" && t("reliquary_round") === "reliquary:1", "round3 / round", `${t("reliquary_round3")} ${t("reliquary_round")}`);
  ok(t("corps_suits4") === "corps_suits:4" && t("flight_barrier") === "flight_barrier:1", "suits4 / a plain name is take 1");
  ok(t("952_titanic_detail") === "titanic_detail:1" && t("takeoff_s2a") === "takeoff_s2a:1", "a pass number in front is dropped; s2a is a name", `${t("952_titanic_detail")} ${t("takeoff_s2a")}`);

  const m = (path, at, ext = "blend") => ({ name: path.split("/").pop().replace(/\.\w+$/, ""), path, ext, size: 10, at });
  const list = { ok: true, blender: true, projects: [{ id: "lanterns", name: "Lanterns", count: 9, groups: [
    { name: "movement", models: [m("movement/super_jump/super_jump_r2.blend", now - 2 * DAY), m("movement/super_jump/super_jump_r1.blend", now - 5 * DAY), m("movement/super_jump/super_jump_rise.blend", now - 3 * DAY), m("movement/takeoff_s2a.blend", now - 1 * DAY), m("movement/takeoff_small2.blend", now - 4 * DAY), m("movement/land_tight.blend", now - 6 * DAY)] },
    { name: "lanterns", models: [m("lanterns/reliquary_round.blend", now - 70 * DAY), m("lanterns/reliquary_round2.blend", now - 3 * DAY), m("lanterns/relic.glb", now - 50 * DAY, "glb"), m("lanterns/relic.blend", now - 50 * DAY)] },
  ] }] };
  const all = S.libraryOf(list, now);
  const by = (n) => all.find((x) => x.name === n);
  ok(all.length === 9, "one per model (a .glb and .blend of one name are one)", String(all.length));
  ok(by("super_jump_r2")?.kind === "Animations" && by("super_jump_r2")?.action === "super jump", "a series folder is the action", JSON.stringify(by("super_jump_r2")?.action));
  ok(by("takeoff_s2a")?.action === "takeoff" && by("takeoff_small2")?.action === "takeoff" && by("land_tight")?.action === "other", "loose takes sharing a word are one action; a lone one is other", `${by("takeoff_s2a")?.action} ${by("land_tight")?.action}`);
  ok(by("relic")?.kind === "Models" && by("relic")?.area === "lanterns", "lanterns is Models");
  ok(/take 2 of super jump is newer/.test(by("super_jump_r1")?.old ?? "") && !by("super_jump_r2")?.old && !by("super_jump_rise")?.old, "_r1 is old because _r2 is there; _r2 and rise are not", by("super_jump_r1")?.old ?? "null");
  ok(/take 2/.test(by("reliquary_round")?.old ?? "") && !by("reliquary_round2")?.old, "reliquary_round is old (round2 is there)");
  ok(/left behind: 47 days/.test(by("relic")?.old ?? ""), "relic is 47 days behind its area: old", by("relic")?.old ?? "null");
  const names = (l) => l.map((x) => x.name).join(",");
  ok(names(S.pick(all, { at: ["lanterns", "Animations", "movement", "super jump"] })) === "super_jump_r2,super_jump_rise", "a folder picked, current only, newest first", names(S.pick(all, { at: ["lanterns", "Animations", "movement", "super jump"] })));
  ok(names(S.pick(all, { show: "old", by: "name" })) === "relic,reliquary_round,super_jump_r1", "Old, by name", names(S.pick(all, { show: "old", by: "name" })));
  ok(names(S.pick(all, { q: "TAKEOFF small", show: "all" })) === "takeoff_small2", "search: every word, case and _ ignored");
  ok(S.pick(all, { show: "all", by: "oldest" })[0]?.name === "reliquary_round", "Oldest first");
  const tree = S.treeOf(all, { lanterns: "Lanterns" });
  const kinds = tree[0]?.kids.map((k) => `${k.name}:${k.count}/${k.old}`).join(",");
  ok(tree[0]?.name === "Lanterns" && kinds === "Animations:6/1,Models:3/2", "tree: project → Animations first, then Models, with old counts", kinds);
  ok(tree[0]?.kids[0]?.kids[0]?.kids.map((a) => a.name).join(",") === "super jump,takeoff,other", "actions by size, other last", tree[0]?.kids[0]?.kids[0]?.kids.map((a) => a.name).join(","));
}

console.log("2. repo links");
const home = mkdtempSync(join(tmpdir(), "modlib-"));
const git = (args, cwd) => execFileSync("git", args, { cwd, stdio: "pipe", windowsHide: true }).toString();
const file = join(home, "pleo", "agents", "project-repos.json");
let mod = "";
if (R.missing) ok(false, "helper/server/repos.ts is there", R.missing);
else {
  ok(R.githubOf("https://github.com/sparkygogo77-spec/site-10")?.url === "https://github.com/sparkygogo77-spec/site-10.git" && R.githubOf("https://github.com/a/b.git/")?.repo === "b" && R.githubOf("https://github.com/a/b/tree/main")?.repo === "b", "a GitHub address, however pasted");
  ok(!R.githubOf("https://evil.test/a/b") && !R.githubOf("https://github.com/a/..") && !R.githubOf("https://github.com/a/b;rm"), "anything else is not one");
  /* A real repo with a remote on this disk (no network): origin → mod. */
  const origin = join(home, "origin.git");
  mkdirSync(origin); git(["init", "--bare", "-q", "-b", "main"], origin);
  const seed = join(home, "seed"); mkdirSync(seed);
  git(["init", "-q", "-b", "main"], seed); git(["config", "user.email", "t@t"], seed); git(["config", "user.name", "t"], seed);
  writeFileSync(join(seed, "README.md"), "mod\n"); git(["add", "."], seed); git(["commit", "-qm", "first"], seed);
  git(["remote", "add", "origin", origin], seed); git(["push", "-q", "origin", "main"], seed);
  mod = join(home, "mod"); git(["clone", "-q", origin, mod], home);
  mkdirSync(join(mod, "build", "libs"), { recursive: true });
  writeFileSync(join(mod, "build", "libs", "lantern-1.0.jar"), "JAR-OLD"); utimesSync(join(mod, "build", "libs", "lantern-1.0.jar"), (now - DAY) / 1000, (now - DAY) / 1000);
  writeFileSync(join(mod, "build", "libs", "lantern-1.1.jar"), "JAR-NEW-1.1");
  writeFileSync(join(mod, "build", "libs", "lantern-1.1-sources.jar"), "SOURCES-NEWEST");

  const c = await R.connectRepo(file, { project: "lanterns", name: "Lanterns", source: mod });
  ok(c.ok && c.link.git && c.link.branch === "main" && c.link.last?.words === "first", "a folder on the PC connects; branch and last change read", JSON.stringify(c).slice(0, 200));
  ok(existsSync(file) && JSON.parse(readFileSync(file, "utf8")).links[0].dir === mod, "the link is written where chats read it");
  ok((await R.connectRepo(file, { project: "lanterns", source: "mod" })).status === 400, "a part path is refused");
  ok((await R.connectRepo(file, { project: "lanterns", source: join(home, "nope") })).status === 404, "a folder that isn't there is refused");
  ok((await R.connectRepo(file, { project: "../x", source: mod })).status === 400, "a strange project id is refused");
  ok(R.builtOf(mod)?.file.endsWith("lantern-1.1.jar"), "the built mod: newest jar, sources passed over", R.builtOf(mod)?.file);

  /* Someone pushes a change: Pull latest brings it. */
  writeFileSync(join(seed, "NEW.md"), "new\n"); git(["add", "."], seed); git(["commit", "-qm", "second"], seed); git(["push", "-q", "origin", "main"], seed);
  const p = await R.pullRepo(file, { project: "lanterns" });
  ok(p.ok && existsSync(join(mod, "NEW.md")) && p.link.last?.words === "second", "Pull latest fast-forwards to the new commit", JSON.stringify(p).slice(0, 200));
  ok((await R.pullRepo(file, { project: "other" })).status === 404, "a project with no repo says so");

  /* A GitHub address is cloned once into PolioRepos (git faked: no network). */
  const calls = [];
  const fake = async (args, cwd) => { calls.push(args.join(" ")); if (args[0] === "clone") { mkdirSync(join(args[2], ".git"), { recursive: true }); } return { code: args[0] === "clone" ? 0 : 1, out: "", err: "" }; };
  const repos = join(home, "PolioRepos");
  const g = await R.connectRepo(file, { project: "mod-site", name: "Site 10", source: "https://github.com/sparkygogo77-spec/site-10" }, { git: fake, home: repos });
  ok(g.ok && g.link.dir === join(repos, "site-10") && g.link.url === "https://github.com/sparkygogo77-spec/site-10" && calls[0] === `clone https://github.com/sparkygogo77-spec/site-10.git ${join(repos, "site-10")}`, "a GitHub address clones once into PolioRepos", calls[0]);
  await R.connectRepo(file, { project: "mod-site", source: "https://github.com/sparkygogo77-spec/site-10" }, { git: fake, home: repos });
  ok(calls.filter((x) => x.startsWith("clone")).length === 1, "connecting again reuses the clone");
  const bad = await R.connectRepo(file, { project: "x2", source: "https://github.com/a/private" }, { git: async () => ({ code: 128, out: "", err: "fatal: Authentication failed" }), home: join(home, "PR2") });
  ok(bad.status === 502 && /Authentication failed.*sign in/.test(bad.error), "a refused clone says why and to sign in", bad.error);
  ok(R.readLinks(file).length === 2 && R.forgetRepo(file, { project: "mod-site" }).ok && R.readLinks(file).length === 1, "forget lets one go; the other stays");
}

console.log("3. the Helper's routes");
const Sv = await tryImport("../helper/server/server.ts");
const Pa = await import("../helper/server/pairing.ts");
const B = "https://builder.test";
mkdirSync(join(home, "pleo", "handovers"), { recursive: true });
const lanesFile = join(home, "pleo", "handovers", "lanes.json");
writeFileSync(lanesFile, "{}");
const helper = await Sv.startHelperServer({ runner: { control: async () => ({ ok: false }), subscribe: () => () => {}, snapshot: () => [], submit: () => ({}) }, pairing: new Pa.Pairing({ show: () => {} }), port: 0, builderOrigin: B, lanes: { file: lanesFile, beats: join(home, "beats") }, modelHome: home, blender: null });
const at = (p) => `http://127.0.0.1:${helper.port}${p}`;
const post = (p, b, origin = B) => fetch(at(p), { method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify(b) });
try {
  const l = await fetch(at("/repos"), { headers: { origin: B } });
  const lj = await l.json().catch(() => ({}));
  ok(l.status === 200 && l.headers.get("access-control-allow-origin") === B && lj.links?.length >= 1, "GET /repos lists the links to the Builder", `${l.status} ${JSON.stringify(lj).slice(0, 120)}`);
  ok((await fetch(at("/repos"), { headers: { origin: "https://evil.test" } })).status === 403, "another origin is refused");
  const pre = await fetch(at("/repos/connect"), { method: "OPTIONS", headers: { origin: B } });
  ok(pre.status === 204 && /POST/.test(pre.headers.get("access-control-allow-methods") ?? ""), "connect answers the page's pre-check");
  const cn = await post("/repos/connect", { project: "lanterns", name: "Lanterns", source: mod });
  ok(cn.status === 200 && (await cn.json()).link?.dir.endsWith(mod.split(/[\\/]/).pop()), "POST /repos/connect ties a folder");
  const pl = await post("/repos/pull", { project: "lanterns" });
  ok(pl.status === 200, "POST /repos/pull", String(pl.status));
  const dl = await fetch(at("/repos/download?project=lanterns"), { headers: { origin: B } });
  ok(dl.status === 200 && (await dl.text()) === "JAR-NEW-1.1" && /lantern-1\.1\.jar/.test(dl.headers.get("content-disposition") ?? ""), "GET /repos/download gives the built mod", String(dl.status));
  ok((await fetch(at("/repos/download?project=none"), { headers: { origin: B } })).status === 404, "no repo, no download");
  ok((await fetch(at("/repos/connect"), { headers: { origin: B } })).status === 405, "connect is POST only");
} finally { await helper.close(); }

console.log("4. the C-Panel");
const head = readFileSync(new URL("../src/features/agents/inbox/HeadButtons.tsx", import.meta.url), "utf8");
ok(/data-head-open="library"/.test(head) && /pressShelf\("library"\)/.test(head), "the head has the Library button");
ok(/open === "library" \? <LibraryView \/>/.test(head), "the right space shows the Library");

console.log(failed ? `\n${failed} FAILED` : "\nall ok");
process.exit(failed ? 1 : 0);
