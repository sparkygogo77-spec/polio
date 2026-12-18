import { readFile } from "node:fs/promises";
import { join } from "node:path";

/**
 * 🧰 HELPERKIT: the Helper's own files, as they are on the commit this Builder
 * runs. Read from the code the server runs from (the deployed function carries
 * `helper/`; so does a Builder on the PC and the tests). The read from GitHub
 * at that commit is only a second try: the repository is private, so it
 * answers 404 to everyone not signed in (🩹 SETUPFIX, 22 Nov: that 404 was the
 * whole of "SETUP FAILED"), and nothing may depend on it.
 */

/** The Builder everyone installs from: the lines and the scripts name this address, never GitHub's. */
export const BUILDER = "https://polio-two.vercel.app";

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
  install: "helper/install/install.ps1",
  uninstall: "helper/install/uninstall.ps1",
} as const;
export type HelperFile = keyof typeof HELPER_FILES;

export async function helperFile(which: HelperFile): Promise<Buffer | null> {
  const rel = HELPER_FILES[which];
  try {
    // Keep the literal prefix visible to Next's file tracer. A dynamic path at
    // the repository root bundles the entire sandbox into each installer and lanes route.
    return await readFile(join(process.cwd(), "helper", ...rel.split("/").slice(1)));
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

/**
 * 🩹 SETUPFIX: a setup script as plain text, for the commit this Builder runs.
 * The installer, the paste-in line and Update Polio Helper read it here, and
 * the same address in a browser shows it to read first.
 *
 * `?commit=<id>` says which commit the caller is about to install. When the
 * Builder has moved on since the caller asked /api/version, the answer is a
 * one-line script that stops with plain words, so a script of one commit is
 * never run to install another. PowerShell shows only "(409) Conflict" for an
 * error status and drops the words, which is why this is a script and not a status.
 */
export async function servedScript(which: "install" | "uninstall", req: Request): Promise<Response> {
  const plain = { "content-type": "text/plain; charset=utf-8", "x-content-type-options": "nosniff", "cache-control": "no-store" };
  const live = liveCommit();
  const asked = new URL(req.url).searchParams.get("commit");
  if (asked !== null && !COMMIT.test(asked)) return new Response("That is not a commit.", { status: 400, headers: plain });
  const head = { ...plain, "x-polio-commit": live ?? "" };
  if (asked && live && !live.startsWith(asked)) {
    return new Response(movedOn(live), { headers: { ...head, "x-polio-moved": "1" } });
  }
  const raw = await helperFile(which);
  if (!raw) return new Response("The script could not be read for this commit.", { status: 502, headers: plain });
  return new Response(new Uint8Array(raw) as BodyInit, { headers: head });
}

/** What a caller holding an older commit runs instead: it changes nothing and says what to do. */
export function movedOn(live: string): string {
  return `throw 'The Builder moved to a newer version (${live.slice(0, 7)}) while this ran. Run it again; for a pasted line, copy the fresh one from the Builder first.'\r\n`;
}
