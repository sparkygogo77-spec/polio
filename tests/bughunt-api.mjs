#!/usr/bin/env node
/**
 * SEVEN WAYS THE SERVER SIDE WAS WRONG WITHOUT SAYING SO.
 *
 * The real handlers, called in-process. The zip part opens a real browser on
 * a page made here; everything else is answered by stand-ins. Nothing leaves
 * the machine. Stand-in keys only.
 *
 *   1. live rain is inches an hour, though the feed counts a quarter hour
 *   2. GitHub's rate limit on the owner's key is not "that key is not yours"
 *   3. a picture is never given another model's price
 *   4. a sample Replicate no longer knows ends, rather than being asked for ten minutes
 *   5. an emoji weighs two, however many pieces it is made of, and is never cut in half
 *   6. the ffmpeg Playwright ships is found on Windows and on a Mac
 *   7. a "%" in a picture's address does not stop a zip coming in, and
 *      nothing a zip's page opens reaches the network, a pop-up included
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/bughunt-api.mjs
 *
 * Covers: src/app/api/ocmap/weather/route.ts, src/app/api/account/core.ts, src/app/api/studio/image/route.ts, src/app/api/agents/gen/route.ts, src/features/tweets/text.ts, src/app/api/studio/preview-video/ffmpeg.ts, src/app/api/studio/zip/route.ts
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { crc32 } from "node:zlib";
import { createJiti } from "jiti";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const results = [];
const check = (name, ok, detail = "") => {
  results.push(ok === true);
  console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${ok === true || !detail ? "" : ` — ${String(detail).slice(0, 300)}`}`);
};
const J = JSON.stringify;
const json = (status, body, headers = {}) => new Response(J(body), { status, headers: { "content-type": "application/json", ...headers } });
const jiti = createJiti(import.meta.url, { fsCache: false, jsx: true, alias: { "@site": join(ROOT, "site.config.ts"), "@": join(ROOT, "src") } });
const load = (f) => jiti.import(`@/${f.replace(/\.ts$/, "")}`);
const post = (path, body, headers = {}) => new Request(`http://localhost:3000${path}`, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: J(body) });
for (const k of ["REPLICATE_API_TOKEN", "REPLICATE_API", "VERCEL", "STUDIO_ANSWER_BUDGET_MS"]) delete process.env[k];

const realFetch = globalThis.fetch;
let answer = () => json(500, {});
const standIn = () => { globalThis.fetch = async (url, init = {}) => answer(new URL(String(url?.url ?? url)), { method: url?.method ?? "GET", ...init }); };
standIn();

/** A section that throws is a failure of that section, not the end of the rest. */
const part = async (name, run) => { try { await run(); } catch (e) { check(`${name} ran`, false, e?.stack ?? e); } };

await part("1", async () => {
  const { NextRequest } = await import("next/server.js");
  const { GET } = await load("app/api/ocmap/weather/route.ts");
  const { OC_WEATHER_STATIONS } = await load("features/ocmap/data/weather.ts");
  const rain = async (interval, inches) => {
    answer = () => json(200, OC_WEATHER_STATIONS.map(() => ({ elevation: 10, current: { time: "2026-12-27T13:30", ...(interval ? { interval } : {}), temperature_2m: 58, precipitation: inches, rain: inches } })));
    return (await (await GET(new NextRequest("http://localhost:3000/api/ocmap/weather?refresh=1"))).json()).stations?.[0];
  };
  const quarter = await rain(900, 0.05), hour = await rain(3600, 0.05), unsaid = await rain(0, 0.05);
  check("1 0.05 in over a quarter hour is 0.2 in an hour", quarter?.rainInPerHr === 0.2, J(quarter));
  check("1 …and over a whole hour is 0.05", hour?.rainInPerHr === 0.05, J(hour));
  check("1 a feed that does not say how long is read as its quarter hour", unsaid?.rainInPerHr === 0.2, J(unsaid));
  check("1 a steady light rain counts as raining", (await rain(900, 0.01))?.isRaining === true);
});

