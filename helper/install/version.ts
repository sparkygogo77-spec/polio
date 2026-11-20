/**
 * Which Polio Helper this is: the version and commit install.ps1 wrote in
 * <program folder>/version.json, else the commit its code is held at (read
 * from the clone's .git, no git process). GET /health answers with it, so the
 * Builder and the coordinator can tell an old Helper.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export type Installed = { name: string; version: string | null; commit: string | null; installedAt: string | null };

const SHA = /^[0-9a-f]{40}$/;

/** The commit a clone is at: a detached HEAD holds it, a branch names a ref (loose or packed). */
export function headCommit(repo: string): string | null {
  try {
    const head = readFileSync(join(repo, ".git", "HEAD"), "utf8").trim();
    if (SHA.test(head)) return head;
    const ref = /^ref: (.+)$/.exec(head)?.[1];
    if (!ref) return null;
    const loose = join(repo, ".git", ...ref.split("/"));
    if (existsSync(loose)) { const s = readFileSync(loose, "utf8").trim(); return SHA.test(s) ? s : null; }
    const packed = readFileSync(join(repo, ".git", "packed-refs"), "utf8").split(/\r?\n/).find((l) => l.endsWith(` ${ref}`));
    const s = packed?.split(" ")[0] ?? "";
    return SHA.test(s) ? s : null;
  } catch { return null; }
}

export function readInstalled(installDir: string | undefined, repo: string): Installed {
  let v: Partial<Installed> = {};
  try { if (installDir) v = JSON.parse(readFileSync(join(installDir, "version.json"), "utf8")); } catch { v = {}; }
  const str = (x: unknown) => (typeof x === "string" && x ? x : null);
  const commit = str(v.commit) ?? headCommit(repo);
  return { name: str(v.name) ?? "Polio Helper", version: str(v.version), commit: commit && SHA.test(commit) ? commit : null, installedAt: str(v.installedAt) };
}
