/**
 * 📦 GO (J, 22 Nov): one button in the Builder packs a project into a folder a fresh chat can start from.
 *
 * Part 1, no browser: a Helper over a temp Pleo-shaped folder (rules, briefs, a handover, a `work-x/` checkout, a
 * `node_modules/`, a `.env`, a picture). One press (POST /pack) makes the folder and its zip in the temp place;
 * START-HERE.md is on top and names the newest handover; the checkout, node_modules, .env, the picture, a lock and
 * a file holding a token are not inside; no written file holds the temp user's folder name; the zip opens and
 * holds the same files; `go-unpack.mjs` puts a new machine's paths back.
 * Part 2, the Builder (skipped without a URL): with no Helper the button is greyed with its one line; with one
 * (the page's calls to the Helper are handed to the test's), it shows what it will pack, and a press says
 * "Packed: N files" with Open folder and Download.
 *
 *   node tests/go-pack.mjs                          # part 1 only
 *   node tests/go-pack.mjs http://localhost:3134    # both
 *
 * Never packs or writes inside the real Pleo folder.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, rmSync, statSync, cpSync } from "node:fs";
import { request } from "node:http";
import { join, relative } from "node:path";
import { inflateRawSync } from "node:zlib";
import { makeGoPleo, USER } from "./lib/go-pleo.mjs";

const results = [];
const check = (name, ok, detail = "") => { results.push(!!ok); console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const B = "https://polio-two.vercel.app";

function call(port, method, path, origin, body) {
  return new Promise((resolve, reject) => {
    const data = body === undefined ? null : Buffer.from(JSON.stringify(body));
    const r = request({ host: "127.0.0.1", port, path, method, headers: { host: `127.0.0.1:${port}`, ...(origin ? { origin } : {}), ...(data ? { "content-type": "application/json", "content-length": data.length } : {}) } }, (res) => {
      const parts = []; res.on("data", (c) => parts.push(c)); res.on("end", () => { const buf = Buffer.concat(parts); let json = null; try { json = JSON.parse(buf.toString("utf8")); } catch { /* a zip */ } resolve({ status: res.statusCode, headers: res.headers, buf, json }); });
    });
    r.on("error", reject); if (data) r.write(data); r.end();
  });
}

const walk = (dir, base = dir) => readdirSync(dir).flatMap((n) => { const at = join(dir, n); return statSync(at).isDirectory() ? walk(at, base) : [relative(base, at).replace(/\\/g, "/")]; });

/** A zip's files, read by its central directory: name → bytes. */
function unzip(buf) {
  const out = new Map();
  let at = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const n = buf.readUInt16LE(at + 10);
  at = buf.readUInt32LE(at + 16);
  for (let i = 0; i < n; i++) {
    const size = buf.readUInt32LE(at + 20), nameLen = buf.readUInt16LE(at + 28), extra = buf.readUInt16LE(at + 30), note = buf.readUInt16LE(at + 32), local = buf.readUInt32LE(at + 42);
    const name = buf.subarray(at + 46, at + 46 + nameLen).toString("utf8");
    const from = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    out.set(name, inflateRawSync(buf.subarray(from, from + size)));
    at += 46 + nameLen + extra + note;
  }
  return out;
}

export async function startFake(pleo, builderOrigin = B) {
  process.env.POLIO_PACK_HOME = pleo.home;
  process.env.POLIO_PACK_MEMORY = pleo.memory;
  process.env.POLIO_PACK_NO_OPEN = "1";
  const { fakeHelper } = await import("../helper/fake.ts");
  return fakeHelper({ lanesFile: pleo.lanesFile, builderOrigin });
}

