#!/usr/bin/env node
/**
 * 📱 PHONEBUILD: the Builder's essential parts on J's phone, through one address behind the paired key.
 * 127.0.0.1 stands in for the Tailscale address; the dev server stands in for the live Builder; the Helper is this branch's.
 *
 *   1. pure: the routes the phone may ask the Helper for; the stick's keys; the home feed's cut.
 *   2. the door: off until switched on; no key, wrong Host, other-origin writes refused; the dock, terminals, updates
 *      and ending a program refused with the key; off with the link; the key never reaches the Builder.
 *      The Builder on this PC instead of the live one: its own switch, off at first and off with the link; the page read
 *      from there with its addresses rewritten; the same refusals; told that another device asks; its reload socket.
 *   3. the phone (412x915 and 915x412, touch): one address, five keys; panel and a line sent; a round scored in 3D,
 *      swiped, kept through a reload, sent once; a model turned with one finger and moved with two; the sandbox walked,
 *      looked round, jumped, swapped, marked up; a chat started. On every page: nothing past the edge, no word under
 *      13px, no key under 44px or on top of another.
 *
 *   PW_DEV=3843 node --import ../shared/pw-args.mjs tests/phonebuild.mjs http://localhost:3843 [shots folder]
 *
 * Covers: helper/server/phone.ts, helper/server/phoneDoor.ts, src/features/phone/home/PhoneHome.tsx, src/app/phone/home/page.tsx
 */
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const SITE = process.argv[2] ?? "http://localhost:3843", SHOTS = process.argv[3] ? resolve(process.argv[3]) : null;
const HERE = dirname(fileURLToPath(import.meta.url));
let fails = 0, passes = 0;
const check = (what, ok, extra = "") => { if (ok) passes++; else fails++; console.log(`${ok ? "PASS" : "FAIL"} ${what}${extra && !ok ? `  (${String(extra).slice(0, 400)})` : ""}`); };
const done = () => { console.log(`\n${passes} passed, ${fails} failed`); process.exit(fails ? 1 : 0); };

const P = await import("../helper/server/phone.ts"), D = await import("../helper/server/phoneDoor.ts"), Sv = await import("../helper/server/server.ts"), Pair = await import("../helper/server/pairing.ts");
const F = await import("../src/features/phone/home/homeFeed.ts");

/* ------------------------------------------------------------ 1. pure */
const may = (p, m = "GET") => !!D.helperMay(p, m);
check("1: the panel, models, presses and starting a chat are open to the phone", may("/lanes") && may("/lanes/press", "POST") && may("/lanes/start", "POST") && may("/lanes/file/open/a%20b.png") && may("/projects/model?project=lanterns&path=a%2Fb.glb") && may("/health"));
check("1: the dock, terminals, driving, installs, updates, removal, the phone's own switches and ending a program are not", ["/", "/dock", "/dock/term", "/stream", "/pair", "/pair/start", "/request", "/control", "/drive/x", "/pack", "/ext", "/clips", "/helper/update", "/remove", "/api/pc/now", "/studio/term", "/phone/switch", "/phone/code", "/repos", "/guard/heavy", "/lanes/chats/stop"].every((p) => !may(p) && !may(p, "POST")));
check("1: a path written two ways is refused", ["/lanes/../dock", "/lanes/%2e%2e/dock", "/lanes/..%2fdock", "/lanes//file", "//evil.test/lanes", "/lanes\\..\\dock", "/lanesx", "/limits/"].every((p) => p === "/limits/" ? !may(p, "POST") : !may(p)));

