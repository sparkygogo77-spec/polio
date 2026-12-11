#!/usr/bin/env node
/**
 * ❓ SANDQ (J, 10 Dec 2026): a model's or animation's questions answered inside the sandbox, kept apart from the
 * animations, with a check box for finished; nothing leaves until he ticks it.
 *
 *   node --import file:///C:/Users/Josh/Downloads/New%20folder/shared/pw-args.mjs tests/sandq.mjs http://localhost:3303
 *
 * A (no server):
 *  1. held answers read back safely; Pick flips, a rating replaces, a ticked take is not changed;
 *  2. a question he started stays when the feed drops it ("bring this question back"), leaves when every take is ticked;
 *  3. the question chip carries its chat's icon and its own line in the send.
 * B (the Builder's sandbox; skips without J's takes):
 *  4. the sandbox's own Questions: the questions on one side, every animation on the other as one icon button, no pictures;
 *  5. the check box shows only on hover, and an unticked animation glows red on hover;
 *  6. pressing an animation brings it into the world and its info shows; Pick and a rating are held (nothing sent);
 *  7. 💬 puts the question's chat icon as a chip in the sandbox's prompt;
 *  8. the tick sends the held answer (one verdict press), the question stays while a take is unticked;
 *  9. the feed drops the round after that one pick: the question comes back, marked so;
 * 10. ticking the last take (no answer) sends "checked for testing"; the question moves to Finished.
 * Red on base: no SandQuestions.
 *
 * Covers: src/features/hub/sandui/SandQuestions.tsx, src/features/hub/sandui/holdRules.ts, src/features/hub/sandui/mentions.ts, src/features/hub/sandui/Questions.tsx, src/features/hub/BehaviourPane.tsx
 */
import fs from "node:fs";
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
const ROOT = new URL("..", import.meta.url);
const has = fs.existsSync(new URL("src/features/hub/sandui/holdRules.ts", ROOT)) && fs.existsSync(new URL("src/features/hub/sandui/SandQuestions.tsx", ROOT));
check("0. the sandbox's Questions holds answers until ticked (hub/sandui/SandQuestions)", has);
if (!has) process.exit(done());

const H = await import(new URL("src/features/hub/sandui/holdRules.ts", ROOT).href);
const M = await import(new URL("src/features/hub/sandui/mentions.ts", ROOT).href);

const bad = H.readHold('{"held":{"q\\u0001a":{"level":"nope","score":42,"checked":5},"x":3},"snaps":{"s":{"id":"s","takes":[]},"t":{"no":1}}}');
let st = { held: {}, snaps: {} };
st = H.hold(st, "q", "a", { pick: true });
const picked = st.held[H.holdKey("q", "a")]?.level;
st = H.hold(st, "q", "a", { score: 3 });
const both = st.held[H.holdKey("q", "a")];
st = H.hold(st, "q", "a", { pick: true });
const unpicked = st.held[H.holdKey("q", "a")];
st = H.hold(st, "q", "b", { score: 8 });
const ticked = H.tick(st, "q", "b", true, 99);
const frozen = H.hold(ticked, "q", "b", { score: 1 });
check("1. held answers read back safely; Pick flips, a rating replaces, a ticked take is not changed",
  bad.held[H.holdKey("q", "a")].checked === 5 && !bad.held[H.holdKey("q", "a")].level && !bad.held[H.holdKey("q", "a")].score && !bad.snaps.t && !!bad.snaps.s && H.readHold("{bad").snaps && picked === "pick" && both.level === "pick" && both.score === 3 && unpicked.level === "bad" && unpicked.score === 3 && st.held[H.holdKey("q", "b")].level === "again" && frozen === ticked,
  JSON.stringify({ bad, both, unpicked }));

