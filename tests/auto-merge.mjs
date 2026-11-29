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
 *   "merge" of exactly the checked commit and nothing asks for the deploy check (Vercel's answer starts it);
 *   a red build is never merged.
 * - The workflow file: push only, never the base branch, three write scopes,
 *   base's copy of the rules, no commit text pasted into a shell line.
 *
 * Red on the base branch (no auto-merge.mjs), green on claude/automerge.
 *
 *   node tests/auto-merge.mjs
 * - Who builds: Vercel when vercel.json lets it build `ready/*` and it picks
 *   the commit up; then the first run ends without building and Vercel's
 *   answer (a second, short run) merges. A `ready/*` branch pushed by hand, a
 *   forged note, somebody else's deployment, a red build or a moved base never
 *   merge. When Vercel stays silent, GitHub's machine builds as before.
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

// ---- who builds -------------------------------------------------------------------
const vj = (over = {}) => JSON.stringify({ git: { deploymentEnabled: { "**": false, [BASE]: true, "ready/**": true } }, ...over });
check("vercel: the repo's own vercel.json lets Vercel build ready/* and still builds no other branch but base", (() => { const text = readFileSync(join(root, "vercel.json"), "utf8"); const on = JSON.parse(text).git.deploymentEnabled; return M.vercelBuilds(text, [], "") === "" && on["**"] === false && on[BASE] === true && Object.keys(on).length === 3; })());
check("vercel: without the ready/** line GitHub's machine builds", /does not let Vercel build/.test(M.vercelBuilds(JSON.stringify({ git: { deploymentEnabled: { "**": false, [BASE]: true } } }), [], "")));
check("vercel: with ready/** allowed and nothing overridden, Vercel's build stands in", M.vercelBuilds(vj(), ["src/a.ts", WHATS_NEW], "export default {}") === "");
check("vercel: no vercel.json, or one that is not JSON, means GitHub's machine", M.vercelBuilds(null, [], "") !== "" && M.vercelBuilds("{", [], "") !== "");
check("vercel: a build, install or ignore command in vercel.json means GitHub's machine", ["buildCommand", "installCommand", "ignoreCommand"].every((k) => M.vercelBuilds(vj({ [k]: "true" }), [], "").includes(k)));
check("vercel: a branch that changes vercel.json, next.config or tsconfig is built on GitHub's machine", ["vercel.json", "next.config.ts", "next.config.mjs", "tsconfig.json", "tsconfig.build.json"].every((file) => M.vercelBuilds(vj(), ["src/a.ts", file], "").includes(file)) && M.vercelBuilds(vj(), ["docs/next.config.ts", "src/vercel.json.md"], "") === "");
check("vercel: a next.config that switches the type check off means GitHub's machine", /type check off/.test(M.vercelBuilds(vj(), [], "typescript: { ignoreBuildErrors: true }")));
check("vercel: the real next.config leaves the type check on", !/ignoreBuildErrors/.test(readFileSync(join(root, "next.config.ts"), "utf8")));
check("vercel: claude/x is handed over as ready/x", M.readyRef("claude/stretch") === "ready/stretch" && M.readyRef("claude/a/b") === "ready/a/b");

{
  const S = "a".repeat(40);
  const V = { login: "vercel[bot]" };
  const gh = (deps, statuses) => ({ token: "t", fetch: async (url) => ({ ok: true, status: 200, json: async () => (String(url).includes("/statuses") ? statuses[Number(/deployments\/(\d+)/.exec(url)[1])] ?? [] : deps) }) });
  const dep = (id, creator = V, sha = S) => ({ id, sha, creator });
  const st = (state, creator = V, extra = {}) => ({ state, creator, ...extra });
  check("vercel answer: no deployment of the commit is \"none\"", (await M.vercelVerdict(gh([], {}), S)).state === "none");
  check("vercel answer: still building is \"pending\"", (await M.vercelVerdict(gh([dep(1)], { 1: [st("in_progress"), st("pending")] }), S)).state === "pending" && (await M.vercelVerdict(gh([dep(1)], { 1: [] }), S)).state === "pending");
  check("vercel answer: a build that succeeded is green, also once GitHub has marked it inactive", (await M.vercelVerdict(gh([dep(1)], { 1: [st("inactive"), st("success"), st("pending")] }), S)).state === "green");
  check("vercel answer: a failed build is red, with Vercel's page", (await M.vercelVerdict(gh([dep(1)], { 1: [st("failure", V, { log_url: "https://vercel.com/j/polio/abc" })] }), S)).state === "red" && (await M.vercelVerdict(gh([dep(1)], { 1: [st("failure", V, { log_url: "https://vercel.com/j/polio/abc" })] }), S)).url === "https://vercel.com/j/polio/abc" && (await M.vercelVerdict(gh([dep(1)], { 1: [st("error", V, { log_url: "https://elsewhere.example/x" })] }), S)).url === "");
  check("vercel answer: a deployment or a status somebody else wrote does not count", (await M.vercelVerdict(gh([dep(1, { login: "stranger" })], { 1: [st("success", { login: "stranger" })] }), S)).state === "none" && (await M.vercelVerdict(gh([dep(1)], { 1: [st("success", { login: "github-actions[bot]" })] }), S)).state === "pending");
  check("vercel answer: a deployment of another commit does not count", (await M.vercelVerdict(gh([dep(1, V, "b".repeat(40))], { 1: [st("success")] }), S)).state === "none");
  const note = (login, o) => ({ user: { login }, body: `x\n\n<!-- auto-merge:checked ${JSON.stringify(o)} -->` });
  const good = { sha: S, action: "merge", base: "b".repeat(40), marked: "c".repeat(40), round: 1, branch: "claude/x" };
  const notes = (rows) => ({ token: "t", fetch: async () => ({ ok: true, status: 200, json: async () => rows }) });
  check("the note: this workflow's own note for the commit is read", (await M.readApproval(notes([note("github-actions[bot]", good)]), 7, S))?.action === "merge");
  check("the note: the same words written by anyone else are not a note", (await M.readApproval(notes([note("sparkygogo77-spec", good), note("stranger", good)]), 7, S)) === null);
  check("the note: a note for another commit, or a bent one, is not a note", (await M.readApproval(notes([note("github-actions[bot]", { ...good, sha: "d".repeat(40) }), note("github-actions[bot]", { ...good, branch: "main" }), note("github-actions[bot]", { ...good, action: "force" }), note("github-actions[bot]", { ...good, marked: "HEAD; rm" })]), 7, S)) === null);
}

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
  branch("claude/helper", "helper/merge/x.ts", "export {};\n", null, msg("Merge: ready P2"));
  branch("claude/red", "red.txt", "red\n", null, msg("Merge: ready P3"));
  branch("claude/unmarked", "src/u.ts", "export {};\n", null, "not ready yet");

  // The stand-in for GitHub: PRs by number, every call kept.
  const prs = new Map();
  const comments = new Map();   // PR number -> the comments on it
  const built = new Map();      // commit -> what Vercel's stand-in says of it
  let vercel = "off";           // what it says of any other commit a ready/* branch is at: off | pending | green | red
  const deployments = [];
  const readyNow = () => git(origin, "for-each-ref", "--format=%(refname) %(objectname)", "refs/heads/ready").split("\n").filter(Boolean).map((l) => ({ ref: l.split(" ")[0], object: { sha: l.split(" ")[1] } }));
  const bot = { login: M.VERCEL_BOT };
  let landed = null;
  globalThis.fetch = async (url, init = {}) => {
    const path = String(url).replace("https://api.github.com", ""), method = init.method ?? "GET";
    const body = init.body ? JSON.parse(init.body) : undefined;
    calls.push({ method, path, body, auth: init.headers?.Authorization });
    const json = (status, data) => ({ ok: status < 300, status, json: async () => { if (data === undefined) throw new Error("no body"); return data; } });
    let m;
    if (method === "GET" && path.startsWith(`/repos/${REPO}/pulls?`)) return json(200, [...prs.values()].filter((p) => p.state === "open" && path.endsWith(`:${encodeURIComponent(p.head.ref)}`)));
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
    if (method === "POST" && (m = /\/issues\/(\d+)\/comments$/.exec(path))) { comments.set(Number(m[1]), [...(comments.get(Number(m[1])) ?? []), { user: { login: M.ROBOT }, body: body.body }]); return json(201, {}); }
    if (method === "GET" && (m = /\/issues\/(\d+)\/comments\?/.exec(path))) return json(200, path.endsWith("page=1") ? comments.get(Number(m[1])) ?? [] : []);
    if (method === "POST" && /\/issues\/\d+\/labels$/.test(path)) return json(201, {});
    if (method === "GET" && path === `/repos/${REPO}/git/ref/heads/${BASE}`) return json(200, { object: { sha: git(origin, "rev-parse", BASE) } });
    if (method === "GET" && path === `/repos/${REPO}/git/matching-refs/heads/ready/`) return json(200, readyNow());
    if (method === "DELETE" && (m = /\/git\/refs\/(heads\/ready\/.+)$/.exec(path))) { try { git(origin, "update-ref", "-d", `refs/${m[1]}`); } catch { /* not there */ } return json(204, undefined); }
    if (method === "GET" && (m = /\/deployments\?sha=([0-9a-f]{40})/.exec(path))) {
      const sha = m[1];
      if (!built.has(sha) && (vercel === "off" || !readyNow().some((r) => r.object.sha === sha))) return json(200, []);
      if (!deployments.includes(sha)) deployments.push(sha);
      return json(200, [{ id: deployments.indexOf(sha) + 1, sha, creator: bot }]);
    }
    if (method === "GET" && (m = /\/deployments\/(\d+)\/statuses/.exec(path))) {
      const says = built.get(deployments[Number(m[1]) - 1]) ?? vercel;
      return json(200, says === "green" ? [{ state: "success", creator: bot }, { state: "pending", creator: bot }] : says === "red" ? [{ state: "failure", creator: bot, log_url: "https://vercel.com/j/polio/red" }] : [{ state: "pending", creator: bot }]);
    }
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
  check("git: nothing asks for the deploy check after the merge (Vercel's answer starts it)", !calls.some((c) => c.path.endsWith("/dispatches")));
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

  // ---- Vercel builds; GitHub's machine only reads the answer ----------------------------
  const still = async () => {};
  const ready = (name) => readyNow().find((x) => x.ref === `refs/heads/ready/${name}`)?.object.sha ?? null;
  const tipOf = (name) => { git(w, "fetch", "-q", "origin"); return git(w, "rev-parse", `origin/${name}`); };
  const baseMoves = (file) => { git(w, "fetch", "-q", "origin"); git(w, "checkout", "-q", "--detach", `origin/${BASE}`); put(w, file, "export {};\n"); commit(w, `base moves: ${file}`); git(w, "push", "-q", "origin", `HEAD:${BASE}`); git(w, "fetch", "-q", "origin"); };
  const labelsOf = () => calls.filter((c) => c.path.endsWith("/labels")).flatMap((c) => c.body.labels);
  const puts = () => calls.filter((c) => c.method === "PUT");
  const said = (re) => calls.some((c) => c.method === "POST" && c.path.endsWith("/comments") && re.test(c.body.body));
  // The first run (a marked push), then the build steps only if it asked for them.
  const go = async (name, over = {}, at = null) => {
    calls = [];
    process.env.RUNNER_TEMP = mkdtempSync(join(tmp, "run-"));
    process.exitCode = 0;
    git(w, "fetch", "-q", "origin");
    git(w, "checkout", "-q", "--detach", at ?? `origin/${name}`);
    const state = await M.prepare(w, { AM_REPO: REPO, AM_FORK: "false", AM_BRANCH: name, AM_ACTOR: "sparkygogo77-spec", AM_OWNER: "sparkygogo77-spec", AM_ALLOWED: "", ...over }, { wait: still });
    const onGithub = existsSync(join(process.env.RUNNER_TEMP, "auto-merge-state.json"));
    if (onGithub) await M.finish(w);
    const failed = process.exitCode === 1; process.exitCode = 0;
    return { state, onGithub, failed, merged: puts().length > 0, labels: labelsOf() };
  };
  // The second run (Vercel's answer for a commit).
  const answer = async (sha) => {
    calls = [];
    process.exitCode = 0;
    const r = await M.result({ AM_SHA: sha }, { wait: still });
    const failed = process.exitCode === 1; process.exitCode = 0;
    return { ...r, failed, merged: puts().length > 0, labels: labelsOf() };
  };
  const fresh = (name, file = `src/${name.replace(/\W/g, "-")}.ts`, message = msg("Merge: ready P2")) => { git(w, "fetch", "-q", "origin"); branch(name, file, "export {};\n", null, message); return git(w, "rev-parse", "HEAD"); };

  // J's one change: vercel.json lets Vercel build ready/* (and the repo's case check exists).
  git(w, "fetch", "-q", "origin"); git(w, "checkout", "-q", "--detach", `origin/${BASE}`);
  put(w, "vercel.json", vj());
  put(w, "tests/no-case-clash.mjs", "import { existsSync } from 'node:fs';\nprocess.exit(existsSync('CLASH.txt') ? 1 : 0);\n");
  commit(w, "vercel.json: Vercel builds ready/*"); git(w, "push", "-q", "origin", `HEAD:${BASE}`);

  vercel = "off";
  fresh("claude/v-silent");
  r = await go("claude/v-silent");
  check("vercel: allowed but silent: after a short look GitHub's machine builds, and it merges", r.onGithub && r.merged && !r.failed && /did not start a build/.test(r.state.because) && ready("v-silent") === null, JSON.stringify(r.state));

  vercel = "pending";
  fresh("claude/v-green");
  r = await go("claude/v-green");
  const green = tipOf("claude/v-green");
  check("vercel: picked up: the first run ends there: no build on GitHub's machine, nothing merged", r.state.build === "vercel" && !r.onGithub && !r.merged && !r.failed && r.labels.includes("auto-merge"), JSON.stringify(r.state));
  check("vercel: the checked commit, and only it, is what Vercel was handed", ready("v-green") === green && r.state.head === green);
  check("vercel: the first run leaves its note for exactly that commit", (comments.get(r.state.pr) ?? []).some((c) => c.user.login === M.ROBOT && c.body.includes(`"sha":"${green}"`) && c.body.includes('"action":"merge"')));
  let a = await answer(green);
  check("vercel: an answer that is not in yet merges nothing", a.done === "nothing" && !a.merged && ready("v-green") === green);
  built.set(green, "green");
  a = await answer(green);
  check("vercel: green: the second run merges exactly that commit, as a plain merge", a.done === "merged" && !a.failed && puts().length === 1 && puts()[0].body.sha === green && puts()[0].body.merge_method === "merge");
  check("vercel: after the merge ready/* is taken away and nothing asks for the deploy check", !calls.some((c) => c.path.endsWith("/dispatches")) && ready("v-green") === null && said(/green on Vercel/));
  check("vercel: the second run reads and writes with the token only, and checks out nothing", calls.every((c) => c.auth === "Bearer stand-in-token"));
  a = await answer(green);
  check("vercel: the same answer a second time does nothing", a.done === "nothing" && calls.every((c) => c.method === "GET"));
  a = await answer("f".repeat(40));
  check("vercel: an answer for a commit no ready/* branch is at does nothing", a.done === "nothing" && calls.every((c) => c.method === "GET"));
  a = await answer("not a commit; rm -rf");
  check("vercel: an answer with no commit in it asks GitHub nothing", a.done === "nothing" && calls.length === 0);

  // Somebody with push rights makes a ready/* branch by hand, with a green build and a forged note.
  const hand = fresh("claude/v-hand");
  prs.set(700, { number: 700, state: "open", title: "by hand", body: "", head: { ref: "claude/v-hand", repo: { full_name: REPO } }, base: { ref: BASE } });
  comments.set(700, [{ user: { login: "stranger" }, body: `<!-- auto-merge:checked ${JSON.stringify({ sha: hand, action: "merge", base: git(origin, "rev-parse", BASE), marked: hand, round: 1, branch: "claude/v-hand" })} -->` }]);
  git(w, "push", "-q", "origin", `${hand}:refs/heads/ready/v-hand`);
  built.set(hand, "green");
  a = await answer(hand);
  check("vercel: a ready/* branch pushed by hand, green and with a forged note, merges nothing", a.done === "nothing" && !a.merged && /did not hand/.test(a.why), a.why);
  prs.get(700).state = "closed"; git(origin, "update-ref", "-d", "refs/heads/ready/v-hand");

  fresh("claude/v-red");
  r = await go("claude/v-red");
  const redSha = tipOf("claude/v-red"); built.set(redSha, "red");
  a = await answer(redSha);
  check("vercel: red: never merged, labelled checks-failed, Vercel's page on the PR", a.done === "red" && !a.merged && a.failed && a.labels.includes("checks-failed") && said(/vercel\.com\/j\/polio\/red/) && ready("v-red") === null);

  fresh("claude/v-helper", "helper/merge/y.ts");
  r = await go("claude/v-helper");
  const waitSha = tipOf("claude/v-helper"); built.set(waitSha, "green");
  a = await answer(waitSha);
  check("vercel: a branch that waits for J is built by Vercel too, told green, and never merged", r.state.action === "waits" && r.state.build === "vercel" && r.labels.includes("waits-for-J") && a.done === "waits" && !a.merged && said(/Still waits for J/) && ready("v-helper") === null);

  const lane = fresh("claude/v-moved");
  r = await go("claude/v-moved");
  const one1 = tipOf("claude/v-moved");
  baseMoves("src/moved-under.ts");
  built.set(one1, "green");
  a = await answer(one1);
  check("vercel: base moved while Vercel built: not merged; the round is asked for again from the lane's commit", a.done === "again" && !a.merged && !a.failed && a.marked === lane && a.round === 2 && a.branch === "claude/v-moved", JSON.stringify(a));
  r = await go("claude/v-moved", { AM_ROUND: "2" }, a.marked);
  const two2 = tipOf("claude/v-moved");
  check("vercel: the second round brings the new base in and hands Vercel the new commit", r.state.round === 2 && r.state.build === "vercel" && two2 !== one1 && ready("v-moved") === two2 && !r.merged && existsSync(join(w, "src/moved-under.ts")), JSON.stringify(r.state));
  a = await answer(one1);
  check("vercel: the old commit's answer, arriving late, merges nothing", a.done === "nothing" && !a.merged);
  built.set(two2, "green");
  a = await answer(two2);
  check("vercel: the new commit's green answer merges it", a.done === "merged" && puts()[0]?.body.sha === two2);

  fresh("claude/v-round");
  r = await go("claude/v-round", { AM_ROUND: "3" });
  const third = tipOf("claude/v-round"); baseMoves("src/moved-again.ts"); built.set(third, "green");
  a = await answer(third);
  check("vercel: base moving for a third round gives up: labelled waits-for-J, not merged", a.done === "held" && !a.merged && a.failed && a.labels.includes("waits-for-J") && ready("v-round") === null);

  const lateLane = fresh("claude/v-pushed");
  r = await go("claude/v-pushed");
  git(w, "checkout", "-q", "--detach", "origin/claude/v-pushed"); put(w, "src/later.ts", "export {};\n"); commit(w, "a lane's later, unmarked push"); git(w, "push", "-q", "origin", "HEAD:claude/v-pushed");
  built.set(lateLane, "green");
  a = await answer(lateLane);
  check("vercel: the lane pushed again while Vercel built: the old green answer merges nothing", !a.merged && !a.failed && a.done === "gone", JSON.stringify(a));

  fresh("claude/v-config", "next.config.ts");
  r = await go("claude/v-config");
  check("vercel: a branch that changes next.config is built on GitHub's machine, never handed to Vercel", r.onGithub && r.merged && /next\.config\.ts/.test(r.state.because) && ready("v-config") === null && !said(/Vercel is building/));

  fresh("claude/v-chosen");
  r = await go("claude/v-chosen", { AM_BUILD: "github" });
  check("vercel: the variable AUTOMERGE_BUILD = github sends every build to GitHub's machine", r.onGithub && r.merged && ready("v-chosen") === null);

  fresh("claude/v-clash", "CLASH.txt");
  r = await go("claude/v-clash");
  check("vercel: the case check Vercel does not repeat still runs first; red is never handed over", !r.onGithub && !r.merged && r.failed && r.labels.includes("checks-failed") && ready("v-clash") === null && r.state.done === "red");

  const again = fresh("claude/v-again"); built.set(again, "green");
  process.env.AM_DEPLOY_CHECK = "ask";
  r = await go("claude/v-again");
  delete process.env.AM_DEPLOY_CHECK;
  check("vercel: a commit Vercel already built green merges in the first run", r.state.done === "merged" && !r.onGithub && r.merged && puts()[0].body.sha === again && ready("v-again") === null);
  check("vercel: AUTOMERGE_DEPLOY_CHECK = ask: the deploy check is asked for on base, after the merge", calls.some((c) => c.path.endsWith("/deploy-check.yml/dispatches") && c.body.ref === BASE) && calls.findIndex((c) => c.path.endsWith("/dispatches")) > calls.findIndex((c) => c.method === "PUT"));

  fresh("claude/v-stranger");
  r = await go("claude/v-stranger", { AM_ACTOR: "stranger" });
  check("vercel: a stranger's push is never handed to Vercel", !r.merged && !r.onGithub && r.labels.includes("waits-for-J") && ready("v-stranger") === null && !said(/Vercel is building/));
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
const jobs = code.slice(code.indexOf("\njobs:")).split(/\n  (?=[a-z-]+:\n    if:)/).slice(1);
const steps = (job) => job.slice(job.indexOf("\n    steps:")).split("\n      - ").slice(1);
const count = (text) => code.split(text).length - 1;
check("workflow: it starts on a push and on Vercel's answer, and on nothing else", /^\s*push:/m.test(on) && /^\s*deployment_status:/m.test(on) && !/pull_request|workflow_run|issue_comment|schedule|workflow_dispatch|repository_dispatch|^\s*status:/m.test(on), on);
check("workflow: claude/* branches, never the base branch", on.includes('"claude/**"') && on.includes(`"!${BASE}"`));
check("workflow: three write scopes, one read scope, and no more", (() => { const p = /\npermissions:\n((?:  .*\n)+)/.exec(code)?.[1].split("\n").filter(Boolean).map((l) => l.replace(/#.*/, "").trim()).sort().join(" | "); return p === "actions: write | contents: write | deployments: read | pull-requests: write"; })());
check("workflow: two jobs, each for one event, this repo only, not a fork, with the off switch", jobs.length === 2 && jobs[0].includes("github.event_name == 'push'") && jobs[1].includes("github.event_name == 'deployment_status'") && jobs.every((j) => ["github.repository == 'sparkygogo77-spec/polio'", "github.event.repository.fork == false", "vars.AUTOMERGE != 'off'"].every((t) => j.slice(0, j.indexOf("runs-on")).includes(t))));
check("workflow: a push starts a machine only when marked", jobs[0].slice(0, jobs[0].indexOf("runs-on")).includes("contains(github.event.head_commit.message, 'Merge: ready P')"));
check("workflow: Vercel's answer starts a machine only for a finished build outside Production", (() => { const top = jobs[1].slice(0, jobs[1].indexOf("runs-on")); return top.includes(`contains(fromJSON('["success","failure","error"]'), github.event.deployment_status.state)`) && top.includes("!startsWith(github.event.deployment.environment, 'Production')"); })());
check("workflow: the rules run are base's copy in both jobs, and their absence stops it", count(`ref: ${BASE}\n          path: trusted`) === 2 && count("-f trusted/.github/workflows/auto-merge.mjs") === 2 && count("node --experimental-strip-types trusted/.github/workflows/auto-merge.mjs") === 5 && !/node[^\n]*\bwork\/\.github/.test(code) && jobs.every((j) => /^Base's own copy of the rules/.test(steps(j)[0].replace("name: ", "")) && steps(j)[1].includes("id: armed")));
check("workflow: every later step waits for \"it is on base\", for the gate, or for the note", jobs.every((j) => steps(j).slice(2).every((x) => /\n\s+if: steps\.(armed\.outputs\.yes == 'true'|prepare\.outputs\.build == 'github'|result\.outputs\.again == 'true')\n/.test(`\n      ${x}`))));
check("workflow: install, type check and build run on GitHub's machine only when Vercel did not build", (() => { const heavy = jobs.flatMap(steps).filter((x) => /npm ci|auto-merge\.mjs finish|actions\/cache/.test(x)); return heavy.length === 6 && heavy.every((x) => x.includes("if: steps.prepare.outputs.build == 'github'")); })());
check("workflow: no job sits and waits for a build", !/\bsleep\b|gh run watch|wait-for|while |until /.test(code));
check("workflow: the second job's commit comes from the event and reaches the script by env only", jobs[1].includes("AM_SHA: ${{ github.event.deployment.sha }}") && !jobs[1].includes("github.actor"));
check("workflow: the round done again acts as the owner only after the note was read", (() => { const x = steps(jobs[1]).find((y) => y.includes("AM_ROUND")); return !!x && x.includes("if: steps.result.outputs.again == 'true'") && x.includes("AM_ACTOR: ${{ github.repository_owner }}") && x.includes("AM_BRANCH: ${{ steps.result.outputs.branch }}"); })());
check("workflow: no text from the push or the event is pasted into a shell line", (() => { const runs = [...code.matchAll(/\n\s+run: (\|\n(?:\s{10,}.*\n?)+|.*)/g)].map((m) => m[1]); return runs.length >= 9 && runs.every((r) => !r.includes("${{")); })());
check("workflow: no squash, no rebase, no force anywhere", !/squash|rebase|--force|force-with-lease|\+refs|\+HEAD/.test(code + readFileSync(join(root, ".github/workflows/auto-merge.mjs"), "utf8").split("\n").filter((l) => !/^\s*(\*|\/\/|\/\*)/.test(l) && !/never forced/.test(l)).join("\n")));
{
  const d = readFileSync(join(root, ".github/workflows/deploy-check.yml"), "utf8").split("\n").filter((l) => !/^\s*#/.test(l)).join("\n");
  const top = d.slice(d.indexOf("jobs:"), d.indexOf("runs-on"));
  check("deploy check: starts from Vercel's answer or by hand, never from a push", /\non:\n  deployment_status:\n  workflow_dispatch:/.test(d) && !/\n  push:/.test(d));
  check("deploy check: a machine starts only for a ready Production deployment (or by hand)", top.includes("github.event_name == 'workflow_dispatch'") && top.includes("github.event.deployment_status.state == 'success'") && top.includes("startsWith(github.event.deployment.environment, 'Production')"));
  check("deploy check: it asks about the deployed commit, and no text from the event is pasted into a shell line", d.includes("DEPLOY_SHA: ${{ github.event.deployment.sha || github.sha }}") && [...d.matchAll(/\n\s+run: (\|\n(?:\s{10,}.*\n?)+|.*)/g)].every((m) => !m[1].includes("${{")));
  check("deploy check: one fixed Playwright, the lock file's, and the browser kept between runs", (() => { const v = /PLAYWRIGHT_VERSION: (\S+)/.exec(d)?.[1]; const lock = JSON.parse(readFileSync(join(root, "package-lock.json"), "utf8")).packages["node_modules/playwright-core"].version; return v === lock && !d.includes("@latest") && d.includes("actions/cache@v4") && d.includes("~/.cache/ms-playwright") && d.includes("env.PLAYWRIGHT_VERSION"); })());
  check("deploy check: a stale run is cut short and reads only", /timeout-minutes: [1-9]\n/.test(d) && d.includes("cancel-in-progress: true") && /permissions:\n  contents: read\n/.test(d) && !/: write/.test(d));
}

done();
