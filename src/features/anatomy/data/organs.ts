import { growSegment } from "../limbSize.ts";
import type { AnatomyStructure, BodySegmentSpec } from "../types.ts";

/**
 * 10 translucent anatomical landmark organs & skeletal anchors (`flowDirection: 0`).
 * Upgraded with Research-Tab-Ready metadata (`researchKey`, `histology`,
 * `biologyTopics`, `bloodSupply`, `innervation`). All existing IDs & body
 * segments preserved verbatim.
 *
 * Coordinate convention (Adult 1.75 m human standing upright, facing +Z):
 *   - Y: 0.00 (soles) to 1.75 (crown)
 *   - X: anatomical RIGHT = -X (viewer's left), anatomical LEFT = +X (viewer's right)
 *   - Z: anterior = +Z, posterior = -Z
 */
export const ORGAN_STRUCTURES: AnatomyStructure[] = [
  {
    id: "organ-heart",
    name: "Heart",
    latinName: "Cor",
    system: "organ",
    subsystem: "Heart & Valves",
    region: "thorax",
    layerDepth: 3,
    color: "#e11d48",
    radiusMm: 30,
    points: [
      [0.020, 1.288, 0.036],
      [0.024, 1.262, 0.044],
      [0.034, 1.236, 0.052],
      [0.050, 1.210, 0.058],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "~5 L/min cardiac output at rest (60–100 beats/min)",
    whatItDoes:
      "Beats nonstop about 100,000 times a day as two side-by-side pumps: the right side pushes oxygen-poor blood to the lungs to pick up fresh oxygen, while the thicker, muscular left side launches oxygen-rich blood through the aorta to every organ, muscle, and cell.",
    pathwaySummary:
      "Sits inside the pericardial sac slightly left of the breastbone midline in the middle mediastinum, resting on the diaphragm. Receives venous blood from the superior and inferior vena cavae, pumps out through the pulmonary trunk, welcomes freshly oxygenated blood via four pulmonary veins, and ejects through the ascending aorta.",
    connectedTo: [
      "art-aorta-asc",
      "art-coronary-left",
      "art-coronary-right",
      "pulm-trunk",
      "pulm-vein-left",
      "pulm-vein-right",
      "vein-svc",
      "vein-ivc",
      "ans-cardiac-plexus",
    ],
    clinicalRelevance:
      "Blocked coronary arteries starve the pumping muscle of oxygen, causing chest pain (angina) or a heart attack (myocardial infarction). Four one-way valves—tricuspid, pulmonary, mitral, and aortic—keep blood flowing strictly forward; leaky or stiff valves force the chambers to overwork.",
    funFact:
      "Your heart pumps enough blood in an average lifetime to fill more than a million barrels—all while powered by its own electric pacemaker node and fed by delicate surface coronary arteries no thicker than cooked spaghetti.",
    researchSectionId: "cardiovascular-overview",
    researchKey: "heart",
    histology:
      "Three wall layers: inner endocardium (endothelium over subendocardium), thick myocardium of branched striated cardiomyocytes joined by intercalated discs (gap junctions + desmosomes), and outer epicardium/visceral pericardium.",
    biologyTopics: [
      "Cardiac cycle & Wiggers diagram",
      "SA/AV node electrical conduction",
      "Frank-Starling contractility law",
      "Four-valve unidirectional flow",
      "Coronary perfusion in diastole",
    ],
    bloodSupply: "Left and right coronary arteries arising from the aortic sinuses; venous drainage via cardiac veins and coronary sinus into right atrium.",
    innervation: "Cardiac plexus: vagus parasympathetic fibers (slow HR) and T1–T5 sympathetic fibers (increase HR and contractility).",
    sources: [
      {
        title: "How the Healthy Heart Works",
        publisher: "American Heart Association",
        url: "https://www.heart.org/en/health-topics/consumer-healthcare/what-is-cardiovascular-disease/how-the-healthy-heart-works",
        note: "Plain-language guide to the four chambers, four valves, and circulation loop.",
      },
      {
        title: "19.1 Heart Anatomy",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/19-1-heart-anatomy",
        note: "Detailed mediastinal placement, chambers, wall layers, and great vessels.",
      },
    ],
    organShape: {
      kind: "heart",
      center: [0.028, 1.245, 0.048],
      scale: [0.062, 0.075, 0.055],
      rotation: [0.18, 0.14, -0.35],
    },
  },
  {
    id: "organ-brain",
    name: "Brain",
    latinName: "Encephalon",
    system: "organ",
    subsystem: "Core Organ Landmarks",
    region: "head_neck",
    layerDepth: 5,
    color: "#c084fc",
    radiusMm: 38,
    points: [
      [0.0, 1.665, 0.044],
      [0.0, 1.678, -0.004],
      [0.0, 1.635, -0.056],
      [0.0, 1.592, -0.020],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "~750 mL/min blood flow (~15% of cardiac output)",
    whatItDoes:
      "Integrates conscious thought, memory, emotion, vision, hearing, speech, voluntary movement, and unconscious survival controls like breathing rhythm and heart rate—acting as the central processor for the entire nervous system.",
    pathwaySummary:
      "Protected inside the rigid skull and cushioned by cerebrospinal fluid and three meningeal membranes. Encompasses the folded left and right cerebral hemispheres, the coordination-focused cerebellum behind the brainstem, and the midbrain-pons-medulla stem tapering into the spinal cord at the foramen magnum.",
    connectedTo: [
      "cns-cerebrum-frontal",
      "cns-cerebrum-parietal",
      "cns-cerebrum-temporal",
      "cns-cerebrum-occipital",
      "cns-cerebellum",
      "cns-brainstem-medulla",
      "art-circle-willis",
      "vein-dural-sinuses",
    ],
    clinicalRelevance:
      "Although it weighs only ~2% of adult body mass, the brain burns roughly 20% of the body's oxygen and glucose. Even a few minutes of interrupted blood supply (ischemic stroke) or bleeding inside the skull (hemorrhagic stroke) can injure specialized speech, vision, or movement zones.",
    funFact:
      "Your brain contains roughly 86 billion neurons connected by trillions of synapses, yet brain tissue itself has zero pain receptors—headaches come from blood vessels, nerves, and protective linings around the brain, not the cortex itself.",
    researchSectionId: "central-nervous-system",
    researchKey: "brain",
    histology:
      "Six-layer neocortical gray matter (pyramidal and stellate neurons) overlying myelinated white matter tracts supported by astrocytes, oligodendrocytes, microglia, and ependymal cells lining CSF ventricles.",
    biologyTopics: [
      "Blood-brain barrier physiology",
      "Cerebrospinal fluid circulation",
      "Cortical functional specialization",
      "Synaptic plasticity & memory",
    ],
    bloodSupply: "Paired internal carotid and vertebral arteries anastomosing at the Circle of Willis; venous drainage via dural venous sinuses to internal jugular veins.",
    innervation: "Intrinsic CNS neural circuits; pain sensation carried solely by meningeal trigeminal (CN V) and upper cervical dural afferents.",
    sources: [
      {
        title: "13.2 The Central Nervous System",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/13-2-the-central-nervous-system",
        note: "Covers cerebrum, cerebellum, brainstem, and protective cranial layers.",
      },
      {
        title: "Brain Basics: Know Your Brain",
        publisher: "NINDS / NIH",
        url: "https://www.ninds.nih.gov/health-information/public-education/brain-basics/brain-basics-know-your-brain",
        note: "Plain-English guide to lobes, neurons, and major brain functions.",
      },
    ],
    organShape: {
      kind: "brain",
      center: [0.0, 1.660, -0.009],
      scale: [0.0604, 0.0601, 0.0731],
    },
  },
  {
    id: "organ-lung-left",
    name: "Left Lung",
    latinName: "Pulmo sinister",
    system: "organ",
    subsystem: "Core Organ Landmarks",
    region: "thorax",
    layerDepth: 3,
    color: "#38bdf8",
    radiusMm: 34,
    points: [
      [0.082, 1.358, 0.006],
      [0.088, 1.298, 0.014],
      [0.096, 1.225, 0.012],
      [0.092, 1.188, -0.002],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "~2.5 L/min pulmonary blood flow per lung at rest",
    whatItDoes:
      "Transfers inhaled oxygen from roughly 150 million microscopic air sacs (alveoli) straight into red blood cells while dumping carbon dioxide waste back out to be exhaled on every breath.",
    pathwaySummary:
      "Occupies the left chest cavity inside its double-layered pleural sac. Divided by a single oblique fissure into a superior and inferior lobe, and slightly narrower than the right lung with an indented cardiac notch carved cleanly to make room for the tilting heart.",
    connectedTo: [
      "pulm-artery-left",
      "pulm-vein-left",
      "pns-phrenic-left",
      "ans-cardiac-plexus",
      "organ-heart",
      "organ-ribcage",
    ],
    clinicalRelevance:
      "Because it shares space with the heart, inflammation of the lung lining (pleurisy) causes sharp pain with deep breaths, while fluid or air leaking into the pleural gap (pneumothorax) can partially collapse the lung tissue like a deflated sponge.",
    funFact:
      "If you unfolded and flattened all the tiny air sacs across both lungs, the gas-exchange surface would cover nearly half a tennis court—yet the entire organ is so airy it is the only major human organ that floats in water.",
    researchSectionId: "cardiopulmonary-exchange",
    researchKey: "left-lung",
    histology:
      "Branching intrapulmonary airways ending in thin-walled alveoli lined by Type I squamous and surfactant-secreting Type II pneumocytes wrapped in dense elastin and capillary networks.",
    biologyTopics: [
      "Pulmonary gas diffusion",
      "Cardiac notch & lingula",
      "Lung compliance & elastic recoil",
      "Alveolar surfactant physiology",
    ],
    bloodSupply: "Dual supply: left pulmonary artery (gas exchange) and left bronchial arteries (tissue nourishment); drained by left pulmonary veins.",
    innervation: "Left pulmonary autonomic plexus (vagal bronchoconstriction and sympathetic dilation).",
    sources: [
      {
        title: "22.2 The Lungs",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/22-2-the-lungs",
        note: "Describes the cardiac notch, two-lobe left lung, and pleural membranes.",
      },
      {
        title: "Lung Diseases",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/lungdiseases.html",
        note: "Clinical overview of airway, pleural, and gas-exchange conditions.",
      },
    ],
    organShape: {
      kind: "lung_left",
      center: [0.088, 1.275, 0.01],
      scale: [0.068, 0.125, 0.072],
    },
  },
  {
    id: "organ-lung-right",
    name: "Right Lung",
    latinName: "Pulmo dexter",
    system: "organ",
    subsystem: "Core Organ Landmarks",
    region: "thorax",
    layerDepth: 3,
    color: "#38bdf8",
    radiusMm: 36,
    points: [
      [-0.088, 1.365, 0.008],
      [-0.092, 1.300, 0.014],
      [-0.096, 1.230, 0.012],
      [-0.092, 1.192, -0.004],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "~2.5 L/min pulmonary blood flow per lung at rest",
    whatItDoes:
      "Performs slightly over half of the body's total gas exchange—bringing fresh oxygen into the bloodstream and clearing carbon dioxide across a sprawling sponge-like mesh of airways and capillary beds.",
    pathwaySummary:
      "Fills the right thoracic cavity. Slightly wider and marginally shorter than the left lung to sit comfortably above the dome of the liver, and divided by horizontal and oblique fissures into three distinct lobes (superior, middle, and inferior).",
    connectedTo: [
      "pulm-artery-right",
      "pulm-vein-right",
      "pns-phrenic-right",
      "ans-cardiac-plexus",
      "organ-liver",
      "organ-ribcage",
    ],
    clinicalRelevance:
      "The right main airway (bronchus) is slightly wider, shorter, and more vertical than the left—so accidentally inhaled food particles or small objects drop into the right lung far more often than the left, making right-sided aspiration pneumonia more common.",
    funFact:
      "Unlike the heart's thick muscular walls, lung tissue contains zero skeletal muscle to expand itself—breathing works entirely because the diaphragm below and rib muscles around it widen the chest cavity, creating gentle suction.",
    researchSectionId: "cardiopulmonary-exchange",
    researchKey: "right-lung",
    histology:
      "Three-lobe spongy alveolar parenchyma partitioned by visceral pleura fissures, rich in elastin fibers, alveolar macrophages, and continuous pulmonary capillary sheets.",
    biologyTopics: [
      "Three-lobe fissure anatomy",
      "Ventilation-perfusion matching",
      "Aspiration asymmetry",
      "Pulmonary vascular resistance",
    ],
    bloodSupply: "Right pulmonary artery (gas exchange) and right bronchial artery (airway nutrition); drained by right pulmonary veins.",
    innervation: "Right pulmonary autonomic plexus (CN X parasympathetic and T2–T5 sympathetic).",
    sources: [
      {
        title: "22.2 The Lungs",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/22-2-the-lungs",
        note: "Compares three-lobe right lung anatomy and liver elevation.",
      },
      {
        title: "Anatomy, Thorax, Lungs",
        publisher: "StatPearls / NCBI Bookshelf",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK470197/",
        note: "Detailed fissures, bronchial hilum, and aspiration risk differences.",
      },
    ],
    organShape: {
      kind: "lung_right",
      center: [-0.092, 1.28, 0.01],
      scale: [0.074, 0.128, 0.074],
    },
  },
  {
    id: "organ-liver",
    name: "Liver",
    latinName: "Hepar",
    system: "organ",
    subsystem: "Hepatobiliary System",
    region: "abdomen_pelvis",
    layerDepth: 3,
    color: "#9a3412",
    radiusMm: 32,
    points: [
      [-0.105, 1.148, 0.032],
      [-0.072, 1.138, 0.044],
      [-0.038, 1.132, 0.046],
      [-0.010, 1.125, 0.036],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "~1.4 L/min dual blood supply (75% portal vein, 25% hepatic artery)",
    whatItDoes:
      "Acts as the body's chemical factory and security checkpoint: detoxifies medicines and alcohol, balances blood sugar by storing/releasing glycogen, builds vital blood-clotting proteins, clears worn-out red blood cells, and produces bile to break down dietary fats.",
    pathwaySummary:
      "Wedges cleanly under the right dome of the diaphragm and lower right ribs, tapering across the upper midline in front of the stomach. Uniquely receives nutrient-rich venous blood straight from the digestive tract through the hepatic portal vein alongside oxygen-rich blood from the celiac trunk, draining via hepatic veins into the inferior vena cava.",
    connectedTo: [
      "vein-hepatic-portal",
      "vein-hepatic",
      "vein-ivc",
      "art-celiac-trunk",
      "pns-phrenic-right",
      "ans-celiac-enteric-plexus",
    ],
    clinicalRelevance:
      "Because every pill, nutrient, and toxin absorbed by the gut passes through the liver first ('first-pass metabolism'), chronic viral hepatitis, excess alcohol, or metabolic fatty buildup can gradually scar liver tissue into cirrhosis and back pressure up into the portal vein.",
    funFact:
      "The liver is the only human internal organ capable of full functional regeneration—even if up to two-thirds of a healthy liver is surgically removed for donation, the remaining tissue can regrow back to full working size within months.",
    researchSectionId: "abdominal-circulation",
    researchKey: "liver",
    histology:
      "Hexagonal hepatic lobules built from radiating hepatocyte plates flanking fenestrated sinusoids (Kupffer macrophages, Ito stellate cells), portal triads (artery, portal vein, bile duct), and central veins.",
    biologyTopics: [
      "Dual hepatic portal circulation",
      "First-pass drug detoxification",
      "Glycogenesis & gluconeogenesis",
      "Bile acid synthesis & clotting factors",
      "Hepatocyte regeneration",
    ],
    bloodSupply: "75% nutrient-rich venous blood via hepatic portal vein + 25% oxygenated blood via proper hepatic artery; drained by hepatic veins into IVC.",
    innervation: "Hepatic plexus (vagal parasympathetic and celiac sympathetic fibers); Glisson capsule stretch sensed via right phrenic nerve (C3–C5).",
    sources: [
      {
        title: "23.6 Accessory Organs in Digestion: The Liver, Pancreas, and Gallbladder",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-6-accessory-organs-in-digestion-the-liver-pancreas-and-gallbladder",
        note: "Covers liver lobes, bile production, and dual hepatic portal circulation.",
      },
      {
        title: "Liver Diseases",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/liverdiseases.html",
        note: "Summary of liver metabolic functions, hepatitis, and cirrhosis.",
      },
    ],
    organShape: {
      kind: "liver",
      center: [-0.062, 1.135, 0.038],
      scale: [0.072, 0.055, 0.060],
      rotation: [0.05, 0.10, -0.14],
    },
  },
  {
    id: "organ-stomach",
    name: "Stomach",
    latinName: "Gaster",
    system: "organ",
    subsystem: "Upper GI Tract & Stomach",
    region: "abdomen_pelvis",
    layerDepth: 3,
    color: "#ea580c",
    radiusMm: 28,
    points: [
      [0.044, 1.152, 0.034],
      [0.068, 1.130, 0.042],
      [0.070, 1.098, 0.046],
      [0.042, 1.084, 0.038],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Peristaltic churning waves (~3 contractions/min after meals)",
    whatItDoes:
      "Expands like a flexible J-shaped blender to hold meals, soak food in strong hydrochloric acid and protein-splitting enzymes, wipe out swallowed bacteria, and grind everything into smooth liquid chyme released gradually into the small intestine.",
    pathwaySummary:
      "Hangs beneath the left diaphragm dome and tucked beside the liver's tapering left tip. Connects above to the esophagus and below through the muscular pyloric sphincter into the duodenum. Receives rich arterial branches from the celiac trunk and autonomic rhythm signals via the vagus nerve and celiac plexus.",
    connectedTo: [
      "art-celiac-trunk",
      "vein-hepatic-portal",
      "cns-cn10-vagus",
      "ans-celiac-enteric-plexus",
      "organ-liver",
    ],
    clinicalRelevance:
      "Its thick alkaline mucus shield protects the stomach wall from digesting itself with acid strong enough to dissolve zinc. When bacteria (H. pylori) or heavy anti-inflammatory painkillers thin that mucus shield, painful ulcers erode the lining; acid splashing upward past the top valve causes heartburn (GERD).",
    funFact:
      "Empty, an adult stomach holds roughly a quarter-cup of liquid and folds into wrinkled ridges called rugae—but after a big meal those folds iron flat so the pouch can safely expand to hold more than a full liter.",
    researchSectionId: "abdominal-circulation",
    researchKey: "stomach",
    histology:
      "Simple columnar foveolar epithelium forming gastric pits with parietal (HCl/intrinsic factor), chief (pepsinogen), mucous neck, and G (gastrin) cells; three smooth-muscle layers (oblique, circular, longitudinal).",
    biologyTopics: [
      "Gastric acid H+/K+-ATPase pump",
      "Mucosal bicarbonate barrier",
      "Intrinsic factor & B12 binding",
      "Pepsinogen activation",
    ],
    bloodSupply: "Celiac trunk branches (left/right gastric, left/right gastro-omental, and short gastric arteries); drains to hepatic portal vein.",
    innervation: "Anterior and posterior vagal trunks (CN X) stimulate secretion/motility; celiac sympathetic fibers inhibit.",
    sources: [
      {
        title: "23.4 The Stomach",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-4-the-stomach",
        note: "Covers gastric regions, mucosal barrier, acid secretion, and churning.",
      },
      {
        title: "Stomach Disorders",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/stomachdisorders.html",
        note: "Plain-language overview of gastritis, ulcers, and acid reflux.",
      },
    ],
    organShape: {
      kind: "stomach",
      center: [0.062, 1.115, 0.042],
      scale: [0.052, 0.058, 0.046],
      rotation: [0.10, -0.18, 0.25],
    },
  },
  {
    id: "organ-kidney-left",
    name: "Left Kidney",
    latinName: "Ren sinister",
    system: "organ",
    subsystem: "Urinary System & Nephrons",
    region: "abdomen_pelvis",
    layerDepth: 3,
    color: "#be123c",
    radiusMm: 22,
    points: [
      [0.056, 1.128, -0.032],
      [0.058, 1.095, -0.032],
      [0.056, 1.062, -0.032],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "~600 mL/min plasma flow (~180 L filtered/day across both kidneys)",
    whatItDoes:
      "Filters metabolic wastes and excess water out of the bloodstream to make urine, keeps sodium, potassium, and blood pH tightly balanced, releases renin to steer blood pressure, and makes the hormone erythropoietin telling bone marrow to produce red blood cells.",
    pathwaySummary:
      "Tucked against the back muscle wall behind the abdominal lining (retroperitoneal) at approximately T12–L3—sitting about 1.5 cm higher than the right kidney because no bulky liver lobe presses above it. Supplied straight off the abdominal aorta via the left renal artery and drained by the longer left renal vein crossing anteriorly to the inferior vena cava.",
    connectedTo: [
      "art-renal-left",
      "vein-renal-left",
      "art-aorta-abdominal",
      "vein-ivc",
      "ans-celiac-enteric-plexus",
    ],
    clinicalRelevance:
      "Because it rests snugly behind the lower back muscles and rib 12, kidney stones or infections typically cause sharp flank pain radiating toward the groin. Long-term uncontrolled high blood pressure or diabetes gradually damages the microscopic filtering loops (nephrons).",
    funFact:
      "Although both kidneys together weigh less than a single pound, they receive roughly 20–25% of every heartbeat—cleaning your entire blood volume dozens of times a single day while recycling 99% of filtered water back into circulation.",
    researchSectionId: "abdominal-circulation",
    researchKey: "left-kidney",
    histology:
      "~1 million nephrons per kidney: fenestrated glomerular capillaries, podocyte slit diaphragms, cuboidal proximal/distal tubules, squamous loops of Henle, and medullary collecting ducts draining to renal papillae.",
    biologyTopics: [
      "Glomerular filtration rate (GFR)",
      "Renin-angiotensin-aldosterone system",
      "Countercurrent multiplier concentration",
      "Erythropoietin & Vitamin D activation",
    ],
    bloodSupply: "Left renal artery (~10% of cardiac output) draining via longer left renal vein (passing beneath SMA) into IVC.",
    innervation: "Renal autonomic plexus (T10–L1 sympathetic and vagal fibers).",
    sources: [
      {
        title: "25.3 Gross Anatomy of the Kidney",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/25-3-gross-anatomy-of-the-kidney",
        note: "Covers retroperitoneal position, renal hilum, and cortex/medulla zones.",
      },
      {
        title: "Kidney Diseases",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/kidneydiseases.html",
        note: "Overview of filtration, stones, and chronic kidney care.",
      },
    ],
    organShape: {
      kind: "kidney_left",
      center: [0.058, 1.095, -0.032],
      scale: [0.028, 0.052, 0.026],
      rotation: [0.0, 0.12, 0.15],
    },
  },
  {
    id: "organ-kidney-right",
    name: "Right Kidney",
    latinName: "Ren dexter",
    system: "organ",
    subsystem: "Urinary System & Nephrons",
    region: "abdomen_pelvis",
    layerDepth: 3,
    color: "#be123c",
    radiusMm: 22,
    points: [
      [-0.056, 1.110, -0.032],
      [-0.058, 1.078, -0.032],
      [-0.056, 1.046, -0.032],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "~600 mL/min plasma flow (~180 L filtered/day across both kidneys)",
    whatItDoes:
      "Works in tandem with the left kidney through about one million microscopic nephron units to clear urea and drug byproducts, regulate blood electrolytes and acidity, stabilize blood volume, and activate vitamin D for strong bones.",
    pathwaySummary:
      "Positioned retroperitoneally against the posterior abdominal wall right beneath the large right lobe of the liver—making it roughly half a vertebra lower than the left kidney. Fed by the longer right renal artery passing behind the inferior vena cava and emptied by a short right renal vein.",
    connectedTo: [
      "art-renal-right",
      "vein-renal-right",
      "art-aorta-abdominal",
      "vein-ivc",
      "organ-liver",
      "ans-celiac-enteric-plexus",
    ],
    clinicalRelevance:
      "Most people can live a completely healthy life with only one kidney because the remaining partner enlarges slightly and boosts its filtering capacity. Doctors check kidney health simply by measuring blood creatinine and urine protein.",
    funFact:
      "Each bean-shaped kidney packs its million microscopic filters so tightly that if you laid every tiny filtering tube end-to-end across both kidneys, they would stretch for more than 40 miles.",
    researchSectionId: "abdominal-circulation",
    researchKey: "right-kidney",
    histology:
      "Fibrous capsule enveloping outer cortex (renal corpuscles + convoluted tubules) and inner medulla (renal pyramids + loops of Henle + papillary collecting ducts).",
    biologyTopics: [
      "Acid-base bicarbonate buffering",
      "Electrolyte Na+/K+ homeostasis",
      "Compensatory renal hypertrophy",
    ],
    bloodSupply: "Right renal artery (passes posterior to IVC); short right renal vein empties straight into IVC.",
    innervation: "Renal autonomic plexus (T10–L1 sympathetic and vagal fibers).",
    sources: [
      {
        title: "25.3 Gross Anatomy of the Kidney",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/25-3-gross-anatomy-of-the-kidney",
        note: "Explains why the right kidney sits lower beneath the liver.",
      },
      {
        title: "Anatomy, Abdomen and Pelvis: Kidneys",
        publisher: "StatPearls / NCBI Bookshelf",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK482385/",
        note: "Detailed retroperitoneal relations, renal vessels, and clinical landmarks.",
      },
    ],
    organShape: {
      kind: "kidney_right",
      center: [-0.058, 1.078, -0.032],
      scale: [0.028, 0.052, 0.026],
      rotation: [0.0, -0.12, -0.15],
    },
  },
  {
    id: "organ-spine",
    name: "Vertebral Column",
    latinName: "Columna vertebralis",
    system: "organ",
    subsystem: "Core Organ Landmarks",
    region: "spine_trunk",
    layerDepth: 2,
    color: "#e2e8f0",
    radiusMm: 22,
    points: [
      [0.0, 1.515, -0.056],
      [0.0, 1.385, -0.068],
      [0.0, 1.220, -0.066],
      [0.0, 1.055, -0.056],
      [0.0, 0.915, -0.060],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Static structural armor & flexible load-bearing S-curve",
    whatItDoes:
      "Forms the body's flexible central steel-and-cushion mast: carries head and trunk weight down into the pelvis, anchors the ribs and back muscles, and surrounds the delicate spinal cord and nerve roots inside an interlocking ring of bone.",
    pathwaySummary:
      "Stacks 33 vertebrae in five natural regions: 7 cervical (neck), 12 thoracic (rib-bearing midback), 5 lumbar (thick weight-bearing lower back), 5 fused sacral (pelvic wedge), and ~4 tiny fused coccygeal tailbone pieces—separated by shock-absorbing intervertebral discs arranged in a springy S-curve.",
    connectedTo: [
      "cns-spinal-cervical",
      "cns-spinal-thoracic",
      "cns-spinal-lumbar",
      "cns-cauda-equina",
      "ans-sympathetic-chain-left",
      "ans-sympathetic-chain-right",
      "organ-ribcage",
    ],
    clinicalRelevance:
      "When the soft gel center of an intervertebral disc bulges out into a side nerve doorway, it can pinch cervical or lumbar roots and spark radiating arm pain or sciatica. Gradual loss of spinal bone density (osteoporosis) raises the risk of painful wedge compression fractures.",
    funFact:
      "Gravity gently squeezes water out of your spinal discs all day long while you stand and walk, making most adults roughly 1 to 2 cm taller the moment they wake up compared to right before bed.",
    researchSectionId: "spinal-cord-and-reflexes",
    researchKey: "vertebral-column",
    histology:
      "Cortical shell surrounding trabecular red-marrow-bearing vertebral bodies linked by fibrocartilaginous intervertebral discs (annulus fibrosus + proteoglycan nucleus pulposus) and hyaline facet joints.",
    biologyTopics: [
      "Sagittal S-curve biomechanics",
      "Intervertebral disc hydration cycle",
      "Spinal canal protection",
    ],
    bloodSupply: "Segmental vertebral, ascending cervical, posterior intercostal, lumbar, and lateral sacral arteries; Batson venous plexus.",
    innervation: "Sinuvertebral recurrent meningeal nerves (disc/ligaments) and dorsal rami medial branches (facet joints).",
    sources: [
      {
        title: "7.3 The Vertebral Column",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-3-the-vertebral-column",
        note: "Covers cervical, thoracic, lumbar, sacral curves and intervertebral discs.",
      },
      {
        title: "Spine Injuries and Disorders",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/spineinjuriesanddisorders.html",
        note: "Plain-language reference on herniated discs, stenosis, and spinal stability.",
      },
    ],
    organShape: {
      kind: "spine",
      center: [0.0, 1.22, -0.064],
      scale: [0.032, 0.34, 0.030],
    },
  },
  {
    id: "organ-ribcage",
    name: "Thoracic Cage",
    latinName: "Cavea thoracis",
    system: "organ",
    subsystem: "Core Organ Landmarks",
    region: "thorax",
    layerDepth: 2,
    color: "#cbd5e1",
    radiusMm: 30,
    points: [
      [0.0, 1.405, 0.056],
      [0.0, 1.285, 0.095],
      [0.145, 1.280, 0.012],
      [-0.145, 1.280, 0.012],
      [0.0, 1.155, 0.056],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Bucket-handle expansion lifts chest volume on every inhale",
    whatItDoes:
      "Builds a springy armored cage around the heart, great blood vessels, lungs, and upper liver/stomach—rigid enough to block chest impacts, yet flexible via springy costal cartilage so the chest can expand smoothly thousands of times an hour to breathe.",
    pathwaySummary:
      "Anchored posteriorly to all 12 thoracic vertebrae and anteriorly to the flat breastbone (sternum). Pairs 1–7 ('true ribs') connect directly by their own cartilage strips; pairs 8–10 ('false ribs') merge upward into cartilage arches; and pairs 11–12 ('floating ribs') end cleanly in the back muscle wall to shield the kidneys.",
    connectedTo: [
      "organ-spine",
      "organ-heart",
      "organ-lung-left",
      "organ-lung-right",
      "pns-intercostal-thoracic",
    ],
    clinicalRelevance:
      "Every rib flexes under CPR chest compressions and trauma. A single cracked rib hurts sharply on deep breaths or coughing, while two or more broken points along several neighboring ribs ('flail chest') destabilizes breathing mechanics and requires urgent care.",
    funFact:
      "Your middle ribs swing outward and upward like the curved handles of a bucket during deep inhalation, expanding chest width side-to-side while your sternum pushes upward like a pump handle to stretch front-to-back space.",
    researchSectionId: "cardiopulmonary-exchange",
    researchKey: "thoracic-cage",
    histology:
      "Compact cortical bone enclosing spongy hematopoietic red marrow in ribs and sternum, linked anteriorly by resilient hyaline costal cartilage bars.",
    biologyTopics: [
      "Bucket-handle & pump-handle mechanics",
      "True, false, and floating ribs",
      "Costal groove neurovascular shielding",
    ],
    bloodSupply: "Internal thoracic, posterior intercostal, and anterior intercostal arterial loops.",
    innervation: "Thoracic spinal intercostal nerves (T1–T11) and subcostal nerve (T12).",
    sources: [
      {
        title: "7.4 The Thoracic Cage",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-4-the-thoracic-cage",
        note: "Covers sternum, true/false/floating ribs, and costal cartilages.",
      },
      {
        title: "Anatomy, Thorax, Ribs",
        publisher: "StatPearls / NCBI Bookshelf",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK538328/",
        note: "Details costal groove protection and thoracic cage breathing mechanics.",
      },
    ],
    organShape: {
      kind: "ribcage",
      center: [0.0, 1.28, 0.008],
      scale: [0.165, 0.16, 0.105],
    },
  },
  // ── Internal Heart Chambers, 4 Valves, Septum, Pericardium & Conduction ──
  {
    id: "heart-right-atrium",
    name: "Right Atrium",
    latinName: "Atrium dextrum",
    system: "organ",
    subsystem: "Heart & Valves",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#3b82f6",
    radiusMm: 14,
    points: [
      [-0.008, 1.270, 0.042],
      [-0.006, 1.252, 0.046],
      [-0.004, 1.234, 0.039],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Low-pressure receiving chamber (~2–6 mmHg mean venous pressure)",
    whatItDoes:
      "Collects returning oxygen-poor venous blood from the entire body via the superior vena cava, inferior vena cava, and the heart's own coronary sinus, then delivers it smoothly across the tricuspid valve into the right ventricle during ventricular filling.",
    pathwaySummary:
      "Forms the right lateral border of the heart inside the middle mediastinum. Houses pectinate muscle ridges along its anterior wall and auricle, the smooth posterior sinus venarum, the oval fossa (remnant of the fetal foramen ovale), and the SA pacemaker node near the SVC junction.",
    connectedTo: [
      "organ-heart",
      "vein-svc",
      "vein-ivc",
      "heart-tricuspid-valve",
      "heart-sa-node",
      "heart-av-node-purkinje",
    ],
    clinicalRelevance:
      "Right atrial enlargement and chaotic electrical firing here cause atrial fibrillation or flutter, raising stroke risk if clots pool inside the right/left auricular appendages. Elevated right atrial pressure reflects back into neck veins as jugular venous distension (JVD).",
    clinicalImpact:
      "Disrupted right atrial filling or pacemaker failure impairs preload to the pulmonary circuit, lowering overall cardiac output and causing leg swelling and fatigue.",
    funFact:
      "The right atrium stretches in response to high blood volume and releases atrial natriuretic peptide (ANP)—a hormone telling your kidneys to shed extra salt and water so blood pressure drops back down.",
    researchSectionId: "cardiovascular-overview",
    researchKey: "heart/right-atrium",
    histology:
      "Thin muscular wall (~2 mm) with smooth posterior sinus venarum, ridged anterior pectinate cardiomyocytes, dense endocardial lining, and specialized nodal pacemaker cells.",
    biologyTopics: [
      "Central venous return & preload",
      "Fossa ovalis & fetal shunting",
      "ANP volume-regulating hormone",
      "Coronary sinus venous drainage",
    ],
    bloodSupply: "Right coronary artery atrial branches; venous return via anterior cardiac veins and coronary sinus directly into right atrium.",
    innervation: "Cardiac plexus: right vagus nerve (parasympathetic slowing at SA node) and T1–T4 sympathetic fibers.",
    sources: [
      {
        title: "19.1 Heart Anatomy — Chambers of the Heart",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/19-1-heart-anatomy",
        note: "Details right atrial borders, pectinate muscles, sinus venarum, and caval openings.",
      },
      {
        title: "Anatomy, Thorax, Heart Right Atrium",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK535361/",
        note: "Clinical landmarks including Koch's triangle, crista terminalis, and SA/AV nodes.",
      },
    ],
    organShape: {
      kind: "heart_chamber",
      center: [-0.005, 1.254, 0.043],
      scale: [0.019, 0.023, 0.018],
      rotation: [0.14, -0.35, -0.22],
    },
  },
  {
    id: "heart-right-ventricle",
    name: "Right Ventricle",
    latinName: "Ventriculus dexter",
    system: "organ",
    subsystem: "Heart & Valves",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#2563eb",
    radiusMm: 16,
    points: [
      [0.002, 1.242, 0.054],
      [0.014, 1.228, 0.062],
      [0.017, 1.244, 0.066],
      [0.014, 1.256, 0.068],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Low-pressure pulmonary pump (~25/4 mmHg systolic/diastolic)",
    whatItDoes:
      "Receives oxygen-poor blood from the right atrium through the tricuspid valve and pumps it upward through the smooth conus arteriosus outflow tract and pulmonary valve into the lungs to reload oxygen and vent carbon dioxide.",
    pathwaySummary:
      "Occupies most of the anterior sternocostal surface of the heart in a crescent-shaped wrap around the cylindrical left ventricle. Internally lined by fleshy muscular ridges (trabeculae carneae), three papillary muscles tethered to the tricuspid leaflets, and the moderator band carrying right bundle branch Purkinje fibers.",
    connectedTo: [
      "organ-heart",
      "heart-tricuspid-valve",
      "heart-pulmonary-valve",
      "heart-interventricular-septum",
      "heart-av-node-purkinje",
      "pulm-trunk",
    ],
    clinicalRelevance:
      "Because lung circulation is normally low-resistance, the right ventricle has a thinner wall (~3–5 mm) than the left. Sudden pressure spikes from a large pulmonary embolism or chronic lung hypertension (cor pulmonale) can rapidly strain and dilate the right ventricle.",
    clinicalImpact:
      "Right ventricular failure backs blood up into the systemic veins, producing ankle edema, liver congestion, and inadequate oxygen-rich blood reaching the left heart.",
    funFact:
      "Unlike the bullet-shaped left ventricle that squeezes concentrically, the crescent-shaped right ventricle pumps mainly like a bellows—pulling its free wall inward toward the thicker interventricular septum.",
    researchSectionId: "cardiovascular-overview",
    researchKey: "heart/right-ventricle",
    histology:
      "Thin crescentic myocardium (3–5 mm) with trabeculae carneae, septomarginal trabecula (moderator band), and subendocardial Purkinje conduction fibers.",
    biologyTopics: [
      "Low-pressure pulmonary circulation",
      "Moderator band conduction shortcut",
      "Cor pulmonale & RV afterload",
      "Ventricular interdependence",
    ],
    bloodSupply: "Right marginal branch of right coronary artery and posterior interventricular artery (right-dominant hearts).",
    innervation: "Cardiac plexus sympathetic (contractility) and vagal parasympathetic fibers.",
    sources: [
      {
        title: "19.1 Heart Anatomy — Right Ventricle",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/19-1-heart-anatomy",
        note: "Covers trabeculae carneae, papillary muscles, moderator band, and conus arteriosus.",
      },
      {
        title: "Anatomy, Thorax, Heart Right Ventricle",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK537083/",
        note: "Clinical review of RV bellows geometry and pulmonary hypertension strain.",
      },
    ],
    organShape: {
      kind: "heart_chamber",
      center: [0.013, 1.241, 0.062],
      scale: [0.021, 0.026, 0.019],
      rotation: [0.22, -0.18, -0.38],
    },
  },
  {
    id: "heart-left-atrium",
    name: "Left Atrium",
    latinName: "Atrium sinistrum",
    system: "organ",
    subsystem: "Heart & Valves",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#f43f5e",
    radiusMm: 14,
    points: [
      [0.028, 1.264, 0.020],
      [0.036, 1.262, 0.026],
      [0.042, 1.256, 0.032],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Oxygen-rich receiving chamber (~8–12 mmHg mean pressure)",
    whatItDoes:
      "Receives freshly oxygenated blood streaming back from both lungs via four valveless pulmonary veins and channels it down through the mitral valve into the left ventricle, delivering a final 'atrial kick' at the end of filling.",
    pathwaySummary:
      "Forms most of the posterior base of the heart directly in front of the esophagus and descending thoracic aorta. Its smooth interior receives two left and two right pulmonary veins, while its ridged muscular left auricle curls forward beside the pulmonary trunk.",
    connectedTo: [
      "organ-heart",
      "pulm-vein-left",
      "pulm-vein-right",
      "heart-mitral-valve",
      "heart-sa-node",
    ],
    clinicalRelevance:
      "Because it hugs the esophagus behind the heart, transesophageal echocardiograms (TEE) capture crystal-clear views of the left atrium and mitral valve. Over 90% of blood clots formed during atrial fibrillation originate inside the left atrial appendage.",
    clinicalImpact:
      "High left atrial pressure from mitral valve disease or stiff ventricles backs fluid straight into the delicate lung capillaries, causing shortness of breath and pulmonary edema.",
    funFact:
      "The four pulmonary veins entering the left atrium have zero valves—they rely entirely on smooth pressure gradients and brief muscular sleeves that pinch slightly during atrial contraction to prevent backflow.",
    researchSectionId: "cardiovascular-overview",
    researchKey: "heart/left-atrium",
    histology:
      "Slightly thicker smooth muscular wall (~3 mm) than right atrium with striated cardiomyocyte sleeves extending briefly onto the four pulmonary vein ostia.",
    biologyTopics: [
      "Atrial kick & late diastolic filling",
      "Pulmonary vein ostia & AFib triggers",
      "Left atrial appendage thromboembolism",
      "Esophageal proximity (dysphagia / TEE)",
    ],
    bloodSupply: "Left circumflex coronary artery atrial branches; drains via oblique vein of Marshall and coronary sinus.",
    innervation: "Left vagus nerve and sympathetic fibers via the posterior left atrial ganglionated plexi.",
    sources: [
      {
        title: "19.1 Heart Anatomy — Left Atrium",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/19-1-heart-anatomy",
        note: "Explains the four pulmonary vein openings and posterior cardiac base anatomy.",
      },
      {
        title: "Anatomy, Thorax, Heart Left Atrium",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK541122/",
        note: "Details left atrial appendage clinical relevance and TEE imaging window.",
      },
    ],
    organShape: {
      kind: "heart_chamber",
      center: [0.035, 1.261, 0.027],
      scale: [0.019, 0.020, 0.018],
      rotation: [0.12, 0.38, -0.20],
    },
  },
  {
    id: "heart-left-ventricle",
    name: "Left Ventricle",
    latinName: "Ventriculus sinister",
    system: "organ",
    subsystem: "Heart & Valves",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#be123c",
    radiusMm: 17.5,
    points: [
      [0.038, 1.248, 0.038],
      [0.046, 1.228, 0.050],
      [0.050, 1.212, 0.058],
      [0.024, 1.250, 0.043],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "High-pressure systemic pump (~120/8 mmHg; EF ~55–70%)",
    whatItDoes:
      "Serves as the body's main high-pressure engine: builds roughly five times more pressure than the right ventricle to launch oxygen-rich blood through the aortic valve and out across the entire systemic arterial tree from brain to toes.",
    pathwaySummary:
      "Forms the heart's rounded tip (apex) pointing down, forward, and left toward the 5th intercostal space. Its thick conical wall (~10–15 mm) contains dense trabeculae carneae and two powerful anterolateral and posteromedial papillary muscles anchoring the mitral valve.",
    connectedTo: [
      "organ-heart",
      "heart-mitral-valve",
      "heart-aortic-valve",
      "heart-interventricular-septum",
      "heart-av-node-purkinje",
      "art-aorta-asc",
    ],
    clinicalRelevance:
      "Ejection fraction (the percentage of blood pumped out each beat, normally 55–70%) measures left ventricular health. Chronic high blood pressure thickens the wall (hypertrophy), while blocked LAD coronary arteries most commonly infarct the left ventricle's anterior wall and apex.",
    clinicalImpact:
      "Weakened left ventricular pumping starves vital organs of arterial perfusion and backs pressure up into the lungs, defining classic heart failure with reduced ejection fraction (HFrEF).",
    funFact:
      "Left ventricular muscle fibers spiral in opposite directions across three layers—squeezing inward while wringing the apex upward like twisting a wet towel to boost ejection efficiency.",
    researchSectionId: "cardiovascular-overview",
    researchKey: "heart/left-ventricle",
    histology:
      "Thickest myocardium in the body (10–15 mm) arranged in helical subendocardial, circumferential mid-wall, and oblique subepicardial cardiomyocyte layers rich in mitochondria.",
    biologyTopics: [
      "Systemic pressure generation & Laplace's law",
      "Ejection fraction & stroke volume",
      "Helical myocardial wringing mechanics",
      "Left ventricular hypertrophy & remodeling",
    ],
    bloodSupply: "Left anterior descending (LAD) and left circumflex (LCx) coronary arteries; peak perfusion occurs during diastole.",
    innervation: "Dense sympathetic noradrenergic innervation boosting contractility and lusitropy (relaxation); vagal modulation.",
    sources: [
      {
        title: "19.1 Heart Anatomy — Left Ventricle",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/19-1-heart-anatomy",
        note: "Compares thick left ventricular myocardium against right ventricular bellows geometry.",
      },
      {
        title: "How the Healthy Heart Works",
        publisher: "American Heart Association",
        url: "https://www.heart.org/en/health-topics/consumer-healthcare/what-is-cardiovascular-disease/how-the-healthy-heart-works",
        note: "Plain-English overview of systemic ejection and heart chamber coordination.",
      },
    ],
    organShape: {
      kind: "heart_chamber",
      center: [0.039, 1.235, 0.046],
      scale: [0.022, 0.030, 0.021],
      rotation: [0.20, 0.20, -0.36],
    },
  },
  {
    id: "heart-tricuspid-valve",
    name: "Tricuspid Valve",
    latinName: "Valva atrioventricularis dextra",
    system: "organ",
    subsystem: "Heart & Valves",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#60a5fa",
    radiusMm: 9.5,
    points: [
      [-0.003, 1.244, 0.047],
      [0.001, 1.238, 0.052],
      [0.006, 1.242, 0.049],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Opens in diastole; snaps shut at start of systole (contributes to S1 'lub')",
    whatItDoes:
      "Acts as a three-flap one-way check valve guarding the opening between the right atrium and right ventricle, swinging wide to allow venous filling and sealing shut during ventricular squeeze so blood goes forward to the lungs instead of backing up.",
    pathwaySummary:
      "Anchored to the right fibrous trigone annulus between right atrium and right ventricle. Its anterior, posterior, and septal cusps are tethered by tough fibrous cords (chordae tendineae) to three right ventricular papillary muscles so the cusps never flip backward.",
    connectedTo: [
      "organ-heart",
      "heart-right-atrium",
      "heart-right-ventricle",
      "heart-av-node-purkinje",
    ],
    clinicalRelevance:
      "Right ventricular dilation can stretch the tricuspid ring so the three cusps fail to meet (tricuspid regurgitation), causing pulsatile backflow waves into the neck veins and liver. Best auscultated at the left lower sternal border (4th–5th intercostal space).",
    clinicalImpact:
      "Severe tricuspid regurgitation wastes forward lung-bound stroke volume and drives fluid congestion throughout the systemic venous circulation.",
    funFact:
      "The chordae tendineae act like parachute rigging lines—they do not yank the valve open or closed; they tautly hold the billowing cusps at the exact sealing line against rising blood pressure.",
    researchSectionId: "cardiovascular-overview",
    researchKey: "heart/tricuspid-valve",
    histology:
      "Three avascular tri-layered leaflets (fibrosa, spongiosa, atrialis) covered by endocardium and tethered via dense Type I collagen chordae tendineae.",
    biologyTopics: [
      "Atrioventricular valve mechanics",
      "Chordae tendineae & papillary anchor system",
      "S1 heart sound physiology",
      "Tricuspid regurgitation & annular dilation",
    ],
    bloodSupply: "Avascular valve cusps nourished by diffusion from circulating right-heart blood; fibrous annulus fed by right coronary artery.",
    innervation: "Subendocardial sensory mechanoreceptors and autonomic fibers confined primarily to the fibrous ring.",
    sources: [
      {
        title: "19.1 Heart Anatomy — Heart Valves",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/19-1-heart-anatomy",
        note: "Covers tricuspid cusps, chordae tendineae, and papillary muscle tethering.",
      },
      {
        title: "Anatomy, Thorax, Heart Tricuspid Valve",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK534822/",
        note: "Details anterior, posterior, and septal leaflet anatomy and clinical murmurs.",
      },
    ],
  },
  {
    id: "heart-pulmonary-valve",
    name: "Pulmonary Valve",
    latinName: "Valva trunci pulmonalis",
    system: "organ",
    subsystem: "Heart & Valves",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#38bdf8",
    radiusMm: 8.5,
    points: [
      [0.011, 1.255, 0.065],
      [0.014, 1.258, 0.068],
      [0.018, 1.259, 0.065],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Opens ~25 mmHg RV pressure; snaps shut in diastole (P2 component of S2)",
    whatItDoes:
      "Guards the exit of the right ventricle into the pulmonary trunk using three curved pocket-like semilunar cusps that flatten open as blood surges upward and billow closed the instant pressure drops, stopping blood from draining backward.",
    pathwaySummary:
      "Positioned most anteriorly and superiorly of all four heart valves at the summit of the right ventricular conus arteriosus (anatomically behind the left 3rd costal cartilage). Composed of anterior, left, and right semilunar cusps with zero chordae tendineae.",
    connectedTo: [
      "organ-heart",
      "heart-right-ventricle",
      "pulm-trunk",
    ],
    clinicalRelevance:
      "During deep inhalation, slightly delayed closure of the pulmonary valve after the aortic valve creates normal 'physiological splitting' of the second heart sound (S2). Congenital narrowing (pulmonary stenosis) forces the right ventricle to thicken against elevated outflow resistance.",
    clinicalImpact:
      "Obstruction or leakage across the pulmonary valve increases right ventricular workload and disrupts steady delivery of venous blood into the lungs for oxygenation.",
    funFact:
      "Semilunar valves need zero muscles or strings to shut—backward-swirling blood fills their three tiny curved pockets like miniature cups, slapping the hardened rim nodules tightly together.",
    researchSectionId: "cardiovascular-overview",
    researchKey: "heart/pulmonary-valve",
    histology:
      "Three crescentic avascular cusps (fibrosa, spongiosa, ventricularis) thickened slightly at central free edges (nodules of Arantius / Morgagni) for a watertight seal.",
    biologyTopics: [
      "Semilunar pocket-closure mechanics",
      "Physiological splitting of S2 (A2/P2)",
      "Congenital pulmonary stenosis",
      "No-chordae self-sealing geometry",
    ],
    bloodSupply: "Diffusional nutrition from passing blood; fibrous root supplied by right coronary conus branch.",
    innervation: "Minimal autonomic/sensory nerve endings restricted to the valve base and pulmonary root wall.",
    sources: [
      {
        title: "19.1 Heart Anatomy — Semilunar Valves",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/19-1-heart-anatomy",
        note: "Compares semilunar pocket closure against AV valve chordae mechanics.",
      },
      {
        title: "Anatomy, Thorax, Heart Pulmonic Valve",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK554558/",
        note: "Clinical landmarks and congenital abnormalities of the pulmonary outflow valve.",
      },
    ],
  },
  {
    id: "heart-mitral-valve",
    name: "Mitral (Bicuspid) Valve",
    latinName: "Valva atrioventricularis sinistra",
    system: "organ",
    subsystem: "Heart & Valves",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#fb7185",
    radiusMm: 9.8,
    points: [
      [0.032, 1.252, 0.034],
      [0.036, 1.248, 0.038],
      [0.040, 1.250, 0.034],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Withstands ~120 mmHg LV systolic pressure (M1 component of S1)",
    whatItDoes:
      "Opens widely during relaxation so oxygen-rich blood pours freely from the left atrium into the left ventricle, then snaps tightly shut under high systemic pressure to block any backward jet toward the lungs.",
    pathwaySummary:
      "Built with just two sturdy leaflets (a broad anterior/aortic cusp and a smaller C-shaped posterior/mural cusp) suspended in a saddle-shaped fibrous ring between left atrium and left ventricle, tethered by chordae tendineae to both left ventricular papillary muscles.",
    connectedTo: [
      "organ-heart",
      "heart-left-atrium",
      "heart-left-ventricle",
      "heart-aortic-valve",
    ],
    clinicalRelevance:
      "Because it bears five times higher systolic pressure than the tricuspid valve, the mitral valve is more vulnerable to prolapse, calcification, or rheumatic narrowing (mitral stenosis). Best heard over the cardiac apex at the left 5th intercostal space, midclavicular line.",
    clinicalImpact:
      "Mitral regurgitation sends high-pressure jets straight back into the left atrium and lung veins, causing fatigue, atrial fibrillation, and pulmonary congestion.",
    funFact:
      "Named 'mitral' by anatomist Andreas Vesalius because its two graceful pointed cusps resemble the tall double-peaked miter hat worn by medieval bishops.",
    researchSectionId: "cardiovascular-overview",
    researchKey: "heart/mitral-valve",
    histology:
      "Two thicker, collagen-rich avascular leaflets supported by a dynamic 3D saddle-shaped annulus and dense elastin-sheathed chordae tendineae.",
    biologyTopics: [
      "Saddle-ring stress reduction",
      "Mitral valve prolapse vs regurgitation",
      "Rheumatic mitral stenosis",
      "Anterior aortomitral continuity",
    ],
    bloodSupply: "Diffusional nutrition for leaflets; fibrous annulus receives branches from left circumflex and right coronary arteries.",
    innervation: "Autonomic and mechanosensory endings mainly within the basal annulus and proximal leaflet attachments.",
    sources: [
      {
        title: "19.1 Heart Anatomy — Left Atrioventricular (Mitral) Valve",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/19-1-heart-anatomy",
        note: "Covers bicuspid leaflet design, papillary anchorage, and systemic pressure sealing.",
      },
      {
        title: "Anatomy, Thorax, Heart Mitral Valve",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK554596/",
        note: "Detailed leaflet anatomy, saddle annulus, and common clinical pathologies.",
      },
    ],
  },
  {
    id: "heart-aortic-valve",
    name: "Aortic Valve",
    latinName: "Valva aortae",
    system: "organ",
    subsystem: "Heart & Valves",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#ef4444",
    radiusMm: 9.0,
    points: [
      [0.014, 1.262, 0.041],
      [0.018, 1.264, 0.042],
      [0.015, 1.266, 0.039],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Opens ~80 mmHg; snaps shut in diastole (A2 of S2) to feed coronaries",
    whatItDoes:
      "Serves as the high-pressure gateway from the left ventricle into the ascending aorta—opening swiftly during ventricular contraction and sealing cleanly during relaxation so aortic elastic recoil drives continuous blood flow to the body and straight into the coronary arteries.",
    pathwaySummary:
      "Sits centrally inside the heart's fibrous skeleton with three sturdy crescent-shaped cusps (left coronary, right coronary, and non-coronary). Just above the left and right cusps lie the bulging aortic sinuses of Valsalva where the left and right coronary arteries originate.",
    connectedTo: [
      "organ-heart",
      "heart-left-ventricle",
      "heart-mitral-valve",
      "art-aorta-asc",
      "art-coronary-left",
      "art-coronary-right",
    ],
    clinicalRelevance:
      "Age-related calcification (calcific aortic stenosis) stiffens the cusps so the left ventricle must push through a narrow pinhole, causing exertional chest pain, fainting, or breathlessness. About 1–2% of people are born with a bicuspid (two-cusp) aortic valve that wears faster.",
    clinicalImpact:
      "Severe aortic stenosis or regurgitation strains the left ventricle relentlessly and can cut coronary blood supply during diastole, requiring surgical or catheter-based valve replacement (TAVR).",
    funFact:
      "Your heart's own coronary arteries fill best while the heart is relaxing—elastic rebound against the closed aortic valve cusps drives blood right into those tiny side openings above the valve.",
    researchSectionId: "cardiovascular-overview",
    researchKey: "heart/aortic-valve",
    histology:
      "Three reinforced avascular semilunar cusps with dense collagenous fibrosa, shock-absorbing spongiosa, and elastic ventricularis meeting at reinforced central nodules.",
    biologyTopics: [
      "Sinuses of Valsalva & coronary ostia",
      "Diastolic elastic recoil perfusion",
      "Calcific & bicuspid aortic stenosis",
      "A2 heart sound physiology",
    ],
    bloodSupply: "Diffusional nourishment from blood; aortic root and fibrous annulus supplied by adjacent coronary vessels.",
    innervation: "Afferent baroreceptor and autonomic fibers around the aortic root sinuses.",
    sources: [
      {
        title: "19.1 Heart Anatomy — Aortic Valve",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/19-1-heart-anatomy",
        note: "Explains aortic semilunar cusps, sinuses, and coronary artery origins.",
      },
      {
        title: "Anatomy, Thorax, Aortic Valve",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK559384/",
        note: "Clinical overview of bicuspid valves, stenosis, and valve closure mechanics.",
      },
    ],
  },
  {
    id: "heart-interventricular-septum",
    name: "Interventricular Septum",
    latinName: "Septum interventriculare",
    system: "organ",
    subsystem: "Heart & Valves",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#9f1239",
    radiusMm: 10.5,
    points: [
      [0.022, 1.256, 0.046],
      [0.028, 1.238, 0.052],
      [0.038, 1.218, 0.056],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "High-pressure muscular divider + protected electrical highway",
    whatItDoes:
      "Forms a thick, leak-proof dividing wall separating low-pressure oxygen-poor blood in the right ventricle from high-pressure oxygen-rich blood in the left ventricle, while housing the protected left and right bundle branches that synchronize contraction.",
    pathwaySummary:
      "Slants obliquely downward toward the cardiac apex. Its small upper membranous part sits just beneath the aortic valve; its broad lower muscular part bulges gently into the right ventricle because left ventricular pressure is roughly five times higher.",
    connectedTo: [
      "organ-heart",
      "heart-right-ventricle",
      "heart-left-ventricle",
      "heart-av-node-purkinje",
      "art-coronary-left",
    ],
    clinicalRelevance:
      "A congenital hole here (ventricular septal defect, VSD)—most often in the thin upper membranous part—lets high-pressure oxygenated blood leak into the right ventricle. Damage to the septum during an anterior heart attack can cause bundle branch blocks.",
    clinicalImpact:
      "Loss of septal integrity mixes oxygenated and deoxygenated blood, overloads the pulmonary circulation, or disrupts electrical timing between the two ventricles.",
    funFact:
      "The septum acts as a shared mechanical anchor for both pumps—contributing directly to left ventricular squeeze while giving the crescent-shaped right ventricle a solid wall to push against.",
    researchSectionId: "cardiovascular-overview",
    researchKey: "heart/interventricular-septum",
    histology:
      "Superior thin fibrous membranous septum transitioning into a thick muscular septum (10–12 mm) lined bilaterally by endocardium carrying His–Purkinje bundle branches.",
    biologyTopics: [
      "Membranous vs muscular septal segments",
      "Ventricular septal defect (VSD) hemodynamics",
      "Septal electrical conduction housing",
      "LAD septal perforator blood supply",
    ],
    bloodSupply: "Anterior two-thirds by LAD septal perforators; posterior one-third by posterior interventricular artery.",
    innervation: "Intrinsic His–Purkinje bundle branch conduction fibers running subendocardially on both faces.",
    sources: [
      {
        title: "19.1 Heart Anatomy — Internal Septa",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/19-1-heart-anatomy",
        note: "Describes the interventricular septum separating pulmonary and systemic circuits.",
      },
      {
        title: "Anatomy, Thorax, Heart Septum",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK539784/",
        note: "Covers membranous vs muscular septum embryology, VSD, and conduction pathways.",
      },
    ],
  },
  {
    id: "heart-fibrous-pericardium",
    name: "Fibrous Pericardium",
    latinName: "Pericardium fibrosum",
    system: "organ",
    subsystem: "Heart & Valves",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#cbd5e1",
    radiusMm: 7.5,
    points: [
      [-0.018, 1.278, 0.044],
      [0.026, 1.292, 0.044],
      [0.062, 1.254, 0.052],
      [0.054, 1.202, 0.060],
      [0.006, 1.204, 0.048],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Low-stretch protective sac surrounding ~15–50 mL serous lubricant",
    whatItDoes:
      "Wraps the heart in a tough, inelastic collagen bag anchored to the diaphragm and breastbone—preventing sudden over-stretching of the heart chambers, shielding against chest infections, and holding a friction-free film of lubricating serous fluid inside.",
    pathwaySummary:
      "Encloses the heart and roots of the great vessels in the middle mediastinum. Blends inferiorly with the central tendon of the diaphragm, anteriorly with sternopericardial ligaments, and superiorly with the outer sleeves of the aorta, pulmonary trunk, and superior vena cava.",
    connectedTo: [
      "organ-heart",
      "musc-diaphragm",
      "bone-sternum-body",
      "pns-phrenic-left",
      "pns-phrenic-right",
    ],
    clinicalRelevance:
      "Because the fibrous sac barely stretches, rapid bleeding or fluid accumulation inside it (cardiac tamponade) compresses the heart chambers and prevents filling—a life-threatening emergency requiring urgent needle drainage (pericardiocentesis).",
    clinicalImpact:
      "Inflammation (pericarditis) causes sharp chest pain that eases when leaning forward and may produce a scratchy stethoscope sound called a pericardial friction rub.",
    funFact:
      "Both phrenic nerves drape right down the outer sides of the pericardium on their way to the diaphragm—which is why irritation of the heart sac can trigger referred pain right in your shoulder tip (C3–C5 dermatomes).",
    researchSectionId: "cardiovascular-overview",
    researchKey: "heart/fibrous-pericardium",
    histology:
      "Dense irregular Type I collagen and sparse elastin fibrous outer sac lined internally by the mesothelial parietal layer of serous pericardium.",
    biologyTopics: [
      "Pericardial cavity serous lubrication",
      "Cardiac tamponade mechanics",
      "Phrenic C3–C5 referred shoulder pain",
      "Sternopericardial & diaphragmatic anchoring",
    ],
    bloodSupply: "Pericardiacophrenic branches of the internal thoracic arteries, plus bronchial and esophageal twigs.",
    innervation: "Somatic pain sensation via bilateral phrenic nerves (C3–C5); vasomotor autonomic twigs via vagus and sympathetic trunks.",
    sources: [
      {
        title: "19.1 Heart Anatomy — Pericardial Membranes",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/19-1-heart-anatomy",
        note: "Details fibrous vs serous pericardium and the fluid-filled pericardial cavity.",
      },
      {
        title: "Anatomy, Thorax, Pericardium",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK554491/",
        note: "Clinical overview of pericarditis, effusion, and cardiac tamponade.",
      },
    ],
  },
  {
    id: "heart-sa-node",
    name: "Sinoatrial (SA) Node",
    latinName: "Nodus sinuatrialis",
    system: "organ",
    subsystem: "Heart & Valves",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#facc15",
    radiusMm: 5.5,
    points: [
      [-0.010, 1.272, 0.040],
      [-0.008, 1.268, 0.042],
      [-0.004, 1.264, 0.044],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Spontaneous intrinsic pace: ~60–100 electrical beats/min",
    whatItDoes:
      "Serves as the heart's natural electrical pacemaker—spontaneously firing a rhythmic wave of voltage spikes without waiting for any brain command, sweeping across both atria to trigger synchronized contraction on every single heartbeat.",
    pathwaySummary:
      "Nestled in the high posterior-lateral wall of the right atrium just where the superior vena cava empties in, beneath the epicardium along the upper crista terminalis. Connects via internodal pathways and Bachmann's bundle to the left atrium and AV node.",
    connectedTo: [
      "organ-heart",
      "heart-right-atrium",
      "heart-left-atrium",
      "heart-av-node-purkinje",
      "ans-cardiac-plexus",
      "cns-cn10-vagus",
    ],
    clinicalRelevance:
      "Without vagal nerve braking at rest, the SA node would beat naturally near 100 bpm. Scarring or reduced blood flow to the SA nodal artery causes 'sick sinus syndrome' (dangerously slow pauses or erratic rates), often treated with an implanted electronic pacemaker.",
    clinicalImpact:
      "SA node failure hands control to slower backup pacemakers (40–60 bpm at the AV node), limiting exercise stamina and causing dizziness or fainting.",
    funFact:
      "Because SA node cells leak sodium ions automatically ('funny' HCN channels), they have no flat resting voltage—drifting steadily upward until each automatic heartbeat sparks itself!",
    researchSectionId: "cardiovascular-overview",
    researchKey: "heart/sa-node",
    histology:
      "Crescent-shaped cluster of pale, small, glycogen-rich nodal pacemaker cardiomyocytes (P cells) with few myofibrils embedded in a protective fibrous collagen matrix.",
    biologyTopics: [
      "Automaticity & funny (HCN) current",
      "Autonomic heart rate modulation (vagus/sympathetic)",
      "Sick sinus syndrome & electronic pacemakers",
      "Sinus rhythm ECG P-wave origin",
    ],
    bloodSupply: "SA nodal artery (arises from right coronary artery in ~60% of people, left circumflex in ~40%).",
    innervation: "Heavily innervated by right vagus nerve (ACh slows rate) and right sympathetic chain (norepinephrine speeds rate).",
    sources: [
      {
        title: "19.2 Cardiac Muscle and Electrical Activity",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/19-2-cardiac-muscle-and-electrical-activity",
        note: "Covers SA node automaticity, prepotential drift, and autonomic pacing control.",
      },
      {
        title: "Anatomy, Thorax, Heart Sinoatrial Node",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK459238/",
        note: "Blood supply, histological P-cells, and clinical pacemaker failure syndromes.",
      },
    ],
  },
  {
    id: "heart-av-node-purkinje",
    name: "AV Node & His–Purkinje System",
    latinName: "Nodus atrioventricularis et rami subendocardiales",
    system: "organ",
    subsystem: "Heart & Valves",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#eab308",
    radiusMm: 5.2,
    points: [
      [0.004, 1.250, 0.042],
      [0.016, 1.246, 0.045],
      [0.026, 1.232, 0.050],
      [0.044, 1.216, 0.056],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "AV delay ~0.10 s; Purkinje fiber wave speed ~2–4 m/s",
    whatItDoes:
      "Delays the incoming atrial electrical signal for roughly a tenth of a second so the atria finish emptying completely, then rockets the impulse down the insulated Bundle of His, bundle branches, and rapid Purkinje network so both ventricles squeeze from the bottom apex upward in unison.",
    pathwaySummary:
      "Begins at the AV node inside the lower interatrial septum (triangle of Koch near the coronary sinus opening), pierces the insulating cardiac fibrous skeleton as the sole electrical bridge (Bundle of His), splits into right and left bundle branches along the interventricular septum, and fans into subendocardial Purkinje fibers lining both ventricles.",
    connectedTo: [
      "organ-heart",
      "heart-sa-node",
      "heart-right-atrium",
      "heart-right-ventricle",
      "heart-left-ventricle",
      "heart-interventricular-septum",
      "heart-tricuspid-valve",
    ],
    clinicalRelevance:
      "Forms the entire PR-to-QRS electrical relay visible on an ECG. First-, second-, or third-degree AV heart blocks delay or sever atrial-to-ventricular signals; widening of the QRS wave warns of a left or right bundle branch block slowing ventricular squeeze.",
    clinicalImpact:
      "Complete AV heart block disconnects the fast SA pacemaker from the ventricles, risking dangerously slow ventricular escape rates (20–40 bpm) and sudden loss of consciousness.",
    funFact:
      "Purkinje fibers conduct electrical spikes up to six times faster than ordinary heart muscle—firing both ventricles simultaneously from the apex upward like squeezing a toothpaste tube from the bottom!",
    researchSectionId: "cardiovascular-overview",
    researchKey: "heart/av-node-purkinje",
    histology:
      "Compact transitional nodal cells at AV node transitioning into insulated Bundle of His fibers and large, pale, glycogen-rich Purkinje cells packed with fast connexin-40 gap junctions.",
    biologyTopics: [
      "AV nodal physiologic delay (PR interval)",
      "Bundle of His & fibrous skeleton insulation",
      "Apex-to-base Purkinje depolarization (QRS)",
      "Heart blocks & bundle branch blocks",
    ],
    bloodSupply: "AV nodal artery (from right coronary artery in ~85–90% of people); bundle branches supplied by LAD septal perforators.",
    innervation: "Primarily left vagus nerve slowing AV conduction speed; sympathetic stimulation accelerating signal transit.",
    sources: [
      {
        title: "19.2 Cardiac Muscle and Electrical Activity — Conduction System",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/19-2-cardiac-muscle-and-electrical-activity",
        note: "Traces SA node → AV node → Bundle of His → bundle branches → Purkinje fibers.",
      },
      {
        title: "Physiology, Cardiac Conduction System",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK470446/",
        note: "Details conduction velocities, ECG intervals, and AV block classifications.",
      },
    ],
  },
];

/**
 * Sculpted, anatomically proportioned 1.75 m adult human body shell.
 * Radii generously enclose every arterial, venous, pulmonary, CNS, peripheral,
 * autonomic, and translucent organ landmark structure without clipping.
 */
export const ADULT_BODY_SEGMENTS: BodySegmentSpec[] = ([
  {
    id: "seg-head",
    part: "head",
    from: [0.0, 1.545, -0.008],
    to: [0.0, 1.748, -0.008],
    radiusTop: 0.088,
    radiusBottom: 0.080,
    scaleX: 1.0,
    scaleZ: 1.18,
  },
  {
    id: "seg-neck",
    part: "neck",
    from: [0.0, 1.430, -0.012],
    to: [0.0, 1.555, -0.008],
    radiusTop: 0.064,
    radiusBottom: 0.076,
    scaleX: 1.04,
    scaleZ: 1.06,
  },
  {
    id: "seg-torso",
    part: "torso",
    from: [0.0, 0.990, 0.002],
    to: [0.0, 1.455, 0.004],
    radiusTop: 0.198,
    radiusBottom: 0.168,
    scaleX: 1.02,
    scaleZ: 0.68,
  },
  {
    id: "seg-pelvis",
    part: "pelvis",
    from: [0.0, 0.845, -0.006],
    to: [0.0, 1.025, 0.002],
    radiusTop: 0.168,
    radiusBottom: 0.166,
    scaleX: 1.02,
    scaleZ: 0.70,
  },
  // Anatomical LEFT upper limb (+X)
  {
    id: "seg-upper-arm-l",
    part: "upper_arm_l",
    from: [0.205, 1.425, -0.004],
    to: [0.268, 1.110, -0.002],
    radiusTop: 0.058,
    radiusBottom: 0.048,
    scaleZ: 1.06,
  },
  {
    id: "seg-forearm-l",
    part: "forearm_l",
    from: [0.268, 1.110, -0.002],
    to: [0.330, 0.855, 0.016],
    radiusTop: 0.048,
    radiusBottom: 0.036,
    scaleZ: 1.06,
  },
  {
    id: "seg-hand-l",
    part: "hand_l",
    from: [0.330, 0.855, 0.016],
    to: [0.352, 0.758, 0.025],
    radiusTop: 0.038,
    radiusBottom: 0.030,
    scaleX: 1.12,
    scaleZ: 0.96,
  },
  // Anatomical RIGHT upper limb (-X)
  {
    id: "seg-upper-arm-r",
    part: "upper_arm_r",
    from: [-0.205, 1.425, -0.004],
    to: [-0.268, 1.110, -0.002],
    radiusTop: 0.058,
    radiusBottom: 0.048,
    scaleZ: 1.06,
  },
  {
    id: "seg-forearm-r",
    part: "forearm_r",
    from: [-0.268, 1.110, -0.002],
    to: [-0.330, 0.855, 0.016],
    radiusTop: 0.048,
    radiusBottom: 0.036,
    scaleZ: 1.06,
  },
  {
    id: "seg-hand-r",
    part: "hand_r",
    from: [-0.330, 0.855, 0.016],
    to: [-0.352, 0.758, 0.025],
    radiusTop: 0.038,
    radiusBottom: 0.030,
    scaleX: 1.12,
    scaleZ: 0.96,
  },
  // Anatomical LEFT lower limb (+X)
  {
    id: "seg-thigh-l",
    part: "thigh_l",
    from: [0.095, 0.885, -0.002],
    to: [0.098, 0.480, -0.002],
    radiusTop: 0.090,
    radiusBottom: 0.064,
    scaleZ: 1.08,
  },
  {
    id: "seg-shin-l",
    part: "shin_l",
    from: [0.098, 0.480, -0.002],
    to: [0.102, 0.075, 0.002],
    radiusTop: 0.064,
    radiusBottom: 0.044,
    scaleZ: 1.06,
  },
  {
    id: "seg-foot-l",
    part: "foot_l",
    from: [0.102, 0.068, -0.022],
    to: [0.105, 0.024, 0.118],
    radiusTop: 0.046,
    radiusBottom: 0.040,
    scaleX: 1.16,
    scaleZ: 1.08,
  },
  // Anatomical RIGHT lower limb (-X)
  {
    id: "seg-thigh-r",
    part: "thigh_r",
    from: [-0.095, 0.885, -0.002],
    to: [-0.098, 0.480, -0.002],
    radiusTop: 0.090,
    radiusBottom: 0.064,
    scaleZ: 1.08,
  },
  {
    id: "seg-shin-r",
    part: "shin_r",
    from: [-0.098, 0.480, -0.002],
    to: [-0.102, 0.075, 0.002],
    radiusTop: 0.064,
    radiusBottom: 0.044,
    scaleZ: 1.06,
  },
  {
    id: "seg-foot-r",
    part: "foot_r",
    from: [-0.102, 0.068, -0.022],
    to: [-0.105, 0.024, 0.118],
    radiusTop: 0.046,
    radiusBottom: 0.040,
    scaleX: 1.16,
    scaleZ: 1.08,
  },
] satisfies BodySegmentSpec[]).map(growSegment);
