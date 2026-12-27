/**
 * Night work, the "rest" area: what a slow or failing answer may do.
 *   1. a post with any media (a GIF is processed like a video) waits past the server's own 120 s; words alone wait 60 s;
 *   2. a model file whose read failed is read again at the next ask; one that was read is kept;
 *   3. a picture that fails to download fails its site, so the next sync tries again; one the account lacks does not;
 *   4. a big save gets longer than a small one.
 *
 *   node tests/night-rest-sends.mjs
 *
 * Covers: src/features/tweets/send.ts, src/features/hub/clipNames.ts, src/features/account/sync.ts
 */
import { registerHooks } from "node:module";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const src = new URL("../src/", import.meta.url).href;
/* Only what these three files use of the Builder; the code under test is the real one. */
const stub = {
  "@vercel/blob/client": "export const upload = async () => { throw new Error('not here'); };",
  "@/features/builds/store": "export const useBuilds = { getState: () => globalThis.builds, setState: (f) => Object.assign(globalThis.builds, f(globalThis.builds)), persist: { rehydrate: async () => {} } };",
  "@/features/studio/backup": "export const readBackup = (t) => ({ ok: true, backup: JSON.parse(t) }); export const loadBackup = async (t) => globalThis.load(JSON.parse(t)); export const makeBackup = async (id) => globalThis.backup(id);",
  "@/features/studio/docStore": "export const flushDocs = async () => {}; export const writeDocNow = async () => {};",
  "@/features/studio/pictures": "export const keepAll = async () => {};",
  "@/features/studio/captureRuns": "export const keepAllRuns = () => {}; export const mergeRemembered = (a) => a; export const readRuns = () => [];",
  "@/features/studio/shelf/ui": "export const learnedNow = () => ({}); export const useLearned = { getState: () => ({ take() {} }) };",
  "@/features/studio/system/store": "export const libraryList = () => []; export const mergeLibrary = () => {};",
  "./media": "export const getBlob = async () => new Blob(['x']); export const LIMITS = { perPost: { images: 4 } };",
};
registerHooks({
  resolve(s, c, next) {
    if (stub[s]) return { url: `data:text/javascript,${encodeURIComponent(stub[s])}`, shortCircuit: true };
    if (s.startsWith(".") && c.parentURL?.startsWith(src) && !/\.tsx?$/.test(s)) {
      const u = new URL(`${s}.ts`, c.parentURL).href;
      if (existsSync(fileURLToPath(u))) return next(u, c);
    }
    return next(s, c);
  },
});

let bad = 0;
const check = (name, ok, extra = "") => { if (!ok) bad++; console.log(`${ok ? "  ok  " : " FAIL "} ${name}${ok ? "" : ` (${extra})`}`); };
const mem = new Map();
globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
const realTimeout = globalThis.setTimeout;
let waits = [];
globalThis.setTimeout = (f, ms, ...a) => { waits.push(ms); return realTimeout(f, ms, ...a); };
const json = (v, status = 200) => new Response(JSON.stringify(v), { status });

/* 1 */
const { sendDraft } = await import("../src/features/tweets/send.ts");
const waitFor = async (kind) => {
  waits = [];
  globalThis.fetch = async () => json({ ok: true, id: "1" });
  const media = kind ? [{ id: "m", name: "m", type: "x/y", alt: "", kind }] : [];
  const r = await sendDraft({ posts: [{ text: "hello", media }], replyToUrl: "", quoteUrl: "", sensitive: false }, { mode: "api", numbering: "none" });
  return r.ok ? Math.max(...waits) : -1;
};
check("1 a GIF waits past the server's 120 s", (await waitFor("gif")) > 120_000);
check("1 a video too", (await waitFor("video")) > 120_000);
check("1 words alone wait a minute", (await waitFor(null)) === 60_000);

/* 2 */
const { clipNamesOf } = await import("../src/features/hub/clipNames.ts");
const glb = () => {
  const j = new TextEncoder().encode('{"animations":[{"name":"walk"}]}'), b = new ArrayBuffer(20 + j.length), v = new DataView(b);
  v.setUint32(0, 0x46546c67, true); v.setUint32(12, j.length, true); v.setUint32(16, 0x4e4f534a, true);
  new Uint8Array(b, 20).set(j);
  return b;
};
let asked = 0;
const answers = [() => { throw new DOMException("late", "TimeoutError"); }, () => new Response("", { status: 503 }), () => new Response(glb())];
globalThis.fetch = async () => answers[Math.min(asked++, 2)]();
const seen = [];
for (let i = 0; i < 4; i++) seen.push((await clipNamesOf("http://x/a.glb")).join());
check("2 a failed read is tried again, a good one is kept", seen.join("|") === "||walk|walk" && asked === 3, `${seen.join("|")} in ${asked} reads`);

/* 3 */
globalThis.builds = { projects: [], activeId: null };
let loaded = [];
globalThis.load = (b) => { loaded.push(b); builds.projects.push({ id: "local", name: "Site", editedAt: 5 }); return { ok: true, id: "local" }; };
globalThis.backup = async () => null;
const { syncAll, readLinks } = await import("../src/features/account/sync.ts");
const site = { kind: "polio-account-site", aid: "s1", site: { name: "Site" }, document: { state: {} }, pictures: [{ id: "p1", type: "image/png", bytes: 1 }] };
let picture = () => json({}, 500);
globalThis.fetch = async (url, init) => {
  if (init?.method === "PUT") return json({ etag: "new" });
  const path = new URL(url, "http://x").searchParams.get("path");
  if (!path) return json({ items: [{ path: "data/sites/s1.json", etag: "e1", size: 1 }] });
  return path.startsWith("data/pictures/") ? picture() : json(site);
};
let r = await syncAll("k");
check("3 a picture that fails to download fails its site and leaves no link", r.failed.length === 1 && !loaded.length && !Object.keys(readLinks()).length, JSON.stringify([r, readLinks()]));
picture = () => new Response("x");
r = await syncAll("k");
check("3 the next sync brings the site with its picture", r.down === 1 && loaded[0]?.pictures.length === 1 && readLinks().local?.etag === "e1", JSON.stringify(r));
builds.projects = []; loaded = []; mem.clear();
picture = () => json({}, 404);
r = await syncAll("k");
check("3 a picture the account does not have is listed as missing, the site still comes", r.down === 1 && loaded[0]?.missingPictures.join() === "p1", JSON.stringify(r));

/* 4 */
const { api } = await import("../src/features/account/sync.ts");
const putWait = async (size) => { waits = []; await api("k").put("data/sites/x.json", new Blob([new Uint8Array(size)]), "application/json"); return waits[0]; };
const small = await putWait(10), big = await putWait(4 * 1024 * 1024);
check("4 a 4 MB save has time for a 20 KB/s line", big >= (4 * 1024 * 1024) / 20 && small < 61_000, `${small} and ${big}`);

console.log(bad ? `\n${bad} failed` : "\nAll passed");
process.exit(bad ? 1 : 0);
