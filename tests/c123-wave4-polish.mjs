#!/usr/bin/env node
/**
 * C123 wave 4: an option's letter once in its placeholder, a kit's box with a scroller you can see, the animation map in a
 * whole-workspace Home, the Phone window clear of the console, and the gun's setting rows.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/c123-wave4-polish.mjs                                 the rules alone
 *   BASE=http://localhost:3994 node --import ./tests/lib/ts-resolve.mjs tests/c123-wave4-polish.mjs      and in a browser
 *
 * PART=kits,map,phone,gun picks some of the browser walks (they can run side by side); SHOTS=<folder> keeps pictures.
 * A stand-in Helper answers: nothing reaches J's own.
 *
 * Covers: src/features/verdict/OptionCard.tsx, src/features/agents/skilltree/SkillTree.tsx, src/features/home/HomeLayer.tsx,
 * src/features/home/floatPlan.ts, src/features/studio/Preview.tsx, src/features/play/HandPanel.tsx,
 * src/features/models/anvil/forgeRules.ts, src/features/models/held/GunTune.tsx
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "./lib/ts-resolve.mjs";

const { bareLabel } = await import("../src/features/rounds/rateRules.ts");
const { settingsFor } = await import("../src/features/models/anvil/forgeRules.ts");
const { formRect, wideRect } = await import("../src/features/home/floatPlan.ts");
const read = (p) => readFileSync(new URL("../src/features/" + p, import.meta.url), "utf8");

let n = 0, bad = 0;
const ok = async (name, f) => { try { await f(); n++; console.log(`PASS ${name}`); } catch (e) { bad++; console.log(`FAIL ${name}\n     ${String(e?.message ?? e).split("\n").slice(0, 12).join("\n     ")}`); } };

await ok("1. the placeholder box says an option's letter once", () => {
  assert.equal(bareLabel({ key: "A", label: "A · Holo Sight" }), "Holo Sight"); assert.equal(bareLabel({ key: "B", label: "B · Fixed Sniper Scope" }), "Fixed Sniper Scope");
  assert.match(read("verdict/OptionCard.tsx"), /optionKey \? bareLabel\(\{ key: optionKey, label \}\) : label/);
});
await ok("2. every setting starts on a stop its slider has, so the knob and the number agree", () => {
  const off = [];
  for (const kind of ["Gun", "Light", "Laser", "Magazine", "Silencer", "Sight", "Grip", "Lantern", "Thing"]) for (const s of settingsFor(kind)) { const k = (s.value - s.min) / s.step; if (Math.abs(k - Math.round(k)) > 1e-6) off.push(`${kind} ${s.label}: ${s.value}`); }
  assert.deepEqual(off, []);
  const [, min, step, value] = /id: "rate", label: "Fire Rate[^}]*min: (\d+)[^}]*step: (\d+), fallback: (\d+)/.exec(read("models/held/GunTune.tsx")).map(Number);
  assert.equal((value - min) % step, 0);
});
await ok("3. the animation map gets the whole workspace; Home's own four sizes stay", () => {
  for (const box of [{ w: 1280, h: 628 }, { w: 889, h: 598 }]) { const r = wideRect(box); assert.ok(r.x >= 0 && r.y >= 0 && r.w >= box.w - 24 && r.h >= box.h - 24 && r.x + r.w <= box.w && r.y + r.h <= box.h); assert.ok(formRect("H1", box, false).w < box.w / 2); }
});

const BASE = process.env.BASE?.replace(/\/$/, ""), parts = new Set((process.env.PART ?? "kits,map,phone,gun").split(","));
if (BASE) {
  const L = await import("./lib/c117-w2-live.mjs");
  const at = new Date().toISOString();
  const walk = async (part, name, f) => {
    if (!parts.has(part)) return;
    const b = await L.open({ w: 1280, h: 800 });
    await ok(name, async () => { try { await f(b); assert.deepEqual(b.errors, [], "page errors"); } catch (e) { await b.shot(`w4-${part}-failed`); throw e; } });
    await b.browser.close();
  };
  const rect = (page, s) => page.evaluate((q) => { const e = [...document.querySelectorAll(q)].find((x) => x.getBoundingClientRect().width > 0); if (!e) return null; const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; }, s);
  const press = (page, s) => page.evaluate((q) => { const e = [...document.querySelectorAll(q)].find((x) => x.getBoundingClientRect().width > 0); if (!e) throw new Error(`no ${q}`); e.click(); }, s);
  const apart = (a, b) => !a || !b || a.r <= b.l + 1 || b.r <= a.l + 1 || a.b <= b.t + 1 || b.b <= a.t + 1;

  await walk("kits", "K. a kit's box shows its own scroll bar and every chip can be scrolled to at 1280x800", async ({ page, shot }) => {
    L.FEED.coordinators[0].chats.push(...Array.from({ length: 60 }, (_, i) => ({ id: `local_9${String(i).padStart(7, "0")}-0000-4000-8000-000000000000`, name: `Old ${i}`, code: `${["SKY", "WORDS", "ONBOARD"][i % 3]}${i}`, lane: `old-${i}`, kit: "builder-lane", kind: "lane", state: "done", lastSeen: at, turns: 1, emoji: "🧱" })));
    await L.builder(page, BASE);
    if (!(await rect(page, "[data-agents-left]"))) await press(page, "[data-agents-key]");
    await page.waitForSelector("[data-head-skilltree]", { state: "attached" });
    await page.evaluate(() => { window.__skillTree.open(); window.__skillTree.look("tree"); window.__skillTree.kit("builder-lane"); });
    const S = "[data-skilltree-detail-scroll]"; await page.waitForSelector(S); await page.waitForTimeout(700); await shot("w4-kits");
    const reach = () => page.evaluate((q) => {
      const e = document.querySelector(q), box = e.parentElement.getBoundingClientRect(), css = getComputedStyle(e);
      const cut = [...e.querySelectorAll("[data-skilltree-chat],button")].filter((c) => { c.scrollIntoView({ block: "nearest" }); const r = c.getBoundingClientRect(), v = e.getBoundingClientRect(); return r.top < v.top - 1 || r.bottom > v.bottom + 1 || !c.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); }).length;
      return { over: css.overflowY, bar: css.scrollbarColor, room: e.clientHeight, all: e.scrollHeight, cut, chips: e.querySelectorAll("[data-skilltree-chat]").length, bottom: box.bottom, maxHeight: parseFloat(e.parentElement.style.maxHeight) };
    }, S);
    assert.ok(await rect(page, "[data-skilltree-detail-more]"), "it says there is more below");
    const a = await reach(); assert.equal(a.over, "auto"); assert.notEqual(a.bar, "auto"); assert.ok(a.all > a.room && a.maxHeight > 0 && a.bottom <= 800, JSON.stringify(a)); assert.equal(a.cut, 0);
    await page.locator(`${S} button`, { hasText: /more$/ }).click(); await page.waitForTimeout(200);
    const b = await reach(); assert.equal(b.chips, 60); assert.equal(b.cut, 0, JSON.stringify(b)); await page.waitForTimeout(200); assert.equal(await rect(page, "[data-skilltree-detail-more]"), null, "nothing more at the end"); await shot("w4-kits-end");
  });

  await walk("map", "M. Pages → Animation map opens over the whole workspace, its keys on screen; leaving it gives Home its size back", async ({ page, shot }) => {
    const model = (name) => ({ name, path: `creatures/${name}/${name}.glb`, ext: "glb", size: 1000, at: Date.now() });
    await page.context().route("http://127.0.0.1:47821/projects/models*", (r) => r.fulfill({ headers: { "access-control-allow-origin": "*" }, json: { ok: true, blender: true, projects: [{ id: "lanterns", name: "Lanterns", count: 3, groups: [{ name: "creatures", models: ["spider", "shark", "mammoth"].map(model) }] }] } }));
    await L.builder(page, BASE);
    await page.evaluate(() => window.__home.open()); await page.waitForSelector('[data-home-tab="pages"]');
    const small = await rect(page, "[data-home-layer]");
    await press(page, '[data-home-tab="pages"]'); await page.waitForSelector('[data-home-page="animmap"]'); await press(page, '[data-home-page="animmap"]');
    await page.waitForSelector("[data-animmap-head]"); await page.waitForTimeout(1500); await shot("w4-map");
    const wide = await rect(page, "[data-home-layer]"), board = await rect(page, "[data-studio-scroll]");
    assert.ok(wide.w >= board.w - 24 && wide.w > small.w * 1.8, JSON.stringify({ small, wide, board }));
    const out = await page.evaluate(() => { const home = document.querySelector("[data-home-body]").getBoundingClientRect(); return [...document.querySelectorAll("[data-animmap-place],[data-animmap-chip],[data-animmap-queue-anim]")].filter((e) => { e.scrollIntoView({ block: "nearest" }); const r = e.getBoundingClientRect(); return r.left < home.left || r.right > home.right || !e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); }).map((e) => e.textContent); });
    assert.deepEqual(out, [], "map keys out of reach");
    await press(page, "[data-home-fold]"); await page.waitForTimeout(1000); assert.ok((await rect(page, "[data-home-layer]")).w < 80, "it still folds");
    await press(page, "[data-home-unfold]"); await press(page, '[data-home-tab="pages"]'); await page.waitForTimeout(1000);
    assert.equal((await rect(page, "[data-home-layer]")).w, small.w);
  });

  await walk("phone", "F. the Phone window, shut or open, stands clear of the console and its graphs, C-Panel open or not", async ({ page, shot }) => {
    await L.builder(page, BASE); await page.waitForSelector("[data-preview-window]");
    const clear = async (say) => { await page.waitForTimeout(1200); await shot(`w4-phone-${say.replace(/\W+/g, "-")}`); const w = await rect(page, "[data-preview-window]"); assert.ok(w, say); for (const s of ["[data-control-console]", "[data-console-outputs]", "[data-app-topbar]"]) assert.ok(apart(w, await rect(page, s)), `${say}: over ${s} ${JSON.stringify([w, await rect(page, s)])}`); };
    const toggle = () => press(page, '[aria-label="Toggle companion"]');
    await clear("shut"); await toggle(); await clear("open"); await toggle();
    await press(page, "[data-agents-key]"); await page.waitForSelector("[data-agents-left]");
    await clear("shut, panel"); await toggle(); await clear("open, panel"); await toggle();
    await page.locator('button[aria-label="More"]').first().click(); await page.waitForTimeout(500); assert.equal(await L.onTop(page, "[data-preview-window]"), "yes");
    await page.keyboard.press("Escape");
    /* a page with nothing on it: the title bar only */
    const { readBoard, seedBoard } = await import("./lib/board.mjs"), board = structuredClone(readBoard("pst"));
    const bare = (raw) => { const d = JSON.parse(raw); if (!d?.state?.pages) return raw; d.state.nodes = []; d.state.companion = { ...d.state.companion, open: true, hidden: false }; return JSON.stringify(d); };
    if (board.local["builder.studio"]) board.local["builder.studio"] = bare(board.local["builder.studio"]);
    for (const r of board.idb["builder.docs"]?.stores?.docs ?? []) if (r.key === "builder.studio") r.value = bare(r.value);
    await page.goto(`${BASE}/api/version`); await seedBoard(page, board); await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("[data-preview-window]", { state: "attached" }); await page.waitForTimeout(3000); await page.evaluate(() => window.__home?.leave?.()); await page.waitForTimeout(500); await shot("w4-phone-empty");
    assert.equal(await page.evaluate(() => window.__studioNodes?.().length ?? 0), 0); assert.ok((await rect(page, "[data-preview-window]")).h < 40, "no blank panel");
    /* Studio's terminals: nothing of it over them */
    await page.evaluate(() => localStorage.setItem("polio.workspace.pages", JSON.stringify({ tabs: [{ path: "/live-studio", title: "Studio" }], active: "/live-studio", shown: true })));
    await page.reload(); await page.waitForSelector("[data-studio-term-frame]"); await page.waitForTimeout(1500); await shot("w4-phone-studio");
    assert.equal(await page.evaluate(() => { const w = document.querySelector("[data-preview-window]"); return !w || getComputedStyle(w).visibility === "hidden"; }), true);
  });

  await walk("gun", "G. Tuning & Finish: every name whole, and the shots-a-minute knob on its own number", async ({ page, shot }) => {
    await L.builder(page, BASE);
    const take = L.takesOf(L.ROUNDS[1])[0];
    await page.evaluate((t) => window.__floatModels.sandbox([t]), take);
    const st = (src) => page.evaluate((s) => { const id = document.querySelector("[data-float-model]")?.getAttribute("data-float-model"), v = id && window.__floatModels.smart(id); return v ? (0, eval)(`(${s})`)(v) : null; }, src);
    await L.until(page, () => st("(s) => !!s.anvil?.now && (s.holdItem(), true)"), (x) => x, 120_000);
    await L.until(page, async () => { const g = await rect(page, "[data-ballistics]"); if (!g) await st("(s) => { if (!(s.flyer?.on && s.flyer.play)) s.holdItem(); return true; }"); return g; }, (x) => x, 120_000);
    await page.locator("[data-ballistics] button", { hasText: "Tuning & Finish" }).click(); await page.waitForSelector('[data-ballistics] [data-hand-knob="rate"]'); await page.waitForTimeout(500);
    await page.locator('[data-ballistics] [data-hand-knob="shade"]').scrollIntoViewIfNeeded(); await shot("w4-gun");
    const tabs = await page.evaluate(() => [...document.querySelectorAll('[data-ballistics] [aria-label="Gun panel section"] button')].filter((e) => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1).map((e) => e.textContent)); assert.deepEqual(tabs, [], "tab names whole");
    const rows = await page.evaluate(() => [...document.querySelectorAll("[data-ballistics] [data-hand-knob]")].map((e) => { const id = e.dataset.handKnob, w = e.parentElement.querySelector("[data-hand-knob-label]"), v = e.parentElement.querySelector("[data-hand-knob-value]"); return { id, label: w.textContent, cut: w.scrollWidth > w.clientWidth + 1 || v.scrollWidth > v.clientWidth + 1, knob: Number(e.value), says: Number(v.textContent) }; }));
    assert.ok(rows.some((r) => r.label === "Scope zoom speed") && rows.some((r) => r.label === "Texture brightness"), JSON.stringify(rows));
    assert.deepEqual(rows.filter((r) => r.cut || Math.abs(r.knob - r.says) > 0.006), []);
  });
}
console.log(`\n${n} passed, ${bad} failed${BASE ? "" : " (no BASE: the browser walks did not run)"}`);
process.exit(bad ? 1 : 0);
