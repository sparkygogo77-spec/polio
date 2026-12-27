/**
 * 📱 PHONE 2 (J, 28 Nov 2026, picked "A" on `phone-link`: a private tunnel only his own devices reach): the Helper also
 * answers J's phone on this PC's Tailscale address, read and vote only.
 *
 * Rules, each enforced here:
 * - OFF until J presses it on in the Builder (`<state>/phone-link.json`; no file = off). It stays off when Tailscale
 *   is not on this PC. Off closes the listener and forgets the phone's key.
 * - It binds to the Tailscale address only (100.64.0.0/10, read from `tailscale ip -4`), never 0.0.0.0, `::` or the
 *   home Wi-Fi address: `bindAllowed` refuses anything else before `listen` is called. A test may pass 127.0.0.1.
 * - Host must be that address and port (no DNS rebinding).
 * - Pairing: the phone opens `http://<100.x>:47822/phone`, J types the 6-digit code the Builder shows on the PC, and
 *   the phone gets a long random key as an HttpOnly, SameSite=Strict cookie (`pairing.ts`: a code lasts 5 minutes and
 *   is good once, five wrong codes lock for 10 minutes, one key at a time, constant-time compare, only its SHA-256 kept).
 *   Without the key every route is refused except the empty page shell and the code entry itself.
 * - What the phone may do: read the rounds, checks and chats (`phoneFeed`), read a round's or check's own picture, and
 *   vote (a `choose` press on an open round's own option, or a `check` press on an open check), the same rows a
 *   Builder press writes. Writes also need Origin = this address. No prompts, no other file writes.
 * - 📱 PHONEBUILD (14 Dec 2026): with its own switch, `builder`, off until J presses it: the paired phone may also open the
 *   Builder through this address (`phoneDoor.ts`): the live site, and the Helper routes the live Builder itself uses.
 * - 💻 LAPTOP (27 Dec 2026): `localBuilder` in phone-link.json, off until switched on: the Builder that opens is the one
 *   running on this PC, not the live one. Up to 4 devices hold a key at once (`DEVICES`); off forgets them all.
 * - 📝 NOTES (J, 27 Dec 2026: "I want to send more messages but i know it will interrupt you"): any paired device may leave
 *   a note (a `note` press, which no chat is woken for) and read his recent notes with their answers.
 * - ✒️ PENPHONE (14 Dec 2026): with a second switch, `draw`, off until J presses it: the paired phone may also be the
 *   sandbox's drawing pad (`phonePad.ts`): pen and finger moves, the wheel's keys, a note's words. Nothing else.
 */
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import { createReadStream, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { DEVICES, Pairing } from "./pairing.ts";
import { lanesFileAt, lanesFileHeaders, pressLanes } from "./lanes.ts";
import { ideaWords, isIdeaRow } from "../feeds/ideasLedger.ts";
import { answersOf, bestAnswers } from "../feeds/notesRead.ts";
import { PhoneDoor, type DoorOpts } from "./phoneDoor.ts";
import { homeOf } from "../../src/features/phone/home/homeFeed.ts";
import { PHONE_PAGE, PAD_PAGE } from "./phonePage.ts";
import { PhonePad } from "./phonePad.ts";
import type { Duplex } from "node:stream";

export const PHONE_PORT = 47822;
export const COOKIE = "polio_phone";
export const DROP_ALL = "none: drop all, try again";
const MAX_BODY = 4096;
/** A note is never cut: room for the longest `pressLanes` takes, in any alphabet. */
const MAX_NOTE_BODY = 420_000;
/** Who a note is for: whoever coordinates, at their next look. No chat's own id, so none is spoken to. */
export const NOTE_TO = "coordinator";
const NOTES_SHOWN = 40;

/** Tailscale's addresses: 100.64.0.0/10 (100.64.0.0 to 100.127.255.255). */
export function isTailscale(addr: string): boolean {
  const m = /^100\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(addr);
  if (!m) return false;
  const [b, c, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  return b >= 64 && b <= 127 && c <= 255 && d <= 255;
}
/** The only addresses the phone door may bind to: Tailscale's, or exactly 127.0.0.1 when a test says so. */
export const bindAllowed = (addr: string, testLoopback = false) => isTailscale(addr) || (testLoopback && addr === "127.0.0.1");

/** This PC's Tailscale IPv4, or null (not installed, signed out, or stopped). */
export function tailscaleIp(run: (cmd: string, args: string[]) => string | null = defaultRun): string | null {
  const tries = ["tailscale", ...(process.platform === "win32" ? ["C:\\Program Files\\Tailscale\\tailscale.exe"] : [])];
  for (const cmd of tries) {
    const out = run(cmd, ["ip", "-4"]);
    const ip = out?.split(/\s+/).map((s) => s.trim()).find(isTailscale);
    if (ip) return ip;
  }
  return null;
}
function defaultRun(cmd: string, args: string[]): string | null {
  try { const r = spawnSync(cmd, args, { encoding: "utf8", windowsHide: true, timeout: 4000 }); return r.status === 0 ? r.stdout : null; } catch { return null; }
}

/* ---------------------------------------------------------------- what the phone reads */

type Raw = Record<string, unknown>;
const words = (v: unknown) => (typeof v === "string" ? v : "");
const underHandovers = (p: string) => p.replace(/^handovers[/]/, "");
const isImage = (p: string) => /\.(png|jpe?g|gif|webp)$/i.test(p) && !p.startsWith("/") && !p.includes("..") && !p.includes(":") && !p.includes("\\");

export interface PhoneRound { id: string; title: string; options: { key: string; label: string; picture: string }[] }
export interface PhoneFeed { rounds: PhoneRound[]; checks: { id: string; what: string; picture?: string }[]; chats: { badge: string; state: string; lines: string[] }[] }

/** The rounds whose `chosen` is empty and that no choose press answered since, their image options; open checks; live chats. */
export function phoneFeed(lanesFile: string): PhoneFeed | null {
  let feed: Raw;
  try { feed = JSON.parse(readFileSync(lanesFile, "utf8")) as Raw; } catch { return null; }
  const presses = readPresses(pressesFileFor(lanesFile));
  const voted = new Set(presses.filter((p) => p.kind === "choose").map((p) => words(p.target)));
  const ticked = new Set(presses.filter((p) => p.kind === "check").map((p) => words(p.target)));
  const rounds = (Array.isArray(feed.iterations) ? (feed.iterations as Raw[]) : []).flatMap((r): PhoneRound[] => {
    if (!r || typeof r.id !== "string" || voted.has(r.id) || r.closed === true || (r.chosen !== undefined && r.chosen !== "" && r.chosen !== null)) return [];
    const options = (Array.isArray(r.options) ? (r.options as Raw[]) : []).flatMap((o) => {
      const picture = underHandovers(words(o?.picture));
      return o && typeof o.key === "string" && isImage(picture) ? [{ key: o.key, label: words(o.label) || o.key, picture }] : [];
    });
    return options.length ? [{ id: r.id, title: words(r.title) || r.id, options }] : [];
  }).reverse();
  const checks = (Array.isArray(feed.checks) ? (feed.checks as Raw[]) : []).flatMap((c) => {
    if (!c || typeof c.id !== "string" || c.checked === true || ticked.has(c.id)) return [];
    const picture = underHandovers(words(c.picture));
    return [{ id: c.id, what: words(c.what), ...(isImage(picture) ? { picture } : {}) }];
  });
  const ORDER: Record<string, number> = { need: 0, work: 1, rest: 2, park: 3 };
  const chats = (Array.isArray(feed.coordinators) ? (feed.coordinators as Raw[]) : []).flatMap((k) => (Array.isArray(k?.chats) ? (k.chats as Raw[]) : []))
    .filter((x) => x && !x.hidden && !x.archived && words(x.state) in ORDER)
    .sort((a, b) => (ORDER[words(a.state)] ?? 9) - (ORDER[words(b.state)] ?? 9))
    .map((x) => ({ badge: [words(x.emoji), words(x.code) || words(x.name)].filter(Boolean).join(" "), state: words(x.state), lines: [words(x.note), words(x.last)].map((s) => s.trim()).filter(Boolean).slice(0, 2).map((s) => s.slice(0, 300)) }));
  return { rounds, checks, chats };
}
const pressesFileFor = (lanesFile: string) => join(dirname(lanesFile), "console-presses.json");
function readPresses(file: string): Raw[] {
  try { const a = JSON.parse(readFileSync(file, "utf8")); return Array.isArray(a) ? (a as Raw[]) : []; } catch { return []; }
}

export interface PhoneNote { at: string; text: string; read: boolean; /** Answered, and the matter is finished. */ done: boolean; reply?: string; repliedAt?: string }
/** 📝 J's newest notes and the answer to each. A file that is not there is empty; one half written throws, and the page asks again. */
export function phoneNotes(lanesFile: string): PhoneNote[] {
  const read = (file: string): unknown => {
    let raw = "";
    try { raw = readFileSync(file, "utf8"); } catch (e) { if ((e as NodeJS.ErrnoException).code === "ENOENT") return null; throw e; }
    return JSON.parse(raw.replace(/^\uFEFF/, "") || "null");
  };
  const presses = read(pressesFileFor(lanesFile)), file = read(join(dirname(lanesFile), "note-answers.json"));
  const answers = new Map(bestAnswers(answersOf(file)).filter((a) => a.kind !== "verdict").map((a) => [a.at, a]));
  /* `answersOf` cuts an answer to one line for a chip; away from the PC he reads the whole of it here. */
  const kept = (file as { notes?: unknown } | null)?.notes, rows = (Array.isArray(kept) ? kept : []) as (Raw | null)[];
  return (Array.isArray(presses) ? (presses as Raw[]) : []).filter(isIdeaRow).slice(-NOTES_SHOWN).reverse().map((p) => {
    const at = words(p.at), a = answers.get(at), row = a && rows.findLast((r) => r?.at === at && Number(r.n) === a.n);
    const reply = a ? ideaWords(row?.answer) || a.words : "", repliedAt = words(row?.answeredAt);
    return { at, text: words(p.text) || words(p.note) || "(a picture, no words)", read: !!p.readAt, done: !!a?.done, ...(reply ? { reply } : {}), ...(reply && repliedAt ? { repliedAt } : {}) };
  });
}

/* ---------------------------------------------------------------- the switch and the listener */

export interface PhoneState { on: boolean; tailscale: string | null; url: string | null; code: string | null; paired: boolean; /** How many devices hold a key. */ devices: number; draw: boolean; builder: boolean; /** 💻 The Builder that opens is the one on this PC. */ localBuilder: boolean; phone: boolean; error?: string }

export interface PhoneLinkOpts {
  /** 📱 PHONEBUILD: where the Builder and this Helper answer (a test: its own two). */
  door?: DoorOpts;
  stateDir: string; lanesFile: string; port?: number;
  /** Where this PC's Tailscale address comes from (a test: a fixed one). */
  findIp?: () => string | null;
  /** A test binds 127.0.0.1 standing in for the Tailscale address. */
  testLoopback?: boolean;
}

export class PhoneLink {
  private server: Server | null = null;
  private addr: string | null = null;
  private code: { value: string; until: number } | null = null;
  readonly pairing: Pairing;
  readonly pad: PhonePad;
  private readonly opts: PhoneLinkOpts;
  readonly door: PhoneDoor;
  constructor(opts: PhoneLinkOpts) {
    this.door = new PhoneDoor(opts.door);
    this.opts = opts;
    this.pad = new PhonePad(opts.stateDir);
    this.pairing = new Pairing({ max: DEVICES, file: join(opts.stateDir, "phone-pairing.json"), show: (value) => { this.code = { value, until: Date.now() + 5 * 60_000 }; } });
  }
  private get settingsFile() { return join(this.opts.stateDir, "phone-link.json"); }
  /** 📱 PHONEBUILD: may the phone open the Builder? Off until J's press, and off with the link. */
  private get builderFile() { return join(this.opts.stateDir, "phone-builder.json"); }
  get builder(): boolean { if (!this.server) return false; try { return JSON.parse(readFileSync(this.builderFile, "utf8")).on === true; } catch { return false; } }
  setBuilder(on: boolean): PhoneState {
    if (on && !this.server) return { ...this.state(), error: "turn the phone on first" };
    mkdirSync(this.opts.stateDir, { recursive: true });
    writeFileSync(this.builderFile, JSON.stringify({ on }));
    if (!on) this.door.close();
    return this.state();
  }
  private kept(): { on: boolean; draw: boolean; localBuilder: boolean } { try { const v = JSON.parse(readFileSync(this.settingsFile, "utf8")), on = v.on === true; return { on, draw: on && v.draw === true, localBuilder: on && v.localBuilder === true }; } catch { return { on: false, draw: false, localBuilder: false }; } }
  private keep(v: { draw?: boolean; localBuilder?: boolean }) { const { draw, localBuilder } = this.kept(); writeFileSync(this.settingsFile, JSON.stringify({ on: true, draw, localBuilder, ...v })); }
  private wanted(): boolean { return this.kept().on; }
  /** ✒️ PENPHONE: may the phone draw in the sandbox? Off until J's press, and off with the link. */
  get draw(): boolean { return !!this.server && this.kept().draw; }
  setDraw(draw: boolean): PhoneState {
    if (draw && !this.server) return { ...this.state(), error: "turn the phone on first" };
    if (this.server) this.keep({ draw });
    if (!draw) this.pad.close();
    return this.state();
  }
  /** 💻 LAPTOP: which Builder opens: the one on this PC, or (off) the live one. `builder` still says whether any does. */
  get localBuilder(): boolean { return !!this.server && this.kept().localBuilder; }
  setLocalBuilder(localBuilder: boolean): PhoneState {
    if (localBuilder && !this.server) return { ...this.state(), error: "turn the phone on first" };
    if (this.server) this.keep({ localBuilder });
    if (!localBuilder) this.door.close();
    return this.state();
  }
  get port() { return this.opts.port ?? PHONE_PORT; }
  get address() { return this.addr; }

  state(): PhoneState {
    const ip = this.addr ?? (this.opts.findIp ?? tailscaleIp)();
    const code = this.code && Date.now() < this.code.until ? this.code.value : null;
    return { on: !!this.server, tailscale: ip, url: this.server && this.addr ? `http://${this.addr}:${this.port}/phone` : null, code, paired: this.pairing.paired, devices: this.pairing.browsers, draw: this.draw, builder: this.builder, localBuilder: this.localBuilder, phone: this.pad.hasPhone };
  }

  /** At the Helper's start: on again only if J left it on and Tailscale is here. */
  async resume(): Promise<void> { if (this.wanted()) await this.start().catch(() => {}); }

  /** J's press in the Builder. On: find the address, bind there only, make a code. Off: close and forget every key. */
  async setOn(on: boolean): Promise<PhoneState> {
    mkdirSync(this.opts.stateDir, { recursive: true });
    if (!on) {
      writeFileSync(this.settingsFile, JSON.stringify({ on: false }));
      this.setBuilder(false);
      await this.stop();
      this.pairing.unpair();
      this.code = null;
      return this.state();
    }
    try { await this.start(); } catch (e) { return { ...this.state(), error: (e as Error).message }; }
    this.keep({});
    if (!this.pairing.paired) this.pairing.start();
    return this.state();
  }
  /** A new code for another device (those already paired keep their keys). */
  newCode(): PhoneState { if (this.server) this.pairing.start(); return this.state(); }

  async start(): Promise<void> {
    if (this.server) return;
    const ip = (this.opts.findIp ?? tailscaleIp)();
    if (!ip) throw new Error("Tailscale isn't on this PC (or isn't signed in): install it and sign in, then press again");
    if (!bindAllowed(ip, this.opts.testLoopback)) throw new Error(`refused to listen on ${ip}: only a Tailscale address`);
    const server = createServer((req, res) => { void this.handle(req, res).catch(() => { if (!res.headersSent) { res.writeHead(500); res.end(); } }); });
    server.on("upgrade", (req, socket, head) => this.upgrade(req, socket, head));
    await new Promise<void>((resolve, reject) => { server.once("error", reject); server.listen(this.port, ip, () => resolve()); });
    this.server = server; this.addr = ip;
  }
  async stop(): Promise<void> {
    const s = this.server;
    this.server = null; this.addr = null;
    this.pad.close();
    this.door.close();
    if (s) await new Promise<void>((r) => { s.closeAllConnections?.(); s.close(() => r()); });
  }

  /* ---- ✒️ PENPHONE: the pad's socket, behind every check a write has (Host, Origin, key) and its own switch */
  private upgrade(req: IncomingMessage, socket: Duplex, head: Buffer) {
    socket.on("error", () => {});
    const self = `${this.addr}:${this.port}`;
    const no = (status: string) => { socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\n\r\n`); };
    if (req.headers.host !== self) return no("421 Misdirected Request");
    if (req.headers.origin !== `http://${self}`) return no("403 Forbidden");
    const reload = req.url !== "/phone/pad/live" && this.builder && this.localBuilder;
    if (req.url !== "/phone/pad/live" && !reload) return no("404 Not Found");
    if (!this.pairing.check(cookieOf(req))) return no("401 Unauthorized");
    /* 💻 LAPTOP: the reload socket of the Builder on this PC, and no other. */
    if (reload) { if (!this.door.upgrade(req, socket, head)) no("404 Not Found"); return; }
    if (!this.draw) return no("403 Forbidden");
    if (!this.pad.join(req, socket)) no("400 Bad Request");
  }

  /* ---- the phone's requests */
  private async handle(req: IncomingMessage, res: ServerResponse) {
    const self = `${this.addr}:${this.port}`, origin = `http://${self}`;
    const send = (status: number, body: unknown, extra: Record<string, string> = {}) => { res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store", "x-content-type-options": "nosniff", ...extra }); res.end(JSON.stringify(body)); };
    if (req.headers.host !== self) return send(421, { ok: false, error: "wrong Host" });
    const url = new URL(req.url ?? "/", origin), path = url.pathname, method = req.method ?? "GET";
    /* A write must come from this page itself. */
    if (method !== "GET" && req.headers.origin !== origin) return send(403, { ok: false, error: "not from the phone page" });
    /* 📱 PHONEBUILD: one address: a paired phone lands on its home; another page without the key lands on the code entry. */
    const key = this.pairing.check(cookieOf(req));
    const go = (to: string) => { res.writeHead(302, { location: to, "cache-control": "no-store" }); res.end(); };
    if (method === "GET" && (path === "/" || path === "/phone") && key && this.builder) return go("/phone/home");
    if (method === "GET" && !key && this.builder && /text\/html/.test(req.headers.accept ?? "") && !["/", "/phone", "/phone/quick", "/phone/pad"].includes(path)) return go("/phone");
    if (method === "GET" && (path === "/" || path === "/phone" || path === "/phone/quick" || path === "/phone/pad")) {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", "referrer-policy": "no-referrer", "x-frame-options": "DENY", "content-security-policy": "default-src 'self'; img-src 'self' blob:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; frame-ancestors 'none'" });
      return res.end(path === "/phone/pad" ? PAD_PAGE : PHONE_PAGE);
    }
    if (method === "POST" && path === "/phone/pair") {
      const b = await readBody(req).catch(() => null);
      const r = this.pairing.finish(b && typeof b === "object" ? (b as Raw).code : null);
      if (!r.ok) return send(403, { ok: false, error: r.error });
      this.code = null;
      return send(200, { ok: true }, { "set-cookie": `${COOKIE}=${r.token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=31536000` });
    }
    /* Everything else needs the key. */
    if (!key) return send(401, { ok: false, error: "not paired: type the code the Builder shows on your PC" });
    if (method === "GET" && path === "/phone/pad/may") return send(200, { ok: true, draw: this.draw });
    if (method === "GET" && path === "/phone/feed") { const f = phoneFeed(this.opts.lanesFile); return f ? send(200, { ok: true, builder: this.builder, ...f }) : send(404, { ok: false, error: "no lanes.json on this PC" }); }
    if (method === "GET" && path.startsWith("/phone/file/")) {
      let rel = "";
      try { rel = path.slice("/phone/file/".length).split("/").map(decodeURIComponent).join("/"); } catch { /* no such file */ }
      /* Only a picture an open round or check names: nothing else under handovers/ reaches the phone. */
      const f = phoneFeed(this.opts.lanesFile);
      const named = !!f && (f.rounds.some((r) => r.options.some((o) => o.picture === rel)) || f.checks.some((c) => c.picture === rel));
      const at = named ? lanesFileAt(dirname(this.opts.lanesFile), rel) : null;
      if (!at || !at.type.startsWith("image/")) return send(404, { ok: false, error: "no such picture" });
      res.writeHead(200, lanesFileHeaders(at.type, "'none'"));
      return void createReadStream(at.path).pipe(res);
    }
    if (method === "POST" && (path === "/phone/vote" || path === "/phone/check")) {
      const b = (await readBody(req).catch(() => null)) as Raw | null;
      const f = phoneFeed(this.opts.lanesFile);
      if (!b || !f) return send(400, { ok: false, error: "nothing to vote on" });
      const presses = pressesFileFor(this.opts.lanesFile);
      if (path === "/phone/vote") {
        const round = f.rounds.find((r) => r.id === b.round);
        const option = words(b.option);
        if (!round) return send(404, { ok: false, error: "that round is not open any more" });
        if (option !== DROP_ALL && !round.options.some((o) => o.key === option)) return send(400, { ok: false, error: "that is not one of its pictures" });
        const r = pressLanes(presses, { kind: "choose", target: round.id, option });
        return send(r.ok ? 200 : r.status, r);
      }
      const check = f.checks.find((c) => c.id === b.id);
      if (!check) return send(404, { ok: false, error: "that check is not open any more" });
      const r = pressLanes(presses, { kind: "check", target: check.id });
      return send(r.ok ? 200 : r.status, r);
    }
    /* 📝 NOTES: left for the coordinator's next look; nothing is said to a chat. */
    if (path === "/phone/notes" && method === "GET") {
      let notes: PhoneNote[];
      try { notes = phoneNotes(this.opts.lanesFile); } catch { return send(503, { ok: false, error: "your notes are being written on the PC: again in a moment" }); }
      return tagged(req, res, { ok: true, notes });
    }
    if (path === "/phone/notes" && method === "POST") {
      const b = (await readBody(req, MAX_NOTE_BODY).catch(() => null)) as Raw | null;
      if (!b || typeof b.text !== "string") return send(400, { ok: false, error: "it is {text}: your note" });
      const r = pressLanes(pressesFileFor(this.opts.lanesFile), { kind: "note", target: NOTE_TO, text: b.text });
      return send(r.ok ? 200 : r.status, r);
    }
    /* 📱 PHONEBUILD: the rest is the Builder, when J switched it on. */
    if (this.builder && method === "GET" && path === "/phone/home/feed") return this.homeFeed(req, res, send);
    if (this.builder) return this.door.handle(req, res, origin, this.localBuilder);
    return send(404, { ok: false, error: "the phone may read, vote, leave notes and draw, nothing else" });
  }

  /** What the phone's home shows, small. */
  private homeFeed(req: IncomingMessage, res: ServerResponse, send: (status: number, body: unknown, extra?: Record<string, string>) => void) {
    let feed: unknown;
    try { feed = JSON.parse(readFileSync(this.opts.lanesFile, "utf8")); } catch { return send(503, { ok: false, error: "the PC's list is being written: again in a moment" }); }
    tagged(req, res, { ok: true, home: homeOf(feed, readPresses(pressesFileFor(this.opts.lanesFile))) });
  }

  /* ---- the Builder's side, on the 127.0.0.1 Helper (its origin only): see the state, switch, a new code */
  async builderRoute(path: string, method: string, body: () => Promise<unknown>): Promise<{ status: number; body: unknown } | null> {
    if (path === "/phone/link" && method === "GET") return { status: 200, body: { ok: true, ...this.state() } };
    if (path === "/phone/switch" && method === "POST") {
      const b = (await body().catch(() => null)) as Raw | null;
      const isSwitch = (v: unknown) => v === undefined || typeof v === "boolean";
      if (!b || !isSwitch(b.on) || !isSwitch(b.localBuilder) || (b.on === undefined && b.localBuilder === undefined)) return { status: 400, body: { ok: false, error: "it is {on: true or false}, {localBuilder: true or false}, or both" } };
      let s = typeof b.on === "boolean" ? await this.setOn(b.on) : this.state();
      if (!s.error && typeof b.localBuilder === "boolean" && b.on !== false) s = this.setLocalBuilder(b.localBuilder);
      return { status: s.error ? 409 : 200, body: { ok: !s.error, ...s } };
    }
    if (path === "/phone/builder" && method === "POST") {
      const b = (await body().catch(() => null)) as Raw | null;
      if (!b || typeof b.on !== "boolean") return { status: 400, body: { ok: false, error: "it is {on: true or false}" } };
      const s = this.setBuilder(b.on);
      return { status: s.error ? 409 : 200, body: { ok: !s.error, ...s } };
    }
    if (path === "/phone/draw" && method === "POST") {
      const b = (await body().catch(() => null)) as Raw | null;
      if (!b || typeof b.on !== "boolean") return { status: 400, body: { ok: false, error: "it is {on: true or false}" } };
      const s = this.setDraw(b.on);
      return { status: s.error ? 409 : 200, body: { ok: !s.error, ...s } };
    }
    if (path === "/phone/code" && method === "POST") return { status: 200, body: { ok: true, ...this.newCode() } };
    return null;
  }
}

function cookieOf(req: IncomingMessage): string | null {
  for (const part of (req.headers.cookie ?? "").split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === COOKIE) return v.join("=") || null;
  }
  return null;
}
/** JSON whose same answer is not sent twice (its tag comes back as If-None-Match). */
function tagged(req: IncomingMessage, res: ServerResponse, answer: unknown) {
  const body = JSON.stringify(answer), tag = `"${createHash("sha256").update(body).digest("base64url").slice(0, 24)}"`;
  const head = { "content-type": "application/json", etag: tag, "cache-control": "no-cache", "x-content-type-options": "nosniff" };
  if (req.headers["if-none-match"] === tag) { res.writeHead(304, head); return void res.end(); }
  const zip = /\bgzip\b/.test(String(req.headers["accept-encoding"]));
  res.writeHead(200, { ...head, ...(zip ? { "content-encoding": "gzip" } : {}) });
  res.end(zip ? gzipSync(body, { level: 5 }) : body);
}
function readBody(req: IncomingMessage, max = MAX_BODY): Promise<unknown> {
  return new Promise((resolve, reject) => {
    let size = 0; const parts: Buffer[] = [];
    req.on("data", (c: Buffer) => { size += c.length; if (size > max) { reject(new Error("too big")); req.destroy(); } else parts.push(c); });
    req.on("end", () => { try { resolve(parts.length ? JSON.parse(Buffer.concat(parts).toString("utf8")) : {}); } catch { reject(new Error("not JSON")); } });
    req.on("error", reject);
  });
}
export const phoneSettingsExists = (stateDir: string) => existsSync(join(stateDir, "phone-link.json"));
