#!/usr/bin/env node
/**
 * ⭐ RATEPLUS live (J, 12 Dec 2026), on J's own rounds (read from handovers/lanes.json; no press reaches them):
 *   1. the Questions page says each question's kind, shows one kind with a press, how many of each chat's are answered,
 *      and never a broken picture;
 *   2. a round of 22 attachments opens one type at a time; the board over it stays three slim lines with 25 chats asking;
 *      the rating stands up the right side; Tweak, Pick and Add are never under anything, also with the sheet open;
 *   3. the number, the scales (detail best in the middle), a reason and a part reach the chat with the rating;
 *   4. one question tile over the prompt line; a picture pasted there shows as a picture;
 *   5. SANDBOX=1: the same rating in the sandbox, one type in its grid, nothing over anything.
 *
 *   START_DEV=1 SHOTS=<dir> node --import ../shared/pw-args.mjs tests/rateplus.mjs http://localhost:3772
 *
 * Covers: src/features/rounds/*, src/features/agents/RoundSwap.tsx, src/features/agents/cpages/QuestionsPage.tsx,
 * src/features/sandrounds/RoundUi.tsx, src/features/agents/QuestionRow.tsx
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
import { readBoard, seedBoard } from "./lib/board.mjs";
import { describe, overlaps, panelBoxes } from "./lib/no-overlap.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3772").replace(/\/$/, ""), origin = new URL(BASE).origin;
const ROOT = process.env.POLIO_TURBO_ROOT ?? [path.resolve(".."),path.resolve("../..")].find(d=>fs.existsSync(path.join(d,"handovers","lanes.json"))) ?? path.resolve(".."), LANTERNS = process.env.LANTERNS ?? "C:/Users/Josh/Documents/LanternLive", SHOTS = process.env.SHOTS ?? "";
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

/* ---- J's own rounds, under one stand-in coordinator ---- */
const real = JSON.parse(fs.readFileSync(path.join(ROOT, "handovers", "lanes.json"), "utf8").replace(/^\uFEFF/, ""));
// Pin the attachment exercise and cover every source lane even after new rounds arrive.
const candidates = real.iterations.filter(r=>!r.chosen && r.lane);
const anchor=real.iterations.find(r=>r.id==="attach1911-1");
if (!anchor || anchor.options.length!==22) throw Error("Missing 22-option attachment fixture");
const sample=new Map(candidates.map(r=>[r.lane,r]));
const open = [...new Map([...sample.values(),...candidates.slice(-60),{...anchor,chosen:""}].map(r=>[r.id,r])).values()], lanes = [...new Set(open.map((r) => r.lane).filter(Boolean))];
const seen = new Map(real.coordinators.flatMap((c) => c?.chats ?? []).filter((x) => x?.lane).map((x) => [x.lane.toLowerCase(), x]));
const at = new Date(Date.now() - 600_000).toISOString(), C = { id: "local_00000086-0000-4000-8000-000000000000", name: "Coordinator 86", lane: "coordinator-86", code: "C86", emoji: "🧭", kind: "coordinator", state: "work", lastSeen: at, turns: 3 };
const chats = lanes.map((l, i) => ({ id: `local_${String(i).padStart(8, "0")}-0000-4000-8000-000000000001`, lane: l, name: l, code: l.toUpperCase(), emoji: seen.get(l.toLowerCase())?.emoji ?? "🧩", kind: "lane", state: "need", runBy: C.id, lastSeen: at, turns: 2, messages: [{ at, text: "- **You get:** four rounds in the Builder. 🏮 Red and `classic`." }] }));
const FEED = { updated: at, decisions: [], merges: [], checks: [], iterations: [...real.iterations.filter((r) => r.chosen && lanes.includes(r.lane)), ...open], coordinators: [{ id: C.id, name: C.name, chats: [C, ...chats] }] };

