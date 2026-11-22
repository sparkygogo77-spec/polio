/**
 * The auto merge (.github/workflows/auto-merge.yml and auto-merge.mjs).
 *
 * - The ready mark: a line `Merge: ready P2` in the last commit's message.
 *   No mark, nothing happens.
 * - The gate, as helper/merge/gate.ts has it: a P1, an only-you branch, a
 *   branch touching helper/, .claude/, .github/, keys, the Account, saving or
 *   the capture or export engine waits for J; so does a push by anyone who is
 *   not the owner. A fork, another repo or the base branch does nothing.
 * - whats-new.json: two branches that both wrote the next number come out
 *   with two different numbers, whichever lands first, and the file keeps the
 *   shape the repo writes it in.
 * - With git for real (a throwaway repo): base is merged into the branch, the
 *   whats-new clash is settled, any other clash stops it and leaves the branch
 *   as it was.
 * - GitHub is a stand-in here (no real PRs, labels or merges): a branch that
 *   waits is opened and labelled and never merged; a green one is merged as a
 *   "merge" of exactly the checked commit and the deploy check is asked for;
 *   a red build is never merged.
 * - The workflow file: push only, never the base branch, three write scopes,
 *   base's copy of the rules, no commit text pasted into a shell line.
 *
 * Red on the base branch (no auto-merge.mjs), green on claude/automerge.
 *
 *   node tests/auto-merge.mjs
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const results = [];
const check = (name, ok, detail = "") => {
  results.push(!!ok);
  console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`);
};
const done = () => {
  const passed = results.filter(Boolean).length;
  console.log(`\n${passed}/${results.length} passed`);
  process.exit(passed === results.length ? 0 : 1);
};

let M = null;
try { M = await import("../.github/workflows/auto-merge.mjs"); }
catch (e) { console.log(`  (not there yet: ${e.message.split("\n")[0]})`); }
check("the auto merge loads", !!M);
if (!M) done();
const { REPO, BASE, WHATS_NEW } = M;

// ---- the ready mark -----------------------------------------------------------
const msg = (...lines) => ["Stretch: dragging an edge takes what is inside with it", "", ...lines].join("\n");
check("`Merge: ready P2` on its own line is the mark", M.readMarker(msg("Merge: ready P2"))?.p === 2);
check("the mark gives the title and the line for J", (() => { const m = M.readMarker(msg("You-get: boxes stretch like the real program", "Merge: ready P3", "Co-Authored-By: x <y@z>")); return m?.p === 3 && m.title.startsWith("Stretch:") && m.youGet === "boxes stretch like the real program" && m.onlyYou === false; })());
check("`Only-you: yes` is read", M.readMarker(msg("Merge: ready P2", "Only-you: yes"))?.onlyYou === true);
check("Windows line ends are fine", M.readMarker("x\r\n\r\nMerge: ready P2\r\n")?.p === 2);
check("no mark, no marker", M.readMarker(msg("just a commit")) === null);
check("a mark with no P-level is not a mark", M.readMarker(msg("Merge: ready")) === null && M.readMarker(msg("Merge: ready P4")) === null);
check("the words inside a sentence are not a mark", M.readMarker(msg("we will Merge: ready P2 later")) === null);

// ---- the gate -------------------------------------------------------------------
const push = { repo: REPO, fork: false, branch: "claude/stretch", actor: "sparkygogo77-spec", owner: "sparkygogo77-spec", allowed: [], message: msg("Merge: ready P2"), files: ["src/features/studio/board/NodeView.tsx", "tests/x.mjs", WHATS_NEW] };
const act = (over) => M.decide({ ...push, ...over });
check("a marked plain P2 merges on its own", act({}).action === "merge");
check("a marked P3 merges on its own", act({ message: msg("Merge: ready P3") }).action === "merge");
check("an unmarked push does nothing", act({ message: msg("work in progress") }).action === "nothing");
check("a P1 waits for J", act({ message: msg("Merge: ready P1") }).action === "waits" && /P1/.test(act({ message: msg("Merge: ready P1") }).why));
check("an only-you branch waits for J", act({ message: msg("Merge: ready P2", "Only-you: yes") }).action === "waits");
for (const [what, file] of [
  ["helper/", "helper/merge/gate.ts"], [".claude/", ".claude/settings.json"], [".github/", ".github/workflows/auto-merge.yml"],
  ["keys", "src/lib/keys.ts"], ["the Account", "src/features/account/Panel.tsx"], ["saving", "src/features/studio/board/store/persist.ts"],
  ["the capture engine", "capture/reassemble.ts"], ["the export engine", "src/features/send-out/zip.ts"],
]) {
  const d = act({ files: [...push.files, file] });
  check(`a branch touching ${what} waits for J`, d.action === "waits" && d.why.includes(file), d.why);
}
check("a push by someone who is not the owner waits, marked not ours", (() => { const d = act({ actor: "stranger" }); return d.action === "waits" && d.ours === false && /didn't make/.test(d.why); })());
check("a name J listed counts as his", act({ actor: "claude-bot", allowed: ["claude-bot"] }).action === "merge");
check("no actor is never ours", act({ actor: "" }).action === "waits" && act({ actor: undefined, owner: undefined }).action === "waits");
check("a fork does nothing", act({ fork: true }).action === "nothing");
check("another repository does nothing", act({ repo: "someone/polio" }).action === "nothing");
check("the base branch does nothing", act({ branch: BASE }).action === "nothing");
check("a branch outside claude/ does nothing", act({ branch: "main" }).action === "nothing" && act({ branch: "claude/../x" }).action === "nothing");

// ---- whats-new ------------------------------------------------------------------
const real = readFileSync(join(root, WHATS_NEW), "utf8").replace(/\r\n/g, "\n");
check("the repo's own file: a new entry goes in after the last one and no old line changes", (() => {
  const mine = JSON.parse(real); const top = Math.max(...mine.merges.map((m) => m.merge));
  mine.merges.push({ merge: 1, commit: "lane", at: "2026-11-22T10:00:00-08:00", added: [{ words: "NEW", where: "[data-x]" }], removed: [] });
  const r = M.mergeWhatsNew(real, real, JSON.stringify(mine));
  const kept = real.slice(0, real.lastIndexOf("}", real.lastIndexOf("]")) + 1);
  const got = JSON.parse(r.text).merges;
  return r.text.startsWith(`${kept},\n    {\n      "merge": ${top + 1},\n`) && r.text.endsWith('\n      "removed": []\n    }\n  ]\n}\n') && got.length === mine.merges.length && got.at(-1).merge === top + 1 && got.at(-1).added[0].words === "NEW" && M.mergeWhatsNew(real, real, real).text === real;
})());

const doc = (...merges) => M.formatWhatsNew({ about: "what changed", merges });
const E = (merge, words, extra = {}) => ({ merge, commit: "lane", at: "2026-11-22T10:00:00-08:00", added: [{ words, where: "[data-x]" }], removed: [], ...extra });
const old = [E(142, "clip"), E(143, "stretch")];
const a0 = doc(...old);
const one = doc(...old, E(144, "ONE"));
const two = doc(...old, E(144, "TWO"));
const numbers = (t) => JSON.parse(t).merges.map((m) => m.merge);
const words = (t) => JSON.parse(t).merges.map((m) => m.added[0].words);

const first = M.mergeWhatsNew(a0, a0, one);
check("the first branch in keeps its number and its text", first.text === one && first.changed === false && String(first.numbers) === "144");
const second = M.mergeWhatsNew(a0, first.text, two);
check("the second branch, which also wrote 144, becomes 145", String(numbers(second.text)) === "142,143,144,145" && String(words(second.text)) === "clip,stretch,ONE,TWO" && String(second.numbers) === "145" && second.changed);
const other = M.mergeWhatsNew(a0, M.mergeWhatsNew(a0, a0, two).text, one);
check("the other order gives the other numbers: whoever lands first is 144", String(words(other.text)) === "clip,stretch,TWO,ONE" && String(numbers(other.text)) === "142,143,144,145");
check("settling it twice changes nothing more", M.mergeWhatsNew(first.text, second.text, second.text).text === second.text && M.mergeWhatsNew(first.text, second.text, second.text).changed === false);
check("a branch with two entries gets two numbers, in its order", String(numbers(M.mergeWhatsNew(a0, one, doc(...old, E(144, "TWO"), E(145, "THREE"))).text)) === "142,143,144,145,146");
check("any number a lane writes will do (0, or one already taken)", String(numbers(M.mergeWhatsNew(a0, one, doc(...old, E(0, "TWO"))).text)) === "142,143,144,145" && String(numbers(M.mergeWhatsNew(a0, one, doc(...old, E(142, "TWO"))).text)) === "142,143,144,145");
check("a branch with no entry leaves base's file as it is", M.mergeWhatsNew(a0, one, a0).text === one);
check("base's own edits win over the branch's old copy", (() => { const fixed = doc(E(142, "clip"), E(143, "stretch", { commit: "eb3d84b" }), E(144, "ONE")); const r = M.mergeWhatsNew(a0, fixed, two); return JSON.parse(r.text).merges[1].commit === "eb3d84b" && String(numbers(r.text)) === "142,143,144,145"; })());
check("an old entry the branch edited in place is not added twice", (() => { const edited = doc(E(142, "clip, reworded"), E(143, "stretch"), E(144, "TWO")); const r = M.mergeWhatsNew(a0, one, edited); return String(words(r.text)) === "clip,stretch,ONE,TWO" && String(r.ignored) === "142"; })());
check("a first-ever file needs no ancestor", String(numbers(M.mergeWhatsNew(null, a0, doc(E(1, "NEW"))).text)) === "142,143,144");

// ---- with git for real: a throwaway repo ------------------------------------------
const tmp = mkdtempSync(join(tmpdir(), "auto-merge-"));
const git = (cwd, ...a) => execFileSync("git", a, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const put = (cwd, file, text) => { mkdirSync(dirname(join(cwd, file)), { recursive: true }); writeFileSync(join(cwd, file), text); };
const commit = (cwd, message) => { git(cwd, "add", "-A"); git(cwd, "-c", "user.name=a lane", "commit", "-q", "-m", message); };
const origin = join(tmp, "origin.git"), w = join(tmp, "work");
let calls = [];
try {
  git(tmp, "init", "-q", "--bare", "-b", BASE, origin);
  git(tmp, "clone", "-q", origin, w);
  for (const [k, v] of [["user.name", M.BOT], ["user.email", "t@t"], ["core.autocrlf", "false"], ["commit.gpgsign", "false"]]) git(w, "config", k, v);
  git(w, "checkout", "-q", "-b", BASE);
  put(w, WHATS_NEW, a0);
  put(w, "src/app.ts", "export const a = 1;\n");
  // The checks the workflow runs, as a stand-in: "build" fails when the file red.txt is there.
  put(w, "package.json", JSON.stringify({ name: "t", private: true, scripts: { typecheck: "node -e \"process.exit(0)\"", build: "node -e \"process.exit(require('fs').existsSync('red.txt')?1:0)\"" } }));
  commit(w, "base");
  git(w, "push", "-q", "origin", BASE);

  const branch = (name, file, text, wn, message) => {
    git(w, "checkout", "-q", "-b", name, `origin/${BASE}`);
    put(w, file, text);
    if (wn) put(w, WHATS_NEW, wn);
    commit(w, message);
    git(w, "push", "-q", "origin", name);
  };
  branch("claude/one", "src/one.ts", "export const one = 1;\n", one, msg("You-get: one", "Merge: ready P2"));
  branch("claude/two", "src/two.ts", "export const two = 2;\n", two, msg("Merge: ready P2"));
  branch("claude/clash", "src/app.ts", "export const a = 'clash';\n", null, msg("Merge: ready P2"));
  branch("claude/helper", "helper/x.ts", "export {};\n", null, msg("Merge: ready P2"));
  branch("claude/red", "red.txt", "red\n", null, msg("Merge: ready P3"));
  branch("claude/unmarked", "src/u.ts", "export {};\n", null, "not ready yet");

  // The stand-in for GitHub: PRs by number, every call kept.
  const prs = new Map();
  let landed = null;
  globalThis.fetch = async (url, init = {}) => {
    const path = String(url).replace("https://api.github.com", ""), method = init.method ?? "GET";
    const body = init.body ? JSON.parse(init.body) : undefined;
    calls.push({ method, path, body, auth: init.headers?.Authorization });
    const json = (status, data) => ({ ok: status < 300, status, json: async () => { if (data === undefined) throw new Error("no body"); return data; } });
    let m;
    if (method === "GET" && path.startsWith(`/repos/${REPO}/pulls?`)) return json(200, [...prs.values()].filter((p) => path.includes(encodeURIComponent(p.head.ref))));
    if (method === "POST" && path === `/repos/${REPO}/pulls`) { const number = 600 + prs.size; prs.set(number, { number, state: "open", title: body.title, body: body.body, head: { ref: body.head, repo: { full_name: REPO } }, base: { ref: body.base } }); return json(201, { number }); }
    if (method === "GET" && (m = /\/pulls\/(\d+)$/.exec(path))) { const p = prs.get(Number(m[1])); return json(200, { ...p, head: { ...p.head, sha: git(w, "rev-parse", `origin/${p.head.ref}`) }, mergeable: true, mergeable_state: "clean" }); }
    if (method === "PUT" && (m = /\/pulls\/(\d+)\/merge$/.exec(path))) {
      // What GitHub's merge button does, done in the bare repo's stead.
      const p = prs.get(Number(m[1]));
      git(w, "checkout", "-q", "--detach", `origin/${BASE}`);
      git(w, "merge", "-q", "--no-ff", "-m", `Merge pull request #${p.number}`, body.sha);
      git(w, "push", "-q", "origin", `HEAD:${BASE}`);
      landed = git(w, "rev-parse", "HEAD"); p.state = "closed"; p.merged = true;
      return json(200, { sha: landed, merged: true });
    }
    if (method === "POST" && /\/issues\/\d+\/(labels|comments)$/.test(path)) return json(201, {});
    if (method === "POST" && path.endsWith("/actions/workflows/deploy-check.yml/dispatches")) return json(204, undefined);
    return json(404, { message: "not in the stand-in" });
  };

  const run = async (name, over = {}, at = null) => {
    calls = [];
    process.env.RUNNER_TEMP = mkdtempSync(join(tmp, "run-"));
    process.env.GITHUB_TOKEN = "stand-in-token";
    delete process.env.GITHUB_OUTPUT;
    process.exitCode = 0;
    git(w, "fetch", "-q", "origin");
    git(w, "checkout", "-q", "--detach", at ?? `origin/${name}`);
    const state = await M.prepare(w, { AM_REPO: REPO, AM_FORK: "false", AM_BRANCH: name, AM_ACTOR: "sparkygogo77-spec", AM_OWNER: "sparkygogo77-spec", AM_ALLOWED: "", ...over });
    if (existsSync(join(process.env.RUNNER_TEMP, "auto-merge-state.json"))) await M.finish(w);
    const failed = process.exitCode === 1; process.exitCode = 0;
    git(w, "fetch", "-q", "origin");
    return { state, failed, merged: calls.some((c) => c.method === "PUT"), labels: calls.filter((c) => c.path.endsWith("/labels")).flatMap((c) => c.body.labels), opened: calls.find((c) => c.method === "POST" && c.path.endsWith("/pulls"))?.body };
  };
  const onBase = () => readFileSync(join(w, WHATS_NEW), "utf8");
  const baseNow = () => { git(w, "checkout", "-q", "--detach", `origin/${BASE}`); return onBase(); };

  let r = await run("claude/unmarked");
  check("git: an unmarked push opens nothing and merges nothing", r.state.action === "nothing" && calls.length === 0);

  r = await run("claude/one");
  check("git: a green marked branch is opened, labelled and merged", r.merged && !r.failed && r.labels.includes("auto-merge") && !r.labels.includes("waits-for-J") && r.opened?.base === BASE && r.opened?.head === "claude/one");
  check("git: the PR carries the commit's title and the line for J", r.opened?.title.startsWith("Stretch:") && /^P2\nYou get: one/.test(r.opened?.body ?? ""), JSON.stringify(r.opened));
  const put1 = calls.find((c) => c.method === "PUT");
  check("git: merged as a plain merge of exactly the checked commit", put1?.body.merge_method === "merge" && put1.body.sha === git(w, "rev-parse", "origin/claude/one"));
  check("git: the deploy check is asked for on base after the merge", calls.some((c) => c.path.endsWith("/deploy-check.yml/dispatches") && c.body.ref === BASE) && calls.findIndex((c) => c.path.endsWith("/dispatches")) > calls.findIndex((c) => c.method === "PUT"));
  check("git: every call carries the token and none prints it", calls.every((c) => c.auth === "Bearer stand-in-token"));
  check("git: base has ONE as 144", String(numbers(baseNow())) === "142,143,144");

  r = await run("claude/two");
  check("git: the second branch (it also wrote 144) merges with no hand on it", r.merged && !r.failed);
  check("git: base has both entries, ONE 144 and TWO 145, in the repo's shape", (() => { const t = baseNow(); return String(numbers(t)) === "142,143,144,145" && String(words(t)) === "clip,stretch,ONE,TWO" && M.formatWhatsNew(JSON.parse(t)) === t && !t.includes("<<<<"); })());
  check("git: the branch got base merged in, by a plain push", /^Merge base into claude\/two; whats-new entry renumbered to 145/.test(git(w, "log", "-1", "--format=%s", "origin/claude/two")) && existsSync(join(w, "src/one.ts")) && existsSync(join(w, "src/two.ts")));

  put(w, "src/app.ts", "export const a = 2;\n"); // base moves on in the same file claude/clash changed
  commit(w, "base moves"); git(w, "push", "-q", "origin", `HEAD:${BASE}`);
  const baseBefore = git(w, "rev-parse", `origin/${BASE}`), clashBefore = git(w, "rev-parse", "origin/claude/clash");
  r = await run("claude/clash");
  check("git: a real conflict waits: opened, labelled waits-for-J, never merged", !r.merged && r.labels.includes("waits-for-J") && /conflicts with base in src\/app\.ts/.test(r.state.why), r.state.why);
  check("git: the conflicting branch is left exactly as it was pushed", git(w, "rev-parse", "origin/claude/clash") === clashBefore && git(w, "rev-parse", "HEAD") === clashBefore && git(w, "status", "--porcelain") === "" && git(w, "rev-parse", `origin/${BASE}`) === baseBefore);

  const helperPushed = git(w, "rev-parse", "origin/claude/helper");
  r = await run("claude/helper");
  check("git: a branch touching helper/ is opened and labelled, its checks run, never merged", !r.merged && !r.failed && r.labels.includes("waits-for-J") && /changes the helper/.test(r.state.why) && calls.some((c) => c.path.endsWith("/comments") && /green/.test(c.body.body)));

  const helperTip = git(w, "rev-parse", "origin/claude/helper");
  r = await run("claude/helper", {}, helperPushed);
  check("git: run again from the pushed commit: it carries on from the branch's tip, no second PR", helperTip !== helperPushed && !r.failed && !r.opened && r.state.action === "waits" && r.state.head === helperTip && git(w, "rev-parse", "origin/claude/helper") === helperTip, JSON.stringify(r.state));
  git(w, "checkout", "-q", "--detach", "origin/claude/helper"); put(w, "src/more.ts", "export {};\n"); commit(w, "a lane's later, unmarked push"); git(w, "push", "-q", "origin", "HEAD:claude/helper");
  r = await run("claude/helper", {}, helperPushed);
  check("git: an old run does nothing once the lane has pushed again", r.state.action === "nothing" && calls.length === 0);

  r = await run("claude/red");
  check("git: a red build is never merged and is labelled checks-failed", !r.merged && r.failed && r.labels.includes("checks-failed") && git(w, "rev-parse", `origin/${BASE}`) === baseBefore);

  branch("claude/stranger", "src/s.ts", "export {};\n", null, msg("Merge: ready P3"));
  const strangerBefore = git(w, "rev-parse", "origin/claude/stranger");
  r = await run("claude/stranger", { AM_ACTOR: "stranger" });
  check("git: a stranger's push is opened and labelled; nothing of it is run or changed", !r.merged && !r.failed && r.labels.includes("waits-for-J") && !existsSync(join(process.env.RUNNER_TEMP, "auto-merge-state.json")) && git(w, "rev-parse", "origin/claude/stranger") === strangerBefore);

  check("git: the coordinator's list, with git alone: what is marked ready and not in base, and why", (() => {
    const rows = M.status(w); const by = (b) => rows.find((x) => x.branch === b);
    return by("claude/clash")?.state === "not merged yet" && by("claude/red")?.state === "not merged yet" && by("claude/stranger")?.p === 3 && !by("claude/one") && !by("claude/two") && !by("claude/unmarked") && !by("claude/helper");
  })(), JSON.stringify(M.status(w).map((x) => [x.branch, x.state])));

  // Base moves between the checks and the merge: the round is done again on the new base.
  branch("claude/late", "src/late.ts", "export {};\n", M.mergeWhatsNew(null, baseNow(), doc(E(0, "LATE"))).text, msg("Merge: ready P2"));
  calls = []; process.env.RUNNER_TEMP = mkdtempSync(join(tmp, "run-"));
  git(w, "checkout", "-q", "--detach", "origin/claude/late");
  await M.prepare(w, { AM_REPO: REPO, AM_FORK: "false", AM_BRANCH: "claude/late", AM_ACTOR: "sparkygogo77-spec", AM_OWNER: "sparkygogo77-spec" });
  const other2 = join(tmp, "other"); git(tmp, "clone", "-q", origin, other2);
  for (const [k, v] of [["user.name", "t"], ["user.email", "t@t"], ["core.autocrlf", "false"]]) git(other2, "config", k, v);
  git(other2, "checkout", "-q", BASE);
  put(other2, WHATS_NEW, M.mergeWhatsNew(null, readFileSync(join(other2, WHATS_NEW), "utf8"), doc(E(1, "SNEAKED IN"))).text);
  commit(other2, "another branch lands first"); git(other2, "push", "-q", "origin", BASE);
  await M.finish(w);
  git(w, "fetch", "-q", "origin");
  check("git: base moved under a run: it is brought in again, renumbered, checked again, then merged", (() => { const t = baseNow(); return calls.filter((c) => c.method === "PUT").length === 1 && String(words(t).slice(-2)) === "SNEAKED IN,LATE" && String(numbers(t).slice(-2)) === "146,147" && process.exitCode !== 1; })(), String(words(baseNow())));
  process.exitCode = 0;
} catch (e) {
  check("git: the throwaway repo ran through", false, String(e.stderr ?? e.message).split("\n")[0]);
} finally {
  try { rmSync(tmp, { recursive: true, force: true }); } catch { /* Windows may hold a handle a moment */ }
}

