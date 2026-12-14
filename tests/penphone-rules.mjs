#!/usr/bin/env node
/**
 * ✒️ PENPHONE: the rules with no browser: what the pen and fingers mean, the square code, what the phone may send, and the
 * door in front of it (off until J turns it on, the paired phone only). 127.0.0.1 stands in for the Tailscale address.
 *
 *   node tests/penphone-rules.mjs
 *
 * Covers: src/features/phone/pen/gestures.ts, src/features/phone/pen/square.ts, src/features/phone/pen/waiting.ts, helper/server/phonePad.ts, helper/server/phone.ts
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import net from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Gestures, wheelAt } from "../src/features/phone/pen/gestures.ts";
import { squareOf } from "../src/features/phone/pen/square.ts";
import { pcFrom, pcHere } from "../src/features/phone/pen/waiting.ts";
import { penPhone } from "../src/features/phone/pen/read.ts";
import { fromPhone, noteFrom } from "../helper/server/phonePad.ts";
import { PhoneLink } from "../helper/server/phone.ts";

let fails = 0;
const check = (what, ok, extra = "") => { if (!ok) fails++; console.log(`${ok ? "PASS" : "FAIL"} ${what}${extra && !ok ? `  (${extra})` : ""}`); };
const S = (k, id, x, y, t, o = {}) => ({ k, id, pen: false, x, y, p: 0.5, b: k === "u" ? 0 : 1, t, ...o });
const P = (k, x, y, t, o = {}) => S(k, 9, x, y, t, { pen: true, ...o });
const run = (list, g = new Gestures()) => list.flatMap((s) => g.feed(s));
const kinds = (l) => [...new Set(l.map((m) => m.do + (m.at ? `:${m.at}` : "")))].join(" ");

/* ---- 1. the gestures */
check("the pen draws", kinds(run([P("d", .2, .2, 0), P("m", .3, .3, 20), P("u", .4, .4, 40)])) === "pen:start pen:move pen:end");
check("one finger turns the view", kinds(run([S("d", 1, .2, .2, 0), S("m", 1, .3, .2, 20), S("m", 1, .4, .2, 40), S("u", 1, .4, .2, 60)])) === "turn");
const two = run([S("d", 1, .4, .5, 0), S("d", 2, .6, .5, 5), S("m", 2, .7, .5, 30), S("m", 1, .3, .5, 40), S("m", 2, .8, .5, 60), S("u", 1, .3, .5, 400), S("u", 2, .8, .5, 410)]);
check("two fingers move and zoom, and never undo", kinds(two) === "pan zoom" && two.filter((m) => m.do === "zoom").every((m) => m.by > 1), kinds(two));
check("a quick two-finger tap undoes", kinds(run([S("d", 1, .4, .5, 0), S("d", 2, .6, .5, 20), S("u", 1, .4, .5, 120), S("u", 2, .6, .5, 130)])) === "undo");
check("a one-finger tap does nothing", run([S("d", 1, .4, .5, 0), S("u", 1, .4, .5, 90)]).length === 0);
check("a palm landing while the pen draws does nothing", kinds(run([P("d", .2, .2, 0), S("d", 1, .7, .8, 10), S("m", 1, .75, .85, 20), P("m", .3, .3, 30), S("u", 1, .75, .85, 40), P("u", .4, .4, 50)])) === "pen:start pen:move pen:end");
check("a palm that lands just before the pen does nothing", kinds(run([S("d", 1, .7, .8, 0), P("d", .2, .2, 30), S("m", 1, .8, .9, 40), P("u", .3, .3, 60), S("m", 1, .6, .6, 70), S("u", 1, .6, .6, 80)])) === "pen:start pen:end");
check("a palm with the pen hovering does nothing", kinds(run([P("m", .2, .2, 0, { b: 0, p: 0 }), S("d", 1, .7, .8, 50), S("m", 1, .5, .5, 70), S("u", 1, .5, .5, 90)])) === "hover");
check("a wide touch is a palm", run([S("d", 1, .5, .5, 0, { w: .3 }), S("m", 1, .7, .7, 20, { w: .3 }), S("u", 1, .7, .7, 40)]).length === 0);
check("side button held still opens the wheel; moved, then lifted, it picks", kinds(run([P("d", .5, .5, 0, { b: 2 }), P("m", .5, .5, 450, { b: 2 }), P("m", .5, .3, 500, { b: 2 }), P("u", .5, .3, 520)])) === "wheel:open wheel:move wheel:pick");
check("side button moved at once rubs out", kinds(run([P("d", .5, .5, 0, { b: 2 }), P("m", .6, .5, 60, { b: 2 }), P("u", .7, .5, 100)])) === "rub");
{ const g = new Gestures(); g.fingerPen = true; check("no pen: a finger draws, and two fingers still move the view", kinds(run([S("d", 1, .2, .2, 0), S("m", 1, .3, .3, 20), S("u", 1, .4, .4, 40)], g)) === "pen:start pen:move pen:end" && kinds(run([S("d", 1, .4, .5, 900), S("d", 2, .6, .5, 920), S("m", 2, .7, .5, 950), S("m", 1, .2, .5, 960), S("u", 1, .2, .5, 990), S("u", 2, .7, .5, 999)], g)) === "pen:start pen:drop pan zoom"); }
{ const g = new Gestures(); g.fingerPen = true; check("no pen: a finger held still opens the wheel, and draws nothing", kinds([...g.feed(S("d", 1, .5, .5, 0)), ...g.tick(600), ...run([S("m", 1, .5, .3, 700), S("u", 1, .5, .3, 720)], g)]) === "pen:start pen:drop wheel:open wheel:move wheel:pick"); }
{ const g = new Gestures(); g.fingerPen = true; g.turning = true; check("the Turn key: one finger turns instead", kinds(run([S("d", 1, .2, .2, 0), S("m", 1, .3, .2, 20), S("m", 1, .4, .2, 40), S("u", 1, .4, .2, 60)], g)) === "turn"); }
check("J's S24+ is known to have no pen layer; the S24 Ultra has", penPhone("SM-S926B")?.pen === "none" && penPhone("SM-S928B")?.pen === "in");
check("through the PC's own Builder door, the pad is on the same address", pcHere({ protocol: "http:", hostname: "100.101.102.103", port: "47823" }) === "100.101.102.103:47822" && pcHere({ protocol: "http:", hostname: "evil.test", port: "47823" }) === null && pcHere({ protocol: "https:", hostname: "polio-two.vercel.app", port: "" }) === null);
{ const g = new Gestures(); g.feed(P("d", .2, .2, 0)); check("a dropped link lets go of what was half done", kinds(g.letGo()) === "pen:drop" && g.letGo().length === 0); }
check("the wheel: up is Draw, the middle is nothing", wheelAt(.5, .5, .5, .3, 1) === "draw" && wheelAt(.5, .5, .51, .5, 1) === null && wheelAt(.5, .5, .5, .8, 1) === "next");

