import type { AnatomyOrganShape, AnatomyRegion, AnatomySource, AnatomyStructure } from "../types.ts";

/**
 * Muscular System — 66 named superficial (`layerDepth: 1`) & deep (`layerDepth: 2`)
 * adult human skeletal muscles and major tendons.
 *
 * Coordinate convention (Adult 1.75 m standing human, facing +Z):
 *   - Y: 0.00 (soles) to 1.75 (crown)
 *   - X: anatomical RIGHT = -X (viewer's left), anatomical LEFT = +X (viewer's right)
 *   - Z: anterior = +Z, posterior = -Z
 * All control points remain strictly within y ∈ [0.01, 1.75], |x| <= 0.39, |z| <= 0.15.
 */

interface BilateralMuscleTemplate {
  idBase: string;
  nameBase: string;
  latinBase: string;
  latinLeft: string;
  latinRight: string;
  subsystem: string;
  region: AnatomyRegion;
  layerDepth: 1 | 2;
  color: string;
  radiusMm: number;
  /** Control points specified for anatomical LEFT (+X) side; mirrored to -X for RIGHT. */
  leftPoints: [number, number, number][];
  signalOrFlowSpeed: string;
  whatItDoes: string;
  pathwaySummary: (side: "left" | "right") => string;
  connectedTo: (side: "left" | "right") => string[];
  clinicalRelevance: string;
  clinicalImpact: (side: "left" | "right") => string;
  funFact: string;
  organShapeLeft?: AnatomyOrganShape;
  sources: AnatomySource[];
}

function mirrorPointsX(
  pts: [number, number, number][],
  sign: 1 | -1
): [number, number, number][] {
  return pts.map(([x, y, z]) => [
    Number((x * sign).toFixed(4)),
    Number(y.toFixed(4)),
    Number(z.toFixed(4)),
  ]);
}

function mirrorOrganShapeX(
  shape: AnatomyOrganShape | undefined,
  sign: 1 | -1
): AnatomyOrganShape | undefined {
  if (!shape) return undefined;
  return {
    kind: shape.kind,
    center: [
      Number((shape.center[0] * sign).toFixed(4)),
      shape.center[1],
      shape.center[2],
    ],
    scale: [...shape.scale],
    rotation: shape.rotation
      ? [shape.rotation[0], shape.rotation[1] * sign, shape.rotation[2] * sign]
      : undefined,
  };
}

