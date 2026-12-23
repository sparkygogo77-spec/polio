#!/usr/bin/env node
/**
 * C123 wave 2: the C-Panel's Grid, Colors, layout keys, cog and width; the round's labels; the kit box; Rig's hint on a gun.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/c123-wave2-polish.mjs                                 the rules alone
 *   BASE=http://localhost:3991 node --import ./tests/lib/ts-resolve.mjs tests/c123-wave2-polish.mjs      and in a browser
 *
 * PART=panel,kits,held,rig picks some of the browser walks (they can run side by side); SHOTS=<folder> keeps pictures.
 * A stand-in Helper answers: nothing reaches J's own.
 *
 * Covers: src/features/agents/coordpanel/CoordGroupChat.tsx, src/features/agents/AgentsLeft.tsx, src/features/agents/panel/compact.ts,
 * src/features/studio/page/StudioPage.tsx, src/features/models/held/HeldView.tsx, src/features/rounds/rateRules.ts,
 * src/features/agents/skilltree/SkillTree.tsx, src/features/agents/skilltree/detailSpot.ts, src/features/rig/RigPane.tsx, src/features/rig/rigHint.ts, src/features/sandrounds/RoundUi.tsx
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "./lib/ts-resolve.mjs";

const { bareLabel } = await import("../src/features/rounds/rateRules.ts");
const { detailSpot } = await import("../src/features/agents/skilltree/detailSpot.ts");
const { rigHint } = await import("../src/features/rig/rigHint.ts");
const read = (p) => readFileSync(new URL("../src/features/" + p, import.meta.url), "utf8");

let n = 0, bad = 0;
const ok = async (name, f) => { try { await f(); n++; console.log(`PASS ${name}`); } catch (e) { bad++; console.log(`FAIL ${name}\n     ${String(e?.message ?? e).split("\n").slice(0, 12).join("\n     ")}`); } };

await ok("1. an option's letter is said once, however its label was written", () => {
  const is = (key, label, want) => assert.equal(bareLabel({ key, label }), want, label);
  is("A", "A · Helium XHigh — Galil", "Helium XHigh — Galil"); is("A", "A A · Rail", "Rail"); is("B", "B · B · Rail", "Rail");
  is("a", "A) Rail", "Rail"); is("a", "(A) Rail", "Rail"); is("b", "B screen", "screen"); is("a", "Cloak", "Cloak"); is("A", "AK-74u", "AK-74u");
  is("B", "B23R v3", "B23R v3"); is("I", "I want it bigger", "I want it bigger"); is("1", "1.5x scale", "1.5x scale"); is("A", "A", "A");
});
await ok("2. a kit's box is whole inside the stage at every size, wherever its node stands", () => {
  for (const [w, h] of [[1280, 800], [890, 700], [700, 480], [420, 300]]) for (const fx of [0.05, 0.09, 0.5, 0.91, 0.98]) for (const fy of [0.12, 0.45, 0.8, 0.94]) {
    const stage = { left: 390, top: 40, right: 390 + w, bottom: 40 + h }, x = stage.left + fx * w, y = stage.top + fy * h, node = { left: x - 60, right: x + 60, top: y - 20, bottom: y + 70 };
    const s = detailSpot(stage, node, fy > 0.6), left = node.left + s.left, top = s.top != null ? node.top + s.top : node.bottom - s.bottom - s.maxHeight;
    const say = JSON.stringify({ w, h, fx, fy, s });
    assert.ok(left >= stage.left && left + s.width <= stage.right && top >= stage.top && top + s.maxHeight <= stage.bottom, say);
    assert.ok(s.maxHeight >= Math.min(200, h - 52), say);
  }
});
await ok("3. Rig's hint names a gun's parts on a gun, a leg on a creature", () => {
  assert.doesNotMatch(rigHint(true), /\bleg|\bfoot/i); assert.match(rigHint(true), /slide|magazine|trigger/i); assert.match(rigHint(false), /leg/);
});
await ok("4. the layout keys say which is on; a small window never overwrites the asked width", () => {
  assert.match(read("agents/coordpanel/CoordGroupChat.tsx"), /aria-pressed=\{layout === k\}/);
  assert.match(read("agents/AgentsLeft.tsx"), /const fit = \(\) => setW\(clampLeft\(wanted\.current\)\)/);
});

const BASE = process.env.BASE?.replace(/\/$/, ""), parts = new Set((process.env.PART ?? "panel,kits,held,rig").split(","));
if (BASE) {
  const L = await import("./lib/c117-w2-live.mjs");
  const PIC = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="#357"/></svg>')}`;
  const at = new Date().toISOString();
  const CHAT = { coordinators: [{ id: "opus", seat: "opus", code: "C123", name: "Opus", icon: "🟠", colour: "orange", model: "Opus 5.6", role: "Builder", state: "work", statusLine: "", questions: 0 }], layout: "pills",
    messages: Array.from({ length: 14 }, (_, i) => ({ id: `m${i}`, at, fromId: "opus", model: "Opus 5.6", text: `Render ${i}`, summary: `Render ${i}`, images: [PIC], reactions: [], refs: [] })) };
  const walk = async (part, name, o, f) => {
    if (!parts.has(part)) return;
    const b = await L.open(o);
    if (process.env.LOG) b.page.on("console", (m) => { if (m.type() === "error" && !/Failed to load/.test(m.text())) console.log("   console:", m.text().slice(0, 400)); });
    await b.page.route("**/lanes/groupchat*", (r) => {
      const q = r.request(), headers = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "GET, POST" };
      if (q.method() === "OPTIONS") return r.fulfill({ status: 204, headers });
      if (q.method() === "POST") { const j = q.postDataJSON(); if (j?.action === "layout") CHAT.layout = j.layout; return r.fulfill({ headers, json: { ok: true, state: CHAT } }); }
      return r.fulfill({ headers, json: { ok: true, ...CHAT } });
    });
    await ok(name, async () => { try { await f(b); assert.deepEqual(b.errors, [], "page errors"); } catch (e) { await b.shot(`${part}-failed`); throw e; } });
    await b.browser.close();
  };
  const rect = (page, s) => page.evaluate((q) => { const e = [...document.querySelectorAll(q)].find((x) => x.getBoundingClientRect().width > 0); if (!e) return null; const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; }, s);
  const press = (page, s) => page.evaluate((q) => { const e = [...document.querySelectorAll(q)].find((x) => x.getBoundingClientRect().width > 0); if (!e) throw new Error(`no ${q}`); e.click(); }, s);
  const panel = async (page) => {
    await L.builder(page, BASE);
    if (!(await rect(page, "[data-agents-left]"))) await press(page, "[data-agents-key]");
    await page.waitForSelector("[data-agents-left]");
    await page.waitForTimeout(1500);
  };

  await walk("panel", "P. Grid cards keep their height, Colors reaches every model, the cog stays at 420 px and the width comes back", { w: 1280, h: 800 }, async ({ page, shot }) => {
    await panel(page);
    const wide = await rect(page, "[data-agents-left]");
    const PANEL = "[data-agents-left]", cog = `${PANEL} [data-settings-head-key]`;
    if (!(await rect(page, cog))) await press(page, `${PANEL} [data-head-controls-key]`);
    await page.waitForTimeout(300); assert.ok(await rect(page, cog), "the cog at 1280"); await shot("panel-1280");
    await page.setViewportSize({ width: 420, height: 800 }); await page.waitForTimeout(1200); await shot("panel-420");
    for (const s of [cog, `${PANEL} [data-head-controls-key]`]) { const r = await rect(page, s); assert.ok(r && r.l >= 0 && r.r <= 420 && r.w >= 18 && r.h >= 18, `${s} at 420: ${JSON.stringify(r)}`); assert.equal(await L.onTop(page, s), "yes", s); }
    await page.setViewportSize({ width: 1280, height: 800 }); await page.waitForTimeout(1000);
    assert.equal(Math.round((await rect(page, PANEL)).w), Math.round(wide.w), "the width comes back");

    if (!(await rect(page, "[data-coord-groupchat]"))) { await press(page, `${PANEL} [data-cpage-key="start"]`).catch(() => {}); await page.waitForTimeout(800); }
    await page.waitForSelector("[data-coord-groupchat]");
    if (!(await rect(page, "[data-gc-grid-toggle]"))) await page.locator("[data-coord-groupchat] button", { hasText: /^Options/ }).first().click();
    const key = (k) => page.locator("[data-coord-groupchat] button", { hasText: new RegExp(`^${k}$`) }).first();
    assert.equal(await key("pills").getAttribute("aria-pressed"), "true"); assert.equal(await key("kanban").getAttribute("aria-pressed"), "false");
    await key("kanban").click(); await page.waitForTimeout(400);
    assert.equal(await key("kanban").getAttribute("aria-pressed"), "true"); assert.equal(await key("pills").getAttribute("aria-pressed"), "false");

    for (const h of [800, 600]) {
      await page.setViewportSize({ width: 1280, height: h }); await page.waitForTimeout(700);
      await page.locator("[data-color-swapper] button").first().click();
      await page.waitForSelector("[data-color-menu]"); await shot(`colors-${h}`);
      const m = await rect(page, "[data-color-menu]"); assert.ok(m.t >= 0 && m.b <= h && m.l >= 0 && m.r <= 1280, JSON.stringify(m));
      const cut = await page.evaluate(() => { const box = document.querySelector("[data-color-menu]"); return [...box.querySelectorAll("[data-color-row]")].filter((e) => { e.scrollIntoView({ block: "nearest" }); const r = e.getBoundingClientRect(), t = document.elementFromPoint(r.left + 8, r.top + r.height / 2); return !e.contains(t); }).map((e) => e.getAttribute("data-color-row")); });
      assert.deepEqual(cut, [], "models out of reach"); assert.ok(await page.locator("[data-color-row]").count() >= 6);
      await page.keyboard.press("Escape"); await page.waitForSelector("[data-color-menu]", { state: "detached" });
    }
    await page.locator("[data-gc-grid-toggle]").first().click(); await page.waitForSelector("[data-gc-grid-card]");
    for (const h of [600, 800]) {
      await page.setViewportSize({ width: 1280, height: h }); await page.waitForTimeout(700); await shot(`grid-${h}`);
      const g = await page.evaluate(() => { const box = document.querySelector("[data-gc-image-grid]"); return { h: box.clientHeight, all: box.scrollHeight, cards: [...box.querySelectorAll("[data-gc-grid-card]")].map((c) => [c.offsetHeight, c.querySelector("img").offsetHeight]) }; });
      assert.equal(g.cards.length, 14); for (const [c, i] of g.cards) assert.ok(c >= 120 && i >= 90, JSON.stringify(g));
      assert.ok(g.h >= 100 && g.all > g.h, `the grid scrolls: ${g.h} of ${g.all}`);
    }
  });

  await walk("kits", "K. at 1280x800 every kit's box, with +N more pressed, is whole on screen and scrolls", { w: 1280, h: 800 }, async ({ page, shot }) => {
    /* sixty past chats on one kit, so "+N more" shows */
    const old = Array.from({ length: 60 }, (_, i) => ({ id: `local_9${String(i).padStart(7, "0")}-0000-4000-8000-000000000000`, name: `Old ${i}`, code: `OLD${i}`, lane: `old-${i}`, kit: "builder-lane", kind: "lane", state: "done", lastSeen: at, turns: 1, emoji: "🧱" }));
    L.FEED.coordinators[0].chats.push(...old);
    await panel(page);
    await page.waitForSelector("[data-head-skilltree]", { state: "attached" });
    await page.evaluate(() => { window.__skillTree.open(); window.__skillTree.look("tree"); });
    await page.waitForSelector("[data-skilltree-node]"); await page.waitForTimeout(600);
    const ids = await page.$$eval("[data-skilltree-node]", (l) => l.map((e) => e.getAttribute("data-skilltree-node")));
    let more = 0;
    for (const look of ["tree", "grid", "orbit"]) for (const id of ids) {
      await page.evaluate(([l, k]) => { window.__skillTree.look(l); window.__skillTree.kit(k); }, [look, id]);
      const sel = `[data-skilltree-detail="${id}"]`; await page.waitForSelector(sel);
      const m = page.locator(`${sel} button`, { hasText: /more$/ });
      if (await m.count()) { await m.scrollIntoViewIfNeeded(); if (look === "tree") await shot("kits-more"); await m.click(); more++; }
      await page.waitForTimeout(80);
      const r = await rect(page, sel), st = await rect(page, "[data-skilltree-stage]");
      assert.ok(r.l >= st.l && r.r <= st.r + 1 && r.t >= st.t && r.b <= st.b + 1 && r.b <= 800, `${look} ${id}: ${JSON.stringify({ r, st })}`);
      const end = await page.evaluate((s) => { const e = document.querySelector(s); e.scrollTop = e.scrollHeight; const a = e.lastElementChild.getBoundingClientRect(), b = e.getBoundingClientRect(); return a.bottom <= b.bottom + 1; }, sel);
      assert.ok(end, `${id}: the last line can be scrolled to`);
    }
    assert.ok(more >= 3, `+N more was pressed ${more} times`);
  });

  const takes = L.takesOf(L.ROUNDS[0]);
  await walk("held", "H. the little preview's name and its side key keep apart at three sizes", { w: 1280, h: 800 }, async ({ page, shot }) => {
    /* his kept choice: a held thing opens in three views */
    await page.addInitScript(() => localStorage.setItem("polio.sandrounds.three.v1", "true"));
    await L.builder(page, BASE);
    await L.F(page, "round", takes);
    await page.waitForSelector("[data-rate-see-view],[data-held-side],[data-sandrounds-bar]", { state: "attached", timeout: 60_000 });
    await page.waitForTimeout(2500); await shot("held-0");
    if (!(await rect(page, "[data-held-canvas]"))) {
      await press(page, "[data-sandrounds-grid]"); await page.waitForTimeout(1500); await shot("held-one");
    }
    await page.waitForSelector("[data-held-pane-name]", { state: "attached", timeout: 60_000 });
    for (const [w, h] of [[1280, 800], [1100, 700], [1500, 900]]) {
      await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(900); await shot(`held-${w}`);
      const c = await L.clashes(page, ["[data-held-pane-name]", "[data-held-side]", "[data-held-corner-move]"]);
      assert.ok(c.boxes.some((b) => b.s === "[data-held-side]"), "the side key is drawn"); assert.deepEqual(c.out, [], `at ${w}`);
    }
  });

  await walk("rig", "R. Rig on a gun speaks of gun parts", { w: 1280, h: 800 }, async ({ page, shot }) => {
    await L.builder(page, BASE);
    await L.F(page, "view", takes[0]);
    await page.waitForSelector("[data-model-rig]"); await page.waitForTimeout(2500);
    await press(page, "[data-model-rig]"); await page.waitForSelector("[data-rig-pane-hint]", { state: "attached", timeout: 30_000 }); await page.waitForTimeout(600); await shot("rig");
    assert.equal(await page.getAttribute("[data-rig-pane-hint]", "data-rig-pane-hint"), "gun");
    assert.doesNotMatch(await page.locator("[data-rig-pane]").innerText(), /\bleg\b/i);
  });
}
console.log(`\n${n} passed, ${bad} failed${BASE ? "" : " (no BASE: the browser walks did not run)"}`);
process.exit(bad ? 1 : 0);
