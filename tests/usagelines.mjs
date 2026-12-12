/**
 * 📊 USAGELINES (J, 12 Dec 2026: "for any point in the graph i should be able to see a chats total turn count and avg tokens
 * per turn … lengths of the line being alternatively colored by the color of the font and match the status lines … right
 * click for each status … changed files as a summary … in order"; "stop all idle stopped all my running chats and failed
 * their background commands"; "is it accurate?").
 * Part 1, no browser: statuses, lengths, the summary, files in the feed, who "Stop all idle" may stop, the PC counts.
 * Part 2 (with a URL): the coloured line, the card, the right-click, the bars and the summary on the Usage page.
 *
 *   PW_DEV=3774 node --import ../shared/pw-args.mjs tests/usagelines.mjs http://localhost:3774
 * Covers: src/features/usage/live/, src/features/agents/running/running.ts, helper/feeds/tokens.ts, helper/server/chatsNow.ts, helper/pcguard/guard.ts, helper/server/lanes.ts
 */
import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { registerHooks } from "node:module";
registerHooks({ resolve(s, c, next) { try { return next(s, c); } catch (e) { if (/^\.\.?\//.test(s)) return next(`${s}.ts`, c); throw e; } } });
const S = await import("../src/features/usage/live/lineStatus.ts");
const M = await import("../src/features/usage/live/liveMath.ts");
const F = await import("../helper/feeds/tokens.ts");
const C = await import("../helper/server/chatsNow.ts");
const G = await import("../helper/pcguard/guard.ts");
const L = await import("../helper/server/lanes.ts");
const R = await import("../src/features/agents/running/running.ts");
const { FEED_KINDS } = await import("../src/features/agents/panel/oneFeed.ts");

let bad = 0;
const check = (name, ok, detail = "") => { if (!ok) bad++; console.log(`${ok ? "  ok  " : " FAIL "} ${name}${!ok && detail ? ` — ${detail}` : ""}`); };
const MIN = 60_000, now = Date.now();

/* ── statuses ── */
const st = (what, kind = "tool") => S.statusOf({ kind, what });
const want = { "Edit: foo.ts": "edit", "Write: plan.md": "doc", "Read: a.ts + 2 more": "read", "Bash: Run the new test": "test", "Bash: Build the site": "build", "Bash: Push the branch": "merge", "WebSearch: wolves": "research", "Bash: Render the wolf in Blender": "model", "Bash: Rename the old files": "tidy", "Agent: look": "helper", "said: Done.": "message", "Bash: Start the dev server": "run" };
const wrong = Object.entries(want).filter(([w, k]) => st(w) !== k).map(([w]) => `${w} → ${st(w)}`);
check("each step has the status it was spent on", !wrong.length && st("", "think") === "plan" && st("", "reply") === "message", wrong.join(" | "));
check("a status the panes have has their ink; modelling is light orange", ["read", "run", "test", "build", "merge", "message", "plan", "edit"].every((k) => S.STATUS[k].ink === FEED_KINDS[k].ink) && S.STATUS.model.ink === "#ffc08a" && new Set(S.STATUS_ORDER.map((k) => S.STATUS[k].ink)).size === S.STATUS_ORDER.length);

/* ── the line's lengths, turns ── */
const step = (i, what, turn = 1, tokens = 100_000, files) => ({ at: now - 20 * MIN + i * MIN, tokens, out: 1, kind: what ? "tool" : "think", what, turn, ...(files ? { files } : {}) });
const steps = [step(0, "Read: a"), step(1, "Read: b"), step(2, "Edit: x.ts", 1, 50_000, [{ f: "x.ts", add: 7, gone: 1 }]), step(3, "Bash: Run the test", 1, 900_000), step(4, "Edit: x.ts", 3, 100_000, [{ f: "x.ts", add: 2, gone: 0 }, { f: "y.md", add: 4, gone: 0 }]), step(5, "", 3)];
const chat = { id: "local_a", label: "ALPHA", emoji: "🧪", colour: "#ff6bd6", kind: "lane", runBy: null, steps, turns: [{ n: 1, at: now - 20 * MIN, by: "J" }, { n: 3, at: now - 16 * MIN, by: "J" }] };
const line = M.linesOf([chat], M.clockOf([chat], now), now)[0];
check("the line is lengths of one status each, end to end", line.lengths.map((s) => s.status).join() === "read,edit,test,edit,plan" && line.lengths.every((s, i, a) => !i || s.from === a[i - 1].to));
const tf = S.turnFacts(chat);
check("turns and the average a turn; a turn with no step is not counted", tf.turns === 2 && tf.avg === 675_000 && tf.nth(3) === 2, JSON.stringify(tf));

/* ── the summary ── */
const sum = S.summaryOf(steps);
check("the summary is in order, with the files and their lines, the steep stretch pointed out", sum.map((s) => s.status).join() === "read,edit,test,edit,plan" && sum[1].files[0].add === 7 && sum[2].steep >= S.STEEP && sum.filter((s) => s.steep >= S.STEEP).length === 1);
const many = Array.from({ length: 300 }, (_, i) => step(i / 20, ["Read: a", "Edit: f.ts", "Bash: go"][i % 3], 1, 1000 + i, i % 3 === 1 ? [{ f: `f${i % 9}.ts`, add: 1, gone: 0 }] : undefined));
const small = S.summaryOf(many, 24);
check("300 steps become at most 24 rows and no token, step or changed file is lost", small.length <= 24 && small.reduce((a, s) => a + s.tokens, 0) === many.reduce((a, s) => a + s.tokens, 0) && small.reduce((a, s) => a + s.steps, 0) === 300 && small.flatMap((s) => s.files).reduce((a, f) => a + f.add, 0) === 100, String(small.length));

/* ── files in the feed ── */
const file = F.fileOf("Edit", { file_path: "C:\\Users\\J\\src\\foo.ts", old_string: "a\nb\nc", new_string: "a\nB\nB2\nc" });
check("an edit's file is its short name, and only the lines that changed count", JSON.stringify(file) === '{"f":"foo.ts","add":2,"gone":1}' && F.fileOf("Bash", { file_path: "x" }) === null, JSON.stringify(file));
const fold = F.newFold();
const row = (id, c) => F.foldLine(fold, JSON.stringify({ type: "assistant", timestamp: new Date(now).toISOString(), message: { id, content: [c], usage: { input_tokens: 10, output_tokens: 5 } } }));
row("m1", { type: "tool_use", name: "Edit", input: { file_path: "/x/foo.ts", old_string: "a", new_string: "b" } });
row("m1", { type: "tool_use", name: "Write", input: { file_path: "/x/new.md", content: "1\n2\n3\n" } });
row("m2", { type: "tool_use", name: "Edit", input: { file_path: "/x/foo.ts", old_string: "a", new_string: "b\nc" } });
check("the feed carries them, and joining steps keeps them", fold.steps[0].files.map((f) => `${f.f}+${f.add}-${f.gone}`).join() === "foo.ts+1-1,new.md+3-0" && F.thin(fold.steps, 1)[0].files.map((f) => `${f.f}+${f.add}`).join() === "foo.ts+3,new.md+3", JSON.stringify(fold.steps));

/* ── Stop all idle ── */
{
  const prog = (pid, status, idleMin, running = []) => ({ pid, chat: `local_${pid}`, name: `CHAT${pid}`, status, idleMin, mb: 200, running, startedAt: null, stopsAt: null });
  const job = (pid, kind, owner) => ({ pid, kind, port: null, mb: 50, parts: 1, owner, orphan: false, inUse: false, ageMin: 1, names: [] });
  const ses = [[1, "idle", 30], [2, "idle", 30], [3, "idle", 30], [4, "busy", 0], [5, "idle", 0], [6, "idle", 30], [7, "idle", 30]].map(([pid, status, m]) => ({ pid, chat: `local_${pid}`, name: `CHAT${pid}`, status, since: now - m * MIN, ...(pid === 6 ? { helpers: 1 } : {}) }));
  const base = { ok: true, now, updated: null, stale: false, watcher: "on", idleLimitMin: 5, idleWithWorkLimitMin: 5, servers: [], jobs: [job(21, "bash", 2)], chats: ses.map((s) => prog(s.pid, "idle", 30, s.pid === 1 ? ["node.exe", "powershell.exe"] : s.pid === 3 ? ["bash.exe"] : [])) };
  const list = C.freshen(base, { sessions: ses, alive: new Set(ses.map((s) => s.pid)), gone: new Set() }, now);
  check("an idle chat's own shell, job or helper is its background work; the console's reads are not", list.chats.map((c) => c.background.join("+")).join() === ",shell,shell,,,helper,", JSON.stringify(list.chats.map((c) => c.background)));
  const read = R.readRunning({ ...list, guard: undefined });
  const all = R.idleToStop(R.groupRunning(read).chats, () => null);
  check("the button counts and asks for only the two that are really done", all.pids.join() === "1,7", all.pids.join());
  const old = R.readRunning({ ...base, chats: base.chats });
  check("with an older Helper the Builder keeps them too", !R.idleToStop(R.groupRunning(old).chats, () => null).pids.some((p) => p === 2 || p === 3));
  check("a chat waiting on its work says so, in the Working part", R.stateNow(read.chats[1], null) === "waiting on its shell" && R.rankOf(read.chats[1], null) === 0 && R.keptWhy(read.chats[1], null) === null);
  const stopped = [], prg = { name: "claude.exe", path: "C:\\x\\claude-code\\claude.exe", cmd: "" };
  const deps = { look: async () => prg, lookMany: async (p) => new Map(p.map((x) => [x, prg])), stop: async (p) => { stopped.push(p); return true; }, working: async () => new Set([7]) };
  const r = await C.stopProgram(join(tmpdir(), "no-pleo", "handovers", "lanes.json"), { pids: [1, 2, 3, 4, 5, 6, 7] }, deps, list);
  check("the Helper stops only the done one, also when an old page asks for all (7 started a command just now)", stopped.join() === "1" && r.stopped === 1, JSON.stringify(r.results));
  stopped.length = 0;
  await C.stopProgram(join(tmpdir(), "no-pleo", "handovers", "lanes.json"), { pid: 2 }, deps, list);
  check("J's own Stop on one such row still works", stopped.join() === "2");
  check("a command of the chat's is told from the console's own", C.isChatCommand("bash.exe", "bash -c x") && C.isChatCommand("powershell.exe", "-EncodedCommand AA") && !C.isChatCommand("powershell.exe", "-File C:\\Users\\J\\.claude\\mods\\a\\pc.ps1") && !C.isChatCommand("node.exe", "running.mjs"));
  const dir = mkdtempSync(join(tmpdir(), "usagelines-")), sub = join(dir, "proj", "sess", "subagents");
  mkdirSync(sub, { recursive: true });
  for (const n of ["a1", "a2", "a3"]) writeFileSync(join(sub, `agent-${n}.jsonl`), "{}");
  writeFileSync(join(sub, "agent-a2.meta.json"), '{"finished":true}');
  utimesSync(join(sub, "agent-a3.jsonl"), new Date(now - 3_600_000), new Date(now - 3_600_000));
  check("a helper counts while it writes, not once finished or long still", G.helpersWorking("sess", dir) === 1, String(G.helpersWorking("sess", dir)));
  rmSync(dir, { recursive: true, force: true });
}
{
  const it = (pid, parentPid, kind) => ({ pid, parentPid, kind, memBytes: 10, cpu: 0, created: 1 });
  const k = L.costFor({ at: 1, memory: { totalBytes: 9 }, groups: [{ id: "s", kind: "session", title: "A", items: [it(1, 0, "browser"), it(2, 1, "browser"), it(3, 1, "browser"), it(4, 0, "node"), it(5, 4, "shell"), it(6, 5, "node")] }] }).owners[0].kinds;
  check("one browser of three programs is one, its memory whole; a node under a shell is its own", k.find((x) => x.kind === "browser").count === 1 && k.find((x) => x.kind === "browser").memBytes === 30 && k.find((x) => x.kind === "node").count === 2, JSON.stringify(k));
}

const url = process.argv[2]?.replace(/\/$/, "");
if (url) {
  const { chromium } = await import("playwright-core");
  const { overlaps, panelBoxes } = await import("./lib/no-overlap.mjs");
  const browser = await chromium.launch({ args: ["--no-sandbox"] });
  try {
    const page = await (await browser.newContext({ viewport: { width: 1440, height: 1000 } })).newPage();
    page.setDefaultTimeout(60_000);
    const errors = []; page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`${url}/builder/usage`);
    const chart = page.locator("[data-graphs-page] [data-usage-live]");
    await chart.waitFor({ timeout: 180_000 });
    const shift = Date.now() - now;
    const B = { ...chat, id: "local_b", label: "BETA", emoji: "🐺", colour: "#6bd6ff", steps: [step(-60, "Read: q", 1, 3_000_000), step(-59, "Bash: Render the wolf in Blender", 1, 2_000_000)], turns: [{ n: 1, at: now - 80 * MIN, by: "J" }] };
    const at = (c) => ({ id: c.id, total: 0, out: 0, at: 0, turns: c.turns.map((t) => ({ tokens: 0, steps: 1, ...t, at: t.at + shift })), steps: c.steps.map((s) => ({ ...s, at: s.at + shift })) });
    await page.evaluate(({ r, us }) => { window.__usagelive.seed({ chats: us, week: null }); window.__tokengraph.seed(r); }, { r: { ok: true, now: Date.now(), chats: [B, chat].map(at) },
      us: [B, chat].map((c) => ({ id: c.id, kind: "lane", n: null, code: c.label, name: c.label, emoji: c.emoji, colour: c.colour, runBy: null, from: null, to: null, contextEnd: null, contextPeak: null, compactions: 0, tokens: 1, live: false, model: "claude-opus-5-5", effort: "medium", turnsJ: 1, wakes: 0, cost: 1 })) });
    await page.locator('[data-live-line="local_a"] [data-live-length]').first().waitFor({ state: "attached" });
    await page.waitForTimeout(1500);
    const inks = await page.locator('[data-live-line="local_a"] [data-live-length]').evaluateAll((els) => els.map((e) => `${e.dataset.liveLength}:${e.getAttribute("stroke")}`));
    check("the line is drawn in its statuses' colours", inks.includes(`test:${S.STATUS.test.ink}`) && inks.includes(`read:${S.STATUS.read.ink}`), inks.join());
    const box = await page.locator("[data-live-stage]").boundingBox();
    /* Find the line the way J does: move along it until the card opens. */
    const point = async (id) => { for (let x = box.width - 90; x > 10; x -= 12) for (let y = 10; y < box.height; y += 14) { await page.mouse.move(box.x + x, box.y + y); if (await page.locator(`[data-live-card-of="${id}"]`).count()) return { x: box.x + x, y: box.y + y }; } return null; };
    const p = await point("local_a"), card = p ? (await page.locator("[data-live-card]").innerText()).replace(/\s+/g, " ") : "";
    check("at a point of the line: the chat's turns and the average a turn", /2 turns · 675k a turn on average/.test(card), card);
    const status = p ? await page.locator("[data-live-card-status]").getAttribute("data-live-card-status") : "";
    if (p) await page.mouse.click(p.x, p.y, { button: "right" });
    check("right-click on the line opens that length's status", (await page.locator(`[data-ink-menu="${status}"]`).count()) === 1, status);
    await page.keyboard.press("Escape");
    await page.locator('[data-live-key="test"]').click({ button: "right" });
    await page.locator('[data-ink-menu="test"] [data-ink-pick="#ff5fa8"]').click();
    const after = await page.locator('[data-live-line="local_a"] [data-live-length="test"]').getAttribute("stroke");
    check("a new colour counts on the line at once and is the panes' own recolour, kept", after === "#ff5fa8" && (await page.evaluate(() => JSON.parse(localStorage.getItem("polio.partLook.v1"))["line:test"].color)) === "#ff5fa8", after);
    await page.locator("[data-ink-own]").click();
    await page.keyboard.press("Escape");
    if (process.env.SHOT) await chart.screenshot({ path: `${process.env.SHOT}-live.png` });
    const wide = overlaps(await panelBoxes(page, [["bar", "[data-usage-live-bar]"], ["stage", "[data-live-stage]"], ["keys", "[data-live-keys]"], ["card", "[data-live-card]"]]));
    check("no part covers another", wide.length === 0, JSON.stringify(wide));
    await page.locator('[data-usage-mode="all"]').click();
    const bars = await page.locator("[data-usage-bar]").evaluateAll((els) => els.map((e) => ({ id: e.dataset.usageBar, fill: Number(e.querySelector("[data-usage-bar-fill]").dataset.usageBarFill), left: Math.round(e.querySelector("[data-usage-bar-fill]").getBoundingClientRect().left - e.getBoundingClientRect().left), icon: e.querySelector("[data-usage-bar-icon]").textContent })));
    check("bars: newest first, from the left, as long as their tokens, with the icon", bars.map((b) => b.id).join() === "local_a,local_b" && bars[0].fill === 27 && bars[1].fill === 100 && bars.every((b) => b.left <= 2) && bars[0].icon === "🧪", JSON.stringify(bars));
    await page.locator('[data-usage-bar="local_a"] [data-usage-bar-did]').click();
    const did = page.locator('[data-usage-bar="local_a"] [data-usage-did-row]');
    check("its key opens what it did, in order, with the files and their lines", (await did.evaluateAll((e) => e.map((x) => x.dataset.usageDidRow).join())) === "read,edit,test,edit,plan" && /x\.ts \+7 −1/.test((await did.nth(1).innerText()).replace(/\s+/g, " ")) && (await page.locator('[data-steep="1"]').count()) === 1, (await did.allInnerTexts()).join(" | "));
    if (process.env.SHOT) await chart.screenshot({ path: `${process.env.SHOT}-bars.png` });
    check("no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
  } finally { await browser.close(); }
}
console.log(bad ? `${bad} failed` : "all passed");
process.exit(bad ? 1 : 0);
