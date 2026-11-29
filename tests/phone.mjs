#!/usr/bin/env node
/**
 * 📱 PHONE: J's phone view (`/phone`) shows what waits on him and a vote there lands as the round's answer, the same
 * way a Builder pick does (a `choose` press saved beside lanes.json, which the coordinator reads on his next message).
 *
 *   1. pure: `waitingOf` keeps open rounds, open checks and live chats (red first); `voteOf` sends a set's own question
 *      its answer, any other pick a choose press.
 *   2. a real Helper (this branch's, on a free port, on 127.0.0.1) with a temp lanes.json; the phone page at phone size
 *      reads it, shows the round's pictures, opens one full screen, and Pick B lands in console-presses.json; a tick
 *      on a check lands too; another origin is still refused.
 *
 *   npx next dev --webpack -p 3251
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/phone.mjs http://localhost:3251 [shots folder]
 *
 * Covers: src/features/phone/phone.ts, src/features/phone/PhonePage.tsx, src/app/phone/page.tsx, src/app/phone/layout.tsx
 */
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

let fails = 0, passes = 0;
const check = (what, ok, extra = "") => { if (ok) passes++; else fails++; console.log(`${ok ? "PASS" : "FAIL"} ${what}${extra && !ok ? `  (${extra})` : ""}`); };
const tryImport = async (p) => { try { return await import(p); } catch (e) { check(`${p} loads`, false, String(e?.message ?? e).split("\n")[0].slice(0, 140)); return null; } };
const URL_BASE = process.argv[2] ?? "http://localhost:3251";
const SHOTS = process.argv[3] ? resolve(process.argv[3]) : null;
const HERE = dirname(fileURLToPath(import.meta.url));

const ROUND = { id: "phone-test-1", lane: "phone", n: 1, at: "2026-11-28T04:00:00Z", title: "📱 Which look for the panel?", options: [{ key: "a", label: "Tree", picture: "handovers/open/t/a.png" }, { key: "b", label: "Grid", picture: "handovers/open/t/b.png", pick: true }, { key: "c", label: "Orbit", picture: "handovers/open/t/c.png" }] };
const DONE = { id: "phone-test-0", lane: "phone", n: 0, title: "An old round", chosen: "a", options: [{ key: "a", label: "Old", picture: "handovers/open/t/a.png" }] };
const FEED = {
  updated: "2026-11-28T04:00:00Z",
  decisions: [],
  coordinators: [{ id: "c36", name: "Coordinator 36", chats: [
    { id: "s-work", name: "Phone", code: "PHONE", emoji: "📱", state: "work", note: "Building the phone view.", last: "Tests next." },
    { id: "s-need", name: "Drive", code: "DRIVE", emoji: "🛞", state: "need", note: "Waits on your Merge press." },
    { id: "s-done", name: "Old", code: "OLD", emoji: "🪦", state: "done", note: "Finished." },
  ] }],
  iterations: [DONE, ROUND],
  checks: [{ id: "phone-check-1", lane: "phone", what: "The phone view on your phone", picture: "handovers/open/t/a.png" }],
  merges: [],
};

/* ------------------------------------------------------------ 1. pure */
const L = await tryImport("../src/features/agents/lanes.ts");
const P = await tryImport("../src/features/phone/phone.ts");
if (L && P) {
  const w = P.waitingOf(L.readFeed(FEED));
  check("1: only the open round waits (a chosen one is left out)", w.rounds.length === 1 && w.rounds[0].id === ROUND.id, w.rounds.map((r) => r.id).join());
  check("1: the open check waits", w.checks.length === 1 && w.checks[0].id === "phone-check-1");
  check("1: live chats, the one needing you first, finished ones left out", w.chats.map((c) => c.id).join() === "s-need,s-work" && w.chats[1].badge === "📱 PHONE" && w.chats[1].lines.length === 2, w.chats.map((c) => c.id).join());
  const plain = P.voteOf(w.rounds[0], "b");
  check("1: a pick is the Builder's own choose press", plain.path === "/lanes/press" && plain.body.kind === "choose" && plain.body.target === ROUND.id && plain.body.option === "b");
  const multi = L.readFeed({ ...FEED, decisions: [{ id: "q-shape", iteration: "m", question: "Shape?", options: [{ key: "a" }, { key: "b" }] }, { id: "q-set", iteration: "m", question: "Colour?", options: [{ key: "x" }, { key: "y" }] }], iterations: [{ id: "m", title: "M", options: ["a", "b", "x", "y"].map((k) => ({ key: k, label: k, picture: `handovers/open/t/${k}.png` })) }] }).rounds?.[0];
  const v = multi ? P.voteOf(multi, "y") : null;
  check("1: in a round of sets, a set with its own question gets the answer, as in the Builder", !!multi && L.isMultiSet(multi) && (v.path === "/lanes/answer" && v.body.id === "q-set" && v.body.answer === "y"), JSON.stringify(v));
}

/* ------------------------------------------------------------ 2. a real Helper and the phone page */
const tmp = mkdtempSync(join(tmpdir(), "phone-"));
const hand = join(tmp, "handovers"), file = join(hand, "lanes.json"), presses = join(hand, "console-presses.json");
mkdirSync(join(hand, "open", "t"), { recursive: true });
const PICS = resolve(HERE, "../../handovers/open/skilltree/round-1");
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");
["a", "b", "c"].forEach((k, i) => { const src = join(PICS, ["look-tree.png", "look-grid.png", "look-orbit.png"][i]); const to = join(hand, "open", "t", `${k}.png`); if (existsSync(src)) copyFileSync(src, to); else writeFileSync(to, PNG); });
writeFileSync(file, JSON.stringify(FEED, null, 2));

