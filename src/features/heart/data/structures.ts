/**
 * Pure anatomical structure catalog for the 3D 4-chamber cutaway heart.
 * Includes 4 chambers, 4 valves, great vessels, septum/myocardium, coronary arteries,
 * and the SA -> AV -> His -> Purkinje electrical conduction system.
 * Zero DOM, React, or Three.js imports.
 */
import type {
  HeartCameraPreset,
  HeartCameraPresetId,
  HeartSourceCitation,
  HeartStructure,
  HeartStructureCategory,
} from "../types.ts";

const SRC_NHLBI_FLOW: HeartSourceCitation = {
  title: "How the Heart Works — How Blood Flows Through the Heart",
  publisher: "NHLBI / National Institutes of Health",
  url: "https://www.nhlbi.nih.gov/health/heart/blood-flow",
  note: "Authoritative chamber-by-chamber pathway and valve flow overview.",
};

const SRC_NHLBI_BEAT: HeartSourceCitation = {
  title: "How the Heart Works — How the Heart Beats",
  publisher: "NHLBI / National Institutes of Health",
  url: "https://www.nhlbi.nih.gov/health/heart/heart-beats",
  note: "SA node, AV node, Bundle of His, and Purkinje electrical activation cycle.",
};

const SRC_OPENSTAX_ANAT: HeartSourceCitation = {
  title: "Anatomy and Physiology 2e — 19.1 Heart Anatomy",
  publisher: "OpenStax (Rice University)",
  url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/19-1-heart-anatomy",
  note: "Peer-reviewed open textbook covering chambers, valves, septa, and coronary vessels.",
};

const SRC_OPENSTAX_CYCLE: HeartSourceCitation = {
  title: "Anatomy and Physiology 2e — 19.3 Cardiac Cycle",
  publisher: "OpenStax (Rice University)",
  url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/19-3-cardiac-cycle",
  note: "Ventricular filling, isovolumetric phases, ejection, and S1/S2 heart sounds.",
};

const SRC_STATPEARLS_CYCLE: HeartSourceCitation = {
  title: "Physiology, Cardiac Cycle",
  publisher: "NCBI Bookshelf / StatPearls",
  url: "https://www.ncbi.nlm.nih.gov/books/NBK459327/",
  note: "Clinical Wiggers pressure-volume relationships and valve dynamics.",
};

const SRC_STATPEARLS_CONDUCTION: HeartSourceCitation = {
  title: "Anatomy, Thorax, Heart Electrical Conduction System",
  publisher: "NCBI Bookshelf / StatPearls",
  url: "https://www.ncbi.nlm.nih.gov/books/NBK535361/",
  note: "SA node, internodal pathways, AV delay, His bundle, and Purkinje fibers.",
};

export const HEART_CAMERA_PRESETS: readonly HeartCameraPreset[] = [
  {
    id: "anterior_cutaway",
    label: "Anterior Cutaway",
    shortLabel: "Cutaway",
    position: [0.0, 0.35, 7.5],
    target: [0.0, -0.15, 0.0],
    description: "Classic open frontal view revealing all 4 chambers, valves, and blood flow.",
  },
  {
    id: "valves_top",
    label: "Valve Plane (Top)",
    shortLabel: "Valves",
    position: [0.1, 4.9, 2.3],
    target: [0.0, 0.45, 0.0],
    description: "High fibrous-skeleton perspective highlighting tricuspid, mitral, aortic, and pulmonary valves.",
  },
  {
    id: "left_heart",
    label: "Left Heart & Aorta",
    shortLabel: "Left Heart",
    position: [4.6, 0.45, 3.6],
    target: [0.45, 0.15, 0.0],
    description: "High-pressure systemic side showing thick LV myocardium, mitral valve, and aortic arch.",
  },
  {
    id: "conduction_view",
    label: "Conduction System",
    shortLabel: "Conduction",
    position: [-1.8, 0.65, 5.2],
    target: [-0.1, 0.2, 0.15],
    description: "Focused framing on the SA node, AV delay node, His bundle, and Purkinje fibers.",
  },
  {
    id: "posterior_vessels",
    label: "Great Vessels",
    shortLabel: "Vessels",
    position: [0.2, 1.35, -5.8],
    target: [0.0, 0.4, 0.0],
    description: "Rear view tracing SVC/IVC venous entry and four pulmonary veins into the left atrium.",
  },
];

