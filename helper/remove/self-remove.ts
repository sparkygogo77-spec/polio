/**
 * Self-remove: a program that takes itself off the PC it is installed on,
 * asked from one page (the dock's "Remove Helper from this PC").
 *
 * Nothing here knows about Polio Helper. A program can use it when:
 *   - its install folder holds an installed.json, written by its installer:
 *       { name, root, state, instance?, quitEvent?, lock?, added: [{ kind, target }] }
 *     `added` is every thing the installer put on the PC (kinds: folder,
 *     state, registry, apps, startmenu, desktop, shortcut, task);
 *   - it has an uninstall script that reads that file, prints one line per
 *     thing (REMOVE / KEEP / END / GONE / STILL / LEFT) and takes -Root,
 *     -DryRun, -Quiet, -RemoveSettings, -Everything, -SelfDelete, -Detach,
 *     -Receipt
 *     (helper/install/uninstall.ps1 is the one written so far).
 *
 * The three parts:
 *   findInstall   which folder this running program was installed into. Only a
 *                 folder whose own installed.json names it counts, so a copy
 *                 run from a work folder can never be "removed".
 *   RemoveGate    the one-time code of the confirm step: the plan hands one
 *                 out, the removal takes it back. Good once, for two minutes,
 *                 and only for the plan it came with.
 *   selfRemover   plan() is the script's dry run, read into lists; run()
 *                 copies the script OUT of the folder it deletes (a program
 *                 can't delete the folder it runs from), has the copy start
 *                 itself as a process of its own (-Detach) and returns. The copy asks the program to quit,
 *                 ends what is left of it, removes everything, checks each
 *                 thing is gone, writes what it did to a receipt beside
 *                 itself, and deletes itself.
 */
import { spawn } from "node:child_process";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

export type RemoveItem = { kind: string; target: string };
export type RemovePlan = {
  program: string;
  root: string;
  /** Every thing the removal takes, in the order it takes them. */
  removes: RemoveItem[];
  /** What it would leave unless asked for everything (the code lane folders still use). */
  keeps: RemoveItem[];
  /** Processes of the program running now, which it ends. */
  ends: string[];
  /** What it never removes, and how J can. */
  left: { what: string; how: string }[];
};
export type RemoveStarted = { receipt: string };
export type SelfRemover = {
  plan(o?: { everything?: boolean }): Promise<RemovePlan>;
  run(o?: { everything?: boolean }): Promise<RemoveStarted>;
};

export const REMOVE_WORD = "REMOVE";
export const REMOVE_CODE_MS = 2 * 60_000;

type Manifest = { name?: unknown; root?: unknown; added?: unknown };

const same = (a: string, b: string) => resolve(a).replace(/[\\/]+$/, "").toLowerCase() === resolve(b).replace(/[\\/]+$/, "").toLowerCase();

/** The first folder whose installed.json says "I am this folder's install". */
export function findInstall(candidates: (string | undefined | null)[]): { root: string; name: string } | null {
  for (const c of candidates) {
    if (!c) continue;
    const root = resolve(c);
    let m: Manifest;
    try { m = JSON.parse(readFileSync(join(root, "installed.json"), "utf8").replace(/^\uFEFF/, "")) as Manifest; } catch { continue; }
    const added = Array.isArray(m?.added) ? (m.added as RemoveItem[]) : [];
    const mine = added.some((a) => a && a.kind === "folder" && typeof a.target === "string" && same(a.target, root));
    if (!mine || (typeof m.root === "string" && !same(m.root, root))) continue;
    return { root, name: typeof m.name === "string" && m.name ? m.name : "This program" };
  }
  return null;
}

/** One code at a time; a new plan ends the last one. */
export class RemoveGate {
  private code: { value: Buffer; until: number; everything: boolean } | null = null;
  private readonly now: () => number;
  constructor(now: () => number = Date.now) { this.now = now; }
  issue(everything = false): string {
    const value = randomBytes(24).toString("base64url");
    this.code = { value: Buffer.from(value), until: this.now() + REMOVE_CODE_MS, everything };
    return value;
  }
  /** True once, for the right code in time; any try ends the code. */
  take(given: unknown): { ok: true; everything: boolean } | { ok: false; error: string } {
    const c = this.code;
    this.code = null;
    if (!c) return { ok: false, error: "no removal is waiting: press Remove Helper from this PC again" };
    if (this.now() > c.until) return { ok: false, error: "that took too long: press Remove Helper from this PC again" };
    const g = Buffer.from(typeof given === "string" ? given : "");
    if (g.length !== c.value.length || !timingSafeEqual(g, c.value)) return { ok: false, error: "that isn't the code this removal was given: press Remove Helper from this PC again" };
    return { ok: true, everything: c.everything };
  }
}