/* ---- 2. the square code, read back the long way */
{
  const text = "http://100.101.102.103:47822/phone#code=123456", g = squareOf(text), N = 29;
  const fixed = (r, c) => (r < 9 && c < 9) || (r < 9 && c > N - 9) || (r > N - 9 && c < 9) || r === 6 || c === 6 || (r >= 20 && r <= 24 && c >= 20 && c <= 24);
  const bits = [];
  for (let c = N - 1, up = true; c > 0; c -= 2, up = !up) { if (c === 6) c--; for (let k = 0; k < N; k++) { const r = up ? N - 1 - k : k; for (const x of [c, c - 1]) if (!fixed(r, x)) bits.push(g[r][x] !== ((r + x) % 2 === 0) ? 1 : 0); } }
  const bytes = Array.from({ length: 70 }, (_, i) => parseInt(bits.slice(i * 8, i * 8 + 8).join(""), 2));
  const len = ((bytes[0] & 15) << 4) | (bytes[1] >> 4);
  const back = String.fromCharCode(...Array.from({ length: len }, (_, i) => ((bytes[i + 1] & 15) << 4) | (bytes[i + 2] >> 4)));
  const mul = (a, b) => { let o = 0; for (; b; b >>= 1) { if (b & 1) o ^= a; a <<= 1; if (a & 256) a ^= 0x11d; } return o; };
  let root = 1, clean = true;
  for (let e = 0; e < 15; e++) { if (bytes.reduce((s, b) => mul(s, root) ^ b, 0) !== 0) clean = false; root = mul(root, 2); }
  check("the square holds the address and the code, and its check bytes are right", back === text && clean, back);
  check("too long a text makes no square", squareOf("x".repeat(80)) === null);
}

