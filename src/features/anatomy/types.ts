export type AnatomySystem =
  | "integumentary"
  | "muscular"
  | "skeletal"
  | "arterial"
  | "venous"
  | "pulmonary"
  | "cns"
  | "peripheral"
  | "autonomic"
  | "organ"
  | "lymphatic";

export type AnatomyLayerDepth = 0 | 1 | 2 | 3 | 4 | 5;

export interface AnatomyLayerMeta {
  depth: AnatomyLayerDepth;
  label: string;
  shortLabel: string;
  description: string;
}

export const ANATOMY_LAYERS: readonly AnatomyLayerMeta[] = [
  {
    depth: 0,
    label: "Skin & Superficial Fascia",
    shortLabel: "Skin",
    description:
      "Outer epidermis, dermis, subcutaneous fat, and superficial fascial sheets protecting every region.",
  },
  {
    depth: 1,
    label: "Superficial Skeletal Muscle",
    shortLabel: "Superficial Muscle",
    description:
      "Outer voluntary skeletal muscle layers generating posture, expression, breathing mechanics, and limb movement.",
  },
  {
    depth: 2,
    label: "Deep Muscle & Skeleton Shell",
    shortLabel: "Deep Muscle & Bone",
    description:
      "Deep stabilizer muscles, diaphragm, skull, vertebral column, thoracic cage, pelvis, and limb bones.",
  },
  {
    depth: 3,
    label: "Organs, Vessels & Lymphatics",
    shortLabel: "Organs & Vessels",
    description:
      "Internal visceral organs, systemic arteries and veins, pulmonary circulation, and lymphatic drainage channels.",
  },
  {
    depth: 4,
    label: "Deep Nerves & Central Nervous System",
    shortLabel: "Nerves & CNS",
    description:
      "Brain, brainstem, spinal cord, cranial nerves, peripheral nerve trunks, and autonomic visceral plexuses.",
  },
  {
    depth: 5,
    label: "Deepest Core Reference",
    shortLabel: "Core",
    description:
      "Deep midline neurovascular core structures revealed at maximum peel-back depth.",
  },
];

export type AnatomyRegion =
  | "head_neck"
  | "thorax"
  | "abdomen_pelvis"
  | "upper_limb"
  | "lower_limb"
  | "spine_trunk";

export type AnatomyShapeKind =
  | "tube"
  | "organ"
  | "bone"
  | "muscle"
  | "shell"
  | "node_chain";

export interface AnatomySource {
  title: string;
  publisher: string;
  url: string;
  note?: string;
}

export type AnatomyOrganShapeKind =
  | "heart"
  | "brain"
  | "lung_left"
  | "lung_right"
  | "liver"
  | "stomach"
  | "kidney_left"
  | "kidney_right"
  | "spine"
  | "ribcage"
  | "skull"
  | "pelvis"
  | "sternum"
  | "clavicle"
  | "scapula"
  | "femur"
  | "humerus"
  | "muscle_sheet"
  | "skin_shell"
  | "trachea"
  | "diaphragm"
  | "pancreas"
  | "spleen"
  | "gallbladder"
  | "intestines"
  | "bladder"
  | "thymus"
  | "lymph_nodes"
  | "vertebra"
  | "hand_bones"
  | "foot_bones"
  | "thyroid"
  | "adrenal"
  | "hippocampus"
  | "corpus_callosum"
  | "ventricles"
  | "larynx"
  | "pelvic_floor"
  | "muscle_fusiform"
  | "cranial_nerve_root"
  | "eye_globe"
  | "inner_ear"
  | "joint_capsule"
  | "heart_chamber";

/** Which broad trunk muscle a `muscle_sheet` is. Its outline lives in trunkMuscles.ts, the shoulder cap's in wrapMuscles.ts. */
export type TrunkSheet = "pectoralis" | "rectus" | "trapezius" | "latissimus";

