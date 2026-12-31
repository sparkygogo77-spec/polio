/**
 * One research document per anatomy structure and one per body system, built from the anatomy catalog when it is asked for, so every
 * body part opens in its own floating tab. No React or DOM: Node tests import it directly.
 *
 * `live.ts` loads this file with `import()` only, because it pulls in the whole anatomy catalog.
 *
 * In a part's document, only what the catalog says is written. A field the catalog lacks has no section, and a part's sources are
 * listed for the part as a whole: the catalog does not say which sentence each one backs, so no claim cites them.
 */
import {
  ANATOMY_LAYERS,
  REGION_LABELS,
  SYSTEM_META,
  getConnectedStructures,
  getStructureById,
  getStructureLayerDepth,
  getStructureResearchProfile,
  getStructuresBySystem,
  getSubsystemsForSystem,
  type AnatomyStructure,
  type AnatomySystem,
} from "../anatomy/catalog.ts";
import { readDoc, type ResearchDoc } from "./format.ts";

/** `live.ts` repeats this prefix, so it can tell a profile id without loading this file. */
export const ANATOMY_PROFILE_PREFIX = "anatomy-structure-";

/** Fixed, so a part's document never looks newly changed. */
const WRITTEN_AT = Date.UTC(2026, 11, 26);

/** Keyed by structure id, not `researchKey`: many parts (left/right pairs mostly) share a researchKey. */
export const anatomyProfileId = (structureId: string): string => ANATOMY_PROFILE_PREFIX + structureId;

export const isAnatomyProfileId = (id: string): boolean => id.startsWith(ANATOMY_PROFILE_PREFIX);

/** The texts that are there, trimmed, without repeats, one paragraph each. */
const paragraphs = (...texts: (string | null | undefined)[]): string =>
  [...new Set(texts.map((t) => t?.trim()).filter(Boolean))].join("\n\n");

const labelled = (label: string, text: string | null): string | null => (text ? `${label}: ${text}` : null);

/** Connected parts, one paragraph per body system. */
function connectedText(structureId: string): string {
  const bySystem = new Map<string, string[]>();
  for (const part of getConnectedStructures(structureId)) {
    const system = SYSTEM_META[part.system].label;
    bySystem.set(system, [...(bySystem.get(system) ?? []), part.name]);
  }
  return [...bySystem].map(([system, names]) => `${system}: ${names.join(", ")}.`).join("\n\n");
}

/** System, region, layer and size: the figures the 3D page shows for the part. */
function quickFacts(part: AnatomyStructure): string {
  const depth = getStructureLayerDepth(part);
  return [
    `System: ${SYSTEM_META[part.system].label}`,
    `Region: ${REGION_LABELS[part.region]}`,
    `Layer: ${depth} of ${ANATOMY_LAYERS.length - 1}, ${ANATOMY_LAYERS[depth]?.label ?? ""}`,
    `Size: ${part.radiusMm.toFixed(1)} mm radius in the 3D model`,
  ].join(" · ");
}

function build(part: AnatomyStructure): ResearchDoc | null {
  const profile = getStructureResearchProfile(part);
  const sections = [
    { id: "quick-facts", heading: "Quick facts", body: quickFacts(part) },
    { id: "what-it-does", heading: "What it does", body: paragraphs(part.whatItDoes, part.pathwaySummary) },
    { id: "tissue", heading: "Tissue", body: paragraphs(profile.histology) },
    { id: "blood-supply", heading: "Blood supply", body: paragraphs(profile.bloodSupply) },
    { id: "nerve-supply", heading: "Nerve supply", body: paragraphs(profile.innervation) },
    {
      id: "attachments-joints",
      heading: "Attachments and joints",
      body: paragraphs(labelled("Origin and insertion", profile.originInsertion), labelled("Joints", profile.articulations)),
    },
    { id: "clinical", heading: "Clinical", body: paragraphs(part.clinicalImpact, part.clinicalRelevance) },
    { id: "connected-parts", heading: "Connected parts", body: connectedText(part.id) },
    { id: "fun-fact", heading: "Fun fact", body: paragraphs(part.funFact) },
    { id: "worth-looking-up", heading: "Worth looking up", body: paragraphs(...profile.biologyTopics) },
  ].filter((s) => s.body);

  return readDoc({
    version: 1,
    kind: "report",
    id: anatomyProfileId(part.id),
    title: part.name,
    subject: SYSTEM_META[part.system].label,
    question: `${part.latinName} · ${part.subsystem}`,
    status: "done",
    startedAt: WRITTEN_AT,
    updatedAt: WRITTEN_AT,
    sections: sections.map((s) => ({ ...s, status: "done", claims: [] })),
    sources: part.sources
      .filter((s) => s.url.startsWith("https://"))
      .map((s, i) => ({ id: `s${i + 1}`, title: s.title, url: s.url, publisher: s.publisher, note: s.note })),
    next: profile.biologyTopics.map((topic) => ({
      question: `${part.name}: ${topic}`,
      why: "A biology topic listed for this part.",
    })),
  });
}