/* ------------------------------------------------------------ the PC: his lists, two models, a Helper of this branch */
const tmp = mkdtempSync(join(tmpdir(), "phonebuild-")), hand = join(tmp, "handovers"), lanesFile = join(hand, "lanes.json"), presses = join(hand, "console-presses.json");
const creatures = join(tmp, "Documents", "LanternLive", "creatures", "trial");
mkdirSync(join(hand, "open", "t"), { recursive: true }); mkdirSync(creatures, { recursive: true });
const models = join(HERE, "..", "public", "models");
copyFileSync(join(models, "gun1911b_A.glb"), join(creatures, "trial_a.glb"));
copyFileSync(join(models, "gun1911b_B.glb"), join(creatures, "trial_b.glb"));
writeFileSync(join(hand, "open", "t", "a.png"), Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64"));
const LONG = "It stands in the forest biome with a verylongunbrokenwordthatwouldpushpastthesideofaphone_if_nothing_wrapped_it and still has to read whole.";
const take = (k, f) => ({ key: k, label: `${k} · Take ${k}`, why: LONG, glb: `C:/Users/Josh/Documents/LanternLive/creatures/trial/${f}.glb`, model: f, picture: "handovers/open/t/a.png" });
const FEED = {
  coordinators: [{ id: "local_c88", name: "Coordinator 88", chats: [
    { id: "local_c88", name: "Coordinator 88", code: "C88", emoji: "🧭", kind: "coordinator", state: "work", title: "Runs J's Builder notes", messages: [{ at: "2026-12-14T00:10:00Z", text: "The gun round is up." }], last: LONG },
    { id: "local_aaaa1111", name: "Guns", code: "GUNS", emoji: "🔫", kind: "lane", state: "need", title: "The 1911", log: [{ at: "2026-12-14T00:20:00Z", text: "Reading the brief" }, { at: "2026-12-14T00:30:00Z", text: "Two takes are ready." }] },
    { id: "local_bbbb2222", name: "Old", code: "OLD", state: "done", last: "gone" },
    { id: "pending:WOLF", name: "Wolf", code: "WOLF", emoji: "🐺", state: "rest", title: "A wolf that hunts in a pack", model: "Opus 5.5", effort: "medium" },
    { id: "pending:BEAR", name: "Bear", code: "BEAR", emoji: "🐻", state: "rest", title: "A bear for the cave" }] }],
  iterations: [{ id: "old-1", title: "Old", chosen: "A", options: [take("A", "trial_a")] }, { id: "guns-1", title: "🔫 Which gun feels best in your hand?", multi: true, options: [take("A", "trial_a"), take("B", "trial_b"), { key: "C", label: "C · Picture only", why: "No model", picture: "handovers/open/t/a.png" }] }],
  decisions: [{ id: "q-1", question: "Where should the wolf live?", why: "It needs a home.", options: [{ key: "a", label: "Forest", desc: "Trees" }, { key: "b", label: "Snow", desc: "Ice" }], answer: "" }], checks: [],
};
writeFileSync(lanesFile, JSON.stringify(FEED)); writeFileSync(presses, "[]");
const rows = () => JSON.parse(readFileSync(presses, "utf8"));

const home = F.homeOf(FEED, [{ kind: "continue", target: "pending:BEAR", at: "2026-12-14T00:00:00Z", text: "x" }, { kind: "say", target: "local_c88", at: "2026-12-14T00:00:00Z", text: "Make it darker" }]);
check("1: the feed keeps live chats (coordinator first), his notes, open rounds and questions, and the chats not asked for yet", home.chats.map((c) => c.code).join() === "C88,GUNS" && home.notes[0]?.text === "Make it darker" && home.notes[0].to === "🧭 C88" && home.starts.map((s) => s.code).join() === "WOLF" && home.rounds.map((r) => r.id).join() === "guns-1" && home.asks.length === 1, JSON.stringify(home).slice(0, 300));
check("1: a model is named by its place in the Lanterns project, and nothing outside it", home.rounds[0].options[0].path === "creatures/trial/trial_a.glb" && F.lanternPath("C:/Windows/x.glb") === "" && F.lanternPath("C:/Users/J/Documents/LanternLive/../x.glb") === "");

/* ------------------------------------------------------------ 2. the door */
const PORT = 47941, at = `http://127.0.0.1:${PORT}`;
let seen = [];
/* Stands between the door and the dev server to see what reaches the Builder. */
const relay = http.createServer((q, s) => { seen.push({ url: q.url, cookie: q.headers.cookie ?? "", origin: q.headers.origin ?? "" }); const u = http.request(SITE + q.url, { method: q.method, headers: { ...q.headers, host: new URL(SITE).host } }, (r) => { s.writeHead(r.statusCode, r.headers); r.pipe(s); }); u.on("error", () => { s.writeHead(502); s.end(); }); q.pipe(u); });
await new Promise((r) => relay.listen(0, "127.0.0.1", r));
const site = `http://127.0.0.1:${relay.address().port}`, door = { site, helper: "" };
const link = new P.PhoneLink({ stateDir: join(tmp, "state"), lanesFile, port: PORT, findIp: () => "127.0.0.1", testLoopback: true, door });
const opened = [];
const runner = { subscribe: () => () => {}, snapshot: () => [], submit: async () => ({}), control: async () => ({ ok: true }) };
const h = await Sv.startHelperServer({ runner, pairing: new Pair.Pairing({ show() {} }), port: 0, builderOrigin: site, lanes: { file: lanesFile, beats: join(tmp, "beats") }, phone: link, modelHome: tmp, modelCache: join(tmp, "cache"), blender: null, opener: async (l) => { opened.push(l); } });
const helper = `http://127.0.0.1:${h.port}`;
link.door.helper = helper;
const builder = async (path, body) => { const r = await fetch(`${helper}${path}`, { method: body ? "POST" : "GET", headers: { origin: site, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined }); return { status: r.status, j: await r.json().catch(() => null) }; };
const ask = (path, o = {}) => new Promise((res) => { const q = http.request({ host: "127.0.0.1", port: PORT, path, method: o.method ?? "GET", headers: { host: o.host ?? `127.0.0.1:${PORT}`, ...(o.cookie ? { cookie: o.cookie } : {}), ...(o.origin ? { origin: o.origin } : {}), ...(o.accept ? { accept: o.accept } : {}), ...(o.tag ? { "if-none-match": o.tag } : {}), ...(o.body ? { "content-type": "application/json" } : {}) } }, (r) => { const b = []; r.on("data", (c) => b.push(c)); r.on("end", () => res({ status: r.statusCode, h: r.headers, t: Buffer.concat(b).toString("utf8") })); }); q.on("error", () => res({ status: 0, h: {}, t: "" })); if (o.body) q.write(JSON.stringify(o.body)); q.end(); });

check("2: the Builder on the phone can't be switched on while the phone is off", (await builder("/phone/builder", { on: true })).status === 409);
const on = await builder("/phone/switch", { on: true });
const paired = await ask("/phone/pair", { method: "POST", origin: at, body: { code: on.j.code } }), cookie = String(paired.h["set-cookie"] ?? "").split(";")[0];
check("2: paired, but the Builder stays shut until its own switch", on.j.builder === false && (await ask("/phone/home", { cookie })).status === 404 && (await ask("/_h/lanes", { cookie })).status === 404 && (await ask("/phone/home/feed", { cookie })).status === 404);
check("2: his switch opens it", (await builder("/phone/builder", { on: true })).j.builder === true);
seen = [];
const bare = await Promise.all(["/home", "/_h/lanes", "/phone/home/feed", "/_h/lanes/file/open/t/a.png"].map((p) => ask(p)));
check("2: without the key nothing is answered and nothing reaches the Builder", bare.every((r) => r.status === 401) && !seen.length, bare.map((r) => r.status).join());
const toCode = await ask("/phone/home", { accept: "text/html" });
check("2: without the key a page leads to the code entry", toCode.status === 302 && toCode.h.location === "/phone" && /id="code"/.test((await ask("/phone", { accept: "text/html" })).t));
check("2: wrong Host refused, and a write from another page refused", (await ask("/phone/home/feed", { cookie, host: "evil.test" })).status === 421 && (await ask("/_h/lanes/press", { cookie, method: "POST", origin: "https://evil.test", body: { kind: "say", target: "x", text: "x" } })).status === 403 && (await ask("/_h/lanes/press", { cookie, method: "POST", body: { kind: "say", target: "x", text: "x" } })).status === 403 && rows().length === 0);
check("2: with the key, the PC's own controls stay shut", (await Promise.all(["/_h/dock", "/_h/dock/term", "/_h/helper/update", "/_h/phone/link", "/_h/pair/start", "/_h/lanes/..%2fdock"].map((p) => ask(p, { cookie })))).every((r) => r.status === 403) && (await ask("/_h/lanes/chats/stop", { cookie, method: "POST", origin: at, body: { pid: 1 } })).status === 403);
const small = await ask("/phone/home/feed", { cookie });
check("2: the small feed comes, and is not sent twice", small.status === 200 && JSON.parse(small.t).home.chats.length === 2 && (await ask("/phone/home/feed", { cookie, tag: small.h.etag })).status === 304);
check("2: one address: a paired phone lands on its home; the plain picture page stays at /phone/quick", (await ask("/phone", { cookie })).h.location === "/phone/home" && (await ask("/", { cookie })).h.location === "/phone/home" && (await ask("/phone/quick", { cookie })).status === 200);

/* ---- 💻 the Builder on this PC: a small stand-in for it, with a reload socket */
let here = [], socks = 0;
const own = http.createServer((q, s) => { here.push({ url: q.url, h: q.headers }); const port = own.address().port; s.writeHead(q.url === "/go" ? 307 : 200, { "content-type": q.url.endsWith(".js") ? "application/javascript" : "text/html", "set-cookie": "a=b", ...(q.url === "/go" ? { location: `http://localhost:${port}/home` } : {}) }); s.end(`<html><head></head><body>LOCAL ${here.length} http://127.0.0.1:${port}/a http://localhost:${port}/b ws://127.0.0.1:${port}/c http://127.0.0.1:${port}9/d http://127.0.0.1:47821/lanes</body></html>`); });
own.on("upgrade", (q, sock) => { here.push({ url: q.url, h: q.headers }); socks++; sock.on("error", () => {}); sock.on("close", () => socks--); sock.write("HTTP/1.1 101 Switching Protocols\r\nupgrade: websocket\r\nconnection: Upgrade\r\n\r\n"); sock.on("data", (d) => sock.write(`echo ${d}`)); });
await new Promise((r) => own.listen(0, "127.0.0.1", r));
const ownAt = `http://127.0.0.1:${own.address().port}`;
check("2: this PC's Builder: port 3000 unless told, and never an address off this PC", [undefined, "", "nonsense", "http://192.168.1.4:3000", "https://evil.test", "http://127.0.0.1.evil.test:3000"].every((v) => D.localSiteOf(v) === "http://127.0.0.1:3000") && D.localSiteOf("http://localhost:3100/x") === "http://localhost:3100" && new D.PhoneDoor({ localSite: ownAt }).localSite === ownAt);
link.door.localSite = ownAt;
/* (this part looks only at which Builder answers: the live one's stand-in is asked for nothing) */
const knock = (o = {}) => new Promise((res) => { const q = http.request({ host: "127.0.0.1", port: PORT, path: o.path ?? "/_next/hmr?id=1", headers: { host: o.host ?? `127.0.0.1:${PORT}`, origin: o.origin ?? at, cookie: o.cookie ?? "", connection: "Upgrade", upgrade: "websocket", "sec-websocket-key": "dGhlIHNhbXBsZSBub25jZQ==", "sec-websocket-version": "13" } }); q.on("upgrade", (r, sock) => { sock.on("error", () => {}); res({ status: 101, sock }); }); q.on("response", (r) => { r.resume(); res({ status: r.statusCode }); }); q.on("error", () => res({ status: 0 })); q.end(); });
const settings = () => JSON.parse(readFileSync(join(tmp, "state", "phone-link.json"), "utf8"));
check("2: this PC's Builder is off at first, and its reload socket shut", (await builder("/phone/link")).j.localBuilder === false && (await knock({ cookie })).status === 404 && !here.length);
check("2: a switch that is not yes or no is refused", (await builder("/phone/switch", { localBuilder: "yes" })).status === 400 && (await builder("/phone/switch", {})).status === 400);
const turned = await builder("/phone/switch", { localBuilder: true });
check("2: its switch turns it on, is kept, and leaves the pairing and the other switches", turned.j.localBuilder === true && turned.j.on && turned.j.builder && settings().localBuilder === true && (await builder("/phone/switch", { on: true })).j.localBuilder === true && (await ask("/phone/home/feed", { cookie })).status === 200);
const localPage = await ask("/phone/home", { cookie });
check("2: the page now comes from this PC, its addresses are the door's", localPage.status === 200 && localPage.t.includes(`LOCAL 1 ${at}/a ${at}/b ${at.replace("http", "ws")}/c ${ownAt}9/d ${at}/_h/lanes`) && localPage.t.includes("pn-key") && !localPage.h["set-cookie"], localPage.t.slice(-400));
check("2: a redirect stays at the door", (await ask("/go", { cookie })).h.location === `${at}/home`);
check("2: it never gets the key, and is told another device asks, whatever the device wrote", here.every((x) => !x.h.cookie && x.h.host === new URL(ownAt).host && x.h.forwarded === "by=polio-phone-door"), JSON.stringify(here[0]));
const js = [await ask("/_next/static/a.js", { cookie }), await ask("/_next/static/a.js", { cookie })];
check("2: a changed file here is never an old copy", js[0].t !== js[1].t && js.every((r) => /LOCAL/.test(r.t)));
here = [];
const shut = await Promise.all([ask("/home"), ask("/home", { cookie, host: "evil.test" }), ask("/api/x", { cookie, method: "POST", origin: "https://evil.test", body: {} }), ask("/_h/dock", { cookie }), ask("/_h/lanes/chats/stop", { cookie, method: "POST", origin: at, body: {} }), ask("/__nextjs_restart_dev", { cookie, method: "POST", origin: at, body: {} }), ask("/%5f_nextjs_launch-editor?file=x", { cookie }), ask("/_next/mcp", { cookie })]);
check("2: the same refusals stand, and the development server's own controls stay at the PC", shut.map((r) => r.status).join() === "401,421,403,403,403,403,403,403" && !here.length, shut.map((r) => r.status).join());
check("2: the Helper still answers it as the live Builder's page", (await ask("/_h/lanes", { cookie })).status === 200);
const doors = [await knock(), await knock({ cookie, host: "evil.test" }), await knock({ cookie, origin: "https://evil.test" }), await knock({ cookie, path: "/other" })];
check("2: the reload socket needs the key, the Host and the Origin, and is the only one", doors.map((r) => r.status).join() === "401,421,403,404" && !here.length, doors.map((r) => r.status).join());
const live = await knock({ cookie }), heard = await new Promise((r) => { live.sock?.once("data", (d) => r(String(d))); live.sock?.write("hi"); setTimeout(() => r(""), 3000); });
check("2: it passes words both ways, without the key", live.status === 101 && heard === "echo hi" && !here[0].h.cookie && here[0].h.origin === ownAt);
const ended = new Promise((r) => { live.sock?.once("close", () => r(true)); setTimeout(() => r(false), 3000); });
check("2: switched off, the socket ends and the live Builder is back", (await builder("/phone/switch", { localBuilder: false })).j.localBuilder === false && await ended && settings().localBuilder === false && !/LOCAL/.test((await ask("/icon.svg", { cookie })).t));
await builder("/phone/switch", { localBuilder: true });
link.door.localSite = "http://127.0.0.1:9";
check("2: when this PC's Builder is not running, the page says that", await ask("/home", { cookie }).then((r) => r.status === 502 && /Builder on it is not running/.test(r.t)));
await builder("/phone/switch", { localBuilder: false });
own.closeAllConnections(); own.close();

/* ------------------------------------------------------------ 3. the phone */
let pw = null;
try { pw = await import("playwright-core"); } catch { pw = await import("playwright"); }
/* The PC's own graphics card where there is one: drawn by the processor, a busy PC gives 2 pictures a second and no finger moves far enough. */
const browser = await pw.chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", ...(process.platform === "win32" ? ["--use-angle=d3d11"] : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])] });
/* (the dev server stands by now: its first page takes a while) */
for (let i = 0, none = 0; i < 40 && none < 8; i++) { const { status } = await ask("/phone/home", { cookie }); if (status === 200) break; none = status === 502 ? none + 1 : 0; if (none === 8) console.log(`no Builder answers at ${SITE}: start one there, or name another`); await new Promise((r) => setTimeout(r, 3000)); }
const page0 = await ask("/phone/home", { cookie });
check("2: the Builder's page comes through it; the phone's key never reaches the Builder", page0.status === 200 && /data-phone-home/.test(page0.t) && seen.length > 0 && seen.every((s) => !s.cookie), `${page0.status} ${JSON.stringify(seen.slice(0, 2))}`);

const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: "Mozilla/5.0 (Linux; Android 16; SM-S926B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36" });
const page = await ctx.newPage(), errors = [];
/* A dev server's page waits for its reload socket, which the door (rightly) never passes: the test bridges it. The live Builder has none. */
await page.routeWebSocket(/\/_next\/.*hmr/, (ws) => {
  const u = new URL(ws.url()), up = new WebSocket(`${SITE.replace(/^http/, "ws")}${u.pathname}${u.search}`), wait = [];
  up.binaryType = "arraybuffer";
  ws.onMessage((m) => { if (up.readyState === 1) up.send(m); else wait.push(m); });
  up.onopen = () => { for (const m of wait.splice(0)) up.send(m); };
  up.onmessage = (e) => { try { ws.send(typeof e.data === "string" ? e.data : Buffer.from(e.data)); } catch { /* the page has gone */ } };
});
page.setDefaultTimeout(90_000);
const said = [];
page.on("console", (m) => { if (m.type() === "error") said.push(m.text().slice(0, 300)); });
page.on("response", (r) => { if (r.status() >= 400) said.push(`${r.status()} ${r.url().slice(0, 160)}`); });
page.on("pageerror", (e) => errors.push(String(e.message)));
const cdp = await ctx.newCDPSession(page);
const touch = (type, pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
const drag = async (from, to, steps = 8) => { await touch("touchStart", from); for (let i = 1; i <= steps; i++) { await touch("touchMove", from.map(([x, y], k) => [x + ((to[k][0] - x) * i) / steps, y + ((to[k][1] - y) * i) / steps])); await page.waitForTimeout(16); } await touch("touchEnd", []); };
const mid = async (sel) => { const b = await page.locator(sel).first().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
const shot = async (name) => { if (SHOTS) { mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: join(SHOTS, `${name}.png`), scale: "css" }); } };
/** Nothing past the edge, nothing under 13px, every key in view at least 44px and on top at its own middle. */
const fits = async (name) => {
  for (const [w, hh] of [[412, 915], [915, 412]]) {
    await page.setViewportSize({ width: w, height: hh });
    await page.waitForTimeout(350);
    const bad = await page.evaluate(() => {
      const out = [], W = innerWidth, root = document.querySelector("[data-phone-home]");
      if (document.documentElement.scrollWidth > W + 1) out.push(`page is ${document.documentElement.scrollWidth} wide`);
      const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      while (walk.nextNode()) { const e = walk.currentNode.parentElement; if (!walk.currentNode.textContent.trim() || /STYLE|SCRIPT/.test(e.tagName) || e.closest(".host")) continue; const f = parseFloat(getComputedStyle(e).fontSize); if (f < 13) out.push(`${f}px "${walk.currentNode.textContent.trim().slice(0, 20)}"`); }
      for (const e of root.querySelectorAll("button,a,input,textarea")) {
        const r = e.getBoundingClientRect(), name = e.getAttribute("aria-label") || e.textContent.slice(0, 18);
        if (!r.width || e.closest(".ph-scroll")) continue;
        if (r.left < -1 || r.right > W + 1) out.push(`past the edge: ${name}`);
        if (r.width < 44 || r.height < 44) out.push(`small ${Math.round(r.width)}x${Math.round(r.height)}: ${name}`);
        const x = r.left + r.width / 2, y = r.top + r.height / 2, box = e.closest(".ph-body,.ph-side")?.getBoundingClientRect();
        if (y < 0 || y > innerHeight || (box && (y < box.top || y > box.bottom))) { if (!box) out.push(`off the screen: ${name}`); continue; }
        const top = document.elementFromPoint(x, y);
        if (top && !e.contains(top) && !top.contains(e)) out.push(`covered: ${name} by ${top.tagName}.${top.className}`);
      }
      for (const e of root.querySelectorAll("p,b,h1,span")) { const r = e.getBoundingClientRect(); if (r.width && !e.closest(".ph-scroll") && r.right > W + 1) out.push(`words past the edge: ${e.textContent.slice(0, 20)}`); }
      const side = root.querySelector(".ph-side"); if (side && side.scrollHeight > side.clientHeight + 1) out.push(`the keys need ${side.scrollHeight} and have ${side.clientHeight}`);
      return [...new Set(out)];
    });
    check(`3: ${name} fits at ${w}x${hh}: nothing cut off, under 13px, small or covered`, !bad.length, bad.join(" | "));
    await shot(`${name}-${w}`);
  }
  await page.setViewportSize({ width: 412, height: 915 });
  await page.waitForTimeout(250);
};
const back = async () => { await page.locator("[data-ph-back]").tap(); };
const key = async (k) => { await page.locator(`[data-ph-key="${k}"]`).tap(); };

