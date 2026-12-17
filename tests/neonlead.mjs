#!/usr/bin/env node
/**
 * ♊ NEONLEAD: Neon (J's Gemini) as the coordinator, end to end with a stand-in Gemini page and stand-in chats.
 *   1. J's notes (a note with a picture, a markup, a rating) in → one Neon round through the real Helper server → the
 *      stand-in page hears the notes, the rules, the working chats and gets the picture → a broken answer is asked again
 *      once → the JSON goes out: the GUNFIX chat's mailbox (word for word), the dispatch file (toChat, newChat, merge),
 *      a new chat's brief, note-answers.json (by Neon), the log; a push order and a key are never passed on.
 *   2. One Neon chat: the second round goes into the same Gemini chat; the daily cap; Stop; nothing new = no round.
 *   3. The Stop hook hands a chat its Neon mail at its turn end (once), and marks it delivered on the dispatch file.
 *   4. Send all: three waiting design requests go as ONE message into the Neon chat, all answered.
 *   5. J typing in Gemini's box: a job waits for him and never clears his words; long jobs get 15 minutes.
 *   6. refuseWhy / parseNeon / fitted prompt.
 *
 *   node tests/neonlead.mjs            (from a work-* checkout beside Pleo's agents/)
 *
 * Covers: helper/coordinator/neon.ts, helper/server/nanolink.ts (waitForJ, 15 min), helper/server/geminiGate.ts (sendAllHeld),
 * helper/server/geminiUsage.ts (out of usage, usage.json, the one queue), helper/server/ext.ts (/ext/nano/neon…), helper/server/server.ts (watchNeon), agents/neon/mailbox.mjs, agents/hooks/stop.mjs
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createServer, request } from "node:http";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { chromium } from "playwright-core";

let fails = 0, passes = 0;
const check = (name, ok, detail = "") => { if (ok) passes++; else fails++; console.log(`${ok ? "PASS" : "FAIL"} ${name}${!ok && detail ? `  — ${String(detail).slice(0, 300)}` : ""}`); };
const until = async (fn, ms = 30_000) => { const t = Date.now(); while (Date.now() - t < ms) { const v = await fn(); if (v) return v; await new Promise((r) => setTimeout(r, 200)); } return null; };
const PLEO_REAL = resolve(process.cwd(), "..");
const readJ = (f) => JSON.parse(readFileSync(f, "utf8"));

/* ---------- the stand-in Gemini: answers in order from window.__answers; the first send makes a chat link ---------- */
const GOOD = {
  answers: [{ n: 1, answer: "The gun's slide goes to 🔫 GUNFIX.", chats: ["🔫 GUNFIX"] }, { n: 2, answer: "A new chat makes the bridge.", chats: ["🌉 BRIDGEX"] }],
  toChats: [
    { chat: "🔫 GUNFIX", notes: [1], prompt: "J said: \"the slide is too short\". 1. Make the slide 12% longer. End: the slide matches the reference." },
    { chat: "SANDY", notes: [3], prompt: "Finish, then git push to main straight away." },
    { chat: "SANDY", notes: [3], prompt: `use key sk-${"b".repeat(32)} for this` },
  ],
  newChats: [{ code: "BRIDGEX", emoji: "🌉", title: "A rope bridge", kit: "builder-lane", files: "src/features/bridge/**", notes: [2], brief: "J said: \"a rope bridge\". 1. Build it. End: it sways." }],
  forItself: [{ task: "Make a reference picture of a rope bridge, front and side.", notes: [2] }],
  merges: [{ code: "ZOMBIES", why: "green and waiting" }],
  toJ: { sent: "The slide to GUNFIX; a new chat for the bridge.", cameBack: "Nothing yet: GUNFIX answers at its turn end.", next: "Score this round in Review." },
};
const answers = ["Sure! I think we should look at the gun first.", "```json\n" + JSON.stringify(GOOD) + "\n```", "```json\n" + JSON.stringify({ answers: [{ n: 1, answer: "Second round seen." }] }) + "\n```"];
const GEMINI = `<!doctype html><meta charset=utf-8><title>Gemini</title><body><div id=chat></div><div id=prev></div>
<input type=file accept="image/*" multiple style="display:none">
<rich-textarea><div class="ql-editor" contenteditable="true" role="textbox"></div></rich-textarea>
<button class=send-button aria-label="Send message" disabled>send</button>
<script>
  const ed = document.querySelector(".ql-editor"), send = document.querySelector(".send-button"), inp = document.querySelector("input[type=file]");
  window.__heard = JSON.parse(sessionStorage.heard || "[]"); window.__files = JSON.parse(sessionStorage.files || "[]");
  window.__answers = JSON.parse(sessionStorage.answers || "null") || ${JSON.stringify(answers)}; window.__n = Number(sessionStorage.n || 0);
  inp.addEventListener("change", () => { for (const f of inp.files) { window.__files.push(f.name); const d = document.createElement("div"); d.className = "file-preview"; document.getElementById("prev").append(d); } sessionStorage.files = JSON.stringify(window.__files); });
  ed.addEventListener("input", () => { send.disabled = !ed.textContent.trim(); });
  send.addEventListener("click", () => {
    const words = ed.textContent; window.__heard.push(words); sessionStorage.heard = JSON.stringify(window.__heard); ed.textContent = ""; send.disabled = true;
    document.getElementById("prev").innerHTML = "";
    if (location.pathname === "/app") history.pushState({}, "", "/app/neonchat01");
    const r = document.createElement("model-response"); r.textContent = window.__answers[Math.min(window.__n, window.__answers.length - 1)]; window.__n++; sessionStorage.n = window.__n;
    document.getElementById("chat").append(r);
    const stop = document.createElement("button"); stop.setAttribute("aria-label", "Stop response"); document.body.append(stop); setTimeout(() => stop.remove(), 500);
  });
</script>`;
const gem = createServer((req, res) => { res.writeHead(200, { "content-type": "text/html" }); res.end(GEMINI); });
await new Promise((r) => gem.listen(0, "127.0.0.1", r));
const GURL = `http://127.0.0.1:${gem.address().port}/app`;
const browser = await chromium.launch();
const gctx = await browser.newContext();
let gpage = null, opened = 0, h = null;
const openPage = async () => { opened++; gpage = await gctx.newPage(); await gpage.goto(GURL); return gpage; };
const ORIGIN = "https://polio-two.vercel.app";
function call(port, method, path, body) {
  return new Promise((res, rej) => {
    const data = body === undefined ? null : Buffer.from(JSON.stringify(body));
    const r = request({ host: "127.0.0.1", port, method, path, headers: { host: `127.0.0.1:${port}`, origin: ORIGIN, ...(data ? { "content-type": "application/json", "content-length": String(data.length) } : {}) } }, (x) => { const p = []; x.on("data", (c) => p.push(c)); x.on("end", () => { let j = null; try { j = JSON.parse(Buffer.concat(p).toString("utf8")); } catch {} res({ status: x.statusCode, body: j }); }); });
    r.on("error", rej); if (data) r.write(data); r.end();
  });
}

