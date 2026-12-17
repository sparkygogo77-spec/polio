/**
 * 🔨 JARNOW (J, 16 Dec 2026: "i need everything updated now why cant i force an updated jar from my product folder on
 * demand of everything, go"): one press in the Builder builds a fresh Lantern Ring jar from the newest code and puts it
 * where his game loads it, with no merge chat or coordinator in between.
 *
 *   POST /jars/now {}                    pull the newest, build, install (the whole thing)
 *   POST /jars/now {relaunch: true}      the same, and if the game is open, close it, swap, start it again (the mod rejoins the world)
 *   POST /jars/now {noBuild: true, relaunch: true}
 *                                        no build: put the jar already built in (after "the game was open, it waits beside")
 *   GET  /jars/now                       how it is going: state, the step in plain words, the steps so far, the end
 *
 * It drives the tools Pleo already has, never a copy of them:
 *   agents/jar/heads.json   where the mod's all-in folder is (repo), J's Lunar mods folder (modsDir), the live jar's name
 *   agents/heavy-lock.mjs   the PC's build line: wait for a turn, give it back after (always, even after a failure)
 *   agents/jar/swap.mjs     merge every pushed mod branch, gradle build with the server tests, install, publish to jars\
 * and adds what a press on demand needs: site-10's main merged in first (the newest merged code), a copy of the jar he
 * has now kept in LanternLive\jars\backups before anything changes, one more build when a known-flaky test trips, and
 * words J can read. A failed pull or build installs nothing: the old jar stays where it is. Nothing is deleted.
 *
 * One run at a time. The run lives in this Helper; how it is going is also written to agents/jar/now.json (and the
 * whole output to agents/jar/now.log), so a Helper that restarts mid-build says the run was cut off.
 */
import { spawn } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

export type JarRun = (cmd: string, args: string[], o: { cwd: string; env?: NodeJS.ProcessEnv }) => Promise<{ code: number; out: string }>;
export type JarStep = { at: number; words: string };
export type JarNowStatus = {
  state: "idle" | "running" | "done" | "failed";
  /** The step it is on (running) or how it ended, in J's words. */
  says?: string;
  steps: JarStep[];
  startedAt?: number; endedAt?: number;
  /** done: installed (in the game's folder), waiting (game open: beside it as .new), same (nothing changed). */
  result?: "installed" | "waiting" | "same";
  /** What to do in the game, when anything. */
  inGame?: string;
  backup?: string; jar?: string; tests?: string;
  /** The last lines of the output, for "what went wrong". */
  tail?: string[];
};
type Heads = { repo: string; remote?: string; modsDir: string; liveJar: string; trashDir: string; jdk?: string };

export const LOCK_LANE = "JARNOW";
const FETCH = ["--prune", "+refs/heads/main:refs/remotes/origin/main", "+refs/heads/claude/*:refs/remotes/origin/claude/*"];
const DEAD_MS = 3 * 60 * 60_000;

export const realJarRun: JarRun = (cmd, args, o) => new Promise((done) => {
  let out = "";
  let child;
  try { child = spawn(cmd, args, { cwd: o.cwd, env: o.env ?? process.env, windowsHide: true, shell: false }); }
  catch (e) { return done({ code: -1, out: String((e as Error).message) }); }
  child.stdout?.on("data", (c: Buffer) => { out += c.toString("utf8"); });
  child.stderr?.on("data", (c: Buffer) => { out += c.toString("utf8"); });
  child.on("error", (e) => done({ code: -1, out: out + String(e.message) }));
  child.on("close", (code) => done({ code: code ?? -1, out }));
});

/** The plain words for swap.mjs's ladder step (agents/jar/lib.mjs `ladder`). */
export function inGameWords(step: string, why = ""): string {
  if (step === "0") return "";
  if (step === "a") return /\/reload/.test(why) && /F3\+T/.test(why) ? "In game: press F3+T, then type /reload." : /\/reload/.test(why) ? "In game: type /reload." : "In game: press F3+T.";
  if (step === "b") return "In game: leave the world and go back in (or type /lanternring rejoin).";
  return "";
}

/** What swap.mjs said, read back: where the jar went, the ladder step, the tests. */
export function readSwap(out: string): { installed?: string; waits?: string; waitWhy?: string; step?: string; why?: string; tests?: string } {
  const r: ReturnType<typeof readSwap> = {};
  const inst = /jar in place: (.+)/.exec(out); if (inst) r.installed = inst[1]!.trim();
  const w = /jar waits at (.+) \(([^)]*)\)\s*$/m.exec(out); if (w) { r.waits = w[1]!.trim(); r.waitWhy = w[2]!.trim(); }
  const l = /ladder: step (\S+) \((.*)\);/.exec(out); if (l) { r.step = l[1]; r.why = l[2]; }
  return r;
}

