/**
 * 🛰️ MP_SYNC_HARNESS: a pure, deterministic two-player multiplayer loopback.
 *
 * One virtual authoritative server and two clients (`host`, `peer`) talk over a fake network that can add latency,
 * jitter, packet loss and out-of-order delivery. Six mod channels ride on it, one per feature:
 *
 *   ring_loadout   Lantern ring corps / power / sliders (each player may only edit their own)
 *   moon_monolith  altitude phase, containment bubble, co-op monolith charge shares
 *   doom_boss      HP, phase, twin-beam targets, anchor / capacitor flags, chunk seed
 *   block_chips    chunk-batched block damage, broken at 10% so neither player shoots phantom cover
 *   village_alert  shared MIB radio last-known-position markers + flank squad orders
 *   mob_wounds     zone wounds, momentum fall vector, skeleton bone piles (skeletons never bleed)
 *
 * Every channel is sent as numbered deltas. A client applies delta N only on top of N-1, throws away anything older
 * (stale), parks anything newer (out of order) and, if a hole doesn't fill in time or a checksum disagrees, asks the
 * server for a full snapshot (resync). Heartbeats carry each channel's latest number + checksum so a lost final
 * delta is still noticed. `MP_REPLICATION_SPEC` maps every channel to Fabric 26.3 (`mc-allin:*`) packets and Unreal
 * `UPROPERTY(Replicated)` fields.
 *
 * No DOM, no timers: tests drive it with `step(ms)`; the Builder panel drives the same class.
 */
import { COVER_BREAK_AT, COVER_CHIP, PHASE_2_AT, PHASE_3_AT } from "./doomBossCoop";

/* ───────── types ───────── */

export type ChannelId = "ring_loadout" | "moon_monolith" | "doom_boss" | "block_chips" | "village_alert" | "mob_wounds";
export const CHANNELS: readonly ChannelId[] = ["ring_loadout", "moon_monolith", "doom_boss", "block_chips", "village_alert", "mob_wounds"];
export type ClientId = "host" | "peer";
export const CLIENTS: readonly ClientId[] = ["host", "peer"];
export type Val = number | boolean | string;
export type ChannelState = Record<string, Val>;

export const CHANNEL_HZ: Record<ChannelId, number> = {
  ring_loadout: 4, moon_monolith: 10, doom_boss: 20, block_chips: 10, village_alert: 5, mob_wounds: 20,
};
export const CHANNEL_LABEL: Record<ChannelId, string> = {
  ring_loadout: "Ring loadout", moon_monolith: "Moon & monolith", doom_boss: "Doom boss",
  block_chips: "Block chips", village_alert: "Village alert", mob_wounds: "Mob wounds",
};

export const RING_CORPS = ["green", "yellow", "red", "blue", "violet", "orange", "indigo", "black", "white"] as const;
export type RingKey = "corps" | "power" | "width" | "length" | "glow";
export type WoundZone = "head" | "torso" | "arms" | "legs";
export type MobKind = "skeleton" | "zombie" | "villager";

export type MpInput =
  | { ch: "ring_loadout"; key: RingKey; value: number | string }
  | { ch: "moon_monolith"; op: "charge"; amount: number }
  | { ch: "doom_boss"; op: "hit"; dmg: number }
  | { ch: "doom_boss"; op: "anchor"; id: "a" | "b" }
  | { ch: "doom_boss"; op: "capacitor"; side: "left" | "right" }
  | { ch: "block_chips"; x: number; y: number; z: number }
  | { ch: "village_alert"; x: number; z: number }
  | { ch: "mob_wounds"; mob: string; kind: MobKind; zone: WoundZone; dmg: number; vx: number; vz: number };

type Stamped = MpInput & { n: number };
const INPUT_RESEND_MS = 200; // resend an unacknowledged input after this long

type DeltaPkt = { t: "d"; ch: ChannelId; seq: number; set: Record<string, unknown>; del?: string[]; sum: number };
type SnapPkt = { t: "s"; ch: ChannelId; seq: number; state: ChannelState; sum: number };
type BeatPkt = { t: "h"; seqs: number[]; sums: number[]; ack: number };
type AckPkt = { t: "a"; n: number };
type ReqPkt = { t: "r"; from: ClientId; ch: ChannelId; have: number };
type InPkt = { t: "i"; from: ClientId; inputs: Stamped[] };
export type Packet = DeltaPkt | SnapPkt | BeatPkt | AckPkt | ReqPkt | InPkt;
type Dest = ClientId | "server";

export interface NetOptions { latencyMs: number; jitterMs: number; lossPct: number; reorderPct: number }
export interface HarnessOptions extends Partial<NetOptions> {
  seed?: number;
  /** how long a hole in the sequence may stay open before the client asks for a snapshot */
  gapWaitMs?: number;
  resyncRetryMs?: number;
  heartbeatMs?: number;
}

export interface ChannelStats {
  deltasSent: number; snapshotsSent: number; bytes: number;
  staleRejected: number; gapsDetected: number; resyncRequests: number; snapshotsApplied: number;
  checksumMismatches: number; outOfOrderBuffered: number;
}
export interface NetStats { sent: number; dropped: number; delivered: number; reordered: number; bytes: number; controlBytes: number }

/* ───────── small helpers ───────── */

