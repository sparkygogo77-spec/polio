/**
 * 🛰 WORKPEEK (J, 13 Dec 2026: "i should able to see the workflow agents, make the task list a peak into the status line …
 * the tasks should be a icon so i can always bring that list back up"; "I like watching the backgrounds task implement it").
 *
 *   node --experimental-strip-types tests/workpeek.mjs                                  part A: the Helper's read, real files
 *   node --experimental-strip-types tests/workpeek.mjs http://localhost:3822 [shots]    and part B: the panel
 *
 * Part B serves what the real read makes of a workflow that moves on while the page watches.
 * Covers: helper/server/peek.ts, src/features/agents/coordpanel/peek/*, src/features/agents/replies/HeadTasks.tsx
 */
import { appendFileSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readPeek, readPeekAgent } from "../helper/server/peek.ts";
import { keepOpen, runningIn, stepNow } from "../src/features/agents/coordpanel/peek/peek.ts";
import { CHIP_PICK } from "../src/features/agents/panel/chips/look.ts";
import { FEED, checker, openPanel } from "./lib/bezel-panel.mjs";

const { check, done } = checker();
const coord = FEED.coordinators[0].chats[0], pane = FEED.coordinators[0].chats[2];
const now = Date.now(), iso = (ms) => new Date(ms).toISOString(), J = (...r) => r.map((x) => JSON.stringify(x)).join("\n") + "\n";

/* A disk as Claude Code leaves it: a session, its transcript, a workflow of two phases, three agents in the first. */
const root = mkdtempSync(join(tmpdir(), "workpeek-")), pleo = join(root, "pleo"), projects = join(root, "projects"), dirs = { pleo, projects };
const home = join(projects, "folder", "sess-0001"), wf = join(home, "subagents", "workflows", "wf_abc123-9"), scripts = join(home, "workflows", "scripts");
for (const d of [join(pleo, "agents", "hooks", "sessions"), join(pleo, "agents", "running"), wf, scripts]) mkdirSync(d, { recursive: true });
writeFileSync(join(pleo, "agents", "hooks", "sessions", "sess-0001.json"), JSON.stringify({ session_id: "sess-0001", hostId: coord.id, lastSeen: iso(now) }));
writeFileSync(join(scripts, "truth-check-wf_abc123-9.js"), "export const meta = {\n  name: 'truth-check',\n  description: 'Check every note, then try to refute it',\n  phases: [{ title: 'Check' }, { title: 'Refute' }],\n}\nthrow new Error('never run')\n");
const journal = join(wf, "journal.jsonl"), transcript = `${home}.jsonl`, agentFile = (id) => join(wf, `agent-${id}.jsonl`);
const starts = (id, label, phase) => ({ type: "started", key: id, agentId: id, label, phase });
const says = (content, stop = "tool_use") => ({ type: "assistant", timestamp: iso(now), message: { stop_reason: stop, content } });
writeFileSync(journal, J({ type: "launched" }, starts("aaaaaa1", "check:caps-hooks", "Check"), starts("aaaaaa2", "check:cpu-helper", "Check"), starts("aaaaaa3", "notes:first half", "Check")));
for (const [id, what] of [["aaaaaa1", "Read the hooks"], ["aaaaaa2", "Measure the Helper"], ["aaaaaa3", "Open the notes"]]) writeFileSync(agentFile(id), J(says([{ type: "text", text: `I will start: ${what}. See C:\\Users\\x\\secret.txt` }]), says([{ type: "tool_use", id: "t", name: "Bash", input: { command: "cat /etc/hidden/place", description: what } }])));
const call = (id, name, input) => ({ type: "assistant", timestamp: iso(now - 190_000), message: { content: [{ type: "tool_use", id, name, input }] } });
const back = (id, r, at = now - 190_000) => ({ type: "user", timestamp: iso(at), toolUseResult: r, message: { content: [{ type: "tool_result", tool_use_id: id, content: "x" }] } });
const ends = (id, status) => ({ type: "user", timestamp: iso(Date.now()), message: { role: "user", content: `<task-notification>\n<task-id>${id}</task-id>\n<status>${status}</status>\n</task-notification>` } });
writeFileSync(transcript, J(call("w", "Workflow", {}), back("w", { status: "async_launched", taskId: "wtask1", runId: "wf_abc123-9" }),
  call("c1", "Bash", { command: "node tests/long.mjs --key=abc", description: "Run the long test", run_in_background: true }), back("c1", { backgroundTaskId: "bcmd1" }),
  call("c2", "Bash", { command: "cd /x/y/z; node tools/scan.mjs --token hush" }), back("c2", { backgroundTaskId: "bcmd2" }),
  call("c3", "Bash", { command: "ls", description: "Not in the background" }), back("c3", { stdout: "" })));

