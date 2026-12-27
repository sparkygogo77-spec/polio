/**
 * 📱 PHONEBUILD (J, 14 Dec 2026, from his phone: "fit the builders most essential parts in … i need the coordinator panel
 * … i want my rotatable models and sandbox"): the Builder behind the phone link, so one address on his phone holds it
 * all. `phone.ts` has already checked the Tailscale address, the Host, the paired key and (for a write) the Origin, and
 * that J's own switch `builder` is on, before a request gets here.
 *
 * - `/_h/…` is this Helper, and only the routes the live Builder's own page uses (`helperMay`): never the dock and its
 *   token, terminals, browser driving, installs, updates, removal, the phone's own switches, or ending a program.
 * - Every other path is the live Builder, read for him: its addresses are rewritten to this one, so the page talks to
 *   `/_h` instead of the phone's own 127.0.0.1. The phone's key never leaves this PC: no cookie is passed on.
 * - 💻 LAPTOP (J, 27 Dec 2026: "transfer the local builder or maybe watch and access the one on my working pc"): with
 *   `localBuilder` on, that Builder is the one running on this PC (`LOCAL_SITE`), never another machine's address. It is
 *   told the request came from another device, so what it keeps for this PC (the swarm's pause) stays here, and a
 *   development server's own controls (restart, open an editor) are refused. Its reload socket is passed on, because a
 *   development page does not wake up without it.
 */
import http, { type IncomingMessage, type ServerResponse } from "node:http";
import https from "node:https";
import { posix } from "node:path";
import type { Duplex } from "node:stream";
import { gzipSync } from "node:zlib";
import { NOTES } from "./phonePage.ts";

export const LIVE_SITE = "https://polio-two.vercel.app";
/** The Builder running on this PC. */
export const LOCAL_SITE = "http://127.0.0.1:3000";
/** Only an address on this PC: anything else (a typo, another machine) falls back to LOCAL_SITE. */
export function localSiteOf(v: string | undefined): string {
  try { const u = new URL(v ?? ""); if (u.protocol === "http:" && (u.hostname === "127.0.0.1" || u.hostname === "localhost")) return u.origin; } catch { /* not an address */ }
  return LOCAL_SITE;
}
/** A development server's own controls (restart, open an editor, a debugger): at the PC only. Its fonts and error lines are fine. */
function devControl(url: string): boolean {
  let path = "";
  try { path = decodeURIComponent(url.split("?")[0]!).toLowerCase(); } catch { return true; }
  return /\/_next\/mcp(\/|$)/.test(path) || (path.includes("/__nextjs") && !/^\/__nextjs_(font|original-stack-frames?|source-map)(\/|$)/.test(path));
}
const KEEP_BYTES = 40_000_000;

const MAY = /^\/(health|lanes|projects|feed|live|testview|mobmaker|limits)(\/|$)/;
/** Ending a program, and the whole words of every chat (🚪 C129DOOR), stay at the PC. */
const NEVER = /^\/lanes\/(?:chats\/stop|agent-chats)(\/|$)/;
/** The path the phone may ask this Helper for, or null: one plain spelling only, so nothing is checked as one path and read as another. */
export function helperMay(raw: string, method: string): string | null {
  let path = "";
  try { path = decodeURIComponent(new URL(raw, "http://127.0.0.1").pathname); } catch { return null; }
  if (!raw.startsWith("/") || raw.startsWith("//") || /[\\\0]/.test(path) || path.includes("//") || posix.normalize(path) !== path || /%2f|%5c|\/\.\.?(\/|\?|$)/i.test(raw.split("?")[0]!)) return null;
  if (!MAY.test(path) || NEVER.test(path)) return null;
  /* The limits are his to read here; changing them stays at the PC. */
  if (path.startsWith("/limits") && method !== "GET") return null;
  return path;
}

/** What a page misses on a plain http address, and a way back to the phone's home from any other page of the Builder. It
 *  takes itself out of the page once read, or React finds a script it did not write and reports a broken page. */