const SUB_MS = 10; // simulation sub-step
const SERVER_TICK_MS = 50; // 20 ticks a second, the Minecraft server rate
const HEADER_BYTES = 8; // UDP-ish per-packet header
const round = (v: number, d = 2) => { const m = 10 ** d; return Math.round(v * m) / m; };
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const enc = typeof TextEncoder !== "undefined" ? new TextEncoder() : null;
const byteLen = (s: string) => (enc ? enc.encode(s).length : s.length);

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** FNV-1a over the sorted fields: the drift checksum both sides compute. */
export function checksum(state: ChannelState): number {
  let h = 0x811c9dc5;
  for (const k of Object.keys(state).sort()) {
    const v = state[k];
    const s = `${k}=${typeof v === "number" ? "n" : typeof v === "boolean" ? "b" : "s"}${String(v)};`;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  }
  return h >>> 0;
}

/* block chips: keys are "cx,cz|x,y,z"; absent = untouched (100), 0 = broken */
export const chunkOf = (x: number, z: number) => `${Math.floor(x / 16)},${Math.floor(z / 16)}`;
export const blockKey = (x: number, y: number, z: number) => `${chunkOf(x, z)}|${x},${y},${z}`;
export function integrityAt(state: ChannelState, x: number, y: number, z: number): number {
  const v = state[blockKey(x, y, z)];
  return typeof v === "number" ? v : 100;
}
/** Is the block still real cover? Broken (at or under the 10% line) blocks are gone for both players. */
export const isSolid = (state: ChannelState, x: number, y: number, z: number) => integrityAt(state, x, y, z) > COVER_BREAK_AT;

function initialState(ch: ChannelId): ChannelState {
  switch (ch) {
    case "ring_loadout": {
      const s: ChannelState = {};
      for (const who of CLIENTS) {
        s[`${who}.corps`] = who === "host" ? "green" : "yellow";
        s[`${who}.power`] = 100; s[`${who}.width`] = 0.5; s[`${who}.length`] = 0.5; s[`${who}.glow`] = 0.8;
      }
      return s;
    }
    case "moon_monolith":
      return { phase: "ground", altitude: 0, gravity: 0.22, bubble: false, "charge.host": 0, "charge.peer": 0, monolith: 0, monolithState: "dormant" };
    case "doom_boss":
      return { hp: 1000, maxHp: 1000, phase: 1, telegraph: false, "beam.left": "host", "beam.right": "peer", "anchor.a": "none", "anchor.b": "none", "cap.left": "none", "cap.right": "none", chunkSeed: 0, stagger: false };
    case "block_chips":
      return {};
    case "village_alert":
      return { alert: 0, target: "", "squad.alpha": "patrol", "squad.bravo": "patrol", "squad.charlie": "patrol", lkpNext: 1 };
    case "mob_wounds": {
      const s: ChannelState = {};
      for (const [mob, kind] of [["skeleton_1", "skeleton"], ["zombie_1", "zombie"]] as const) addMob(s, mob, kind);
      return s;
    }
  }
}
function addMob(s: ChannelState, mob: string, kind: MobKind) {
  s[`${mob}.kind`] = kind;
  for (const z of ["head", "torso", "arms", "legs"] as const) s[`${mob}.${z}`] = 0;
  s[`${mob}.fall.x`] = 0; s[`${mob}.fall.z`] = 0; s[`${mob}.down`] = false; s[`${mob}.bones`] = false; s[`${mob}.blood`] = false;
}

/** Field-level diff: what `next` changed relative to `prev`. */
function diff(prev: ChannelState, next: ChannelState): { set: ChannelState; del: string[] } | null {
  const set: ChannelState = {}; const del: string[] = [];
  for (const k in next) if (prev[k] !== next[k]) set[k] = next[k]!;
  for (const k in prev) if (!(k in next)) del.push(k);
  return Object.keys(set).length || del.length ? { set, del } : null;
}
/** block_chips batches its fields per chunk on the wire: { "0,0": { "3,64,5": 70 } }. */
function encodeSet(ch: ChannelId, set: ChannelState): Record<string, unknown> {
  if (ch !== "block_chips") return set;
  const out: Record<string, Record<string, Val>> = {};
  for (const k in set) { const [c = "", b = ""] = k.split("|"); (out[c] ??= {})[b] = set[k]!; }
  return out;
}
function decodeSet(ch: ChannelId, set: Record<string, unknown>): ChannelState {
  if (ch !== "block_chips") return set as ChannelState;
  const out: ChannelState = {};
  for (const c in set) { const g = set[c] as Record<string, Val>; for (const b in g) out[`${c}|${b}`] = g[b]!; }
  return out;
}

/* ───────── network ───────── */

interface InFlight { at: number; id: number; to: Dest; data: string; bytes: number; ch: ChannelId | null }

class Network {
  q: InFlight[] = [];
  stats: NetStats = { sent: 0, dropped: 0, delivered: 0, reordered: 0, bytes: 0, controlBytes: 0 };
  private nextId = 0;
  private lastIdTo: Record<Dest, number> = { host: -1, peer: -1, server: -1 };
  blackoutUntil: Record<Dest, number> = { host: 0, peer: 0, server: 0 };
  constructor(public opt: NetOptions, private rnd: () => number) {}