/* ------------------------------------------------------------ part A */
const first = readPeek(dirs, coord.id);
{
  const r = first.runs[0], a = r?.phases[0]?.agents ?? [];
  check("A1. the workflow's name, line and time, from files only", r?.name === "truth-check" && r.line === "Check every note, then try to refute it" && r.state === "running" && Math.abs(now - 190_000 - r.started) < 1000, JSON.stringify(first).slice(0, 500));
  check("A1. its phase with every agent and what it does now; what is next", r.phases.length === 1 && a.map((x) => x.label).join() === "caps-hooks,cpu-helper,notes:first half" && a.every((x) => x.state === "running") && a[0].doing === "Bash: Read the hooks" && r.next.join() === "Refute", JSON.stringify(r));
  check("A2. commands left running, by the chat's words or the program's name; none that ended at once", first.commands.map((c) => `${c.words}/${c.state}`).sort().join() === "Run the long test/running,scan.mjs/running", JSON.stringify(first.commands));
  check("A2. five things run", runningIn(first) === 5);
  const w = readPeekAgent(dirs, coord.id, "aaaaaa1"), all = JSON.stringify([first, w]);
  check("A3. an agent's last words; no path, command line or key in anything sent", /^I will start: Read the hooks/.test(w.words) && !w.result && !/secret|hidden|hush|Users|--key/.test(all), all);
  check("A3. an id that is a path, or another chat's, gets nothing", !readPeekAgent(dirs, coord.id, "../../x").ok && !readPeekAgent(dirs, pane.id, "aaaaaa1").ok && !readPeek(dirs, "../x").ok && readPeek(dirs, pane.id).runs.length === 0);
  check("A4. work quiet for hours is not called running", readPeek(dirs, coord.id, now + 45 * 60_000).runs[0]?.state === "stopped");
}
const moveOn = () => {
  appendFileSync(journal, J({ type: "result", agentId: "aaaaaa1", result: { items: [{ id: "4a", status: "holds" }] } }));
  appendFileSync(agentFile("aaaaaa2"), J(says([{ type: "tool_use", id: "u", name: "Read", input: { file_path: "C:\\a\\guard.ts" } }])));
  appendFileSync(transcript, J(ends("bcmd1", "completed")));
};
const finish = () => {
  appendFileSync(journal, J({ type: "result", agentId: "aaaaaa2", result: "fine" }, { type: "result", agentId: "aaaaaa3", result: "fine" }, starts("bbbbbb1", "refute:1", "Refute"), { type: "result", agentId: "bbbbbb1", result: "nothing refuted" }));
  writeFileSync(agentFile("bbbbbb1"), J(says([{ type: "text", text: "Done." }], "end_turn")));
  writeFileSync(join(home, "workflows", "wf_abc123-9.json"), JSON.stringify({ status: "completed", timestamp: iso(Date.now()), startTime: now - 190_000 }));
};
check("A5. the one line: the step it is on, else the next, else all done", stepNow([{ content: "a", status: "completed" }, { content: "b", status: "in_progress" }]).words === "b" && stepNow([{ content: "a", status: "pending" }]).words === "a" && stepNow([{ content: "a", status: "completed" }]).words === "All 1 done" && stepNow([]) === null);
check("A5. what is open is kept, the oldest let go", Object.keys(keepOpen({ a: true, b: true }, "c", false, 2)).join() === "b,c");
check("A6. chips wear H", CHIP_PICK === "h");

