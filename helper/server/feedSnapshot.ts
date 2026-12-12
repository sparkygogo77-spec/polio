/**
 * 📡 FEEDIN (J, 1 Dec 2026: the Feed on the laptop, where no Helper runs): the PC's Helper keeps a small copy of the
 * Feed on a private branch of the private Polio repository, and brings the laptop's picks back.
 *
 * - Every minute it builds the Feed from lanes.json (the same `feedItems` the Builder uses), with the pictures and
 *   model takes it names and the newest model of each creature, each file and the whole under the caps in feedData.ts.
 *   When it changed, or every 15 minutes so the laptop can see the PC is alive, it replaces `feed-snapshot` with one
 *   commit (no history piles up; unchanged files are not sent again).
 * - It reads `feed-picks`: one file per Save answer made on the laptop. Each becomes the same presses and answers a
 *   Save answer on the PC sends (`writesFor`), so it lands in console-presses.json as `choose` presses, then the file
 *   is deleted.
 * - The key: the Helper's own GitHub credential (`PolioHelper:github`), else the one Git already uses on this PC
 *   (`git credential fill`). Never written anywhere, never printed. With no key it does nothing and says so on
 *   GET /feed/status.
 */
import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { readFeed } from "../../src/features/agents/lanes.ts";
import { CAP, feedItems, PICKS_BRANCH, SNAPSHOT_BRANCH, SNAPSHOT_REPO, snapshotPath, writesFor, type FeedItem, type LaptopPick, type Snapshot } from "../../src/features/feed/feedData.ts";
import { answerLanes, lanesFileAt, pressLanes } from "./lanes.ts";
import { groupsOf, readModelProjects, modelFoldersFile } from "./projects.ts";
import { readGithubToken } from "../merge/token.ts";
import { readRefs } from "./refs.ts";

export type FeedStatus = { on: boolean; pushedAt: number | null; checkedAt: number | null; applied: number; error: string | null; files: number; bytes: number; skipped: number };
type Fetch = typeof fetch;

const ALIVE_MS = 15 * 60_000;
const API = "https://api.github.com";

/** The Builder's creatures, in the order J asked for them (hubData WANTED_CREATURES). */
const CREATURES = ["spider", "shark", "mammoth", "spidercrab"];
const words = (s: string) => s.replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()).trim();

/**
 * The snapshot and the files it needs (branch path → file on this PC). Pure but for reading files: tests give it a
 * temporary lanes.json and folders.
 */