const built = new Map<string, ResearchDoc>();

/** The document for a profile id, the same object on every read; null when no such part exists. */
export function anatomyProfileDoc(id: string): ResearchDoc | null {
  const kept = built.get(id);
  if (kept) return kept;
  const part = isAnatomyProfileId(id) ? getStructureById(id.slice(ANATOMY_PROFILE_PREFIX.length)) : undefined;
  const doc = part ? build(part) : null;
  if (doc) built.set(id, doc);
  return doc;
}

/* ── One document per body system ─────────────────────────────────────────── */

/** `live.ts` repeats this prefix too. */
export const ANATOMY_SYSTEM_PREFIX = "anatomy-system-";

const SYSTEMS_WRITTEN_AT = Date.UTC(2026, 11, 30);

export const anatomySystemId = (system: AnatomySystem): string => ANATOMY_SYSTEM_PREFIX + system;

const OPENSTAX = "https://openstax.org/books/anatomy-and-physiology-2e/pages/";

/** Titles are the pages' own, checked against OpenStax and NCBI on 30 Dec 2026. Check a new one the same way: a wrong
    NBK number still opens a real article, only about something else. */
const SYSTEM_SOURCES = {
  skinLayers: { title: "5.1 Layers of the Skin", url: OPENSTAX + "5-1-layers-of-the-skin", publisher: "OpenStax Anatomy and Physiology 2e" },
  skinJobs: { title: "5.3 Functions of the Integumentary System", url: OPENSTAX + "5-3-functions-of-the-integumentary-system", publisher: "OpenStax Anatomy and Physiology 2e" },
  skinIll: { title: "5.4 Diseases, Disorders, and Injuries of the Integumentary System", url: OPENSTAX + "5-4-diseases-disorders-and-injuries-of-the-integumentary-system", publisher: "OpenStax Anatomy and Physiology 2e" },
  epidermis: { title: "Anatomy, Skin (Integument), Epidermis", url: "https://www.ncbi.nlm.nih.gov/books/NBK470464/", publisher: "NCBI StatPearls" },
  integument: { title: "Physiology, Integument", url: "https://www.ncbi.nlm.nih.gov/books/NBK554386/", publisher: "NCBI StatPearls" },
  skinTissue: { title: "Histology, Skin", url: "https://www.ncbi.nlm.nih.gov/books/NBK537325/", publisher: "NCBI StatPearls" },
  muscle: { title: "10.2 Skeletal Muscle", url: OPENSTAX + "10-2-skeletal-muscle", publisher: "OpenStax Anatomy and Physiology 2e" },
  contraction: { title: "10.3 Muscle Fiber Contraction and Relaxation", url: OPENSTAX + "10-3-muscle-fiber-contraction-and-relaxation", publisher: "OpenStax Anatomy and Physiology 2e" },
  muscleAnatomy: { title: "Anatomy, Skeletal Muscle", url: "https://www.ncbi.nlm.nih.gov/books/NBK537236/", publisher: "NCBI StatPearls" },
  muscleTissue: { title: "Histology, Muscle", url: "https://www.ncbi.nlm.nih.gov/books/NBK537195/", publisher: "NCBI StatPearls" },
  boneJobs: { title: "6.1 The Functions of the Skeletal System", url: OPENSTAX + "6-1-the-functions-of-the-skeletal-system", publisher: "OpenStax Anatomy and Physiology 2e" },
  boneStructure: { title: "6.3 Bone Structure", url: OPENSTAX + "6-3-bone-structure", publisher: "OpenStax Anatomy and Physiology 2e" },
  boneHealth: { title: "6.6 Exercise, Nutrition, Hormones, and Bone Tissue", url: OPENSTAX + "6-6-exercise-nutrition-hormones-and-bone-tissue", publisher: "OpenStax Anatomy and Physiology 2e" },
  bones: { title: "Anatomy, Bones", url: "https://www.ncbi.nlm.nih.gov/books/NBK537199/", publisher: "NCBI StatPearls" },
  remodeling: { title: "Physiology, Bone Remodeling", url: "https://www.ncbi.nlm.nih.gov/books/NBK499863/", publisher: "NCBI StatPearls" },
  vessels: { title: "20.1 Structure and Function of Blood Vessels", url: OPENSTAX + "20-1-structure-and-function-of-blood-vessels", publisher: "OpenStax Anatomy and Physiology 2e" },
  flow: { title: "20.2 Blood Flow, Blood Pressure, and Resistance", url: OPENSTAX + "20-2-blood-flow-blood-pressure-and-resistance", publisher: "OpenStax Anatomy and Physiology 2e" },
  arteries: { title: "Anatomy, Arteries", url: "https://www.ncbi.nlm.nih.gov/books/NBK547743/", publisher: "NCBI StatPearls" },
  resistance: { title: "Physiology, Peripheral Vascular Resistance", url: "https://www.ncbi.nlm.nih.gov/books/NBK538308/", publisher: "NCBI StatPearls" },
  armVeins: { title: "Anatomy, Shoulder and Upper Limb, Veins", url: "https://www.ncbi.nlm.nih.gov/books/NBK546676/", publisher: "NCBI StatPearls" },
  cvp: { title: "Physiology, Central Venous Pressure", url: "https://www.ncbi.nlm.nih.gov/books/NBK519493/", publisher: "NCBI StatPearls" },
  dvt: { title: "Deep Venous Thrombosis", url: "https://www.ncbi.nlm.nih.gov/books/NBK507708/", publisher: "NCBI StatPearls" },
  airways: { title: "22.1 Organs and Structures of the Respiratory System", url: OPENSTAX + "22-1-organs-and-structures-of-the-respiratory-system", publisher: "OpenStax Anatomy and Physiology 2e" },
  lung: { title: "Physiology, Lung", url: "https://www.ncbi.nlm.nih.gov/books/NBK545177/", publisher: "NCBI StatPearls" },
  lungFlow: { title: "Physiology, Pulmonary Circulatory System", url: "https://www.ncbi.nlm.nih.gov/books/NBK525948/", publisher: "NCBI StatPearls" },
  lungTissue: { title: "Histology, Lung", url: "https://www.ncbi.nlm.nih.gov/books/NBK534789/", publisher: "NCBI StatPearls" },
  brain: { title: "13.2 The Central Nervous System", url: OPENSTAX + "13-2-the-central-nervous-system", publisher: "OpenStax Anatomy and Physiology 2e" },
  nervous: { title: "12.2 Nervous Tissue", url: OPENSTAX + "12-2-nervous-tissue", publisher: "OpenStax Anatomy and Physiology 2e" },
  cnsAnatomy: { title: "Anatomy, Central Nervous System", url: "https://www.ncbi.nlm.nih.gov/books/NBK542179/", publisher: "NCBI StatPearls" },
  myelin: { title: "Histology, Myelin", url: "https://www.ncbi.nlm.nih.gov/books/NBK541009/", publisher: "NCBI StatPearls" },
  pns: { title: "13.4 The Peripheral Nervous System", url: OPENSTAX + "13-4-the-peripheral-nervous-system", publisher: "OpenStax Anatomy and Physiology 2e" },
  spinalNerves: { title: "Neuroanatomy, Spinal Nerves", url: "https://www.ncbi.nlm.nih.gov/books/NBK542218/", publisher: "NCBI StatPearls" },
  ansDivisions: { title: "15.1 Divisions of the Autonomic Nervous System", url: OPENSTAX + "15-1-divisions-of-the-autonomic-nervous-system", publisher: "OpenStax Anatomy and Physiology 2e" },
  ansReflexes: { title: "15.2 Autonomic Reflexes and Homeostasis", url: OPENSTAX + "15-2-autonomic-reflexes-and-homeostasis", publisher: "OpenStax Anatomy and Physiology 2e" },
  ansAnatomy: { title: "Anatomy, Autonomic Nervous System", url: "https://www.ncbi.nlm.nih.gov/books/NBK539845/", publisher: "NCBI StatPearls" },
  ansJobs: { title: "Physiology, Autonomic Nervous System", url: "https://www.ncbi.nlm.nih.gov/books/NBK538516/", publisher: "NCBI StatPearls" },
  heartWall: { title: "19.1 Heart Anatomy", url: OPENSTAX + "19-1-heart-anatomy", publisher: "OpenStax Anatomy and Physiology 2e" },
  gut: { title: "23.1 Overview of the Digestive System", url: OPENSTAX + "23-1-overview-of-the-digestive-system", publisher: "OpenStax Anatomy and Physiology 2e" },
  hormones: { title: "17.1 An Overview of the Endocrine System", url: OPENSTAX + "17-1-an-overview-of-the-endocrine-system", publisher: "OpenStax Anatomy and Physiology 2e" },
  heartTissue: { title: "Histology, Heart", url: "https://www.ncbi.nlm.nih.gov/books/NBK545143/", publisher: "NCBI StatPearls" },
  digestion: { title: "Physiology, Digestion", url: "https://www.ncbi.nlm.nih.gov/books/NBK544242/", publisher: "NCBI StatPearls" },
  kidneys: { title: "Anatomy, Abdomen and Pelvis: Kidneys", url: "https://www.ncbi.nlm.nih.gov/books/NBK482385/", publisher: "NCBI StatPearls" },
  lymph: { title: "21.1 Anatomy of the Lymphatic and Immune Systems", url: OPENSTAX + "21-1-anatomy-of-the-lymphatic-and-immune-systems", publisher: "OpenStax Anatomy and Physiology 2e" },
  lymphJobs: { title: "Physiology, Lymphatic System", url: "https://www.ncbi.nlm.nih.gov/books/NBK557833/", publisher: "NCBI StatPearls" },
  nodeTissue: { title: "Histology, Lymph Nodes", url: "https://www.ncbi.nlm.nih.gov/books/NBK559053/", publisher: "NCBI StatPearls" },
} as const;

