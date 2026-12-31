// No server. node --import ./tests/lib/ts-resolve.mjs --experimental-transform-types tests/live-call-lines.mjs
// Covers: src/app/api/live-call/route.ts, src/app/api/live-call/voice-call.ts, src/app/workspace/LiveCallDock.tsx
import "./lib/ts-resolve.mjs";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, readdirSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const dir = mkdtempSync(join(tmpdir(), "voice-chats-"));
process.env.VOICE_CHATS_DIR = dir;
process.env.POLIO_LOCAL_BUILDER = "1"; // as scripts/local-builder.mjs starts it
process.env.LIVE_CALL_FILE = join(dir, "notes", "live-call.json");
const now = Date.now();
const iso = (ms) => new Date(ms).toISOString();
const put = (name, data, changed = now) => {
  const file = join(dir, name);
  writeFileSync(file, typeof data === "string" ? data : JSON.stringify(data));
  utimesSync(file, changed / 1000, changed / 1000);
};
try {
  const { readNewestCall } = await import("../src/app/api/live-call/voice-call.ts");
  const { GET, POST } = await import("../src/app/api/live-call/route.ts");

  assert.equal(readNewestCall(join(dir, "missing"), now).state, "none");
  assert.equal(readNewestCall(dir, now).state, "none");

  // The newest file wins, and inside it the call that started last.
  put("old.json", { chats: [{ startedAt: iso(now - 9e6), lines: [{ role: "ROLE_USER", text: "old file" }] }] }, now - 8e6);
  put("new.json", { chats: [
    { startedAt: iso(now - 6e5), stoppedAt: iso(now - 1000), lines: [
      { role: "ROLE_USER", text: "hi", time: iso(now - 5e5) },
      { role: "ROLE_VOICE", text: "hello there", spokenChars: 5 },
      { role: "ROLE_VOICE", text: "whole", spokenChars: 5 },
      { role: "ROLE_HANDOFF" },
      { role: "ROLE_OTHER", text: "who?" },
      { role: "constructor", text: "odd" },
      { text: "J: I am J" },
      null,
    ] },
    { startedAt: iso(now - 7e6), stoppedAt: iso(now - 6.9e6), lines: [{ role: "ROLE_USER", text: "earlier call" }] },
  ] });
  put("new.meta", "{}", now + 5000);
  const ended = readNewestCall(dir, now);
  assert.equal(ended.state, "ended", "an end time means not live, even in a file saved just now");
  assert.deepEqual(ended.lines.map((l) => [l.speaker, l.text, !!l.cutOff]), [
    ["J", "hi", false], ["Voice", "hello there", true], ["Voice", "whole", false],
    ["unclear", "who?", false], ["unclear", "odd", false], ["unclear", "J: I am J", false],
  ]);

  const open = { chats: [{ startedAt: iso(now - 6e5), lines: [{ role: "ROLE_USER", text: "still here" }] }] };
  put("open.json", open, now + 1000);
  assert.equal(readNewestCall(dir, now).state, "live");
  assert.equal(readNewestCall(dir, now + 10 * 60_000).state, "unclear", "no end time and gone quiet is not called live");
  put("broken.json", '{"chats":[', now + 2000);
  assert.deepEqual(readNewestCall(dir, now), { state: "unreadable", startedAt: "", endedAt: "", lines: [] });
  rmSync(join(dir, "broken.json"));

  // Behind the local-session check, and the call folder is never written.
  const req = (headers = {}, body) => new Request("http://127.0.0.1:3000/api/live-call",
    { headers: { host: "127.0.0.1:3000", "x-forwarded-for": "127.0.0.1", ...headers }, ...(body ? { method: "POST", body: JSON.stringify(body) } : {}) });
  for (const h of [{ host: "polio-two.vercel.app" }, { origin: "https://remote.test" }, { "sec-fetch-site": "cross-site" }]) {
    const r = await GET(req(h));
    assert.equal(r.status, 403);
    assert.ok(!(await r.text()).includes("still here"));
  }
  const before = readFileSync(join(dir, "open.json"), "utf8");
  assert.equal((await POST(req({}, { action: "append", speaker: "J", text: "a note" }))).status, 200);
  const got = await (await GET(req())).json();
  assert.deepEqual(got.entries.map((e) => e.text), ["a note"]);
  assert.deepEqual(got.call.lines.map((l) => l.text), ["still here"]);
  await POST(req({}, { action: "clear" }));
  assert.equal((await (await GET(req())).json()).call.lines.length, 1, "clearing notes leaves the call");
  assert.equal(readFileSync(join(dir, "open.json"), "utf8"), before);
  assert.deepEqual(readdirSync(dir).sort(), ["new.json", "new.meta", "notes", "old.json", "open.json"]);

  // What the dock says.
  const { createElement } = await import("react");
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { CallLines, callStatus, mayPoll } = await import("../src/app/workspace/LiveCallDock.tsx");
  assert.deepEqual([["localhost", "visible"], ["127.0.0.1", "visible"], ["localhost", "hidden"],
    ["polio-two.vercel.app", "visible"], ["localhost.evil.test", "visible"]].map((a) => mayPoll(...a)),
    [true, true, false, false, false]);
  const html = (call, local = true) => renderToStaticMarkup(createElement(CallLines, { call, local }));
  const shown = html(ended);
  assert.match(shown, /No live call found/);
  assert.match(shown, /only arrive after it ends/);
  assert.match(shown, />unclear</);
  assert.match(shown, /cut off before the end/);
  assert.match(html(got.call), /looks live/);
  assert.match(callStatus({ ...ended, state: "unclear" }, true), /Can.t tell/);
  assert.match(callStatus({ ...ended, state: "unreadable" }, true), /Can.t read/);
  assert.doesNotMatch(html(ended, false), /hello there/);
  const many = html({ ...ended, lines: Array.from({ length: 9 }, (_, i) => ({ id: `${i}`, at: "", speaker: "J", text: `line-${i}` })) });
  assert.match(many, /Show all 9 lines/);
  assert.ok(many.includes("line-8") && !many.includes("line-2"));
  const dock = readFileSync("src/app/workspace/LiveCallDock.tsx", "utf8");
  assert.match(dock, /if \(!mayPoll\(window\.location\.hostname, document\.visibilityState\)\) return;/);
  assert.match(dock, /Notes, typed by hand \(not from the call\)/);
} finally { rmSync(dir, { recursive: true, force: true }); }
console.log("Live call: real lines, unclear speakers, honest status, local only, notes kept apart: passed");