await part("2", async () => {
  const { githubLogin, GithubDown } = await load("app/api/account/core.ts");
  const ask = (n, status, headers) => githubLogin(`ghp_STANDIN${"x".repeat(20)}${n}`, { fetch: async () => json(status, {}, headers) }).then((login) => ({ login }), (e) => ({ down: e instanceof GithubDown }));
  check("2 out of questions for the hour: GitHub did not say", (await ask(1, 403, { "x-ratelimit-remaining": "0" })).down === true);
  check("2 told to slow down: the same", (await ask(2, 403, { "retry-after": "60" })).down === true);
  check("2 a plain refusal is still a refusal", (await ask(3, 403, { "x-ratelimit-remaining": "4000" })).login === null);
  check("2 a key GitHub does not know still opens nothing", (await ask(4, 401, {})).login === null);
});

await part("3", async () => {
  const { POST } = await load("app/api/studio/image/route.ts");
  const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
  const draw = async (model, metrics) => {
    answer = (u) => (u.host === "pic.test" ? new Response(PNG, { headers: { "content-type": "image/png" } })
      : json(201, { id: "standin1", status: "succeeded", output: ["https://pic.test/a.png"], metrics, urls: {} }));
    return (await POST(post("/api/studio/image", { kind: "raster", prompt: "a lamp", ...(model ? { model } : {}) }, { "x-replicate-key": "r8_STANDINSTANDIN" }))).json();
  };
  const own = await draw(null, { predict_time: 1 });
  const other = await draw("google/nano-banana-2", { predict_time: 1 });
  check("3 the usual model, no price reported: its own published rate", own.ok === true && own.cost === 0.04, J({ ...own, html: 0, image: 0, images: 0 }));
  check("3 a model he picked, no price reported: no price is made up", other.ok === true && other.cost === null, J({ ...other, html: 0, image: 0, images: 0 }));
});

await part("4", async () => {
  const { POST } = await load("app/api/agents/gen/route.ts");
  const look = async (status, body) => { answer = () => json(status, body); return (await POST(post("/api/agents/gen", { look: "standin12345" }, { "x-replicate-key": "r8_STANDINSTANDIN" }))).json(); };
  const gone = await look(404, { detail: "The requested resource could not be found.", status: 404 });
  check("4 a sample that is gone ends, with Replicate's words", gone.ok === false && /could not be found/.test(gone.message ?? ""), J(gone));
  check("4 a key that stopped working ends too", (await look(401, { detail: "Unauthenticated" })).ok === false);
  check("4 a busy moment is asked again", (await look(429, { detail: "slow down", status: 429 })).ok === true);
  check("4 one still running is still running", (await look(200, { status: "processing" })).status === "processing");
});

await part("5", async () => {
  const { weighedLength, splitThread } = await load("features/tweets/text.ts");
  const family = "\u{1F468}\u200D\u{1F469}\u200D\u{1F467}\u200D\u{1F466}";
  for (const [name, text, n] of [["a plain emoji", "\u{1F600}", 2], ["a skin tone", "\u{1F44D}\u{1F3FD}", 2], ["a red heart", "\u2764\uFE0F", 2], ["a flag", "\u{1F1FA}\u{1F1F8}", 2], ["a family", family, 2], ["a keycap", "1\uFE0F\u20E3", 2], ["letters and digits", "abc 123 #*", 10], ["two flags", "\u{1F1FA}\u{1F1F8}\u{1F1EC}\u{1F1E7}", 4], ["a copyright sign", "\u00A9", 1], ["Japanese", "\u65E5\u672C", 4], ["a link", "see https://example.com/a/long/one", 27]]) {
    check(`5 ${name} weighs ${n}`, weighedLength(text) === n, weighedLength(text));
  }
  const parts = splitThread(family.repeat(50), 41);
  check("5 a run of families is cut between them, never inside one", parts.join("") === family.repeat(50) && parts.every((p) => p.length % family.length === 0 && weighedLength(p) <= 41), J(parts.map((p) => p.length)));
});

