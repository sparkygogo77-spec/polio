#!/usr/bin/env node
/**
 * 📨 INBOX: THE COORDINATOR'S QUESTIONS AND UPDATES AS CARDS IN THE BUILDER (J, 21 and 22 Nov 2026: "If i got these
 * messages in the builder I would like to see how these questions would come up, then im going to try and import
 * that as an interface"; "as a first part of each message to summarize the updates"; "I can jump to the most recent
 * instruction guide … as well as most recent photos"; brief handovers/open/inbox-brief.md).
 *
 * A stand-in Helper (the real server, on a port of its own, over a folder made here: three questions, a Since list,
 * two guides, pictures) answers the Builder in place of the one at 47821.
 *
 *   1. the Helper's read: the Since list's two sections, the guides newest first with their words whole, the Mark up
 *      pictures newest first; a guide file outside handovers/ or not a note is listed without its words;
 *   2. the shelf on the coordinator panel: Since, Questions, Guides, Pictures, each with its count and its newest
 *      one's name; nothing opens on its own;
 *   3. Questions: the Since block first, then every open question whole (who asks, the question, What / Why / How,
 *      each option with what it gives, the pick marked), alike ones under one head;
 *   4. a press on an option writes the answer through the Helper and the card folds away; typed words are sent; an
 *      ask for new options is written as an ask;
 *   5. a guide added to GUIDES.md shows as newest and opens whole; the newest picture opens;
 *   6. the card is picked with the top bar's pick and lands on the board as an Interface with its named parts, each
 *      tied to the line that draws it.
 * Real presses only.
 *
 *   npx next dev --webpack -p 3131
 *   node --import file:///<Pleo>/shared/pw-args.mjs tests/inbox.mjs http://localhost:3131 [shots-dir]
 *
 * Covers: helper/server/inbox.ts, helper/server/lanes.ts, src/features/agents/inbox/inbox.ts, src/features/agents/inbox/store.ts,
 * src/features/agents/inbox/InboxCard.tsx, src/features/agents/inbox/InboxShelf.tsx, src/features/agents/feed.ts, src/features/agents/AgentsManager.tsx
 */
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, utimesSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3131").replace(/\/$/, "");
const SHOTS = process.argv[3] ?? null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

/* ---- a handovers folder of our own ---- */
const root = mkdtempSync(join(tmpdir(), "inbox-"));
const handovers = join(root, "handovers");
mkdirSync(join(handovers, "open", "markup", "round-1"), { recursive: true });
mkdirSync(join(handovers, "open", "shots"), { recursive: true });
const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const C = { id: uid(22), name: "Coordinator 22", lane: "coordinator-22", code: "C22", emoji: "🧭", kind: "coordinator", state: "work", lastSeen: ago(1), turns: 3 };
const SHELF = { id: uid(31), name: "Shelf", lane: "shelf", code: "SHELF", emoji: "📚", kind: "lane", state: "need", runBy: C.id, lastSeen: ago(2), turns: 1, note: "Building the shelf.",
  files: [{ path: "handovers/open/shots/result.png", label: "The shelf, as built", kind: "picture" }] };
const CARDS = { id: uid(32), name: "Cards", lane: "cards", code: "CARDS", emoji: "🃏", kind: "lane", state: "need", runBy: C.id, lastSeen: ago(3), turns: 1, note: "Drawing the cards." };
const Q = (id, order, about, question, extra = {}) => ({ id, order, about, question, what: `What ${id} is about.`, why: `Why ${id} matters.`, how: `How ${id} would go.`, asked: ago(10 + order),
  options: [{ key: "a", label: `${id} the plain way`, desc: `Gives ${id} quickly.`, pick: true }, { key: "b", label: `${id} the careful way`, desc: `Gives ${id} slowly and surely.` }], answer: "", answeredAt: "", ...extra });
