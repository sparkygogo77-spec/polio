/**
 * 🎬 LIVE RENDERS (J, 1 Dec: "can you make the render live viewable and happening through the helper visually into my
 * builder workspace?"): the Helper reads each running modelling job's newest picture and progress from
 * `agents/running/render/<LANE>/` and serves them to the Builder only, as plain fields (helper/server/renders.ts).
 *
 * No server or browser needed:
 *   node tests/renders.mjs
 * Red on base (helper/server/renders.ts and the routes do not exist), green on claude/liverender.
 */
import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";

const results = [];
const check = (name, ok, detail = "") => { results.push(!!ok); console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const B = "https://polio-two.vercel.app";
const PNG = Buffer.from("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082", "hex");

function get(port, path, origin) {
  return new Promise((resolve, reject) => {
    const r = request({ host: "127.0.0.1", port, path, headers: { host: `127.0.0.1:${port}`, ...(origin ? { origin } : {}) } }, (res) => {
      const parts = []; res.on("data", (c) => parts.push(c)); res.on("end", () => { const buf = Buffer.concat(parts); let j = null; try { j = JSON.parse(buf.toString("utf8")); } catch {} resolve({ status: res.statusCode, body: j, buf, headers: res.headers }); });
    });
    r.on("error", reject); r.end();
  });
}

let R;
try { R = await import("../helper/server/renders.ts"); } catch (e) { check("helper/server/renders.ts loads", false, e.message); }

if (R) {
  const pleo = mkdtempSync(join(tmpdir(), "renders-"));
  try {
    mkdirSync(join(pleo, "handovers"), { recursive: true });
    const lanesFile = join(pleo, "handovers", "lanes.json");
    writeFileSync(lanesFile, JSON.stringify({ lanes: [] }));
    const dir = R.renderDirFor(lanesFile);
    const now = Date.now();
    const lane = (name, files, ageMs = 0) => {
      mkdirSync(join(dir, name), { recursive: true });
      for (const [f, body] of Object.entries(files)) {
        const p = join(dir, name, f);
        writeFileSync(p, typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body));
        const t = new Date(now - ageMs); utimesSync(p, t, t);
      }
    };
    lane("SPIDERHUNT", { "latest.png": PNG, "progress.json": { what: "spider web spin C:\\Users\\Josh\\secret.blend ghp_abcdefghijklmnopqrstuvwxyz123456", frame: 12, frames: 48, startedAt: new Date(now - 7 * 60_000).toISOString() } }, 5_000);
    lane("CRAB2", { "progress.json": { frame: 3, frames: 0 } }, 1_000);
    lane("MAMMOTH2", { "latest.png": PNG, "progress.json": { what: "old" } }, 10 * 60_000);
    lane("SPIDERLEGS", { "latest.png": PNG, "progress.json": { what: "legs", done: true } }, 1_000);
    lane("bad name!", { "latest.png": PNG }, 0);
    writeFileSync(R.heavyLockFor(lanesFile), JSON.stringify({ lane: "OTHER", what: "next build", since: new Date(now).toISOString() }));
    // J's second slot: agents/heavy-2.lock
    writeFileSync(R.heavyLockFor(lanesFile).replace(/heavy\.lock$/, "heavy-2.lock"), JSON.stringify({ lane: "CRAB2", what: "crab walk cycle, 6 takes", since: new Date(now - 3 * 60_000).toISOString() }));

    const r = R.readRenders(dir, now, R.heavyLockFor(lanesFile));
    const lanes = r.renders.map((x) => x.lane);
    check("only running jobs are listed (fresh files, not done), newest change first", JSON.stringify(lanes) === JSON.stringify(["CRAB2", "SPIDERHUNT"]), JSON.stringify(lanes));
    const s = r.renders.find((x) => x.lane === "SPIDERHUNT");
    check("frame n of m and minutes since it started", s?.frame === 12 && s?.frames === 48 && s?.minutes === 7, JSON.stringify(s));
    check("what it makes is plain words: no path, no key", s?.what.startsWith("spider web spin") && !/[\\/]|ghp_|secret/.test(JSON.stringify(r)), s?.what);
    const c = r.renders.find((x) => x.lane === "CRAB2");
    check("with no picture yet and no 'what', the heavy lock names the job and its start", c?.v === null && c?.what === "crab walk cycle, 6 takes" && c?.minutes === 3 && c?.frames === null, JSON.stringify(c));
    check("a picture's version is its last change, so the Builder refetches only when it moves", typeof s?.v === "number" && Math.abs(s.v - (now - 5_000)) < 2_000);
    check("no folder: an empty list", R.readRenders(join(pleo, "nope"), now).renders.length === 0);
    check("a lane name with a path in it finds no picture", R.renderPictureAt(dir, "..\\SPIDERHUNT", now) === null && R.renderPictureAt(dir, "../x", now) === null);
    check("an old job's picture is not served", R.renderPictureAt(dir, "MAMMOTH2", now) === null);

    const Sv = await import("../helper/server/server.ts");
    const Pa = await import("../helper/server/pairing.ts");
    const h = await Sv.startHelperServer({ runner: { control: async () => ({ ok: false }), subscribe: () => () => {}, snapshot: () => [], submit: () => ({}) }, pairing: new Pa.Pairing({ show: () => {} }), port: 0, builderOrigin: B, lanes: { file: lanesFile, beats: join(pleo, "beats") } });
    try {
      const port = h.port ?? h.address?.().port;
      const ok = await get(port, "/lanes/renders", B);
      check("GET /lanes/renders answers the Builder with the running jobs", ok.status === 200 && ok.body?.renders?.length === 2 && ok.headers["access-control-allow-origin"] === B, `${ok.status}`);
      check("any other origin is refused", (await get(port, "/lanes/renders", "https://evil.example")).status === 403);
      const pic = await get(port, "/lanes/renders/spiderhunt.png", B);
      check("GET /lanes/renders/<LANE>.png sends the newest picture, never cached", pic.status === 200 && pic.headers["content-type"] === "image/png" && pic.buf.equals(PNG) && pic.headers["cache-control"] === "no-store");
      check("an <img> (no Origin) gets it too", (await get(port, "/lanes/renders/SPIDERHUNT.png")).status === 200);
      check("a lane with no live picture is a 404", (await get(port, "/lanes/renders/MAMMOTH2.png", B)).status === 404 && (await get(port, "/lanes/renders/..%5Cx.png", B)).status === 404);
    } finally { await (h.close?.() ?? h.stop?.()); }
  } finally { rmSync(pleo, { recursive: true, force: true }); }
}

const pass = results.filter(Boolean).length;
console.log(`\n${pass} passed, ${results.length - pass} failed`);
process.exit(pass === results.length ? 0 : 1);