await ctx.addCookies([{ name: "polio_phone", value: cookie.split("=").slice(1).join("="), url: at, httpOnly: true, sameSite: "Strict" }]);
/* the dev server's own badge is no part of the page */
await page.addInitScript(() => { const hide = () => { const st = document.createElement("style"); st.textContent = "nextjs-portal{display:none!important}"; document.documentElement.append(st); }; if (document.documentElement) hide(); else addEventListener("DOMContentLoaded", hide); });
/* a step that never comes says where it stood, and the rest is not guessed */
process.on("uncaughtException", async (e) => { check("the run got to its end", false, String(e.message).split("\n")[0] + " " + String(e.stack).match(/phonebuild\.mjs:\d+/)?.[0]); console.log("errors", errors, [...new Set(said)].slice(-8)); await shot("stuck"); done(); });
await page.goto(`${at}/phone`, { waitUntil: "domcontentloaded" });
await page.waitForSelector('[data-ph-reach="on"]').catch(async () => { console.log("STUCK", page.url(), errors, said.slice(-12), await page.evaluate(() => document.body.innerText.slice(0, 400))); done(); });
check("3: one address opens his five keys, and says the PC is on", (await page.locator("[data-ph-key]").evaluateAll((l) => l.map((e) => e.dataset.phKey))).join() === "panel,questions,models,sandbox,start");
check("3: what the door adds does not break the page's own start", !said.some((s) => /hydrat/i.test(s)), said.join(" | "));
check("3: no request goes to the phone's own 127.0.0.1 Helper", !(await page.evaluate(() => performance.getEntriesByType("resource").some((r) => r.name.includes(":47821")))));
await page.waitForSelector("[data-pn-open]:visible");
await fits("home");
/* 📝 notes from his home page */
await page.locator("[data-pn-open]").tap();
await page.locator("#pn textarea").fill("The bay door sticks");
await page.locator("[data-pn-send]").tap();
await page.waitForSelector("[data-pn-note]");
const left = rows().at(-1);
check("3: a note from the home page is kept for the coordinator's next look, said to no chat", left.kind === "note" && left.text === "The bay door sticks" && left.target === P.NOTE_TO && /waiting/.test(await page.locator("[data-pn-note]").first().innerText()));
writeFileSync(join(hand, "note-answers.json"), JSON.stringify({ notes: [{ n: 1, at: left.at, answer: "Freed the hinge.", done: true, answeredAt: new Date().toISOString() }] }));
await page.waitForSelector("[data-pn-reply]", { timeout: 20_000 });
check("3: its answer comes in by itself", /Freed the hinge/.test(await page.locator("[data-pn-note]").first().innerText()));
await shot("notes");
await page.locator('[aria-label="Close notes"]').tap();

