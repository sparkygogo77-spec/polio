import type { AnatomyStructure, BodySegmentSpec } from "../types.ts";

/**
 * 10 translucent anatomical landmark organs & skeletal anchors (`flowDirection: 0`).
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
    subsystem: "4-Chamber Muscular Pump",
    region: "thorax",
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
    subsystem: "Central Nervous Command Organ",
    region: "head_neck",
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
      center: [0.0, 1.645, -0.008],
      scale: [0.076, 0.072, 0.092],
    },
  },
  {
    id: "organ-lung-left",
    name: "Left Lung",
    latinName: "Pulmo sinister",
    system: "organ",
    subsystem: "Two-Lobe Respiratory Organ",
    region: "thorax",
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
    subsystem: "Three-Lobe Respiratory Organ",
    region: "thorax",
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
    subsystem: "Metabolic & Portal Filter",
    region: "abdomen_pelvis",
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
      center: [-0.068, 1.135, 0.038],
      scale: [0.082, 0.055, 0.060],
      rotation: [0.05, 0.10, -0.14],
    },
  },
  {
    id: "organ-stomach",
    name: "Stomach",
    latinName: "Gaster",
    system: "organ",
    subsystem: "J-Shaped Gastric Chamber",
    region: "abdomen_pelvis",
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
    subsystem: "Retroperitoneal Blood Filter",
    region: "abdomen_pelvis",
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
    subsystem: "Retroperitoneal Blood Filter",
    region: "abdomen_pelvis",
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
    subsystem: "Axial Skeleton — 33 Vertebrae",
    region: "spine_trunk",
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
    subsystem: "12 Pairs of Ribs & Sternum",
    region: "thorax",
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
];

/**
 * Sculpted, anatomically proportioned 1.75 m adult human body shell.
 * Radii generously enclose every arterial, venous, pulmonary, CNS, peripheral,
 * autonomic, and translucent organ landmark structure without clipping.
 */
export const ADULT_BODY_SEGMENTS: BodySegmentSpec[] = [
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
];