  send(now: number, to: Dest, pkt: Packet, ch: ChannelId | null): number {
    const data = JSON.stringify(pkt);
    const bytes = byteLen(data) + HEADER_BYTES;
    this.stats.sent++; this.stats.bytes += bytes;
    if (!ch) this.stats.controlBytes += bytes;
    const id = this.nextId++;
    // always draw the same number of random values so loss settings don't shift the rest of the run
    const rLoss = this.rnd(), rJit = this.rnd(), rReo = this.rnd();
    if (now < this.blackoutUntil[to] || rLoss * 100 < this.opt.lossPct) { this.stats.dropped++; return bytes; }
    let delay = this.opt.latencyMs + rJit * this.opt.jitterMs;
    if (rReo * 100 < this.opt.reorderPct) delay += this.opt.jitterMs + 30; // held back: overtaken by later packets
    this.q.push({ at: now + delay, id, to, data, bytes, ch });
    return bytes;
  }
  deliver(now: number, fn: (to: Dest, pkt: Packet) => void) {
    if (!this.q.length) return;
    const due = this.q.filter((p) => p.at <= now).sort((a, b) => a.at - b.at || a.id - b.id);
    if (!due.length) return;
    this.q = this.q.filter((p) => p.at > now);
    for (const p of due) {
      if (p.id < this.lastIdTo[p.to]) this.stats.reordered++;
      else this.lastIdTo[p.to] = p.id;
      this.stats.delivered++;
      fn(p.to, JSON.parse(p.data) as Packet);
    }
  }
}

/* ───────── client ───────── */

interface ChanView { state: ChannelState; seq: number; buf: Map<number, DeltaPkt>; gapSince: number | null; want: boolean; lastReq: number }

export class MpClient {
  ch = {} as Record<ChannelId, ChanView>;
  pending: Stamped[] = [];
  private sentAt = new Map<number, number>();
  private nextN = 1;
  acked = 0;
  constructor(public id: ClientId, private h: MpSyncHarness) {
    for (const c of CHANNELS) this.ch[c] = { state: initialState(c), seq: 0, buf: new Map(), gapSince: null, want: false, lastReq: -1e9 };
  }
  queue(inp: MpInput) { this.pending.push({ ...inp, n: this.nextN++ } as Stamped); }
  state(c: ChannelId): ChannelState { return this.ch[c].state; }

  /** Feed one packet (the network calls this; tests may call it directly with a crafted packet). */
  receive(pkt: Packet) {
    const now = this.h.now;
    if (pkt.t === "a") { this.ack(pkt.n); return; }
    if (pkt.t === "h") {
      this.ack(pkt.ack);
      CHANNELS.forEach((c, i) => {
        const v = this.ch[c], seq = pkt.seqs[i] ?? 0, sum = pkt.sums[i] ?? 0;
        if (seq > v.seq) { if (v.gapSince === null) v.gapSince = now; }
        else if (seq === v.seq && sum !== checksum(v.state)) { this.h.stats[c].checksumMismatches++; this.wantResync(c); }
      });
      return;
    }
    if (pkt.t === "d") {
      const v = this.ch[pkt.ch], st = this.h.stats[pkt.ch];
      if (pkt.seq <= v.seq || v.buf.has(pkt.seq)) { st.staleRejected++; return; }
      if (pkt.seq === v.seq + 1 && !v.want) { this.apply(pkt); this.drain(pkt.ch); return; }
      v.buf.set(pkt.seq, pkt); st.outOfOrderBuffered++;
      if (v.gapSince === null) { v.gapSince = now; st.gapsDetected++; }
      if (v.buf.size > 16) this.wantResync(pkt.ch);
      return;
    }
    if (pkt.t === "s") {
      const v = this.ch[pkt.ch], st = this.h.stats[pkt.ch];
      if (pkt.seq < v.seq || (pkt.seq === v.seq && !v.want)) { st.staleRejected++; return; }
      v.state = { ...pkt.state }; v.seq = pkt.seq; v.want = false; v.gapSince = null;
      for (const k of [...v.buf.keys()]) if (k <= v.seq) v.buf.delete(k);
      st.snapshotsApplied++;
      if (checksum(v.state) !== pkt.sum) { st.checksumMismatches++; this.wantResync(pkt.ch); return; }
      this.drain(pkt.ch);
    }
  }
  private ack(n: number) {
    if (n <= this.acked) return;
    this.acked = n; this.pending = this.pending.filter((p) => p.n > n);
    for (const k of [...this.sentAt.keys()]) if (k <= n) this.sentAt.delete(k);
  }
  private apply(d: DeltaPkt) {
    const v = this.ch[d.ch];
    const next = { ...v.state, ...decodeSet(d.ch, d.set) };
    for (const k of d.del ?? []) delete next[k];
    v.state = next; v.seq = d.seq;
    if (checksum(next) !== d.sum) { this.h.stats[d.ch].checksumMismatches++; this.wantResync(d.ch); }
  }
  private drain(c: ChannelId) {
    const v = this.ch[c];
    while (!v.want && v.buf.has(v.seq + 1)) { const d = v.buf.get(v.seq + 1)!; v.buf.delete(d.seq); this.apply(d); }
    if (!v.want && v.buf.size === 0) v.gapSince = null;
  }
  private wantResync(c: ChannelId) { this.ch[c].want = true; }
  tick() {
    const now = this.h.now;
    for (const c of CHANNELS) {
      const v = this.ch[c];
      if (!v.want && v.gapSince !== null && now - v.gapSince >= this.h.gapWaitMs) v.want = true;
      if (v.want && now - v.lastReq >= this.h.resyncRetryMs) {
        v.lastReq = now; this.h.stats[c].resyncRequests++;
        this.h.net.send(now, "server", { t: "r", from: this.id, ch: c, have: v.seq }, null);
      }
    }
  }
  sendInputs() {
    if (!this.pending.length) return;
    const now = this.h.now;
    // new inputs go straight out; old unacknowledged ones are resent (in order, from the oldest) after INPUT_RESEND_MS
    const due = this.pending.slice(0, 32);
    const stale = due.some((p) => { const at = this.sentAt.get(p.n); return at !== undefined && now - at >= INPUT_RESEND_MS; });
    const fresh = due.filter((p) => !this.sentAt.has(p.n));
    const out = stale ? due : fresh;
    if (!out.length) return;
    for (const p of out) this.sentAt.set(p.n, now);
    this.h.net.send(now, "server", { t: "i", from: this.id, inputs: out }, null);
  }
}