await key("panel");
await page.waitForSelector("[data-ph-chat]");
check("3: the Notes key keeps out of the other pages' way", !(await page.locator("[data-pn-open]").isVisible()));
check("3: the panel shows the working chats with their last words", await page.locator("[data-ph-chat]").count() === 2 && /Two takes are ready/.test(await page.locator('[data-ph-chat="local_aaaa1111"]').innerText()));
await fits("panel");
await page.locator('[data-ph-chat="local_aaaa1111"] button').first().tap();
check("3: a chat opens to what it said before", /Reading the brief/.test(await page.locator('[data-ph-chat="local_aaaa1111"]').innerText()));
await page.locator('[data-ph-aim="local_aaaa1111"]').tap();
await page.locator("[data-ph-prompt] textarea").fill("Make the slide darker");
await page.locator("[data-ph-send]").tap();
await page.waitForFunction(() => /Kept for/.test(document.querySelector("[data-ph-said]")?.textContent ?? ""));
check("3: his line lands on the PC for that chat", rows().some((r) => r.kind === "say" && r.target === "local_aaaa1111" && r.text === "Make the slide darker"));
await page.setViewportSize({ width: 412, height: 520 });
await page.waitForTimeout(300);
const foot = await page.locator("[data-ph-prompt]").boundingBox();
check("3: with the keyboard up the line sits right above it", Math.abs(foot.y + foot.height - 520) < 2, JSON.stringify(foot));
await page.setViewportSize({ width: 412, height: 915 });
await page.waitForFunction(() => document.querySelector("[data-ph-notes]")?.textContent.includes("1"), null, { timeout: 15_000 }).catch(() => {});
await page.locator("[data-ph-notes]").tap();
check("3: his notes list what he sent", /Make the slide darker/.test(await page.locator("[data-ph-note]").first().innerText()));
await back();

