export type AnatomySystem =
  | "arterial"
  | "venous"
  | "pulmonary"
  | "cns"
  | "peripheral"
  | "autonomic"
  | "organ";

export type AnatomyRegion =
  | "head_neck"
  | "thorax"
  | "abdomen_pelvis"
  | "upper_limb"
  | "lower_limb"
  | "spine_trunk";

export interface AnatomySource {
  title: string;
  publisher: string;
  url: string;
  note?: string;
}

export interface AnatomyOrganShape {
  kind:
    | "heart"
    | "brain"
    | "lung_left"
    | "lung_right"
    | "liver"
    | "stomach"
    | "kidney_left"
    | "kidney_right"
    | "spine"
    | "ribcage";
  center: [number, number, number];
  scale: [number, number, number];
  rotation?: [number, number, number];
}

export interface AnatomyStructure {
  id: string;
  name: string;
  latinName: string;
  system: AnatomySystem;
  subsystem: string;
  region: AnatomyRegion;
  color: string;
  radiusMm: number;
  points: [number, number, number][];
  flowDirection: 1 | -1 | 0;
  signalOrFlowSpeed?: string;
  whatItDoes: string;
  pathwaySummary: string;
  connectedTo: string[];
  clinicalRelevance: string;
  funFact: string;
  researchSectionId: string;
  sources: AnatomySource[];
  organShape?: AnatomyOrganShape;
}

export type BodyShellMode = "xray" | "matte" | "wireframe" | "hidden";

export type CameraPresetId =
  | "full_body"
  | "head_brain"
  | "heart_thorax"
  | "abdomen_pelvis"
  | "arm_plexus"
  | "leg_sciatic";

export interface CameraPreset {
  id: CameraPresetId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

export interface BodySegmentSpec {
  id: string;
  part:
    | "head"
    | "neck"
    | "torso"
    | "pelvis"
    | "upper_arm_l"
    | "forearm_l"
    | "hand_l"
    | "upper_arm_r"
    | "forearm_r"
    | "hand_r"
    | "thigh_l"
    | "shin_l"
    | "foot_l"
    | "thigh_r"
    | "shin_r"
    | "foot_r";
  from: [number, number, number];
  to: [number, number, number];
  radiusTop: number;
  radiusBottom: number;
  scaleZ?: number;
  scaleX?: number;
}

export interface SystemMeta {
  id: AnatomySystem;
  label: string;
  shortLabel: string;
  color: string;
  accentHex: string;
  description: string;
  researchSectionId: string;
}

export const SYSTEM_META: Record<AnatomySystem, SystemMeta> = {
  arterial: {
    id: "arterial",
    label: "Systemic Arteries",
    shortLabel: "Arteries",
    color: "#ef4444",
    accentHex: "#f87171",
    description:
      "High-pressure muscular and elastic vessels carrying oxygen-rich blood from the left ventricle out to every organ, muscle, and limb.",
    researchSectionId: "systemic-arterial-tree",
  },
  venous: {
    id: "venous",
    label: "Systemic Veins",
    shortLabel: "Veins",
    color: "#3b82f6",
    accentHex: "#60a5fa",
    description:
      "Low-pressure valved vessels returning oxygen-depleted blood from tissues back toward the right atrium of the heart.",
    researchSectionId: "systemic-venous-return",
  },
  pulmonary: {
    id: "pulmonary",
    label: "Pulmonary Circuit",
    shortLabel: "Pulmonary",
    color: "#a855f7",
    accentHex: "#c084fc",
    description:
      "The dedicated lung loop that sends deoxygenated blood from the right ventricle to the alveoli for gas exchange and returns freshly oxygenated blood to the left atrium.",
    researchSectionId: "pulmonary-circuit",
  },
  cns: {
    id: "cns",
    label: "Central Nervous System",
    shortLabel: "CNS",
    color: "#f59e0b",
    accentHex: "#fbbf24",
    description:
      "The brain, brainstem, and spinal cord—the body's high-speed command center for thought, sensation, reflexes, and coordinated movement.",
    researchSectionId: "central-nervous-system",
  },
  peripheral: {
    id: "peripheral",
    label: "Peripheral Nerves",
    shortLabel: "PNS",
    color: "#eab308",
    accentHex: "#facc15",
    description:
      "Cranial and spinal nerve trunks branching from the CNS to deliver motor commands to skeletal muscles and carry sensory feedback back to the spine and brain.",
    researchSectionId: "peripheral-nerves",
  },
  autonomic: {
    id: "autonomic",
    label: "Autonomic Nervous System",
    shortLabel: "Autonomic",
    color: "#10b981",
    accentHex: "#34d399",
    description:
      "Sympathetic and parasympathetic pathways regulating involuntary functions including heart rate, blood pressure, breathing, digestion, and pupil size.",
    researchSectionId: "autonomic-nervous-system",
  },
  organ: {
    id: "organ",
    label: "Major Organs & Landmarks",
    shortLabel: "Organs",
    color: "#ec4899",
    accentHex: "#f472b6",
    description:
      "Key visceral and skeletal reference landmarks—heart, lungs, brain, liver, stomach, kidneys, spine, and ribcage—anchoring every vascular and neural pathway in 3D space.",
    researchSectionId: "organ-landmarks",
  },
};

export const CAMERA_PRESETS: CameraPreset[] = [
  {
    id: "full_body",
    label: "Full Body",
    position: [0, 1.02, 2.55],
    target: [0, 0.90, 0],
  },
  {
    id: "head_brain",
    label: "Head & Brain",
    position: [0.24, 1.63, 0.62],
    target: [0, 1.60, 0],
  },
  {
    id: "heart_thorax",
    label: "Heart & Thorax",
    position: [0.18, 1.32, 0.78],
    target: [0.02, 1.26, 0.02],
  },
  {
    id: "abdomen_pelvis",
    label: "Abdomen & Pelvis",
    position: [0.12, 1.06, 0.88],
    target: [0, 1.02, 0],
  },
  {
    id: "arm_plexus",
    label: "Upper Limb",
    position: [0.58, 1.24, 0.78],
    target: [0.26, 1.12, 0.01],
  },
  {
    id: "leg_sciatic",
    label: "Lower Limb",
    position: [0.24, 0.56, 1.12],
    target: [0.06, 0.48, 0],
  },
];