/* ───────── harness (server + network + two clients) ───────── */

export class MpSyncHarness {
  now = 0; // ms
  net: Network;
  clients: Record<ClientId, MpClient>;
  server = {} as Record<ChannelId, ChannelState>;
  pub = {} as Record<ChannelId, { seq: number; state: ChannelState; sum: number }>;
  lastIn: Record<ClientId, number> = { host: 0, peer: 0 };
  stats = {} as Record<ChannelId, ChannelStats>;
  /** inputs the server refused (chipping a broken block, editing someone else's ring, ...) */
  rejected = { phantomChips: 0, notOwner: 0, invalid: 0 };
  paused = false;
  peakDrift = 0;
  gapWaitMs: number; resyncRetryMs: number; heartbeatMs: number;
  readonly seed: number;
  private simT = 0; // seconds of world time
  private hits = 0;

  constructor(o: HarnessOptions = {}) {
    this.seed = o.seed ?? 1;
    this.gapWaitMs = o.gapWaitMs ?? 120; this.resyncRetryMs = o.resyncRetryMs ?? 150; this.heartbeatMs = o.heartbeatMs ?? 250;
    this.net = new Network({ latencyMs: o.latencyMs ?? 60, jitterMs: o.jitterMs ?? 20, lossPct: o.lossPct ?? 0, reorderPct: o.reorderPct ?? 0 }, mulberry32(this.seed ^ 0x9e3779b9));
    for (const c of CHANNELS) {
      this.server[c] = initialState(c);
      this.pub[c] = { seq: 0, state: initialState(c), sum: checksum(initialState(c)) };
      this.stats[c] = { deltasSent: 0, snapshotsSent: 0, bytes: 0, staleRejected: 0, gapsDetected: 0, resyncRequests: 0, snapshotsApplied: 0, checksumMismatches: 0, outOfOrderBuffered: 0 };
    }
    this.clients = { host: new MpClient("host", this), peer: new MpClient("peer", this) };
  }

  setNet(o: Partial<NetOptions>) { Object.assign(this.net.opt, o); }
  /** Drop every packet heading to `to` for the next `ms`: forces a sequence gap. */
  blackout(to: ClientId | "server", ms: number) { this.net.blackoutUntil[to] = this.now + ms; }
  input(who: ClientId, inp: MpInput) { this.clients[who].queue(inp); }
  client(id: ClientId) { return this.clients[id]; }
  serverState(c: ChannelId) { return this.pub[c].state; }

  /** Corrupt one client's copy without a sequence change: the heartbeat checksum must catch it. */
  forceDesync(who: ClientId, c: ChannelId) {
    const v = this.clients[who].ch[c];
    const keys = Object.keys(v.state);
    const k = keys.find((x) => typeof v.state[x] === "number") ?? "__desync";
    v.state = { ...v.state, [k]: (typeof v.state[k] === "number" ? (v.state[k] as number) : 0) + 13 };
    return k;
  }

  step(ms: number) { const end = this.now + ms; while (this.now < end) this.sub(); }

  private sub() {
    this.now += SUB_MS;
    this.net.deliver(this.now, (to, pkt) => (to === "server" ? this.onServer(pkt) : this.clients[to].receive(pkt)));
    if (this.now % SERVER_TICK_MS === 0) {
      for (const id of CLIENTS) this.clients[id].sendInputs();
      if (!this.paused) this.worldTick(SERVER_TICK_MS / 1000);
    }
    for (const c of CHANNELS) if (this.now % Math.round(1000 / CHANNEL_HZ[c]) === 0) this.publish(c);
    if (this.now % this.heartbeatMs === 0) this.heartbeat();
    for (const id of CLIENTS) this.clients[id].tick();
    this.peakDrift = Math.max(this.peakDrift, this.drift());
  }

  private publish(c: ChannelId) {
    const p = this.pub[c];
    const d = diff(p.state, this.server[c]);
    if (!d) return;
    p.seq++; p.state = { ...this.server[c] }; p.sum = checksum(p.state);
    const pkt: DeltaPkt = { t: "d", ch: c, seq: p.seq, set: encodeSet(c, d.set), sum: p.sum };
    if (d.del.length) pkt.del = d.del;
    this.stats[c].deltasSent++;
    for (const id of CLIENTS) this.stats[c].bytes += this.net.send(this.now, id, pkt, c);
  }
  private heartbeat() {
    const seqs = CHANNELS.map((c) => this.pub[c].seq), sums = CHANNELS.map((c) => this.pub[c].sum);
    for (const id of CLIENTS) this.net.send(this.now, id, { t: "h", seqs, sums, ack: this.lastIn[id] }, null);
  }
  private onServer(pkt: Packet) {
    if (pkt.t === "r") {
      const p = this.pub[pkt.ch];
      this.stats[pkt.ch].snapshotsSent++;
      this.stats[pkt.ch].bytes += this.net.send(this.now, pkt.from, { t: "s", ch: pkt.ch, seq: p.seq, state: p.state, sum: p.sum }, pkt.ch);
      return;
    }
    if (pkt.t === "i") {
      let applied = false;
      for (const inp of pkt.inputs) {
        if (inp.n !== this.lastIn[pkt.from] + 1) continue; // already applied (resent) or out of order
        this.lastIn[pkt.from] = inp.n; applied = true;
        this.applyInput(pkt.from, inp);
      }
      if (applied) this.net.send(this.now, pkt.from, { t: "a", n: this.lastIn[pkt.from] }, null);
    }
  }