const snap = { id: "r1", kind: "round", title: "Wasp attacks", who: "WASP", emoji: "🐝", at: 1000, takes: [{ key: "a", label: "sting", name: "wasp_a", url: "u/a", vkey: "r1" }, { key: "b", label: "dive", name: "wasp_b", url: "u/b", vkey: "r1" }] };
const other = { ...snap, id: "r2", title: "untouched", takes: [{ ...snap.takes[0] }] };
let s2 = H.remember({ held: {}, snaps: {} }, [snap, other]);
const liveBoth = H.shown(s2, [snap, other], 2000).map((x) => x.snap.id).join();
s2 = H.hold(s2, "r1", "a", { pick: true });
s2 = H.tick(s2, "r1", "a", true, 1500);
const dropped = H.shown(s2, [], 2000);
const s3 = H.tick(s2, "r1", "b", true, 1600);
check("2. a question he started stays when the feed drops it, untouched ones go, a finished one moves to Finished",
  liveBoth === "r1,r2" && dropped.length === 1 && dropped[0].snap.id === "r1" && dropped[0].back === true && H.shown(s3, [], 2000).length === 0 && H.done(s3, 2000).map((x) => x.id).join() === "r1" && H.picksOf(s3, snap).map((t) => t.key).join() === "a" && H.unticked(s2, dropped) === 1,
  JSON.stringify(dropped));
const lines = M.mentionLines([{ id: "1", what: H.chipWhat(snap), kind: "question", size: "", where: "", icon: "🐝", line: H.chipLine(snap, snap.takes[1]) }]);
check("3. the question chip carries its chat's icon and its own line", lines === 'About the open question 🐝 WASP (r1): "Wasp attacks", take B dive' && H.checkedNote(snap, snap.takes[1]).includes("Checked for testing"), lines);

/* ------------------------------------------------------------------------------------------- B: the Builder */
const BASE = (process.argv[2] ?? "").replace(/\/$/, "");
if (!BASE) { console.log("(B skipped: no Builder URL)"); process.exit(done()); }
const LIVE = "C:/Users/Josh/Documents/LanternLive/creatures/croc/";
if (!fs.existsSync(LIVE + "croc_r1_t1.glb") || !fs.existsSync(LIVE + "croc_r3_t1.glb")) { console.log("B SKIP: J's takes are not on this PC (LanternLive)"); process.exit(done()); }
const { chromium } = await import("playwright-core");
const { readBoard, seedBoard } = await import("./lib/board.mjs");
const HELPER = "http://127.0.0.1:47821";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
page.setDefaultTimeout(180_000);
const press = (sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) throw new Error("not there: " + s); e.click(); }, sel);
const presses = [], errs = [];
page.on("pageerror", (e) => { if (errs.length < 6) errs.push(e.message.slice(0, 300)); });
const RID = "sandq-test-round";
let dropRound = false;
const ROUND = { id: RID, lane: "sandq", title: "SANDQ test: two croc animations", pick: "", chosen: "", sets: [], at: new Date().toISOString(),
  options: [{ key: "a", label: "croc r2", glb: `${LIVE}croc_r2_t1.glb`, model: "croc_r2_t1" }, { key: "b", label: "croc r3", glb: `${LIVE}croc_r3_t1.glb`, model: "croc_r3_t1" }] };
