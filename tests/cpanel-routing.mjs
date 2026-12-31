// Covers: src/features/agents/manager.ts, src/features/agents/coordpanel/{allChats.ts,ToWhom.tsx}, src/features/agents/panel/MessageVoid.tsx
// node tests/cpanel-routing.mjs [local Builder URL]
import assert from "node:assert/strict";
import { columnsOf, currentOf, isCoordinatorChat } from "../src/features/agents/manager.ts";
import { readFeed, veilFeed } from "../src/features/agents/lanes.ts";
import { chatsToWrite } from "../src/features/agents/coordpanel/allChats.ts";

const seat = (code, name, colour) => ({ id: "seat-" + code, code, name, seat: colour, kind: "coordinator", state: "work" });
const green = seat("C96", "Astra A1", "green");
const audit = seat("C97", "Coordinator 97", "yellow");
const lane = { id: "worker", code: "JOB", name: "A worker", kind: "lane", state: "work" };
const neon = { id: "antigravity-neon-1", name: "Antigravity Neon", seat: "blue", chats: [] };
const raw = { coordinators: [
  { id: "old", name: "Coordinator 4", chats: [
    audit, green, lane, { ...lane, id: "private", hidden: true }, { ...lane, id: "archive", archived: true },
    { ...lane, id: "pending:test" }, { ...lane, id: "helper", helper: true }, { ...lane, id: "assigned", runBy: "C97" },
  ] }, neon,
] };
const feed = readFeed(raw);
for (const priv of [true, false]) {
  const visible = veilFeed(feed, priv, () => "hidden");
  const cols = columnsOf(visible);
  assert.equal(currentOf(cols).id, green.id);
  assert.equal(currentOf(cols).n, 96);
  assert.ok(currentOf(cols).panes.some(p => p.id === lane.id));
  assert.ok(cols.find(c => c.id === audit.id).panes.some(p => p.id === "assigned"));
  assert.equal(currentOf(columnsOf(visible, {}, "blue")).id, neon.id);
  for (const target of [green, audit]) {
    const list = chatsToWrite(visible, target.id);
    assert.equal(list[0].id, target.id);
    assert.deepEqual(list.map(x => x.id).sort(), [green.id, audit.id, lane.id, "assigned", neon.id].sort());
  }
}
assert.equal(isCoordinatorChat({ ...lane, code: "C96", name: "Coordinator 96" }), false);
assert.equal(isCoordinatorChat({ ...green, code: "A1", name: "Astra A1" }), false);
assert.equal(isCoordinatorChat({ name: "Coordinator 7" }), true);
assert.equal(chatsToWrite(feed, "missing").length, 0);
console.log("PASS renamed green seat, legacy names, privacy, explicit seats, assigned workers and recipient list");