  /* ── server-side rules: the only place game state changes ── */
  private applyInput(who: ClientId, inp: MpInput) {
    const s = this.server[inp.ch];
    switch (inp.ch) {
      case "ring_loadout": {
        const k = `${who}.${inp.key}`; // owner rule: you can only touch your own ring
        if (!(k in s)) { this.rejected.notOwner++; return; }
        if (inp.key === "corps") {
          if (typeof inp.value !== "string" || !(RING_CORPS as readonly string[]).includes(inp.value)) { this.rejected.invalid++; return; }
          s[k] = inp.value;
        } else if (typeof inp.value === "number") s[k] = inp.key === "power" ? Math.round(clamp(inp.value, 0, 100)) : round(clamp(inp.value, 0, 1));
        else this.rejected.invalid++;
        return;
      }
      case "moon_monolith": {
        const add = clamp(inp.amount, 0, 25);
        s[`charge.${who}`] = round((s[`charge.${who}`] as number) + add, 1);
        const total = Math.min(100, (s["charge.host"] as number) + (s["charge.peer"] as number));
        s.monolith = round(total, 1);
        s.monolithState = total >= 100 ? "awakened" : total > 0 ? "charging" : "dormant";
        return;
      }
      case "doom_boss": return this.bossInput(s, inp);
      case "block_chips": {
        const k = blockKey(inp.x, inp.y, inp.z);
        const cur = typeof s[k] === "number" ? (s[k] as number) : 100;
        if (cur <= COVER_BREAK_AT) { this.rejected.phantomChips++; return; } // already gone: no phantom cover
        const next = cur - COVER_CHIP;
        s[k] = next <= COVER_BREAK_AT ? 0 : next;
        return;
      }
      case "village_alert": {
        const id = s.lkpNext as number;
        s[`lkp.${id}`] = `${Math.round(inp.x)},${Math.round(inp.z)},${who},${Math.round(this.simT * 20)}`;
        s.lkpNext = id + 1;
        this.villageOrders(s);
        return;
      }
      case "mob_wounds": {
        const m = inp.mob;
        if (!(`${m}.kind` in s)) addMob(s, m, inp.kind);
        const kind = s[`${m}.kind`];
        s[`${m}.${inp.zone}`] = Math.min(100, (s[`${m}.${inp.zone}`] as number) + Math.max(0, inp.dmg));
        s[`${m}.fall.x`] = round((s[`${m}.fall.x`] as number) + inp.vx);
        s[`${m}.fall.z`] = round((s[`${m}.fall.z`] as number) + inp.vz);
        if ((s[`${m}.legs`] as number) >= 40) s[`${m}.down`] = true;
        const total = (["head", "torso", "arms", "legs"] as const).reduce((a, z) => a + (s[`${m}.${z}`] as number), 0);
        if (kind === "skeleton") { s[`${m}.blood`] = false; if (total >= 60) s[`${m}.bones`] = true; }
        else s[`${m}.blood`] = total > 0;
        return;
      }
    }
  }
  private bossInput(s: ChannelState, inp: Extract<MpInput, { ch: "doom_boss" }>) {
    const max = s.maxHp as number;
    if (inp.op === "hit") {
      let dmg = Math.max(0, inp.dmg);
      if (s.phase === 2 && (s["anchor.a"] === "intact" || s["anchor.b"] === "intact")) dmg *= 0.25;
      if (s.stagger) dmg *= 2.5;
      let hp = Math.max(0, (s.hp as number) - dmg);
      // one huge hit can't skip a phase
      if (s.phase === 1 && hp < max * PHASE_2_AT) {
        hp = max * PHASE_2_AT; s.phase = 2; s["anchor.a"] = "intact"; s["anchor.b"] = "intact";
        s.chunkSeed = checksum({ seed: this.seed, hits: this.hits }) % 100000;
        s["beam.left"] = ""; s["beam.right"] = ""; s.telegraph = false;
      } else if (s.phase === 2 && hp < max * PHASE_3_AT) {
        hp = max * PHASE_3_AT; s.phase = 3; s["cap.left"] = "armed"; s["cap.right"] = "armed";
      }
      s.hp = round(hp, 1); this.hits++;
    } else if (inp.op === "anchor") {
      const k = `anchor.${inp.id}`;
      if (s[k] === "intact") s[k] = "broken"; else this.rejected.invalid++;
    } else {
      const k = `cap.${inp.side}`;
      if (s[k] === "armed") s[k] = "broken"; else { this.rejected.invalid++; return; }
      if (s["cap.left"] === "broken" && s["cap.right"] === "broken") s.stagger = true;
    }
  }
  private villageOrders(s: ChannelState) {
    const ids = Object.keys(s).filter((k) => k.startsWith("lkp.")).map((k) => Number(k.slice(4))).sort((a, b) => a - b);
    s.alert = Math.min(3, ids.length);
    const on = ids.length > 0;
    s.target = on ? `lkp.${ids[ids.length - 1]}` : "";
    s["squad.alpha"] = on ? "flank_left" : "patrol";
    s["squad.bravo"] = on ? "flank_right" : "patrol";
    s["squad.charlie"] = on ? "radio_suppress" : "patrol";
  }

