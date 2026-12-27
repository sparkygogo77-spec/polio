/**
 * 🦅 PLAYIN (J, 2 Dec 2026: "make sure the fights and play exist IN THIS SANDBOX … i want to pop out like im flying
 * looking at the landscape from the same view im watching now").
 *
 * Free flight and walking inside the sandbox's own stage: the camera starts exactly where the sandbox camera is (same
 * place, same look) and the creatures, fights and fish go on living because nothing else is drawn. Fly: WASD + mouse,
 * Space up, Shift down, creative-flight speed (10.92 blocks a second), the wheel changes speed, Ctrl doubles it.
 * Walk (Play in the sandbox): the same keys on the ground, eyes 1.62 blocks up, Space jumps, Space twice flies (as in
 * the game's creative mode), water floats you at its top.
 *
 * Only THREE math here, no scene: the stage hands in its camera and its World.
 *
 * 🌍 ONEWORLD: the walking, swimming, flying and double-Space now live once in `world/player.ts` (`Player`); this is
 * its page shell (keys, mouse, wheel, pointer lock) and its camera.
 */
import * as THREE from "three";
import { FLY_SPEED, Player } from "../world/player.ts";
import { looseWorld, type World } from "../world/world.ts";
import { Moves, easeFov, fovFor } from "../play/hand.ts";
import { slotOfCode } from "../play/hotbar.ts";
import { keptFov } from "../playtest/fov.ts";
import type { PlayKit } from "../play/kit.ts";

export { FLY_SPEED, WALK_SPEED } from "../world/player.ts";

export type FlyMode = "fly" | "walk";
export type FlyPose = { p: [number, number, number]; t: [number, number, number]; fov: number };
/** 🎬 ANIMPLAY: how the mouse is used now. "mouse": it is taken and turns the view; "cursor": Esc freed it, the view
 *  holds still so you can press buttons; "drag": never taken (the browser said no), a held drag turns the view. */
export type FlyLook = "mouse" | "cursor" | "drag";
export type FlyState = { on: boolean; mode: FlyMode; speed: number; pos: [number, number, number]; yaw: number; pitch: number; onGround: boolean; start: FlyPose | null; moved: number; swimming: boolean; hand: boolean; sprinting: boolean; fastFly: boolean; ground: number | null; play: boolean; look: FlyLook; fov: number | null; menu: boolean };

const typing = (e: Event) => {
  const t = e.target as HTMLElement | null;
  return !!t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
};
/** A box words or numbers go in (a slider, a switch or a colour only holds the focus a click left on it). */
const typesText = (e: Event) => {
  const t = e.target as HTMLInputElement | null;
  return typing(e) && !(t!.tagName === "INPUT" && /^(range|checkbox|radio|button|submit|reset|color|file)$/.test(t!.type));
};
const MOVE_KEYS = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "Space", "ShiftLeft", "ShiftRight", "ControlLeft", "ControlRight", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);