export function buildSnapshot(lanesFile: string, modelHome?: string, now = Date.now()): { snap: Snapshot; files: Map<string, string>; shrink: Set<string> } {
  const handovers = dirname(lanesFile);
  let raw: unknown = null;
  try { raw = JSON.parse(readFileSync(lanesFile, "utf8")); } catch { /* an empty feed below */ }
  const items = feedItems(readFeed(raw) as never);
  const files = new Map<string, string>();
  /* Pictures over the cap go as a smaller copy (shrinkPicture: a 1000 px webp, ~20-150 KB), counted at 150 KB. */
  const shrink = new Set<string>();
  let total = 0, skipped = 0;
  const take = (kind: "pictures" | "models", abs: string | null, cap: number): string | undefined => {
    if (!abs) return undefined;
    try {
      const size = statSync(abs).size;
      const small = kind === "pictures" && size > cap && size <= SHRINK_FROM_MAX;
      const counted = small ? 150_000 : size;
      if ((size > cap && !small) || total + counted > CAP.total) { skipped++; return undefined; }
      const at = snapshotPath(kind, abs);
      if (!files.has(at)) { files.set(at, abs); total += counted; if (small) shrink.add(at); }
      return at;
    } catch { skipped++; return undefined; }
  };
  const out: FeedItem[] = items.map((it) => ({
    ...it,
    options: it.options.map((o) => {
      const pic = o.picture ? take("pictures", lanesFileAt(handovers, o.picture.replace(/^handovers\//, ""))?.path ?? null, CAP.picture) : undefined;
      const next = { ...o };
      if (pic) next.picture = pic; else delete next.picture;
      const ref = o.ref ? take("pictures", lanesFileAt(handovers, o.ref.replace(/^handovers[/]/, ""))?.path ?? null, CAP.picture) : undefined;
      if (ref) next.ref = ref; else delete next.ref;
      return next;
    }),
  }));
  /* Then the model takes of the open items: the pictures (above) are what J picks from, so they go first. */
  for (const [i, it] of out.entries()) {
    for (const [k, o] of it.options.entries()) {
      const src = items[i]!.options[k]!.glb;
      const glb = it.open && src && /\.glb$/i.test(src) && existsSync(src) ? take("models", src, CAP.model) : undefined;
      if (glb) o.glb = glb; else delete o.glb;
    }
  }
  /* The creatures: the newest .glb of each, from the Lanterns project's creatures folder. */
  const creatures: Snapshot["creatures"] = [];
  try {
    const lanterns = readModelProjects(modelFoldersFile(lanesFile), modelHome).find((p) => p.id === "lanterns");
    const models = lanterns ? groupsOf(lanterns).find((g) => g.name.toLowerCase() === "creatures")?.models ?? [] : [];
    for (const c of CREATURES) {
      const mine = models.filter((m) => m.path.split("/")[1]?.toLowerCase().replace(/[^a-z0-9]/g, "") === c);
      const glb = mine.filter((m) => m.ext === "glb").sort((a, b) => b.at - a.at)[0];
      const model = glb && lanterns ? take("models", join(lanterns.root, glb.path), CAP.model) : undefined;
      creatures.push({ id: `creature:${c}`, name: words(c), note: mine.length ? `${mine.length} files${glb ? ` · newest ${glb.name}` : " · no .glb yet"}` : "not started", ...(model ? { model } : {}) });
    }
  } catch { /* no model folders: no creature tiles */ }
  /* 📡 FEEDIN 3: the reference pictures chats use, so the laptop's creature tiles show them too. */
  const refs = readRefs(handovers).map((r) => ({ lane: r.lane, files: r.files.map((f) => take("pictures", join(handovers, f), CAP.picture)).filter((x): x is string => !!x) })).filter((r) => r.files.length);
  return { snap: { v: 1, at: now, items: out, creatures, skipped, refs }, files, shrink };
}

/** The biggest picture worth shrinking; bigger ones are left out. */
const SHRINK_FROM_MAX = 25_000_000;
const shrunk = new Map<string, Buffer>();
/**
 * A picture over the cap as a 1000 px webp (sharp, which the Builder's own install has). null when sharp is not there
 * or the file does not read: then the original goes.
 */
export async function shrinkPicture(abs: string): Promise<Buffer | null> {
  try {
    const key = `${abs}|${statSync(abs).mtimeMs}`;
    if (shrunk.has(key)) return shrunk.get(key)!;
    const sharp = (await import("sharp")).default as unknown as (f: string) => { resize(o: object): { webp(o: object): { toBuffer(): Promise<Buffer> } } };
    const b = await sharp(abs).resize({ width: 1000, height: 1000, fit: "inside", withoutEnlargement: true }).webp({ quality: 78 }).toBuffer();
    shrunk.set(key, b);
    return b;
  } catch { return null; }
}

/**
 * 🧰 HELPERHOME (11 Dec 2026): Vercel builds every pushed branch unless the pushed commit's own vercel.json says no, and
 * counts each one against the day's deploys. These branches carried no vercel.json, so the Feed's copies (one every 15
 * minutes at the least) used up the day and the live site got no more deploys. Every commit here carries this file.
 */
export const NO_DEPLOY = JSON.stringify({ $schema: "https://openapi.vercel.sh/vercel.json", git: { deploymentEnabled: false } }, null, 2) + "\n";

/** Git's blob id for these bytes, so a file already on GitHub is not sent again. */
export const blobSha = (b: Buffer) => createHash("sha1").update(`blob ${b.length}\0`).update(b).digest("hex");

/** The key: the Helper's own credential, else Git's for github.com. null when there is none. */
export async function feedToken(): Promise<string | null> {
  const own = await readGithubToken();
  if (own) return own;
  return new Promise((done) => {
    const p = execFile("git", ["credential", "fill"], { windowsHide: true, timeout: 15000, env: { ...process.env, GIT_TERMINAL_PROMPT: "0", GCM_INTERACTIVE: "never" } }, (err, out) => {
      if (err) return done(null);
      const m = /^password=(.+)$/m.exec(out);
      done(m ? m[1]!.trim() : null);
    });
    p.stdin?.end("protocol=https\nhost=github.com\n\n");
  });
}

export class FeedSync {
  status: FeedStatus = { on: false, pushedAt: null, checkedAt: null, applied: 0, error: null, files: 0, bytes: 0, skipped: 0 };
  private known = new Set<string>();
  private lastHash = "";
  private timer: ReturnType<typeof setTimeout> | null = null;
  private busy = false;
  private picksQuiet = false;
  private o: { lanesFile: string; modelHome?: string; token?: () => Promise<string | null>; fetch?: Fetch; api?: string; everyMs?: number; repo?: string; /** 🫀 HELPERSTEADY: the copy made in the reading thread. */ build?: (now: number) => Promise<ReturnType<typeof buildSnapshot>> };
  constructor(o: FeedSync["o"]) { this.o = o; }

  private async gh(t: string, path: string, method = "GET", body?: unknown) {
    const f = this.o.fetch ?? fetch;
    const r = await f(`${this.o.api ?? API}/repos/${this.o.repo ?? SNAPSHOT_REPO}${path}`, {
      method, headers: { authorization: `Bearer ${t}`, accept: "application/vnd.github+json", "content-type": "application/json", "x-github-api-version": "2022-11-28" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { ok: r.ok, status: r.status, data: (await r.json().catch(() => null)) as any };
  }

  /** One pass: bring the laptop's picks in, then send the snapshot when it changed (or is 15 minutes old). */
  async tick(now = Date.now()): Promise<FeedStatus> {
    if (this.busy) return this.status;
    this.busy = true;
    try {
      const t = await (this.o.token ?? feedToken)();
      if (!t) { this.status = { ...this.status, on: false, error: "no GitHub key on this PC (Git's sign-in or PolioHelper:github)" }; return this.status; }
      this.status.on = true;
      await this.pullPicks(t);
      const { snap, files, shrink } = this.o.build ? await this.o.build(now) : buildSnapshot(this.o.lanesFile, this.o.modelHome, now);
      const hash = createHash("sha1").update(JSON.stringify({ ...snap, at: 0 })).digest("hex");
      if (hash !== this.lastHash || !this.status.pushedAt || now - this.status.pushedAt > ALIVE_MS) await this.push(t, snap, files, shrink, hash, now);
      this.status = { ...this.status, checkedAt: now, error: null, skipped: snap.skipped };
    } catch (e) {
      this.status = { ...this.status, error: (e as Error).message.slice(0, 200) };
    } finally { this.busy = false; }
    return this.status;
  }

  private async push(t: string, snap: Snapshot, files: Map<string, string>, shrink: Set<string>, hash: string, now: number) {
    const tree: { path: string; mode: "100644"; type: "blob"; sha: string }[] = [];
    let bytes = 0;
    for (const [at, abs] of files) {
      const b = (shrink.has(at) ? await shrinkPicture(abs) : null) ?? readFileSync(abs);
      const sha = blobSha(b);
      if (!this.known.has(sha)) {
        const r = await this.gh(t, "/git/blobs", "POST", { content: b.toString("base64"), encoding: "base64" });
        if (!r.ok) throw new Error(`GitHub refused a file (${r.status})`);
        this.known.add(sha);
      }
      tree.push({ path: at, mode: "100644", type: "blob", sha });
      bytes += b.length;
    }
    const index = await this.gh(t, "/git/blobs", "POST", { content: Buffer.from(JSON.stringify(snap)).toString("base64"), encoding: "base64" });
    if (!index.ok) throw new Error(`GitHub refused the feed (${index.status})`);
    tree.push({ path: "feed.json", mode: "100644", type: "blob", sha: index.data.sha });
    const quiet = await this.gh(t, "/git/blobs", "POST", { content: Buffer.from(NO_DEPLOY).toString("base64"), encoding: "base64" });
    if (!quiet.ok) throw new Error(`GitHub refused vercel.json (${quiet.status})`);
    tree.push({ path: "vercel.json", mode: "100644", type: "blob", sha: quiet.data.sha });
    const tr = await this.gh(t, "/git/trees", "POST", { tree });
    if (!tr.ok) throw new Error(`GitHub refused the tree (${tr.status})`);
    const cm = await this.gh(t, "/git/commits", "POST", { message: `Feed snapshot ${new Date(now).toISOString()}`, tree: tr.data.sha, parents: [] });
    if (!cm.ok) throw new Error(`GitHub refused the commit (${cm.status})`);
    const set = await this.gh(t, `/git/refs/heads/${SNAPSHOT_BRANCH}`, "PATCH", { sha: cm.data.sha, force: true });
    if (!set.ok) {
      const made = await this.gh(t, "/git/refs", "POST", { ref: `refs/heads/${SNAPSHOT_BRANCH}`, sha: cm.data.sha });
      if (!made.ok) throw new Error(`GitHub refused the branch (${made.status})`);
    }
    /* The picks branch starts at the first snapshot (a branch needs a commit); after that only the laptop adds to it. */
    const picks = await this.gh(t, `/git/ref/heads/${PICKS_BRANCH}`);
    if (picks.status === 404) await this.gh(t, "/git/refs", "POST", { ref: `refs/heads/${PICKS_BRANCH}`, sha: cm.data.sha });
    else if (picks.ok && !this.picksQuiet) {
      /* A picks branch from before NO_DEPLOY: give it the file once, or every pick costs a deploy too. */
      const has = await this.gh(t, `/contents/vercel.json?ref=${PICKS_BRANCH}`);
      if (has.status === 404) await this.gh(t, "/contents/vercel.json", "PUT", { message: "No deploys from this branch", content: Buffer.from(NO_DEPLOY).toString("base64"), branch: PICKS_BRANCH });
      this.picksQuiet = true;
    }
    this.lastHash = hash;
    this.status = { ...this.status, pushedAt: now, files: tree.length, bytes };
  }

  /** Each pick file: check it, send its presses and answers here, delete it. A bad file is deleted too (and counted in the error). */
  private async pullPicks(t: string) {
    const list = await this.gh(t, `/contents/picks?ref=${PICKS_BRANCH}`);
    if (!list.ok || !Array.isArray(list.data)) return;
    for (const f of (list.data as { name: string; path: string; sha: string }[]).sort((a, b) => a.name.localeCompare(b.name))) {
      const got = await this.gh(t, `/contents/${f.path.split("/").map(encodeURIComponent).join("/")}?ref=${PICKS_BRANCH}`);
      let pick: LaptopPick | null = null;
      try { pick = JSON.parse(Buffer.from(String(got.data?.content ?? ""), "base64").toString("utf8")); } catch { pick = null; }
      if (pick && pick.item && typeof pick.item.id === "string" && Array.isArray(pick.picks)) this.apply(pick);
      else this.status.error = `a pick file did not read (${f.name})`;
      await this.gh(t, `/contents/${f.path.split("/").map(encodeURIComponent).join("/")}`, "DELETE", { message: `Feed pick taken: ${f.name}`, sha: f.sha, branch: PICKS_BRANCH });
    }
  }

  /** The same writes a Save answer on the PC sends, through the same functions the Helper's doors call. */
  apply(pick: LaptopPick) {
    const presses = join(dirname(this.o.lanesFile), "console-presses.json");
    const item = { ...pick.item, options: Array.isArray(pick.item.options) ? pick.item.options : [], closes: Array.isArray(pick.item.closes) ? pick.item.closes : [pick.item.id] };
    for (const w of writesFor(item, pick.picks.filter((p) => typeof p === "string"), typeof pick.note === "string" ? pick.note : "")) {
      if (w.path === "/lanes/press") pressLanes(presses, { ...w.body, from: "laptop" });
      else answerLanes(this.o.lanesFile, w.body);
    }
    this.status.applied++;
  }

  start() {
    const loop = async () => { await this.tick(); this.timer = setTimeout(loop, this.o.everyMs ?? 60_000); };
    this.timer = setTimeout(loop, 5_000);
  }
  stop() { if (this.timer) clearTimeout(this.timer); this.timer = null; }
}
