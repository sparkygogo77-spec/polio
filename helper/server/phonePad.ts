/**
 * ✒️ PENPHONE (J, 14 Dec 2026: "so i can draw and drag models in the builder with this and ky fingers … while also
 * watching on my pc"): the paired phone as a drawing pad for the sandbox open in the Builder on this PC. This file only
 * passes things across, and only these:
 *
 * - phone to sandbox: pen and finger moves (numbers), one of the wheel's keys, the words of the note being written, marks
 *   he made while the PC was off. `fromPhone` rebuilds each from scratch; anything else is dropped. Nothing here opens a
 *   file he names, runs anything, or reaches another route.
 * - sandbox to phone: its picture (JPEG) and a few words of state.
 *
 * The door in front of it is `phone.ts`: Tailscale's address only, the pairing key, Origin and Host, and its own switch
 * (`draw`, off until J turns it on). One phone and one Builder page at a time; the newest takes over.
 * The phone's side is a WebSocket (small, below); the Builder's is a plain streamed answer and POSTs, as everywhere here.
 */
import { createHash } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Duplex } from "node:stream";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

export const KEYS = ["draw", "move", "bigger", "next", "undo", "smaller"];
const MAX_MESSAGE = 3_000_000, MAX_FRAME = 2_500_000, MAX_STATE = 8_192, MAX_NOTES = 60, MAX_PICTURE = 1_400_000;

type Raw = Record<string, unknown>;
const num = (v: unknown, lo: number, hi: number): number | null => (typeof v === "number" && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : null);

export type Note = { id: string; at: string; model: string; what: string; words: string; picture: string };
/** A mark made on the phone alone: its words, model, part, moment and small picture; null when it is not one. */
export function noteFrom(v: unknown): Note | null {
  const n = v as Raw | null;
  if (!n || typeof n !== "object" || typeof n.id !== "string" || !/^[\w-]{6,60}$/.test(n.id)) return null;
  const s = (x: unknown, max: number) => (typeof x === "string" ? x.slice(0, max) : "");
  const picture = s(n.picture, MAX_PICTURE);
  const at = typeof n.at === "string" && !Number.isNaN(Date.parse(n.at)) ? new Date(n.at).toISOString() : new Date().toISOString();
  return { id: n.id, at, model: s(n.model, 120), what: s(n.what, 300), words: s(n.words, 500), picture: /^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$/.test(picture) ? picture : "" };
}

/** What a phone's message may be, rebuilt field by field; null for anything else. */
export function fromPhone(text: string): Raw | null {
  let m: Raw;
  try { m = JSON.parse(text) as Raw; } catch { return null; }
  if (!m || typeof m !== "object" || Array.isArray(m)) return null;
  if (Array.isArray(m.s)) {
    const s = (m.s as Raw[]).slice(0, 240).flatMap((p) => {
      const k = p?.k, id = num(p?.id, -1, 1e9), x = num(p?.x, -1, 2), y = num(p?.y, -1, 2), pr = num(p?.p, 0, 1), b = num(p?.b, 0, 63), t = num(p?.t, 0, 1e15), w = num(p?.w, 0, 4);
      return (k === "d" || k === "m" || k === "u" || k === "c") && id !== null && x !== null && y !== null && pr !== null && b !== null && t !== null ? [{ k, id, pen: p.pen === true, x, y, p: pr, b, t, ...(w !== null ? { w } : {}) }] : [];
    });
    return s.length ? { s, q: num(m.q, 0, 1e12) ?? 0 } : null;
  }
  if (typeof m.press === "string" && KEYS.includes(m.press)) return { press: m.press };
  if (typeof m.finger === "boolean") return { finger: m.finger };
  if (typeof m.words === "string") return { words: m.words.slice(0, 500) };
  if (typeof m.ack === "number") return { ack: num(m.ack, 0, 1e12) };
  if (Array.isArray(m.notes)) { const notes = (m.notes as unknown[]).slice(0, MAX_NOTES).flatMap((n) => noteFrom(n) ?? []); return notes.length ? { notes } : null; }
  return null;
}

/* ---------------------------------------------------------------- a small WebSocket, the phone's side only */

