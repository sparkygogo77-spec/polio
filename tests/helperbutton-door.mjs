/**
 * 🔄 HELPERBUTTON job 1: the Helper's update door, no browser, no Builder server.
 *   node tests/helperbutton-door.mjs
 * A real Helper on a spare port with a stand-in install folder (an update.ps1 that is never run) and a stand-in
 * spawner that only records calls:
 *  - /health lists the door "helper/update", so Home can tell a Helper that has it from an old one;
 *  - POST /helper/update from the Builder's origin starts update.ps1 exactly once, hidden, detached-style args, -NoWait;
 *  - a second press while it runs starts nothing ("already updating");
 *  - another origin, no origin, or a wrong Host start nothing; GET is refused;
 *  - a Helper with no install (run from a work folder) says it has no update and starts nothing;
 *  - update.ps1 itself takes -NoWait and only then skips "Press Enter".
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";

const B = "https://polio-two.vercel.app";
let fails = 0, n = 0;
const ok = (c, what) => { n++; if (c) console.log(`  ok   ${what}`); else { fails++; console.log(`  FAIL ${what}`); } };

const dir = mkdtempSync(join(tmpdir(), "helperbutton-"));
writeFileSync(join(dir, "update.ps1"), "throw 'never run in a test'\n");
const started = [];
const Sv = await import("../helper/server/server.ts");
const Pa = await import("../helper/server/pairing.ts");
const Up = await import("../helper/server/selfUpdate.ts");
const runner = { control: async () => ({ ok: false }), subscribe: () => () => {}, snapshot: () => [], submit: () => ({}) };
const helper = await Sv.startHelperServer({
  runner, pairing: new Pa.Pairing({ show: () => {} }), port: 0, builderOrigin: B,
  update: new Up.SelfUpdate({ installDir: dir, powershell: "powershell.exe", spawn: (file, args) => started.push({ file, args }) }),
});
const bare = await Sv.startHelperServer({ runner, pairing: new Pa.Pairing({ show: () => {} }), port: 0, builderOrigin: B, update: new Up.SelfUpdate({ installDir: null, spawn: (f, a) => started.push({ f, a }) }) });

const call = (port, method, path, { origin = B, host = `127.0.0.1:${port}` } = {}) => new Promise((resolve, reject) => {
  const data = method === "POST" ? Buffer.from("{}") : null;
  const r = request({ host: "127.0.0.1", port, path, method, headers: { host, ...(origin ? { origin } : {}), ...(data ? { "content-type": "application/json", "content-length": data.length } : {}) } }, (res) => {
    const parts = []; res.on("data", (c) => parts.push(c)); res.on("end", () => { let j = null; try { j = JSON.parse(Buffer.concat(parts).toString("utf8")); } catch {} resolve({ status: res.statusCode, headers: res.headers, body: j }); });
  });
  r.on("error", reject); if (data) r.write(data); r.end();
});

try {
  const P = helper.port;
  const h = await call(P, "GET", "/health");
  ok(h.status === 200 && h.body.doors.includes("helper/update"), "/health lists the helper/update door");

  const pre = await call(P, "OPTIONS", "/helper/update");
  ok(pre.status === 204 && pre.headers["access-control-allow-origin"] === B && /POST/.test(pre.headers["access-control-allow-methods"]), "the Builder's preflight is allowed, for POST");

  ok((await call(P, "POST", "/helper/update", { origin: "https://evil.example" })).status === 403, "another origin is refused");
  ok((await call(P, "POST", "/helper/update", { origin: null })).status !== 200, "no origin is refused");
  ok((await call(P, "POST", "/helper/update", { host: "localhost:1" })).status === 421, "a wrong Host is refused");
  const look = await call(P, "GET", "/helper/update");
  ok(look.status === 200 && look.body.state === "idle", "GET only says how it is going, and starts nothing");
  ok(started.length === 0, "none of those started anything");

  const r = await call(P, "POST", "/helper/update");
  ok(r.status === 200 && r.body.ok && r.body.started === true && r.headers["access-control-allow-origin"] === B, "the Builder's press starts the update");
  ok(started.length === 1, "update.ps1 is started once");
  const a = started[0]?.args ?? [];
  ok(started[0]?.file === "powershell.exe" && a.at(-1).includes(`'${join(dir, "update.ps1")}'`) && /-NoWait/.test(a.at(-1)) && /-WindowStyle Hidden/.test(a.at(-1)), "it runs the install's own update.ps1, hidden, with -NoWait");

  const again = await call(P, "POST", "/helper/update");
  ok(again.status === 200 && again.body.started === false && started.length === 1, "a second press while it runs starts nothing");

  const none = await call(bare.port, "POST", "/helper/update");
  ok(none.status === 404 && started.length === 1, "a Helper with no install has no update and starts nothing");

  const ps = readFileSync(new URL("../helper/install/update.ps1", import.meta.url), "utf8");
  ok(/^param\(\[switch\]\$NoWait\)/m.test(ps) && /if \(-not \$NoWait\) \{ Read-Host/.test(ps), "update.ps1 takes -NoWait and only waits for Enter without it");
} finally {
  await helper.close(); await bare.close();
  rmSync(dir, { recursive: true, force: true });
}
console.log(`\n${n - fails}/${n} passed`);
process.exit(fails ? 1 : 0);
