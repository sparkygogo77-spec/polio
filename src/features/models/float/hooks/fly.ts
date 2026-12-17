/** 🧩 STAGESPLIT: window.__floatModels hooks for the camera: fly or walk, keys held, land, follow, its pose, spin and pan. Moved out of FloatModels.tsx unchanged. */
import type { HookCtx } from "../FloatModels";

export function flyHooks(c: HookCtx) {
  const { live } = c;
  return {
    spin: (id: string, deg: number) => live.get(id)?.stage.spin(deg),
    camera: (id: string) => live.get(id)?.stage.cameraInfo() ?? null,
    follow: (id: string, code: "1P" | "3P-BACK" | "3P-FRONT" | null) => live.get(id)?.stage.setFollow(code),
    /* 🦅 PLAYIN (tests/playin-live.mjs): fly or walk from the camera, keys held, land, the camera now. */
    fly: (id: string, mode?: "fly" | "walk") => live.get(id)?.stage.fly(mode) ?? false,
    land: (id: string, back?: boolean) => live.get(id)?.stage.land(back) ?? false,
    flyState: (id: string) => live.get(id)?.stage.flyState() ?? null,
    flyKeys: (id: string, keys: string[], speed?: number) => { const f = live.get(id)?.stage.flyer; if (!f) return false; f.held = new Set(keys); if (speed) f.speed = speed; live.get(id)?.stage.rest(false); return true; },
    /* 🎬 ANIMPLAY (tests/animplay-live.mjs): Play in the sandbox: view, hand, rings, mouse mode. */
    playState: (id: string) => live.get(id)?.stage.playState() ?? null,
    playFov: (id: string, v: number) => live.get(id)?.stage.setPlayFov(v) ?? null,
    playRings: (id: string, on: boolean) => live.get(id)?.stage.setPlayRings(on),
    /* ✋ PLAYHAND (tests/playhand-live.mjs): the hand, item and blocks; a hotbar key; the mouse buttons; where you look. */
    charge: (id: string) => live.get(id)?.stage.chargeRig()?.state() ?? null,
    chargeButton: (id: string, down: boolean) => { const st = live.get(id)?.stage; const took = st?.chargeRig()?.button(down) ?? false; st?.rest(false); return took; },
    playHand: (id: string) => live.get(id)?.stage.playHand() ?? null,
    playSlot: (id: string, i: number) => live.get(id)?.stage.playKit()?.slot(i) ?? null,
    playAttack: (id: string, down: boolean) => { const st = live.get(id)?.stage; st?.playKit()?.attack(down); st?.rest(false); return !!st; },
    playUse: (id: string) => { const st = live.get(id)?.stage, f = st?.flyer; return f ? st!.playKit()?.use({ x: f.player.x, feet: f.player.y - 1.62, z: f.player.z }) ?? false : false; },
    /* 🔫 GUN1911B (tests/gun1911b-live.mjs): hold or let go of the right button with a gun in hand (aim down the sights), and the gun's keys. */
    playAim: (id: string, on: boolean) => { const st = live.get(id)?.stage, k = st?.playKit(); if (!k) return false; if (on) { const f = st!.flyer; if (f) k.use({ x: f.player.x, feet: f.player.y - 1.62, z: f.player.z }); } else k.useUp(); st!.rest(false); return true; },
    /* 💥 BLAST96 (tests/blast96-live.mjs): fire as another gun's family (its kicks, pellets, energy), and forget all damage and pieces. */
    playGunAs: (id: string, name: string | null) => { const k = live.get(id)?.stage.playKit(); if (!k) return false; k.gun.as = name; return true; },
    playShredReset: (id: string) => { const st = live.get(id)?.stage, k = st?.playKit(); if (!k) return false; k.gun.resetShred(); st!.rest(false); return true; },
    playKey: (id: string, code: string) => { const st = live.get(id)?.stage; const took = st?.playKit()?.key(code) ?? false; st?.rest(false); return took; },
    playLook: (id: string, yaw: number, pitch: number) => { const f = live.get(id)?.stage.flyer; if (!f) return false; f.player.yaw = yaw; f.player.pitch = pitch; live.get(id)?.stage.rest(false); return true; },
    playPlace: (id: string, x: number, y: number, z: number, yaw: number, pitch: number) => { const f = live.get(id)?.stage.flyer; if (!f) return false; f.player.place(x, y, z, yaw, pitch); live.get(id)?.stage.rest(false); return true; },
    playTurn: (id: string, dx: number, dy: number) => { const f = live.get(id)?.stage.flyer; if (!f) return false; f.player.look(dx, dy); live.get(id)?.stage.rest(false); return true; },
    pose: (id: string) => live.get(id)?.stage.cameraPose() ?? null,
    /* 🎥 SANDCAM (tests/sandcam-live.mjs): the camera against bodies, blocks and ground, and the creature in view. */
    camCheck: (id: string) => live.get(id)?.stage.cameraCheck() ?? null,
    pan: (id: string, dx: number, dy: number) => live.get(id)?.stage.pan(dx, dy),
  };
}
