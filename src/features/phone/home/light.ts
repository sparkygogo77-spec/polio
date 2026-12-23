/** 📱 PHONEBUILD: the Builder's own model view, drawn lighter on a phone: fewer pixels, a quarter of the shadow picture, sharpness given up before frames. */
import type { ModelStage } from "../../models/viewer";
import { Pace } from "../../models/engine/sun";

/** The most pixels a phone point is drawn with, and the frames a second it gives sharpness up for. */
export const PHONE_SHARP = 1.5, PHONE_FPS = 45, PHONE_SHADOW = 1024;
export function lighten(stage: ModelStage) {
  stage.pace = new Pace(Math.min(PHONE_SHARP, window.devicePixelRatio || 1), 0.5, 1000 / PHONE_FPS);
  /* 🧾 C122: a change of screen or zoom asks for up to 2 (engine/lifecycle.ts); the phone's view stays at its own most. */
  stage.pace.cap = PHONE_SHARP;
  stage.renderer.setPixelRatio(stage.pace.ratio);
  const s = stage.sun.light.shadow;
  s.mapSize.set(PHONE_SHADOW, PHONE_SHADOW);
  s.map?.dispose();
  s.map = null;
  (stage.sun as { mapSize: number }).mapSize = PHONE_SHADOW;
  stage.resize();
  stage.dirty = true;
}