async function partOne() {
  console.log("Part 1: the Helper packs a project");
  const pleo = makeGoPleo();
  const helper = await startFake(pleo);
  try {
    const before = walk(pleo.root).length;
    const plan = await call(helper.port, "GET", "/pack", B);
    check("it says what it will pack, and how big, before anything is made", plan.status === 200 && plan.json?.files > 5 && plan.json?.bytes > 0 && Array.isArray(plan.json?.leftOut) && plan.headers["access-control-allow-origin"] === B, `${plan.status} ${JSON.stringify(plan.json)?.slice(0, 160)}`);
    check("asking writes nothing", walk(pleo.root).length === before);

    const went = await call(helper.port, "POST", "/pack", B, {});
    const p = went.json ?? {};
    check("one press answers with the folder, the zip and the count", went.status === 200 && p.ok === true && /^handovers\/open\/packs\/polio-builder-\d{4}-\d\d-\d\d$/.test(p.folder ?? "") && p.zip === `${p.folder}.zip` && p.files === plan.json?.files, `${went.status} ${JSON.stringify(p).slice(0, 200)}`);
    check("the result is labelled a folder", p.kind === "folder" && p.file?.kind === "folder" && p.file?.path === p.zip, JSON.stringify(p.file));
    const folder = join(pleo.root, ...(p.folder ?? "x").split("/"));
    const zipAt = `${folder}.zip`;
    check("the folder and the zip are in the temp place", existsSync(folder) && existsSync(zipAt) && folder.startsWith(pleo.dir));
    const inside = existsSync(folder) ? walk(folder) : [];
    check("the pack is as many files as it said", inside.length === p.files, `${inside.length} vs ${p.files}`);
    const start = existsSync(join(folder, "START-HERE.md")) ? readFileSync(join(folder, "START-HERE.md"), "utf8") : "";
    check("START-HERE.md is on top", start.startsWith("# START HERE"));
    check("it names the newest handover", start.includes("handovers/open/coordinator-9-brief.md") && /newest handover is `handovers\/open\/coordinator-9-brief\.md`/.test(start), start.split("\n").find((l) => l.includes("handover")));
    check("it gives the first command and says unzip anywhere", start.includes("node go-unpack.mjs") && /unzip anywhere/i.test(start));
    check("it says what is open and what was left out", start.includes("handovers/open/alpha-brief.md") && /left out/i.test(start) && start.includes("work-*"));
    for (const want of ["CLAUDE.md", ".claude/settings.json", ".claude/skills/kit-coordinator/SKILL.md", "agents/start.mjs", "agents/hooks/start.mjs", "handovers/lane-rules.md", "handovers/open/alpha-brief.md", "handovers/open/coordinator-9-brief.md", "shared/pw-args.mjs", "claude-memory/MEMORY.md", "claude-memory/one-rule.md", "go-unpack.mjs"]) {
      check(`inside: ${want}`, inside.includes(want));
    }
    const never = { "the work-x checkout": /^work-x\//, "node_modules": /(^|\/)node_modules\//, "a .env file": /(^|\/)\.env(\.|$)/, "the picture": /\.png$/, "a lock": /\.lock$/, "what is running now": /(^|\/)running\//, "site captures": /(^|\/)sites\//, "the archive": /(^|\/)archive\//, "an older pack": /(^|\/)packs\//, "a file holding a token": /secret-note\.md$/ };
    for (const [what, re] of Object.entries(never)) check(`not inside: ${what}`, inside.length > 0 && !inside.some((f) => re.test(f)), inside.filter((f) => re.test(f)).join(", "));
    const named = inside.filter((f) => readFileSync(join(folder, f)).toString("latin1").toLowerCase().includes(USER));
    check("no written file holds the temp user's folder name", inside.length > 0 && named.length === 0, named.join(", "));
    const settings = existsSync(join(folder, ".claude", "settings.json")) ? readFileSync(join(folder, ".claude", "settings.json"), "utf8") : "";
    check("where a path was, a marker is", settings.includes("{{PLEO:bb}}") || settings.includes("{{PLEO:f}}") || settings.includes("{{PLEO:b}}"), settings.trim());

    const got = await call(helper.port, "GET", `/pack/download/${(p.name ?? "x")}.zip`, B);
    check("the zip downloads, as an attachment", got.status === 200 && got.headers["content-type"] === "application/zip" && /^attachment;/.test(got.headers["content-disposition"] ?? "") && got.buf.length === p.zipBytes, `${got.status} ${got.buf.length} vs ${p.zipBytes}`);
    let zipped = new Map();
    try { zipped = unzip(got.buf); } catch (e) { check("the zip opens", false, String(e.message)); }
    const names = [...zipped.keys()];
    check("the zip holds the same files, under one folder", names.length === inside.length && names.every((n) => n.startsWith(`${p.name}/`)) && names[0] === `${p.name}/START-HERE.md`, `${names.length} vs ${inside.length}; first ${names[0]}`);
    check("a zipped file is the written file", zipped.get(`${p.name}/CLAUDE.md`)?.equals(readFileSync(join(folder, "CLAUDE.md"))) === true);
    check("the zip holds no user name either", !got.buf.toString("latin1").toLowerCase().includes(USER) && ![...zipped.values()].some((b) => b.toString("latin1").toLowerCase().includes(USER)));

    const refused = {
      "another site's page": ["POST", "/pack", "https://evil.example", 403],
      "a press with no Origin": ["POST", "/pack", null, 403],
      "a download that climbs": ["GET", "/pack/download/..%2F..%2Flanes.json", B, 404],
      "a download that is not a pack": ["GET", "/pack/download/nope.zip", B, 404],
      "opening a folder that is not a pack": ["POST", "/pack/open", B, 404, { name: "../../agents" }],
    };
    for (const [what, [method, path, origin, status, body]] of Object.entries(refused)) {
      const r = await call(helper.port, method, path, origin, body ?? (method === "POST" ? {} : undefined));
      check(`refused: ${what}`, r.status === status, `${r.status}`);
    }
    const opened = await call(helper.port, "POST", "/pack/open", B, { name: p.name });
    check("Open folder answers for a real pack", opened.status === 200 && opened.json?.ok === true, `${opened.status}`);

    // A new machine: the folder copied somewhere else, the one command run there.
    const there = join(pleo.dir, "elsewhere", "My Pleo");
    cpSync(folder, there, { recursive: true });
    const fresh = join(pleo.dir, "new-home");
    const said = execFileSync(process.execPath, [join(there, "go-unpack.mjs")], { encoding: "utf8", env: { ...process.env, USERPROFILE: fresh, HOME: fresh } });
    const after = readFileSync(join(there, ".claude", "settings.json"), "utf8");
    let hook = "";
    try { hook = JSON.parse(after).hooks[0].args[0]; } catch { /* not JSON any more */ }
    check("go-unpack puts the new folder's path where the marker was", hook === join(there, "agents", "hooks", "start.mjs") && !after.includes("{{"), hook || after.trim());
    check("and copies the memory notes for that folder", /2 memory notes copied/.test(said) && existsSync(join(fresh, ".claude", "projects", there.replace(/[^A-Za-z0-9]/g, "-"), "memory", "one-rule.md")), said.trim().split("\n")[0]);

    const again = await call(helper.port, "POST", "/pack", B, {});
    check("a second press on one day replaces the first, and never packs a pack", again.status === 200 && again.json?.files === p.files, `${again.json?.files} vs ${p.files}`);
  } finally { await helper.close(); rmSync(pleo.dir, { recursive: true, force: true }); }

  const bare = await (await import("../helper/fake.ts")).fakeHelper({});
  try {
    const r = await call(bare.port, "GET", "/pack", B);
    check("a Helper started with no project says there is nothing to pack", r.status === 404 && /nothing to pack/.test(r.json?.error ?? ""), `${r.status}`);
  } finally { await bare.close(); }
}

await partOne();
const url = process.argv[2];
if (url) {
  const { partTwo } = await import("./go-pack-ui.mjs");
  await partTwo(url.replace(/\/$/, ""), check, startFake);
}
const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
