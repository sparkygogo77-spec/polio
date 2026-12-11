#!/usr/bin/env node
/**
 * 🧩 PASTEUP (J, 27 Nov 2026: "I cant paste my snip on the screen like i assume id be able to … i want the most natural
 * one button press to queue a read of what I made").
 *
 *   1. Ctrl+V anywhere (not while typing) drops the picture at the pointer at its real size (not shrunk to 640); a
 *      dropped file does the same;
 *   2. a layer moves by drag, stretches from a corner (Shift keeps its shape), crops, fades, goes forward or back, deletes;
 *   3. one switch hides and shows every pasted layer (and the chats' pictures over screens);
 *   4. Send this look sends one press: the composed picture, each layer's own picture and what it sits over; the Helper
 *      keeps that list and writes each picture; Mark up's 📸 Snapshot carries the layers too;
 *   5. the layers come back after a reload.
 *
 *   npx next dev --webpack -p 3114   (this branch)
 *   node tests/pasteup.mjs http://localhost:3114
 *
 * Covers: src/features/pasteup/*, src/features/markup/MarkupLayer.tsx (snapshot), helper/server/markup.ts (layers)
 */
import { chromium } from "playwright-core";
import { mkdtempSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3114").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const posts = [];
const errors = [];

/* ---- 4 (Helper): a snapshot with layers keeps the list and writes each layer's picture. */
try {
  const M = await import("../helper/server/markup.ts");
  const dot = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
  const dir = mkdtempSync(join(tmpdir(), "pasteup-"));
  const r = M.markupRow(dir, "snapshot", { picture: { mime: "image/png", data: dot }, look: true, layers: [{ box: { x: 10, y: 20, w: 300, h: 200 }, own: { w: 600, h: 400 }, opacity: 0.5, ui: ["the board's \"Hero\""], over: [{ how: "under", tag: "div", name: "Hero", box: { x: 0, y: 0, w: 1, h: 1 } }], picture: { mime: "image/png", data: dot } }] }, new Date());
  const l = r.ok ? r.extra.layers?.[0] : null;
  check("4: the Helper keeps each pasted picture's box, size, what it is over, and writes its picture", !!l && l.box?.w === 300 && l.own?.w === 600 && l.over?.[0]?.name === "Hero" && typeof l.picture === "string" && existsSync(join(dir, ...l.picture.split("/"))) && r.extra.look === true, JSON.stringify(r.ok ? r.extra.layers : r).slice(0, 200));
} catch (e) { check("4: helper/server/markup.ts loads", false, String(e?.message ?? e).split("\n")[0]); }

/** A test picture made in the page: `w`×`h`, two colours, as a File. */
const makeFile = (w, h, colour) => `(async () => { const c = document.createElement("canvas"); c.width = ${w}; c.height = ${h}; const g = c.getContext("2d"); g.fillStyle = "${colour}"; g.fillRect(0, 0, ${w}, ${h}); g.fillStyle = "#fff"; g.fillRect(0, 0, ${w} / 2, ${h} / 2); const b = await new Promise((ok) => c.toBlob(ok, "image/png")); return new File([b], "snip.png", { type: "image/png" }); })()`;
const pasteAt = (page, x, y, w, h, colour, target = "document.body") => page.mouse.move(x, y).then(() => page.evaluate(`(async () => { const f = await ${makeFile(w, h, colour)}; const dt = new DataTransfer(); dt.items.add(f); const t = ${target}; t.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true })); })()`)).then(() => page.waitForTimeout(700)).then(async () => { /* 🖼 PASTEPIC3: a paste opens the picture editor over the workspace (it has no Place on screen now); a dropped file is still a paste-up layer where it lands, so the same picture is dropped there instead. */ if (await page.locator("[data-pastepic]").count()) { await page.locator("[data-pastepic-remove]").click(); await page.waitForTimeout(300); await page.evaluate(`(async () => { const f = await ${makeFile(w, h, colour)}; const dt = new DataTransfer(); dt.items.add(f); document.body.dispatchEvent(new DragEvent("drop", { dataTransfer: dt, clientX: ${x}, clientY: ${y}, bubbles: true, cancelable: true })); })()`); await page.waitForTimeout(700); } });
const boxes = (page) => page.evaluate(() => [...document.querySelectorAll("[data-pasteup-layer]")].map((e) => { const r = e.getBoundingClientRect(); return { id: e.getAttribute("data-pasteup-layer"), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), z: getComputedStyle(e).zIndex, op: Number(getComputedStyle(e).opacity), order: [...e.parentElement.children].indexOf(e) }; }));
const layerOf = (page, id) => page.evaluate((id) => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.startsWith("builder.pasteup.") && k !== "builder.pasteup.shown")) ?? "[]").find((l) => l.id === id) ?? null, id);