const FEED = {
  updated: ago(0),
  decisions: [Q("shelf-order", 1, "shelf", "Which jump comes first on the shelf?"), Q("shelf-size", 2, "shelf", "How tall should the shelf be?"), Q("card-look", 3, "cards", "Which look for the question card?"),
    Q("old-one", 4, "cards", "An old question?", { answer: "a", answeredAt: ago(60) })],
  merges: [], checks: [], iterations: [],
  coordinators: [{ id: "c22", name: "Coordinator 22", chats: [C, SHELF, CARDS] }],
};
const LANES = join(handovers, "lanes.json");
writeFileSync(LANES, JSON.stringify(FEED, null, 1));
const lanesNow = () => JSON.parse(readFileSync(LANES, "utf8"));
const question = (id) => lanesNow().decisions.find((d) => d.id === id);
writeFileSync(join(handovers, "SINCE-LAST-MESSAGE.md"), ["# Since J's last message", "The coordinator opens every message from this file.", "", "## Not yet told", "- (blue) 22 Nov (C22): the shelf is merged and live.", "- (blue) 22 Nov (C22), found: the cards need",
  "  a Helper update before they answer.", "", "## Told (newest first; trim past 20)", "- 21 Nov (C21): the laptop is set up.", ""].join("\r\n"));
const GUIDES = join(handovers, "GUIDES.md");
writeFileSync(GUIDES, ["# Guides for J (newest first)", "Every how-to written for J gets one line here.", "", "- 22 Nov 2026 · **Laptop set-up and sync** · `handovers/LAPTOP-SYNC.md` · one command sends Pleo between PC and laptop · J: make one empty private repo.",
  "- 21 Nov 2026 · **Laptop copy (zip)** · `LAPTOP-README.md` inside `handovers/open/Pleo-laptop.zip` · unzip Pleo onto the laptop · J: unzip it.", "- **Outside** · `../outside.md` · must never be read.", ""].join("\n"));
writeFileSync(join(handovers, "LAPTOP-SYNC.md"), "# Laptop set-up and sync\n\nOne command sends everything.\n\n## Steps\n1. Make the **repo**.\n2. Run `sync.ps1`.\n\n```\npowershell sync.ps1\n```\n\n> Keep the key gh" + "p_" + "A".repeat(30) + " safe.\nLast line of the laptop guide.\n");
writeFileSync(join(root, "outside.md"), "OUTSIDE WORDS");
const PNG = new URL("./fixtures/decisions/a.png", import.meta.url);
const older = join(handovers, "open", "markup", "round-1", "older.png"), newer = join(handovers, "open", "markup", "round-1", "newer.png");
copyFileSync(PNG, older); copyFileSync(PNG, newer); copyFileSync(PNG, join(handovers, "open", "shots", "result.png"));
utimesSync(older, new Date(Date.now() - 3 * 86400_000), new Date(Date.now() - 3 * 86400_000));
utimesSync(newer, new Date(Date.now() + 86400_000), new Date(Date.now() + 86400_000)); /* newer than the chat's own picture, whatever the clock */

