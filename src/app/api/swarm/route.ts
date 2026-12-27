import { existsSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { actionOf, readSwarmFiles, remoteReason, type SwarmSnapshot } from "@/features/agents/swarmData";

/**
 * The swarm's live state, where the Builder runs on the PC that has it (a checkout sits next to `handovers/`).
 * On a deployment there is no such folder: `available` is false.
 *
 *   GET   the state, whether the STOP file is there, and whether this visitor may press the button
 *   POST  { action: "pause" | "resume" }: puts the STOP file there or takes it away. This computer only, else 403.
 *
 * It touches that one file and starts or ends no process. `SWARM_DIR` points elsewhere (the test's own folder).
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const dirOf = () => process.env.SWARM_DIR || join(/* turbopackIgnore: true */ process.cwd(), "..", "handovers", "open", "opus-swarm");
const at = (name: string) => join(/* turbopackIgnore: true */ dirOf(), name);
const answer = (body: unknown, status = 200) => Response.json(body, { status, headers: { "cache-control": "no-store" } });
const codeOf = (e: unknown) => (e as NodeJS.ErrnoException | null)?.code;

function text(name: string): string | null {
  try { return readFileSync(/* turbopackIgnore: true */ at(name), "utf8"); } catch { return null; }
}
function changedAt(name: string): number {
  try { return statSync(/* turbopackIgnore: true */ at(name)).mtimeMs; } catch { return 0; }
}
/** Signal 0 only asks. "Not allowed" still means it is there. */
function aliveOf(pid: number | null): boolean | null {
  if (pid === null) return null;
  try { process.kill(pid, 0); return true; } catch (e) { return codeOf(e) === "EPERM"; }
}

function snapshot(canControl: boolean): SwarmSnapshot {
  const available = existsSync(/* turbopackIgnore: true */ dirOf());
  const state = available ? readSwarmFiles(text("state.json"), text("STATUS.md")) : null;
  return {
    available, state, canControl: available && canControl,
    stop: available && existsSync(/* turbopackIgnore: true */ at("STOP")),
    alive: aliveOf(state?.pid ?? null),
    activityAt: Math.max(state?.heartbeatAt ?? 0, changedAt("swarm.log"), changedAt("state.json")) || null,
    readAt: Date.now(),
  };
}

export async function GET(req: Request) {
  return answer(snapshot(remoteReason(req.headers) === null));
}

export async function POST(req: Request) {
  const why = remoteReason(req.headers);
  if (why) return answer({ error: `Only the Builder on this PC can do that (${why}).` }, 403);
  /* A form on another page can post plain text without asking first; JSON it cannot. */
  if (!/^application\/json\b/i.test(req.headers.get("content-type") ?? "")) return answer({ error: "Send JSON." }, 415);
  const action = actionOf(await req.json().catch(() => null));
  if (!action) return answer({ error: "The action is pause or resume." }, 400);
  if (!existsSync(/* turbopackIgnore: true */ dirOf())) return answer({ error: "There is no swarm on this computer." }, 404);

  /* One step each, with no look first: "wx" makes the file or says it was there; the removal does the same. */
  let changed = true;
  try {
    if (action === "pause") writeFileSync(/* turbopackIgnore: true */ at("STOP"), `Paused from the Builder's swarm panel, ${new Date().toISOString()}\n`, { flag: "wx" });
    else rmSync(/* turbopackIgnore: true */ at("STOP"));
  } catch (e) {
    if (codeOf(e) !== (action === "pause" ? "EEXIST" : "ENOENT")) return answer({ error: `The STOP file could not be ${action === "pause" ? "written" : "removed"} (${codeOf(e) ?? "unknown"}).` }, 500);
    changed = false;
  }
  return answer({ ...snapshot(true), changed });
}