const seen = { api: 0, helper: 0 };
const withRound = (rounds) => [...(dropRound ? [] : [ROUND]), ...(rounds ?? []).filter((x) => x.id !== RID)];
await page.route(/\/api\/lanes(\?.*)?$/, async (route) => { try { const r = await route.fetch(); const j = await r.json(); seen.api++; if (j?.feed) j.feed.iterations = withRound(j.feed.iterations); await route.fulfill({ response: r, json: j }); } catch { await route.continue(); } });
await page.route(`${HELPER}/**`, async (route) => {
  const req = route.request(), url = new URL(req.url());
  const cors = { "access-control-allow-origin": "*", "content-type": "application/json" };
  /* nothing from this test reaches the coordinator: every press and answer is caught here */
  if (req.method() === "POST" && /^\/lanes\/(press|answer)/.test(url.pathname)) { presses.push({ path: url.pathname, body: req.postDataJSON?.() ?? req.postData() }); return route.fulfill({ status: 200, headers: cors, body: '{"ok":true,"at":"t"}' }); }
  try {
    const r = await fetch(req.url(), { method: req.method(), headers: { Origin: "https://polio-two.vercel.app" } });
    let body = Buffer.from(await r.arrayBuffer());
    if (url.pathname === "/lanes" && r.ok) { seen.helper++; const j = JSON.parse(body.toString()); j.feed.iterations = withRound(j.feed.iterations); body = Buffer.from(JSON.stringify(j)); }
    await route.fulfill({ status: r.status, headers: { ...cors, "content-type": r.headers.get("content-type") ?? "application/octet-stream" }, body });
  } catch { await route.abort(); }
});
const shot = (n) => (process.env.SHOTS ? page.screenshot({ path: `${process.env.SHOTS}/${n}.png` }).catch(() => {}) : null);
const W = '[data-sandui-window="questions"]';
const TA = `[data-sandq-take="${RID}:a"]`, TB = `[data-sandq-take="${RID}:b"]`;
try {
  for (let t = Date.now(); ; ) { try { await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 }); break; } catch (e) { if (Date.now() - t > 240_000) throw e; await page.waitForTimeout(3000); } }
  await seedBoard(page, readBoard("pst"));
  await page.evaluate(() => { try { for (const k of ["polio.sandbox.sizes.v1", "polio.sandbox.v1", "polio.sandbox.ui.v1", "polio.sandbox.mentions.v1", "polio.sandbox.questions.held.v1", "polio.verdicts"]) localStorage.removeItem(k); } catch { /* fresh */ } });
  await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
  await page.waitForFunction(() => { if (window.__floatModels?.view) return true; window.__home?.leave?.(); return false; }, null, { timeout: 300_000, polling: 2000 });
  await page.waitForTimeout(1500);
  const id = await page.evaluate(() => window.__floatModels.sandbox([{ name: "croc_r1_t1", url: "http://127.0.0.1:47821/projects/model?project=lanterns&path=" + encodeURIComponent("creatures/croc/croc_r1_t1.glb"), ext: "glb" }]));
  await page.waitForFunction((i) => { const s = window.__floatModels.sandboxState(i); return s && s.mainAt ? s : null; }, id, { timeout: 150_000, polling: 1000 }).catch(() => {});
  await page.waitForFunction(() => !!window.__sandui, null, { timeout: 60_000 }).catch(() => {});
  await page.waitForTimeout(2000);

  await press("[data-sandui-foot-interfaces]");
  await press('[data-sandui-open="questions"]');
  await page.waitForSelector(`${W} [data-sandui-drop-in="questions"]`, { timeout: 60_000 });
  await press('[data-sandui-drop-in="questions"]');
  await page.waitForSelector(`${W} [data-sandui-question="${RID}"]`, { timeout: 120_000 }).catch(() => {});
  const lay = await page.evaluate(([w, rid]) => { const el = document.querySelector(w); if (!el) return null; const q = el.querySelector(`[data-sandui-question="${rid}"]`); const anim = el.querySelector("[data-sandq-animations]"); return { owner: el.getAttribute("data-owner"), q: !!q, takesInQ: q ? q.querySelectorAll("[data-sandq-take]").length : -1, inAnim: anim ? anim.querySelectorAll(`[data-sandq-take^="${rid}:"]`).length : 0, imgs: el.querySelectorAll("img").length, apart: !!el.querySelector("[data-sandq-questions]") && !el.querySelector("[data-sandq-questions] [data-sandq-animations]"), ids: [...el.querySelectorAll("[data-sandui-question]")].map((x) => x.getAttribute("data-sandui-question")).slice(0, 8), text: el.textContent.slice(0, 300) }; }, [W, RID]);
  if (!lay?.q) console.log("feed seen by the test:", JSON.stringify(seen));
  check("4. the sandbox's own Questions: questions on one side, every animation on the other as one icon button, no pictures",
    lay?.owner === "sandbox" && lay.q && lay.takesInQ === 0 && lay.inAnim === 2 && lay.imgs === 0 && lay.apart, JSON.stringify(lay));
  await shot("1-questions");

  const boxOf = (sel) => page.evaluate((s) => { const t = document.querySelector(s); const b = t?.parentElement?.querySelector("[data-sandq-tick]"); return t && b ? { box: getComputedStyle(b).opacity, glow: getComputedStyle(t).boxShadow } : null; }, sel);
  await page.mouse.move(5, 5);
  const off = await boxOf(TA);
  await page.hover(TA);
  await page.waitForTimeout(250);
  const on = await boxOf(TA);
  check("5. the check box shows only on hover; an unticked animation glows red on hover", off?.box === "0" && on?.box === "1" && /rgb\(255, (77|60)/.test(on.glow) && !/rgb\(255, (77|60)/.test(off.glow), `${JSON.stringify(off)} → ${JSON.stringify(on)}`);
  await shot("2-hover");

  const g0 = await page.evaluate(() => window.__sandui.guests().length), p0 = presses.length;
  await press(TA);
  await page.waitForFunction((n) => window.__sandui.guests().length > n, g0, { timeout: 180_000, polling: 500 }).catch(() => {});
  await page.waitForSelector(`[data-sandq-info="${RID}:a"]`, { timeout: 30_000 }).catch(() => {});
  await press('[data-sandq-pick="a"]');
  await page.waitForTimeout(300);
  const held = await page.evaluate((t) => document.querySelector(t)?.parentElement?.getAttribute("data-sandq-held"), TA);
  const g1 = await page.evaluate(() => window.__sandui.guests().length);
  check("6. pressing an animation brings it in with its info; Pick is held, nothing sent", g1 === g0 + 1 && held === "pick" && presses.length === p0, `guests ${g0}→${g1} held ${held} presses ${presses.length - p0} said ${await page.locator("[data-sandq-said]").textContent().catch(() => "")} store ${await page.evaluate((i) => JSON.stringify(window.__floatModels.sandboxState(i)), id)}`);

  await press(`[data-sandq-prompt="${RID}"]`);
  await page.waitForSelector("[data-sandbox-mention]", { timeout: 30_000 }).catch(() => {});
  const chip = await page.evaluate(() => [...document.querySelectorAll("[data-sandbox-mention]")].map((c) => c.textContent));
  check("7. 💬 puts the question's chat icon as a chip in the sandbox's prompt", chip.some((c) => c.includes("SANDQ test") && /^❓|^\p{Extended_Pictographic}/u.test(c)) && presses.length === p0, JSON.stringify(chip));
  await shot("3-chip");

  await press(`[data-sandq-tick="${RID}:a"]`);
  await page.waitForTimeout(1500);
  const sent = presses.slice(p0);
  const still = await page.locator(`${W} [data-sandui-question="${RID}"]`).count();
  check("8. the tick sends the held answer (one verdict, Pick on A); the question stays while B is unticked",
    sent.length === 1 && sent[0].body?.kind === "verdict" && sent[0].body.option === "a" && sent[0].body.level === "pick" && still === 1, JSON.stringify(sent));

  dropRound = true;
  await page.evaluate(() => window.__lanes?.read?.()).catch(() => {});
  await page.waitForFunction(([w, rid]) => document.querySelector(`${w} [data-sandui-question="${rid}"]`)?.hasAttribute("data-sandq-back"), [W, RID], { timeout: 60_000, polling: 1000 }).catch(() => {});
  const back = await page.evaluate(([w, rid]) => { const q = document.querySelector(`${w} [data-sandui-question="${rid}"]`); return q ? q.hasAttribute("data-sandq-back") : null; }, [W, RID]);
  check("9. the feed drops the round after that one pick: the question comes back, marked so", back === true, `${back} feed reads ${JSON.stringify(seen)}`);

  const p1 = presses.length;
  await page.hover(TB).catch(() => {});
  await press(`[data-sandq-tick="${RID}:b"]`);
  await page.waitForTimeout(1500);
  const note = presses.slice(p1);
  const gone = await page.locator(`${W} [data-sandui-question="${RID}"]`).count();
  await press("[data-sandq-finished-list]");
  const fin = await page.locator(`${W} [data-sandui-question="${RID}"]`).count();
  check("10. ticking the last take (no answer) sends checked for testing; the question moves to Finished",
    note.length === 1 && note[0].body?.kind === "note" && /Checked for testing/.test(note[0].body.text ?? "") && gone === 0 && fin === 1, `${JSON.stringify(note)} gone ${gone} finished ${fin}`);
  await shot("4-finished");
} catch (e) {
  check("B ran to the end", false, `${e.message.slice(0, 300)} ${JSON.stringify(errs)}`);
} finally { await browser.close(); }
process.exit(done());
