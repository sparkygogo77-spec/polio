/**
 * 🛞 DRIVE (J, 28 Nov: "can we give the helper the ability to give agents to actually use the builder like a software
 * and the way you use the built in browser but as seamless and much faster updates and clicks?").
 *
 * A Pleo chat on this PC runs `node agents/drive.mjs …`; this hands its actions to the Builder J has open, and the
 * Builder's answer back, in the same second. The Builder carries them out through the store's own actions (the site
 * bridge's `answer`), so a batch that changes the board is one step on J's Undo list.
 *
 *   POST /drive          from a chat: no Origin (a browser always sends one on a POST, so no page gets here) and the
 *                        drive key in `x-polio-drive`, the key this Helper writes to `<Pleo>/agents/running/drive.key` (machine-only, never synced; only
 *                        what runs on this PC as J can read it). Body `{chat, name?, actions}`. The chat's grant (the
 *                        board and parts J gave it) is read here from `<Pleo>/handovers/drive-grants.json`, never
 *                        taken from the chat. Waits for the Builder's reply (DRIVE_WAIT_MS), then answers with it.
 *   GET  /drive/next     from the Builder (its origin only): waits up to NEXT_WAIT_MS for commands, then answers
 *                        `{stopped, commands}`. Taken only while this Helper is paired.
 *   POST /drive/reply    from the Builder: `{id, ok, result | says}` for one command it took.
 *   POST /drive/stop     from the Builder: J's Stop key, `{stop: true | false}`. Stopped, every waiting and new call is
 *                        refused at once.
 *   GET  /drive/state    from the Builder or a chat: stopped, whether a Builder is listening, who drove last.
 *
 * Never here: publishing, exporting, deleting a board or site, Keys, accounts or sites settings. The action list
 * (`DRIVE_ACTIONS`) has no word for them, and the Builder's own gate (`drive/model.ts`, then `checkApply`) refuses a
 * patch that names one.
 */
import { randomBytes, timingSafeEqual } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { dirname, join } from "node:path";

/** What a chat may ask for (the Builder maps each to the store's own actions). */
export const DRIVE_ACTIONS = ["read", "outline", "picked", "at", "select", "move", "stretch", "style", "text", "font", "add", "picture", "mark", "open"] as const;
/** How long a chat's call waits for the Builder. */
export const DRIVE_WAIT_MS = 8_000;
/** How long the Builder's GET /drive/next is held open with nothing to hand it. */
export const NEXT_WAIT_MS = 20_000;
/** A Builder that hasn't asked for this long is not listening. */
const LISTEN_MS = NEXT_WAIT_MS + 10_000;
const MAX_ACTIONS = 40;
const MAX_BODY = 256 * 1024;

export type Grant = { site: string; parts?: string[]; page?: string; given?: string };
export type DriveCommand = { id: string; chat: string; emoji: string; pane: string; name: string; grant: Grant | null; actions: unknown[]; at: number };
type Waiting = { cmd: DriveCommand; answer: (r: unknown) => void; timer: ReturnType<typeof setTimeout> };

export const driveKeyFileFor = (lanesFile: string) => join(dirname(dirname(lanesFile)), "agents", "running", "drive.key");
export const driveGrantsFileFor = (lanesFile: string) => join(dirname(lanesFile), "drive-grants.json");

/** The key chats on this PC send: made once, kept in the Pleo folder. */
export function driveKey(file: string): string {
  try { const k = readFileSync(file, "utf8").trim(); if (k.length >= 32) return k; } catch { /* none yet */ }
  const k = randomBytes(24).toString("base64url");
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, k + "\n", { mode: 0o600 });
  return k;
}

const CODE = /^[A-Z0-9]{2,16}$/;
const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");

/** The grant J gave a chat (his Mark up press's targets, or the item named in its brief), or null. */
export function grantOf(file: string | null, chat: string): Grant | null {
  if (!file || !existsSync(file)) return null;
  try {
    const all = JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>;
    const g = (all?.grants as Record<string, unknown> | undefined)?.[chat] as Record<string, unknown> | undefined;
    if (!g || typeof g.site !== "string" || !g.site) return null;
    const parts = Array.isArray(g.parts) ? g.parts.filter((p): p is string => typeof p === "string").slice(0, 200) : undefined;
    return { site: g.site, ...(parts?.length ? { parts } : {}), ...(typeof g.page === "string" ? { page: g.page } : {}), ...(typeof g.given === "string" ? { given: g.given } : {}) };
  } catch { return null; }
}

