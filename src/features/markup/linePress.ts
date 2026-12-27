/** What a press on the C-Panel's Mark up key does: leave Mark up when it is on; else mark the Builder, or, with Shift, the model in front in the sandbox. */
export function linePress(marking: boolean, shift: boolean, modelInFront: () => boolean): "leave" | "builder" | "model" {
  if (marking) return "leave";
  return shift && modelInFront() ? "model" : "builder";
}
