/**
 * Which section of the Anatomy research paper a body part really belongs to. The paper covers vessels and nerves
 * only, so bones, muscles, skin, organs, lymphatics, senses and glands have no section: the paper opens at its top.
 */
import type { AnatomyStructure, AnatomySystem } from "./types.ts";

export const ANATOMY_REPORT_SECTION_MAP: Readonly<Record<string, string>> = {
  "systemic-arterial-tree": "arterial-system",
  "coronary-circulation": "arterial-system",
  "visceral-and-limb-perfusion": "arterial-system",
  "cerebral-perfusion": "neurovascular-coupling",
  "pulmonary-circuit": "pulmonary-circuit",
  "venous-return-and-valves": "venous-return",
  "systemic-venous-return": "venous-return",
  "hepatic-portal-system": "venous-return",
  "cerebral-venous-drainage": "venous-return",
  "central-nervous-architecture": "central-nervous",
  "central-nervous-system": "central-nervous",
  "spinal-cord-and-reflexes": "central-nervous",
  "cranial-nerve-pathways": "peripheral-nerves",
  "peripheral-somatic-nerves": "peripheral-nerves",
  "peripheral-nerves": "peripheral-nerves",
  "autonomic-regulation": "autonomic-control",
  "autonomic-nervous-system": "autonomic-control",
};

const NOT_IN_PAPER: ReadonlySet<AnatomySystem> = new Set<AnatomySystem>([
  "integumentary", "muscular", "skeletal", "organ", "lymphatic",
]);

export function paperSectionFor(
  part: Pick<AnatomyStructure, "system" | "researchSectionId"> | null | undefined,
): string | undefined {
  if (!part || NOT_IN_PAPER.has(part.system)) return undefined;
  /* The catalog files spinal nerves and dorsal root ganglia with the cord; the paper covers them with the nerves. */
  if (part.researchSectionId === "spinal-cord-and-reflexes" && part.system !== "cns") return "peripheral-nerves";
  return ANATOMY_REPORT_SECTION_MAP[part.researchSectionId];
}
