#!/usr/bin/env node
/**
 * 🗂 SHELF (J, 1 Dec 2026; brief Pleo/handovers/open/shelf-brief.md): the C-Panel's models grouped by animal, folders
 * that fold and stay folded, a note box that grows over its menu, and his own tags.
 *
 *   0. pure (files/shelf.ts, verdictRules.ts): crab3 and crab3r2 sit under one Crab folder in Creatures, newest round
 *      first and open, the older folded; only the way to the newest round opens by default; a fold J makes is kept;
 *      a numbered .blend save is the same model as its .glb; tags delete and move; his commands are offered as tags
 *      and his repeated words join them; the biome is read off the model;
 *   1. the Builder, C-Panel → Lanterns: Folders by animal is the layout, one Crab folder holds both crab rounds (the
 *      newer open, the older folded), the pathway reads Lanterns › Creatures › Crab; folding Crab stays after a reload;
 *   2. Questions: a long note grows and floats wider than its line, Esc puts it back; the biome tag is ticked for him;
 *      a tag deletes;
 *   3. no page errors.
 *
 *   POLIO_TURBO_ROOT=C:/Users/Josh/Downloads/Pleo npx next dev --webpack -p 3340
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/shelf.mjs http://localhost:3340
 *
 * Covers: src/features/agents/coordpanel/files/shelf.ts, src/features/agents/coordpanel/cycler/QuestionCards.tsx,
 * src/features/agents/coordpanel/cycler/qcards.ts, src/features/agents/coordpanel/files/folders.ts,
 * src/features/verdict/verdictRules.ts, src/features/verdict/TagChips.tsx, src/features/verdict/GrowNote.tsx,
 * src/features/verdict/VerdictButtons.tsx
 */
import { chromium } from "playwright-core";

const BASE = (process.argv[2] ?? "http://localhost:3340").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

/* ---- the models (Lanterns, 1 Dec: crab3 then crab3r2 in one takes_r3 folder) ---- */
const NOW = Date.now();
const m = (path, minsAgo) => { const name = path.split("/").pop().replace(/\.(glb|blend)$/, ""); const ext = path.endsWith(".blend") ? "blend" : "glb"; return { name, path, ext, size: 800_000, at: NOW - minsAgo * 60_000 }; };
const CRAB = "creatures/spidercrab/takes_r3";
const MODELS = [
  m(`${CRAB}/crab3r2_reef.glb`, 5), m(`${CRAB}/1364_crab3r2_reef.blend`, 5), m(`${CRAB}/crab3r2_tank.glb`, 6),
  m(`${CRAB}/crab3_reef.glb`, 60), m(`${CRAB}/1362_crab3_reef.blend`, 60), m(`${CRAB}/crab3_tank.glb`, 61),
  m("creatures/mammoth/mammoth_r3_t1.glb", 300), m("creatures/mammoth/mammoth_r3_t2.glb", 301),
  m("movement/webswing/round-7/webswing_r7_l1.glb", 200), m("trials/spider_anims7.blend", 900),
];

