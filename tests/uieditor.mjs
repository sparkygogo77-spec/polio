#!/usr/bin/env node
/**
 * 🧩 UIEDITOR (J, 16 Dec 2026, his Gemini pack's "Universal UI editor"): any interface as boxes he drags.
 * Part 1 (no browser): Gemini's JSON answer → a tree → boxes (nested, clamped, tokens, box_2d); the local cut and a
 * window's UI Automation tree into the same boxes; moving a box takes its children; an area keeps only its parts;
 * the patch spec (moved / resized / removed, before and after, file:line, a parent's move said once); a chip's spec;
 * the Helper's /capture doors through the real Helper server with a stand-in for PowerShell.
 * Part 2 (a dev server): Picture → interface with J's own picture: boxes at once, ✨ Gemini (a stand-in Gemini answer
 * through the stand-in Helper) gives named components and tokens, a drag makes a patch spec that lands in the prompt
 * line, ⬚ Area keeps only that area's parts, 🪟 a window comes in as DOM boxes tied to their automation ids.
 *
 *   node tests/uieditor.mjs                          part 1
 *   node tests/uieditor.mjs http://localhost:3875    both
 *
 * Covers: src/features/pasteup/vector/{uiTree,patchSpec}.ts, PictureToInterface.tsx, helper/server/capture.ts,
 * src/features/studio/interface/pick/{chipStore,toPrompt}.ts
 */
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";

const BASE = process.argv[2]?.replace(/\/$/, "") ?? null;
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const T = await import("../src/features/pasteup/vector/uiTree.ts");
const P = await import("../src/features/pasteup/vector/patchSpec.ts");

/* ---------- 1. Gemini's answer → tree → boxes ---------- */
const ANSWER = `Here is the breakdown:
\`\`\`json
{"components":[
  {"role":"TopNav","label":"Polio","box":{"x":0,"y":0,"w":1280,"h":64},"children":[
    {"role":"Button","label":"Send","box":{"x":1180,"y":12,"w":80,"h":40},"states":["hover"]},
    {"role":"Logo","label":"","box_2d":[20,10,80,60]}]},
  {"role":"Sidebar","label":"Chats","box":{"x":0,"y":64,"width":240,"height":900},"children":[
    {"role":"ListItem","label":"Coordinator","box":{"left":8,"top":80,"right":232,"bottom":120}},
    {"role":"ListItem","label":"Too wide","box":{"x":200,"y":130,"w":500,"h":30}}]},
  {"role":"Nothing","box":{"x":10,"y":10,"w":0,"h":5}}],
 "tokens":{"colors":{"background":"#0B0B14","accent":"#8B7BFF","bad":"blue"},"spacing":[4,8,16],"fonts":["Inter 14 400"],"radii":[6]},
 "notes":["The sidebar and the nav overlap by 2 px"]}
\`\`\`
Let me know if you want more.`;
const tree = T.readGeminiTree(ANSWER, 1280, 1000);
check("1a Gemini's fenced JSON reads as a tree of components", tree?.root.length === 2 && tree.root[0].role === "TopNav" && tree.root[0].children.length === 2, JSON.stringify(tree?.root.map((n) => n.role)));
check("1b width/height, left/right and box_2d (0-1000) boxes all read", tree?.root[1].box.w === 240 && tree.root[1].children[0].box.w === 224 && tree.root[0].children[1].box.x === 13 && tree.root[0].children[1].box.w === 64 && tree.root[0].children[1].box.h === 44, JSON.stringify([tree?.root[1].box, tree?.root[1].children[0].box, tree?.root[0].children[1].box]));
check("1c a child is kept inside its parent; an empty box is dropped", tree?.root[1].children[1].box.x + tree?.root[1].children[1].box.w <= 240 && tree?.root.every((n) => n.role !== "Nothing"), JSON.stringify(tree?.root[1].children[1].box));
check("1d tokens: hex colours kept (lower case), others left out; spacing, fonts, radii", tree?.tokens.colours.background === "#0b0b14" && !("bad" in tree.tokens.colours) && tree.tokens.spacing.join() === "4,8,16" && tree.tokens.radii[0] === 6, JSON.stringify(tree?.tokens));
check("1e every node is VISION, states and notes kept", T.boxesOf(tree).every((b) => b.source === "VISION") && tree.root[0].children[0].states?.[0] === "hover" && tree.notes.length === 1);
check("1f an answer with no JSON is not a tree", T.readGeminiTree("Sorry, I can't help with that.", 100, 100) === null);
const bare = T.readGeminiTree('[{"role":"Card","box":{"x":1,"y":2,"w":30,"h":40}}]', 100, 100);
check("1g a bare JSON list reads too", bare?.root.length === 1 && bare.root[0].box.h === 40);
check("1h the ask names the picture's size and asks for JSON only", /1280×1000/.test(T.geminiAsk(1280, 1000)) && /json code block/i.test(T.geminiAsk(1280, 1000)));