  /** World drivers that run on the server only (time-based state the clients just watch). */
  private worldTick(dt: number) {
    this.simT += dt;
    const t = this.simT;
    // moon: 12 s ascent cycle, containment bubble above 256
    const m = this.server.moon_monolith, cyc = t % 12;
    const alt = cyc < 3 ? 0 : cyc < 6 ? ((cyc - 3) / 3) * 384 : cyc < 9 ? 384 : (1 - (cyc - 9) / 3) * 384;
    m.phase = cyc < 3 ? "ground" : cyc < 6 ? "ascent" : cyc < 9 ? "orbit" : "descent";
    m.altitude = round(alt, 1); m.bubble = alt > 256;
    // boss: phase-1 twin beams swap targets every 2 s, 0.6 s green crackle telegraph
    const b = this.server.doom_boss;
    if (b.phase === 1) {
      const w = Math.floor(t / 2);
      b.telegraph = t % 2 < 0.6;
      b["beam.left"] = w % 2 ? "peer" : "host"; b["beam.right"] = w % 2 ? "host" : "peer";
    }
    // village: LKP markers fade after 6 s
    const v = this.server.village_alert;
    let gone = false;
    for (const k of Object.keys(v)) {
      if (!k.startsWith("lkp.")) continue;
      const born = Number(String(v[k]).split(",")[3]);
      if (t * 20 - born >= 120) { delete v[k]; gone = true; }
    }
    if (gone) this.villageOrders(v);
    // wounds: momentum fall vector bleeds off
    const mw = this.server.mob_wounds;
    for (const k of Object.keys(mw)) {
      if (!k.includes(".fall.")) continue;
      const n = (mw[k] as number) * 0.8;
      mw[k] = Math.abs(n) < 0.05 ? 0 : round(n);
    }
  }

  /** How many (client, channel) pairs disagree with what the server has published. 0 = fully in sync. */
  drift(): number { return this.driftDetail().length; }
  driftDetail(): { client: ClientId; ch: ChannelId; seqBehind: number; sumOk: boolean }[] {
    const out: { client: ClientId; ch: ChannelId; seqBehind: number; sumOk: boolean }[] = [];
    for (const id of CLIENTS) for (const c of CHANNELS) {
      const v = this.clients[id].ch[c], p = this.pub[c];
      const sumOk = checksum(v.state) === p.sum;
      if (v.seq !== p.seq || !sumOk) out.push({ client: id, ch: c, seqBehind: p.seq - v.seq, sumOk });
    }
    return out;
  }
  /** Everything published, every input acknowledged, every client matching. */
  settled(): boolean {
    if (this.drift() !== 0) return false;
    for (const id of CLIENTS) if (this.clients[id].pending.length) return false;
    for (const c of CHANNELS) if (diff(this.pub[c].state, this.server[c])) return false;
    return true;
  }
  /** Run until settled (or `maxMs`); returns ms taken, or -1 if it never settled. */
  settle(maxMs = 6000): number {
    const start = this.now;
    while (this.now - start < maxMs) { if (this.settled()) return this.now - start; this.step(SUB_MS); }
    return this.settled() ? this.now - start : -1;
  }
  elapsedSec() { return Math.max(this.now, 1) / 1000; }
}

/* ───────── scripted 2-player session ───────── */

/** The same inputs every run: both players use all six channels. Tick = 50 ms. */
export function scriptInputs(i: number): [ClientId, MpInput][] {
  const out: [ClientId, MpInput][] = [];
  if (i % 20 === 0) {
    out.push(["host", { ch: "ring_loadout", key: "power", value: 100 - (i % 60) }]);
    out.push(["peer", { ch: "ring_loadout", key: "width", value: ((i / 20) % 5) / 5 }]);
  }
  if (i === 40) out.push(["peer", { ch: "ring_loadout", key: "corps", value: "violet" }]);
  if (i === 41) out.push(["peer", { ch: "ring_loadout", key: "corps", value: "not-a-corps" }]);
  if (i % 5 === 0) out.push(["host", { ch: "moon_monolith", op: "charge", amount: 4 }]);
  if (i % 7 === 0) out.push(["peer", { ch: "moon_monolith", op: "charge", amount: 5 }]);
  if (i % 3 === 0) out.push([i % 6 ? "peer" : "host", { ch: "doom_boss", op: "hit", dmg: 25 }]);
  if (i === 70) out.push(["host", { ch: "doom_boss", op: "anchor", id: "a" }]);
  if (i === 72) out.push(["peer", { ch: "doom_boss", op: "anchor", id: "b" }]);
  if (i === 130) { out.push(["host", { ch: "doom_boss", op: "capacitor", side: "left" }]); out.push(["peer", { ch: "doom_boss", op: "capacitor", side: "right" }]); }
  // block chips: host breaks (3,64,5) in three chips; peer chips (20,64,5) in the next chunk twice; both chip (4,64,5)
  if (i === 10 || i === 20 || i === 30) out.push(["host", { ch: "block_chips", x: 3, y: 64, z: 5 }]);
  if (i === 15 || i === 25) out.push(["peer", { ch: "block_chips", x: 20, y: 64, z: 5 }]);
  if (i === 12) out.push(["host", { ch: "block_chips", x: 4, y: 64, z: 5 }]);
  if (i === 13) out.push(["peer", { ch: "block_chips", x: 4, y: 64, z: 5 }]);
  if (i === 40) for (let k = 0; k < 12; k++) out.push(["host", { ch: "block_chips", x: k, y: 65, z: 2 }]); // one chunk-batched delta
  if (i === 50) out.push(["peer", { ch: "block_chips", x: 3, y: 64, z: 5 }]); // shooting already-broken cover
  if (i % 30 === 0) out.push([i % 60 ? "peer" : "host", { ch: "village_alert", x: 10 + i / 10, z: -4 }]);
  if (i % 10 === 0) {
    const sk = i % 20 === 0;
    out.push([sk ? "host" : "peer", { ch: "mob_wounds", mob: sk ? "skeleton_1" : "zombie_1", kind: sk ? "skeleton" : "zombie", zone: (["head", "torso", "arms", "legs"] as const)[(i / 10) % 4] ?? "torso", dmg: 12, vx: 1.5, vz: -0.5 }]);
  }
  return out;
}
/** Block-chip results the script must leave on the server and both clients. */
export const SCRIPT_CHIP_EXPECT: { x: number; y: number; z: number; integrity: number }[] = [
  { x: 3, y: 64, z: 5, integrity: 0 },
  { x: 20, y: 64, z: 5, integrity: 40 },
  { x: 4, y: 64, z: 5, integrity: 40 },
  ...Array.from({ length: 12 }, (_, k) => ({ x: k, y: 65, z: 2, integrity: 70 })),
];

