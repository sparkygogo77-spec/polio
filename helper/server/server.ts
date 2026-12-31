/**
 * The helper's loopback server (proposal, section 4, "Safety").
 *
 * - Listens on 127.0.0.1 only, so nothing off the PC can reach it.
 * - Host must be exactly 127.0.0.1:<port>. That stops DNS rebinding, where
 *   a site's own name is made to point at 127.0.0.1: the browser would
 *   still send that site's name as Host.
 * - Two origins, and what each may do:
 *     https://polio-two.vercel.app   the Builder page: only GET /health, to
 *                                    see that a helper is there, GET /lanes,
 *                                    the lanes board's read-only feed, and
 *                                    POST /lanes/answer, J's press on one of
 *                                    the coordinator's questions, which sets
 *                                    that question's answer and answeredAt
 *                                    and nothing else, and POST /lanes/ask,
 *                                    J asking for new options on one, which
 *                                    sets its ask and askedAt and nothing
 *                                    else; POST /lanes/archive, one
 *                                    chat's archived mark; POST
 *                                    /lanes/press, one row appended to
 *                                    console-presses.json for the
 *                                    coordinator (a model asked for, a
 *                                    picture chosen, a check ticked);
 *                                    GET /lanes/marks, the coordinator's
 *                                    marks-status.json as it is (🌱 GROW);
 *                                    POST /lanes/name, a chat renamed on
 *                                    the naming card (its code and emoji
 *                                    in lanes.json, plus a name press); and
 *                                    GET /lanes/pc, what each chat costs
 *                                    the PC as sums and kinds, never a
 *                                    pid, a path or a command line (CORS
 *                                    allows exactly this origin, nothing
 *                                    else). 🧹 SWEEP: GET /lanes/chats, each
 *                                    Claude chat program on this PC (name,
 *                                    idle minutes, memory, pid; no path or
 *                                    command), and POST /lanes/chats/stop,
 *                                    J's Stop on one of those rows: only a
 *                                    pid on that list that is still a Claude
 *                                    Code program or a `next` server
 *     http://127.0.0.1:<port>        the dock: the frame this server draws
 *                                    inside the Builder (GET /dock). Pairing,
 *                                    requests, the stream and every control
 *   A request with any other Origin, or none, is refused (GET /dock alone
 *   is a page load, which carries no Origin; the page's frame-ancestors
 *   lets only the Builder frame it). GET /lanes/file/<path> (and 📥 GET
 *   /lanes/download/<path>, a file on a chat's `files` list) is the other
 *   exception: the decisions panel's pictures, files under handovers/ that
 *   an <img> or a frame loads with no Origin. Read-only, pictures and what
 *   an html design pulls in only, and an html page always sandboxed.
 * - Everything after pairing needs the token, which lives in the dock frame
 *   and never in a URL. A script on the Builder page (a captured site's,
 *   say) can't read the frame or send its Origin, so it can't drive this.
 * - Pause, Stop and the rest are taken only from the dock, and only as J.
 * - Remove Helper from this PC (helper/remove/self-remove.ts) is two steps,
 *   both from the paired dock as J: POST /remove/plan answers with what
 *   would be removed and a one-time code; POST /remove takes that code back
 *   (good once, for two minutes) with the word REMOVE typed, and only then
 *   starts the removal. The Builder page, a lane's ticket, a request with no
 *   Origin or no token, and a code used before are all refused.
 *
 * The stream is newline-delimited JSON over a plain streamed response, not
 * a WebSocket (Chrome's local-network rules gate those separately).
 *
 * The site relay (helper/mcp/site.ts → the Builder's bridge.ts):
 *   POST /site        from a lane's MCP server: no Origin (a browser always
 *                     sends one on a POST, so no page gets here), and the
 *                     lane's ticket in x-polio-lane (tickets.ts). The request
 *                     goes down the newest paired dock stream as a
 *                     `{kind: "site", lane, request}` line; the dock posts it
 *                     to the Builder and the answer comes back on
 *   POST /site/reply  from the dock, with the token. The waiting /site call
 *                     answers with the Builder's reply.
 *   Nothing else is open to a ticket, and a ticket never reaches a control.
 *   Every call is logged, accepted or refused (bridgeLog.ts); a refusal also
 *   goes down the dock's stream as a `{kind: "site-log", entry}` line.
 */
