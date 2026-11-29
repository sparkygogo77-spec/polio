/**
 * The auto merge: what `.github/workflows/auto-merge.yml` runs.
 *
 * A lane that has finished says so with git alone: the last commit it pushes
 * carries the line `Merge: ready P2` (or P1, P3). Nothing else is sent to
 * anyone. This file then decides, on GitHub's own machine:
 *
 *   nothing  the push is not marked, or is not a `claude/*` branch of this repo
 *   waits    the PR is opened and labelled `waits-for-J`, never merged
 *            (helper/merge/gate.ts: since J's "Nothing waits", 28 Nov, only a branch his own agents didn't make, or one that conflicts with base)
 *   merge    base is merged into the branch (the whats-new entry renumbered),
 *            the type check and the production build run, and the PR is merged
 *            with a plain merge commit: never a squash, never by force
 *
 * Who builds (22 Nov, J: "could we make the merges take less minutes"): the
 * build is Vercel's when Vercel will do it, because Vercel's machine time is
 * not GitHub's. The checked commit is pushed to `ready/<name>`, the run ENDS
 * (a run that waits is billed for waiting), and Vercel's answer starts a second
 * short run (`result`) that merges. When Vercel does not pick the commit up,
 * or the branch touches what decides what a build checks, the type check and
 * the build run on GitHub's machine as before (`finish`).
 *
 * It lives beside the workflow (GitHub reads only .yml files there) so the gate
 * guards it: a branch that changes anything under `.github/` waits for J.
 * The workflow always runs BASE's copy of this file and of the gate, never the
 * pushed branch's own.
 *
 * Pure parts first (the test imports them: tests/auto-merge.mjs), then git,
 * then GitHub (fetch is passed in; the token is never printed), then the
 * commands the workflow calls: `prepare`, `finish` and `result`.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, appendFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { waitsForJ } from "../../helper/merge/gate.ts";
import { prFor, REPO, BASE } from "../../helper/merge/github.ts";

export { REPO, BASE };
export const WHATS_NEW = "src/data/whats-new.json";
export const LABEL_AUTO = "auto-merge";
export const LABEL_WAITS = "waits-for-J";
export const LABEL_RED = "checks-failed";
/** The branches Vercel builds: only this workflow pushes them, one per checked commit. */
export const READY = "ready/";
export const readyRef = (branch) => `${READY}${String(branch).replace(/^claude\//, "")}`;
/** Who must have made a deployment for it to count as Vercel's answer. */
export const VERCEL_BOT = "vercel[bot]";
/** Who this workflow's own comments are written by (nobody else can write as it). */
export const ROBOT = "github-actions[bot]";
const SHA = /^[0-9a-f]{40}$/;
const BRANCH = /^claude\/[A-Za-z0-9._\/-]+$/;

// ---- the ready marker -------------------------------------------------------

/**
 * The marker a lane writes in its last commit message, on a line of its own:
 *
 *   Merge: ready P2
 *   Only-you: yes            (optional: the branch adds a Builder control)
 *   You-get: <one plain line for J>   (optional)
 *
 * Null when the message carries no marker.
 */
export function readMarker(message) {
  const text = String(message ?? "").replace(/\r/g, "");
  const m = /^Merge:[ \t]*ready[ \t]+P([123])[ \t]*$/im.exec(text);
  if (!m) return null;
  const line = (name) => new RegExp(`^${name}:[ \\t]*(.+?)[ \\t]*$`, "im").exec(text)?.[1] ?? "";
  return {
    p: Number(m[1]),
    onlyYou: /^(yes|true|1)$/i.test(line("Only-you")),
    youGet: line("You-get"),
    title: text.split("\n")[0].trim().slice(0, 200) || "(no title)",
  };
}

// ---- the gate ---------------------------------------------------------------

/** Paths that wait for J on top of helper/merge/gate.ts's own list. 🚦 GATE (J, 28 Nov: "Nothing waits"): none. */
export const ALSO_ASK_FIRST = [];

/**
 * What to do with a push.
 * `x`: { repo, fork, branch, actor, owner, allowed: string[], message, files: string[] }
 * Returns { action: "nothing" | "waits" | "merge", why, marker, ours }.
 * `ours`: the push came from the repository's owner (or a name J listed in
 * the AUTOMERGE_ACTORS variable). Anyone else's branch waits, and none of its
 * code is run.
 */
export function decide(x) {
  const nothing = (why) => ({ action: "nothing", why, marker: null });
  if (x.repo !== REPO || x.fork === true) return nothing("not this repository");
  if (typeof x.branch !== "string" || !BRANCH.test(x.branch) || x.branch.includes("..")) return nothing("not a claude/* branch");
  if (x.branch === BASE) return nothing("the base branch itself");
  const marker = readMarker(x.message);
  if (!marker) return nothing("the last commit is not marked ready");
  const ours = typeof x.actor === "string" && x.actor !== "" && (x.actor === x.owner || (x.allowed ?? []).includes(x.actor));
  const files = x.files ?? [];
  let why = waitsForJ({ ours, p: marker.p, onlyYou: marker.onlyYou, files });
  if (!why) {
    for (const f of files) {
      const hit = ALSO_ASK_FIRST.find((a) => a.test.test(f));
      if (hit) { why = `${hit.why} (${f})`; break; }
    }
  }
  return why ? { action: "waits", why, marker, ours } : { action: "merge", why: "", marker, ours };
}