export class Flyer {
  on = false;
  /** 🌍 ONEWORLD: the one player (its walk, swim and fly). */
  readonly player = new Player();
  get mode(): FlyMode { return this.player.mode; }
  /** Blocks a second while flying (the wheel changes it). */
  get speed() { return this.player.speed; }
  set speed(v: number) { if (Number.isFinite(v)) this.player.speed = Math.max(1, Math.min(400, v)); }
  get yaw() { return this.player.yaw; }
  get pitch() { return this.player.pitch; }
  get onGround() { return this.player.onGround; }
  get moved() { return this.player.moved; }
  pos = new THREE.Vector3();
  /** The sandbox view flight started from (Back returns there). */
  start: FlyPose | null = null;
  /** For a test or a script: keys held as if pressed. */
  get held() { return this.player.held; }
  set held(v: Set<string>) { this.player.held = v; }
  /** 🌍 ONEWORLD: Held (J's hand-held Play) in the sandbox: first person in this world, the old Held behind Old world. */
  hand = false;
  /** The World's ground under the eye after the last step (tests compare the eye with it). */
  ground: number | null = null;
  /** 🎬 ANIMPLAY: Play (walking in the sandbox, with your hand), not the free flight; stays on if Space twice flies. */
  play = false;
  /** 🎬 ANIMPLAY: the field of view to hold while this is on (Play's kept one); null leaves the camera's own. */
  fov: number | null = null;
  /** 🌪 PLAYFEEL2: the feel's view widening to multiply on (set each frame by the sandbox's Play), and what is on now. */
  feelFov = 1;
  private fovMult = 1;
  /** 🎬 ANIMPLAY (J, 3 Dec 2026: "pressing esc should enable cursor mode … instead of my cursor also moving the camera"):
   *  Esc frees the mouse and the view stops turning; Esc again, or a press on the view, takes it back. */
  cursor = false;
  private hadLock = false;
  /** Follow the chosen actor only until the player takes control. */
  frameSubject: (() => THREE.Vector3 | null) | null = null;
  /** 🎞 ANIMAUDIT (J, 3 Dec 2026, on where the cursor is after Esc: "make this the right click menu instead and it should
   *  put me in cursor mode"): a right press while you play frees the mouse and asks for the menu of common buttons in
   *  the middle of the view; looking again puts it away. */
  menu = false;
  inventory = false;
  private drag: { x: number; y: number } | null = null;
  private off: (() => void) | null = null;
  /** ✋ PLAYHAND: double-tap forward (sprint on the ground, fly fast in the air). */
  readonly moves = new Moves();
  /** ✋ PLAYHAND: your hand, hotbar and blocks while you Play (the stage hands it in). */
  kit: PlayKit | null = null;
  /** Free camera still collides with edits when the Play hand is put away. */
  edits: PlayKit["edits"] | null = null;
  /** 🏮 CHARGE: a mouse button down / up while you hold a lantern, with the buttons held now (🏊 SAMEFEEL2: the game
   *  charges on left + right together, playtest/controls.ts); true when it took the press. */
  charge: ((down: boolean, buttons: { left: boolean; right: boolean }) => boolean) | null = null;
  /** 🏊 SAMEFEEL3: Shift + R, the game's lantern key (summon it to float / dismiss it); true when it took the key. */
  lanternKey: (() => boolean) | null = null;
  /** 🔨 ANVIL: a right press on something in front of you (the anvil); true when it opened. */
  onUse: (() => boolean) | null = null;
  /** 💍 ITEMFIX: Q: drop what is in your hand (true: it was dropped). */
  onDrop: (() => boolean) | null = null;
  /** 🎥 THIRDVIEW: F5, the game's view key: first person or over the right shoulder; true when it took the key. */
  viewKey: (() => boolean) | null = null;
  /** ✋ PLAYHAND: sprinting (double-tap W or Ctrl) and moving forward, after the last step. */
  sprinting = false;

  private el: HTMLElement;
  private wake: () => void;
  constructor(el: HTMLElement, wake: () => void) { this.el = el; this.wake = wake; }

  /** Starts at the camera's own place and look (nothing moves on the first frame). */
  begin(cam: THREE.PerspectiveCamera, target: THREE.Vector3, mode: FlyMode) {
    this.speed = FLY_SPEED;
    this.start = { p: cam.position.toArray() as [number, number, number], t: target.toArray() as [number, number, number], fov: cam.fov };
    this.pos.copy(cam.position);
    const d = new THREE.Vector3();
    cam.getWorldDirection(d);
    this.player.place(cam.position.x, cam.position.y, cam.position.z, Math.atan2(-d.x, -d.z), Math.asin(Math.max(-1, Math.min(1, d.y))));
    this.setMode(mode);
    this.cursor = false;
    this.menu = false;
    this.hadLock = false;
    this.on = true;
    this.listen();
  }
  end() {
    this.clearInput();
    this.player.superSpeed = false;
    this.frameSubject = null;
    this.on = false;
    this.inventory = false;
    this.hand = false;
    this.held.clear();
    this.play = this.sprinting = false;
    this.kit = null;
    this.edits = null;
    this.feelFov = this.fovMult = 1;
    this.cursor = false;
    this.menu = false;
    this.fov = null;
    this.off?.();
    this.off = null;
    if (typeof document !== "undefined" && document.pointerLockElement === this.el) document.exitPointerLock?.();
  }
  setMode(m: FlyMode) {
    if (this.play && m === "fly") this.speed = FLY_SPEED;
    this.player.setMode(m);
    this.play = m === "walk";
    this.inventory = this.menu = false;
    if (!this.play) this.hand = false;
    this.moves.clear();
    this.sprinting = false;
  }
  dir(out = new THREE.Vector3()) {
    const [x, y, z] = this.player.dir();
    return out.set(x, y, z);
  }