/** A sentence and the source that says it. */
type Fact = readonly [text: string, source: keyof typeof SYSTEM_SOURCES];

const SYSTEM_BIOLOGY: Record<AnatomySystem, { physiology: Fact[]; histology: Fact[]; clinical: Fact[] }> = {
  integumentary: {
    physiology: [
      ["Skin is the body's largest organ. It is the first barrier against pathogens, ultraviolet light, chemicals and injury.", "epidermis"],
      ["Keratin and glycolipids in the outermost layer limit water loss, and sweat glands release water and salt to cool the body.", "skinJobs"],
      ["The system also makes vitamin D and detects stimuli. It controls temperature by adjusting blood flow near the surface, sweating and body hair.", "integument"],
    ],
    histology: [
      ["Skin has three main layers: the epidermis, the dermis and the hypodermis (fat under the skin).", "skinTissue"],
      ["The epidermis is keratinized stratified squamous epithelium with no blood vessels of its own.", "skinLayers"],
      ["The dermis is a mesh of elastin and collagen fibers made by fibroblasts.", "skinLayers"],
    ],
    clinical: [
      ["Melanoma is uncontrolled growth of melanocytes, the pigment-making cells of the epidermis. It typically develops from a mole.", "skinIll"],
      ["Severe burns and skin cancer can be fatal.", "skinIll"],
    ],
  },
  muscular: {
    physiology: [
      ["Skeletal muscle attaches to bone by tendons, and together they produce body movement.", "muscleAnatomy"],
      ["Contraction starts when calcium ions leave the sarcoplasmic reticulum. It continues while calcium and ATP are available.", "contraction"],
      ["Breaking down ATP also gives off heat, which helps hold body temperature.", "muscle"],
    ],
    histology: [
      ["Each fiber is one long cell with many nuclei, formed when many myoblasts fuse.", "muscle"],
      ["The sarcomere is the working unit. Its ordered actin and myosin filaments give the muscle its stripes.", "muscle"],
      ["A connective tissue sheath, the epimysium, wraps each whole muscle.", "muscle"],
      ["Skeletal muscle is the only muscle type under voluntary control.", "muscleTissue"],
    ],
    clinical: [
      ["Duchenne muscular dystrophy is a progressive weakening of the skeletal muscles.", "contraction"],
      ["Rigor mortis, the stiffness soon after death, comes from the loss of ATP.", "contraction"],
    ],
  },
  skeletal: {
    physiology: [
      ["The skeleton supports the body, allows movement, protects organs, makes blood cells, and stores minerals and fat.", "boneJobs"],
      ["Bone is replaced throughout life: old or damaged bone is resorbed and new bone is laid down.", "remodeling"],
      ["Bone strengthens under more mechanical load and weakens under less. This is Wolff's law.", "remodeling"],
    ],
    histology: [
      ["Compact bone is built from osteons, rings of matrix around a central canal.", "boneStructure"],
      ["Bone tissue has four cell types: osteogenic cells, osteoblasts, osteocytes and osteoclasts.", "boneStructure"],
      ["The periosteum covers the outer surface and carries blood vessels, nerves and lymphatic vessels.", "boneStructure"],
      ["Blood cells are made in red marrow.", "boneJobs"],
    ],
    clinical: [
      ["Osteoporosis is a loss of bone mass, when resorption outpaces formation. It is common with age.", "boneHealth"],
      ["Resistance training slows bone loss from aging.", "boneHealth"],
      ["Bones can break when the force on them is too great.", "bones"],
    ],
  },
  arterial: {
    physiology: [
      ["Arteries carry oxygen, nutrients and hormones to the body's tissues.", "arteries"],
      ["Arteries stretch as the heart pumps blood into them, then recoil once the surge has passed.", "flow"],
      ["Narrowing the vessels raises resistance, and widening them lowers it.", "resistance"],
      ["Halving the radius of an artery or arteriole raises resistance 16 times.", "flow"],
    ],
    histology: [
      ["The wall has three layers: tunica intima, tunica media and tunica externa.", "vessels"],
      ["Compared with veins, arteries have thick walls and small lumens.", "vessels"],
      ["Larger arteries have their own small supply vessels in the outer wall, the vasa vasorum.", "vessels"],
    ],
    clinical: [
      ["In arteriosclerosis the arteries lose their stretch, so pressure and resistance rise.", "flow"],
    ],
  },
  venous: {
    physiology: [
      ["Veins return oxygen-poor blood to the heart, mostly against gravity. One-way valves stop it flowing back.", "armVeins"],
      ["Contracting muscles squeeze the veins, and breathing helps draw blood through the chest and abdomen.", "flow"],
      ["Systemic veins hold about 64 percent of the blood at any moment, so they act as a reservoir.", "vessels"],
      ["Central venous pressure, measured in the vena cava, gives an estimate of right atrial pressure.", "cvp"],
    ],
    histology: [
      ["Veins have the same three wall layers as arteries, with thinner walls and larger lumens.", "vessels"],
      ["Larger veins also have vasa vasorum, small vessels that feed the wall.", "vessels"],
    ],
    clinical: [
      ["Varicose veins are common in the lower limbs, where gravity makes blood pool.", "vessels"],
      ["Deep vein thrombosis is a clot in a deep vein, most often in the legs.", "dvt"],
    ],
  },
  pulmonary: {
    physiology: [
      ["The conducting zone moves air. Gas exchange happens in the respiratory zone, mainly in the alveoli.", "lungTissue"],
      ["Oxygen and carbon dioxide cross the respiratory membrane by simple diffusion. It is about 0.5 micrometers thick.", "airways"],
      ["The diaphragm is the main breathing muscle, driven by the phrenic nerve (C3 to C5).", "lung"],
      ["The pulmonary circulation takes the whole output of the right heart at low pressure and low resistance.", "lungFlow"],
    ],
    histology: [
      ["Respiratory epithelium is pseudostratified ciliated columnar epithelium.", "airways"],
      ["The alveolar wall has type I cells, type II cells and macrophages.", "airways"],
      ["Type II cells make surfactant, which lowers surface tension in the alveoli.", "airways"],
    ],
    clinical: [
      ["Asthma is a common lung condition in both adults and children.", "airways"],
    ],
  },
  cns: {
    physiology: [
      ["The brain and spinal cord receive and integrate sensory information and send out motor commands.", "cnsAnatomy"],
      ["The skull, the meninges and cerebrospinal fluid protect this fragile tissue. The blood-brain barrier limits which substances get in from the blood.", "cnsAnatomy"],
      ["The corpus callosum is the main pathway between the two cerebral hemispheres.", "brain"],
    ],
    histology: [
      ["The cerebral cortex is a continuous outer layer of gray matter. Deeper nuclei lie beneath it.", "brain"],
      ["Myelinated fibers form white matter. Oligodendrocytes make the myelin here.", "myelin"],
      ["Astrocytes support neurons, microglia clear debris, and ependymal cells make cerebrospinal fluid.", "nervous"],
    ],
    clinical: [
      ["Multiple sclerosis is a disease in which myelin is lost.", "nervous"],
      ["Parkinson's disease follows the death of neurons in the substantia nigra.", "brain"],
    ],
  },
  peripheral: {
    physiology: [
      ["There are 31 pairs of spinal nerves: 8 cervical, 12 thoracic, 5 lumbar, 5 sacral and 1 coccygeal.", "spinalNerves"],
      ["Spinal nerves are mixed. They carry sensory, motor and autonomic signals between the spinal cord and the body.", "spinalNerves"],
      ["Cranial nerves attach to the brain and mainly serve the head and neck.", "pns"],
    ],
    histology: [
      ["Epineurium wraps the whole nerve, and perineurium wraps each bundle of axons inside it.", "pns"],
      ["Schwann cells make the myelin of peripheral axons.", "myelin"],
      ["A ganglion is a group of nerve cell bodies outside the central nervous system.", "pns"],
    ],
    clinical: [
      ["Guillain-Barré syndrome is a disease in which peripheral nerves lose myelin.", "nervous"],
    ],
  },
  autonomic: {
    physiology: [
      ["This system works without conscious control. It acts on cardiac muscle, smooth muscle and glands to regulate blood pressure, urination, bowel movements and temperature.", "ansJobs"],
      ["The sympathetic side is known as fight or flight, the parasympathetic side as rest and digest.", "ansJobs"],
      ["At rest, each organ leans toward one side or the other. This is its autonomic tone.", "ansReflexes"],
    ],
    histology: [
      ["Sympathetic and parasympathetic motor pathways use two neurons: one starts in the central nervous system, the next in a peripheral ganglion.", "ansAnatomy"],
      ["Sympathetic outflow leaves the thoracic and lumbar cord. Parasympathetic outflow leaves the brainstem and sacral cord.", "ansDivisions"],
      ["First neurons release acetylcholine. Second neurons mostly release norepinephrine on the sympathetic side and acetylcholine on the parasympathetic side.", "ansDivisions"],
      ["The enteric nervous system is a web-like network that can work on its own.", "ansAnatomy"],
    ],
    clinical: [
      ["Orthostatic hypotension is a drop in blood pressure on standing, felt as dizziness.", "ansReflexes"],
    ],
  },
  organ: {
    physiology: [
      ["The heart sends oxygen-poor blood to the lungs, then sends the oxygen-rich blood that returns to the rest of the body.", "heartTissue"],
      ["Digestion breaks fats, carbohydrates and proteins into molecules small enough to enter the blood.", "digestion"],
      ["The kidneys excrete nitrogen waste, balance electrolytes and acid, help control blood pressure, and make hormones such as erythropoietin.", "kidneys"],
      ["Endocrine hormones travel mainly in the blood and act on cells that have matching receptors.", "hormones"],
    ],
    histology: [
      ["The heart wall has three layers: epicardium, myocardium and endocardium. The myocardium is the thickest.", "heartWall"],
      ["The digestive tract has the same four layers along its length: mucosa, submucosa, muscularis and serosa.", "gut"],
      ["Kidney tissue is divided into cortex and medulla. Its working units are nephrons.", "kidneys"],
    ],
    clinical: [
      ["Peritonitis is inflammation of the peritoneum. It can follow a breach in the wall of the digestive tract.", "gut"],
      ["Preserving kidney function is essential when treating kidney disease.", "kidneys"],
    ],
  },
  lymphatic: {
    physiology: [
      ["It has three main jobs: keeping fluid in balance, absorbing dietary fat and supporting immunity.", "lymphJobs"],
      ["Lymphatic vessels take up fluid from the tissues and return it to the blood. One-way valves keep it moving toward the heart.", "lymph"],
      ["In the small intestine, absorbed fats enter the lacteals as a milky fluid called chyle.", "lymph"],
    ],
    histology: [
      ["Larger lymphatic vessels are built like veins, with three wall layers and valves.", "lymph"],
      ["B cells mature in red bone marrow and T cells mature in the thymus.", "lymph"],
      ["Lymph nodes filter antigens and mount immune responses with lymphocytes and antibodies.", "nodeTissue"],
    ],
    clinical: [
      ["Lymphedema is a build-up of fluid that can have serious medical consequences.", "lymph"],
      ["Lymph nodes can enlarge in infection, autoimmune disease, lymphoma and spreading cancer.", "nodeTissue"],
    ],
  },
};