/* ---- 3. what may cross */
check("moves are rebuilt; extras and bad numbers are dropped", JSON.stringify(fromPhone(JSON.stringify({ s: [{ k: "m", id: 1, pen: true, x: .5, y: .5, p: 3, b: 1, t: 5, run: "calc" }, { k: "zz" }], q: 2 }))) === JSON.stringify({ s: [{ k: "m", id: 1, pen: true, x: .5, y: .5, p: 1, b: 1, t: 5 }], q: 2 }));
check("only the wheel's keys, words and notes; anything else is nothing", fromPhone('{"press":"undo"}')?.press === "undo" && [`{"press":"delete"}`, `{"say":"run this"}`, `{"path":"C:/x"}`, "[]", "no", `{"notes":[{"id":"../x"}]}`].every((t) => fromPhone(t) === null));
check("a note's picture must be a picture", noteFrom({ id: "abcdef1", picture: "javascript:alert(1)" })?.picture === "" && noteFrom({ id: "abcdef1", picture: "data:image/jpeg;base64,AAAA" })?.picture.length > 0);
check("the phone only ever hands notes to a Tailscale address", pcFrom("#pc=100.101.102.103:47822") === "100.101.102.103:47822" && ["#pc=192.168.1.4:47822", "#pc=100.1.2.3:80", "#pc=evil.test:80", "#pc=100.101.102.103:47822/x"].every((h) => pcFrom(h) === null));

/* ---- 4. the door */
const tmp = mkdtempSync(join(tmpdir(), "penphone-")), PORT = await new Promise((ok) => { const s = net.createServer().listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => ok(p)); }); }), host = `127.0.0.1:${PORT}`;
writeFileSync(join(tmp, "lanes.json"), "{}");
const link = new PhoneLink({ stateDir: join(tmp, "state"), lanesFile: join(tmp, "lanes.json"), port: PORT, findIp: () => "127.0.0.1", testLoopback: true });
const knock = (o = {}) => new Promise((done) => {
  const s = net.connect(PORT, "127.0.0.1"), h = { host, origin: `http://${host}`, path: "/phone/pad/live", cookie: "", ...o };
  let got = ""; s.on("data", (d) => { got += d.toString("latin1"); if (got.includes("\r\n\r\n")) { done({ status: Number(got.split(" ")[1]), s, got }); } }); s.on("error", () => done({ status: 0 }));
  s.write(`GET ${h.path} HTTP/1.1\r\nHost: ${h.host}\r\nOrigin: ${h.origin}\r\nConnection: Upgrade\r\nUpgrade: websocket\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n${h.cookie ? `Cookie: ${h.cookie}\r\n` : ""}\r\n`);
});
try {
  check("drawing cannot be on while the phone link is off", link.setDraw(true).error && !link.draw);
  const st = await link.setOn(true);
  check("the link on does not turn drawing on", st.on && st.draw === false);
  const r = await fetch(`http://${host}/phone/pair`, { method: "POST", headers: { origin: `http://${host}`, "content-type": "application/json" }, body: JSON.stringify({ code: st.code }) });
  const cookie = r.headers.get("set-cookie").split(";")[0];
  check("paired, but drawing off: refused", (await knock({ cookie })).status === 403);
  link.setDraw(true);
  check("no key: refused", (await knock()).status === 401);
  check("another site's page: refused", (await knock({ cookie, origin: "https://evil.test" })).status === 403);
  check("a wrong Host: refused", (await knock({ cookie, host: `evil.test:${PORT}` })).status === 421);
  check("any other socket address: refused", (await knock({ cookie, path: "/phone/pad/else" })).status === 404);
  const ok = await knock({ cookie });
  check("the paired phone gets in, with the right handshake", ok.status === 101 && ok.got.includes("s3pPLMBiTxaQ9kYGzzhZRbK+xOo=") && link.state().phone);
  const shut = new Promise((d) => ok.s.on("close", () => d(true)));
  link.setDraw(false);
  check("turned off: the phone is cut off at once", await Promise.race([shut, new Promise((d) => setTimeout(() => d(false), 1500))]) && !link.state().phone);
  link.setDraw(true);
  await link.setOn(false);
  check("the link off takes drawing with it, and the kept file says so", !link.draw && JSON.parse(readFileSync(join(tmp, "state", "phone-link.json"), "utf8")).on === false);
  await link.setOn(true);
  check("the link on again: drawing stays off until pressed", link.draw === false);
} finally { await link.stop(); rmSync(tmp, { recursive: true, force: true }); }
console.log(fails ? `${fails} FAILED` : "all green");
process.exit(fails ? 1 : 0);
