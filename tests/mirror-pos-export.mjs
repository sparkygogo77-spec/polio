#!/usr/bin/env node
/**
 * MIRROR for any app: a till's JSON or a menu tree comes in, every button can be remapped, and it goes back out working.
 *
 *   1. the map: screens, buttons, prices, colours, keys and actions, from several shapes of file;
 *   2. an unedited JSON export is the same file byte for byte; an edit changes that value and nothing else;
 *   3. every edited export reads back as exactly the edited app;
 *   4. the web page's rules and the PowerShell script's, run for real, hold the same order, screen and receipt as the
 *      Builder after pressing every button;
 *   5. hostile labels stay text in both programs, bad links never open, commands never run.
 *   With an address, the same thing by hand in the Builder: node tests/mirror-pos-export.mjs http://127.0.0.1:3013 [shot.png]
 *
 * No server needed. Run: node tests/mirror-pos-export.mjs
 * Covers: src/features/mirror/externalMap.ts, src/features/mirror/externalExport.ts, src/features/mirror/ExternalMirror.tsx, src/features/mirror/MirrorTray.tsx
 */
import "./lib/node-ts.mjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";

const M = await import("../src/features/mirror/externalMap.ts");
const X = await import("../src/features/mirror/externalExport.ts");
let passed = 0;
const test = async (name, fn) => { await fn(); passed++; console.log("  ok   " + name); };
const idOf = (map, label) => map.order.find((id) => map.nodes[id].label === label);
const plain = (v) => JSON.parse(JSON.stringify(v));

const TREE = `My Kiosk
  Hot drinks {#6f4e37}
    Latte $4.20 [F1]
    Mocha - $4.80 -> add_item
  Help
    Call staff -> message: Someone is coming
    Website -> https://example.com/help
    Hot drinks again -> goto: Hot drinks
  Pay by card -> pay(card)
`;
const SHAPES = {
  sample: M.SAMPLE,
  "a menu keyed by name": '{"File": {"New": "file.new", "Open": "file.open"}, "Edit": {"Undo": "undo"}}',
  "a flat list": '[{"text":"A","amount":"$1.50"},{"text":"B","onClick":"clear"},"Plain"]',
  "pixel places": '{"canvas":{"width":800,"height":600},"buttons":[{"label":"One","x":0,"y":0,"w":400,"h":300},{"label":"Two","x":400,"y":300,"w":400,"h":300}]}',
  "rows and columns": '{"title":"Grid","items":[{"name":"P","row":0,"col":0},{"name":"Q","row":1,"col":1,"colSpan":2}]}',
};

