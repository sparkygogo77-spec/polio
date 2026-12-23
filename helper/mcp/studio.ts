/**
 * 🧰 STUDIO TOOLS (J, 23 Dec 2026: "build both"): one MCP server for any chat on this PC (Claude, Codex, Gemini), with no
 * Builder tab open. Over stdio, no dependencies: `node helper/mcp/studio.ts`.
 *
 *   ideas.list     J's notes and what became of each            (the same tool as site.ts, from the files)
 *   ideas.answer   answers one of them, in note-answers.json    (feeds/ideasAnswer.ts, under the coordinators' lock)
 *   models.list    J's models, newest first                     (Helper; the LanternLive folder itself when Helper is off)
 *   studio.status  the seats, whether Helper answers, and how many notes are lost or open
 *   site.*         the open site's tools (site.ts), only for a lane Helper gave a ticket (POLIO_SITE_TICKET)
 *
 * It writes one file, note-answers.json. seats.json is only read. Settings: POLIO_HANDOVERS (else the handovers folder
 * beside this checkout) and POLIO_HELPER_URL.
 */
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { answerIdea } from "../feeds/ideasAnswer.ts";
import { readIdeas, type Ideas, type IdeasAsk } from "../feeds/ideasLedger.ts";
import { LIVE_SITE } from "../server/phoneDoor.ts";
import { listProjects, modelAt, modelFoldersFile, readModelProjects, shelfConfigFor, withShelf, type ProjectList } from "../server/projects.ts";
import { handle as siteHandle, relay, SITE_TOOLS, type Send } from "./site.ts";

export interface StudioOpts { handovers: string; helper: string; /** Where Documents is; the tests' own. */ home?: string; site: boolean; send: Send; fetch: typeof fetch }
export function studioOpts(env: NodeJS.ProcessEnv = process.env): StudioOpts {
  return {
    handovers: env.POLIO_HANDOVERS || resolve(import.meta.dirname, "..", "..", "..", "handovers"),
    helper: (env.POLIO_HELPER_URL || "http://127.0.0.1:47821").replace(/\/+$/, ""),
    site: !!env.POLIO_SITE_TICKET, send: relay, fetch: globalThis.fetch,
  };
}