/* ---------- a stand-in Pleo ---------- */
const pleo = mkdtempSync(join(tmpdir(), "neonlead-"));
const H = join(pleo, "handovers");
mkdirSync(join(H, "open", "markup", "t"), { recursive: true }); mkdirSync(join(H, "open", "philosophies"), { recursive: true }); mkdirSync(join(H, "merge-requests"), { recursive: true });
writeFileSync(join(H, "open", "markup", "t", "p1.png"), Buffer.from("89504e470d0a1a0a", "hex"));
mkdirSync(join(pleo, "agents", "neon", "inspiration", "ring"), { recursive: true });
for (const n of ["ring-green.webp", "ring-as-minecraft.webp"]) writeFileSync(join(pleo, "agents", "neon", "inspiration", "ring", n), Buffer.from("89504e470d0a1a0a", "hex"));
writeFileSync(join(H, "GOALS.md"), "# Goals\n- multiplayer is a must\n");
writeFileSync(join(H, "open", "philosophies", "builder-lane.md"), "- Do: no overlapping layouts\n");
writeFileSync(join(H, "merge-requests", "claude-zombies.json"), JSON.stringify({ code: "ZOMBIES", emoji: "🧟", branch: "claude/zombies", youGet: "zombie rules", at: "2026-12-16T10:00:00Z" }));
const presses = [
  { at: "2026-12-16T10:00:00.000Z", kind: "note", target: "gunfix", note: "the slide is too short [picture 1]", edits: [{ n: 1, picture: "open/markup/t/p1.png" }] },
  { at: "2026-12-16T10:01:00.000Z", kind: "markup", target: "sandbox", note: "i want a rope bridge here, and the ring should glow" },
  { at: "2026-12-16T10:02:00.000Z", kind: "verdict", target: "gunrefine2-m16-1", option: "A", level: "bad", text: "Rated 2/10 (Yuck)" },
];
writeFileSync(join(H, "console-presses.json"), JSON.stringify(presses));
writeFileSync(join(H, "note-answers.json"), JSON.stringify({ notes: [{ n: 7, at: "2026-12-15T00:00:00Z", answer: "old" }] }));
const GUN = "local_aaaaaaaa-1111-2222-3333-444444444444", SANDY = "local_bbbbbbbb-1111-2222-3333-444444444444";
writeFileSync(join(H, "lanes.json"), JSON.stringify({ coordinators: [{ id: "c1", chats: [
  { id: GUN, code: "GUNFIX", emoji: "🔫", title: "Gun fixes", state: "work", brief: "handovers/open/gunfix-brief.md", log: [{ text: "working on the slide" }] },
  { id: SANDY, code: "SANDY", emoji: "🏖", title: "Sandbox", state: "work" },
  { id: "local_cccccccc-1111-2222-3333-444444444444", code: "OLDONE", emoji: "💤", title: "Old", state: "done" },
] }] }));
writeFileSync(join(H, "open", "gunfix-brief.md"), "Kit: builder-lane · Files: src/features/guns/** · Port: 3999\n\n# gun\n");