const stampOf = (t: number) => { const d = new Date(t), p = (n: number) => String(n).padStart(2, "0"); return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`; };
const tailOf = (s: string, n = 14) => s.split(/\r?\n/).map((l) => l.trimEnd()).filter((l) => l.trim()).slice(-n);

export class JarNow {
  private cur: JarNowStatus = { state: "idle", steps: [] };
  private log = "";
  private o: { pleo: string; run?: JarRun; node?: string; now?: () => number; pid?: number };
  constructor(o: JarNow["o"]) {
    this.o = o;
    try {
      const f = JSON.parse(readFileSync(this.statusFile(), "utf8")) as JarNowStatus;
      if (f && typeof f.state === "string" && Array.isArray(f.steps)) {
        this.cur = f;
        // A run this Helper did not start is not running any more: the Helper stopped (or the PC slept) mid-run.
        if (f.state === "running") this.cur = { ...f, state: "failed", endedAt: this.now(), says: "The last build was cut off (the Helper stopped mid-way). Your old jar is still in place: press again." };
      }
    } catch { /* no run yet */ }
  }
  private now() { return (this.o.now ?? Date.now)(); }
  private run() { return this.o.run ?? realJarRun; }
  private statusFile() { return join(this.o.pleo, "agents", "jar", "now.json"); }
  private headsFile() { return join(this.o.pleo, "agents", "jar", "heads.json"); }

  status(): JarNowStatus {
    // A verified local install can finish outside this running Helper. Keep an active build authoritative.
    if (this.cur.state !== "running") {
      try {
        const saved = JSON.parse(readFileSync(this.statusFile(), "utf8")) as JarNowStatus;
        if ((saved.state === "done" || saved.state === "failed") && Array.isArray(saved.steps)
          && typeof saved.endedAt === "number" && saved.endedAt > (this.cur.endedAt ?? 0)) {
          this.cur = saved;
        }
      } catch { /* Keep the last complete state during replacement. */ }
    }
    if (this.cur.state === "running" && this.cur.startedAt && this.now() - this.cur.startedAt > DEAD_MS) return { ...this.cur, says: `${this.cur.says ?? "Working"} (this has taken over 3 hours: something may be stuck)` };
    return this.cur;
  }

  private save() {
    const f = this.statusFile();
    try { mkdirSync(join(f, ".."), { recursive: true }); const tmp = `${f}.tmp-${process.pid}`; writeFileSync(tmp, JSON.stringify(this.cur, null, 1)); renameSync(tmp, f); } catch { /* the status still answers from memory */ }
    try { writeFileSync(join(this.o.pleo, "agents", "jar", "now.log"), this.log); } catch { /* as above */ }
  }
  private step(words: string) { this.cur = { ...this.cur, says: words, steps: [...this.cur.steps, { at: this.now(), words }] }; this.save(); }
  private end(state: "done" | "failed", says: string, more: Partial<JarNowStatus> = {}) {
    this.cur = { ...this.cur, ...more, state, says, endedAt: this.now(), steps: [...this.cur.steps, { at: this.now(), words: says }], tail: tailOf(this.log) };
    this.save();
  }
  private async sh(cmd: string, args: string[], cwd: string, env?: NodeJS.ProcessEnv) {
    this.log += `\n$ ${[cmd, ...args].join(" ")}\n`;
    const r = await this.run()(cmd, args, { cwd, env });
    this.log += r.out;
    return r;
  }

  /** How the run ended, said only once the build lock is given back. */
  private held: readonly ["done" | "failed", string, Partial<JarNowStatus>] | null = null;
  private hold(state: "done" | "failed", says: string, more: Partial<JarNowStatus> = {}) { this.held = [state, says, more]; }

  /** Starts a run unless one is going; answers at once (the run goes on in this Helper). */
  start(b: unknown): { ok: true; started: true } | { ok: false; status: number; error: string } {
    if (this.cur.state === "running") return { ok: false, status: 409, error: "A jar is already being built: watch it here." };
    if (!existsSync(this.headsFile())) return { ok: false, status: 404, error: "This PC has no mod project set up (agents/jar/heads.json is missing)." };
    const o = (b && typeof b === "object" ? b : {}) as { relaunch?: unknown; noBuild?: unknown };
    const relaunch = o.relaunch === true, noBuild = o.noBuild === true;
    this.log = "";
    this.cur = { state: "running", steps: [], startedAt: this.now() };
    void this.go({ relaunch, noBuild }).catch((e: unknown) => this.end("failed", `Something broke: ${String((e as Error)?.message ?? e)}. Your old jar is still in place.`));
    return { ok: true, started: true };
  }

  private async go({ relaunch, noBuild }: { relaunch: boolean; noBuild: boolean }) {
    const { pleo } = this.o;
    const node = this.o.node ?? process.execPath;
    let heads: Heads;
    try { heads = JSON.parse(readFileSync(this.headsFile(), "utf8")) as Heads; } catch { return this.hold("failed", "The mod's settings (agents/jar/heads.json) don't read. Nothing changed."); }
    if (!heads.repo || !existsSync(heads.repo)) return this.hold("failed", `The mod's folder isn't there (${heads.repo}). Nothing changed.`);
    if (!heads.modsDir || !existsSync(heads.modsDir)) return this.hold("failed", `Your game's mods folder isn't there (${heads.modsDir}). Nothing changed.`);
    const remote = heads.remote ?? "origin";
    const lock = join(pleo, "agents", "heavy-lock.mjs"), swap = join(pleo, "agents", "jar", "swap.mjs");
    const pid = String(this.o.pid ?? process.pid);
    let locked = false;
    try {
      if (!noBuild) {
        this.step("Waiting for the PC's turn to build (one big build at a time)…");
        const t = await this.sh(node, [lock, "take", LOCK_LANE, "jar on demand from the Builder", "--pid", pid, "--kind", "gradle"], pleo);
        if (t.code !== 0) return this.hold("failed", "Couldn't get a turn to build. Nothing changed: press again in a minute.");
        locked = true;

        this.step("Getting the newest code…");
        const f = await this.sh("git", ["-C", heads.repo, "fetch", remote, ...FETCH], pleo);
        if (f.code !== 0) return this.hold("failed", "Couldn't reach GitHub to get the newest code. Nothing changed: your old jar is still in place.");
        const behind = await this.sh("git", ["-C", heads.repo, "rev-list", "--count", `HEAD..${remote}/main`], pleo);
        if (Number(behind.out.trim()) > 0) {
          this.step(`Adding ${behind.out.trim()} new merged change${behind.out.trim() === "1" ? "" : "s"} from the main mod…`);
          const m = await this.sh("git", ["-C", heads.repo, "merge", "--no-edit", `${remote}/main`], pleo);
          if (m.code !== 0) {
            await this.sh("git", ["-C", heads.repo, "merge", "--abort"], pleo);
            return this.hold("failed", "The newest main mod clashed with the mod folder's own changes, so I stopped before building. Your old jar is still in place; a mod chat has to join the two by hand.");
          }
        }
      }

      const live = join(heads.modsDir, heads.liveJar);
      if (existsSync(live)) {
        const dir = join(resolve(heads.trashDir, ".."), "jars", "backups");
        const backup = join(dir, `${heads.liveJar.replace(/\.jar$/, "")}-before-${stampOf(this.now())}.jar`);
        try { mkdirSync(dir, { recursive: true }); copyFileSync(live, backup); this.cur = { ...this.cur, backup }; this.step("Kept a copy of the jar you have now."); }
        catch (e) { return this.hold("failed", `Couldn't keep a copy of your current jar first (${String((e as NodeJS.ErrnoException).code ?? e)}), so I changed nothing.`); }
      }

      const flags = [...(noBuild ? ["--no-build"] : []), ...(relaunch ? ["--relaunch"] : [])];
      this.step(noBuild ? "Putting the jar already built into your game…" : "Building the jar and running the mod's tests (a few minutes)…");
      let s = await this.sh(node, [swap, ...flags], pleo);
      if (s.code !== 0 && !noBuild && /gradlew build failed/.test(s.out)) {
        this.step("A test tripped (some are known to flip): building once more…");
        s = await this.sh(node, [swap, "--no-merge", ...flags], pleo);
      }
      if (s.code !== 0) {
        const why = /swap failed: (.+)/.exec(s.out)?.[1] ?? "";
        const words = /clashed/.test(why) ? "Two mod changes clashed when joining them, so nothing was built. Your old jar is still in place; a mod chat has to join them by hand."
          : /gradlew build failed/.test(why) ? "The build failed twice (the mod's tests or code). Your old jar is still in place."
          : `It stopped${why ? `: ${why}` : ""}. Your old jar is still in place.`;
        return this.hold("failed", words);
      }
      const r = readSwap(s.out);
      let tests: string | undefined;
      if (!noBuild) try { const n = /All (\d+) required tests? passed/i.exec(readFileSync(join(pleo, "agents", "jar", "last-build.log"), "utf8"))?.[1]; if (n) tests = `all ${n} passed`; } catch { /* no build log: say nothing about tests */ }
      if (r.waits) return this.hold("done", "Built. Your game is open, so the new jar waits beside the old one: press \"Restart the game with it\" (or close the game and press it).", { result: "waiting", jar: r.waits, tests });
      if (r.step === "0") return this.hold("done", "Your jar is already the newest: nothing changed.", { result: "same", jar: r.installed, tests });
      return this.hold("done", "Done: the new jar is in your game's mods folder.", { result: "installed", jar: r.installed, tests, inGame: inGameWords(r.step ?? "", r.why) || undefined });
    } finally {
      if (locked) await this.sh(node, [lock, "release", LOCK_LANE, "--pid", pid], pleo);
      const h = this.held ?? (["failed", "It stopped without saying why. Your old jar is still in place.", {}] as const);
      this.held = null;
      this.end(h[0], h[1], h[2]);
    }
  }
}