class Sock {
  private buf: Buffer = Buffer.alloc(0);
  private parts: Buffer[] = [];
  private size = 0;
  open = true;
  private readonly s: Duplex;
  private readonly on: { text: (t: string) => void; close: () => void };
  constructor(s: Duplex, on: { text: (t: string) => void; close: () => void }) {
    this.s = s; this.on = on;
    s.on("data", (d: Buffer) => { this.buf = this.buf.length ? Buffer.concat([this.buf, d]) : d; this.read(); });
    s.on("close", () => this.end()); s.on("error", () => this.end());
  }
  end() { if (!this.open) return; this.open = false; this.s.destroy(); this.on.close(); }
  private read() {
    while (this.open && this.buf.length >= 2) {
      const a = this.buf[0]!, b = this.buf[1]!, op = a & 15;
      let len = b & 127, at = 2;
      if (len === 126) { if (this.buf.length < 4) return; len = this.buf.readUInt16BE(2); at = 4; }
      else if (len === 127) { if (this.buf.length < 10) return; const big = this.buf.readBigUInt64BE(2); if (big > BigInt(MAX_MESSAGE)) return this.end(); len = Number(big); at = 10; }
      /* a browser always masks; reserved bits and over-long messages are not ours */
      if (!(b & 128) || a & 0x70 || this.size + len > MAX_MESSAGE) return this.end();
      if (this.buf.length < at + 4 + len) return;
      const mask = this.buf.subarray(at, at + 4), data = Buffer.from(this.buf.subarray(at + 4, at + 4 + len));
      for (let i = 0; i < len; i++) data[i]! ^= mask[i & 3]!;
      this.buf = this.buf.subarray(at + 4 + len);
      if (op === 8) return this.end();
      if (op === 9) { this.send(10, data); continue; }
      if (op === 10) continue;
      if (op !== 0 && op !== 1) return this.end();
      this.parts.push(data); this.size += len;
      if (a & 128) { const all = Buffer.concat(this.parts); this.parts = []; this.size = 0; this.on.text(all.toString("utf8")); }
    }
  }
  private send(op: number, data: Buffer) {
    if (!this.open) return;
    const n = data.length, head = n < 126 ? Buffer.from([128 | op, n]) : n < 65536 ? Buffer.alloc(4) : Buffer.alloc(10);
    if (n >= 126) { head[0] = 128 | op; if (n < 65536) { head[1] = 126; head.writeUInt16BE(n, 2); } else { head[1] = 127; head.writeBigUInt64BE(BigInt(n), 2); } }
    this.s.write(head); this.s.write(data);
  }
  text(v: unknown) { this.send(1, Buffer.from(JSON.stringify(v))); }
  picture(b: Buffer) { this.send(2, b); }
}

/* ---------------------------------------------------------------- the pad */

export class PhonePad {
  private phone: Sock | null = null;
  private builder: ServerResponse | null = null;
  private state: Raw | null = null;
  private notes: Note[];
  private readonly file: string;
  constructor(stateDir: string) { this.file = join(stateDir, "phone-notes.json"); this.notes = this.load(); }
  private load(): Note[] { try { const v = JSON.parse(readFileSync(this.file, "utf8")) as unknown; return Array.isArray(v) ? v.flatMap((n) => noteFrom(n) ?? []).slice(-MAX_NOTES) : []; } catch { return []; } }
  private keep() { mkdirSync(dirname(this.file), { recursive: true }); writeFileSync(`${this.file}.tmp`, JSON.stringify(this.notes), { mode: 0o600 }); renameSync(`${this.file}.tmp`, this.file); }

  get hasPhone() { return !!this.phone; }
  get hasSandbox() { return !!this.builder; }
  private tell(v: unknown) { this.builder?.write(`${JSON.stringify(v)}\n`); }

