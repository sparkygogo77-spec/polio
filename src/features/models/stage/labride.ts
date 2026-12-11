/**
 * 🌫 SANDREAL3 (J, 11 Dec: "the first person lab is seperate from the other sandbox, import it into the other sandbox"):
 * the first-person lab's rig (`fplab/stage.ts` LabRig: the held item, the game's arm, the clip, 1st / 3rd person) rides on
 * the creature sandbox's own Play, as it rode on Play's old block world. Same world, creatures, mobs, sky and light; while
 * the lab rides, the sandbox's own hand steps aside (one arm on screen, as in the old world).
 */
import type { PlayHost, PlayRider } from "@/features/fplab/stage";
import { EYE } from "@/features/world/player";
import type { ModelStage } from "../viewer";

const riders = new WeakMap<ModelStage, PlayRider>();

/** What the lab needs from Play, from this sandbox: its scene, camera, the player's feet and look, and the rider slot. */
export function labHost(this: ModelStage): PlayHost {
  const st = this;
  return {
    scene3: st.scene,
    camera: st.camera,
    get player() {
      const f = st.flyer;
      return { pos: f ? ([f.player.x, f.player.y - EYE, f.player.z] as [number, number, number]) : ([0, 0, 0] as [number, number, number]) };
    },
    input: {
      get pitch() { return st.flyer?.player.pitch ?? 0; },
      set pitch(v: number) { if (st.flyer) st.flyer.player.pitch = v; },
    },
    get rider() { return riders.get(st) ?? null; },
    set rider(r: PlayRider | null) { if (r) riders.set(st, r); else riders.delete(st); st.isDirty = true; },
  };
}

/** The lab riding on this sandbox now, if any. */
export function labRider(this: ModelStage): PlayRider | null { return riders.get(this) ?? null; }
