#!/usr/bin/env node
/**
 * 📱 PHONE 2: J's phone reaches this PC on its Tailscale address only, behind a pairing code, read and vote only.
 * 127.0.0.1 stands in for the Tailscale address (the link's `testLoopback`).
 *
 *   1. pure: only a Tailscale address (100.64.0.0/10) may be bound; 0.0.0.0, ::, the home Wi-Fi and (outside a test)
 *      127.0.0.1 are refused before listen; the address is read from `tailscale ip -4`.
 *   2. the link: off by default (nothing listens); J's switch through the Helper's Builder route turns it on with a
 *      code; no key = refused (feed, pictures, vote); wrong Host and other-origin writes refused; the code pairs once;
 *      with the key the rounds list and a vote lands as a choose press; off forgets the key.
 *      Several devices at once, each with its own key; the fifth sends the oldest away; off forgets them all. Notes:
 *      left and read with a key only, answers beside them, and no chat is spoken to.
 *   3. the phone page in a phone-sized browser: type the code, Pick B, the vote lands.
 *
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/phone2.mjs [shots folder]
 *
 * Covers: helper/server/phone.ts, helper/server/phonePage.ts, helper/server/pairing.ts, helper/server/server.ts, src/features/phone/PhonePage.tsx
 */
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

let fails = 0, passes = 0;
const check = (what, ok, extra = "") => { if (ok) passes++; else fails++; console.log(`${ok ? "PASS" : "FAIL"} ${what}${extra && !ok ? `  (${extra})` : ""}`); };
const tryImport = async (p) => { try { return await import(p); } catch (e) { check(`${p} loads`, false, String(e?.message ?? e).split("\n")[0].slice(0, 160)); return null; } };
const SHOTS = process.argv[2] ? resolve(process.argv[2]) : null;
const HERE = dirname(fileURLToPath(import.meta.url));

const P = await tryImport("../helper/server/phone.ts");
if (!P) { console.log(`\n${passes} passed, ${fails} failed`); process.exit(1); }

/* ------------------------------------------------------------ 1. pure */
check("1: a Tailscale address may be bound", P.bindAllowed("100.101.102.103") && P.bindAllowed("100.64.0.1") && P.bindAllowed("100.127.255.254"));
check("1: anything else is refused: 0.0.0.0, ::, home Wi-Fi, 100.63/100.128, 127.0.0.1 outside a test", ["0.0.0.0", "::", "192.168.1.20", "10.0.0.5", "100.63.1.1", "100.128.0.1", "127.0.0.1", "localhost", ""].every((a) => !P.bindAllowed(a)));
check("1: 127.0.0.1 only when a test stands it in", P.bindAllowed("127.0.0.1", true) && !P.bindAllowed("0.0.0.0", true));
check("1: the address comes from `tailscale ip -4`", P.tailscaleIp(() => "100.88.1.2\n") === "100.88.1.2" && P.tailscaleIp(() => null) === null && P.tailscaleIp(() => "192.168.1.4\n") === null);

const tmp = mkdtempSync(join(tmpdir(), "phone2-"));
const hand = join(tmp, "handovers"), lanesFile = join(hand, "lanes.json"), presses = join(hand, "console-presses.json"), state = join(tmp, "state");
mkdirSync(join(hand, "open", "t"), { recursive: true });
const PICS = resolve(HERE, "../../handovers/open/skilltree/round-1");
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");
["a", "b", "c"].forEach((k, i) => { const src = join(PICS, ["look-tree.png", "look-grid.png", "look-orbit.png"][i]); const to = join(hand, "open", "t", `${k}.png`); if (existsSync(src)) copyFileSync(src, to); else writeFileSync(to, PNG); });
writeFileSync(join(hand, "secret.png"), PNG);
const ROUND = { id: "p2-round", title: "📱 Which look?", options: ["a", "b", "c"].map((k) => ({ key: k, label: `Look ${k}`, picture: `handovers/open/t/${k}.png` })) };
const FEED = { decisions: [], iterations: [{ id: "p2-old", title: "Old", chosen: "a", options: [{ key: "a", picture: "handovers/open/t/a.png" }] }, ROUND],
  checks: [{ id: "p2-check", what: "The phone page", picture: "handovers/open/t/a.png" }],
  coordinators: [{ id: "c", chats: [{ id: "s1", name: "Phone", code: "PHONE", emoji: "📱", state: "work", note: "Building." }, { id: "s2", name: "Old", state: "done" }] }] };