export const HEART_STRUCTURES: readonly HeartStructure[] = [
  // ── 4 CHAMBERS ─────────────────────────────────────────────────────────────
  {
    id: "right_atrium",
    name: "Right Atrium",
    latinName: "Atrium dextrum",
    category: "chamber",
    shortLabel: "RA",
    oxygenation: "deoxygenated",
    color: "#3b82f6",
    description:
      "Thin-walled upper right receiving chamber that collects oxygen-poor systemic venous blood from the superior vena cava, inferior vena cava, and coronary sinus.",
    hemodynamicRole:
      "Acts as a low-pressure volume primer and houses the SA pacemaker node; atrial systole adds the final ~20% preload into the right ventricle.",
    pressureRange: "2–6 mmHg (mean ~4 mmHg)",
    wallNote: "~2 mm pectinate muscular wall",
    clinicalNote:
      "Elevated right atrial pressure reflects right heart failure, pulmonary hypertension, or tricuspid disease (seen clinically as elevated JVP).",
    researchSectionId: "chambers-dual-circuit",
    relatedIds: ["svc", "ivc", "tricuspid_valve", "right_ventricle", "sa_node"],
    focusPosition: [-1.05, 0.85, 0.1],
    sources: [SRC_NHLBI_FLOW, SRC_OPENSTAX_ANAT],
  },
  {
    id: "right_ventricle",
    name: "Right Ventricle",
    latinName: "Ventriculus dexter",
    category: "chamber",
    shortLabel: "RV",
    oxygenation: "deoxygenated",
    color: "#2563eb",
    description:
      "Crescent-shaped lower right pumping chamber draped anteriorly across the heart, driving deoxygenated blood upward through the pulmonary valve to the lungs.",
    hemodynamicRole:
      "Operates in series with the left ventricle, pumping identical stroke volume (~70 mL) against roughly one-fifth the systemic pressure load.",
    pressureRange: "25/4 mmHg (mean pulmonary ~15 mmHg)",
    wallNote: "~3–5 mm wall thickness",
    clinicalNote:
      "Because its wall is thinner than the LV, acute massive pulmonary embolism or severe pulmonary hypertension can rapidly cause RV dilation.",
    researchSectionId: "chambers-dual-circuit",
    relatedIds: ["tricuspid_valve", "pulmonary_valve", "pulmonary_trunk", "interventricular_septum"],
    focusPosition: [-0.62, -0.58, 0.3],
    sources: [SRC_NHLBI_FLOW, SRC_STATPEARLS_CYCLE],
  },
  {
    id: "left_atrium",
    name: "Left Atrium",
    latinName: "Atrium sinistrum",
    category: "chamber",
    shortLabel: "LA",
    oxygenation: "oxygenated",
    color: "#fb7185",
    description:
      "Smooth-walled upper left receiving chamber positioned posteriorly, fed by four pulmonary veins returning freshly oxygenated blood from both lungs.",
    hemodynamicRole:
      "Buffers continuous pulmonary venous inflow during ventricular systole (creating the v-wave) and contracts at end-diastole to top off LV filling (a-wave).",
    pressureRange: "6–12 mmHg (mean ~8 mmHg)",
    wallNote: "~2–3 mm smooth muscular wall",
    clinicalNote:
      "Mitral regurgitation blasts blood backward into the LA, spiking systolic v-wave pressure up to 34+ mmHg and predisposing to atrial fibrillation.",
    researchSectionId: "chambers-dual-circuit",
    relatedIds: ["pulmonary_veins", "mitral_valve", "left_ventricle"],
    focusPosition: [0.95, 0.88, -0.2],
    sources: [SRC_NHLBI_FLOW, SRC_OPENSTAX_ANAT],
  },
  {
    id: "left_ventricle",
    name: "Left Ventricle",
    latinName: "Ventriculus sinister",
    category: "chamber",
    shortLabel: "LV",
    oxygenation: "oxygenated",
    color: "#dc2626",
    description:
      "Thick-walled, conical apex-forming powerhouse that ejects oxygenated blood through the aortic valve across the entire systemic circulation.",
    hemodynamicRole:
      "Generates ~120 mmHg systolic pressure at rest (up to 160–180 mmHg in exercise or aortic stenosis), defining systemic blood pressure and cardiac output.",
    pressureRange: "120/8 mmHg (EDV 120 mL, ESV 50 mL)",
    wallNote: "~10–14 mm dense spiral myocardium",
    clinicalNote:
      "Chronic pressure overload (hypertension or aortic stenosis) causes concentric LV hypertrophy; volume overload (mitral regurgitation) drives dilation.",
    researchSectionId: "wiggers-cardiac-cycle",
    relatedIds: ["mitral_valve", "aortic_valve", "aorta", "interventricular_septum", "lad_coronary"],
    focusPosition: [0.68, -0.68, 0.15],
    sources: [SRC_OPENSTAX_CYCLE, SRC_STATPEARLS_CYCLE],
  },

  // ── 4 VALVES ───────────────────────────────────────────────────────────────
  {
    id: "tricuspid_valve",
    name: "Tricuspid Valve",
    latinName: "Valva atrioventricularis dextra",
    category: "valve",
    shortLabel: "TV",
    oxygenation: "deoxygenated",
    color: "#60a5fa",
    description:
      "Three-leaflet right atrioventricular valve anchored by chordae tendineae and papillary muscles to prevent prolapse during right ventricular contraction.",
    hemodynamicRole:
      "Opens widely during rapid inflow and atrial systole; snaps shut synchronously with the mitral valve at phase 0.115 to help produce the S1 heart sound.",
    pressureRange: "Opens when RA > RV (~3–5 mmHg)",
    clinicalNote:
      "Functional tricuspid regurgitation frequently accompanies RV dilation from elevated pulmonary pressures.",
    researchSectionId: "valves-heart-sounds",
    relatedIds: ["right_atrium", "right_ventricle", "mitral_valve"],
    focusPosition: [-0.72, 0.18, 0.25],
    sources: [SRC_OPENSTAX_ANAT, SRC_STATPEARLS_CYCLE],
  },
  {
    id: "pulmonary_valve",
    name: "Pulmonary Valve",
    latinName: "Valva trunci pulmonalis",
    category: "valve",
    shortLabel: "PV",
    oxygenation: "deoxygenated",
    color: "#38bdf8",
    description:
      "Three pocket-like semilunar cusps guarding the outflow tract from the right ventricle into the pulmonary trunk.",
    hemodynamicRole:
      "Opens passively during RV ejection (~18% of cycle) and closes just after the aortic valve during relaxation, producing the P2 component of S2.",
    pressureRange: "Opens when RV > PA (~10 mmHg)",
    clinicalNote:
      "Inspiration delays P2 slightly by increasing venous return to the right heart—creating normal physiologic splitting of S2.",
    researchSectionId: "valves-heart-sounds",
    relatedIds: ["right_ventricle", "pulmonary_trunk", "aortic_valve"],
    focusPosition: [-0.26, 0.62, 0.56],
    sources: [SRC_OPENSTAX_ANAT, SRC_STATPEARLS_CYCLE],
  },
  {
    id: "mitral_valve",
    name: "Mitral (Bicuspid) Valve",
    latinName: "Valva atrioventricularis sinistra",
    category: "valve",
    shortLabel: "MV",
    oxygenation: "oxygenated",
    color: "#f43f5e",
    description:
      "Heavy-duty two-leaflet left atrioventricular valve braced by strong chordae tendineae and twin papillary muscles to withstand full systemic LV pressure.",
    hemodynamicRole:
      "Closes crisply at the onset of isovolumetric contraction (M1 component of S1) and opens during early diastole once LV pressure drops below LA pressure.",
    pressureRange: "Closes tightly up to 120–180 mmHg",
    clinicalNote:
      "Incomplete coaptation (mitral regurgitation) creates a systolic backflow jet into the LA, raising the v-wave and causing a holosystolic murmur.",
    researchSectionId: "clinical-hemodynamics",
    relatedIds: ["left_atrium", "left_ventricle", "tricuspid_valve"],
    focusPosition: [0.68, 0.22, 0.08],
    sources: [SRC_OPENSTAX_ANAT, SRC_STATPEARLS_CYCLE],
  },
  {
    id: "aortic_valve",
    name: "Aortic Valve",
    latinName: "Valva aortae",
    category: "valve",
    shortLabel: "AV",
    oxygenation: "oxygenated",
    color: "#fb923c",
    description:
      "Three sturdy semilunar cusps separating the left ventricular outflow tract from the ascending aorta; right behind its left and right cusps sit the coronary ostia.",
    hemodynamicRole:
      "Opens sharply when LV exceeds aortic diastolic pressure (~80 mmHg) and snaps shut at end-ejection (A2 component of S2), carving the dicrotic notch.",
    pressureRange: "Opens ~80 mmHg · Closes ~100 mmHg",
    clinicalNote:
      "Calcific aortic stenosis narrows the valve orifice, raising LV pressure steeply above aortic pressure (e.g., 178 vs. 118 mmHg = 60 mmHg gradient).",
    researchSectionId: "clinical-hemodynamics",
    relatedIds: ["left_ventricle", "aorta", "lad_coronary", "rca_coronary"],
    focusPosition: [0.16, 0.56, 0.2],
    sources: [SRC_OPENSTAX_ANAT, SRC_STATPEARLS_CYCLE],
  },

  // ── GREAT VESSELS ──────────────────────────────────────────────────────────
  {
    id: "aorta",
    name: "Aorta & Aortic Arch",
    latinName: "Arcus aortae",
    category: "vessel",
    shortLabel: "Aorta",
    oxygenation: "oxygenated",
    color: "#ef4444",
    description:
      "Largest elastic artery in the human body, curving superiorly and posteriorly off the LV outflow tract with three major arch branches feeding the head and arms.",
    hemodynamicRole:
      "Elastic tunica media expands in systole and recoils in diastole (Windkessel effect), keeping arterial pressure near 80 mmHg between heartbeats.",
    pressureRange: "120/80 mmHg (MAP ~93 mmHg)",
    clinicalNote:
      "Arterial stiffening with age widens pulse pressure (higher systolic, lower diastolic) because elastic diastolic recoil diminishes.",
    researchSectionId: "chambers-dual-circuit",
    relatedIds: ["aortic_valve", "left_ventricle", "lad_coronary", "rca_coronary"],
    focusPosition: [0.05, 1.85, -0.05],
    sources: [SRC_NHLBI_FLOW, SRC_OPENSTAX_ANAT],
  },
  {
    id: "pulmonary_trunk",
    name: "Pulmonary Trunk & Arteries",
    latinName: "Truncus pulmonalis",
    category: "vessel",
    shortLabel: "PA",
    oxygenation: "deoxygenated",
    color: "#1d4ed8",
    description:
      "Short, wide low-resistance arterial trunk rising anteriorly off the RV before splitting beneath the aortic arch into left and right pulmonary arteries.",
    hemodynamicRole:
      "Carries the entire cardiac output of oxygen-poor blood to the alveolar capillary beds for CO₂ offloading and O₂ uptake.",
    pressureRange: "25/10 mmHg (mean ~15 mmHg)",
    clinicalNote:
      "Uniquely in adults, pulmonary arteries transport deoxygenated blood away from the heart while pulmonary veins carry oxygenated blood back.",
    researchSectionId: "chambers-dual-circuit",
    relatedIds: ["pulmonary_valve", "right_ventricle", "pulmonary_veins"],
    focusPosition: [-0.32, 1.38, 0.45],
    sources: [SRC_NHLBI_FLOW, SRC_OPENSTAX_ANAT],
  },
  {
    id: "svc",
    name: "Superior Vena Cava",
    latinName: "Vena cava superior",
    category: "vessel",
    shortLabel: "SVC",
    oxygenation: "deoxygenated",
    color: "#1e40af",
    description:
      "Large valveless systemic vein descending into the superior wall of the right atrium, draining the head, neck, arms, and upper thorax.",
    hemodynamicRole:
      "Provides continuous gravity-assisted low-pressure venous return proportional to upper-body metabolic demand.",
    pressureRange: "2–6 mmHg",
    clinicalNote:
      "Central venous lines sit near the cavoatrial junction of the SVC to accurately measure right atrial preload.",
    researchSectionId: "chambers-dual-circuit",
    relatedIds: ["right_atrium", "ivc"],
    focusPosition: [-1.1, 1.9, -0.05],
    sources: [SRC_NHLBI_FLOW, SRC_OPENSTAX_ANAT],
  },
  {
    id: "ivc",
    name: "Inferior Vena Cava",
    latinName: "Vena cava inferior",
    category: "vessel",
    shortLabel: "IVC",
    oxygenation: "deoxygenated",
    color: "#1e3a8a",
    description:
      "Massive retroperitoneal venous trunk piercing the diaphragm to deliver oxygen-poor blood from the abdomen, pelvis, and legs into the floor of the right atrium.",
    hemodynamicRole:
      "Carries roughly two-thirds of total resting venous return; inspiratory pressure drops draw surges upward via the respiratory pump.",
    pressureRange: "2–8 mmHg",
    clinicalNote:
      "Bedside ultrasound checks IVC diameter and inspiratory collapse to rapidly estimate fluid status and right atrial pressure.",
    researchSectionId: "chambers-dual-circuit",
    relatedIds: ["right_atrium", "svc"],
    focusPosition: [-1.1, -0.75, -0.45],
    sources: [SRC_NHLBI_FLOW, SRC_OPENSTAX_ANAT],
  },
  {
    id: "pulmonary_veins",
    name: "Four Pulmonary Veins",
    latinName: "Venae pulmonales",
    category: "vessel",
    shortLabel: "PVeins",
    oxygenation: "oxygenated",
    color: "#f43f5e",
    description:
      "Two left and two right valveless veins returning brightly oxygenated blood from the alveolar capillaries straight into the smooth posterior wall of the left atrium.",
    hemodynamicRole:
      "Feed continuous low-pressure oxygenated inflow directly into the left atrium to prime every systemic beat.",
    pressureRange: "6–12 mmHg",
    clinicalNote:
      "Catheter ablation for atrial fibrillation targets the muscular sleeves encircling the pulmonary vein ostia, a common trigger site.",
    researchSectionId: "chambers-dual-circuit",
    relatedIds: ["left_atrium", "pulmonary_trunk"],
    focusPosition: [1.3, 0.95, -0.58],
    sources: [SRC_NHLBI_FLOW, SRC_OPENSTAX_ANAT],
  },

  // ── SEPTUM & WALL ──────────────────────────────────────────────────────────
  {
    id: "interventricular_septum",
    name: "Interventricular Septum",
    latinName: "Septum interventriculare",
    category: "septum_wall",
    shortLabel: "Septum",
    oxygenation: "wall",
    color: "#be123c",
    description:
      "Thick muscular wall (with a thin upper membranous segment) sealing the high-pressure left ventricle completely apart from the low-pressure right ventricle.",
    hemodynamicRole:
      "Prevents mixing of oxygenated and deoxygenated blood while transmitting the His bundle and right/left bundle branches down toward the apex.",
    pressureRange: "Withstands ~95 mmHg systolic gradient",
    wallNote: "Muscular lower 2/3 · Membranous upper 1/3",
    clinicalNote:
      "Ventricular septal defects (VSDs) shunt oxygenated LV blood into the RV during systole, overloading the pulmonary circulation.",
    researchSectionId: "chambers-dual-circuit",
    relatedIds: ["left_ventricle", "right_ventricle", "bundle_of_his"],
    focusPosition: [0.02, -0.62, 0.25],
    sources: [SRC_OPENSTAX_ANAT, SRC_STATPEARLS_CONDUCTION],
  },

  // ── CORONARY ARTERIES ──────────────────────────────────────────────────────
  {
    id: "lad_coronary",
    name: "Left Anterior Descending Artery",
    latinName: "Ramus interventricularis anterior",
    category: "coronary",
    shortLabel: "LAD",
    oxygenation: "oxygenated",
    color: "#fb7185",
    description:
      "Primary branch of the left main coronary artery descending along the anterior interventricular groove to nourish the anterior LV wall and front 2/3 of the septum.",
    hemodynamicRole:
      "Receives most of its blood flow during ventricular diastole once thick LV myocardial compression relaxes below aortic diastolic pressure.",
    pressureRange: "Perfused mainly at aortic diastolic ~80 mmHg",
    clinicalNote:
      "High-grade proximal occlusion threatens a massive anterior myocardial territory and the ventricular conduction branches.",
    researchSectionId: "chambers-dual-circuit",
    relatedIds: ["aorta", "left_ventricle", "interventricular_septum"],
    focusPosition: [0.35, -0.22, 0.85],
    sources: [SRC_OPENSTAX_ANAT, SRC_NHLBI_FLOW],
  },
  {
    id: "rca_coronary",
    name: "Right Coronary Artery",
    latinName: "Arteria coronaria dextra",
    category: "coronary",
    shortLabel: "RCA",
    oxygenation: "oxygenated",
    color: "#fda4af",
    description:
      "Emerges from the right aortic sinus and courses along the right AV groove to supply the right atrium, right ventricle, SA node (~60%), and AV node (~85–90%).",
    hemodynamicRole:
      "Sustains both right ventricular pumping work and critical pacemaker tissue via steady diastolic aortic pressure.",
    pressureRange: "Perfused throughout systole & diastole",
    clinicalNote:
      "Inferior wall ischemia involving the RCA can cause sinus bradycardia or AV conduction block due to nodal branch compromise.",
    researchSectionId: "chambers-dual-circuit",
    relatedIds: ["aorta", "right_atrium", "sa_node", "av_node"],
    focusPosition: [-0.88, 0.2, 0.72],
    sources: [SRC_OPENSTAX_ANAT, SRC_STATPEARLS_CONDUCTION],
  },

  // ── ELECTRICAL CONDUCTION SYSTEM ───────────────────────────────────────────
  {
    id: "sa_node",
    name: "Sinoatrial (SA) Node",
    latinName: "Nodus sinuatrialis",
    category: "conduction",
    shortLabel: "SA Node",
    oxygenation: "electrical",
    color: "#facc15",
    description:
      "The heart's natural pacemaker cluster nestled high in the right atrial wall near the SVC opening, firing spontaneously via funny (If) sodium channels.",
    hemodynamicRole:
      "Initiates every normal heartbeat (P wave). Intrinsic rate ~100 BPM is toned down to ~60–80 BPM at rest by steady vagus nerve (CN X) signaling.",
    pressureRange: "Fires 60–100 BPM at rest",
    clinicalNote:
      "Re-entrant chaotic atrial circuits bypass SA pacing during atrial fibrillation, eliminating coordinated atrial contraction.",
    researchSectionId: "conduction-system",
    relatedIds: ["right_atrium", "av_node"],
    focusPosition: [-1.05, 1.18, 0.35],
    sources: [SRC_NHLBI_BEAT, SRC_STATPEARLS_CONDUCTION],
  },
  {
    id: "av_node",
    name: "Atrioventricular (AV) Node",
    latinName: "Nodus atrioventricularis",
    category: "conduction",
    shortLabel: "AV Node",
    oxygenation: "electrical",
    color: "#fde047",
    description:
      "Electrical relay gate perched low in the right atrial septum just above the tricuspid valve, forming the sole normal electrical bridge to the ventricles.",
    hemodynamicRole:
      "Slows the electrical impulse by ~100–120 ms (the PR interval), giving the atria time to finish emptying before ventricular contraction fires.",
    pressureRange: "Backup escape rate ~40–60 BPM",
    clinicalNote:
      "In atrial fibrillation, the AV node filters hundreds of chaotic atrial impulses per minute so the ventricles don't fibrillate immediately.",
    researchSectionId: "conduction-system",
    relatedIds: ["sa_node", "bundle_of_his", "tricuspid_valve"],
    focusPosition: [-0.32, 0.38, 0.38],
    sources: [SRC_NHLBI_BEAT, SRC_STATPEARLS_CONDUCTION],
  },
  {
    id: "bundle_of_his",
    name: "Bundle of His & Branches",
    latinName: "Fasciculus atrioventricularis",
    category: "conduction",
    shortLabel: "His",
    oxygenation: "electrical",
    color: "#bef264",
    description:
      "High-speed insulated electrical cable piercing the fibrous skeleton into the interventricular septum, immediately splitting into right and left bundle branches.",
    hemodynamicRole:
      "Carries the depolarization wave swiftly down the septum straight to the cardiac apex so contraction squeezes upward toward the outflow valves.",
    pressureRange: "Conduction ~1.5–2 m/s",
    clinicalNote:
      "Blockage in the left or right bundle widens the QRS complex above 120 ms on the surface ECG.",
    researchSectionId: "conduction-system",
    relatedIds: ["av_node", "purkinje_fibers", "interventricular_septum"],
    focusPosition: [0.02, -0.18, 0.4],
    sources: [SRC_NHLBI_BEAT, SRC_STATPEARLS_CONDUCTION],
  },
  {
    id: "purkinje_fibers",
    name: "Purkinje Fiber Network",
    latinName: "Rami subendocardiales",
    category: "conduction",
    shortLabel: "Purkinje",
    oxygenation: "electrical",
    color: "#a3e635",
    description:
      "Fine web of rapid-conducting subendocardial fibers fanning upward from the apex across both ventricular free walls.",
    hemodynamicRole:
      "Synchronizes millions of ventricular muscle cells inside ~40 ms (creating the sharp narrow QRS spike) for unified, forceful apex-to-base ejection.",
    pressureRange: "Conduction ~3–4 m/s (fastest in heart)",
    clinicalNote:
      "Because ventricular muscle depolarizes endocardium-to-epicardium and repolarizes in reverse, the normal T wave points upright like the R wave.",
    researchSectionId: "conduction-system",
    relatedIds: ["bundle_of_his", "left_ventricle", "right_ventricle"],
    focusPosition: [0.42, -1.05, 0.42],
    sources: [SRC_NHLBI_BEAT, SRC_STATPEARLS_CONDUCTION],
  },
];

const STRUCTURE_MAP = new Map<string, HeartStructure>(
  HEART_STRUCTURES.map((s) => [s.id, s])
);

const CAMERA_MAP = new Map<HeartCameraPresetId, HeartCameraPreset>(
  HEART_CAMERA_PRESETS.map((c) => [c.id, c])
);

export function getHeartStructureById(id: string | null | undefined): HeartStructure | null {
  if (!id) return null;
  return STRUCTURE_MAP.get(id) ?? null;
}

export function getHeartStructuresByCategory(category: HeartStructureCategory): HeartStructure[] {
  return HEART_STRUCTURES.filter((s) => s.category === category);
}

export function getHeartCameraPresetById(id: HeartCameraPresetId): HeartCameraPreset {
  return CAMERA_MAP.get(id) ?? HEART_CAMERA_PRESETS[0]!;
}