/* ---------- 2. boxes: flat, children move with parents, areas ---------- */
const boxes = T.boxesOf(tree);
check("2a boxes come parents first, with parent and depth", boxes[0].id === "v0" && boxes[1].parent === "v0" && boxes[1].depth === 1, boxes.map((b) => `${b.id}<${b.parent}`).join(" "));
const moved = T.moveBox(boxes, "v0", 10, 5);
check("2b moving a box moves what is inside it", moved.find((b) => b.id === "v0.0").x === boxes.find((b) => b.id === "v0.0").x + 10 && moved.find((b) => b.id === "v1").x === boxes.find((b) => b.id === "v1").x);
check("2c taking a box away takes its children", T.dropBox(boxes, "v1").every((b) => !b.id.startsWith("v1")) && T.dropBox(boxes, "v1").length === boxes.length - 3);
const inArea = T.boxesInArea(boxes, { x: 0, y: 64, w: 235, h: 120 });
check("2d an area keeps only the parts wholly inside it, lifted to its own top", inArea.map((b) => b.id).join() === "v1.0" && inArea[0].parent === null && inArea[0].depth === 0, JSON.stringify(inArea.map((b) => b.id)));

/* ---------- 3. the local cut and a window's UI Automation tree into the same boxes ---------- */
const cut = T.fromDissect({ w: 200, h: 100, sections: [{ box: { x: 0, y: 0, w: 200, h: 50 }, rows: [{ kind: "heading", box: { x: 2, y: 2, w: 100, h: 14 }, icon: null }, { kind: "option", box: { x: 2, y: 20, w: 190, h: 14 }, icon: { x: 2, y: 20, w: 14, h: 14 } }] }] });
check("3a the local cut is a tree: sections hold rows, rows hold their icon", T.boxesOf(cut).map((b) => `${b.role}:${b.depth}`).join() === "Section:0,Heading:1,Row:1,Icon:2");
const uia = T.fromUia({ w: 800, h: 600, elements: [
  { i: 0, parent: -1, depth: 0, type: "Pane", name: "", box: { x: 0, y: 30, w: 800, h: 570 } },
  { i: 1, parent: 0, depth: 1, type: "Button", name: "Save", id: "btnSave", box: { x: 700, y: 550, w: 80, h: 30 } },
  { i: 2, parent: 0, depth: 1, type: "Edit", name: "Body", cls: "RichEdit20W", box: { x: 10, y: 40, w: 780, h: 500 } }] }, 0.5);
const ub = T.boxesOf(uia);
check("3b a window's controls are DOM boxes, tied to their automation id, scaled to the picture", ub.length === 3 && ub.every((b) => b.source === "DOM") && ub[1].where === "uia:btnSave" && ub[1].x === 350 && ub[2].where === "uia.class:RichEdit20W" && ub[1].parent === "u0", JSON.stringify(ub[1]));