// ---- who builds ---------------------------------------------------------------

/**
 * May Vercel's build stand in for `npm run typecheck` + `npm run build` here?
 * "" when it may; otherwise the reason, and GitHub's machine does both itself.
 *
 * Vercel runs the same `npm run build`, and `next build` type-checks every
 * file tsconfig names (the same list `tsc --noEmit` reads) unless told not to.
 * So it stands in only when vercel.json lets it build `ready/*` and overrides
 * no command, next.config does not switch the type check off, and the branch
 * changes none of the files that decide those things.
 */
export function vercelBuilds(vercelJson, files = [], nextConfig = "") {
  let v;
  try { v = JSON.parse(vercelJson ?? ""); } catch { return "there is no vercel.json to read"; }
  const on = v?.git?.deploymentEnabled;
  if (!(on && typeof on === "object" && on[`${READY}**`] === true)) return `vercel.json does not let Vercel build ${READY}* branches`;
  for (const k of ["buildCommand", "installCommand", "ignoreCommand"]) if (v[k] != null) return `vercel.json sets ${k}`;
  const touched = files.find((f) => /^(vercel\.json|next\.config\.[cm]?[jt]s|tsconfig[^/]*\.json)$/i.test(f));
  if (touched) return `the branch changes ${touched}, which decides what a build checks`;
  if (/ignoreBuildErrors/.test(nextConfig ?? "")) return "next.config switches the type check off in builds";
  return "";
}

// ---- whats-new: entries that cannot clash -------------------------------------

const one = (o) => `{ ${Object.entries(o).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(", ")} }`;
const list = (a) => (Array.isArray(a) && a.length ? `[\n${a.map((o) => `        ${one(o)}`).join(",\n")}\n      ]` : "[]");

/** The file as the repo writes it: one added or removed thing per line. */
export function formatWhatsNew(doc) {
  const entry = (e) => {
    const rows = Object.entries(e).map(([k, v]) => `      ${JSON.stringify(k)}: ${k === "added" || k === "removed" ? list(v) : JSON.stringify(v)}`);
    return `    {\n${rows.join(",\n")}\n    }`;
  };
  const top = Object.entries(doc).map(([k, v]) => (k === "merges" ? `  "merges": [\n${v.map(entry).join(",\n")}\n  ]` : `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`));
  return `{\n${top.join(",\n")}\n}\n`;
}

/** An entry without its number: what makes it this entry and no other. */
const sameAs = (e) => { const { merge: _n, ...rest } = e; return JSON.stringify(rest); };

/**
 * Three texts of src/data/whats-new.json in, one out:
 *   ancestor  where the branch left base (null when the file was not there)
 *   base      base now
 *   branch    the branch now
 * Every entry base has is kept, as base has it. Each entry the branch added is
 * put after them and numbered on from base's highest, in the branch's order.
 * So two branches that both wrote "merge 144" come out as 144 and 145, whichever
 * lands first. An old entry the branch edited in place is left as base has it
 * (named in `ignored`).
 */
export function mergeWhatsNew(ancestor, base, branch) {
  const A = ancestor ? JSON.parse(ancestor) : { merges: [] };
  const B = JSON.parse(base);
  const H = JSON.parse(branch);
  const inA = new Set((A.merges ?? []).map(sameAs));
  const inB = new Set((B.merges ?? []).map(sameAs));
  const inH = new Set((H.merges ?? []).map(sameAs));
  const aByNumber = new Map((A.merges ?? []).map((e) => [e.merge, e]));
  const added = [], ignored = [];
  for (const e of H.merges ?? []) {
    const k = sameAs(e);
    if (inA.has(k) || inB.has(k)) continue;
    const was = aByNumber.get(e.merge);
    if (was && !inH.has(sameAs(was))) { ignored.push(e.merge); continue; }
    added.push(e);
  }
  let n = Math.max(0, ...(B.merges ?? []).map((e) => Number(e.merge) || 0));
  const numbers = [];
  const merges = [...(B.merges ?? []), ...added.map((e) => { n += 1; numbers.push(n); return { ...e, merge: n }; })];
  const text = addToText(String(base).replace(/\r\n/g, "\n"), { ...B, merges }, merges.slice((B.merges ?? []).length));
  return { text, numbers, ignored, changed: text !== String(branch).replace(/\r\n/g, "\n") };
}

/**
 * Base's text with the new entries written in after its last one, so no old
 * line changes (older entries are laid out in more than one way). If the
 * result does not read back as exactly `doc`, the whole file is written afresh.
 */
