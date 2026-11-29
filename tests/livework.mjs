/**
 * 👾 LIVEWORK 2 (J, 28 Nov: "I dont want to see them unless im watching them working on what i submitted to them
 * live"): a chat shows in the workspace only while it is changing a part J marked with Mark up, on that very part.
 * A chat writing a PR body, a note or a script shows nothing; nothing is stacked at the side.
 *
 * Part 1 (no server): the Helper's GET /lanes/live hands the Builder the changes and J's marked parts as plain fields;
 * the Builder keeps only chats changing a marked part (by its source file, or new lines naming its attribute), now.
 * Part 2 (a Builder of this branch, optional): `?livework=demo` — J marked the Mark up button and the tool picker; the
 * chat on the Mark up button and the chat on the tool picker are drawn on those parts, the chat writing a PR body is not.
 *
 *   node tests/livework.mjs
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/livework.mjs http://127.0.0.1:3122
 *
 * Red on base: base draws every chat's last file (a card for a PR body at the right) and has no `workingOf`/`asks`.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";

const results = [];
const check = (name, ok, detail = "") => { results.push(!!ok); console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const B = "https://polio-two.vercel.app";

function get(port, path, origin) {
  return new Promise((resolve, reject) => {
    const r = request({ host: "127.0.0.1", port, path, headers: { host: `127.0.0.1:${port}`, ...(origin ? { origin } : {}) } }, (res) => {
      const parts = []; res.on("data", (c) => parts.push(c)); res.on("end", () => { const t = Buffer.concat(parts).toString("utf8"); let j = null; try { j = JSON.parse(t); } catch {} resolve({ status: res.statusCode, body: j, text: t }); });
    });
    r.on("error", reject); r.end();
  });
}

async function partOne() {
  console.log("Part 1: only work on what J submitted");
  const Lw = await import("../helper/server/livework.ts");
  const L = await import("../src/features/agents/livework/live.ts");
  if (typeof L.workingOf !== "function" || typeof Lw.readAsks !== "function") { check("the Builder knows what J submitted (workingOf, asks)", false, "missing on this branch"); return; }

  const dir = mkdtempSync(join(tmpdir(), "pleo-live2-"));
  try {
    for (const d of [["handovers"], ["agents", "running"]]) mkdirSync(join(dir, ...d), { recursive: true });
    const lanesFile = join(dir, "handovers", "lanes.json");
    writeFileSync(lanesFile, JSON.stringify({ updated: new Date().toISOString(), decisions: 0, coordinators: [{ id: "c35", name: "Coordinator 35", chats: [] }] }));
    const iso = (s) => new Date(Date.now() - s * 1000).toISOString();
    const presses = [
      { at: iso(3600), kind: "markup", target: "local_c35", note: "SECRET-WORDS", edits: [
        { n: 1, kind: "move", words: "Moved \"Float\" 114 px right in \"C35\" [src/features/agents/AgentsManager.tsx:1675]", picture: "x.webp", targets: [{ how: "moved", nodeId: "n_abc123", name: "Float", attr: "data-manager-float", owner: { attr: "data-manager-pane", id: "local_9f8e" }, box: { x: 1, y: 2, w: 3, h: 4 } }] },
        { n: 2, kind: "circle", words: "Circle round \"Molten\"", targets: [{ attr: "data-molten", owner: { attr: "data-manager-pane", id: "local_9f8e" } }] },
      ] },
      { at: iso(10 * 86400), kind: "markup", edits: [{ n: 1, words: "[src/old.tsx:1]", targets: [{ attr: "data-old" }] }] },
      { at: iso(60), kind: "colour", edits: [] },
    ];
    writeFileSync(Lw.pressesFileFor(lanesFile), JSON.stringify(presses));
    const asks = Lw.readAsks(Lw.pressesFileFor(lanesFile));
    check("J's marked parts of the last three days, each with its source file and attribute", asks.length === 2 && asks[0].file === "src/features/agents/AgentsManager.tsx" && asks[0].attr === "data-manager-float" && asks[0].owner === "data-manager-pane=local_9f8e" && asks[1].attr === "data-molten" && asks[1].file === "", JSON.stringify(asks));
    check("no words, pictures or boxes leave with them", !JSON.stringify(asks).includes("SECRET") && !JSON.stringify(asks).includes("webp") && !("box" in asks[0]));

    writeFileSync(Lw.liveFileFor(lanesFile), [
      { at: iso(30), chat: "local_alpha-1", kind: "edit", file: "src/features/agents/AgentsManager.tsx", folder: "work-alpha", add: "const float = 1;", lines: 1, gone: 1 },
    ].map((l) => JSON.stringify(l)).join("\n") + "\n");
    const Sv = await import("../helper/server/server.ts");
    const Pa = await import("../helper/server/pairing.ts");
    const h = await Sv.startHelperServer({ runner: { control: async () => ({ ok: false }), subscribe: () => () => {}, snapshot: () => [], submit: () => ({}) }, pairing: new Pa.Pairing({ show: () => {} }), port: 0, builderOrigin: B, lanes: { file: lanesFile, beats: join(dir, "beats") } });
    try {
      const port = h.port ?? h.address?.().port;
      const ok = await get(port, "/lanes/live", B);
      check("GET /lanes/live sends the changes and J's marked parts", ok.status === 200 && ok.body?.events?.length === 1 && ok.body?.asks?.length === 2, `${ok.status} ${ok.text.slice(0, 80)}`);
      check("any other origin is refused", (await get(port, "/lanes/live", "https://evil.example")).status === 403);
    } finally { await (h.close?.() ?? h.stop?.()); }

    const row = (id, code, emoji) => ({ id, name: code, code, emoji, lane: code.toLowerCase(), state: "work", sentAt: null, lastSeen: "", history: [], helper: false });
    const chats = new Map([["local_pr", row("local_pr", "PRBODY", "📝")], ["local_on", row("local_on", "FLOAT", "🎈")], ["local_attr", row("local_attr", "MOLTEN", "🔥")], ["local_old", row("local_old", "OLD", "⌛")]]);
    const evs = [
      { at: iso(20), chat: "local_pr", kind: "write", file: "handovers/open/claude-x-pr-body.md", folder: "", add: "P2 · generality 5", lines: 40, gone: 0 },
      { at: iso(15), chat: "local_on", kind: "edit", file: "src/features/agents/AgentsManager.tsx", folder: "work-on", add: "<IconKey data-manager-float=\"\" />", lines: 1, gone: 1 },
      { at: iso(10), chat: "local_attr", kind: "edit", file: "src/features/agents/panel/Molten.tsx", folder: "work-attr", add: "<div data-molten=\"\" className=\"glow\" />", lines: 1, gone: 0 },
      { at: iso(5), chat: "local_attr", kind: "run", file: "", folder: "", add: "Run the type check", lines: 0, gone: 0 },
      { at: iso(600), chat: "local_old", kind: "edit", file: "src/features/agents/AgentsManager.tsx", folder: "work-old", add: "x", lines: 1, gone: 0 },
    ];
    const ws = L.workingOf(L.readEvents({ events: evs }), L.readAsks({ asks }), chats);
    check("a chat writing a PR body shows nothing", !ws.some((w) => w.chat === "local_pr"));
    check("a chat changing the marked part's source file shows, on that part", ws.find((w) => w.chat === "local_on")?.part.attr === "data-manager-float");
    check("a chat whose new lines name the marked part's attribute shows, on that part, with what it runs", ws.find((w) => w.chat === "local_attr")?.part.attr === "data-molten" && ws.find((w) => w.chat === "local_attr")?.doing === "Run the type check");
    check("a change older than two minutes shows nothing (only live work)", !ws.some((w) => w.chat === "local_old"));
    check("with nothing of J's marked, nothing shows", L.workingOf(L.readEvents({ events: evs }), [], chats).length === 0);
    const sels = L.selectorsFor(asks[0]);
    check("the part is found by its board node, then its attribute inside its pane", sels[0] === "[data-node-id=\"n_abc123\"]" && sels.includes("[data-manager-pane=\"local_9f8e\"] [data-manager-float]"), JSON.stringify(sels));
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

async function partTwo(url) {
  console.log("Part 2: on a Builder");
  const { chromium } = await import("playwright-core");
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
    await page.goto(`${url}/builder?livework=demo`, { waitUntil: "domcontentloaded", timeout: 120_000 });
    await page.waitForSelector("[data-livework-cursor]", { timeout: 90_000 });
    await page.waitForTimeout(1500);
    const on = await page.$$eval("[data-livework-cursor]", (els) => els.map((e) => e.getAttribute("data-livework-cursor")).sort());
    check("the chats on J's two marked parts are drawn, the PR-body chat is not", JSON.stringify(on) === JSON.stringify(["local_demo-icons", "local_demo-tests"]), JSON.stringify(on));
    const onPart = await page.evaluate(() => {
      const m = document.querySelector("[data-markup-button]")?.getBoundingClientRect();
      const o = document.querySelector("[data-livework-part='local_demo-icons']")?.getBoundingClientRect();
      return m && o ? Math.abs(m.left - (o.left + 3)) < 3 && Math.abs(m.top - (o.top + 3)) < 3 && Math.abs(m.width - (o.width - 6)) < 3 : false;
    });
    check("its outline sits on the very part J marked (the Mark up button)", onPart);
    check("no card for a file that is not on screen", (await page.locator("[data-livework-card]").count()) === 2);
    await page.waitForFunction(() => document.querySelectorAll("[data-livework-typing='done']").length >= 2, null, { timeout: 15_000 }).catch(() => null);
    check("the change types in beside the part", (await page.locator("[data-livework-typing='done']").count()) === 2);
    await page.locator("[data-livework-cursor='local_demo-tests'] button").click({ force: true });
    check("a press makes that chat the one the prompt line talks to", (await page.locator("[data-livework-cursor='local_demo-tests']").getAttribute("data-talking")) === "1");
    /* J: "i need to be able to turn them off though": off is remembered across a reload, and draws nothing. */
    await page.evaluate(() => localStorage.setItem("polio.livework.on", "0"));
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => document.querySelector("[data-livework]")?.getAttribute("data-livework-on") === "0", null, { timeout: 60_000 }).catch(() => null);
    await page.waitForTimeout(3000);
    check("switched off, it stays off after a reload and draws nothing", (await page.locator("[data-livework-cursor], [data-livework-card]").count()) === 0);
  } finally { await browser.close(); }
}

await partOne();
if (process.argv[2]) await partTwo(process.argv[2].replace(/\/$/, ""));
const fail = results.filter((x) => !x).length;
console.log(`\n${results.length - fail} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