let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined, args: (process.env.CHROMIUM_ARGS ?? "").split(" ").filter(Boolean) });
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
  const origin = new URL(BASE).origin;
  await ctx.route(`${HELPER}/**`, (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    const cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (body) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (u.pathname === "/health") return json({ helper: true, paired: true });
    if (method === "POST") { const b = JSON.parse(r.request().postData() ?? "{}"); posts.push(b); return json({ ok: true, kind: b.kind, target: b.target, at: new Date().toISOString() }); }
    return r.fulfill({ status: 404, headers: cors, body: "" });
  });
  await ctx.route("https://api.github.com/**", (r) => r.abort());
  const page = await ctx.newPage();
  page.setDefaultTimeout(120_000);
  page.on("pageerror", (e) => errors.push(e.message));
  await openBoard(page, BASE, "solface");
  await page.waitForFunction(() => document.querySelectorAll("[data-node-id]").length > 5, null, { timeout: 180_000 }).catch(() => {});
  await page.waitForTimeout(1500);

  /* ---- 1: paste at the pointer, real size; not while typing; a dropped file too. */
  await pasteAt(page, 700, 450, 900, 500, "#e0204a");
  let b = await boxes(page);
  check("1: Ctrl+V drops the picture as a floating layer at the pointer", b.length === 1 && Math.abs(b[0].x + b[0].w / 2 - 700) < 3 && Math.abs(b[0].y + b[0].h / 2 - 450) < 3, JSON.stringify(b));
  check("1: at its real size, not shrunk to 640", b[0]?.w === 900 && b[0]?.h === 500, JSON.stringify(b[0]));
  await page.evaluate(() => { const i = document.createElement("input"); i.id = "pasteup-typing"; document.body.appendChild(i); i.focus(); });
  await pasteAt(page, 300, 300, 200, 100, "#20a0e0", "document.getElementById('pasteup-typing')");
  check("1: a paste while typing in a box is left alone", (await boxes(page)).length === 1);
  await page.evaluate(() => document.getElementById("pasteup-typing")?.remove());
  await page.evaluate(`(async () => { const f = await ${makeFile(400, 300, "#20e080")}; const dt = new DataTransfer(); dt.items.add(f); const t = document.elementFromPoint(1200, 300); t.dispatchEvent(new DragEvent("dragover", { dataTransfer: dt, bubbles: true, cancelable: true, clientX: 1200, clientY: 300 })); t.dispatchEvent(new DragEvent("drop", { dataTransfer: dt, bubbles: true, cancelable: true, clientX: 1200, clientY: 300, altKey: true })); })()`);
  await page.waitForTimeout(700);
  b = await boxes(page);
  const dropped = b.find((x) => x.w === 400);
  check("1: a picture file dropped with Alt (even on the board) lands the same way, where it was dropped", b.length === 2 && !!dropped && Math.abs(dropped.x + 200 - 1200) < 3, JSON.stringify(b));
  const [first, second] = b;

  /* ---- 2: move, stretch, Shift keeps shape, crop, fade, order, delete. */
  await page.mouse.move(first.x + 60, first.y + 60); await page.mouse.down(); await page.mouse.move(first.x + 20, first.y + 90, { steps: 6 }); await page.mouse.up();
  await page.waitForTimeout(300);
  let a = (await boxes(page)).find((x) => x.id === first.id);
  check("2: a layer moves by drag", a.x === first.x - 40 && a.y === first.y + 30, JSON.stringify(a));
  const br = await page.locator("[data-pasteup-corner='bottom-right']").boundingBox();
  await page.mouse.move(br.x + 5, br.y + 5); await page.mouse.down(); await page.mouse.move(br.x - 95, br.y - 5, { steps: 6 }); await page.mouse.up();
  a = (await boxes(page)).find((x) => x.id === first.id);
  check("2: a corner stretches it freely", a.w === 800 && a.h === 490, JSON.stringify(a));
  const br2 = await page.locator("[data-pasteup-corner='bottom-right']").boundingBox();
  await page.keyboard.down("Shift");
  await page.mouse.move(br2.x + 5, br2.y + 5); await page.mouse.down(); await page.mouse.move(br2.x - 195, br2.y + 5, { steps: 6 }); await page.mouse.up();
  await page.keyboard.up("Shift");
  const a2 = (await boxes(page)).find((x) => x.id === first.id);
  check("2: Shift on a corner keeps its shape", Math.abs(a2.w / a2.h - a.w / a.h) < 0.02 && a2.w < a.w, `${JSON.stringify(a)} → ${JSON.stringify(a2)}`);
  await page.locator("[data-pasteup-tool='crop']").click();
  const pick = page.locator("[data-pasteup-crop] [data-crop-box], [data-pasteup-crop] div[style*='cursor']").first();
  const pb = await page.locator("[data-pasteup-crop]").boundingBox();
  await page.mouse.move(pb.x + 30, pb.y + 30); await page.mouse.down(); await page.mouse.move(pb.x + 130, pb.y + 80, { steps: 6 }); await page.mouse.up();
  await page.waitForTimeout(300);
  const kept = await layerOf(page, first.id);
  check("2: ✂ crops it (CropPicker), and the box keeps only that part", !!kept?.crop && kept.crop.w < 1 && kept.w < a2.w, JSON.stringify(kept));
  void pick;
  await page.locator("[data-pasteup-tool='fade']").fill("40");
  await page.waitForTimeout(200);
  a = (await boxes(page)).find((x) => x.id === first.id);
  check("2: it fades", Math.abs(a.op - 0.4) < 0.02, String(a.op));
  const before = (await boxes(page)).find((x) => x.id === first.id).order;
  await page.locator("[data-pasteup-tool='forward']").click();
  const after = (await boxes(page)).find((x) => x.id === first.id).order;
  check("2: ▲ brings it in front of the other", after > before, `${before} → ${after}`);
  await page.locator("[data-pasteup-tool='back']").click();
  check("2: ▼ sends it back behind", (await boxes(page)).find((x) => x.id === first.id).order === before);

  /* ---- 5: after a reload they come back, with their pictures. */
  const shape = await boxes(page);
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForFunction(() => document.querySelectorAll("[data-pasteup-layer] img").length >= 2 && [...document.querySelectorAll("[data-pasteup-layer] img")].every((i) => i.naturalWidth > 0), null, { timeout: 60_000 }).catch(() => {});
  const back = await boxes(page);
  /* 🖼 PASTEPIC2: a reload lands on Home (the Builder's first page), which veils the board and its top bar's Mark up:
     go back to the board the way J does, with Home's own "Back to what was open". */
  /* (The pasted pictures float over Home's key, as over everything: press it the way the page does.) */
  if (await page.locator("[data-home-close]").isVisible().catch(() => false)) { await page.evaluate(() => document.querySelector("[data-home-close]")?.click()); await page.waitForTimeout(800); }
  const loadedPics = await page.evaluate(() => [...document.querySelectorAll("[data-pasteup-layer] img")].map((i) => i.naturalWidth));
  check("5: after a reload the layers come back where they were, pictures and all", back.length === 2 && shape.every((s) => back.some((x) => x.id === s.id && x.x === s.x && x.y === s.y && x.w === s.w && x.h === s.h)) && loadedPics.sort().join() === "400,900", `${JSON.stringify(back)} pics ${loadedPics}`);

  /* ---- 3: one switch hides and shows them all (and the chats' pictures over screens). */
  await page.evaluate(() => { const d = document.createElement("div"); d.setAttribute("data-over-screen", ""); d.id = "pasteup-chat-pic"; d.style.cssText = "position:fixed;left:5px;top:5px;width:20px;height:20px"; document.body.appendChild(d); });
  await page.locator("[data-pasteup-toggle]").click();
  const hidden = await page.evaluate(() => ({ layers: [...document.querySelectorAll("[data-pasteup-layer]")].filter((e) => e.getBoundingClientRect().width > 0).length, chat: getComputedStyle(document.getElementById("pasteup-chat-pic")).visibility }));
  check("3: one press hides every pasted layer and the chats' pictures over screens", hidden.layers === 0 && hidden.chat === "hidden", JSON.stringify(hidden));
  await page.locator("[data-pasteup-toggle]").click();
  const shownAgain = await page.evaluate(() => ({ layers: [...document.querySelectorAll("[data-pasteup-layer]")].filter((e) => e.getBoundingClientRect().width > 0).length, chat: getComputedStyle(document.getElementById("pasteup-chat-pic")).visibility }));
  check("3: the same press brings them back", shownAgain.layers === 2 && shownAgain.chat === "visible", JSON.stringify(shownAgain));

  /* ---- 4: Send this look. */
  posts.length = 0;
  await page.locator("[data-pasteup-send]").click();
  await page.waitForFunction(() => /Sent the look|Not saved/.test(document.querySelector("[data-pasteup-said]")?.textContent ?? ""), null, { timeout: 60_000 }).catch(() => {});
  const p = posts.find((x) => x.kind === "snapshot");
  check("4: one press sends the look to the coordinator", !!p && p.target === "coordinator" && p.look === true, await page.locator("[data-pasteup-said]").textContent().catch(() => ""));
  check("4: with the composed picture of the view", !!p?.picture?.data && p.picture.data.length > 1000);
  check("4: and each layer: its own picture, size, where, and the UI and part it sits over", p?.layers?.length === 2 && p.layers.every((l) => l.picture?.data && l.own?.w && l.box?.w && l.ui?.length && l.over?.length), JSON.stringify(p?.layers?.map((l) => ({ own: l.own, box: l.box, ui: l.ui, over: l.over?.length }))));
  check("4: the words list each layer for the chat to read", /Pasted picture 1 .* over /.test(p?.note ?? ""), (p?.note ?? "").slice(0, 160));

  /* ---- 4 (Snapshot): Mark up's 📸 carries the pasted layers too. */
  posts.length = 0;
  /* 🖼 PASTEPIC2: Mark up sits in the top bar's ⋯ now (folded away until ⋯ is pressed): open it first, as J does. */
  if (!(await page.locator("[data-markup-button]").first().isVisible().catch(() => false))) await page.locator("[data-topbar-more-toggle]").first().click();
  await page.locator("[data-markup-button]").first().click();
  await page.waitForTimeout(800);
  if (!(await page.locator("[data-markup-snapshot]").count())) await page.locator("[data-markup-more]").first().click().catch(() => {});
  const snapBtn = await page.evaluate(() => [...document.querySelectorAll("[data-markup-snapshot], [data-markup-ui]")].map((e) => `${e.tagName}:${e.getAttribute("data-markup-ui") ?? "snap"}:${Math.round(e.getBoundingClientRect().width)}`).join(" "));
  console.log("      (mark up row:", snapBtn || "none", ")");
  await page.locator("[data-markup-snapshot]").first().click({ timeout: 15_000 }).catch((e) => console.log("      snapshot click:", String(e.message).split("\n")[0]));
  for (let i = 0; i < 60 && !posts.some((x) => x.kind === "snapshot"); i++) await page.waitForTimeout(500);
  const s = posts.find((x) => x.kind === "snapshot");
  check("4: Mark up's 📸 Snapshot carries the pasted layers and their list", s?.layers?.length === 2 && /Pasted pictures on the view/.test(s?.note ?? ""), JSON.stringify({ layers: s?.layers?.length, note: (s?.note ?? "").slice(0, 80) }));
  /* A picture is still selected: Escape must still leave Mark up. */
  await page.keyboard.press("Escape");
  await page.waitForTimeout(500);
  check("Escape still leaves Mark up while a pasted picture is selected", (await page.locator("[data-markup-layer]").count()) === 0);

  /* ---- 2: delete. */
  const top = await page.evaluate(() => { const e = document.elementFromPoint(1020, 170); return e ? `${e.tagName} ${[...e.attributes].map((a) => a.name).join(",")}` : "none"; });
  if (!/pasteup/.test(top)) console.log("      (on top at the second picture:", top, ")");
  await page.locator(`[data-pasteup-layer='${second.id}']`).click({ position: { x: 20, y: 20 }, timeout: 15_000 });
  await page.locator("[data-pasteup-tool='delete']").click();
  check("2: ✕ deletes it", (await boxes(page)).length === 1);

  check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} catch (e) {
  check("ran to the end", false, String(e?.message ?? e).split("\n").filter((x) => /intercepts|waiting for|locator\(|Timeout/.test(x)).slice(-4).join(" · "));
} finally {
  await browser?.close();
}
const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