/** A chat's emoji and its pane (its session id) from lanes.json: its cursor starts from that pane in the C-Panel. */
function rowOf(lanesFile: string | null, chat: string): { emoji: string; pane: string } {
  if (!lanesFile) return { emoji: "", pane: "" };
  try {
    const l = JSON.parse(readFileSync(lanesFile, "utf8")) as { coordinators?: { chats?: { code?: string; emoji?: string; id?: string }[] }[] };
    for (const c of l.coordinators ?? []) for (const r of c.chats ?? []) if (r.code === chat) return { emoji: typeof r.emoji === "string" ? r.emoji.slice(0, 8) : "", pane: typeof r.id === "string" && /^local_[\w-]{4,80}$/.test(r.id) ? r.id : "" };
  } catch { /* no row */ }
  return { emoji: "", pane: "" };
}

/** The problems with a chat's call, before it goes to the Builder (the Builder checks again, against the board). */
export function driveProblems(b: unknown): string[] {
  if (!b || typeof b !== "object") return ["not a drive call"];
  const q = b as Record<string, unknown>;
  const out: string[] = [];
  if (typeof q.chat !== "string" || !CODE.test(q.chat)) out.push("say which chat you are: --as CODE (its code word)");
  if (!Array.isArray(q.actions) || !q.actions.length) return [...out, "a call needs at least one action"];
  if (q.actions.length > MAX_ACTIONS) out.push(`at most ${MAX_ACTIONS} actions in one call`);
  q.actions.forEach((a, i) => {
    const d = (a as { do?: unknown } | null)?.do;
    if (!(DRIVE_ACTIONS as readonly string[]).includes(d as string)) out.push(`actions[${i}]: ${JSON.stringify(d)} isn't something a chat can do in the Builder (${DRIVE_ACTIONS.join(", ")})`);
  });
  return out;
}

export class DriveHub {
  stopped = false;
  private queue: DriveCommand[] = [];
  private waiting = new Map<string, Waiting>();
  private listeners = new Set<(cmds: DriveCommand[]) => void>();
  private seq = 0;
  private seenAt = 0;
  private last: { chat: string; emoji: string; at: number; ok: boolean } | null = null;

  private opts: { waitMs?: number; nextWaitMs?: number };
  constructor(opts: { waitMs?: number; nextWaitMs?: number } = {}) { this.opts = opts; }

  listening(now = Date.now()) { return now - this.seenAt < LISTEN_MS || this.listeners.size > 0; }

  state() { return { ok: true, stopped: this.stopped, listening: this.listening(), waiting: this.waiting.size, last: this.last }; }

  /** A chat's call: answered with the Builder's reply, or why it couldn't go. */
  call(c: Omit<DriveCommand, "id" | "at">): Promise<{ status: number; body: unknown }> {
    if (this.stopped) return Promise.resolve({ status: 423, body: { ok: false, says: "J pressed Stop in the C-Panel: no chat drives the Builder until he lets them again" } });
    if (!this.listening()) return Promise.resolve({ status: 503, body: { ok: false, says: "no Builder is open with this Helper (open polio-two.vercel.app/builder on this PC)" } });
    const cmd: DriveCommand = { ...c, id: `${c.chat}-${++this.seq}-${randomBytes(6).toString("base64url")}`, at: Date.now() };
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.waiting.delete(cmd.id);
        this.queue = this.queue.filter((q) => q.id !== cmd.id);
        resolve({ status: 504, body: { ok: false, says: "the Builder didn't answer in time" } });
      }, this.opts.waitMs ?? DRIVE_WAIT_MS);
      this.waiting.set(cmd.id, { cmd, timer, answer: (r) => { clearTimeout(timer); this.waiting.delete(cmd.id); const ok = (r as { ok?: unknown })?.ok === true; this.last = { chat: cmd.chat, emoji: cmd.emoji, at: Date.now(), ok }; resolve({ status: 200, body: r }); } });
      this.queue.push(cmd);
      this.flush();
    });
  }

  private flush() {
    if (!this.queue.length || !this.listeners.size) return;
    const cmds = this.queue.splice(0);
    const [first] = this.listeners;
    this.listeners.delete(first!);
    first!(cmds);
  }

  /** The Builder asks for work: now if there is some, else when some comes, else empty after a while. */
  next(): Promise<DriveCommand[]> {
    this.seenAt = Date.now();
    if (this.stopped) return Promise.resolve([]);
    if (this.queue.length) return Promise.resolve(this.queue.splice(0));
    return new Promise((resolve) => {
      const done = (cmds: DriveCommand[]) => { clearTimeout(t); this.seenAt = Date.now(); resolve(cmds); };
      const t = setTimeout(() => { this.listeners.delete(done); this.seenAt = Date.now(); resolve([]); }, this.opts.nextWaitMs ?? NEXT_WAIT_MS);
      this.listeners.add(done);
    });
  }

  /** The Builder's ask went away before it got them (a reload): they go to the next one. */
  requeue(cmds: DriveCommand[]) {
    const live = cmds.filter((c) => this.waiting.has(c.id));
    if (live.length) { this.queue.unshift(...live); this.flush(); }
  }

  reply(b: unknown): { status: number; body: unknown } {
    const q = (b ?? {}) as Record<string, unknown>;
    const w = typeof q.id === "string" ? this.waiting.get(q.id) : undefined;
    if (!w) return { status: 404, body: { ok: false, error: "no drive call waits with that id" } };
    if (typeof q.ok !== "boolean") return { status: 400, body: { ok: false, error: "not a drive reply" } };
    w.answer(q.ok ? { ok: true, result: q.result ?? null } : { ok: false, says: str(q.says, 2000) || "the Builder refused it" });
    return { status: 200, body: { ok: true } };
  }

  /** J's Stop key: every waiting call is refused at once, and new ones until he lets them again. */
  stop(on: boolean) {
    this.stopped = on;
    if (on) {
      this.queue = [];
      for (const w of [...this.waiting.values()]) w.answer({ ok: false, says: "J pressed Stop in the C-Panel" });
      for (const l of [...this.listeners]) { this.listeners.delete(l); l([]); }
    }
    return this.state();
  }
}