  /** Called by the door once everything in `phone.ts` has been checked. */
  join(req: IncomingMessage, socket: Duplex): boolean {
    const key = req.headers["sec-websocket-key"];
    if (typeof key !== "string" || req.headers.upgrade?.toLowerCase() !== "websocket" || req.headers["sec-websocket-version"] !== "13") return false;
    (socket as unknown as { setNoDelay?: (on: boolean) => void }).setNoDelay?.(true);
    socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${createHash("sha1").update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest("base64")}\r\n\r\n`);
    const old = this.phone;
    const sock: Sock = new Sock(socket, {
      text: (t) => this.hear(sock, t),
      close: () => { if (this.phone === sock) { this.phone = null; this.tell({ phone: false }); } },
    });
    this.phone = sock;
    old?.text({ lost: true }); old?.end();
    this.tell({ phone: true });
    sock.text(this.builder ? { sandbox: true, ...(this.state ? { state: this.state } : {}) } : { sandbox: false });
    return true;
  }
  private hear(from: Sock, text: string) {
    if (from !== this.phone) return;
    const m = fromPhone(text);
    if (!m) return;
    if (Array.isArray(m.notes)) {
      const add = (m.notes as Note[]).filter((n) => !this.notes.some((o) => o.id === n.id));
      /* never dropped in silence: what does not fit stays on the phone */
      const room = add.slice(0, Math.max(0, MAX_NOTES - this.notes.length));
      this.notes.push(...room);
      try { this.keep(); } catch { this.notes = this.notes.filter((n) => !room.includes(n)); from.text({ kept: [] }); return; }
      from.text({ kept: (m.notes as Note[]).filter((n) => this.notes.some((o) => o.id === n.id)).map((n) => n.id) });
      if (room.length) this.tell({ notes: room });
      return;
    }
    this.tell(m);
  }
  /** The switch went off, or the link closed. */
  close() { const p = this.phone; this.phone = null; p?.end(); this.builder?.end(); this.builder = null; this.state = null; }

  /** The Builder's side (its origin checked by the Helper). True: answered here. */
  async builderRoute(path: string, method: string, req: IncomingMessage, res: ServerResponse, cors: Record<string, string>): Promise<boolean> {
    const said = (status: number, v: unknown) => { res.writeHead(status, { ...cors, "content-type": "application/json", "cache-control": "no-store" }); res.end(JSON.stringify(v)); return true; };
    if (path === "/phone/pad/moves" && method === "GET") {
      res.writeHead(200, { ...cors, "content-type": "application/x-ndjson", "cache-control": "no-store", "x-content-type-options": "nosniff" });
      res.socket?.setNoDelay(true);
      const old = this.builder;
      this.builder = res; this.state = null;
      old?.end(`${JSON.stringify({ lost: true })}\n`);
      res.on("close", () => { if (this.builder === res) { this.builder = null; this.state = null; this.phone?.text({ sandbox: false }); } });
      this.tell({ phone: !!this.phone, notes: this.notes });
      this.phone?.text({ sandbox: true });
      return true;
    }
    if (method !== "POST") return false;
    if (path === "/phone/pad/frame") {
      const b = await bytes(req, MAX_FRAME);
      if (!b || b.length < 12 || b.readUInt16BE(8) !== 0xffd8) return said(400, { ok: false, error: "not a picture" });
      this.phone?.picture(b);
      return said(200, { ok: !!this.phone });
    }
    if (path === "/phone/pad/state" || path === "/phone/pad/took") {
      const b = await bytes(req, MAX_STATE);
      let v: Raw | null = null;
      try { v = b ? (JSON.parse(b.toString("utf8")) as Raw) : null; } catch { /* not JSON */ }
      if (!v || typeof v !== "object") return said(400, { ok: false, error: "not JSON" });
      if (path.endsWith("took")) { const ids = Array.isArray(v.ids) ? v.ids : []; this.notes = this.notes.filter((n) => !ids.includes(n.id)); this.keep(); return said(200, { ok: true }); }
      this.state = v;
      this.phone?.text({ state: v });
      return said(200, { ok: !!this.phone });
    }
    return false;
  }
}

function bytes(req: IncomingMessage, max: number): Promise<Buffer | null> {
  return new Promise((done) => {
    let n = 0; const parts: Buffer[] = [];
    req.on("data", (c: Buffer) => { n += c.length; if (n > max) { done(null); req.resume(); } else parts.push(c); });
    req.on("end", () => done(n > max ? null : Buffer.concat(parts)));
    req.on("error", () => done(null));
  });
}