const Sv = await tryImport("../helper/server/server.ts");
const Pair = await tryImport("../helper/server/pairing.ts");
let pw = null;
try { pw = await import("playwright-core"); } catch { try { pw = await import("playwright"); } catch { /* no browser */ } }
if (Sv?.startHelperServer && Pair?.Pairing && pw) {
  const origin = new URL(URL_BASE).origin;
  const runner = { subscribe: () => () => {}, snapshot: () => [], submit: async () => ({}), control: async () => ({ ok: true }) };
  const h = await Sv.startHelperServer({ runner, pairing: new Pair.Pairing({ show() {} }), port: 0, builderOrigin: origin, lanes: { file, beats: join(tmp, "beats") }, pc: { read: async () => ({}), stop: async () => ({}), stopIdle: async () => ({}) } });
  const helper = `http://127.0.0.1:${h.port}`;
  const evil = await fetch(`${helper}/lanes/press`, { method: "POST", headers: { origin: "https://evil.test", "content-type": "application/json" }, body: JSON.stringify({ kind: "choose", target: ROUND.id, option: "c" }) });
  check("2: the Helper still refuses a vote from any other site", evil.status === 403 && !existsSync(presses));

  const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
  const browser = await pw.chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  /* The page asks 127.0.0.1:47821 (J's Helper); here it is the test's Helper, the request otherwise as sent (its Origin too). */
  await ctx.route("http://127.0.0.1:47821/**", async (r) => {
    const u = r.request().url().replace("http://127.0.0.1:47821", helper);
    try { const res = await r.fetch({ url: u }); await r.fulfill({ response: res }); } catch { await r.abort(); }
  });
  /* The dev Builder's own /api/lanes reads this PC's real lanes.json: off, so the page uses the Helper door as on the live site. */
  await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 404, body: "" }));
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e.message)));
  const res = await page.goto(`${URL_BASE}/phone`, { waitUntil: "domcontentloaded" });
  check("2: /phone opens", res?.status() === 200, String(res?.status()));
  await page.waitForSelector('[data-phone-reach="ok"]', { timeout: 30000 }).catch(() => {});
  check("2: the page reached the PC's Helper", await page.locator('[data-phone-reach="ok"]').count() === 1);
  check("2: one round waits, its three pictures side by side", (await page.locator("[data-phone-round]").count()) === 1 && (await page.locator(`[data-phone-round="${ROUND.id}"] [data-phone-option]`).count()) === 3);
  await page.waitForFunction(() => [...document.querySelectorAll("[data-phone-option] img")].every((i) => i.complete && i.naturalWidth > 0), null, { timeout: 15000 }).catch(() => {});
  check("2: the pictures load through the Helper", await page.evaluate(() => [...document.querySelectorAll("[data-phone-option] img")].every((i) => i.naturalWidth > 0)));
  check("2: nothing wider than the phone (the strip swipes inside itself)", await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  const big = await page.locator('[data-phone-option="a"] img').boundingBox();
  check("2: a picture is big: most of the phone's width", !!big && big.width >= 390 * 0.75, JSON.stringify(big));
  if (SHOTS) { mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: join(SHOTS, "1-rounds.png") }); }
  await page.locator('[data-phone-option="b"] button').first().click();
  check("2: a press opens it full screen", await page.locator("[data-phone-full]").count() === 1);
  if (SHOTS) await page.screenshot({ path: join(SHOTS, "2-full.png") });
  await page.locator('[data-phone-full] button[aria-label="Close"]').click();
  check("2: × closes full screen", await page.locator("[data-phone-full]").count() === 0);

  /* Red to green: the vote. */
  await page.locator('[data-phone-pick="b"]').click();
  await page.waitForSelector("[data-phone-said]", { timeout: 8000 }).catch(() => {});
  const rows = existsSync(presses) ? JSON.parse(readFileSync(presses, "utf8")) : [];
  const vote = rows.find((x) => x.kind === "choose");
  check("2: Pick B on the phone lands as the round's answer (a choose press beside lanes.json)", !!vote && vote.target === ROUND.id && vote.option === "b" && vote.from === "builder", JSON.stringify(rows));
  check("2: the phone says it was sent", (await page.locator('[data-phone-said="ok"]').count()) === 1);
  const lanesAfter = JSON.parse(readFileSync(file, "utf8"));
  check("2: lanes.json itself is untouched by the vote", JSON.stringify(lanesAfter) === JSON.stringify(FEED));

  await page.locator('[data-phone-fold="checks"] > button').click();
  await page.locator('[data-phone-tick="phone-check-1"]').click();
  await page.waitForFunction(() => document.querySelector('[data-phone-tick="phone-check-1"]')?.textContent === "Ticked", null, { timeout: 8000 }).catch(() => {});
  const rows2 = existsSync(presses) ? JSON.parse(readFileSync(presses, "utf8")) : [];
  check("2: Looks right on a check lands as the Builder's tick", rows2.some((x) => x.kind === "check" && x.target === "phone-check-1"));
  await page.locator('[data-phone-fold="chats"] > button').click();
  check("2: chats show, the one needing you first", (await page.locator("[data-phone-chat]").first().getAttribute("data-phone-chat")) === "s-need" && (await page.locator("[data-phone-chat]").count()) === 2);
  if (SHOTS) await page.screenshot({ path: join(SHOTS, "3-chats.png") });
  check("2: no page errors", errors.length === 0, errors.join(" | ").slice(0, 200));
  await browser.close();
  await h.close();
} else check("2: a Helper and a browser to test with", false, "helper or playwright did not load");
rmSync(tmp, { recursive: true, force: true });

console.log(`\n${passes} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
