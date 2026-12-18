import type { ModelStage } from "../viewer";
import { simulationSteps } from "./loop.ts";
import type { FrameTrace } from "../stage/frameTrace";

/** Advance the simulation separately from presentation. All agents see the same
 * snapshot before anyone moves. The player controller and Zombies already have
 * their own substeps. Animation-only previews keep the source clip's exact time. */
export function advanceSimulation(stage: ModelStage, seconds: number, held: boolean, trace?: FrameTrace) {
  if (held) {
    trace?.phase(0);
    trace?.phase(1);
    return;
  }
  const steps = simulationSteps(seconds, !!stage.world);
  const dt = seconds / steps;
  stage.work.steps += steps;
  for (let i = 0; i < steps; i++) {
    if (stage.mixer) {
      stage.mainBend?.undo();
      stage.mainStitch?.undo();
      stage.mixer.update(dt);
      stage.knitMain();
      stage.dirty = true;
    }
    trace?.phase(0);
    if (stage.world) stage.stepSmart(dt);
    if (stage.life) { stage.stepLife(dt); stage.stepMainTask(dt); stage.stepMainFall(dt); }
    if (stage.guests.length) stage.stepGuests(dt);
    if (stage.world && stage.gen) stage.stepGodwalk(dt);
    trace?.phase(1);
  }
  if (stage.zombieMode?.on) { stage.zombieMode.step(seconds); stage.isDirty = true; }
}