export interface StressReport {
  net: NetOptions;
  seconds: number;
  settleMs: number; settled: boolean; driftAfterSettle: number; peakDrift: number;
  totalBytesPerSec: number; controlBytesPerSec: number;
  channels: (ChannelStats & { ch: ChannelId; hz: number; seq: number; bytesPerSec: number; drift: number })[];
  netStats: NetStats;
  rejected: MpSyncHarness["rejected"];
}

export function report(h: MpSyncHarness, seconds: number, settleMs: number): StressReport {
  const el = h.elapsedSec();
  const detail = h.driftDetail();
  return {
    net: { ...h.net.opt }, seconds, settleMs, settled: settleMs >= 0, driftAfterSettle: detail.length, peakDrift: h.peakDrift,
    totalBytesPerSec: Math.round(h.net.stats.bytes / el), controlBytesPerSec: Math.round(h.net.stats.controlBytes / el),
    channels: CHANNELS.map((c) => ({ ch: c, hz: CHANNEL_HZ[c], seq: h.pub[c].seq, ...h.stats[c], bytesPerSec: Math.round(h.stats[c].bytes / el), drift: detail.filter((d) => d.ch === c).length })),
    netStats: { ...h.net.stats }, rejected: { ...h.rejected },
  };
}

/** Play the scripted 2-player session for `seconds`, freeze the world, and let the network settle. */
export function runStressTest(o: HarnessOptions & { seconds?: number; settleMaxMs?: number } = {}): { h: MpSyncHarness; report: StressReport } {
  const seconds = o.seconds ?? 8;
  const h = new MpSyncHarness(o);
  const ticks = Math.round((seconds * 1000) / SERVER_TICK_MS);
  for (let i = 0; i < ticks; i++) {
    for (const [who, inp] of scriptInputs(i)) h.input(who, inp);
    h.step(SERVER_TICK_MS);
  }
  h.paused = true;
  const settleMs = h.settle(o.settleMaxMs ?? 8000);
  return { h, report: report(h, seconds, settleMs) };
}

/** Corrupt one client's copy of a channel and time how long heartbeat checksums take to notice and repair it. */
export function runDesyncDemo(o: HarnessOptions & { who?: ClientId; ch?: ChannelId } = {}) {
  const h = new MpSyncHarness({ latencyMs: 60, jitterMs: 20, ...o });
  for (let i = 0; i < 40; i++) { for (const [w, inp] of scriptInputs(i)) h.input(w, inp); h.step(SERVER_TICK_MS); }
  h.paused = true;
  h.settle(4000);
  const who = o.who ?? "peer", ch = o.ch ?? "doom_boss";
  const before = h.stats[ch].checksumMismatches;
  const field = h.forceDesync(who, ch);
  const driftAtCorrupt = h.drift();
  const t0 = h.now;
  let detectedMs = -1;
  while (h.now - t0 < 4000) {
    h.step(SUB_MS);
    if (detectedMs < 0 && h.stats[ch].checksumMismatches > before) detectedMs = h.now - t0;
    if (detectedMs >= 0 && h.settled()) break;
  }
  return { who, ch, field, driftAtCorrupt, detectedMs, recoveredMs: h.settled() ? h.now - t0 : -1, driftAfter: h.drift(), h };
}

/* ───────── Fabric 26.3 + Unreal replication export ───────── */

type FType = "u8" | "u16" | "i32" | "f32" | "bool" | "enum" | "string";
const UE: Record<FType, string> = { u8: "uint8", u16: "uint16", i32: "int32", f32: "float", bool: "bool", enum: "uint8", string: "FString" };
const FAB: Record<FType, string> = { u8: "ByteBufCodecs.BYTE", u16: "ByteBufCodecs.SHORT", i32: "ByteBufCodecs.VAR_INT", f32: "ByteBufCodecs.FLOAT", bool: "ByteBufCodecs.BOOL", enum: "ByteBufCodecs.idMapper", string: "ByteBufCodecs.STRING_UTF8" };
const pascal = (s: string) => s.replace(/\{[^}]+\}\.?/g, "").split(/[._]/).filter(Boolean).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join("");

export interface ReplicatedField { name: string; type: FType; authority: "server" | "owner-input"; ue: string; fabric: string; note?: string }
export interface ChannelSpec {
  channel: ChannelId; label: string; hz: number; authority: string;
  reliability: "unreliable-delta + heartbeat checksum + snapshot resync";
  keyed?: string;
  fabric: { s2cDelta: string; s2cSnapshot: string; c2sInput: string; c2sResync: string };
  unreal: { struct: string; property: string; netUpdateFrequency: number; condition: string; serverRpc: string };
  fields: ReplicatedField[];
}

