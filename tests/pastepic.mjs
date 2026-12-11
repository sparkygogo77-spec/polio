#!/usr/bin/env node
/**
 * 🖼 PASTEPIC (J, 11 Dec 2026: "i paste an image into theworkspace and it comes up as an editable image over the existing
 * workspace (darkened, not a whole new page) should be able to request gemini and the prompting for the image should be
 * done through here and when its open it should be added to the prompt and removing it would remove it from my workspace
 * and discard").
 *
 *   1. a paste in the workspace opens the picture over it, dark behind, on the same page; the C-Panel keeps its own
 *      pixels (nothing of the picture's layer over it), and every part of the layer has its own pixels;
 *   2. it is editable: a drawn line and a crop are each a new step; Undo goes back;
 *   3. while open it is in the prompt: the message box shows it and Send carries it;
 *   4. Ask Gemini sends the picture in view with the words (the Helper's Nano door, a stand-in here) and the answer
 *      comes back as the next step;
 *   5. Remove takes it off the workspace and out of the prompt, and a reload does not bring it back; left open, a
 *      reload does.
 *
 *   npx next dev --webpack -p 3312
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/pastepic.mjs http://localhost:3312 [shots-dir]
 *
 * Covers: src/features/studio/pastepic/*, src/features/pasteup/PasteLayer.tsx (the paste), panel/MessageVoid.tsx (the prompt)
 */
import { checker, openPanel } from "./lib/bezel-panel.mjs";
import { overlaps, describe } from "./lib/no-overlap.mjs";

const { check, done } = checker();
const BASE = (process.argv[2] ?? "").replace(/\/$/, "");
if (!BASE) { console.log("pastepic: give the Builder's address"); done(); }
const { browser, page, errors, shoot, posts } = await openPanel(BASE, process.argv[3] ?? null, { kept: false });
const HELPER = "http://127.0.0.1:47821";
const L = "[data-agents-left] ";
const P = "[data-pastepic]";

/* Gemini's stand-in: /make takes the job, the state lists it done with one picture, /pic serves a green picture. */
const made = [];
const origin = new URL(BASE).origin;
const cors = { "access-control-allow-origin": origin, vary: "Origin" };
const GREEN = Buffer.from(await page.evaluate(() => { const c = document.createElement("canvas"); c.width = 64; c.height = 32; const g = c.getContext("2d"); g.fillStyle = "#20c060"; g.fillRect(0, 0, 64, 32); return c.toDataURL("image/png").split(",")[1]; }), "base64");
await page.context().route(`${HELPER}/ext/nano**`, (r) => {
  const u = new URL(r.request().url()), method = r.request().method();
  if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
  if (u.pathname === "/ext/nano/pic") return r.fulfill({ status: 200, contentType: "image/png", headers: cors, body: GREEN });
  if (method === "POST" && u.pathname === "/ext/nano/make") { made.push(JSON.parse(r.request().postData() ?? "{}")); return r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify({ ok: true, id: `run${made.length}` }) }); }
  return r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify({ ok: true, open: true, signedIn: true, browser: true, background: true, hidden: true, now: null, waiting: [], runs: made.map((m, i) => ({ id: `run${i + 1}`, at: new Date().toISOString(), prompt: m.prompt, picturesIn: ["in.png"], fresh: m.fresh, from: "J", state: "done", pictures: ["agents/ext/nano/pics/out.png"] })) }) });
});

const paste = (w, h, colour, target = "document.body") => page.evaluate(async ({ w, h, colour, target }) => {
  const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d");
  g.fillStyle = colour; g.fillRect(0, 0, w, h); g.fillStyle = "#fff"; g.fillRect(0, 0, w / 2, h / 2);
  const b = await new Promise((ok) => c.toBlob(ok, "image/png"));
  const dt = new DataTransfer(); dt.items.add(new File([b], "snip.png", { type: "image/png" }));
  (target === "document.body" ? document.body : document.querySelector(target)).dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
}, { w, h, colour, target });
const state = () => page.evaluate(() => {
  const el = document.querySelector("[data-pastepic]");
  if (!el) return null;
  const r = el.getBoundingClientRect(), img = document.querySelector("[data-pastepic-img]"), ir = img.getBoundingClientRect();
  return { steps: Number(el.getAttribute("data-pastepic-steps")), at: Number(el.getAttribute("data-pastepic-at")), box: { x: r.x, y: r.y, w: r.width, h: r.height }, img: { w: ir.width, h: ir.height, nw: img.naturalWidth, nh: img.naturalHeight }, bg: getComputedStyle(el).backgroundColor, inPrompt: document.querySelector("[data-pastepic-in-prompt]")?.getAttribute("data-pastepic-in-prompt") };
});
const boxOf = (sel) => page.evaluate((sel) => { const r = document.querySelector(sel)?.getBoundingClientRect(); return r && r.width > 0 ? { x: r.x, y: r.y, w: r.width, h: r.height } : null; }, sel);
const openBox = async () => {
  /* After a reload the panel may be open already (no key to press). */
  await page.locator(`[data-agents-key], ${L}[data-terminal-line]`).first().waitFor({ timeout: 90_000 });
  if (!(await page.locator(`${L}[data-terminal-line]`).isVisible().catch(() => false))) await page.locator("[data-agents-key]").first().click();
  await page.locator(`${L}[data-terminal-line]`).waitFor({ timeout: 60_000 });
  if (!(await page.locator(`${L}[data-void-lines]`).isVisible().catch(() => false))) await page.locator(`${L}[data-terminal-toggle]`).click();
  await page.waitForTimeout(1200);
};

