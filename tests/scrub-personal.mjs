/**
 * 🛡 SCRUB (J, 5 Dec 2026): nothing personal in the Helper's source or in what it sends, and its doors stay shut.
 * This machine's own details are read at run time, so none are written here.
 *
 *   node tests/scrub-personal.mjs            (SCRUB_SAVE=<folder> keeps every answer)
 * Covers: helper/**
 */
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { homedir, hostname, networkInterfaces, tmpdir, userInfo } from "node:os";
import { basename, dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const results = [];
const check = (name, ok, detail = "") => { results.push(!!ok); console.log(`${ok ? "  ok  " : " FAIL "} ${name}${!ok && detail ? ` — ${detail}` : ""}`); };

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const word = (s) => new RegExp(`(?<![A-Za-z0-9])${esc(s)}(?![A-Za-z0-9])`, "i");
const user = userInfo().username, host = hostname(), home = homedir();
const nets = Object.values(networkInterfaces()).flat().filter((n) => n && !n.internal);
const PATTERNS = {
  // An account named by an ordinary word ("admin rights") says nothing; paths are caught below either way.
  "user name": [user, basename(home)].filter((n) => !/^(admin|administrator|user|owner|root|runner|guest)$/i.test(n)).map(word),
  "machine name": [word(host)],
  "home folder path": [/(?:\b[A-Za-z]:|\/(?:mnt\/)?[a-z](?=\/))(?:\\{1,4}|\/)Users(?:\\{1,4}|\/)(?!You\b|Public\b|J\b|\$|%|<|\{|\.\.\.|…)[A-Za-z0-9_]/i],
  "network address": nets.map((n) => word(n.address)),
  "hardware address": [/\b(?:[0-9a-f]{2}[:-]){5}[0-9a-f]{2}\b/i, ...nets.filter((n) => !/^(00:){5}00$/.test(n.mac)).map((n) => word(n.mac))],
  "email": [/[A-Za-z0-9._%+-]+@(?!(?:2x|3x)\.)(?!anthropic\.com)(?!example\.)[A-Za-z0-9-]+\.(?:com|co\.uk|net|org)\b/i],
  "key or token": [/\b(?:sk-[A-Za-z0-9_-]{20,}|ghp_[A-Za-z0-9]{30,}|github_pat_\w{30,}|AKIA[0-9A-Z]{16})/],
};
const found = (text) => Object.entries(PATTERNS).filter(([, ps]) => ps.some((p) => p.test(text))).map(([k]) => k);

/* ---- 1. the source ---- */
const files = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.name === "node_modules" ? [] : e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)]));
const helper = join(HERE, "..", "helper");
const inSource = files(helper).filter((f) => !/\.(png|ico|jpg|zip)$/i.test(f))
  .flatMap((f) => found(readFileSync(f, "utf8").replace(/sk-ant-api03-Ab\w+/g, "")).map((k) => `${relative(helper, f)}: ${k}`));
check("source: nothing personal in helper/", inSource.length === 0, inSource.join("; "));

/* ---- 2. what it sends ---- */
const box = mkdtempSync(join(tmpdir(), "scrub-"));
const pleo = join(box, "project"), handovers = join(pleo, "handovers"), models = join(box, "models"), outside = join(box, "outside"), state = join(box, "state");
for (const d of [join(handovers, "open", "packs"), join(pleo, "agents", "running"), models, outside, state]) mkdirSync(d, { recursive: true });
const mac = "0a:1b:2c:3d:4e:5f";
const planted = `${basename(home)} on ${host} at ${join(home, "Downloads", "x")} in ${join(pleo, "work-a")} ${mac} someone@planted-mail.com`;
const at = new Date().toISOString();
writeFileSync(join(handovers, "lanes.json"), JSON.stringify({ updated: at, decisions: 0, coordinators: [{ id: "all", name: "Coordinators", chats: [
  { id: "local_a", name: "A", code: "A", kind: "lane", state: "work", sentAt: at, lastSeen: at, note: planted, folder: join(pleo, "work-a") }] }] }));