/* ---------- 4. the patch spec ---------- */
const spec = (b) => ({ id: b.id, name: b.role, source: b.source, parent: b.parent, x: b.x, y: b.y, w: b.w, h: b.h, ...(b.id === "v0.0" ? { source: "MEASURED", where: "src/features/x/Nav.tsx:42" } : {}) });
let after = T.moveBox(boxes, "v0", 0, 30);
after = T.sizeBox(after, "v1.0", 300, 40);
after = T.dropBox(after, "v1.1");
const s = P.patchSpec("the pasted picture", boxes.map(spec), after.map(spec), { size: [1280, 1000] });
const by = Object.fromEntries(s.changes.map((c) => [c.id, c]));
check("4a a parent's move is said once (its children went with it)", by.v0?.did.join() === "move" && !by["v0.0"] && !by["v0.1"], JSON.stringify(s.changes.map((c) => c.id)));
check("4b a resize keeps before and after geometry", by["v1.0"]?.did.join() === "resize" && by["v1.0"].b[2] === 224 && by["v1.0"].a[2] === 300);
check("4c a removed part has after = null", by["v1.1"]?.did.join() === "remove" && by["v1.1"].a === null);
const s2 = P.patchSpec("p", boxes.map(spec), T.moveBox(boxes, "v0.0", -20, 0).map(spec));
check("4d a MEASURED part carries its file:line", s2.changes[0]?.where === "src/features/x/Nav.tsx:42" && s2.changes[0].source === "MEASURED");
const text = P.specText(s2);
check("4e the words a chat reads: one lead line, one line of JSON", text.split("\n").length === 2 && /1 tied to file:line/.test(text) && JSON.parse(text.split("\n")[1]).v === 1, text.split("\n")[0]);
check("4f nothing moved: no spec words", P.specText(P.patchSpec("p", boxes.map(spec), boxes.map(spec))) === "");
check("4g the plain words", P.specWords(s2)[0] === 'move "Button" 20 px left', P.specWords(s2)[0]);
check("4h where a part comes from", P.sourceOf("src/a/B.tsx:12", true) === "MEASURED" && P.sourceOf("", true) === "DOM" && P.sourceOf(undefined, false) === "VISION");

/* ---------- 5. the Helper's /capture doors (real server, stand-in PowerShell) ---------- */
const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";
const C = await import("../helper/server/capture.ts");
const raw = JSON.stringify({ ok: true, bundle: { source: "uia", window: { title: "Untitled - Notepad", handle: 1234, process: "notepad" }, w: 800, h: 600, picture: PNG,
  elements: [{ i: 0, parent: -1, depth: 0, type: "Edit", name: "Text editor", id: "15", box: { x: 4, y: 50, w: 790, h: 520 } }, { i: 1, parent: -1, depth: 0, type: "Button", name: "off", box: { x: 900, y: 0, w: 20, h: 20 } }] } });