/* ---- 1. the Helper's read ---- */
let Sv = null, Pairing = null, live = null;
try {
  const I = await import("../helper/server/inbox.ts");
  const { readLanes } = await import("../helper/server/lanes.ts");
  const inbox = readLanes({ file: LANES, beats: join(root, "beats") }).inbox;
  check("the Since list is read in its two sections, a wrapped line joined", inbox?.since.untold.length === 2 && inbox.since.told.length === 1 && /need a Helper update before they answer\.$/.test(inbox.since.untold[1].text) && /^21 Nov/.test(inbox.since.told[0].text), JSON.stringify(inbox?.since));
  const g = inbox?.guides ?? [];
  check("the guides are listed newest first, each with its name, date, file, what it is for and what J does", g.length === 3 && g[0].title === "Laptop set-up and sync" && g[0].date === "22 Nov 2026" && g[0].file === "handovers/LAPTOP-SYNC.md" && /one command/.test(g[0].what) && g[0].todo === "make one empty private repo", JSON.stringify(g.map((x) => ({ ...x, body: x.body.length }))));
  check("a guide's file under handovers/ comes whole", g[0]?.body.includes("Last line of the laptop guide."));
  check("…with anything shaped like a key blanked", !!g[0] && !g[0].body.includes("ghp_") && g[0].body.includes("•••"));
  check("a guide that is not a note under handovers/ (inside a zip, or a climb out) is listed without words", g[1]?.body === "" && g[2]?.body === "" && !JSON.stringify(inbox).includes("OUTSIDE WORDS"));
  check("the Mark up pictures are listed newest first, as the picture door's paths", inbox?.pictures.map((p) => p.path).join() === "open/markup/round-1/newer.png,open/markup/round-1/older.png", JSON.stringify(inbox?.pictures));
  check("a folder with none of the files reads as empty lists", JSON.stringify(I.readInbox(join(root, "nowhere"))) === JSON.stringify({ since: { untold: [], told: [] }, guides: [], pictures: [] }));
  Sv = await import("../helper/server/server.ts");
  ({ Pairing } = await import("../helper/server/pairing.ts"));
  const runner = { subscribe: () => () => {}, snapshot: () => [], submit: async () => ({}), control: async () => ({ ok: true }) };
  live = await Sv.startHelperServer({ runner, pairing: new Pairing({ show() {} }), port: 0, builderOrigin: new URL(BASE).origin, lanes: { file: LANES, beats: join(root, "beats") } });
} catch (e) { check("the Helper's inbox read and a stand-in Helper", false, String(e?.stack ?? e).slice(0, 400)); }

const call = (port, path, { origin = null, method = "GET", body = null } = {}) => new Promise((resolve, reject) => {
  const headers = { ...(origin ? { origin } : {}), ...(body !== null ? { "content-type": "application/json" } : {}) };
  const req = request({ host: "127.0.0.1", port, path, method, headers }, (res) => {
    const parts = []; res.on("data", (c) => parts.push(c));
    res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, buf: Buffer.concat(parts) }));
  });
  req.on("error", reject); if (body !== null) req.write(body); req.end();
});
const posts = [];
/** The page's call forwarded to the stand-in as the page sent it. */
async function forward(route) {
  const r = route.request(), u = new URL(r.url());
  if (!live || !(u.pathname === "/health" || u.pathname.startsWith("/lanes"))) return route.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><body>helper" });
  if (r.method() === "POST") posts.push({ path: u.pathname, body: JSON.parse(r.postData() ?? "{}") });
  const res = await call(live.port, u.pathname + u.search, { origin: r.headers()["origin"] ?? null, method: r.method(), body: r.method() === "POST" ? r.postData() ?? "" : null });
  const headers = Object.fromEntries(Object.entries(res.headers).filter(([k]) => !["connection", "transfer-encoding", "keep-alive", "date"].includes(k)));
  return route.fulfill({ status: res.status, headers, body: res.buf });
}

/* ---- the Builder ---- */
const browser = await chromium.launch({ args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, reducedMotion: "reduce" });
await ctx.route(`${HELPER}/**`, forward);
/* This PC's own files are not the test's: the Builder's own door says it has none, so it asks the (stand-in) Helper. */
await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: null, beats: [], now: Date.now() }) }));
await ctx.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.setItem("polio.private", "off"); } catch {} });
const page = await ctx.newPage();
page.setDefaultTimeout(30_000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const shot = async (name) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }).catch(() => {}); };

await openBoard(page, BASE, "solface");
await page.locator("[data-agents-key]").first().waitFor({ timeout: 60_000 }).catch(() => {});
await page.waitForTimeout(1200);
if (!(await page.locator("[data-agents-docked]").count())) await page.locator("[data-agents-key]").first().click().catch(() => {});
await page.waitForSelector("[data-inbox-shelf]", { timeout: 30_000 }).catch(() => {});
await page.waitForFunction(() => document.querySelector('[data-inbox-jump="guides"]')?.getAttribute("data-inbox-count") === "3", null, { timeout: 20_000 }).catch(() => {});

