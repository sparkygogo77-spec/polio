/**
 * 🧰 HELPERHOME (11 Dec 2026): "merged" is not "live". On 11 Dec three merges sat on GitHub for hours while Vercel made
 * no deploy, and nothing told J. Every 5 minutes the Helper compares the live site's commit (/api/version) with the
 * head of the base branch. Once a merge has waited longer than LATE_MS, GET /live/lag says how many wait, since when,
 * and Vercel's own words for the newest one (its status on the commit), and Home shows it. Reading only: it never
 * deploys, pushes or changes anything.
 */
import { SNAPSHOT_REPO } from "../../src/features/feed/feedData.ts";
import { feedToken } from "./feedSnapshot.ts";

/** A normal merge is live in about 3 minutes; this long means it is stuck or in a line. */
export const LATE_MS = 20 * 60_000;
export type LagStatus = { late: boolean; merges: number; since: number | null; live: string | null; head: string | null; vercel: string | null; checkedAt: number | null; error: string | null;
  /** 🔄 TOPUPDATE: how many of the Helper's own files changed between this Helper and the live site; null: not known. */ helperNew: number | null };
type O = { branch: string; token?: () => Promise<string | null>; fetch?: typeof fetch; everyMs?: number; repo?: string; liveUrl?: string; /** this Helper's commit, and how many of some changed files are its own (ownFiles.ts) */ own?: { commit: string; count: (files: string[]) => number } | null };
type Commit = { sha: string; parents?: unknown[]; commit: { committer?: { date?: string } } };

export class LiveLag {
  status: LagStatus = { late: false, merges: 0, since: null, live: null, head: null, vercel: null, checkedAt: null, error: null, helperNew: null };
  private timer: ReturnType<typeof setTimeout> | null = null;
  private o: O;
  constructor(o: O) { this.o = o; }

  async tick(now = Date.now()): Promise<LagStatus> {
    const f = this.o.fetch ?? fetch;
    try {
      const v = await f(this.o.liveUrl ?? "https://polio-two.vercel.app/api/version", { cache: "no-store" });
      const live = v.ok ? ((await v.json()) as { commit?: string }).commit ?? null : null;
      if (!live) throw new Error("the live site did not say its version");
      const t = await (this.o.token ?? feedToken)();
      if (!t) throw new Error("no GitHub key on this PC");
      const gh = async (p: string) => {
        const r = await f(`https://api.github.com/repos/${this.o.repo ?? SNAPSHOT_REPO}${p}`, { headers: { authorization: `Bearer ${t}`, accept: "application/vnd.github+json", "x-github-api-version": "2022-11-28" } });
        if (!r.ok) throw new Error(`GitHub said ${r.status}`);
        return (await r.json()) as any;
      };
      const c = await gh(`/compare/${live}...${encodeURIComponent(this.o.branch)}`);
      const commits = (c.commits ?? []) as Commit[];
      const head = commits.at(-1)?.sha ?? live;
      /* Lanes merge base into themselves too; only what stands on base itself (first parents from its head) is a merge J waits for. */
      const by = new Map(commits.map((x) => [x.sha, x]));
      const waiting: Commit[] = [];
      for (let x = by.get(head); x; x = by.get(((x.parents?.[0] ?? {}) as { sha?: string }).sha ?? "")) waiting.push(x);
      const since = waiting.length ? Date.parse(waiting.at(-1)!.commit.committer?.date ?? "") || null : null;
      const late = since !== null && now - since > LATE_MS;
      let vercel: string | null = null;
      if (late) {
        const st = await gh(`/commits/${head}/status`).catch(() => null);
        const own = (st?.statuses ?? []).find((s: { context?: string }) => /vercel/i.test(s.context ?? ""));
        vercel = typeof own?.description === "string" ? own.description.slice(0, 200) : null;
      }
      let helperNew: number | null = null;
      if (this.o.own?.commit === live) helperNew = 0;
      else if (this.o.own) {
        const d = await gh(`/compare/${this.o.own.commit}...${live}`);
        const files = (d.files ?? []) as { filename: string; previous_filename?: string }[];
        /* Newer than the site (put in by hand): nothing to fetch. GitHub lists 300 files at most: past that, not known. */
        helperNew = d.status === "behind" ? 0 : files.length >= 300 ? null : this.o.own.count(files.flatMap((f) => [f.filename, ...(f.previous_filename ? [f.previous_filename] : [])]));
      }
      this.status = { late, merges: waiting.length, since, live, head, vercel, checkedAt: now, error: null, helperNew };
    } catch (e) {
      /* A failed look is never "late": it says it could not look. */
      this.status = { ...this.status, late: false, checkedAt: now, error: (e as Error).message.slice(0, 200) };
    }
    return this.status;
  }

  start() {
    const loop = async () => { await this.tick(); this.timer = setTimeout(loop, this.o.everyMs ?? 5 * 60_000); this.timer.unref?.(); };
    this.timer = setTimeout(loop, 10_000);
    this.timer.unref?.();
  }
  stop() { if (this.timer) clearTimeout(this.timer); this.timer = null; }
}