/* ---- 0. pure ---- */
const S = await import("../src/features/agents/coordpanel/files/shelf.ts").catch((e) => { check("shelf.ts loads", false, String(e?.message ?? e).split("\n")[0]); return null; });
const Q = await import("../src/features/agents/coordpanel/cycler/qcards.ts");
const F = await import("../src/features/agents/coordpanel/files/folders.ts");
const V = await import("../src/features/verdict/verdictRules.ts");
const items = F.onePerModel(MODELS);
check("0: a numbered .blend save and its .glb are one model", items.filter((x) => /crab3r2_reef/.test(x.path)).length === 1 && items.find((x) => /crab3r2_reef/.test(x.path))?.both === true, JSON.stringify(items.map((x) => x.name)));
if (S) {
  const boxes = Q.questionBoxes(items, []);
  const shelf = S.shelfOf(boxes);
  const creatures = shelf.find((p) => p.id === "creatures"), crab = creatures?.subjects.find((s) => s.name === "Crab");
  check("0: crab3 and crab3r2 sit under one Crab folder in Creatures, newest round first", !!crab && crab.boxes.map((b) => b.id).join() === "stem:crab3r2,stem:crab3", JSON.stringify(crab?.boxes.map((b) => b.id)));
  check("0: parts in J's order: Creatures, Moves, then Trials; the newest animal first", shelf.map((p) => p.name).join() === "Creatures,Moves,Trials" && creatures.subjects.map((s) => s.name).join() === "Crab,Mammoth", JSON.stringify(shelf.map((p) => [p.name, p.subjects.map((s) => s.name)])));
  check("0: a file with no animal folder takes its name's first word (trials/spider_anims7 → Spider)", shelf.find((p) => p.id === "trials")?.subjects[0]?.name === "Spider");
  const d = S.openByDefault(shelf);
  check("0: only the way to the newest round opens: Creatures, Crab, crab3r2; crab3 folded", d.has("part:creatures") && d.has("subject:creatures/spidercrab") && d.has("round:stem:crab3r2") && !d.has("round:stem:crab3") && !d.has("part:moves") && !d.has("subject:creatures/mammoth"));
  const folded = S.flipFold({}, d, "subject:creatures/spidercrab");
  check("0: a fold J makes is kept over the default, a second press opens it again", !S.isOpen(folded, d, "subject:creatures/spidercrab") && S.isOpen(S.flipFold(folded, d, "subject:creatures/spidercrab"), d, "subject:creatures/spidercrab"));
  check("0: the pathway: Lanterns › Creatures › Crab", S.pathwayOf("Lanterns", shelf, {}, d).map((w) => w.name).join(" › ") === "Lanterns › Creatures › Crab");
}
const T = [{ name: "a", means: "1" }, { name: "b", means: "2" }, { name: "c", means: "3" }];
check("0: a tag deletes, and moves to another place", V.removeTag(T, "B").map((t) => t.name).join() === "a,c" && V.moveTag(T, "c", 0).map((t) => t.name).join() === "c,a,b");
const ideas = V.suggestTags(["make the legs thicker please", "the legs thicker and longer", "too dark"], [{ name: "Realism", means: "x" }]);
check("0: his commands are offered (More detailed, Threat display …), not the ones he kept, and his repeated words join them", ideas.some((t) => t.name === "More detailed") && ideas.some((t) => t.name === "Threat display") && !ideas.some((t) => t.name === "Realism") && ideas.some((t) => /legs thicker/i.test(t.name)), JSON.stringify(ideas.map((t) => t.name)));
check("0: the biome is read off the model", V.biomeOf("creatures/spidercrab/takes_r3/crab3r2_reef") === "reef" && V.biomeOf("mammoth_r3_t1") === "steppe" && V.biomeOf("webswing_r7_l1") === "" && V.biomeTag("reef").name === "Biome: reef");