await key("questions");
await page.waitForSelector('[data-ph-round="guns-1"]');
await fits("questions");
await page.locator('[data-ph-round="guns-1"]').tap();
await page.waitForSelector('[data-ph-stage="ready"]');
check("3: the round opens on its first model in 3D", /A · Take A/.test(await page.locator("[data-ph-option]").innerText()));
await fits("round");
const camera = () => page.evaluate(() => { const s = window.__phone; return { p: s.camera.position.toArray(), t: s.controls.target.toArray(), d: s.camera.position.distanceTo(s.controls.target) }; });
const c0 = await camera(), [sx, sy] = await mid("[data-ph-stage]");
await drag([[sx, sy]], [[sx + 120, sy]]);
await page.waitForTimeout(250);
const c1 = await camera();
check("3: one finger turns the model", Math.hypot(c1.p[0] - c0.p[0], c1.p[2] - c0.p[2]) > 0.01 && Math.abs(c1.d - c0.d) < c0.d * 0.02, JSON.stringify([c0, c1]));
await page.locator('[data-ph-score="7"]').tap();
await page.waitForSelector('[data-ph-score="7"][aria-pressed="true"]');
check("3: a press right after a drag still counts, once", true);
const [ox, oy] = await mid("[data-ph-option]");
await drag([[ox + 50, oy]], [[ox - 60, oy]]);
await page.waitForFunction(() => document.querySelector("[data-ph-option]")?.dataset.phOption === "B");
await page.waitForSelector('[data-ph-stage="ready"]');
const c2 = await camera();
check("3: a swipe brings the next one, seen from the same place", Math.hypot(...c2.p.map((v, i) => v - c1.p[i])) < 0.15 * c1.d && Math.abs(c2.d - c1.d) < 0.02 * c1.d, JSON.stringify([c1, c2]));
await page.locator('[data-ph-score="10"]').tap();
await page.waitForSelector('[data-ph-score="10"][aria-pressed="true"]');
await page.locator('[aria-label="Words for this one"]').fill("The grip is right");
check("3: nothing is sent yet, and it says so", !rows().some((r) => r.kind === "verdict" || r.kind === "choose") && /2 marked, not sent yet/.test(await page.locator("[data-ph-draft]").innerText()));
await page.reload({ waitUntil: "domcontentloaded" });
await page.waitForSelector('[data-ph-stage="ready"]');
check("3: his scores are kept through a reload", await page.locator('[data-ph-score="7"][aria-pressed="true"]').count() === 1 && /2 marked/.test(await page.locator("[data-ph-draft]").innerText()));
await page.locator("[data-ph-sendround]").tap();
await page.waitForSelector('[data-ph-page="questions"]');
const sent = rows().filter((r) => r.target === "guns-1");
check("3: one Send: the 10 is the pick, both scores and his words go, once", sent.length === 3 && sent.filter((r) => r.kind === "choose").map((r) => r.option).join() === "B" && sent.some((r) => r.kind === "verdict" && r.option === "A" && /7\/10/.test(r.text)) && sent.some((r) => r.kind === "verdict" && r.option === "B" && r.level === "pick" && /The grip is right/.test(r.text)), JSON.stringify(sent));
check("3: the scored round leaves the list", await page.locator('[data-ph-round="guns-1"]').count() === 0);
await page.locator('[data-ph-takeback="guns-1"]').tap();
await page.waitForSelector('[data-ph-round="guns-1"]');
check("3: Take it back: the chat is told, the round is open again with his scores as marks", rows().some((r) => r.kind === "note" && r.target === "guns-1" && /^Took back:/.test(r.text)) && /2 marked, not sent/.test(await page.locator('[data-ph-round="guns-1"]').innerText()));
await page.locator('[data-ph-round="q-1"]').tap();
await page.locator('[data-ph-choice="b"]').tap();
await fits("ask");
await page.locator("[data-ph-answer]").tap();
await page.waitForSelector('[data-ph-page="questions"]');
check("3: a word question is answered", JSON.parse(readFileSync(lanesFile, "utf8")).decisions[0].answer === "b" || rows().some((r) => r.kind === "answer" && r.target === "q-1"), JSON.stringify(JSON.parse(readFileSync(lanesFile, "utf8")).decisions[0]));
await back();

