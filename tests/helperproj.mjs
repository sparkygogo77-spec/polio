#!/usr/bin/env node
/**
 * 🔌 HELPERPROJ (J, 9 Dec 2026: "the lanterns mod shouldnt be there for every person that load s the builder it should
 * load through the helper your projects, this one isnt connected, the option to connect doesnt show up i should be able
 * to use my helper on multiple browsers at once").
 *
 *   1. With no Helper, My projects has no Lanterns (no built-in mod); with one, its mods show.
 *   2. Home and the mod page ask the Helper on load only in a browser that has met it, and offer Connect otherwise.
 *   3. Two browsers paired at once both work, over the real Helper server; Unpair in one leaves the other paired;
 *      the pairings survive a restart (and an older single-token file still reads).
 *
 *   node tests/helperproj.mjs        (no Builder server; Node 24 loads the .ts directly)
 */
import { request as httpRequest } from "node:http";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";

const results = [];
const check = (name, ok, detail = "") => { results.push(ok); console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const src = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");

/* 1. My projects. */
const { myProjects } = await import("../src/features/hub/hubData.ts");
const colour = () => "#123456";
const off = myProjects(null, [{ id: "a", name: "A site", updatedAt: 1 }], colour);
check("1. No Helper: no Lanterns (no mod at all) in My projects", !off.some((p) => p.what === "Mod"), off.map((p) => p.id).join(", "));
const on = myProjects([{ id: "lanterns", name: "Lanterns", count: 12 }], [], colour);
check("2. The Helper lists Lanterns: it shows, with its count", on[0]?.id === "mod:lanterns" && on[0].count === 12);
check("3. hubData has no built-in Lanterns left", !/export const LANTERNS\b/.test(src("src/features/hub/hubData.ts")));

/* 2. Asked only once met; Connect otherwise. */
const conn = src("src/features/hub/HelperConnect.tsx"), proj = src("src/features/hub/Projects.tsx"), mod = src("src/features/hub/ModPage.tsx");
check("4. On load the Helper is asked only when this browser has met it", /if \(seenHere\(\)\) void readModelList\(\)/.test(conn) && !/readModelList\(/.test(proj) && !/readModelList\(/.test(mod));
check("5. My projects shows the Connect card when not connected", /connected \? null : <HelperConnect/.test(proj));
check("6. The mod page offers Connect in place of the mod without the Helper", /if \(!project\) return \(/.test(mod) && /<HelperConnect/.test(mod));
check("7. Connect asks again, starts a Helper that is off, and names a blocked browser", /readModelList\(true\)/.test(conn) && /START_LINK/.test(conn) && /"blocked"/.test(conn));

/* 3. Several browsers at once. */
const Sv = await import("../helper/server/server.ts");
const Pa = await import("../helper/server/pairing.ts");
const R = await import("../helper/agents/runner.ts");
const S = await import("../helper/agents/spend.ts");
const dir = mkdtempSync(join(tmpdir(), "helperproj-"));
const file = join(dir, "pairing.json");
const shown = [];
const pairing = new Pa.Pairing({ show: (c) => shown.push(c), file });
const runner = new R.Runner({ adapters: {}, stateDir: join(dir, "state"), spend: new S.SpendBook({ planWindowTokens: 1 }), workspace: () => dir });
const helper = await Sv.startHelperServer({ runner, pairing, port: 0 });
const port = helper.port, DOCK = `http://127.0.0.1:${port}`;
const call = (method, path, { token, body } = {}) => new Promise((resolve, reject) => {
  const headers = { host: `127.0.0.1:${port}`, origin: DOCK };
  if (token) headers.authorization = `Bearer ${token}`;
  if (body !== undefined) headers["content-type"] = "application/json";
  const req = httpRequest({ host: "127.0.0.1", port, method, path, headers }, (res) => {
    let text = "";
    res.on("data", (c) => { text += c; if (path === "/stream" && res.statusCode === 200) { res.destroy(); resolve({ status: 200 }); } });
    res.on("end", () => { let json = null; try { json = JSON.parse(text); } catch {} resolve({ status: res.statusCode, json }); });
  });
  req.on("error", reject);
  if (body !== undefined) req.write(JSON.stringify(body));
  req.end();
});
const pairOne = async () => { await call("POST", "/pair/start"); return (await call("POST", "/pair", { body: { code: shown.at(-1) } })).json?.token; };
try {
  const a = await pairOne(), b = await pairOne();
  const [sa, sb] = [await call("GET", "/stream", { token: a }), await call("GET", "/stream", { token: b })];
  check("8. Two browsers paired one after the other: both still work", !!a && !!b && a !== b && sa.status === 200 && sb.status === 200, `${sa.status} ${sb.status}`);
  check("9. The Helper counts both browsers", pairing.browsers === 2);
  const kept = JSON.parse(readFileSync(file, "utf8"));
  check("10. Both kept as hashes, never the tokens", kept.sha256s?.length === 2 && !readFileSync(file, "utf8").includes(a));
  const again = new Pa.Pairing({ show: () => {}, file });
  check("11. Both pairings survive a restart", again.check(a) && again.check(b));
  await call("POST", "/unpair", { token: a });
  const [ua, ub] = [await call("GET", "/stream", { token: a }), await call("GET", "/stream", { token: b })];
  check("12. Unpair in one browser ends its pairing only", ua.status === 401 && ub.status === 200, `${ua.status} ${ub.status}`);
  const many = [];
  for (let i = 0; i < Pa.BROWSERS + 1; i++) many.push(await pairOne());
  check(`13. Past ${Pa.BROWSERS} browsers the oldest pairing goes`, pairing.browsers === Pa.BROWSERS && !pairing.check(b) && !pairing.check(many[0]) && pairing.check(many.at(-1)));
  const old = join(dir, "old.json");
  const tok = "an-older-helpers-token";
  writeFileSync(old, JSON.stringify({ sha256: createHash("sha256").update(tok).digest("base64") }));
  check("14. An older Helper's single-token file still reads", new Pa.Pairing({ show: () => {}, file: old }).check(tok));
} finally {
  await helper.close?.();
  try { helper.server?.close(); } catch {}
  rmSync(dir, { recursive: true, force: true });
}

const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