/* 2. The shelf. */
const shelf = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll("[data-inbox-jump]")].map((b) => [b.getAttribute("data-inbox-jump"), { n: b.getAttribute("data-inbox-count"), newest: b.querySelector("[data-inbox-newest]")?.textContent ?? "" }])));
let s = await shelf();
check("the coordinator panel has the shelf: Since, Questions, Guides, Pictures", Object.keys(s).join() === "since,questions,guides,pictures", Object.keys(s).join());
check("each jump says how many it holds", s.since?.n === "2" && s.questions?.n === "3" && s.guides?.n === "3" && s.pictures?.n === "3", JSON.stringify(Object.fromEntries(Object.entries(s).map(([k, v]) => [k, v.n]))));
check("…and its newest one's name", /shelf is merged/.test(s.since?.newest ?? "") && /Laptop set-up and sync/.test(s.guides?.newest ?? "") && /newer\.png/.test(s.pictures?.newest ?? "") && /22 Nov/.test(s.guides?.newest ?? ""), JSON.stringify(s));
check("nothing opens on its own", (await page.locator("[data-inbox-page]").count()) === 0);
await shot("1-shelf");

/* 3. Questions: the Since block first, then each question whole. */
await page.locator('[data-inbox-jump="questions"]').click();
await page.waitForSelector('[data-inbox-page="questions"]', { timeout: 10_000 }).catch(() => {});
const cards = () => page.evaluate(() => {
  const pg = document.querySelector('[data-inbox-page="questions"]');
  if (!pg) return null;
  const part = (el, p) => el.querySelector(`[data-inbox-part="${p}"]`)?.textContent?.trim() ?? null;
  return {
    first: pg.querySelector("[data-inbox-card]")?.getAttribute("data-inbox-card"),
    since: [...pg.querySelectorAll('[data-inbox-since-line="new"]')].map((l) => l.textContent),
    groups: [...pg.querySelectorAll("[data-inbox-group]")].map((g) => ({ head: g.querySelector("h4")?.textContent, ids: [...g.querySelectorAll("[data-inbox-question]")].map((q) => q.getAttribute("data-inbox-question")) })),
    cards: [...pg.querySelectorAll("[data-inbox-question]")].map((q) => ({ id: q.getAttribute("data-inbox-question"), from: part(q, "from"), question: part(q, "question"), what: part(q, "what"), why: part(q, "why"), how: part(q, "how"), pick: part(q, "pick"),
      options: [...q.querySelectorAll("[data-inbox-option]")].map((o) => ({ key: o.getAttribute("data-inbox-option"), words: o.textContent, gives: o.querySelector("[data-inbox-gives]")?.textContent, pick: !!o.querySelector("[data-inbox-pick]"), choose: !!o.querySelector("[data-inbox-choose]") })),
      type: !!q.querySelector("[data-inbox-type]"), pictures: q.querySelectorAll("img, canvas, svg text").length })),
    answered: pg.querySelector("[data-inbox-answered]")?.getAttribute("data-inbox-answered") ?? null,
  };
});
let c = await cards();
check("the Since block is the first part, with what is not yet told", c?.first === "since" && c.since.length === 2 && /shelf is merged and live/.test(c.since[0]), JSON.stringify(c?.since));
check("every open question is a card, alike ones under one head", c?.groups.length === 2 && /SHELF · 2/.test(c.groups[0].head) && c.groups[0].ids.join() === "shelf-order,shelf-size" && /CARDS · 1/.test(c.groups[1].head) && c.groups[1].ids.join() === "card-look", JSON.stringify(c?.groups));
const one = c?.cards.find((x) => x.id === "shelf-order");
check("a card is the question whole: who asks, the question, What, Why, How", !!one && /SHELF/.test(one.from) && /asks/.test(one.from) && one.question === "Which jump comes first on the shelf?" && one.what === "What shelf-order is about." && one.why === "Why shelf-order matters." && one.how === "How shelf-order would go.", JSON.stringify(one));
check("…each option with what it gives and a Choose, the coordinator's pick marked", one?.options.length === 2 && one.options.every((o) => o.choose && /^Gives shelf-order/.test(o.gives ?? "")) && one.options[0].pick && !one.options[1].pick && /would pick A/.test(one.pick ?? ""), JSON.stringify(one?.options));
check("…built from plain parts: words as words, no pictures or canvas, and a line to type", one?.type === true && c.cards.every((x) => x.pictures === 0));
check("the answered one is folded away", c?.answered === "1" && !c.cards.some((x) => x.id === "old-one"));
await shot("2-questions");

