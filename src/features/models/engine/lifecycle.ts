import { atRest, onRest } from "@/core/lib/atRest";
import { watchDpr } from "@/core/lib/lateSize";
import type { ModelStage } from "../viewer";
import { environmentFor } from "../stage/kit";
import { rebakeRoom } from "../held/hands";
import { watchInFrame } from "./sun";

/** Only a visible, usable view can advance. Keep the full scene in memory while
 * sleeping, including the editor selection and the current animation pose. */
export function watchStage(stage: ModelStage, host: HTMLElement) {
  const canvas = stage.renderer.domElement;
  let seen = true, lost = stage.renderer.getContext().isContextLost();
  const refresh = () => {
    const active = seen && !lost && (!atRest("still") || stage.onPurpose);
    if (stage.disposed || active === stage.inFrame) return;
    stage.inFrame = active;
    if (active) stage.wakeLoop();
    else stage.loop.stop();
  };
  stage.restAgain = refresh;
  // A turntable left spinning is stopped when idle or out of sight.
  const stopSpin = () => {
    if (!stage.turntable) return;
    stage.turntable = false;
    stage.counts.spinStopped++;
    refresh();
  };
  const unrest = onRest("still", refresh);
  const uncalm = onRest("calm", rest => { if (rest) stopSpin(); });
  const unwatch = watchInFrame(host, on => { seen = on; if (!on) stopSpin(); refresh(); });
  /* Dragged to a screen with other pixels: as sharp as that screen, taken by the next frame. */
  const unpixel = watchDpr((d) => { if (!stage.disposed && stage.pace.limit(Math.min(2, d))) { stage.sizeDue = true; stage.dirty = true; } });
  const lose = (event: Event) => {
    event.preventDefault();
    lost = true;
    refresh();
  };
  const restore = () => {
    if (!lost || stage.disposed) return;
    // Three has restored the renderer before this listener runs.
    const old = stage.kit.env;
    stage.kit.env = environmentFor(stage.renderer, stage.floating);
    if (stage.scene.environment === old) stage.scene.environment = stage.kit.env;
    old.dispose();
    /* What the metal in your hand mirrors was lost with it (only when something was held here). */
    rebakeRoom(stage.renderer)?.then(() => { if (!stage.disposed) stage.dirty = true; }, () => {});
    stage.warmKey = "";
    stage.warming = 0;
    stage.dirty = true;
    lost = false;
    refresh();
  };
  canvas.addEventListener("webglcontextlost", lose);
  canvas.addEventListener("webglcontextrestored", restore);
  refresh();
  return () => {
    unwatch();
    unpixel();
    unrest();
    uncalm();
    canvas.removeEventListener("webglcontextlost", lose);
    canvas.removeEventListener("webglcontextrestored", restore);
  };
}
