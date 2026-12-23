// node tests/c117-wave7-codex-cors.mjs
// Covers: helper/server/codexUsage.ts, helper/server/server.ts
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { labelCodexSession, readCodexTelemetry } from "../helper/server/codexUsage.ts";
import { BUILDER_ORIGIN, startHelperServer } from "../helper/server/server.ts";
import { Pairing } from "../helper/server/pairing.ts";

const ids = Array.from({ length: 8 }, (_, i) => "01a2a100-1234-7123-8123-abcdefabcde" + i);
const labels = ids.map(id => labelCodexSession(id, "", "exec", "", false));
assert.equal(new Set(labels.map(l => l.name)).size, 8);
assert.deepEqual(labels[0], { code: "CDX-ABCDE0", name: "Astra Worker · abcde0" });
const label = (text, matched = "", seat = false) => labelCodexSession(ids[0], matched, "", text, seat);
assert.equal(label("unknown").name, "Codex · abcde0");
assert.equal(label("Run C117_SKYDIVE_7A.").code, "C117_SKYDIVE_7A");
assert.equal(label("Run ASTRA_SKYDIVE").name, "ASTRA_SKYDIVE");
assert.equal(label("Read handovers/brief-Sky_dive-7.md").name, "Sky_dive-7");
assert.equal(label("ASTRA_TEST", "Assigned").name, "Assigned");
assert.deepEqual(label("ASTRA_TEST", "Assigned", true), { code: "C96", name: "Astra C96" });

const root = mkdtempSync(join(tmpdir(), "c117-codex-"));
const home = process.platform === "win32" ? "USERPROFILE" : "HOME";
const original = process.env[home];
const preview = "http://127.0.0.1:39881";
let helper;
try {
  const dir = join(root, ".codex", "sessions", "2026", "12", "23");
  mkdirSync(dir, { recursive: true });
  const user = text => ({ type: "response_item", payload: { type: "message", role: "user", content: [{ type: "input_text", text }] } });
  const rows = [
    { type: "session_meta", payload: { id: ids[0] } },
    user("# AGENTS.md instructions for repo\nASTRA_IGNORE"),
    ...Array(8).fill({ type: "response_item", payload: { role: "assistant", content: "ASTRA_IGNORE" } }),
    user("Run C117_SKYDIVE"), user("ASTRA_LATER"),
    { type: "event_msg", payload: { type: "token_count", info: { total_token_usage: { total_tokens: 1234 } } } },
  ];
  writeFileSync(join(dir, "run.jsonl"), rows.map(row => JSON.stringify(row)).join("\n"));
  process.env[home] = root;
  const telemetry = readCodexTelemetry();
  assert.equal(telemetry.sessions[0]?.name, "C117_SKYDIVE");
  assert.equal(telemetry.totalTokensRecent, 1234);

  helper = await startHelperServer({
    port: 0, pairing: new Pairing({ show() {} }), extraBuilderOrigins: [preview],
    lanes: { file: join(root, "lanes.json"), beats: join(root, "beats") },
    runner: { subscribe: () => () => {}, snapshot: () => [] },
  });
  const base = "http://127.0.0.1:" + helper.port;
  for (const path of ["/lanes/file/inspiration-manifest.json", "/lanes/renders/missing.png", "/lanes/studio/missing/latest.png"]) {
    for (const origin of [BUILDER_ORIGIN, preview]) {
      const response = await fetch(base + path, { headers: { origin } });
      assert.equal(response.status, 404, path);
      assert.equal(response.headers.get("cross-origin-resource-policy"), "cross-origin");
      assert.equal(response.headers.get("access-control-allow-origin"), origin);
      assert.equal(response.headers.get("vary"), "Origin");
      assert.equal((await response.json()).ok, false);
    }
    const image = await fetch(base + path, { mode: "no-cors" });
    assert.equal(image.status, 404);
    assert.equal(image.headers.get("cross-origin-resource-policy"), "cross-origin");
    assert.equal(await image.text(), "");
    const denied = await fetch(base + path, { headers: { origin: "https://untrusted.invalid" } });
    assert.equal(denied.status, 403);
    assert.equal(denied.headers.get("access-control-allow-origin"), null);
  }
  console.log("C117 Codex labels, token totals and missing file headers passed");
} finally {
  if (original === undefined) delete process.env[home];
  else process.env[home] = original;
  await helper?.close();
  rmSync(root, { recursive: true, force: true });
}