writeFileSync(join(handovers, "usage.json"), JSON.stringify({ at, note: planted }));
writeFileSync(join(pleo, "agents", "running", "1.json"), JSON.stringify({ pid: 1, session: "local_a", purpose: planted }));
writeFileSync(join(pleo, "agents", "model-folders.json"), JSON.stringify({ projects: [{ id: "m", name: "Models", root: models }], folders: [{ id: "m", name: "Models", root: models }] }));
writeFileSync(join(models, "a.glb"), "glTF");
writeFileSync(join(outside, "secret.glb"), "glTF-secret");
writeFileSync(join(outside, "secret.png"), "secret");
try { symlinkSync(outside, join(models, "link"), "junction"); symlinkSync(outside, join(handovers, "open", "link"), "junction"); } catch { console.log("  (no junctions on this machine)"); }
process.env.POLIO_PACK_NO_OPEN = "1";
process.env.POLIO_PACK_HOME = box;
process.env.POLIO_CLAUDE_PROJECTS = join(box, "claude-projects");

const S = await import("../helper/server/server.ts");
const { Pairing } = await import("../helper/server/pairing.ts");
let code = "";
const pairing = new Pairing({ file: join(state, "pairing.json"), show: (c) => { code = c; } });
const runner = { subscribe: () => () => {}, snapshot: () => [{ kind: "note", text: planted }], submit: async () => { throw new Error(`ENOENT: no such file, open '${join(home, "secret", "x.json")}'`); }, control: async () => ({ ok: false, error: planted }) };
const BUILDER = "https://polio-two.vercel.app";
const h = await S.startHelperServer({
  runner, pairing, port: 0, lanes: { file: join(handovers, "lanes.json"), beats: join(pleo, "agents", "lanes") }, modelCache: join(box, "cache"), blender: null,
  caps: { get: () => ({ tokensPerDay: 1, tokensPerRequest: 1, today: 0 }), set: () => {} },
  pc: { read: async () => ({ note: planted }), stop: async () => ({ ok: false, says: planted }), stopIdle: async () => ({ ok: false }) },
  installed: { version: "1", commit: "abc" },
});
const SELF = `http://127.0.0.1:${h.port}`;
const call = (method, path, { who = "builder", origin, token, body, headers = {} } = {}) => new Promise((ok) => {
  const o = origin ?? (who === "builder" ? BUILDER : who === "dock" ? SELF : undefined);
  const req = request({ host: "127.0.0.1", port: h.port, method, path, headers: { ...(o ? { origin: o } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}), ...(body !== undefined ? { "content-type": "application/json" } : {}), ...headers } }, (res) => {
    let text = "";
    const done = () => ok({ status: res.statusCode, headers: res.headers, text });
    res.on("data", (c) => { text += c; });
    res.on("end", done);
    res.on("error", done);
    if (path === "/stream" || path.startsWith("/drive/next")) setTimeout(() => { done(); req.destroy(); }, 300);
  });
  req.on("error", (e) => ok({ status: 0, headers: {}, text: String(e.code) }));
  req.setTimeout(5000, () => { ok({ status: 0, headers: {}, text: "timeout" }); req.destroy(); });
  req.end(body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body));
});

await call("POST", "/pair/start", { who: "dock" });
const token = JSON.parse((await call("POST", "/pair", { who: "dock", body: { code } })).text).token;
check("pairing works", !!token);

const GETS = ["/health", "/lanes", "/lanes/marks", "/lanes/watch", "/lanes/live", "/lanes/renders", "/lanes/usage", "/lanes/kits", "/lanes/pc", "/lanes/chats", "/lanes/scenes", "/lanes/refs", "/lanes/tune?after=0", "/limits", "/bench", "/mobmaker/picks", "/feed/status", "/phone/link", "/repos", "/repos/download?project=x", "/projects/models", "/projects/model?project=m&path=a.glb", "/projects/blend?project=m&path=no.blend", "/projects/preview?project=m&path=a.glb", "/pack", "/ext", "/ext/bench", "/drive/state", "/drive/next", "/caps", "/api/pc/now", "/stream", "/dock/", "/lanes/file/open/nothing.png", "/lanes/download/handovers/open/nothing.zip", "/pack/download/nothing.zip", "/nothing"];
const POSTS = ["/lanes/answer", "/lanes/ask", "/lanes/archive", "/lanes/press", "/lanes/name", "/lanes/tune", "/lanes/scene", "/lanes/chats/stop", "/limits", "/mobmaker/start", "/mobmaker/answer", "/phone/switch", "/phone/code", "/repos/connect", "/repos/pull", "/repos/forget", "/projects/take?project=m&path=a.glb", "/pack/open", "/pack/lane", "/ext/say", "/drive", "/drive/stop", "/drive/reply", "/site", "/site/reply", "/request", "/control", "/caps", "/remove/plan", "/remove", "/api/pc/stop", "/api/pc/stop-idle"];
const answers = [];
for (const who of ["builder", "dock", "none"]) {
  for (const path of GETS) answers.push({ call: `GET ${path} (${who})`, ...(await call("GET", path, { who, token: who === "dock" ? token : undefined })) });
  for (const path of POSTS) for (const body of [{}, "{not json", { by: "j", project: "m", name: "M", source: join(home, "no-such-folder"), id: "x" }]) {
    answers.push({ call: `POST ${path} (${who})`, ...(await call("POST", path, { who, token: who === "dock" ? token : undefined, body })) });
  }
}
if (process.env.SCRUB_SAVE) { mkdirSync(process.env.SCRUB_SAVE, { recursive: true }); writeFileSync(join(process.env.SCRUB_SAVE, "answers.json"), JSON.stringify(answers, null, 1)); }
const leaks = new Map();
for (const a of answers) {
  const text = a.text + JSON.stringify(a.headers);
  const kinds = [...found(text), ...(text.includes("planted-mail") ? ["planted email"] : []), ...(text.includes(box.split(/[\\/]/).pop()) ? ["folder path"] : [])];
  if (kinds.length) leaks.set(a.call, kinds.join(", "));
}
check(`sent: ${answers.length} answers hold nothing personal`, leaks.size === 0, [...leaks].map(([c, k]) => `${c}: ${k}`).join("; "));
check("sent: the lanes feed still arrives", answers.some((a) => a.call === "GET /lanes (builder)" && a.status === 200 && a.text.includes("local_a")));