// ---- GitHub answers the merge must refuse -------------------------------------------
const answer = (pull, mergeStatus = 200) => {
  const seen = [];
  const f = async (url, init = {}) => {
    seen.push({ method: init.method ?? "GET", url });
    if ((init.method ?? "GET") === "GET") return { ok: true, status: 200, json: async () => pull };
    return { ok: mergeStatus < 300, status: mergeStatus, json: async () => ({ sha: "merged1", message: "no" }) };
  };
  return { d: { token: "t", fetch: f }, seen };
};
const pull = { state: "open", head: { ref: "claude/x", sha: "abc", repo: { full_name: REPO } }, base: { ref: BASE }, mergeable: true, mergeable_state: "clean" };
const noWait = async () => {};
{
  const ok = answer(pull);
  check("github: an open, clean PR of the branch at the checked commit merges", (await M.mergePr(ok.d, 7, "claude/x", "abc", noWait)).done === "merged");
  const fork = answer({ ...pull, head: { ...pull.head, repo: { full_name: "someone/polio" } } });
  check("github: a fork's PR is never merged", (await M.mergePr(fork.d, 7, "claude/x", "abc", noWait)).done === "held" && !fork.seen.some((c) => c.method === "PUT"));
  const wrongBase = answer({ ...pull, base: { ref: "main" } });
  check("github: a PR into another branch is never merged", (await M.mergePr(wrongBase.d, 7, "claude/x", "abc", noWait)).done === "held" && !wrongBase.seen.some((c) => c.method === "PUT"));
  const movedOn = answer({ ...pull, head: { ...pull.head, sha: "newer" } });
  check("github: a branch that moved since the checks is not merged", (await M.mergePr(movedOn.d, 7, "claude/x", "abc", noWait)).done === "moved" && !movedOn.seen.some((c) => c.method === "PUT"));
  const dirty = answer({ ...pull, mergeable: false, mergeable_state: "dirty" });
  check("github: a conflict is not merged", (await M.mergePr(dirty.d, 7, "claude/x", "abc", noWait)).done === "moved" && !dirty.seen.some((c) => c.method === "PUT"));
  const unknown = answer({ ...pull, mergeable: null });
  check("github: \"don't know yet\" is not merged", (await M.mergePr(unknown.d, 7, "claude/x", "abc", noWait)).done === "held" && !unknown.seen.some((c) => c.method === "PUT"));
  const closed = answer({ ...pull, state: "closed" });
  check("github: a closed PR is not merged", (await M.mergePr(closed.d, 7, "claude/x", "abc", noWait)).done === "held");
  const refused = answer(pull, 403);
  check("github: a refusal (a protected branch, say) is held, not retried by force", (await M.mergePr(refused.d, 7, "claude/x", "abc", noWait)).done === "held" && refused.seen.filter((c) => c.method === "PUT").length === 1);
}