/* ------------------------------------------------------------ part B */
const base = process.argv[2];
if (base) {
  const plan = { at: now, done: false, items: ["Load the kit", "Read every note", "Check all 14 items on disk and git", "Start the lanes", "Report", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve"].map((content, i) => ({ content, status: i < 2 ? "completed" : i === 2 ? "in_progress" : "pending" })) };
  const live = { said: "", saidAt: 0, doing: "SendMessage", doingAt: Date.now(), turnAt: now - 60_000, busy: true };
  const T = { ok: true, now, chats: [coord, pane].map((c) => ({ id: c.id, total: 1, out: 1, at: now, turns: [], steps: [], plan, live })) };
  const { browser, page, errors, shoot } = await openPanel(base, process.argv[3] ?? null, { kept: false, answers: { "/lanes/tokens": T } });
  const ctx = page.context(), P = "[data-agents-left] ", H = `${P}[data-manager-head] `, asks = [];
  try {
    await ctx.route("**/api/lanes/tokens", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(T) }));
    await ctx.route("http://127.0.0.1:47821/lanes/peek**", (r) => {
      const q = new URL(r.request().url()).searchParams; asks.push(q.get("chat"));
      const body = q.get("agent") ? readPeekAgent(dirs, q.get("chat"), q.get("agent")) : readPeek(dirs, q.get("chat"));
      return r.fulfill({ status: body.ok ? 200 : 404, contentType: "application/json", headers: { "access-control-allow-origin": new URL(base).origin }, body: JSON.stringify(body) });
    });
    await page.waitForFunction(() => window.__tokengraph, null, { timeout: 60_000 });
    await page.evaluate((t) => window.__tokengraph.seed(t), T);
    const run = page.locator(H + "[data-peek-run]");
    await run.waitFor({ timeout: 60_000 });
    const text = (sel) => page.locator(H + sel).first().innerText();
    check("B1. the workflow stands in the coordinator's head: name, line, agents running, 0/3, next", /truth-check/.test(await run.innerText()) && /3 agents running/.test(await text("[data-peek-total]")) && (await text("[data-peek-count]")) === "0/3" && /Refute/.test(await text("[data-peek-next]")), await run.innerText());
    check("B1. every agent says what it does; commands below", /Read the hooks/.test(await text("[data-peek-agent=aaaaaa1]")) && (await page.locator(H + "[data-peek-command]").count()) === 2);
    const line = page.locator(H + "[data-head-step]");
    check("B2. the task list is one line, the step it is on", /^Check all 14 items/.test(await line.innerText()) && (await line.boundingBox()).height < 26 && (await page.locator(H + "[data-head-tasks]").count()) === 0);
    await shoot("1-running");
    moveOn();
    await page.waitForFunction((s) => document.querySelector(s)?.textContent === "1/3", H + "[data-peek-count]", { timeout: 15_000 });
    check("B3. the agents tick as the files grow", (await page.locator(H + "[data-peek-agent=aaaaaa1]").getAttribute("data-state")) === "done" && /Reading guard\.ts/.test(await text("[data-peek-agent=aaaaaa2]")));
    await page.locator(H + "[data-peek-agent=aaaaaa1]").click();
    await page.locator(H + "[data-peek-words=result]").waitFor({ timeout: 10_000 });
    check("B4. a press on an agent shows its result and its last words", /4a[\s\S]*holds/.test(await text("[data-peek-words=result]")) && /I will start/.test(await text("[data-peek-words=words]")));
    await shoot("2-agent");
    await line.click();
    const list = page.locator(H + "[data-head-tasks]"), size = await list.evaluate((e) => [e.clientHeight, e.scrollHeight]);
    check("B5. a press opens the list in its own small box that scrolls", size[0] <= 190 && size[1] > size[0], size.join());
    const key = page.locator(H + "[data-head-tasks-key]");
    await key.click(); const shut = (await list.count()) === 0 && await key.isVisible();
    await key.click(); check("B5. its icon stays, and always brings the list back", shut && await list.isVisible() && (await key.getAttribute("data-head-tasks-key")) === "2/12");
    const boxes = await page.evaluate((h) => ["[data-head-tasks]", "[data-work-box]"].map((s) => document.querySelector(h + s).getBoundingClientRect().toJSON()).concat(document.querySelector(h.trim()).getBoundingClientRect().toJSON()), H);
    check("B6. neither box covers the other or leaves the head", boxes[1].top >= boxes[0].bottom && boxes[1].bottom <= boxes[2].bottom + 1 && boxes[1].right <= boxes[2].right + 1, JSON.stringify(boxes));
    await shoot("3-list");
    const work = page.locator(H + "[data-head-work-key]");
    await work.click(); await page.waitForTimeout(300); const had = asks.length; await page.waitForTimeout(6000);
    check("B7. shut, the Helper is not asked at all", asks.length === had && (await page.locator("[data-work-box]").count()) === 0, `${had} then ${asks.length}`);
    finish(); await work.click(); await run.waitFor();
    check("B7. its icon brings it back; a workflow that is over is one line with its result inside", /4 agents · done/.test(await text("[data-peek-total]")) && (await page.locator(H + "[data-peek-agent]").count()) === 0);
    /* Every other chat: its open pane has the same two icons. */
    const peek = page.locator(`${P}[data-pane-peek="${pane.id}"]`);
    if (!(await peek.count())) await page.locator(`${P}[data-manager-pane-head]`).filter({ hasText: pane.code }).first().click();
    await peek.waitFor({ timeout: 10_000 });
    await peek.locator("[data-head-work-key]").click();
    await peek.locator("[data-work-empty=quiet]").waitFor({ timeout: 10_000 });
    check("B8. another chat's pane has its own line and its own background work", /^Check all 14/.test(await peek.locator("[data-head-step]").innerText()) && asks.includes(pane.id) && await run.isVisible());
    await shoot("4-pane");
    check("no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
  } catch (e) { check("ran to the end", false, String(e).slice(0, 500)); await shoot("fail"); } finally { await browser.close(); }
}
done();