function f(name: string, type: FType, authority: ReplicatedField["authority"] = "server", note?: string): ReplicatedField {
  const fld = pascal(name) || "Value";
  return { name, type, authority, ue: `UPROPERTY(Replicated) ${UE[type]} ${type === "bool" ? "b" : ""}${fld};`, fabric: FAB[type], ...(note ? { note } : {}) };
}
function chSpec(channel: ChannelId, struct: string, authority: string, fields: ReplicatedField[], keyed?: string): ChannelSpec {
  const prop = pascal(channel);
  return {
    channel, label: CHANNEL_LABEL[channel], hz: CHANNEL_HZ[channel], authority,
    reliability: "unreliable-delta + heartbeat checksum + snapshot resync",
    ...(keyed ? { keyed } : {}),
    fabric: { s2cDelta: `mc-allin:${channel}_delta`, s2cSnapshot: `mc-allin:${channel}_snapshot`, c2sInput: `mc-allin:${channel}_input`, c2sResync: "mc-allin:mp_resync_request" },
    unreal: {
      struct, property: `UPROPERTY(ReplicatedUsing=OnRep_${prop}) ${keyed ? `F${prop}Array` : struct} ${prop};`,
      netUpdateFrequency: CHANNEL_HZ[channel], condition: "COND_None", serverRpc: `UFUNCTION(Server, Reliable) void Server_${prop}Input(const FMp${prop}Input& In);`,
    },
    fields,
  };
}

export const MP_REPLICATION_SPEC = {
  version: 1,
  transport: {
    serverTickHz: 1000 / SERVER_TICK_MS, heartbeatMs: 250, gapWaitMs: 120, resyncRetryMs: 150,
    sequence: "per-channel u32; client applies N only on N-1, drops <= current (stale), buffers > N+1 (out of order)",
    checksum: "FNV-1a 32 over sorted key=value pairs, sent with every delta, snapshot and heartbeat",
    fabric: "Fabric 26.3 CustomPacketPayload + StreamCodec, PayloadTypeRegistry.playS2C / playC2S, namespace mc-allin",
    unreal: "AMpSyncState actor (bAlwaysRelevant), FFastArraySerializer for keyed maps, Server RPCs for inputs",
  },
  channels: [
    chSpec("ring_loadout", "FRingLoadout", "owner-input: each player edits only their own ring; server clamps and validates", [
      f("{player}.corps", "enum", "owner-input", "ERingCorps: green yellow red blue violet orange indigo black white"),
      f("{player}.power", "u8", "owner-input", "0..100"), f("{player}.width", "f32", "owner-input", "0..1"),
      f("{player}.length", "f32", "owner-input", "0..1"), f("{player}.glow", "f32", "owner-input", "0..1"),
    ], "player"),
    chSpec("moon_monolith", "FMoonMonolithState", "server: altitude phase and bubble are world-driven; charge shares come from validated inputs", [
      f("phase", "enum", "server", "EMoonPhase: ground ascent orbit descent"), f("altitude", "f32"), f("gravity", "f32", "server", "0.22 G"),
      f("bubble", "bool", "server", "containment bubble above 256"), f("charge.host", "f32", "owner-input"), f("charge.peer", "f32", "owner-input"),
      f("monolith", "f32", "server", "co-op total, 100 = awakened"), f("monolithState", "enum", "server", "dormant charging awakened"),
    ]),
    chSpec("doom_boss", "FDoomBossState", "server: HP, phase gates (65% / 30%), beam targets and flags; players only send hits", [
      f("hp", "f32"), f("maxHp", "f32"), f("phase", "u8"), f("telegraph", "bool", "server", "0.6 s green crackle"),
      f("beam.left", "string", "server", "target player id"), f("beam.right", "string", "server", "target player id"),
      f("anchor.a", "enum"), f("anchor.b", "enum"), f("cap.left", "enum"), f("cap.right", "enum"),
      f("chunkSeed", "i32", "server", "7x7x5 lifted chunk seed"), f("stagger", "bool"),
    ]),
    chSpec("block_chips", "FBlockChipArray", `server: each chip -${COVER_CHIP}, broken at <= ${COVER_BREAK_AT}% (sent as 0); deltas batched per 16x16 chunk`, [
      f("{chunk}|{x,y,z}", "u8", "server", "integrity 0..100, absent = 100, 0 = broken"),
    ], "chunk + block"),
    chSpec("village_alert", "FVillageAlertState", "server: MIB radio LKP markers (6 s life) and flank squad orders", [
      f("alert", "u8"), f("target", "string"), f("squad.alpha", "enum"), f("squad.bravo", "enum"), f("squad.charlie", "enum"),
      f("lkp.{id}", "string", "server", "x,z,spotter,tick"), f("lkpNext", "i32"),
    ], "lkp id"),
    chSpec("mob_wounds", "FMobWoundArray", "server: zone wounds, momentum fall vector, bone pile; skeletons never bleed", [
      f("{mob}.kind", "enum"), f("{mob}.head", "u8"), f("{mob}.torso", "u8"), f("{mob}.arms", "u8"), f("{mob}.legs", "u8"),
      f("{mob}.fall.x", "f32"), f("{mob}.fall.z", "f32"), f("{mob}.down", "bool"), f("{mob}.bones", "bool"), f("{mob}.blood", "bool", "server", "always false for skeletons"),
    ], "mob id"),
  ] as ChannelSpec[],
} as const;