{
  const hits = [];
  const f = async (url, init) => { hits.push([url, init?.method]); return { ok: true }; };
  check("vercel: with no deploy hook set, nothing is called", (await M.askVercel(undefined, f)) === null && (await M.askVercel("", f)) === null && hits.length === 0);
  check("vercel: a deploy hook is called once, by POST, and only if it is Vercel's", (await M.askVercel("https://api.vercel.com/v1/integrations/deploy/prj_x/y", f)) === true && String(hits) === "https://api.vercel.com/v1/integrations/deploy/prj_x/y,POST" && (await M.askVercel("https://elsewhere.example/hook", f)) === null && hits.length === 1);
}

// ---- the workflow file ------------------------------------------------------------------
const yml = readFileSync(join(root, ".github/workflows/auto-merge.yml"), "utf8").replace(/\r\n/g, "\n");
const code = yml.split("\n").filter((l) => !/^\s*#/.test(l)).join("\n");
const on = /\non:\n([\s\S]*?)\n\S/.exec(code)?.[1] ?? "";
check("workflow: it starts on a push and on nothing else", /^\s*push:/m.test(on) && !/pull_request|workflow_run|issue_comment|schedule|workflow_dispatch/.test(on), on);
check("workflow: claude/* branches, never the base branch", on.includes('"claude/**"') && on.includes(`"!${BASE}"`));
check("workflow: three write scopes and no more", (() => { const p = /\npermissions:\n((?:  .*\n)+)/.exec(code)?.[1].split("\n").filter(Boolean).map((l) => l.replace(/#.*/, "").trim()).sort().join(" | "); return p === "actions: write | contents: write | pull-requests: write"; })());
check("workflow: this repo only, not a fork, marked pushes only, with an off switch", ["github.repository == 'sparkygogo77-spec/polio'", "github.event.repository.fork == false", "vars.AUTOMERGE != 'off'", "contains(github.event.head_commit.message, 'Merge: ready P')"].every((s) => code.includes(s)));
check("workflow: the rules run are base's copy, and their absence stops it", code.includes(`ref: ${BASE}\n          path: trusted`) && code.includes("-f trusted/.github/workflows/auto-merge.mjs") && (code.match(/node --experimental-strip-types trusted\/\.github\/workflows\/auto-merge\.mjs/g) ?? []).length === 2 && !/node[^\n]*\bwork\/\.github/.test(code));
check("workflow: every later step waits for \"it is on base\" or for the gate", code.slice(code.indexOf("\n    steps:")).split("\n      - ").slice(3).every((s) => /\n\s+if: steps\.(armed\.outputs\.yes == 'true'|prepare\.outputs\.action == )/.test(`\n      ${s}`)));
check("workflow: no text from the push is pasted into a shell line", (() => { const runs = [...code.matchAll(/\n\s+run: (\|\n(?:\s{10,}.*\n?)+|.*)/g)].map((m) => m[1]); return runs.length >= 4 && runs.every((r) => !r.includes("${{")); })());
check("workflow: no squash, no rebase, no force anywhere", !/squash|rebase|--force|force-with-lease|\+refs|\+HEAD/.test(code + readFileSync(join(root, ".github/workflows/auto-merge.mjs"), "utf8").split("\n").filter((l) => !/^\s*(\*|\/\/|\/\*)/.test(l) && !/never forced/.test(l)).join("\n")));
check("workflow: base's own push still starts the deploy check, which can be asked for by hand", (() => { const d = readFileSync(join(root, ".github/workflows/deploy-check.yml"), "utf8"); return d.includes("workflow_dispatch") && d.includes(`branches: [${BASE}]`); })());

done();
