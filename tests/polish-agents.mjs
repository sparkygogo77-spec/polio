/**
 * 🔎 AGENTCHECK (J, 22 Nov: "check every single lane and polish previous features if it can identify something
 * wrong with it"): what the check of the Agents panel found wrong, held right.
 *
 *  1. The chat slider never says how many chats are working when it cannot know. With no list of chats read yet
 *     (no Helper has answered in this browser) it said "5 more chats can start" and "0 of 5 working": a count it
 *     made up. It now says only the limit, "up to 5 chats at once", until a list arrives.
 *  2. "Set up the helper" says what the installer needs on the PC first (Node 24 or newer, and Git). Only the note
 *     inside the zip said so; the panel sent J to a setup that stops with "Node is not installed".
 *
 *  3. Chrome's block is told one way. With Chrome refusing (and the Helper running) the strip said "Site settings,
 *     Loopback network, Allow" while the empty chat list under it said "Local network access, Allow": two names for
 *     one setting. Both now name the setting this Chrome has. And the slider no longer says "Start the Polio Helper
 *     to change this" when the Helper may well be running: it says Chrome has to let the Builder reach the PC.
 *
 *  4. The rings show one coordinator at a time (J, 22 Nov, by picture: "i should only see associated coordinator orbs
 *     when im on the specfic coordinator"). With C22's panel open the ring board drew C21's cluster too. Now only the
 *     open coordinator's sun and chats are drawn; a small button by Tune ("All 2") shows every coordinator's again,
 *     and the same button ("Only this") goes back.
 *
 * Part 1 needs no browser. Part 2 (skipped without a URL) opens the Builder with no Helper answering.
 *
 *   node tests/polish-agents.mjs                                   # part 1 only
 *   node --import file:///C:/Users/that_/Downloads/Pleo-laptop/Pleo/shared/pw-args.mjs tests/polish-agents.mjs http://localhost:3144
 * Covers: src/features/agents/limits/room.ts, src/features/agents/limits/ChatRoom.tsx, src/features/agents/AgentsLeft.tsx, src/features/agents/panel/connect.ts
 */