/* ---- the stand-in Helper ---- */
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const C = { id: uid(56), name: "Coordinator 56", kind: "coordinator", state: "work", lane: "coordinator-56", code: "C56", emoji: "🧭", lastSeen: new Date().toISOString(), turns: 1 };
const CRABCHAT = { id: uid(7), name: "CRAB", code: "CRAB", emoji: "🦀", kind: "lane", state: "need", runBy: C.id, lastSeen: new Date().toISOString(), turns: 1 };
const DECISION = { id: "crab3r2-reef", order: 1, about: "crab", question: "Which crab for the reef?", asked: new Date(NOW - 600_000).toISOString(), answer: "", answeredAt: "", options: [{ key: "a", label: "Reef crab" }, { key: "b", label: "Tank crab" }] };
const FEED = { decisions: [DECISION], merges: [], checks: [], iterations: [], coordinators: [{ id: "c", name: "Coordinator", chats: [C, CRABCHAT] }] };
const LIST = { ok: true, blender: true, projects: [{ id: "lanterns", name: "Lanterns", count: MODELS.length, groups: [
  { name: "creatures", models: MODELS.filter((x) => x.path.startsWith("creatures")) },
  { name: "movement", models: MODELS.filter((x) => x.path.startsWith("movement")) },
  { name: "trials", models: MODELS.filter((x) => x.path.startsWith("trials")) },
] }] };
async function standIn(ctx, origin) {
  await ctx.route(`${HELPER}/**`, (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    const cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (body, status = 200) => r.fulfill({ status, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type, x-polio-preview" }, body: "" });
    if (u.pathname === "/health") return json({ helper: true, paired: true });
    if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
    if (u.pathname === "/projects/models") return json(LIST);
    if (method === "POST") return json({ ok: true });
    if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
    return r.fulfill({ status: 404, headers: cors, body: "" });
  });
  await ctx.route(/\/api\/lanes(\/file)?(\?.*)?$/, (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
  await ctx.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
}

let browser;
const errors = [];
try {
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined, args: (process.env.CHROMIUM_ARGS ?? "").split(" ").filter(Boolean) });
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 1000 } });
  await standIn(ctx, new URL(BASE).origin);
  await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.setItem("polio.agents.leftWidth.fit", "560"); localStorage.setItem("polio.private", "off"); } catch {} });
  const page = await ctx.newPage();
  page.setDefaultTimeout(120_000);
  page.on("pageerror", (e) => errors.push(e.message));

  const openLanterns = async () => {
    await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded" });
    await page.locator("[data-agents-key]").first().waitFor({ timeout: 120_000 });
    await page.waitForTimeout(1200);
    if (!(await page.locator("[data-agents-docked]").count())) await page.locator("[data-agents-key]").first().click().catch(() => {});
    if (!(await page.locator('[data-cpanel-files-folder="models:lanterns"]').count())) await page.locator("[data-head-files]").click({ timeout: 60_000 });
    await page.locator('[data-cpanel-files-folder="models:lanterns"]').click({ timeout: 15_000 });
    await page.waitForSelector("[data-shelf], [data-qcards-box]", { timeout: 15_000 }).catch(() => {});
    await page.waitForTimeout(800);
  };
  const read = () => page.evaluate(() => {
    const crab = document.querySelector('[data-shelf-subject="creatures/spidercrab"]');
    return {
      layout: document.querySelector("[data-qcards]")?.getAttribute("data-qcards"),
      crabOpen: crab?.getAttribute("data-open"),
      rounds: crab ? [...crab.querySelectorAll("[data-qcards-box]")].map((b) => `${b.getAttribute("data-qcards-box")}:${b.getAttribute("data-shelf-round")}`) : [],
      mammoth: document.querySelector('[data-shelf-subject="creatures/mammoth"]')?.getAttribute("data-open"),
      way: [...document.querySelectorAll("[data-shelf-crumb]")].map((c) => c.textContent).join(" › "),
    };
  });

  /* 1. the shelf */
  await openLanterns();
  const one = await read();
  check("1: Folders by animal is the layout; one Crab folder holds both crab rounds, crab3r2 open and crab3 folded; Mammoth folded", one.layout === "shelf" && one.crabOpen === "1" && one.rounds.join() === "stem:crab3r2:open,stem:crab3:folded" && one.mammoth === "0", JSON.stringify(one));
  check("1: the pathway reads Lanterns › Creatures › Crab", one.way === "Lanterns › Creatures › Crab", one.way);
  await page.click('[data-shelf-fold="round:stem:crab3"]');
  const both = await read();
  await page.click('[data-shelf-fold="subject:creatures/spidercrab"]');
  await openLanterns();
  const after = await read();
  check("1: an older round opens in place; folding Crab stays folded after a reload", both.rounds.join() === "stem:crab3r2:open,stem:crab3:open" && after.crabOpen === "0" && after.rounds.length === 0, JSON.stringify({ both, after }));

  /* 2. the note box and tags, in Questions */
  await page.locator("[data-cpanel-files-close]").click().catch(() => {});
  await page.waitForSelector('[data-head-open="questions"]', { timeout: 30_000 }).catch(() => {});
  await page.locator('[data-head-open="questions"]').first().click().catch(() => {});
  const opt = '[data-inbox-question="crab3r2-reef"] [data-inbox-option="a"]';
  await page.waitForSelector(opt, { timeout: 15_000 }).catch(() => {});
  /* 🎯 ROUNDS3: one press sends; the optional words box opens from "+ say why". */
  await page.locator(`${opt} [data-verdict-button="again"]`).click();
  await page.locator(`${opt} [data-verdict-why]`).click();
  const note = `${opt} [data-verdict-words]`;
  await page.waitForSelector(note, { timeout: 5_000 }).catch(() => {});
  const line = await page.locator(`${opt} [data-grow-note]`).boundingBox();
  await page.locator(note).fill("Make the shell much rougher with barnacles, the legs longer and thinner, the claws bigger with a threat display before it charges, and keep the colours of the reef it lives on");
  await page.waitForTimeout(300);
  const grown = await page.evaluate((sel) => { const a = document.querySelector(sel); const r = a.getBoundingClientRect(); return { state: a.parentElement.getAttribute("data-grow-note"), w: r.width, h: r.height, fits: a.scrollHeight <= a.clientHeight + 2 }; }, note);
  check("2: a long note grows: it floats over its line, at least as wide and taller, the whole prompt in view", grown.state === "grown" && grown.w >= (line?.width ?? 0) - 1 && grown.h > (line?.height ?? 24) + 10 && grown.fits, JSON.stringify({ line, grown }));
  /* A narrow line (a take's cell in a round): it widens over the menu around it. */
  await page.locator(note).press("Escape");
  await page.evaluate((sel) => { document.querySelector(sel).style.width = "240px"; }, opt);
  await page.waitForTimeout(150);
  const narrow = await page.locator(`${opt} [data-grow-note]`).boundingBox();
  await page.locator(note).focus();
  await page.locator(note).press("End");
  await page.locator(note).type(" ok");
  await page.waitForTimeout(250);
  const wide = await page.evaluate((sel) => { const a = document.querySelector(sel); const r = a.getBoundingClientRect(); return { state: a.parentElement.getAttribute("data-grow-note"), w: r.width, h: r.height }; }, note);
  check("2: on a narrow line it floats wider than the line, over the menu around it", wide.state === "grown" && wide.w > (narrow?.width ?? 0) + 100 && wide.h > 40, JSON.stringify({ narrow, wide }));
  await page.locator(note).press("Escape");
  await page.waitForTimeout(200);
  const shrunk = await page.evaluate((sel) => ({ state: document.querySelector(sel)?.parentElement.getAttribute("data-grow-note"), words: document.querySelector(sel)?.value.length }), note);
  check("2: Esc puts it back on its line, his words kept", shrunk.state === "line" && shrunk.words > 100, JSON.stringify(shrunk));
  await page.locator(opt).hover();
  await page.waitForSelector(`${opt} [data-tag-auto]`, { timeout: 5000 }).catch(() => {});
  const auto = await page.locator(`${opt} [data-tag-auto]`).getAttribute("aria-pressed").catch(() => null);
  const autoName = await page.locator(`${opt} [data-tag-auto]`).getAttribute("data-tag-auto").catch(() => null);
  check("2: the biome tag is offered from the model on hover (ROUNDS3: not ticked for him)", autoName === "Biome: reef" && auto === "false", JSON.stringify({ autoName, auto }));
  await page.locator(`${opt} [data-tag-add]`).click();
  const ideaShown = await page.locator(`${opt} [data-tag-idea="More detailed"]`).count();
  await page.locator(`${opt} [data-tag-idea="More detailed"]`).click().catch(() => {});
  await page.locator(`${opt} [data-tag-delete="life stages"]`).click().catch(() => {});
  await page.waitForTimeout(200);
  const kept = await page.evaluate(() => JSON.parse(localStorage.getItem("polio.verdict.tags") ?? "[]").map((t) => t.name));
  check("2: an offered tag keeps with one press; a tag deletes", ideaShown === 1 && kept.includes("More detailed") && !kept.includes("life stages") && !(await page.locator(`${opt} [data-tag-kept="life stages"]`).count()), JSON.stringify(kept));
} catch (e) {
  check("the run finished", false, String(e?.stack ?? e).split("\n").slice(0, 3).join(" "));
} finally {
  await browser?.close();
}
check("3: no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