/* 4. Answering. */
await page.locator('[data-inbox-question="shelf-order"] [data-inbox-choose="b"]').dblclick();
await page.waitForFunction(() => !document.querySelector('[data-inbox-question="shelf-order"]'), null, { timeout: 10_000 }).catch(() => {});
check("a press on an option writes the answer through the Helper", question("shelf-order").answer === "b" && Math.abs(Date.parse(question("shelf-order").answeredAt) - Date.now()) < 20_000 && posts.some((p) => p.path === "/lanes/answer" && p.body.id === "shelf-order" && p.body.answer === "b"), JSON.stringify(posts));
check("…and nothing else in the file", question("shelf-size").answer === "" && question("card-look").answer === "" && lanesNow().coordinators[0].chats.length === 3);
await page.waitForFunction(() => document.querySelector('[data-inbox-jump="questions"]')?.getAttribute("data-inbox-count") === "2", null, { timeout: 15_000 }).catch(() => {});
c = await cards();
check("the answered card folds away and the shelf counts one fewer", !c?.cards.some((x) => x.id === "shelf-order") && c?.answered === "2" && (await shelf()).questions?.n === "2", `${c?.answered} ${(await shelf()).questions?.n}`);
await page.locator('[data-inbox-type="shelf-size"]').fill("as tall as two lines");
await page.locator('[data-inbox-send="shelf-size"]').click();
await page.waitForFunction(() => !document.querySelector('[data-inbox-question="shelf-size"]'), null, { timeout: 10_000 }).catch(() => {});
check("typed words are sent as the answer", question("shelf-size").answer === "as tall as two lines");
await page.locator('[data-inbox-question="card-look"] [data-inbox-tweak]').click();
await page.locator('[data-inbox-type="card-look"]').fill("show me a lighter one");
await page.locator('[data-inbox-send="card-look"]').click();
await page.waitForSelector('[data-inbox-question="card-look"] [data-inbox-asked-for]', { timeout: 10_000 }).catch(() => {});
check("New options sends an ask, not an answer, and the card stays", question("card-look").ask === "show me a lighter one" && question("card-look").answer === "" && (await page.locator('[data-inbox-question="card-look"]').count()) === 1, JSON.stringify(question("card-look")));

/* 5. Guides and pictures. */
await page.locator('[data-inbox-jump="guides"]').click();
await page.waitForSelector("[data-inbox-guide]", { timeout: 10_000 }).catch(() => {});
const guide = () => page.evaluate(() => { const g = document.querySelector("[data-inbox-guide]"); return g ? { title: g.getAttribute("data-inbox-guide"), newest: g.getAttribute("data-newest"), text: g.textContent ?? "", todo: g.querySelector('[data-inbox-part="guide-todo"]')?.textContent ?? "", rows: document.querySelectorAll("[data-inbox-guide-row]").length } : null; });
let g = await guide();
check("one press on Guides opens the newest guide whole", g?.title === "Laptop set-up and sync" && g.newest === "1" && g.text.includes("One command sends everything.") && g.text.includes("powershell sync.ps1") && g.text.includes("Last line of the laptop guide.") && /make one empty private repo/.test(g.todo), JSON.stringify(g).slice(0, 300));
check("…with the older ones one press further", g?.rows === 3);
await page.locator('[data-inbox-guide-row="1"]').click();
await page.waitForFunction(() => document.querySelector("[data-inbox-guide]")?.getAttribute("data-inbox-guide") === "Laptop copy (zip)", null, { timeout: 5000 }).catch(() => {});
check("a guide the Builder can't read says where it is instead of showing nothing", (await page.locator("[data-inbox-guide-nobody]").count()) === 1);
await page.locator("[data-inbox-back]").click();
writeFileSync(join(handovers, "MERGE-AUTO.md"), "# Merges that send themselves\n\nFinished work merges with no chat woken.\n\n- Say yes to the merge.\n- Tick one box.\n\nLast line of the merge guide.\n");
writeFileSync(GUIDES, readFileSync(GUIDES, "utf8").replace("\n- 22 Nov 2026 · **Laptop", "\n- 23 Nov 2026 · **Merges that send themselves** · `handovers/MERGE-AUTO.md` · finished work merges on its own · J: tick one box.\n- 22 Nov 2026 · **Laptop"));
await page.waitForFunction(() => /Merges that send themselves/.test(document.querySelector('[data-inbox-jump="guides"] [data-inbox-newest]')?.textContent ?? ""), null, { timeout: 25_000 }).catch(() => {});
s = await shelf();
check("a guide added to GUIDES.md shows as newest on the shelf, with no reload", s.guides?.n === "4" && /23 Nov · Merges that send themselves/.test(s.guides.newest), JSON.stringify(s.guides));
await page.locator('[data-inbox-jump="guides"]').click();
await page.waitForSelector("[data-inbox-guide]", { timeout: 10_000 }).catch(() => {});
g = await guide();
check("…and opens whole in one press", g?.title === "Merges that send themselves" && g.newest === "1" && g.text.includes("Finished work merges with no chat woken.") && g.text.includes("Last line of the merge guide.") && /tick one box/.test(g.todo), JSON.stringify(g).slice(0, 300));
await shot("3-guide");

