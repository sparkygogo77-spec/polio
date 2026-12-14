/**
 * ✒️ PENPHONE: what the pen and the fingers mean (J, 14 Dec 2026: "so i can draw and drag models in the builder with
 * this and ky fingers"). Pure: samples in, hand moves out; the phone's own sandbox and the PC's (through the Helper) use
 * the same rules, so a gesture never means two things.
 *
 * The pen is the hand: it draws, or picks and drags. Its side button, held still, opens the wheel; moved, it rubs out.
 * Fingers are the view: one turns it, two move and zoom it, a quick two-finger tap undoes. A finger that lands while the
 * pen is on or near the glass is a resting palm and does nothing.
 *
 * No pen (J's S24+ has no pen layer; a rubber-tip stylus counts as a finger): `fingerPen`, so one finger is the hand, held
 * still it opens the wheel, and two fingers are still the view. `turning`: the Turn key, so one finger turns, whatever it is.
 */
export type Sample = {
  k: "d" | "m" | "u" | "c";
  id: number;
  pen: boolean;
  /** 0 to 1 across and down the view. */
  x: number; y: number;
  /** Pressure 0 to 1, and the buttons as Pointer Events gives them. */
  p: number; b: number;
  t: number;
  /** The touch's width in view widths (a palm is wide). */
  w?: number;
};
export type Move =
  | { do: "turn"; dx: number; dy: number }
  | { do: "pan"; dx: number; dy: number }
  | { do: "zoom"; by: number; x: number; y: number }
  | { do: "undo" }
  | { do: "hover"; x: number; y: number }
  | { do: "pen"; at: "start" | "move" | "end" | "drop"; x: number; y: number; p: number }
  | { do: "rub"; x: number; y: number }
  | { do: "wheel"; at: "open" | "move" | "pick" | "close"; x: number; y: number };

const SLIP = 0.012, TAP_MS = 320, HOLD_MS = 380, REST_MS = 520, NEAR_MS = 600, PALM_W = 0.2;
type Finger = { x: number; y: number; x0: number; y0: number; t0: number };

export class Gestures {
  fingerPen = false;
  turning = false;
  /** Height over width of the view, so a slip is the same length both ways. */
  tall = 1;
  private fingers = new Map<number, Finger>();
  private palms = new Set<number>();
  private hand: { id: number; mode: "wait" | "pen" | "rub" | "wheel"; x: number; y: number; x0: number; y0: number; t0: number; p: number; /** A finger that has not moved yet: it may be a hold. */ still: boolean } | null = null;
  private penNear = -1e9;
  private tap: { t0: number; moved: boolean; two: boolean } | null = null;

  private far(a: { x: number; y: number }, x: number, y: number) { return Math.hypot(x - a.x, (y - a.y) * this.tall); }
  private side(s: Sample) { return s.pen && (s.b & 34) !== 0; }

  /** Time passing, for a held side button (or a held finger standing in for the pen). */
  tick(t: number): Move[] {
    const h = this.hand;
    if (h?.still && h.mode === "pen" && t - h.t0 >= REST_MS) { h.mode = "wheel"; return [{ do: "pen", at: "drop", x: h.x, y: h.y, p: 0 }, { do: "wheel", at: "open", x: h.x0, y: h.y0 }]; }
    if (h?.mode !== "wait" || t - h.t0 < HOLD_MS) return [];
    h.mode = "wheel";
    return [{ do: "wheel", at: "open", x: h.x0, y: h.y0 }];
  }

  feed(s: Sample): Move[] {
    if (![s.x, s.y, s.p, s.t].every(Number.isFinite)) return [];
    const out = this.tick(s.t);
    if (s.pen) this.penNear = s.t;
    const asHand = !this.turning && (s.pen || (this.fingerPen && (this.hand?.id === s.id || (!this.hand && this.fingers.size === 0 && s.k === "d" && !this.palm(s)))));
    out.push(...(asHand ? this.pen(s) : this.finger(s)));
    return out;
  }

  private palm(s: Sample) { return (s.w ?? 0) > PALM_W || (!s.pen && s.t - this.penNear < NEAR_MS); }

  private pen(s: Sample): Move[] {
    const out: Move[] = [], h = this.hand;
    if (s.k === "d") {
      if (h && h.id !== s.id) out.push(...this.letGo());
      /* the hand is down: fingers already on the glass were a palm settling */
      for (const id of this.fingers.keys()) this.palms.add(id);
      this.fingers.clear(); this.tap = null;
      const wait = this.side(s);
      this.hand = { id: s.id, mode: wait ? "wait" : "pen", x: s.x, y: s.y, x0: s.x, y0: s.y, t0: s.t, p: s.p, still: !s.pen };
      if (!wait) out.push({ do: "pen", at: "start", x: s.x, y: s.y, p: s.p });
      return out;
    }
    if (!h || h.id !== s.id) { if (s.k === "m") out.push({ do: "hover", x: s.x, y: s.y }); return out; }
    if (s.k === "m") {
      h.x = s.x; h.y = s.y; h.p = s.p;
      if (h.still) { if (this.far({ x: h.x0, y: h.y0 }, s.x, s.y) >= SLIP) h.still = false; else if (h.mode === "pen") return out; }
      /* the button pressed after the pen came down, before it moved: the same as held from the start */
      if (h.mode === "pen" && this.side(s) && this.far({ x: h.x0, y: h.y0 }, s.x, s.y) < SLIP) { h.mode = "wait"; h.t0 = s.t; out.push({ do: "pen", at: "drop", x: s.x, y: s.y, p: 0 }); }
      if (h.mode === "wait" && this.far({ x: h.x0, y: h.y0 }, s.x, s.y) >= SLIP) { h.mode = "rub"; out.push({ do: "rub", x: h.x0, y: h.y0 }); }
      if (h.mode === "pen") out.push({ do: "pen", at: "move", x: s.x, y: s.y, p: s.p });
      else if (h.mode === "rub") out.push({ do: "rub", x: s.x, y: s.y });
      else if (h.mode === "wheel") out.push({ do: "wheel", at: "move", x: s.x, y: s.y });
      return out;
    }
    if (s.k === "c") return [...out, ...this.letGo()];
    this.hand = null;
    if (h.mode === "pen") out.push({ do: "pen", at: "end", x: s.x, y: s.y, p: h.p });
    else if (h.mode === "wheel") out.push({ do: "wheel", at: "pick", x: s.x, y: s.y });
    /* a quick press of the button opens the wheel and leaves it open for a tap */
    else if (h.mode === "wait") out.push({ do: "wheel", at: "open", x: h.x0, y: h.y0 });
    return out;
  }

