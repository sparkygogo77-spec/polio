/**
 * 📈 TOKENRISE2 (J, 8 Dec 2026: "it should grow icon size based on how heavy it is on my pc by GB or MB but update
 * frequently"; "the tokens/usage or GB of ram or compute being taken on my pc at once"): each chat's memory and CPU on
 * this PC, live, for the Usage page's race (GET /lanes/load).
 *
 * chats-now.json is written by the guard's look every 30-90 s, which is too slow for "update frequently" and carries no
 * CPU. This reads only the few programs that belong to a chat, when someone asks, through the guard's PowerShell that is
 * already open (a `Get-Process -Id` on a handful of pids: a few milliseconds, no new program):
 *
 *   · a chat = its chat program (from ~/.claude/sessions, read fresh each time) plus the jobs the guard's last look
 *     found it started (test server, shells, test browsers, builds);
 *   · memory = their working sets now; CPU = the processor time they used since the last read, as a share of the whole
 *     PC (as Task Manager shows it). The very first read takes a second look 0.7 s later so CPU shows at once;
 *   · one read serves every caller for 2 s, so several open pages cost one look.
 *
 * Read-only: it never stops or starts anything.
 */

/** One program as looked at now. */
export type LoadSample = { pid: number; name: string; mb: number; cpuMs: number };
/** One chat program and the jobs the guard last saw it start. `known`: the last look saw this pid as a chat program. */
export type ChatTree = { pid: number; chat: string | null; name: string; known: boolean; jobs: { kind: string; pids: number[] }[] };
export type ChatLoad = {
  pid: number; chat: string | null; name: string;
  /** Everything together, MB. */
  mb: number;
  /** The chat program alone, MB. */
  ownMb: number;
  /** Its jobs, each kind once (a test server, shells…), MB. */
  parts: { kind: string; n: number; mb: number }[];
  /** Share of the whole PC's processor time, percent (0-100); null until two reads exist. */
  cpu: number | null;
};
export type LoadView =
  | { ok: true; at: number; cores: number; everyMs: number; chats: ChatLoad[] }
  | { ok: false; at: number; error: string };
export type Prev = Map<number, { cpuMs: number; at: number }>;

/** One read serves every caller this long. */
export const FRESH_MS = 2_000;
/** The first read looks again after this, so CPU is there at once. */
export const WARM_MS = 700;

/** The chat program's own name as Get-Process gives it: a pid now held by anything else is not that chat. */
const isChatName = (name: string) => /^claude(\.exe)?$/i.test(name);

/** Every chat program from the sessions, with the jobs the guard last saw it own. Pure. */
export function chatTrees(
  sessions: { pid: number; chat: string | null; name: string }[],
  jobs: { kind: string; owner: number | null; pids: number[] }[],
  chatPids: Set<number>,
): ChatTree[] {
  const seen = new Set<number>();
  const out: ChatTree[] = [];
  for (const s of sessions) {
    if (!(s.pid > 0) || seen.has(s.pid)) continue;
    seen.add(s.pid);
    out.push({ pid: s.pid, chat: s.chat, name: s.name, known: chatPids.has(s.pid), jobs: jobs.filter((j) => j.owner === s.pid).map((j) => ({ kind: j.kind, pids: [...j.pids] })) });
  }
  return out;
}

export const pidsOf = (trees: ChatTree[]) => [...new Set(trees.flatMap((t) => [t.pid, ...t.jobs.flatMap((j) => j.pids)]))];

/** Memory and CPU per chat from one look, and what the next read measures CPU from. Pure. */
export function loadOf(trees: ChatTree[], samples: LoadSample[], prev: Prev, now: number, cores: number): { chats: ChatLoad[]; next: Prev } {
  const by = new Map(samples.map((s) => [s.pid, s]));
  const next: Prev = new Map(samples.map((s) => [s.pid, { cpuMs: s.cpuMs, at: now }]));
  const share = (pid: number): number | null => {
    const s = by.get(pid), p = prev.get(pid);
    if (!s || !p || now - p.at < 100) return null;
    const used = s.cpuMs - p.cpuMs;
    if (used < 0) return null; // the pid is a newer program now
    return (used / ((now - p.at) * Math.max(1, cores))) * 100;
  };
  const chats: ChatLoad[] = [];
  for (const t of trees) {
    const own = by.get(t.pid);
    if (!own || (!t.known && !isChatName(own.name))) continue;
    const counted = new Set([t.pid]);
    const parts: ChatLoad["parts"] = [];
    let cpu = share(t.pid);
    for (const j of t.jobs) {
      let mb = 0, n = 0;
      for (const pid of j.pids) {
        if (counted.has(pid)) continue;
        counted.add(pid);
        const s = by.get(pid);
        if (!s) continue;
        mb += s.mb;
        n = 1;
        const c = share(pid);
        if (c !== null && cpu !== null) cpu += c;
      }
      if (!n) continue;
      const same = parts.find((p) => p.kind === j.kind);
      if (same) { same.n++; same.mb += mb; } else parts.push({ kind: j.kind, n: 1, mb });
    }
    const jobsMb = parts.reduce((a, p) => a + p.mb, 0);
    chats.push({ pid: t.pid, chat: t.chat, name: t.name, mb: own.mb + jobsMb, ownMb: own.mb, parts, cpu: cpu === null ? null : Math.min(100, Math.round(cpu * 10) / 10) });
  }
  return { chats, next };
}

export type LiveLoadDeps = {
  trees(): ChatTree[];
  /** The given programs now; null when the PC could not be read. */
  sample(pids: number[]): Promise<LoadSample[] | null>;
  clock(): number;
  cores: number;
  wait?(ms: number): Promise<void>;
};

/** The live read behind GET /lanes/load: shared for FRESH_MS, one look at a time. */
export class LiveLoad {
  private prev: Prev = new Map();
  private last: LoadView | null = null;
  private busy: Promise<LoadView> | null = null;
  private readonly deps: LiveLoadDeps;
  constructor(deps: LiveLoadDeps) { this.deps = deps; }

  read(): Promise<LoadView> {
    const now = this.deps.clock();
    if (this.last && now - this.last.at < FRESH_MS) return Promise.resolve(this.last);
    if (!this.busy) this.busy = this.measure().then((v) => { this.last = v; return v; }).finally(() => { this.busy = null; });
    return this.busy;
  }

  private async measure(): Promise<LoadView> {
    const trees = this.deps.trees();
    const pids = pidsOf(trees);
    const cores = this.deps.cores;
    if (!pids.length) return { ok: true, at: this.deps.clock(), cores, everyMs: FRESH_MS, chats: [] };
    let got = await this.deps.sample(pids);
    if (!got) return { ok: false, at: this.deps.clock(), error: "could not read this PC's programs" };
    let at = this.deps.clock();
    if (!trees.some((t) => this.prev.has(t.pid))) {
      // nothing to measure CPU from yet: look again shortly, so the first answer has CPU too
      this.prev = loadOf(trees, got, new Map(), at, cores).next;
      await (this.deps.wait ?? ((ms) => new Promise<void>((ok) => setTimeout(ok, ms))))(WARM_MS);
      got = (await this.deps.sample(pids)) ?? got;
      at = this.deps.clock();
    }
    const { chats, next } = loadOf(trees, got, this.prev, at, cores);
    this.prev = next;
    return { ok: true, at, cores, everyMs: FRESH_MS, chats };
  }
}