await page.locator('[data-inbox-jump="pictures"]').click();
await page.waitForSelector("[data-inbox-picture-open]", { timeout: 10_000 }).catch(() => {});
await page.waitForFunction(() => { const i = document.querySelector("[data-inbox-picture-img]"); return !!i && i.complete && i.naturalWidth > 0; }, null, { timeout: 15_000 }).catch(() => {});
const pic = () => page.evaluate(() => { const f = document.querySelector("[data-inbox-picture-open]"), i = document.querySelector("[data-inbox-picture-img]"); return { open: f?.getAttribute("data-inbox-picture-open"), newest: f?.getAttribute("data-newest"), drawn: !!i && i.complete && i.naturalWidth > 0, list: [...document.querySelectorAll("[data-inbox-picture]")].map((b) => b.getAttribute("data-inbox-picture")) }; });
let p = await pic();
check("one press on Pictures opens the newest picture, drawn", p.open === "open/markup/round-1/newer.png" && p.newest === "1" && p.drawn, JSON.stringify(p));
check("…with every picture sent or received one press further: Mark up's and a chat's finished one", p.list.length === 3 && p.list.includes("open/shots/result.png") && p.list.includes("open/markup/round-1/older.png"), p.list.join());
await page.locator('[data-inbox-picture="open/shots/result.png"]').click();
await page.waitForFunction(() => { const i = document.querySelector("[data-inbox-picture-img]"); return document.querySelector("[data-inbox-picture-open]")?.getAttribute("data-inbox-picture-open") === "open/shots/result.png" && !!i && i.complete && i.naturalWidth > 0; }, null, { timeout: 10_000 }).catch(() => {});
p = await pic();
check("a press on another opens that one", p.open === "open/shots/result.png" && p.drawn, JSON.stringify(p));
await shot("4-pictures");
await page.locator('[data-inbox-jump="since"]').click();
await page.waitForSelector('[data-inbox-page="since"]', { timeout: 10_000 }).catch(() => {});
await page.locator("[data-inbox-told-toggle]").click();
check("Since shows what is not yet told, and what was told one press further", (await page.locator('[data-inbox-page="since"] [data-inbox-since-line="new"]').count()) === 2 && (await page.locator('[data-inbox-page="since"] [data-inbox-since-line="told"]').count()) === 1);
await page.locator("[data-inbox-back]").click();
check("Back to the chats shuts the page", (await page.locator("[data-inbox-page]").count()) === 0 && (await page.locator("[data-manager-column-body]").isVisible()));

