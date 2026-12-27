#!/usr/bin/env node
/**
 * THE SERVER'S ROUTES ANSWER HONESTLY, NEVER ACT FOR A STRANGER, AND NEVER
 * WRITE OVER WORK BECAUSE OF A HICCUP.
 *
 * The real handlers, called in-process against stand-ins for X, GitHub,
 * Vercel and the Blob store. Nothing leaves the machine; no server, no
 * browser. Stand-in keys only (STANDIN_*).
 *
 *   1. posting to X needs the owner, or this Builder's own page on a local run
 *   2. a publish stops when GitHub will not say what is on the branch
 *   3. a post that may be up is never sent again by itself
 *   4. what one GitHub key reads is never handed to another
 *   5. only the Builder's own page can start the audit or write a brief
 *   6. a body that is not an object is a 400, never a crash
 *   7. Vercel going quiet is an answer with the project's name in it
 *   8. a big site save keeps the copy it replaces, or is refused
 *   9. every address a read page redirects to is checked
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/osw2-api-guards.mjs
 *
 * Covers: src/app/api/readObject.ts, src/app/api/tweets/send/route.ts, src/app/api/tweets/x.ts, src/features/tweets/send.ts, src/features/tweets/store.ts, src/app/api/studio/publish/route.ts, src/app/api/updates/route.ts, src/app/api/studio/audit/route.ts, src/app/api/studio/kit-map/route.ts, src/app/api/studio/deploy/route.ts, src/app/api/account/upload/route.ts, src/app/api/account/core.ts, src/app/api/studio/better/route.ts, src/app/api/studio/draft/route.ts, src/app/api/studio/element/route.ts, src/app/api/studio/screenshot/route.ts, src/app/api/studio/render/route.ts, src/app/api/studio/generate/route.ts, src/app/api/studio/body/route.ts, src/app/api/agents/gen/route.ts, src/app/api/agents/name/route.ts, src/features/studio/reference/open.ts
 */
