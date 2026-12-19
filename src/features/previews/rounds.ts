import { toWorkspace } from "@/features/models/float/open";

export const wildlife = ["spider_orb","mammoth_r3_t1","croc_r1_t1","titanoboa_r1_t1","crab2_spidercrab"] as const;
export type Round = "rounds" | "wounds" | "current" | typeof wildlife[number];
let waiting: Round | null = null;
export function requestRound(round: Round) {
  waiting = round;
  toWorkspace();
  window.dispatchEvent(new Event("builder-round"));
}
export function takeRound() {
  const round = waiting;
  waiting = null;
  return round;
}
