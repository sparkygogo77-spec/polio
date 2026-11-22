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
 * Part 1 needs no browser. Part 2 (skipped without a URL) opens the Builder with no Helper answering.
 *
 *   node tests/polish-agents.mjs                                   # part 1 only
 *   node --import file:///C:/Users/that_/Downloads/Pleo-laptop/Pleo/shared/pw-args.mjs tests/polish-agents.mjs http://localhost:3144
 * Covers: src/features/agents/limits/room.ts, src/features/agents/limits/ChatRoom.tsx, src/features/agents/AgentsLeft.tsx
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
  check("known: the words are as they were", R.roomWords(3, 5) === "2 more chats can start" && R.workingWords(3, 5) === "3 of 5 working" && R.roomWords(5, 5) === "all 5 working: drag up for more room");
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
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(60_000);
    await openBoard(page, BASE, "solface");
    await page.locator("[data-agents-key]").first().click();
    const room = page.locator("[data-chat-room]");
    await room.waitFor({ timeout: 30_000 });
    await page.waitForFunction(() => document.querySelector("[data-chat-room]")?.getAttribute("data-chat-room-can") === "no-helper", null, { timeout: 30_000 }).catch(() => {});
    const words = await room.locator("[data-chat-room-words]").textContent();
    const working = (await room.locator("[data-chat-room-working]").textContent()) ?? "";
    check("the slider says only the limit: \"up to 5 chats at once\"", words === "up to 5 chats at once", words);
    check("and no made-up count of chats working", !/working/.test(working) && !/\d/.test(working), JSON.stringify(working));
    check("it still says to start the Helper to change it", (await room.locator("[data-chat-room-why]").textContent().catch(() => "")) === "Start the Polio Helper to change this");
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
if (url) await partTwo(url.replace(/\/$/, ""));
const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
