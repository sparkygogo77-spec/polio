#!/usr/bin/env node
/**
 * 🎞 ANIMCOURSE (J, 10 Dec 2026): in the animation map a mob walks a course of every move it has, then lives a day on
 * its home ground (made anew at every Helper restart; a cave dug to the size J gives; silk hammocks for a spider). The
 * time line backs up to the same frame, and Mark up is told the move and the second.
 *
 *   node --import ../shared/pw-args.mjs tests/animcourse.mjs http://localhost:3294
 *
 * No browser: the course's rules (`courseRules.ts`) and the ground's (`homeRules.ts`). The Builder: the real spider
 * .glb of this PC served under a test address (skipped when the file is not there).
 */
import fs from "node:fs";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";
import { overlaps, describe } from "./lib/no-overlap.mjs";
import { KINDS, buildCourse, courseAt, hop, kindOfClip, labelOf, leftOut, nudge, sayNow, stepOn } from "../src/features/animmap/course/courseRules.ts";
import { HABITATS, groundOf, habitatOf, seedOf, spinsHammocks } from "../src/features/animmap/course/homeRules.ts";

const BASE = (process.argv[2] ?? "http://localhost:3294").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const LL = "C:/Users/Josh/Documents/LanternLive";
const SPIDER = [`${LL}/creatures/spider/orb/spider_orb_a100.glb`, `${LL}/creatures/spider/orb/spider_orb.glb`].find((f) => fs.existsSync(f)) ?? null;
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

/* ---- the course's rules ---- */
const kinds = { croc_walk: "walk", croc_walk_start: "start", croc_walk_stop: "stop", croc_turn_left: "turn", croc_back_up: "back", croc_belly_run: "run", croc_swim: "swim", croc_death_roll: "death", croc_bite: "attack", croc_threat: "threat", croc_hurt: "hurt", mammoth_fight_stuck_web: "react", spider_ceiling_walk: "climb", spider_pounce: "jump", trex_drink: "feed", trex_sleep: "rest", spider_groom_legs: "groom", spider_idle: "idle", w_fly: "fly", titanoboa_creep: "sneak", spider_sidestep_left: "side" };
const wrong = Object.entries(kinds).filter(([n, k]) => kindOfClip(n) !== k).map(([n, k]) => `${n}: ${kindOfClip(n)} not ${k}`);
check("1. a clip's name says what kind of move it is (a walk, a turn, a start, a fight …)", wrong.length === 0, wrong.join("; "));
check("1a. a layer and another age's clip are left off the course, with why; a name loses the mob's word", !!leftOut("titanoboa_layer_tongue_flick") && !!leftOut("kraken_juvenile_crawl") && leftOut("croc_walk") === null && labelOf("croc_belly_run") === "belly run");

const clip = (name, seconds, ahead = 0, turn = 0, left = 0) => ({ name, seconds, step: { ahead, left, turn } });
const CROC = [clip("croc_idle", 4), clip("croc_walk", 2, 3), clip("croc_gallop", 1, 6), clip("croc_belly_run", 1.2), clip("croc_stalk", 5, 2), clip("croc_swim", 4, 8), clip("croc_turn_left", 1.5, 0, Math.PI / 2), clip("croc_turn_right", 1.5, 0, -Math.PI / 2),
  clip("croc_walk_start", 1, 0.5), clip("croc_walk_stop", 1, 0.5), clip("croc_back_up", 2, -1), clip("croc_bite", 1), clip("croc_threat", 3), clip("croc_hurt", 0.8), clip("croc_death", 3), clip("croc_layer_blink", 0.3), clip("croc_baby_walk", 2, 1)];
