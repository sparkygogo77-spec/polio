import { readFile } from "node:fs/promises";
import { join } from "node:path";

/**
 * 🧰 HELPERKIT: the Helper's own files, as they are on the commit this Builder
 * runs. Read from the checkout when the server has one (a Builder on the PC,
 * the tests); otherwise from GitHub at that one commit, the same place
 * `install.ps1` comes from, so the deployed Builder needs no copy of `helper/`
 * in its function and what it hands out is never a different version.
 */

export const REPO_RAW = "https://raw.githubusercontent.com/sparkygogo77-spec/polio";
const COMMIT = /^[0-9a-f]{7,40}$/;

/** The commit this deployment serves (the same answer as /api/version), or null on a local Builder. */
export function liveCommit(): string | null {
  const c = process.env.VERCEL_GIT_COMMIT_SHA?.trim() || process.env.GIT_COMMIT_SHA?.trim() || "";
  return COMMIT.test(c) ? c : null;
}

/** The files the Builder may hand out. Nothing else of the repository is reachable through here. */
export const HELPER_FILES = {
  setup: "helper/install/Polio Helper Setup.cmd",
  kitPage: "helper/dock/kit/index.html",
  dockCss: "helper/dock/dock.css",
} as const;
export type HelperFile = keyof typeof HELPER_FILES;

export async function helperFile(which: HelperFile): Promise<Buffer | null> {
  const rel = HELPER_FILES[which];
  try {
    return await readFile(join(process.cwd(), ...rel.split("/")));
  } catch { /* not in this function: read it at the commit */ }
  const c = liveCommit();
  if (!c) return null;
  try {
    const r = await fetch(`${REPO_RAW}/${c}/${rel.split("/").map(encodeURIComponent).join("/")}`, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
    return r.ok ? Buffer.from(await r.arrayBuffer()) : null;
  } catch {
    return null;
  }
}

/** The kit's zip, as From a site names it. */
export const KIT_NAME = "polio-helper-look.zip";

export const SETUP_NAME = "Polio Helper Setup.cmd";
export const SETUP_NOTE = [
  "Double-click \"Polio Helper Setup.cmd\" to install the Polio Helper (or update it in place); it needs Node 24+ and Git first.",
  "If Windows says it protected your PC, press More info, then Run anyway: the file is the one in the polio repository, at the commit named inside it.",
].join("\r\n") + "\r\n";

/** The setup file as served: the commit named on its second line, CRLF ends (cmd.exe misreads bare LF at labels and long lines). */
export function servedSetup(raw: string, commit: string | null): string {
  const lines = raw.replace(/\r\n/g, "\n").replace(/\n$/, "").split("\n");
  const said = `rem Downloaded from the Polio Builder at commit ${commit ?? "(a local Builder: no commit)"}.`;
  lines.splice(lines[0]?.trim().toLowerCase() === "@echo off" ? 1 : 0, 0, said);
  return lines.join("\r\n") + "\r\n";
}
