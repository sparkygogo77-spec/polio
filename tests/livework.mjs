/**
 * 👾 LIVEWORK: each working chat shows in the workspace as its own cursor, at the part or file it is touching, with
 * its latest change rendering in; a press puts that chat in the C-Panel's prompt line.
 *
 * Part 1 (no server): the Helper's GET /lanes/live hands the Builder the hook's lines as plain fields (no drive path,
 * no command, keys blanked, only the last half hour, only the Builder's origin), and the Builder turns them into one
 * cursor per chat with its emoji, code and colour, at the right part.
 * Part 2 (with a Builder, optional): `?livework=demo` draws the three sample chats over the workspace, the change
 * types in, and a press on a cursor puts that chat in the prompt line.
 *
 *   node tests/livework.mjs                       # part 1
 *   node tests/livework.mjs http://127.0.0.1:3122 # parts 1 and 2 (a dev server of this branch)
 *
 * Red on the base branch: helper/server/livework.ts and src/features/agents/livework/ do not exist there.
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
  console.log("Part 1: the Helper's live read and the cursors");
  let Lw, L;
  try { Lw = await import("../helper/server/livework.ts"); L = await import("../src/features/agents/livework/live.ts"); }
  catch (e) { check("the live read and the cursors exist", false, String(e.message).slice(0, 120)); return; }

  const dir = mkdtempSync(join(tmpdir(), "pleo-live-"));
  try {
    for (const d of [["handovers"], ["agents", "running"]]) mkdirSync(join(dir, ...d), { recursive: true });
    const lanesFile = join(dir, "handovers", "lanes.json");
    writeFileSync(lanesFile, JSON.stringify({ updated: new Date().toISOString(), decisions: 0, coordinators: [{ id: "c35", name: "Coordinator 35", chats: [] }] }));
    const iso = (s) => new Date(Date.now() - s * 1000).toISOString();
    const lines = [
      { at: iso(3600), chat: "local_old-chat", kind: "edit", file: "src/a.ts", folder: "work-a", add: "old", lines: 1, gone: 0 },
      { at: iso(30), chat: "local_alpha-1", kind: "edit", file: "src/features/agents/x.tsx", folder: "work-alpha", add: "const k = 'ghp_" + "B".repeat(30) + "';", lines: 1, gone: 1 },
      { at: iso(20), chat: "local_alpha-1", kind: "run", file: "", folder: "", add: "Run the type check", lines: 0, gone: 0 },
      { at: iso(10), chat: "local_beta-22", kind: "write", file: "C:\\Users\\secret\\x.ts", folder: "work-beta", add: "x", lines: 1, gone: 0 },
      { at: iso(5), chat: "not-a-chat", kind: "edit", file: "src/z.ts", folder: "", add: "", lines: 0, gone: 0 },
    ];
    writeFileSync(Lw.liveFileFor(lanesFile), lines.map((l) => JSON.stringify(l)).join("\n") + "\nnot json\n");
    const r = Lw.readLive(Lw.liveFileFor(lanesFile));
    check("only the last half hour, only real chat ids", r.events.length === 3 && r.events.every((e) => e.chat.startsWith("local_") && e.chat !== "local_old-chat"), JSON.stringify(r.events.map((e) => e.chat)));
    check("a key in new text is blanked", !JSON.stringify(r.events).includes("ghp_") && r.events[0].add.includes("•••"));
    check("a drive path never leaves as a file", r.events.find((e) => e.chat === "local_beta-22")?.file === "");
    check("a missing file is an empty list", Lw.readLive(join(dir, "nope.jsonl")).events.length === 0);

    const Sv = await import("../helper/server/server.ts");
    const Pa = await import("../helper/server/pairing.ts");
    const h = await Sv.startHelperServer({ runner: { control: async () => ({ ok: false }), subscribe: () => () => {}, snapshot: () => [], submit: () => ({}) }, pairing: new Pa.Pairing({ show: () => {} }), port: 0, builderOrigin: B, lanes: { file: lanesFile, beats: join(dir, "beats") } });
    try {
      const port = h.port ?? h.address?.().port;
      const ok = await get(port, "/lanes/live", B);
      check("GET /lanes/live answers the Builder with the events", ok.status === 200 && Array.isArray(ok.body?.events) && ok.body.events.length === 3, `${ok.status}`);
      const other = await get(port, "/lanes/live", "https://evil.example");
      check("any other origin is refused", other.status === 403, `${other.status}`);
    } finally { await (h.close?.() ?? h.stop?.()); }

    /* The Builder's side: one cursor per chat, its badge and colour, at the right part. */
    const chats = new Map([
      ["local_alpha-1", { id: "local_alpha-1", name: "ALPHA", code: "ALPHA", emoji: "🅰️", lane: "alpha", state: "work", sentAt: null, lastSeen: "", history: [], helper: false, colour: "blue" }],
      ["local_beta-22", { id: "local_beta-22", name: "BETA", code: "BETA", emoji: "🅱️", lane: "beta", state: "work", sentAt: null, lastSeen: "", history: [], helper: false }],
    ]);
    const evs = L.readEvents({ events: [...r.events, { at: iso(4), chat: "local_beta-22", kind: "edit", file: "tests/b.mjs", folder: "work-beta", add: "check()", lines: 1, gone: 0 }] });
    const cs = L.cursorsOf(evs, chats);
    check("one cursor per chat", cs.length === 2, JSON.stringify(cs.map((c) => c.chat)));
    const a = cs.find((c) => c.chat === "local_alpha-1");
    check("a command after an edit keeps the cursor on the file and says what it is doing", a?.file === "src/features/agents/x.tsx" && a?.doing === "Run the type check");
    check("its badge and its own colour", a?.emoji === "🅰️" && a?.code === "ALPHA" && a?.colour === "#4da3ff");
    check("a chat with no colour gets a steady one", cs.find((c) => c.chat === "local_beta-22")?.colour === L.colourFor("local_beta-22"));
    check("a coordinator panel file goes to the C-Panel, a board file to the board, a test to a card of its own",
      L.regionFor("src/features/agents/coordpanel/TopEdge.tsx")?.where === "[data-agents-left]" && L.regionFor("src/features/studio/board/DesktopCanvas.tsx")?.where === "[data-studio-pane]" && L.regionFor("tests/x.mjs") === null);
    const box = { x: 100, y: 50, w: 600, h: 400 };
    const s1 = L.spotIn(box, "src/a.ts", 0), s2 = L.spotIn(box, "src/a.ts", 0), s3 = L.spotIn(box, "src/a.ts", 1);
    check("the same file, the same spot; a second chat on it sits below", s1.x === s2.x && s1.y === s2.y && s3.y > s1.y && s1.x >= box.x && s1.x <= box.x + box.w);
    check("a chat with no row in the feed draws nothing", L.cursorsOf(evs, new Map()).length === 0);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