const rb = C.readBundle("﻿" + raw);
check("5a a capture reads as a bundle; a control outside the window is dropped", rb.ok && rb.bundle.elements.length === 1 && rb.bundle.window.process === "notepad", JSON.stringify(rb).slice(0, 120));
check("5b a capture without a picture is refused", C.readBundle(JSON.stringify({ ok: true, bundle: { w: 1, h: 1, picture: "nope", elements: [] } })).ok === false);
const calls = [];
const run = async (mode, env) => { calls.push({ mode, env }); return mode === "list" ? JSON.stringify([{ handle: 1234, title: "Untitled - Notepad", process: "notepad" }, { handle: 9, title: "", process: "x" }]) : env.CAP_TITLE === "nothing" ? JSON.stringify({ ok: false, error: "no open window by that name" }) : raw; };
const pleo = mkdtempSync(join(tmpdir(), "uieditor-"));
let h = null;
const ORIGIN = "https://polio-two.vercel.app";
const call = (port, method, path, body, origin = ORIGIN) => new Promise((resolve) => {
  const data = body ? JSON.stringify(body) : null;
  const req = request({ host: "127.0.0.1", port, method, path, headers: { origin, host: `127.0.0.1:${port}`, ...(data ? { "content-type": "application/json", "content-length": Buffer.byteLength(data) } : {}) } }, (res) => {
    let t = ""; res.on("data", (d) => { t += d; }); res.on("end", () => { let j = null; try { j = JSON.parse(t); } catch {} resolve({ status: res.statusCode, body: j, cors: res.headers["access-control-allow-origin"] }); });
  });
  req.on("error", (e) => resolve({ status: 0, body: null, text: String(e) }));
  if (data) req.write(data); req.end();
});
try {
  const Sv = await import("../helper/server/server.ts"), Pa = await import("../helper/server/pairing.ts");
  h = await Sv.startHelperServer({ runner: { control: async () => ({ ok: false }), subscribe: () => () => {}, snapshot: () => [], submit: () => ({}) }, pairing: new Pa.Pairing({ show: () => {} }), port: 0, builderOrigin: ORIGIN, capture: { run } });
  const p = h.port;
  let r = await call(p, "GET", "/capture/windows");
  check("5c GET /capture/windows lists titled windows, for the Builder", r.status === 200 && r.body?.windows?.length === 1 && r.cors === ORIGIN, JSON.stringify(r.body));
  r = await call(p, "POST", "/capture/window", { title: "notepad" });
  check("5d POST /capture/window gives the bundle; the title goes as an environment value", r.status === 200 && r.body?.ok && r.body.bundle.elements[0].id === "15" && calls.at(-1).env.CAP_TITLE === "notepad", JSON.stringify(r.body).slice(0, 120));
  r = await call(p, "POST", "/capture/window", { handle: 1234 });
  check("5e by handle", r.body?.ok && calls.at(-1).env.CAP_HANDLE === "1234");
  r = await call(p, "POST", "/capture/window", {});
  check("5f no title: says to name the window", r.status === 400 && /name the window/.test(r.body?.error ?? ""));
  r = await call(p, "POST", "/capture/window", { title: "nothing" });
  check("5g no such window: says so", r.status === 404 && /no open window/.test(r.body?.error ?? ""));
  r = await call(p, "POST", "/capture/window", { title: "notepad" }, "https://evil.example");
  check("5h another site may not take a window", r.status === 403 && calls.length === 4, String(r.status));
} finally { await h?.close?.(); rmSync(pleo, { recursive: true, force: true }); }

/* ---------- 6. a chip's patch spec (the area J rearranged in the picture editor) ---------- */
// chipStore imports the Builder through "@/": its spec is the same patchSpec, checked through the words it would write.
{
  const before = [{ id: "p0", name: "Send", where: "src/a/Send.tsx:9", x: 10, y: 10, w: 60, h: 20 }, { id: "p1", name: "Box", where: "", x: 0, y: 40, w: 100, h: 30 }];
  const after = [{ ...before[0], x: 40 }];
  const sp = P.patchSpec('"Area of Send"', before.map((b) => ({ ...b, source: P.sourceOf(b.where, true) })), after.map((b) => ({ ...b, source: P.sourceOf(b.where, true) })));
  check("6 a chip's area: moved part tied to its line, the dragged-away one removed", sp.changes.length === 2 && sp.changes[0].where === "src/a/Send.tsx:9" && sp.changes[1].a === null && sp.changes[1].source === "DOM");
}