import { liveFileFor, pressesFileFor, readLive } from "./livework.ts";
import { docFileRead } from "./docFile.ts";
import { heavyLockFor, readRenders, renderDirFor, renderPictureAt } from "./renders.ts";
import { readStudio, studioPictureAt, TermHub } from "./studio.ts";
import { logsDirFor, readTimeline } from "./timeline.ts";
import { handleExt, pleoFor, type ExtCtx, type Spawner } from "./ext.ts";
import { watchJobs } from "./gemini.ts";
import { watchNanoJobs } from "./nanolink.ts";
import { watchNeon } from "../coordinator/neon.ts";
import { DriveHub, driveGrantsFileFor, driveKey, driveKeyFileFor, handleDrive } from "./drive.ts";
import type { SelfUpdate } from "./selfUpdate.ts";
import type { LagStatus } from "./liveLag.ts";
import { createServer, type IncomingMessage, type ServerResponse, type Server } from "node:http";
import { timingSafeEqual } from "node:crypto";
import { pcLaneControl } from "./pcLanes.ts";
import type { Apply } from "../pcguard/control.ts";
import { Reader } from "./reads/reader.ts";
import type { JobName } from "./reads/jobs.ts";
import { createReadStream, existsSync, readFileSync, statSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { problems, type Message, type Plan } from "../contract.ts";
import type { ControlResult } from "../agents/runner.ts";
import { describeCall, type BridgeLog } from "./bridgeLog.ts";
import type { PhoneLink } from "./phone.ts";
import type { FeedStatus } from "./feedSnapshot.ts";
import { readRefs } from "./refs.ts";
import { ideasAsk } from "../feeds/ideasLedger.ts";
import { answerIdea, isIdeaAnswer } from "../feeds/ideasAnswer.ts";
import { tuneAsksAfter, tuneDirFor, tuneReply } from "./tune.ts";
import { answerPick, MOB_MAX_BODY, openPicks, resizeModel, startMob } from "./mobmaker.ts";
import { answerLanes, archiveLanes, askLanes, costFor, downloadFileAt, downloadHeaders, lanesFileAt, lanesFileHeaders, nameLanes, pressLanes, readMarks, readVerdicts, type LanesFiles } from "./lanes.ts";
import { groupChatFileFor, postGroupChat, groupChatText } from "./groupchat.ts";
import { sinceText } from "./since.ts";
import { MARKUP_MAX_BODY } from "./markup.ts";
import type { JarNow } from "./jarNow.ts";
import { DOORS, PRESS_EXTRA, jarFileAt, jarsDirDefault, readJarsIndex, readJarswapLog, readRunning, readTestRun, readTestRuns, startLane, stopLane, testFrameAt, testviewDirFor, type AgentsLister, type Opener } from "./bridge.ts";
import { readScenes, saveScene, SCENE_MAX_BODY } from "./scenes.ts";
import { readMobs, saveMobs } from "./mobs.ts";
import { handlePack } from "../pack/route.ts";
import { benchRoute } from "./bench.ts";
import { limitsFileFor, readLimits, readUsageLimits, setLimit } from "./limits.ts";
import { KEEP_EVERY_MS, WatcherKeeper, chatsNowFileFor, forDisplay, freshen, readChatsNow, stopProgram, type Starter, type StopDeps } from "./chatsNow.ts";
import { WorkingReads, workingApps } from "./workingChats.ts";
import { readAllDesktopTitles } from "./desktopTitles.ts";
import type { Pairing } from "./pairing.ts";
import type { LookRead } from "./looks.ts";
import type { PeekNo, PeekRead, PeekWords } from "./peek.ts";
import { watchDirsFor } from "./watch.ts";
import { REMOVE_CODE_MS, REMOVE_WORD, RemoveGate, type SelfRemover } from "../remove/self-remove.ts";
import type { SiteTickets } from "./tickets.ts";
import { saveTake, TAKE_MAX } from "./takes.ts";
import { haveOf } from "../../src/features/agents/lanesDelta.ts";
import { convert, etagMatches, findBlender, madeGlbOf, modelAt, modelEtag, modelFoldersFile, previewOf, readModelProjects, shelfConfigFor, withShelf } from "./projects.ts";
import { pullShelf, shelfOnStart, shelfState } from "./gitshelf.ts";
import { connectRepo, downloadOf, forgetRepo, listLinks, pullRepo, reposFileFor } from "./repos.ts";
import type { PcGuard } from "../pcguard/guard.ts";
import { handleClips } from "../clip/route.ts";
import type { ClipRecorder } from "../clip/recorder.ts";

/** What the server needs behind it: the runner alone, or the coordinator's queue in front of it. */
export type RunnerLike = {
  subscribe(fn: (m: Message) => void): () => void;
  snapshot(): Message[];
  submit(req: Message): Plan | Promise<Plan>;
  control(c: Message): Promise<ControlResult>;
};

export const BUILDER_ORIGIN = "https://polio-two.vercel.app";
export const HELPER_PORT = 47821;
/** 🎞 ANIMCOURSE (J, 10 Dec: "every time the helper is restarted generate new simulated environments of the mobs"): when this Helper started. `/health` says it, and the Builder makes each mob's home ground from it, so a restart is a new place. */
export const HELPER_STARTED = Date.now();
const MAX_BODY = 1 << 20;
const SITE_OPS = ["read", "outline", "picked", "at", "select", "shot", "apply"];
/** How long a site call waits for the Builder before it says so. */
export const SITE_WAIT_MS = 60_000;
const DOCK_PAGE = fileURLToPath(new URL("../dock/index.html", import.meta.url));
/** 🎛 STUDIO: the dock's terminal page (studio.ts), framed in the Builder's Studio tab. */
const TERM_PAGE = fileURLToPath(new URL("../dock/term.html", import.meta.url));
/** One plain file name inside helper/dock: no folders, no dot-dot. */
const DOCK_FILE = /^\/dock\/[a-z0-9-]+\.(ts|css|js|mjs|svg)$/;
/** The pure parts of helper/pc the dock's "Everything Claude is doing" imports (never read.ts, stop.ts or watch.ts). */
const PC_FILE = /^\/pc\/(fake|plan|tree|label|types)\.ts$/;
const TYPES: Record<string, string> = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript", ".ts": "text/javascript", ".svg": "image/svg+xml" };

export type HelperServer = { server: Server; port: number; close(): Promise<void> };

/** What the dock shows of the caps: null is "no cap of that kind". */
export type CapsView = { tokensPerDay: number | null; tokensPerRequest: number | null; today: number };
export type PcReader = {
  read(): Promise<unknown>;
  stop(pid: number, created: number, confirmSession: boolean): Promise<unknown>;
  stopIdle(minutes: number): Promise<unknown>;
};

type Who = "builder" | "preview" | "dock" | "none";

const PREVIEW_READ_EXACT = new Set([
  "/health",
  "/lanes",
  "/lanes/verdicts",
  "/lanes/ideas",
  "/lanes/pc",
  "/lanes/marks",
  "/lanes/watch",
  "/lanes/peek",
  "/lanes/agent-chats",
  "/lanes/agent-chats/read",
  "/lanes/looks",
  "/lanes/looks/pic",
  "/lanes/live",
  "/lanes/doc",
  "/lanes/renders",
  "/lanes/studio",
  "/lanes/timeline",
  "/lanes/usage",
  "/lanes/tokens",
  "/lanes/kits",
  "/lanes/chats",
  "/lanes/load",
  "/lanes/running",
  "/lanes/mobs",
  "/lanes/refs",
  "/lanes/scenes",
  "/lanes/groupchat",
  "/projects/models",
  "/projects/model",
  "/projects/preview",
  "/limits",
  "/limits/usage",
  "/jars",
  "/jars/now",
  "/jars/log",
  "/mobmaker/picks",
  "/ext",
  "/live/lag",
  "/feed/status",
  "/bench",
  "/drive/state",
  "/testview/runs",
]);

/** User feedback/rating/scene save routes that registered local Builder previews may POST (matching live Builder). */
const PREVIEW_FEEDBACK_POST = new Set([
  "/lanes/press",
  "/lanes/answer",
  "/lanes/ask",
  "/lanes/archive",
  "/lanes/name",
  "/lanes/tune",
  "/lanes/scene",
  "/lanes/mobs",
  "/lanes/groupchat",
]);

function isPreviewReadPath(p: string): boolean {
  return (
    PREVIEW_READ_EXACT.has(p) ||
    p.startsWith("/lanes/file/") ||
    p.startsWith("/lanes/renders/") ||
    p.startsWith("/lanes/studio/") ||
    p.startsWith("/testview/runs/") ||
    p.startsWith("/ext/")
  );
}

/** Each chat's desktop title, for the lists of running programs. */
function titleOfChat(lanesFile: string) {
  const titles = readAllDesktopTitles(dirname(lanesFile));
  return (chat: string | null, session: string | null) => titles.resolve(chat ?? "", { sessionId: session ?? undefined });
}

export async function startHelperServer(opts: {
  runner: RunnerLike; pairing: Pairing; port?: number; builderOrigin?: string;
  /** 🫀 HELPERSTEADY: the reading thread, when main.ts shares its own. */
  reads?: Reader;
  /** Lane tickets for POST /site; without them the relay refuses every call. */
  tickets?: SiteTickets; siteWaitMs?: number;
  /** 🛞 DRIVE: chats acting in the open Builder (drive.ts); made here when not given. */
  drive?: DriveHub;
  /** 🎛 STUDIO: J's terminals (studio.ts); made here, in the Pleo folder, when not given. */
  terms?: TermHub;
  /** Where every site call is kept; without one, refusals still reach an open dock. */
  siteLog?: BridgeLog;
  /** The lanes board's files; without them GET /lanes answers with no feed. */
  lanes?: LanesFiles;
  /** The token caps: GET /caps shows them, POST /caps {by: "j", tokensPerDay} changes the daily one. */
  caps?: { get(): CapsView; set(c: { tokensPerDay: number }): void };
  /** 🧹 SWEEP: `keep` has this Helper look every minute that the idle watch is running (main.ts sets it); the rest are a test's stand-ins. */
  chats?: { keep?: boolean; start?: Starter; stopper?: StopDeps };
  /** 🛡 PCGUARD: the Helper's own stopper and heavy-job line (helper/pcguard); /lanes/chats says it is on, /guard/* asks it. */
  guard?: Pick<PcGuard, "check" | "view" | "queue"> & Partial<Pick<PcGuard, "load" | "liveChats" | "forget" | "scanLanes">>;
  coordinatorToken?: string;
  applyProcesses?: Apply;
  /** The PC reader behind "Everything Claude is doing" (helper/pc/watch.ts); without it /api/pc/* says so. */
  pc?: PcReader;
  /** Which Helper this is (helper/install/version.ts); GET /health says it, so an old one shows. */
  installed?: { version: string | null; commit: string | null };
  /** 🌉 HELPER2: LanternLive\jars (default under Documents), and a test's stand-ins for opening a start link and listing the app's chats. */
  jarsDir?: string; opener?: Opener; agentsLister?: AgentsLister;
  /** 🔨 JARNOW: the mod jar built and installed on one press (jarNow.ts); without it /jars/now says so. */
  jarNow?: Pick<JarNow, "start" | "status">;
  /** This install taking itself off the PC; without it (a helper run from a work folder) /remove says so. */
  remove?: SelfRemover;
  /** 📁 CPFILES: a test's stand-ins: the home Lanterns is looked for under, Blender (null = none), the cache, the run. */
  modelHome?: string; blender?: string | null; modelCache?: string; blenderRun?: Parameters<typeof convert>[2]["run"]; /** 📦 GITSHELF: Git for the models repo (tests: a stand-in). */ shelfGit?: import("./repos.ts").Git;
  /** 📱 PHONE 2: J's phone on this PC's Tailscale address (phone.ts); the Builder sees and switches it here. */
  phone?: PhoneLink;
  /** 📡 FEEDIN: the laptop snapshot's state (feedSnapshot.ts), read by the Builder's Feed on GET /feed/status. */
  feed?: { status: () => FeedStatus };
  /** 🛰 EXTPANEL: a test's stand-ins for starting the runner and the environment the key check reads. */
  ext?: { spawn?: Spawner; env?: NodeJS.ProcessEnv; home?: string; door?: ExtCtx["door"]; nano?: ExtCtx["nano"]; jobsEveryMs?: number };
  /** 🔄 HELPERBUTTON: this install's update (selfUpdate.ts); without it POST /helper/update says there is none. */
  update?: SelfUpdate;
  /** 🧰 HELPERHOME: the live site against what is merged (liveLag.ts). */
  liveLag?: () => LagStatus;
  /** 🎥 CLIPCAP: the clip key's recorder (helper/clip/). */
  clips?: ClipRecorder;
  /** Optional extra allowed local Builder/test-server origins (in addition to handovers/sessions/test-servers.json). */
  extraBuilderOrigins?: string[];
}): Promise<HelperServer> {
  const removeGate = new RemoveGate();
  let removing = false;
  const builder = opts.builderOrigin ?? BUILDER_ORIGIN;
  const coordinatorToken = Buffer.from(opts.coordinatorToken ?? process.env.POLIO_COORDINATOR_TOKEN ?? "");
  const pc = opts.lanes && opts.guard?.scanLanes && process.env.POLIO_HELPER_TRIAL !== "1"
    ? pcLaneControl(opts.lanes.file, { scanLanes: () => opts.guard!.scanLanes!(), forget: (pid) => opts.guard!.forget?.(pid) }, opts.applyProcesses, () => titleOfChat(opts.lanes!.file))
    : null;
  let port = opts.port ?? HELPER_PORT;
  const extraOrigins = new Set((opts.extraBuilderOrigins ?? []).filter((o) => /^http:\/\/127\.0\.0\.1:\d{4,5}$/.test(o)));
  const testServersFile = opts.lanes ? join(dirname(opts.lanes.file), "sessions", "test-servers.json") : null;
  let previewCache = { mtimeMs: -1, origins: new Set<string>(), owned: new Map<string, number>() };
  const previewOrigins = (): Set<string> => {
    if (!testServersFile) return extraOrigins;
    try {
      const st = statSync(testServersFile);
      if (st.mtimeMs !== previewCache.mtimeMs) {
        const next = new Set(extraOrigins);
        const owned = new Map<string, number>();
        const raw = JSON.parse(readFileSync(testServersFile, "utf8")) as { items?: { url?: unknown; id?: string; ownerPid?: number }[] };
        for (const item of raw?.items ?? []) {
          if (typeof item?.url !== "string") continue;
          try {
            const u = new URL(item.url);
            const p = Number(u.port);
            if (u.protocol === "http:" && u.hostname === "127.0.0.1" && p >= 1024 && p <= 65535 && p !== port) {
              if (item.id === "local-builder-workspace") {
                if (typeof item.ownerPid === "number" && Number.isSafeInteger(item.ownerPid) && item.ownerPid > 0) owned.set(u.origin, item.ownerPid);
              } else next.add(u.origin);
            }
          } catch { /* ignore malformed entry */ }
        }
        previewCache = { mtimeMs: st.mtimeMs, origins: next, owned };
      }
      // A force-closed launcher cannot remove its entry. Check even on a cache hit.
      if (!previewCache.owned.size) return previewCache.origins;
      const active = new Set(previewCache.origins);
      for (const [origin, pid] of previewCache.owned) {
        try { process.kill(pid, 0); active.add(origin); }
        catch { previewCache.owned.delete(origin); }
      }
      return active;
    } catch {
      return extraOrigins;
    }
  };
  const frameAncestors = (): string => {
    const all = [builder, ...previewOrigins()];
    return [...new Set(all)].join(" ");
  };
  const streams = new Set<ServerResponse>();
  const terms = opts.terms ?? (opts.lanes ? new TermHub(pleoFor(opts.lanes.file)) : null);
  /** 🔌 HELPERPROJ: which browser's token opened each stream, so one browser's Unpair ends only its own. */
  const streamToken = new Map<ServerResponse, string>();
  /** Site calls waiting for the Builder, by the id the helper gave them. */
  const pending = new Map<string, { lane: string; answer: (reply: unknown) => void }>();
  let siteSeq = 0;
  const drive = opts.drive ?? new DriveHub(), driveKeyNow = opts.lanes ? driveKey(driveKeyFileFor(opts.lanes.file)) : null;

  const send = (res: ServerResponse, status: number, body: unknown, extra: Record<string, string> = {}) => {
    res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store", "x-content-type-options": "nosniff", ...extra });
    res.end(JSON.stringify(body));
  };
  const refuse = (res: ServerResponse, status: number, error: string) => send(res, status, { ok: false, error });
  /* 🫀 HELPERSTEADY: the long reads run in a thread of their own, so /health and every press are answered meanwhile. */
  const reads = opts.reads ?? new Reader();
  /** `have`: the Builder says which answer it holds (src/features/agents/since.ts); the same one again is only said to be. */
  /** 🏷 CPANELNAMES: the Codex and Antigravity chats working now, for the list of what runs on this PC. */
  const working = new WorkingReads(() => reads.read("agentChats", { file: opts.lanes!.file, hours: "1" }));
  const sendRead = async (res: ServerResponse, name: JobName, arg: unknown, extra: Record<string, string>, have: string | null = null) => {
    const got = await reads.read(name, arg), r = have && !got.bad ? { ...got, text: sinceText(got.text, have) } : got;
    res.writeHead(r.bad ? 404 : 200, { "content-type": "application/json", "cache-control": "no-store", "x-content-type-options": "nosniff", ...extra });
    res.end(r.text);
  };

  const whoIs = (req: IncomingMessage): Who | null => {
    const o = req.headers.origin;
    // A browser leaves Origin off a same-origin GET (the dock's GET /stream)
    // and marks it with Sec-Fetch-Site instead, which no page script can set.
    // The token is still what lets it in.
    if (o === undefined) return req.method === "GET" && req.headers["sec-fetch-site"] === "same-origin" ? "dock" : "none";
    if (o === builder) return "builder";
    if (previewOrigins().has(o)) return "preview";
    if (o === `http://127.0.0.1:${port}`) return "dock";
    return null;
  };
  const bearer = (req: IncomingMessage) => {
    const h = req.headers.authorization ?? "";
    return h.startsWith("Bearer ") ? h.slice(7) : null;
  };
  const body = (req: IncomingMessage, max = MAX_BODY) => new Promise<unknown>((resolve, reject) => {
    let size = 0;
    const parts: Buffer[] = [];
    req.on("data", (c: Buffer) => { size += c.length; if (size > max) { reject(new Error("too big")); req.destroy(); } else parts.push(c); });
    req.on("end", () => { try { resolve(parts.length ? JSON.parse(Buffer.concat(parts).toString("utf8")) : {}); } catch { reject(new Error("not JSON")); } });
    req.on("error", reject);
  });

  /* 🧹 SWEEP: the idle watch, started by this Helper whenever its file has gone old (chatsNow.ts). */
  const keeper = opts.lanes ? new WatcherKeeper(opts.lanes.file, opts.chats?.start) : null;
  const keeping = keeper && opts.chats?.keep ? setInterval(() => { try { keeper.check(); } catch { /* the next minute looks again */ } }, KEEP_EVERY_MS) : null;
  keeping?.unref();
  if (keeping) try { keeper!.check(); } catch { /* as above */ }

  const onMessage = (m: Message) => { const line = JSON.stringify(m) + "\n"; for (const s of streams) s.write(line); };
  const unsubscribe = opts.runner.subscribe(onMessage);
  /** One site call, as it ended. */
  const noteSite = (lane: string | null, request: unknown, ok: boolean, why?: string) => {
    const entry = describeCall(lane, request, ok, why);
    opts.siteLog?.record(entry);
    if (!ok) { const line = JSON.stringify({ kind: "site-log", entry }) + "\n"; for (const s of streams) s.write(line); }
  };

  async function handle(req: IncomingMessage, res: ServerResponse) {
    if (req.headers.host !== `127.0.0.1:${port}`) return refuse(res, 421, "wrong Host: the helper answers only to 127.0.0.1");
    const who = whoIs(req);
    if (who === null) return refuse(res, 403, "this origin may not use the helper");
    const isPage = who === "builder" || who === "preview";
    const reqBuilder = isPage && typeof req.headers.origin === "string" ? req.headers.origin : builder;
    const path = new URL(req.url ?? "/", `http://127.0.0.1:${port}`).pathname;
    const method = req.method ?? "GET";
    // No CORS or preview grants here. The dock uses its pairing, a local CLI uses a bearer without Origin.
    if (path === "/lanes/all-pc" || path === "/lanes/all-pc/control") {
      const site = req.headers["sec-fetch-site"];
      if (req.socket.remoteAddress !== "127.0.0.1" || isPage || (site && site !== "same-origin" && site !== "none"))
        return refuse(res, 403, "local coordinator or dock only");
      const token = bearer(req);
      const given = Buffer.from(token ?? "");
      const local = who === "none" && given.length > 0 && given.length === coordinatorToken.length && timingSafeEqual(given, coordinatorToken);
      if (!local && !opts.pairing.check(token)) return refuse(res, 401, "local authentication required");
      const list = path === "/lanes/all-pc";
      if (method !== (list ? "GET" : "POST")) return refuse(res, 405, list ? "GET" : "POST");
      if (!pc) return refuse(res, 503, "PC lane control unavailable");
      let input: unknown;
      try { input = list ? { action: "list" } : await body(req, 4096); }
      catch { return refuse(res, 400, "expected a small JSON object"); }
      const result = await pc(input);
      return send(res, result.ok ? 200 : result.status, result);
    }
    if (who === "preview") {
      const previewCors = { "access-control-allow-origin": reqBuilder, vary: "Origin" };
      const allowedRead = (method === "GET" || method === "OPTIONS") && isPreviewReadPath(path);
      const allowedFeedback = (method === "POST" || method === "OPTIONS") && PREVIEW_FEEDBACK_POST.has(path);
      if (!allowedRead && !allowedFeedback) {
        return send(res, 403, { ok: false, error: "local preview origins may only read or save Builder ratings/notes" }, previewCors);
      }
    }
    const pageWho: "builder" | "dock" | "none" = who === "preview" ? "builder" : who;
    // Images and frame navigations can omit Origin. Use the configured Builder
    // in that case, and only echo an origin admitted by the checks above.
    const dockPage = path === "/dock" || path === "/dock/";
    const resource = dockPage || path.startsWith("/lanes/file/") || (isPage && path === "/projects/models");
    if (resource && (method === "GET" || (isPage && method === "OPTIONS"))) {
      res.setHeader("cross-origin-resource-policy", "cross-origin");
      res.setHeader("access-control-allow-origin", reqBuilder);
      res.setHeader("vary", "Origin");
      if (method === "OPTIONS") {
        res.writeHead(204, { "access-control-allow-methods": "GET", "access-control-allow-headers": "content-type", "access-control-max-age": "600" });
        return res.end();
      }
    }
    /* Whatever was not a plain read may have changed a file: the next read is a new one, also once this is done. */
    if (method !== "GET" && method !== "OPTIONS") { reads.wrote(); res.once("finish", () => reads.wrote()); }

    if (path === "/drive" || path.startsWith("/drive/")) return handleDrive(req, res, { who: pageWho, builder: reqBuilder, method, path, hub: drive, key: driveKeyNow, paired: opts.pairing.paired, lanesFile: opts.lanes?.file ?? null, grantsFile: opts.lanes ? driveGrantsFileFor(opts.lanes.file) : null }); // 🛞 DRIVE: all of it in drive.ts
    if (path === "/pack" || path.startsWith("/pack/")) return handlePack(req, res, { who: pageWho, builder: reqBuilder, method, path, lanesFile: opts.lanes?.file }); // 📦 GO: all of it in helper/pack/
    if (path === "/ext" || path.startsWith("/ext/")) return handleExt(req, res, { who: pageWho, builder: reqBuilder, method, path, url: new URL(req.url ?? "/", `http://127.0.0.1:${port}`), lanesFile: opts.lanes?.file ?? null, send, body: (r, max) => body(r, max), ...opts.ext }); // 🛰 EXTPANEL: the outside models (ext.ts)
    if (path === "/clips" || path.startsWith("/clips/")) return handleClips(req, res, { who: pageWho, builder: reqBuilder, method, path, clips: opts.clips, send }); // 🎥 CLIPCAP: the clip key (helper/clip/)

    const missingPicture = (error: string) => {
      res.setHeader("cross-origin-resource-policy", "cross-origin");
      if (isPage) {
        res.setHeader("access-control-allow-origin", reqBuilder);
        res.setHeader("vary", "Origin");
      }
      // A no-cors image load cannot read JSON and browsers may block it as opaque.
      if (req.headers["sec-fetch-mode"] === "no-cors") {
        res.writeHead(404, { "cache-control": "no-store" });
        return res.end();
      }
      return refuse(res, 404, error);
    };

    // A decision's picture: read-only, for whoever may load it (an <img> or a frame sends no Origin).
    if (method === "GET" && path.startsWith("/lanes/file/")) {
      let rel = "";
      try { rel = path.slice("/lanes/file/".length).split("/").map(decodeURIComponent).join("/"); } catch { /* a broken escape: no such file */ }
      const at = opts.lanes ? lanesFileAt(dirname(opts.lanes.file), rel) : null;
      if (!at) return missingPicture("no such picture");
      res.writeHead(200, { ...lanesFileHeaders(at.type, frameAncestors()), ...(isPage ? { "access-control-allow-origin": reqBuilder, vary: "Origin" } : {}) });
      return res.end(readFileSync(at.path));
    }

    // 🎬 LIVE RENDERS: the newest frame a running modelling job wrote (renders.ts); an <img> sends no Origin.
    if (method === "GET" && /^\/lanes\/renders\/[^/]+\.png$/.test(path)) {
      const at = opts.lanes ? renderPictureAt(renderDirFor(opts.lanes.file), path.slice("/lanes/renders/".length, -4)) : null;
      if (!at) return missingPicture("no live render for that chat");
      res.writeHead(200, { ...lanesFileHeaders("image/png", frameAncestors()), "content-length": String(at.size), ...(isPage ? { "access-control-allow-origin": reqBuilder, vary: "Origin" } : {}) });
      return void createReadStream(at.file).on("error", () => res.destroy()).pipe(res);
    }

    // 🎛 STUDIO: one picture a modelling chat made in the last day, its newest or an iteration (studio.ts); an <img> sends no Origin.
    if (method === "GET" && /^\/lanes\/studio\/[^/]+\/(latest|\d{1,6})\.png$/.test(path)) {
      const [, , , lane = "", file = ""] = path.split("/");
      const at = opts.lanes ? studioPictureAt(renderDirFor(opts.lanes.file), lane, file.slice(0, -4)) : null;
      if (!at) return missingPicture("no such picture");
      res.writeHead(200, { ...lanesFileHeaders("image/png", frameAncestors()), "content-length": String(at.size), ...(isPage ? { "access-control-allow-origin": reqBuilder, vary: "Origin" } : {}) });
      return void createReadStream(at.file).on("error", () => res.destroy()).pipe(res);
    }

    // 🌉 HELPER2 (🏡 MODHOME): one built jar from LanternLive\jars, always as an attachment (a link sends no Origin).
    if (method === "GET" && path.startsWith("/jars/") && path !== "/jars/log" && path !== "/jars/now") {
      let name = "";
      try { name = decodeURIComponent(path.slice("/jars/".length)); } catch { /* a broken escape: no such jar */ }
      const at = jarFileAt(opts.jarsDir ?? jarsDirDefault(), name);
      if (!at) return refuse(res, 404, "no such jar");
      res.writeHead(200, { ...downloadHeaders({ type: "application/java-archive", size: at.size, name: at.name }), ...(isPage ? { "access-control-allow-origin": reqBuilder, vary: "Origin" } : {}) });
      return void createReadStream(at.path).on("error", () => res.destroy()).pipe(res);
    }
    // 🌉 HELPER2 (📺 TESTVIEW): one recorded frame of a test run (an <img> sends no Origin).
    if (method === "GET" && /^\/testview\/runs\/[^/]+\/frame\/\d+$/.test(path)) {
      const [, , , id = "", , n = ""] = path.split("/");
      const at = opts.lanes ? testFrameAt(testviewDirFor(opts.lanes.file), id, n) : null;
      if (!at) return refuse(res, 404, "no such frame");
      res.writeHead(200, { ...lanesFileHeaders("image/jpeg", frameAncestors()), "content-length": String(at.size), ...(isPage ? { "access-control-allow-origin": reqBuilder, vary: "Origin" } : {}) });
      return void createReadStream(at.path).on("error", () => res.destroy()).pipe(res);
    }

    // 📥 DOWNLOAD: a chat's finished file, only one named on a row's `files` list, under handovers/open/, always as an attachment.
    if (method === "GET" && path.startsWith("/lanes/download/")) {
      let rel = "";
      try { rel = path.slice("/lanes/download/".length).split("/").map(decodeURIComponent).join("/"); } catch { /* a broken escape: no such file */ }
      const at = opts.lanes ? downloadFileAt(opts.lanes.file, rel) : null;
      if (!at) return refuse(res, 404, "that file isn't on any chat's finished list");
      res.writeHead(200, { ...downloadHeaders(at), ...(isPage ? { "access-control-allow-origin": reqBuilder, vary: "Origin" } : {}) });
      return void createReadStream(at.path).on("error", () => res.destroy()).pipe(res);
    }

    // The Builder page may only ask whether a helper is here, read the lanes, and answer a question or ask for new options on it.
    // Registered local preview origins reach this block only for read-only GET/OPTIONS routes allowed by isPreviewReadPath().
    if (isPage && !(dockPage && method === "GET")) {
      const cors = { "access-control-allow-origin": reqBuilder, vary: "Origin" };
      if ((path === "/health" || path === "/lanes" || path === "/lanes/verdicts" || path === "/lanes/ideas" || path === "/lanes/pc" || path === "/lanes/marks" || path === "/lanes/watch" || path === "/lanes/peek" || path === "/lanes/agent-chats" || path === "/lanes/agent-chats/read" || path === "/lanes/looks" || path === "/lanes/looks/pic" || path === "/lanes/live" || path === "/lanes/doc" || path === "/lanes/renders" || path === "/lanes/studio" || path === "/lanes/timeline" || path === "/lanes/usage" || path === "/lanes/tokens" || path === "/lanes/kits") && method === "OPTIONS") {
        res.writeHead(204, { ...cors, "access-control-allow-methods": "GET", "access-control-max-age": "600" });
        return res.end();
      }
      if (path === "/lanes/verdicts" && method === "GET") {
        if (!opts.lanes) return send(res, 404, { ok: false, error: "this helper has no lanes.json" }, cors);
        return send(res, 200, { ok: true, verdicts: readVerdicts(opts.lanes.file) }, cors);
      }
      /* 🧾 IDEAS: every note J sent and what became of it (feeds/ideasLedger.ts), read only, read off this thread. */
      if (path === "/lanes/ideas" && method === "GET") {
        if (!opts.lanes) return send(res, 404, { ok: false, error: "this helper has no lanes.json" }, cors);
        return sendRead(res, "ideas", { file: opts.lanes.file, ...ideasAsk(req.url) }, cors);
      }
      if (path === "/lanes/groupchat") {
        if (method === "OPTIONS") { res.writeHead(204, { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type", "access-control-max-age": "600" }); return res.end(); }
        if (!opts.lanes) return send(res, 404, { ok: false, error: "this helper has no lanes.json" }, cors);
        const gcFile = groupChatFileFor(opts.lanes.file);
        if (method === "GET") {
          const said = groupChatText(gcFile), has = haveOf(req.url);
          res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store", "x-content-type-options": "nosniff", ...cors });
          return void res.end(has ? sinceText(said, has) : said);
        }
        if (method === "POST") {
          let gb: unknown;
          try { gb = await body(req, MARKUP_MAX_BODY); } catch (e) { return send(res, 400, { ok: false, error: String((e as Error).message) }, cors); }
          const r = postGroupChat(gcFile, gb);
          return send(res, r.ok ? 200 : r.status, r, cors);
        }
        return send(res, 405, { ok: false, error: "GET or POST" }, cors);
      }
      /* 🔄 HELPERBUTTON: Home's Update press starts this install's update.ps1, hidden and detached (selfUpdate.ts). */
      if (path === "/helper/update") {
        if (method === "OPTIONS") { res.writeHead(204, { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type", "access-control-max-age": "600" }); return res.end(); }
        /* 🧰 HELPERHOME: how the update is going, from the file update.ps1 writes. Starts nothing. */
        if (method === "GET") return send(res, 200, { ok: true, ...(opts.update ? opts.update.status() : { state: "idle" }) }, cors);
        if (method !== "POST") return send(res, 405, { ok: false, error: "GET or POST" }, cors);
        const r = opts.update ? opts.update.start() : { ok: false as const, status: 404, error: "this Helper has no update to run" };
        return send(res, r.ok ? 200 : r.status, r, cors);
      }
      /* 🧰 HELPERHOME: is the live site behind what is merged, since when, and what Vercel says (liveLag.ts). */
      if (path === "/live/lag" && method === "GET") return send(res, 200, opts.liveLag ? { ok: true, ...opts.liveLag() } : { ok: false, error: "this Helper does not watch the live site" }, cors);
      /* 📱 PHONE 2: the phone link's state, J's switch and a new pairing code (phone.ts), the Builder only. */
      if (opts.phone && path.startsWith("/phone/")) { if (method === "OPTIONS") { res.writeHead(204, { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type", "access-control-max-age": "600" }); return res.end(); } if (path.startsWith("/phone/pad/")) { if (!opts.phone.draw) return send(res, 403, { ok: false, error: "drawing from the phone is off" }, cors); if (await opts.phone.pad.builderRoute(path, method, req, res, cors)) return; } const r = await opts.phone.builderRoute(path, method, () => body(req)); if (r) return send(res, r.status, r.body, cors); }
      /* 📊 BENCH: what is using the PC, names and sums only, reading only (helper/server/bench.ts). */
      if (path === "/bench") return void benchRoute(method, opts.lanes ? chatsNowFileFor(opts.lanes.file) : null).then((r) => send(res, r.status, r.body, cors));
      if (path === "/limits/usage") {
        if (method === "OPTIONS") {
          res.writeHead(204, { ...cors, "access-control-allow-methods": "GET", "access-control-allow-headers": "content-type" });
          return res.end();
        }
        if (method !== "GET") return send(res, 405, { ok: false, error: "GET" }, cors);
        if (!opts.lanes) return send(res, 404, { ok: false, error: "this helper has no lanes.json" }, cors);
        const limits = readUsageLimits(opts.lanes.file);
        return send(res, limits.ok ? 200 : 500, limits, cors);
      }
      /* 🎚️ CHATS: the chat limit (chatSlots in agents/limits.json), read and set by the Builder's slider. */
      if (path === "/limits") {
        if (method === "OPTIONS") { res.writeHead(204, { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type", "access-control-max-age": "600" }); return res.end(); }
        if (!opts.lanes) return send(res, 404, { ok: false, error: "this helper has no Pleo folder" }, cors);
        let lb: unknown = null;
        if (method === "POST") { try { lb = await body(req); } catch (e) { return send(res, 400, { ok: false, error: String((e as Error).message) }, cors); } }
        const r = method === "POST" ? setLimit(limitsFileFor(opts.lanes.file), lb) : method === "GET" ? readLimits(limitsFileFor(opts.lanes.file)) : { ok: false as const, status: 405, error: "GET or POST" };
        return send(res, r.ok ? 200 : r.status, r, cors);
      }
      /* 🧹 SWEEP: every Claude chat program on this PC (GET), and J's Stop on one row (POST …/stop {pid}). */
      /* 🛡 PCGUARD: GET /guard (what the guard sees), POST /guard/heavy {kind, what, pid | id} (a turn in the heavy-job
         line: ask again with the id until go), POST /guard/heavy/done {id} or {lane} (🚦 HOLDFIX: the coordinator frees a
         stuck turn by id or by chat code; GET /guard names each turn's id, pid, chat and idle minutes). */
      if (path === "/guard" || path === "/guard/heavy" || path === "/guard/heavy/done") {
        if (method === "OPTIONS") { res.writeHead(204, { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type", "access-control-max-age": "600" }); return res.end(); }
        if (!opts.guard) return send(res, 404, { ok: false, error: "this helper has no PC guard" }, cors);
        if (path === "/guard" && method === "GET") return send(res, 200, { ok: true, state: opts.guard.check(), ...opts.guard.view() }, cors);
        if (path !== "/guard" && method === "POST") {
          let gb: unknown;
          try { gb = await body(req, 4096); } catch (e) { return send(res, 400, { ok: false, error: String((e as Error).message) }, cors); }
          if (path === "/guard/heavy/done") return send(res, 200, opts.guard.queue.done(gb), cors);
          const r = opts.guard.queue.ask(gb);
          return send(res, r.ok ? 200 : r.status, r, cors);
        }
        return send(res, 405, { ok: false, error: path === "/guard" ? "GET" : "POST" }, cors);
      }
      /* 📈 TOKENRISE2: GET /lanes/load, each chat's memory and CPU now, for the Usage page's race (read-only; one read
         serves every caller for 2 s; chat id, name, sums and kinds only, never a path or a command). */
      if (path === "/lanes/load") {
        if (method === "OPTIONS") { res.writeHead(204, { ...cors, "access-control-allow-methods": "GET", "access-control-max-age": "600" }); return res.end(); }
        if (method !== "GET") return send(res, 405, { ok: false, error: "GET" }, cors);
        if (!opts.guard?.load) return send(res, 404, { ok: false, error: "this helper has no PC guard" }, cors);
        return void opts.guard.load().then((v) => send(res, v.ok ? 200 : 503, v.ok ? { ...v, chats: v.chats.map(({ pid: _pid, ...c }) => c) } : v, cors), (e: unknown) => send(res, 500, { ok: false, error: String((e as Error)?.message ?? e) }, cors));
      }
      if (path === "/lanes/chats" || path === "/lanes/chats/stop") {
        const stop = path.endsWith("/stop");
        if (method === "OPTIONS") { res.writeHead(204, { ...cors, "access-control-allow-methods": stop ? "POST" : "GET", "access-control-allow-headers": "content-type", "access-control-max-age": "600" }); return res.end(); }
        if (!opts.lanes || !keeper) return send(res, 404, { ok: false, error: "this helper has no Pleo folder" }, cors);
        // 🛑 RUNSTOP: with the guard, each chat's state is read now and a chat J just stopped is gone at once
        const listNow = () => { const base = readChatsNow(chatsNowFileFor(opts.lanes!.file), opts.guard!.check()); if (!opts.guard!.liveChats) return base;
          return freshen(base, opts.guard!.liveChats(), undefined, titleOfChat(opts.lanes!.file)); };
        if (!stop && method === "GET" && opts.guard) {
          const list = forDisplay(listNow());
          return send(res, 200, { ...list, apps: workingApps(working.now(), list.chats, opts.guard.liveChats?.().sessions), guard: opts.guard.view() }, cors);
        }
        if (!stop && method === "GET") return send(res, 200, readChatsNow(chatsNowFileFor(opts.lanes.file), opts.chats?.keep ? keeper.check() : keeper.look()), cors);
        if (stop && method === "POST") {
          let sb: unknown;
          try { sb = await body(req); } catch (e) { return send(res, 400, { ok: false, error: String((e as Error).message) }, cors); }
          const r = await stopProgram(opts.lanes.file, sb, opts.chats?.stopper, opts.guard?.liveChats ? listNow() : undefined, opts.guard?.forget ? (pid) => opts.guard!.forget!(pid) : undefined);
          return send(res, r.ok ? 200 : r.status, r, cors);
        }
        return send(res, 405, { ok: false, error: stop ? "POST" : "GET" }, cors);
      }
      /* 🔨 JARNOW: a fresh mod jar on one press: POST starts (pull, build, install), GET says how it goes (jarNow.ts). */
      if (path === "/jars/now") {
        if (method === "OPTIONS") { res.writeHead(204, { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type", "access-control-max-age": "600" }); return res.end(); }
        if (!opts.jarNow) return send(res, 404, { ok: false, error: "This Helper can't build the mod (update Polio Helper)." }, cors);
        if (method === "GET") return send(res, 200, { ok: true, ...opts.jarNow.status() }, cors);
        if (method !== "POST") return send(res, 405, { ok: false, error: "GET or POST" }, cors);
        let jb: unknown;
        try { jb = await body(req, 4096); } catch (e) { return send(res, 400, { ok: false, error: String((e as Error).message) }, cors); }
        const r = opts.jarNow.start(jb);
        return send(res, r.ok ? 200 : r.status, r.ok ? { ...r, ...opts.jarNow.status() } : r, cors);
      }
      /* 🌉 HELPER2: the doors today's chats asked for (bridge.ts): jars, start / stop / running, test runs. */
      if (path === "/jars" || path === "/jars/log" || path === "/lanes/running" || path === "/testview/runs" || path.startsWith("/testview/runs/")) {
        if (method === "OPTIONS") { res.writeHead(204, { ...cors, "access-control-allow-methods": "GET", "access-control-max-age": "600" }); return res.end(); }
        if (method !== "GET") return send(res, 405, { ok: false, error: "GET" }, cors);
        if (path === "/jars") { const j = readJarsIndex(opts.jarsDir ?? jarsDirDefault()); return send(res, j.status, j.body, cors); }
        if (path === "/lanes/running") { const r = await readRunning(opts.agentsLister); return send(res, r.ok ? 200 : r.status, r, cors); }
        if (!opts.lanes) return send(res, 404, { ok: false, error: "this helper has no Pleo folder" }, cors);
        if (path === "/jars/log") { const r = readJarswapLog(dirname(opts.lanes.file)); return send(res, r.ok ? 200 : r.status, r, cors); }
        if (path === "/testview/runs") return send(res, 200, readTestRuns(testviewDirFor(opts.lanes.file)), cors);
        const r = readTestRun(testviewDirFor(opts.lanes.file), path.slice("/testview/runs/".length));
        return send(res, r.ok ? 200 : r.status, r, cors);
      }
      if (path === "/lanes/start" || path === "/lanes/stop") {
        if (method === "OPTIONS") { res.writeHead(204, { ...cors, "access-control-allow-methods": "POST", "access-control-allow-headers": "content-type", "access-control-max-age": "600" }); return res.end(); }
        if (method !== "POST") return send(res, 405, { ok: false, error: "POST" }, cors);
        if (!opts.lanes) return send(res, 404, { ok: false, error: "this helper has no lanes.json" }, cors);
        let sb: unknown;
        try { sb = await body(req); } catch (e) { return send(res, 400, { ok: false, error: String((e as Error).message) }, cors); }
        const r = path === "/lanes/start" ? await startLane(opts.lanes.file, sb, opts.opener) : stopLane(opts.lanes.file, sb);
        return send(res, r.ok ? 200 : r.status, r, cors);
      }
      const WRITES = ["/lanes/answer", "/lanes/ask", "/lanes/archive", "/lanes/press", "/lanes/name", "/lanes/tune", "/lanes/scene", "/lanes/mobs"];
      if (WRITES.includes(path) && method === "OPTIONS") {
        res.writeHead(204, { ...cors, "access-control-allow-methods": "POST", "access-control-allow-headers": "content-type", "access-control-max-age": "600" });
        return res.end();
      }
      if (WRITES.includes(path) && method === "POST") {
        if (!opts.lanes) return send(res, 404, { ok: false, error: "this helper has no lanes.json" }, cors);
        let b: unknown;
        try { b = await body(req, path === "/lanes/press" ? MARKUP_MAX_BODY : path === "/lanes/scene" || path === "/lanes/mobs" ? SCENE_MAX_BODY : MAX_BODY); } catch (e) { return send(res, 400, { ok: false, error: String((e as Error).message) }, cors); }
        const r = path === "/lanes/tune" ? tuneReply(tuneDirFor(opts.lanes.file), b)
          : path === "/lanes/ask" ? askLanes(opts.lanes.file, b)
          : path === "/lanes/archive" ? archiveLanes(opts.lanes.file, b)
          : path === "/lanes/name" ? nameLanes(opts.lanes.file, b)
          : path === "/lanes/press" ? pressLanes(join(dirname(opts.lanes.file), "console-presses.json"), b)
          /* 💾 SCENEFILE: a saved sandbox, kept in handovers/scenes/ */
          : path === "/lanes/scene" ? saveScene(dirname(opts.lanes.file), b)
          /* 📏 SIZECHART: the mobs' sizes and who kills whom, kept in handovers/mobs/ */
          : path === "/lanes/mobs" ? saveMobs(dirname(opts.lanes.file), b)
          /* 🧾 IDEAS: `{at, answer, done}` answers one of J's own notes (note-answers.json); `{id, answer}` stays a question's. */
          : path === "/lanes/answer" && isIdeaAnswer(b) ? answerIdea(dirname(opts.lanes.file), b)
          : answerLanes(opts.lanes.file, b);
        return send(res, r.ok ? 200 : r.status, r, cors);
      }
      /* 🎛 LIVETUNE: the asks chats left for the Builder (set / reset / undo a sandbox setting); the POST above carries what it did. */
      if (path === "/lanes/tune" && method === "GET") return send(res, 200, opts.lanes ? tuneAsksAfter(tuneDirFor(opts.lanes.file), Number(new URL(req.url ?? "/", `http://127.0.0.1:${port}`).searchParams.get("after") ?? 0)) : { ok: false, error: "this helper has no lanes.json" }, cors);
      /* 📡 FEEDIN 3: the reference pictures chats use (handovers/open/<lane>/refs/), as paths for /lanes/file/. */
      if (path === "/lanes/scenes" && method === "GET") return send(res, 200, opts.lanes ? { ok: true, scenes: readScenes(dirname(opts.lanes.file)) } : { ok: false, error: "this helper has no lanes.json" }, cors);
      if (path === "/lanes/mobs" && method === "GET") return send(res, 200, opts.lanes ? { ok: true, file: readMobs(dirname(opts.lanes.file)) } : { ok: false, error: "this helper has no lanes.json" }, cors);
      if (path === "/lanes/refs" && method === "GET") return send(res, 200, opts.lanes ? { ok: true, refs: readRefs(dirname(opts.lanes.file)) } : { ok: false, error: "this helper has no lanes.json" }, cors);
      /* 🧬 MOBMAKER: the New mob console's Start, and the live 3-card picks a modelling chat waits on. */
      if (path.startsWith("/mobmaker/")) {
        if (method === "OPTIONS") { res.writeHead(204, { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type", "access-control-max-age": "600" }); return res.end(); }
        if (!opts.lanes) return send(res, 404, { ok: false, error: "this helper has no Pleo folder" }, cors);
        const handovers = dirname(opts.lanes.file);
        if (path === "/mobmaker/picks" && method === "GET") return send(res, 200, { ok: true, picks: openPicks(handovers) }, cors);
        if ((path === "/mobmaker/start" || path === "/mobmaker/answer" || path === "/mobmaker/resize") && method === "POST") {
          let mb: unknown;
          try { mb = await body(req, path === "/mobmaker/start" ? MOB_MAX_BODY : MAX_BODY); } catch (e) { return send(res, 400, { ok: false, error: String((e as Error).message) }, cors); }
          const r = path === "/mobmaker/start" ? startMob(handovers, mb) : path === "/mobmaker/resize" ? resizeModel(handovers, mb) : answerPick(handovers, mb);
          return send(res, r.ok ? 200 : r.status, r, cors);
        }
        return send(res, 405, { ok: false, error: "no such mobmaker door" }, cors);
      }
      if (path === "/feed/status" && method === "GET") return send(res, 200, opts.feed ? { ok: true, ...opts.feed.status() } : { ok: false, error: "this Helper does not send the feed" }, cors);
      if (path === "/health" && method === "GET") return send(res, 200, { helper: true, paired: opts.pairing.paired, version: opts.installed?.version ?? null, commit: opts.installed?.commit ?? null, doors: DOORS, presses: PRESS_EXTRA, started: HELPER_STARTED }, cors);
      const have = path === "/lanes" && method === "GET" ? haveOf(req.url) : null; // ⚡ ROWSONLY: what this Builder already holds
      if (have && opts.lanes) return sendRead(res, "lanesSince", { file: opts.lanes.file, beats: opts.lanes.beats, have }, cors);
      if (path === "/lanes" && method === "GET") return opts.lanes ? sendRead(res, "lanes", { file: opts.lanes.file, beats: opts.lanes.beats }, cors) : send(res, 200, { feed: null, beats: [], now: Date.now() }, cors);
      /* 🌱 GROW: the coordinator's grouping of J's Mark up sends, read-only. */
      if (path === "/lanes/marks" && method === "GET") {
        if (!opts.lanes) return send(res, 404, { ok: false, error: "this helper has no lanes.json" }, cors);
        const m = readMarks(dirname(opts.lanes.file));
        return send(res, m.status, m.body, cors);
      }
      /* 🌳 SKILLTREE: the kits and the add-ons each brief names, read only (kits.ts). */
      if (path === "/lanes/kits" && method === "GET") return opts.lanes ? sendRead(res, "kits", opts.lanes.file, cors) : send(res, 404, { ok: false, error: "this helper has no lanes.json" }, cors);
      /* 👁️ WATCH: tokens spent, helpers and background jobs, as sums, times and short words (watch.ts). */
      /* 📝 NOTELINE: the pictures each working chat opened in the last hour, for its status lines (looks.ts). */
      if ((path === "/lanes/looks" || path === "/lanes/looks/pic") && method === "GET") {
        if (!opts.lanes) return send(res, 404, { ok: false, error: "this helper has no lanes.json" }, cors);
        if (path === "/lanes/looks") return sendRead(res, "looks", opts.lanes.file, cors);
        const q = new URL(req.url ?? "/", `http://127.0.0.1:${port}`).searchParams;
        const r = await reads.value<LookRead>("look", { file: opts.lanes.file, chat: q.get("chat") ?? "", id: q.get("id") ?? "" });
        return send(res, r.ok ? 200 : 404, r, cors);
      }
      /* 🛰 WORKPEEK: one chat's workflows, helpers and background commands, or one agent's last words; read only when its box is open (peek.ts). */
      if (path === "/lanes/peek" && method === "GET") {
        if (!opts.lanes) return send(res, 404, { ok: false, error: "this helper has no lanes.json" }, cors);
        const q = new URL(req.url ?? "/", `http://127.0.0.1:${port}`).searchParams;
        const r = await reads.value<PeekRead | PeekWords | PeekNo>("peek", { file: opts.lanes.file, chat: q.get("chat") ?? "", agent: q.get("agent") ?? "" });
        return send(res, r.ok ? 200 : 404, r, cors);
      }
      /* 🚪 C129DOOR: every chat on this PC under its app's name, and one chat's words; this PC only (agentChats.ts). */
      if ((path === "/lanes/agent-chats" || path === "/lanes/agent-chats/read") && method === "GET") {
        if (!opts.lanes) return send(res, 404, { ok: false, error: "this helper has no lanes.json" }, cors);
        const q = new URL(req.url ?? "/", `http://127.0.0.1:${port}`).searchParams, file = opts.lanes.file;
        if (path === "/lanes/agent-chats") return sendRead(res, "agentChats", { file, hours: q.get("hours") ?? "" }, cors);
        return sendRead(res, "agentChat", { file, id: q.get("id") ?? "", limit: q.get("limit") ?? "", before: q.get("before") ?? "" }, cors);
      }
      if (path === "/lanes/watch" && method === "GET") return opts.lanes ? sendRead(res, "watch", opts.lanes.file, cors) : send(res, 404, { ok: false, error: "this helper has no lanes.json" }, cors);
      /* 📈 GRAPHS: each chat's context and tokens from handovers/usage.json, names and sums only (usage.ts). */
      /* 📈 TOKENGRAPH: each chat's tokens step by step, its turns and what each step did; sums and short words only (feeds/tokens.ts). */
      if (path === "/lanes/tokens" && method === "GET") return opts.lanes ? sendRead(res, "tokens", opts.lanes.file, cors) : send(res, 404, { ok: false, error: "this helper has no lanes.json" }, cors);
      if (path === "/lanes/usage" && method === "GET") { if (!opts.lanes) return send(res, 404, { ok: false, error: "this helper has no lanes.json" }, cors); return sendRead(res, "usage", opts.lanes.file, cors, haveOf(req.url)); }
      /* 📄 DOCOPEN: one document a chat wrote, whole, read only (docFile.ts). */
      if (path === "/lanes/doc" && method === "GET") {
        if (!opts.lanes) return send(res, 404, { ok: false, error: "this helper has no lanes.json" }, cors);
        const q = new URL(req.url ?? "/", `http://127.0.0.1:${port}`).searchParams;
        const r = docFileRead(opts.lanes.file, q.get("folder") ?? "", q.get("file") ?? "");
        return send(res, r.ok ? 200 : 404, r, cors);
      }
      /* 👾 LIVEWORK: what each chat is changing now, for the Builder's live cursors (livework.ts). */
      if (path === "/lanes/live" && method === "GET") return opts.lanes ? send(res, 200, readLive(liveFileFor(opts.lanes.file), Date.now(), pressesFileFor(opts.lanes.file)), cors) : send(res, 404, { ok: false, error: "this helper has no lanes.json" }, cors);
      /* 🎬 LIVE RENDERS: each running modelling job's lane, what it makes, frame n of m, minutes (renders.ts). */
      /* 🎛 STUDIO: each modelling chat's iterations and the part it is looking at (studio.ts). */
      /* 🎛 STUDIO: every chat's steps in one time-ordered list, for the C-Panel's Live pane (timeline.ts). */
      if (path === "/lanes/timeline" && method === "GET") return opts.lanes ? send(res, 200, readTimeline(logsDirFor(opts.lanes.file), Number(new URL(req.url ?? "/", `http://127.0.0.1:${port}`).searchParams.get("after") ?? 0) || 0), cors) : send(res, 404, { ok: false, error: "this helper has no lanes.json" }, cors);
      if (path === "/lanes/studio" && method === "GET") return opts.lanes ? send(res, 200, readStudio(renderDirFor(opts.lanes.file)), cors) : send(res, 404, { ok: false, error: "this helper has no lanes.json" }, cors);
      if (path === "/lanes/renders" && method === "GET") return opts.lanes ? send(res, 200, readRenders(renderDirFor(opts.lanes.file), Date.now(), heavyLockFor(opts.lanes.file)), cors) : send(res, 404, { ok: false, error: "this helper has no lanes.json" }, cors);
      if (path === "/lanes/pc" && method === "GET") {
        if (!opts.pc) return send(res, 404, { ok: false, error: "this helper doesn't read the PC" }, cors);
        try { return send(res, 200, { ok: true, ...costFor(await opts.pc.read()) }, cors); }
        catch (e) { return send(res, 500, { ok: false, error: String((e as Error).message) }, cors); }
      }
      /* 🗂 MODLIB: a project tied to its repo or folder, through Git on this PC with J's own sign-in (repos.ts). */
      if (path === "/repos" || path === "/repos/connect" || path === "/repos/pull" || path === "/repos/forget" || path === "/repos/download") {
        const post = path !== "/repos" && path !== "/repos/download";
        if (method === "OPTIONS") { res.writeHead(204, { ...cors, "access-control-allow-methods": post ? "POST" : "GET", "access-control-allow-headers": "content-type", "access-control-max-age": "600" }); return res.end(); }
        if (!opts.lanes) return send(res, 404, { ok: false, error: "this helper has no Pleo folder" }, cors);
        const rf = reposFileFor(opts.lanes.file);
        if (method !== (post ? "POST" : "GET")) return send(res, 405, { ok: false, error: post ? "POST" : "GET" }, cors);
        if (path === "/repos") return send(res, 200, await listLinks(rf), cors);
        if (path === "/repos/download") {
          const d = downloadOf(rf, new URL(req.url ?? "/", `http://127.0.0.1:${port}`).searchParams.get("project"));
          if (!d.ok) return send(res, d.status, d, cors);
          res.writeHead(200, { ...cors, "cache-control": "no-store", "x-content-type-options": "nosniff", "content-type": "application/octet-stream", "content-length": String(d.size), "content-disposition": `attachment; filename="${d.name.replace(/[^\w .-]/g, "_")}"` });
          return void createReadStream(d.file).on("error", () => res.destroy()).pipe(res);
        }
        let rb: unknown;
        try { rb = await body(req); } catch (e) { return send(res, 400, { ok: false, error: String((e as Error).message) }, cors); }
        const r = path === "/repos/connect" ? await connectRepo(rf, rb) : path === "/repos/pull" ? await pullRepo(rf, rb) : forgetRepo(rf, rb);
        return send(res, r.ok ? 200 : r.status, r, cors);
      }
      /* 🦴 RIGBENCH: a pose clip from Rig mode saved as a new take beside its model; never over a file (takes.ts). */
      if (path === "/projects/take") {
        if (method === "OPTIONS") { res.writeHead(204, { ...cors, "access-control-allow-methods": "POST", "access-control-allow-headers": "content-type", "access-control-max-age": "600" }); return res.end(); }
        if (method !== "POST") return send(res, 405, { ok: false, error: "POST" }, cors);
        const tq = new URL(req.url ?? "/", `http://127.0.0.1:${port}`).searchParams;
        const model = modelAt(readModelProjects(opts.lanes ? modelFoldersFile(opts.lanes.file) : null, opts.modelHome), tq.get("project"), tq.get("path"));
        if (!model) return send(res, 404, { ok: false, error: "no such model in that project" }, cors);
        const parts: Buffer[] = [];
        let size = 0;
        try { for await (const c of req) { size += (c as Buffer).length; if (size > TAKE_MAX) return send(res, 413, { ok: false, error: "that take is too big" }, cors); parts.push(c as Buffer); } }
        catch (e) { return send(res, 400, { ok: false, error: String((e as Error).message) }, cors); }
        const saved = saveTake(model.file, Buffer.concat(parts));
        if (!saved.ok) return send(res, saved.status, saved, cors);
        const rel = (tq.get("path") ?? "").split("/").slice(0, -1).concat(saved.name).join("/");
        return send(res, 200, { ok: true, name: saved.name, path: rel }, cors);
      }
      /* 📁 CPFILES: J's model folders (Lanterns), read-only, and a .blend opened through Blender in the background (projects.ts). */
      if (path === "/projects/models" || path === "/projects/model" || path === "/projects/blend" || path === "/projects/preview") {
        if (method !== "GET") return send(res, 405, { ok: false, error: "GET" }, cors);
        const q = new URL(req.url ?? "/", `http://127.0.0.1:${port}`).searchParams;
        /* 📦 GITSHELF: the models repo, brought up to date on Refresh (?refresh=1) and once after the Helper starts (gitshelf.ts). */
        const shelf = shelfConfigFor(opts.lanes?.file ?? null, opts.modelHome);
        if (path === "/projects/models") { if (q.get("refresh")) await pullShelf(shelf, opts.shelfGit); else shelfOnStart(shelf, opts.shelfGit); }
        const list = withShelf(readModelProjects(opts.lanes ? modelFoldersFile(opts.lanes.file) : null, opts.modelHome), shelf);
        const blender = opts.blender === undefined ? findBlender() : opts.blender;
        /* 🧊 HELPERHANG: the walk runs in the reads thread (10-13 s on J's PC before it was made one pass), so nothing else waits on it. */
        if (path === "/projects/models") {
          const r = await reads.read("models", { list, blender });
          const tail = `,"shelf":${JSON.stringify(shelfState(shelf)) ?? "null"}}`;
          res.writeHead(r.bad ? 500 : 200, { "content-type": "application/json", "cache-control": "no-store", "x-content-type-options": "nosniff", ...cors });
          return res.end(r.text.endsWith("}") ? r.text.slice(0, -1) + tail : r.text);
        }
        const at = modelAt(list, q.get("project"), q.get("path"));
        if (!at) return send(res, 404, { ok: false, error: "no such model in that project" }, cors);
        if (path === "/projects/preview") {
          const p = previewOf(at.file, { blender, dir: opts.modelCache, run: opts.blenderRun });
          if (p.state === "making") return send(res, 202, { ok: true, making: true }, cors);
          if (p.state === "none") return send(res, 404, { ok: false, error: p.why }, cors);
          res.writeHead(200, { ...cors, "content-type": "image/png", "cache-control": "private, max-age=86400", "x-content-type-options": "nosniff", "content-length": String(statSync(p.file).size) });
          return void createReadStream(p.file).on("error", () => res.destroy()).pipe(res);
        }
        const to = path === "/projects/model" ? "glb" : "blend";
        let file = at.file;
        /* 🐙 KRAKENVIEW: a .blend whose lane already exported it opens that .glb (projects.ts madeGlbOf). */
        const made = to === "glb" && at.ext === "blend" ? madeGlbOf(at.file) : null;
        if (made) file = made;
        else if (at.ext !== to) {
          try { file = await convert(at.file, to, { blender, dir: opts.modelCache, run: opts.blenderRun }); }
          catch (e) { return send(res, 503, { ok: false, error: String((e as Error).message) }, cors); }
        }
        const name = (q.get("path") ?? "model").split("/").pop()!.replace(/\.(blend|glb)$/i, "").replace(/[^\w .-]/g, "_");
        /* 🪶 SLIMMODELS: the browser keeps the model and asks again each open (no-cache); the Helper answers 304 while
           the file's size and time are the same, so a re-open reads nothing and a changed take still shows at once. */
        const st = statSync(file);
        const etag = modelEtag(st.size, st.mtimeMs);
        if (etagMatches(req.headers["if-none-match"], etag)) {
          res.writeHead(304, { ...cors, etag, "cache-control": "no-cache" });
          return void res.end();
        }
        res.writeHead(200, {
          ...cors, etag, "cache-control": "no-cache", "x-content-type-options": "nosniff", "content-length": String(st.size),
          "content-type": to === "glb" ? "model/gltf-binary" : "application/x-blender",
          ...(to === "blend" ? { "content-disposition": `attachment; filename="${name}.blend"` } : {}),
        });
        return void createReadStream(file).on("error", () => res.destroy()).pipe(res);
      }
      return refuse(res, 403, "the Builder page can't drive the helper: the dock does");
    }

    // The dock's own files: a page load or its module imports. Nothing else
    // under helper/ is served.
    if (method === "GET" && (path === "/" || path === "/dock")) {
      res.writeHead(302, { location: "/dock/" });
      return res.end();
    }
    // Browsers ask for this on their own; an empty answer keeps the dock's log clean.
    if (method === "GET" && path === "/favicon.ico") {
      res.writeHead(204, { "cache-control": "max-age=86400" });
      return res.end();
    }
    if (method === "GET" && path === "/dock/term") {
      if (!existsSync(TERM_PAGE)) return refuse(res, 404, "no such file");
      res.writeHead(200, {
        "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff",
        "content-security-policy": `frame-ancestors ${frameAncestors()}; default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:`,
        "referrer-policy": "no-referrer",
      });
      return res.end(readFileSync(TERM_PAGE, "utf8"));
    }
    if (method === "GET" && (path === "/dock/" || DOCK_FILE.test(path) || PC_FILE.test(path) || path === "/contract.ts" || path === "/fake.ts")) {
      const file = path === "/dock/" ? DOCK_PAGE : fileURLToPath(new URL(`..${path}`, import.meta.url));
      const kind = extname(file);
      const page = path === "/dock/" && !existsSync(DOCK_PAGE);
      if (!page && !existsSync(file)) return refuse(res, 404, "no such file");
      let text = page ? PLACEHOLDER : readFileSync(file, "utf8");
      if (kind === ".ts") text = stripTypeScriptTypes(text, { mode: "strip" });
      res.writeHead(200, {
        "content-type": `${TYPES[kind] ?? "text/plain"}; charset=utf-8`, "cache-control": "no-store", "x-content-type-options": "nosniff",
        "content-security-policy": `frame-ancestors ${frameAncestors()}; default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:`,
        "referrer-policy": "no-referrer",
      });
      return res.end(text);
    }
    // A lane's site call: no Origin, its own ticket. Nothing else answers to a ticket.
    if (method === "POST" && path === "/site") {
      const no = (lane: string | null, request: unknown, status: number, why: string) => { noteSite(lane, request, false, why); return refuse(res, status, why); };
      if (who !== "none") return no(null, null, 403, "site calls come from a lane, not a page");
      const lane = opts.tickets?.check(req.headers["x-polio-lane"]) ?? null;
      if (!lane) return no(null, null, 401, "no lane ticket, or not this helper's");
      let b: Record<string, unknown>;
      try { b = (await body(req)) as Record<string, unknown>; } catch (e) { return no(lane, null, 400, String((e as Error).message)); }
      if (!b || b.source !== "polio-dock" || b.kind !== "site" || b.v !== 1 || !SITE_OPS.includes(b.op as string)) return no(lane, b, 400, "not a site request");
      const dock = [...streams].at(-1);
      if (!dock) {
        const says = "the Agents dock isn't open in the Builder, so the site can't be reached";
        noteSite(lane, b, false, says);
        return send(res, 503, { ok: false, says });
      }
      const id = `${lane}-${++siteSeq}-${Date.now().toString(36)}`;
      const reply = await new Promise<unknown>((answer) => {
        const timer = setTimeout(() => { pending.delete(id); answer({ ok: false, says: "the Builder didn't answer in time" }); }, opts.siteWaitMs ?? SITE_WAIT_MS);
        pending.set(id, { lane, answer: (r) => { clearTimeout(timer); pending.delete(id); answer(r); } });
        dock.write(JSON.stringify({ kind: "site", lane, request: { ...b, id } }) + "\n");
      });
      const end = reply as { ok?: unknown; says?: unknown };
      noteSite(lane, b, end.ok === true, end.ok === true ? undefined : String(end.says ?? "the Builder refused the call"));
      return send(res, 200, reply);
    }
    if (who === "none") return refuse(res, 403, "a request with no Origin can't use the helper");

    // From here on: the dock.
    if (method === "POST" && path === "/pair/start") return send(res, 200, opts.pairing.start());
    if (method === "POST" && path === "/pair") {
      const b = (await body(req)) as { code?: unknown };
      const r = opts.pairing.finish(b?.code);
      return send(res, r.ok ? 200 : 403, r);
    }
    if (!opts.pairing.check(bearer(req))) return refuse(res, 401, "pair first: the token is missing or wrong");

    if (method === "POST" && path === "/unpair") {
      const tok = bearer(req);
      opts.pairing.unpair(tok);
      for (const s of streams) if (streamToken.get(s) === tok) s.end();
      return send(res, 200, { ok: true });
    }
    if (method === "GET" && path === "/stream") {
      res.writeHead(200, { "content-type": "application/x-ndjson", "cache-control": "no-store", "x-content-type-options": "nosniff" });
      res.flushHeaders(); // the dock knows it is live before the first message
      for (const m of opts.runner.snapshot()) res.write(JSON.stringify(m) + "\n");
      for (const entry of opts.siteLog?.refusals() ?? []) res.write(JSON.stringify({ kind: "site-log", entry }) + "\n");
      streams.add(res);
      streamToken.set(res, bearer(req) ?? "");
      const beat = setInterval(() => res.write("\n"), 15_000);
      res.on("close", () => { clearInterval(beat); streams.delete(res); streamToken.delete(res); });
      return;
    }
    if (method === "POST" && path === "/request") {
      const b = await body(req);
      const p = problems(b);
      if (p.length) return refuse(res, 400, p.join("; "));
      // The queue's submit waits on the lead's call, so this may take a while.
      try { return send(res, 200, { ok: true, plan: await opts.runner.submit(b as never) }); }
      catch (e) { return refuse(res, 409, String((e as Error).message)); }
    }
    if (method === "POST" && path === "/site/reply") {
      const b = (await body(req)) as Record<string, unknown>;
      const wait = typeof b?.id === "string" ? pending.get(b.id) : undefined;
      if (!wait) return refuse(res, 404, "no site call waits with that id");
      if (b.source !== "polio-builder" || b.kind !== "site" || typeof b.ok !== "boolean") return refuse(res, 400, "not a site reply");
      wait.answer(b.ok ? { ok: true, result: b.result } : { ok: false, says: String(b.says ?? "the Builder refused the call") });
      return send(res, 200, { ok: true });
    }
    // Remove Helper from this PC: the list and its one-time code, then the removal itself.
    if (path === "/remove/plan" || path === "/remove") {
      if (method !== "POST") return refuse(res, 405, "POST only");
      if (!opts.remove) return refuse(res, 404, "this helper wasn't put here by setup, so there is nothing to remove");
      const b = (await body(req)) as Record<string, unknown>;
      if (b?.by !== "j") return refuse(res, 403, "removing the helper is J's to ask");
      if (removing) return refuse(res, 409, "the helper is already being removed");
      if (path === "/remove/plan") {
        const everything = b.everything === true;
        let plan;
        try { plan = await opts.remove.plan({ everything }); } catch (e) { return refuse(res, 500, String((e as Error).message)); }
        return send(res, 200, { ok: true, ...plan, everything, word: REMOVE_WORD, code: removeGate.issue(everything), codeMs: REMOVE_CODE_MS });
      }
      // The code first: a wrong word still ends it, so each try needs a fresh list.
      const took = removeGate.take(b.code);
      if (!took.ok) return refuse(res, 403, took.error);
      if (b.typed !== REMOVE_WORD) return refuse(res, 400, `type ${REMOVE_WORD} to remove the helper`);
      removing = true;
      try {
        const started = await opts.remove.run({ everything: took.everything });
        console.log("Removing this helper from the PC, asked by J from the dock");
        return send(res, 200, { ok: true, removing: true, ...started });
      } catch (e) { removing = false; return refuse(res, 500, String((e as Error).message)); }
    }
    // The daily token cap (audit risk 3): see it, and J changes it.
    if (path === "/caps" && method === "GET") {
      if (!opts.caps) return refuse(res, 404, "this helper has no caps to show");
      return send(res, 200, { ok: true, ...opts.caps.get() });
    }
    if (path === "/caps" && method === "POST") {
      if (!opts.caps) return refuse(res, 404, "this helper has no caps to change");
      const b = (await body(req)) as Record<string, unknown>;
      if (b?.by !== "j") return refuse(res, 403, "caps are J's to change");
      const n = b.tokensPerDay;
      if (typeof n !== "number" || !Number.isInteger(n) || n < 10_000 || n > 1_000_000_000) return refuse(res, 400, "the daily cap is a whole number of tokens from 10,000 to 1,000,000,000");
      opts.caps.set({ tokensPerDay: n });
      return send(res, 200, { ok: true, ...opts.caps.get() });
    }
    // "Everything Claude is doing" on the real PC (audit risk 8): the dock's
    // second tab, behind the same token as every control.
    if (path.startsWith("/api/pc/")) {
      if (!opts.pc) return refuse(res, 404, "this helper doesn't read the PC");
      if (method === "GET" && path === "/api/pc/now") return send(res, 200, await opts.pc.read());
      if (method !== "POST") return refuse(res, 405, "POST only");
      const m = (await body(req)) as Record<string, unknown>;
      const p = problems(m);
      if (p.length) return refuse(res, 400, p.join("; "));
      if (path === "/api/pc/stop" && m.kind === "pc-stop") return send(res, 200, await opts.pc.stop(m.pid as number, m.created as number, m.confirmSession === true));
      if (path === "/api/pc/stop-idle" && m.kind === "pc-stop-idle") return send(res, 200, await opts.pc.stopIdle(m.minutes as number));
      return refuse(res, 400, "wrong message for this path");
    }
    // 🎛 STUDIO: J's terminals, from the dock's terminal page only (studio.ts).
    if (path === "/studio/term" || path.startsWith("/studio/term/")) {
      if (!terms) return refuse(res, 404, "this helper has no Pleo folder to open a terminal in");
      const [, , , id = "", act = ""] = path.split("/");
      if (method === "GET" && !id) return send(res, 200, { ok: true, folders: terms.folders(), terms: terms.list() });
      if (method === "GET" && id && !act) { const r = terms.read(id, Number(new URL(req.url ?? "/", `http://127.0.0.1:${port}`).searchParams.get("after") ?? 0)); return send(res, r.ok ? 200 : r.status, r); }
      if (method !== "POST") return refuse(res, 405, "GET or POST");
      const b = (await body(req)) as Record<string, unknown>;
      if (b?.by !== "j") return refuse(res, 403, "terminals are J's");
      const r = !id ? terms.start(b.folder) : act === "in" ? terms.write(id, b.text) : act === "stop" ? terms.stop(id) : { ok: false as const, status: 404, error: "no such thing" };
      return send(res, r.ok ? 200 : r.status, r);
    }
    if (method === "POST" && path === "/control") {
      const b = (await body(req)) as Record<string, unknown>;
      // Whoever holds the dock is J. A control from the dock that claims to
      // be the runner is refused, the spend-cap pause included.
      if (b?.by !== "j") return refuse(res, 403, "controls from the dock are J's");
      const r = await opts.runner.control(b as never);
      return send(res, r.ok ? 200 : 409, r);
    }
    return refuse(res, 404, "no such thing");
  }

  const server = createServer((req, res) => {
    handle(req, res).catch((e) => { if (!res.headersSent) refuse(res, 400, String(e?.message ?? e)); else res.end(); });
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => resolve());
  });
  port = (server.address() as { port: number }).port;
  /* 🔌 GEMINIDOOR: chats hand a door model a job as a file; the Helper answers it (gemini.ts). */
  const stopJobs = opts.lanes ? watchJobs(pleoFor(opts.lanes.file), opts.ext?.jobsEveryMs) : null;
  /* 🍌 NANOLINK: chats hand Nano Banana a job (words and pictures) as a file; it waits for J's press (geminiGate.ts). */
  const stopNano = opts.lanes ? watchNanoJobs(pleoFor(opts.lanes.file)) : null;
  /* ♊ NEONLEAD: with Neon on (J's switch), J's new notes start a Neon round by themselves, two quiet minutes after the last. */
  const stopNeon = opts.lanes ? watchNeon(pleoFor(opts.lanes.file), { nano: opts.ext?.nano }) : null;
  return {
    server, port,
    close: () => new Promise<void>((resolve) => {
      if (keeping) clearInterval(keeping);
      terms?.close();
      stopJobs?.();
      stopNano?.();
      stopNeon?.();
      if (!opts.reads) reads.close();
      unsubscribe();
      for (const s of streams) s.end();
      server.close(() => resolve());
      server.closeAllConnections?.();
    }),
  };
}

const PLACEHOLDER = `<!doctype html><meta charset="utf-8"><title>Polio Helper</title>
<body style="font:14px system-ui;padding:16px">Polio Helper is running. The dock page (helper/dock) isn't installed yet.</body>`;