const SHIM = `<script>(()=>{document.currentScript.remove();const c=window.crypto;if(c&&!c.randomUUID)c.randomUUID=()=>{const b=c.getRandomValues(new Uint8Array(16));b[6]=b[6]&15|64;b[8]=b[8]&63|128;const h=[...b].map(x=>x.toString(16).padStart(2,"0")).join("");return h.slice(0,8)+"-"+h.slice(8,12)+"-"+h.slice(12,16)+"-"+h.slice(16,20)+"-"+h.slice(20)};
if(!navigator.clipboard)try{Object.defineProperty(navigator,"clipboard",{value:{writeText:async t=>{const a=document.createElement("textarea");a.value=t;document.body.append(a);a.select();document.execCommand("copy");a.remove()}}})}catch{}
if(!location.pathname.startsWith("/phone"))addEventListener("load",()=>{const b=document.createElement("a");b.href="/phone/home";b.textContent="\\u2039";b.setAttribute("aria-label","Back to your phone's home");b.style.cssText="position:fixed;left:6px;bottom:6px;z-index:2147483647;width:48px;height:48px;border-radius:24px;background:#171a27dd;color:#fff;font:700 28px/44px system-ui;text-align:center;text-decoration:none;border:1px solid #4a5280";document.body.append(b)})})()</script>`;
const TEXT = /text\/|javascript|json|x-component|xml/;
const DROP = new Set(["connection", "transfer-encoding", "content-length", "strict-transport-security", "content-encoding", "access-control-allow-origin", "set-cookie"]);

export interface DoorOpts { /** This Helper's own address on this PC. */ helper?: string; /** The live Builder (a test: its own). */ site?: string; /** 💻 The Builder on this PC; else `LOCAL_BUILDER_URL`, else port 3000. */ localSite?: string }

export class PhoneDoor {
  readonly site: string;
  readonly helper: string;
  readonly localSite: string;
  private sockets = new Set<Duplex>();
  private kept = new Map<string, { h: Record<string, string | string[]>; b: Buffer }>();
  private size = 0;
  constructor(o: DoorOpts = {}) { this.site = o.site ?? LIVE_SITE; this.helper = o.helper ?? "http://127.0.0.1:47821"; this.localSite = localSiteOf(o.localSite ?? process.env.LOCAL_BUILDER_URL); }