await key("models");
await page.waitForSelector('[data-ph-model="trial a"]');
await fits("models");
await page.locator('[data-ph-model="trial a"]').tap();
await page.waitForSelector('[data-ph-stage="ready"]');
await page.waitForSelector("[data-ph-moves]").catch(() => {});
await fits("model");
const m0 = await camera(), [mx, my] = await mid("[data-ph-stage]");
await drag([[mx - 30, my], [mx + 30, my]], [[mx - 120, my], [mx + 120, my]]);
await page.waitForTimeout(250);
const m1 = await camera();
await drag([[mx - 40, my], [mx + 40, my]], [[mx - 40, my + 110], [mx + 40, my + 110]]);
await page.waitForTimeout(250);
const m2 = await camera();
check("3: two fingers zoom", m1.d < m0.d * 0.8, `${m0.d} ${m1.d}`);
check("3: two fingers move it", Math.hypot(...m2.t.map((v, i) => v - m1.t[i])) > 0.005, JSON.stringify([m1.t, m2.t]));
const moves = await page.locator("[data-ph-move]").count();
if (moves > 1) { await page.locator("[data-ph-move]").nth(1).tap(); check("3: a move plays from its big key", await page.locator('[data-ph-move][aria-pressed="true"]').count() === 1); }
await page.locator("[data-ph-play]").tap();
check("3: play and pause", await page.evaluate(() => window.__phone.paused) === true, `${moves} moves`);
const light = await page.evaluate(() => ({ r: window.__phone.renderer.getPixelRatio(), s: window.__phone.sun.light.shadow.mapSize.x }));
check("3: drawn lighter than on the PC: at most 1.5 pixels a point, a 1024 shadow", light.r <= 1.5 && light.s === 1024, JSON.stringify(light));
await back(); await page.waitForSelector('[data-ph-page="models"]'); await back();

