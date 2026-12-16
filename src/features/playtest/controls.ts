/**
 * 🏊 SAMEFEEL2 line 2 (J, 6 Dec 2026: "the right click is starting the animation which Is NOT how we have it ingame …
 * our controls need to match"). THE ONE place the Lantern Ring game's controls live, read from the mod (site-10,
 * `origin/claude/slideslam2` 558f6fd0; C = src/client/java/com/sparky/lanternring/client, M = src/main/java/…/lanternring).
 * Play, the sandbox and the lab ask this file; a control change is one edit here. Import-free (Node tests read it).
 *
 * What the code says (J remembered "Shift + click": that was the OLD charge, crouch + hold 0.75 s, M/RingTuning.java:348):
 *   - a lantern IN THE (off) HAND charges on LEFT + RIGHT held together (0.5 s before it rises);
 *   - a lantern SUMMONED from its slot (Shift + R) floats beside you and charges on a RIGHT hold alone; it never goes
 *     into a hand;
 *   - Shift + right click is the next ring mode; right click alone fires the ring's mode.
 * 🏊 SAMEFEEL3: the sandbox's lantern starts summoned (floating), as J plays; Shift + R dismisses / summons it.
 */

/** Where the lantern is: in the off hand, or summoned and floating. */
export type LanternAt = "hand" | "float";
/** What the Builder does with a control: the same as the game, only in the lab, or nothing (no such thing here yet). */
export type InBuilder = "same" | "lab" | "none";
export type Control = { input: string; when: string; does: string; source: string; builder: InBuilder };

export const CONTROLS: Control[] = [
  /* The lantern and its charge. */
  { input: "Left + right click held", when: "lantern in the off hand, ring in the main hand", does: "charge (0.5 s hold, then the lantern rises); let go of left before 0.5 s: no charge, no power", source: "M/LanternCharge.java:10-16, C/LanternChargeInput.java:11-20, 80-86", builder: "same" },
  { input: "Right click held", when: "lantern summoned (floating)", does: "charge; the lantern rises in front of you, still floating", source: "M/LanternCharge.java:131-157, C/LanternChargeInput.java:78-79", builder: "same" },
  { input: "Right click", when: "ring in the main hand, lantern in hand or none", does: "the ring's current mode (no charge)", source: "M/item/PowerRingItem.java:200-235", builder: "none" },
  { input: "Shift + right click", when: "ring", does: "next ring mode", source: "M/item/PowerRingItem.java:220-223", builder: "none" },
  { input: "Shift + right click held on a block 0.5 s", when: "lantern in the off hand", does: "sets the lantern down", source: "C/LanternPlaceInput.java:50-57, 96-108", builder: "none" },
  { input: "Shift + R", when: "lantern in a hand or summoned", does: "summon it to float beside you (0.6 s) / dismiss it (the Builder puts it back in the off hand; the game keeps it in its slot)", source: "C/LanternKeyInput.java:30-35, M/LanternSlot.java:83-111", builder: "same" },
  { input: "R held 0.4 s", when: "lantern summoned", does: "the lantern's corps power", source: "C/LanternKeyInput.java:44-48", builder: "none" },
  { input: "Keep holding past full", when: "charging", does: "0.5 s grace, then overcharge over 1.5 s", source: "M/LanternCharge.java:64-84", builder: "none" },
  /* Mouse alone, ring. */
  { input: "Left click", when: "on foot", does: "punch (dash strike to a mob within 6.5 blocks)", source: "C/CombatInput.java:324-371", builder: "same" },
  /* Keys. */
  { input: "V", when: "any", does: "ring flight on / off", source: "C/LanternRingClient.java:63-64, 255-259", builder: "lab" },
  { input: "K", when: "any", does: "Ring Lab", source: "C/LanternRingClient.java:65-66", builder: "none" },
  { input: "G held / Caps Lock", when: "ring", does: "mode wheel / next mode", source: "C/LanternRingClient.java:69-73", builder: "none" },
  { input: "X held", when: "charged ring", does: "omega beams", source: "C/LanternRingClient.java:78-79, C/OmegaInput.java:36", builder: "none" },
  { input: "Shift moving ≥ 5 b/s", when: "on the ground", does: "the slide", source: "C/SlideSlamClient.java:149", builder: "same" },
  { input: "Right click / left click", when: "web-shooters", does: "main-hand line / left line (both hands)", source: "C/WebShooterClient.java", builder: "lab" },
  { input: "Shift", when: "on a web line in the air", does: "reel in", source: "C/WebShooterClient.java", builder: "lab" },
];

/** True when the buttons held start (or keep) the game's lantern charge. */
export function chargeHeld(buttons: { left: boolean; right: boolean }, at: LanternAt = "hand"): boolean {
  return at === "float" ? buttons.right : buttons.left && buttons.right;
}

/**
 * 🫨 FEELPACK (J, 16 Dec 2026: "the sandbox feels right"): the jump forgives a late and an early press, as the best
 * platformers do. Coyote time: Space pressed up to 100 ms (2 game ticks) after you walk off an edge still jumps, as long
 * as you did not jump to get there and nothing is lifting you (a web line, a launch: `rising`). The buffer: Space pressed up to 100 ms before you land jumps the tick you land,
 * instead of being lost. Pure, one call a game tick (physics.ts runs it before the jump).
 */
export const COYOTE_TICKS = 2;
/** 3: the touchdown tick counts down too (onGround is set at the end of the tick that lands), so a press up to 2 ticks before it is kept. */
export const BUFFER_TICKS = 3;
export type JumpGate = { coyote: number; buffer: number };
export const newJumpGate = (): JumpGate => ({ coyote: 0, buffer: 0 });
/**
 * One game tick of the gate. `onGround` as the tick starts, `press` Space went down this tick, `rising` moving up. Returns `late` (a
 * press in the air that coyote time lets jump) and `early` (a press kept from the air that jumps now, on landing).
 * Call `jumped(g)` when any jump goes off, so one press never jumps twice.
 */
export function jumpGate(g: JumpGate, onGround: boolean, press: boolean, rising = false): { late: boolean; early: boolean } {
  let late = false, early = false;
  if (onGround) {
    g.coyote = COYOTE_TICKS;
    early = g.buffer > 0;
    g.buffer = 0;
  } else {
    if (rising) g.coyote = 0;
    late = press && g.coyote > 0;
    if (g.coyote > 0) g.coyote--;
    if (press && !late) g.buffer = BUFFER_TICKS;
    else if (g.buffer > 0) g.buffer--;
  }
  return { late, early };
}
export function jumped(g: JumpGate) { g.coyote = 0; g.buffer = 0; }