export interface AnatomyOrganShape {
  kind: AnatomyOrganShapeKind;
  center: [number, number, number];
  scale: [number, number, number];
  rotation?: [number, number, number];
  sheet?: TrunkSheet | "deltoid";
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
  clinicalImpact?: string;
  funFact: string;
  researchSectionId: string;
  researchKey?: string;
  histology?: string;
  biologyTopics?: string[];
  bloodSupply?: string;
  innervation?: string;
  originInsertion?: string;
  articulations?: string;
  sources: AnatomySource[];
  organShape?: AnatomyOrganShape;
  layerDepth?: AnatomyLayerDepth;
  shapeKind?: AnatomyShapeKind;
}

export type BodyShellMode = "xray" | "matte" | "wireframe" | "hidden";

export type AnatomyViewMode =
  | "xray"
  | "ct_slice"
  | "peel"
  | "solid"
  | "wireframe";

export interface AnatomySliceState {
  enabled: boolean;
  axialY: number;
  sagittalX: number;
  coronalZ: number;
}

export interface AnatomyPhysiologyState {
  bpm: number;
  breathsPerMin: number;
  flowSpeed: number;
  showPulses: boolean;
  paused: boolean;
}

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
  layerDepth: AnatomyLayerDepth;
}

export const SYSTEM_META: Record<AnatomySystem, SystemMeta> = {
  integumentary: {
    id: "integumentary",
    label: "Skin & Superficial Fascia",
    shortLabel: "Skin & Fascia",
    color: "#d4a373",
    accentHex: "#e9c49a",
    description:
      "The body's outermost protective barrier—epidermis, dermis, subcutaneous cushioning, and fibrous fascial sheets that regulate heat, sense touch, and shield underlying tissues.",
    researchSectionId: "integumentary-barrier",
    layerDepth: 0,
  },
  muscular: {
    id: "muscular",
    label: "Skeletal Muscles & Tendons",
    shortLabel: "Muscles",
    color: "#c84b31",
    accentHex: "#e06d53",
    description:
      "Superficial and deep striated skeletal muscles plus major tendons that pull across joints to power breathing, posture, balance, facial expression, and movement.",
    researchSectionId: "musculoskeletal-mechanics",
    layerDepth: 1,
  },
  skeletal: {
    id: "skeletal",
    label: "Skeletal System & Joints",
    shortLabel: "Skeleton",
    color: "#e2e8f0",
    accentHex: "#f8fafc",
    description:
      "The adult 206-bone living framework—cranium, spine, ribcage, shoulder girdle, pelvis, and limb bones—providing structural armor, leverage, mineral storage, and blood-cell marrow.",
    researchSectionId: "skeletal-architecture",
    layerDepth: 2,
  },
  arterial: {
    id: "arterial",
    label: "Systemic Arteries",
    shortLabel: "Arteries",
    color: "#ef4444",
    accentHex: "#f87171",
    description:
      "High-pressure muscular and elastic vessels carrying oxygen-rich blood from the left ventricle out to every organ, muscle, and limb.",
    researchSectionId: "systemic-arterial-tree",
    layerDepth: 3,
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
    layerDepth: 3,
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
    layerDepth: 3,
  },
  organ: {
    id: "organ",
    label: "Major Organs & Landmarks",
    shortLabel: "Organs",
    color: "#ec4899",
    accentHex: "#f472b6",
    description:
      "Core internal organs—heart, lungs, brain, liver, stomach, kidneys, digestive tract, spleen, pancreas, and bladder—performing life-sustaining physiology.",
    researchSectionId: "organ-landmarks",
    layerDepth: 3,
  },
  lymphatic: {
    id: "lymphatic",
    label: "Lymphatic & Immune Network",
    shortLabel: "Lymphatics",
    color: "#84cc16",
    accentHex: "#a3e635",
    description:
      "One-way drainage vessels, lymph node clusters, thoracic duct, thymus, and spleen that recycle interstitial fluid, absorb dietary fats, and screen for pathogens.",
    researchSectionId: "lymphatic-immune-system",
    layerDepth: 3,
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
    layerDepth: 4,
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
    layerDepth: 4,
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
    layerDepth: 4,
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