function addToText(baseText, doc, fresh) {
  if (!fresh.length) return baseText;
  const close = baseText.lastIndexOf("]");
  const last = baseText.lastIndexOf("}", close);
  if (close > 0 && last > 0) {
    const text = `${baseText.slice(0, last + 1)},\n${formatWhatsNew({ merges: fresh }).split("\n").slice(2, -3).join("\n")}${baseText.slice(last + 1)}`;
    try { if (JSON.stringify(JSON.parse(text)) === JSON.stringify(doc)) return text; } catch { /* written afresh below */ }
  }
  return formatWhatsNew(doc);
}

// ---- git --------------------------------------------------------------------

const git = (cwd, ...args) => execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 64 * 1024 * 1024 }).replace(/\n$/, "");
const tryGit = (cwd, ...args) => { try { return { ok: true, out: git(cwd, ...args) }; } catch (e) { return { ok: false, out: `${e.stdout ?? ""}${e.stderr ?? ""}` }; } };
const show = (cwd, rev, file) => { const r = tryGit(cwd, "show", `${rev}:${file}`); return r.ok ? `${r.out}\n` : null; };

/** Every path the branch changes since it left base. */
export function changedFiles(cwd, baseRef) {
  return git(cwd, "diff", "--name-only", `${baseRef}...HEAD`).split("\n").filter(Boolean);
}

/**
 * Bring base into the checked-out branch. A clash in whats-new.json is settled
 * by mergeWhatsNew; any other clash stops it (the merge is taken back).
 * Returns { ok: true, committed, numbers, head } or { ok: false, conflicts }.
 */
export function syncWithBase(cwd, baseRef, branch = "the branch") {
  const fork = git(cwd, "merge-base", "HEAD", baseRef);
  const baseTip = git(cwd, "rev-parse", baseRef);
  const before = { a: show(cwd, fork, WHATS_NEW), b: show(cwd, baseRef, WHATS_NEW), h: show(cwd, "HEAD", WHATS_NEW) };
  const settle = () => {
    if (before.b == null && before.h == null) return { numbers: [] };
    if (before.h == null) return { numbers: [] };
    const r = mergeWhatsNew(before.a, before.b ?? JSON.stringify({ merges: [] }), before.h);
    writeFileSync(join(cwd, WHATS_NEW), r.text);
    git(cwd, "add", "--", WHATS_NEW);
    return r;
  };
  const says = (r) => (r.numbers.length ? `; whats-new entry renumbered to ${r.numbers.join(", ")}` : "");

  if (fork === baseTip) {
    // Base is already in the branch: only the numbers may need putting right.
    const r = settle();
    if (tryGit(cwd, "diff", "--cached", "--quiet").ok) return { ok: true, committed: false, numbers: r.numbers, head: git(cwd, "rev-parse", "HEAD") };
    git(cwd, "commit", "-m", `Auto merge: whats-new numbered after base${says(r)}`);
    return { ok: true, committed: true, numbers: r.numbers, head: git(cwd, "rev-parse", "HEAD") };
  }

  tryGit(cwd, "merge", "--no-ff", "--no-commit", baseRef);
  const clashes = git(cwd, "diff", "--name-only", "--diff-filter=U").split("\n").filter(Boolean);
  const others = clashes.filter((f) => f !== WHATS_NEW);
  if (others.length) {
    tryGit(cwd, "merge", "--abort");
    return { ok: false, conflicts: others };
  }
  const r = settle();
  git(cwd, "commit", "--no-edit", "-m", `Merge base into ${branch}${says(r)}`);
  return { ok: true, committed: true, numbers: r.numbers, head: git(cwd, "rev-parse", "HEAD") };
}

/** The name the workflow commits under: how its own commits on a branch are told from a lane's. */
export const BOT = "polio auto merge";

/**
 * A run starts at the commit that was pushed. If the branch has since gained
 * only this workflow's own "merge base in" commits (an earlier run, now being
 * run again), carry on from the branch's tip. False when a lane pushed since:
 * that newer push has its own run and decides.
 */
export function catchUp(cwd, branch) {
  const tip = tryGit(cwd, "rev-parse", "--verify", "--quiet", `origin/${branch}`);
  const head = git(cwd, "rev-parse", "HEAD");
  if (!tip.ok || tip.out === head) return true;
  if (!tryGit(cwd, "merge-base", "--is-ancestor", head, tip.out).ok) return false;
  const who = git(cwd, "log", "--first-parent", "--format=%cn", `${head}..${tip.out}`).split("\n").filter(Boolean);
  if (!who.every((n) => n === BOT)) return false;
  git(cwd, "checkout", "--quiet", "--detach", tip.out);
  return true;
}

// ---- GitHub -----------------------------------------------------------------