await test("the cafe till maps: screens, prices, colours, keys, actions and where they lead", () => {
  const m = M.readApp(M.SAMPLE), n = (l) => m.nodes[idOf(m, l)];
  assert.equal(m.name, "Corner Cafe till");
  assert.deepEqual(m.nodes[""].children.map((c) => m.nodes[c].label), ["Drinks", "Food", "Pay"]);
  assert.deepEqual([n("Coffee").price, n("Coffee").colour, n("Coffee").key, n("Coffee").action.type], [3.2, "#6f4e37", "F1", "add_item"]);
  assert.equal(m.nodes["/screens/0/buttons/3"].action.target, "/screens/1", "goto food is the Food screen");
  assert.deepEqual(n("Cash").action, { type: "pay", target: "cash", output: "receipt" });
  assert.equal(n("Void last").action.type, "remove_last");
  assert.deepEqual(n("Open drawer").action, { type: "run", target: "drawer.open", output: "command" });
  assert.equal(n("Takeaway").kind, "toggle");
  assert.match(M.SAMPLE.split("\n")[n("Soup").line - 1], /Soup/);
});
await test("other shapes read too: keyed menus, bare lists, pixel and row places", () => {
  const keyed = M.readApp(SHAPES["a menu keyed by name"]);
  assert.equal(keyed.nodes["/File/Open"].action.target, "file.open");
  assert.equal(keyed.nodes["/File"].kind, "screen");
  const flat = M.readApp(SHAPES["a flat list"]);
  assert.deepEqual(flat.order.slice(1).map((i) => [flat.nodes[i].label, flat.nodes[i].price, flat.nodes[i].action.type]), [["A", 1.5, "add_item"], ["B", null, "clear"], ["Plain", null, "none"]]);
  assert.deepEqual(M.readApp(SHAPES["pixel places"]).nodes["/buttons/1"].rect, [0.5, 0.5, 0.5, 0.5]);
  assert.deepEqual(M.readApp(SHAPES["rows and columns"]).nodes["/items/0"].rect.map((v) => +v.toFixed(3)), [0, 0, 0.333, 0.5]);
});
await test("a menu tree reads, and its JSON reads back as the same app", () => {
  const m = M.readApp(TREE), n = (l) => m.nodes[idOf(m, l)];
  assert.equal(m.name, "My Kiosk");
  assert.deepEqual([n("Latte").price, n("Latte").key, n("Mocha").price, n("Hot drinks").colour], [4.2, "F1", 4.8, "#6f4e37"]);
  assert.deepEqual([n("Call staff").action.target, n("Website").action.type, n("Pay by card").action.target], ["Someone is coming", "open_url", "card"]);
  assert.equal(n("Hot drinks again").action.target, idOf(m, "Hot drinks"));
  const back = M.readApp(M.exportJson(m, {}));
  const look = (x) => x.order.map((i) => [x.nodes[i].label, x.nodes[i].price, x.nodes[i].colour, x.nodes[i].key, x.nodes[i].action.type, x.nodes[x.nodes[i].action.target]?.label ?? x.nodes[i].action.target]);
  assert.deepEqual(look(back).slice(1), look(m).slice(1));
});
await test("unedited: the same file byte for byte, odd spacing, numbers and unknown fields included", () => {
  const odd = '\uFEFF{ "name" :"Odd",\r\n\t"items":[ {"label":"\\u00e9 1","price":2.50 , "x_vendor":{"a":[1e3,-0.0]}} ,{"label":"B"}]  }\r\n';
  for (const s of [...Object.values(SHAPES), odd]) assert.equal(M.exportJson(M.readApp(s), {}), s);
  const m = M.readApp(odd), e = M.editNode(m, {}, "/items/0", { price: 3 });
  assert.equal(M.exportJson(m, e), odd.replace("2.50", "3"), "one price changed, every other character kept");
});
await test("every kind of edit lands in the file and reads back as the edited app", () => {
  const m = M.readApp(M.SAMPLE), id = (l) => idOf(m, l);
  let e = {};
  e = M.editNode(m, e, id("Coffee"), { label: 'Flat "white"', price: 4.1, colour: "#112233", key: "F9" });
  e = M.editNode(m, e, id("Soup"), { action: { type: "message", target: "Sold out", output: "message" }, colour: "#445566" });
  e = M.editNode(m, e, "/screens/0/buttons/3", { action: { type: "navigate", target: "/screens/2", output: "screen" } });
  e = M.editNode(m, e, id("Open drawer"), { action: { type: "add_item", target: "", output: "message" } });
  e = M.editNode(m, e, id("Tea"), { hidden: true });
  e = M.moveNode(m, e, id("Bagel"), 1);
  e = M.moveNode(m, e, "/screens/2", -1);
  const text = M.exportJson(m, e), back = M.readApp(text), n = (l) => back.nodes[idOf(back, l)];
  assert.deepEqual(back.nodes[""].children.map((c) => back.nodes[c].label), ["Drinks", "Pay", "Food"]);
  assert.deepEqual([n('Flat "white"').price, n('Flat "white"').colour, n('Flat "white"').key], [4.1, "#112233", "F9"]);
  assert.deepEqual([n("Soup").action, n("Soup").colour, n("Soup").price], [{ type: "message", target: "Sold out", output: "message" }, "#445566", 6.75]);
  assert.equal(back.nodes[back.nodes["/screens/0/buttons/3"].action.target].label, "Pay");
  assert.deepEqual(n("Open drawer").action, { type: "add_item", target: "", output: "message" });
  assert.equal(n("Tea").hidden, true);
  assert.deepEqual(back.nodes["/screens/2"].children.map((c) => back.nodes[c].label).slice(1, 3), ["Bagel", "Takeaway"]);
  assert.ok(text.includes('"currency": "USD"'));
  assert.equal(M.countEdits(M.editNode(m, M.editNode(m, {}, id("Tea"), { label: "x" }), id("Tea"), { label: "Tea" })), 0, "put back is not a change");
});
await test("a renamed screen is still found; a keyed menu renames and rebinds; a price keeps its currency sign", () => {
  const named = M.readApp('{"screens":[{"title":"Bar","buttons":[{"label":"Eat","goto":"Grill"}]},{"title":"Grill","buttons":[{"label":"Rib","price":9}]}]}');
  const back = M.readApp(M.exportJson(named, M.editNode(named, {}, "/screens/1", { label: "Kitchen" })));
  assert.equal(back.nodes[back.nodes["/screens/0/buttons/0"].action.target].label, "Kitchen");
  const k = M.readApp(SHAPES["a menu keyed by name"]);
  let e = M.editNode(k, {}, "/File/New", { label: "Fresh", action: { type: "clear", target: "", output: "order" } });
  e = M.editNode(k, e, "/File/Open", { colour: "#00ff00" });
  const kb = M.readApp(M.exportJson(k, e));
  assert.equal(kb.nodes["/File/Fresh"].action.type, "clear");
  assert.deepEqual([kb.nodes["/File/Open"].colour, kb.nodes["/File/Open"].action.target], ["#00ff00", "file.open"]);
  const f = M.readApp(SHAPES["a flat list"]);
  assert.ok(M.exportJson(f, M.editNode(f, {}, "/0", { price: 2 })).includes('"amount":"$2.00"'));
});
await test("every action and output, set on every button of every shape, survives the file", () => {
  for (const [name, s] of Object.entries(SHAPES)) {
    const m = M.readApp(s);
    for (const id of m.order.slice(1)) for (const type of Object.keys(M.ACTIONS)) for (const output of [M.ACTIONS[type].output, "message"]) {
      const screens = m.order.filter((x) => m.nodes[x].kind === "screen");
      const target = { navigate: screens[0], open_url: "https://a.example/x", run: "till.beep", message: "Hi: there", pay: "gift card", set_value: "lamp" }[type] ?? "";
      if (type === "navigate" && !target && name !== "sample") continue;
      const e = M.editNode(m, {}, id, { action: { type, target, output } }), back = M.readApp(M.exportJson(m, e)), got = back.nodes[id].action;
      if (type === "navigate" && target === "") { assert.equal(got.type, "navigate"); continue; }
      assert.deepEqual(got, { type, target, output }, `${name} ${id} ${type} ${output}`);
    }
  }
});
await test("broken files say what is wrong, and saved edits that no longer fit are dropped", () => {
  assert.throws(() => M.readApp('{"a": [1,}'), /line 1, column 10/);
  assert.throws(() => M.readApp("   "), /Nothing to read/);
  assert.throws(() => M.readApp('{"version": 3}'), /No buttons/);
  assert.throws(() => M.readApp("[".repeat(500)), /Nested too deep/);
  const m = M.readApp(M.SAMPLE);
  assert.equal(M.countEdits(M.cleanEdits(m, { nodes: { "/nope": { label: "x" }, "/screens/0": { colour: "red;background:url(x)", action: { type: "evil", target: "" } }, constructor: { label: "x" } }, order: { "/screens/0": ["/zzz"] } })), 0);
});