// With a local URL, test the real panel. No write request leaves the browser.
if (process.argv[2]) {
  const { chromium } = await import("playwright-core");
  const { openBoard } = await import("./lib/board.mjs");
  const base = new URL(process.argv[2]).origin;
  assert.ok(/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(base));
  const helper = "http://127.0.0.1:47821";
  const live = process.env.CPANEL_LIVE_READ === "1";
  const input = live ? (await (await fetch(helper + "/lanes", { headers: { Origin: base } })).json()).feed : raw;
  const rows = input.coordinators.flatMap(c => c.chats ?? []);
  const id = code => rows.find(c => c.code === code && !c.hidden && !c.archived).id;
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1366, height: 950 }, serviceWorkers: "block" });
  const posts = [], errors = [];
  page.on("pageerror", e => errors.push(e.message));
  page.setDefaultTimeout(15000);
  let reject = false;
  try {
    await page.route("**/*", route => {
      const req = route.request(), u = new URL(req.url());
      const headers = { "access-control-allow-origin": base, "access-control-allow-methods": "GET, POST, OPTIONS", "access-control-allow-headers": "content-type" };
      if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
      if (req.method() !== "GET" && req.method() !== "HEAD") {
        if (u.origin !== helper || u.pathname !== "/lanes/press") return route.abort();
        posts.push(req.postDataJSON());
        return route.fulfill({ status: reject ? 503 : 200, headers, json: { ok: !reject, at: new Date().toISOString() } });
      }
      if (u.origin === base && !u.pathname.startsWith("/api/lanes")) return route.continue();
      if (u.origin !== base && u.origin !== helper) return route.abort();
      if (live && u.origin === helper && ["/health", "/lanes", "/lanes/tokens"].includes(u.pathname)) return route.continue();
      const json = u.pathname === "/health" ? { helper: true, paired: true }
        : ["/lanes", "/api/lanes"].includes(u.pathname) ? { feed: input, now: Date.now(), beats: [] }
        : { ok: true, chats: [], answers: [], notes: [] };
      return route.fulfill({ headers, json });
    });
    await page.addInitScript(old => {
      localStorage.setItem("polio.helper.seen", "1");
      if (!localStorage.getItem("polio.sentNotes.v1")) localStorage.setItem("polio.sentNotes.v1",
        JSON.stringify([{ id: "old-note", at: new Date(0).toISOString(), text: "Earlier unanswered note", to: { id: old, label: "C97" } }]));
    }, id("C97"));
    await openBoard(page, base, "solface");
    const panel = page.locator("[data-agents-left]");
    if (!await panel.isVisible()) await page.locator("[data-agents-key]").first().click();
    await panel.locator("[data-terminal-plus]").click();
    assert.equal(await panel.getAttribute("data-coord"), id("C96"));
    const selected = panel.locator('[data-void-to-chat][aria-pressed="true"]');
    const send = panel.locator('[data-void-send="say"]');
    const box = panel.locator("[data-void-text-input]");
    assert.equal(await selected.getAttribute("data-void-to-chat"), id("C96"));
    await panel.locator("[data-void-notes-jump]").click();
    assert.match(await panel.locator("[data-void-notes-list]").innerText(), /C97.*Earlier unanswered note/);
    await box.fill("routing test");
    await box.press("Enter");
    await page.waitForFunction(() => !document.querySelector("[data-agents-left] [data-void-text-input]").value);
    assert.equal(posts.at(-1).target, id("C96"));
    await panel.locator(`[data-void-to-chat="${id("C97")}"]`).click();
    assert.match(await send.innerText(), /C97/);
    await box.fill("attached proof");
    await box.evaluate(el => {
      const image = document.createElement("canvas");
      image.width = image.height = 10;
      const bytes = Uint8Array.from(atob(image.toDataURL().split(",")[1]), c => c.charCodeAt(0));
      const clipboardData = new DataTransfer();
      clipboardData.items.add(new File([bytes], "test.png", { type: "image/png" }));
      el.dispatchEvent(new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true }));
    });
    await page.waitForFunction(() => document.querySelector("[data-agents-left] [data-void-text-input]").value.replace(/\u00a0/g, " ").includes("[pic "));
    reject = true;
    await send.click();
    await panel.locator("[data-void-says-bad]").waitFor();
    assert.match(await box.inputValue(), /attached proof/);
    reject = false;
    await send.click();
    await page.waitForFunction(() => !document.querySelector("[data-agents-left] [data-void-text-input]").value);
    assert.equal(posts.length, 3);
    for (const post of posts.slice(1)) {
      assert.equal(post.target, id("C97"));
      assert.equal(post.kind, "markup");
      assert.ok(post.edits.some(e => e.picture?.data));
      assert.match(post.note, /attached proof/);
    }
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("polio.sentNotes.v1")));
    assert.equal(saved.at(-1).to.id, id("C97"));
    assert.equal(saved[0].id, "old-note");
    await panel.locator(`[data-void-to-chat="${neon.id}"]`).click();
    assert.equal(await box.getAttribute("data-void-to"), neon.id);
    assert.match(await send.innerText(), /neon/i);
    await box.fill("explicit blue recipient");
    await send.click();
    await page.waitForFunction(() => !document.querySelector("[data-agents-left] [data-void-text-input]").value);
    assert.equal(posts.at(-1).target, neon.id);
    await panel.locator(`[data-void-to-chat="${id("C96")}"]`).click();
    assert.match(await send.innerText(), /C96/);
    assert.equal(await box.getAttribute("data-void-to"), id("C96"));
    assert.deepEqual(errors, []);
    console.log("PASS Builder C96 default, previous C97 note, Enter, explicit C97 picture, retained draft, retry, Neon and switch back");
  } catch (e) {
    console.error("Browser errors", errors.slice(0, 3));
    throw e;
  } finally { await browser.close(); }
}