function client(d) {
  const api = d.api ?? "https://api.github.com";
  return async (path, method = "GET", body) => {
    const r = await d.fetch(`${api}${path}`, {
      method,
      headers: { Authorization: `Bearer ${d.token}`, Accept: "application/vnd.github+json", "Content-Type": "application/json", "X-GitHub-Api-Version": "2022-11-28" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { ok: r.ok, status: r.status, data: await r.json().catch(() => null) };
  };
}

export async function addLabels(d, pr, labels) {
  return (await client(d)(`/repos/${REPO}/issues/${pr}/labels`, "POST", { labels })).ok;
}

export async function say(d, pr, body) {
  return (await client(d)(`/repos/${REPO}/issues/${pr}/comments`, "POST", { body })).ok;
}

/**
 * Merge the PR, and only as a plain merge of exactly the commit that was
 * checked: the PR must be `branch` of this repo into base, at `sha`.
 */
export async function mergePr(d, pr, branch, sha, wait = (ms) => new Promise((r) => setTimeout(r, ms))) {
  const gh = client(d);
  let got = null;
  for (let i = 0; i < 12; i++) {
    got = await gh(`/repos/${REPO}/pulls/${pr}`);
    if (!got.ok) return { done: "held", why: `GitHub answered ${got.status} for PR #${pr}` };
    if (got.data.head?.repo?.full_name !== REPO || got.data.head?.ref !== branch || got.data.base?.ref !== BASE) return { done: "held", why: `PR #${pr} isn't ${branch} of ${REPO} into base` };
    if (got.data.state !== "open") return { done: "held", why: `PR #${pr} is ${got.data.merged ? "already merged" : "closed"}` };
    if (got.data.head.sha === sha && got.data.mergeable != null) break;
    await wait(5000);
  }
  if (got.data.head.sha !== sha) return { done: "moved", why: "the branch moved while it was being checked" };
  if (got.data.mergeable == null) return { done: "held", why: "GitHub did not say whether it merges cleanly" };
  if (got.data.mergeable === false || got.data.mergeable_state === "dirty") return { done: "moved", why: "it conflicts with base" };
  const m = await gh(`/repos/${REPO}/pulls/${pr}/merge`, "PUT", { merge_method: "merge", sha });
  if (m.status === 409 || m.status === 405) return { done: "moved", why: `the merge was refused (${m.status}: ${m.data?.message ?? ""})` };
  if (!m.ok) return { done: "held", why: `the merge was refused (${m.status}: ${m.data?.message ?? ""})` };
  return { done: "merged", sha: m.data?.sha ?? sha };
}

/**
 * `deploy check` starts by itself when Vercel says the live site is ready, so
 * nothing here asks for it unless J sets AUTOMERGE_DEPLOY_CHECK to `ask` (for
 * the day Vercel's answer does not arrive). A dispatch is the one thing the
 * workflow's own token may start.
 */
export async function askDeployCheck(d) {
  return (await client(d)(`/repos/${REPO}/actions/workflows/deploy-check.yml/dispatches`, "POST", { ref: BASE })).ok;
}

/**
 * Only if J has set the secret VERCEL_DEPLOY_HOOK (a Vercel "Deploy Hook" web
 * address): ask Vercel to build base. Needed when Vercel will not deploy a
 * merge commit this workflow made (a private repo on a Hobby plan deploys only
 * its owner's commits). The address is a secret: never printed.
 */
export async function askVercel(hook, f = fetch) {
  if (!/^https:\/\/api\.vercel\.com\/v1\/integrations\/deploy\//.test(hook ?? "")) return null;
  try { return (await f(hook, { method: "POST" })).ok; } catch { return false; }
}

/** Base's tip, asked of GitHub (the second run has no checkout). */
export async function baseTip(d) {
  const r = await client(d)(`/repos/${REPO}/git/ref/heads/${BASE}`);
  return r.ok ? r.data?.object?.sha ?? null : null;
}

/** Every `ready/*` branch and the commit it is at. */
export async function readyBranches(d) {
  const r = await client(d)(`/repos/${REPO}/git/matching-refs/heads/${READY}`);
  return (r.ok && Array.isArray(r.data) ? r.data : []).map((x) => ({ name: String(x.ref).replace(`refs/heads/${READY}`, ""), sha: x.object?.sha }));
}

/** Take the `ready/*` branch away: its build is answered, or is not coming. */
export async function dropReady(d, branch) {
  return (await client(d)(`/repos/${REPO}/git/refs/heads/${readyRef(branch)}`, "DELETE")).ok;
}

/** The open PR of the branch into base, or null. Never opens one. */
export async function findPr(d, branch) {
  const r = await client(d)(`/repos/${REPO}/pulls?state=open&head=${REPO.split("/")[0]}:${encodeURIComponent(branch)}`);
  return r.ok && Array.isArray(r.data) && r.data[0] ? r.data[0].number : null;
}

/**
 * Vercel's answer for exactly this commit, read from GitHub's own record of
 * deployments (never from the event that woke the run):
 *   none     Vercel made no deployment of it
 *   pending  it is building
 *   green    a build of it succeeded
 *   red      a build of it failed (url: Vercel's page with the lines)
 * Only deployments and statuses written by Vercel's own app count.
 */
export async function vercelVerdict(d, sha, bot = VERCEL_BOT) {
  const gh = client(d);
  const list = await gh(`/repos/${REPO}/deployments?sha=${sha}&per_page=30`);
  const mine = (list.ok && Array.isArray(list.data) ? list.data : []).filter((x) => x.sha === sha && x.creator?.login === bot);
  if (!mine.length) return { state: "none" };
  const vercels = (u) => (/^https:\/\/vercel\.com\//.test(u ?? "") ? u : "");
  let red = null;
  for (const dep of mine) {
    const st = await gh(`/repos/${REPO}/deployments/${dep.id}/statuses?per_page=30`);
    const said = (st.ok && Array.isArray(st.data) ? st.data : []).filter((x) => x.creator?.login === bot);
    if (said.some((x) => x.state === "success")) return { state: "green" };
    red ??= said.find((x) => x.state === "failure" || x.state === "error") ?? null;
  }
  return red ? { state: "red", url: vercels(red.log_url) || vercels(red.target_url) } : { state: "pending" };
}

/**
 * What the first run leaves for the second: a comment on the PR, written by
 * this workflow, naming the one commit it gated and handed to Vercel. The
 * second run merges nothing without it, so a `ready/*` branch somebody pushed
 * by hand merges nothing.
 */
const CHECKED = "auto-merge:checked";
const approvalText = (s) => `Vercel is building \`${s.head.slice(0, 7)}\` (base merged in). ${s.action === "waits" ? "Its answer is written here; this still waits for J." : "It merges when that build is green."}\n\n<!-- ${CHECKED} ${JSON.stringify({ sha: s.head, action: s.action, base: s.base, marked: s.marked, round: s.round, branch: s.branch })} -->`;

export async function readApproval(d, pr, sha) {
  const gh = client(d);
  let found = null;
  for (let page = 1; page <= 5; page++) {
    const r = await gh(`/repos/${REPO}/issues/${pr}/comments?per_page=100&page=${page}`);
    const rows = r.ok && Array.isArray(r.data) ? r.data : [];
    for (const c of rows) {
      if (c.user?.login !== ROBOT) continue;
      const m = new RegExp(`<!-- ${CHECKED} (\\{.*?\\}) -->`).exec(c.body ?? "");
      if (!m) continue;
      try {
        const a = JSON.parse(m[1]);
        if (a.sha === sha && SHA.test(a.sha) && SHA.test(a.base ?? "") && SHA.test(a.marked ?? "") && BRANCH.test(a.branch ?? "") && !a.branch.includes("..") && (a.action === "merge" || a.action === "waits") && Number.isInteger(a.round)) found = a;
      } catch { /* not ours */ }
    }
    if (rows.length < 100) break;
  }
  return found;
}

// ---- the commands ---------------------------------------------------------

const out = (k, v) => { if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${k}=${String(v).replace(/[\r\n]+/g, " ")}\n`); };
const note = (s) => console.log(`::notice::${s.replace(/[\r\n]+/g, " ")}`);
const stateFile = () => join(process.env.RUNNER_TEMP ?? ".", "auto-merge-state.json");
const baseRef = `origin/${BASE}`;
const deps = () => ({ token: process.env.GITHUB_TOKEN ?? "", fetch });

function pushBranch(cwd, branch) {
  return tryGit(cwd, "push", "origin", `HEAD:refs/heads/${branch}`); // never forced: a branch that moved refuses it
}

/** Gate, bring base in, open the PR, label it. Writes the state `finish` reads. */
export async function prepare(cwd, env = process.env, opts = {}) {
  const branch = env.AM_BRANCH ?? "";
  const message = git(cwd, "log", "-1", "--format=%B");
  const marked = git(cwd, "rev-parse", "HEAD"); // the lane's own marked commit: where a later round starts again
  const round = Number(env.AM_ROUND) || 1;
  const moved = () => { note("Auto merge: the branch moved while this ran; its newer push decides."); out("action", "nothing"); return { action: "nothing", why: "the branch moved" }; };
  if (readMarker(message) && !catchUp(cwd, branch)) return moved();
  const files = changedFiles(cwd, baseRef);
  const d = decide({
    repo: env.AM_REPO, fork: env.AM_FORK === "true", branch, actor: env.AM_ACTOR, owner: env.AM_OWNER,
    allowed: (env.AM_ALLOWED ?? "").split(",").map((s) => s.trim()).filter(Boolean),
    message, files,
  });
  if (d.action === "nothing") { note(`Auto merge: nothing to do (${d.why}).`); out("action", "nothing"); return d; }

  let action = d.action, why = d.why;
  const sync = d.ours ? syncWithBase(cwd, baseRef, branch) : { ok: true, committed: false };
  if (!sync.ok) { action = "waits"; why = `it conflicts with base in ${sync.conflicts.slice(0, 5).join(", ")}`; }
  else if (sync.committed) {
    const p = pushBranch(cwd, branch);
    if (!p.ok) return moved();
  }

  const body = [
    `P${d.marker.p}${d.marker.onlyYou ? " · adds a Builder control" : ""}`,
    d.marker.youGet ? `You get: ${d.marker.youGet}` : "",
    "", "Opened by the auto merge from the branch's ready mark.",
  ].filter((l, i) => l !== "" || i === 2).join("\n");
  const pr = await prFor(deps(), branch, d.marker.title, body);
  if (pr == null) {
    console.log("::error::Auto merge could not open the pull request. On GitHub: Settings, Actions, General, Workflow permissions, tick \"Allow GitHub Actions to create and approve pull requests\", Save. Then press Re-run jobs on this run.");
    process.exitCode = 1; out("action", "nothing");
    return { action: "failed" };
  }
  await addLabels(deps(), pr, action === "waits" ? [LABEL_AUTO, LABEL_WAITS] : [LABEL_AUTO]);
  if (action === "waits") await say(deps(), pr, `**Waits for J:** ${why}.\n\nNot merged by the auto merge. ${d.ours ? "The type check and build still run and report here" : "None of its code was run"}; J merges it with the green button (Create a merge commit).`);
  if (!d.ours) { out("action", "nothing"); out("pr", pr); note(`Auto merge: PR #${pr} waits for J (${why}); nothing of it was run.`); return { action, why, pr }; }
  const state = { action, why, pr, branch, head: git(cwd, "rev-parse", "HEAD"), base: git(cwd, "rev-parse", baseRef), marked, round };
  out("action", action); out("pr", pr);
  note(`Auto merge: PR #${pr} ${action === "waits" ? `waits for J (${why})` : "will merge when the checks are green"}.`);

  // Who builds. GitHub's own machine (the steps after this one) unless Vercel will.
  const onGithub = (because) => {
    writeFileSync(stateFile(), JSON.stringify(state));
    out("build", "github");
    note(`Auto merge: type check and build run on GitHub's machine (${because}).`);
    return { ...state, build: "github", because };
  };
  const text = (file) => { try { return readFileSync(join(cwd, file), "utf8"); } catch { return null; } };
  const no = env.AM_BUILD === "github" ? "the variable AUTOMERGE_BUILD says github"
    : vercelBuilds(text("vercel.json"), files, ["next.config.ts", "next.config.mjs", "next.config.js", "next.config.mts"].map(text).find((t) => t != null) ?? "");
  if (no) return onGithub(no);

  // The one part of `npm run typecheck` a build on Vercel does not repeat: seconds, no install.
  if (existsSync(join(cwd, CASE_CHECK)) && clean(cwd, process.execPath, [CASE_CHECK]) !== 0) {
    await red(deps(), pr, `\`node ${CASE_CHECK}\` failed with base merged in. The run's log has the lines.`);
    return { ...state, build: "none", done: "red" };
  }

  const d2 = deps();
  await say(d2, pr, approvalText(state));
  const to = `HEAD:refs/heads/${readyRef(branch)}`;
  let handed = tryGit(cwd, "push", "origin", to);
  if (!handed.ok) { await dropReady(d2, branch); handed = tryGit(cwd, "push", "origin", to); } // an older round's commit was in the way
  if (!handed.ok) return onGithub("the commit could not be handed to Vercel");

  // Did Vercel pick it up? A few seconds inside the minute already paid for, never longer.
  const wait = opts.wait ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  const tries = Math.max(1, Math.ceil((Number(env.AM_VERCEL_WAIT) || 15) / 3));
  const bot = env.AM_VERCEL_BOT || VERCEL_BOT;
  let v = { state: "none" };
  for (let i = 0; i < tries; i++) {
    v = await vercelVerdict(d2, state.head, bot);
    if (v.state !== "none") break;
    if (i < tries - 1) await wait(3000);
  }
  if (v.state === "none") { await dropReady(d2, branch); return onGithub("Vercel did not start a build of this commit"); }
  if (v.state === "pending") {
    out("build", "vercel");
    note(`Auto merge: Vercel is building ${state.head.slice(0, 7)}. This run ends here; Vercel's answer starts the next.`);
    return { ...state, build: "vercel" };
  }
  const r = await settle(d2, state, v); // built before (a run pressed again): answer now
  if (r.done === "again") return onGithub("base moved while Vercel built");
  out("build", "vercel");
  return { ...state, build: "vercel", done: r.done };
}

const CASE_CHECK = "tests/no-case-clash.mjs";

/** Run the branch's own code with no token in its reach. The exit code. */
function clean(cwd, cmd, args) {
  const env = { ...process.env };
  for (const k of Object.keys(env)) if (/TOKEN|SECRET|HOOK/i.test(k)) delete env[k];
  return spawnSync(cmd, args, { cwd, env, stdio: "inherit", shell: cmd === "npm" && process.platform === "win32" }).status;
}

async function red(d, pr, what) {
  await addLabels(d, pr, [LABEL_RED]);
  await say(d, pr, `**Not merged:** ${what} Fix, push, and mark the last commit ready again.`);
  console.log(`::error::Auto merge: not merged. ${what.replace(/[\r\n]+/g, " ")}`);
  process.exitCode = 1;
}

/** After a merge: Vercel's deploy hook if J set one, the deploy check only if J switched the asking on, a line on the PR. */
async function merged(d, pr, sha, by) {
  const hooked = await askVercel(process.env.VERCEL_DEPLOY_HOOK);
  const asked = process.env.AM_DEPLOY_CHECK === "ask" ? await askDeployCheck(d) : null;
  await say(d, pr, `Merged by the auto merge (${by}).${asked == null ? "" : asked ? " The deploy check was asked to run." : " The deploy check could not be started: run it from the Actions tab."}${hooked == null ? "" : hooked ? " Vercel was asked to deploy." : " Vercel's deploy hook did not answer."}`);
  note(`Auto merge: PR #${pr} merged as ${sha}.`);
}

/**
 * Vercel has answered for `s.head`: say so on the PR and merge when green.
 * { done: "merged" | "red" | "waits" | "held" | "gone" | "again" }; "again"
 * means base moved (or the merge no longer fits) and the round is to be done
 * again on the new base.
 */
export async function settle(d, s, v, wait) {
  if (v.state === "red") {
    await red(d, s.pr, `Vercel's build of \`${s.head.slice(0, 7)}\` (base merged in) failed.${v.url ? ` The lines: ${v.url}` : " The lines are on Vercel, under Deployments."}`);
    await dropReady(d, s.branch);
    return { done: "red" };
  }
  if (s.action === "waits") {
    await say(d, s.pr, "Type check and production build are green on Vercel with base merged in. Still waits for J.");
    await dropReady(d, s.branch);
    return { done: "waits" };
  }
  if ((await baseTip(d)) !== s.base) return { done: "again" };
  const m = await mergePr(d, s.pr, s.branch, s.head, wait);
  if (m.done === "merged") {
    await merged(d, s.pr, m.sha, "type check and build green on Vercel");
    await dropReady(d, s.branch);
    return { done: "merged", sha: m.sha };
  }
  if (m.done === "held" && / is (already merged|closed)$/.test(m.why)) { await dropReady(d, s.branch); return { done: "gone" }; }
  if (m.done === "held") {
    await addLabels(d, s.pr, [LABEL_WAITS]);
    await say(d, s.pr, `**Not merged:** ${m.why}. Waits for J.`);
    console.log(`::error::Auto merge: ${m.why}`);
    process.exitCode = 1;
    await dropReady(d, s.branch);
    return { done: "held" };
  }
  if (/the branch moved/.test(m.why)) return { done: "gone" }; // a lane pushed since: that push has its own run
  return { done: "again" };
}

/**
 * The second run, started by Vercel's answer (a `deployment_status` event,
 * which GitHub runs from base's copy of the workflow only). It needs no
 * checkout. It merges only when all of these hold for the event's commit:
 * a `ready/*` branch of this repo is at it; the PR of the matching `claude/*`
 * branch is open and at it; this workflow's own comment on that PR says it
 * gated exactly it; and GitHub's record shows a green build of it by Vercel.
 * Writes `again=true` (with the lane's commit, the branch and the round) when
 * base moved meanwhile, and the workflow then does the round again.
 */
export async function result(env = process.env, opts = {}) {
  const d = deps();
  const sha = env.AM_SHA ?? "";
  const nothing = (why) => { note(`Auto merge: nothing to do (${why}).`); return { done: "nothing", why }; };
  if (!SHA.test(sha)) return nothing("no commit in the event");
  const hit = (await readyBranches(d)).find((r) => r.sha === sha);
  if (!hit) return nothing("no ready/* branch is at this commit");
  const branch = `claude/${hit.name}`;
  const pr = await findPr(d, branch);
  if (pr == null) return nothing(`${branch} has no open pull request`);
  const a = await readApproval(d, pr, sha);
  if (!a || a.branch !== branch) return nothing(`this workflow did not hand ${sha.slice(0, 7)} to Vercel`);
  const v = await vercelVerdict(d, sha, env.AM_VERCEL_BOT || VERCEL_BOT);
  if (v.state === "none" || v.state === "pending") return nothing(`Vercel has not answered for ${sha.slice(0, 7)} yet`);
  const s = { action: a.action, pr, branch, head: sha, base: a.base, marked: a.marked, round: a.round };
  const r = await settle(d, s, v, opts.wait);
  if (r.done !== "again") return { ...r, pr, branch };
  if (a.round >= 3) {
    await addLabels(d, pr, [LABEL_WAITS]);
    await say(d, pr, "**Not merged:** base kept moving for three rounds. Mark the last commit ready again, or merge with the green button.");
    await dropReady(d, branch);
    process.exitCode = 1;
    return { done: "held", pr, branch };
  }
  out("again", "true"); out("marked", a.marked); out("branch", branch); out("round", a.round + 1);
  note(`Auto merge: base moved while Vercel built PR #${pr}; round ${a.round + 1} starts.`);
  return { done: "again", pr, branch, marked: a.marked, round: a.round + 1 };
}

/** The type check and the production build, with no token in their reach. */
function checks(cwd) {
  for (const script of ["typecheck", "build"]) if (clean(cwd, "npm", ["run", script]) !== 0) return script;
  return null;
}

/** Run the checks; merge when green (unless it waits). Base moving under it means: bring it in and check again. */
export async function finish(cwd) {
  if (!existsSync(stateFile())) return;
  const s = JSON.parse(readFileSync(stateFile(), "utf8"));
  for (let round = 1; round <= 3; round++) {
    const red = checks(cwd);
    if (red) {
      await addLabels(deps(), s.pr, [LABEL_RED]);
      await say(deps(), s.pr, `**Not merged:** \`npm run ${red}\` failed with base merged in. The run's log has the lines. Fix, push, and mark the last commit ready again.`);
      console.log(`::error::Auto merge: npm run ${red} failed.`);
      process.exitCode = 1;
      return;
    }
    if (s.action === "waits") { await say(deps(), s.pr, "Type check and production build are green with base merged in. Still waits for J."); return; }

    git(cwd, "fetch", "--quiet", "origin", BASE);
    let moved = git(cwd, "rev-parse", baseRef) !== s.base;
    if (!moved) {
      const m = await mergePr(deps(), s.pr, s.branch, s.head);
      if (m.done === "merged") {
        await merged(deps(), s.pr, m.sha, "type check and build green");
        return;
      }
      if (m.done === "held") {
        await addLabels(deps(), s.pr, [LABEL_WAITS]);
        await say(deps(), s.pr, `**Not merged:** ${m.why}. Waits for J.`);
        console.log(`::error::Auto merge: ${m.why}`);
        process.exitCode = 1;
        return;
      }
      moved = true;
      git(cwd, "fetch", "--quiet", "origin", BASE);
    }
    // Base moved (another branch landed first): bring it in, renumber, check again.
    if (git(cwd, "rev-parse", "HEAD") !== s.head) break;
    const sync = syncWithBase(cwd, baseRef, s.branch);
    if (!sync.ok) {
      await addLabels(deps(), s.pr, [LABEL_WAITS]);
      await say(deps(), s.pr, `**Not merged:** it now conflicts with base in ${sync.conflicts.slice(0, 5).join(", ")}. Waits for its lane or J.`);
      process.exitCode = 1;
      return;
    }
    if (sync.committed && !pushBranch(cwd, s.branch).ok) { note("Auto merge: the branch moved while this ran; its newer push decides."); return; }
    s.head = sync.head; s.base = git(cwd, "rev-parse", baseRef);
  }
  await addLabels(deps(), s.pr, [LABEL_WAITS]);
  await say(deps(), s.pr, "**Not merged:** base kept moving for three rounds. Press Re-run jobs on the run, or merge with the green button.");
  process.exitCode = 1;
}

/**
 * For the coordinator, on J's PC, with git alone (no token): every branch
 * marked ready that is not in base yet, and why. Run `git fetch origin` first.
 * Returns [{ branch, p, title, state: "waits" | "not merged yet", why }].
 */
export function status(cwd) {
  const rows = [];
  for (const ref of git(cwd, "for-each-ref", "--format=%(refname:short)", "refs/remotes/origin/claude").split("\n").filter(Boolean)) {
    const branch = ref.replace(/^origin\//, "");
    if (branch === BASE || tryGit(cwd, "merge-base", "--is-ancestor", ref, baseRef).ok) continue;
    // The lane's own last commit: under any "merge base in" commits this workflow added.
    const own = git(cwd, "log", "--first-parent", "-20", "--format=%H %cn", ref).split("\n").find((l) => l.slice(41) !== BOT)?.slice(0, 40);
    const marker = own ? readMarker(git(cwd, "log", "-1", "--format=%B", own)) : null;
    if (!marker) continue;
    const d = decide({ repo: REPO, fork: false, branch, actor: "owner", owner: "owner", message: git(cwd, "log", "-1", "--format=%B", own), files: git(cwd, "diff", "--name-only", `${baseRef}...${ref}`).split("\n").filter(Boolean) });
    rows.push({ branch, p: marker.p, title: marker.title, state: d.action === "waits" ? "waits" : "not merged yet", why: d.action === "waits" ? d.why : "checks still running, red, or a conflict: see its pull request" });
  }
  return rows;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [cmd, dir = "."] = process.argv.slice(2);
  if (cmd === "prepare") await prepare(dir);
  else if (cmd === "finish") await finish(dir);
  else if (cmd === "result") await result();
  else if (cmd === "status") { const rows = status(dir); console.log(rows.length ? rows.map((r) => `${r.state === "waits" ? "WAITS FOR J" : "NOT MERGED "}  ${r.branch}  P${r.p}  ${r.title}\n             ${r.why}`).join("\n") : "Nothing marked ready is waiting: all of it is in base."); }
  else { console.error("usage: node auto-merge.mjs prepare|finish|status <checkout>, or result"); process.exit(2); }
}