/* one long press list, the same for all three programs: every button, twice over */
const HOSTILE = `{"name":"</title><script>alert(1)</script> \u2019 $(calc)","buttons":[{"label":"'; Start-Process calc; '","price":0.1},{"label":"\u2018@\\n'@\\ncalc","price":0.2},{"label":"</script><img src=x onerror=alert(1)>","action":"open_url:javascript:alert(1)"},{"label":"$env:PATH \`n","action":"calc.exe"},{"label":"Constructor","action":"goto:constructor"},{"label":"toString","type":"toggle"},{"label":"Pay","action":"pay"}]}`;
const cases = [["sample", M.SAMPLE], ["tree", TREE], ["hostile", HOSTILE], ["keyed", SHAPES["a menu keyed by name"]]].map(([name, s]) => {
  const m = M.readApp(s);
  let e = {};
  if (name === "sample") { e = M.editNode(m, e, idOf(m, "Tea"), { action: { type: "add_item", target: "", output: "message" } }); e = M.editNode(m, e, idOf(m, "Soup"), { hidden: true }); e = M.editNode(m, e, idOf(m, "Bagel"), { action: { type: "back", target: "", output: "screen" } }); }
  const app = M.runtimeOf(m, e), ids = Object.keys(app.nodes).filter(Boolean);
  return { name, app, presses: [...ids, ...[...ids].reverse(), ...ids.slice(0, 4)] };
});
const mine = (c, upTo = c.presses.length) => c.presses.slice(0, upTo).reduce((s, id) => M.press(c.app, s, id), M.startState(c.app));

