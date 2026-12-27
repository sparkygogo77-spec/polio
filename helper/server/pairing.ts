/**
 * Pairing (proposal, section 2): the dock asks, the helper shows a 6-digit
 * code on the PC's own screen, J types it into the dock, and the helper
 * hands the dock a long random token. No website can pair on its own:
 * someone has to be at the PC to read the code.
 *
 * - A code lasts 5 minutes and is good once.
 * - Five wrong codes lock pairing for 10 minutes.
 * - 🔌 HELPERPROJ (J, 9 Dec 2026: "i should be able to use my helper on multiple browsers at once"): one token
 *   per browser, up to BROWSERS of them. Pairing a second browser no longer cuts off the first; past BROWSERS the
 *   oldest pairing goes. Unpair from a browser forgets that browser's token only; Unpair with no token forgets all.
 * - 💻 LAPTOP (J, 27 Dec 2026, on his laptop away from this PC): the Tailscale door holds up to DEVICES of them (`max`).
 * - Tokens are compared in constant time.
 * - The tokens' SHA-256s (never a token) are kept in `file`
 *   (<state>/pairing.json), so a pairing survives a log-on and the tray's
 *   restart of a crashed helper (audit helper-install.md, risk 5). Unpair
 *   deletes it. The state folder is one lanes may not touch (guard.ts).
 * - Deny (the code window's button) ends the waiting code at once (risk 7).
 */
import { randomBytes, randomInt, timingSafeEqual, createHash } from "node:crypto";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

export const CODE_MS = 5 * 60_000;
export const LOCK_MS = 10 * 60_000;
export const TRIES = 5;
/** How many browsers may be paired at once (the oldest pairing goes past it). */
export const BROWSERS = 8;
/** 💻 LAPTOP: how many of J's own devices (laptop, phone) the Tailscale door knows at once. */
export const DEVICES = 4;

const digest = (s: string) => createHash("sha256").update(s).digest();

export class Pairing {
  private code: { value: string; until: number } | null = null;
  private hashes: Buffer[] = [];
  private wrong = 0;
  private lockedUntil = 0;
  private readonly opts: { show: (code: string) => void; now?: () => number; file?: string; /** How many may be paired at once; BROWSERS when not given. */ max?: number };
  constructor(opts: Pairing["opts"]) {
    this.opts = opts;
    this.hashes = this.load();
  }
  private get max() { return this.opts.max ?? BROWSERS; }
  private now() { return (this.opts.now ?? Date.now)(); }

  /** The kept hashes: each a 32-byte SHA-256 (`sha256s`; an older file's single `sha256` reads as one). */
  private load(): Buffer[] {
    if (!this.opts.file) return [];
    try {
      const x = JSON.parse(readFileSync(this.opts.file, "utf8")) as { sha256?: unknown; sha256s?: unknown };
      const list = Array.isArray(x.sha256s) ? x.sha256s : [x.sha256];
      return list.flatMap((v) => (typeof v === "string" ? [Buffer.from(v, "base64")] : [])).filter((b) => b.length === 32).slice(-this.max);
    } catch { return []; }
  }
  private keep() {
    if (!this.opts.file) return;
    try {
      if (this.hashes.length) {
        mkdirSync(dirname(this.opts.file), { recursive: true });
        writeFileSync(this.opts.file, JSON.stringify({ sha256s: this.hashes.map((h) => h.toString("base64")), at: new Date(this.now()).toISOString() }), { mode: 0o600 });
      } else rmSync(this.opts.file, { force: true });
    } catch { /* the pairing still works until the helper restarts */ }
  }

  get paired() { return this.hashes.length > 0; }
  /** How many browsers hold a working token. */
  get browsers() { return this.hashes.length; }
  locked() { return this.now() < this.lockedUntil; }

  /** Makes a new code and shows it on the PC. The dock never sees it. */
  start(): { ok: boolean; error?: string } {
    if (this.locked()) return { ok: false, error: "too many wrong codes: pairing is locked for 10 minutes" };
    const value = String(randomInt(0, 1_000_000)).padStart(6, "0");
    this.code = { value, until: this.now() + CODE_MS };
    this.opts.show(value);
    return { ok: true };
  }

  /** J pressed Deny on the PC: the waiting code is gone, and typing it does nothing. */
  deny() { this.code = null; }

  /** The code J typed. Right: a new token for this browser (the others keep working; past `max` the oldest goes). */
  finish(typed: unknown): { ok: true; token: string } | { ok: false; error: string } {
    if (this.locked()) return { ok: false, error: "too many wrong codes: pairing is locked for 10 minutes" };
    const c = this.code;
    if (!c || this.now() > c.until) return { ok: false, error: "no code is waiting: press Pair again" };
    const good = typeof typed === "string" && typed.length === 6 && timingSafeEqual(digest(typed), digest(c.value));
    if (!good) {
      this.wrong++;
      if (this.wrong >= TRIES) { this.lockedUntil = this.now() + LOCK_MS; this.wrong = 0; this.code = null; }
      return { ok: false, error: "wrong code" };
    }
    this.code = null;
    this.wrong = 0;
    const token = randomBytes(32).toString("base64url");
    this.hashes = [...this.hashes, digest(token)].slice(-this.max);
    this.keep();
    return { ok: true, token };
  }

  check(token: string | null | undefined): boolean {
    if (!token || !this.hashes.length) return false;
    const d = digest(token);
    /* Every kept hash is compared, so the time taken never says which one matched. */
    let hit = false;
    for (const h of this.hashes) hit = timingSafeEqual(d, h) || hit;
    return hit;
  }

  /** A token given: that browser's pairing ends, the others keep theirs. None given: every pairing ends. */
  unpair(token?: string | null) {
    if (token) { const d = digest(token); this.hashes = this.hashes.filter((h) => !timingSafeEqual(d, h)); }
    else { this.hashes = []; this.code = null; }
    this.keep();
  }
}