const results = [];
const check = (name, ok, detail = "") => { results.push(!!ok); console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

async function partOne() {
  console.log("Part 1: the slider's words when the chats are not known");
  const R = await import("../src/features/agents/limits/room.ts");
  const chat = (id, state) => ({ id, name: id, state });
  const feed = { coordinators: [{ id: "c", name: "C", retired: false, chats: [chat("a", "work"), chat("b", "work"), chat("c", "done")] }] };
  check("no list of chats: how many work is not known (null, not 0)", R.workingNow(null) === null, String(R.workingNow(null)));
  check("a list with two working: 2", R.workingNow(feed) === 2, String(R.workingNow(feed)));
  check("a list with none working: 0, a real count", R.workingNow({ coordinators: [{ id: "c", name: "C", retired: false, chats: [chat("a", "done")] }] }) === 0);
  check("not known: the big line says only the limit", R.roomWords(null, 5) === "up to 5 chats at once", R.roomWords(null, 5));
  check("not known, a limit of 1: no plural", R.roomWords(null, 1) === "up to 1 chat at once", R.roomWords(null, 1));
  check("not known: the small line says nothing", R.workingWords(null, 5) === "", R.workingWords(null, 5));
  const { createJiti } = await import("jiti");
  const C = await createJiti(import.meta.url, { alias: { "@": new URL("../src", import.meta.url).pathname.replace(/^[/]([A-Za-z]:)/, "$1") } }).import(new URL("../src/features/agents/panel/connect.ts", import.meta.url).pathname.replace(/^[/]([A-Za-z]:)/, "$1"));
  const blocked = (name) => C.emptyWords({ asked: true, helperState: "off", access: "denied", reached: false, name });
  check("Chrome's block, new setting name: the empty list says Loopback network, as the strip does", blocked("loopback-network") === C.blockedWords("loopback-network") && blocked("loopback-network").includes("Loopback network"), blocked("loopback-network"));
  check("Chrome's block, old setting name: the old words", blocked("local-network-access") === C.BLOCKED_WORDS);
  check("the slider's line for Chrome's block does not blame the Helper", typeof R.CHROME_WORDS === "string" && /Chrome/.test(R.CHROME_WORDS) && !/Start the Polio Helper/.test(R.CHROME_WORDS), String(R.CHROME_WORDS));
  const L = await createJiti(import.meta.url, { alias: { "@": new URL("../src", import.meta.url).pathname.replace(/^[/]([A-Za-z]:)/, "$1") } }).import(new URL("../src/features/agents/lanes.ts", import.meta.url).pathname.replace(/^[/]([A-Za-z]:)/, "$1"));
  const two = { coordinators: [{ id: "a", name: "C21", retired: false, chats: [chat("a1", "work")] }, { id: "b", name: "C22", retired: false, chats: [chat("b1", "work")] }, { id: "old", name: "C9", retired: true, chats: [chat("o1", "done")] }] };
  const ids = (f) => f.coordinators.map((c) => c.id).join(",");
  check("rings: with C22 open, C21's rings are not drawn (the retired ones by the sun stay)", typeof L.onlyCoordinator === "function" && ids(L.onlyCoordinator(two, "b")) === "b,old", typeof L.onlyCoordinator === "function" ? ids(L.onlyCoordinator(two, "b")) : "no onlyCoordinator");
  check("rings: no coordinator named, the first live one", typeof L.onlyCoordinator === "function" && ids(L.onlyCoordinator(two, "")) === "a,old");
  check("rings: one live coordinator, nothing changes", typeof L.onlyCoordinator === "function" && L.onlyCoordinator({ coordinators: two.coordinators.slice(1) }, "zzz").coordinators.length === 2);
  check("known: the words are as they were", R.roomWords(3, 5) === "2 more chats can start" && R.workingWords(3, 5) === "3 of 5 working" && R.roomWords(5, 5) === "all 5 working: drag up for more room");
}

/** The panel with Chrome refusing the Builder the PC (its permission answers "denied"), whatever the Helper does. */
async function partThree(BASE) {
  console.log("Part 3: the Agents panel with Chrome blocking the Builder");
  const { chromium } = await import("playwright-core");
  const { openBoard } = await import("./lib/board.mjs");
  const browser = await chromium.launch({ args: ["--no-sandbox"] });
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    await ctx.route("http://127.0.0.1:47821/**", (r) => r.abort("accessdenied"));
    await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: null }) }));
    await ctx.addInitScript(() => {
      const real = navigator.permissions.query.bind(navigator.permissions);
      navigator.permissions.query = (d) => (d?.name === "loopback-network" ? Promise.resolve({ state: "denied", addEventListener() {}, removeEventListener() {} }) : real(d));
    });
    const page = await ctx.newPage();
    page.setDefaultTimeout(60_000);
    await openBoard(page, BASE, "solface");
    await page.locator("[data-agents-key]").first().click();
    await page.locator("[data-agents-setup][data-agents-reach='blocked']").waitFor({ timeout: 30_000 }).catch(() => {});
    const strip = (await page.locator("[data-agents-blocked]").textContent().catch(() => "")) ?? "";
    await page.locator("[data-manager-empty='answered']").waitFor({ timeout: 30_000 }).catch(() => {});
    const list = (await page.locator("[data-manager-empty]").textContent().catch(() => "")) ?? "";
    check("the strip names the setting: Loopback network", strip.includes("Loopback network, Allow"), strip);
    check("the empty chat list names the same setting, not another", list.includes("Loopback network") && !list.includes("Local network access"), list);
    await page.waitForFunction(() => document.querySelector("[data-chat-room]")?.getAttribute("data-chat-room-can") === "no-reach", null, { timeout: 20_000 }).catch(() => {});
    const why = ((await page.locator("[data-chat-room-count]").getAttribute("aria-label")) ?? ""); /* 🧹 ROOM STRIP (J, 24 Nov: "Remove that strip"): the words under the counter are gone; the counter's own label says them. */
    check("the slider says Chrome has to let the Builder reach the PC, not Start the Polio Helper", /Chrome/.test(why) && !/Start the Polio Helper/.test(why), why);
    check("and stays read-only", (await page.locator("[data-chat-room-count]").getAttribute("aria-disabled")) === "true");
  } finally { await browser.close(); }
}