  /** Everything let go at once (the link dropped, the page hid): nothing half done stays. */
  letGo(): Move[] {
    const h = this.hand;
    this.hand = null; this.fingers.clear(); this.palms.clear(); this.tap = null;
    if (h?.mode === "pen") return [{ do: "pen", at: "drop", x: h.x, y: h.y, p: 0 }];
    if (h?.mode === "wheel") return [{ do: "wheel", at: "close", x: h.x, y: h.y }];
    return [];
  }

  private finger(s: Sample): Move[] {
    const out: Move[] = [];
    if (s.k === "d") {
      /* with a finger as the pen, a second finger means the view: what the first began is dropped */
      if (this.hand && this.fingerPen && !this.palm(s)) {
        const h = this.hand, at = { x: h.x, y: h.y, x0: h.x0, y0: h.y0, t0: h.t0 };
        out.push(...this.letGo());
        this.fingers.set(h.id, at);
      } else if (this.hand || this.palm(s)) { this.palms.add(s.id); return out; }
      if (this.fingers.size >= 2) { this.palms.add(s.id); return out; }
      this.fingers.set(s.id, { x: s.x, y: s.y, x0: s.x, y0: s.y, t0: s.t });
      if (this.fingers.size === 1) this.tap = { t0: s.t, moved: false, two: false };
      else { if (!this.tap) this.tap = { t0: s.t, moved: false, two: true }; this.tap.two = true; }
      return out;
    }
    const f = this.fingers.get(s.id);
    if (s.k !== "m") {
      this.palms.delete(s.id);
      if (!f) return out;
      this.fingers.delete(s.id);
      if (s.k === "c") this.tap = null;
      if (!this.fingers.size) { if (this.tap?.two && !this.tap.moved && s.t - this.tap.t0 < TAP_MS) out.push({ do: "undo" }); this.tap = null; }
      return out;
    }
    if (!f) return out;
    if (this.palm(s)) { this.fingers.delete(s.id); this.palms.add(s.id); this.tap = null; return out; }
    if (this.tap && !this.tap.moved) {
      if (this.far({ x: f.x0, y: f.y0 }, s.x, s.y) < SLIP) return out;
      this.tap.moved = true;
      for (const g of this.fingers.values()) { g.x0 = g.x; g.y0 = g.y; }
    }
    const dx = s.x - f.x, dy = s.y - f.y;
    if (this.fingers.size === 1) { f.x = s.x; f.y = s.y; out.push({ do: "turn", dx, dy }); return out; }
    const other = [...this.fingers.entries()].find(([id]) => id !== s.id)![1];
    const was = this.far(f, other.x, other.y);
    f.x = s.x; f.y = s.y;
    const now = this.far(f, other.x, other.y);
    out.push({ do: "pan", dx: dx / 2, dy: dy / 2 });
    if (was > 0.02 && now > 0.02) out.push({ do: "zoom", by: now / was, x: (f.x + other.x) / 2, y: (f.y + other.y) / 2 });
    return out;
  }
}

/** The wheel's keys, from the top, clockwise. */
export const WHEEL = [
  { id: "draw", icon: "✎", words: "Draw" },
  { id: "move", icon: "✥", words: "Move" },
  { id: "bigger", icon: "⬈", words: "Bigger piece" },
  { id: "next", icon: "＋", words: "New note" },
  { id: "undo", icon: "↶", words: "Undo" },
  { id: "smaller", icon: "⬋", words: "Smaller piece" },
] as const;
export type WheelKey = (typeof WHEEL)[number]["id"];
/** Every key: the wheel's, and the two more along the edge. */
export type Key = WheelKey | "rub" | "turn";
/** The keys that say what one finger (or the pen) does. */
export const TOOLS = [{ id: "draw", icon: "✎", words: "Draw" }, { id: "move", icon: "✥", words: "Move" }, { id: "rub", icon: "⌫", words: "Rub out" }, { id: "turn", icon: "⟳", words: "Turn" }] as const;

/** The wheel key a spot is on: none near the middle. `tall`: the view's height over its width. */
export function wheelAt(cx: number, cy: number, x: number, y: number, tall: number): WheelKey | null {
  const dx = x - cx, dy = (y - cy) * tall;
  if (Math.hypot(dx, dy) < 0.045) return null;
  const a = (Math.atan2(dx, -dy) / (2 * Math.PI) + 1) % 1;
  return WHEEL[Math.round(a * WHEEL.length) % WHEEL.length]!.id;
}