const BILATERAL_MUSCLES: readonly BilateralMuscleTemplate[] = [
  /* =========================================================================
   * A. HEAD & NECK (6)
   * ========================================================================= */
  {
    idBase: "musc-temporalis",
    nameBase: "Temporalis",
    latinBase: "Musculus temporalis",
    latinLeft: "sinister",
    latinRight: "dexter",
    subsystem: "Head & Mastication (Superficial)",
    region: "head_neck",
    layerDepth: 1,
    color: "#c84b31",
    radiusMm: 9.5,
    leftPoints: [
      [0.068, 1.678, -0.022],
      [0.075, 1.662, 0.008],
      [0.074, 1.635, 0.018],
      [0.062, 1.602, 0.024],
      [0.054, 1.584, 0.028],
    ],
    signalOrFlowSpeed: "Fan-shaped jaw closer powered by mandibular nerve (CN V3)",
    whatItDoes:
      "Elevates the lower jaw powerfully to snap teeth shut during biting and pulls the mandible backward with its rear horizontal fibers to align the molars cleanly while chewing.",
    pathwaySummary: (side) =>
      `Fans broadly across the ${side} temporal fossa on the side of the skull, narrows downward behind the zygomatic cheekbone arch, and inserts onto the sharp coronoid process of the ${side} mandible.`,
    connectedTo: (side) => [
      `bone-parietal-${side}`,
      `bone-temporal-${side}`,
      `bone-zygomatic-${side}`,
      "bone-mandible",
      "cns-cn5-trigeminal",
    ],
    clinicalRelevance:
      "Nighttime teeth clenching (bruxism) or stress frequently overworks the temporalis, triggering classic throbbing temple tension headaches; tenderness along the overlying superficial temporal artery in older adults signals temporal arteritis.",
    clinicalImpact: (side) =>
      `Weakness or trigeminal (CN V3) injury affecting the ${side} temporalis weakens jaw closure and causes the chin to drift subtly toward the injured side when opening wide.`,
    funFact:
      "Place fingertips softly on your temples and clench your back teeth—you can immediately feel the entire fan of your temporalis bulge firmly beneath your hairline.",
    sources: [
      {
        title: "11.3 Axial Muscles of the Head, Neck, and Back",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/11-3-axial-muscles-of-the-head-neck-and-back",
      },
      {
        title: "Anatomy, Head and Neck, Temporalis Muscle",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK539815/",
      },
    ],
  },
  {
    idBase: "musc-masseter",
    nameBase: "Masseter",
    latinBase: "Musculus masseter",
    latinLeft: "sinister",
    latinRight: "dexter",
    subsystem: "Head & Mastication (Superficial)",
    region: "head_neck",
    layerDepth: 1,
    color: "#d1563b",
    radiusMm: 10.5,
    leftPoints: [
      [0.064, 1.610, 0.042],
      [0.062, 1.592, 0.036],
      [0.058, 1.574, 0.030],
      [0.054, 1.558, 0.026],
    ],
    signalOrFlowSpeed: "Highest bite-force-to-size ratio in the human body (CN V3)",
    whatItDoes:
      "Delivers the primary crushing bite force that closes the lower jaw against the upper teeth, grinding tough food efficiently through overlapping superficial and deep multipennate fiber bundles.",
    pathwaySummary: (side) =>
      `Drops obliquely downward and backward from the lower rim of the ${side} zygomatic arch straight onto the outer surface and angle of the ${side} mandibular ramus.`,
    connectedTo: (side) => [
      `bone-zygomatic-${side}`,
      "bone-mandible",
      "cns-cn5-trigeminal",
      "skin-facial-epidermis",
    ],
    clinicalRelevance:
      "Chronic jaw clenching enlarges the masseter noticeably and overloads the nearby temporomandibular joint (TMJ), producing sore cheeks, earaches, and jaw clicking.",
    clinicalImpact: (side) =>
      `Spasm of the ${side} masseter locks jaw opening (trismus), while nerve denervation visibly reduces molar crushing strength on the ${side} side.`,
    funFact:
      "Pound-for-pound, the compact masseter is the strongest muscle in the human body—working with its partner on the opposite cheek to generate over 70 kilograms (150+ pounds) of force across your back molars.",
    sources: [
      {
        title: "11.3 Axial Muscles of the Head, Neck, and Back",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/11-3-axial-muscles-of-the-head-neck-and-back",
      },
      {
        title: "Anatomy, Head and Neck, Masseter Muscle",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK539869/",
      },
    ],
  },
  {
    idBase: "musc-scm",
    nameBase: "Sternocleidomastoid (SCM)",
    latinBase: "Musculus sternocleidomastoideus",
    latinLeft: "sinister",
    latinRight: "dexter",
    subsystem: "Cervical Flexor & Rotator (Superficial)",
    region: "head_neck",
    layerDepth: 1,
    color: "#c84b31",
    radiusMm: 10.0,
    leftPoints: [
      [0.056, 1.576, -0.036],
      [0.054, 1.535, -0.014],
      [0.048, 1.494, 0.014],
      [0.038, 1.454, 0.046],
      [0.022, 1.416, 0.076],
    ],
    signalOrFlowSpeed: "Diagonal neck cable powered by spinal accessory nerve (CN XI)",
    whatItDoes:
      "Tilts the head toward the same shoulder while rotating the chin smoothly toward the OPPOSITE side when contracting alone; when both sides contract together, they pull the chin forward and assist lifting the breastbone during heavy gasping breaths.",
    pathwaySummary: (side) =>
      `Descends diagonally forward from the ${side} mastoid process behind the ear across the side of the neck to split into two heads anchoring onto the manubrium of the sternum and inner ${side} clavicle, forming the key dividing landmark of the anterior and posterior neck triangles.`,
    connectedTo: (side) => [
      `bone-temporal-${side}`,
      "bone-sternum-manubrium",
      `bone-clavicle-${side}`,
      `art-carotid-common-${side}`,
      `vein-jugular-int-${side}`,
      `vein-jugular-ext-${side}`,
      "skin-cervical-platysma",
    ],
    clinicalRelevance:
      "Tight shortening of one sternocleidomastoid twists the head into a tilted posture called torticollis ('wryneck'). Clinicians palpate the carotid pulse right along its front inner edge and locate the internal jugular vein tucked just beneath its two lower heads.",
    clinicalImpact: (side) =>
      `Weakness of the ${side} sternocleidomastoid from spinal accessory nerve (CN XI) injury makes turning the chin strongly toward the opposite shoulder noticeably weaker and flattens the diagonal neck contour.`,
    funFact:
      "Every time you turn your head left to check traffic, it is actually your RIGHT sternocleidomastoid doing the heavy pulling—because its diagonal wrap behind the ear rotates the skull toward the opposite side!",
    sources: [
      {
        title: "Anatomy, Head and Neck, Sternocleidomastoid Muscle",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK532881/",
      },
      {
        title: "11.3 Axial Muscles of the Head, Neck, and Back",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/11-3-axial-muscles-of-the-head-neck-and-back",
      },
    ],
  },

  /* =========================================================================
   * B. THORAX & BACK (14 paired + 2 midline = 16)
   * ========================================================================= */
  {
    idBase: "musc-pec-major",
    nameBase: "Pectoralis Major",
    latinBase: "Musculus pectoralis major",
    latinLeft: "sinister",
    latinRight: "dexter",
    subsystem: "Anterior Chest Wall (Superficial)",
    region: "thorax",
    layerDepth: 1,
    color: "#d1563b",
    radiusMm: 16.0,
    leftPoints: [
      [0.024, 1.388, 0.098],
      [0.028, 1.300, 0.108],
      [0.088, 1.335, 0.106],
      [0.148, 1.352, 0.072],
      [0.198, 1.356, 0.022],
      [0.214, 1.345, 0.004],
    ],
    signalOrFlowSpeed: "Fan-shaped prime horizontal arm adductor & internal rotator",
    whatItDoes:
      "Powers pushing, hugging, climbing, and throwing motions by pulling the upper arm forcefully forward across the chest (horizontal adduction), rotating the humerus inward, and flexing the shoulder via its upper clavicular fibers.",
    pathwaySummary: (side) =>
      `Originates broadly from the inner ${side} clavicle, the front of the sternum, and costal cartilages 1–6, converging laterally across the chest wall into a twisted flat tendon inserting onto the upper ${side} humerus.`,
    connectedTo: (side) => [
      "bone-sternum-body",
      `bone-clavicle-${side}`,
      `bone-humerus-${side}`,
      `musc-pec-minor-${side}`,
      `pns-brachial-plexus-${side}`,
      "skin-thorax-anterior",
    ],
    clinicalRelevance:
      "Heavy bench-pressing under sudden eccentric overload can tear the distal pectoralis major tendon off the humerus, producing an audible pop, chest bruising, and loss of the front armpit crease.",
    clinicalImpact: (side) =>
      `Rupture of the ${side} pectoralis major tendon causes sharp loss of horizontal pushing and arm-hugging power, leaving a visible hollow gap at the anterior ${side} shoulder fold.`,
    funFact:
      "As its muscle fibers cross toward your arm, the lower fibers actually fold smoothly underneath the upper fibers in a 180-degree twist—giving the muscle extra length and uniform spring tension when you reach overhead.",
    organShapeLeft: {
      kind: "muscle_sheet",
      center: [0.096, 1.340, 0.088],
      scale: [0.085, 0.072, 0.022],
    },
    sources: [
      {
        title: "11.5 Muscles of the Pectoral Girdle and Upper Limbs",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/11-5-muscles-of-the-pectoral-girdle-and-upper-limbs",
      },
      {
        title: "Anatomy, Thorax, Pectoralis Major",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK525991/",
      },
    ],
  },
  {
    idBase: "musc-pec-minor",
    nameBase: "Pectoralis Minor",
    latinBase: "Musculus pectoralis minor",
    latinLeft: "sinister",
    latinRight: "dexter",
    subsystem: "Anterior Chest Wall (Deep)",
    region: "thorax",
    layerDepth: 2,
    color: "#a63a24",
    radiusMm: 10.5,
    leftPoints: [
      [0.095, 1.272, 0.088],
      [0.118, 1.318, 0.078],
      [0.144, 1.366, 0.058],
      [0.168, 1.404, 0.024],
    ],
    signalOrFlowSpeed: "Deep scapular protractor & neurovascular tunnel landmark",
    whatItDoes:
      "Stabilizes the shoulder blade tightly against the ribcage, draws the scapula forward and downward when reaching or doing dips, and lifts ribs 3–5 upward as an accessory breathing muscle during strenuous exercise.",
    pathwaySummary: (side) =>
      `Lies completely hidden beneath the ${side} pectoralis major, rising obliquely from ribs 3–5 straight up to the beak-like coracoid process of the ${side} scapula—bridging right over the axillary artery and brachial plexus cords.`,
    connectedTo: (side) => [
      `bone-rib-3-${side}`,
      `bone-rib-5-${side}`,
      `bone-scapula-${side}`,
      `musc-pec-major-${side}`,
      `art-subclavian-${side}`,
      `pns-brachial-plexus-${side}`,
    ],
    clinicalRelevance:
      "Slouched desk posture shortens the pectoralis minor over time, tilting the shoulder blade forward and narrowing the tunnel over the brachial plexus and axillary vessels (pectoralis minor syndrome).",
    clinicalImpact: (side) =>
      `Chronic tightness or spasm of the ${side} pectoralis minor rounds the shoulder forward and can pinch the underlying brachial plexus and axillary vessels, causing hand tingling when raising the ${side} arm.`,
    funFact:
      "Surgeons divide the axillary artery into three numbered zones specifically using the pectoralis minor as their reference bridge: part 1 sits before it, part 2 hides directly under it, and part 3 emerges just beyond it.",
    sources: [
      {
        title: "Anatomy, Thorax, Pectoralis Minor",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK545241/",
      },
      {
        title: "11.5 Muscles of the Pectoral Girdle and Upper Limbs",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/11-5-muscles-of-the-pectoral-girdle-and-upper-limbs",
      },
    ],
  },
  {
    idBase: "musc-trapezius",
    nameBase: "Trapezius",
    latinBase: "Musculus trapezius",
    latinLeft: "sinister",
    latinRight: "dexter",
    subsystem: "Superficial Back & Shoulder Girdle",
    region: "spine_trunk",
    layerDepth: 1,
    color: "#c84b31",
    radiusMm: 14.5,
    leftPoints: [
      [0.018, 1.562, -0.068],
      [0.056, 1.462, -0.056],
      [0.148, 1.430, -0.022],
      [0.118, 1.385, -0.088],
      [0.026, 1.320, -0.092],
      [0.018, 1.195, -0.084],
    ],
    signalOrFlowSpeed: "Three-zone kite-shaped muscle controlled by CN XI (accessory nerve)",
    whatItDoes:
      "Suspends and steers the entire shoulder girdle in three directions: upper fibers shrug the shoulders and extend the neck, middle fibers squeeze the shoulder blades together for upright posture, and lower fibers pull the blades smoothly downward while rotating them upward for overhead reach.",
    pathwaySummary: (side) =>
      `Spans from the occipital skull base and spinous processes of C7 through T12 outward across the upper ${side} back to grip the outer clavicle, acromion, and spine of the ${side} scapula.`,
    connectedTo: (side) => [
      "bone-occipital",
      "bone-spine-thoracic-upper",
      "bone-spine-thoracic-mid",
      `bone-clavicle-${side}`,
      `bone-scapula-${side}`,
      "skin-dorsal-thoracolumbar",
    ],
    clinicalRelevance:
      "Emotional stress and hunched screen work trigger classic knots along the upper trapezius border. Injury to the spinal accessory nerve (CN XI) in the side of the neck causes immediate shoulder droop and inability to shrug cleanly.",
    clinicalImpact: (side) =>
      `Paralysis of the ${side} trapezius drops the outer shoulder visibly lower, weakens arm elevation past 90 degrees, and causes aching neck-shoulder fatigue.`,
    funFact:
      "Put your left and right trapezius muscles together and they form a giant symmetrical diamond or kite covering almost the entire upper half of your back—named after the geometric trapezoid shape.",
    organShapeLeft: {
      kind: "muscle_sheet",
      center: [0.068, 1.385, -0.082],
      scale: [0.075, 0.145, 0.018],
    },
    sources: [
      {
        title: "Anatomy, Back, Trapezius",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK518994/",
      },
      {
        title: "11.5 Muscles of the Pectoral Girdle and Upper Limbs",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/11-5-muscles-of-the-pectoral-girdle-and-upper-limbs",
      },
    ],
  },
  {
    idBase: "musc-latissimus",
    nameBase: "Latissimus Dorsi",
    latinBase: "Musculus latissimus dorsi",
    latinLeft: "sinister",
    latinRight: "dexter",
    subsystem: "Superficial Back & Climbing Prime Mover",
    region: "spine_trunk",
    layerDepth: 1,
    color: "#c84b31",
    radiusMm: 15.5,
    leftPoints: [
      [0.032, 1.015, -0.082],
      [0.095, 1.045, -0.078],
      [0.132, 1.158, -0.078],
      [0.156, 1.268, -0.064],
      [0.186, 1.345, -0.028],
      [0.210, 1.368, 0.002],
    ],
    signalOrFlowSpeed: "Widest back sheet powering pull-ups, swimming & forceful coughing",
    whatItDoes:
      "Drives powerful downward and backward arm pulling—extending, adducting, and medially rotating the humerus during swimming strokes, rowing, chopping wood, and lifting the entire torso up to the hands during climbing or crutch walking.",
    pathwaySummary: (side) =>
      `Spreads from the lower six thoracic vertebrae, thoracolumbar fascia, and rear ${side} iliac crest upward and laterally around the chest flank, twisting neatly around the rear armpit fold to anchor onto the front groove of the ${side} humerus.`,
    connectedTo: (side) => [
      "bone-spine-thoracic-lower",
      "bone-spine-lumbar-l1-l5",
      `bone-ilium-${side}`,
      `bone-humerus-${side}`,
      `pns-brachial-plexus-${side}`,
      "skin-dorsal-thoracolumbar",
    ],
    clinicalRelevance:
      "Because it connects the arm directly to the pelvis and lower spine, latissimus dorsi keeps people who use forearm crutches mobile even after lower spinal cord injury. Surgeons also transfer its broad, richly perfused muscle flap in chest reconstruction.",
    clinicalImpact: (side) =>
      `Thoracodorsal nerve injury or tendon tear of the ${side} latissimus dorsi weakens overhead pull-downs, swimming strokes, and crutch push-off stability.`,
    funFact:
      "Its Latin name literally translates to 'broadest muscle of the back'—and it also snaps tight automatically every time you give a sharp cough to help compress the lower ribcage.",
    organShapeLeft: {
      kind: "muscle_sheet",
      center: [0.104, 1.185, -0.078],
      scale: [0.084, 0.155, 0.020],
    },
    sources: [
      {
        title: "Anatomy, Back, Latissimus Dorsi",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK448120/",
      },
      {
        title: "11.5 Muscles of the Pectoral Girdle and Upper Limbs",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/11-5-muscles-of-the-pectoral-girdle-and-upper-limbs",
      },
    ],
  },
  {
    idBase: "musc-rhomboids",
    nameBase: "Rhomboid Major & Minor",
    latinBase: "Musculi rhomboideus major et minor",
    latinLeft: "sinister",
    latinRight: "dexter",
    subsystem: "Deep Scapular Retractors",
    region: "spine_trunk",
    layerDepth: 2,
    color: "#a63a24",
    radiusMm: 10.0,
    leftPoints: [
      [0.016, 1.410, -0.078],
      [0.044, 1.388, -0.084],
      [0.070, 1.356, -0.088],
      [0.070, 1.305, -0.090],
      [0.018, 1.335, -0.084],
    ],
    signalOrFlowSpeed: "Deep interscapular postural bands powered by dorsal scapular nerve",
    whatItDoes:
      "Pulls the shoulder blade cleanly backward toward the spine (retraction), gently elevates it, and rotates the glenoid socket downward to brace the shoulders back during rowing, deadlifting, and upright sitting.",
    pathwaySummary: (side) =>
      `Runs obliquely downward and laterally deep beneath the ${side} trapezius from spinous processes C7–T5 straight to the entire medial (inner) edge of the ${side} scapula.`,
    connectedTo: (side) => [
      "bone-spine-cervical-c3-c7",
      "bone-spine-thoracic-upper",
      `bone-scapula-${side}`,
      `musc-trapezius-${side}`,
      `pns-brachial-plexus-${side}`,
    ],
    clinicalRelevance:
      "Long hours hunched over keyboards chronically overstretch and fatigue the rhomboids, creating a classic burning ache tucked right between the spine and inner shoulder blade.",
    clinicalImpact: (side) =>
      `Weakness of the ${side} rhomboids lets the shoulder blade drift forward and flare slightly outward during arm lowering, contributing to rounded-shoulder posture and upper-back strain.`,
    funFact:
      "Named for their clean parallelogram (rhombus) geometry, these twin bands act as the natural counterweights to the pectoralis minor in front—keeping your shoulder blades balanced flat against your ribs.",
    sources: [
      {
        title: "Anatomy, Back, Rhomboid Muscles",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK534856/",
      },
      {
        title: "11.5 Muscles of the Pectoral Girdle and Upper Limbs",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/11-5-muscles-of-the-pectoral-girdle-and-upper-limbs",
      },
    ],
  },
  {
    idBase: "musc-serratus-anterior",
    nameBase: "Serratus Anterior",
    latinBase: "Musculus serratus anterior",
    latinLeft: "sinister",
    latinRight: "dexter",
    subsystem: "Lateral Thoracic Wall & Scapular Protractor",
    region: "thorax",
    layerDepth: 1,
    color: "#c84b31",
    radiusMm: 11.0,
    leftPoints: [
      [0.146, 1.335, 0.036],
      [0.162, 1.298, 0.016],
      [0.162, 1.258, 0.008],
      [0.156, 1.288, -0.044],
      [0.102, 1.318, -0.082],
    ],
    signalOrFlowSpeed: "Saw-toothed boxer's muscle powered by long thoracic nerve (C5–C7)",
    whatItDoes:
      "Hugs the shoulder blade flush against the ribcage, punches the shoulder smoothly forward (protraction), and rotates the shoulder socket upward so you can raise your arm vertically past shoulder height.",
    pathwaySummary: (side) =>
      `Originates in saw-toothed finger slips along the outer curves of ${side} ribs 1–8 and wraps posteriorly underneath the ${side} shoulder blade to anchor along its entire deep medial border.`,
    connectedTo: (side) => [
      `bone-rib-4-${side}`,
      `bone-rib-6-${side}`,
      `bone-rib-8-${side}`,
      `bone-scapula-${side}`,
      `pns-brachial-plexus-${side}`,
    ],
    clinicalRelevance:
      "Because its nerve (long thoracic nerve) runs unprotected down the outer surface of the muscle, chest tubes, axillary surgery, or heavy backpack straps can bruise it—making the shoulder blade pop dramatically backward ('winged scapula') when pushing against a wall.",
    clinicalImpact: (side) =>
      `Paralysis of the ${side} serratus anterior causes unmistakable scapular winging and prevents lifting the ${side} arm smoothly above horizontal.`,
    funFact:
      "Nicknamed the 'boxer's muscle' because it delivers the final explosive forward reach of a jab, its Latin name 'serratus' comes from the Latin word for a hand saw—describing the jagged finger-like rib attachments.",
    sources: [
      {
        title: "Anatomy, Thorax, Serratus Anterior Muscles",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK531457/",
      },
      {
        title: "11.5 Muscles of the Pectoral Girdle and Upper Limbs",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/11-5-muscles-of-the-pectoral-girdle-and-upper-limbs",
      },
    ],
  },
  {
    idBase: "musc-erector-spinae",
    nameBase: "Erector Spinae Column",
    latinBase: "Musculus erector spinae",
    latinLeft: "sinister",
    latinRight: "dexter",
    subsystem: "Deep Paraspinal Extensors",
    region: "spine_trunk",
    layerDepth: 2,
    color: "#a63a24",
    radiusMm: 13.0,
    leftPoints: [
      [0.032, 0.945, -0.082],
      [0.036, 1.045, -0.076],
      [0.040, 1.155, -0.084],
      [0.042, 1.275, -0.090],
      [0.038, 1.385, -0.080],
      [0.028, 1.485, -0.062],
    ],
    signalOrFlowSpeed: "Endurance postural columns (iliocostalis, longissimus, spinalis)",
    whatItDoes:
      "Keeps the entire human spine upright against gravity all day long, controls smooth forward bending like lowering a weight on a winch, and straightens the back powerfully when standing up from a crouch.",
    pathwaySummary: (side) =>
      `Rises as three bundled vertical columns (iliocostalis, longissimus, spinalis) beside the ${side} side of the vertebral column from the sacrum and iliac crest all the way up along the ribs and vertebrae to the neck and skull base.`,
    connectedTo: (side) => [
      "bone-sacrum",
      `bone-ilium-${side}`,
      "bone-spine-lumbar-l1-l5",
      "bone-spine-thoracic-mid",
      "bone-spine-cervical-c3-c7",
      "skin-dorsal-thoracolumbar",
    ],
    clinicalRelevance:
      "Acute paraspinal muscle strains from lifting with a rounded back trigger protective spasms that lock the lower back stiff—the most frequent source of temporary mechanical back pain.",
    clinicalImpact: (side) =>
      `Severe strain or denervation of the ${side} erector spinae causes asymmetric spine leaning, painful forward bending, and fatigue during prolonged standing or walking.`,
    funFact:
      "Your erector spinae columns are packed with slow-twitch, fatigue-resistant red muscle fibers so they can quietly keep your torso balanced for 16+ hours a day without burning out.",
    sources: [
      {
        title: "Anatomy, Back, Muscles (Erector Spinae)",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK537074/",
      },
      {
        title: "11.3 Axial Muscles of the Head, Neck, and Back",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/11-3-axial-muscles-of-the-head-neck-and-back",
      },
    ],
  },

  /* =========================================================================
   * C. ABDOMEN & CORE (4 paired + 2 midline = 6)
   * ========================================================================= */
  {
    idBase: "musc-external-oblique",
    nameBase: "External Abdominal Oblique",
    latinBase: "Musculus obliquus externus abdominis",
    latinLeft: "sinister",
    latinRight: "dexter",
    subsystem: "Lateral Abdominal Wall (Superficial)",
    region: "abdomen_pelvis",
    layerDepth: 1,
    color: "#c84b31",
    radiusMm: 12.0,
    leftPoints: [
      [0.146, 1.212, 0.036],
      [0.148, 1.138, 0.056],
      [0.138, 1.058, 0.068],
      [0.118, 0.985, 0.068],
      [0.068, 0.942, 0.088],
    ],
    signalOrFlowSpeed: "'Hands-in-pockets' diagonal abdominal wall & torso rotator",
    whatItDoes:
      "Twists the torso toward the opposite shoulder, side-bends the waist, compresses abdominal organs during forceful exhalation or coughing, and helps stabilize the pelvis and spine during running and throwing.",
    pathwaySummary: (side) =>
      `Slopes downward and forward like sliding hands into front pants pockets from the outer surfaces of lower ${side} ribs 5–12 into the ${side} iliac crest, inguinal ligament, and central fibrous abdominal sheath.`,
    connectedTo: (side) => [
      `bone-rib-8-${side}`,
      `bone-rib-10-${side}`,
      `bone-ilium-${side}`,
      "musc-rectus-abdominis",
      `musc-internal-oblique-${side}`,
      "skin-abdominal-wall",
    ],
    clinicalRelevance:
      "Its rolled lower fibrous border forms the sturdy inguinal ligament spanning the groin—creating the floor of the inguinal canal, the classic site where abdominal wall hernias can protrude.",
    clinicalImpact: (side) =>
      `A tear or strain of the ${side} external oblique ('side strain' common in baseball pitchers and tennis players) produces sharp flank pain on trunk twisting, coughing, or overhead swinging.`,
    funFact:
      "To remember fiber direction instantly, slide your hands into your front pants pockets—your fingers point straight down and inward along the exact slant of your external oblique fibers!",
    sources: [
      {
        title: "11.4 Axial Muscles of the Abdominal Wall and Thorax",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/11-4-axial-muscles-of-the-abdominal-wall-and-thorax",
      },
      {
        title: "Anatomy, Abdomen and Pelvis: External Oblique",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK551649/",
      },
    ],
  },
  {
    idBase: "musc-internal-oblique",
    nameBase: "Internal Abdominal Oblique",
    latinBase: "Musculus obliquus internus abdominis",
    latinLeft: "sinister",
    latinRight: "dexter",
    subsystem: "Lateral Abdominal Wall (Deep Intermediate)",
    region: "abdomen_pelvis",
    layerDepth: 2,
    color: "#a63a24",
    radiusMm: 10.5,
    leftPoints: [
      [0.128, 0.978, 0.044],
      [0.136, 1.038, 0.056],
      [0.134, 1.105, 0.062],
      [0.114, 1.168, 0.068],
      [0.066, 1.196, 0.088],
    ],
    signalOrFlowSpeed: "Perpendicular plywood-grain abdominal wall & same-side rotator",
    whatItDoes:
      "Runs at right angles beneath the external oblique like cross-laminated plywood to multiply abdominal wall strength, rotating the trunk toward the SAME side while compressing the core to protect the lumbar spine.",
    pathwaySummary: (side) =>
      `Fans upward and inward from the ${side} iliac crest, thoracolumbar fascia, and outer inguinal ligament toward the lower ${side} ribs (10–12) and midline rectus sheath.`,
    connectedTo: (side) => [
      `bone-ilium-${side}`,
      `bone-rib-10-${side}`,
      `musc-external-oblique-${side}`,
      "musc-transversus-abdominis",
      "musc-rectus-abdominis",
    ],
    clinicalRelevance:
      "Cross-laminated abdominal layers (external oblique, internal oblique, transversus) distribute internal belly pressure cleanly so coughing or lifting doesn't tear the soft abdominal wall open.",
    clinicalImpact: (side) =>
      `Deep strain of the ${side} internal oblique causes persistent deep flank pain during trunk rotation, sit-ups, and sneezing, and weakness near its lower border lowers inguinal canal support.`,
    funFact:
      "Your body invented engineered plywood millions of years before carpenters—stacking three flat abdominal muscle sheets with fibers angled diagonally down, diagonally up, and straight horizontal for maximum tear resistance.",
    sources: [
      {
        title: "11.4 Axial Muscles of the Abdominal Wall and Thorax",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/11-4-axial-muscles-of-the-abdominal-wall-and-thorax",
      },
      {
        title: "Anatomy, Abdomen and Pelvis: Abdominal Wall",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK551649/",
      },
    ],
  },

  /* =========================================================================
   * D. SHOULDER & UPPER LIMB (14)
   * ========================================================================= */
  {
    idBase: "musc-deltoid",
    nameBase: "Deltoid",
    latinBase: "Musculus deltoideus",
    latinLeft: "sinister",
    latinRight: "dexter",
    subsystem: "Shoulder Prime Mover (Superficial)",
    region: "upper_limb",
    layerDepth: 1,
    color: "#d1563b",
    radiusMm: 14.5,
    leftPoints: [
      [0.168, 1.430, 0.036],
      [0.205, 1.434, 0.004],
      [0.186, 1.418, -0.044],
      [0.228, 1.376, -0.002],
      [0.240, 1.312, -0.004],
    ],
    signalOrFlowSpeed: "Three-head shoulder cap powered by axillary nerve (C5–C6)",
    whatItDoes:
      "Shapes the rounded contour of the shoulder and acts as the primary arm lifter: front fibers swing the arm forward, thick multipennate middle fibers lift the arm out to the side (abduction past 15°), and rear fibers pull the arm backward.",
    pathwaySummary: (side) =>
      `Cradles the ${side} shoulder joint like an inverted Greek letter delta—originating from the outer clavicle, acromion roof, and scapular spine and tapering down onto the outer midshaft deltoid tuberosity of the ${side} humerus.`,
    connectedTo: (side) => [
      `bone-clavicle-${side}`,
      `bone-scapula-${side}`,
      `bone-humerus-${side}`,
      `musc-rotator-cuff-${side}`,
      `pns-brachial-plexus-${side}`,
      `skin-upper-limb-${side}`,
    ],
    clinicalRelevance:
      "The thick, easily accessible middle deltoid is the classic site for adult intramuscular vaccinations (kept safely a few finger-breadths below the acromion to stay well above the axillary nerve). Shoulder dislocation can stretch the axillary nerve, flattening the deltoid curve.",
    clinicalImpact: (side) =>
      `Axillary nerve injury paralyzing the ${side} deltoid makes lifting the arm out sideways past 15 degrees impossible and creates a numb 'regimental badge' patch on the outer ${side} shoulder.`,
    funFact:
      "The deltoid's middle fibers are arranged like feathers on a quill (multipennate), packing huge numbers of short muscle fibers into a compact cap so you can easily hoist a full backpack straight out to your side.",
    sources: [
      {
        title: "Anatomy, Shoulder and Upper Limb, Deltoid Muscle",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK537056/",
      },
      {
        title: "11.5 Muscles of the Pectoral Girdle and Upper Limbs",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/11-5-muscles-of-the-pectoral-girdle-and-upper-limbs",
      },
    ],
  },
  {
    idBase: "musc-rotator-cuff",
    nameBase: "Rotator Cuff (Supraspinatus & Infraspinatus)",
    latinBase: "Musculi supraspinatus et infraspinatus",
    latinLeft: "sinister",
    latinRight: "dexter",
    subsystem: "Deep Shoulder Joint Stabilizers",
    region: "upper_limb",
    layerDepth: 2,
    color: "#a63a24",
    radiusMm: 11.0,
    leftPoints: [
      [0.098, 1.404, -0.080],
      [0.146, 1.414, -0.062],
      [0.194, 1.422, -0.014],
      [0.160, 1.368, -0.064],
      [0.104, 1.348, -0.084],
    ],
    signalOrFlowSpeed: "Dynamic suction-cup shoulder cuff (SITS group: supraspinatus, infraspinatus, teres minor, subscapularis)",
    whatItDoes:
      "Hugs the ball of the humerus snugly centered inside the shallow scapular socket during every movement—with supraspinatus kicking off the first 15 degrees of sideways arm lifting and infraspinatus + teres minor rotating the arm cleanly outward.",
    pathwaySummary: (side) =>
      `Emerges from the bony shelves above and below the spine of the ${side} scapula, glides smoothly underneath the acromion roof, and fuses directly into the fibrous capsule around the top and back of the ${side} humeral head.`,
    connectedTo: (side) => [
      `bone-scapula-${side}`,
      `bone-humerus-${side}`,
      `musc-deltoid-${side}`,
      `pns-brachial-plexus-${side}`,
    ],
    clinicalRelevance:
      "Because the supraspinatus tendon squeezes through a tight bony gap beneath the acromion every time you reach overhead, it is the single most commonly irritated and torn tendon in the shoulder (rotator cuff tendinopathy and impingement).",
    clinicalImpact: (side) =>
      `A full-thickness tear of the ${side} supraspinatus or infraspinatus tendon causes painful night aching, catching when reaching overhead, and weakness initiating arm lift or external rotation.`,
    funFact:
      "Medical students remember all four rotator cuff muscles with the acronym SITS (Supraspinatus, Infraspinatus, Teres minor, Subscapularis)—the exact four tendons that 'sit' around your shoulder joint to keep it from popping out.",
    sources: [
      {
        title: "Anatomy, Shoulder and Upper Limb, Rotator Cuff",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK441844/",
      },
      {
        title: "Rotator Cuff Injuries",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/rotatorcuffinjuries.html",
      },
    ],
  },
  {
    idBase: "musc-biceps-brachii",
    nameBase: "Biceps Brachii",
    latinBase: "Musculus biceps brachii",
    latinLeft: "sinister",
    latinRight: "dexter",
    subsystem: "Anterior Upper Arm (Superficial)",
    region: "upper_limb",
    layerDepth: 1,
    color: "#d1563b",
    radiusMm: 13.5,
    leftPoints: [
      [0.206, 1.404, 0.016],
      [0.224, 1.332, 0.022],
      [0.242, 1.252, 0.024],
      [0.258, 1.174, 0.022],
      [0.274, 1.102, 0.016],
    ],
    signalOrFlowSpeed: "Two-head elbow flexor & premier forearm supinator (musculocutaneous nerve)",
    whatItDoes:
      "Acts as the body's most powerful forearm supinator (turning a doorknob or twisting a screwdriver palm-up when the elbow is bent), bends the elbow forcefully alongside the brachialis, and stabilizes the front of the shoulder joint.",
    pathwaySummary: (side) =>
      `Starts with two upper tendons on the ${side} scapula (long head threading right over the humeral head; short head off the coracoid), merges into a fusiform belly down the front of the ${side} arm, and inserts onto the radial tuberosity of the ${side} radius.`,
    connectedTo: (side) => [
      `bone-scapula-${side}`,
      `bone-humerus-${side}`,
      `bone-radius-${side}`,
      `art-brachial-${side}`,
      `pns-brachial-plexus-${side}`,
      `skin-upper-limb-${side}`,
    ],
    clinicalRelevance:
      "Tapping the biceps tendon in the front elbow crease checks the C5–C6 spinal reflex arc. A sudden snap of the upper long head tendon drops the muscle belly slightly downward toward the elbow ('Popeye bulge'), though forearm twisting stays largely functional.",
    clinicalImpact: (side) =>
      `A distal ${side} biceps tendon rupture at the elbow causes sharp loss of forearm palm-up twisting power (supination) and weakened heavy elbow curling.`,
    funFact:
      "Most people think curling weights is the biceps' #1 specialty—but its true anatomical superpower is actually supination: turning your palm face-up against heavy resistance, which explains why its tendon wraps onto the rotating radius bone!",
    sources: [
      {
        title: "Anatomy, Shoulder and Upper Limb, Biceps Muscle",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK519538/",
      },
      {
        title: "11.5 Muscles of the Pectoral Girdle and Upper Limbs",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/11-5-muscles-of-the-pectoral-girdle-and-upper-limbs",
      },
    ],
  },
  {
    idBase: "musc-triceps-brachii",
    nameBase: "Triceps Brachii",
    latinBase: "Musculus triceps brachii",
    latinLeft: "sinister",
    latinRight: "dexter",
    subsystem: "Posterior Upper Arm (Superficial)",
    region: "upper_limb",
    layerDepth: 1,
    color: "#c84b31",
    radiusMm: 14.5,
    leftPoints: [
      [0.194, 1.388, -0.026],
      [0.214, 1.322, -0.032],
      [0.232, 1.248, -0.034],
      [0.248, 1.178, -0.028],
      [0.258, 1.116, -0.018],
    ],
    signalOrFlowSpeed: "Three-head sole elbow extensor powered by radial nerve (C6–C8)",
    whatItDoes:
      "Makes up roughly two-thirds of upper-arm muscle mass and serves as the prime straightener of the elbow during push-ups, throwing, and pushing off armrests, while its long head also assists pulling the arm backward at the shoulder.",
    pathwaySummary: (side) =>
      `Unites three distinct heads (long head from the ${side} scapula; lateral and medial heads from the back of the ${side} humerus) into a thick broad distal tendon anchoring squarely onto the bony olecranon point of the ${side} ulna.`,
    connectedTo: (side) => [
      `bone-scapula-${side}`,
      `bone-humerus-${side}`,
      `bone-ulna-${side}`,
      `pns-radial-${side}`,
    ],
    clinicalRelevance:
      "Tapping the triceps tendon just above the back point of the elbow tests the C7 spinal nerve root reflex—a quick check for pinched lower-neck discs.",
    clinicalImpact: (side) =>
      `High radial nerve injury in the armpit or distal triceps tendon rupture disables active straightening of the ${side} elbow against gravity, making pushing doors or rising from a chair with that arm impossible.`,
    funFact:
      "Because the triceps supplies roughly 60–65% of your upper-arm volume, it is actually substantially larger than the much more famous biceps sitting on the front of the arm.",
    sources: [
      {
        title: "Anatomy, Shoulder and Upper Limb, Triceps Muscle",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK536996/",
      },
      {
        title: "11.5 Muscles of the Pectoral Girdle and Upper Limbs",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/11-5-muscles-of-the-pectoral-girdle-and-upper-limbs",
      },
    ],
  },
  {
    idBase: "musc-brachioradialis",
    nameBase: "Brachioradialis",
    latinBase: "Musculus brachioradialis",
    latinLeft: "sinister",
    latinRight: "dexter",
    subsystem: "Lateral Forearm Flexor (Superficial)",
    region: "upper_limb",
    layerDepth: 1,
    color: "#c84b31",
    radiusMm: 9.0,
    leftPoints: [
      [0.272, 1.158, 0.002],
      [0.288, 1.106, 0.012],
      [0.304, 1.036, 0.018],
      [0.322, 0.952, 0.022],
      [0.338, 0.866, 0.024],
    ],
    signalOrFlowSpeed: "Neutral-grip ('hammer curl') elbow flexor powered by radial nerve (C5–C6)",
    whatItDoes:
      "Bends the elbow strongly whenever the thumb points upward in a neutral handshake position (like swinging a hammer or lifting a heavy mug) and pulls the forearm smoothly back to neutral from either palm-up or palm-down.",
    pathwaySummary: (side) =>
      `Starts above the outer elbow ridge of the ${side} humerus, bulges cleanly down the outer-front contour of the upper forearm, and narrows into a long tendon anchoring onto the lower wrist edge of the ${side} radius.`,
    connectedTo: (side) => [
      `bone-humerus-${side}`,
      `bone-radius-${side}`,
      `pns-radial-${side}`,
    ],
    clinicalRelevance:
      "Clinicians gently tap the lower brachioradialis tendon near the thumb side of the wrist to test the C5–C6 brachioradialis reflex during neurological exams.",
    clinicalImpact: (side) =>
      `Injury to the ${side} radial nerve above the elbow weakens neutral-grip elbow flexion and abolishes the brachioradialis reflex alongside wrist drop.`,
    funFact:
      "Brachioradialis breaks the usual arm anatomy rule: it sits in the posterior-radial nerve family (which normally only straightens joints), yet it crosses the FRONT of the elbow so it acts purely as an elbow bender!",
    sources: [
      {
        title: "Anatomy, Shoulder and Upper Limb, Forearm Brachioradialis",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK526110/",
      },
      {
        title: "11.5 Muscles of the Pectoral Girdle and Upper Limbs",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/11-5-muscles-of-the-pectoral-girdle-and-upper-limbs",
      },
    ],
  },
  {
    idBase: "musc-forearm-flexors",
    nameBase: "Anterior Forearm Flexor Compartment",
    latinBase: "Musculi flexores antebrachii",
    latinLeft: "sinister",
    latinRight: "dexter",
    subsystem: "Forearm Flexor-Pronator Group (Superficial & Deep)",
    region: "upper_limb",
    layerDepth: 1,
    color: "#c84b31",
    radiusMm: 11.5,
    leftPoints: [
      [0.258, 1.110, 0.008],
      [0.278, 1.044, 0.016],
      [0.298, 0.974, 0.022],
      [0.316, 0.908, 0.024],
      [0.332, 0.848, 0.026],
    ],
    signalOrFlowSpeed: "Wrist & finger grip flexors powered by median & ulnar nerves",
    whatItDoes:
      "Drives crushing hand grip, finger curling, wrist bending, and palm-down forearm turning (pronation)—sending nine long slender flexor tendons right through the narrow carpal tunnel to pull every finger joint closed.",
    pathwaySummary: (side) =>
      `Anchors largely onto the inner (medial) epicondyle of the ${side} humerus plus the front of the radius and ulna, runs down the fleshy palmar side of the ${side} forearm, and tapers into wrist and finger tendons entering the ${side} palm.`,
    connectedTo: (side) => [
      `bone-humerus-${side}`,
      `bone-ulna-${side}`,
      `bone-hand-${side}`,
      `pns-median-${side}`,
      `pns-ulnar-${side}`,
      `art-radial-ulnar-${side}`,
      `skin-upper-limb-${side}`,
    ],
    clinicalRelevance:
      "Repetitive wrist-curling overuse inflames their shared inner-elbow origin ('golfer's elbow' / medial epicondylitis). Swelling of these nine tendons inside the wrist's carpal tunnel compresses the median nerve.",
    clinicalImpact: (side) =>
      `High median or ulnar nerve damage or compartment ischemia in the ${side} anterior forearm severely weakens grip strength, finger flexion, and wrist stability.`,
    funFact:
      "Make a tight fist and wiggle your fingers while watching the middle of your forearm—you can watch the entire flexor muscle compartment rippling inches above your wrist like hydraulic cables driving a robotic hand.",
    sources: [
      {
        title: "Anatomy, Shoulder and Upper Limb, Forearm Muscles",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK536975/",
      },
      {
        title: "11.5 Muscles of the Pectoral Girdle and Upper Limbs",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/11-5-muscles-of-the-pectoral-girdle-and-upper-limbs",
      },
    ],
  },
  {
    idBase: "musc-forearm-extensors",
    nameBase: "Posterior Forearm Extensor Compartment",
    latinBase: "Musculi extensores antebrachii",
    latinLeft: "sinister",
    latinRight: "dexter",
    subsystem: "Forearm Extensor-Supinator Group (Superficial & Deep)",
    region: "upper_limb",
    layerDepth: 1,
    color: "#b8432b",
    radiusMm: 10.5,
    leftPoints: [
      [0.278, 1.108, -0.014],
      [0.296, 1.042, -0.010],
      [0.312, 0.974, -0.004],
      [0.326, 0.908, 0.004],
      [0.336, 0.848, 0.012],
    ],
    signalOrFlowSpeed: "Wrist & finger opening extensors powered entirely by radial nerve",
    whatItDoes:
      "Lifts the wrist upright to lock a strong grip platform, spreads and straightens all five digits open, and helps rotate the palm face-up—counterbalancing the stronger flexors on the opposite side of the forearm.",
    pathwaySummary: (side) =>
      `Originates primarily from the outer (lateral) epicondyle of the ${side} humerus and rear shafts of the radius and ulna, travels down the hairy dorsal forearm beneath the extensor retinaculum at the wrist, and fans across the back of the ${side} hand into the fingers.`,
    connectedTo: (side) => [
      `bone-humerus-${side}`,
      `bone-radius-${side}`,
      `bone-hand-${side}`,
      `pns-radial-${side}`,
    ],
    clinicalRelevance:
      "Micro-tears at the shared outer-elbow extensor origin cause 'tennis elbow' (lateral epicondylitis)—aching whenever pouring a heavy kettle or shaking hands. Radial nerve compression causes classic wrist drop.",
    clinicalImpact: (side) =>
      `Loss of ${side} radial nerve drive paralyzes the entire posterior extensor compartment, dropping the wrist limp and slashing hand grip strength by more than half.`,
    funFact:
      "Try making a powerful fist with your wrist bent all the way forward—you practically can't! Your forearm extensors automatically fire hard behind the scenes to hold your wrist slightly cocked back whenever you squeeze hard.",
    sources: [
      {
        title: "Anatomy, Shoulder and Upper Limb, Forearm Muscles",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK536975/",
      },
      {
        title: "11.5 Muscles of the Pectoral Girdle and Upper Limbs",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/11-5-muscles-of-the-pectoral-girdle-and-upper-limbs",
      },
    ],
  },

  /* =========================================================================
   * E. HIP, THIGH & LOWER LIMB (24)
   * ========================================================================= */
  {
    idBase: "musc-gluteus-maximus",
    nameBase: "Gluteus Maximus",
    latinBase: "Musculus gluteus maximus",
    latinLeft: "sinister",
    latinRight: "dexter",
    subsystem: "Gluteal Hip Extensor (Superficial)",
    region: "lower_limb",
    layerDepth: 1,
    color: "#d1563b",
    radiusMm: 18.0,
    leftPoints: [
      [0.036, 0.968, -0.088],
      [0.082, 0.955, -0.098],
      [0.118, 0.916, -0.088],
      [0.138, 0.868, -0.056],
      [0.136, 0.822, -0.022],
    ],
    signalOrFlowSpeed: "Largest & heaviest muscle in the human body (inferior gluteal nerve)",
    whatItDoes:
      "Drives explosive hip extension and outward thigh rotation whenever climbing stairs, standing up from a squat, sprinting uphill, or jumping—and keeps the upright human torso from pitching forward during running.",
    pathwaySummary: (side) =>
      `Spans obliquely downward and outward from the rear ${side} ilium, sacrum, and coccyx across the buttock to insert onto both the back of the upper ${side} femur and the long lateral iliotibial tract.`,
    connectedTo: (side) => [
      `bone-ilium-${side}`,
      "bone-sacrum",
      "bone-coccyx",
      `bone-femur-${side}`,
      `pns-sciatic-${side}`,
      "skin-pelvic-gluteal",
    ],
    clinicalRelevance:
      "Sitting for hours lets gluteus maximus stay idle, shifting heavy work onto the lower back and hamstrings. Inferior gluteal nerve injury makes climbing stairs or rising from a low chair noticeably difficult.",
    clinicalImpact: (side) =>
      `Weakness or paralysis of the ${side} gluteus maximus causes the trunk to lurch backward over the ${side} hip during walking to keep the hip from buckling forward, and markedly reduces stair-climbing power.`,
    funFact:
      "Unlike other primates whose glutes are comparatively modest, humans evolved a massive gluteus maximus specifically as an endurance running stabilizer that keeps our upright torso steady with every stride.",
    sources: [
      {
        title: "Anatomy, Bony Pelvis and Lower Limb: Gluteus Maximus Muscle",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK538193/",
      },
      {
        title: "11.6 Appendicular Muscles of the Pelvic Girdle and Lower Limbs",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/11-6-appendicular-muscles-of-the-pelvic-girdle-and-lower-limbs",
      },
    ],
  },
  {
    idBase: "musc-gluteus-medius",
    nameBase: "Gluteus Medius",
    latinBase: "Musculus gluteus medius",
    latinLeft: "sinister",
    latinRight: "dexter",
    subsystem: "Gluteal Pelvic Stabilizer (Deep Lateral)",
    region: "lower_limb",
    layerDepth: 2,
    color: "#a63a24",
    radiusMm: 13.5,
    leftPoints: [
      [0.106, 0.996, -0.044],
      [0.132, 0.980, -0.012],
      [0.144, 0.942, -0.014],
      [0.138, 0.894, -0.010],
    ],
    signalOrFlowSpeed: "Single-leg pelvic leveler powered by superior gluteal nerve (L4–S1)",
    whatItDoes:
      "Acts as the tireless sideways hip stabilizer on every single walking step: whenever one foot lifts off the ground, the opposite gluteus medius contracts firmly to keep the pelvis level instead of collapsing sideways.",
    pathwaySummary: (side) =>
      `Fans across the outer upper wing of the ${side} ilium partially tucked beneath gluteus maximus and converges tightly downward onto the outer greater trochanter of the ${side} femur.`,
    connectedTo: (side) => [
      `bone-ilium-${side}`,
      `bone-femur-${side}`,
      `musc-gluteus-maximus-${side}`,
    ],
    clinicalRelevance:
      "The upper-outer buttock directly over gluteus medius is the safe zone for gluteal intramuscular injections—safely up and away from the sciatic nerve below. Weakness here produces the unmistakable hip-drop limp called Trendelenburg gait.",
    clinicalImpact: (side) =>
      `Superior gluteal nerve injury or tendon tear of the ${side} gluteus medius causes the opposite hip to sag downward every time weight lands on the ${side} leg (positive Trendelenburg sign).`,
    funFact:
      "Even though gluteus maximus gets all the fame, gluteus medius actually works far harder during normal flat-ground walking—firing sharply on every single stride you take!",
    sources: [
      {
        title: "Anatomy, Bony Pelvis and Lower Limb: Gluteus Medius",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK557509/",
      },
      {
        title: "11.6 Appendicular Muscles of the Pelvic Girdle and Lower Limbs",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/11-6-appendicular-muscles-of-the-pelvic-girdle-and-lower-limbs",
      },
    ],
  },
  {
    idBase: "musc-iliopsoas",
    nameBase: "Iliopsoas (Psoas Major & Iliacus)",
    latinBase: "Musculus iliopsoas",
    latinLeft: "sinister",
    latinRight: "dexter",
    subsystem: "Deep Hip Flexor",
    region: "abdomen_pelvis",
    layerDepth: 2,
    color: "#a63a24",
    radiusMm: 12.5,
    leftPoints: [
      [0.036, 1.115, -0.042],
      [0.056, 1.035, -0.032],
      [0.082, 0.962, -0.012],
      [0.092, 0.902, 0.012],
      [0.098, 0.848, 0.002],
    ],
    signalOrFlowSpeed: "Deepest prime hip flexor bridging lumbar spine straight to thighbone",
    whatItDoes:
      "Serves as the body's most powerful hip flexor—lifting the knee upward when climbing stairs, marching, or kicking, and pulling the upright torso forward into a sit-up when the feet are anchored.",
    pathwaySummary: (side) =>
      `Unites two deep muscles: psoas major descending from the sides of lumbar vertebrae T12–L5 and iliacus lining the inner bowl of the ${side} ilium, merging beneath the inguinal ligament to anchor onto the lesser trochanter of the ${side} femur.`,
    connectedTo: (side) => [
      "bone-spine-lumbar-l1-l5",
      `bone-ilium-${side}`,
      `bone-femur-${side}`,
      `pns-femoral-${side}`,
      `art-iliac-${side}`,
    ],
    clinicalRelevance:
      "Because psoas major lies directly behind the appendix on the right and kidneys on both sides, retroperitoneal inflammation irritates the muscle—causing sharp pain when extending the hip backward (positive psoas sign).",
    clinicalImpact: (side) =>
      `Tight shortening or deep strain of the ${side} iliopsoas pulls the lumbar spine into an exaggerated arch and triggers deep front-groin snapping or pain whenever lifting the knee.`,
    funFact:
      "Iliopsoas is the only muscle in the entire human body that physically bridges the spine directly to the legs—passing right through the pelvic bowl alongside the femoral nerve.",
    sources: [
      {
        title: "Anatomy, Abdomen and Pelvis: Psoas Major",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK535418/",
      },
      {
        title: "11.6 Appendicular Muscles of the Pelvic Girdle and Lower Limbs",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/11-6-appendicular-muscles-of-the-pelvic-girdle-and-lower-limbs",
      },
    ],
  },
  {
    idBase: "musc-rectus-femoris",
    nameBase: "Rectus Femoris (Central Quadriceps)",
    latinBase: "Musculus rectus femoris",
    latinLeft: "sinister",
    latinRight: "dexter",
    subsystem: "Anterior Thigh — Quadriceps (Superficial)",
    region: "lower_limb",
    layerDepth: 1,
    color: "#d1563b",
    radiusMm: 14.5,
    leftPoints: [
      [0.108, 0.916, 0.036],
      [0.106, 0.822, 0.048],
      [0.104, 0.710, 0.052],
      [0.102, 0.600, 0.048],
      [0.098, 0.506, 0.038],
    ],
    signalOrFlowSpeed: "Two-joint kicking & sprinting prime mover (femoral nerve L2–L4)",
    whatItDoes:
      "Acts as the only one of the four quadriceps muscles crossing BOTH the hip and the knee—swinging the thigh forward and snapping the lower leg straight simultaneously during kicking, sprinting, and climbing stairs.",
    pathwaySummary: (side) =>
      `Descends straight down the front midline of the ${side} thigh from the front hip rim (AIIS) into the central quadriceps tendon enclosing the ${side} patella and continuing onto the tibial tuberosity.`,
    connectedTo: (side) => [
      `bone-ilium-${side}`,
      `bone-femur-${side}`,
      `bone-patella-${side}`,
      `pns-femoral-${side}`,
      `art-femoral-${side}`,
      `skin-lower-limb-${side}`,
    ],
    clinicalRelevance:
      "Because it spans two joints at high speed, rectus femoris is by far the most frequently strained quadriceps muscle in soccer players and sprinters.",
    clinicalImpact: (side) =>
      `A tear of the ${side} rectus femoris or femoral nerve palsy causes immediate weakness kicking forward or straightening the knee, making downhill walking and stairs hazardous.`,
    funFact:
      "Its herringbone bipennate fiber pattern looks like the two sides of a feather—packing tremendous cross-sectional strength right down the front of your thigh.",
    sources: [
      {
        title: "Anatomy, Bony Pelvis and Lower Limb: Thigh Quadriceps Muscle",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK513334/",
      },
      {
        title: "11.6 Appendicular Muscles of the Pelvic Girdle and Lower Limbs",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/11-6-appendicular-muscles-of-the-pelvic-girdle-and-lower-limbs",
      },
    ],
  },
  {
    idBase: "musc-vastus-lateralis",
    nameBase: "Vastus Lateralis (Outer Quadriceps)",
    latinBase: "Musculus vastus lateralis",
    latinLeft: "sinister",
    latinRight: "dexter",
    subsystem: "Anterior Thigh — Quadriceps (Superficial)",
    region: "lower_limb",
    layerDepth: 1,
    color: "#c84b31",
    radiusMm: 16.0,
    leftPoints: [
      [0.142, 0.865, 0.008],
      [0.146, 0.768, 0.020],
      [0.140, 0.662, 0.026],
      [0.128, 0.562, 0.032],
      [0.106, 0.502, 0.036],
    ],
    signalOrFlowSpeed: "Largest of the four quadriceps heads (femoral nerve L2–L4)",
    whatItDoes:
      "Supplies the heaviest pure knee-extension force of the entire quadriceps group, absorbing landing shock smoothly on every jump or stair step and bracing the outer sweep of the thigh.",
    pathwaySummary: (side) =>
      `Wraps broadly down the outer side of the ${side} femur from the greater trochanter and linea aspera to converge into the outer rim of the ${side} quadriceps tendon and patella.`,
    connectedTo: (side) => [
      `bone-femur-${side}`,
      `bone-patella-${side}`,
      `pns-femoral-${side}`,
      `skin-lower-limb-${side}`,
    ],
    clinicalRelevance:
      "Because it forms a thick, uniform muscle cushion cleanly separated from major arteries and the sciatic nerve, the middle outer vastus lateralis is the safest universal site for emergency epinephrine auto-injectors and infant vaccines.",
    clinicalImpact: (side) =>
      `Over-dominance or tightness of the ${side} vastus lateralis relative to the inner quadriceps can pull the kneecap slightly outward, aggravating anterior knee pain during squats and stairs.`,
    funFact:
      "Emergency allergy injectors (EpiPens) are designed specifically to press straight into your vastus lateralis—the thick outer thigh muscle where epinephrine absorbs into your bloodstream within minutes safely away from major nerves.",
    sources: [
      {
        title: "Anatomy, Bony Pelvis and Lower Limb: Thigh Quadriceps Muscle",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK513334/",
      },
      {
        title: "11.6 Appendicular Muscles of the Pelvic Girdle and Lower Limbs",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/11-6-appendicular-muscles-of-the-pelvic-girdle-and-lower-limbs",
      },
    ],
  },
  {
    idBase: "musc-vastus-medialis",
    nameBase: "Vastus Medialis (Inner Quadriceps / VMO)",
    latinBase: "Musculus vastus medialis",
    latinLeft: "sinister",
    latinRight: "dexter",
    subsystem: "Anterior Thigh — Quadriceps (Superficial)",
    region: "lower_limb",
    layerDepth: 1,
    color: "#c84b31",
    radiusMm: 13.5,
    leftPoints: [
      [0.082, 0.805, 0.022],
      [0.076, 0.710, 0.032],
      [0.074, 0.618, 0.038],
      [0.078, 0.542, 0.038],
      [0.090, 0.496, 0.038],
    ],
    signalOrFlowSpeed: "Teardrop inner knee stabilizer locking the final 15° of extension",
    whatItDoes:
      "Completes the final crisp locking degrees of knee straightening and exerts an inward pull on the kneecap through its angled lower teardrop fibers (VMO) so the patella tracks smoothly inside its femoral groove without drifting outward.",
    pathwaySummary: (side) =>
      `Descends along the inner border of the ${side} femur shaft and flares into a distinct teardrop bulge right above the inner edge of the ${side} kneecap.`,
    connectedTo: (side) => [
      `bone-femur-${side}`,
      `bone-patella-${side}`,
      `pns-femoral-${side}`,
      `art-femoral-${side}`,
    ],
    clinicalRelevance:
      "After knee swelling or ACL surgery, vastus medialis is notoriously the first thigh muscle to shrink via pain-triggered reflex inhibition—making targeted quad activation exercises day-one priority in knee rehab.",
    clinicalImpact: (side) =>
      `Weakening or delayed firing of the ${side} vastus medialis destabilizes kneecap tracking and causes a shaky 'giving-way' sensation in the final stretch of knee extension.`,
    funFact:
      "Just a couple tablespoons of extra joint fluid swelling inside your knee after a sprain is enough to trigger an automatic spinal reflex that temporarily dials down your vastus medialis output!",
    sources: [
      {
        title: "Anatomy, Bony Pelvis and Lower Limb: Thigh Quadriceps Muscle",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK513334/",
      },
      {
        title: "11.6 Appendicular Muscles of the Pelvic Girdle and Lower Limbs",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/11-6-appendicular-muscles-of-the-pelvic-girdle-and-lower-limbs",
      },
    ],
  },
  {
    idBase: "musc-hamstrings",
    nameBase: "Hamstrings (Biceps Femoris & Semitendinosus)",
    latinBase: "Musculi ischiocrurales (biceps femoris et semitendinosus)",
    latinLeft: "sinister",
    latinRight: "dexter",
    subsystem: "Posterior Thigh (Superficial)",
    region: "lower_limb",
    layerDepth: 1,
    color: "#c84b31",
    radiusMm: 15.5,
    leftPoints: [
      [0.072, 0.854, -0.042],
      [0.094, 0.775, -0.056],
      [0.102, 0.675, -0.056],
      [0.104, 0.575, -0.048],
      [0.114, 0.464, -0.020],
    ],
    signalOrFlowSpeed: "Dual hip extensors & knee flexors powered by sciatic nerve (L5–S2)",
    whatItDoes:
      "Pulls the thigh forcefully backward at the hip, bends the knee cleanly during the swing phase of running, and acts as an essential high-speed brake slowing the shin right before heel strike while shielding the knee's ACL ligament.",
    pathwaySummary: (side) =>
      `Starts tightly anchored onto the ${side} ischial tuberosity (sit-bone), sweeps straight down the back of the ${side} thigh overlying the sciatic nerve, and splits around the back of the knee to grip the outer fibular head (biceps femoris) and inner upper tibia (semitendinosus/semimembranosus).`,
    connectedTo: (side) => [
      `bone-ischium-${side}`,
      `bone-fibula-${side}`,
      `bone-tibia-${side}`,
      `pns-sciatic-${side}`,
    ],
    clinicalRelevance:
      "Explosive sprinting forces the hamstrings to absorb enormous stretch-brake tension just before foot strike, making hamstring pulls the single most common time-loss soft-tissue injury in track and field and field sports.",
    clinicalImpact: (side) =>
      `A high-grade ${side} hamstring tear produces sudden sharp posterior-thigh pain, bruising down the back of the knee, and severely weakened running push-off and knee bending.`,
    funFact:
      "The sturdy bowstring tendons you can feel on both inner and outer edges behind your bent knee gave this muscle group its historic name—because butchers centuries ago used those strong leg cords to hang hams.",
    sources: [
      {
        title: "Anatomy, Bony Pelvis and Lower Limb: Posterior Thigh Hamstring Muscles",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK539862/",
      },
      {
        title: "11.6 Appendicular Muscles of the Pelvic Girdle and Lower Limbs",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/11-6-appendicular-muscles-of-the-pelvic-girdle-and-lower-limbs",
      },
    ],
  },
  {
    idBase: "musc-adductor-magnus",
    nameBase: "Adductor Magnus",
    latinBase: "Musculus adductor magnus",
    latinLeft: "sinister",
    latinRight: "dexter",
    subsystem: "Medial Thigh Adductor (Deep)",
    region: "lower_limb",
    layerDepth: 2,
    color: "#a63a24",
    radiusMm: 14.5,
    leftPoints: [
      [0.048, 0.864, 0.022],
      [0.062, 0.790, 0.008],
      [0.072, 0.700, -0.004],
      [0.080, 0.605, -0.012],
      [0.084, 0.515, -0.008],
    ],
    signalOrFlowSpeed: "Massive inner-thigh stabilizer & adductor hiatus tunnel for femoral vessels",
    whatItDoes:
      "Pulls the thigh firmly inward toward midline (adduction), assists powerful hip extension from the bottom of a deep squat via its hamstring part, and stabilizes the pelvis during lateral cutting and skating strides.",
    pathwaySummary: (side) =>
      `Spans as a massive triangular fan along the inner ${side} thigh from the pubis and ischial sit-bone down almost the entire length of the inner ${side} femur—leaving a smooth archway (adductor hiatus) where the femoral artery and vein dive behind the knee.`,
    connectedTo: (side) => [
      "bone-pubis-symphysis",
      `bone-ischium-${side}`,
      `bone-femur-${side}`,
      `art-femoral-${side}`,
      `vein-femoral-${side}`,
    ],
    clinicalRelevance:
      "Sudden side-to-side lunges or wide splits strain the proximal adductor tendons ('groin pull'). Its lower tendon doorway (adductor hiatus) is a key site where arterial plaque often narrows the femoral artery.",
    clinicalImpact: (side) =>
      `An acute ${side} adductor strain causes sharp inner-groin pain when squeezing the knees together, sprinting, or changing direction rapidly.`,
    funFact:
      "Adductor magnus is actually a biological hybrid with two separate nerve supplies—its front adductor part obeys the obturator nerve, while its rear hip-extensor part obeys the tibial branch of the sciatic nerve!",
    sources: [
      {
        title: "Anatomy, Bony Pelvis and Lower Limb: Thigh Adductor Magnus",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK534842/",
      },
      {
        title: "11.6 Appendicular Muscles of the Pelvic Girdle and Lower Limbs",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/11-6-appendicular-muscles-of-the-pelvic-girdle-and-lower-limbs",
      },
    ],
  },
  {
    idBase: "musc-gastrocnemius",
    nameBase: "Gastrocnemius (Superficial Calf)",
    latinBase: "Musculus gastrocnemius",
    latinLeft: "sinister",
    latinRight: "dexter",
    subsystem: "Posterior Calf (Superficial)",
    region: "lower_limb",
    layerDepth: 1,
    color: "#d1563b",
    radiusMm: 14.0,
    leftPoints: [
      [0.096, 0.478, -0.026],
      [0.104, 0.415, -0.044],
      [0.104, 0.340, -0.048],
      [0.102, 0.265, -0.040],
      [0.100, 0.205, -0.032],
    ],
    signalOrFlowSpeed: "Fast-twitch twin-belly jumping & sprinting engine (tibial nerve S1–S2)",
    whatItDoes:
      "Points the foot powerfully downward (plantarflexion) for explosive sprinting, vertical jumping, and climbing hills, assists bending the knee, and works with the soleus beneath it as the calf muscle pump driving venous leg blood back up toward the heart.",
    pathwaySummary: (side) =>
      `Originates via medial and lateral heads just above the back of the ${side} knee on the distal femur, forms the sculpted twin-bulge upper calf contour, and merges halfway down the lower leg into the thick ${side} Achilles tendon.`,
    connectedTo: (side) => [
      `bone-femur-${side}`,
      `musc-soleus-${side}`,
      `musc-achilles-tendon-${side}`,
      `pns-tibial-fibular-${side}`,
      `vein-tibial-${side}`,
      `skin-lower-limb-${side}`,
    ],
    clinicalRelevance:
      "Sudden explosive lunging in racket sports can tear the inner muscle-tendon junction ('tennis leg'), feeling just like being struck sharply in the back of the calf by a ball.",
    clinicalImpact: (side) =>
      `Injury to the ${side} gastrocnemius causes painful limping with inability to push off onto tiptoes or sprint, and reduces calf-pump venous clearance during walking.`,
    funFact:
      "The name 'gastrocnemius' comes from Greek words meaning 'stomach of the leg'—a playful ancient description of its rounded bulging belly across the upper back of the shin.",
    sources: [
      {
        title: "Anatomy, Bony Pelvis and Lower Limb: Gastrocnemius Muscle",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK532946/",
      },
      {
        title: "11.6 Appendicular Muscles of the Pelvic Girdle and Lower Limbs",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/11-6-appendicular-muscles-of-the-pelvic-girdle-and-lower-limbs",
      },
    ],
  },
  {
    idBase: "musc-soleus",
    nameBase: "Soleus (Deep Calf)",
    latinBase: "Musculus soleus",
    latinLeft: "sinister",
    latinRight: "dexter",
    subsystem: "Posterior Calf (Deep Endurance & Venous Pump)",
    region: "lower_limb",
    layerDepth: 2,
    color: "#a63a24",
    radiusMm: 12.5,
    leftPoints: [
      [0.104, 0.430, -0.022],
      [0.104, 0.355, -0.032],
      [0.102, 0.270, -0.032],
      [0.100, 0.195, -0.028],
      [0.100, 0.145, -0.028],
    ],
    signalOrFlowSpeed: "Endurance postural muscle & the body's 'second heart' venous pump",
    whatItDoes:
      "Quietly prevents your body from tipping forward over your ankles while standing still, sustains distance walking and marathon running with slow-twitch endurance fibers, and houses dense valved venous sinuses that pump pooled leg blood straight up toward the heart.",
    pathwaySummary: (side) =>
      `Lies broad and flat deep underneath the ${side} gastrocnemius, anchoring solely below the knee on the rear ${side} tibia and fibula and feeding smoothly down into the ${side} Achilles tendon.`,
    connectedTo: (side) => [
      `bone-tibia-${side}`,
      `bone-fibula-${side}`,
      `musc-gastrocnemius-${side}`,
      `musc-achilles-tendon-${side}`,
      `vein-tibial-${side}`,
      `pns-tibial-fibular-${side}`,
    ],
    clinicalRelevance:
      "Because it does not cross the knee, soleus stays fully active even when your knee is bent (seated heel raises)—making ankle pumping vital on long flights to clear deep venous sinuses and prevent deep vein thrombosis.",
    clinicalImpact: (side) =>
      `Fatigue, strain, or tibial nerve impairment of the ${side} soleus undermines quiet standing balance, endurance running propulsion, and anti-gravity venous blood return from the ${side} foot.`,
    funFact:
      "Packed with roughly 80–90% fatigue-resistant slow-twitch fibers and giant blood-squeezing venous lakes inside its belly, the soleus literally earns the nickname 'the peripheral second heart.'",
    sources: [
      {
        title: "Anatomy, Bony Pelvis and Lower Limb: Calf Soleus Muscle",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK526029/",
      },
      {
        title: "11.6 Appendicular Muscles of the Pelvic Girdle and Lower Limbs",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/11-6-appendicular-muscles-of-the-pelvic-girdle-and-lower-limbs",
      },
    ],
  },
  {
    idBase: "musc-tibialis-anterior",
    nameBase: "Tibialis Anterior",
    latinBase: "Musculus tibialis anterior",
    latinLeft: "sinister",
    latinRight: "dexter",
    subsystem: "Anterior Shin Dorsiflexor (Superficial)",
    region: "lower_limb",
    layerDepth: 1,
    color: "#c84b31",
    radiusMm: 10.5,
    leftPoints: [
      [0.106, 0.438, 0.018],
      [0.105, 0.352, 0.024],
      [0.102, 0.258, 0.024],
      [0.098, 0.165, 0.024],
      [0.094, 0.088, 0.032],
      [0.092, 0.044, 0.054],
    ],
    signalOrFlowSpeed: "Primary ankle lifter preventing toe drag (deep fibular nerve L4–L5)",
    whatItDoes:
      "Lifts the front of the foot and toes cleanly upward (dorsiflexion) so your toes clear the floor on every step, rolls the sole gently inward (inversion), and smoothly cushions your forefoot down to the pavement right after heel strike.",
    pathwaySummary: (side) =>
      `Fills the fleshy outer ridge right beside the front sharp crest of the ${side} shinbone (tibia), tapers into a prominent tendon crossing the front of the ankle, and anchors onto the inner arch of the ${side} foot.`,
    connectedTo: (side) => [
      `bone-tibia-${side}`,
      `bone-foot-${side}`,
      `pns-tibial-fibular-${side}`,
      `art-tibial-pedis-${side}`,
    ],
    clinicalRelevance:
      "Injury to the common or deep fibular nerve paralyzes tibialis anterior, producing classic 'foot drop'—forcing a high-stepping gait so the toes don't scrape the ground. Sudden intense hill walking can inflame its tight compartment ('shin splints').",
    clinicalImpact: (side) =>
      `Weakness or nerve loss in the ${side} tibialis anterior causes the ${side} foot to slap loudly onto the ground at heel strike and drag its toes forward on every step (steppage gait).`,
    funFact:
      "Pull your toes straight toward your shin and look down at the front of your ankle—that single thick cord popping cleanly up beneath the skin is the tibialis anterior tendon!",
    sources: [
      {
        title: "Anatomy, Bony Pelvis and Lower Limb: Leg Anterior Compartment",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK539779/",
      },
      {
        title: "11.6 Appendicular Muscles of the Pelvic Girdle and Lower Limbs",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/11-6-appendicular-muscles-of-the-pelvic-girdle-and-lower-limbs",
      },
    ],
  },
  {
    idBase: "musc-achilles-tendon",
    nameBase: "Achilles (Calcaneal) Tendon",
    latinBase: "Tendo calcaneus",
    latinLeft: "sinister",
    latinRight: "dexter",
    subsystem: "Posterior Ankle Tendon (Superficial)",
    region: "lower_limb",
    layerDepth: 1,
    color: "#e6d5c3",
    radiusMm: 7.5,
    leftPoints: [
      [0.100, 0.215, -0.032],
      [0.100, 0.160, -0.032],
      [0.100, 0.102, -0.032],
      [0.100, 0.058, -0.034],
      [0.100, 0.034, -0.032],
    ],
    signalOrFlowSpeed: "Thickest, strongest tendon in the body — stores & returns elastic running energy",
    whatItDoes:
      "Transmits the combined pulling power of both the gastrocnemius and soleus straight into the heel bone, acting like a heavy braided elastic spring that stretches on landing and rebounds cleanly to cut the energy cost of running and jumping.",
    pathwaySummary: (side) =>
      `Descends straight down the back of the lower ${side} leg from the merging aponeuroses of the calf muscles, spirals gently 90 degrees for extra spring strength, and locks tightly onto the rear surface of the ${side} calcaneus heel bone.`,
    connectedTo: (side) => [
      `musc-gastrocnemius-${side}`,
      `musc-soleus-${side}`,
      `bone-foot-${side}`,
      `skin-plantar-${side}`,
      `pns-tibial-fibular-${side}`,
    ],
    clinicalRelevance:
      "A relatively low-blood-flow watershed zone about 2–6 cm above the heel bone makes the Achilles vulnerable to sudden rupture during explosive court pushes—checked at the bedside with the Thompson calf-squeeze test.",
    clinicalImpact: (side) =>
      `A complete ${side} Achilles tendon rupture feels like a sudden pop or kick in the heel and immediately eliminates the ability to push off the ${side} foot or rise onto tiptoe.`,
    funFact:
      "During full-speed sprinting, your pencil-thick Achilles tendon smoothly handles tensile loads reaching 10 to 12 times your entire body weight—nearly a full metric ton of force per stride!",
    sources: [
      {
        title: "Anatomy, Bony Pelvis and Lower Limb: Achilles Tendon",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK499917/",
      },
      {
        title: "Achilles Tendon Injuries",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/achillestendoninjuries.html",
      },
    ],
  },
];