/** Two live coordinators, each with a chat of its own; the panel opens on one of them. */
async function partFour(BASE) {
  console.log("Part 4: the rings show the open coordinator only");
  const { chromium } = await import("playwright-core");
  const { openBoard } = await import("./lib/board.mjs");
  const origin = new URL(BASE).origin;
  const row = (id, code, extra) => ({ id, code, name: code, emoji: "🧪", title: code, lane: code.toLowerCase(), state: "working", started: "2026-11-22T09:00:00Z", lastSeen: "2026-11-22T10:00:00Z", note: "", ...extra });
  const feed = { updated: "2026-11-22T10:00:00Z", decisions: [], coordinators: [{ id: "seat", name: "Coordinator 4", chats: [
    row("local_c21", "C21", { kind: "coordinator", name: "Coordinator 21" }), row("local_c22", "C22", { kind: "coordinator", name: "Coordinator 22" }),
    row("local_one", "APPLE", { kind: "lane", runBy: "local_c21" }), row("local_two", "PEAR", { kind: "lane", runBy: "local_c22" }) ] }] };
  const browser = await chromium.launch({ args: ["--no-sandbox"] });
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    await ctx.route("http://127.0.0.1:47821/**", (r) => {
      const u = new URL(r.request().url());
      const json = (body) => r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": origin }, body: JSON.stringify(body) });
      if (u.pathname === "/health") return json({ helper: true, paired: true });
      if (u.pathname === "/lanes") return json({ feed, beats: [], now: Date.now() });
      if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
      if (u.pathname === "/limits") return json({ ok: true, chatSlots: 5, min: 1, max: 12 });
      return r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><body>dock" });
    });
    await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed, beats: [], now: Date.now() }) }));
    await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); } catch {} });
    const page = await ctx.newPage();
    page.setDefaultTimeout(60_000);
    await openBoard(page, BASE, "solface");
    await page.locator("[data-agents-key]").first().click();
    await page.locator("[data-agents-left] [data-manager-column]").first().waitFor({ timeout: 60_000 });
    await page.waitForTimeout(2500);
    const top = page.locator("[data-agents-left] [data-ring-top]");
    const names = async () => (await top.locator("[data-orrery-ring-name]").allTextContents()).map((t) => t.trim()).filter(Boolean).sort().join(",");
    const open = await page.locator("[data-agents-left]").getAttribute("data-coord");
    const mine = open === "local_c21" ? "APPLE" : "PEAR", other = mine === "APPLE" ? "PEAR" : "APPLE";
    const first = await names();
    check("only the open coordinator's sun is drawn", (await top.locator("[data-orrery-sun]").count()) === 1, String(await top.locator("[data-orrery-sun]").count()));
    check("with its own chat's ring, and not the other coordinator's", first.includes(mine) && !first.includes(other), `open ${open}: ${first}`);
    const all = top.locator("[data-orrery-all]");
    check("a button by Tune offers every coordinator: \"All 2\"", (await all.count()) === 1 && ((await all.textContent()) ?? "").trim() === "All 2", (await all.textContent().catch(() => "")) ?? "");
    await all.click().catch(() => {});
    await page.waitForTimeout(800);
    const both = await names();
    check("pressed, both coordinators' rings show", (await top.locator("[data-orrery-sun]").count()) === 2 && both.includes("APPLE") && both.includes("PEAR"), both);
    check("and the button reads \"Only this\"", ((await all.textContent().catch(() => "")) ?? "").trim() === "Only this");
    await all.click().catch(() => {});
    await page.waitForTimeout(800);
    check("pressed again, back to the open coordinator only", (await top.locator("[data-orrery-sun]").count()) === 1 && !(await names()).includes(other));
  } finally { await browser.close(); }
}

async function partTwo(BASE) {
  console.log("Part 2: the Agents panel with no Helper answering");
  const { chromium } = await import("playwright-core");
  const { openBoard } = await import("./lib/board.mjs");
  const browser = await chromium.launch({ args: ["--no-sandbox"] });
  const errors = [];
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    await ctx.route("http://127.0.0.1:47821/**", (r) => r.abort("connectionrefused"));
    await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: null }) }));
    /* Chrome allows the Builder the PC, so a failed read means the Helper itself is off. */
    await ctx.addInitScript(() => {
      const real = navigator.permissions.query.bind(navigator.permissions);
      navigator.permissions.query = (d) => (d?.name === "loopback-network" ? Promise.resolve({ state: "granted", addEventListener() {}, removeEventListener() {} }) : real(d));
    });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(60_000);
    await openBoard(page, BASE, "solface");
    await page.locator("[data-agents-key]").first().click();
    const room = page.locator("[data-chat-room]");
    await room.waitFor({ timeout: 30_000 });
    await page.waitForFunction(() => document.querySelector("[data-chat-room]")?.getAttribute("data-chat-room-can") === "no-helper", null, { timeout: 30_000 }).catch(() => {});
    /* 🧹 ROOM STRIP (J, 24 Nov: "Remove that strip"): the words under the counter are gone; the counter's own label says them. */
    const said = ((await room.locator("[data-chat-room-count]").getAttribute("aria-label")) ?? ""), words = said.split(". ").find((w) => /chats at once|can start/.test(w)) ?? said, working = said.split(". ").find((w) => /working/.test(w)) ?? "";
    check("the slider says only the limit: \"up to 5 chats at once\"", words === "up to 5 chats at once", words);
    check("and no made-up count of chats working", !/working/.test(working) && !/\d/.test(working), JSON.stringify(working));
    check("it still says to start the Helper to change it", ((await room.locator("[data-chat-room-count]").getAttribute("aria-label")) ?? "").includes("Start the Polio Helper to change this"));
    await page.locator("[data-agents-setup-steps] summary").click();
    const steps = await page.locator("[data-agents-setup-steps] ol").innerText();
    check("Set up the helper says the installer needs Node 24 or newer", /Node 24 or newer/.test(steps), steps.slice(0, 160));
    check("and Git", /\bGit\b/.test(steps));
    check("the download is still one press", (await page.locator("[data-agents-installer]").getAttribute("href")) === "/api/helper/installer");
    check("no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
  } finally { await browser.close(); }
}

await partOne();
const url = process.argv[2];
if (url) await partThree(url.replace(/[/]$/, ""));
if (url) await partFour(url.replace(/[/]$/, ""));
if (url) await partTwo(url.replace(/\/$/, ""));
const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