const c = buildCourse(CROC, "course", 2);
const names = c.legs.map((l) => l.clip);
check("2. the course holds every move once (15 of 17), a layer and a baby's walk named as left out", c.legs.length === 15 && new Set(names).size === 15 && c.out.length === 2 && c.out.every((o) => o.why.length > 10), `${c.legs.length} legs, out ${c.out.map((o) => o.clip)}`);
check("2a. it runs from standing up through the gaits to its fights, and dies last", names[0] === "croc_idle" && names.indexOf("croc_walk_start") < names.indexOf("croc_walk") && names.indexOf("croc_walk") < names.indexOf("croc_gallop") && names.indexOf("croc_gallop") < names.indexOf("croc_bite") && names.at(-1) === "croc_death", names.join(" "));
check("2b. turns are put between the gaits, so the line bends", names.indexOf("croc_turn_left") > names.indexOf("croc_walk") && names.indexOf("croc_turn_left") < names.indexOf("croc_bite") && names.indexOf("croc_turn_right") < names.indexOf("croc_bite"), names.join(" "));
let ok = true, at = 0;
for (const l of c.legs) { if (Math.abs(l.at - at) > 1e-9) ok = false; at += l.seconds; }
check("2c. the legs fill one time line end to end", ok && Math.abs(c.seconds - at) < 1e-9, `${c.seconds.toFixed(2)} s`);
/* Each leg begins where the one before left the body. */
let chain = true;
for (let i = 1; i < c.legs.length; i++) { const p = c.legs[i - 1]; let e = p.from; for (let k = 0; k < p.plays; k++) e = stepOn(e, p.step); const f = c.legs[i].from; if (Math.hypot(e.x - f.x, e.z - f.z) > 1e-9 || Math.abs(e.yaw - f.yaw) > 1e-9) chain = false; }
check("2d. each move begins where the last one ended and facing the way it left it", chain);
const gallop = c.legs.find((l) => l.clip === "croc_gallop"), belly = c.legs.find((l) => l.clip === "croc_belly_run"), walk = c.legs.find((l) => l.clip === "croc_walk");
check("2e. a short gait is played round until it has covered ground; a long one once", gallop.plays === 3 && gallop.seconds === 3 && walk.plays === 2 && c.legs.find((l) => l.clip === "croc_swim").plays === 1);
check("2f. a gait the file made on the spot is carried at the body's pace (a run at twice a walk); one with its own travel is not", belly.carried === 4 && walk.carried === 0 && Math.abs(belly.step.ahead - 4.8) < 1e-9 && c.legs.find((l) => l.clip === "croc_bite").carried === 0);
const a = courseAt(c, walk.at + 2.5), again = courseAt(c, walk.at + 2.5);
check("3. second t of the course is always the same move, play and place", a.leg.clip === "croc_walk" && a.play === 1 && Math.abs(a.clipAt - 0.5) < 1e-9 && JSON.stringify(a) === JSON.stringify(again) && Math.abs(Math.hypot(a.base.x - walk.from.x, a.base.z - walk.from.z) - 3) < 1e-9, `play ${a.play}, ${a.clipAt.toFixed(2)} s in`);
check("3a. back a move goes to this move's start, then the one before; on a move to the next; a frame is a thirtieth", hop(c, walk.at + 1, -1) === walk.at && hop(c, walk.at + 0.1, -1) === c.legs[walk.n - 2].at && hop(c, walk.at + 1, 1) === c.legs[walk.n].at && Math.abs(nudge(c, 1, 1) - (1 + 1 / 30)) < 1e-9 && nudge(c, 0, -1) === 0);
const says = sayNow("Croc", c, walk.at + 2.5);
check("3b. a frozen frame is named in words: the mob, the move, its clip, the second in it and on the course", /^Croc on its course: move \d+ of 15, walk \(croc_walk, walking\), 2\.50 s into its 4\.00 s, at 0:\d\d\.\d of 0:\d\d\.\d$/.test(says), says);
const home = buildCourse([...CROC, clip("croc_sleep", 5), clip("croc_wake", 2)], "home", 2).legs.map((l) => l.clip);
check("4. the day at home is another order: asleep first, up, about, the hunt, the kill; it still dies last", home[0] === "croc_sleep" && home.indexOf("croc_wake") < home.indexOf("croc_walk") && home.indexOf("croc_stalk") < home.indexOf("croc_bite") && home.at(-1) === "croc_death" && home.join() !== [...names, "croc_sleep", "croc_wake"].join(), home.join(" "));
check("4a. every kind has its words and its colour", Object.values(KINDS).every((k) => k.words && /^#[0-9a-f]{6}$/i.test(k.colour)));

/* ---- the home ground's rules ---- */
check("5. where a mob lives: spider and bat a cave, shark and crab the sea, croc a river bank, mammoth snow; only spiders spin hammocks", habitatOf("Spider") === "cave" && habitatOf("Spider crab") === "sea" && habitatOf("megalodon") === "sea" && habitatOf("Croc") === "swamp" && habitatOf("Mammoth") === "snow" && habitatOf("T-rex") === "plains" && habitatOf("Orangutan") === "jungle" && spinsHammocks("Spider") && !spinsHammocks("Spider crab") && HABITATS.cave.asksSize && !HABITATS.sea.asksSize);
const LINE = []; for (let i = 0; i <= 60; i++) LINE.push([Math.sin(i / 12) * 10, i * 1.5]);
const size = { w: 8, h: 3, d: 9 };
const far = (x, z) => Math.min(...LINE.map((p) => Math.hypot(p[0] - x, p[1] - z)));
/* A block's nearest edge to the line, and whether it stands in the body's way (between the floor and its height). */
const inWay = (g, b) => far(b.x, b.z) - Math.hypot(b.w, b.d) / 2 < g.clear.half - 1.5 * g.unit && b.y + b.h / 2 > 0.3 && b.y - b.h / 2 < size.h;
for (const h of Object.keys(HABITATS)) {
  const g = groundOf(h, 7, LINE, size, { hammocks: true });
  const bad = g.blocks.filter((b) => inWay(g, b));
  check(`6. ${h}: ${g.blocks.length} blocks round the line and none in the body's way`, g.blocks.length > 150 && g.blocks.length < 16000 && bad.length === 0, bad.slice(0, 2).map((b) => JSON.stringify(b)).join(" "));
}
const cave = groundOf("cave", 7, LINE, size, { hammocks: true }), same = groundOf("cave", 7, LINE, size, { hammocks: true }), other = groundOf("cave", 8, LINE, size, { hammocks: true });
const roofs = cave.blocks.filter((b) => b.shell && far(b.x, b.z) < cave.clear.half - cave.unit && b.y - b.h / 2 > 0.5);
const lowest = Math.min(...roofs.map((b) => b.y - b.h / 2));
check("7. a cave is dug to the mob: wider than its longest side, its roof and every stalactite above its back", cave.clear.half * 2 > size.d && cave.clear.high > size.h * 1.5 && roofs.length > 50 && lowest >= cave.clear.high - 1e-6, `clear ${(cave.clear.half * 2).toFixed(1)} wide × ${cave.clear.high.toFixed(1)} high, lowest rock ${lowest.toFixed(1)}`);
const bigger = groundOf("cave", 7, LINE, { w: 16, h: 6, d: 18 }, {});
check("7a. a bigger size from J digs a bigger cave", bigger.clear.half > cave.clear.half * 1.7 && bigger.clear.high > cave.clear.high * 1.6);
check("7b. the same seed is the same ground; a new seed (a Helper restart) is a new one", JSON.stringify(cave.blocks) === JSON.stringify(same.blocks) && JSON.stringify(cave.blocks) !== JSON.stringify(other.blocks) && seedOf("1765400000:creature:spider") !== seedOf("1765400001:creature:spider"));
const hm = cave.hammocks;
check("8. silk hammocks are slung wall to wall over its way: anchored past the clear way, sagging, never down on its back", hm.length >= 2 && hm.every((k) => Math.hypot(k.left[0] - k.right[0], k.left[2] - k.right[2]) >= cave.clear.half * 2 && k.low >= size.h * 1.15 - 1e-6 && k.rim > k.low && k.strands >= 40) && cave.strands.length === hm.reduce((s, k) => s + k.strands, 0), hm.map((k) => `rim ${k.rim.toFixed(1)} low ${k.low.toFixed(1)} ${k.strands} threads`).join("; "));
check("8a. no hammocks without a spinner", groundOf("cave", 7, LINE, size, {}).hammocks.length === 0);

/* ---- the Helper says when it started ---- */
const srv = fs.readFileSync(new URL("../helper/server/server.ts", import.meta.url), "utf8");
check("9. the Helper's /health says when it started (the seed of every home ground)", /export const HELPER_STARTED = Date\.now\(\);/.test(srv) && /path === "\/health"[^\n]*started: HELPER_STARTED/.test(srv));

/* The real spider file: every clip of it is on the course or named as left out. */
if (SPIDER) {
  const b = fs.readFileSync(SPIDER);
  const gltf = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString("utf8"));
  const all = (gltf.animations ?? []).map((x) => x.name);
  const sc = buildCourse(all.map((n) => clip(n, 2)), "course", 3);
  check("10. the real spider file: every one of its clips is on the course or named as left out", all.length > 10 && sc.legs.length + sc.out.length === all.length && sc.legs.length >= all.length - 8, `${all.length} clips: ${sc.legs.length} on, ${sc.out.length} out`);
}

/* ---- the Builder ---- */
if (!SPIDER) check("11. (no spider .glb on this PC: the 3D checks are not tried)", true, "skipped");
else {
  const glb = fs.readFileSync(SPIDER);
  const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
  const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
  const C = { id: uid(15), name: "Coordinator 15", lane: "coordinator-15", state: "work", kind: "coordinator", code: "C15", lastSeen: ago(1), turns: 1, note: "Steering.", messages: [{ at: ago(3), text: "Here." }] };
  const FEED = { decisions: [], merges: [], checks: [], iterations: [], coordinators: [{ id: "c", name: "Coordinator", chats: [C] }] };
  let started = 1765400000000;
  const browser = await chromium.launch({ args: ["--no-sandbox"] });
  const errors = [];
  try {
    const origin = new URL(BASE).origin;
    const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, reducedMotion: "reduce" });
    await ctx.route(`${HELPER}/**`, (r) => {
      const u = new URL(r.request().url()), method = r.request().method();
      const cors = { "access-control-allow-origin": origin, vary: "Origin" };
      const json = (body) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
      if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
      if (u.pathname === "/health") return json({ helper: true, paired: true, started });
      if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
      if (method === "POST") return json({ ok: true, at: Date.now() });
      if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
      return r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><title>helper stub</title><body>helper" });
    });
    await ctx.route("**/__test/spider.glb", (r) => r.fulfill({ status: 200, contentType: "model/gltf-binary", body: glb }));
    await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
    await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.setItem("polio.private", "off"); localStorage.removeItem("polio.animcourse.v1"); localStorage.setItem("polio.movesScreen.v1", "{}"); } catch {} });
    await ctx.addInitScript(() => { addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = "nextjs-portal{display:none!important}"; document.head.append(s); }); });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    const said = [];
    page.on("console", (m) => { if (/animcourse/.test(m.text())) said.push(m.text().slice(0, 300)); });
    page.setDefaultTimeout(30_000);
    /* A dev server compiles the page on its first load, and a busy PC takes minutes over it. */
    page.setDefaultNavigationTimeout(300_000);
    await openBoard(page, BASE, "solface");
    await page.waitForSelector("[data-agents-key], [data-agents-docked]", { timeout: 120_000 });
    await page.waitForTimeout(1200);
    if (!(await page.locator("[data-agents-docked]").count())) await page.locator("[data-agents-key]").first().click().catch(() => {});
    await page.waitForFunction(() => !!window.__animMapPlace, null, { timeout: 60_000 }).catch(() => {});
    await page.evaluate(() => window.__animMapPlace.panel(true));
    await page.waitForSelector("[data-panel-slot=animmap] [data-animmap]", { timeout: 120_000 }).catch(() => {});
    await page.waitForFunction(() => !!window.__mapModels, null, { timeout: 60_000 }).catch(() => {});
    await page.evaluate(() => window.__mapModels.set([{ id: "creature:spider", name: "Spider", url: "/__test/spider.glb" }]));
    await page.locator("[data-animmap-chip='kind:mobs']").click();
    await page.locator("[data-animmap-chip='thing:spider']").click();
    await page.waitForSelector("[data-anim-course][data-course-status=ready]", { timeout: 180_000 }).catch(() => {});
    await page.waitForFunction(() => (window.__animCourse?.state().legs ?? 0) > 0 && window.__animCourse.state().frames > 0, null, { timeout: 120_000 }).catch(() => {});
    const st = () => page.evaluate(() => window.__animCourse?.state() ?? null);
    const seek = (t) => page.evaluate((t) => { window.__animCourse.seek(t); return window.__animCourse.state(); }, t);

    const s0 = await st();
    check("11. the Spider's course stands in the animation map: its model open, every move a leg, drawn", s0?.ready && s0.scenario === "course" && s0.legs >= 20 && s0.seconds > 30 && s0.frames > 0, JSON.stringify({ legs: s0?.legs, seconds: s0?.seconds, left: s0?.left, size: s0?.size, status: await page.locator("[data-anim-course]").getAttribute("data-course-status").catch(() => "none"), said, errors: errors.slice(0, 2) }));
    const stretch = await page.locator("[data-course-stretch]").count(), moves = await page.locator("[data-course-move]").count();
    check("11a. the time line has one stretch a move and every move is a key by its words (no icon each)", stretch === s0?.legs && moves === s0?.legs && (await page.locator("[data-course-move] svg").count()) === 0, `${stretch} stretches, ${moves} keys`);

    /* Plays by itself (while it is on screen: off screen it rests): a little later it is further on. */
    await page.locator("[data-course-box]").scrollIntoViewIfNeeded().catch(() => {});
    await page.waitForFunction((t) => window.__animCourse.state().t > t + 0.15, s0?.t ?? 0, { timeout: 60_000 }).catch(() => {});
    const s1 = await st();
    check("12. it plays by itself: the course's clock runs and the picture is drawn again", s1.t > s0.t && s1.frames > s0.frames, `t ${s0.t} → ${s1.t}, frames ${s0.frames} → ${s1.frames}`);

    /* Pause, then back up: the same second is the same frame at the same place. */
    await page.locator("[data-course-play]").click();
    const legs = await page.evaluate(() => [...document.querySelectorAll("[data-course-move]")].map((e) => e.getAttribute("data-course-move")));
    const walkAt = await page.evaluate(() => { const b = document.querySelector("[data-course-move=spider_walk]"); b?.click(); return window.__animCourse.state(); });
    const w1 = await seek(walkAt.t + 1.0), w2 = await seek(walkAt.t + 3.0), w1b = await seek(walkAt.t + 1.0);
    check("13. paused and backed up, the same second is the same move at the same place", w1.clip === "spider_walk" && JSON.stringify(w1.at) === JSON.stringify(w1b.at) && w1.heading === w1b.heading && w1.t === w1b.t, `${JSON.stringify(w1.at)} = ${JSON.stringify(w1b.at)}`);
    const went = Math.hypot(w2.at[0] - w1.at[0], w2.at[2] - w1.at[2]);
    check("13a. the walk carries it over the ground by the file's own travel", went > 1, `${went.toFixed(2)} blocks in 2 s`);
    const f0 = (await st()).frames;
    await page.waitForTimeout(900);
    const f1 = (await st()).frames;
    check("13b. paused, nothing is drawn again (a still course costs nothing)", f1 === f0 && (await page.locator("[data-anim-course][data-course-frozen]").count()) === 1, `frames ${f0} → ${f1}`);

    /* No jump where one move hands over to the next. */
    const info = await page.evaluate(() => { const out = []; const H = window.__animCourse; const total = H.state().seconds; const ats = [...document.querySelectorAll("[data-course-stretch]")].map((b) => { b.click(); return H.state().t; }); for (const t of ats.slice(1)) { H.seek(t - 0.02); const a = H.state(); H.seek(t + 0.02); const b = H.state(); out.push({ t, from: a.clip, to: b.clip, jump: Math.hypot(a.at[0] - b.at[0], a.at[2] - b.at[2]) }); } return { out, total, d: H.state().size.d }; });
    const worst = info.out.reduce((m, x) => (x.jump > m.jump ? x : m), { jump: 0 });
    check("14. where one move hands over to the next the body does not jump", info.out.length === legs.length - 1 && worst.jump < info.d * 0.2, `worst ${worst.jump.toFixed(3)} blocks (${worst.from} → ${worst.to}); body ${info.d} long`);

    /* The keys and the slider. */
    await seek(walkAt.t + 1);
    await page.locator("[data-course-nudge=on]").click();
    const n1 = await st();
    await page.locator("[data-course-hop=on]").click();
    const n2 = await st();
    check("15. on a frame is a thirtieth of a second; on a move is the next move's first frame", Math.abs(n1.t - (walkAt.t + 1 + 1 / 30)) < 0.002 && n2.clip === legs[legs.indexOf("spider_walk") + 1] && n2.clip !== "spider_walk", `${n1.t} then ${n2.clip}`);
    await page.locator("[data-course-slider]").evaluate((el, v) => { const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set; set.call(el, String(v)); el.dispatchEvent(new Event("input", { bubbles: true })); }, walkAt.t + 2);
    await page.waitForTimeout(150);
    const label = await page.locator("[data-anim-course-view]").getAttribute("aria-label");
    const nowLine = await page.locator("[data-course-now]").innerText();
    check("15a. the slider goes to that second; the move is named beside the picture and in the picture's own label", (await st()).clip === "spider_walk" && /Spider on its course: move \d+ of \d+, walk \(spider_walk, walking\), 2\.00 s into/.test(label ?? "") && /walk/.test(nowLine) && /spider_walk/.test(nowLine), label);

    /* Mark up: frozen, the slider and keys still work through its layer, and the mark is told the move. */
    await page.locator("[data-course-mark]").click();
    await page.waitForSelector("[data-markup-layer]", { timeout: 20_000 }).catch(() => {});
    await page.waitForTimeout(600);
    /* Scrolled to first, then a moment for Mark up to cut its holes again where the keys now are. */
    await page.evaluate(() => document.querySelector("[data-course-line]")?.scrollIntoView({ block: "center" }));
    await page.waitForTimeout(900);
    const through = await page.evaluate(() => { const hit = (sel) => { const e = document.querySelector(sel); if (!e) return false; const r = e.getBoundingClientRect(); const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!top && (top === e || e.contains(top)); }; return { slider: hit("[data-course-slider]"), back: hit("[data-course-nudge=back]"), layer: !!document.querySelector("[data-markup-layer]") }; });
    await page.waitForTimeout(300);
    const m0 = await st();
    { const r = await page.locator("[data-course-nudge=back]").boundingBox(); await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await page.waitForTimeout(150); await page.mouse.down(); await page.mouse.up(); }
    await page.waitForTimeout(200);
    const m1 = await st();
    check("16. Note this frame freezes it and opens Mark up; the slider and the keys still take presses through Mark up's layer", through.layer && through.slider && through.back && Math.abs(m0.t - m1.t - 1 / 30) < 0.002 && (await page.locator("[data-course-marking]").count()) === 1 && (await page.locator("[data-course-play]").isDisabled()), JSON.stringify({ through, t0: m0.t, t1: m1.t }));
    /* A stroke across the picture: what Mark up registers under it. */
    const cv = await page.locator("[data-anim-course-view]").boundingBox();
    await page.mouse.move(cv.x + cv.width * 0.3, cv.y + cv.height * 0.4); await page.mouse.down();
    await page.mouse.move(cv.x + cv.width * 0.6, cv.y + cv.height * 0.6, { steps: 8 }); await page.mouse.up();
    await page.waitForTimeout(700);
    const told = await page.evaluate(() => { const raw = JSON.stringify(window.__markup?.press?.() ?? null) + JSON.stringify(window.__markup?.strokes?.() ?? null); const m = raw.match(/Spider on its course[^"]*/); return { raw: /spider_walk/.test(raw) && /s into its/.test(raw), list: false, some: m ? m[0] : raw.slice(0, 300) }; });
    check("16a. a mark drawn on the frozen picture carries the move's name and its second", told.raw || told.list, told.some);
    for (let i = 0; i < 3 && (await page.locator("[data-markup-layer]").count()); i++) { await page.keyboard.press("Escape").catch(() => {}); await page.waitForTimeout(300); }
    if (await page.locator("[data-markup-layer]").count()) await page.evaluate(() => window.__animCourseCloseMark?.());
    await page.waitForTimeout(400);

    /* Home ground: asks the size first, then digs. */
    if (await page.locator("[data-markup-layer]").count()) await page.keyboard.press("Escape").catch(() => {});
    await page.locator("[data-course-pick=home]").click();
    await page.waitForSelector("[data-course-size-ask]", { timeout: 20_000 }).catch(() => {});
    const askW = Number(await page.locator("[data-course-size-side=w]").inputValue().catch(() => "0"));
    check("17. the home ground of a cave mob asks its size in the game first (the model's own size filled in), and digs nothing before", (await page.locator("[data-anim-course][data-course-status=asks-size]").count()) === 1 && askW > 0 && (await st()).scenario === "course", `wide ${askW}`);
    await page.locator("[data-course-size-side=d]").fill("12");
    const sizeW = Number(await page.locator("[data-course-size-side=w]").inputValue());
    await page.locator("[data-course-size-go]").click();
    await page.waitForFunction(() => window.__animCourse.state().scenario === "home" && window.__animCourse.state().blocks > 0, null, { timeout: 60_000 }).catch(() => {});
    const h0 = await st();
    check("18. then its cave is dug to that size with hammocks slung in it, and the Spider is shown at that size", h0.habitat === "cave" && h0.blocks > 300 && h0.hammocks >= 1 && h0.strands > 40 && Math.abs(h0.scale * h0.size.d - 12) < 0.05 && Math.abs(sizeW / 12 - h0.size.w / h0.size.d) < 0.05 && h0.clear.half * 2 > 12 && h0.clear.high > h0.size.h * h0.scale * 1.5, JSON.stringify({ blocks: h0.blocks, hammocks: h0.hammocks, strands: h0.strands, scale: h0.scale, clear: h0.clear }));
    const seedSays = await page.locator("[data-course-seed]").getAttribute("data-course-seed-from");
    check("18a. the ground is made from the Helper's start, and says so", seedSays === "helper" && h0.seed > 0 && /Helper started at/.test(await page.locator("[data-course-seed]").innerText()), `${seedSays} seed ${h0.seed}`);
    /* The Helper restarts: asked again, a new ground. */
    started += 3_600_000;
    await page.evaluate(() => { window.__groundSeed = undefined; });
    await page.locator("[data-course-pick=course]").click();
    await page.waitForTimeout(21_000);
    await page.locator("[data-course-pick=home]").click();
    await page.waitForFunction((seed) => { const s = window.__animCourse.state(); return s.scenario === "home" && s.seed && s.seed !== seed; }, h0.seed, { timeout: 60_000 }).catch(() => {});
    const h1 = await st();
    check("18b. after a Helper restart the home ground is a new one (the size J gave is kept)", h1.seed !== h0.seed && h1.habitat === "cave" && h1.blocks > 300 && h1.blocks !== h0.blocks && Math.abs(h1.scale - h0.scale) < 1e-6 && (await page.locator("[data-course-size-ask]").count()) === 0, `seed ${h0.seed} → ${h1.seed}, blocks ${h0.blocks} → ${h1.blocks}`);
    const homeFirst = await page.evaluate(() => document.querySelector("[data-course-move]")?.getAttribute("data-course-move"));
    check("18c. at home its day begins asleep", /sleep|rest|nest|play_dead/.test(homeFirst ?? ""), homeFirst);

    /* Nothing shares pixels, wide and narrow. */
    const PARTS = [["course head", "[data-course-head]"], ["home line", "[data-course-home]"], ["picture", "[data-course-box]"], ["now line", "[data-course-now]"], ["keys", "[data-course-keys]"], ["time line", "[data-course-line]"], ["moves", "[data-course-moves]"], ["left out", "[data-course-out]"], ["every move", "[data-animmap-moves]"], ["queue", "[data-animmap-queue]"]];
    const clash = async () => { const boxes = await page.evaluate((list) => list.flatMap(([name, sel]) => [...document.querySelectorAll(`[data-animmap] ${sel}`)].map((el) => { const r = el.getBoundingClientRect(); return { name, x: r.left, y: r.top, w: r.width, h: r.height }; }).filter((b) => b.w > 4 && b.h > 4)), PARTS); return { n: boxes.length, bad: overlaps(boxes) }; };
    const keysClash = async () => { const boxes = await page.evaluate(() => [...document.querySelectorAll("[data-course-head] button, [data-course-keys] button, [data-course-keys] [data-course-marking]")].map((el, i) => { const r = el.getBoundingClientRect(); return { name: `${el.getAttribute("aria-label") ?? el.textContent} #${i}`, x: r.left, y: r.top, w: r.width, h: r.height }; }).filter((b) => b.w > 2)); return overlaps(boxes, 1); };
    const c1 = await clash(), k1 = await keysClash();
    check("19. the course's parts share no pixels with each other or with the map's other parts", c1.n >= 7 && c1.bad.length === 0 && k1.length === 0, `${c1.n} parts; ${describe([...c1.bad, ...k1])}`);
    await page.setViewportSize({ width: 900, height: 950 });
    await page.waitForTimeout(600);
    const c2 = await clash(), k2 = await keysClash();
    check("19a. nor in a narrow window", c2.bad.length === 0 && k2.length === 0, describe([...c2.bad, ...k2]));
    check("20. no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
    if (process.env.SHOTS) { fs.mkdirSync(process.env.SHOTS, { recursive: true }); await page.setViewportSize({ width: 1500, height: 950 }); await page.waitForTimeout(500); await page.locator("[data-anim-course]").screenshot({ path: `${process.env.SHOTS}/home.png` }).catch(() => {}); await page.locator("[data-course-pick=course]").click(); await page.waitForTimeout(1500); await page.evaluate(() => { const b = document.querySelector("[data-course-move=spider_run]"); b?.click(); }); await page.waitForTimeout(800); await page.locator("[data-anim-course]").screenshot({ path: `${process.env.SHOTS}/course.png` }).catch(() => {}); await page.locator("[data-course-view=whole]").click(); await page.waitForTimeout(800); await page.locator("[data-course-box]").screenshot({ path: `${process.env.SHOTS}/whole.png` }).catch(() => {}); }
  } catch (e) { check("the Builder run finished", false, String(e?.stack ?? e).slice(0, 600)); }
  await browser.close();
}
const bad = results.filter((r) => !r).length;
console.log(`\n${results.length - bad} of ${results.length} passed`);
process.exit(bad ? 1 : 0);