import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const results = [];
const check = (name, ok, detail = "") => {
  results.push(ok === true);
  console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${ok === true || !detail ? "" : ` — ${String(detail).slice(0, 400)}`}`);
};
const J = JSON.stringify;
const json = (status, body, headers = {}) => new Response(J(body), { status, headers: { "content-type": "application/json", ...headers } });

const OWNER = "STANDIN_owner_key_long_enough_to_count";
const ENV = ["VERCEL", "POLIO_OWNER_KEY", "POLIO_GITHUB_OWNERS", "VERCEL_GIT_REPO_OWNER", "VERCEL_GIT_REPO_SLUG", "VERCEL_GIT_COMMIT_SHA", "VERCEL_DEPLOY_HOOK", "GITHUB_TOKEN", "GITHUB_REPO", "GITHUB_REPOS", "GITHUB_BRANCH", "VERCEL_TEAM", "VERCEL_PROJECT", "VERCEL_TOKEN", "AUDIT_BRIEFS", "POLIO_ACCOUNT_DIR", "X_MEDIA_API"];
for (const k of ENV) delete process.env[k];
Object.assign(process.env, {
  GITHUB_API: "https://github.test", VERCEL_API: "https://vercel.test", BLOB_READ_WRITE_TOKEN: "STANDIN_blob",
  X_API_KEY: "STANDIN_a", X_API_SECRET: "STANDIN_b", X_ACCESS_TOKEN: "STANDIN_c", X_ACCESS_SECRET: "STANDIN_d",
});

/* The Blob store, stood in for: a Map, and a switch for each way it can go wrong. */
const scratch = mkdtempSync(join(tmpdir(), "osw2-guards-"));
const blob = (globalThis.__blob = { items: new Map(), failRead: null, failWrite: null });
writeFileSync(join(scratch, "blob.mjs"), `const b = globalThis.__blob;
export const get = async (p) => { if (b.failRead) throw b.failRead; const v = b.items.get(p); return v === undefined ? null : { statusCode: 200, stream: new Blob([v]).stream(), blob: { contentType: "application/json", etag: "e", size: v.length } }; };
export const put = async (p, v) => { if (b.failWrite) throw b.failWrite; b.items.set(p, Buffer.from(v).toString()); return { etag: "e" }; };
export const list = async () => ({ blobs: [], hasMore: false });
export const del = async () => {};`);
writeFileSync(join(scratch, "client.mjs"), `export const upload = async () => { throw new Error("not here"); };
export const handleUpload = async ({ body, onBeforeGenerateToken }) => { const o = await onBeforeGenerateToken(body.payload.pathname); return { type: body.type, clientToken: "STANDIN_pass", o }; };`);

const jiti = createJiti(import.meta.url, { fsCache: false, jsx: true, alias: { "@vercel/blob/client": join(scratch, "client.mjs"), "@vercel/blob": join(scratch, "blob.mjs"), "@site": join(ROOT, "site.config.ts"), "@": join(ROOT, "src") } });
/* By the same name the app imports them, so a store asked for here is the one the code under test sees. */
const load = (f) => jiti.import(`@/${f.replace(/\.ts$/, "")}`);
/* A time limit alone does not hold Node open. */
const awake = setInterval(() => {}, 1_000);

let calls = [];
let answer = () => json(500, {});
globalThis.fetch = async (url, init = {}) => {
  const u = new URL(String(url));
  const c = { host: u.host, path: u.pathname, q: u.searchParams, method: init.method ?? "GET", headers: new Headers(init.headers), body: init.body, signal: init.signal };
  calls.push(c);
  return answer(c);
};
const mem = new Map();
globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
/** A call that never answers, and ends only when its own clock says so. */
const hang = (c) => new Promise((_, no) => {
  const keep = setTimeout(() => no(new Error("no time limit was put on this call")), 5_000);
  c.signal?.addEventListener("abort", () => { clearTimeout(keep); no(c.signal.reason); });
});

try {
  /* ------------------------------------------------- 1. who may post */
  const { POST: send } = await load("app/api/tweets/send/route.ts");
  const post = (headers = {}, payload = { text: "hello" }) => {
    const form = new FormData();
    form.append("payload", typeof payload === "string" ? payload : J(payload));
    calls = [];
    return send(new Request("http://localhost:3000/api/tweets/send", { method: "POST", headers: { host: "localhost:3000", ...headers }, body: form })).then(async (r) => ({ status: r.status, a: await r.json(), x: calls.filter((c) => c.host === "api.x.com") }));
  };
  answer = () => json(201, { data: { id: "77", text: "hello" } });
  process.env.POLIO_OWNER_KEY = OWNER;
  let r = await post({ origin: "http://localhost:3000" });
  check("1 with an owner set up and no sign-in, nothing reaches X", r.status === 401 && r.a.ok === false && r.a.retryable === false && /sign in/i.test(r.a.message) && !calls.length, J(r));
  r = await post({ origin: "http://localhost:3000", authorization: "Bearer STANDIN_wrong_key_wrong_key_wrong" });
  check("1 …nor with a wrong key", r.status === 401 && !r.x.length, J(r));
  r = await post({ authorization: `Bearer ${OWNER}` });
  check("1 the owner gets through", r.a.ok === true && r.a.id === "77" && r.x.length === 1, J(r.a));
  delete process.env.POLIO_OWNER_KEY;
  process.env.VERCEL = "1";
  r = await post({ origin: "http://localhost:3000" });
  check("1 on Vercel with no account set up, nobody posts", r.a.ok === false && r.a.retryable === false && !calls.length, J(r));
  delete process.env.VERCEL;
  r = await post({ origin: "https://evil.example" });
  check("1 on a local run, another site's page is refused", r.status === 403 && r.a.retryable === false && !calls.length, J(r));
  r = await post();
  check("1 …and so is a request that names no page", r.status === 403 && !calls.length, J(r));
  r = await post({ origin: "http://localhost:3000" });
  check("1 …and this Builder's own page posts", r.a.ok === true && r.x.length === 1, J(r.a));

  const { useAccount } = await load("features/account/store.ts");
  const { sendDraft } = await load("features/tweets/send.ts");
  const { emptyDraft, restoreDraft, useTweets } = await load("features/tweets/store.ts");
  const realFetch = globalThis.fetch;
  const console_ = async (key, reply) => {
    useAccount.setState({ ready: true, key });
    let auth;
    globalThis.fetch = async (_u, init) => { auth = new Headers(init.headers).get("authorization"); return reply(); };
    const got = await sendDraft(emptyDraft({ posts: [{ text: "hi", media: [] }] }), { mode: "api", numbering: "none" });
    globalThis.fetch = realFetch;
    return { got, auth };
  };
  let c = await console_("STANDIN_mine", () => json(200, { ok: true, id: "1" }));
  check("1 the console sends the account's key", c.got.ok === true && c.auth === "Bearer STANDIN_mine", c.auth);
  c = await console_(null, () => json(200, { ok: true, id: "1" }));
  check("1 …and none when nobody is signed in", c.auth === null, c.auth);

  /* ------------------------------------------------- 3. never twice */
  c = await console_("k", () => new Response("<h1>Bad gateway</h1>", { status: 502 }));
  check("3 a 5xx with no detail is not tried again, and says to check X", c.got.ok === false && c.got.retryable === false && /check X/.test(c.got.error), J(c.got));
  c = await console_("k", () => json(200, { ok: false, message: "slow down", retryable: true }));
  check("3 what the server says is safe to retry still is", c.got.retryable === true, J(c.got));
  const back = restoreDraft({ id: "a", status: "sending", scheduledAt: 5, nextAttemptAt: 9 });
  check("3 a draft caught mid-send comes back failed, not queued", back.status === "failed" && back.lastError === "It may have posted: check X first." && back.nextAttemptAt === null, J(back));
  check("3 a draft that was waiting still waits", restoreDraft({ id: "b", status: "scheduled" }).status === "scheduled");
  mem.set("builder.tweets", J({ state: { drafts: [{ id: "a", status: "sending" }] }, version: 0 }));
  await useTweets.persist.rehydrate();
  check("3 …through the store's own reload", useTweets.getState().drafts[0]?.status === "failed", J(useTweets.getState().drafts));

  const { createPost, uploadMedia } = await load("app/api/tweets/x.ts");
  const keys = { apiKey: "a", apiSecret: "b", accessToken: "c", accessSecret: "d" };
  const failOf = async (reply, until = Date.now() + 10_000) => { answer = reply; try { await createPost(keys, { text: "x" }, until); return null; } catch (e) { return e; } };
  let e = await failOf(hang, Date.now() + 80);
  check("3 X not answering a post ends by the clock and is not retryable", e?.retryable === false && /check X/.test(e.message), e?.message);
  e = await failOf((q) => new Response(new ReadableStream({ start(s) { q.signal.addEventListener("abort", () => s.error(q.signal.reason)); } }), { status: 200 }), Date.now() + 80);
  check("3 …nor one that answers and then stalls", e?.retryable === false && /check X/.test(e.message), e?.message);
  for (const [status, again] of [[429, true], [503, true], [500, false], [502, false], [403, false]]) {
    e = await failOf(() => json(status, { detail: "no" }));
    check(`3 X saying ${status} to a post is ${again ? "" : "not "}tried again`, e?.status === status && e.retryable === again, `${e?.status} ${e?.retryable}`);
  }
  e = await failOf(() => json(200, {}));
  check("3 a post taken with no id back is not tried again", e?.retryable === false, e?.message);
  e = await failOf(() => { throw Object.assign(new TypeError("fetch failed"), { cause: { code: "ECONNRESET" } }); });
  check("3 a dropped connection is not tried again", e?.retryable === false, e?.message);
  e = await failOf(() => { throw Object.assign(new TypeError("fetch failed"), { cause: { code: "ENOTFOUND" } }); });
  check("3 X never reached is safe to try again", e?.retryable === true, e?.message);
  answer = hang;
  e = await uploadMedia(keys, new Blob(["x"]), { type: "image/png", kind: "image", until: Date.now() + 80 }).catch((x) => x);
  check("3 an upload that hangs ends too; nothing was posted, so it may be tried again", e?.status === 504 && e.retryable === true, e?.message);

  /* ------------------------------------------------- 2. publish */
  const { POST: publish } = await load("app/api/studio/publish/route.ts");
  const sha = (n) => String(n).repeat(40).slice(0, 40);
  const record = (files) => J({ files });
  /* The branch: an AGENTS.md of the owner's, and app.js changed by a code chat since Build wrote it. */
  const { createHash } = await import("node:crypto");
  const gitSha = (t) => createHash("sha1").update(`blob ${Buffer.byteLength(t)}\0`).update(t).digest("hex");
  const APP = "built again\n";
  const git = (over = {}) => (q) => {
    const p = q.path.replace("/repos/him/site", "");
    for (const [k, f] of Object.entries(over)) if (`${q.method} ${p}`.startsWith(k)) return f(q);
    if (p.startsWith("/contents/site/capture")) return json(404, { message: "Not Found" });
    if (q.method === "GET" && p.startsWith("/git/ref/heads/")) return json(200, { object: { sha: sha(1) } });
    if (q.method === "GET" && p.startsWith("/git/commits/")) return json(200, { tree: { sha: sha(2) } });
    if (q.method === "GET" && p.startsWith("/git/trees/")) return json(200, { tree: [{ path: "site/build.json", type: "blob", sha: sha(3) }, { path: "app.js", type: "blob", sha: sha(4) }] });
    if (q.method === "GET" && p === `/git/blobs/${sha(3)}`) return json(200, { encoding: "utf-8", content: record({ "app.js": sha(5) }) });
    if (q.method === "GET" && p.startsWith("/contents/AGENTS.md")) return json(200, { encoding: "base64", content: Buffer.from("# Mine\n").toString("base64") });
    if (q.method === "POST" && p === "/git/blobs") { const b = JSON.parse(q.body); return json(201, { sha: gitSha(b.content) }); }
    if (q.method === "GET" && !p) return json(200, { default_branch: "main" });
    if (q.method === "POST" && p === "/git/trees") return json(201, { sha: sha(6) });
    if (q.method === "POST" && p === "/git/commits") return json(201, { sha: sha(7), html_url: "https://github.test/c" });
    return json(200, {});
  };
  const { agentsFile } = await load("features/studio/shelf/library/contract.ts");
  const files = [{ path: "AGENTS.md", content: agentsFile() }, { path: "site/build.json", content: record({ "app.js": gitSha(APP) }) }, { path: "app.js", content: APP }];
  const push = async (over, body = {}) => {
    calls = [];
    answer = git(over);
    const res = await publish(new Request("http://localhost:3000/api/studio/publish", { method: "POST", headers: { "content-type": "application/json", "x-github-token": "STANDIN_github" }, body: J({ repo: "him/site", branch: "main", files, ...body }) }));
    return { a: await res.json(), commits: calls.filter((q) => q.method === "POST" && q.path.endsWith("/git/commits")).length, tree: calls.filter((q) => q.method === "POST" && q.path.endsWith("/git/trees")).map((q) => JSON.parse(q.body).tree)[0], blobs: calls.filter((q) => q.method === "POST" && q.path.endsWith("/git/blobs")).map((q) => JSON.parse(q.body).content) };
  };
  /* The route leaves a second between files; not here. */
  const realSet = globalThis.setTimeout;
  globalThis.setTimeout = (f, ms, ...rest) => realSet(f, Math.min(ms, 1), ...rest);
  let p = await push({});
  check("2 a good publish goes up, merged into the owner's AGENTS.md, a code chat's file left alone", p.a.ok === true && p.commits === 1 && p.blobs.some((b) => b.startsWith("# Mine")) && J(p.a.kept) === J(["app.js"]) && !p.tree.some((t) => t.path === "app.js"), J(p.a));
  const reads = { "AGENTS.md": "GET /contents/AGENTS.md", "the branch's file list": "GET /git/trees/", "the record of Build's files": `GET /git/blobs/${sha(3)}` };
  for (const [what, key] of Object.entries(reads)) {
    for (const status of [403, 500]) {
      p = await push({ [key]: () => json(status, { message: "no" }) });
      check(`2 a ${status} reading ${what} stops the publish before the commit`, p.a.ok === false && p.commits === 0 && !!p.a.message, J(p));
    }
    p = await push({ [key]: () => { throw new TypeError("fetch failed"); } });
    check(`2 …and so does GitHub dropping the line`, p.a.ok === false && p.commits === 0, J(p));
    p = await push({ [key]: () => json(404, { message: "Not Found" }) });
    check(`2 …while a 404 still publishes`, p.a.ok === true && p.commits === 1, J(p));
    p = await push({ [key]: () => json(403, { message: "API rate limit exceeded" }, { "retry-after": "900" }) });
    check(`2 …and a long rate limit is handed back to carry on from`, p.a.ok === false && p.a.reason === "resume" && p.a.wait === 900 && p.commits === 0 && p.a.pending.includes("site/build.json"), J(p));
  }
  p = await push({ "GET /contents/AGENTS.md": () => json(200, { encoding: "none", content: "", sha: sha(8) }), [`GET /git/blobs/${sha(8)}`]: () => json(200, { encoding: "utf-8", content: "# Mine, and long\n" }) });
  check("2 an AGENTS.md too big for GitHub's first answer is still merged into", p.a.ok === true && p.blobs.some((b) => b.startsWith("# Mine, and long")), J(p.a));
  p = await push({ "POST /git/trees": () => json(403, { message: "secondary rate limit" }, { "retry-after": "900" }) });
  check("2 a limit at the commit asks for the record again, so the next call still leaves the code chat's file", p.a.reason === "resume" && p.a.pending.includes("site/build.json"), J(p.a));
  p = await push({}, { files: files.filter((f) => p.a.pending.includes(f.path)), staged: p.a.staged });
  check("2 …and it does", p.a.ok === true && J(p.a.kept) === J(["app.js"]), J(p.a));
  let seeded = false;
  p = await push({ "GET /git/ref/heads/": () => (seeded ? json(200, { object: { sha: sha(1) } }) : json(409, { message: "Git Repository is empty." })), "PUT /contents/": () => { seeded = true; return json(201, {}); } });
  check("2 an empty repository still publishes", p.a.ok === true && p.commits === 1, J(p.a));

  globalThis.setTimeout = realSet;

  /* ------------------------------------------------- 4. updates */
  Object.assign(process.env, { VERCEL_GIT_REPO_OWNER: "him", VERCEL_GIT_REPO_SLUG: "builder", VERCEL_GIT_COMMIT_SHA: "abc1234" });
  const { GET: updates } = await load("app/api/updates/route.ts");
  const commit = (id, says) => ({ sha: id, parents: [{}], commit: { message: says, committer: { date: "2026-12-26T00:00:00Z" } } });
  answer = (q) => json(200, [commit("a".repeat(40), `Panel opens faster for ${q.headers.get("authorization") ?? "anyone"}`)]);
  const ask = async (token) => { const res = await updates(new Request("http://localhost:3000/api/updates", { headers: token ? { "x-github-token": token } : {} })); return { text: await res.text(), cache: res.headers.get("cache-control") }; };
  calls = [];
  const one = await ask("STANDIN_token_one"), two = await ask("STANDIN_token_two"), none = await ask(null);
  check("4 two keys and no key get three separate answers", calls.length === 3 && new Set([one.text, two.text, none.text]).size === 3 && /token_one/.test(one.text) && !/STANDIN/.test(none.text), J([calls.length, none.text]));
  await ask("STANDIN_token_one");
  check("4 the same key again is answered from memory", calls.length === 3, calls.length);
  check("4 an answer read with a key is never public; one without may be", /private/.test(one.cache) && !/public/.test(one.cache) && /public/.test(none.cache), J([one.cache, none.cache]));
  process.env.GITHUB_TOKEN = "STANDIN_server_token";
  const srv = await ask(null);
  check("4 nor one read with the server's key", !/public/.test(srv.cache), srv.cache);
  delete process.env.GITHUB_TOKEN;
  const realNow = Date.now;
  calls = [];
  answer = (q) => (q.q.get("page") === "1" ? json(200, Array.from({ length: 100 }, (_, i) => commit(String(i).padStart(40, "0"), `Change ${i}`))) : json(500, {}));
  await ask("STANDIN_token_part");
  Date.now = () => realNow() + 11 * 60_000;
  const before = calls.length;
  await ask("STANDIN_token_part");
  Date.now = realNow;
  check("4 a list that came back in part is asked for again, not kept for good", calls.length > before, `${before} ${calls.length}`);
  for (const k of ["VERCEL_GIT_REPO_OWNER", "VERCEL_GIT_REPO_SLUG", "VERCEL_GIT_COMMIT_SHA"]) delete process.env[k];

  /* ------------------------------------------------- 5. the audit's door */
  const briefs = join(scratch, "briefs");
  process.env.AUDIT_BRIEFS = briefs;
  const { POST: audit } = await load("app/api/studio/audit/route.ts");
  const brief = (headers) => audit(new Request("http://localhost:3000/api/studio/audit", { method: "POST", headers: { host: "localhost:3000", ...headers }, body: J({ action: "piece", name: "audit-piece-x.md", text: "words" }) }));
  const wrote = () => existsSync(briefs) && readdirSync(briefs).length > 0;
  let a = await brief({ "content-type": "text/plain", origin: "https://evil.example" });
  check("5 another site's plain post writes nothing (415)", a.status === 415 && !wrote(), a.status);
  a = await brief({ "content-type": "application/json", origin: "https://evil.example" });
  check("5 …nor its JSON (403)", a.status === 403 && !wrote(), a.status);
  a = await brief({ "content-type": "application/json", origin: "http://localhost:3000" });
  check("5 the Builder's own page writes its brief", a.status === 200 && wrote(), a.status);

  /* ------------------------------------------------- 6. bodies */
  const { readObject, asObject } = await load("app/api/readObject.ts");
  const BAD = { null: "null", "a list": "[]", "plain words": '"x"', "broken JSON": "{oops" };
  const mk = (body) => new Request("http://localhost:3000/api/x", { method: "POST", headers: { host: "localhost:3000", "content-type": "application/json", "x-anthropic-key": "STANDIN_claude", "x-replicate-key": "STANDIN_replicate", "x-vercel-token": "STANDIN_vercel", "x-github-token": "STANDIN_github" }, body });
  check("6 readObject takes an object and nothing else", J(await readObject(mk('{"a":1}'))) === '{"a":1}' && (await Promise.all(Object.values(BAD).map((b) => readObject(mk(b))))).every((v) => v === null) && asObject(3) === null);
  answer = () => json(500, {});
  for (const route of ["studio/deploy", "studio/publish", "studio/better", "studio/draft", "studio/element", "studio/screenshot", "studio/render", "studio/kit-map", "studio/audit", "studio/generate", "studio/body", "agents/gen", "agents/name"]) {
    const { POST } = await load(`app/api/${route}/route.ts`);
    const said = [];
    calls = [];
    for (const [what, body] of Object.entries(BAD)) {
      try {
        const res = await POST(mk(body));
        const b = await res.json();
        /* A server with no browser to drive says that first. */
        said.push(b.ok === false && (res.status === 400 || b.reason === "no-playwright") ? "" : `${what}: ${res.status} ${J(b)}`);
      } catch (err) { said.push(`${what}: threw ${err.message}`); }
    }
    check(`6 ${route} answers 400 to each`, said.every((s) => !s) && !calls.length, said.filter(Boolean).join("; "));
  }
  const bad = [];
  for (const [what, body] of Object.entries(BAD)) { const t = await post({ origin: "http://localhost:3000" }, body).catch((err) => ({ status: err.message })); if (t.status !== 400 || calls.length) bad.push(`${what}: ${t.status}`); }
  check("6 tweets/send answers 400 to each, in its payload", !bad.length, bad.join("; "));

  /* ------------------------------------------------- 7. go live */
  const { POST: deploy, GET: watch } = await load("app/api/studio/deploy/route.ts");
  const live = async (body, reply) => { answer = reply; const res = await deploy(new Request("http://localhost:3000/api/studio/deploy", { method: "POST", headers: { "content-type": "application/json", "x-vercel-token": "STANDIN_vercel", "x-github-token": "STANDIN_github" }, body: J(body) })); return { status: res.status, a: await res.json() }; };
  const drop = () => { throw new TypeError("fetch failed"); };
  const vercel = (over) => (q) => {
    for (const [k, f] of Object.entries(over)) if (`${q.method} ${q.path}`.startsWith(k)) return f(q);
    if (q.host === "github.test") return json(404, {});
    if (q.path === "/v9/projects") return json(200, { projects: over.projects ?? [] });
    if (q.path === "/v11/projects") return json(200, { id: "prj_1", name: "shop", ssoProtection: null, link: {} });
    return json(200, {});
  };
  let g = await live({ repo: "him/shop", name: "shop" }, vercel({ "POST /v13/deployments": drop }));
  check("7 Vercel dropping out as the build starts is ok:false with the project it made", g.status === 200 && g.a.ok === false && g.a.reason === "network" && g.a.project === "shop" && g.a.created === "shop" && /shop was made/.test(g.a.message), J(g));
  g = await live({ repo: "him/shop", name: "shop" }, vercel({ "POST /v13/deployments": () => json(500, { error: { message: "oh no" } }) }));
  check("7 …and so is a refusal", g.a.ok === false && g.a.created === "shop" && g.a.message === "oh no", J(g));
  const found = [{ id: "prj_2", name: "shop", ssoProtection: null, link: { type: "github", org: "him", repo: "shop", productionBranch: "main" } }];
  g = await live({ repo: "him/shop", sha: "c0ffee1" }, vercel({ projects: found, "GET /v6/deployments": drop }));
  check("7 losing Vercel while following a push names the project, and claims nothing was made", g.status === 200 && g.a.ok === false && g.a.project === "shop" && !("created" in g.a), J(g));
  answer = drop;
  const w = await watch(new Request("http://localhost:3000/api/studio/deploy?id=dpl_1", { headers: { "x-vercel-token": "STANDIN_vercel" } }));
  check("7 the watcher's question stays a 5xx, with words", w.status >= 500 && (await w.json()).ok === false, w.status);
  const realTimeout = AbortSignal.timeout;
  const asked = [];
  AbortSignal.timeout = (ms) => { asked.push(ms); return realTimeout.call(AbortSignal, 50); };
  g = await live({ repo: "him/shop", name: "shop" }, vercel({ "POST /v13/deployments": hang }));
  AbortSignal.timeout = realTimeout;
  check("7 a Vercel that hangs is given up on inside the route's minute", g.a.ok === false && g.a.created === "shop" && /no answer in time/.test(g.a.message) && asked.length > 0 && asked.every((ms) => ms < 60_000), J(g));

  /* ------------------------------------------------- 8. big saves */
  process.env.POLIO_OWNER_KEY = OWNER;
  const { POST: upload } = await load("app/api/account/upload/route.ts");
  const big = async (pathname, key = OWNER) => { const res = await upload(new Request("http://localhost:3000/api/account/upload", { method: "POST", headers: { "content-type": "application/json", ...(key ? { authorization: `Bearer ${key}` } : {}) }, body: J({ type: "blob.generate-client-token", payload: { pathname } }) })); return { status: res.status, a: await res.json() }; };
  const SITE = "data/sites/s1.json";
  const copies = () => [...blob.items].filter(([k]) => k.startsWith("history/sites/s1/"));
  let u = await big(SITE);
  check("8 a site's first big save is let through, with nothing to put by", !!u.a.clientToken && copies().length === 0, J(u));
  blob.items.set(SITE, "the old one");
  u = await big(SITE);
  check("8 a later one puts the old copy by first", !!u.a.clientToken && copies().length === 1 && copies()[0][1] === "the old one", J(u));
  blob.failWrite = new Error("store down");
  u = await big(SITE);
  check("8 when the copy cannot be written, no pass is given", !u.a.clientToken && u.status >= 500 && u.a.ok === false, J(u));
  blob.failWrite = null;
  blob.failRead = new Error("fetch failed");
  u = await big(SITE);
  check("8 …nor when the old one cannot be read", !u.a.clientToken && u.status >= 500, J(u));
  u = await big("data/pictures/p1");
  check("8 a picture is written once and needs no copy", !!u.a.clientToken, J(u));
  blob.failRead = null;
  const had = copies().length;
  check("8 with no key, nothing is read or copied", (await big(SITE, null)).status === 401 && copies().length === had);
  delete process.env.POLIO_OWNER_KEY;

  /* ------------------------------------------------- 9. redirects */
  const { absoluteCss, guardedRoutes, readReference, MAX_HOPS } = await load("features/studio/reference/open.ts");
  const FRAME = {};
  /* The web, as the server sees it: an address and what it answers. */
  const web = (pages) => {
    const asked = [];
    const route = (url, o = {}) => {
      const did = {};
      return { did, request: () => ({ url: () => url, method: () => o.method ?? "GET", headers: () => o.headers ?? {}, isNavigationRequest: () => !!o.nav, resourceType: () => o.type ?? "document", frame: () => o.frame ?? FRAME }),
        fetch: async (q) => { asked.push(q); if (q.maxRedirects !== 0) throw new Error("redirects were left to run"); const [status, location, text = ""] = pages[q.url] ?? [200]; return { status: () => status, headers: () => (location ? { location } : {}), text: async () => text }; },
        fulfill: async (f) => { did.fulfilled = f; }, continue: async () => { did.continued = true; }, abort: async (code) => { did.aborted = true; did.code = code; } };
    };
    return { asked, route };
  };
  const checkUrl = async (x) => !/10\.0\.0\.1|localhost/.test(x);
  const guards = () => guardedRoutes({ check: checkUrl, mainFrame: FRAME, until: Date.now() + 5_000 });
  let net = web({ "https://a.test/": [302, "http://10.0.0.1/admin"] });
  let rt = net.route("https://a.test/");
  await guards().handler(rt);
  check("9 a redirect into the network is never asked for", rt.did.aborted === true && net.asked.length === 1, J(net.asked));
  net = web({ "https://a.test/1": [301, "/2"], "https://a.test/2": [302, "https://b.test/pic"] });
  rt = net.route("https://a.test/1", { headers: { authorization: "STANDIN", accept: "*/*" } });
  await guards().handler(rt);
  check("9 a picture that moves is followed, each hop by hand", rt.did.fulfilled?.response?.status() === 200 && net.asked.map((q) => q.url).join() === "https://a.test/1,https://a.test/2,https://b.test/pic", J(net.asked));
  check("9 …and a sign-in header stays with the site it was for", net.asked[1].headers.authorization === "STANDIN" && !("authorization" in net.asked[2].headers) && net.asked[2].headers.accept === "*/*");
  net = web(Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`https://a.test/${i}`, [302, `/${i + 1}`]])));
  rt = net.route("https://a.test/0");
  await guards().handler(rt);
  check(`9 it stops after ${MAX_HOPS}`, MAX_HOPS === 5 && rt.did.aborted === true && net.asked.length === MAX_HOPS + 1, net.asked.length);
  net = web({ "https://a.test/form": [302, "/done"] });
  await guards().handler(net.route("https://a.test/form", { method: "POST", headers: { "content-type": "x" } }));
  check("9 a form's answer is read, not sent on", net.asked[1].method === "GET" && net.asked[1].postData?.length === 0 && !("content-type" in net.asked[1].headers), J(net.asked[1]));
  net = web({ "https://a.test/f": [302, 'https://b.test/?a="&b=1'] });
  rt = net.route("https://a.test/f", { nav: true, frame: {} });
  await guards().handler(rt);
  check("9 a frame that moves is sent to its new address", /url=https:\/\/b\.test\/\?a=%22&amp;b=1"/.test(rt.did.fulfilled?.body ?? ""), J(rt.did));

  /* The whole read, with a browser stood in for. */
  const read = async (pages) => {
    const n = web(pages);
    let handler, at = "about:blank";
    const opened = [];
    const codes = [];
    /* As Chromium does: an abort with no code loads its own error page, which breaks into the next navigation. */
    let errorPage = false;
    const page = {
      mainFrame: () => FRAME, url: () => at, waitForLoadState: async () => {}, waitForTimeout: async () => {}, screenshot: async () => Buffer.from("x"),
      goto: async (url) => { opened.push(url); if (errorPage) { errorPage = false; throw new Error(`Navigation to "${url}" is interrupted by another navigation to "chrome-error://chromewebdata/"`); } const q = n.route(url, { nav: true }); await handler(q); if (q.did.aborted) { codes.push(q.did.code ?? null); errorPage = !q.did.code; throw new Error("net::ERR_FAILED"); } at = url; return { status: () => q.did.fulfilled.response.status() }; },
      evaluate: async () => { throw new Error("READ THE PAGE"); },
    };
    const res = await readReference("https://a.test/", { launch: async () => ({ close: async () => {}, newContext: async () => ({ newPage: async () => page, route: async (_p, h) => { handler = h; } }) }), gate: async (url) => ({ ok: true, url, host: new URL(url).host }), check: checkUrl, until: Date.now() + 5_000 });
    return { res, opened, codes, asked: n.asked.map((q) => q.url) };
  };
  let m = await read({ "https://a.test/": [302, "https://b.test/home"] });
  check("9 a page that moved is opened at its new address and read", J(m.opened) === J(["https://a.test/", "https://b.test/home"]) && /READ THE PAGE/.test(m.res.message), J(m));
  check("9 …the first try cancelled quietly, with no error page to break into the second", J(m.codes) === J(["aborted"]), J(m.codes));
  m = await read({ "https://a.test/": [302, "https://localhost/"] });
  check("9 one that leads inside the network is refused as private, unasked", m.res.reason === "private" && !m.asked.some((x) => /localhost/.test(x)), J(m));
  check("9 …and that one is a plain failure", J(m.codes) === "[null]", J(m.codes));

  /* A stylesheet that moved, and what it points at. */
  const from = "https://cdn.test/v2/css/site.css";
  for (const [what, css, want] of [
    ["a relative picture", "a{background:url(pic.png)}", 'a{background:url("https://cdn.test/v2/css/pic.png")}'],
    ["one a folder up", "a{src:url( ../f/x.woff2 ) format('woff2')}", `a{src:url("https://cdn.test/v2/f/x.woff2") format('woff2')}`],
    ["quoted ones", `a{b:url("a b.png"),url('c(1).png')}`, 'a{b:url("https://cdn.test/v2/css/a%20b.png"),url("https://cdn.test/v2/css/c(1).png")}'],
    ["one from the root", "a{b:url(/i.png)}", 'a{b:url("https://cdn.test/i.png")}'],
    ["an escaped one", "a{b:url(c\\(1\\).png)}", 'a{b:url("https://cdn.test/v2/css/c(1).png")}'],
    ["a quoted @import", `@import 'more.css' screen;@import "../x.css";`, '@import "https://cdn.test/v2/css/more.css" screen;@import "https://cdn.test/v2/x.css";'],
    ["an @import url()", "@import url(more.css);", '@import url("https://cdn.test/v2/css/more.css");'],
    ["data:", "a{b:url(data:image/png;base64,AA==)}"],
    ["quoted data: with brackets in it", `a{b:url("data:image/svg+xml,<svg fill='url(#g)'/>")}`],
    ["an #id", "a{filter:url(#glow)}"],
    ["a full address", `a{b:url(https://x.test/p.png)}@import "https://x.test/y.css";`],
    ["what is no address", "a{b:url(//[bad)}"],
    ["words and comments", `/* it's url(pic.png) */a{content:"url(pic.png)"}`],
  ]) {
    const got = absoluteCss(css, from);
    check(`9 in a stylesheet that moved, ${what} ${want ? "gets its full address" : "stays as it is"}`, got === (want ?? css), got);
  }
  const CSS = "a{b:url(pic.png)}";
  net = web({ "https://a.test/s.css": [302, from], [from]: [200, null, CSS] });
  rt = net.route("https://a.test/s.css", { type: "stylesheet" });
  await guards().handler(rt);
  check("9 …and that is what the page is given", rt.did.fulfilled?.body === absoluteCss(CSS, from) && rt.did.fulfilled.response.status() === 200, J(rt.did));
  rt = net.route(from, { type: "stylesheet" });
  await guards().handler(rt);
  check("9 one that did not move is handed on untouched", !!rt.did.fulfilled?.response && !("body" in rt.did.fulfilled), J(rt.did));
} finally {
  clearInterval(awake);
  rmSync(scratch, { recursive: true, force: true });
}

const failed = results.filter((x) => !x).length;
console.log(`\n${failed ? `${failed} FAILED` : "all good"} — ${results.length - failed}/${results.length}`);
process.exit(failed ? 1 : 0);
