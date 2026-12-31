import type { AnatomyStructure } from "../types.ts";

/**
 * Endocrine, Digestive, Hepatobiliary & Urinary Systems (68 standard adult structures;
 * 78 combined with `organs.ts`).
 *
 * Coordinate convention (Adult 1.75 m human standing upright, facing +Z):
 *   - Y: 0.00 (soles) to 1.75 (crown)
 *   - X: anatomical RIGHT = -X (viewer's left), anatomical LEFT = +X (viewer's right)
 *   - Z: anterior = +Z, posterior = -Z
 *
 * Preserves ALL 26 existing IDs intact and connects cleanly to `organs.ts`,
 * `respiratory.ts`, `lymphatic.ts`, and canonical HEAD neurovascular IDs.
 * Pure TypeScript data module — zero DOM, window, or Three.js imports.
 */
export const DIGESTIVE_URINARY_STRUCTURES: AnatomyStructure[] = [
  // =========================================================================
  // ENDOCRINE SYSTEM (12 new structures + urin-adrenal-left/right below)
  // =========================================================================
  {
    id: "endo-thyroid-isthmus",
    name: "Thyroid Gland & Isthmus",
    latinName: "Glandula thyroidea et isthmus",
    system: "organ",
    subsystem: "Endocrine System",
    region: "head_neck",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#f472b6",
    radiusMm: 10.0,
    points: [
      [-0.022, 1.468, 0.024],
      [0.0, 1.464, 0.032],
      [0.022, 1.468, 0.024],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Secretes T3/T4 metabolic hormones & calcitonin (~80 mL/min rich blood flow)",
    whatItDoes:
      "Butterfly-shaped master thermostat gland wrapping the front of the upper windpipe: its midline isthmus bridges left and right lobes that release T3 and T4 thyroid hormones to set resting metabolic speed, heart rate, body warmth, and nervous-system alertness, while parafollicular C cells secrete calcitonin to temper blood calcium spikes.",
    pathwaySummary:
      "Hugs the anterior trachea across cartilage rings 2–4 immediately beneath the cricoid cartilage (C6–T1), covered anteriorly by thin strap muscles and flanked laterally by the carotid sheaths.",
    connectedTo: [
      "endo-thyroid-lobe-right",
      "endo-thyroid-lobe-left",
      "resp-thyroid-cartilage",
      "resp-cricoid-cartilage",
      "resp-trachea",
      "art-carotid-common-left",
      "art-carotid-common-right",
    ],
    clinicalRelevance:
      "Overactive hormone release (hyperthyroidism) accelerates heart rate, causes tremor and heat intolerance, while underactive output (hypothyroidism) slows metabolism and causes fatigue and cold sensitivity. Visible enlargement forms a goiter.",
    clinicalImpact:
      "Large goiters or thyroid nodules can compress the trachea or esophagus behind the isthmus, and thyroid surgery must protect the adjacent recurrent laryngeal nerves and parathyroid glands.",
    funFact:
      "Gram for gram, your thyroid gland receives about five times more blood flow than your kidneys—making it one of the most richly perfused organs in the human body.",
    researchSectionId: "endocrine-regulation",
    researchKey: "thyroid-isthmus",
    histology:
      "Spherical thyroid follicles lined by simple cuboidal thyrocytes surrounding eosinophilic thyroglobulin colloid; scattered clear parafollicular C cells secrete calcitonin.",
    biologyTopics: [
      "Hypothalamic-pituitary-thyroid (HPT) axis",
      "Iodine organification & T3/T4 synthesis",
      "Basal metabolic rate regulation",
      "Calcitonin calcium balance",
    ],
    bloodSupply: "Superior thyroid arteries (external carotid) and inferior thyroid arteries (thyrocervical trunk).",
    innervation: "Superior, middle, and inferior cervical sympathetic ganglia (vasomotor); secretion driven humorally by pituitary TSH.",
    sources: [
      {
        title: "17.4 The Thyroid Gland",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/17-4-the-thyroid-gland",
        note: "Covers thyroid follicles, colloid, T3/T4 metabolism, and calcitonin.",
      },
      {
        title: "The Thyroid Gland",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/neck/viscera/thyroid-gland/",
        note: "Details isthmus across tracheal rings 2–4 and neurovascular relations.",
      },
    ],
    organShape: {
      kind: "thyroid",
      center: [0.0, 1.466, 0.024],
      scale: [0.028, 0.024, 0.016],
    },
  },
  {
    id: "endo-thyroid-lobe-right",
    name: "Right Thyroid Lobe",
    latinName: "Lobus dexter glandulae thyroideae",
    system: "organ",
    subsystem: "Endocrine System",
    region: "head_neck",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#f472b6",
    radiusMm: 8.5,
    points: [
      [-0.026, 1.488, 0.018],
      [-0.024, 1.468, 0.022],
      [-0.020, 1.448, 0.018],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Continuous iodine trapping & colloid hormone storage (~2–3 months reserve)",
    whatItDoes:
      "Forms the right vertical wing of the thyroid butterfly, housing millions of colloid-filled follicles that store months of ready-made T3 and T4 hormones and release them steadily in response to pituitary TSH.",
    pathwaySummary:
      "Ascends lateral to the right trachea, cricoid cartilage, and lower thyroid cartilage from tracheal ring 6 up toward the oblique line of the thyroid lamina, right against the right recurrent laryngeal nerve behind it.",
    connectedTo: [
      "endo-thyroid-isthmus",
      "endo-parathyroid-sup-right",
      "endo-parathyroid-inf-right",
      "resp-trachea",
      "art-carotid-common-right",
      "vein-jugular-int-right",
    ],
    clinicalRelevance:
      "Benign nodules are common in the lateral thyroid lobes and easily inspected via neck ultrasound; enlargement can gently deviate the windpipe away from midline.",
    clinicalImpact:
      "Unilateral lobectomy usually leaves enough thyroid tissue in the remaining lobe and isthmus to sustain normal metabolic hormone levels.",
    funFact:
      "Unlike almost every other endocrine gland that releases hormones right after making them, your thyroid stockpiles a full 2- to 3-month supply locked inside its microscopic colloid pools.",
    researchSectionId: "endocrine-regulation",
    researchKey: "thyroid-lobe-right",
    histology: "Lobulated follicles surrounded by dense fenestrated capillary baskets and clear parafollicular C cells.",
    biologyTopics: ["Colloid thyroglobulin reservoir", "TSH feedback loop", "Recurrent laryngeal nerve proximity"],
    bloodSupply: "Right superior and inferior thyroid arteries; superior, middle, and inferior thyroid veins.",
    innervation: "Cervical sympathetic trunk fibers accompanying thyroid arteries.",
    sources: [
      {
        title: "The Thyroid Gland",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/neck/viscera/thyroid-gland/",
        note: "Covers lateral lobe boundaries and adjacent carotid sheath.",
      },
      {
        title: "Thyroid Diseases",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/thyroiddiseases.html",
        note: "Plain-English guide to thyroid nodules, goiter, and hormone balance.",
      },
    ],
  },
  {
    id: "endo-thyroid-lobe-left",
    name: "Left Thyroid Lobe",
    latinName: "Lobus sinister glandulae thyroideae",
    system: "organ",
    subsystem: "Endocrine System",
    region: "head_neck",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#f472b6",
    radiusMm: 8.5,
    points: [
      [0.026, 1.488, 0.018],
      [0.024, 1.468, 0.022],
      [0.020, 1.448, 0.018],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Continuous iodine trapping & colloid hormone storage (~2–3 months reserve)",
    whatItDoes:
      "Matches the right lobe in synthesizing T3, T4, and calcitonin—driving cellular oxygen consumption, mitochondrial heat output, and healthy bone turnover across every organ system.",
    pathwaySummary:
      "Rests alongside the left face of the cricoid and upper tracheal rings, medial to the left common carotid artery and internal jugular vein and directly anterior to the left recurrent laryngeal nerve and esophagus.",
    connectedTo: [
      "endo-thyroid-isthmus",
      "endo-parathyroid-sup-left",
      "endo-parathyroid-inf-left",
      "resp-trachea",
      "art-carotid-common-left",
      "vein-jugular-int-left",
    ],
    clinicalRelevance:
      "Because it glides up and down inside the pretracheal fascia along with the larynx, asking a patient to swallow lets clinicians tell thyroid lumps apart from superficial neck lymph nodes.",
    clinicalImpact:
      "Autoimmune attack (Hashimoto thyroiditis) gradually shrinks follicular output, while Graves antibodies overstimulate both lobes causing diffuse enlargement.",
    funFact:
      "Every time you swallow, both lobes of your thyroid gland bob upward right alongside your Adam's apple inside the same fibrous fascial envelope.",
    researchSectionId: "endocrine-regulation",
    researchKey: "thyroid-lobe-left",
    histology: "Colloid-filled cuboidal epithelial follicles separated by thin fibrous septa rich in fenestrated capillaries.",
    biologyTopics: ["Thyroid swallowing mobility", "Hashimoto vs Graves immunology"],
    bloodSupply: "Left superior and inferior thyroid arteries; venous drainage into IJV and left brachiocephalic vein.",
    innervation: "Cervical sympathetic ganglia (vasomotor tone).",
    sources: [
      {
        title: "The Thyroid Gland",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/neck/viscera/thyroid-gland/",
        note: "Details left lobe relations to esophagus, trachea, and recurrent laryngeal nerve.",
      },
      {
        title: "17.4 The Thyroid Gland",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/17-4-the-thyroid-gland",
        note: "Explains follicular synthesis and metabolic actions.",
      },
    ],
  },
  {
    id: "endo-parathyroid-sup-right",
    name: "Right Superior Parathyroid Gland",
    latinName: "Glandula parathyroidea superior dextra",
    system: "organ",
    subsystem: "Endocrine System",
    region: "head_neck",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#fbbf24",
    radiusMm: 3.5,
    points: [
      [-0.028, 1.482, 0.008],
      [-0.026, 1.476, 0.006],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Rapid PTH pulse within seconds of falling blood Ca2+",
    whatItDoes:
      "Rice-grain-sized calcium thermostat tucked behind the upper right thyroid lobe. Whenever ionized blood calcium dips even slightly, it releases parathyroid hormone (PTH) to mobilize calcium from bone, slow urinary calcium loss, and trigger kidney vitamin D activation to boost gut calcium uptake.",
    pathwaySummary:
      "Sits reliably on the posteromedial surface of the upper right thyroid lobe near the cricothyroid junction (just posterior to the entry point of the recurrent laryngeal nerve).",
    connectedTo: ["endo-thyroid-lobe-right", "resp-cricoid-cartilage"],
    clinicalRelevance:
      "Hyperparathyroidism from a benign overgrowth spikes blood calcium ('stones, bones, groans'), while accidental removal during thyroid surgery drops calcium dangerously low causing muscle spasms (tetany).",
    clinicalImpact:
      "Loss of all four glands causes acute hypocalcemia with tingling lips, carpopedal cramps, and dangerous cardiac arrhythmias.",
    funFact:
      "Derived embryologically from the fourth pharyngeal pouch, the superior parathyroids migrate much less than the inferior ones—making their posterior location remarkably predictable for surgeons.",
    researchSectionId: "endocrine-regulation",
    researchKey: "parathyroid-sup-right",
    histology: "Dense cords of chief (principal) cells secreting PTH plus larger eosinophilic oxyphil cells embedded in vascular adipose stroma.",
    biologyTopics: ["Calcium-sensing receptor (CaSR)", "PTH-vitamin D-calcitonin triad"],
    bloodSupply: "Primarily right inferior thyroid artery (anastomosing with superior thyroid artery).",
    innervation: "Cervical sympathetic vasomotor fibers; PTH secretion governed directly by ionized serum Ca2+.",
    sources: [
      {
        title: "17.5 The Parathyroid Glands",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/17-5-the-parathyroid-glands",
        note: "Covers chief cells, oxyphil cells, and calcium homeostasis.",
      },
      {
        title: "The Parathyroid Glands",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/neck/viscera/parathyroid-glands/",
        note: "Details consistent location of superior parathyroids.",
      },
    ],
  },
  {
    id: "endo-parathyroid-sup-left",
    name: "Left Superior Parathyroid Gland",
    latinName: "Glandula parathyroidea superior sinistra",
    system: "organ",
    subsystem: "Endocrine System",
    region: "head_neck",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#fbbf24",
    radiusMm: 3.5,
    points: [
      [0.028, 1.482, 0.008],
      [0.026, 1.476, 0.006],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Rapid PTH pulse within seconds of falling blood Ca2+",
    whatItDoes:
      "Works in concert with the other three parathyroid glands to hold blood calcium inside a razor-tight physiological range essential for nerve firing, skeletal muscle contraction, and normal heartbeat rhythm.",
    pathwaySummary:
      "Adheres to the back of the upper-middle left thyroid lobe directly behind the cricothyroid joint, supplied largely by the left inferior thyroid artery.",
    connectedTo: ["endo-thyroid-lobe-left", "resp-cricoid-cartilage"],
    clinicalRelevance:
      "A tiny benign adenoma on one parathyroid gland is the most frequent cause of outpatient elevated blood calcium and recurring kidney stones.",
    clinicalImpact:
      "Uncontrolled excess PTH slowly thins bone mineral density (osteoporosis) while raising urinary calcium precipitation into kidney stones.",
    funFact:
      "Because all four glands weigh barely 150 milligrams combined, surgeons rely on their signature golden-tan color to tell them apart from darker reddish thyroid tissue.",
    researchSectionId: "endocrine-regulation",
    researchKey: "parathyroid-sup-left",
    histology: "Chief cells packed with PTH secretory granules, oxyphil cells, and mature adipocytes.",
    biologyTopics: ["Bone osteoclast stimulation", "Renal phosphate wasting"],
    bloodSupply: "Left inferior thyroid artery.",
    innervation: "Cervical sympathetic fibers; direct humoral CaSR regulation.",
    sources: [
      {
        title: "The Parathyroid Glands",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/neck/viscera/parathyroid-glands/",
        note: "Covers left superior parathyroid arterial supply and embryonic origin.",
      },
      {
        title: "Parathyroid Disorders",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/parathyroiddisorders.html",
        note: "Plain-English guide to hyper- and hypoparathyroidism.",
      },
    ],
  },
  {
    id: "endo-parathyroid-inf-right",
    name: "Right Inferior Parathyroid Gland",
    latinName: "Glandula parathyroidea inferior dextra",
    system: "organ",
    subsystem: "Endocrine System",
    region: "head_neck",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#fcd34d",
    radiusMm: 3.5,
    points: [
      [-0.024, 1.454, 0.008],
      [-0.022, 1.448, 0.008],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Rapid PTH pulse within seconds of falling blood Ca2+",
    whatItDoes:
      "Monitors arterial calcium levels continuously and secretes parathyroid hormone to keep nerve excitability, bone remodeling, and blood clotting operating seamlessly.",
    pathwaySummary:
      "Typically sits along the posterior lower pole of the right thyroid lobe anterior to the recurrent laryngeal nerve, though its embryologic descent alongside the thymus occasionally leaves it lower near the upper chest.",
    connectedTo: ["endo-thyroid-lobe-right", "lymph-thymus"],
    clinicalRelevance:
      "Because it travels farther in early embryonic development (from the third pharyngeal pouch along with the thymus), the inferior parathyroid varies more in exact height than the superior gland.",
    clinicalImpact:
      "Preserving even one healthy vascularized parathyroid gland is usually enough to keep adult blood calcium normal.",
    funFact:
      "Anatomically, your 'inferior' parathyroids actually come from a HIGHER embryonic pouch (the 3rd pouch) than your 'superior' parathyroids (the 4th pouch)—they simply pass each other on the way down!",
    researchSectionId: "endocrine-regulation",
    researchKey: "parathyroid-inf-right",
    histology: "Chief and oxyphil cell cords nested inside rich sinusoidal capillaries.",
    biologyTopics: ["Third pharyngeal pouch descent", "Calcium-regulated exocytosis"],
    bloodSupply: "Right inferior thyroid artery.",
    innervation: "Cervical sympathetic vasomotor nerves.",
    sources: [
      {
        title: "The Parathyroid Glands",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/neck/viscera/parathyroid-glands/",
        note: "Explains variable inferior parathyroid position along thymic path.",
      },
      {
        title: "17.5 The Parathyroid Glands",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/17-5-the-parathyroid-glands",
        note: "Overview of PTH endocrine feedback.",
      },
    ],
  },
  {
    id: "endo-parathyroid-inf-left",
    name: "Left Inferior Parathyroid Gland",
    latinName: "Glandula parathyroidea inferior sinistra",
    system: "organ",
    subsystem: "Endocrine System",
    region: "head_neck",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#fcd34d",
    radiusMm: 3.5,
    points: [
      [0.024, 1.454, 0.008],
      [0.022, 1.448, 0.008],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Rapid PTH pulse within seconds of falling blood Ca2+",
    whatItDoes:
      "Completes the four-gland parathyroid safety net governing extracellular calcium, phosphate excretion in the kidneys, and vitamin D conversion.",
    pathwaySummary:
      "Rests behind the inferior pole of the left thyroid lobe anterior to the left recurrent laryngeal nerve near the superior thymic extension.",
    connectedTo: ["endo-thyroid-lobe-left", "lymph-thymus"],
    clinicalRelevance:
      "Pre-operative sestamibi or ultrasound scans locate ectopic inferior parathyroids that occasionally tuck all the way down beside the thymus in the upper chest.",
    clinicalImpact:
      "Overactivity raises calcium causing fatigue, bone aching, and kidney stones; insufficiency causes neuromuscular irritability and tingling.",
    funFact:
      "Your parathyroid glands don't wait for orders from the brain or pituitary—they directly 'taste' blood calcium molecules every single second.",
    researchSectionId: "endocrine-regulation",
    researchKey: "parathyroid-inf-left",
    histology: "Chief cells, scattered oxyphil clusters, and fenestrated endothelial sinusoids.",
    biologyTopics: ["Ectopic thymic parathyroid", "Autonomous Ca2+ sensing"],
    bloodSupply: "Left inferior thyroid artery.",
    innervation: "Cervical sympathetic vasomotor fibers.",
    sources: [
      {
        title: "The Parathyroid Glands",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/neck/viscera/parathyroid-glands/",
        note: "Covers left inferior parathyroid position and surgical landmarks.",
      },
      {
        title: "Parathyroid Disorders",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/parathyroiddisorders.html",
        note: "Overview of PTH imbalances and treatment.",
      },
    ],
  },
  {
    id: "endo-adrenal-cortex-left",
    name: "Left Adrenal Cortex",
    latinName: "Cortex glandulae suprarenalis sinistrae",
    system: "organ",
    subsystem: "Endocrine System",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#f59e0b",
    radiusMm: 7.2,
    points: [
      [0.046, 1.150, -0.028],
      [0.056, 1.154, -0.032],
      [0.066, 1.148, -0.032],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Three steroid hormone zones: aldosterone, cortisol, androgens",
    whatItDoes:
      "Outer yellow lipid-rich steroid shell forming ~80–90% of the left adrenal gland. Organized into three concentric layers (GFR: Glomerulosa -> aldosterone for salt/BP; Fasciculata -> cortisol for stress/glucose; Reticularis -> weak adrenal androgens).",
    pathwaySummary:
      "Surrounds the inner left adrenal medulla atop the superior-medial pole of the left kidney behind the stomach and splenic vessels.",
    connectedTo: ["urin-adrenal-left", "endo-adrenal-medulla-left", "organ-kidney-left", "art-aorta-abdominal"],
    clinicalRelevance:
      "Autoimmune destruction causes Addison disease (cortisol/aldosterone deficiency with low blood pressure and skin darkening), while cortisol excess triggers Cushing syndrome.",
    clinicalImpact:
      "Loss of aldosterone and cortisol causes dangerous sodium loss, shock during stress or illness, and severe hypoglycemia.",
    funFact:
      "Students remember the three adrenal cortex zones from outside in as 'GFR — Salt, Sugar, Sex': Glomerulosa (salt), Fasciculata (sugar), Reticularis (androgens).",
    researchSectionId: "endocrine-regulation",
    researchKey: "adrenal-cortex-left",
    histology: "Lipid-droplet-rich steroidogenic cells arranged in arched glomeruli (zona glomerulosa), straight cords (fasciculata), and branching networks (reticularis).",
    biologyTopics: ["HPA stress axis (CRH-ACTH-cortisol)", "RAAS aldosterone control", "Steroidogenesis from cholesterol"],
    bloodSupply: "Superior, middle, and inferior suprarenal arteries; drains through central vein into left renal vein.",
    innervation: "Humoral control via pituitary ACTH and angiotensin II (minimal direct autonomic innervation).",
    sources: [
      {
        title: "17.6 The Adrenal Glands",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/17-6-the-adrenal-glands",
        note: "Covers zona glomerulosa, fasciculata, and reticularis hormones.",
      },
      {
        title: "Adrenal Gland Disorders",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/adrenalglanddisorders.html",
        note: "Plain-English reference on Addison and Cushing syndromes.",
      },
    ],
    organShape: {
      kind: "adrenal",
      center: [0.056, 1.150, -0.031],
      scale: [0.018, 0.014, 0.012],
    },
  },
  {
    id: "endo-adrenal-medulla-left",
    name: "Left Adrenal Medulla",
    latinName: "Medulla glandulae suprarenalis sinistrae",
    system: "organ",
    subsystem: "Endocrine System",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#fb7185",
    radiusMm: 4.8,
    points: [
      [0.050, 1.148, -0.030],
      [0.060, 1.146, -0.032],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Instant fight-or-flight catecholamine dump (~80% epinephrine, 20% norepinephrine)",
    whatItDoes:
      "Modified sympathetic ganglion core tucked inside the left adrenal cortex. Activated directly by preganglionic spinal fibers to flood the blood with adrenaline (epinephrine) and noradrenaline—spiking heart rate, dilating airways, and mobilizing muscle fuel within heartbeats.",
    pathwaySummary:
      "Forms the vascular dark-red central core inside the crescent-shaped left adrenal gland draining straight into the left suprarenal and left renal veins.",
    connectedTo: ["urin-adrenal-left", "endo-adrenal-cortex-left", "vein-renal-left", "ans-sympathetic-chain-left"],
    clinicalRelevance:
      "A rare catecholamine-secreting tumor (pheochromocytoma) triggers sudden pounding palpitations, profuse sweating, pale skin, and dramatic blood-pressure spikes.",
    clinicalImpact:
      "Inappropriate adrenaline surges strain the heart and blood vessels, while blunted medullary output reduces rapid emergency compensation for low blood sugar.",
    funFact:
      "Blood percolates straight through the cortisol-rich outer cortex before hitting the medulla—and cortisol actually switches on the enzyme that turns noradrenaline into adrenaline!",
    researchSectionId: "endocrine-regulation",
    researchKey: "adrenal-medulla-left",
    histology: "Chromaffin cells (neural-crest origin) rich in catecholamine-filled granules clustered around wide fenestrated sinusoids.",
    biologyTopics: ["Neural crest chromaffin origin", "Sympathoadrenal fight-or-flight", "PNMT cortisol induction"],
    bloodSupply: "Cortical-medullary portal sinusoids plus direct medullary arterioles; drains to left renal vein.",
    innervation: "Direct preganglionic cholinergic sympathetic fibers (T5–T9 greater splanchnic nerve).",
    sources: [
      {
        title: "17.6 The Adrenal Glands",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/17-6-the-adrenal-glands",
        note: "Covers chromaffin cells and epinephrine/norepinephrine release.",
      },
      {
        title: "Pheochromocytoma",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/pheochromocytoma.html",
        note: "Overview of catecholamine-secreting adrenal medullary tumors.",
      },
    ],
  },
  {
    id: "endo-adrenal-cortex-right",
    name: "Right Adrenal Cortex",
    latinName: "Cortex glandulae suprarenalis dextrae",
    system: "organ",
    subsystem: "Endocrine System",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#f59e0b",
    radiusMm: 7.2,
    points: [
      [-0.046, 1.134, -0.028],
      [-0.056, 1.138, -0.032],
      [-0.066, 1.132, -0.032],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Three steroid hormone zones: aldosterone, cortisol, androgens",
    whatItDoes:
      "Partners symmetrically with the left cortex to manufacture life-sustaining aldosterone, cortisol, and adrenal androgens—defending blood pressure, sodium balance, wound healing, and blood sugar during fasting or infection.",
    pathwaySummary:
      "Forms the pyramidal outer steroid rind perched atop the right kidney immediately posterior to the right liver lobe and directly beside the inferior vena cava.",
    connectedTo: ["urin-adrenal-right", "endo-adrenal-medulla-right", "organ-kidney-right", "art-aorta-abdominal"],
    clinicalRelevance:
      "High-dose steroid medicines suppress natural pituitary ACTH signaling over time, temporarily shrinking both adrenal cortices—the reason steroids are tapered gradually rather than stopped overnight.",
    clinicalImpact:
      "Sudden cortical failure during major illness or severe bleeding (adrenal crisis) leads to profound weakness, vomiting, low sodium, high potassium, and circulatory collapse.",
    funFact:
      "Every morning just before you wake up, your right and left adrenal cortices deliver a coordinated 'cortisol awakening response' peak to smoothly ramp up alertness and blood glucose.",
    researchSectionId: "endocrine-regulation",
    researchKey: "adrenal-cortex-right",
    histology: "Three concentric steroidogenic zones rich in smooth ER and tubular mitochondria.",
    biologyTopics: ["Circadian cortisol rhythm", "Exogenous steroid HPA suppression", "RAAS mineralocorticoids"],
    bloodSupply: "Right superior, middle, and inferior suprarenal arteries; short right suprarenal vein to IVC.",
    innervation: "Pituitary ACTH and angiotensin II humoral signaling.",
    sources: [
      {
        title: "Anatomy, Abdomen and Pelvis: Adrenal Glands (Suprarenal Glands)",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK482264/",
        note: "Details right pyramidal cortex relations to IVC and liver.",
      },
      {
        title: "17.6 The Adrenal Glands",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/17-6-the-adrenal-glands",
        note: "Explains corticosteroid classes and stress physiology.",
      },
    ],
    organShape: {
      kind: "adrenal",
      center: [-0.056, 1.134, -0.031],
      scale: [0.018, 0.014, 0.012],
    },
  },
  {
    id: "endo-adrenal-medulla-right",
    name: "Right Adrenal Medulla",
    latinName: "Medulla glandulae suprarenalis dextrae",
    system: "organ",
    subsystem: "Endocrine System",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#fb7185",
    radiusMm: 4.8,
    points: [
      [-0.050, 1.132, -0.030],
      [-0.060, 1.130, -0.032],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Instant fight-or-flight catecholamine dump directly toward IVC",
    whatItDoes:
      "Acts as an emergency neuroendocrine broadcast station firing epinephrine and norepinephrine straight into the nearby inferior vena cava within seconds of fear, exercise, trauma, or low blood sugar.",
    pathwaySummary:
      "Nestled centrally inside the pyramidal right adrenal gland, emptying via the ultra-short right suprarenal vein straight into the posterolateral IVC.",
    connectedTo: ["urin-adrenal-right", "endo-adrenal-cortex-right", "vein-ivc", "ans-sympathetic-chain-right"],
    clinicalRelevance:
      "Because the right suprarenal vein is very short and enters the massive IVC directly, right adrenal surgery demands meticulous vascular control.",
    clinicalImpact:
      "Excess catecholamine surges drive severe headaches and dangerous hypertension; acute medullary bleeding impairs emergency sympathetic tone.",
    funFact:
      "The right adrenal medulla has an express on-ramp straight into the heart—its short drainage vein dumps adrenaline directly into the inferior vena cava just centimeters below the diaphragm.",
    researchSectionId: "endocrine-regulation",
    researchKey: "adrenal-medulla-right",
    histology: "Clusters of pale chromaffin cells wrapped by fenestrated venous capillaries and myelinated preganglionic axons.",
    biologyTopics: ["Direct IVC venous drainage", "Emergency glucose mobilization"],
    bloodSupply: "Cortical sinusoids and direct capsular arterioles draining into IVC.",
    innervation: "Right greater thoracic splanchnic preganglionic sympathetic fibers (T5–T9).",
    sources: [
      {
        title: "Anatomy, Abdomen and Pelvis: Adrenal Glands (Suprarenal Glands)",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK482264/",
        note: "Contrasts short right adrenal vein into IVC vs longer left vein.",
      },
      {
        title: "17.6 The Adrenal Glands",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/17-6-the-adrenal-glands",
        note: "Covers sympathetic-medullary reflex integration.",
      },
    ],
  },
  {
    id: "endo-pancreatic-islets",
    name: "Pancreatic Islets of Langerhans",
    latinName: "Insulae pancreaticae (Langerhans)",
    system: "organ",
    subsystem: "Endocrine System",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "node_chain",
    color: "#fbbf24",
    radiusMm: 6.0,
    points: [
      [0.012, 1.090, 0.004],
      [0.044, 1.100, 0.000],
      [0.072, 1.110, -0.008],
      [0.092, 1.116, -0.012],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Continuous blood-glucose sensing driving insulin & glucagon pulses",
    whatItDoes:
      "Roughly one million microscopic hormone-making islands scattered across the pancreas (heaviest in the tail) acting as the body's automated blood-sugar thermostat: beta cells release insulin to tuck glucose safely into cells after meals, alpha cells release glucagon to free stored liver glucose during fasting, and delta cells secrete somatostatin to fine-tune both.",
    pathwaySummary:
      "Embedded within the exocrine acinar bed along the pancreatic body and tail, pouring hormones directly into fenestrated capillaries feeding the splenic and hepatic portal veins straight to the liver.",
    connectedTo: ["dig-pancreas", "vein-hepatic-portal", "organ-liver", "art-celiac-trunk"],
    clinicalRelevance:
      "Autoimmune destruction of beta cells causes Type 1 diabetes (absolute insulin loss), while cellular insulin resistance coupled with worn-out beta cells drives Type 2 diabetes.",
    clinicalImpact:
      "Loss of balanced insulin/glucagon control produces wild blood-sugar highs damaging eyes, kidneys, nerves, and blood vessels—or dangerously low blood sugar impairing brain function.",
    funFact:
      "Although these endocrine islets occupy less than 2% of total pancreas volume, they quietly steal roughly 15–20% of the entire organ's blood supply so they can taste blood sugar in real time.",
    researchSectionId: "endocrine-regulation",
    researchKey: "pancreatic-islets",
    histology: "Spherical vascular micro-organs containing ~65% beta cells (insulin), ~25% alpha cells (glucagon), ~5% delta cells (somatostatin), and PP cells amid fenestrated capillaries.",
    biologyTopics: ["GLUT2 glucose sensing", "Insulin vs glucagon homeostasis", "Type 1 & Type 2 diabetes", "First-pass portal insulin signaling"],
    bloodSupply: "Dense insular arteriolar network from splenic and pancreaticoduodenal arteries draining to hepatic portal vein.",
    innervation: "Vagal parasympathetic (stimulates insulin during meals) and sympathetic alpha-2 (suppresses insulin in stress).",
    sources: [
      {
        title: "17.9 The Endocrine Pancreas",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/17-9-the-endocrine-pancreas",
        note: "Covers alpha, beta, delta, and F cell physiology and blood glucose control.",
      },
      {
        title: "Diabetes",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/diabetes.html",
        note: "Plain-English reference on insulin signaling and islet cell disorders.",
      },
    ],
  },

  // =========================================================================
  // DIGESTIVE & HEPATOBILIARY SYSTEM (existing 20 + 22 new = 42 structures)
  // =========================================================================
  {
    id: "dig-oral-cavity",
    name: "Oral Cavity & Tongue",
    latinName: "Cavitas oris et lingua",
    system: "organ",
    subsystem: "Upper GI Tract & Stomach",
    region: "head_neck",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#fb923c",
    radiusMm: 13.0,
    points: [
      [0.0, 1.564, 0.072],
      [0.0, 1.566, 0.056],
      [0.0, 1.565, 0.038],
      [0.0, 1.558, 0.022],
      [0.0, 1.548, 0.010],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Mechanical chewing & amylase digestion; swallow bolus launch in ~1 s",
    whatItDoes:
      "Starts digestion both physically and chemically: teeth shear and grind food into tiny particles while the muscular tongue mixes bites with saliva, detects sweet, salty, sour, bitter, and umami tastes, and shapes a smooth moist bolus launched safely into the throat.",
    pathwaySummary:
      "Spans horizontally from the lips and dental arches beneath the hard and soft palates back to the oropharyngeal isthmus where the tongue base meets the oropharynx.",
    connectedTo: [
      "dig-tongue",
      "dig-dental-arch-upper",
      "dig-dental-arch-lower",
      "dig-salivary-parotid-left",
      "dig-salivary-parotid-right",
      "dig-salivary-submandibular-left",
      "dig-salivary-submandibular-right",
      "dig-salivary-sublingual-left",
      "dig-salivary-sublingual-right",
      "resp-pharynx",
      "resp-oropharynx",
      "lymph-tonsils-waldeyer",
      "cns-cn5-trigeminal",
      "cns-cn7-facial",
    ],
    clinicalRelevance:
      "Oral mucosal tissues heal faster than almost any skin on the body thanks to dense blood flow and salivary growth factors, yet dental infections or tongue swelling can quickly impair chewing, speech, or airway clearance.",
    clinicalImpact:
      "Jaw trauma, tongue swelling, or cranial nerve weakness disrupts chewing, speech articulation, and swallow safety—increasing choking risk and preventing normal food intake.",
    funFact:
      "Your tongue is not one single muscle—it is an interlocking hydrostat of eight paired muscles working together with no internal bones, much like an elephant's trunk.",
    researchSectionId: "abdominal-circulation",
    researchKey: "oral-cavity",
    histology:
      "Non-keratinized stratified squamous mucosa on cheeks/floor and parakeratinized/masticatory epithelium on hard palate and gingiva.",
    biologyTopics: ["Mastication biomechanics", "Salivary amylase initiation", "Oral mucosal rapid healing"],
    bloodSupply: "Facial, lingual, maxillary, and greater palatine arterial branches.",
    innervation: "Trigeminal (CN V2/V3) sensory; facial (CN VII) anterior taste; glossopharyngeal (CN IX) posterior sensation/taste.",
    sources: [
      {
        title: "23.3 The Mouth, Pharynx, and Esophagus",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-3-the-mouth-pharynx-and-esophagus",
        note: "Covers teeth, tongue musculature, taste, and bolus formation.",
      },
      {
        title: "Digestive System",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/digestivesystem.html",
        note: "Plain-English overview of digestion starting in the mouth.",
      },
    ],
  },
  {
    id: "dig-tongue",
    name: "Tongue (Intrinsic & Extrinsic Muscles)",
    latinName: "Lingua",
    system: "organ",
    subsystem: "Upper GI Tract & Stomach",
    region: "head_neck",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#f43f5e",
    radiusMm: 10.5,
    points: [
      [0.0, 1.564, 0.064],
      [0.0, 1.568, 0.044],
      [0.0, 1.560, 0.024],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "High-speed muscular hydrostat shaping speech & pushing swallow bolus",
    whatItDoes:
      "A nimble bone-free muscle organ performing three vital roles: positioning food precisely between chewing teeth, reading flavor via thousands of taste buds across its papillae, and articulating crisp speech consonants while launching swallowed food cleanly into the oropharynx.",
    pathwaySummary:
      "Anchors posteriorly to the hyoid bone and mandible via extrinsic muscles (genioglossus, hyoglossus, styloglossus, palatoglossus) while its intrinsic fibers curl, flatten, and point the free anterior two-thirds inside the mouth.",
    connectedTo: ["dig-oral-cavity", "bone-hyoid", "bone-mandible", "resp-oropharynx", "resp-epiglottis", "lymph-tonsil-lingual"],
    clinicalRelevance:
      "Because genioglossus keeps the tongue pulled forward away from the throat wall, unilateral CN XII (hypoglossal) weakness causes the tongue to deviate toward the injured side when stuck out.",
    clinicalImpact:
      "Severe swelling (angioedema) or loss of tone during deep sleep/anesthesia lets the tongue base fall backward and acutely block the oropharyngeal airway.",
    funFact:
      "Unlike every other skeletal muscle anchored across a rigid joint, your tongue changes shape by squeezing incompressible muscle volume—like an octopus arm.",
    researchSectionId: "abdominal-circulation",
    researchKey: "tongue",
    histology:
      "Interwoven bundles of striated skeletal muscle in three perpendicular planes topped by specialized dorsal papillae (filiform, fungiform, foliate, circumvallate) housing taste buds.",
    biologyTopics: ["Muscular hydrostat mechanics", "Gustatory taste transduction", "Hypoglossal CN XII motor map"],
    bloodSupply: "Paired lingual arteries branching from the external carotid arteries.",
    innervation: "Motor: hypoglossal (CN XII) except palatoglossus (CN X). Anterior 2/3 taste CN VII, touch CN V3; posterior 1/3 both CN IX.",
    sources: [
      {
        title: "Anatomy, Head and Neck, Tongue Taste Buds",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK539696/",
        note: "Covers intrinsic vs extrinsic muscles and triple-nerve sensory/taste split.",
      },
      {
        title: "23.3 The Mouth, Pharynx, and Esophagus",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-3-the-mouth-pharynx-and-esophagus",
        note: "Details tongue papillae and bolus propulsion.",
      },
    ],
  },
  {
    id: "dig-dental-arch-upper",
    name: "Maxillary (Upper) Dental Arch",
    latinName: "Arcus dentalis superior (maxillaris)",
    system: "organ",
    subsystem: "Upper GI Tract & Stomach",
    region: "head_neck",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#fef3c7",
    radiusMm: 7.5,
    points: [
      [-0.026, 1.574, 0.056],
      [-0.014, 1.575, 0.072],
      [0.0, 1.575, 0.076],
      [0.014, 1.575, 0.072],
      [0.026, 1.574, 0.056],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "16 adult teeth anchored by shock-absorbing periodontal ligaments",
    whatItDoes:
      "Fixed upper parabolic horseshoe of 16 adult teeth (4 incisors, 2 canines, 4 premolars, 6 molars) that slices, grips, and crushes food against the rising lower dental arch while shaping clear speech sounds.",
    pathwaySummary:
      "Sockets into the alveolar process of the left and right maxillae directly beneath the nasal cavity floor and maxillary paranasal sinuses.",
    connectedTo: ["dig-oral-cavity", "dig-dental-arch-lower", "bone-maxilla", "resp-sinus-maxillary", "cns-cn5-trigeminal"],
    clinicalRelevance:
      "Upper molar tooth roots sit millimeters below the maxillary sinus floor, so untreated dental root abscesses can trigger one-sided maxillary sinusitis.",
    clinicalImpact:
      "Tooth loss or severe periodontal infection impairs mastication efficiency and gradually causes surrounding alveolar jawbone resorption.",
    funFact:
      "Tooth enamel covering the crown of each tooth is the hardest biological mineral structure anywhere in the human body—even harder than dense cortical femur bone.",
    researchSectionId: "abdominal-circulation",
    researchKey: "dental-arch-upper",
    histology: "Hydroxyapatite enamel crown over tubular dentin, vascular dental pulp core, cementum root, and collagenous periodontal ligament (gomphosis joint).",
    biologyTopics: ["Hydroxyapatite enamel biomineralization", "Periodontal ligament proprioception", "Maxillary sinus proximity"],
    bloodSupply: "Anterior, middle, and posterior superior alveolar branches of the maxillary artery.",
    innervation: "Superior alveolar nerves arising from maxillary division of trigeminal nerve (CN V2).",
    sources: [
      {
        title: "23.3 The Mouth, Pharynx, and Esophagus",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-3-the-mouth-pharynx-and-esophagus",
        note: "Covers adult dental formula and tooth histology.",
      },
      {
        title: "Developmental Disturbances of the Teeth, Anomalies of Structure",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK574516/",
        note: "Details maxillary alveolar sockets and trigeminal innervation.",
      },
    ],
  },
  {
    id: "dig-dental-arch-lower",
    name: "Mandibular (Lower) Dental Arch",
    latinName: "Arcus dentalis inferior (mandibularis)",
    system: "organ",
    subsystem: "Upper GI Tract & Stomach",
    region: "head_neck",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#fef3c7",
    radiusMm: 7.5,
    points: [
      [-0.025, 1.558, 0.054],
      [-0.013, 1.559, 0.070],
      [0.0, 1.559, 0.074],
      [0.013, 1.559, 0.070],
      [0.025, 1.558, 0.054],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "16 adult teeth powered up to ~700 N bite force via masseter/temporalis",
    whatItDoes:
      "Mobile lower horseshoe of 16 adult teeth riding on the hinged jawbone to meet the upper arch with precise occlusion, cutting and grinding meals into safe swallowable particles.",
    pathwaySummary:
      "Embedded in the alveolar ridge of the mandible arching around the floor of the mouth and tongue, innervated by the inferior alveolar nerve coursing inside the mandibular canal.",
    connectedTo: ["dig-oral-cavity", "dig-dental-arch-upper", "bone-mandible", "musc-masseter-left", "musc-masseter-right", "cns-cn5-trigeminal"],
    clinicalRelevance:
      "Dentists numb the entire half of the lower dental arch with one targeted inferior alveolar nerve block just inside the inner mandible ramus.",
    clinicalImpact:
      "Impacted lower third molars (wisdom teeth) or jaw fractures can bruise the inferior alveolar nerve running directly underneath the molar roots, causing lower-lip numbness.",
    funFact:
      "Sensitive pressure receptors tucked in each periodontal ligament detect a single grain of sand barely 20 micrometers thick between your teeth—instantly triggering a jaw-opening reflex to save your enamel.",
    researchSectionId: "abdominal-circulation",
    researchKey: "dental-arch-lower",
    histology: "Enamel-capped dentin crowns anchored in mandibular alveolar sockets via fibrous periodontal ligaments.",
    biologyTopics: ["Mastication bite-force mechanics", "Dental occlusion", "Inferior alveolar nerve canal"],
    bloodSupply: "Inferior alveolar arteries branching from the maxillary arteries.",
    innervation: "Inferior alveolar nerve (mandibular division, CN V3).",
    sources: [
      {
        title: "Developmental Disturbances of the Teeth, Anomalies of Structure",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK574516/",
        note: "Covers mandibular arcade and inferior alveolar supply.",
      },
      {
        title: "23.3 The Mouth, Pharynx, and Esophagus",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-3-the-mouth-pharynx-and-esophagus",
        note: "Overview of incisor, canine, premolar, and molar roles.",
      },
    ],
  },
  {
    id: "dig-salivary-parotid-left",
    name: "Left Parotid & Submandibular Salivary Glands",
    latinName: "Glandula parotidea et submandibularis sinistra",
    system: "organ",
    subsystem: "Salivary & Pancreatic Glands",
    region: "head_neck",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#fdba74",
    radiusMm: 8.5,
    points: [
      [0.064, 1.582, 0.008],
      [0.066, 1.564, 0.018],
      [0.058, 1.546, 0.028],
      [0.044, 1.552, 0.042],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "~0.5–1.5 L total daily saliva output across all major pairs",
    whatItDoes:
      "Produces watery, enzyme-rich saliva packed with salivary amylase (which starts breaking down starches on the very first chew), lubricating mucins, tooth-protecting buffers, and germ-fighting antibodies.",
    pathwaySummary:
      "The left parotid gland sits directly in front of and below the left ear wrapping the jaw ramus (sending Stensen's duct forward across the cheek muscle into the upper mouth), paired below the jawline with the submandibular gland.",
    connectedTo: [
      "dig-oral-cavity",
      "dig-salivary-submandibular-left",
      "cns-cn7-facial",
      "lymph-cervical-left",
    ],
    clinicalRelevance:
      "The facial nerve (CN VII) tunnels straight through the substance of the parotid gland on its way to facial expression muscles, so parotid surgery requires delicate nerve preservation. Tiny calcium stones (sialolithiasis) can plug salivary ducts and trigger sharp cheek swelling during meals.",
    clinicalImpact:
      "Duct stones, infection, or gland radiation damage reduces saliva flow, causing painful mealtime swelling, dry mouth, rapid tooth decay, and difficulty swallowing dry foods.",
    funFact:
      "Simply smelling freshly baked bread or slicing a sour lemon triggers an autonomic reflex that boosts saliva flow from these glands up to tenfold before a single bite enters your mouth.",
    researchSectionId: "abdominal-circulation",
    researchKey: "parotid-gland-left",
    histology:
      "Purely serous branched tubuloalveolar acini secreting watery alpha-amylase saliva, surrounded by adipocytes and contractile myoepithelial cells.",
    biologyTopics: ["Serous amylase secretion", "CN VII intraparotid plexus", "Stensen duct anatomy"],
    bloodSupply: "External carotid branches (transverse facial and posterior auricular arteries).",
    innervation: "Parasympathetic secretomotor via glossopharyngeal nerve (CN IX -> otic ganglion -> auriculotemporal nerve).",
    sources: [
      {
        title: "23.3 The Mouth, Pharynx, and Esophagus",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-3-the-mouth-pharynx-and-esophagus",
        note: "Details parotid, submandibular, and sublingual salivary glands.",
      },
      {
        title: "Salivary Gland Disorders",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/salivaryglanddisorders.html",
        note: "Clinical guide to salivary duct stones, swelling, and dry mouth.",
      },
    ],
  },
  {
    id: "dig-salivary-parotid-right",
    name: "Right Parotid & Submandibular Salivary Glands",
    latinName: "Glandula parotidea et submandibularis dextra",
    system: "organ",
    subsystem: "Salivary & Pancreatic Glands",
    region: "head_neck",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#fdba74",
    radiusMm: 8.5,
    points: [
      [-0.064, 1.582, 0.008],
      [-0.066, 1.564, 0.018],
      [-0.058, 1.546, 0.028],
      [-0.044, 1.552, 0.042],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "~0.5–1.5 L total daily saliva output across all major pairs",
    whatItDoes:
      "Works symmetrically with the left salivary glands to bathe the right oral cavity in watery serous and mucous secretions—dissolving flavor molecules so taste buds can read them, moistening food for effortless swallowing, and washing away oral bacteria.",
    pathwaySummary:
      "Nestled over the right posterior jaw below the ear (parotid) and tucked inside the lower right mandibular angle (submandibular), emptying through slender ducts beside the right upper second molar and beneath the tongue.",
    connectedTo: [
      "dig-oral-cavity",
      "dig-salivary-submandibular-right",
      "cns-cn7-facial",
      "lymph-cervical-right",
    ],
    clinicalRelevance:
      "Viral infections like mumps classically inflame both parotid glands into tender cheek swelling, while chronic dehydration can thicken secretions and allow bacterial parotitis.",
    clinicalImpact:
      "Obstruction or inflammation produces throbbing jaw pain when eating, visibly swollen cheeks, dry mouth, and impaired early starch digestion.",
    funFact:
      "Over an average human lifetime, your paired salivary glands manufacture enough saliva to fill two full-sized backyard swimming pools.",
    researchSectionId: "abdominal-circulation",
    researchKey: "parotid-gland-right",
    histology:
      "Purely serous acinar lobules discharging into intercalated and striated ducts that modify electrolyte balance.",
    biologyTopics: ["Salivary IgA immunity", "Ductal electrolyte modification", "Mumps parotitis"],
    bloodSupply: "Right external carotid artery branches; retromandibular vein.",
    innervation: "Parasympathetic CN IX via otic ganglion; sympathetic vasomotor fibers.",
    sources: [
      {
        title: "23.3 The Mouth, Pharynx, and Esophagus",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-3-the-mouth-pharynx-and-esophagus",
        note: "Covers serous vs. mucous salivary secretion and autonomic regulation.",
      },
      {
        title: "Salivary Gland Disorders",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/salivaryglanddisorders.html",
        note: "Overview of parotitis, sialolithiasis, and duct anatomy.",
      },
    ],
  },
  {
    id: "dig-salivary-submandibular-left",
    name: "Left Submandibular Salivary Gland",
    latinName: "Glandula submandibularis sinistra",
    system: "organ",
    subsystem: "Salivary & Pancreatic Glands",
    region: "head_neck",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#fed7aa",
    radiusMm: 6.2,
    points: [
      [0.044, 1.542, 0.032],
      [0.028, 1.548, 0.048],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Supplies ~65–70% of resting baseline daily saliva volume",
    whatItDoes:
      "Walnut-sized mixed gland producing the lion's share of quiet resting saliva—combining watery enzymes with slick lubricating mucins to protect teeth and keep speech effortless.",
    pathwaySummary:
      "Curls around the posterior border of the mylohyoid muscle inside the left submandibular triangle, sending Wharton's duct forward under the tongue to open beside the lingual frenulum.",
    connectedTo: ["dig-oral-cavity", "dig-salivary-parotid-left", "bone-mandible", "lymph-cervical-left"],
    clinicalRelevance:
      "Because Wharton's duct climbs uphill and carries thicker calcium-rich mucinous saliva, ~80% of all salivary stones form inside the submandibular duct.",
    clinicalImpact:
      "A lodged duct stone causes sudden painful swelling underneath the left jawline right at the start of meals.",
    funFact:
      "That surprising tiny jet of liquid you sometimes accidentally squirt out when yawning ('gleeking') shoots straight from your submandibular ducts right behind your lower front teeth!",
    researchSectionId: "abdominal-circulation",
    researchKey: "submandibular-gland-left",
    histology: "Mixed tubuloacinar gland (~80% serous acini, ~20% mucous tubules capped by serous demilunes).",
    biologyTopics: ["Mixed mucoserous secretion", "Wharton duct stone susceptibility"],
    bloodSupply: "Facial and lingual arterial branches.",
    innervation: "Facial nerve (CN VII chorda tympani) via submandibular ganglion.",
    sources: [
      {
        title: "The Submandibular Gland",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/head/organs/salivary-glands/submandibular/",
        note: "Covers Wharton duct course and high stone prevalence.",
      },
      {
        title: "Salivary Gland Disorders",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/salivaryglanddisorders.html",
        note: "Plain-English guide to sialolithiasis.",
      },
    ],
  },
  {
    id: "dig-salivary-submandibular-right",
    name: "Right Submandibular Salivary Gland",
    latinName: "Glandula submandibularis dextra",
    system: "organ",
    subsystem: "Salivary & Pancreatic Glands",
    region: "head_neck",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#fed7aa",
    radiusMm: 6.2,
    points: [
      [-0.044, 1.542, 0.032],
      [-0.028, 1.548, 0.048],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Supplies ~65–70% of resting baseline daily saliva volume",
    whatItDoes:
      "Generates continuous mixed serous-mucous saliva keeping the right oral floor bathed in antimicrobial lysozyme, salivary buffers, and digestive amylase.",
    pathwaySummary:
      "Hooks symmetrically around the right mylohyoid muscle border beneath the mandible, emptying anteromedially at the right sublingual caruncle beside the tongue frenulum.",
    connectedTo: ["dig-oral-cavity", "dig-salivary-parotid-right", "bone-mandible", "lymph-cervical-right"],
    clinicalRelevance:
      "Clinicians gently palpate both submandibular triangles bimanually inside and under the mouth floor to distinguish salivary duct stones from firm cervical lymph nodes.",
    clinicalImpact:
      "Chronic duct blockage causes recurrent mealtime pain and progressive gland scarring if stones remain trapped.",
    funFact:
      "The lingual nerve literally loops under Wharton's duct like a sling—a landmark surgeons memorize ('water under the bridge') during oral-floor surgery.",
    researchSectionId: "abdominal-circulation",
    researchKey: "submandibular-gland-right",
    histology: "Mixed serous and mucous acini with serous demilunes and striated bicarbonate-secreting ducts.",
    biologyTopics: ["Lingual nerve duct crossing", "Salivary pH buffering"],
    bloodSupply: "Right facial and lingual arteries.",
    innervation: "Chorda tympani (CN VII) parasympathetic fibers via submandibular ganglion.",
    sources: [
      {
        title: "The Submandibular Gland",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/head/organs/salivary-glands/submandibular/",
        note: "Details submandibular duct and lingual nerve relationship.",
      },
      {
        title: "Salivary Gland Disorders",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/salivaryglanddisorders.html",
        note: "Clinical guide to submandibular obstruction.",
      },
    ],
  },
  {
    id: "dig-salivary-sublingual-left",
    name: "Left Sublingual Salivary Gland",
    latinName: "Glandula sublingualis sinistra",
    system: "organ",
    subsystem: "Salivary & Pancreatic Glands",
    region: "head_neck",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#ffedd5",
    radiusMm: 4.5,
    points: [
      [0.018, 1.552, 0.048],
      [0.010, 1.554, 0.060],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Predominantly thick mucous saliva (~3–5% total daily output)",
    whatItDoes:
      "Almond-shaped smallest major salivary gland sitting right underneath the tongue to coat food boluses and oral mucosa in thick, protective slippery mucus.",
    pathwaySummary:
      "Rests inside the sublingual fossa above the left mylohyoid floor, draining through 8–20 tiny ducts of Rivinus directly along the plica sublingualis ridge beneath the tongue.",
    connectedTo: ["dig-oral-cavity", "dig-tongue"],
    clinicalRelevance:
      "Blocking one of these tiny delicate floor-of-mouth ducts forms a soft bluish mucus-filled bubble beneath the tongue called a ranula.",
    clinicalImpact:
      "Usually harmless, though large cysts can push the tongue gently upward and interfere with chewing or speech.",
    funFact:
      "Unlike the parotid and submandibular glands with a single big garden-hose duct, your sublingual gland waters the mouth floor like a tiny sprinkler through up to 20 pinpoint ducts.",
    researchSectionId: "abdominal-circulation",
    researchKey: "sublingual-gland-left",
    histology: "Predominantly mucous acini with sparse serous demilunes emptying via short ducts of Rivinus.",
    biologyTopics: ["Mucin lubrication barrier", "Ranula retention cyst"],
    bloodSupply: "Sublingual (lingual) and submental (facial) arteries.",
    innervation: "Chorda tympani (CN VII) via submandibular ganglion.",
    sources: [
      {
        title: "The Sublingual Gland",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/head/organs/salivary-glands/sublingual/",
        note: "Covers ducts of Rivinus and floor-of-mouth relations.",
      },
      {
        title: "23.3 The Mouth, Pharynx, and Esophagus",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-3-the-mouth-pharynx-and-esophagus",
        note: "Contrasts mucous-dominant sublingual secretions.",
      },
    ],
  },
  {
    id: "dig-salivary-sublingual-right",
    name: "Right Sublingual Salivary Gland",
    latinName: "Glandula sublingualis dextra",
    system: "organ",
    subsystem: "Salivary & Pancreatic Glands",
    region: "head_neck",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#ffedd5",
    radiusMm: 4.5,
    points: [
      [-0.018, 1.552, 0.048],
      [-0.010, 1.554, 0.060],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Predominantly thick mucous saliva (~3–5% total daily output)",
    whatItDoes:
      "Works alongside its left partner directly beneath the tongue mucosa to deliver thick mucin-rich saliva that lubricates delicate speaking and swallowing motion continuously.",
    pathwaySummary:
      "Occupies the right sublingual fossa medial to the mandibular body and lateral to the genioglossus muscle, opening straight along the right sublingual fold.",
    connectedTo: ["dig-oral-cavity", "dig-tongue"],
    clinicalRelevance:
      "Sublingual mucosa absorbs certain emergency medications—such as nitroglycerin—straight into systemic veins within seconds, bypassing stomach acid and the liver.",
    clinicalImpact:
      "Inflammation or ranula swelling causes localized floor-of-mouth fullness and mild speech distortion.",
    funFact:
      "The ultra-thin tissue right above this gland is one of the fastest drug-delivery doorways in medicine because its veins drain straight toward the heart without passing the liver first.",
    researchSectionId: "abdominal-circulation",
    researchKey: "sublingual-gland-right",
    histology: "Predominantly pale-staining mucous secretory acini with scattered serous demilunes.",
    biologyTopics: ["Sublingual drug absorption", "Mucous epithelial protection"],
    bloodSupply: "Right sublingual and submental arterial branches.",
    innervation: "Chorda tympani (CN VII) via submandibular ganglion.",
    sources: [
      {
        title: "The Sublingual Gland",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/head/organs/salivary-glands/sublingual/",
        note: "Details vascularity and oral-floor anatomy.",
      },
      {
        title: "23.3 The Mouth, Pharynx, and Esophagus",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-3-the-mouth-pharynx-and-esophagus",
        note: "Overview of all three paired major salivary glands.",
      },
    ],
  },
  {
    id: "dig-esophagus",
    name: "Esophagus",
    latinName: "Oesophagus",
    system: "organ",
    subsystem: "Upper GI Tract & Stomach",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#f97316",
    radiusMm: 8.0,
    points: [
      [0.0, 1.515, -0.012],
      [0.0, 1.462, -0.016],
      [-0.002, 1.402, -0.018],
      [0.0, 1.340, -0.020],
      [0.004, 1.275, -0.016],
      [0.012, 1.212, -0.008],
      [0.024, 1.168, 0.010],
      [0.034, 1.148, 0.024],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Peristaltic wave ~2–4 cm/s (food reaches stomach in ~6–9 seconds)",
    whatItDoes:
      "Propels swallowed food and liquids down a 25 cm collapsible muscular tube from the throat straight into the stomach using coordinated ring-like peristaltic waves—guarded at both ends by muscular sphincters that keep air out and corrosive stomach acid from splashing upward.",
    pathwaySummary:
      "Begins at C6 directly behind the larynx and trachea, descends down the posterior mediastinum just anterior to the thoracic spine and behind the left atrium of the heart, passes through the diaphragm's esophageal hiatus at T10, and curves slightly leftward into the gastric cardia.",
    connectedTo: [
      "resp-pharynx",
      "resp-trachea",
      "resp-diaphragm",
      "dig-esophagus-upper",
      "dig-esophagus-mid",
      "dig-esophagus-lower-les",
      "dig-stomach-cardia-fundus",
      "organ-stomach",
      "cns-cn10-vagus",
      "art-aorta-thoracic",
    ],
    clinicalRelevance:
      "Weakness of the lower esophageal sphincter lets stomach acid wash upward into the delicate lining, causing heartburn (GERD) and chronic inflammation. Because lower esophageal veins connect to the portal system, liver cirrhosis can puff them into fragile bleeding esophageal varices.",
    clinicalImpact:
      "Motility failure, stricture scarring, or a tear (perforation) causes painful difficulty swallowing (dysphagia), acid chest burning, or severe mediastinal infection if swallowed contents leak into the chest.",
    funFact:
      "Esophageal peristalsis is so strong and directional that it pushes food cleanly into your stomach even if you were floating weightless in space—or swallowing a sip of water upside down.",
    researchSectionId: "abdominal-circulation",
    researchKey: "esophagus",
    histology:
      "Non-keratinized stratified squamous mucosa, muscularis mucosae, submucosal mucous glands, outer muscularis transitioning from skeletal (upper 1/3) to mixed (middle 1/3) to smooth muscle (lower 1/3), and adventitia (no serosa!).",
    biologyTopics: ["Primary & secondary peristalsis", "Three-zone muscle transition", "Portosystemic varices"],
    bloodSupply: "Inferior thyroid (upper), aortic esophageal branches (mid), and left gastric artery (lower).",
    innervation: "Vagal (CN X) esophageal plexus + enteric myenteric plexus; sympathetic splanchnic fibers.",
    sources: [
      {
        title: "23.3 The Mouth, Pharynx, and Esophagus",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-3-the-mouth-pharynx-and-esophagus",
        note: "Covers posterior mediastinal course, sphincters, and T10 diaphragmatic hiatus.",
      },
      {
        title: "Esophagus Disorders",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/esophagusdisorders.html",
        note: "Plain-language reference on reflux, dysphagia, and esophageal motility.",
      },
    ],
  },
  {
    id: "dig-esophagus-upper",
    name: "Upper Cervical Esophagus & UES",
    latinName: "Pars cervicalis oesophagi et sphincter superior",
    system: "organ",
    subsystem: "Upper GI Tract & Stomach",
    region: "head_neck",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#fb923c",
    radiusMm: 6.5,
    points: [
      [0.0, 1.504, -0.010],
      [0.0, 1.464, -0.016],
      [-0.002, 1.422, -0.018],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "High-pressure UES (cricopharyngeus) opens rapidly during swallow",
    whatItDoes:
      "Begins with the skeletal-muscle upper esophageal sphincter (cricopharyngeus), which stays clamped shut between swallows to prevent swallowed air from inflating the stomach, then flashes open while striated muscles rapidly thrust food down the neck.",
    pathwaySummary:
      "Extends behind the flexible back wall of the trachea from C6 down to T1–T2 at the superior thoracic inlet, flanked by the recurrent laryngeal nerves in the tracheoesophageal grooves.",
    connectedTo: ["dig-esophagus", "resp-laryngopharynx", "resp-tracheal-rings", "dig-esophagus-mid"],
    clinicalRelevance:
      "Weakness above the cricopharyngeus ring can let mucosa pouch backward (Zenker's diverticulum), trapping pills or food particles in the neck.",
    clinicalImpact:
      "Uncoordinated upper sphincter opening causes coughing or choking immediately on starting a swallow.",
    funFact:
      "Because this upper third is pure voluntary-type skeletal muscle, you initiate a swallow consciously—and the moment food clears the neck, involuntary smooth-muscle autopilot takes over.",
    researchSectionId: "abdominal-circulation",
    researchKey: "esophagus-upper",
    histology: "Stratified squamous epithelium with purely skeletal muscularis externa and dense fibrous adventitia.",
    biologyTopics: ["Upper esophageal sphincter tone", "Zenker diverticulum", "Recurrent laryngeal groove"],
    bloodSupply: "Inferior thyroid arteries.",
    innervation: "Recurrent laryngeal nerves (CN X) and pharyngeal plexus.",
    sources: [
      {
        title: "23.2 Digestive System Processes and Regulation",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-2-digestive-system-processes-and-regulation",
        note: "Covers C6 UES anatomical constriction and cervical relations.",
      },
      {
        title: "23.3 The Mouth, Pharynx, and Esophagus",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-3-the-mouth-pharynx-and-esophagus",
        note: "Explains striated-to-smooth muscle transition.",
      },
    ],
  },
  {
    id: "dig-esophagus-mid",
    name: "Mid-Thoracic Esophagus",
    latinName: "Pars thoracica oesophagi",
    system: "organ",
    subsystem: "Upper GI Tract & Stomach",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#fb923c",
    radiusMm: 6.5,
    points: [
      [-0.002, 1.414, -0.018],
      [0.0, 1.340, -0.020],
      [0.004, 1.270, -0.016],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Mixed skeletal + smooth muscle transition zone; ~2–3 cm/s peristalsis",
    whatItDoes:
      "Carries food smoothly through the central posterior chest directly past two natural impressions—the overhanging aortic arch and left main bronchus—and directly behind the left atrium of the heart.",
    pathwaySummary:
      "Runs down the posterior mediastinum hugging the thoracic vertebrae between the aortic arch/descending aorta and azygos vein, accompanied closely by the thoracic duct.",
    connectedTo: ["dig-esophagus", "dig-esophagus-upper", "dig-esophagus-lower-les", "resp-tracheal-rings", "art-aorta-thoracic", "lymph-thoracic-duct"],
    clinicalRelevance:
      "Because it touches the back of the left atrium, cardiologists slide an ultrasound probe down this mid-esophagus (transesophageal echocardiogram, TEE) for crystal-clear views of heart valves without rib or lung interference.",
    clinicalImpact:
      "Because the esophagus lacks an outer tough serosal coat, deep tears here allow food and bacteria straight into the mediastinum (mediastinitis)—a serious emergency.",
    funFact:
      "Pills that stick briefly without enough water almost always pause right here at the middle pinch where the aortic arch and left main bronchus gently nudge the esophagus.",
    researchSectionId: "abdominal-circulation",
    researchKey: "esophagus-mid",
    histology: "Mixed skeletal and smooth muscle layers beneath non-keratinized stratified squamous mucosa and submucosal mucous glands.",
    biologyTopics: ["Anatomical esophageal constrictions", "TEE left-atrial window", "Absence of serosa"],
    bloodSupply: "Direct esophageal arteries off the descending thoracic aorta and bronchial branches.",
    innervation: "Vagal (CN X) esophageal plexus enveloping the muscular wall.",
    sources: [
      {
        title: "23.3 The Mouth, Pharynx, and Esophagus",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-3-the-mouth-pharynx-and-esophagus",
        note: "Details aortic arch, left main bronchus, and left atrium relations.",
      },
      {
        title: "Esophagus Disorders",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/esophagusdisorders.html",
        note: "Overview of strictures, pill esophagitis, and motility disorders.",
      },
    ],
  },
  {
    id: "dig-esophagus-lower-les",
    name: "Lower Esophagus & LES (Gastroesophageal Junction)",
    latinName: "Pars abdominalis oesophagi et sphincter inferior",
    system: "organ",
    subsystem: "Upper GI Tract & Stomach",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#ea580c",
    radiusMm: 7.2,
    points: [
      [0.012, 1.214, -0.008],
      [0.022, 1.174, 0.008],
      [0.034, 1.148, 0.024],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "High-pressure anti-reflux gate (10–30 mmHg tonic seal) relaxing on swallow",
    whatItDoes:
      "Forms a physiological double-lock anti-reflux valve combining thickened lower smooth muscle with the pinching right crus of the diaphragm—welcoming swallowed food into the stomach while locking corrosive hydrochloric acid inside.",
    pathwaySummary:
      "Pierces the diaphragm's esophageal hiatus at T10 slightly left of midline and joins the gastric cardia at the sharp Z-line mucosal transition.",
    connectedTo: ["dig-esophagus", "dig-esophagus-mid", "dig-stomach-cardia-fundus", "resp-diaphragm", "vein-hepatic-portal"],
    clinicalRelevance:
      "Chronic acid reflux across a weak LES transforms delicate flat esophageal cells into stomach-like columnar cells (Barrett esophagus), raising long-term cancer risk and requiring monitoring.",
    clinicalImpact:
      "Failure of the LES to relax (achalasia) traps food in a ballooning esophagus; inappropriate relaxation causes painful GERD heartburn and mucosal injury.",
    funFact:
      "Look through a scope right at the LES and you can see a crisp jagged zigzag border—the 'Z-line'—where pale pink esophageal armor meets velvety brick-red stomach mucosa.",
    researchSectionId: "abdominal-circulation",
    researchKey: "esophagus-lower-les",
    histology: "Abrupt squamocolumnar junction (Z-line) switching from stratified squamous to simple columnar mucus-secreting cardiac epithelium; pure smooth muscle wall.",
    biologyTopics: ["GERD anti-reflux barrier", "Barrett metaplasia", "Achalasia NO loss", "Portocaval varices"],
    bloodSupply: "Left gastric artery (celiac trunk) and left inferior phrenic artery; dual drainage to azygos & portal veins.",
    innervation: "Vagal excitatory/inhibitory (nitric oxide/VIP) neurons relaxing LES tone during swallow.",
    sources: [
      {
        title: "23.3 The Mouth, Pharynx, and Esophagus",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-3-the-mouth-pharynx-and-esophagus",
        note: "Explains physiological LES, T10 hiatus, and Z-line transition.",
      },
      {
        title: "GERD",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/gerd.html",
        note: "Plain-English guide to gastroesophageal reflux disease.",
      },
    ],
  },
  {
    id: "dig-stomach-cardia-fundus",
    name: "Stomach Cardia & Fundus Dome",
    latinName: "Cardia et fundus gastricus",
    system: "organ",
    subsystem: "Upper GI Tract & Stomach",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#ea580c",
    radiusMm: 16.0,
    points: [
      [0.034, 1.148, 0.024],
      [0.056, 1.154, 0.028],
      [0.076, 1.148, 0.036],
      [0.078, 1.124, 0.044],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Receptive relaxation expands pouch smoothly as meals arrive",
    whatItDoes:
      "Forms the upper entry vestibule (cardia) and domed storage ceiling (fundus) of the stomach. As soon as you swallow, vagal reflexes relax the fundus like a soft balloon so the stomach welcomes a full meal without spiking internal pressure while parietal cells begin bathing food in hydrochloric acid and intrinsic factor for vitamin B12 absorption.",
    pathwaySummary:
      "Arches upward beneath the left dome of the diaphragm and behind the lower left ribs, directly medial to the spleen and continuous below with the main body of the stomach.",
    connectedTo: [
      "dig-esophagus",
      "dig-esophagus-lower-les",
      "organ-stomach",
      "dig-stomach-body",
      "dig-stomach-pylorus",
      "dig-spleen",
      "resp-diaphragm",
      "art-celiac-trunk",
      "cns-cn10-vagus",
    ],
    clinicalRelevance:
      "Swallowed air naturally floats into this dome, creating the familiar dark 'gastric air bubble' doctors see underneath the left diaphragm on an upright chest X-ray. A hiatal hernia occurs when the cardia and part of the fundus slide upward through the diaphragm.",
    clinicalImpact:
      "Irritation or upward sliding causes chronic acid reflux, early fullness, bloating, or loss of intrinsic factor production—which over time leads to vitamin B12 deficiency anemia.",
    funFact:
      "Cells in your stomach fundus also release ghrelin—the 'hunger hormone' that signals your brain's hypothalamus when the stomach sits empty.",
    researchSectionId: "abdominal-circulation",
    researchKey: "stomach-cardia-fundus",
    histology:
      "Deep gastric pits lined by mucus-bicarbonate surface cells, parietal cells (HCl + intrinsic factor), chief cells (pepsinogen), and ghrelin-secreting endocrine cells.",
    biologyTopics: ["Receptive relaxation vagovagal reflex", "Ghrelin appetite signaling", "Hiatal hernia mechanics"],
    bloodSupply: "Short gastric and left gastric branches of the celiac trunk.",
    innervation: "Vagal (CN X) trunks and celiac sympathetic plexus.",
    sources: [
      {
        title: "23.4 The Stomach",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-4-the-stomach",
        note: "Details gastric cardia, fundus, body, rugae, and gastric gland cells.",
      },
      {
        title: "The Stomach",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/abdomen/gi-tract/stomach/",
        note: "Covers anatomical relations to the diaphragm, spleen, and esophagus.",
      },
    ],
  },
  {
    id: "dig-stomach-body",
    name: "Stomach Body (Corpus & Rugae)",
    latinName: "Corpus gastricus et plicae gastricae",
    system: "organ",
    subsystem: "Upper GI Tract & Stomach",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#f97316",
    radiusMm: 16.5,
    points: [
      [0.072, 1.132, 0.044],
      [0.068, 1.114, 0.048],
      [0.056, 1.096, 0.046],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Peak HCl (~pH 1.5–2.0) & pepsinogen enzyme digestion chamber",
    whatItDoes:
      "Forms the main central mixing vat of the stomach, rich in parietal and chief cells producing hydrochloric acid, intrinsic factor, and protein-cutting pepsinogen while longitudinal interior folds (rugae) flatten outward to accommodate meals comfortably.",
    pathwaySummary:
      "Spans between the superior fundus dome and the inferior pyloric antrum along the lesser (right) and greater (left) curvatures in the left upper quadrant.",
    connectedTo: ["organ-stomach", "dig-stomach-cardia-fundus", "dig-stomach-pylorus", "dig-greater-omentum", "art-celiac-trunk"],
    clinicalRelevance:
      "The stomach body houses the highest concentration of acid-making parietal cells—which is why proton-pump inhibitor medications work right inside this region to calm severe reflux and heal ulcers.",
    clinicalImpact:
      "Autoimmune destruction of body parietal cells stops acid and intrinsic factor release, causing pernicious anemia unless vitamin B12 is replaced.",
    funFact:
      "Your stomach body replaces its entire surface epithelial lining roughly every 3 to 5 days so strong stomach acid never gets a chance to wear through.",
    researchSectionId: "abdominal-circulation",
    researchKey: "stomach-body",
    histology: "Tall gastric glands densely packed with eosinophilic parietal cells, basophilic chief cells, and three smooth-muscle layers (oblique/circular/longitudinal).",
    biologyTopics: ["Parietal H+/K+ ATPase", "Gastric rugae compliance", "Pernicious anemia intrinsic factor"],
    bloodSupply: "Left/right gastric and left/right gastro-omental arterial arcades.",
    innervation: "Vagal acetylcholine/gastrin/histamine stimulation triad; celiac sympathetic inhibition.",
    sources: [
      {
        title: "23.4 The Stomach",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-4-the-stomach",
        note: "Explains corpus rugae and gastric gland cell types.",
      },
      {
        title: "The Stomach",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/abdomen/gi-tract/stomach/",
        note: "Covers greater/lesser curvature landmarks.",
      },
    ],
  },
  {
    id: "dig-stomach-pylorus",
    name: "Stomach Antrum & Pyloric Sphincter",
    latinName: "Antrum pyloricum et sphincter pylori",
    system: "organ",
    subsystem: "Upper GI Tract & Stomach",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#ea580c",
    radiusMm: 13.5,
    points: [
      [0.068, 1.104, 0.046],
      [0.048, 1.088, 0.042],
      [0.020, 1.086, 0.034],
      [-0.002, 1.092, 0.026],
      [-0.016, 1.096, 0.020],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Meters ~3 mL jets of liquefied chyme into the duodenum per contraction",
    whatItDoes:
      "Acts as the stomach's muscular grinder and precision exit valve. Strong churning waves smash softened food particles backward against the thickened pyloric sphincter ring until they are smaller than 2 millimeters, then release tiny measured squirts of acidic chyme into the duodenum so intestinal enzymes are never overwhelmed.",
    pathwaySummary:
      "Curves rightward and slightly upward from the lower stomach body across the L1 midline beneath the liver's quadrate region to join the superior bulb of the duodenum.",
    connectedTo: [
      "organ-stomach",
      "dig-stomach-body",
      "dig-stomach-cardia-fundus",
      "dig-duodenum",
      "art-celiac-trunk",
      "ans-celiac-enteric-plexus",
    ],
    clinicalRelevance:
      "Chronic inflammation or deep peptic ulcers right beside the pyloric ring can cause scarring and swelling that narrows the exit (gastric outlet obstruction), leading to severe nausea and vomiting of undigested meals.",
    clinicalImpact:
      "Spasm, scarring, or delayed opening traps meals inside the stomach (causing bloating, nausea, and malnutrition), whereas surgical loss of valve metering dumps food too rapidly into the small intestine.",
    funFact:
      "The pyloric sphincter is so picky about particle size that a steak dinner can spend 3 to 4 hours tumbling back and forth in the antrum while clear water slips straight through in minutes.",
    researchSectionId: "abdominal-circulation",
    researchKey: "stomach-pylorus",
    histology:
      "Thickened circular smooth-muscle sphincter ring beneath mucus- and gastrin-secreting (G-cell) pyloric antral glands.",
    biologyTopics: ["Antral sieving & chyme metering", "Gastrin G-cell feedback", "Gastric outlet obstruction"],
    bloodSupply: "Right gastric and right gastro-omental arteries (celiac trunk).",
    innervation: "Vagal (CN X) and celiac enteric plexuses coordinating gastric emptying.",
    sources: [
      {
        title: "23.4 The Stomach",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-4-the-stomach",
        note: "Explains gastric emptying, antral propulsion, and pyloric sphincter regulation.",
      },
      {
        title: "Stomach Disorders",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/stomachdisorders.html",
        note: "Overview of ulcers, gastroparesis, and outlet narrowing.",
      },
    ],
  },
  {
    id: "dig-liver-right-lobe",
    name: "Liver Right Lobe",
    latinName: "Lobus hepatis dexter",
    system: "organ",
    subsystem: "Hepatobiliary System",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#b45309",
    radiusMm: 18.0,
    points: [
      [-0.124, 1.150, 0.018],
      [-0.106, 1.148, 0.044],
      [-0.080, 1.138, 0.056],
      [-0.054, 1.124, 0.046],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Processes ~65% of hepatic blood flow across hexagonal liver lobules",
    whatItDoes:
      "Makes up roughly two-thirds of total liver mass—serving as the body's main metabolic powerhouse that buffers blood glucose, synthesizes albumin and clotting factors, breaks down alcohol and medicines, recycles iron, and secretes golden-green bile.",
    pathwaySummary:
      "Fills the right upper quadrant directly beneath the right hemidiaphragm and protected by ribs 7–11, sitting directly above the right kidney, gallbladder fossa, and hepatic flexure of the colon.",
    connectedTo: [
      "organ-liver",
      "dig-liver-left-lobe",
      "dig-liver-caudate-lobe",
      "dig-liver-quadrate-lobe",
      "dig-gallbladder-bile-duct",
      "vein-hepatic-portal",
      "vein-hepatic",
      "art-celiac-trunk",
      "organ-kidney-right",
      "resp-diaphragm",
    ],
    clinicalRelevance:
      "Because it occupies a large exposed zone just behind the lower right ribs, high-impact blunt trauma or rib fractures on the right side can lacerate the liver capsule and cause serious internal bleeding.",
    clinicalImpact:
      "Extensive cell injury or scarring impairs blood clotting, causes yellow jaundice from rising bilirubin, lets toxins accumulate in the brain, and risks heavy internal bleeding after trauma.",
    funFact:
      "Surgeons map the liver into eight completely self-contained Couinaud vascular segments—so they can safely split one donor liver into two working grafts for two separate recipients.",
    researchSectionId: "abdominal-circulation",
    researchKey: "liver-right-lobe",
    histology: "Couinaud segments V–VIII composed of radiating hepatocyte plates flanking Kupffer-lined sinusoids and portal triads.",
    biologyTopics: ["Couinaud surgical segmentation", "Bilirubin conjugation", "Hepatocyte regeneration"],
    bloodSupply: "Right branch of proper hepatic artery and right portal vein; drained by right/middle hepatic veins.",
    innervation: "Hepatic autonomic plexus; Glisson capsule sensory via right phrenic nerve.",
    sources: [
      {
        title: "23.6 Accessory Organs in Digestion: The Liver, Pancreas, and Gallbladder",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-6-accessory-organs-in-digestion-the-liver-pancreas-and-gallbladder",
        note: "Covers liver lobes, lobules, bile synthesis, and portal triad flow.",
      },
      {
        title: "The Liver",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/abdomen/viscera/liver/",
        note: "Details right vs. left anatomical lobes and visceral surface impressions.",
      },
    ],
  },
  {
    id: "dig-liver-left-lobe",
    name: "Liver Left Lobe & Falciform Landmark",
    latinName: "Lobus hepatis sinister et ligamentum falciforme",
    system: "organ",
    subsystem: "Hepatobiliary System",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#c2410c",
    radiusMm: 14.0,
    points: [
      [-0.044, 1.148, 0.056],
      [-0.020, 1.144, 0.062],
      [0.006, 1.138, 0.056],
      [0.028, 1.132, 0.044],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Processes ~35% of hepatic blood flow; falciform sheet anchors anterior liver",
    whatItDoes:
      "Performs the same vital detoxifying, protein-building, and bile-producing chemistry as the right lobe while tapering neatly across the upper midline; its sickle-shaped falciform ligament anchors the front liver face to the abdominal wall and diaphragm.",
    pathwaySummary:
      "Extends leftward from the falciform ligament seam across the epigastric midline directly in front of the upper stomach and below the heart's central diaphragmatic floor.",
    connectedTo: [
      "organ-liver",
      "dig-liver-right-lobe",
      "dig-liver-quadrate-lobe",
      "dig-stomach-cardia-fundus",
      "vein-hepatic",
      "vein-hepatic-portal",
      "art-celiac-trunk",
    ],
    clinicalRelevance:
      "The lower edge of the falciform ligament carries the round ligament (ligamentum teres)—the closed remnant of the fetal umbilical vein—which can reopen under severe portal hypertension to shunt blood toward abdominal wall veins.",
    clinicalImpact:
      "Enlargement of the left lobe from fatty buildup, congestion, or inflammation produces noticeable tenderness right below the breastbone and can press against the adjacent stomach.",
    funFact:
      "Anatomists distinguish the visible falciform dividing line from the true functional left-right vascular border (Cantlie's line), which actually runs slightly farther right through the gallbladder bed.",
    researchSectionId: "abdominal-circulation",
    researchKey: "liver-left-lobe",
    histology: "Couinaud segments II–III of hexagonal hepatic lobules bordered by fibrous Glisson capsule and peritoneal falciform sheet.",
    biologyTopics: ["Cantlie's functional line", "Ligamentum teres fetal remnant", "Pediatric left-lateral graft"],
    bloodSupply: "Left hepatic artery and left portal vein; drains via left hepatic vein to IVC.",
    innervation: "Hepatic autonomic plexus.",
    sources: [
      {
        title: "The Liver",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/abdomen/viscera/liver/",
        note: "Explains the falciform ligament, ligamentum teres, and left hepatic lobe.",
      },
      {
        title: "Liver Diseases",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/liverdiseases.html",
        note: "Overview of liver metabolic roles and hepatomegaly.",
      },
    ],
  },
  {
    id: "dig-liver-caudate-lobe",
    name: "Liver Caudate Lobe (Segment I)",
    latinName: "Lobus caudatus hepatis",
    system: "organ",
    subsystem: "Hepatobiliary System",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#9a3412",
    radiusMm: 8.5,
    points: [
      [-0.022, 1.152, 0.008],
      [-0.014, 1.138, 0.002],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Autonomous drainage via tiny direct emissary veins straight into IVC",
    whatItDoes:
      "Independent posterior liver lobe (Couinaud Segment I) uniquely wired with its own dual portal inflow and direct short drainage veins emptying straight into the inferior vena cava rather than through the three main hepatic veins.",
    pathwaySummary:
      "Sits on the posterior visceral liver face nestled between the inferior vena cava and the fissure for ligamentum venosum, directly above the porta hepatis.",
    connectedTo: ["organ-liver", "dig-liver-right-lobe", "vein-ivc", "vein-hepatic-portal"],
    clinicalRelevance:
      "When blood clots plug the three main hepatic veins (Budd-Chiari syndrome), the caudate lobe can keep draining straight into the IVC—so it dramatically enlarges to take over liver function!",
    clinicalImpact:
      "Surgical isolation of Segment I requires delicate ligation of multiple short posterior veins entering directly into the IVC.",
    funFact:
      "Its direct 'back-door' drainage pipe straight into the IVC makes the caudate lobe the great survivalist of the liver during hepatic vein thrombosis.",
    researchSectionId: "abdominal-circulation",
    researchKey: "liver-caudate-lobe",
    histology: "Standard hexagonal lobule hepatic parenchyma organized as autonomous Couinaud Segment I.",
    biologyTopics: ["Budd-Chiari compensatory hypertrophy", "Independent IVC emissary drainage"],
    bloodSupply: "Both right and left portal/hepatic branches; drains via direct caudate veins straight to IVC.",
    innervation: "Hepatic autonomic plexus.",
    sources: [
      {
        title: "The Liver — Anatomical & Functional Lobes",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/abdomen/viscera/liver/",
        note: "Explains caudate lobe autonomy and direct IVC venous drainage.",
      },
      {
        title: "Anatomy, Abdomen and Pelvis: Liver",
        publisher: "StatPearls / NCBI Bookshelf",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK535438/",
        note: "Details Couinaud segment I landmarks.",
      },
    ],
  },
  {
    id: "dig-liver-quadrate-lobe",
    name: "Liver Quadrate Lobe (Segment IVb)",
    latinName: "Lobus quadratus hepatis",
    system: "organ",
    subsystem: "Hepatobiliary System",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#b45309",
    radiusMm: 8.5,
    points: [
      [-0.036, 1.116, 0.044],
      [-0.022, 1.112, 0.048],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Functional part of left liver (Segment IVb) framing porta hepatis",
    whatItDoes:
      "Rectangular inferior liver lobe sitting right between the gallbladder fossa and the round ligament, processing portal nutrients and channeling bile downward into the left hepatic biliary tree.",
    pathwaySummary:
      "Occupies the anterior underside of the liver immediately above the pylorus and superior duodenum, forming the front boundary of the porta hepatis gateway.",
    connectedTo: ["organ-liver", "dig-liver-right-lobe", "dig-liver-left-lobe", "dig-gallbladder-bile-duct", "dig-stomach-pylorus"],
    clinicalRelevance:
      "Forms one of the four classic borders of the visceral 'H' shape on the underside of the liver—making it a foundational landmark on abdominal CT and MRI scans.",
    clinicalImpact:
      "Inflammation from the adjacent gallbladder bed can directly irritate the neighboring quadrate lobe parenchyma.",
    funFact:
      "Even though it looks attached to the right liver lobe from the outside, the quadrate lobe secretly gets its blood supply and bile plumbing from the LEFT liver side!",
    researchSectionId: "abdominal-circulation",
    researchKey: "liver-quadrate-lobe",
    histology: "Hepatic lobular tissue belonging functionally to Couinaud segment IVb.",
    biologyTopics: ["Visceral surface H-landmark", "Gallbladder fossa adjacency"],
    bloodSupply: "Predominantly left hepatic artery and left portal vein; middle hepatic vein drainage.",
    innervation: "Hepatic autonomic plexus.",
    sources: [
      {
        title: "The Liver — Anatomical & Functional Lobes",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/abdomen/viscera/liver/",
        note: "Contrasts external anatomical boundary vs left functional drainage.",
      },
      {
        title: "Anatomy, Abdomen and Pelvis: Liver",
        publisher: "StatPearls / NCBI Bookshelf",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK535438/",
        note: "Covers Couinaud segment IVb and porta hepatis relations.",
      },
    ],
  },
  {
    id: "dig-gallbladder-bile-duct",
    name: "Gallbladder & Common Bile Duct",
    latinName: "Vesica biliaris et ductus choledochus",
    system: "organ",
    subsystem: "Hepatobiliary System",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#16a34a",
    radiusMm: 9.0,
    points: [
      [-0.064, 1.092, 0.054],
      [-0.052, 1.104, 0.044],
      [-0.038, 1.106, 0.032],
      [-0.030, 1.094, 0.020],
      [-0.026, 1.076, 0.008],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Stores ~30–50 mL concentrated bile; contracts within minutes of fatty meals",
    whatItDoes:
      "Concentrates liver-made bile up to tenfold between meals inside a small pear-shaped pouch, then squeezes that bile down the cystic and common bile ducts into the duodenum whenever fatty food arrives—emulsifying large oil droplets into tiny micelles so digestive enzymes can absorb fats and fat-soluble vitamins (A, D, E, K).",
    pathwaySummary:
      "Tucked snugly into a shallow groove under the right lobe of the liver; its spiral cystic duct merges with the hepatic duct to form the common bile duct, which descends behind the first duodenum and through the pancreatic head to open at the major duodenal papilla.",
    connectedTo: [
      "organ-liver",
      "dig-liver-right-lobe",
      "dig-cystic-duct",
      "dig-common-hepatic-duct",
      "dig-common-bile-duct",
      "dig-duodenum",
      "dig-pancreas",
      "art-celiac-trunk",
    ],
    clinicalRelevance:
      "Hardened cholesterol or pigment gallstones blocking the cystic duct cause sharp upper-right abdominal colic after rich meals and gallbladder inflammation (cholecystitis); a stone stuck lower in the common bile duct backs bile into the blood (jaundice) and can inflame the pancreas.",
    clinicalImpact:
      "Duct obstruction produces severe right-upper-quadrant pain, yellowing of skin and eyes (jaundice), pale stools, and risk of dangerous bile-duct infection; if surgically removed, the liver still drips bile directly into the gut.",
    funFact:
      "The gallbladder doesn't actually manufacture a single drop of bile—your liver makes all ~800 mL per day, while the gallbladder works strictly as an on-demand storage and concentration tank.",
    researchSectionId: "abdominal-circulation",
    researchKey: "gallbladder",
    histology:
      "Simple columnar epithelium with microvilli (water/NaCl pumping), lamina propria, smooth muscle wall, and perimuscular connective tissue; notably lacks muscularis mucosae and submucosa.",
    biologyTopics: ["CCK contraction hormone", "Bile micelle fat emulsification", "Cholesterol gallstone formation"],
    bloodSupply: "Cystic artery (usually from right hepatic artery inside Calot's triangle); drains via cystic veins.",
    innervation: "Vagal (CN X) triggers contraction; sympathetic splanchnic relaxes; pain refers to right scapula via phrenic/intercostals.",
    sources: [
      {
        title: "23.6 Accessory Organs in Digestion: The Liver, Pancreas, and Gallbladder",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-6-accessory-organs-in-digestion-the-liver-pancreas-and-gallbladder",
        note: "Covers bile concentration, CCK contraction reflex, and common bile duct.",
      },
      {
        title: "Gallbladder Diseases",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/gallbladderdiseases.html",
        note: "Plain-English reference on gallstones, cholecystitis, and biliary blockage.",
      },
    ],
    organShape: {
      kind: "gallbladder",
      center: [-0.056, 1.096, 0.048],
      scale: [0.016, 0.024, 0.016],
    },
  },
  {
    id: "dig-cystic-duct",
    name: "Cystic Duct (Spiral Valve of Heister)",
    latinName: "Ductus cysticus",
    system: "organ",
    subsystem: "Hepatobiliary System",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#22c55e",
    radiusMm: 3.0,
    points: [
      [-0.052, 1.104, 0.044],
      [-0.044, 1.106, 0.036],
      [-0.038, 1.106, 0.032],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Bidirectional bile conduit (~3–4 cm long) filling & emptying gallbladder",
    whatItDoes:
      "Two-way bile channel connecting the gallbladder neck to the common hepatic duct. Internal spiral mucosal folds (valves of Heister) keep the narrow tube propped open so bile quietly enters between meals and squirts outward during fatty digestion.",
    pathwaySummary:
      "Forms the lateral boundary of Calot's (cystohepatic) triangle right beneath the liver, joining the common hepatic duct at an acute angle to create the common bile duct.",
    connectedTo: ["dig-gallbladder-bile-duct", "dig-common-hepatic-duct", "dig-common-bile-duct"],
    clinicalRelevance:
      "An impacted gallstone wedged inside the cystic duct triggers acute cholecystitis—sharp steady right-upper-quadrant pain and fever. Identifying this duct cleanly inside Calot's triangle prevents accidental bile-duct injury during gallbladder removal.",
    clinicalImpact:
      "Blockage halts gallbladder emptying without blocking liver-to-gut bile flow directly, meaning classic cholecystitis rarely causes deep jaundice unless swelling compresses nearby ducts.",
    funFact:
      "Unlike almost every other tube in the digestive tract that moves traffic strictly one way, the cystic duct runs bidirectional traffic—in between meals, out after cheeseburgers.",
    researchSectionId: "abdominal-circulation",
    researchKey: "cystic-duct",
    histology: "Simple columnar epithelium thrown into spiral mucosal folds (Heister's valves) over sparse smooth muscle.",
    biologyTopics: ["Calot's surgical triangle", "Bidirectional bile flow", "Acute cholecystitis"],
    bloodSupply: "Small twigs from the cystic artery.",
    innervation: "Hepatic vagal and sympathetic plexus.",
    sources: [
      {
        title: "23.5 The Small and Large Intestines",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-5-the-small-and-large-intestines",
        note: "Details spiral valve of Heister and Calot's triangle borders.",
      },
      {
        title: "Gallbladder Diseases",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/gallbladderdiseases.html",
        note: "Overview of gallstone impaction.",
      },
    ],
  },
  {
    id: "dig-common-hepatic-duct",
    name: "Common Hepatic Duct",
    latinName: "Ductus hepaticus communis",
    system: "organ",
    subsystem: "Hepatobiliary System",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#22c55e",
    radiusMm: 3.4,
    points: [
      [-0.038, 1.124, 0.032],
      [-0.038, 1.114, 0.032],
      [-0.038, 1.106, 0.032],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Drains ~800 mL/day fresh liver bile downward toward cystic junction",
    whatItDoes:
      "Unites freshly collected bile from both the left and right lobes of the liver at the porta hepatis gateway and funnels it cleanly downward inside the free edge of the lesser omentum.",
    pathwaySummary:
      "Runs ~3 cm inferiorly right inside the hepatoduodenal ligament alongside the proper hepatic artery and portal vein until meeting the cystic duct.",
    connectedTo: ["organ-liver", "dig-gallbladder-bile-duct", "dig-cystic-duct", "dig-common-bile-duct"],
    clinicalRelevance:
      "A gallstone trapped deeply in the gallbladder neck can press sideways onto the common hepatic duct causing rare jaundice (Mirizzi syndrome); tumors at the left-right fork are called Klatskin tumors.",
    clinicalImpact:
      "Complete obstruction backs toxic bilirubin directly into both liver lobes, causing dark urine, pale clay-colored stools, and itching.",
    funFact:
      "Even if someone has their gallbladder surgically removed, the common hepatic duct seamlessly keeps delivering a steady stream of liver bile straight into the gut.",
    researchSectionId: "abdominal-circulation",
    researchKey: "common-hepatic-duct",
    histology: "Simple columnar cholangiocytes over fibroelastic subepithelial wall.",
    biologyTopics: ["Porta hepatis triad", "Cholangiocyte bicarbonate modification"],
    bloodSupply: "Right hepatic and gastroduodenal arterial plexuses.",
    innervation: "Hepatic autonomic plexus.",
    sources: [
      {
        title: "23.5 The Small and Large Intestines",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-5-the-small-and-large-intestines",
        note: "Covers left/right hepatic convergence and hepatoduodenal ligament.",
      },
      {
        title: "23.6 Accessory Organs in Digestion: The Liver, Pancreas, and Gallbladder",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-6-accessory-organs-in-digestion-the-liver-pancreas-and-gallbladder",
        note: "Overview of hepatic bile drainage.",
      },
    ],
  },
  {
    id: "dig-common-bile-duct",
    name: "Common Bile Duct (Choledochus)",
    latinName: "Ductus choledochus",
    system: "organ",
    subsystem: "Hepatobiliary System",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#15803d",
    radiusMm: 3.6,
    points: [
      [-0.038, 1.106, 0.032],
      [-0.032, 1.092, 0.018],
      [-0.026, 1.076, 0.008],
      [-0.032, 1.068, 0.008],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Delivers bile into 2nd duodenum guarded by sphincter of Oddi",
    whatItDoes:
      "Carries both direct liver bile and concentrated gallbladder surges down behind the first duodenum and through the back of the pancreatic head, merging with the main pancreatic duct right before opening into the descending duodenum via the muscular sphincter of Oddi.",
    pathwaySummary:
      "Formed at the union of cystic and common hepatic ducts; descends 7–8 cm inside the free edge of the lesser omentum, behind the superior duodenum, and through a groove in the pancreatic head to the major duodenal papilla.",
    connectedTo: [
      "dig-gallbladder-bile-duct",
      "dig-cystic-duct",
      "dig-common-hepatic-duct",
      "dig-pancreatic-duct",
      "dig-duodenum",
      "dig-pancreas",
    ],
    clinicalRelevance:
      "Because it shares the final doorway (ampulla of Vater) with the main pancreatic duct, a wandering gallstone stuck right here simultaneously causes obstructive jaundice AND acute gallstone pancreatitis.",
    clinicalImpact:
      "Blockage plus trapped bacteria triggers life-threatening ascending cholangitis (fever, jaundice, right-upper-quadrant pain — Charcot triad).",
    funFact:
      "Normal adult common bile duct width is barely 4–6 mm—smaller than a plastic drinking straw—which is why even a pea-sized gallstone can completely halt flow.",
    researchSectionId: "abdominal-circulation",
    researchKey: "common-bile-duct",
    histology: "Simple columnar biliary epithelium wrapped in elastic collagen fibers; distal smooth-muscle sphincter of Oddi collar.",
    biologyTopics: ["Sphincter of Oddi metering", "Charcot triad cholangitis", "Gallstone pancreatitis link"],
    bloodSupply: "3 o'clock & 9 o'clock axial anastomoses from gastroduodenal, right hepatic, and posterior superior pancreaticoduodenal arteries.",
    innervation: "Vagal (relaxes sphincter of Oddi alongside CCK) and sympathetic fibers.",
    sources: [
      {
        title: "23.5 The Small and Large Intestines",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-5-the-small-and-large-intestines",
        note: "Covers four anatomical parts of the common bile duct and ampulla of Vater.",
      },
      {
        title: "Gallbladder Diseases",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/gallbladderdiseases.html",
        note: "Explains choledocholithiasis and jaundice.",
      },
    ],
  },
  {
    id: "dig-pancreas",
    name: "Pancreas (Head, Body & Tail)",
    latinName: "Pancreas",
    system: "organ",
    subsystem: "Salivary & Pancreatic Glands",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#d97706",
    radiusMm: 12.0,
    points: [
      [-0.022, 1.074, 0.002],
      [-0.004, 1.082, 0.006],
      [0.022, 1.092, 0.004],
      [0.052, 1.102, -0.002],
      [0.080, 1.110, -0.010],
      [0.098, 1.116, -0.014],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "~1.2–1.5 L/day bicarbonate-rich enzyme juice + continuous insulin/glucagon",
    whatItDoes:
      "Pulls double duty as both an exocrine digestive factory and an endocrine blood-sugar controller. Over 98% of its tissue pours alkaline bicarbonate and protein-, fat-, and starch-splitting enzymes into the duodenum, while scattered microscopic islets of Langerhans release insulin and glucagon straight into the bloodstream to keep blood sugar steady.",
    pathwaySummary:
      "Lies deep across the posterior abdominal wall (retroperitoneal) behind the stomach at L1–L2: its broad head nestles inside the C-curve of the duodenum, its neck bridges the portal vein and SMA, its body crosses the aorta, and its slender tail reaches the hilum of the spleen.",
    connectedTo: [
      "dig-pancreatic-duct",
      "endo-pancreatic-islets",
      "dig-duodenum",
      "dig-gallbladder-bile-duct",
      "dig-spleen",
      "art-celiac-trunk",
      "art-mesenteric-superior",
      "vein-hepatic-portal",
      "ans-celiac-enteric-plexus",
    ],
    clinicalRelevance:
      "When digestive enzymes accidentally activate inside the gland instead of the intestine (acute pancreatitis, commonly triggered by gallstones or heavy alcohol), they trigger intense mid-abdominal pain boring through to the back. Loss of islet beta cells or insulin signaling drives diabetes mellitus.",
    clinicalImpact:
      "Inflammation or tissue destruction causes severe deep abdominal pain, inability to digest dietary fats and proteins, and dangerous blood-sugar swings requiring insulin or enzyme replacement.",
    funFact:
      "To keep from digesting itself from the inside out, the pancreas ships its fiercest protein-cutting enzymes in locked 'safety-off' precursor packages that only unlock once they touch the duodenal wall.",
    researchSectionId: "abdominal-circulation",
    researchKey: "pancreas",
    histology:
      "Exocrine serous acinar lobules packed with zymogen granules plus bicarbonate-secreting centroacinar/intercalated ducts (~98%), punctuated by endocrine islets of Langerhans (~2%).",
    biologyTopics: ["Trypsinogen brush-border activation", "Bicarbonate neutralization", "Acute pancreatitis autodigestion"],
    bloodSupply: "Superior/inferior pancreaticoduodenal arcades (head) and splenic artery pancreatic branches (body/tail).",
    innervation: "Vagal (CN X) promotes enzyme release; sympathetic splanchnic fibers mediate pancreatic pain.",
    sources: [
      {
        title: "The Pancreas",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/abdomen/viscera/pancreas/",
        note: "Covers head, neck, body, tail, main pancreatic duct, and blood supply.",
      },
      {
        title: "Pancreatic Diseases",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/pancreaticdiseases.html",
        note: "Plain-language guide to pancreatitis, digestive insufficiency, and islets.",
      },
    ],
    organShape: {
      kind: "pancreas",
      center: [0.032, 1.094, -0.002],
      scale: [0.062, 0.020, 0.018],
    },
  },
  {
    id: "dig-pancreatic-duct",
    name: "Main Pancreatic Duct (of Wirsung)",
    latinName: "Ductus pancreaticus major",
    system: "organ",
    subsystem: "Salivary & Pancreatic Glands",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#f59e0b",
    radiusMm: 2.8,
    points: [
      [0.092, 1.114, -0.012],
      [0.056, 1.102, -0.002],
      [0.020, 1.090, 0.004],
      [-0.016, 1.076, 0.004],
      [-0.032, 1.068, 0.008],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Collects ~1.2–1.5 L/day alkaline enzyme juice flowing left-to-right",
    whatItDoes:
      "Runs lengthwise right through the spine of the pancreas collecting zymogen-packed digestive juices and acid-neutralizing bicarbonate from every acinar lobule, merging with the common bile duct right at the ampulla of Vater.",
    pathwaySummary:
      "Courses left-to-right from the splenic tail through the body, neck, and inferior head of the pancreas to enter the descending (2nd) duodenum.",
    connectedTo: ["dig-pancreas", "dig-common-bile-duct", "dig-duodenum"],
    clinicalRelevance:
      "Back-pressure or blockage of this slender 2–3 mm tube from a gallstone or thick mucous plug (as in cystic fibrosis) traps active digestive enzymes inside the gland, causing acute pancreatitis.",
    clinicalImpact:
      "Chronic scarring or duct obstruction leads to poor fat digestion (steatorrhea), fat-soluble vitamin deficiencies, and weight loss.",
    funFact:
      "Like a herring-bone fish skeleton, dozens of tiny side branch ducts pour into the main pancreatic duct symmetrically all the way from tail to head.",
    researchSectionId: "abdominal-circulation",
    researchKey: "pancreatic-duct",
    histology: "Simple cuboidal transitioning to columnar mucin-producing epithelium surrounded by dense fibrous collagen.",
    biologyTopics: ["Secretin bicarbonate trigger", "CCK enzyme trigger", "Ampulla of Vater convergence"],
    bloodSupply: "Pancreaticoduodenal and splenic ductal capillary networks.",
    innervation: "Autonomic secretomotor modulation synchronized with duodenal CCK/secretin hormones.",
    sources: [
      {
        title: "The Pancreas",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/abdomen/viscera/pancreas/",
        note: "Covers main (Wirsung) and accessory (Santorini) ducts.",
      },
      {
        title: "Pancreatic Diseases",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/pancreaticdiseases.html",
        note: "Overview of duct obstruction and chronic pancreatitis.",
      },
    ],
  },
  {
    id: "dig-spleen",
    name: "Spleen",
    latinName: "Splen (Lien)",
    system: "organ",
    subsystem: "Core Organ Landmarks",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#9f1239",
    radiusMm: 16.0,
    points: [
      [0.104, 1.148, -0.014],
      [0.118, 1.126, -0.022],
      [0.114, 1.104, -0.020],
      [0.102, 1.094, -0.014],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "~250–300 mL/min blood filtered (~5% of total cardiac output)",
    whatItDoes:
      "Acts as the bloodstream's quality-control filter and largest secondary immune organ. Its red pulp catches aging, rigid red blood cells after their 120-day lifespan and recycles their iron while storing reserve platelets, while its white pulp monitors blood continuously for encapsulated bacteria and mounts rapid antibody defenses.",
    pathwaySummary:
      "Tucked high in the left upper quadrant beneath the left diaphragm and shielded by ribs 9–11, resting posterior-lateral to the stomach fundus, above the left kidney and splenic flexure, and touching the pancreatic tail at its hilum.",
    connectedTo: [
      "lymph-spleen-red-pulp",
      "lymph-spleen-white-pulp",
      "art-celiac-trunk",
      "vein-hepatic-portal",
      "dig-pancreas",
      "dig-stomach-cardia-fundus",
      "organ-kidney-left",
      "lymph-para-aortic",
    ],
    clinicalRelevance:
      "Because it is soft, blood-packed, and hugged by the lower left ribs, the spleen is the most frequently injured abdominal organ in blunt crashes or sports impacts—and a ruptured spleen can bleed rapidly into the belly. People living without a spleen stay healthy but need extra vaccines against encapsulated bacteria.",
    clinicalImpact:
      "Blunt rupture causes rapid internal hemorrhage and shock (often referring sharp pain to the left shoulder tip via diaphragm irritation); losing the spleen weakens defense against certain fast-moving bloodstream infections.",
    funFact:
      "Every single red blood cell in your body has to squeeze through microscopic slits inside the spleen to prove it is still flexible—worn-out, stiff cells get caught and recycled on the spot.",
    researchSectionId: "abdominal-circulation",
    researchKey: "spleen",
    histology:
      "Thin fibroelastic capsule enclosing two intertwined tissues: red pulp (splenic cords of Billroth + discontinuous sinusoids) and white pulp (periarteriolar T-cell sheaths + B-cell germinal follicles).",
    biologyTopics: ["Erythrocyte senescence culling", "Platelet reservoir storage", "Encapsulated bacteria opsonization"],
    bloodSupply: "Tortuous splenic artery (celiac trunk) draining via splenic vein into hepatic portal vein.",
    innervation: "Splenic autonomic nerve plexus accompanying the splenic artery.",
    sources: [
      {
        title: "The Spleen",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/abdomen/viscera/spleen/",
        note: "Covers left upper quadrant rib 9–11 protection, red/white pulp, and splenic vessels.",
      },
      {
        title: "Spleen Diseases",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/spleendiseases.html",
        note: "Plain-English guide to splenomegaly, splenic trauma, and immune protection.",
      },
    ],
    organShape: {
      kind: "spleen",
      center: [0.112, 1.122, -0.018],
      scale: [0.024, 0.036, 0.022],
    },
  },
  {
    id: "dig-duodenum",
    name: "Duodenum (C-Loop)",
    latinName: "Duodenum",
    system: "organ",
    subsystem: "Small & Large Intestine",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#f97316",
    radiusMm: 12.5,
    points: [
      [-0.016, 1.096, 0.020],
      [-0.034, 1.088, 0.014],
      [-0.036, 1.066, 0.008],
      [-0.014, 1.052, 0.008],
      [0.012, 1.056, 0.012],
      [0.030, 1.072, 0.020],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Rapid acid neutralization & enzyme mixing across ~25 cm C-loop",
    whatItDoes:
      "Serves as the body's main chemical mixing bowl: receives fiercely acidic chyme from the stomach, neutralizes it immediately with alkaline Brunner's gland mucus and pancreatic bicarbonate, blends in gallbladder bile and pancreatic enzymes, and absorbs iron and key minerals before passing food to the jejunum.",
    pathwaySummary:
      "Forms a 25 cm C-shaped horseshoe mostly pinned behind the peritoneum (retroperitoneal) wrapping snugly around the head of the pancreas—descending beside the right kidney, crossing anterior to the IVC and aorta, and rising to the suspensory ligament of Treitz where the jejunum begins.",
    connectedTo: [
      "dig-stomach-pylorus",
      "dig-gallbladder-bile-duct",
      "dig-common-bile-duct",
      "dig-pancreatic-duct",
      "dig-pancreas",
      "dig-jejunum",
      "art-celiac-trunk",
      "art-mesenteric-superior",
    ],
    clinicalRelevance:
      "The first inch (duodenal bulb) takes the brunt of incoming stomach acid and is the single most common location for peptic ulcers—which can bleed heavily if they erode backward into the gastroduodenal artery.",
    clinicalImpact:
      "Ulceration or obstruction causes burning upper-belly pain, dark bleeding stools, or persistent bilious vomiting; disrupting bile and pancreatic entry here cripples fat and protein breakdown downstream.",
    funFact:
      "Its name comes from the Latin 'duodeni' (twelve each), because ancient anatomists measured its length as roughly equal to the width of twelve human fingers placed side by side.",
    researchSectionId: "abdominal-circulation",
    researchKey: "duodenum",
    histology: "Tall absorptive villi with hallmark submucosal alkaline-secreting Brunner's glands (unique to duodenum!).",
    biologyTopics: ["Brunner gland bicarbonate shield", "CCK/Secretin hormone release", "Iron absorption (DMT1)"],
    bloodSupply: "Dual celiac (superior pancreaticoduodenal) and SMA (inferior pancreaticoduodenal) arcades.",
    innervation: "Vagal parasympathetic and celiac/superior mesenteric plexuses.",
    sources: [
      {
        title: "Anatomy, Abdomen and Pelvis: Duodenum",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK482390/",
        note: "Covers all four C-loop parts, major duodenal papilla, and suspensory ligament.",
      },
      {
        title: "23.5 The Small and Large Intestines",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-5-the-small-and-large-intestines",
        note: "Explains duodenal neutralization and enzymatic digestion.",
      },
    ],
  },
  {
    id: "dig-jejunum",
    name: "Jejunum (Upper Small Intestine Coils)",
    latinName: "Jejunum",
    system: "organ",
    subsystem: "Small & Large Intestine",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#fb7185",
    radiusMm: 13.0,
    points: [
      [0.030, 1.072, 0.020],
      [0.062, 1.062, 0.044],
      [0.018, 1.044, 0.058],
      [0.058, 1.024, 0.052],
      [-0.010, 1.010, 0.060],
      [0.042, 0.994, 0.054],
      [-0.018, 0.986, 0.046],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Segmentation & peristalsis; ~2–3 hours transit absorbing ~80% of nutrients",
    whatItDoes:
      "Does the heavy lifting of nutrient absorption across the human body. Its deeply pleated circular folds, finger-like villi, and microscopic brush-border microvilli soak up digested sugars, amino acids, fatty acids, water, and most vitamins—sending sugars and amino acids straight into portal blood and fats into lymphatic lacteals.",
    pathwaySummary:
      "Spans roughly 2.5 meters of mobile, richly vascularized loops suspended by the fan-shaped mesentery across the upper-left and central umbilical abdomen from the duodenojejunal flexure into the ileum.",
    connectedTo: [
      "dig-duodenum",
      "dig-ileum",
      "dig-mesentery",
      "art-mesenteric-superior",
      "vein-hepatic-portal",
      "lymph-mesenteric",
      "ans-celiac-enteric-plexus",
    ],
    clinicalRelevance:
      "Autoimmune flattening of jejunal villi in celiac disease dramatically shrinks its absorptive surface, causing weight loss, bloating, iron deficiency, and fatigue until gluten is removed.",
    clinicalImpact:
      "Bowel obstruction, twisted loops, or loss of blood flow causes intense crampy abdominal pain, vomiting, and rapid dehydration; losing extensive jejunum causes severe nutrient malabsorption.",
    funFact:
      "Its tall folds, velvety villi, and tiny microvilli amplify the small intestine's internal surface area to roughly the size of a studio apartment floor—all neatly coiled inside a compact belly.",
    researchSectionId: "abdominal-circulation",
    researchKey: "jejunum",
    histology: "Tallest plicae circulares, longest finger-like villi, brush-border enterocytes with disaccharidases/peptidases, goblet cells, and crypt Paneth cells.",
    biologyTopics: ["Surface area amplification", "SGLT1 glucose transport", "Chylomicron lacteal uptake", "Celiac villous atrophy"],
    bloodSupply: "Jejunal branches of superior mesenteric artery (few arcades, long vasa recta).",
    innervation: "Enteric nervous system (Meissner & Auerbach plexuses) modulated by vagal and SMA sympathetics.",
    sources: [
      {
        title: "23.5 The Small and Large Intestines",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-5-the-small-and-large-intestines",
        note: "Covers plicae circulares, villi, microvilli, and nutrient transport.",
      },
      {
        title: "Small Intestine Disorders",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/smallintestinedisorders.html",
        note: "Overview of obstruction, malabsorption, and celiac inflammation.",
      },
    ],
  },
  {
    id: "dig-ileum",
    name: "Ileum (Lower Small Intestine Coils)",
    latinName: "Ileum",
    system: "organ",
    subsystem: "Small & Large Intestine",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#f43f5e",
    radiusMm: 12.0,
    points: [
      [-0.018, 0.986, 0.046],
      [0.036, 0.972, 0.056],
      [-0.034, 0.960, 0.056],
      [0.022, 0.944, 0.050],
      [-0.042, 0.934, 0.044],
      [-0.072, 0.952, 0.038],
      [-0.090, 0.964, 0.034],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Steady motility finishing ~3–5 h small-bowel transit to ileocecal valve",
    whatItDoes:
      "Completes small-intestinal absorption with two irreplaceable specialties: its terminal stretch is the ONLY part of the gut that absorbs vitamin B12 (bound to gastric intrinsic factor) and recycles over 95% of bile salts back to the liver, while built-in Peyer's patch immune nodules stand guard against invading gut microbes.",
    pathwaySummary:
      "Coils roughly 3.5 meters through the central lower abdomen, pelvis, and right iliac fossa before joining the medial wall of the cecum at the one-way ileocecal valve.",
    connectedTo: [
      "dig-jejunum",
      "dig-ileocecal-valve",
      "dig-cecum-appendix",
      "dig-mesentery",
      "lymph-peyers-patches",
      "art-mesenteric-superior",
      "vein-hepatic-portal",
      "lymph-mesenteric",
      "ans-celiac-enteric-plexus",
    ],
    clinicalRelevance:
      "The terminal ileum is the classic target site of Crohn's disease (chronic patchy gut wall inflammation), which can cause right-lower-quadrant pain, diarrhea, narrowing, and vitamin B12 or bile-acid malabsorption.",
    clinicalImpact:
      "Blockage or inflammation here halts intestinal transit with severe cramping and distension; removing or damaging the terminal ileum impairs vitamin B12 uptake and bile recycling.",
    funFact:
      "Between meals, a housekeeping wave called the migrating motor complex sweeps slowly down your jejunum and ileum every 90 minutes to clear out leftover crumbs and bacteria—the real source of stomach growling.",
    researchSectionId: "abdominal-circulation",
    researchKey: "ileum",
    histology: "Shorter villi, abundant mucus-secreting goblet cells, and hallmark submucosal lymphoid aggregates (Peyer's patches) covered by M cells.",
    biologyTopics: ["Enterohepatic bile-salt recycling", "Cubilin B12-IF absorption", "Peyer's patch GALT", "Migrating motor complex"],
    bloodSupply: "Ileal branches of SMA (multiple arcades, short vasa recta) and ileocolic artery.",
    innervation: "Enteric nervous system coordinated with vagal and superior mesenteric sympathetic plexuses.",
    sources: [
      {
        title: "The Small Intestine",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/abdomen/gi-tract/small-intestine/",
        note: "Contrasts jejunum vs. ileum, Peyer's patches, and ileocecal junction.",
      },
      {
        title: "23.5 The Small and Large Intestines",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-5-the-small-and-large-intestines",
        note: "Covers vitamin B12 uptake, bile salt reabsorption, and ileocecal sphincter.",
      },
    ],
  },
  {
    id: "dig-ileocecal-valve",
    name: "Ileocecal Valve (Sphincter)",
    latinName: "Valva ileocaecalis",
    system: "organ",
    subsystem: "Small & Large Intestine",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#f59e0b",
    radiusMm: 8.5,
    points: [
      [-0.086, 0.964, 0.034],
      [-0.094, 0.968, 0.034],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "One-way flap & sphincter regulating chyme entry into cecum",
    whatItDoes:
      "Muscular one-way gate separating the relatively sterile small intestine from the bacteria-packed large intestine—allowing digested fluid into the cecum in small bursts while stopping colon microbes from washing backward into the ileum.",
    pathwaySummary:
      "Projects into the posteromedial wall of the cecum at the right iliac fossa directly below the ascending colon takeoff.",
    connectedTo: ["dig-ileum", "dig-cecum-appendix", "dig-colon-ascending"],
    clinicalRelevance:
      "When a large-bowel blockage occurs alongside a tight, competent ileocecal valve, pressure builds dangerously inside the isolated colon ('closed-loop obstruction').",
    clinicalImpact:
      "Surgical removal or severe Crohn's scarring accelerates stool transit and lets colonic bacteria migrate upward into the small intestine (SIBO).",
    funFact:
      "Distending the cecum tightens the valve shut automatically—while eating breakfast triggers the gastroileal reflex asking the valve to relax and pass food forward!",
    researchSectionId: "abdominal-circulation",
    researchKey: "ileocecal-valve",
    histology: "Thickened circular smooth muscle surrounded by ileal mucosa transitioning abruptly to colonic crypt epithelium without villi.",
    biologyTopics: ["Anti-reflux microbial barrier", "Gastroileal reflex", "Closed-loop obstruction"],
    bloodSupply: "Ileocolic branch of superior mesenteric artery.",
    innervation: "Enteric and autonomic superior mesenteric plexus.",
    sources: [
      {
        title: "23.5 The Small and Large Intestines",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-5-the-small-and-large-intestines",
        note: "Covers ileocecal sphincter regulation.",
      },
      {
        title: "The Small Intestine",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/abdomen/gi-tract/small-intestine/",
        note: "Details ileocecal junction position.",
      },
    ],
  },
  {
    id: "dig-cecum-appendix",
    name: "Cecum & Vermiform Appendix",
    latinName: "Caecum et appendix vermiformis",
    system: "organ",
    subsystem: "Small & Large Intestine",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#d97706",
    radiusMm: 14.5,
    points: [
      [-0.092, 0.968, 0.034],
      [-0.094, 0.946, 0.036],
      [-0.086, 0.928, 0.034],
      [-0.072, 0.918, 0.030],
      [-0.064, 0.910, 0.024],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Receives ~1.5 L/day liquid chyme; slows transit for water & salt recovery",
    whatItDoes:
      "Serves as the wide opening pouch of the large intestine where water and electrolytes begin getting reclaimed and trillions of helpful gut bacteria ferment remaining plant fiber. Its slender finger-like offshoot—the appendix—houses dense lymphoid immune tissue and acts as a safe-house reservoir to repopulate healthy gut flora after stomach bugs.",
    pathwaySummary:
      "Rests in the right lower quadrant (right iliac fossa) right below the ileocecal valve and above the right hip bone, with the narrow 7–9 cm vermiform appendix dangling from its posteromedial tip.",
    connectedTo: [
      "dig-ileum",
      "dig-ileocecal-valve",
      "dig-appendix",
      "dig-colon-ascending",
      "art-mesenteric-superior",
      "lymph-mesenteric",
      "lymph-iliac-right",
    ],
    clinicalRelevance:
      "When a tiny hardened stool plug or swollen lymphoid follicle blocks the narrow appendix opening, bacteria multiply inside and cause acute appendicitis—classic pain starting around the belly button before sharpening over the right lower quadrant (McBurney's point).",
    clinicalImpact:
      "An obstructed, inflamed appendix can swell and burst within 24–48 hours, spilling bacteria into the abdominal cavity (peritonitis) unless promptly treated; people live normally after surgical removal.",
    funFact:
      "Far from being a useless evolutionary leftover, modern immunology shows the appendix shelters biofilms of beneficial gut bacteria ready to reseed your colon after severe intestinal infections.",
    researchSectionId: "abdominal-circulation",
    researchKey: "cecum",
    histology: "Villi-free colonic crypts packed with mucus goblet cells, deep absorptive colonocytes, and rich subepithelial lymphoid nodules.",
    biologyTopics: ["Microbiome safe-house biofilm", "McBurney's point landmark", "Fluid-electrolyte recovery"],
    bloodSupply: "Anterior and posterior cecal arteries (from ileocolic/SMA); appendicular artery inside mesoappendix.",
    innervation: "T10 sympathetic (periumbilical early visceral pain) and vagal parasympathetic fibers.",
    sources: [
      {
        title: "23.5 The Small and Large Intestines",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-5-the-small-and-large-intestines",
        note: "Covers cecal pouch, ileocecal valve, and lymphoid-rich appendix.",
      },
      {
        title: "Appendicitis",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/appendicitis.html",
        note: "Plain-English guide to appendicitis symptoms and surgical care.",
      },
    ],
  },
  {
    id: "dig-appendix",
    name: "Vermiform Appendix",
    latinName: "Appendix vermiformis",
    system: "organ",
    subsystem: "Small & Large Intestine",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#eab308",
    radiusMm: 4.5,
    points: [
      [-0.086, 0.928, 0.032],
      [-0.070, 0.916, 0.026],
      [-0.060, 0.908, 0.020],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Narrow 7–9 cm blind immune pouch sheltering gut microbiome biofilms",
    whatItDoes:
      "Slim worm-shaped lymphoid sac packed with mucosal immune follicles guarding the cecum and serving as a sheltered bacterial reservoir that helps repopulate beneficial colonic microbes after diarrheal illnesses.",
    pathwaySummary:
      "Hangs from the posteromedial tip of the cecum where all three teniae coli converge; its base projects onto the abdominal wall at McBurney's point (one-third from ASIS to umbilicus).",
    connectedTo: ["dig-cecum-appendix", "lymph-mesenteric", "art-mesenteric-superior"],
    clinicalRelevance:
      "Because it is a blind narrow dead end fed by a single end-artery (appendicular artery), blockage by a fecalith quickly swells the wall, cuts off oxygen, and causes acute appendicitis.",
    clinicalImpact:
      "Delayed treatment risks perforation and abdominal sepsis; classic pain migrates from belly button (visceral T10) to sharp right-lower-quadrant guarding (parietal peritoneum).",
    funFact:
      "Surgeons find the appendix base during difficult operations simply by following any of the colon's three flat ribbon bands (teniae coli)—all three meet right at the appendix!",
    researchSectionId: "abdominal-circulation",
    researchKey: "vermiform-appendix",
    histology: "Tubular colonic mucosa ringed continuously by confluent lymphoid follicles with germinal centers in the lamina propria and submucosa.",
    biologyTopics: ["Single end-artery ischemia", "Referred-to-somatic pain shift", "GALT microbiome sanctuary"],
    bloodSupply: "Appendicular artery (branch of ileocolic artery).",
    innervation: "T10 splanchnic sympathetic fibers (early midline pain) and vagal fibers.",
    sources: [
      {
        title: "The Appendix",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/abdomen/gi-tract/appendix/",
        note: "Covers teniae coli convergence, retrocecal variation, and appendicular artery.",
      },
      {
        title: "Appendicitis",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/appendicitis.html",
        note: "Plain-English guide to acute appendicitis.",
      },
    ],
  },
  {
    id: "dig-colon-ascending",
    name: "Ascending Colon & Hepatic Flexure",
    latinName: "Colon ascendens et flexura coli dextra",
    system: "organ",
    subsystem: "Small & Large Intestine",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#c2410c",
    radiusMm: 16.0,
    points: [
      [-0.092, 0.968, 0.034],
      [-0.100, 1.000, 0.030],
      [-0.104, 1.036, 0.028],
      [-0.104, 1.068, 0.026],
      [-0.100, 1.084, 0.024],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Slow haustral churning (~12–24 h across full colon) reclaiming water",
    whatItDoes:
      "Pushes semi-liquid digestive residue steadily upward against gravity while absorbing sodium, chloride, and massive volumes of water—plus vitamins K and B-complex synthesized by beneficial resident gut bacteria.",
    pathwaySummary:
      "Climbs retroperitoneally up the right flank from the cecum anterior to the right kidney until it meets the underside of the right liver lobe, where it makes a sharp leftward turn called the right colic (hepatic) flexure.",
    connectedTo: [
      "dig-cecum-appendix",
      "dig-colon-transverse",
      "organ-liver",
      "organ-kidney-right",
      "art-mesenteric-superior",
      "vein-hepatic-portal",
    ],
    clinicalRelevance:
      "Because the ascending colon is wide and its contents stay fairly liquid, slow-growing right-sided colon polyps or tumors often cause silent chronic blood loss (iron-deficiency anemia) before causing blockage—a major reason routine colon screening saves lives.",
    clinicalImpact:
      "Inflammation, poor blood supply, or obstruction causes right-flank pain, diarrhea or constipation, fluid/electrolyte losses, and risk of dangerous colonic distension.",
    funFact:
      "Three flat ribbon-like muscle bands (teniae coli) run shorter than the colon wall itself, gathering the large intestine into its signature beaded pockets called haustra.",
    researchSectionId: "abdominal-circulation",
    researchKey: "ascending-colon",
    histology: "Straight tubular crypts of Lieberkuhn rich in goblet cells and Na+/water-absorbing colonocytes; longitudinal muscle gathered into 3 teniae coli.",
    biologyTopics: ["Haustral segmentation", "Microbial vitamin K synthesis", "Silent right-colon anemia"],
    bloodSupply: "Ileocolic and right colic arteries (SMA); drains via superior mesenteric vein to portal vein.",
    innervation: "Vagal (CN X) parasympathetic and superior mesenteric sympathetic plexus.",
    sources: [
      {
        title: "The Large Intestine",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/abdomen/gi-tract/large-intestine/",
        note: "Details haustra, teniae coli, ascending colon, and hepatic flexure.",
      },
      {
        title: "Colonic Diseases",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/colonicdiseases.html",
        note: "Plain-English guide to polyps, colitis, and large-bowel health.",
      },
    ],
  },
  {
    id: "dig-colon-transverse",
    name: "Transverse Colon & Splenic Flexure",
    latinName: "Colon transversum et flexura coli sinistra",
    system: "organ",
    subsystem: "Small & Large Intestine",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#c2410c",
    radiusMm: 15.5,
    points: [
      [-0.100, 1.084, 0.024],
      [-0.064, 1.064, 0.052],
      [-0.020, 1.048, 0.064],
      [0.024, 1.050, 0.064],
      [0.068, 1.070, 0.048],
      [0.104, 1.096, 0.018],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Haustral mixing & occasional mass movements (~3–4 times/day)",
    whatItDoes:
      "Forms the long mobile bridge across the upper-mid abdomen where gut flora continue fermenting fiber into colon-nourishing short-chain fatty acids while steadily thickening intestinal contents by drawing water back into the bloodstream.",
    pathwaySummary:
      "Hangs intraperitoneally across the front of the belly suspended by the transverse mesocolon from the right hepatic flexure beneath the liver, draping below the stomach and climbing slightly higher on the left to the splenic flexure beneath the spleen.",
    connectedTo: [
      "dig-colon-ascending",
      "dig-colon-descending",
      "dig-greater-omentum",
      "organ-stomach",
      "dig-spleen",
      "art-mesenteric-superior",
      "art-mesenteric-inferior",
    ],
    clinicalRelevance:
      "The splenic flexure marks the exact boundary between embryonic midgut (SMA supply) and hindgut (IMA supply)—making it a delicate 'watershed' corner vulnerable to ischemic colitis if systemic blood pressure drops sharply.",
    clinicalImpact:
      "Reduced arterial blood flow at the splenic flexure causes crampy left-sided pain and bloody diarrhea, while trapped gas at the high bend can feel surprisingly similar to left chest or rib pain.",
    funFact:
      "Immediately after you eat breakfast, a built-in neural shortcut called the gastrocolic reflex fires sweeping 'mass movements' across your transverse colon to clear space downstream.",
    researchSectionId: "abdominal-circulation",
    researchKey: "transverse-colon",
    histology: "Colonic crypt mucosa rich in goblet cells, three teniae coli, fatty epiploic appendages, and peritoneal serosa.",
    biologyTopics: ["Short-chain fatty acid (butyrate) fuel", "Splenic flexure watershed ischemia", "Gastrocolic reflex"],
    bloodSupply: "Middle colic (SMA, proximal 2/3) transitioning to left colic (IMA, distal 1/3) via marginal artery of Drummond.",
    innervation: "Vagal (proximal 2/3) switching to pelvic splanchnic S2–S4 (distal 1/3).",
    sources: [
      {
        title: "The Large Intestine",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/abdomen/gi-tract/large-intestine/",
        note: "Covers transverse mesocolon, splenic flexure, and SMA/IMA arterial transition.",
      },
      {
        title: "23.5 The Small and Large Intestines",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-5-the-small-and-large-intestines",
        note: "Explains haustral contractions, mass movements, and bacterial fermentation.",
      },
    ],
  },
  {
    id: "dig-colon-descending",
    name: "Descending Colon",
    latinName: "Colon descendens",
    system: "organ",
    subsystem: "Small & Large Intestine",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#b45309",
    radiusMm: 14.5,
    points: [
      [0.104, 1.096, 0.018],
      [0.106, 1.062, 0.020],
      [0.104, 1.026, 0.022],
      [0.100, 0.990, 0.024],
      [0.096, 0.958, 0.024],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Consolidates formed stool while finishing salt & water absorption",
    whatItDoes:
      "Channels progressively firmer, water-depleted residue smoothly down the left side of the abdomen toward the pelvic storage loop, lubricated generously by goblet-cell mucus so waste glides along without abrading the bowel wall.",
    pathwaySummary:
      "Runs retroperitoneally down the left flank from the high splenic flexure anterior to the lower lateral pole of the left kidney to the left pelvic brim, transitioning into the S-shaped sigmoid colon.",
    connectedTo: [
      "dig-colon-transverse",
      "dig-colon-sigmoid",
      "organ-kidney-left",
      "art-mesenteric-inferior",
      "vein-hepatic-portal",
    ],
    clinicalRelevance:
      "Because stool is drier and luminal pressures are higher in the left colon than the right, small outpouchings (diverticula) and narrowing obstructive lesions develop more commonly on this left side.",
    clinicalImpact:
      "Inflammation, narrowing, or impaired blood flow produces left-flank cramping, altered bowel habits, constipation, or bowel blockage requiring decompression.",
    funFact:
      "Roughly one-third to half of the dry weight of normal stool exiting your descending colon isn't leftover food at all—it is spent beneficial bacteria that continuously turn over inside your gut microbiome.",
    researchSectionId: "abdominal-circulation",
    researchKey: "descending-colon",
    histology: "Deep mucus-packed colonic crypts, thickened muscularis wall, and retroperitoneal posterior adventitia.",
    biologyTopics: ["Microbiome biomass turnover", "Left-sided diverticulosis pressure"],
    bloodSupply: "Left colic artery (inferior mesenteric artery); drains via inferior mesenteric vein to splenic/portal vein.",
    innervation: "Pelvic splanchnic parasympathetic (S2–S4) and lumbar splanchnic sympathetic fibers.",
    sources: [
      {
        title: "The Large Intestine",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/abdomen/gi-tract/large-intestine/",
        note: "Covers descending colon retroperitoneal course and IMA blood supply.",
      },
      {
        title: "Colonic Diseases",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/colonicdiseases.html",
        note: "Overview of diverticulosis, colitis, and left-colon motility.",
      },
    ],
  },
  {
    id: "dig-colon-sigmoid",
    name: "Sigmoid Colon",
    latinName: "Colon sigmoideum",
    system: "organ",
    subsystem: "Small & Large Intestine",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#a16207",
    radiusMm: 14.0,
    points: [
      [0.096, 0.958, 0.024],
      [0.072, 0.934, 0.032],
      [0.042, 0.938, 0.022],
      [0.018, 0.930, 0.004],
      [0.004, 0.916, -0.012],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "High-pressure muscular S-loop holding stool until ready for rectum",
    whatItDoes:
      "Acts as a flexible S-shaped holding chamber above the pelvis whose thick muscular walls build the strongest squeezing pressure in the colon to move formed stool forward into the rectum during mass peristalsis.",
    pathwaySummary:
      "Loops intraperitoneally on its own fan-like sigmoid mesocolon from the left pelvic inlet across the left external iliac vessels and ureter, dipping medially and posteriorly to join the rectum in front of the third sacral vertebra (S3).",
    connectedTo: [
      "dig-colon-descending",
      "dig-rectum",
      "art-mesenteric-inferior",
      "art-iliac-left",
      "lymph-iliac-left",
    ],
    clinicalRelevance:
      "Because it generates the highest intraluminal pressure in the digestive tract, the sigmoid colon is the #1 site for diverticulitis (inflamed wall pouches causing tender left-lower-quadrant pain and fever). Its mobile loop can also occasionally twist on itself (sigmoid volvulus).",
    clinicalImpact:
      "Diverticulitis or twisting causes sharp left-lower-belly pain, fever, and acute bowel obstruction; a perforation leaks stool into the pelvis and demands urgent surgical or antibiotic care.",
    funFact:
      "Its name comes from the Greek letter sigma—describing its graceful S-curve that lets a generous length of mobile bowel tuck comfortably inside the left pelvis.",
    researchSectionId: "abdominal-circulation",
    researchKey: "sigmoid-colon",
    histology: "Thick circular/longitudinal colonic muscle with tapering teniae coli, abundant goblet crypts, and peritoneal mesocolon.",
    biologyTopics: ["Laplace wall tension & diverticula", "Sigmoid volvulus twist", "S3 rectosigmoid landmark"],
    bloodSupply: "Sigmoid arteries from inferior mesenteric artery.",
    innervation: "Pelvic splanchnic nerves (S2–S4) and inferior hypogastric sympathetic fibers.",
    sources: [
      {
        title: "The Large Intestine",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/abdomen/gi-tract/large-intestine/",
        note: "Details sigmoid mesocolon mobility and S3 rectosigmoid junction.",
      },
      {
        title: "Colonic Diseases",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/colonicdiseases.html",
        note: "Covers diverticular disease and lower-colon symptoms.",
      },
    ],
  },
  {
    id: "dig-rectum",
    name: "Rectum & Anal Canal",
    latinName: "Rectum et canalis analis",
    system: "organ",
    subsystem: "Small & Large Intestine",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#92400e",
    radiusMm: 14.0,
    points: [
      [0.004, 0.916, -0.012],
      [0.002, 0.896, -0.022],
      [0.0, 0.876, -0.022],
      [0.0, 0.858, -0.014],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Stretch-sensing reservoir with dual involuntary & voluntary sphincter control",
    whatItDoes:
      "Stores waste temporarily until a convenient moment and distinguishes between gas, liquid, and solid using sensitive mucosal nerve endings. An automatic internal smooth-muscle sphincter plus a voluntary skeletal external sphincter and pelvic-floor sling (puborectalis) maintain airtight continence.",
    pathwaySummary:
      "Follows the smooth forward concavity of the sacrum and coccyx straight down the midline behind the urinary bladder from S3 (Y=0.916 m) through the pelvic floor diaphragm to the anal canal.",
    connectedTo: [
      "dig-colon-sigmoid",
      "dig-anal-canal",
      "urin-bladder",
      "art-mesenteric-inferior",
      "art-iliac-left",
      "art-iliac-right",
      "cns-cauda-equina",
    ],
    clinicalRelevance:
      "Swollen vascular cushions around the anal canal form hemorrhoids, while lower spinal nerve injury (cauda equina syndrome) or pelvic-floor weakening can disrupt rectal sensation and continence.",
    clinicalImpact:
      "Nerve damage to sacral roots or sphincter muscles causes bowel incontinence or severe retention, while inflammation or vascular swelling leads to bleeding and pain.",
    funFact:
      "The puborectalis muscle loops around the rectosigmoid exit like a U-shaped rubber band, keeping a sharp kinked angle while you stand and straightening cleanly when you sit or squat.",
    researchSectionId: "abdominal-circulation",
    researchKey: "rectum",
    histology: "Columnar crypt epithelium with complete longitudinal smooth-muscle coat (no teniae coli or haustra) and transverse valves of Houston.",
    biologyTopics: ["Anorectal sampling reflex", "Puborectalis continence sling", "Dual portal-systemic venous drainage"],
    bloodSupply: "Superior rectal (IMA), middle rectal (internal iliac), and inferior rectal (internal pudendal) arteries.",
    innervation: "Superior/inferior hypogastric autonomic plexuses (visceral stretch/pain).",
    sources: [
      {
        title: "23.5 The Small and Large Intestines",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-5-the-small-and-large-intestines",
        note: "Covers rectal valves, defecation reflex, and internal/external sphincters.",
      },
      {
        title: "Rectal Disorders",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/rectaldisorders.html",
        note: "Plain-English overview of hemorrhoids, continence, and rectal health.",
      },
    ],
  },
  {
    id: "dig-anal-canal",
    name: "Anal Canal & Dual Sphincters",
    latinName: "Canalis analis et sphincteres ani",
    system: "organ",
    subsystem: "Small & Large Intestine",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#78350f",
    radiusMm: 9.0,
    points: [
      [0.0, 0.864, -0.018],
      [0.0, 0.848, -0.010],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Pectinate-line split between visceral & sharp somatic sensation",
    whatItDoes:
      "Final 4 cm exit canal locked by an involuntary smooth-muscle internal sphincter (~80% resting tone) and a voluntary skeletal external sphincter governed by the pudendal nerve.",
    pathwaySummary:
      "Drops steeply downward and backward through the levator ani pelvic floor from the anorectal junction to the anal verge.",
    connectedTo: ["dig-rectum", "cns-cauda-equina"],
    clinicalRelevance:
      "The saw-toothed pectinate (dentate) line divides painless visceral internal hemorrhoids (above) from sharply painful somatic external hemorrhoids and fissures (below), as well as pelvic vs. superficial inguinal lymph drainage.",
    clinicalImpact:
      "Pudendal nerve or sphincter tear compromises voluntary continence; thrombosis below the dentate line produces severe sitting pain.",
    funFact:
      "Your internal and external anal sphincters stay quietly contracted 24 hours a day—relaxing automatically only during the brief moments you deliberately allow passage.",
    researchSectionId: "abdominal-circulation",
    researchKey: "anal-canal",
    histology: "Columnar epithelium above pectinate line transitioning to non-keratinized then keratinized stratified squamous epithelium below.",
    biologyTopics: ["Pectinate line embryologic border", "Internal vs external hemorrhoids", "Pudendal voluntary control"],
    bloodSupply: "Superior rectal artery above pectinate line; inferior rectal artery below.",
    innervation: "Autonomic visceral above pectinate line; somatic inferior rectal (pudendal S2–S4) below.",
    sources: [
      {
        title: "23.5 The Small and Large Intestines",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-5-the-small-and-large-intestines",
        note: "Covers pectinate line neurovascular, lymphatic, and epithelial transitions.",
      },
      {
        title: "Rectal Disorders",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/rectaldisorders.html",
        note: "Plain-English guide to hemorrhoids and anal fissures.",
      },
    ],
  },
  {
    id: "dig-mesentery",
    name: "Mesentery Proper (Small Bowel Anchor)",
    latinName: "Mesenterium",
    system: "organ",
    subsystem: "Small & Large Intestine",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "shell",
    color: "#fde68a",
    radiusMm: 10.5,
    points: [
      [0.024, 1.068, 0.016],
      [0.0, 1.028, 0.028],
      [-0.036, 0.992, 0.030],
      [-0.076, 0.964, 0.028],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Organ-like double peritoneal fan carrying SMA/SMV, lacteals & nerves",
    whatItDoes:
      "Fan-shaped double fold of gleaming peritoneum tethering over 6 meters of mobile jejunum and ileum smoothly to the back abdominal wall so loops never tangle, while providing a vascular superhighway for arteries, portal veins, autonomic nerves, and fat-carrying lymphatic lacteals.",
    pathwaySummary:
      "Attaches obliquely along a 15 cm diagonal root from the duodenojejunal flexure (left of L2) downward and rightward to the ileocecal junction (right sacroiliac joint).",
    connectedTo: ["dig-jejunum", "dig-ileum", "lymph-mesenteric", "art-mesenteric-superior", "vein-hepatic-portal"],
    clinicalRelevance:
      "Adhesions or rotational twists around the mesenteric root (midgut volvulus) choke blood supply to the entire small bowel simultaneously—a critical surgical emergency.",
    clinicalImpact:
      "Mesenteric vascular blockage rapidly starves intestinal mucosa of oxygen, leading to severe sudden pain out of proportion to exam findings.",
    funFact:
      "Recognized increasingly in modern anatomy textbooks as a continuous single structural organ, the mesentery fans outward from a 15 cm spine anchor to hold roughly 600 cm of intestinal border!",
    researchSectionId: "abdominal-circulation",
    researchKey: "mesentery-proper",
    histology: "Twin simple squamous mesothelial sheets sandwiching loose connective tissue, adipocytes, arteriovenous arcades, lymph nodes, and autonomic nerve fibers.",
    biologyTopics: ["Mesenteric vascular arcades", "Intestinal mobility vs volvulus", "Fat-carrying lacteal highways"],
    bloodSupply: "Superior mesenteric artery and vein arcades.",
    innervation: "Superior mesenteric autonomic plexus.",
    sources: [
      {
        title: "23.5 The Small and Large Intestines",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-5-the-small-and-large-intestines",
        note: "Covers peritoneal reflections, mesentery root, and neurovascular contents.",
      },
      {
        title: "23.1 Overview of the Digestive System",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-1-overview-of-the-digestive-system",
        note: "Explains visceral vs parietal peritoneum and mesenteric sheets.",
      },
    ],
  },
  {
    id: "dig-greater-omentum",
    name: "Greater Omentum (Abdominal Apron)",
    latinName: "Omentum majus",
    system: "organ",
    subsystem: "Small & Large Intestine",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "shell",
    color: "#fef08a",
    radiusMm: 12.0,
    points: [
      [-0.068, 1.072, 0.064],
      [0.0, 1.044, 0.072],
      [0.068, 1.064, 0.062],
      [0.0, 0.968, 0.066],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Immune fat apron migrating automatically to seal gut inflammation",
    whatItDoes:
      "Four-layered fatty peritoneal curtain draping downward like a warm protective apron in front of the intestines. Packed with immune 'milky spots' (macrophages and lymphocytes), it physically glides toward inflamed organs like a burst appendix or ulcer to wall off infection and stop spread across the abdomen.",
    pathwaySummary:
      "Hangs off the greater curvature of the stomach, drapes downward over the jejunum and ileum like an apron, then folds backward to fuse with the anterior margin of the transverse colon.",
    connectedTo: ["dig-stomach-body", "dig-colon-transverse", "dig-jejunum", "dig-ileum"],
    clinicalRelevance:
      "Earned the classic surgical nickname 'policeman of the abdomen' because surgeons regularly discover it wrapped tightly around an inflamed gallbladder, appendix, or perforated ulcer.",
    clinicalImpact:
      "Insulates abdominal organs and limits peritonitis, though inflammation can form scar adhesions to bowel loops after surgery.",
    funFact:
      "Its immune milky spots pack thousands of stem-cell-like repair cells and white blood cells—acting as an internal mobile first-aid blanket roaming quietly inside your belly.",
    researchSectionId: "abdominal-circulation",
    researchKey: "greater-omentum",
    histology: "Four fused mesothelial layers cradling vascularized lobules of white adipocytes and macrophage-rich lymphoid 'milky spots'.",
    biologyTopics: ["Abdominal immune walling-off", "Omental milky spots", "Gastro-omental arcades"],
    bloodSupply: "Right and left gastro-omental (gastroepiploic) arteries.",
    innervation: "Minimal autonomic sensory fibers (primarily responds to traction/inflammation).",
    sources: [
      {
        title: "23.5 The Small and Large Intestines",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-5-the-small-and-large-intestines",
        note: "Covers greater and lesser omentum attachments and immune function.",
      },
      {
        title: "23.1 Overview of the Digestive System",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-1-overview-of-the-digestive-system",
        note: "Overview of peritoneal apron anatomy.",
      },
    ],
  },

  // =========================================================================
  // URINARY & ADRENAL SYSTEM (existing 6 + 8 new = 14 structures)
  // =========================================================================
  {
    id: "urin-renal-cortex-left",
    name: "Left Renal Cortex",
    latinName: "Cortex renis sinistri",
    system: "organ",
    subsystem: "Urinary System & Nephrons",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#e11d48",
    radiusMm: 10.5,
    points: [
      [0.068, 1.124, -0.032],
      [0.072, 1.095, -0.032],
      [0.068, 1.066, -0.032],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Houses ~1M filtering glomeruli & secretes erythropoietin (EPO)",
    whatItDoes:
      "Outer pale-red filtering rind of the left kidney packed with microscopic glomerular blood-filter balls, proximal and distal convoluted tubules, and peritubular EPO-making fibroblasts that tell bone marrow when to build extra red blood cells.",
    pathwaySummary:
      "Forms a continuous outer shell beneath the left fibrous renal capsule and sends wedge-like renal columns (of Bertin) inward between the medullary pyramids.",
    connectedTo: ["organ-kidney-left", "urin-renal-medulla-left", "art-renal-left"],
    clinicalRelevance:
      "Because it contains nearly every glomerulus, autoimmune glomerulonephritis or chronic diabetic injury thins and scars the renal cortex, visible as shrinking cortical width on kidney ultrasound.",
    clinicalImpact:
      "Progressive cortical scarring lowers filtration capacity (rising creatinine) and blunts EPO production, causing chronic kidney disease anemia.",
    funFact:
      "Over 90% of all blood rushing into your kidney stays right inside this thin outer cortex to drive high-pressure glomerular filtration!",
    researchSectionId: "abdominal-circulation",
    researchKey: "renal-cortex-left",
    histology: "Renal corpuscles (Bowman capsule + fenestrated glomerulus + podocytes), brush-border proximal convoluted tubules, distal tubules, and juxtaglomerular apparatus.",
    biologyTopics: ["Glomerular filtration barrier", "Tubular reabsorption", "EPO hypoxia sensing", "Juxtaglomerular renin"],
    bloodSupply: "Interlobular (cortical radiate) arteries and afferent/efferent arterioles from left renal artery.",
    innervation: "Renal sympathetic plexus regulating afferent arteriolar tone and renin release.",
    sources: [
      {
        title: "25.3 Gross Anatomy of the Kidney",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/25-3-gross-anatomy-of-the-kidney",
        note: "Covers cortex, renal columns, and nephron location.",
      },
      {
        title: "Kidney Diseases",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/kidneydiseases.html",
        note: "Plain-English guide to nephron health.",
      },
    ],
  },
  {
    id: "urin-renal-cortex-right",
    name: "Right Renal Cortex",
    latinName: "Cortex renis dextri",
    system: "organ",
    subsystem: "Urinary System & Nephrons",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#e11d48",
    radiusMm: 10.5,
    points: [
      [-0.068, 1.106, -0.032],
      [-0.072, 1.078, -0.032],
      [-0.068, 1.050, -0.032],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Houses ~1M filtering glomeruli & activates vitamin D (calcitriol)",
    whatItDoes:
      "Works identically with the left renal cortex to ultrafilter plasma, reclaim glucose and amino acids, secrete acid wastes, manufacture erythropoietin, and complete final activation of vitamin D for calcium absorption and bone health.",
    pathwaySummary:
      "Wraps the outer perimeter of the right kidney beneath its protective capsule right below the right lobe of the liver.",
    connectedTo: ["organ-kidney-right", "urin-renal-medulla-right", "art-renal-right"],
    clinicalRelevance:
      "Measuring how well both renal cortices reclaim glucose and block large albumin protein molecules forms the basis of routine urine dipstick screening.",
    clinicalImpact:
      "Loss of podocyte integrity lets plasma protein spill into urine (proteinuria), causing frothy urine and leg swelling.",
    funFact:
      "The proximal tubules packed inside this outer cortex reabsorb nearly 100% of filtered glucose and amino acids before urine ever reaches the center of the kidney.",
    researchSectionId: "abdominal-circulation",
    researchKey: "renal-cortex-right",
    histology: "Glomerular capillary tufts, podocyte foot processes, cuboidal brush-border PCTs, and macula densa cells.",
    biologyTopics: ["Proteinuria filtration slit damage", "SGLT2 glucose recovery", "Vitamin D 1-alpha-hydroxylation"],
    bloodSupply: "Right renal artery interlobar -> arcuate -> cortical radiate vessels.",
    innervation: "Renal autonomic plexus (T10–L1).",
    sources: [
      {
        title: "25.3 Gross Anatomy of the Kidney",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/25-3-gross-anatomy-of-the-kidney",
        note: "Covers cortical nephron anatomy.",
      },
      {
        title: "25.4 Microscopic Anatomy of the Kidney",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/25-4-microscopic-anatomy-of-the-kidney",
        note: "Details filtration membrane and proximal convoluted tubules.",
      },
    ],
  },
  {
    id: "urin-renal-medulla-left",
    name: "Left Renal Medulla & Pyramids",
    latinName: "Medulla renis sinistri (pyramides renales)",
    system: "organ",
    subsystem: "Urinary System & Nephrons",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#9f1239",
    radiusMm: 9.0,
    points: [
      [0.058, 1.114, -0.032],
      [0.060, 1.095, -0.032],
      [0.058, 1.076, -0.032],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "High-salt countercurrent multiplier concentrating urine up to 1,200 mOsm/L",
    whatItDoes:
      "Striped cone-shaped inner pyramids carrying loops of Henle and collecting ducts straight down a steep salt gradient so your body can conserve precious water on hot or dehydrated days under ADH (vasopressin) control.",
    pathwaySummary:
      "Organized into 8–18 striated pyramids inside the central left kidney whose rounded tips (renal papillae) drip finished urine directly into minor calyces.",
    connectedTo: ["organ-kidney-left", "urin-renal-cortex-left", "urin-renal-pelvis-left"],
    clinicalRelevance:
      "Because medullary tissue receives less than 10% of total renal blood flow, its delicate papillary tips are uniquely vulnerable to low-oxygen injury from severe dehydration or prolonged heavy NSAID painkiller use.",
    clinicalImpact:
      "Medullary injury strips away concentrating power, forcing high-volume dilute urination and risking dehydration.",
    funFact:
      "Urea—often dismissed as mere waste—is deliberately recycled inside these inner pyramids to help build the salty osmotic sponge that pulls water back into your blood.",
    researchSectionId: "abdominal-circulation",
    researchKey: "renal-medulla-left",
    histology: "Parallel striated bundles of thin/thick loops of Henle, vasa recta capillaries, and collecting ducts converging at papillary ducts of Bellini.",
    biologyTopics: ["Countercurrent multiplier", "Vasa recta exchanger", "ADH aquaporin-2 water recovery"],
    bloodSupply: "Slow-flow hairpin vasa recta arising from juxtamedullary efferent arterioles.",
    innervation: "Renal autonomic plexus; water reabsorption governed by posterior pituitary ADH.",
    sources: [
      {
        title: "25.3 Gross Anatomy of the Kidney",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/25-3-gross-anatomy-of-the-kidney",
        note: "Covers renal pyramids, papillae, and medullary ray stripes.",
      },
      {
        title: "25.5 Physiology of Urine Formation",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/25-5-physiology-of-urine-formation",
        note: "Explains loop of Henle countercurrent concentration.",
      },
    ],
  },
  {
    id: "urin-renal-medulla-right",
    name: "Right Renal Medulla & Pyramids",
    latinName: "Medulla renis dextri (pyramides renales)",
    system: "organ",
    subsystem: "Urinary System & Nephrons",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#9f1239",
    radiusMm: 9.0,
    points: [
      [-0.058, 1.096, -0.032],
      [-0.060, 1.078, -0.032],
      [-0.058, 1.060, -0.032],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "High-salt countercurrent multiplier concentrating urine up to 1,200 mOsm/L",
    whatItDoes:
      "Partners with the left renal medulla to balance body hydration—producing crystal-clear dilute urine when overhydrated and deeply concentrated golden urine when conserving water.",
    pathwaySummary:
      "Stacks conical medullary pyramids radially inside the right kidney pointing inward toward the minor and major calyces of the right renal sinus.",
    connectedTo: ["organ-kidney-right", "urin-renal-cortex-right", "urin-renal-pelvis-right"],
    clinicalRelevance:
      "Loop diuretic medicines (like furosemide) target the thick ascending limb right inside these medullary pyramids to rapidly clear excess fluid from heart failure or edema.",
    clinicalImpact:
      "Chronic low perfusion or analgesic toxicity can scar papillary tips, sloughing tissue that obstructs the collecting calyces.",
    funFact:
      "Deep medullary collecting ducts stay nearly waterproof until antidiuretic hormone (ADH) drops microscopic aquaporin-2 water doors straight into their walls.",
    researchSectionId: "abdominal-circulation",
    researchKey: "renal-medulla-right",
    histology: "Striated pyramidal bundles of Henle loops, collecting ducts, and hairpin vasa recta.",
    biologyTopics: ["Loop diuretic NKCC2 target", "Papillary necrosis risk"],
    bloodSupply: "Right juxtamedullary vasa recta capillary loops.",
    innervation: "Renal autonomic plexus; humoral ADH regulation.",
    sources: [
      {
        title: "25.5 Physiology of Urine Formation",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/25-5-physiology-of-urine-formation",
        note: "Covers concentrating mechanism and ADH action.",
      },
      {
        title: "25.3 Gross Anatomy of the Kidney",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/25-3-gross-anatomy-of-the-kidney",
        note: "Details medullary pyramids and papillae.",
      },
    ],
  },
  {
    id: "urin-renal-pelvis-left",
    name: "Left Renal Pelvis & Calyces",
    latinName: "Pelvis renalis et calices sinistri",
    system: "organ",
    subsystem: "Urinary System & Nephrons",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#facc15",
    radiusMm: 7.5,
    points: [
      [0.056, 1.098, -0.028],
      [0.048, 1.090, -0.028],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Funnel reservoir launching ureteral peristalsis waves",
    whatItDoes:
      "Cup-like minor calyces hug every renal papilla tip, merge into 2–3 major calyces, and empty into the funnel-shaped left renal pelvis—where pacemaker smooth-muscle cells fire regular downward waves into the left ureter.",
    pathwaySummary:
      "Occupies the medial renal sinus hilum posterior to the left renal artery and vein before narrowing into the left ureter at the ureteropelvic junction (UPJ).",
    connectedTo: ["organ-kidney-left", "urin-renal-medulla-left", "urin-ureter-left", "vein-renal-left"],
    clinicalRelevance:
      "Large branching 'staghorn' kidney stones can mold into the exact shape of the calyces and pelvis, while narrowing at the UPJ swells the entire funnel with trapped urine (hydronephrosis).",
    clinicalImpact:
      "Back-pressure dilation thins the surrounding renal cortex slowly and promotes serious kidney infections (pyelonephritis).",
    funFact:
      "Tiny electrical pacemaker cells sitting inside the minor calyces act like a mini heart node for urine—triggering smooth waves down into the ureter roughly every 10–15 seconds!",
    researchSectionId: "abdominal-circulation",
    researchKey: "renal-pelvis-left",
    histology: "Waterproof transitional epithelium (urothelium) lined over thin pacemaker-driven smooth muscle and adventitia.",
    biologyTopics: ["Calyceal peristaltic pacemaker", "Hydronephrosis dilation", "UPJ narrowing"],
    bloodSupply: "Small pelvic branches of left renal artery.",
    innervation: "Renal autonomic plexus (visceral stretch/colic pain).",
    sources: [
      {
        title: "25.3 Gross Anatomy of the Kidney",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/25-3-gross-anatomy-of-the-kidney",
        note: "Covers minor/major calyces and renal pelvis funnel.",
      },
      {
        title: "Kidney Stones",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/kidneystones.html",
        note: "Overview of stones forming inside renal calyces and pelvis.",
      },
    ],
  },
  {
    id: "urin-renal-pelvis-right",
    name: "Right Renal Pelvis & Calyces",
    latinName: "Pelvis renalis et calices dextri",
    system: "organ",
    subsystem: "Urinary System & Nephrons",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#facc15",
    radiusMm: 7.5,
    points: [
      [-0.056, 1.080, -0.028],
      [-0.048, 1.074, -0.028],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Funnel reservoir launching ureteral peristalsis waves",
    whatItDoes:
      "Gathers finished urine from every right medullary pyramid via cup-shaped minor and major calyces, channeling it seamlessly into the right ureteropelvic junction for transport to the bladder.",
    pathwaySummary:
      "Rests inside the right renal hilum posterior to the short right renal vein and right renal artery slightly lower than the left renal pelvis.",
    connectedTo: ["organ-kidney-right", "urin-renal-medulla-right", "urin-ureter-right", "vein-renal-right"],
    clinicalRelevance:
      "Renal ultrasound spots obstruction immediately by showing fluid puffing out these calyces and pelvis; bacteria climbing upward from bladder infections inflame this lining causing pyelonephritis.",
    clinicalImpact:
      "Acute blockage causes intense deep flank pain and puts kidney tissue at risk of rapid damage if infection accompanies obstruction.",
    funFact:
      "The word 'pelvis' simply means 'basin' in Latin—describing how this delicate inner funnel catches every single drop exiting the million nephrons above.",
    researchSectionId: "abdominal-circulation",
    researchKey: "renal-pelvis-right",
    histology: "Stratified transitional urothelium over lamina propria and coordinated circular/longitudinal smooth muscle.",
    biologyTopics: ["Urothelial waterproof barrier", "Pyelonephritis ascending route"],
    bloodSupply: "Right renal arterial hilar twigs.",
    innervation: "Right renal autonomic plexus.",
    sources: [
      {
        title: "25.3 Gross Anatomy of the Kidney",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/25-3-gross-anatomy-of-the-kidney",
        note: "Covers calyceal drainage to renal pelvis.",
      },
      {
        title: "Kidney Stones",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/kidneystones.html",
        note: "Plain-English guide to pelvic/calyceal stones.",
      },
    ],
  },
  {
    id: "urin-adrenal-left",
    name: "Left Adrenal (Suprarenal) Gland",
    latinName: "Glandula suprarenalis sinistra",
    system: "organ",
    subsystem: "Endocrine System",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#f59e0b",
    radiusMm: 9.0,
    points: [
      [0.044, 1.148, -0.028],
      [0.056, 1.152, -0.032],
      [0.068, 1.144, -0.032],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Rapid adrenaline surge (<2 s) + steady cortisol & aldosterone hormones",
    whatItDoes:
      "Packs two distinct endocrine glands inside one crescent-shaped cap sitting atop the left kidney: the outer cortex produces cortisol (stress metabolism), aldosterone (salt and blood-pressure balance), and mild androgens, while the inner medulla acts like a specialized sympathetic hub firing adrenaline (epinephrine) into the blood during emergencies.",
    pathwaySummary:
      "Rests retroperitoneally against the upper-medial cap of the left kidney behind the stomach and pancreas tail, richly supplied by three arterial sources and drained directly downward into the left renal vein.",
    connectedTo: [
      "endo-adrenal-cortex-left",
      "endo-adrenal-medulla-left",
      "organ-kidney-left",
      "art-aorta-abdominal",
      "vein-renal-left",
      "ans-sympathetic-chain-left",
      "ans-celiac-enteric-plexus",
    ],
    clinicalRelevance:
      "Because it receives one of the richest blood flows per gram of any organ, sudden hormone overproduction (Cushing syndrome or pheochromocytoma) or hormone failure (Addison disease) rapidly alters blood pressure, salt balance, and stress resilience.",
    clinicalImpact:
      "Loss of adrenal hormone output causes dangerous drops in blood pressure, severe fatigue, and sodium collapse during illness (adrenal crisis), while excess adrenaline causes racing heartbeats and severe blood-pressure spikes.",
    funFact:
      "Your adrenal medulla is literally wired directly by preganglionic sympathetic nerves from the spinal cord—meaning it broadcasts adrenaline straight into the bloodstream faster than almost any other hormone gland.",
    researchSectionId: "endocrine-regulation",
    researchKey: "adrenal-gland-left",
    histology:
      "Fibrous capsule wrapping three steroidogenic cortical zones (glomerulosa, fasciculata, reticularis) around central neural-crest chromaffin medulla.",
    biologyTopics: ["Dual cortex-medulla organ", "HPA & sympathoadrenal axes", "Left renal vein drainage"],
    bloodSupply: "Superior (inferior phrenic), middle (aorta), and inferior (renal) suprarenal arteries; drains to left renal vein.",
    innervation: "T5–T9 greater splanchnic preganglionic sympathetic fibers straight to medulla.",
    sources: [
      {
        title: "17.6 The Adrenal Glands",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/17-6-the-adrenal-glands",
        note: "Covers cortex zones (mineralocorticoids, glucocorticoids) and medulla catecholamines.",
      },
      {
        title: "Adrenal Gland Disorders",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/adrenalglanddisorders.html",
        note: "Plain-English overview of cortisol, aldosterone, and adrenal health.",
      },
    ],
    organShape: {
      kind: "adrenal",
      center: [0.056, 1.148, -0.031],
      scale: [0.020, 0.015, 0.013],
    },
  },
  {
    id: "urin-adrenal-right",
    name: "Right Adrenal (Suprarenal) Gland",
    latinName: "Glandula suprarenalis dextra",
    system: "organ",
    subsystem: "Endocrine System",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#f59e0b",
    radiusMm: 9.0,
    points: [
      [-0.044, 1.132, -0.028],
      [-0.056, 1.136, -0.032],
      [-0.068, 1.128, -0.032],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Rapid adrenaline surge (<2 s) + steady cortisol & aldosterone hormones",
    whatItDoes:
      "Partners with the left adrenal gland to keep blood pressure, electrolytes, blood sugar, and fight-or-flight readiness tuned moment by moment—releasing aldosterone to tell the kidneys when to conserve sodium and cortisol to mobilize fuel during physical stress.",
    pathwaySummary:
      "Forms a compact pyramidal cap perched directly atop the upper pole of the right kidney tucked behind the right lobe of the liver and immediately beside the inferior vena cava, into which its very short right adrenal vein empties directly.",
    connectedTo: [
      "endo-adrenal-cortex-right",
      "endo-adrenal-medulla-right",
      "organ-kidney-right",
      "art-aorta-abdominal",
      "vein-ivc",
      "ans-sympathetic-chain-right",
      "ans-celiac-enteric-plexus",
    ],
    clinicalRelevance:
      "Notice the subtle natural asymmetry: the right gland sits slightly lower beneath the liver and is shaped like a small pyramid draining straight into the IVC, whereas the left gland is crescent-shaped and drains into the left renal vein.",
    clinicalImpact:
      "Hemorrhage, autoimmune destruction, or hormone-secreting nodules disrupt salt retention, blood-sugar control, and vascular tone—causing either fainting low blood pressure or stubborn hypertension.",
    funFact:
      "Even though both adrenal glands together weigh less than a single AA battery (~8–10 grams total), they orchestrate your entire daily wake-up cortisol curve and split-second adrenaline surge.",
    researchSectionId: "endocrine-regulation",
    researchKey: "adrenal-gland-right",
    histology: "Outer lipid-rich steroidogenic cortex enclosing central chromaffin medulla cells draining to short central vein.",
    biologyTopics: ["Right vs left asymmetry", "Cortisol stress adaptation", "Direct IVC venous exit"],
    bloodSupply: "Right superior, middle, and inferior suprarenal arteries; short right suprarenal vein direct to IVC.",
    innervation: "Right greater splanchnic preganglionic sympathetic fibers (T5–T9).",
    sources: [
      {
        title: "Anatomy, Abdomen and Pelvis: Adrenal Glands (Suprarenal Glands)",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK482264/",
        note: "Compares right pyramidal vs. left crescent adrenal shapes and IVC drainage.",
      },
      {
        title: "17.6 The Adrenal Glands",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/17-6-the-adrenal-glands",
        note: "Details stress-response physiology and electrolyte control.",
      },
    ],
    organShape: {
      kind: "adrenal",
      center: [-0.056, 1.132, -0.031],
      scale: [0.020, 0.015, 0.013],
    },
  },
  {
    id: "urin-ureter-left",
    name: "Left Ureter",
    latinName: "Ureter sinister",
    system: "organ",
    subsystem: "Urinary System & Nephrons",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#eab308",
    radiusMm: 3.8,
    points: [
      [0.048, 1.090, -0.028],
      [0.044, 1.046, -0.024],
      [0.042, 0.996, -0.016],
      [0.044, 0.950, -0.002],
      [0.036, 0.916, 0.014],
      [0.020, 0.896, 0.026],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Peristaltic urine pulses every 10–20 seconds (~0.5–1.0 mL/min per side)",
    whatItDoes:
      "Actively pumps freshly filtered urine downward from the left kidney's funnel-like renal pelvis into the urinary bladder via rhythmic smooth-muscle peristalsis—never relying on gravity alone—and pierces the bladder wall at an oblique angle that acts as a one-way flap valve preventing urine from backing up toward the kidney.",
    pathwaySummary:
      "Runs roughly 25–30 cm retroperitoneally down the front of the left psoas muscle, crosses right over the bifurcation of the left common iliac artery at the pelvic brim, and sweeps anteromedially into the posterior base of the bladder.",
    connectedTo: [
      "organ-kidney-left",
      "urin-renal-pelvis-left",
      "urin-bladder",
      "urin-bladder-trigone",
      "art-iliac-left",
      "vein-iliac-left",
    ],
    clinicalRelevance:
      "Three natural narrow pinch-points—where the ureter leaves the kidney, where it crosses the iliac artery, and where it enters the bladder wall—are the exact spots where mineral kidney stones lodge, triggering waves of intense flank-to-groin pain (renal colic).",
    clinicalImpact:
      "A lodged stone or kinking backs urine up into the left kidney (hydronephrosis), causing severe colicky back-to-groin pain, nausea, and risk of declining kidney function or severe infection if left blocked.",
    funFact:
      "Your ureters fire gentle muscular ripples several times every minute—so even when you are fast asleep lying flat on your back, urine still marches steadily one-way into the bladder.",
    researchSectionId: "abdominal-circulation",
    researchKey: "ureter-left",
    histology: "Star-shaped lumen lined by stretchy waterproof urothelium over inner longitudinal and outer circular smooth muscle.",
    biologyTopics: ["Three stone-impaction constrictions", "Oblique anti-reflux flap", "Loin-to-groin referred pain"],
    bloodSupply: "Segmental twigs from renal, gonadal, aorta, common/internal iliac, and vesical arteries.",
    innervation: "Renal, aortic, and hypogastric plexuses (T11–L2 pain fibers).",
    sources: [
      {
        title: "25.2 Gross Anatomy of Urine Transport",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/25-2-gross-anatomy-of-urine-transport",
        note: "Covers ureteral peristalsis, transitional epithelium, and physiological flap valve.",
      },
      {
        title: "Kidney Stones",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/kidneystones.html",
        note: "Plain-language reference on ureteral stones and obstruction symptoms.",
      },
    ],
  },
  {
    id: "urin-ureter-right",
    name: "Right Ureter",
    latinName: "Ureter dexter",
    system: "organ",
    subsystem: "Urinary System & Nephrons",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#eab308",
    radiusMm: 3.8,
    points: [
      [-0.048, 1.074, -0.028],
      [-0.044, 1.036, -0.024],
      [-0.042, 0.992, -0.016],
      [-0.044, 0.948, -0.002],
      [-0.036, 0.914, 0.014],
      [-0.020, 0.896, 0.026],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Peristaltic urine pulses every 10–20 seconds (~0.5–1.0 mL/min per side)",
    whatItDoes:
      "Transports continuous waves of urine from the right renal pelvis down into the right posterolateral base of the bladder using smooth-muscle peristalsis lined by stretchy, waterproof transitional epithelium (urothelium) that shields surrounding tissues from concentrated urinary wastes.",
    pathwaySummary:
      "Descends retroperitoneally slightly shorter than the left ureter (starting just behind the descending duodenum on the lower right kidney), tracks down the right psoas muscle across the right common iliac bifurcation, and tunnels obliquely into the bladder trigone.",
    connectedTo: [
      "organ-kidney-right",
      "urin-renal-pelvis-right",
      "urin-bladder",
      "urin-bladder-trigone",
      "art-iliac-right",
      "vein-iliac-right",
    ],
    clinicalRelevance:
      "Because it passes near the cecum, appendix, and right pelvic vessels, a right-sided ureteral stone can closely mimic acute appendicitis on initial exam until imaging or urinalysis confirms the source.",
    clinicalImpact:
      "Obstruction by a stone or external compression causes intense waves of right flank and lower-abdominal pain, blood in the urine, and pressure backup into the right kidney if unblocked.",
    funFact:
      "Surgeons identify the ureter inside the pelvis during abdominal procedures by gently nudging it—a living ureter instantly responds with a tiny visible ripple of peristalsis ('Kelly's sign').",
    researchSectionId: "abdominal-circulation",
    researchKey: "ureter-right",
    histology: "Stratified transitional urothelium over lamina propria and smooth-muscle peristaltic layers.",
    biologyTopics: ["Kelly's peristalsis sign", "Right ureter vs appendicitis mimic", "Ureterovesical valve"],
    bloodSupply: "Segmental renal, gonadal, aortic, iliac, and vesical twigs.",
    innervation: "T11–L2 sympathetic and S2–S4 pelvic autonomic fibers.",
    sources: [
      {
        title: "23.2 Digestive System Processes and Regulation",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-2-digestive-system-processes-and-regulation",
        note: "Details three anatomical constrictions and pelvic-brim crossing.",
      },
      {
        title: "25.2 Gross Anatomy of Urine Transport",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/25-2-gross-anatomy-of-urine-transport",
        note: "Explains ureteral histology and anti-reflux bladder entry.",
      },
    ],
  },
  {
    id: "urin-bladder",
    name: "Urinary Bladder",
    latinName: "Vesica urinaria",
    system: "organ",
    subsystem: "Urinary System & Nephrons",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#f59e0b",
    radiusMm: 16.5,
    points: [
      [-0.024, 0.898, 0.032],
      [-0.014, 0.916, 0.044],
      [0.0, 0.922, 0.048],
      [0.014, 0.916, 0.044],
      [0.024, 0.898, 0.032],
      [0.0, 0.882, 0.036],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Stores ~300–500 mL comfortably; empties smoothly via detrusor contraction",
    whatItDoes:
      "Functions as a collapsible, low-pressure muscular storage sac that quietly expands as urine trickles in from both ureters—thanks to its accordion-like urothelial lining and relaxing detrusor muscle—until stretch signals trigger coordinated voluntary emptying.",
    pathwaySummary:
      "Sits deep in the anterior true pelvis directly behind the protective pubic symphysis and immediately in front of the rectum, rising slightly above the pelvic brim only when quite full and tapering downward into the bladder neck and urethra.",
    connectedTo: [
      "urin-bladder-detrusor",
      "urin-bladder-trigone",
      "urin-ureter-left",
      "urin-ureter-right",
      "urin-urethra",
      "dig-rectum",
      "art-iliac-left",
      "art-iliac-right",
      "cns-cauda-equina",
    ],
    clinicalRelevance:
      "Stretch sensors in the bladder wall alert the brain around 200–300 mL; sacral nerve root injury (cauda equina syndrome) or outlet obstruction can cause painful urinary retention, while bacterial overgrowth along the mucosa causes common bladder infections (cystitis).",
    clinicalImpact:
      "Nerve disruption, pelvic fracture rupture, or severe outlet blockage causes painful inability to urinate, leakage, blood in the urine, or dangerous back-pressure upward into both kidneys.",
    funFact:
      "Its waterproof transitional lining cells physically change shape from plump domes when empty to flattened pancake tiles when full—letting the bladder stretch smoothly without leaking a single molecule of urine.",
    researchSectionId: "abdominal-circulation",
    researchKey: "urinary-bladder",
    histology: "Umbrella-cell transitional urothelium sealed by uroplakin plaques over lamina propria, interwoven detrusor smooth muscle, and superior peritoneum.",
    biologyTopics: ["Uroplakin waterproof barrier", "Micturition reflex coordination", "Stress vs urge incontinence"],
    bloodSupply: "Superior and inferior vesical branches of the internal iliac arteries.",
    innervation: "Parasympathetic S2–S4 (voiding contraction), sympathetic T11–L2 (filling relaxation), pudendal S2–S4 (external sphincter).",
    sources: [
      {
        title: "25.2 Gross Anatomy of Urine Transport",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/25-2-gross-anatomy-of-urine-transport",
        note: "Covers detrusor muscle, trigone landmarks, and micturition reflex.",
      },
      {
        title: "Bladder Diseases",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/bladderdiseases.html",
        note: "Plain-English guide to cystitis, overactive bladder, and urinary retention.",
      },
    ],
    organShape: {
      kind: "bladder",
      center: [0.0, 0.902, 0.038],
      scale: [0.032, 0.026, 0.028],
    },
  },
  {
    id: "urin-bladder-detrusor",
    name: "Bladder Detrusor Muscle Wall",
    latinName: "Musculus detrusor vesicae",
    system: "organ",
    subsystem: "Urinary System & Nephrons",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#ea580c",
    radiusMm: 10.5,
    points: [
      [-0.020, 0.910, 0.044],
      [0.0, 0.920, 0.050],
      [0.020, 0.910, 0.044],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Three interlaced smooth-muscle layers squeezing uniformly during voiding",
    whatItDoes:
      "Forms the powerful three-layered muscular wall wrapping the urinary bladder: stays blissfully relaxed via beta-3 sympathetic signaling during filling, then contracts uniformly inward via M3 muscarinic vagal/sacral commands to empty urine completely.",
    pathwaySummary:
      "Interwoven inner longitudinal, middle circular, and outer longitudinal smooth muscle enveloping the bladder dome, sides, and neck.",
    connectedTo: ["urin-bladder", "urin-bladder-trigone", "cns-cauda-equina"],
    clinicalRelevance:
      "Overactive detrusor spasms cause sudden urgency ('overactive bladder'), treated cleanly by medications targeting M3 or beta-3 smooth-muscle receptors.",
    clinicalImpact:
      "Neurogenic bladder from spinal cord injury causes uncoordinated high-pressure contractions or flaccid urinary retention.",
    funFact:
      "Rather than wrapping in neat rings like the gut, detrusor bundles weave in every direction like a knitted sweater—so when they tighten, the bladder shrinks smoothly from all sides at once.",
    researchSectionId: "abdominal-circulation",
    researchKey: "bladder-detrusor",
    histology: "Three indistinct interwoven plexiform smooth-muscle layers with rich gap-junction coupling.",
    biologyTopics: ["M3 vs beta-3 bladder pharmacology", "Compliance during filling"],
    bloodSupply: "Internal iliac vesical arterial plexus.",
    innervation: "Pelvic splanchnic S2–S4 (cholinergic M3 voiding) and hypogastric T11–L2 (beta-3 filling).",
    sources: [
      {
        title: "The Urinary Bladder",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/pelvis/viscera/bladder/",
        note: "Covers detrusor smooth muscle architecture and autonomic control.",
      },
      {
        title: "Bladder Diseases",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/bladderdiseases.html",
        note: "Overview of overactive bladder and neurogenic dysfunction.",
      },
    ],
  },
  {
    id: "urin-bladder-trigone",
    name: "Bladder Trigone",
    latinName: "Trigonum vesicae",
    system: "organ",
    subsystem: "Urinary System & Nephrons",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#fde047",
    radiusMm: 7.5,
    points: [
      [-0.016, 0.896, 0.028],
      [0.016, 0.896, 0.028],
      [0.0, 0.882, 0.034],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Smooth non-wrinkling triangular floor guiding urine straight into urethra",
    whatItDoes:
      "Smooth, taut triangular floor along the back-bottom wall of the bladder spanning cleanly between both ureteral openings and the internal urethral exit. Unlike the wrinkled expandable dome above, the trigone stays perpetually flat to act as a clean funnel and prevent ureteral reflux.",
    pathwaySummary:
      "Bounded superiorly by the interureteric ridge linking left and right ureteric orifices and inferiorly by the internal urethral orifice at the bladder neck.",
    connectedTo: ["urin-bladder", "urin-bladder-detrusor", "urin-ureter-left", "urin-ureter-right", "urin-urethra"],
    clinicalRelevance:
      "Embryologically derived from mesodermal Wolffian ducts rather than endoderm like the rest of the bladder, the trigone is the most sensitive zone to stretching, inflammation, and infection—producing classic burning urgency.",
    clinicalImpact:
      "Weakening or short tunneling at the upper trigone corners permits vesicoureteral reflux, shooting infected urine backward toward both kidneys.",
    funFact:
      "Even when your bladder is completely empty and folded tight like a deflated balloon, this smooth triangle stays pulled drum-tight so incoming ureter jets never get lost in a fold.",
    researchSectionId: "abdominal-circulation",
    researchKey: "bladder-trigone",
    histology: "Flat, non-rugated transitional urothelium tightly fused to smooth trigonal muscle with dense sensory subepithelial nerve fibers.",
    biologyTopics: ["Mesodermal embryologic origin", "Vesicoureteral anti-reflux angle", "Urgency sensory trigger"],
    bloodSupply: "Inferior vesical and vaginal/middle rectal arterial twigs.",
    innervation: "Dense sensory afferent fibers traveling with pelvic splanchnic and hypogastric nerves.",
    sources: [
      {
        title: "The Urinary Bladder",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/pelvis/viscera/bladder/",
        note: "Details smooth trigone triangle and ureteric orifices.",
      },
      {
        title: "25.2 Gross Anatomy of Urine Transport",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/25-2-gross-anatomy-of-urine-transport",
        note: "Covers trigone funnel landmarks.",
      },
    ],
  },
  {
    id: "urin-urethra",
    name: "Urethra & Urinary Sphincters",
    latinName: "Urethra et sphincter urethrae",
    system: "organ",
    subsystem: "Urinary System & Nephrons",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#d97706",
    radiusMm: 5.5,
    points: [
      [0.0, 0.882, 0.036],
      [0.0, 0.868, 0.034],
      [0.0, 0.854, 0.030],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Peak voiding flow ~15–25 mL/s under coordinated sphincter relaxation",
    whatItDoes:
      "Carries urine safely out of the body from the bladder neck through the muscular pelvic floor, sealed shut at rest by an involuntary smooth-muscle internal sphincter and a consciously controlled skeletal external sphincter that holds tight even during coughing, laughing, or jumping.",
    pathwaySummary:
      "Exits the inferior midline apex of the urinary bladder trigone behind the lower pubic arch and passes straight through the urogenital diaphragm of the pelvic floor.",
    connectedTo: [
      "urin-bladder",
      "urin-bladder-trigone",
      "cns-cauda-equina",
      "art-iliac-left",
      "art-iliac-right",
    ],
    clinicalRelevance:
      "Bacterial entry along the urethral mucosa is the primary route for urinary tract infections (UTIs), while weakening of pelvic-floor support muscles can cause stress leakage and scarring (stricture) can slow urine flow.",
    clinicalImpact:
      "Sphincter weakening or pelvic nerve injury produces urinary leakage or incomplete emptying, whereas trauma, swelling, or blockage prevents the bladder from emptying and requires prompt catheter drainage.",
    funFact:
      "To let you urinate smoothly, the brainstem's pontine micturition center synchronizes two opposite commands at the exact same millisecond: squeezing the bladder wall while unlocking both urethral sphincters.",
    researchSectionId: "abdominal-circulation",
    researchKey: "urethra",
    histology: "Transitional epithelium proximally switching to pseudostratified/stratified columnar mid-canal and stratified squamous distally.",
    biologyTopics: ["Pontine micturition center sync", "Internal vs external sphincter", "Ascending UTI vulnerability"],
    bloodSupply: "Internal pudendal and inferior vesical arteries.",
    innervation: "Internal sphincter: sympathetic alpha-1 (T11–L2). External sphincter: somatic pudendal nerve (S2–S4).",
    sources: [
      {
        title: "25.2 Gross Anatomy of Urine Transport",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/25-2-gross-anatomy-of-urine-transport",
        note: "Covers internal vs. external urethral sphincters and somatic pudendal control.",
      },
      {
        title: "Urinary Tract Infections",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/urinarytractinfections.html",
        note: "Plain-English reference on urethral and bladder infection pathways.",
      },
    ],
  },
  // ─── Micro-to-Macro Biological Bridge Units (Nephron & Hepatic Lobule) ───
  {
    id: "urin-renal-nephron-left",
    name: "Left Renal Nephron & Glomerular Filtration Unit",
    latinName: "Nephron et corpusculum renale sinistrum",
    system: "organ",
    subsystem: "Urinary System & Nephrons",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#fbbf24",
    radiusMm: 3.2,
    points: [
      [0.072, 1.116, -0.030],
      [0.068, 1.102, -0.030],
      [0.062, 1.084, -0.030],
      [0.060, 1.096, -0.029],
      [0.056, 1.092, -0.028],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "~1 million nephrons/kidney filtering ~180 L/day of plasma (GFR ~90–120 mL/min total)",
    whatItDoes:
      "Serves as the microscopic working factory inside the left kidney—bridging blood circulation to urine production. Each nephron filters water and small solutes across a high-pressure glomerular capillary tuft into Bowman's capsule, reabsorbs ~99% of essential water, glucose, and salts along the proximal tubule and Loop of Henle, secretes wastes, and delivers finished urine to collecting ducts.",
    pathwaySummary:
      "Spans from the left renal cortex (renal corpuscle, PCT, DCT) dipping deep into the left medullary pyramid (Loop of Henle) and emptying via collecting ducts straight into the left minor calyces and renal pelvis.",
    connectedTo: [
      "organ-kidney-left",
      "urin-renal-cortex-left",
      "urin-renal-medulla-left",
      "urin-renal-pelvis-left",
      "art-renal-left",
      "vein-renal-left",
    ],
    clinicalRelevance:
      "Glomerular filtration rate (eGFR) directly measures how well these million microscopic filters work together. Diabetic kidney disease thickens the glomerular basement membrane (spilling albumin into urine), while hypertension damages afferent/efferent arterioles and acute tubular necrosis injures metabolically hungry PCT cells.",
    clinicalImpact:
      "Progressive loss of functioning nephrons causes chronic kidney disease (CKD), fluid overload, electrolyte imbalance, metabolic acidosis, and buildup of uremic wastes requiring dialysis or transplant.",
    funFact:
      "Your kidneys reabsorb almost everything they filter—out of ~180 liters of fluid forced through your nephrons every single day, ~178.5 liters return safely to your blood so you only excrete ~1.5 liters of urine!",
    researchSectionId: "abdominal-circulation",
    researchKey: "anatomy-renal-nephron",
    histology:
      "Three-layer glomerular filtration barrier (fenestrated endothelium, negatively charged GBM, podocyte foot-process slit diaphragms) leading to brush-border cuboidal PCT, thin/thick Loop of Henle, macula densa/juxtaglomerular apparatus, and ADH-responsive principal/intercalated collecting duct cells.",
    biologyTopics: [
      "Glomerular Filtration Barrier & Podocytes",
      "Starling Filtration Pressure (GFR)",
      "Countercurrent Multiplier (Loop of Henle)",
      "Tubuloglomerular Feedback & RAAS",
      "Sodium-Glucose Cotransport (SGLT2)",
    ],
    bloodSupply: "Afferent arteriole → glomerular capillary tuft → efferent arteriole → peritubular capillaries / vasa recta (from left renal artery); drained to left renal vein.",
    innervation: "Left renal sympathetic plexus regulating afferent arteriolar tone and juxtaglomerular renin release (β1 receptors).",
    sources: [
      {
        title: "25.4 Microscopic Anatomy of the Kidney",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/25-4-microscopic-anatomy-of-the-kidney",
        note: "Detailed nephron segments, renal corpuscle, filtration membrane, and juxtaglomerular apparatus.",
      },
      {
        title: "Physiology, Renal Blood Flow and Filtration",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK482248/",
        note: "Covers GFR regulation, Starling forces, and autoregulation across nephrons.",
      },
    ],
  },
  {
    id: "urin-renal-nephron-right",
    name: "Right Renal Nephron & Glomerular Filtration Unit",
    latinName: "Nephron et corpusculum renale dextrum",
    system: "organ",
    subsystem: "Urinary System & Nephrons",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#fbbf24",
    radiusMm: 3.2,
    points: [
      [-0.072, 1.098, -0.030],
      [-0.068, 1.084, -0.030],
      [-0.062, 1.066, -0.030],
      [-0.060, 1.078, -0.029],
      [-0.056, 1.074, -0.028],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "~1 million nephrons/kidney filtering ~180 L/day of plasma (GFR ~90–120 mL/min total)",
    whatItDoes:
      "Mirrors the left kidney's microscopic filtration unit—pairing the glomerular capillary tuft and Bowman's capsule in the right cortex with the Loop of Henle and collecting duct dipping through the right medullary pyramid to continuously purify blood, balance electrolytes, and regulate blood pressure via renin.",
    pathwaySummary:
      "Runs from the right renal cortex through the right renal medulla and discharges concentrated or dilute urine directly into the right minor calyces and renal pelvis.",
    connectedTo: [
      "organ-kidney-right",
      "urin-renal-cortex-right",
      "urin-renal-medulla-right",
      "urin-renal-pelvis-right",
      "art-renal-right",
      "vein-renal-right",
    ],
    clinicalRelevance:
      "Preserves total glomerular filtration capacity alongside the left kidney; SGLT2 inhibitors, ACE inhibitors, and ARBs all act directly on nephron transport or efferent arteriolar tone to slow diabetic and hypertensive kidney damage.",
    clinicalImpact:
      "Loss of nephron mass—from glomerulonephritis, chronic obstruction, or nephrotoxins—triggers remaining nephrons to hyperfilter, accelerating progressive scarring and kidney failure.",
    funFact:
      "The nephron's juxtaglomerular apparatus lets each kidney literally 'taste' salt passing through its own distal tubule and immediately dial blood pressure up or down via renin!",
    researchSectionId: "abdominal-circulation",
    researchKey: "anatomy-renal-nephron",
    histology:
      "Cortical and juxtamedullary nephrons with podocyte-lined Bowman's capsule, proximal convoluted microvilli brush border, hairpin Henle loops, and collecting ducts expressing ADH-gated aquaporin-2 channels.",
    biologyTopics: [
      "Cortical vs Juxtamedullary Nephrons",
      "Podocyte Slit Diaphragm",
      "ACE/ARB Efferent Dilation",
      "Aquaporin-2 Water Reabsorption",
    ],
    bloodSupply: "Right renal artery afferent/efferent arteriolar portal bed and peritubular capillaries / vasa recta; drained to right renal vein.",
    innervation: "Right renal sympathetic plexus modulating renin release, sodium reabsorption, and arteriolar tone.",
    sources: [
      {
        title: "25.4 Microscopic Anatomy of the Kidney",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/25-4-microscopic-anatomy-of-the-kidney",
        note: "Compares cortical and juxtamedullary nephrons and microvasculature.",
      },
      {
        title: "25.5 Physiology of Urine Formation",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/25-5-physiology-of-urine-formation",
        note: "Explains filtration, tubular reabsorption, secretion, and ADH water balance.",
      },
    ],
  },
  {
    id: "dig-hepatic-lobule-portal-triad",
    name: "Hepatic Lobule & Portal Triad Unit",
    latinName: "Lobulus hepaticus et trias portalis",
    system: "organ",
    subsystem: "Hepatobiliary System",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#b45309",
    radiusMm: 3.5,
    points: [
      [-0.064, 1.142, 0.038],
      [-0.056, 1.138, 0.042],
      [-0.048, 1.134, 0.038],
      [-0.056, 1.130, 0.034],
      [-0.064, 1.134, 0.034],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "~100,000 hexagonal lobules filtering mixed portal & arterial blood inward",
    whatItDoes:
      "Forms the repeating hexagonal microscopic building block of the liver—bridging the gut's venous drainage and arterial oxygen supply to metabolic hepatocytes and biliary outflow. At each corner sits a portal triad (hepatic portal veinule, hepatic arteriole, and bile ductule) that streams mixed blood inward along leaky sinusoids toward a central vein while pumping freshly made bile outward in the opposite direction.",
    pathwaySummary:
      "Packed throughout all lobes of the liver (~100,000 units per adult); peripheral portal triads drain blood centripetally through hepatocyte-lined sinusoids into central venules merging into hepatic veins and the IVC, while bile canaliculi run centrifugally into the common hepatic duct.",
    connectedTo: [
      "organ-liver",
      "dig-liver-right-lobe",
      "dig-liver-left-lobe",
      "vein-hepatic-portal",
      "vein-hepatic",
      "art-common-hepatic",
      "dig-common-hepatic-duct",
    ],
    clinicalRelevance:
      "Because oxygen and nutrients drop off as blood flows from the outer portal triad (Zone 1) to the inner central vein (Zone 3), Zone 3 hepatocytes are the first to die during heart failure/shock ('nutmeg liver') and acetaminophen toxicity, while Zone 1 faces toxins and viral hepatitis first. Chronic injury scars these lobules into regenerative nodules (cirrhosis).",
    clinicalImpact:
      "Disruption of sinusoidal architecture raises resistance to incoming portal blood (portal hypertension), triggering varices, ascites, impaired drug detoxification, and jaundice.",
    funFact:
      "Blood and bile travel in exact opposite directions along the same microscopic highway inside every hepatic lobule—blood glides inward to the central vein while golden bile trickles outward to the bile ducts!",
    researchSectionId: "abdominal-circulation",
    researchKey: "anatomy-hepatic-lobule",
    histology:
      "Hexagonal plates of polygonal hepatocytes radiating from a central venule, flanked by fenestrated hepatic sinusoids (space of Disse, Kupffer macrophages, vitamin-A-storing stellate/Ito cells) and six corner portal triads (bile ductule, portal venule, hepatic arteriole).",
    biologyTopics: [
      "Portal Triad (Bile Duct, Portal Vein, Hepatic Artery)",
      "Metabolic Zonation (Zones 1, 2 & 3)",
      "Fenestrated Sinusoids & Space of Disse",
      "Kupffer Macrophages & Ito Stellate Fibrosis",
      "Countercurrent Blood vs Bile Flow",
    ],
    bloodSupply: "Mixed dual sinusoidal inflow: ~75% nutrient-rich hepatic portal venule + ~25% oxygen-rich hepatic arteriole; drains via central venule → hepatic veins → IVC.",
    innervation: "Fine hepatic autonomic plexus fibers tracking inside the connective tissue sheaths of each portal triad.",
    sources: [
      {
        title: "23.6 Accessory Organs in Digestion: The Liver, Pancreas, and Gallbladder",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-6-accessory-organs-in-digestion-the-liver-pancreas-and-gallbladder",
        note: "Covers hexagonal hepatic lobules, portal triads, sinusoids, and bile canaliculi.",
      },
      {
        title: "The Liver",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/abdomen/viscera/liver/",
        note: "Covers liver lobules, portal triads, dual blood supply, and biliary drainage.",
      },
    ],
  },
];