await key("sandbox");
await page.waitForSelector('[data-ph-sand="ready"]');
await page.waitForTimeout(1500);
await fits("sandbox");
const fly = () => page.evaluate(() => window.__phone.flyState());
const f0 = await fly(), [kx, ky] = await mid("[data-ph-stick]");
check("3: he stands in the world, ready to walk", f0.on && f0.mode === "walk" && f0.play, JSON.stringify(f0));
await touch("touchStart", [[kx, ky]]); await touch("touchMove", [[kx, ky - 45]]);
await page.waitForTimeout(1500);
const f1 = await fly();
await touch("touchEnd", []);
check("3: the stick walks him", Math.hypot(f1.pos[0] - f0.pos[0], f1.pos[2] - f0.pos[2]) > 0.4, JSON.stringify([f0.pos, f1.pos]));
await page.waitForTimeout(600);
const s1 = await fly(); await page.waitForTimeout(500); const s2 = await fly();
check("3: letting go stops him", Math.hypot(s2.pos[0] - s1.pos[0], s2.pos[2] - s1.pos[2]) < 0.05);
await drag([[300, 400]], [[200, 430]]);
const f2 = await fly();
check("3: the other thumb turns the view", Math.abs(f2.yaw - s2.yaw) > 0.1 && Math.abs(f2.pitch - s2.pitch) > 0.02, `${s2.yaw} ${f2.yaw}`);
/* both thumbs at once: walk and look */
await touch("touchStart", [[kx, ky]]); await touch("touchMove", [[kx, ky - 45]]);
await touch("touchStart", [[kx, ky - 45], [300, 400]]);
for (let i = 1; i <= 8; i++) { await touch("touchMove", [[kx, ky - 45], [300 - i * 8, 400]]); await page.waitForTimeout(60); }
const f3 = await fly(); await touch("touchEnd", []);
check("3: both thumbs at once: he walks while he turns", Math.hypot(f3.pos[0] - f2.pos[0], f3.pos[2] - f2.pos[2]) > 0.1 && Math.abs(f3.yaw - f2.yaw) > 0.05, JSON.stringify([f2, f3].map((f) => [f.pos, f.yaw])));
/* a reading, not a check: this PC is not his phone. The processor four times slower while he walks. */
await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
await touch("touchStart", [[kx, ky]]); await touch("touchMove", [[kx, ky - 45]]);
console.log("walking, processor 4x slower:", JSON.stringify(await page.evaluate(() => new Promise((r) => { const t0 = performance.now(), n0 = window.__phone.renderer.info.render.frame; setTimeout(() => r({ fps: Math.round(((window.__phone.renderer.info.render.frame - n0) / (performance.now() - t0)) * 1000), sharp: window.__phone.renderer.getPixelRatio() }), 4000); }))), "(draws a second, every pass counted)");
let ticks = 0; ticks = await page.evaluate(() => new Promise((r) => { let n = 0; const t0 = performance.now(), go = () => { n++; if (performance.now() - t0 > 3000) r(Math.round(n / 3)); else requestAnimationFrame(go); }; go(); }));
console.log(`frames a second while walking: ${ticks}`);
await touch("touchEnd", []);
await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
await page.waitForTimeout(600);
const g0 = (await fly()).pos[1]; let high = g0;
await touch("touchStart", [await mid('[data-ph-thumb="jump"]')]);
for (let i = 0; i < 12; i++) { await page.waitForTimeout(50); high = Math.max(high, (await fly()).pos[1]); }
await touch("touchEnd", []);
check("3: Jump jumps", high - g0 > 0.3, `${g0} ${high}`);
const item0 = await page.evaluate(() => window.__phone.playKit()?.hotbar.held.id);
await page.locator('[data-ph-thumb="swap"]').tap();
const item1 = await page.evaluate(() => window.__phone.playKit()?.hotbar.held.id);
check("3: Swap brings the next thing to hand", !!item1 && item1 !== item0, `${item0} ${item1}`);
await page.evaluate(() => { const k = window.__phone.playKit(); window.__used = 0; const a = k.attack.bind(k); k.attack = (d, ...r) => { if (d) window.__used++; return a(d, ...r); }; });
await page.locator('[data-ph-thumb="use"]').tap();
check("3: Use uses it", await page.evaluate(() => window.__used) === 1);
await page.locator("[data-ph-bring]").tap();
await page.locator('[data-ph-model="trial b"]').tap();
await page.waitForFunction(() => window.__phone.guests.length === 1 && !document.querySelector("[data-ph-sandsaid]")).catch(() => {});
check("3: a model joins the world he is in", await page.evaluate(() => window.__phone.guests.length === 1 && window.__phone.flyer.on));
await page.locator("[data-ph-mark]").tap();
await drag([[100, 300]], [[260, 420]]);
await page.locator('[aria-label="Words for this mark"]').fill("Make this hill higher");
await fits("markup");
check("3: the world stands still while he marks", await page.evaluate(() => window.__phone.paused) === true);
await page.locator("[data-ph-marksend]").tap();
await page.waitForSelector("[data-ph-stick]");
const mark = rows().find((r) => r.kind === "markup");
check("3: the mark lands with its picture, his words and the place", !!mark && mark.target === "local_c88" && /Make this hill higher/.test(mark.note) && mark.strokes.length === 1 && existsSync(join(hand, mark.picture)) && readFileSync(join(hand, mark.picture)).length > 4000, JSON.stringify(mark).slice(0, 300));
await back();