/* 6. The card is picked onto the board as an Interface. */
await page.locator('[data-inbox-jump="questions"]').click();
const card = page.locator('[data-inbox-question="card-look"]');
await card.waitFor({ timeout: 10_000 }).catch(() => {});
await card.scrollIntoViewIfNeeded().catch(() => {});
await page.waitForTimeout(400);
const rect = await card.evaluate((e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }).catch(() => null);
const store = () => page.evaluate(() => window.__studioHistory?.doc?.() ?? null);
const picks = async () => ((await store())?.nodes ?? []).filter((n) => n.hooks?.["data-iface-pick"]);
if (rect) {
  await page.locator("[data-dissect-press]").click();
  const at = [rect.x + 6, rect.y + 4];
  await page.mouse.move(at[0] + 30, at[1] + 30, { steps: 3 });
  await page.mouse.move(at[0], at[1], { steps: 4 });
  await page.waitForSelector("[data-dissect-outline]", { timeout: 8000 }).catch(() => {});
  let same = false;
  for (let i = 0; i < 10 && !same; i++) {
    same = await page.evaluate((r) => { const o = document.querySelector("[data-dissect-outline]")?.getBoundingClientRect(); return !!o && Math.abs(o.width - r.w) < 2 && Math.abs(o.height - r.h) < 2 && Math.abs(o.x - r.x) < 2; }, rect);
    if (!same) { await page.keyboard.press(i % 2 ? "ArrowUp" : "ArrowDown"); await page.waitForTimeout(150); }
  }
  const tag = await page.evaluate(() => ({ name: document.querySelector("[data-dissect-name]")?.textContent ?? "", code: document.querySelector("[data-dissect-code]")?.getAttribute("data-dissect-code") ?? "", sure: document.querySelector("[data-dissect-code]")?.getAttribute("data-sure") ?? "" }));
  check("pick mode outlines the card itself and names the line that draws it", same && /^Question: Which look/.test(tag.name) && /^src\/features\/agents\/inbox\/InboxCard\.tsx:\d+$/.test(tag.code) && tag.sure === "MEASURED", JSON.stringify(tag));
  await shot("5-pick");
  await page.mouse.click(at[0], at[1]);
  await page.waitForFunction(() => (window.__studioHistory?.doc?.()?.nodes ?? []).some((x) => x.hooks?.["data-iface-pick"]), null, { timeout: 40_000 }).catch(() => {});
  await page.waitForTimeout(2500);
  const st = await store();
  const top = (await picks())[0];
  const parts = (st?.nodes ?? []).filter((n) => top && n.hooks?.["data-in"] === top.hooks["data-pick-key"]);
  const names = parts.map((n) => n.label);
  const kind = await page.evaluate(() => { const b = JSON.parse(localStorage.getItem("builder.builds") ?? "{}").state ?? {}; return b.projects?.find((x) => x.id === b.activeId)?.kind ?? null; });
  check("the card lands on the board, on an Interface build", !!top && kind === "interface" && /^Question: Which look/.test(top.label ?? top.hooks["data-iface-pick"]), JSON.stringify({ kind, label: top?.label }));
  check("…as one picture of the card at its own size", top?.featureId === "picture" && !!top.picture?.id && Math.abs(top.w / top.h - rect.w / rect.h) < 0.05, JSON.stringify({ f: top?.featureId, w: top?.w, h: top?.h, rect }));
  const want = ["Who asks", "Question", "What, why, how", "What", "Why", "How", "Options", "The coordinator's pick", "Type an answer"];
  check("…with its parts over it, each named: who asks, the question, What, Why, How, the options, the pick, the reply line", want.every((w) => names.includes(w)) && names.filter((n) => /^Option [AB]:/.test(n)).length === 2, names.join(" | "));
  check("…each inside the card and tied to the line that draws it", parts.length >= 11 && parts.every((n) => n.x >= top.x - 1 && n.y >= top.y - 1 && n.x + n.w <= top.x + top.w + 2 && n.y + n.h <= top.y + top.h + 2) && parts.filter((n) => want.includes(n.label)).every((n) => /^src\/features\/agents\/inbox\/InboxCard\.tsx:\d+$/.test(n.hooks?.["data-code"] ?? "") && n.hooks?.["data-sure"] === "MEASURED"), JSON.stringify(parts.filter((n) => want.includes(n.label)).map((n) => [n.label, n.hooks?.["data-code"], n.hooks?.["data-sure"]])).slice(0, 400));
  check("one pick lands one copy", (await picks()).length === 1);
  await shot("6-on-board");

  /* 7. Piece two: what J does to the card's parts on the board is how later questions are drawn. */
  const live1 = page.locator('[data-inbox-page] [data-inbox-question="card-look"]');
  await live1.waitFor({ timeout: 10_000 }).catch(() => {});
  const order = () => live1.evaluate((e) => ({ design: e.getAttribute("data-inbox-design"), order: e.getAttribute("data-inbox-order"),
    tops: Object.fromEntries([...e.querySelectorAll(":scope > [data-inbox-part]")].map((x) => [x.getAttribute("data-inbox-part"), getComputedStyle(x).display === "none" ? null : Math.round(x.getBoundingClientRect().top)])) })).catch(() => null);
  let o = await order();
  check("before J keeps a design the card is the default: who asks, the question, What/Why/How, the options, the pick, the reply", o?.design === "default" && o.order === "from,question,whole,background,options,pick,reply" && o.tops.from < o.tops.question && o.tops.question < o.tops.options && o.tops.options < o.tops.pick && o.tops.pick < o.tops.reply, JSON.stringify(o));
  check("with a picked card on the board, the panel offers to use its design", (await page.locator("[data-inbox-design-use]").count()) === 1 && (await page.locator('[data-inbox-design-line="default"]').count()) === 1);
  const byName = (n) => parts.find((x) => x.label === n);
  await page.evaluate(({ id, y }) => window.__studioHistory?.act?.("updateNode", id, { y }), { id: byName("Options").id, y: byName("Who asks").y - 6 });
  await page.evaluate((id) => window.__studioHistory?.act?.("removeNodes", [id]), byName("The coordinator's pick").id);
  await page.evaluate((id) => window.__studioHistory?.act?.("updateNode", id, { label: "Ways to go" }), byName("Options").id);
  await page.waitForTimeout(300);
  await page.locator("[data-inbox-design-use]").click();
  await page.waitForFunction(() => document.querySelector('[data-inbox-page] [data-inbox-question="card-look"]')?.getAttribute("data-inbox-design") === "mine", null, { timeout: 5000 }).catch(() => {});
  o = await order();
  check("Options dragged to the top of the board card: every question now starts with its options", o?.design === "mine" && /^options,from,question,whole,reply/.test(o.order ?? "") && o.tops.options < o.tops.from && o.tops.from < o.tops.question && o.tops.question < o.tops.reply, JSON.stringify(o));
  check("the pick line deleted on the board is left off the card; renaming a part changes nothing", o?.tops.pick === null && !(o.order ?? "").split(",").includes("pick"), JSON.stringify(o?.tops));
  check("the panel says the design in words, and it is kept for this browser", /options, who asks, question/.test(await page.locator("[data-inbox-design-words]").textContent().catch(() => "")) && /left off: the coordinator's pick/.test(await page.locator("[data-inbox-design-words]").textContent().catch(() => "")) && (await page.evaluate(() => JSON.parse(localStorage.getItem("polio.inbox.design") ?? "null")?.hidden?.join())) === "pick");
  check("a card drawn with the design still answers", (await live1.locator("[data-inbox-choose]").count()) === 2 && (await live1.locator("[data-inbox-type]").isVisible()));
  await shot("7-my-design");
  await page.locator("[data-inbox-design-clear]").click();
  await page.waitForTimeout(300);
  o = await order();
  check("Back to the default puts the card back", o?.design === "default" && o.tops.question < o.tops.options && o.tops.pick !== null && (await page.evaluate(() => localStorage.getItem("polio.inbox.design"))) === null, JSON.stringify(o));
} else check("the question card is drawn to pick", false);

check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
await browser.close();
await live?.close?.();
const failed = results.filter((r) => !r).length;
console.log(failed ? `\n${failed} of ${results.length} failed` : `\nall ${results.length} passed`);
process.exit(failed ? 1 : 0);