writeFileSync(lanesFile, JSON.stringify(FEED));

/* ------------------------------------------------------------ 1b. a bad address never binds */
const bad = new P.PhoneLink({ stateDir: join(tmp, "bad"), lanesFile, port: 47931, findIp: () => "0.0.0.0", testLoopback: true });
const badOn = await bad.setOn(true);
check("1: a link handed 0.0.0.0 refuses to listen and stays off", !badOn.on && /only a Tailscale address/.test(badOn.error ?? ""), JSON.stringify(badOn));
const none = new P.PhoneLink({ stateDir: join(tmp, "none"), lanesFile, port: 47932, findIp: () => null });
const noneOn = await none.setOn(true);
check("1: with no Tailscale on the PC, on says so and stays off", !noneOn.on && /Tailscale isn't on this PC/.test(noneOn.error ?? ""));

/* ------------------------------------------------------------ 2. the link through the Helper */
const PORT = 47933, at = `http://127.0.0.1:${PORT}`;
const link = new P.PhoneLink({ stateDir: state, lanesFile, port: PORT, findIp: () => "127.0.0.1", testLoopback: true });
const Sv = await tryImport("../helper/server/server.ts");
const Pair = await tryImport("../helper/server/pairing.ts");
const runner = { subscribe: () => () => {}, snapshot: () => [], submit: async () => ({}), control: async () => ({ ok: true }) };
const h = await Sv.startHelperServer({ runner, pairing: new Pair.Pairing({ show() {} }), port: 0, lanes: { file: lanesFile, beats: join(tmp, "beats") }, phone: link });
const B = Sv.BUILDER_ORIGIN, helper = `http://127.0.0.1:${h.port}`;
const builder = async (path, body) => { const r = await fetch(`${helper}${path}`, { method: body ? "POST" : "GET", headers: { origin: B, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined }); return { status: r.status, cors: r.headers.get("access-control-allow-origin"), j: await r.json().catch(() => null) }; };
const reach = async () => { try { await fetch(`${at}/phone`); return true; } catch { return false; } };

const first = await builder("/phone/link");
check("2: off by default: the Builder reads it off and nothing listens on the phone port", first.status === 200 && first.j.on === false && first.cors === B && !(await reach()), JSON.stringify(first.j));
check("2: only the Builder may switch it (another site is refused)", (await fetch(`${helper}/phone/switch`, { method: "POST", headers: { origin: "https://evil.test", "content-type": "application/json" }, body: '{"on":true}' })).status === 403 && !(await reach()));
const on = await builder("/phone/switch", { on: true });
check("2: J's switch turns it on, at the address, with a 6-digit code", on.status === 200 && on.j.on && on.j.url === `${at}/phone` && /^\d{6}$/.test(on.j.code ?? ""), JSON.stringify(on.j));
const code = on.j.code;

const phone = async (path, init = {}) => { const r = await fetch(`${at}${path}`, { method: init.method ?? "GET", headers: { ...(init.cookie ? { cookie: init.cookie } : {}), ...(init.origin ? { origin: init.origin } : {}), ...(init.host ? { host: init.host } : {}), ...(init.body ? { "content-type": "application/json" } : {}) }, body: init.body ? JSON.stringify(init.body) : undefined }); return { status: r.status, cookie: r.headers.get("set-cookie"), type: r.headers.get("content-type"), j: r.headers.get("content-type")?.includes("json") ? await r.json().catch(() => null) : null }; };
check("2: the page shell opens (no data in it)", (await phone("/phone")).type?.startsWith("text/html"));
check("2: no key: the feed is refused", (await phone("/phone/feed")).status === 401);
check("2: no key: a picture is refused", (await phone("/phone/file/open/t/a.png")).status === 401);
check("2: no key: a vote is refused and nothing is written", (await phone("/phone/vote", { method: "POST", origin: at, body: { round: ROUND.id, option: "b" } })).status === 401 && !existsSync(presses));
check("2: a write from another origin is refused", (await phone("/phone/pair", { method: "POST", origin: "https://evil.test", body: { code } })).status === 403);
const wrong = await phone("/phone/pair", { method: "POST", origin: at, body: { code: code === "000000" ? "111111" : "000000" } });
check("2: a wrong code is refused", wrong.status === 403 && !wrong.cookie);
const paired = await phone("/phone/pair", { method: "POST", origin: at, body: { code } });
const cookie = (paired.cookie ?? "").split(";")[0];
check("2: the right code pairs: an HttpOnly, SameSite=Strict key", paired.status === 200 && /HttpOnly/.test(paired.cookie ?? "") && /SameSite=Strict/.test(paired.cookie ?? "") && cookie.startsWith("polio_phone="), paired.cookie);
check("2: the code is good once", (await phone("/phone/pair", { method: "POST", origin: at, body: { code } })).status === 403);
const feed = await phone("/phone/feed", { cookie });
check("2: with the key, the open round is listed (the chosen one is not), the check, the live chat", feed.status === 200 && feed.j.rounds.length === 1 && feed.j.rounds[0].id === ROUND.id && feed.j.rounds[0].options.length === 3 && feed.j.checks.length === 1 && feed.j.chats.length === 1, JSON.stringify(feed.j).slice(0, 200));
check("2: with the key, the round's picture loads", (await phone("/phone/file/open/t/b.png", { cookie })).status === 200);
check("2: a file no round names stays out, even with the key", (await phone("/phone/file/secret.png", { cookie })).status === 404 && (await phone("/phone/file/lanes.json", { cookie })).status === 404);
check("2: wrong Host is refused (no DNS rebinding)", (await new Promise((res) => import("node:http").then(({ request }) => { const q = request({ host: "127.0.0.1", port: PORT, path: "/phone/feed", headers: { host: "evil.test", cookie } }, (r) => { r.resume(); res(r.statusCode); }); q.on("error", () => res(0)); q.end(); }))) === 421);
check("2: a vote without the page's Origin is refused", (await phone("/phone/vote", { method: "POST", cookie, body: { round: ROUND.id, option: "b" } })).status === 403 && !existsSync(presses));
check("2: an option the round doesn't have is refused", (await phone("/phone/vote", { method: "POST", cookie, origin: at, body: { round: ROUND.id, option: "z" } })).status === 400);
const voted = await phone("/phone/vote", { method: "POST", cookie, origin: at, body: { round: ROUND.id, option: "b" } });
const rows = existsSync(presses) ? JSON.parse(readFileSync(presses, "utf8")) : [];
check("2: with the key, Pick B lands as the round's answer (the Builder's choose press)", voted.status === 200 && rows.length === 1 && rows[0].kind === "choose" && rows[0].target === ROUND.id && rows[0].option === "b", JSON.stringify(rows));
check("2: the voted round leaves the phone's list; lanes.json untouched", (await phone("/phone/feed", { cookie })).j.rounds.length === 0 && readFileSync(lanesFile, "utf8") === JSON.stringify(FEED));
check("2: no other route: no prompts", (await phone("/phone/say", { method: "POST", cookie, origin: at, body: { text: "hi" } })).status === 404 && (await phone("/lanes", { cookie })).status === 404);

/* ---- a laptop beside the phone */
const stateFile = join(state, "phone-pairing.json"), keys = [cookie], codes = [];
const pairNext = async () => { const c = (await builder("/phone/code", {})).j.code; codes.push(c); const r = await phone("/phone/pair", { method: "POST", origin: at, body: { code: c } }); keys.push((r.cookie ?? "").split(";")[0]); return r; };
const reads = async (k) => (await phone("/phone/feed", { cookie: k })).status === 200;
const second = await pairNext();
check("2: a second device pairs with its own code and key, and the first keeps working", second.status === 200 && keys[1] !== keys[0] && await reads(keys[0]) && await reads(keys[1]) && (await builder("/phone/link")).j.devices === 2);
check("2: the second code is good once too", (await phone("/phone/pair", { method: "POST", origin: at, body: { code: codes[0] } })).status === 403);
await pairNext(); await pairNext();
check("2: four devices at once", (await Promise.all(keys.map(reads))).every(Boolean) && (await builder("/phone/link")).j.devices === 4);
const again = new P.PhoneLink({ stateDir: state, lanesFile, port: 47934, findIp: () => null });
check("2: only the keys' SHA-256s are on disk, and all four are known after a restart", JSON.parse(readFileSync(stateFile, "utf8")).sha256s.length === 4 && keys.every((k) => !readFileSync(stateFile, "utf8").includes(k.split("=")[1])) && keys.every((k) => again.pairing.check(k.split("=")[1])));
await pairNext();
check("2: a fifth sends the oldest away, and only it", !(await reads(keys[0])) && (await Promise.all(keys.slice(1).map(reads))).every(Boolean) && (await builder("/phone/link")).j.devices === 4);
let clock = 1_000_000, shown = "";
const lock = new Pair.Pairing({ show: (c) => { shown = c; }, now: () => clock, max: Pair.DEVICES });
const not = () => (shown === "000000" ? "111111" : "000000");
lock.start(); clock += Pair.CODE_MS + 1;
check("2: a code is dead after five minutes", !lock.finish(shown).ok);
lock.start(); for (let i = 0; i < 5; i++) lock.finish(not());
check("2: five wrong codes lock pairing, the right one too, for ten minutes", !lock.finish(shown).ok && !lock.start().ok && (clock += Pair.LOCK_MS + 1, lock.start().ok) && lock.finish(shown).ok);

/* ---- notes that interrupt no one */
const laptop = keys[4], before = readFileSync(presses, "utf8"), note = (init) => phone("/phone/notes", { method: "POST", origin: at, body: { text: "x" }, ...init });
check("2: notes: no key, no reading and no writing", (await phone("/phone/notes")).status === 401 && (await note({})).status === 401 && (await note({ cookie: keys[0] })).status === 401);
check("2: notes: a write from another page or with no Origin is refused", (await note({ cookie: laptop, origin: "https://evil.test" })).status === 403 && (await note({ cookie: laptop, origin: undefined })).status === 403);
check("2: notes: nothing and not-words are refused; the file is as it was", (await note({ cookie: laptop, body: { text: "  " } })).status === 400 && (await note({ cookie: laptop, body: { text: 5 } })).status === 400 && readFileSync(presses, "utf8") === before);
const LONG = `Make the helicopter bay wider.\nThen the doors. ${"é long ".repeat(2000)}end`;
const kept = await note({ cookie: laptop, body: { text: LONG, kind: "say", target: "s1" } });
const row = JSON.parse(readFileSync(presses, "utf8")).at(-1);
check("2: notes: a long one lands whole, as a note for no chat, whatever the device asks for", kept.status === 200 && row.kind === "note" && row.target === P.NOTE_TO && row.text === LONG && row.at === kept.j.at, JSON.stringify(row).slice(0, 200));
const other = await phone("/phone/notes", { cookie: keys[2] });
check("2: notes: the other device reads it, waiting", other.status === 200 && other.j.notes[0].text === LONG && other.j.notes[0].read === false && !other.j.notes[0].reply && other.j.notes.length === 1, JSON.stringify(other.j).slice(0, 200));
const ANSWER = `The bay is 12 wide now. ${"More of it. ".repeat(60)}Done.`;
writeFileSync(join(hand, "note-answers.json"), JSON.stringify({ notes: [{ n: 1, at: row.at, answer: "Queued", done: false, answeredAt: "2026-12-27T10:00:00Z", by: "C1" }, { n: 2, at: row.at, answer: ANSWER, done: true, answeredAt: "2026-12-27T11:00:00Z", by: "C1" }] }));
const answered = (await phone("/phone/notes", { cookie: laptop })).j.notes[0];
check("2: notes: its last answer comes back whole", answered.reply === ANSWER && answered.done && answered.repliedAt === "2026-12-27T11:00:00Z", JSON.stringify(answered).slice(-300));
writeFileSync(join(hand, "note-answers.json"), '{"notes": [');
check("2: notes: a half-written file says so instead of losing the list", (await phone("/phone/notes", { cookie: laptop })).status === 503);
rmSync(join(hand, "note-answers.json"));

const off = await builder("/phone/switch", { on: false });
check("2: off closes the phone port", off.j.on === false && !(await reach()));
await builder("/phone/switch", { on: true });
check("2: on again, every old key is forgotten", (await Promise.all(keys.map(reads))).every((x) => !x) && (await builder("/phone/link")).j.devices === 0);

/* ------------------------------------------------------------ 3. the page on a phone */
writeFileSync(presses, "[]");
let pw = null;
try { pw = await import("playwright-core"); } catch { try { pw = await import("playwright"); } catch { /* none */ } }
if (pw) {
  const code2 = (await builder("/phone/link")).j.code;
  const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
  const browser = await pw.chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e.message)));
  await page.goto(`${at}/phone`);
  await page.waitForSelector("#pair.on", { timeout: 8000 }).catch(() => {});
  check("3: unpaired, the page asks for the code and shows nothing else", await page.locator("#pair.on").count() === 1 && await page.locator("[data-phone-round]").count() === 0);
  if (SHOTS) { mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: join(SHOTS, "1-code.png") }); }
  await page.fill("#code", code2);
  await page.click("#pairgo");
  await page.waitForSelector("[data-phone-round]", { timeout: 8000 }).catch(() => {});
  /* The round was voted on in part 2: put a fresh one up. */
  writeFileSync(lanesFile, JSON.stringify({ ...FEED, iterations: [{ ...ROUND, id: "p2-round-2" }] }));
  await page.reload();
  await page.waitForSelector('[data-phone-round="p2-round-2"]', { timeout: 10000 }).catch(() => {});
  check("3: paired, the round shows with its three pictures", await page.locator('[data-phone-round="p2-round-2"] [data-phone-option]').count() === 3);
  await page.waitForFunction(() => [...document.querySelectorAll("[data-phone-option] img")].every((i) => i.complete && i.naturalWidth > 0), null, { timeout: 8000 }).catch(() => {});
  check("3: the pictures load", await page.evaluate(() => [...document.querySelectorAll("[data-phone-option] img")].every((i) => i.naturalWidth > 0)));
  check("3: nothing wider than the phone", await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  if (SHOTS) await page.screenshot({ path: join(SHOTS, "2-rounds.png") });
  await page.locator('[data-phone-option="c"] .pic').click();
  check("3: a press opens it full screen", await page.locator("#full.on").count() === 1);
  await page.locator("#full .x").click();
  await page.locator('[data-phone-pick="b"]').click();
  await page.waitForSelector('[data-phone-said="ok"]', { timeout: 8000 }).catch(() => {});
  const r3 = JSON.parse(readFileSync(presses, "utf8"));
  check("3: Pick B on the phone lands as the round's answer", r3.some((x) => x.kind === "choose" && x.target === "p2-round-2" && x.option === "b"), JSON.stringify(r3));
  if (SHOTS) await page.screenshot({ path: join(SHOTS, "3-sent.png") });
  await page.locator("[data-pn-open]").click();
  await page.locator("#pn textarea").fill("Paint the door <b>red</b>");
  await page.locator("[data-pn-send]").click();
  await page.waitForSelector("[data-pn-note]", { timeout: 8000 }).catch(() => {});
  const left = JSON.parse(readFileSync(presses, "utf8")).at(-1);
  check("3: a note left on the page is kept, listed as he wrote it, and the box is empty", left.kind === "note" && left.text === "Paint the door <b>red</b>" && await page.locator("[data-pn-note] p").first().textContent() === left.text && await page.locator("#pn textarea").inputValue() === "");
  check("3: the notes sheet fits the phone", await page.evaluate(() => { const r = document.querySelector("#pn").getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight + 1 && [...document.querySelectorAll("#pn button")].every((b) => b.offsetWidth >= 44 && b.offsetHeight >= 44); }));
  if (SHOTS) await page.screenshot({ path: join(SHOTS, "4-notes.png") });
  check("3: no page errors", errors.length === 0, errors.join(" | "));
  await browser.close();
} else check("3: a browser to test with", false);

await link.stop();
await h.close();
rmSync(tmp, { recursive: true, force: true });
console.log(`\n${passes} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