/* the browser first: it waits in the PC's line for its turn, and a server left waiting beside it is stopped */
const browser = await chromium.launch({args:["--enable-gpu","--use-angle=d3d11","--ignore-gpu-blocklist"]});
const up = () => fetch(`${BASE}/api/version`, { signal: AbortSignal.timeout(60_000) }).then((r) => r.ok, () => false);
if (process.env.START_DEV && !(await up())) {
  const { spawn, spawnSync } = await import("node:child_process");
  const port = new URL(BASE).port, log = fs.openSync(path.join(ROOT, "agents", "running", `rateplus-${port}.log`), "w");
  const srv = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "--turbopack", "-p", port], { windowsHide: true, stdio: ["ignore", log, log], env: { ...process.env, NODE_OPTIONS: "", POLIO_TURBO_ROOT: "C:/Users/Josh/Downloads" } });
  spawnSync(process.execPath, [path.join(ROOT, "agents/hooks/label.mjs"), String(srv.pid), "RATEPLUS", "Builder dev server for tests/rateplus.mjs", port], { cwd: ROOT });
  process.on("exit", () => { spawnSync("taskkill", ["/PID", String(srv.pid), "/T", "/F"], { windowsHide: true }); });
  for (let i = 0; i < 150 && !(await up()); i++) await new Promise((r) => setTimeout(r, 2000));
}
/* the first compile on a busy PC takes many minutes */
for (let i = 0; i < 4; i++) if (await fetch(`${BASE}/builder`, { signal: AbortSignal.timeout(290_000) }).then((r) => r.ok, () => false)) break;
const ctx = await browser.newContext({ viewport: { width: 1500, height: 900 } });
const posts = [];
let flaky = 1;
await ctx.grantPermissions(["local-network-access"],{origin:new URL(BASE).origin});
// Only the simulated Helper can receive writes.
await ctx.route("**/*", r => ["GET","HEAD","OPTIONS"].includes(r.request().method()) ? r.continue() : r.abort());
await ctx.route("http://127.0.0.1:47821/**", (r) => {
  const u = new URL(r.request().url()), method = r.request().method(), cors = { "access-control-allow-origin": origin, vary: "Origin", "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET, POST" };
  const json = (b) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(b) });
  if (method === "OPTIONS") return r.fulfill({ status: 204, headers: cors, body: "" });
  if (method === "POST") { posts.push({ path: u.pathname, ...JSON.parse(r.request().postData() ?? "{}") }); return json({ ok: true, at: new Date().toISOString() }); }
  if (u.pathname === "/health") return json({ helper: true, paired: true });
  if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
  const file = u.pathname.startsWith("/lanes/file/") ? path.join(ROOT, "handovers", decodeURIComponent(u.pathname.slice(12)).replace(/^handovers\//, "")) : u.pathname === "/projects/model" ? path.join(LANTERNS, u.searchParams.get("path") ?? "") : "";
  if (/look-row\.png$/.test(file) && flaky-- > 0) return r.abort(); // the busy Helper misses once
  if (file && fs.existsSync(file) && fs.statSync(file).isFile()) return r.fulfill({ status: 200, headers: { ...cors, "content-type": /glb$/.test(file) ? "model/gltf-binary" : /png$/.test(file) ? "image/png" : /webp$/.test(file) ? "image/webp" : /svg$/.test(file) ? "image/svg+xml" : "image/jpeg" }, body: fs.readFileSync(file) });
  return r.fulfill({ status: 404, headers: cors, body: "" });
});
await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
await ctx.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.setItem("polio.private", "off"); } catch { /* a blank page */ } });
const page = await ctx.newPage();
page.setDefaultTimeout(22_000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const said = [];
page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource|net::ERR/.test(m.text())) said.push(m.text().slice(0, 500)); });
const shot = async (n) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${n}.jpg`, type: "jpeg", quality: 80, timeout: 120_000 }).catch(() => console.log(`  (no picture ${n})`)); };
const until = async (read, ok, ms = 60_000) => { const t = Date.now(); let s = null; while (Date.now() - t < ms) { s = await read(); if (s && ok(s)) return s; await page.waitForTimeout(250); } return s; };
/** Is every one of these drawn where it says, with nothing over its middle? */
const free = (sels) => page.evaluate((sels) => sels.flatMap((q) => { const e = document.querySelector(q); if (!e) return [`${q} gone`]; const b = e.getBoundingClientRect(), t = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return t && (e.contains(t) || t.contains(e)) ? [] : [`${q} under ${t?.outerHTML.slice(0, 90)}`]; }), sels);
const PANELS = [["board", "[data-swap-console]"], ["view", "[data-swap-stage]"], ["rating", "[data-rate-rail]"], ["types", "[data-swap-types]"], ["answer line", "[data-swap-answer]"], ["keys", "[data-swap-strip]"]];
const STRIP = [["letters", "[data-swap-letters]"], ["name", "[data-swap-label]"], ["model view", "[data-swap-model]"], ["pick", "[data-swap-verdict]"], ["add", "[data-swap-add]"], ["tweak", "[data-swap-tweak]"], ["one at a time", "[data-swap-first]"], ["grid", "[data-swap-close]"]];
const clean = async (list) => describe(overlaps(await panelBoxes(page, list)));

try {
  await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
  await seedBoard(page, readBoard("solface"));
  await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
  await page.waitForFunction(() => { window.__home?.leave?.(); return !!document.querySelector("[data-agents-key]"); }, null, { timeout: 300_000, polling: 500 });
  if (!(await page.locator("[data-agents-left] [data-cpage-key]").count())) await page.locator("[data-agents-key]").first().click();
  const L = "[data-agents-left] ";
  await page.locator(L + '[data-cpage-key="questions"]').click();
  await page.locator(L + "[data-cpage-ask]").first().waitFor();

  /* 1. the Questions page */
  const kinds = await page.$$eval(L + "[data-cpage-kind]", (l) => l.map((e) => e.textContent.trim()));
  check("1. The kinds are keys with their counts", kinds.some((k) => /Models \d+/.test(k)) && kinds.some((k) => /Animations \d+/.test(k)) && kinds.some((k) => /Attachments 1/.test(k)), kinds.join(" | "));
  const counts = await page.$$eval(L + "[data-cpage-chat]", (l) => l.map((e) => `${e.dataset.cpageChat} ${e.dataset.answered}`));
  const of = (l) => { const n = new Set(FEED.iterations.filter((r) => r.lane === l).map((r) => r.id)); return n.size; };
  const arsenal = counts.find((c) => /^arsenal /i.test(c)) ?? "";
  check("1b. Every chat says how many of its questions are answered", counts.length >= 15 && Number(arsenal.split("/")[1]) <= of("arsenal") && Number(arsenal.split("/")[1]) > 0, `${counts.length} chats; ${counts.slice(0, 5).join(", ")}`);
  await shot("1-questions");
  await page.locator(L + '[data-cpage-kind="animation"]').click(); await page.waitForTimeout(400);
  const only = await page.$$eval(L + "[data-cpage-ask] [data-round-kind]", (l) => [...new Set(l.map((e) => e.dataset.roundKind))]);
  check("1c. A press on Animations leaves only those", only.join() === "animation", only.join());
  await shot("1-animations");
  await page.locator(L + '[data-cpage-kind="all"]').click();

  /* 2. the 22 attachments */
  await page.locator(L + '[data-cpage-ask="attach1911-1"] > button').click();
  await page.waitForTimeout(900); await shot("2-opening");
  await page.locator("[data-swap]:visible, [data-swap-open]:visible").first().waitFor();
  await page.waitForTimeout(1500);
  if (!(await page.locator("[data-swap]:visible").count())) { await shot("2-grid"); await page.locator("[data-swap-open]:visible").first().click(); }
  await page.locator("[data-rate-rail]").waitFor();
  await page.waitForTimeout(2500);
  const types = await page.$$eval("[data-swap-types] [data-round-type]", (l) => l.map((e) => e.textContent.trim()));
  check("2. The round is split by the type of thing made", ["Sight 3", "Light 3", "Laser 3", "Silencer 3", "Magazine 3", "Grip 3", "Compensator 3"].every((t) => types.includes(t)), types.join(" | "));
  await page.locator('[data-swap-types] [data-round-type="Magazine"]').click(); await page.waitForTimeout(800);
  check("2b. Magazine shows N, O and P, not A to V", (await page.$$eval("[data-swap-letter]", (l) => l.map((e) => e.dataset.swapLetter).join(""))) === "NOP");
  const board = await page.locator("[data-swap-console]").boundingBox(), chips = await page.locator("[data-swap-console] [data-question-chip]").count();
  check(`2c. With ${chips} chats asking the board over the view is three slim lines`, chips >= 15 && board.height < 100, `${Math.round(board.height)} px`);
  const viewAt = async () => JSON.stringify(await page.locator("[data-swap-stage]").boundingBox());
  const was = await viewAt();
  await page.locator("[data-swap-console-more]").click(); await page.waitForTimeout(300);
  check("2d. All its words open over the view and never move it", (await page.locator("[data-swap-console-all]").count()) === 1 && (await viewAt()) === was);
  await page.locator("[data-swap-console-more]").click();
  for (const w of [1500, 1280, 1100]) {
    await page.setViewportSize({ width: w, height: 900 }); await page.waitForTimeout(900);
    await page.mouse.move(w / 2, 5);
    await page.waitForTimeout(400);
    const a = await clean(PANELS), b = await clean(STRIP), c = await free(["[data-swap-tweak]", "[data-swap-close]"]);
    await page.locator("[data-rate-rail]").hover(); await page.locator("[data-rate-sheet]").waitFor();
    const d = await free(["[data-swap-tweak]", "[data-swap-close]"]), e = await clean([["sheet", "[data-rate-sheet]"], ["keys", "[data-swap-strip]"], ["answer line", "[data-swap-answer]"], ["board", "[data-swap-console]"], ["pips", "[data-rate-rail] > [role=group]"]]);
    check(`2e. ${w} px wide: nothing is over anything, and Tweak and Grid are free, sheet shut or open`, !a && !b && !c.length && !d.length && !e, [a, b, ...c, ...d, e].filter(Boolean).join(" ; "));
    await shot(`2-open-${w}`);
  }
  await page.setViewportSize({ width: 1500, height: 900 }); await page.waitForTimeout(700);

  /* 3. the rating */
  await page.locator("[data-rate-rail]").hover(); await page.locator("[data-rate-sheet]").waitFor();
  const tall = await page.$$eval("[data-rate-rail] [data-rate-pip]", (l) => l.map((e) => Math.round(e.getBoundingClientRect().top)));
  check("3. 1 to 10 stands up, 10 at the top", tall.length === 10 && tall.every((y, i) => !i || y > tall[i - 1]) && (await page.locator("[data-rate-rail] [data-rate-pip]").first().getAttribute("data-rate-pip")) === "10");
  /* 🎚 RATESEND: by keyboard in the big view; nothing goes, and a box keeps its own digits */
  await page.mouse.move(700, 5); await page.waitForTimeout(500);
  const onNow = () => page.locator("[data-rate-rail]").getAttribute("data-rate-rail"), scoreNow = () => page.locator("[data-rate-rail]").getAttribute("data-rate-score");
  const k0 = await onNow(), p0 = posts.length;
  await page.keyboard.press("0"); await page.waitForTimeout(200); const ten = await scoreNow();
  await page.keyboard.press("6"); await page.waitForTimeout(200); const six = await scoreNow();
  await page.keyboard.press("ArrowRight"); await page.waitForTimeout(110); const k1 = await onNow();
  await page.keyboard.press("ArrowLeft"); await page.waitForTimeout(110);
  await page.locator("[data-swap-answer-line]").click(); await page.keyboard.type("49"); const typed = await page.locator("[data-swap-answer-line]").inputValue(), still = await scoreNow();
  await page.locator("[data-swap-answer-line]").fill(""); await page.evaluate(() => document.activeElement.blur());
  check("3a. Keys: 0 is a 10, 6 is a 6, ← → step, a box keeps its digits, nothing goes", ten === "10" && six === "6" && k1 !== k0 && (await onNow()) === k0 && typed === "49" && still === "6" && posts.length === p0, JSON.stringify({ ten, six, k0, k1, typed, still }));
  const key = await page.locator("[data-rate-rail]").getAttribute("data-rate-rail"), before = posts.length;
  await page.locator('[data-rate-rail] [data-rate-pip="8"]').click(); await page.waitForTimeout(800);
  const first = posts.slice(before).filter((p) => p.kind === "verdict");
  check("3b. One press on 8 is a draft: nothing goes (🎚 RATESEND)", first.length === 0 && (await page.locator("[data-swap] [data-not-sent]").count()) > 0, JSON.stringify(first));
  const step = (scale, n) => page.locator(`[data-rate-sheet] [data-rate-scale="${scale}"] [data-rate-step="${n}"]`).click();
  await step("concept", 9); await step("execution", 7); await step("detail", 2);
  await page.locator('[data-rate-sheet] [data-rate-reason="manyboxes"]').click(); await step("part:Magazine", 9);
  await page.waitForTimeout(400); await shot("3-sheet");
  await page.mouse.move(700, 5); await page.waitForTimeout(2500); // he leaves the sheet
  check("3c0. After the debounce the ordinary score saves once", posts.length === before+1 && posts[before].option===key, JSON.stringify(posts.slice(before)));
  await page.waitForTimeout(1500);
  const more = posts.slice(before).filter((p) => p.kind === "verdict");
  check("3c. The scales, the reason and the part go as one row with the rating", more.length === 1 && /^Rated 8\/10/.test(more[0].text) && /concept 9\/10, execution 7\/10, detail: a bit too busy \(\+2; 0 is best\)/.test(more[0].text) && /Too much: too many boxes/.test(more[0].text) && /magazine 9\/10/.test(more[0].text) && more[0].text.includes(`magazine from ${key}`), JSON.stringify(more));
  const other = await page.evaluate(() => [...document.querySelectorAll("[data-swap-letter]")].find((e) => e.getAttribute("aria-pressed") !== "true").dataset.swapLetter);
  await page.locator(`[data-swap-letter="${other}"]`).click(); await page.waitForTimeout(500);
  check("3d. The next option has none of it", (await page.locator("[data-rate-rail]").getAttribute("data-rate-score")) === "");
  await page.locator(`[data-swap-letter="${key}"]`).click(); await page.waitForTimeout(500);
  check("3e. Back on it, all is kept", (await page.locator("[data-rate-rail]").getAttribute("data-rate-score")) === "8" && (await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem("polio.rounds.rates.v1") ?? "{}")).length)) === 1);

  const now = await page.locator(L + '[data-cpage-chat="ATTACH1911"]').getAttribute("data-answered");
  check("3f. A rated question counts as answered for its chat, and its row says how many he rated", /^[1-9]/.test(now) && (await page.locator(L + '[data-cpage-ask="attach1911-1"] [data-cpage-rated="1/22"]').count()) === 1, now);

  /* 4. the prompt line */
  await page.locator(L + "[data-terminal-line]").click(); await page.waitForTimeout(700);
  const tiles = await page.evaluate(() => [...document.querySelectorAll("[data-agents-left] [data-void-chat], [data-agents-left] [data-void-attached], [data-agents-left] [data-void-question]")].filter((e) => e.getBoundingClientRect().height > 0 && !e.parentElement.closest("[data-void-chat]")).length);
  const last = await page.locator(L + "[data-void-chat-last]").first().innerText().catch(() => "");
  check("4. One question tile over the prompt line, its words with no marks in them", tiles === 1 && !/[*`]/.test(last), `${tiles}: ${last}`);
  await page.evaluate(async () => {
    const c = document.createElement("canvas"); c.width = 640; c.height = 360; const g = c.getContext("2d"); g.fillStyle = "#2a6"; g.fillRect(0, 0, 640, 360); g.fillStyle = "#fd4"; g.fillRect(200, 90, 240, 180);
    const b = await new Promise((r) => c.toBlob(r, "image/png")), d = new DataTransfer(); d.items.add(new File([b], "gun.png", { type: "image/png" }));
    document.querySelector("[data-agents-left] [data-terminal-line]").dispatchEvent(new ClipboardEvent("paste", { clipboardData: d, bubbles: true, cancelable: true }));
  });
  await page.waitForTimeout(1800);
  const got = await page.evaluate(() => { const box = document.querySelector("[data-agents-left] [data-void-input]"); return { words: document.querySelector("[data-agents-left] [data-terminal-line]").value, pics: [...box.querySelectorAll('[data-void-inline="pic"] > span')].map((i) => ({ w: Math.round(i.getBoundingClientRect().width), h: Math.round(i.getBoundingClientRect().height), ok: /url\(/.test(getComputedStyle(i).backgroundImage) && getComputedStyle(i).backgroundSize === "contain" })) }; });
  check("4b. A picture pasted in the line shows as that whole picture", got.pics.some((i) => i.ok && i.w >= 16 && i.h >= 10), JSON.stringify(got));
  await shot("4-line");

  /* 5. the sandbox */
  if (process.env.SANDBOX) {
    await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (/^polio\.sand(?!rounds)/.test(k)) localStorage.removeItem(k); localStorage.setItem("polio.sandbox.layout.v1", "icons"); });
    await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
    await page.waitForFunction(() => { window.__home?.leave?.(); return !!window.__floatModels?.round; }, null, { timeout: 400_000, polling: 1000 });
    const takes = FEED.iterations.find((r) => r.id === "attach1911-1").options.map((o) => ({ name: o.model, ext: "glb", url: `http://127.0.0.1:47821/projects/model?project=lanterns&path=${encodeURIComponent(o.glb.split("/LanternLive/")[1])}` }));
    const id = await page.evaluate((t) => window.__floatModels.round(t), takes.slice(13, 14)), R = () => page.evaluate((i) => window.__floatModels.roundState(i), id);
    const s = await until(R, (x) => x.onAnvil, 900_000);
    await page.waitForSelector("[data-rate-rail]", { timeout: 300_000 }); await page.waitForTimeout(2500);
    check("5. The sandbox brings out one type: the three magazines", s?.cells === 3 && (await page.locator('[data-sandrounds-bar] [data-round-type="Magazine"][aria-pressed="true"]').count()) === 1, JSON.stringify({ cells: s?.cells, at: s?.onAnvil }));
    check("5b. The bar says what kind it is", (await page.locator("[data-sandrounds-kind]").getAttribute("data-sandrounds-kind")) === "attachment");
    let o = await clean(); check("5c. Nothing over anything, the sheet shut", !o, o); await shot("5-sandbox");
    const r = await page.locator("[data-rate-rail]").boundingBox(); await page.mouse.move(r.x + 12, r.y + 12); await page.locator("[data-rate-sheet]").waitFor(); await page.waitForTimeout(800);
    o = describe(overlaps((await panelBoxes(page)).filter((b) => !/^round rating( |$)/.test(b.name ?? "") || /sheet/.test(b.name ?? "")))); check("5d. …nor with it open", !o, o); await shot("5-sheet");
    await page.locator('[data-rate-see-view="1st"]').evaluate((e) => e.click()); await page.waitForTimeout(6000);
    const st = await page.evaluate((i) => window.__floatModels.personState?.(i) ?? null, id);
    check("5e. 1st person from the sheet, and the rating is still there", (await page.locator("[data-rate-rail]").count()) === 1 && st !== undefined); o = await clean(); check("5f. Nothing over anything in 1st person", !o, o); await shot("5-first-person");
  }
} catch (e) { check("the run", false, String(e?.stack ?? e).slice(0, 600)); await shot("x-stopped"); }
check("6. No page errors", !errors.length, errors.slice(0, 3).join(" | "));
console.log(`console errors (${said.length}): ${[...new Set(said)].slice(0, 4).join("\n  ")}`);
await browser.close();
const bad = results.filter((x) => !x).length;
console.log(bad ? `\n${bad} of ${results.length} failed` : `\nall ${results.length} ok`);
process.exit(bad ? 1 : 0);