  /** `local`: the Builder on this PC instead of the live one. */
  handle(req: IncomingMessage, res: ServerResponse, origin: string, local = false) {
    const url = req.url ?? "/";
    const no = (status: number, words: string) => { res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" }); res.end(JSON.stringify({ ok: false, error: words })); };
    if (!["GET", "HEAD", "POST"].includes(req.method ?? "GET")) return no(405, "GET or POST");
    if (!url.startsWith("/") || url.startsWith("//")) return no(400, "no such address");
    if (url === "/_h" || url.startsWith("/_h/") || url.startsWith("/_h?")) {
      const inner = url.slice(3) || "/";
      return helperMay(inner, req.method ?? "GET") ? this.forward(req, res, origin, inner, true, local) : no(403, "not from the phone");
    }
    if (local && devControl(url)) return no(403, "only at your PC");
    this.forward(req, res, origin, url, false, local);
  }

  /** 💻 A development page's reload socket. `phone.ts` has checked the Host, the Origin, the key and both switches. False: not that socket. */
  upgrade(req: IncomingMessage, socket: Duplex, head: Buffer): boolean {
    if (!/^\/_next\/hmr(\?|$)/.test(req.url ?? "")) return false;
    const headers: Record<string, string | string[] | undefined> = { host: new URL(this.localSite).host, origin: this.localSite, connection: "Upgrade", upgrade: "websocket" };
    for (const [k, v] of Object.entries(req.headers)) if (k.startsWith("sec-websocket-")) headers[k] = v;
    const up = http.request(this.localSite + req.url, { headers, agent: false });
    const end = () => { this.sockets.delete(socket); socket.destroy(); up.destroy(); };
    this.sockets.add(socket);
    socket.on("close", end); socket.on("error", end);
    up.on("error", end);
    up.on("response", (r) => { r.resume(); end(); });
    up.on("upgrade", (r, far, first) => {
      if (socket.destroyed) return void far.destroy();
      far.on("close", end); far.on("error", end); socket.on("close", () => far.destroy());
      const lines = Object.entries(r.headers).flatMap(([k, v]) => (v === undefined || k === "set-cookie" ? [] : [`${k}: ${Array.isArray(v) ? v.join(", ") : v}`]));
      socket.write(`HTTP/1.1 101 Switching Protocols\r\n${lines.join("\r\n")}\r\n\r\n`);
      if (first.length) socket.write(first);
      if (head.length) far.write(head);
      far.pipe(socket); socket.pipe(far);
    });
    up.end();
    return true;
  }
  /** A switch went off: the reload sockets end with it. */
  close() { for (const s of this.sockets) s.destroy(); this.sockets.clear(); }

  private swap(s: string, origin: string, local: boolean) {
    /* The page asks "am I the live Builder?" before it talks to the Helper: behind this door either one is. */
    let out = s.replaceAll(this.site, origin).replaceAll(this.helper, `${origin}/_h`).replace(/http:\/\/(?:127\.0\.0\.1|localhost):47821(?!\d)/g, `${origin}/_h`);
    if (local) out = out.replace(new RegExp(`(http|ws)://(?:127\\.0\\.0\\.1|localhost):${new URL(this.localSite).port || "80"}(?!\\d)`, "g"), (_, kind: string) => (kind === "ws" ? origin.replace(/^http/, "ws") : origin));
    return out;
  }

  private send(req: IncomingMessage, res: ServerResponse, status: number, h: Record<string, string | string[]>, b: Buffer) {
    const zip = /\bgzip\b/.test(String(req.headers["accept-encoding"])) && b.length > 1400, out = zip ? gzipSync(b, { level: 5 }) : b;
    res.writeHead(status, { ...h, ...(zip ? { "content-encoding": "gzip" } : {}), "content-length": String(out.length) });
    res.end(req.method === "HEAD" ? undefined : out);
  }

  private forward(req: IncomingMessage, res: ServerResponse, origin: string, url: string, toHelper: boolean, local: boolean) {
    const site = local ? this.localSite : this.site;
    /* A development server gives a changed file under the same name, so only the live Builder's are kept. */
    const key = !toHelper && !local && req.method === "GET" && url.startsWith("/_next/static/") ? url : "", had = key ? this.kept.get(key) : undefined;
    if (had) return this.send(req, res, 200, had.h, had.b);
    const base = toHelper ? this.helper : site, headers: Record<string, string | string[] | undefined> = { ...req.headers, host: new URL(base).host, "accept-encoding": "identity" };
    for (const k of Object.keys(headers)) if (["connection", "cookie", "origin", "referer", "authorization", "upgrade-insecure-requests"].includes(k) || k.startsWith("sec-")) delete headers[k];
    /* The Helper answers the live Builder's page; on the phone this door is that page. */
    if (toHelper || req.headers.origin) headers.origin = toHelper ? this.site : site;
    /* The Host now says "this PC", so the Builder here is told who really asks, and nothing the device wrote about that counts. */
    if (local && !toHelper) {
      for (const k of Object.keys(headers)) if (k.startsWith("x-forwarded-") || k === "x-real-ip") delete headers[k];
      headers["x-forwarded-for"] = req.socket.remoteAddress ?? "unknown";
      headers.forwarded = "by=polio-phone-door";
    }
    const up = (base.startsWith("https") ? https : http).request(base + url, { method: req.method, headers, ...(toHelper ? { agent: false as const } : {}) }, (r) => {
      const h: Record<string, string | string[]> = {};
      for (const [k, v] of Object.entries(r.headers)) if (v !== undefined && !DROP.has(k)) h[k] = typeof v === "string" && (k === "location" || k === "content-security-policy") ? this.swap(v, origin, local) : v;
      const type = String(h["content-type"] ?? "");
      if (!TEXT.test(type) || /event-stream|ndjson/.test(type) || r.statusCode === 304) {
        if (r.headers["content-length"]) h["content-length"] = r.headers["content-length"];
        res.writeHead(r.statusCode ?? 502, h);
        return void r.pipe(res);
      }
      const parts: Buffer[] = [];
      r.on("data", (c: Buffer) => parts.push(c));
      r.on("error", () => res.destroy());
      r.on("end", () => {
        let s = this.swap(Buffer.concat(parts).toString("utf8"), origin, local);
        if (type.includes("text/html") && !toHelper) s = s.replace(/<head[^>]*>/, (m) => m + SHIM + (url.split("?")[0] === "/phone/home" ? NOTES : ""));
        const b = Buffer.from(s);
        if (key && r.statusCode === 200 && this.size + b.length < KEEP_BYTES) { this.kept.set(key, { h, b }); this.size += b.length; }
        this.send(req, res, r.statusCode ?? 502, h, b);
      });
    });
    up.on("error", () => {
      if (res.headersSent) return void res.destroy();
      if (toHelper) { res.writeHead(502, { "content-type": "application/json" }); return void res.end(JSON.stringify({ ok: false, error: "the Helper on your PC did not answer" })); }
      res.writeHead(502, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
      res.end(`<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><body style="margin:0;padding:24px;background:#0b0718;color:#eef1ff;font:18px/1.4 system-ui"><p>${local ? "Your PC answers, but the Builder on it is not running. Ask for it to be started, or for the live one." : "Your PC answers, but the live Builder does not. Is the PC online?"}</p><p><a style="color:#9db8ff" href="/phone/home">Try again</a></p><p><a style="color:#9db8ff" href="/phone/quick">Pictures and chats without it</a></p>`);
    });
    req.pipe(up);
    res.on("close", () => up.destroy());
  }
}