const scratch = mkdtempSync(join(tmpdir(), "bughunt-api-"));
await part("6", async () => {
  const { findFfmpeg } = await load("app/api/studio/preview-video/ffmpeg.ts");
  const made = (root, name) => { const d = join(scratch, root, "ffmpeg-1011"); mkdirSync(d, { recursive: true }); writeFileSync(join(d, name), ""); return join(d, name); };
  const win = made("local/ms-playwright", "ffmpeg-win64.exe"), mac = made("home/Library/Caches/ms-playwright", "ffmpeg-mac");
  check("6 on Windows", findFfmpeg({ LOCALAPPDATA: join(scratch, "local") }) === win, findFfmpeg({ LOCALAPPDATA: join(scratch, "local") }));
  check("6 on a Mac", findFfmpeg({ HOME: join(scratch, "home") }) === mac);
  check("6 one that is named wins", findFfmpeg({ FFMPEG: mac, LOCALAPPDATA: join(scratch, "local") }) === mac);
});
rmSync(scratch, { recursive: true, force: true });

/** A zip with nothing packed, written by hand. */
function zip(files) {
  const parts = [], dir = [];
  let at = 0;
  for (const [n, data] of files) {
    const name = Buffer.from(n), body = Buffer.from(data), crc = crc32(body);
    const a = Buffer.alloc(30), b = Buffer.alloc(46);
    a.writeUInt32LE(0x04034b50, 0); a.writeUInt16LE(20, 4); a.writeUInt32LE(crc, 14); a.writeUInt32LE(body.length, 18); a.writeUInt32LE(body.length, 22); a.writeUInt16LE(name.length, 26);
    b.writeUInt32LE(0x02014b50, 0); b.writeUInt16LE(20, 4); b.writeUInt16LE(20, 6); b.writeUInt32LE(crc, 16); b.writeUInt32LE(body.length, 20); b.writeUInt32LE(body.length, 24); b.writeUInt16LE(name.length, 28); b.writeUInt32LE(at, 42);
    parts.push(a, name, body); dir.push(b, name); at += 30 + name.length + body.length;
  }
  const d = Buffer.concat(dir), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(d.length, 12); end.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, d, end]);
}

await part("7", async () => {
  globalThis.fetch = realFetch;
  process.env.PLAYWRIGHT_MODULE ??= "playwright-core";
  const hits = [];
  const outside = createServer((q, s) => { hits.push(q.url); s.end("reached"); });
  await new Promise((r) => outside.listen(0, "127.0.0.1", r));
  const away = `http://127.0.0.1:${outside.address().port}`;
  try {
    const { POST } = await load("app/api/studio/zip/route.ts");
    const send = async (files, fields) => {
      const form = new FormData();
      form.append("zip", new File([zip(files)], "site.zip"));
      for (const [k, v] of Object.entries(fields)) form.append(k, v);
      return (await POST(new Request("http://localhost:3000/api/studio/zip", { method: "POST", body: form }))).json();
    };
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"><rect width="9" height="9" fill="red"/></svg>`;
    const box = (id, url) => `<div id="${id}" style="width:200px;height:90px;background-image:url('${url}')">${id}</div>`;
    const site = [["index.html", `<!doctype html><title>x</title><body>${box("good", "100%25.svg")}${box("odd", "50%off.svg")}</body>`], ["100%.svg", svg], ["50%off.svg", svg]];
    const got = await send(site, { parts: "1", only: "1", widths: "0" });
    check("7 a page whose picture has a bare % in its address comes in", got.ok === true, got.message);
    const images = (got.pages?.[0]?.read?.parts ?? []).map((p) => p.style?.image).filter(Boolean);
    check("7 …and a picture whose name has a % in it comes with it", images.some((i) => i.includes("data:image/svg+xml")), J(images));

    const popup = `<!doctype html><title>x</title><body><p data-hook="chart" style="width:80px;height:40px">chart</p><script>window.open("${away}/popup");fetch("${away}/fetch").catch(()=>0);</script></body>`;
    const still = await send([["index.html", popup]], { still: J({ page: "index.html", shots: [{ hook: "chart", query: "" }] }) });
    check("7 the still is taken", still.ok === true && still.stills?.length === 1, J({ ...still, stills: still.stills?.length }));
    const pics = await send([["index.html", popup]], { pictures: J(["index.html"]) });
    check("7 the pictures its scripts draw are read", pics.ok === true, pics.message);
    check("7 nothing the page opened reached the network", hits.length === 0, J(hits));
  } finally { outside.close(); outside.closeAllConnections?.(); }
});

const bad = results.filter((r) => !r).length;
console.log(`\n${results.length - bad} of ${results.length} passed`);
process.exit(bad ? 1 : 0);