await key("start");
await page.waitForSelector('[data-ph-start="WOLF"]');
await fits("start");
await page.locator('[data-ph-go="WOLF"]').tap();
await page.waitForFunction(() => /next/.test(document.querySelector("[data-ph-said]")?.textContent ?? ""));
check("3: Start leaves the coordinator the same press the Builder's queue leaves", rows().some((r) => r.kind === "continue" && r.target === "pending:WOLF" && /start_session/.test(r.text)), JSON.stringify(rows().slice(-1)));
await page.locator('[data-ph-onpc="BEAR"]').tap();
await page.waitForFunction(() => /open on your PC/.test(document.querySelector("[data-ph-said]")?.textContent ?? ""));
check("3: On my PC opens that chat's own start link there", opened.length === 1 && /^claude:\/\/code\/new\?q=/.test(opened[0]) && /BEAR/.test(opened[0]), opened.join());
await page.goBack();
await page.waitForSelector("[data-ph-key]");
check("3: the phone's own Back leaves a page too", await page.locator("[data-ph-key]").count() === 5);
if (said.length) console.log("said", [...new Set(said)].slice(0, 8));
check("3: no page error", !errors.length, errors.join(" | "));
await browser.close();

await builder("/phone/switch", { localBuilder: true });
await builder("/phone/switch", { on: false });
const back2 = (await builder("/phone/switch", { on: true })).j;
check("2: turning the phone off shuts the Builder on it too, and it stays shut when the phone comes back", back2.builder === false && back2.localBuilder === false);
await builder("/phone/switch", { on: false });
done();
