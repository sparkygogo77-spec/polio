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
    pose: (id: string) => live.get(id)?.stage.cameraPose() ?? null,
    pan: (id: string, dx: number, dy: number) => live.get(id)?.stage.pan(dx, dy),
  };
}