/* ---------- Part 2: the Builder ---------- */
if (BASE) {
  const { chromium } = await import("playwright-core");
  const { openBoard } = await import("./lib/board.mjs");
  const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
  const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
  try {
    const ctx = await browser.newContext({ viewport: { width: 1578, height: 1167 } });
    const origin = new URL(BASE).origin;
    const asked = [];
    const C19 = { id: "local_00000019-0000-4000-8000-000000000000", name: "Coordinator 19", code: "C19", emoji: "🧭", state: "work", kind: "coordinator", lastSeen: new Date().toISOString() };
    const LANE = { id: "local_00000041-0000-4000-8000-000000000000", name: "Mob states", code: "MOBSTATES", emoji: "🧪", lane: "mobstates", state: "work", kind: "lane", runBy: C19.id, lastSeen: new Date().toISOString(), model: "Opus 5.5", effort: "medium", contextPct: 20, contextTokens: 200000 };
    const FEED = { decisions: [], coordinators: [{ id: "c", name: "Coordinator", chats: [C19, LANE] }] };
    const GEM = (w, h) => "```json\n" + JSON.stringify({ components: [
      { role: "Panel", label: "Claude", box: { x: 0, y: 0, w: Math.round(w * 0.9), h: Math.round(h * 0.45) }, children: [
        { role: "Heading", label: "Connectors", box: { x: 10, y: 10, w: Math.round(w * 0.5), h: 30 } },
        { role: "Toggle", label: "Web search", box: { x: 10, y: 60, w: Math.round(w * 0.6), h: 30 } }] },
      { role: "List", label: "Tools", box: { x: 0, y: Math.round(h * 0.5), w: Math.round(w * 0.9), h: Math.round(h * 0.4) } }],
      tokens: { colours: { background: "#1f1e1d", accent: "#d97757" }, spacing: [8, 16], fonts: ["Inter 13"] } }) + "\n```";
    let gemSize = null;
    await ctx.route("http://127.0.0.1:47821/**", async (r) => {
      const u = new URL(r.request().url()), method = r.request().method();
      const cors = { "access-control-allow-origin": origin, vary: "Origin" };
      const json = (body, status = 200) => r.fulfill({ status, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
      if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
      if (u.pathname === "/health") return json({ helper: true, paired: true });
      if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
      if (u.pathname === "/ext/nano/make") { const b = JSON.parse(r.request().postData() ?? "{}"); asked.push(b); const m = /(\d+)×(\d+) pixels/.exec(b.prompt ?? ""); gemSize = m ? [Number(m[1]), Number(m[2])] : null; return json({ ok: true, id: "g1" }); }
      if (u.pathname === "/ext/nano") return json({ ok: true, now: null, waiting: [], runs: gemSize ? [{ id: "g1", state: "done", text: GEM(...gemSize) }] : [] });
      if (u.pathname === "/capture/window") return json(JSON.parse(raw));
      if (u.pathname === "/capture/windows") return json({ ok: true, windows: [{ handle: 1234, title: "Untitled - Notepad", process: "notepad" }] });
      if (method === "POST") return json({ ok: true });
      return json({ ok: false }, 404);
    });
    await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
    await ctx.route("**/api/lanes/context**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
    await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.setItem("polio.private", "off"); } catch {} });
    const page = await ctx.newPage();
    page.setDefaultTimeout(60_000);
    const errs = []; page.on("pageerror", (e) => errs.push(String(e).slice(0, 200))); page.on("console", (m) => { if (m.type() === "error") errs.push(m.text().slice(0, 200)); });
    await openBoard(page, BASE, "solface");
    await page.locator("[data-agents-key]").click({ timeout: 150_000 });
    /* The way in: Mark up, ▭ Area over part of the C-Panel, ▦ As boxes. */
    const pane = await page.locator(`[data-manager-pane="${LANE.id}"]`).boundingBox({ timeout: 60_000 });
    await page.locator("[data-line-markup]").first().click();
    await page.locator("[data-markup-layer]").waitFor();
    if (!(await page.locator("[data-markup-bar] [data-markup-tool='area']").count())) await page.locator("[data-markup-more]").click();
    await page.locator("[data-markup-tool='area']").first().click();
    const A = { x: pane.x + 4, y: pane.y + 4, w: Math.min(420, pane.width - 8), h: Math.min(260, pane.height - 8) };
    await page.mouse.move(A.x, A.y); await page.mouse.down(); await page.mouse.move(A.x + A.w, A.y + A.h, { steps: 8 }); await page.mouse.up();
    await page.locator("[data-markup-boxes]").first().click();
    await page.locator("[data-picture-interface] [data-ui-box]").first().waitFor({ timeout: 30_000 }).catch(async (e) => { console.log("STATE", JSON.stringify(await page.evaluate(() => ({ panel: !!document.querySelector("[data-picture-interface]"), said: document.querySelector("[data-picture-interface-said]")?.textContent, markup: !!document.querySelector("[data-markup-layer]"), boxesBtn: document.querySelectorAll("[data-markup-boxes]").length }))), errs.slice(-6)); throw e; });
    const live = await page.evaluate(() => ({ n: document.querySelectorAll("[data-ui-box]").length, src: [...new Set([...document.querySelectorAll("[data-ui-box]")].map((b) => b.getAttribute("data-ui-source")))].sort(), tied: [...document.querySelectorAll("[data-ui-box][data-ui-source=MEASURED]")].map((b) => b.getAttribute("title")).filter((t) => /\.tsx?:\d+/.test(t)).length, said: document.querySelector("[data-picture-interface-said]")?.textContent, markup: !!document.querySelector("[data-markup-layer]") }));
    check("P0 Mark up's area opens as boxes of its own parts, tied to file:line (MEASURED)", live.n >= 3 && live.src.includes("MEASURED") && live.tied >= 1 && !live.markup && /parts from the area/.test(live.said ?? ""), JSON.stringify(live));
    const first = await page.locator("[data-picture-interface] [data-ui-box][data-ui-source=MEASURED]").last().boundingBox();
    await page.mouse.move(first.x + 3, first.y + 3); await page.mouse.down(); await page.mouse.move(first.x + 15, first.y + 3, { steps: 4 }); await page.mouse.move(first.x + 25, first.y + 3, { steps: 4 }); await page.mouse.up();
    await page.locator("[data-picture-interface-spec]").click();
    await page.waitForFunction(() => /patch spec/i.test(document.querySelector("[data-picture-interface-said]")?.textContent ?? ""));
    const areaLine = await page.evaluate(() => document.querySelector("textarea[data-terminal-line]")?.value ?? "");
    const areaSpec = (() => { try { return JSON.parse(areaLine.split("\n").find((l) => l.startsWith('{"v":1')) ?? "null"); } catch { return null; } })();
    check("P0b a part dragged in the area goes out as a patch spec with its file:line, in screen pixels", !!areaSpec && areaSpec.changes.some((c) => /\.tsx?:\d+/.test(c.where ?? "") && c.did.includes("move") && c.a[0] - c.b[0] > 5) && /screen pixels/.test(areaSpec.what), areaLine.slice(0, 220));
    await page.evaluate(() => { const l = document.querySelector("textarea[data-terminal-line]"); if (l) { const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set; set.call(l, ""); l.dispatchEvent(new Event("input", { bubbles: true })); } });

    const P5 = new URL("../../handovers/open/markup/2026-12-07/202652242-e5.webp", import.meta.url);
    await page.locator("[data-picture-interface-file]").setInputFiles(P5.pathname.replace(/^\/([A-Z]:)/, "$1").replace(/%20/g, " "));
    await page.locator("[data-ui-box]").first().waitFor({ timeout: 20_000 });
    const local = await page.evaluate(() => ({ n: document.querySelectorAll("[data-ui-box]").length, src: [...new Set([...document.querySelectorAll("[data-ui-box]")].map((b) => b.getAttribute("data-ui-source")))], nested: document.querySelectorAll("[data-ui-box][data-ui-depth='2']").length }));
    check("P1 J's picture comes in as boxes at once (a tree, VISION)", local.n >= 15 && local.src.join() === "VISION" && local.nested >= 4, JSON.stringify(local));

    await page.locator("[data-picture-interface-gemini]").click();
    await page.locator("[data-picture-interface-gem=done]").waitFor({ timeout: 30_000 });
    const g = await page.evaluate(() => ({ ids: [...document.querySelectorAll("[data-ui-box]")].map((b) => b.getAttribute("data-ui-box")), tokens: document.querySelectorAll("[data-picture-interface-tokens] span[title]").length, list: [...document.querySelectorAll("[data-ui-part]")].map((b) => b.textContent).join("|") }));
    check("P2 ✨ Gemini: the picture went (on the press) and its components came back as boxes with tokens", asked.length === 1 && asked[0].pictures?.[0]?.data?.length > 1000 && g.ids.join() === "v0,v0.0,v0.1,v1" && g.tokens === 2 && /Toggle.*Web search/.test(g.list), JSON.stringify(g));

    const box = await page.locator("[data-ui-box=v0]").boundingBox();
    await page.mouse.move(box.x + box.width - 20, box.y + box.height - 10);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width - 10, box.y + box.height + 10, { steps: 4 });
    await page.mouse.move(box.x + box.width + 10, box.y + box.height + 30, { steps: 4 });
    await page.mouse.up();
    const ch = await page.locator("[data-picture-interface-spec]").getAttribute("data-changes");
    const kid = await page.evaluate(() => { const a = document.querySelector("[data-ui-box='v0']").getBoundingClientRect(), b = document.querySelector("[data-ui-box='v0.1']").getBoundingClientRect(); return { dx: Math.round(b.left - a.left), dy: Math.round(b.top - a.top) }; });
    check("P3 dragging the panel moves it with what is inside; one change", ch === "1" && kid.dx === 10 && kid.dy === 60, `${ch} ${JSON.stringify(kid)}`);
    await page.locator("[data-picture-interface-spec]").click();
    await page.waitForFunction(() => /patch spec/i.test(document.querySelector("[data-picture-interface-said]")?.textContent ?? ""));
    const out = await page.evaluate(() => ({ said: document.querySelector("[data-picture-interface-said]")?.textContent ?? "", line: document.querySelector("textarea[data-terminal-line]")?.value ?? "" }));
    const specLine = out.line.split("\n").find((l) => l.startsWith("{\"v\":1"));
    const sp = specLine ? JSON.parse(specLine) : null;
    check("P4 ⇢ Patch spec lands in the prompt line: one change, before and after in the picture's own pixels", /prompt line/.test(out.said) && sp?.changes.length === 1 && sp.changes[0].did.join() === "move" && sp.changes[0].a[0] - sp.changes[0].b[0] > 20 && sp.tokens?.colours?.accent === "#d97757", out.said + " " + (specLine ?? out.line).slice(0, 160));

    await page.locator("[data-picture-interface-area]").click();
    const st = await page.locator("[data-picture-interface-stage]").boundingBox();
    const lst = await page.locator("[data-ui-box=v1]").boundingBox();
    await page.mouse.move(lst.x - 4, lst.y - 4); await page.mouse.down();
    await page.mouse.move(lst.x + lst.width + 4, lst.y + lst.height + 4, { steps: 5 }); await page.mouse.up();
    const ar = await page.evaluate(() => ({ ids: [...document.querySelectorAll("[data-ui-box]")].map((b) => b.getAttribute("data-ui-box")), area: !!document.querySelector("[data-picture-interface-area-box]") }));
    check("P5 ⬚ Area keeps only the parts inside it", ar.area && ar.ids.join() === "v1", JSON.stringify(ar) + ` stage ${Math.round(st.width)}`);

    await page.locator("[data-picture-interface-window]").fill("notepad");
    await page.locator("[data-picture-interface-take-window]").click();
    await page.locator("[data-ui-box=u0]").waitFor({ timeout: 15_000 });
    const w = await page.evaluate(() => { const b = document.querySelector("[data-ui-box='u0']"); return { src: b.getAttribute("data-ui-source"), title: b.getAttribute("title"), said: document.querySelector("[data-picture-interface-said]")?.textContent }; });
    check("P6 🪟 a window comes in as DOM boxes tied to their automation ids", w.src === "DOM" && /uia:15/.test(w.title) && /Notepad/.test(w.said ?? ""), JSON.stringify(w));
  } finally { await browser.close(); }
}

const bad = results.filter((r) => !r).length;
console.log(`\n${results.length - bad}/${results.length} passed`);
process.exit(bad ? 1 : 0);