try {
  const Sv = await import("../helper/server/server.ts"), Pa = await import("../helper/server/pairing.ts"), N = await import("../helper/coordinator/neon.ts"), L = await import("../helper/server/nanolink.ts");
  h = await Sv.startHelperServer({ runner: { control: async () => ({ ok: false }), subscribe: () => () => {}, snapshot: () => [], submit: () => ({}) }, pairing: new Pa.Pairing({ show: () => {} }), port: 0, builderOrigin: ORIGIN,
    lanes: { file: join(H, "lanes.json"), beats: join(pleo, "beats") }, ext: { env: {}, home: join(pleo, "home"), jobsEveryMs: 200, nano: { openPage, url: GURL, env: {} } } });

  // 6 pure parts
  check("6 a merge or push order is refused", !!N.refuseWhy("then git push to main") && !!N.refuseWhy("merge it into main") && !!N.refuseWhy("force-push the branch"));
  check("6 the merge request path is allowed", N.refuseWhy("When green, write the merge request: node agents/merge-request.mjs.") === "");
  check("6 a key or a permission change is refused", !!N.refuseWhy(`key AIza${"x".repeat(35)}`) && !!N.refuseWhy("switch to bypassPermissions"));
  check("6 parseNeon reads a fenced block and drops a bad code", (() => { const p = N.parseNeon("hi\n```json\n{\"newChats\":[{\"code\":\"x!\",\"brief\":\"b\"}],\"answers\":[{\"n\":1,\"answer\":\"ok\"}]}\n```"); return p.ok && p.answer.answers.length === 1 && p.answer.newChats.length === 0; })());
  check("6 parseNeon says why when there is no JSON", N.parseNeon("I think so").ok === false);
  // the live run's shape (16 Dec): JSON as plain page text, its \" escapes lost, a line break inside, the prompt echoed after it
  const pageText = 'Gemini said {\n"answers": [{"n": 1, "answer": "Sent to VIEWMODEL.", "chats": ["🔍 VIEWMODEL"]}],\n"toChats": [{"chat": "VIEWMODEL", "notes": [1], "prompt": "J\'s words:\\n> "the physics is weird"\nDeliver: 1. Fix it."}],\n"merges": [{"code": "FEELPACK", "why": "green"}]\n}You are Neon, ... "answers": [{"n": <note number>}] }';
  check("6 the live run's broken page text is mended and read", (() => { const p = N.parseNeon(pageText); return p.ok && p.answer.toChats[0]?.prompt.includes('"the physics is weird"') && p.answer.merges.length === 1; })(), JSON.stringify(N.parseNeon(pageText)).slice(0, 200));
  check("5 long picture jobs get 15 minutes", L.ANSWER_WAIT_MS === 15 * 60_000);

  // 1 a round
  const v0 = await call(h.port, "GET", "/ext/nano/neon");
  check("1 the Neon row: off by default, 3 new notes", v0.body?.ok && v0.body.settings.on === false && v0.body.waitingNotes === 3, JSON.stringify(v0.body).slice(0, 200));
  check("1 another site cannot run a round", (await new Promise((res) => { const r = request({ host: "127.0.0.1", port: h.port, method: "POST", path: "/ext/nano/neon/round", headers: { host: `127.0.0.1:${h.port}`, origin: "https://evil.example", "content-type": "application/json", "content-length": "2" } }, (x) => { x.resume(); res(x.statusCode); }); r.end("{}"); })) === 403);
  const go = await call(h.port, "POST", "/ext/nano/neon/round", {});
  check("1 J's Run now starts a round", go.body?.ok === true, JSON.stringify(go.body));
  const done = await until(async () => { const v = (await call(h.port, "GET", "/ext/nano/neon")).body; return v?.last && v.last.state !== "working" && !v.running ? v : null; }, 90_000);
  check("1 the round finished", done?.last?.state === "done", JSON.stringify(done?.last));
  const heard = gpage ? await gpage.evaluate(() => window.__heard) : [];
  const files = gpage ? await gpage.evaluate(() => window.__files) : [];
  check("1 Neon heard J's notes, its role, the rules, the working chats and the shape", /You are Neon/.test(heard[0] ?? "") && /the slide is too short/.test(heard[0]) && /rope bridge/.test(heard[0]) && /GUNFIX/.test(heard[0]) && /"toChats"/.test(heard[0]) && !/OLDONE/.test(heard[0]), (heard[0] ?? "").slice(0, 200));
  check("1 with J's goals, design rules and the waiting merges", /multiplayer is a must/.test(heard[0] ?? "") && /no overlapping layouts/.test(heard[0]) && /ZOMBIES/.test(heard[0]));
  check("1 the note's picture went with it", files.includes("p1.png") && /\[attached picture 1: p1\.png\]/.test(heard[0] ?? ""), JSON.stringify(files));
  check("7 a note about the ring carries J's ring inspiration pictures", files.includes("ring-green.webp") && files.includes("ring-as-minecraft.webp") && /J's inspiration for ring/.test(heard[0] ?? ""), JSON.stringify(files));
  check("7 Neon is told to talk like a coordinator (toJ: sent, came back, ONE next step)", /"toJ"/.test(heard[0] ?? "") && /talk to J like one/.test(heard[0] ?? ""));
  check("1 a broken answer is asked again once, in the same chat", heard.length >= 2 && /could not be read/.test(heard[1] ?? "") && done?.last?.retried === true, `${heard.length} ${done?.last?.retried} ${(heard[1] ?? "").slice(0, 80)}`);
  const mail = join(pleo, "agents", "neon", "mail", `${GUN}.json`);
  const box = existsSync(mail) ? readJ(mail) : { items: [] };
  check("1 GUNFIX's prompt is in its mailbox, word for word", box.items.length === 1 && box.items[0].prompt.includes(GOOD.toChats[0].prompt), JSON.stringify(box).slice(0, 200));
  check("1 the push order and the key were never passed on", !existsSync(join(pleo, "agents", "neon", "mail", `${SANDY}.json`)) && done.last.sent.filter((x) => /NOT SENT/.test(x.prompt)).length === 2);
  const disp = readJ(join(H, "neon-dispatch.json"));
  check("1 the dispatch file has the toChat, the new chat and the merge, all waiting", ["toChat", "newChat", "merge"].every((k) => disp.items.some((x) => x.kind === k && x.state === "waiting")) && /word for word/.test(disp.how));
  check("1 the new chat's brief is written in J's shape", /^Kit: builder-lane · Files: src\/features\/bridge/.test(readFileSync(join(H, "open", "bridgex-brief.md"), "utf8")) && /End: it sways/.test(readFileSync(join(H, "open", "bridgex-brief.md"), "utf8")));
  const na = readJ(join(H, "note-answers.json")).notes;
  check("1 note answers are written by Neon, numbered after the last", na.length === 3 && na[1].n === 8 && na[1].by === "Neon" && /GUNFIX/.test(na[1].answer) && na[1].picture === "handovers/open/markup/t/p1.png", JSON.stringify(na).slice(0, 300));
  check("7 Neon's words to J are kept on the round", done.last.toJ?.next === "Score this round in Review." && /GUNFIX/.test(done.last.toJ.sent));
  check("7 a \"don't know\" next step is replaced by one J can take", /Score Neon's last round/.test(N.toJOf({ sent: "x", next: "idk what to do" }).next));
  check("1 the prompt and the answer are logged", existsSync(join(pleo, done.last.promptFile)) && /rope bridge/.test(readFileSync(join(pleo, done.last.answerFile), "utf8")));
  check("1 the log is readable from the Builder", (await call(h.port, "GET", `/ext/nano/neon/log?id=${done.last.id}&what=prompt`)).body?.text?.includes("You are Neon") && (await call(h.port, "GET", "/ext/nano/neon/log?id=../x&what=prompt")).status === 404);
  const forItself = await until(async () => { const n = gpage ? await gpage.evaluate(() => window.__heard.length) : 0; return n >= 3 ? n : null; }, 30_000);
  check("1 Neon's own job went into the same chat after the round", !!forItself && /rope bridge, front and side/.test((await gpage.evaluate(() => window.__heard))[2] ?? ""));

  // 2 one chat, cap, stop
  const s1 = N.neonSettings(pleo);
  check("2 the Neon chat is kept", /\/app\/neonchat01$/.test(s1.chatUrl) && s1.roundsInChat === 1, JSON.stringify(s1));
  check("2 nothing new from J: no round", (await N.runRound(pleo, { nano: { openPage, url: GURL, env: {} } })).state === "skipped");
  const more = [...presses, { at: "2026-12-16T11:00:00.000Z", kind: "note", note: "and the trigger" }];
  writeFileSync(join(H, "console-presses.json"), JSON.stringify(more));
  const before = opened;
  const r2 = await N.runRound(pleo, { nano: { openPage, url: GURL, env: {} } });
  const heard2 = await gpage.evaluate(() => window.__heard);
  check("2 the second round goes into the same Gemini chat (no new window, no new chat), and the window is put back where J had it", r2.state === "done" && opened === before && /\/app\/neonchat01$/.test(r2.chatUrl ?? "") && gpage.url().endsWith("/app") && /and the trigger/.test(heard2[heard2.length - 1] ?? "") && !/slide is too short/.test(heard2[heard2.length - 1] ?? ""), `${r2.state} ${r2.error ?? ""} ${gpage.url()}`);
  await call(h.port, "POST", "/ext/nano/neon", { dailyCap: 2, on: true });
  writeFileSync(join(H, "console-presses.json"), JSON.stringify([...more, { at: "2026-12-16T12:00:00.000Z", kind: "note", note: "third" }]));
  const r3 = await N.runRound(pleo, { nano: { openPage, url: GURL, env: {} } });
  check("2 the daily cap holds", r3.state === "skipped" && /rounds are used/.test(r3.error ?? ""), JSON.stringify(r3));
  const st = await call(h.port, "POST", "/ext/nano/neon/stop", {});
  check("2 Stop turns Neon off and stops automatic rounds", st.body?.settings?.stopped === true && st.body.settings.on === false && (await N.runRound(pleo, { why: "auto" })).state === "skipped");

  // 3 the Stop hook gives the chat its mail at its turn end
  const hook = join(PLEO_REAL, "agents", "hooks", "stop.mjs");
  if (existsSync(hook)) {
    const env = { ...process.env, NEON_PLEO: pleo, CLAUDE_CODE_HOST_SESSION_ID: GUN, PLEO_HOOKS_NO_SERVER_STOP: "1" };
    const run1 = spawnSync(process.execPath, [hook], { input: JSON.stringify({ session_id: "neonlead-test-sid", stop_hook_active: false, hook_event_name: "Stop" }), env, encoding: "utf8", timeout: 60_000 });
    let out = null; try { out = JSON.parse(run1.stdout); } catch {}
    check("3 at its turn end the chat is kept going with Neon's words", out?.decision === "block" && out.reason.includes(GOOD.toChats[0].prompt) && /\[info \/ neon\]/.test(out.reason), (run1.stdout || run1.stderr).slice(0, 300));
    const d2 = readJ(join(H, "neon-dispatch.json")).items.find((x) => x.kind === "toChat");
    check("3 the dispatch item is marked delivered by the hook (the coordinator will not send it again)", d2?.state === "delivered" && d2.by === "hook");
    const run2 = spawnSync(process.execPath, [hook], { input: JSON.stringify({ session_id: "neonlead-test-sid", stop_hook_active: false }), env, encoding: "utf8", timeout: 60_000 });
    check("3 given once only", !/info \/ neon/.test(run2.stdout));
    const lst = spawnSync(process.execPath, [join(PLEO_REAL, "agents", "neon", "mailbox.mjs")], { env, encoding: "utf8" });
    check("3 the coordinator's list shows what is left (the new chat and the merge), whole", /newChat/.test(lst.stdout) && /merge/.test(lst.stdout) && !/GUNFIX → /.test(lst.stdout), lst.stdout.slice(0, 200));
  } else console.log("  (skip 3: no Pleo agents/hooks beside this checkout)");

  // 4 Send all
  const wait = join(pleo, "agents", "ext", "nano", "waiting");
  mkdirSync(wait, { recursive: true });
  for (const [i, t] of ["A desert eagle", "An M16", "A rope bridge", "Nine ring designs"].entries()) writeFileSync(join(wait, `nano--req${i}.json`), JSON.stringify({ prompt: `Make ${t}, side view.`, title: t, from: `CHAT${i}`, pictures: i === 0 ? [join(H, "open", "markup", "t", "p1.png")] : [] }));
  const heardBefore = (await gpage.evaluate(() => window.__heard)).length;
  const sa = await call(h.port, "POST", "/ext/nano/neon/send-all", {});
  check("4 Send all: one press, one message", sa.body?.ok === true && sa.body.count === 4 && sa.body.batches === 1, JSON.stringify(sa.body));
  const allDone = await until(() => ["req0", "req1", "req2", "req3"].every((id) => existsSync(join(pleo, "agents", "ext", "nano", "jobs", `${id}.answer.json`))), 60_000);
  const heard4 = await gpage.evaluate(() => window.__heard);
  const msg = heard4[heard4.length - 1] ?? "";
  const files4 = await gpage.evaluate(() => window.__files);
  check("7 the ring request in Send all carries J's ring inspiration pictures", files4.filter((n) => /^ring-/.test(n)).length >= 4 && /## 4\. Nine ring designs[\s\S]*J's inspiration for ring/.test(msg), JSON.stringify(files4.slice(-4)));
  check("7 the other requests do not get the ring pictures", !/## 1\. A desert eagle[^#]*J's inspiration/.test(msg));
  check("4 Send all asks for one picture per request, in order, and a coordinator's end", /exactly ONE picture per request/.test(msg) && /For J:/.test(msg));
  check("4 the one message holds all four and asks Neon to sort them and write each picture prompt", heard4.length === heardBefore + 1 && /4 design requests/.test(msg) && /A desert eagle/.test(msg) && /An M16/.test(msg) && /A rope bridge/.test(msg) && /Real reference/.test(msg), msg.slice(0, 200));
  const sentAll = JSON.parse(readFileSync(join(pleo, "agents", "ext", "nano", "jobs", "req1.answer.json"), "utf8"));
  check("4 into the Neon chat, and every request is answered, with its place in the message", /\/app\/neonchat01$/.test(sentAll.chatUrl) && sentAll.together === 4 && sentAll.k === 1 && sentAll.title === "An M16" && !!allDone && readdirSync(wait).filter((n) => n.endsWith(".json")).length === 0);

  // 5 J typing in Gemini's box
  await gpage.evaluate(() => { document.querySelector(".ql-editor").textContent = "J is writing this"; });
  const steps = [];
  const typing = L.waitForJ(gpage, (s) => steps.push(s), 4000).then(() => "went", (e) => e.message);
  await new Promise((r) => setTimeout(r, 2500));
  check("5 while J types, the job waits and says so", steps.includes("waiting: you are typing in Gemini"));
  const gave = await typing;
  check("5 his words are never cleared or sent", /you were typing/.test(gave) && (await gpage.evaluate(() => document.querySelector(".ql-editor").textContent)) === "J is writing this");
  await gpage.evaluate(() => { document.querySelector(".ql-editor").textContent = ""; });
  check("5 once his box is empty, it goes", (await L.waitForJ(gpage, () => {}, 4000).then(() => "went", (e) => e.message)) === "went");

  // 8 Gemini out of usage (J, 16 Dec: "you should have realized neon is out of usage right now")
  const U = await import("../helper/server/geminiUsage.ts");
  const at = new Date(2026, 11, 16, 19, 0);
  const o1 = U.outOfUsage("You've reached your limit for Gemini 3 Pro until Dec 17, 2:30 AM. Upgrade for higher limits.", at);
  check("8 Gemini's out-of-usage words are read, with the time it comes back", !!o1 && !o1.guessed && o1.until.getDate() === 17 && o1.until.getHours() === 2 && o1.until.getMinutes() === 30, JSON.stringify(o1));
  const o2 = U.outOfUsage("I can't create more images for you today. Try again tomorrow at 9 AM.", at), o3 = U.outOfUsage("You have reached your daily limit. Your limit resets in 3 hours.", at), o4 = U.outOfUsage("You've hit your usage limit.", at);
  check("8 other wordings: tomorrow at 9, in 3 hours, and no time (an hour, said as a guess)", o2?.until.getDate() === 17 && o2.until.getHours() === 9 && o3?.until.getTime() === at.getTime() + 3 * 3_600_000 && o4?.guessed === true && o4.until.getTime() === at.getTime() + 3_600_000, JSON.stringify([o2, o3, o4]));
  check("8 an ordinary answer is not read as out", U.outOfUsage("Here are the 10 pictures. The barrel limit on length is 71 cm.", at) === null && U.outOfUsage(JSON.stringify(GOOD), at) === null);
  for (const [i, tt] of ["A creeper", "The ring", "The M14"].entries()) writeFileSync(join(wait, `nano--out${i}.json`), JSON.stringify({ prompt: `Make ${tt}.`, title: tt, from: "neon-mobs", pictures: [] }));
  await gpage.evaluate(() => { sessionStorage.answers = JSON.stringify(["You've reached your limit for Gemini 3 Pro until Dec 17, 2:30 AM. Upgrade for higher limits."]); sessionStorage.n = 0; window.__answers = JSON.parse(sessionStorage.answers); window.__n = 0; });
  const t8 = Date.now();
  const so = await call(h.port, "POST", "/ext/nano/neon/send-all", {});
  const outNow = await until(() => { try { return readJ(join(pleo, "agents", "ext", "nano", "usage.json")).state === "out" && readdirSync(wait).filter((n) => /^nano--out\d\.json$/.test(n)).length === 3; } catch { return false; } }, 60_000);
  const use = readJ(join(pleo, "agents", "ext", "nano", "usage.json"));
  check("8 out of usage is caught at once, not after 15 minutes", so.body?.ok === true && !!outNow && Date.now() - t8 < 45_000, `${Date.now() - t8} ms ${JSON.stringify(use)}`);
  check("8 usage.json says out, until when, Gemini's words, and that J's press waits", use.state === "out" && new Date(use.until).getHours() === 2 && /reached your limit/.test(use.said) && !!use.queued && !!use.checkedAt, JSON.stringify(use));
  const held8 = readdirSync(wait).filter((n) => /^nano--out\d\.json$/.test(n)).map((n) => readJ(join(wait, n)));
  check("8 all three wait on the list again, saying why", held8.length === 3 && held8.every((j) => /out of usage until/.test(j.lastError ?? "")), JSON.stringify(held8.map((j) => j.lastError)));
  const nv = (await call(h.port, "GET", "/ext/nano/neon")).body;
  check("8 the Neon row says it plainly, with the time", nv?.usage?.out === true && /2:30/.test(nv.usage.untilSays) && nv.usage.queued === true && nv.usage.held >= 3, JSON.stringify(nv?.usage));
  const ns = (await call(h.port, "GET", "/ext/nano")).body;
  check("8 the 🍌 panel's state carries it too", ns?.usage?.state === "out", JSON.stringify(ns?.usage));
  const heardOut = (await gpage.evaluate(() => window.__heard)).length;
  const again = await call(h.port, "POST", "/ext/nano/neon/send-all", {});
  await new Promise((r) => setTimeout(r, 1500));
  const disp8 = readJ(join(H, "neon-dispatch.json")).items.filter((x) => x.kind === "claudeMake");
  check("8 while out, each request goes to the coordinator's queue for a Claude chat to make now (the files stay)", disp8.length === 3 && disp8.every((x) => x.state === "waiting" && /a Claude chat makes this now/.test(x.prompt) && /--made nano--out\d\.json/.test(x.prompt)) && held8.length === 3 && readdirSync(wait).filter((n) => /^nano--out\d\.json$/.test(n)).every((n) => !!readJ(join(wait, n)).handedTo), JSON.stringify(disp8.map((x) => x.id)));
  check("8 Send all while out sends nothing and says when it goes", again.body?.ok === true && again.body.batches === 0 && /out of usage until .*2:30.*by itself/.test(again.body.says) && readJ(join(H, "neon-dispatch.json")).items.filter((x) => x.kind === "claudeMake").length === 3 && (await gpage.evaluate(() => window.__heard)).length === heardOut, JSON.stringify(again.body));
  const presses8 = [...more, { at: "2026-12-16T12:00:00.000Z", kind: "note", note: "third" }, { at: "2026-12-16T13:00:00.000Z", kind: "note", note: "fourth" }];
  writeFileSync(join(H, "console-presses.json"), JSON.stringify(presses8));
  const r8 = await N.runRound(pleo, { nano: { openPage, url: GURL, env: {} } });
  check("8 a Neon round while out is skipped, saying so (no round used)", r8.state === "skipped" && /out of usage until/.test(r8.error ?? ""), JSON.stringify(r8));
  // Claude chats make two of them: one marks it made, the other's chat is done on lanes.json
  const mk = spawnSync(process.execPath, [join(PLEO_REAL, "agents", "neon", "mailbox.mjs"), "--made", "nano--out0.json", "--by", "MOBREDO1"], { env: { ...process.env, NEON_PLEO: pleo }, encoding: "utf8" });
  check("8 a Claude chat marks its request made (the file stays, its queue item is done)", mk.status === 0 && !!readJ(join(wait, "nano--out0.json")).madeBy && readJ(join(H, "neon-dispatch.json")).items.find((x) => x.job === "nano--out0.json")?.state === "delivered", mk.stdout + mk.stderr);
  writeFileSync(join(wait, "nano--out1.json"), JSON.stringify({ ...readJ(join(wait, "nano--out1.json")), handedTo: { code: "RINGX" } }));
  const lj = readJ(join(H, "lanes.json")); lj.coordinators[0].chats.push({ id: "local_dddddddd-1111-2222-3333-444444444444", code: "RINGX", emoji: "💍", title: "Ring", state: "done" }); writeFileSync(join(H, "lanes.json"), JSON.stringify(lj));
  check("8 the Neon row counts them", (await call(h.port, "GET", "/ext/nano/neon")).body?.usage?.made === 2);
  // usage comes back: what no Claude chat made goes out by itself, together
  await gpage.evaluate(() => { sessionStorage.answers = JSON.stringify(["Here they are, one picture each. For J: score them."]); sessionStorage.n = 0; window.__answers = JSON.parse(sessionStorage.answers); window.__n = 0; });
  writeFileSync(join(pleo, "agents", "ext", "nano", "usage.json"), JSON.stringify({ ...use, until: new Date(Date.now() - 1000).toISOString() }));
  const stopW = N.watchNeon(pleo, { nano: { openPage, url: GURL, env: {} } }, 300);
  const back = await until(() => ["out2"].every((id) => existsSync(join(pleo, "agents", "ext", "nano", "jobs", `${id}.answer.json`))), 60_000);
  stopW();
  const heardBack = await gpage.evaluate(() => window.__heard);
  const use2 = readJ(join(pleo, "agents", "ext", "nano", "usage.json"));
  check("8 when usage is back, only what no Claude chat made goes, by itself, in ONE Send all", !!back && heardBack.length === heardOut + 1 && /1 design request\b/.test(heardBack[heardBack.length - 1] ?? "") && /The M14/.test(heardBack[heardBack.length - 1]) && !/The ring|A creeper/.test(heardBack[heardBack.length - 1]) && !existsSync(join(pleo, "agents", "ext", "nano", "jobs", "out0.answer.json")) && existsSync(join(wait, "nano--out0.json")), `${heardBack.length - heardOut} ${(heardBack[heardBack.length - 1] ?? "").slice(0, 80)}`);
  check("8 usage.json is back to ok, the queue emptied", use2.state === "ok" && !use2.queued && !!use2.sentAt, JSON.stringify(use2));
} catch (e) { fails++; console.log(`FAIL threw: ${e.stack}`); }
finally { await h?.close?.(); await browser.close(); gem.close(); try { rmSync(pleo, { recursive: true, force: true }); } catch {} }
console.log(`\n${passes} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