function expandBilateralMuscles(): AnatomyStructure[] {
  const out: AnatomyStructure[] = [];
  for (const tpl of BILATERAL_MUSCLES) {
    for (const sideInfo of [
      { key: "left" as const, label: "Left", latin: tpl.latinLeft, sign: 1 as const },
      { key: "right" as const, label: "Right", latin: tpl.latinRight, sign: -1 as const },
    ]) {
      out.push({
        id: `${tpl.idBase}-${sideInfo.key}`,
        name: `${sideInfo.label} ${tpl.nameBase}`,
        latinName: `${tpl.latinBase} ${sideInfo.latin}`,
        system: "muscular",
        subsystem: tpl.subsystem,
        region: tpl.region,
        color: tpl.color,
        radiusMm: tpl.radiusMm,
        points: mirrorPointsX(tpl.leftPoints, sideInfo.sign),
        flowDirection: 0,
        signalOrFlowSpeed: tpl.signalOrFlowSpeed,
        whatItDoes: tpl.whatItDoes,
        pathwaySummary: tpl.pathwaySummary(sideInfo.key),
        connectedTo: tpl.connectedTo(sideInfo.key),
        clinicalRelevance: tpl.clinicalRelevance,
        clinicalImpact: tpl.clinicalImpact(sideInfo.key),
        funFact: tpl.funFact,
        researchSectionId: "musculoskeletal-mechanics",
        layerDepth: tpl.layerDepth,
        shapeKind: "muscle",
        organShape: mirrorOrganShapeX(tpl.organShapeLeft, sideInfo.sign),
        sources: tpl.sources,
      });
    }
  }
  return out;
}