/** The script's lines, as lists. */
export function readPlan(out: string, program: string, root: string): RemovePlan {
  const plan: RemovePlan = { program, root, removes: [], keeps: [], ends: [], left: [] };
  const lines = out.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i]!;
    const m = /^(REMOVE|KEEP) (\S+) (.+)$/.exec(l);
    if (m) { (m[1] === "REMOVE" ? plan.removes : plan.keeps).push({ kind: m[2]!, target: m[3]!.trim() }); continue; }
    const e = /^END process (.+)$/.exec(l);
    if (e) { plan.ends.push(e[1]!.trim()); continue; }
    const left = /^LEFT (.+)$/.exec(l);
    if (left) plan.left.push({ what: left[1]!.trim(), how: (lines[i + 1] ?? "").startsWith("  ") ? lines[i + 1]!.trim() : "" });
  }
  return plan;
}

export function selfRemover(o: {
  /** The install folder (findInstall's). */
  root: string;
  program: string;
  /** The uninstall script, wherever the running code keeps it. */
  script: string;
  /** More switches for the script (a test's own desktop, Start menu and registry keys). */
  args?: string[];
  /** Where the copy and the receipt go; the temp folder, never inside root. */
  tempDir?: string;
  powershell?: string;
}): SelfRemover {
  const ps = o.powershell ?? join(process.env.SystemRoot ?? "C:\\Windows", "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
  const base = (file: string) => ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", file, "-Root", o.root, "-RemoveSettings", ...(o.args ?? [])];
  const ready = () => {
    if (process.platform !== "win32") throw new Error("removing itself works on Windows only so far");
    if (!existsSync(o.script)) throw new Error("this install has no uninstall script: update it first");
    if (!findInstall([o.root])) throw new Error("this folder has no install record, so nothing is removed");
  };
  return {
    plan: ({ everything } = {}) => new Promise<RemovePlan>((done, fail) => {
      try { ready(); } catch (e) { return fail(e); }
      const child = spawn(ps, [...base(o.script), "-DryRun", ...(everything ? ["-Everything"] : [])], { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
      let out = ""; let err = "";
      child.stdout.on("data", (d: Buffer) => { out += d.toString("utf8"); });
      child.stderr.on("data", (d: Buffer) => { err += d.toString("utf8"); });
      child.on("error", fail);
      child.on("exit", (code) => code === 0 ? done(readPlan(out, o.program, o.root)) : fail(new Error(`the list couldn't be made: ${(err || out).trim().split(/\r?\n/).at(-1) ?? `exit ${code}`}`)));
    }),
    run: async ({ everything } = {}) => {
      ready();
      const dir = join(o.tempDir ?? tmpdir(), `self-remove-${randomBytes(6).toString("hex")}`);
      if (resolve(dir).toLowerCase().startsWith(resolve(o.root).toLowerCase() + "\\")) throw new Error("the temp folder is inside the program folder: nothing is removed");
      mkdirSync(dir, { recursive: true });
      const copy = join(dir, "remove.ps1");
      copyFileSync(o.script, copy);
      const receipt = join(dir, "removed.txt");
      // -Detach: the copy starts itself again as a process of its own and leaves, so
      // ending this program (its parent here) can't end the run that removes it.
      const child = spawn(ps, [...base(copy), "-Quiet", "-SelfDelete", "-Detach", "-Receipt", receipt, ...(everything ? ["-Everything"] : [])], { windowsHide: true, stdio: "ignore", cwd: dir });
      const code = await new Promise<number | null>((ok, bad) => { child.once("exit", ok); child.once("error", bad); });
      if (code !== 0) throw new Error(`the removal couldn't be started (PowerShell ended with ${code})`);
      return { receipt };
    },
  };
}