const safeEq = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };

function readBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    let size = 0; const parts: Buffer[] = [];
    req.on("data", (c: Buffer) => { size += c.length; if (size > MAX_BODY) { reject(new Error("too big")); req.destroy(); } else parts.push(c); });
    req.on("end", () => { try { resolve(parts.length ? JSON.parse(Buffer.concat(parts).toString("utf8")) : {}); } catch { reject(new Error("not JSON")); } });
    req.on("error", reject);
  });
}

export type DriveCtx = {
  who: "builder" | "dock" | "none"; builder: string; method: string; path: string;
  hub: DriveHub; key: string | null; paired: boolean; lanesFile: string | null; grantsFile: string | null;
};

/** Every /drive route (server.ts sends them all here, before anything else answers). */
export async function handleDrive(req: IncomingMessage, res: ServerResponse, c: DriveCtx): Promise<void> {
  const cors: Record<string, string> = c.who === "builder" ? { "access-control-allow-origin": c.builder, vary: "Origin" } : {};
  const send = (status: number, body: unknown) => { res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store", "x-content-type-options": "nosniff", ...cors }); res.end(JSON.stringify(body)); };
  const { method, path, hub } = c;

  if (c.who === "builder") {
    if (method === "OPTIONS" && ["/drive/next", "/drive/reply", "/drive/stop", "/drive/state"].includes(path)) {
      res.writeHead(204, { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type", "access-control-max-age": "600" });
      return void res.end();
    }
    if (path === "/drive/state" && method === "GET") return send(200, hub.state());
    if (!c.paired) return send(403, { ok: false, error: "pair the Helper with the Builder first" });
    if (path === "/drive/next" && method === "GET") {
      let gone = false;
      res.on("close", () => { gone = true; });
      const cmds = await hub.next();
      if (gone) { hub.requeue(cmds); return; }
      return send(200, { ok: true, stopped: hub.stopped, commands: cmds });
    }
    if ((path === "/drive/reply" || path === "/drive/stop") && method === "POST") {
      let b: unknown;
      try { b = await readBody(req); } catch (e) { return send(400, { ok: false, error: String((e as Error).message) }); }
      if (path === "/drive/stop") return send(200, hub.stop((b as { stop?: unknown })?.stop !== false));
      const r = hub.reply(b);
      return send(r.status, r.body);
    }
    return send(405, { ok: false, error: "not a drive route for the Builder" });
  }

  if (c.who !== "none") return send(403, { ok: false, error: "drive calls come from a chat on this PC or from the Builder" });
  const key = req.headers["x-polio-drive"];
  if (!c.key || typeof key !== "string" || !safeEq(key, c.key)) return send(401, { ok: false, says: "no drive key, or not this Helper's (it is in Pleo/agents/running/drive.key)" });
  if (path === "/drive/state" && method === "GET") return send(200, hub.state());
  if (path !== "/drive" || method !== "POST") return send(405, { ok: false, error: "POST /drive" });
  let b: unknown;
  try { b = await readBody(req); } catch (e) { return send(400, { ok: false, says: String((e as Error).message) }); }
  const p = driveProblems(b);
  if (p.length) return send(400, { ok: false, says: p.join("; ") });
  const q = b as { chat: string; name?: unknown; actions: unknown[] };
  const grant = grantOf(c.grantsFile, q.chat);
  const r = await hub.call({ chat: q.chat, ...rowOf(c.lanesFile, q.chat), name: str(q.name, 80) || "drive", grant, actions: q.actions });
  return send(r.status, r.body);
}