  /** Where your feet are. The eye sits lower crouched or swimming, so it is the player's own lift under it, not a fixed 1.62.
   *  Rounded, so a hair of arithmetic never puts them inside the block underfoot. */
  get feet() { return Math.round((this.player.y - this.player.eyeLift) * 1e6) / 1e6; }
  private locked() { return typeof document !== "undefined" && document.pointerLockElement === this.el; }
  /** Which way the mouse is used now (shown on screen while you play). */
  lookNow(): FlyLook { return this.locked() ? "mouse" : this.cursor ? "cursor" : "drag"; }
  /** Esc: the mouse is yours again and the view holds still. */
  freeMouse() {
    this.cursor = true;
    this.drag = null;
    this.clearInput();
    if (this.locked()) document.exitPointerLock?.();
    this.wake();
  }
  /** Esc again, or a press on the view: the mouse turns the view again. */
  takeMouse() {
    this.cursor = false;
    this.menu = false;
    /* The browser refuses a lock for about a second after Esc let one go: then a drag turns the view until the next press. */
    try { if (!this.locked()) void this.el.requestPointerLock?.()?.catch?.(() => {}); } catch { /* not allowed here */ }
    this.wake();
  }
  private look(dx: number, dy: number) {
    this.player.look(dx, dy);
    this.wake();
  }
  private clearInput() {
    this.drag = null;
    this.player.clear();
    this.moves.clear();
    this.kit?.attack(false);
    this.kit?.gun?.cancelFire?.();
    this.kit?.useUp();
    this.charge?.(false, { left: false, right: false });
  }
  private listen() {
    this.off?.();
    const el = this.el;
    const down = (e: KeyboardEvent) => {
      /* 🧹 C117: 1 to 9 pick a hotbar slot wherever the focus was left (the Gun Panel, one of its sliders), never while he types. */
      const slot = this.play && this.kit && !e.ctrlKey ? slotOfCode(e.code) : -1;
      if ((slot < 0 ? typing(e) : typesText(e)) || e.metaKey || e.altKey) return;
      if (this.cursor && slot < 0 && e.code !== "Escape" && (e.target as Element)?.closest?.("[data-ballistics]")) return;
      /* 🎬 ANIMPLAY: Esc swaps between the mouse turning the view and a free cursor; it never closes the view under you. */
      /* ✋ PLAYHAND: while Mark up is open its own Esc and keys go to it. */
      if (typeof document !== "undefined" && document.querySelector("[data-markup-layer]")) return;
      if (this.play && this.kit && ((e.code === "KeyE" && !e.ctrlKey && !e.shiftKey) || (this.inventory && e.code === "Escape"))) {
        e.preventDefault(); e.stopImmediatePropagation();
        if (e.repeat) return;
        this.inventory = !this.inventory;
        if (this.inventory) {
          this.menu = false;
          this.freeMouse();
        } else this.takeMouse();
        return;
      }
      if (this.inventory) {
        if (e.code !== "Tab" && e.code !== "Enter" && e.code !== "Space") e.stopImmediatePropagation();
        return;
      }
      if (e.code === "Escape") {
        /* 🏠 MOD_HUB: Esc closes the hub first (its own listener); taking the mouse here hid the cursor behind it. */
        if (typeof document !== "undefined" && document.querySelector("[data-mod-hub-panel]")) return;
        e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
        if (!e.repeat) { if (this.cursor) this.takeMouse(); else this.freeMouse(); }
        return;
      }
      /* 🎥 THIRDVIEW: F5 swaps the view while you Play (the page is not reloaded). */
      if (e.code === "F5" && this.play && !e.ctrlKey && !e.shiftKey && this.viewKey) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) this.viewKey(); this.wake(); return; }
      if (e.code === "KeyR" && e.shiftKey && this.play && !e.repeat && this.lanternKey?.()) { e.preventDefault(); e.stopPropagation(); this.wake(); return; }
      /* 🔫 GUN1911B: R reloads, T inspects and G throws a charge while a gun is in your hand. */
      if (this.play && this.kit && !e.ctrlKey && !e.shiftKey && (e.code === "KeyR" || e.code === "KeyT" || (e.code === "KeyV" && this.kit.holdsPower()) || (e.code === "KeyG" && this.kit.holdsGun())) && (this.kit.holdsGun() || this.kit.holdsWorn() || this.kit.holdsPower())) { /* 🎭 DOOMBEAM: V, the next feel of the beam */ e.preventDefault(); e.stopPropagation(); if (!e.repeat) this.kit.key(e.code); this.wake(); return; }
      /* 🔨 ANVIL (J, 11 Dec: "i need hand swinging and punching motions in the sandbox"): H empties your hand (bare fists
         punch, left and right in turn) and takes the item out again. */
      /* 💍 ITEMFIX (J: "it should be droppable"): Q drops what is in your hand, as in the game. */
      if (e.code === "KeyQ" && this.play && this.kit && !e.ctrlKey && !e.repeat && this.onDrop?.()) { e.preventDefault(); e.stopPropagation(); this.wake(); return; }
      if (e.code === "KeyH" && this.play && this.kit && !e.ctrlKey) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) this.kit.stow(); this.wake(); return; }
      if (slot >= 0) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) this.kit!.slot(slot); this.wake(); return; }
      if (!MOVE_KEYS.has(e.code)) return;
      e.preventDefault(); e.stopPropagation();
      this.moves.press(e.code, performance.now(), e.repeat);
      const before = this.mode;
      this.player.press(e.code, performance.now(), e.repeat);
      /* Space twice out of the free Fly lands you in Play (hand, hotbar, Play's view), as the Play button does. */
      if (before !== this.mode && this.mode === "walk" && !this.play) { this.setMode("walk"); this.fov = keptFov(); }
      // Creative flight stays in Play, with the hotbar and Play FOV intact.
      /* every flight out of a walk starts at the normal speed, whatever the last one was turned up to */
      if (before !== this.mode && this.mode === "fly") this.speed = FLY_SPEED;
      if (before !== this.mode) this.el.dispatchEvent?.(new Event("builder-flight-change", { bubbles: true }));
      this.wake();
    };
    const up = (e: KeyboardEvent) => { this.moves.release(e.code); if (this.player.release(e.code)) { e.stopPropagation(); } };
    const blur = () => this.clearInput();
    const press = (e: PointerEvent) => {
      if (this.inventory) return;
      this.frameSubject = null;
      // OrbitControls cannot capture a pointer while Play has it locked.
      if (this.play && (this.locked() || e.button === 0) && !el.closest("[data-sandselect]")) e.stopImmediatePropagation();
      /* 🖍 MARKNOTES: while Select is on, a click picks a part and its note box opens: the mouse stays his (taken, he could not reach the box). A drag still turns the view. */
      if (e.button === 0 && !this.locked() && (el.closest("[data-sandselect]") || el.querySelector("[data-sandselect]"))) { this.drag = { x: e.clientX, y: e.clientY }; this.cursor = false; return; }
      /* ✋ PLAYHAND: with a block in your hand a right press places it; with anything else it is the cursor menu (pick C). */
      if (e.button === 2 && this.play && !this.cursor && this.onUse?.()) { e.preventDefault(); e.stopPropagation(); this.wake(); return; }
      if (e.button === 2 && this.play && this.locked() && this.kit?.use({ x: this.player.x, feet: this.feet, z: this.player.z })) { e.preventDefault(); e.stopPropagation(); this.wake(); return; }
      if ((e.button === 2 || e.button === 0) && this.play && !this.cursor && this.charge?.(true, { left: (e.buttons & 1) === 1, right: (e.buttons & 2) === 2 })) { e.preventDefault(); e.stopPropagation(); this.wake(); return; }
      if (e.button === 2 && this.play) { e.preventDefault(); e.stopPropagation(); this.menu = true; this.freeMouse(); return; }
      if (e.button !== 0) return;
      /* ✋ PLAYHAND: with the mouse taken, a left press swings (hits, and held, breaks the block looked at). */
      if (this.play && this.locked() && this.kit) { e.preventDefault(); this.kit.attack(true); this.wake(); return; }
      this.cursor = false;
      this.menu = false;
      /* A click locks the mouse to the view (move = look); without the lock a drag looks. */
      try { if (document.pointerLockElement !== el) void el.requestPointerLock?.()?.catch?.(() => {}); } catch { /* not allowed here */ }
      this.drag = { x: e.clientX, y: e.clientY };
    };
    const move = (e: PointerEvent) => {
      /* 🏊 SAMEFEEL3: a second button pressed or let go while another is held comes as a pointermove with `button` set
         (Pointer Events' chorded buttons), never as a pointerdown / pointerup: right held, then left, is the game's
         lantern charge, so it is a press (or a release) here too. */
      if (e.button === 0 || e.button === 2) {
        const bit = e.button === 0 ? 1 : 2;
        if (e.buttons & bit) press(e); else release(e);
        if (document.pointerLockElement !== el) return;
      }
      if (document.pointerLockElement === el) { this.look(e.movementX, e.movementY); return; }
      if (this.cursor || !this.drag) return;
      this.look(e.clientX - this.drag.x, e.clientY - this.drag.y);
      this.drag = { x: e.clientX, y: e.clientY };
    };
    const release = (e?: PointerEvent) => { this.drag = null; if (!e || e.button === 0) this.kit?.attack(false); if (!e || e.button === 2) this.kit?.useUp(); if (!e || e.button === 2 || e.button === 0) { this.charge?.(false, { left: !!e && (e.buttons & 1) === 1, right: !!e && (e.buttons & 2) === 2 }); this.wake(); } };
    const wheel = (e: WheelEvent) => {
      e.preventDefault(); e.stopPropagation();
      /* only in the air: turned on foot it was saved up for the next flight, which then shot off */
      if (e.deltaY && this.mode === "fly") this.speed *= e.deltaY < 0 ? 1.25 : 0.8;
    };
    /* The browser's own Esc lets the mouse go without telling the page a key was pressed: that is cursor mode too. */
    const lockSeen = () => {
      if (this.locked()) { this.hadLock = true; this.cursor = false; }
      else if (this.hadLock) { this.hadLock = false; this.cursor = true; this.drag = null; this.clearInput(); }
      this.wake();
    };
    const noMenu = (e: Event) => { if (this.play) e.preventDefault(); };
    el.addEventListener("contextmenu", noMenu);
    document.addEventListener?.("pointerlockchange", lockSeen);
    window.addEventListener("keydown", down, true);
    window.addEventListener("keyup", up, true);
    window.addEventListener("blur", blur);
    el.addEventListener("pointercancel", blur);
    el.addEventListener("pointerdown", press, true);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", release, true);
    el.addEventListener("wheel", wheel, { capture: true, passive: false });
    this.off = () => {
      el.removeEventListener("contextmenu", noMenu);
      document.removeEventListener?.("pointerlockchange", lockSeen);
      window.removeEventListener("keydown", down, true);
      window.removeEventListener("keyup", up, true);
      window.removeEventListener("blur", blur);
      el.removeEventListener("pointercancel", blur);
      el.removeEventListener("pointerdown", press, true);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", release, true);
      el.removeEventListener("wheel", wheel, true);
    };
  }

  /** True when something held means the next frames move (the stage keeps drawing). */
  busy() { return this.on && (this.player.busy() || (this.fov !== null && this.sprinting)); }

  /**
   * One step: moves the eye (the one Player on the stage's World), then puts the camera there looking along yaw/pitch,
   * with the orbit target a little ahead (so the stage's orbit controls, shake and labels keep working). Old callers
   * may still hand in a ground and a water function instead of a World.
   */
  step(dt: number, cam: THREE.PerspectiveCamera, target: THREE.Vector3, world: World | ((x: number, z: number) => number | null), water?: (x: number, z: number) => number | null) {
    if (!this.on) return;
    const w0 = typeof world === "function" ? looseWorld(world, water) : world;
    /* ✋ PLAYHAND: the World with the holes you dug and the blocks you placed; placed blocks stop you. */
    const P = this.player;
    /* On foot the flying speed rests at normal, so a flight started from anywhere (Space, Play, Mod Hub's own setMode)
       starts there. A speed set together with the take-off, or during the flight, is kept. */
    if (P.mode === "walk") this.speed = FLY_SPEED;
    const feet = () => this.feet;
    const w = this.kit ? this.kit.worldFor(w0, feet) : this.edits?.world(w0, feet) ?? w0;
    const bx = P.x, bz = P.z;
    /* ✋ PLAYHAND: double-tap forward sprints (fly fast in the air), as a held Ctrl does; it ends when forward is let go. */
    const down = (key: string) => P.keys.has(key) || P.held.has(key);
    const fwd = down("KeyW") || down("ArrowUp");
    if (!fwd) this.moves.sprint = false;
    const ctrl = down("ControlLeft") || down("ControlRight");
    P.step(dt, w, this.moves.sprint);
    // Flight already sweeps the edited world's solids on all three axes.
    if (P.mode === "walk" && this.kit && this.kit.edits.blocks(P.x, feet(), P.z)) {
      if (!this.kit.edits.blocks(bx, feet(), P.z)) P.x = bx;
      else if (!this.kit.edits.blocks(P.x, feet(), bz)) P.z = bz;
      else { P.x = bx; P.z = bz; }
    }
    if (this.kit) {
      this.kit.eyeLift = P.eyeLift;
      if (this.kit.gun?.casesDue?.(dt)) this.wake();
    }
    this.sprinting = (this.moves.sprint || ctrl) && fwd;
    this.ground = w.heightAt(P.x, P.z);
    this.pos.set(P.x, P.y, P.z);
    if (this.frameSubject) {
      const point = this.frameSubject();
      if (!point || this.locked() || P.keys.size || this.cursor) this.frameSubject = null;
      else {
        const d = point.sub(this.pos).normalize();
        P.yaw = Math.atan2(-d.x,-d.z);
        P.pitch = Math.asin(Math.max(-1,Math.min(1,d.y)));
      }
    }
    /* ✋ PLAYHAND (J: "my running physics and fov changing"): the view widens while you sprint or fly, eased the game's way. */
    if (this.fov !== null) {
      const want = fovFor(this.fov, { sprinting: this.sprinting, flying: P.mode === "fly", moving: fwd });
      /* 🌪 PLAYFEEL2: the ease runs on the view without the feel's widening, which multiplies on after (the game's way). */
      const f = easeFov(cam.fov / this.fovMult, want, dt) * this.feelFov;
      this.fovMult = this.feelFov;
      if (Math.abs(cam.fov - f) > 0.001) { cam.fov = f; cam.updateProjectionMatrix(); }
    } else if (this.fovMult !== 1) { cam.fov /= this.fovMult; this.fovMult = this.feelFov = 1; cam.updateProjectionMatrix(); }
    cam.position.copy(this.pos);
    const d = this.dir();
    target.copy(this.pos).addScaledVector(d, 10);
    cam.lookAt(target);
  }

  state(): FlyState {
    const r = (v: number) => Math.round(v * 1000) / 1000;
    return { on: this.on, mode: this.mode, speed: r(this.speed), pos: this.pos.toArray().map(r) as [number, number, number], yaw: r(this.yaw), pitch: r(this.pitch), onGround: this.onGround, start: this.start, moved: r(this.moved), play: this.play, look: this.lookNow(), fov: this.fov, menu: this.menu, swimming: this.player.swimming, hand: this.hand, sprinting: this.sprinting, fastFly: this.sprinting && this.player.mode === "fly", ground: this.ground !== null && Number.isFinite(this.ground) ? r(this.ground) : null };
  }
}