/** A left and right pair is one name. */
function partNames(parts: AnatomyStructure[]): string[] {
  const names = new Set(parts.map((p) => p.name));
  const out = new Set<string>();
  for (const name of names) {
    const [, side, base] = /^(Left|Right) (.+)$/.exec(name) ?? [];
    const paired = base && names.has(`${side === "Left" ? "Right" : "Left"} ${base}`);
    out.add(paired ? `${base} (left and right)` : name);
  }
  return [...out];
}

function buildSystem(system: AnatomySystem): ResearchDoc | null {
  const meta = SYSTEM_META[system];
  const biology = SYSTEM_BIOLOGY[system];
  const parts = getStructuresBySystem(system);
  const groups = getSubsystemsForSystem(system);
  const keys = [...new Set([...biology.physiology, ...biology.histology, ...biology.clinical].map(([, key]) => key))];
  const cited = (id: string, heading: string, facts: Fact[]) => ({
    id,
    heading,
    body: facts.map(([text]) => text).join("\n\n"),
    claims: facts.map(([text, key]) => ({ text, sources: [`s${keys.indexOf(key) + 1}`] })),
  });
  const sections = [
    {
      id: "overview",
      heading: "Overview",
      body: paragraphs(meta.description, `The 3D body shows ${parts.length} structures of this system in ${groups.length} groups.`),
      claims: [],
    },
    cited("physiology", "How it works", biology.physiology),
    cited("histology", "Tissue", biology.histology),
    cited("clinical", "Clinical", biology.clinical),
    ...groups.map((group) => {
      const inGroup = parts.filter((p) => p.subsystem.trim() === group);
      return {
        id: `group-${group.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`,
        heading: group,
        body: `${inGroup.length} ${inGroup.length === 1 ? "structure" : "structures"}: ${partNames(inGroup).join(", ")}.`,
        claims: [],
      };
    }),
  ];
  return readDoc({
    version: 1,
    kind: "report",
    id: anatomySystemId(system),
    title: meta.label,
    subject: "Body system",
    question: "How does this system work, and which parts belong to it?",
    status: "done",
    startedAt: SYSTEMS_WRITTEN_AT,
    updatedAt: SYSTEMS_WRITTEN_AT,
    sections: sections.map((s) => ({ ...s, status: "done" })),
    sources: keys.map((key, i) => ({ id: `s${i + 1}`, ...SYSTEM_SOURCES[key] })),
  });
}

const systemOf = (id: string): AnatomySystem | undefined =>
  (Object.keys(SYSTEM_BIOLOGY) as AnatomySystem[]).find((system) => anatomySystemId(system) === id);

/** True only for the ids of the 11 real systems. */
export const isAnatomySystemId = (id: string): boolean => systemOf(id) !== undefined;

/** Apart from `built`, so a part id never answers as a system. */
const builtSystems = new Map<string, ResearchDoc>();

/** The document for a system id, the same object on every read; null when no such system exists. */
export function anatomySystemDoc(id: string): ResearchDoc | null {
  const kept = builtSystems.get(id);
  if (kept) return kept;
  const system = systemOf(id);
  const doc = system ? buildSystem(system) : null;
  if (doc) builtSystems.set(id, doc);
  return doc;
}