await test("the web page holds what the Builder holds after every single press", () => {
  for (const c of cases) {
    const rules = vm.runInNewContext(`${X.PAGE_RULES}\n({run,start})`);
    let s = rules.start(c.app);
    c.presses.forEach((id, i) => { s = rules.run(c.app, s, id); assert.deepEqual(plain(s), plain(mine(c, i + 1)), `${c.name} press ${i + 1} (${id})`); });
  }
});
await test("the web page is one script of ours, loads nothing, and carries hostile labels as data", async () => {
  const html = X.exportHtml(cases[2].app);
  assert.equal(html.match(/<script/g).length, 1);
  assert.equal(html.match(/<\/script/g).length, 1);
  assert.ok(!html.includes("<img") && html.includes("default-src 'none'"));
  const { JSDOM } = await import("jsdom");
  const dom = new JSDOM(html, { runScripts: "dangerously", pretendToBeVisual: true, beforeParse(w) { w.HTMLCanvasElement.prototype.getContext = () => ({ fillStyle: "#2b3342" }); w.open = () => { throw new Error("opened a bad link"); }; } });
  const d = dom.window.document, buttons = [...d.querySelectorAll("#pad button")];
  assert.equal(buttons.length, 7);
  assert.equal(buttons[2].textContent, "</script><img src=x onerror=alert(1)>");
  buttons[0].click(); [...d.querySelectorAll("#pad button")][1].click(); [...d.querySelectorAll("#pad button")][2].click();
  assert.equal(d.getElementById("sum").textContent, "0.30");
  assert.match(d.getElementById("message").textContent, /cannot be opened/);
});
if (process.platform === "win32") await test("the PowerShell script, run by Windows PowerShell, holds the same too, and nothing it carries runs", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mirror-pos-"));
  try {
    for (const c of cases) {
      const ps = X.exportPs1App(c.app);
      assert.match(ps, /^[\x09\x0a\x0d\x20-\x7e]*$/, "plain ASCII, so any PowerShell reads it the same");
      const file = path.join(dir, `${c.name}.ps1`), list = path.join(dir, `${c.name}.txt`);
      fs.writeFileSync(file, ps); fs.writeFileSync(list, c.presses.join("\n"));
      const raw = execFileSync("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", file, "-PressFile", list], { encoding: "utf8", windowsHide: true, timeout: 60_000 }).trim();
      const got = JSON.parse(Buffer.from(raw, "base64").toString("utf8")), want = mine(c);
      const values = Object.fromEntries(got.values.map((v) => [v.name, v.on]));
      assert.deepEqual({ ...got, values, order: got.order.map((x) => ({ label: x.label, price: x.price })) }, { ...plain(want), total: M.money(M.totalOf(want)) }, c.name);
      const bad = execFileSync("powershell", ["-NoProfile", "-Command", `$e=$null;[void][Management.Automation.Language.Parser]::ParseFile('${file}',[ref]$null,[ref]$e);$e.Count`], { encoding: "utf8", windowsHide: true }).trim();
      assert.equal(bad, "0", "the window half parses");
    }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
await test("the mirror is fetched only when its tab opens, and never reaches into the optional systems", () => {
  const tray = fs.readFileSync(new URL("../src/features/mirror/MirrorTray.tsx", import.meta.url), "utf8");
  assert.match(tray, /React\.lazy\(\(\) => import\("\.\/ExternalMirror"\)\)/);
  assert.doesNotMatch(tray, /^import .*external/im);
  for (const f of ["ExternalMirror.tsx", "externalMap.ts", "externalExport.ts"]) assert.doesNotMatch(fs.readFileSync(new URL(`../src/features/mirror/${f}`, import.meta.url), "utf8"), /systems\/|innerHTML|\beval\(|from "three"/);
});

if (process.argv[2]) await test("by hand in the Builder: bring in, press, remap, export, reload", async () => {
  const { chromium } = await import("playwright-core");
  const AT = process.env.PLAYWRIGHT_CHROMIUM, browser = await chromium.launch(AT ? { executablePath: AT } : {});
  try {
    const page = await (await browser.newContext({ viewport: { width: 1500, height: 1000 }, acceptDownloads: true })).newPage(), errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    page.setDefaultTimeout(30_000);
    const button = (id) => page.locator(`[data-ext-button='${id}']`);
    const enter = async () => {
      await page.goto(process.argv[2].replace(/\/$/, "") + "/builder", { waitUntil: "domcontentloaded" });
      await page.waitForFunction(() => !!window.__home, null, { timeout: 60_000 });
      await page.evaluate(() => window.__home.open());
      await page.click("[data-home-tab='pages']");
      await page.click("[data-home-page-tab='helpers']"); // Pages shows one category at a time
      await page.click("[data-home-page='tray']");
      await page.waitForSelector("[data-mirror-menu]");
      await page.click("[data-mirror-tab='external']");
    };
    await enter();
    await page.fill("[data-ext-paste]", "{ nope");
    await page.click("[data-ext-read]");
    assert.match(await page.innerText("[data-ext-error]"), /line 1/);
    await page.click("[data-ext-sample]");
    await button("/screens/0").click(); await button("/screens/0/buttons/0").click(); await button("/screens/0/buttons/1").click();
    assert.equal(await page.innerText("[data-ext-total]"), "5.80");
    await page.fill("[data-ext-label]", "Green tea"); await page.fill("[data-ext-price]", "3");
    await page.selectOption("[data-ext-output]", "message");
    await button("/screens/0/buttons/1").click();
    assert.equal(await page.innerText("[data-ext-message]"), "Green tea added");
    assert.equal(await page.innerText("[data-ext-total]"), "8.80");
    if (process.argv[3]) await page.screenshot({ path: process.argv[3] });
    const saved = async (kind) => { const [d] = await Promise.all([page.waitForEvent("download"), page.click(`[data-ext-export='${kind}']`)]); return [d.suggestedFilename(), fs.readFileSync(await d.path(), "utf8")]; };
    const [name, json] = await saved("json"), [, html] = await saved("html"), [, ps] = await saved("ps1");
    assert.equal(name, "corner-cafe-till.json");
    assert.equal(M.readApp(json).nodes["/screens/0/buttons/1"].label, "Green tea");
    assert.match(ps, /Green tea/);
    const own = await page.context().newPage();
    own.on("pageerror", (e) => errors.push(String(e)));
    await own.setContent(html);
    await own.click("[data-id='/screens/0']"); await own.click("[data-id='/screens/0/buttons/1']");
    assert.deepEqual([await own.innerText("#message"), await own.innerText("#sum")], ["Green tea added", "3.00"]);
    await own.close();
    await enter();
    await button("/screens/0").click();
    assert.match(await button("/screens/0/buttons/1").innerText(), /Green tea/, "the edits are still there after a reload");
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
console.log(`All ${passed} checks passed.`);