try {
  await openBox();
  const url0 = page.url();

  /* ---- 1 */
  await page.mouse.move(900, 500);
  await paste(800, 400, "#e0204a");
  await page.locator(P).waitFor({ timeout: 8000 }).catch(() => {});
  let s = await state();
  check("1. a paste in the workspace opens the picture over it", !!s && s.steps === 1 && s.img.nw === 800, JSON.stringify(s));
  check("1. on the same page, the workspace dark behind it", page.url() === url0 && /rgba\(4, 2, 10, 0\.8/.test(s?.bg ?? ""), `${page.url()} ${s?.bg}`);
  check("1. no paste-up layer was dropped at the pointer", (await page.locator("[data-pasteup-layer]").count()) === 0);
  const panel = await boxOf("[data-agents-left]");
  check("1. the C-Panel keeps its own pixels beside it", !!panel && !!s && s.box.x >= panel.x + panel.w - 1, JSON.stringify({ panel, layer: s?.box }));
  const parts = [];
  for (const [name, sel] of [["tools", "[data-pastepic-head]"], ["picture", "[data-pastepic-picture]"], ["Gemini line", "[data-pastepic-gemini]"], ["C-Panel", "[data-agents-left]"], ["top bar", "[data-app-topbar]"]]) { const b = await boxOf(sel); if (b) parts.push({ name, ...b }); }
  const bad = overlaps(parts);
  check("1. tools, picture, Gemini line, C-Panel and top bar each have their own pixels", parts.length === 5 && bad.length === 0, describe(bad));
  await shoot?.("pastepic-1-open");

  /* ---- 3 (before any edit): in the prompt */
  await page.waitForFunction(() => document.querySelector("[data-pastepic-in-prompt]")?.getAttribute("data-pastepic-in-prompt") === "1", null, { timeout: 8000 }).catch(() => {});
  check("3. while open it is in the prompt: the message box shows it", (await page.locator(`${L}[data-void-line-pics] [data-void-picture]`).count()) === 1, String(await page.locator(`${L}[data-void-picture]`).count()));

  /* ---- 2 */
  const pic = await boxOf("[data-pastepic-picture]");
  await page.locator("[data-pastepic-tool='draw']").click();
  await page.mouse.move(pic.x + 40, pic.y + 40); await page.mouse.down(); await page.mouse.move(pic.x + 200, pic.y + 120, { steps: 6 }); await page.mouse.up();
  await page.waitForFunction(() => document.querySelector("[data-pastepic]")?.getAttribute("data-pastepic-steps") === "2", null, { timeout: 8000 }).catch(() => {});
  s = await state();
  check("2. a drawn line is a new step, the picture still whole", s?.steps === 2 && s.at === 1 && s.img.nw === 800, JSON.stringify(s));
  await page.locator("[data-pastepic-tool='crop']").click();
  const pic2 = await boxOf("[data-pastepic-picture]");
  await page.mouse.move(pic2.x + pic2.w * 0.25, pic2.y + pic2.h * 0.25); await page.mouse.down(); await page.mouse.move(pic2.x + pic2.w * 0.75, pic2.y + pic2.h * 0.75, { steps: 6 }); await page.mouse.up();
  await page.waitForFunction(() => document.querySelector("[data-pastepic]")?.getAttribute("data-pastepic-steps") === "3", null, { timeout: 8000 }).catch(() => {});
  s = await state();
  check("2. a crop keeps the dragged part (half of it each way)", s?.steps === 3 && Math.abs(s.img.nw - 400) <= 6 && Math.abs(s.img.nh - 200) <= 6, JSON.stringify(s?.img));
  await page.locator("[data-pastepic-undo]").click();
  await page.waitForTimeout(400);
  s = await state();
  check("2. Undo shows the picture as it was", s?.at === 1 && s.img.nw === 800, JSON.stringify(s));

  /* ---- 4 */
  await page.locator("[data-pastepic-words]").fill("make the red part blue");
  await page.locator("[data-pastepic-ask]").click();
  await page.waitForFunction(() => /Gemini's picture is in view/.test(document.querySelector("[data-pastepic-said]")?.textContent ?? ""), null, { timeout: 20_000 }).catch(() => {});
  s = await state();
  const job = made[0];
  check("4. Ask Gemini sent the words and the picture in view", !!job && job.prompt === "make the red part blue" && job.pictures?.length === 1 && job.pictures[0].mime === "image/png" && job.pictures[0].data.length > 200, JSON.stringify({ prompt: job?.prompt, pics: job?.pictures?.length }));
  check("4. Gemini's answer is the next step, in view", !!s && s.at === s.steps - 1 && s.img.nw === 64 && s.img.nh === 32, JSON.stringify(s));
  await shoot?.("pastepic-2-gemini");

  /* ---- 3: Send carries it; sent, it has gone with the message */
  await page.waitForFunction(() => document.querySelector("[data-pastepic-in-prompt]")?.getAttribute("data-pastepic-in-prompt") === "1", null, { timeout: 8000 }).catch(() => {});
  const box = page.locator(`${L}[data-void-text-input]`);
  await box.click(); await box.type("use this picture for the header");
  posts.length = 0;
  await page.locator(`${L}[data-void-send='say']`).click();
  await page.waitForFunction(() => !document.querySelector("[data-pastepic]"), null, { timeout: 15_000 }).catch(() => {});
  const sent = posts.filter((x) => x.path === "/lanes/press").pop();
  const carried = JSON.stringify(sent ?? {});
  check("3. Send carries the picture with the words", !!sent && /use this picture for the header/.test(carried) && /"(data|picture)":"[A-Za-z0-9+/=]{200,}|data:image\/\w+;base64,[A-Za-z0-9+/=]{200,}/.test(carried), carried.slice(0, 300));
  check("3. sent, it has gone with the message", (await page.locator(P).count()) === 0);

  /* ---- 5 */
  await page.mouse.move(900, 500);
  await paste(300, 200, "#2060e0");
  await page.locator(P).waitFor({ timeout: 8000 }).catch(() => {});
  await page.waitForFunction(() => document.querySelector("[data-pastepic-in-prompt]")?.getAttribute("data-pastepic-in-prompt") === "1", null, { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(500);
  /* A fresh load of the Builder (Home, where the test's board opens, has no coordinator key after a reload). */
  await page.goto(`${BASE}/builder`, { waitUntil: "load", timeout: 120_000 });
  await openBox();
  await page.locator(P).waitFor({ timeout: 15_000 }).catch(() => {});
  s = await state();
  check("5. left open, it is still there after a reload", !!s && s.img.nw === 300, JSON.stringify(s));
  await page.locator("[data-pastepic-remove]").click();
  await page.waitForTimeout(600);
  check("5. Remove takes it off the workspace and out of the prompt", (await page.locator(P).count()) === 0 && (await page.locator(`${L}[data-void-line-pics] [data-void-picture]`).count()) === 0);
  /* A fresh load of the Builder (Home, where the test's board opens, has no coordinator key after a reload). */
  await page.goto(`${BASE}/builder`, { waitUntil: "load", timeout: 120_000 });
  await openBox();
  await page.waitForTimeout(1500);
  check("5. removed, a reload does not bring it back", (await page.locator(P).count()) === 0);

  /* A paste while typing in the message box still belongs to the box. */
  await paste(200, 100, "#20a0e0", "[data-agents-left] [data-void-text-input]");
  await page.waitForTimeout(800);
  check("a paste into the message box stays the box's own", (await page.locator(P).count()) === 0);

  check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} catch (e) {
  check("the test ran to its end", false, String(e?.message ?? e).split("\n")[0]);
  await shoot?.("pastepic-fail").catch(() => {});
  console.log(await page.evaluate(() => JSON.stringify({ url: location.pathname, key: [...document.querySelectorAll("[data-agents-key]")].map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), getComputedStyle(e).visibility]; }), panel: !!document.querySelector("[data-agents-left]"), line: !!document.querySelector("[data-agents-left] [data-terminal-line]"), pic: !!document.querySelector("[data-pastepic]"), body: document.body.innerText.slice(0, 200) })).catch((x) => String(x)));
} finally {
  await browser.close();
}
done();