const MIDLINE_MUSCLES: AnatomyStructure[] = [
  {
    id: "musc-intercostals",
    name: "External & Internal Intercostal Muscles",
    latinName: "Musculi intercostales externi et interni",
    system: "muscular",
    subsystem: "Thoracic Breathing Wall (Deep)",
    region: "thorax",
    color: "#a63a24",
    radiusMm: 8.0,
    points: [
      [-0.088, 1.335, -0.050],
      [-0.146, 1.300, -0.008],
      [-0.128, 1.268, 0.072],
      [0.0, 1.264, 0.098],
      [0.128, 1.268, 0.072],
      [0.146, 1.300, -0.008],
      [0.088, 1.335, -0.050],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "11 paired rib-space sheets lifting & lowering the ribcage on every breath",
    whatItDoes:
      "Fills all eleven gaps between adjacent ribs in crossed muscular sheets: external intercostals pull the ribs upward and outward during inhalation to widen the chest cavity, while internal intercostals pull them downward during active forceful exhalation, coughing, or singing.",
    pathwaySummary:
      "Spans obliquely from the lower edge of each rib down to the upper edge of the rib below around both halves of the ribcage, sandwiching the intercostal veins, arteries, and thoracic nerves cleanly between layers.",
    connectedTo: [
      "organ-ribcage",
      "bone-rib-4-left",
      "bone-rib-4-right",
      "bone-rib-6-left",
      "bone-rib-6-right",
      "pns-intercostal-thoracic",
      "musc-diaphragm",
    ],
    clinicalRelevance:
      "During severe asthma flares or airway blockage, inward sucking of the skin between ribs ('intercostal retractions') reveals how hard these muscles are working against vacuum pressure.",
    clinicalImpact:
      "Thoracic spinal cord injury or severe rib fractures weaken intercostal expansion and forceful coughing, increasing risk of retained airway mucus and pneumonia.",
    funFact:
      "External and internal intercostals cross at neat 90-degree angles—just like your abdominal obliques—so the spaces between your ribs stay taut and never bulge inward or outward when chest pressure swings!",
    researchSectionId: "musculoskeletal-mechanics",
    layerDepth: 2,
    shapeKind: "muscle",
    sources: [
      {
        title: "11.4 Axial Muscles of the Abdominal Wall and Thorax",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/11-4-axial-muscles-of-the-abdominal-wall-and-thorax",
      },
      {
        title: "Anatomy, Thorax, Intercostal Muscles",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK538321/",
      },
    ],
  },
  {
    id: "musc-diaphragm",
    name: "Thoracic Diaphragm Dome",
    latinName: "Diaphragma thoracis",
    system: "muscular",
    subsystem: "Primary Respiratory Engine (Deep)",
    region: "thorax",
    color: "#b8432b",
    radiusMm: 14.0,
    points: [
      [-0.132, 1.158, 0.014],
      [-0.088, 1.192, 0.018],
      [0.0, 1.186, 0.024],
      [0.088, 1.182, 0.018],
      [0.132, 1.150, 0.014],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Primary breathing engine (~12–18 cycles/min, powered by phrenic nerves C3–C5)",
    whatItDoes:
      "Forms a thin, powerful umbrella-shaped muscular dome separating the chest cavity from the abdomen—doing roughly 70–80% of all quiet breathing work by flattening downward on every inhale to pull air smoothly into the lungs, then recoiling upward like a relaxed parachute to exhale.",
    pathwaySummary:
      "Anchors around the entire lower rim of the thoracic cage (xiphoid process, ribs 7–12, and lumbar spine L1–L3 via muscular crura) and arches upward into a central clover-shaped tendon sitting just beneath the heart (with the right dome slightly higher over the liver), pierced by three dedicated openings for the IVC (T8), esophagus (T10), and aorta (T12).",
    connectedTo: [
      "pns-phrenic-left",
      "pns-phrenic-right",
      "organ-lung-left",
      "organ-lung-right",
      "organ-heart",
      "organ-liver",
      "organ-stomach",
      "bone-sternum-xiphoid",
      "bone-spine-thoracic-lower",
      "vein-ivc",
      "art-aorta-thoracic",
    ],
    clinicalRelevance:
      "Sudden involuntary spasm of the diaphragm followed by abrupt vocal cord closure creates everyday hiccups. If the esophageal opening widens, the top of the stomach can slide upward into the chest (hiatal hernia), triggering acid reflux.",
    clinicalImpact:
      "Injury to both phrenic nerves or high cervical spinal cord injury above C4 paralyzes the diaphragm completely, causing immediate life-threatening respiratory failure requiring mechanical ventilation.",
    funFact:
      "Because your liver pushes gently upward beneath the right half and your heart rests lightly on top of the left half, the right dome of your diaphragm naturally arches about one rib space higher than the left!",
    researchSectionId: "musculoskeletal-mechanics",
    layerDepth: 2,
    shapeKind: "muscle",
    organShape: {
      kind: "diaphragm",
      center: [0.0, 1.178, 0.010],
      scale: [0.140, 0.036, 0.088],
    },
    sources: [
      {
        title: "Anatomy, Thorax, Diaphragm",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK519558/",
        note: "Covers domes, central tendon, T8/T10/T12 hiatuses, and phrenic nerve supply.",
      },
      {
        title: "11.4 Axial Muscles of the Abdominal Wall and Thorax",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/11-4-axial-muscles-of-the-abdominal-wall-and-thorax",
      },
    ],
  },
  {
    id: "musc-rectus-abdominis",
    name: "Rectus Abdominis",
    latinName: "Musculus rectus abdominis",
    system: "muscular",
    subsystem: "Anterior Abdominal Wall (Superficial)",
    region: "abdomen_pelvis",
    layerDepth: 1,
    color: "#d1563b",
    radiusMm: 14.5,
    points: [
      [0.0, 1.212, 0.098],
      [0.0, 1.150, 0.104],
      [0.0, 1.084, 0.106],
      [0.0, 1.015, 0.102],
      [0.0, 0.946, 0.092],
      [0.0, 0.884, 0.078],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Segmented anterior torso flexor & visceral brace (T7–T12 nerves)",
    whatItDoes:
      "Curls the ribcage forward toward the pelvis during sit-ups and coughing, resists backward hyperextension of the lumbar spine when lifting overhead, stabilizes pelvic tilt while running, and shields the stomach and intestines behind its tough fibrous sheath.",
    pathwaySummary:
      "Runs vertically as twin parallel strap bellies separated along the center line by the white fibrous linea alba from the pubic symphysis straight up to the xiphoid process and 5th–7th costal cartilages, segmented horizontally by three to four fibrous tendinous intersections.",
    connectedTo: [
      "bone-sternum-xiphoid",
      "bone-pubis-symphysis",
      "musc-external-oblique-left",
      "musc-external-oblique-right",
      "musc-internal-oblique-left",
      "musc-internal-oblique-right",
      "musc-transversus-abdominis",
      "skin-abdominal-wall",
    ],
    clinicalRelevance:
      "Stretching of the central fibrous seam (linea alba) during pregnancy or heavy abdominal distension can separate the left and right rectus bellies slightly—a common condition called diastasis recti.",
    clinicalImpact: (
      "Weakness or surgical incision through the rectus sheath lowers anterior trunk flexion strength and increases risk of an incisional abdominal hernia if heavy strain precedes full collagen healing."
    ),
    funFact:
      "Everyone already possesses a 'six-pack' (or eight-pack!) underneath the skin—those horizontal valleys are fibrous tendinous intersections that prevent the long vertical muscle from bowing outward like a loose rope when it contracts.",
    researchSectionId: "musculoskeletal-mechanics",
    shapeKind: "muscle",
    organShape: {
      kind: "muscle_sheet",
      center: [0.0, 1.055, 0.096],
      scale: [0.064, 0.155, 0.018],
    },
    sources: [
      {
        title: "Anatomy, Abdomen and Pelvis: Rectus Abdominis Muscle",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK537153/",
      },
      {
        title: "11.4 Axial Muscles of the Abdominal Wall and Thorax",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/11-4-axial-muscles-of-the-abdominal-wall-and-thorax",
      },
    ],
  },
  {
    id: "musc-transversus-abdominis",
    name: "Transversus Abdominis (Deep Core Corset)",
    latinName: "Musculus transversus abdominis",
    system: "muscular",
    subsystem: "Deepest Abdominal Wall Layer",
    region: "abdomen_pelvis",
    color: "#a63a24",
    radiusMm: 10.5,
    points: [
      [-0.120, 1.062, -0.048],
      [-0.132, 1.062, 0.018],
      [-0.088, 1.062, 0.078],
      [0.0, 1.062, 0.094],
      [0.088, 1.062, 0.078],
      [0.132, 1.062, 0.018],
      [0.120, 1.062, -0.048],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Anticipatory deep lumbar corset firing ~30 ms BEFORE every arm or leg move",
    whatItDoes:
      "Wraps horizontally around the waist like a built-in weightlifter's belt—tightening the thoracolumbar fascia and raising gentle internal abdominal pressure milliseconds before you reach or step so your lumbar spine stays braced and injury-free.",
    pathwaySummary:
      "Forms the innermost muscular layer of the abdominal wall, wrapping horizontally from the lower six costal cartilages, thoracolumbar fascia, and iliac crests around both flanks to fuse into the central linea alba behind the rectus abdominis.",
    connectedTo: [
      "bone-spine-lumbar-l1-l5",
      "bone-ilium-left",
      "bone-ilium-right",
      "musc-rectus-abdominis",
      "musc-internal-oblique-left",
      "musc-internal-oblique-right",
      "skin-dorsal-thoracolumbar",
    ],
    clinicalRelevance:
      "Delayed anticipatory firing of transversus abdominis is strongly associated with recurring mechanical low back pain, making gentle deep-core bracing exercises a cornerstone of spinal physical therapy.",
    clinicalImpact:
      "Weakness or delayed activation of the transversus abdominis reduces automatic lumbar spine bracing during lifting and coughing, leaving lower-back discs exposed to higher shear strain.",
    funFact:
      "Electromyography lab tests show your brain automatically switches on your transversus abdominis roughly 30 milliseconds BEFORE your shoulder or leg muscles even begin moving—pre-bracing your spine before you even realize you started reaching!",
    researchSectionId: "musculoskeletal-mechanics",
    layerDepth: 2,
    shapeKind: "muscle",
    sources: [
      {
        title: "Anatomy, Abdomen and Pelvis: Transversus Abdominis",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK551649/",
      },
      {
        title: "11.4 Axial Muscles of the Abdominal Wall and Thorax",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/11-4-axial-muscles-of-the-abdominal-wall-and-thorax",
      },
    ],
  },
];

export const MUSCULAR_STRUCTURES: AnatomyStructure[] = [
  ...expandBilateralMuscles(),
  ...MIDLINE_MUSCLES,
];