/* ---- 3. the doors ---- */
check("listens on 127.0.0.1 only", h.server.address().address === "127.0.0.1");
check("a wrong Host is refused", (await call("GET", "/health", { headers: { host: "evil.example" } })).status === 421);
for (const [method, path] of [["GET", "/health"], ["POST", "/lanes/press"], ["OPTIONS", "/lanes/press"], ["GET", "/lanes/file/open/a.png"], ["POST", "/pair/start"]]) {
  const r = await call(method, path, { origin: "https://evil.example" });
  check(`foreign origin refused: ${method} ${path}`, r.status === 403 && !r.headers["access-control-allow-origin"], String(r.status));
}
for (const path of ["/lanes/press", "/repos/connect", "/pair", "/pair/start", "/control", "/caps"]) {
  const r = await call("POST", path, { who: "none", body: {} });
  check(`no origin cannot write: ${path}`, r.status === 403, String(r.status));
}
check("the Builder page cannot start or finish a pairing", (await call("POST", "/pair/start")).status === 403 && (await call("POST", "/pair", { body: { code: "000000" } })).status === 403);
for (const path of ["/control", "/caps", "/request", "/remove"]) check(`the dock without the token is refused: ${path}`, (await call("POST", path, { who: "dock", body: {} })).status === 401);

const share = "\\\\127.0.0.1\\c$\\x.glb";
const WAYS = ["../outside/secret.glb", "..%2Foutside%2Fsecret.glb", "..\\outside\\secret.glb", join(outside, "secret.glb"), share, "//127.0.0.1/c$/x.glb", "link/secret.glb", "a".repeat(5000) + ".glb"];
for (const way of WAYS) {
  const r = await call("GET", `/projects/model?project=m&path=${way.includes("%") ? way : encodeURIComponent(way)}`);
  check(`file door: model ${way.slice(0, 34)}`, r.status === 404 && !r.text.includes("secret"), String(r.status));
}
for (const rel of ["..%2f..%2foutside%2fsecret.png", "%2e%2e/outside/secret.png", "open/link/secret.png", "C:%5Cx.png", "%5C%5C127.0.0.1%5Cc$%5Cx.png", "a".repeat(5000) + ".png"]) {
  const r = await call("GET", `/lanes/file/${rel}`);
  check(`file door: picture ${rel.slice(0, 34)}`, (r.status === 404 || r.status === 403) && !r.text.includes("secret"), String(r.status));
}
for (const source of ["\\\\192.0.2.1\\share\\x", "//192.0.2.1/share/x", "https://github.com/a/.."]) {
  const r = await call("POST", "/repos/connect", { body: { project: "m", name: "M", source } });
  check(`repo connect refuses ${source}`, r.status === 400, String(r.status));
}
await call("POST", "/lanes/press", { body: "x".repeat(40_000_000) });
await call("POST", "/control", { who: "dock", token, body: "null" });
check("still up after a huge body, bad JSON and a null body", (await call("GET", "/health")).status === 200);
check("the pairing file holds a hash, not the token", !readFileSync(join(state, "pairing.json"), "utf8").includes(token));

await h.close();
try { rmSync(box, { recursive: true, force: true }); } catch { /* a held file */ }
const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