const IDEAS_LIST = SITE_TOOLS.find((t) => t.name === "ideas.list")!;
const OWN_TOOLS = [
  IDEAS_LIST,
  {
    name: "ideas.answer",
    description: "Answer one of J's notes, where J reads it in the Builder. `at` is the note's time exactly as ideas.list gives it. Say in plain words what was done or what happens next. `done` only when it is finished and checked: true takes the note off the open list.",
    inputSchema: { type: "object", required: ["at", "answer"], properties: { at: { type: "string", description: "The note's `at` from ideas.list." }, answer: { type: "string", minLength: 1, maxLength: 2000 }, done: { type: "boolean", description: "false when left out." }, by: { type: "string", maxLength: 60, description: "Who answers, as \"C122 Neon Lynx\"." } }, additionalProperties: false },
  },
  {
    name: "models.list",
    description: "J's 3D models on this PC, newest first, each with its `file` (the full path a round's `glb` wants), size, time, faces and clips. `from` says whether Helper answered or the folder was read.",
    inputSchema: { type: "object", properties: { query: { type: "string", description: "Words that must all be in the name or folder, as \"b23r opus\"." }, project: { type: "string", description: "Only this project's id." }, ext: { type: "string", enum: ["glb", "blend"], description: "glb when left out." }, limit: { type: "integer", minimum: 1, maximum: 500, description: "50 when left out." } }, additionalProperties: false },
  },
  {
    name: "studio.status",
    description: "Which coordinators hold a seat, whether Helper answers, and how many of J's notes are lost, open and done. Reads only.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
] as const;
export const studioTools = (site: boolean) => [...OWN_TOOLS, ...(site ? SITE_TOOLS.filter((t) => t.name.startsWith("site.")) : [])];

type Args = Record<string, unknown>;
type Rpc = NonNullable<Awaited<ReturnType<typeof siteHandle>>>;
const known = (a: Args, names: readonly string[]) => { const odd = Object.keys(a).filter((k) => !names.includes(k)); if (odd.length) throw new Error(`no such argument: ${odd.join(", ")}`); };

/** The ledger, but never "0 lost" because the folder is somewhere else. */
export function ideasFrom(handovers: string, ask: IdeasAsk): Ideas {
  if (!existsSync(join(handovers, "console-presses.json"))) throw new Error(`there is no console-presses.json in ${handovers} (set POLIO_HANDOVERS)`);
  return readIdeas(handovers, ask);
}

async function helperJson(o: StudioOpts, path: string, waitMs: number): Promise<unknown> {
  const res = await o.fetch(o.helper + path, { headers: { origin: LIVE_SITE }, signal: AbortSignal.timeout(waitMs) });
  if (!res.ok) throw new Error(`Helper answered ${res.status}`);
  return res.json();
}

async function models(o: StudioOpts, a: Args) {
  known(a, ["query", "project", "ext", "limit"]);
  for (const k of ["query", "project"]) if (a[k] !== undefined && typeof a[k] !== "string") throw new Error(`\`${k}\` is words`);
  if (a.ext !== undefined && a.ext !== "glb" && a.ext !== "blend") throw new Error("`ext` is glb or blend");
  if (a.limit !== undefined && !(Number.isInteger(a.limit) && (a.limit as number) >= 1 && (a.limit as number) <= 500)) throw new Error("`limit` is a whole number from 1 to 500");
  const lanes = join(o.handovers, "lanes.json"), roots = withShelf(readModelProjects(modelFoldersFile(lanes), o.home), shelfConfigFor(lanes, o.home));
  let list: ProjectList, from: "helper" | "folder" = "helper", why = "";
  try {
    list = (await helperJson(o, "/projects/models", 15_000)) as ProjectList;
    if (!Array.isArray(list?.projects)) throw new Error("Helper's answer was not a list");
  } catch (e) { from = "folder"; why = (e as Error).message; list = listProjects(roots, null); }
  const words = String(a.query ?? "").toLowerCase().split(/\s+/).filter(Boolean), ext = a.ext ?? "glb";
  const all = list.projects.filter((p) => !a.project || p.id === a.project).flatMap((p) => p.groups.flatMap((g) => g.models.map((m) => ({ project: p.id, ...m }))))
    .filter((m) => m.ext === ext && words.every((w) => m.path.toLowerCase().includes(w))).sort((x, y) => y.at - x.at);
  const shown = all.slice(0, (a.limit as number | undefined) ?? 50).map((m) => { const file = modelAt(roots, m.project, m.path)?.file; return { ...m, at: new Date(m.at).toISOString(), ...(file ? { file: file.replaceAll("\\", "/") } : {}) }; });
  return { ok: true, from, ...(why ? { why } : {}), count: all.length, shown: shown.length, models: shown };
}

async function status(o: StudioOpts) {
  let seats: unknown, helper: unknown, ideas: unknown;
  try {
    const s = JSON.parse(readFileSync(join(o.handovers, "seats.json"), "utf8").replace(/^\uFEFF/, "")) as { updated?: unknown; seats?: Args[] };
    seats = { updated: s.updated, held: (Array.isArray(s.seats) ? s.seats : []).map(({ seat, id, name, number, area, model, since }) => ({ seat, id, name, number, area, model, since })) };
  } catch (e) { seats = { error: `seats.json could not be read: ${(e as Error).message}` }; }
  try { const h = (await helperJson(o, "/health", 4000)) as Args; helper = { up: h.helper === true, version: h.version, commit: h.commit, paired: h.paired }; }
  catch (e) { helper = { up: false, why: (e as Error).message }; }
  try { ideas = ideasFrom(o.handovers, { limit: 1 }).counts; } catch (e) { ideas = { error: (e as Error).message }; }
  return { ok: true, checkedAt: new Date().toISOString(), helper, seats, ideas };
}

export const LINE_MAX = 8 * 1024 * 1024;
const VERSIONS = ["2025-06-18", "2025-03-26", "2024-11-05"];
/** One JSON-RPC message in, zero or one out. */
export async function handleStudio(msg: unknown, o: StudioOpts): Promise<Rpc | null> {
  const m = (msg && typeof msg === "object" && !Array.isArray(msg) ? msg : null) as Rpc | null;
  const fail = (code: number, message: string): Rpc => ({ jsonrpc: "2.0", id: m?.id ?? null, error: { code, message } });
  if (!m || m.jsonrpc !== "2.0" || (m.method !== undefined && typeof m.method !== "string")) return fail(-32600, "invalid request");
  const reply = (result: unknown): Rpc => ({ jsonrpc: "2.0", id: m.id ?? null, result });
  /* A notification is never answered. */
  if (m.method === undefined || m.id === undefined) return null;
  if (m.method === "initialize") {
    const asked = String(m.params?.protocolVersion ?? "");
    return reply({ protocolVersion: VERSIONS.includes(asked) ? asked : VERSIONS[0], capabilities: { tools: {} }, serverInfo: { name: "polio-studio", version: "1" }, instructions: "J's notes, models and seats on this PC; no Builder tab is needed. Read ideas.list with state lost before new work, and answer a note with ideas.answer once you have picked it up." });
  }
  if (m.method === "tools/list") return reply({ tools: studioTools(o.site) });
  if (m.method !== "tools/call") return siteHandle(m, o.send);

  const name = String(m.params?.name ?? ""), given = m.params?.arguments ?? {};
  if (!studioTools(o.site).some((t) => t.name === name)) return fail(-32602, name.startsWith("site.") ? `${name} needs a lane Helper started (POLIO_SITE_TICKET)` : `unknown tool ${name}`);
  if (typeof given !== "object" || Array.isArray(given)) return fail(-32602, "`arguments` is an object");
  const args = given as Args;
  if (name === "ideas.list" || name.startsWith("site.")) return siteHandle(m, o.send, (ask) => ideasFrom(o.handovers, ask));
  const text = (v: unknown, isError = false) => reply({ content: [{ type: "text", text: typeof v === "string" ? v : JSON.stringify(v) }], ...(isError ? { isError } : {}) });
  try {
    if (name === "models.list") return text(await models(o, args));
    if (name === "studio.status") return text(await status(o));
    known(args, ["at", "answer", "done", "by"]);
    const r = answerIdea(o.handovers, args, new Date(), "A chat (MCP)");
    return r.ok ? text(r) : text(r.error, true);
  } catch (e) { return text((e as Error).message, true); }
}

/** One JSON message per line, answered as each is ready. Nothing else is ever written to stdout. */
export function serveStudio(o = studioOpts(), input: NodeJS.ReadableStream = process.stdin, output: NodeJS.WritableStream = process.stdout): void {
  let buf = "";
  const say = (r: Rpc | null) => { if (r) output.write(`${JSON.stringify(r)}\n`); };
  input.setEncoding?.("utf8");
  input.on("data", (chunk: string) => {
    buf += chunk;
    /* C122 Fable Low: a sender that never ends its line filled this process's memory. No real message is this long. */
    if (buf.length > LINE_MAX && !buf.includes("\n")) { buf = ""; say({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "parse error: the message is too long" } }); return; }
    let at: number;
    while ((at = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, at).trim();
      buf = buf.slice(at + 1);
      if (!line) continue;
      let msg: unknown;
      try { msg = JSON.parse(line); } catch { say({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "parse error" } }); continue; }
      handleStudio(msg, o).then(say, (e: Error) => say({ jsonrpc: "2.0", id: (msg as Rpc | null)?.id ?? null, error: { code: -32603, message: e.message } }));
    }
  });
}

if (process.argv[1] && /[\\/]mcp[\\/]studio\.(ts|mjs|js)$/.test(process.argv[1])) serveStudio();