async function partTwo(url) {
  console.log("Part 2: the layer on a Builder");
  const { chromium } = await import("playwright-core");
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
    await page.goto(`${url}/builder?livework=demo-render`, { waitUntil: "domcontentloaded", timeout: 120_000 });
    await page.waitForSelector("[data-livework-cursor]", { timeout: 60_000 });
    const n = await page.locator("[data-livework-cursor]").count();
    check("three sample chats, three cursors", n === 3, `${n}`);
    await page.waitForFunction(() => document.querySelectorAll("[data-livework-typing='done']").length >= 3, null, { timeout: 15_000 }).catch(() => null);
    const typed = await page.locator("[data-livework-typing='done']").count();
    check("the change types in on each card", typed >= 3, `${typed}`);
    const layer = await page.locator("[data-livework]").evaluate((el) => getComputedStyle(el).pointerEvents);
    check("the layer lets presses through to the board", layer === "none", layer);
    await page.locator("[data-livework-cursor='local_demo-tests'] button").click({ force: true });
    const talking = await page.locator("[data-livework-cursor='local_demo-tests']").getAttribute("data-talking");
    check("a press marks that chat as the one the prompt line talks to", talking === "1");
  } finally { await browser.close(); }
}

await partOne();
if (process.argv[2]) await partTwo(process.argv[2].replace(/\/$/, ""));
const fail = results.filter((x) => !x).length;
console.log(`\n${results.length - fail} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
