import type { AnatomyStructure } from "../types.ts";

/**
 * Skeletal System — 134 named adult human bones, individual vertebrae, discs,
 * costal cartilages & hand/foot subdivisions (`layerDepth: 2`).
 *
 * Coordinate convention (Adult 1.75 m standing human, facing +Z):
 *   - Y: 0.00 (soles) to 1.75 (crown)
 *   - X: anatomical RIGHT = -X (viewer's left), anatomical LEFT = +X (viewer's right)
 *   - Z: anterior = +Z, posterior = -Z
 * All control points remain strictly within y ∈ [0.01, 1.75], |x| <= 0.39, |z| <= 0.15.
 */

interface RibSpec {
  number: number;
  category: "true" | "false" | "floating";
  spineY: number;
  frontY: number;
  rx: number;
  backZ: number;
  frontZ: number;
  endAngleRad: number;
  radiusMm: number;
  spineId: string;
  anteriorTargetId: string;
  detailNote: string;
}

const RIB_SPECS: readonly RibSpec[] = [
  {
    number: 1,
    category: "true",
    spineY: 1.412,
    frontY: 1.396,
    rx: 0.102,
    backZ: -0.056,
    frontZ: 0.074,
    endAngleRad: Math.PI * 0.90,
    radiusMm: 6.2,
    spineId: "bone-spine-thoracic-upper",
    anteriorTargetId: "bone-sternum-manubrium",
    detailNote:
      "Short, wide, C-shaped first rib forming the thoracic inlet directly beneath the subclavian artery, vein, and brachial plexus.",
  },
  {
    number: 2,
    category: "true",
    spineY: 1.392,
    frontY: 1.366,
    rx: 0.122,
    backZ: -0.062,
    frontZ: 0.088,
    endAngleRad: Math.PI * 0.92,
    radiusMm: 5.8,
    spineId: "bone-spine-thoracic-upper",
    anteriorTargetId: "bone-sternum-manubrium",
    detailNote:
      "Second true rib joining right at the sternal angle (angle of Louis), the landmark clinicians count down from to locate heart valves.",
  },
  {
    number: 3,
    category: "true",
    spineY: 1.368,
    frontY: 1.338,
    rx: 0.138,
    backZ: -0.068,
    frontZ: 0.096,
    endAngleRad: Math.PI * 0.93,
    radiusMm: 5.6,
    spineId: "bone-spine-thoracic-upper",
    anteriorTargetId: "bone-sternum-body",
    detailNote:
      "Upper true rib shielding the superior lung lobes and great vessels leaving the heart.",
  },
  {
    number: 4,
    category: "true",
    spineY: 1.342,
    frontY: 1.308,
    rx: 0.148,
    backZ: -0.072,
    frontZ: 0.100,
    endAngleRad: Math.PI * 0.93,
    radiusMm: 5.6,
    spineId: "bone-spine-thoracic-upper",
    anteriorTargetId: "bone-sternum-body",
    detailNote:
      "Mid-upper true rib arching directly over the base of the heart and the T4 horizontal chest landmark.",
  },
  {
    number: 5,
    category: "true",
    spineY: 1.314,
    frontY: 1.278,
    rx: 0.155,
    backZ: -0.075,
    frontZ: 0.102,
    endAngleRad: Math.PI * 0.93,
    radiusMm: 5.6,
    spineId: "bone-spine-thoracic-mid",
    anteriorTargetId: "bone-sternum-body",
    detailNote:
      "Broad mid-thoracic true rib protecting the cardiac ventricles and middle lung zone.",
  },
  {
    number: 6,
    category: "true",
    spineY: 1.286,
    frontY: 1.248,
    rx: 0.158,
    backZ: -0.076,
    frontZ: 0.101,
    endAngleRad: Math.PI * 0.92,
    radiusMm: 5.6,
    spineId: "bone-spine-thoracic-mid",
    anteriorTargetId: "bone-sternum-body",
    detailNote:
      "One of the widest ribs in the thoracic cage, swinging upward and outward like a bucket handle on deep inhalation.",
  },
  {
    number: 7,
    category: "true",
    spineY: 1.258,
    frontY: 1.220,
    rx: 0.157,
    backZ: -0.075,
    frontZ: 0.097,
    endAngleRad: Math.PI * 0.91,
    radiusMm: 5.6,
    spineId: "bone-spine-thoracic-mid",
    anteriorTargetId: "bone-sternum-xiphoid",
    detailNote:
      "The longest true rib—last pair with its own direct costal cartilage bridge into the lower sternum.",
  },
  {
    number: 8,
    category: "false",
    spineY: 1.230,
    frontY: 1.192,
    rx: 0.153,
    backZ: -0.073,
    frontZ: 0.088,
    endAngleRad: Math.PI * 0.85,
    radiusMm: 5.2,
    spineId: "bone-spine-thoracic-mid",
    anteriorTargetId: "bone-sternum-xiphoid",
    detailNote:
      "First false (vertebrochondral) rib, merging upward into the 7th costal cartilage to build the curved front costal margin over the liver and stomach.",
  },
  {
    number: 9,
    category: "false",
    spineY: 1.202,
    frontY: 1.164,
    rx: 0.146,
    backZ: -0.070,
    frontZ: 0.078,
    endAngleRad: Math.PI * 0.80,
    radiusMm: 5.0,
    spineId: "bone-spine-thoracic-lower",
    anteriorTargetId: "bone-sternum-xiphoid",
    detailNote:
      "Middle false rib wrapping around the upper abdominal flank to protect the spleen on the left and liver on the right.",
  },
  {
    number: 10,
    category: "false",
    spineY: 1.176,
    frontY: 1.138,
    rx: 0.136,
    backZ: -0.066,
    frontZ: 0.066,
    endAngleRad: Math.PI * 0.74,
    radiusMm: 4.8,
    spineId: "bone-spine-thoracic-lower",
    anteriorTargetId: "bone-sternum-xiphoid",
    detailNote:
      "Lowest false rib forming the inferior rim of the anterior costal arch along the flank.",
  },
  {
    number: 11,
    category: "floating",
    spineY: 1.152,
    frontY: 1.116,
    rx: 0.122,
    backZ: -0.062,
    frontZ: 0.020,
    endAngleRad: Math.PI * 0.54,
    radiusMm: 4.5,
    spineId: "bone-spine-thoracic-lower",
    anteriorTargetId: "organ-ribcage",
    detailNote:
      "First floating rib—attaches only to vertebra T11 posteriorly and ends cleanly in the lateral abdominal musculature without joining the sternum.",
  },
  {
    number: 12,
    category: "floating",
    spineY: 1.128,
    frontY: 1.098,
    rx: 0.104,
    backZ: -0.060,
    frontZ: 0.004,
    endAngleRad: Math.PI * 0.44,
    radiusMm: 4.2,
    spineId: "bone-spine-thoracic-lower",
    anteriorTargetId: "organ-ribcage",
    detailNote:
      "Lowest floating rib anchored to T12, serving as posterior armor right behind the upper pole of the kidney.",
  },
];

function buildRibPoints(
  spec: RibSpec,
  side: 1 | -1
): [number, number, number][] {
  const pts: [number, number, number][] = [];
  const steps = 6;
  const centerZ = (spec.backZ + spec.frontZ) * 0.5;
  const rz = (spec.frontZ - spec.backZ) * 0.5;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const ang = u * spec.endAngleRad;
    /* Start just lateral to the vertebral body (x = side * 0.018), curve outward to rx, then wrap anteriorly. */
    const rawX = Math.sin(ang) * spec.rx;
    const x =
      i === 0
        ? side * 0.018
        : side * Math.max(0.018, rawX);
    const z = centerZ - Math.cos(ang) * rz;
    const y = spec.spineY + (spec.frontY - spec.spineY) * Math.pow(u, 1.15);
    pts.push([
      Number(x.toFixed(4)),
      Number(y.toFixed(4)),
      Number(z.toFixed(4)),
    ]);
  }
  return pts;
}

function buildPairedRibStructures(): AnatomyStructure[] {
  const out: AnatomyStructure[] = [];
  for (const spec of RIB_SPECS) {
    for (const sideInfo of [
      { key: "left", label: "Left", latin: "sinistra", sign: 1 as const },
      { key: "right", label: "Right", latin: "dextra", sign: -1 as const },
    ]) {
      const catLabel =
        spec.category === "true"
          ? "True Rib (Vertebrosternal)"
          : spec.category === "false"
            ? "False Rib (Vertebrochondral)"
            : "Floating Rib (Vertebral)";
      const lungOrOrgan =
        spec.number <= 8
          ? sideInfo.key === "left"
            ? "organ-lung-left"
            : "organ-lung-right"
          : spec.number <= 10
            ? sideInfo.key === "left"
              ? "organ-stomach"
              : "organ-liver"
            : sideInfo.key === "left"
              ? "organ-kidney-left"
              : "organ-kidney-right";

      const connected = [
        spec.spineId,
        spec.anteriorTargetId,
        "organ-ribcage",
        lungOrOrgan,
        "pns-intercostal-thoracic",
      ];
      if (spec.number === 1) {
        connected.push(
          sideInfo.key === "left"
            ? "art-subclavian-left"
            : "art-subclavian-right"
        );
      }

      out.push({
        id: `bone-rib-${spec.number}-${sideInfo.key}`,
        name: `${sideInfo.label} Rib ${spec.number}`,
        latinName: `Costa ${spec.number} ${sideInfo.latin}`,
        system: "skeletal",
        subsystem: "Thoracic Cage",
        region: "thorax",
        color: spec.category === "floating" ? "#cbd5e1" : "#e2e8f0",
        radiusMm: spec.radiusMm,
        points: buildRibPoints(spec, sideInfo.sign),
        flowDirection: 0,
        signalOrFlowSpeed: "Elastic curved bone + anterior hyaline costal cartilage hinge",
        whatItDoes: `${spec.detailNote} Forms part of the springy armored chest cage that lifts outward during inhalation and protects vital thoracic and upper abdominal organs from blunt impacts.`,
        pathwaySummary: `Articulates posteriorly with thoracic vertebra T${spec.number}, curves outward around the ${sideInfo.key} lateral chest wall with an inferior costal groove shielding intercostal vessels and nerves, and slopes downward anteriorly toward ${
          spec.category === "true"
            ? "its direct costal cartilage attachment on the sternum."
            : spec.category === "false"
              ? "the shared cartilaginous costal margin below the sternum."
              : "a free cartilaginous tip cushioned inside the posterior abdominal wall muscles."
        }`,
        connectedTo: Array.from(new Set(connected)),
        clinicalRelevance:
          spec.number <= 2
            ? "Fracturing the thick, deeply sheltered 1st or 2nd rib takes severe high-energy impact and immediately alerts trauma teams to check the nearby aorta, subclavian vessels, and brachial plexus."
            : spec.number >= 9
              ? "Lower rib fractures (ribs 9–12) carry a high risk of bruising or lacerating the underlying spleen (left), liver (right), or kidneys."
              : "Middle ribs (4–8) are the most frequently cracked ribs in blunt chest trauma; sharp pain on breathing can lead to shallow breaths and lung congestion if pain is poorly controlled.",
        clinicalImpact:
          spec.number >= 9
            ? `A displaced fracture of ${sideInfo.label.toLowerCase()} rib ${spec.number} causes sharp breathing pain and risks puncturing the adjacent ${
                sideInfo.key === "left" ? "spleen, stomach, or left kidney" : "liver or right kidney"
              } tucked directly underneath.`
            : `Fracturing ${sideInfo.label.toLowerCase()} rib ${spec.number} triggers intense pain with every deep breath or cough; jagged fragments can puncture the pleural lining and deflate the ${sideInfo.key} lung (pneumothorax).`,
        funFact:
          spec.number === 1
            ? "Rib 1 is so flat, wide, and tucked safely underneath the collarbone that it looks more like a curved boomerang than the slender hoops below it."
            : spec.category === "floating"
              ? "Despite the nickname 'floating rib,' ribs 11 and 12 are anchored rock-solid to the thoracic spine in back—only their front tips end free in muscle."
              : "Every adult human—male and female alike—normally has the exact same 12 pairs of ribs (24 total), with each rib subtly twisting along its curve so chest expansion stays smooth.",
        researchSectionId: "skeletal-architecture",
        researchKey: `skeletal/rib-${spec.number}`,
        histology:
          "Curved flat bone composed of thin compact cortical bone enclosing cancellous red-marrow trabeculae, lined externally by vascular periosteum and transitioning anteriorly to avascular hyaline costal cartilage.",
        biologyTopics: [
          "Bucket-handle and pump-handle rib kinematics",
          "Costovertebral & costotransverse synovial joint mechanics",
          "Red bone marrow hematopoiesis inside flat bones",
          "Costal groove neurovascular bundle (VAN) protection",
        ],
        bloodSupply:
          spec.number <= 2
            ? "Supreme intercostal artery (from costocervical trunk) and anterior intercostal branches of internal thoracic artery."
            : spec.number <= 6
              ? "Posterior intercostal arteries (thoracic aorta) anastomosing with anterior intercostal branches of internal thoracic artery."
              : "Posterior intercostal arteries (thoracic aorta) and musculophrenic artery anteriorly.",
        articulations:
          spec.category === "true"
            ? `Posteriorly with thoracic vertebra T${spec.number} (costovertebral & costotransverse joints); anteriorly via its own hyaline costal cartilage directly onto the sternum.`
            : spec.category === "false"
              ? `Posteriorly with thoracic vertebra T${spec.number}; anteriorly via costal cartilage fusing upward onto the 7th costal cartilage margin.`
              : `Posteriorly with thoracic vertebra T${spec.number} only (costovertebral joint); anterior tip ends free within the abdominal wall musculature.`,
        layerDepth: 2,
        shapeKind: "bone",
        sources: [
          {
            title: "7.4 The Thoracic Cage",
            publisher: "OpenStax Anatomy and Physiology 2e",
            url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-4-the-thoracic-cage",
            note: "Covers true (1–7), false (8–10), and floating (11–12) ribs and costal cartilages.",
          },
          {
            title: "Anatomy, Thorax, Ribs",
            publisher: "NCBI StatPearls",
            url: "https://www.ncbi.nlm.nih.gov/books/NBK538328/",
          },
        ],
      });
    }
  }
  return out;
}

const CORE_SKELETAL_STRUCTURES: AnatomyStructure[] = [
  /* =========================================================================
   * A. CRANIUM & FACIAL SKELETON (12)
   * ========================================================================= */
  {
    id: "bone-frontal",
    name: "Frontal Bone",
    latinName: "Os frontale",
    system: "skeletal",
    subsystem: "Cranial Vault",
    region: "head_neck",
    color: "#e2e8f0",
    radiusMm: 11,
    points: [
      [-0.056, 1.650, 0.064],
      [-0.036, 1.688, 0.078],
      [0.0, 1.716, 0.068],
      [0.036, 1.688, 0.078],
      [0.056, 1.650, 0.064],
      [0.0, 1.646, 0.084],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Dense cortical-diploe-cortical skull sandwich housing frontal sinuses",
    whatItDoes:
      "Builds the smooth curved armor of the forehead and the sturdy roofs of both eye sockets (orbits), shielding the executive frontal lobes of the brain while housing air-filled frontal sinuses that lighten the skull and add vocal resonance.",
    pathwaySummary:
      "Arches from the supraorbital brow ridges upward to the coronal suture where it interlocks firmly with both parietal bones, extending backward horizontally inside the skull to form the anterior cranial fossa floor.",
    connectedTo: [
      "bone-parietal-left",
      "bone-parietal-right",
      "bone-sphenoid",
      "bone-zygomatic-left",
      "bone-zygomatic-right",
      "bone-maxilla",
      "cns-cerebrum-frontal",
      "skin-cranial-scalp",
    ],
    clinicalRelevance:
      "Thickened supraorbital arches deflect direct forehead blows away from the fragile globes of the eyes; frontal sinus inflammation causes heavy forehead pressure behind the eyebrows.",
    clinicalImpact:
      "High-energy frontal bone fractures can shatter the frontal sinus wall, expose the meninges to nasal bacteria, or bruise the underlying frontal cortex responsible for impulse control and motor planning.",
    funFact:
      "Infants are actually born with two separate left and right frontal bone halves separated by the metopic suture, which smoothly fuses into a single seamless forehead bone during early childhood.",
    researchSectionId: "skeletal-architecture",
    layerDepth: 2,
    shapeKind: "bone",
    organShape: {
      kind: "skull",
      center: [0.0, 1.654, -0.008],
      scale: [0.076, 0.080, 0.094],
    },
    sources: [
      {
        title: "7.2 The Skull",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-2-the-skull",
        note: "Covers frontal bone, orbital roofs, cranial sutures, and paranasal sinuses.",
      },
      {
        title: "Anatomy, Head and Neck: Frontal Bone",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK535424/",
      },
    ],
  },
  {
    id: "bone-parietal-left",
    name: "Left Parietal Bone",
    latinName: "Os parietale sinistrum",
    system: "skeletal",
    subsystem: "Cranial Vault",
    region: "head_neck",
    color: "#e2e8f0",
    radiusMm: 10,
    points: [
      [0.012, 1.724, 0.036],
      [0.052, 1.714, 0.018],
      [0.070, 1.686, -0.012],
      [0.056, 1.714, -0.044],
      [0.016, 1.722, -0.062],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Curved cranial vault plate interlocked by jagged sutures",
    whatItDoes:
      "Forms the broad upper-left roof and sidewall of the cranial vault, shielding the left parietal somatosensory cortex and language networks while providing an anchoring ridge for the chewing temporalis muscle.",
    pathwaySummary:
      "Joins the frontal bone at the coronal suture, meets the right parietal bone along the midline sagittal suture, borders the left temporal bone inferiorly, and unites with the occipital bone at the lambdoid suture.",
    connectedTo: [
      "bone-frontal",
      "bone-parietal-right",
      "bone-temporal-left",
      "bone-occipital",
      "cns-cerebrum-parietal",
      "musc-temporalis-left",
      "skin-cranial-scalp",
    ],
    clinicalRelevance:
      "Inside its inner table run etched grooves for branches of the middle meningeal artery; lateral skull fractures crossing the pterion where frontal, parietal, temporal, and sphenoid bones meet can tear that artery and trigger an epidural hematoma.",
    clinicalImpact:
      "A depressed left parietal fracture can press directly against the underlying somatosensory cortex or tear dural vessels, risking rapidly rising intracranial pressure and right-sided body numbness.",
    funFact:
      "Cranial bones are engineered like aerospace composite panels: two hard cortical shells sandwiching a spongy honeycomb core (diploe) that absorbs shock while keeping your head light enough to balance effortlessly on your neck.",
    researchSectionId: "skeletal-architecture",
    layerDepth: 2,
    shapeKind: "bone",
    sources: [
      {
        title: "7.2 The Skull",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-2-the-skull",
      },
      {
        title: "7.1 Divisions of the Skeletal System",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-1-divisions-of-the-skeletal-system",
      },
    ],
  },
  {
    id: "bone-parietal-right",
    name: "Right Parietal Bone",
    latinName: "Os parietale dextrum",
    system: "skeletal",
    subsystem: "Cranial Vault",
    region: "head_neck",
    color: "#e2e8f0",
    radiusMm: 10,
    points: [
      [-0.012, 1.724, 0.036],
      [-0.052, 1.714, 0.018],
      [-0.070, 1.686, -0.012],
      [-0.056, 1.714, -0.044],
      [-0.016, 1.722, -0.062],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Curved cranial vault plate interlocked by jagged sutures",
    whatItDoes:
      "Forms the broad upper-right dome of the skull protecting the right parietal spatial-awareness cortex and anchoring the superior fibers of the right temporalis muscle along its faint temporal lines.",
    pathwaySummary:
      "Mirrors the left parietal bone across the midline sagittal suture, interlocking anteriorly with the frontal bone, posteriorly with the occipital bone, and inferiorly with the squamous right temporal bone.",
    connectedTo: [
      "bone-frontal",
      "bone-parietal-left",
      "bone-temporal-right",
      "bone-occipital",
      "cns-cerebrum-parietal",
      "musc-temporalis-right",
      "skin-cranial-scalp",
    ],
    clinicalRelevance:
      "The jagged interlocking cranial sutures allow slight skull expansion during rapid infant brain growth before locking into a rigid, load-distributing dome in adulthood.",
    clinicalImpact:
      "Fracture across the right parietal vault risks epidural bleeding from middle meningeal branches or underlying contusion of spatial processing regions.",
    funFact:
      "Even though the sagittal suture looks welded shut in adults, its jigsaw-tooth geometry dissipates blunt impact energy far better than a flat seam ever could.",
    researchSectionId: "skeletal-architecture",
    layerDepth: 2,
    shapeKind: "bone",
    sources: [
      {
        title: "7.2 The Skull",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-2-the-skull",
      },
      {
        title: "7.1 Divisions of the Skeletal System",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-1-divisions-of-the-skeletal-system",
      },
    ],
  },
  {
    id: "bone-temporal-left",
    name: "Left Temporal Bone",
    latinName: "Os temporale sinistrum",
    system: "skeletal",
    subsystem: "Cranial Vault",
    region: "head_neck",
    color: "#dbe4ee",
    radiusMm: 9,
    points: [
      [0.068, 1.632, 0.022],
      [0.074, 1.616, -0.004],
      [0.068, 1.594, -0.028],
      [0.056, 1.576, -0.042],
      [0.042, 1.592, -0.016],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Rock-hard petrous housing for cochlea, balance canals & TMJ socket",
    whatItDoes:
      "Forms the lower-left temple wall and contains the densest bone in the human body—the petrous pyramid—safely encasing the delicate middle ear ossicles, hearing cochlea, balance semicircular canals, facial nerve canal, and the jaw's temporomandibular joint socket.",
    pathwaySummary:
      "Sits below the left parietal bone and behind the sphenoid, sending its zygomatic process forward to complete the cheekbone arch and its prominent mastoid bump downward behind the earlobe to anchor the sternocleidomastoid muscle.",
    connectedTo: [
      "bone-parietal-left",
      "bone-occipital",
      "bone-sphenoid",
      "bone-zygomatic-left",
      "bone-mandible",
      "cns-cerebrum-temporal",
      "cns-cn7-facial",
      "cns-cn8-vestibulocochlear",
      "musc-scm-left",
    ],
    clinicalRelevance:
      "Fractures cutting across the petrous temporal bone can damage CN VII (facial paralysis) or CN VIII (hearing loss and vertigo) and cause bruising behind the ear known as Battle's sign.",
    clinicalImpact:
      "Basilar skull trauma involving the left temporal bone risks cerebrospinal fluid leaking from the ear canal, sudden unilateral deafness, vertigo, or facial muscle paralysis.",
    funFact:
      "The word 'petrous' comes from the Latin for 'rock-like'—appropriately, the inner temporal bone is the hardest, densest bone anywhere in the human skeleton to insulate your tiny inner ear sensors from skull vibration.",
    researchSectionId: "skeletal-architecture",
    layerDepth: 2,
    shapeKind: "bone",
    sources: [
      {
        title: "7.1 Divisions of the Skeletal System",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-1-divisions-of-the-skeletal-system",
        note: "Covers squamous, mastoid, tympanic, and petrous temporal bone regions.",
      },
      {
        title: "7.2 The Skull",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-2-the-skull",
      },
    ],
  },
  {
    id: "bone-temporal-right",
    name: "Right Temporal Bone",
    latinName: "Os temporale dextrum",
    system: "skeletal",
    subsystem: "Cranial Vault",
    region: "head_neck",
    color: "#dbe4ee",
    radiusMm: 9,
    points: [
      [-0.068, 1.632, 0.022],
      [-0.074, 1.616, -0.004],
      [-0.068, 1.594, -0.028],
      [-0.056, 1.576, -0.042],
      [-0.042, 1.592, -0.016],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Rock-hard petrous housing for cochlea, balance canals & TMJ socket",
    whatItDoes:
      "Houses the right auditory and vestibular organs inside its stone-dense petrous ridge, provides the carotid canal for the right internal carotid artery entering the skull, and forms the upper hinge socket for the right side of the jaw.",
    pathwaySummary:
      "Bridges the right parietal, occipital, and sphenoid bones along the lower lateral skull, extending the mastoid process behind the ear and articulating anteriorly with the right zygomatic bone.",
    connectedTo: [
      "bone-parietal-right",
      "bone-occipital",
      "bone-sphenoid",
      "bone-zygomatic-right",
      "bone-mandible",
      "art-carotid-internal-right",
      "musc-scm-right",
    ],
    clinicalRelevance:
      "Air cells honeycombing the mastoid process communicate with the middle ear; untreated middle-ear infections can rarely spread into these air spaces (mastoiditis), causing swelling and tenderness behind the ear.",
    clinicalImpact:
      "A fracture through the right temporal bone can disrupt middle-ear sound conduction, injure the facial nerve, or compromise the adjacent carotid canal and sigmoid venous sinus.",
    funFact:
      "You can easily feel your own mastoid process right behind the bottom of each earlobe—that sturdy bony bump serves as the anchor pulley for the big neck muscles that turn your head.",
    researchSectionId: "skeletal-architecture",
    layerDepth: 2,
    shapeKind: "bone",
    sources: [
      {
        title: "7.1 Divisions of the Skeletal System",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-1-divisions-of-the-skeletal-system",
      },
      {
        title: "7.2 The Skull",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-2-the-skull",
      },
    ],
  },
  {
    id: "bone-occipital",
    name: "Occipital Bone",
    latinName: "Os occipitale",
    system: "skeletal",
    subsystem: "Cranial Vault",
    region: "head_neck",
    color: "#e2e8f0",
    radiusMm: 10.5,
    points: [
      [-0.044, 1.622, -0.072],
      [0.0, 1.662, -0.086],
      [0.044, 1.622, -0.072],
      [0.024, 1.568, -0.064],
      [0.0, 1.552, -0.048],
      [-0.024, 1.568, -0.064],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Posterior cranial vault & foramen magnum gateway to spinal cord",
    whatItDoes:
      "Forms the curved back wall and rear floor of the skull, cradling the visual occipital lobes and cerebellum, anchoring the powerful trapezius and deep neck extensor muscles, and resting directly atop the C1 atlas vertebra through two smooth occipital condyles.",
    pathwaySummary:
      "Unites with both parietal bones along the inverted-V lambdoid suture, sweeps downward around the large oval foramen magnum where the brainstem becomes the spinal cord, and meets the sphenoid bone anteriorly at the clivus.",
    connectedTo: [
      "bone-parietal-left",
      "bone-parietal-right",
      "bone-temporal-left",
      "bone-temporal-right",
      "bone-sphenoid",
      "bone-vertebra-c1-atlas",
      "cns-cerebrum-occipital",
      "cns-cerebellum",
      "cns-brainstem-medulla",
      "musc-trapezius-left",
      "musc-trapezius-right",
    ],
    clinicalRelevance:
      "Because the occipital condyles sit immediately beside the medulla oblongata and vertebral arteries, severe whiplash or axial blows fracturing the skull base demand immediate cervical collar immobilization.",
    clinicalImpact:
      "Occipital base fractures or swelling inside the tight posterior fossa can compress the cerebellum and medulla at the foramen magnum, threatening automatic breathing and heart-rate control.",
    funFact:
      "The sturdy little knob you can feel right at the back center of your skull is the external occipital protuberance (inion)—the exact anchor point for the nuchal ligament that keeps your head upright all day.",
    researchSectionId: "skeletal-architecture",
    layerDepth: 2,
    shapeKind: "bone",
    sources: [
      {
        title: "Anatomy, Head and Neck, Occipital Bone, Artery, Vein, and Nerve",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK541093/",
      },
      {
        title: "7.2 The Skull",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-2-the-skull",
      },
    ],
  },
  {
    id: "bone-sphenoid",
    name: "Sphenoid Bone",
    latinName: "Os sphenoidale",
    system: "skeletal",
    subsystem: "Cranial Vault",
    region: "head_neck",
    color: "#cbd5e1",
    radiusMm: 8.5,
    points: [
      [-0.056, 1.622, 0.026],
      [-0.032, 1.612, 0.016],
      [0.0, 1.608, 0.012],
      [0.032, 1.612, 0.016],
      [0.056, 1.622, 0.026],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Butterfly-shaped central skull keystone cradling the pituitary gland",
    whatItDoes:
      "Locks every single other cranial bone together across the center of the skull base like a stone arch keystone, cradles the master pituitary gland in its central saddle (sella turcica), and provides precision bony canals for the optic and trigeminal nerves.",
    pathwaySummary:
      "Spans side-to-side from left temple to right temple right behind the eyes and nose, sending lesser and greater wings outward into the rear orbital walls and downward pterygoid plates anchoring deep jaw muscles.",
    connectedTo: [
      "bone-frontal",
      "bone-temporal-left",
      "bone-temporal-right",
      "bone-occipital",
      "bone-zygomatic-left",
      "bone-zygomatic-right",
      "cns-cn2-optic",
      "cns-cn5-trigeminal",
      "art-circle-willis",
    ],
    clinicalRelevance:
      "Neurosurgeons often reach pituitary tumors minimally invasively right through the nose and air-filled sphenoid sinus (transsphenoidal surgery) without ever opening the outer skull vault.",
    clinicalImpact:
      "Fractures cutting across the sphenoid wings or optic canal can compress the optic nerve (causing sudden vision loss) or injure cranial nerves controlling eye movement and facial sensation.",
    funFact:
      "Viewed from above, the sphenoid looks unmistakably like a bat or butterfly with outstretched wings—and it is the only skull bone that directly touches all seven other bones of the cranium.",
    researchSectionId: "skeletal-architecture",
    layerDepth: 2,
    shapeKind: "bone",
    sources: [
      {
        title: "20.5 Circulatory Pathways",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-5-circulatory-pathways",
        note: "Covers sella turcica, optic canal, superior orbital fissure, and foramina.",
      },
      {
        title: "7.2 The Skull",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-2-the-skull",
      },
    ],
  },
  {
    id: "bone-zygomatic-left",
    name: "Left Zygomatic Bone & Arch",
    latinName: "Os zygomaticum et arcus zygomaticus sinister",
    system: "skeletal",
    subsystem: "Facial & Sensory Bones",
    region: "head_neck",
    color: "#e2e8f0",
    radiusMm: 6.2,
    points: [
      [0.068, 1.612, 0.008],
      [0.066, 1.608, 0.036],
      [0.056, 1.608, 0.062],
      [0.042, 1.614, 0.072],
      [0.048, 1.634, 0.062],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Cheekbone buttress protecting eye socket & anchoring masseter",
    whatItDoes:
      "Sculpts the prominent left cheekbone, guards the lower-outer corner of the left eye socket, and forms a sturdy horizontal arch bridge that anchors the powerful masseter chewing muscle while letting the temporalis tendon glide underneath.",
    pathwaySummary:
      "Links the frontal bone above, the maxilla medially, the sphenoid deep inside the orbit, and the temporal bone's zygomatic process posteriorly to complete the left zygomatic arch.",
    connectedTo: [
      "bone-frontal",
      "bone-temporal-left",
      "bone-sphenoid",
      "bone-maxilla",
      "musc-masseter-left",
      "musc-temporalis-left",
    ],
    clinicalRelevance:
      "Direct blows to the cheek frequently create a 'tripod' zygomaticomaxillary complex fracture that flattens cheek contour and can trap eye-moving muscles or pinch the infraorbital nerve, numbing the upper lip.",
    clinicalImpact:
      "A depressed zygomatic arch fracture can physically block the lower jaw's coronoid process from sliding forward, making it painful or impossible to open the mouth wide (trismus).",
    funFact:
      "Chewing force travels upward from your upper molars straight through this cheekbone buttress and into your forehead—a natural triangular truss built straight into the human face.",
    researchSectionId: "skeletal-architecture",
    layerDepth: 2,
    shapeKind: "bone",
    sources: [
      {
        title: "Anatomy, Head and Neck: Basilar Artery",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK459137/",
      },
      {
        title: "7.2 The Skull",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-2-the-skull",
      },
    ],
  },
  {
    id: "bone-zygomatic-right",
    name: "Right Zygomatic Bone & Arch",
    latinName: "Os zygomaticum et arcus zygomaticus dexter",
    system: "skeletal",
    subsystem: "Facial & Sensory Bones",
    region: "head_neck",
    color: "#e2e8f0",
    radiusMm: 6.2,
    points: [
      [-0.068, 1.612, 0.008],
      [-0.066, 1.608, 0.036],
      [-0.056, 1.608, 0.062],
      [-0.042, 1.614, 0.072],
      [-0.048, 1.634, 0.062],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Cheekbone buttress protecting eye socket & anchoring masseter",
    whatItDoes:
      "Forms the right cheekbone prominence and lateral orbital armor while bridging cleanly back to the right temporal bone to support the masseter muscle during forceful biting.",
    pathwaySummary:
      "Connects the right temporal bone posteriorly across the zygomatic arch forward to the right maxilla and upward to the frontal bone's lateral brow pillar.",
    connectedTo: [
      "bone-frontal",
      "bone-temporal-right",
      "bone-sphenoid",
      "bone-maxilla",
      "musc-masseter-right",
      "musc-temporalis-right",
    ],
    clinicalRelevance:
      "Because it forms part of the orbital floor and outer rim, swelling or bone displacement here is always checked carefully for double vision (diplopia) or restricted upward gaze.",
    clinicalImpact:
      "Impact fractures of the right zygomatic arch flatten facial symmetry, bruise the cheek and eyelid, and can impede smooth jaw opening until realigned.",
    funFact:
      "The Greek root 'zygon' means 'yoke'—describing how this compact bone yokes the upper face solidly to the side of the cranium.",
    researchSectionId: "skeletal-architecture",
    layerDepth: 2,
    shapeKind: "bone",
    sources: [
      {
        title: "Anatomy, Head and Neck: Basilar Artery",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK459137/",
      },
      {
        title: "7.2 The Skull",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-2-the-skull",
      },
    ],
  },
  {
    id: "bone-maxilla",
    name: "Maxilla (Upper Jaw)",
    latinName: "Maxilla",
    system: "skeletal",
    subsystem: "Facial & Sensory Bones",
    region: "head_neck",
    color: "#e2e8f0",
    radiusMm: 8.0,
    points: [
      [-0.042, 1.594, 0.056],
      [-0.026, 1.590, 0.076],
      [0.0, 1.592, 0.082],
      [0.026, 1.590, 0.076],
      [0.042, 1.594, 0.056],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Fixed upper dental arch, hard palate roof & maxillary sinus chambers",
    whatItDoes:
      "Unites as a paired central facial bone holding all upper teeth, building the anterior roof of the mouth (hard palate), forming the floor of both eye sockets and sides of the nasal cavity, and housing the largest air-filled paranasal sinuses.",
    pathwaySummary:
      "Meets at the midline beneath the nose, arches laterally to lock onto both zygomatic cheekbones and frontal nasal pillars, and remains immovable against the cranium so the lower jaw can crush food firmly upward against it.",
    connectedTo: [
      "bone-frontal",
      "bone-zygomatic-left",
      "bone-zygomatic-right",
      "bone-mandible",
      "cns-cn5-trigeminal",
      "skin-facial-epidermis",
    ],
    clinicalRelevance:
      "Because the roots of the upper molar teeth sit millimeters below the air-filled maxillary sinuses, sinus congestion often feels like an upper toothache—and severe midface trauma follows classic Le Fort fracture lines across the maxilla.",
    clinicalImpact:
      "Midface fractures across the maxilla misalign the bite (malocclusion), cause brisk nasal or oral bleeding, and can threaten the airway if the upper jaw shifts backward.",
    funFact:
      "Your maxillary sinuses are the largest air pockets in the skull, acting like natural crumple zones that help cushion the brain during direct facial impacts.",
    researchSectionId: "skeletal-architecture",
    layerDepth: 2,
    shapeKind: "bone",
    sources: [
      {
        title: "Anatomy, Head and Neck, Maxilla",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK538527/",
      },
      {
        title: "7.2 The Skull",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-2-the-skull",
      },
    ],
  },
  {
    id: "bone-mandible",
    name: "Mandible (Lower Jaw)",
    latinName: "Mandibula",
    system: "skeletal",
    subsystem: "Facial & Sensory Bones",
    region: "head_neck",
    color: "#e2e8f0",
    radiusMm: 7.8,
    points: [
      [-0.058, 1.594, 0.008],
      [-0.052, 1.558, 0.026],
      [-0.028, 1.550, 0.064],
      [0.0, 1.548, 0.078],
      [0.028, 1.550, 0.064],
      [0.052, 1.558, 0.026],
      [0.058, 1.594, 0.008],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Only freely mobile skull bone — bilateral gliding & hinging TMJ",
    whatItDoes:
      "Serves as the largest, strongest, and only freely movable bone of the skull—anchoring the lower teeth, tongue floor, and powerful chewing muscles to bite, grind food, and articulate clear speech.",
    pathwaySummary:
      "Forms a sturdy U-shaped horseshoe sweeping from the left temporomandibular joint (TMJ) condyle down the vertical ramus, turning forward at the jaw angle along the lower body to the chin (mental protuberance), and climbing symmetrically up to the right TMJ.",
    connectedTo: [
      "bone-temporal-left",
      "bone-temporal-right",
      "bone-maxilla",
      "bone-hyoid",
      "musc-masseter-left",
      "musc-masseter-right",
      "musc-temporalis-left",
      "musc-temporalis-right",
      "cns-cn5-trigeminal",
    ],
    clinicalRelevance:
      "Because the mandible forms a rigid U-shaped ring tethered at both temporal joints, a hard impact to one side often cracks it in two places (like snapping a pretzel). Clicking or soreness in front of the ear reflects temporomandibular joint (TMJ) disorder.",
    clinicalImpact:
      "A displaced mandibular fracture throws the teeth visibly out of alignment, causes severe pain with talking or swallowing, and can injure the inferior alveolar nerve running inside the bone to numb the lower lip and chin.",
    funFact:
      "The temporomandibular joint is both a hinge and a sliding track—the first half of opening your mouth rotates cleanly, and then the jaw condyles actually slide forward along the skull base to open wide for a yawn.",
    researchSectionId: "skeletal-architecture",
    layerDepth: 2,
    shapeKind: "bone",
    sources: [
      {
        title: "Anatomy, Head and Neck, Mandible",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK532292/",
      },
      {
        title: "7.2 The Skull",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-2-the-skull",
      },
    ],
  },
  {
    id: "bone-hyoid",
    name: "Hyoid Bone",
    latinName: "Os hyoideum",
    system: "skeletal",
    subsystem: "Facial & Sensory Bones",
    region: "head_neck",
    color: "#cbd5e1",
    radiusMm: 4.0,
    points: [
      [-0.022, 1.516, 0.016],
      [-0.014, 1.514, 0.034],
      [0.0, 1.513, 0.042],
      [0.014, 1.514, 0.034],
      [0.022, 1.516, 0.016],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Unique floating U-shaped bone suspended entirely by muscles & ligaments",
    whatItDoes:
      "Acts as the suspended mobile foundation for the base of the tongue and upper airway (larynx), rising smoothly upward and forward every time you swallow so the epiglottis seals the windpipe safely shut.",
    pathwaySummary:
      "Hangs freely in the anterior upper neck at the level of vertebra C3, suspended by stylohyoid ligaments from the skull base above and anchored downward to the thyroid cartilage and sternum by strap muscles—touching no other bone directly.",
    connectedTo: [
      "bone-mandible",
      "bone-vertebra-c2-axis",
      "skin-cervical-platysma",
    ],
    clinicalRelevance:
      "Protected deep beneath the overhang of the mandible, hyoid fractures are rare in ordinary falls and strongly indicate direct high-force anterior neck compression or trauma.",
    clinicalImpact:
      "Fracture or swelling around the hyoid causes painful swallowing (dysphagia), voice hoarseness, and potential upper airway compromise requiring urgent ENT assessment.",
    funFact:
      "Out of all 206 bones in the adult human skeleton, the hyoid is the ONLY bone that does not form a direct joint with any other bone—floating completely in a hammock of muscles and ligaments.",
    researchSectionId: "skeletal-architecture",
    layerDepth: 2,
    shapeKind: "bone",
    sources: [
      {
        title: "Anatomy, Head and Neck: Hyoid Bone",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK539726/",
      },
      {
        title: "7.2 The Skull — The Hyoid Bone",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-2-the-skull",
      },
    ],
  },

  /* =========================================================================
   * B. VERTEBRAL COLUMN (9)
   * ========================================================================= */
  {
    id: "bone-vertebra-c1-atlas",
    name: "Atlas (C1 Vertebra)",
    latinName: "Atlas (Vertebra cervicalis I)",
    system: "skeletal",
    subsystem: "Vertebral Column",
    region: "head_neck",
    color: "#e2e8f0",
    radiusMm: 9.0,
    points: [
      [-0.024, 1.540, -0.044],
      [0.0, 1.542, -0.030],
      [0.024, 1.540, -0.044],
      [0.0, 1.539, -0.058],
      [-0.022, 1.540, -0.046],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Ring-shaped 'Yes' nodding joint supporting the entire skull",
    whatItDoes:
      "Cradles the skull's occipital condyles inside two cupped lateral facets to produce the smooth up-and-down 'yes' nodding motion of the head while framing the wide upper spinal canal where the brainstem meets the cervical cord.",
    pathwaySummary:
      "Lacks a vertebral body and spinous process entirely; instead forms a sturdy horizontal bony ring perched between the base of the occipital bone above and the C2 axis below.",
    connectedTo: [
      "bone-occipital",
      "bone-vertebra-c2-axis",
      "cns-brainstem-medulla",
      "cns-spinal-cervical",
      "organ-spine",
    ],
    clinicalRelevance:
      "A vertical blow straight onto the crown of the head (such as diving into shallow water) drives the occipital condyles downward and can burst the C1 ring outward into a classic Jefferson fracture.",
    clinicalImpact:
      "Unstable C1 fractures or tearing of its transverse ligament allow the skull to shift dangerously over the uppermost spinal cord, risking sudden respiratory arrest or quadriplegia.",
    funFact:
      "Named after the mythological Titan who held up the sky, this compact bone supports the entire 4.5 to 5 kilogram globe of your head every waking hour.",
    researchSectionId: "skeletal-architecture",
    layerDepth: 2,
    shapeKind: "bone",
    sources: [
      {
        title: "7.3 The Vertebral Column",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-3-the-vertebral-column",
      },
      {
        title: "7.1 Divisions of the Skeletal System",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-1-divisions-of-the-skeletal-system",
      },
    ],
  },
  {
    id: "bone-vertebra-c2-axis",
    name: "Axis (C2 Vertebra)",
    latinName: "Axis (Vertebra cervicalis II)",
    system: "skeletal",
    subsystem: "Vertebral Column",
    region: "head_neck",
    color: "#e2e8f0",
    radiusMm: 9.2,
    points: [
      [0.0, 1.536, -0.042],
      [0.0, 1.522, -0.045],
      [0.018, 1.520, -0.048],
      [0.0, 1.518, -0.058],
      [-0.018, 1.520, -0.048],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Vertical odontoid peg (dens) powering ~50% of all neck rotation",
    whatItDoes:
      "Sends a tooth-shaped upright peg (the dens or odontoid process) straight up into the front of the C1 atlas ring, creating a precision pivot pin that generates roughly half of all left-to-right 'no' head rotation.",
    pathwaySummary:
      "Sits immediately below C1 and above C3 at the top of the cervical spine, bound tightly to the atlas by the transverse ligament of the atlas so the dens cannot slide backward into the spinal cord.",
    connectedTo: [
      "bone-vertebra-c1-atlas",
      "bone-spine-cervical-c3-c7",
      "cns-spinal-cervical",
      "organ-spine",
    ],
    clinicalRelevance:
      "Falls in older adults or severe hyperextension car crashes can fracture the base of the dens (Type II odontoid fracture) or bilateral C2 arches (hangman's fracture), making careful imaging mandatory after neck trauma.",
    clinicalImpact:
      "Displaced C2 fractures jeopardize the high cervical spinal cord above the phrenic nerve roots (C3–C5), threatening both limb movement and spontaneous breathing.",
    funFact:
      "During embryonic development, the C1 atlas literally 'donated' its vertebral body downward to fuse onto C2—becoming the pivot peg that lets you look effortlessly over both shoulders.",
    researchSectionId: "skeletal-architecture",
    layerDepth: 2,
    shapeKind: "bone",
    sources: [
      {
        title: "7.3 The Vertebral Column",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-3-the-vertebral-column",
      },
      {
        title: "Anatomy, Head and Neck, Dura Mater",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK545301/",
      },
    ],
  },
  {
    id: "bone-spine-cervical-c3-c7",
    name: "Cervical Vertebrae (C3–C7)",
    latinName: "Vertebrae cervicales III–VII",
    system: "skeletal",
    subsystem: "Vertebral Column",
    region: "head_neck",
    color: "#e2e8f0",
    radiusMm: 10.5,
    points: [
      [0.0, 1.506, -0.048],
      [0.0, 1.486, -0.046],
      [0.0, 1.466, -0.049],
      [0.0, 1.446, -0.054],
      [0.0, 1.425, -0.059],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Flexible forward-curved cervical lordosis + vertebral artery tunnels",
    whatItDoes:
      "Stacks five agile neck vertebrae separated by springy intervertebral discs to carry head weight, bend and twist smoothly in every direction, protect the cervical spinal cord, and tunnel both vertebral arteries safely upward through side bone rings (transverse foramina).",
    pathwaySummary:
      "Curves gently forward (cervical lordosis) from C3 below the axis down to the prominent vertebra prominens (C7) at the base of the neck, transitioning into the thoracic spine.",
    connectedTo: [
      "bone-vertebra-c2-axis",
      "bone-spine-thoracic-upper",
      "cns-spinal-cervical",
      "pns-phrenic-left",
      "pns-phrenic-right",
      "pns-brachial-plexus-left",
      "pns-brachial-plexus-right",
      "organ-spine",
    ],
    clinicalRelevance:
      "Because C5–C6 and C6–C7 carry the highest bending motion in the neck, wear-and-tear disc bulges or bone spurs (cervical spondylosis) most commonly pinch C6 or C7 nerve roots here, sending tingling down the shoulder into the thumb or middle finger.",
    clinicalImpact:
      "Severe compression or fracture-dislocation of C3–C7 can injure the cervical cord, weakening arm and hand grip or causing full paralysis below the injured segment.",
    funFact:
      "Tilt your chin down and run a fingertip down the back of your neck—the first prominent bony bump you hit right where your neck meets your shoulders is the long spinous process of vertebra C7.",
    researchSectionId: "skeletal-architecture",
    layerDepth: 2,
    shapeKind: "bone",
    sources: [
      {
        title: "7.3 The Vertebral Column",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-3-the-vertebral-column",
      },
      {
        title: "Anatomy, Head and Neck, Cervical Spine",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK557516/",
      },
    ],
  },
  {
    id: "bone-spine-thoracic-upper",
    name: "Upper Thoracic Vertebrae (T1–T4)",
    latinName: "Vertebrae thoracicae I–IV",
    system: "skeletal",
    subsystem: "Vertebral Column",
    region: "spine_trunk",
    color: "#e2e8f0",
    radiusMm: 11.5,
    points: [
      [0.0, 1.418, -0.060],
      [0.0, 1.396, -0.065],
      [0.0, 1.372, -0.069],
      [0.0, 1.346, -0.073],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Rib-braced upper back column anchoring ribs 1–4 & T1–T4 nerve exits",
    whatItDoes:
      "Transitions the mobile neck into the heavily braced thoracic cage, providing dual costal facets on every vertebra to hinge ribs 1 through 4 while protecting the upper thoracic spinal cord and sympathetic nerve origins.",
    pathwaySummary:
      "Sweeps slightly backward from C7/T1 down to the T4 level (horizontal plane of the sternal angle and aortic arch), anchored tightly by overlapping downward-pointing spinous processes.",
    connectedTo: [
      "bone-spine-cervical-c3-c7",
      "bone-spine-thoracic-mid",
      "bone-rib-1-left",
      "bone-rib-1-right",
      "bone-rib-4-left",
      "bone-rib-4-right",
      "cns-spinal-thoracic",
      "organ-spine",
    ],
    clinicalRelevance:
      "Because the upper ribcage and sternum brace T1–T4 like a rigid box, fractures here require tremendous trauma—making upper thoracic spine fractures a red flag for associated chest or aortic injury.",
    clinicalImpact:
      "Spinal cord compression at T1–T4 spares arm strength (except minor hand muscle fibers at T1) but causes leg paralysis, trunk numbness below the upper chest, and impaired sympathetic regulation.",
    funFact:
      "Every thoracic vertebra carries tiny smooth polishing facets on both its body and side wings so each rib can hinge smoothly in two places simultaneously every time you breathe.",
    researchSectionId: "skeletal-architecture",
    layerDepth: 2,
    shapeKind: "bone",
    sources: [
      {
        title: "7.3 The Vertebral Column",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-3-the-vertebral-column",
      },
      {
        title: "Anatomy, Back, Thoracic Vertebrae",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK459153/",
      },
    ],
  },
  {
    id: "bone-spine-thoracic-mid",
    name: "Mid-Thoracic Vertebrae (T5–T8)",
    latinName: "Vertebrae thoracicae V–VIII",
    system: "skeletal",
    subsystem: "Vertebral Column",
    region: "spine_trunk",
    color: "#e2e8f0",
    radiusMm: 12.2,
    points: [
      [0.0, 1.335, -0.074],
      [0.0, 1.304, -0.077],
      [0.0, 1.272, -0.078],
      [0.0, 1.240, -0.076],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Peak posterior thoracic kyphosis curve supporting ribs 5–8",
    whatItDoes:
      "Forms the deepest part of the natural outward thoracic curve (kyphosis), carving spacious posterior room for the heart and lungs while anchoring the widest middle ribs (5–8) and the rhomboid and trapezius posture muscles.",
    pathwaySummary:
      "Stacks heart-shaped vertebral bodies from T5 through T8 directly behind the heart, esophagus, and descending thoracic aorta, with steeply shingled spinous processes restricting backward hyperextension.",
    connectedTo: [
      "bone-spine-thoracic-upper",
      "bone-spine-thoracic-lower",
      "bone-rib-5-left",
      "bone-rib-5-right",
      "bone-rib-8-left",
      "bone-rib-8-right",
      "cns-spinal-thoracic",
      "organ-spine",
    ],
    clinicalRelevance:
      "The mid-thoracic spine is the most common zone for osteoporotic anterior wedge compression fractures in older adults, gradually deepening upper-back rounding (hyperkyphosis) and trimming standing height.",
    clinicalImpact:
      "Multiple mid-thoracic wedge fractures cause chronic mid-back pain and hunched posture that can crowd the lungs and reduce deep breathing volume; cord compression here causes trunk and leg paralysis.",
    funFact:
      "Thoracic spinous processes angle downward so steeply—overlapping like roof shingles—that they physically block you from bending your mid-back far backward while still permitting smooth twisting.",
    researchSectionId: "skeletal-architecture",
    layerDepth: 2,
    shapeKind: "bone",
    sources: [
      {
        title: "7.3 The Vertebral Column",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-3-the-vertebral-column",
      },
      {
        title: "Anatomy, Back, Thoracic Vertebrae",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK459153/",
      },
    ],
  },
  {
    id: "bone-spine-thoracic-lower",
    name: "Lower Thoracic Vertebrae (T9–T12)",
    latinName: "Vertebrae thoracicae IX–XII",
    system: "skeletal",
    subsystem: "Vertebral Column",
    region: "spine_trunk",
    color: "#e2e8f0",
    radiusMm: 13.0,
    points: [
      [0.0, 1.228, -0.075],
      [0.0, 1.198, -0.071],
      [0.0, 1.168, -0.067],
      [0.0, 1.138, -0.062],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Thoracolumbar biomechanical transition anchoring floating ribs & diaphragm",
    whatItDoes:
      "Broadens progressively into thick weight-bearing blocks that anchor the lower false and floating ribs (9–12) plus the muscular rear pillars (crura) of the breathing diaphragm, transitioning from the stiff rib-braced chest to the flexible lumbar back.",
    pathwaySummary:
      "Curves forward out of thoracic kyphosis from T9 down to T12, shielding the tightly packed lumbosacral enlargement of the spinal cord tucked inside the T10–L1 vertebral canal.",
    connectedTo: [
      "bone-spine-thoracic-mid",
      "bone-spine-lumbar-l1-l5",
      "bone-rib-11-left",
      "bone-rib-11-right",
      "bone-rib-12-left",
      "bone-rib-12-right",
      "musc-diaphragm",
      "cns-spinal-lumbar",
      "organ-spine",
    ],
    clinicalRelevance:
      "Because stiff rib-locked thoracic segments meet the freely bending lumbar spine right at T11–L2 (the thoracolumbar junction), this zone absorbs enormous bending stress and accounts for the majority of traumatic spine fractures.",
    clinicalImpact:
      "Burst fractures at T12–L1 can push bone fragments backward into the conus medullaris (tip of the spinal cord), risking sudden leg weakness and bowel/bladder dysfunction.",
    funFact:
      "Vertebra T12 is a true anatomical hybrid: its upper joints look like thoracic twisting joints, while its lower joints rotate to match lumbar forward-bending joints.",
    researchSectionId: "skeletal-architecture",
    layerDepth: 2,
    shapeKind: "bone",
    sources: [
      {
        title: "7.3 The Vertebral Column",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-3-the-vertebral-column",
      },
      {
        title: "Anatomy, Back, Thoracic Vertebrae",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK459153/",
      },
    ],
  },
  {
    id: "bone-spine-lumbar-l1-l5",
    name: "Lumbar Vertebrae (L1–L5)",
    latinName: "Vertebrae lumbales I–V",
    system: "skeletal",
    subsystem: "Vertebral Column",
    region: "spine_trunk",
    color: "#e2e8f0",
    radiusMm: 15.0,
    points: [
      [0.0, 1.126, -0.059],
      [0.0, 1.092, -0.053],
      [0.0, 1.056, -0.049],
      [0.0, 1.020, -0.050],
      [0.0, 0.986, -0.055],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Thickest weight-bearing vertebrae & shock-absorbing lumbar lordosis",
    whatItDoes:
      "Carries the full weight of the head, arms, and torso on massive kidney-shaped bone blocks separated by thick fibrous-gel intervertebral discs, permitting strong forward and backward bending while protecting the trailing cauda equina nerve roots.",
    pathwaySummary:
      "Forms an inward-bowing lower-back arch (lumbar lordosis) from L1 below T12 down to L5 resting at an angled joint (lumbosacral promontory) atop the sacrum, right behind the abdominal aorta and inferior vena cava.",
    connectedTo: [
      "bone-spine-thoracic-lower",
      "bone-sacrum",
      "cns-spinal-lumbar",
      "cns-cauda-equina",
      "musc-erector-spinae-left",
      "musc-erector-spinae-right",
      "musc-iliopsoas-left",
      "musc-iliopsoas-right",
      "organ-spine",
    ],
    clinicalRelevance:
      "The L4–L5 and L5–S1 discs endure the highest compressive load in the entire body, making them the most common sites of disc herniation pinching sciatic nerve roots and causing shooting leg pain (sciatica).",
    clinicalImpact:
      "Lumbar disc rupture or bony spinal stenosis narrows the space around exiting lumbar and sacral roots, causing lower-back pain, shooting leg pain, foot drop, or—in massive central compression—emergency cauda equina syndrome.",
    funFact:
      "When you bend straight over with straight knees to lift a heavy box, lever forces multiply the load on your L5 disc to several times your entire body weight—which is why bending your knees keeps your lumbar discs far safer.",
    researchSectionId: "skeletal-architecture",
    layerDepth: 2,
    shapeKind: "bone",
    sources: [
      {
        title: "Anatomy, Back, Lumbar Spine",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK557616/",
      },
      {
        title: "7.3 The Vertebral Column",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-3-the-vertebral-column",
      },
    ],
  },
  {
    id: "bone-sacrum",
    name: "Sacrum",
    latinName: "Os sacrum",
    system: "skeletal",
    subsystem: "Vertebral Column",
    region: "abdomen_pelvis",
    color: "#e2e8f0",
    radiusMm: 16.0,
    points: [
      [0.0, 0.980, -0.056],
      [0.0, 0.958, -0.068],
      [0.0, 0.934, -0.076],
      [0.0, 0.912, -0.078],
      [0.0, 0.896, -0.076],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "5 fused sacral vertebrae wedged tightly between the two hip bones",
    whatItDoes:
      "Acts as the triangular structural keystone transferring all upper-body load from the spine smoothly outward through both sacroiliac joints into the pelvic ring and legs, while channeling sacral nerves through paired bony openings to the legs and pelvic floor.",
    pathwaySummary:
      "Curves backward and downward from the L5 lumbosacral junction to the tailbone (coccyx), wedged tightly between the left and right iliac wings by some of the strongest ligaments in the human body.",
    connectedTo: [
      "bone-spine-lumbar-l1-l5",
      "bone-coccyx",
      "bone-ilium-left",
      "bone-ilium-right",
      "cns-cauda-equina",
      "pns-sciatic-left",
      "pns-sciatic-right",
      "musc-gluteus-maximus-left",
      "musc-gluteus-maximus-right",
    ],
    clinicalRelevance:
      "Inflammation or mechanical strain at the sacroiliac (SI) joints produces deep buttock and low-back aching; insufficiency fractures of the sacrum can occur silently in severe osteoporosis.",
    clinicalImpact:
      "High-energy sacral fractures splitting the sacral nerve canals can damage S2–S4 roots, causing saddle numbness, pelvic instability, and impaired bladder or bowel control.",
    funFact:
      "Children actually have five separate sacral vertebrae separated by tiny cartilage discs that gradually fuse together throughout adolescence and finish locking into one solid triangular bone in the mid-twenties.",
    researchSectionId: "skeletal-architecture",
    layerDepth: 2,
    shapeKind: "bone",
    sources: [
      {
        title: "Neuroanatomy, Fourth Ventricle",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK546577/",
      },
      {
        title: "7.3 The Vertebral Column",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-3-the-vertebral-column",
      },
    ],
  },
  {
    id: "bone-coccyx",
    name: "Coccyx (Tailbone)",
    latinName: "Os coccygis",
    system: "skeletal",
    subsystem: "Vertebral Column",
    region: "abdomen_pelvis",
    color: "#cbd5e1",
    radiusMm: 6.0,
    points: [
      [0.0, 0.896, -0.076],
      [0.0, 0.884, -0.075],
      [0.0, 0.874, -0.071],
      [0.0, 0.866, -0.065],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "3–5 tiny fused terminal vertebrae anchoring the pelvic floor sling",
    whatItDoes:
      "Completes the base of the spine as an important tripod sitting support alongside both sit-bones and serves as the rear attachment anchor for pelvic floor muscles, ligaments, and the gluteus maximus.",
    pathwaySummary:
      "Articulates with the lower tip of the sacrum at the sacrococcygeal joint and curves gently downward and slightly forward beneath the pelvic outlet.",
    connectedTo: [
      "bone-sacrum",
      "skin-pelvic-gluteal",
      "musc-gluteus-maximus-left",
      "musc-gluteus-maximus-right",
    ],
    clinicalRelevance:
      "Falling hard backward onto ice or stairs commonly bruises or cracks the tailbone (coccydynia), causing sharp pain whenever sitting back or rising from a chair.",
    clinicalImpact:
      "A fractured or dislocated coccyx makes leaning backward while seated intensely painful for weeks, though it usually heals smoothly with cushioned offloading without surgical repair.",
    funFact:
      "Its name comes from the Greek word for 'cuckoo'—early anatomists thought the curved tiny bones stacked together looked just like the curved beak of a cuckoo bird.",
    researchSectionId: "skeletal-architecture",
    layerDepth: 2,
    shapeKind: "bone",
    sources: [
      {
        title: "6.1 The Functions of the Skeletal System",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/6-1-the-functions-of-the-skeletal-system",
      },
      {
        title: "7.3 The Vertebral Column",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-3-the-vertebral-column",
      },
    ],
  },

  /* =========================================================================
   * C. STERNUM (3) — Paired 24 ribs appended via buildPairedRibStructures()
   * ========================================================================= */
  {
    id: "bone-sternum-manubrium",
    name: "Manubrium of Sternum",
    latinName: "Manubrium sterni",
    system: "skeletal",
    subsystem: "Thoracic Cage",
    region: "thorax",
    color: "#e2e8f0",
    radiusMm: 12.0,
    points: [
      [0.0, 1.412, 0.078],
      [0.0, 1.396, 0.086],
      [0.0, 1.380, 0.093],
      [0.0, 1.370, 0.096],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Broad upper breastbone shield anchoring both collarbones & rib 1",
    whatItDoes:
      "Forms the wide shield-shaped top segment of the breastbone—providing the ONLY bony joint linking the arms and shoulder girdle to the central skeleton (at both sternoclavicular joints) while guarding the aortic arch, trachea, and brachiocephalic veins behind it.",
    pathwaySummary:
      "Begins at the U-shaped jugular (suprasternal) notch at the base of the throat, accepts both clavicles and the first ribs laterally, and tilts subtly forward to meet the sternal body at the palpable sternal angle (T4/T5 level).",
    connectedTo: [
      "bone-sternum-body",
      "bone-clavicle-left",
      "bone-clavicle-right",
      "bone-rib-1-left",
      "bone-rib-1-right",
      "bone-rib-2-left",
      "bone-rib-2-right",
      "musc-scm-left",
      "musc-scm-right",
      "vein-brachiocephalic-left",
    ],
    clinicalRelevance:
      "The subtle horizontal ridge where the manubrium meets the sternal body (sternal angle) sits directly level with the 2nd rib, the tracheal split, and the aortic arch—making it one of medicine's most reliable chest landmarks.",
    clinicalImpact:
      "High-energy steering-wheel impact fracturing the manubrium signals severe anterior chest deceleration and prompts immediate evaluation of the heart, aorta, and great vessels behind it.",
    funFact:
      "In Latin, 'manubrium' means 'sword handle'—because ancient anatomists pictured the sternum as a Roman gladius dagger: manubrium handle, flat body blade, and pointed xiphoid tip.",
    researchSectionId: "skeletal-architecture",
    layerDepth: 2,
    shapeKind: "bone",
    sources: [
      {
        title: "7.4 The Thoracic Cage",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-4-the-thoracic-cage",
      },
      {
        title: "Anatomy, Thorax, Sternum",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK541141/",
      },
    ],
  },
  {
    id: "bone-sternum-body",
    name: "Sternal Body (Gladiolus)",
    latinName: "Corpus sterni",
    system: "skeletal",
    subsystem: "Thoracic Cage",
    region: "thorax",
    color: "#e2e8f0",
    radiusMm: 11.5,
    points: [
      [0.0, 1.370, 0.096],
      [0.0, 1.338, 0.101],
      [0.0, 1.304, 0.104],
      [0.0, 1.272, 0.103],
      [0.0, 1.242, 0.101],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Central anterior chest armor, CPR compression target & lifelong red marrow",
    whatItDoes:
      "Anchors the costal cartilages of true ribs 2 through 7 along its notched side borders, provides medial leverage for both pectoralis major muscles, protects the heart directly behind it, and continues producing fresh red blood cells inside its spongy core throughout adult life.",
    pathwaySummary:
      "Descends straight down the anterior midline of the chest from the sternal angle (T4/T5) to the xiphisternal junction (T9), forming the front pillar of the thoracic cage.",
    connectedTo: [
      "bone-sternum-manubrium",
      "bone-sternum-xiphoid",
      "bone-rib-2-left",
      "bone-rib-2-right",
      "bone-rib-5-left",
      "bone-rib-5-right",
      "organ-heart",
      "organ-ribcage",
      "musc-pec-major-left",
      "musc-pec-major-right",
    ],
    clinicalRelevance:
      "During CPR, rescuers place the heel of the hand right over the lower half of the sternal body to compress the heart rhythmically against the spine without snapping the fragile xiphoid tip below. Cardiac surgeons split this bone cleanly down the middle (median sternotomy) to access the heart.",
    clinicalImpact:
      "A displaced sternal body fracture causes intense pain with every breath or arm movement and raises concern for blunt cardiac bruising (myocardial contusion) immediately behind it.",
    funFact:
      "Even as adult limb bones turn mostly into yellow fat marrow, your flat sternum keeps actively manufacturing new red blood cells, platelets, and white blood cells for your entire lifespan.",
    researchSectionId: "skeletal-architecture",
    layerDepth: 2,
    shapeKind: "bone",
    organShape: {
      kind: "sternum",
      center: [0.0, 1.318, 0.096],
      scale: [0.022, 0.090, 0.010],
    },
    sources: [
      {
        title: "7.4 The Thoracic Cage",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-4-the-thoracic-cage",
      },
      {
        title: "Anatomy, Thorax, Sternum",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK541141/",
      },
    ],
  },
  {
    id: "bone-sternum-xiphoid",
    name: "Xiphoid Process",
    latinName: "Processus xiphoideus",
    system: "skeletal",
    subsystem: "Thoracic Cage",
    region: "thorax",
    color: "#cbd5e1",
    radiusMm: 6.5,
    points: [
      [0.0, 1.242, 0.101],
      [0.0, 1.225, 0.099],
      [0.0, 1.208, 0.095],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Lower sword-tip landmark anchoring diaphragm & rectus abdominis",
    whatItDoes:
      "Forms the small lower tip of the breastbone—serving as an anterior attachment point for the breathing diaphragm, the top of the rectus abdominis muscle, and the midline fibrous linea alba of the abdominal wall.",
    pathwaySummary:
      "Projects downward from the inferior border of the sternal body at roughly the T9–T10 vertebral plane, beginning as flexible hyaline cartilage in youth and gradually ossifying into bone by middle adulthood.",
    connectedTo: [
      "bone-sternum-body",
      "bone-rib-7-left",
      "bone-rib-7-right",
      "musc-diaphragm",
      "musc-rectus-abdominis",
      "organ-liver",
    ],
    clinicalRelevance:
      "CPR trainers emphasize staying clearly above the xiphoid process—pressing straight down onto this small tip can snap it inward toward the underlying left lobe of the liver.",
    clinicalImpact:
      "Direct impact fracturing the xiphoid process causes sharp epigastric tenderness worsened by coughing or sit-ups, and an inward displaced tip risks irritating or bruising the liver underneath.",
    funFact:
      "Some perfectly healthy adults feel a small firm lump right at the bottom center of their ribcage when they lose weight—often discovering their own completely normal xiphoid process for the first time.",
    researchSectionId: "skeletal-architecture",
    layerDepth: 2,
    shapeKind: "bone",
    sources: [
      {
        title: "Anatomy, Thorax, Sternum",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK541141/",
      },
      {
        title: "7.4 The Thoracic Cage",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-4-the-thoracic-cage",
      },
    ],
  },

  /* =========================================================================
   * D. SHOULDER GIRDLE & UPPER LIMB (12)
   * ========================================================================= */
  {
    id: "bone-clavicle-left",
    name: "Left Clavicle (Collarbone)",
    latinName: "Clavicula sinistra",
    system: "skeletal",
    subsystem: "Shoulder Girdle",
    region: "upper_limb",
    color: "#e2e8f0",
    radiusMm: 6.8,
    points: [
      [0.018, 1.408, 0.080],
      [0.058, 1.416, 0.086],
      [0.106, 1.422, 0.072],
      [0.152, 1.426, 0.040],
      [0.190, 1.428, 0.004],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Double-curved S-strut holding the left shoulder wide off the ribcage",
    whatItDoes:
      "Acts like a sturdy horizontal crane boom holding the left shoulder joint cleanly away from the ribcage so the arm can swing freely overhead, while transmitting pushing forces from the hand safely into the sternum and sheltering the subclavian vessels and brachial plexus beneath its curve.",
    pathwaySummary:
      "Sweeps laterally from the left sternoclavicular joint on the manubrium—bowing anteriorly over its inner two-thirds to clear major neck vessels, then curving posteriorly in its outer third to meet the acromion of the scapula.",
    connectedTo: [
      "bone-sternum-manubrium",
      "bone-scapula-left",
      "musc-pec-major-left",
      "musc-deltoid-left",
      "musc-trapezius-left",
      "musc-scm-left",
      "art-subclavian-left",
      "vein-subclavian-left",
    ],
    clinicalRelevance:
      "The clavicle is the single most commonly fractured bone in children and cyclists—typically snapping right at the weak junction between its anterior and posterior S-curves after falling onto an outstretched arm or outer shoulder.",
    clinicalImpact:
      "A broken left clavicle causes the shoulder to droop forward and inward under arm weight, produces sharp pain with any lifting, and occasionally threatens the subclavian vessels or lung apex if shards displace sharply.",
    funFact:
      "The clavicle holds two developmental records: it is the very first bone in the human skeleton to begin hardening in the womb (week 5) and one of the very last to finish fusing (around age 22–25).",
    researchSectionId: "skeletal-architecture",
    layerDepth: 2,
    shapeKind: "bone",
    organShape: {
      kind: "clavicle",
      center: [0.104, 1.420, 0.056],
      scale: [0.088, 0.012, 0.022],
    },
    sources: [
      {
        title: "8.1 The Pectoral Girdle",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-1-the-pectoral-girdle",
      },
      {
        title: "Anatomy, Shoulder and Upper Limb, Clavicle",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK525990/",
      },
    ],
  },
  {
    id: "bone-clavicle-right",
    name: "Right Clavicle (Collarbone)",
    latinName: "Clavicula dextra",
    system: "skeletal",
    subsystem: "Shoulder Girdle",
    region: "upper_limb",
    color: "#e2e8f0",
    radiusMm: 6.8,
    points: [
      [-0.018, 1.408, 0.080],
      [-0.058, 1.416, 0.086],
      [-0.106, 1.422, 0.072],
      [-0.152, 1.426, 0.040],
      [-0.190, 1.428, 0.004],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Double-curved S-strut holding the right shoulder wide off the ribcage",
    whatItDoes:
      "Braces the right shoulder joint out to the side so the right arm gains maximum reach and throwing torque, routes shock from falls away from the neck, and arches protectively over the right subclavian vessels and brachial plexus.",
    pathwaySummary:
      "Extends horizontally in a graceful S-curve from the right sternoclavicular joint out to the acromioclavicular (AC) joint atop the right shoulder blade.",
    connectedTo: [
      "bone-sternum-manubrium",
      "bone-scapula-right",
      "musc-pec-major-right",
      "musc-deltoid-right",
      "musc-trapezius-right",
      "musc-scm-right",
      "art-subclavian-right",
      "vein-subclavian-right",
    ],
    clinicalRelevance:
      "Landing straight on the tip of the shoulder can tear the ligaments locking the outer clavicle to the scapula, causing a 'shoulder separation' (AC joint sprain) with a visible step-off bump at the outer collarbone.",
    clinicalImpact:
      "Fracture or AC separation of the right clavicle removes the shoulder's horizontal brace, causing painful forward collapse of the shoulder and severe weakness when lifting or reaching across the chest.",
    funFact:
      "The word 'clavicle' comes from the Latin 'clavicula' meaning 'little key'—because the bone gently rotates along its own long axis like turning a key in a lock whenever you raise your arm overhead.",
    researchSectionId: "skeletal-architecture",
    layerDepth: 2,
    shapeKind: "bone",
    organShape: {
      kind: "clavicle",
      center: [-0.104, 1.420, 0.056],
      scale: [0.088, 0.012, 0.022],
    },
    sources: [
      {
        title: "8.1 The Pectoral Girdle",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-1-the-pectoral-girdle",
      },
      {
        title: "Anatomy, Shoulder and Upper Limb, Clavicle",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK525990/",
      },
    ],
  },
  {
    id: "bone-scapula-left",
    name: "Left Scapula (Shoulder Blade)",
    latinName: "Scapula sinistra",
    system: "skeletal",
    subsystem: "Shoulder Girdle",
    region: "upper_limb",
    color: "#e2e8f0",
    radiusMm: 9.0,
    points: [
      [0.068, 1.402, -0.084],
      [0.072, 1.288, -0.092],
      [0.146, 1.345, -0.074],
      [0.194, 1.416, -0.014],
      [0.184, 1.430, -0.008],
      [0.118, 1.392, -0.086],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Gliding triangular platform + shallow glenoid shoulder socket",
    whatItDoes:
      "Glides smoothly over the back of ribs 2 through 7 like a floating crane mount—anchoring 17 distinct shoulder and back muscles, rotating upward to unlock overhead arm reach, and holding the shallow pear-shaped glenoid socket for the humerus.",
    pathwaySummary:
      "Rests against the posterior left ribcage with a raised rear ridge (scapular spine) climbing outward into the acromion roof over the shoulder joint and a front finger-like coracoid hook anchoring the pectoralis minor and biceps short head.",
    connectedTo: [
      "bone-clavicle-left",
      "bone-humerus-left",
      "musc-trapezius-left",
      "musc-rhomboids-left",
      "musc-serratus-anterior-left",
      "musc-deltoid-left",
      "musc-rotator-cuff-left",
      "musc-pec-minor-left",
    ],
    clinicalRelevance:
      "Because it glides entirely via muscles rather than a bony rib joint, weakness of the serratus anterior nerve (long thoracic nerve) lets the inner edge pop backward off the ribcage—a striking sign called 'winged scapula.'",
    clinicalImpact:
      "Scapular fractures require heavy direct back impact and severely limit overhead arm lifting; even without a break, poor scapular glide triggers painful rotator cuff impingement.",
    funFact:
      "Every time you lift your arm straight overhead, only two-thirds of the motion happens at the ball-and-socket joint—the remaining full third comes from your shoulder blade rotating smoothly across your ribs.",
    researchSectionId: "skeletal-architecture",
    layerDepth: 2,
    shapeKind: "bone",
    organShape: {
      kind: "scapula",
      center: [0.122, 1.355, -0.076],
      scale: [0.062, 0.076, 0.022],
    },
    sources: [
      {
        title: "8.1 The Pectoral Girdle",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-1-the-pectoral-girdle",
      },
      {
        title: "Anatomy, Thorax, Scapula",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK538319/",
      },
    ],
  },
  {
    id: "bone-scapula-right",
    name: "Right Scapula (Shoulder Blade)",
    latinName: "Scapula dextra",
    system: "skeletal",
    subsystem: "Shoulder Girdle",
    region: "upper_limb",
    color: "#e2e8f0",
    radiusMm: 9.0,
    points: [
      [-0.068, 1.402, -0.084],
      [-0.072, 1.288, -0.092],
      [-0.146, 1.345, -0.074],
      [-0.194, 1.416, -0.014],
      [-0.184, 1.430, -0.008],
      [-0.118, 1.392, -0.086],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Gliding triangular platform + shallow glenoid shoulder socket",
    whatItDoes:
      "Forms the dynamic right shoulder platform, uniting the clavicle and humerus while giving 17 shoulder, arm, and back muscles broad mechanical leverage for pulling, pushing, throwing, and overhead reach.",
    pathwaySummary:
      "Covers the posterior right ribs 2–7, sweeping laterally into the glenoid cavity and acromion cap while projecting the coracoid process anteriorly under the outer clavicle.",
    connectedTo: [
      "bone-clavicle-right",
      "bone-humerus-right",
      "musc-trapezius-right",
      "musc-rhomboids-right",
      "musc-serratus-anterior-right",
      "musc-deltoid-right",
      "musc-rotator-cuff-right",
      "musc-pec-minor-right",
    ],
    clinicalRelevance:
      "Heavily padded by thick back and rotator cuff muscles, the scapula rarely breaks—so when a scapular fracture appears on X-ray, emergency teams always search closely for hidden lung or rib injuries.",
    clinicalImpact:
      "Loss of coordinated scapular control destabilizes the shallow glenoid socket, causing shoulder fatigue, pinching pain when lifting overhead, and reduced throwing power.",
    funFact:
      "Your shoulder socket is shaped more like a golf tee than a deep cup—trading deep bony lock-in for extraordinary 360-degree arm mobility while relying on your rotator cuff muscles to keep the ball centered.",
    researchSectionId: "skeletal-architecture",
    layerDepth: 2,
    shapeKind: "bone",
    organShape: {
      kind: "scapula",
      center: [-0.122, 1.355, -0.076],
      scale: [0.062, 0.076, 0.022],
    },
    sources: [
      {
        title: "8.1 The Pectoral Girdle",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-1-the-pectoral-girdle",
      },
      {
        title: "Anatomy, Thorax, Scapula",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK538319/",
      },
    ],
  },
  {
    id: "bone-humerus-left",
    name: "Left Humerus",
    latinName: "Humerus sinister",
    system: "skeletal",
    subsystem: "Upper Limb & Hand",
    region: "upper_limb",
    color: "#e2e8f0",
    radiusMm: 10.5,
    points: [
      [0.202, 1.416, -0.008],
      [0.214, 1.368, -0.008],
      [0.230, 1.298, -0.007],
      [0.246, 1.224, -0.007],
      [0.260, 1.158, -0.006],
      [0.268, 1.110, -0.006],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Primary upper-arm lever connecting shoulder ball-and-socket to elbow hinge",
    whatItDoes:
      "Forms the single long bone of the left upper arm—connecting the shoulder's multiaxial ball-and-socket joint down to the precision elbow hinge while anchoring the deltoid, pectoralis major, latissimus dorsi, rotator cuff, biceps, and triceps.",
    pathwaySummary:
      "Begins at the smooth hemispherical humeral head inside the left glenoid socket, descends through the surgical neck and midshaft spiral radial groove, and flares at the elbow into medial and lateral epicondyles plus the spool-like trochlea and capitulum.",
    connectedTo: [
      "bone-scapula-left",
      "bone-radius-left",
      "bone-ulna-left",
      "musc-deltoid-left",
      "musc-rotator-cuff-left",
      "musc-biceps-brachii-left",
      "musc-triceps-brachii-left",
      "pns-radial-left",
      "pns-ulnar-left",
      "art-brachial-left",
    ],
    clinicalRelevance:
      "Three major nerves hug three distinct spots on the humerus: the axillary nerve wraps the surgical neck, the radial nerve spirals around the midshaft groove, and the ulnar nerve glides right behind the inner elbow epicondyle.",
    clinicalImpact:
      "A midshaft left humerus fracture can bruise or stretch the radial nerve hugging the bone, producing sudden wrist drop and inability to lift the left fingers straight.",
    funFact:
      "The narrow zone just below the shoulder ball is called the 'surgical neck'—not because surgeons built it, but because it breaks far more often than the tiny 'anatomical neck' right next to the joint cartilage.",
    researchSectionId: "skeletal-architecture",
    layerDepth: 2,
    shapeKind: "bone",
    organShape: {
      kind: "humerus",
      center: [0.236, 1.264, -0.007],
      scale: [0.018, 0.155, 0.018],
    },
    sources: [
      {
        title: "8.2 Bones of the Upper Limb",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-2-bones-of-the-upper-limb",
      },
      {
        title: "Anatomy, Shoulder and Upper Limb, Humerus",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK534821/",
      },
    ],
  },
  {
    id: "bone-humerus-right",
    name: "Right Humerus",
    latinName: "Humerus dexter",
    system: "skeletal",
    subsystem: "Upper Limb & Hand",
    region: "upper_limb",
    color: "#e2e8f0",
    radiusMm: 10.5,
    points: [
      [-0.202, 1.416, -0.008],
      [-0.214, 1.368, -0.008],
      [-0.230, 1.298, -0.007],
      [-0.246, 1.224, -0.007],
      [-0.260, 1.158, -0.006],
      [-0.268, 1.110, -0.006],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Primary upper-arm lever connecting shoulder ball-and-socket to elbow hinge",
    whatItDoes:
      "Acts as the main structural beam of the right upper arm, channeling shoulder torque down into the elbow and hand while carrying the bicipital groove pulley for the biceps long head tendon.",
    pathwaySummary:
      "Articulates proximally with the right scapula's glenoid cavity, runs downward and slightly outward along the arm axis, and locks distally onto both the ulna (hinge) and radius (pivot).",
    connectedTo: [
      "bone-scapula-right",
      "bone-radius-right",
      "bone-ulna-right",
      "musc-deltoid-right",
      "musc-rotator-cuff-right",
      "musc-biceps-brachii-right",
      "musc-triceps-brachii-right",
      "pns-radial-right",
      "pns-ulnar-right",
      "art-brachial-right",
    ],
    clinicalRelevance:
      "Overuse of forearm extensor tendons attaching to the outer (lateral) humeral epicondyle causes 'tennis elbow,' while flexor overuse on the inner (medial) epicondyle causes 'golfer's elbow.'",
    clinicalImpact:
      "Fractures near the right elbow (supracondylar) threaten the brachial artery and median nerve running right in front of the bone, demanding urgent pulse and finger-movement checks.",
    funFact:
      "In the anatomical standing pose, your forearm angles slightly outward away from your hips—a built-in 'carrying angle' formed by the tilted lower end of the humerus so your hands clear your hips effortlessly while carrying groceries.",
    researchSectionId: "skeletal-architecture",
    layerDepth: 2,
    shapeKind: "bone",
    organShape: {
      kind: "humerus",
      center: [-0.236, 1.264, -0.007],
      scale: [0.018, 0.155, 0.018],
    },
    sources: [
      {
        title: "8.2 Bones of the Upper Limb",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-2-bones-of-the-upper-limb",
      },
      {
        title: "Anatomy, Shoulder and Upper Limb, Humerus",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK534821/",
      },
    ],
  },
  {
    id: "bone-radius-left",
    name: "Left Radius",
    latinName: "Radius sinister",
    system: "skeletal",
    subsystem: "Upper Limb & Hand",
    region: "upper_limb",
    color: "#e2e8f0",
    radiusMm: 7.2,
    points: [
      [0.2655, 1.0995, -0.002],
      [0.284, 1.046, 0.006],
      [0.310, 0.984, 0.014],
      [0.326, 0.920, 0.018],
      [0.340, 0.858, 0.022],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Rotating lateral forearm bone driving palm-up / palm-down pronation-supination",
    whatItDoes:
      "Serves as the rotating thumb-side forearm bone—spinning smoothly on its disc-shaped top head to cross cleanly over the ulna when you turn your palm downward (pronation) and carrying roughly 80% of wrist load straight from the hand.",
    pathwaySummary:
      "Runs laterally along the thumb side of the left forearm from the outer elbow capitulum down to its broad wrist platform articulating with the scaphoid and lunate carpal bones, linked to the ulna by a tough fibrous interosseous membrane.",
    connectedTo: [
      "bone-humerus-left",
      "bone-ulna-left",
      "bone-hand-left",
      "musc-biceps-brachii-left",
      "musc-brachioradialis-left",
      "art-radial-ulnar-left",
    ],
    clinicalRelevance:
      "Falling onto an outstretched open palm classically snaps the broad lower wrist end of the radius (Colles fracture)—one of the most common fractures in emergency rooms worldwide.",
    clinicalImpact:
      "A distal left radius fracture causes immediate wrist swelling, classic 'dinner-fork' deformity, and painful loss of forearm twisting or gripping until realigned and immobilized.",
    funFact:
      "Remember which forearm bone is on the thumb side with a one-second trick: give a 'thumbs up'—the 'Rad' thumb always rides right on top of the Radius.",
    researchSectionId: "skeletal-architecture",
    layerDepth: 2,
    shapeKind: "bone",
    sources: [
      {
        title: "8.2 Bones of the Upper Limb",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-2-bones-of-the-upper-limb",
      },
      {
        title: "Anatomy, Shoulder and Upper Limb, Forearm Radius",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK544512/",
      },
    ],
  },
  {
    id: "bone-radius-right",
    name: "Right Radius",
    latinName: "Radius dexter",
    system: "skeletal",
    subsystem: "Upper Limb & Hand",
    region: "upper_limb",
    color: "#e2e8f0",
    radiusMm: 7.2,
    points: [
      [-0.2655, 1.0995, -0.002],
      [-0.284, 1.046, 0.006],
      [-0.310, 0.984, 0.014],
      [-0.326, 0.920, 0.018],
      [-0.340, 0.858, 0.022],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Rotating lateral forearm bone driving palm-up / palm-down pronation-supination",
    whatItDoes:
      "Pivots smoothly around the stationary right ulna so you can turn a screwdriver, pour water, or flip pages effortlessly, while forming the primary bony foundation of the right wrist joint.",
    pathwaySummary:
      "Extends down the lateral (thumb) border of the right forearm from the radial head held inside the annular ligament at the elbow down to the flared radial styloid process beside the wrist pulse.",
    connectedTo: [
      "bone-humerus-right",
      "bone-ulna-right",
      "bone-hand-right",
      "musc-biceps-brachii-right",
      "musc-brachioradialis-right",
      "art-radial-ulnar-right",
    ],
    clinicalRelevance:
      "In toddlers, a sudden firm tug on an outstretched arm can partially slip the tiny radial head out of its ring-like annular ligament ('nursemaid's elbow'), which doctors gently click back into place in seconds.",
    clinicalImpact:
      "Fracturing the right radius disrupts wrist alignment and forearm rotation, reducing grip power and making everyday twisting tasks painful until healed.",
    funFact:
      "The broad diagonal sheet of connective tissue linking your radius and ulna automatically shares impact forces from your hand up into your elbow so neither bone has to absorb a fall alone.",
    researchSectionId: "skeletal-architecture",
    layerDepth: 2,
    shapeKind: "bone",
    sources: [
      {
        title: "8.2 Bones of the Upper Limb",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-2-bones-of-the-upper-limb",
      },
      {
        title: "Anatomy, Shoulder and Upper Limb, Forearm Radius",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK544512/",
      },
    ],
  },
  {
    id: "bone-ulna-left",
    name: "Left Ulna",
    latinName: "Ulna sinistra",
    system: "skeletal",
    subsystem: "Upper Limb & Hand",
    region: "upper_limb",
    color: "#dbe4ee",
    radiusMm: 7.0,
    points: [
      [0.2425, 1.131, -0.0262],
      [0.2435, 1.112, -0.0272],
      [0.247, 1.0965, -0.0185],
      [0.266, 1.05, -0.01],
      [0.286, 0.986, -0.004],
      [0.302, 0.922, 0.003],
      [0.318, 0.858, 0.010],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Stable medial forearm hinge bone forming the bony point of the elbow",
    whatItDoes:
      "Wraps a C-shaped wrench grip (trochlear notch) tightly around the bottom of the left humerus to build a rock-steady elbow hinge, forms the hard bony tip of the elbow (olecranon), and acts as the fixed axle around which the radius pivots.",
    pathwaySummary:
      "Starts thick at the posterior left elbow olecranon anchoring the triceps tendon, runs straight down the pinky-side edge just under the skin, and tapers to a neat rounded ulnar head at the inner wrist.",
    connectedTo: [
      "bone-humerus-left",
      "bone-radius-left",
      "bone-hand-left",
      "musc-triceps-brachii-left",
      "musc-forearm-flexors-left",
      "pns-ulnar-left",
    ],
    clinicalRelevance:
      "Raising the forearm instinctively to block a blow often breaks the exposed shaft of the ulna alone ('nightstick fracture'). Notice how the radius is thick at the wrist while the ulna is thick at the elbow—perfect opposing symmetry.",
    clinicalImpact:
      "An olecranon fracture detaches the triceps anchor at the elbow, making it impossible to actively straighten the left arm against gravity until surgically repaired.",
    funFact:
      "You can trace your entire ulna from elbow tip straight to your pinky wrist bump without any muscle getting in the way—its subcutaneous rear border runs right beneath your skin the whole length.",
    researchSectionId: "skeletal-architecture",
    layerDepth: 2,
    shapeKind: "bone",
    sources: [
      {
        title: "8.2 Bones of the Upper Limb",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-2-bones-of-the-upper-limb",
      },
      {
        title: "Anatomy, Shoulder and Upper Limb, Forearm Ulna",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK547749/",
      },
    ],
  },
  {
    id: "bone-ulna-right",
    name: "Right Ulna",
    latinName: "Ulna dextra",
    system: "skeletal",
    subsystem: "Upper Limb & Hand",
    region: "upper_limb",
    color: "#dbe4ee",
    radiusMm: 7.0,
    points: [
      [-0.2425, 1.131, -0.0262],
      [-0.2435, 1.112, -0.0272],
      [-0.247, 1.0965, -0.0185],
      [-0.266, 1.05, -0.01],
      [-0.286, 0.986, -0.004],
      [-0.302, 0.922, 0.003],
      [-0.318, 0.858, 0.010],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Stable medial forearm hinge bone forming the bony point of the elbow",
    whatItDoes:
      "Stabilizes the right elbow hinge through its interlocking C-shaped trochlear notch, takes the full pulling load of the triceps muscle, and serves as the stationary pinky-side rail for smooth forearm twisting.",
    pathwaySummary:
      "Extends from the right olecranon behind the elbow straight down the medial forearm to the small ulnar styloid knob visible on the pinky side of the back of the wrist.",
    connectedTo: [
      "bone-humerus-right",
      "bone-radius-right",
      "bone-hand-right",
      "musc-triceps-brachii-right",
      "musc-forearm-flexors-right",
      "pns-ulnar-right",
    ],
    clinicalRelevance:
      "At the wrist, a triangular fibrocartilage cushion separates the ulnar head from the wrist bones—allowing smooth wrist side-to-side motion without grinding bone-on-bone.",
    clinicalImpact:
      "Displaced ulna fractures can pull the elbow or wrist joints out of alignment (Monteggia fracture-dislocation), risking forearm rotation stiffness or nerve irritation if the radial head is not checked too.",
    funFact:
      "That classic rounded bump on the outer pinky side of your wrist isn't a wrist bone at all—it is the lower tip of your ulna.",
    researchSectionId: "skeletal-architecture",
    layerDepth: 2,
    shapeKind: "bone",
    sources: [
      {
        title: "8.2 Bones of the Upper Limb",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-2-bones-of-the-upper-limb",
      },
      {
        title: "Anatomy, Shoulder and Upper Limb, Forearm Ulna",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK547749/",
      },
    ],
  },
  {
    id: "bone-hand-left",
    name: "Left Hand (Carpals, Metacarpals & Phalanges)",
    latinName: "Ossa manus sinistrae (carpus, metacarpus et phalanges)",
    system: "skeletal",
    subsystem: "Upper Limb & Hand",
    region: "upper_limb",
    color: "#e2e8f0",
    radiusMm: 7.5,
    points: [
      [0.328, 0.854, 0.016],
      [0.336, 0.824, 0.020],
      [0.344, 0.794, 0.024],
      [0.352, 0.764, 0.028],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "27 precision-jointed bones: 8 carpals, 5 metacarpals, 14 phalanges",
    whatItDoes:
      "Packs 27 sculpted bones into the left wrist, palm, and fingers—featuring a unique saddle joint at the base of the thumb that allows full opposition against every fingertip for precision toolmaking, grasping, typing, and fine touch.",
    pathwaySummary:
      "Starts at two compact rows of 8 pebble-like carpal wrist bones forming the carpal tunnel arch, fans through 5 metacarpal palm beams to the knuckles, and finishes in 14 jointed phalanges (2 in the thumb, 3 in each finger).",
    connectedTo: [
      "bone-radius-left",
      "bone-ulna-left",
      "skin-palmar-left",
      "musc-forearm-flexors-left",
      "musc-forearm-extensors-left",
      "pns-median-left",
      "pns-ulnar-left",
      "pns-radial-left",
    ],
    clinicalRelevance:
      "The boat-shaped scaphoid is the most commonly broken carpal bone after a palm-first fall; because its blood enters from the far end and flows backward, missed scaphoid fractures can fail to heal and cause chronic wrist arthritis.",
    clinicalImpact:
      "Fractures of the carpals or metacarpals (such as a 'boxer's fracture' of the 5th metacarpal neck) disrupt grip strength, knuckle alignment, and fine finger coordination.",
    funFact:
      "Between both hands alone live 54 bones—more than one-quarter of all 206 bones in your entire skeleton!",
    researchSectionId: "skeletal-architecture",
    layerDepth: 2,
    shapeKind: "bone",
    sources: [
      {
        title: "8.2 Bones of the Upper Limb — Bones of the Wrist and Hand",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-2-bones-of-the-upper-limb",
      },
      {
        title: "Anatomy, Shoulder and Upper Limb, Hand Bones",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK547684/",
      },
    ],
  },
  {
    id: "bone-hand-right",
    name: "Right Hand (Carpals, Metacarpals & Phalanges)",
    latinName: "Ossa manus dextrae (carpus, metacarpus et phalanges)",
    system: "skeletal",
    subsystem: "Upper Limb & Hand",
    region: "upper_limb",
    color: "#e2e8f0",
    radiusMm: 7.5,
    points: [
      [-0.328, 0.854, 0.016],
      [-0.336, 0.824, 0.020],
      [-0.344, 0.794, 0.024],
      [-0.352, 0.764, 0.028],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "27 precision-jointed bones: 8 carpals, 5 metacarpals, 14 phalanges",
    whatItDoes:
      "Provides the right wrist, palm, and digits with an intricate 27-bone mechanical framework capable of both crushing power grips and delicate sub-millimeter precision pinches.",
    pathwaySummary:
      "Bridges the distal right radius across 8 carpal bones into 5 arched metacarpals and 14 hinged finger phalanges stabilized by collateral ligaments and flexor tendon pulleys.",
    connectedTo: [
      "bone-radius-right",
      "bone-ulna-right",
      "skin-palmar-right",
      "musc-forearm-flexors-right",
      "musc-forearm-extensors-right",
      "pns-median-right",
      "pns-ulnar-right",
      "pns-radial-right",
    ],
    clinicalRelevance:
      "Wear at the thumb's heavily used carpometacarpal (CMC) saddle joint is a classic cause of base-of-thumb osteoarthritis, making opening jars or pinching keys ache.",
    clinicalImpact:
      "Untreated metacarpal rotational fractures cause fingers to scissor over one another when making a fist, while scaphoid nonunion leads to long-term wrist stiffness and pain.",
    funFact:
      "Your fingers contain zero muscle bellies of their own—they are moved like marionettes by long slender tendons pulling down from muscles tucked up in your forearm and palm.",
    researchSectionId: "skeletal-architecture",
    layerDepth: 2,
    shapeKind: "bone",
    sources: [
      {
        title: "8.2 Bones of the Upper Limb — Bones of the Wrist and Hand",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-2-bones-of-the-upper-limb",
      },
      {
        title: "Anatomy, Shoulder and Upper Limb, Hand Bones",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK547684/",
      },
    ],
  },

  /* =========================================================================
   * E. PELVIC GIRDLE & LOWER LIMB (15)
   * ========================================================================= */
  {
    id: "bone-ilium-left",
    name: "Left Ilium (Pelvic Wing)",
    latinName: "Os ilium sinistrum",
    system: "skeletal",
    subsystem: "Pelvic Girdle",
    region: "abdomen_pelvis",
    color: "#e2e8f0",
    radiusMm: 12.5,
    points: [
      [0.042, 0.968, -0.062],
      [0.098, 1.006, -0.046],
      [0.142, 1.004, -0.004],
      [0.136, 0.960, 0.052],
      [0.096, 0.904, 0.008],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Flared hip wing anchoring glutes, abs & deep acetabular hip socket",
    whatItDoes:
      "Forms the broad fan-shaped upper wing of the left hip bone—cradling lower abdominal viscera, anchoring the abdominal obliques and powerful hip-stabilizing gluteal muscles, and building the upper roof of the deep acetabulum hip socket.",
    pathwaySummary:
      "Locks posteriorly to the sacrum at the left sacroiliac joint, flares upward and outward along the palpable iliac crest (where hands rest on hips) forward to the anterior superior iliac spine (ASIS), and fuses downward with the ischium and pubis inside the hip socket.",
    connectedTo: [
      "bone-sacrum",
      "bone-ischium-left",
      "bone-pubis-symphysis",
      "bone-femur-left",
      "musc-gluteus-maximus-left",
      "musc-gluteus-medius-left",
      "musc-iliopsoas-left",
      "musc-external-oblique-left",
    ],
    clinicalRelevance:
      "Because the thick rear iliac crest sits right under the skin and remains rich in blood-making red marrow throughout adulthood, hematologists commonly use it as the safest site for bone marrow aspiration and biopsy.",
    clinicalImpact:
      "Severe pelvic ring fractures splitting the ilium or SI joint cause massive internal bleeding from adjacent pelvic veins and prevent standing or weight-bearing until stabilized.",
    funFact:
      "Every adult hip bone actually starts in childhood as three separate bones—ilium, ischium, and pubis—that meet right in the center of your hip socket in a Y-shaped cartilage seam and fuse permanently during your teens.",
    researchSectionId: "skeletal-architecture",
    layerDepth: 2,
    shapeKind: "bone",
    organShape: {
      kind: "pelvis",
      center: [0.095, 0.954, -0.004],
      scale: [0.052, 0.068, 0.062],
    },
    sources: [
      {
        title: "8.3 The Pelvic Girdle and Pelvis",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-3-the-pelvic-girdle-and-pelvis",
      },
      {
        title: "Anatomy, Bony Pelvis and Lower Limb: Pelvic Bones",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK551580/",
      },
    ],
  },
  {
    id: "bone-ilium-right",
    name: "Right Ilium (Pelvic Wing)",
    latinName: "Os ilium dextrum",
    system: "skeletal",
    subsystem: "Pelvic Girdle",
    region: "abdomen_pelvis",
    color: "#e2e8f0",
    radiusMm: 12.5,
    points: [
      [-0.042, 0.968, -0.062],
      [-0.098, 1.006, -0.046],
      [-0.142, 1.004, -0.004],
      [-0.136, 0.960, 0.052],
      [-0.096, 0.904, 0.008],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Flared hip wing anchoring glutes, abs & deep acetabular hip socket",
    whatItDoes:
      "Transfers upper-body weight from the right sacroiliac joint cleanly into the right femoral head, supports the lower abdominal organs, and anchors the iliacus, gluteus medius, gluteus maximus, and abdominal flank muscles.",
    pathwaySummary:
      "Sweeps forward from the right sacroiliac joint along the high curved iliac crest to the prominent right anterior superior iliac spine (ASIS), curving medially into the upper cup of the right acetabulum.",
    connectedTo: [
      "bone-sacrum",
      "bone-ischium-right",
      "bone-pubis-symphysis",
      "bone-femur-right",
      "musc-gluteus-maximus-right",
      "musc-gluteus-medius-right",
      "musc-iliopsoas-right",
      "musc-external-oblique-right",
    ],
    clinicalRelevance:
      "The prominent right iliac crest serves as a critical bedside landmark: an imaginary line connecting the tops of both iliac crests crosses straight across the L4 vertebra, guiding safe spinal taps.",
    clinicalImpact:
      "Direct high-impact blows to the iliac crest ('hip pointer') cause painful deep bone bruising and abdominal/gluteal muscle soreness, while major pelvic ring disruptions risk severe internal hemorrhage.",
    funFact:
      "That sturdy bony ridge your belt sits right on top of is the iliac crest—curved specifically in humans to give the gluteus medius mechanical leverage for balanced two-legged walking.",
    researchSectionId: "skeletal-architecture",
    layerDepth: 2,
    shapeKind: "bone",
    organShape: {
      kind: "pelvis",
      center: [-0.095, 0.954, -0.004],
      scale: [0.052, 0.068, 0.062],
    },
    sources: [
      {
        title: "8.3 The Pelvic Girdle and Pelvis",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-3-the-pelvic-girdle-and-pelvis",
      },
      {
        title: "Anatomy, Bony Pelvis and Lower Limb: Pelvic Bones",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK551580/",
      },
    ],
  },
  {
    id: "bone-ischium-left",
    name: "Left Ischium (Sit-Bone)",
    latinName: "Os ischii sinistrum",
    system: "skeletal",
    subsystem: "Pelvic Girdle",
    region: "abdomen_pelvis",
    color: "#dbe4ee",
    radiusMm: 9.5,
    points: [
      [0.094, 0.896, -0.008],
      [0.084, 0.866, -0.028],
      [0.068, 0.848, -0.032],
      [0.052, 0.854, 0.006],
      [0.038, 0.866, 0.042],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Posterior-inferior weight-bearing sitting arch & hamstring anchor",
    whatItDoes:
      "Carries the bulk of your upper-body weight on its roughened lower curve (ischial tuberosity) whenever you sit upright, forms the sturdy posterior-lower third of the left hip socket, and anchors the powerful hamstring and adductor magnus muscles.",
    pathwaySummary:
      "Drops downward from the back of the left acetabulum behind the greater sciatic notch, thickens into the sit-bone tuberosity, and curves forward along the inferior ramus to fuse with the pubic arch.",
    connectedTo: [
      "bone-ilium-left",
      "bone-pubis-symphysis",
      "bone-femur-left",
      "musc-hamstrings-left",
      "musc-adductor-magnus-left",
      "pns-sciatic-left",
      "skin-pelvic-gluteal",
    ],
    clinicalRelevance:
      "Explosive sprinting or hurdling in young athletes can occasionally pull off a small bone chip where the hamstring tendon attaches to the ischial tuberosity (avulsion fracture), while long sitting on hard benches can inflame the overlying bursa.",
    clinicalImpact:
      "Fracture or tendon avulsion of the left ischium causes deep buttock pain whenever sitting, walking uphill, or extending the hip, and swelling nearby can irritate the adjacent sciatic nerve.",
    funFact:
      "Right beside the left ischial tuberosity runs the thumb-thick sciatic nerve—cushioned cleanly behind the bone so sitting upright doesn't compress the wire serving your entire leg.",
    researchSectionId: "skeletal-architecture",
    layerDepth: 2,
    shapeKind: "bone",
    sources: [
      {
        title: "8.3 The Pelvic Girdle and Pelvis",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-3-the-pelvic-girdle-and-pelvis",
      },
      {
        title: "Anatomy, Bony Pelvis and Lower Limb: Pelvic Bones",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK551580/",
      },
    ],
  },
  {
    id: "bone-ischium-right",
    name: "Right Ischium (Sit-Bone)",
    latinName: "Os ischii dextrum",
    system: "skeletal",
    subsystem: "Pelvic Girdle",
    region: "abdomen_pelvis",
    color: "#dbe4ee",
    radiusMm: 9.5,
    points: [
      [-0.094, 0.896, -0.008],
      [-0.084, 0.866, -0.028],
      [-0.068, 0.848, -0.032],
      [-0.052, 0.854, 0.006],
      [-0.038, 0.866, 0.042],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Posterior-inferior weight-bearing sitting arch & hamstring anchor",
    whatItDoes:
      "Supports seated posture on the right side through the right ischial tuberosity, frames the lower rim of the obturator foramen, and provides the strong upper anchor for the right hamstring muscles.",
    pathwaySummary:
      "Descends from the posteroinferior right acetabulum to the sit-bone prominence before turning forward to meet the right inferior pubic ramus.",
    connectedTo: [
      "bone-ilium-right",
      "bone-pubis-symphysis",
      "bone-femur-right",
      "musc-hamstrings-right",
      "musc-adductor-magnus-right",
      "pns-sciatic-right",
      "skin-pelvic-gluteal",
    ],
    clinicalRelevance:
      "Sacrotuberous and sacrospinous ligaments tether the ischium firmly to the sacrum, stopping the sacrum from tipping forward under body weight and shaping the sciatic nerve exit doorways.",
    clinicalImpact:
      "Proximal hamstring tears or stress injury at the right ischium produce sharp deep buttock pain during sitting and sprinting push-off.",
    funFact:
      "The large oval opening framed by your ischium and pubis (the obturator foramen) is almost completely sealed by a tough membrane that slashes pelvic bone weight while giving hip rotator muscles extra surface area to grip.",
    researchSectionId: "skeletal-architecture",
    layerDepth: 2,
    shapeKind: "bone",
    sources: [
      {
        title: "8.3 The Pelvic Girdle and Pelvis",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-3-the-pelvic-girdle-and-pelvis",
      },
      {
        title: "Anatomy, Bony Pelvis and Lower Limb: Pelvic Bones",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK551580/",
      },
    ],
  },
  {
    id: "bone-pubis-symphysis",
    name: "Pubic Bones & Pubic Symphysis",
    latinName: "Os pubis et symphysis pubica",
    system: "skeletal",
    subsystem: "Pelvic Girdle",
    region: "abdomen_pelvis",
    color: "#e2e8f0",
    radiusMm: 8.5,
    points: [
      [-0.088, 0.896, 0.022],
      [-0.048, 0.884, 0.062],
      [0.0, 0.878, 0.076],
      [0.048, 0.884, 0.062],
      [0.088, 0.896, 0.022],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Anterior pelvic strut joined at midline by tough fibrocartilage disc",
    whatItDoes:
      "Closes the front of the bony pelvic ring, anchors the bottom of the rectus abdominis and inner thigh adductor muscles, shields the urinary bladder tucked directly behind it, and absorbs walking shear through its flexible midline fibrocartilage pad.",
    pathwaySummary:
      "Sweeps anteriorly and medially from both hip sockets along the superior pubic rami to unite at the midline pubic symphysis directly below the lower abdominal wall.",
    connectedTo: [
      "bone-ilium-left",
      "bone-ilium-right",
      "bone-ischium-left",
      "bone-ischium-right",
      "musc-rectus-abdominis",
      "musc-adductor-magnus-left",
      "musc-adductor-magnus-right",
      "skin-abdominal-wall",
    ],
    clinicalRelevance:
      "Repetitive kicking and sprinting in soccer or hockey can inflame the midline joint (osteitis pubis), while severe pelvic trauma opening the pubic symphysis ('open-book' pelvic fracture) threatens the underlying bladder and pelvic vessels.",
    clinicalImpact:
      "Widening or fracture of the pubic arch destabilizes the entire front of the pelvic ring, causing intense groin pain, inability to stand, and risk of bruising or tearing the urinary bladder immediately behind it.",
    funFact:
      "During late pregnancy, the hormone relaxin gently softens the collagen ligaments across the pubic symphysis so the pelvic ring can flex slightly wider during childbirth.",
    researchSectionId: "skeletal-architecture",
    layerDepth: 2,
    shapeKind: "bone",
    sources: [
      {
        title: "8.3 The Pelvic Girdle and Pelvis",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-3-the-pelvic-girdle-and-pelvis",
      },
      {
        title: "8.4 Bones of the Lower Limb",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-4-bones-of-the-lower-limb",
      },
    ],
  },
  {
    id: "bone-femur-left",
    name: "Left Femur (Thighbone)",
    latinName: "Femur sinistrum",
    system: "skeletal",
    subsystem: "Lower Limb & Foot",
    region: "lower_limb",
    color: "#e2e8f0",
    radiusMm: 14.0,
    points: [
      [0.090, 0.902, 0.002],
      [0.116, 0.898, -0.004],
      [0.134, 0.888, -0.006],
      [0.122, 0.785, -0.002],
      [0.110, 0.680, 0.002],
      [0.102, 0.578, 0.0],
      [0.098, 0.486, -0.004],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Longest, strongest bone in the body (~25% of standing height)",
    whatItDoes:
      "Supports full standing, running, and jumping forces down the left thigh—connecting the deep ball-and-socket hip joint via its angled femoral neck to the wide twin condyles of the knee joint while anchoring the quadriceps, hamstrings, gluteals, and adductors.",
    pathwaySummary:
      "Starts at the spherical femoral head seated deep in the left acetabulum, steps laterally through the ~125-degree angled femoral neck to the prominent greater trochanter, then angles subtly inward down the thigh shaft so the knees track cleanly under the body's center of gravity.",
    connectedTo: [
      "bone-ilium-left",
      "bone-ischium-left",
      "bone-patella-left",
      "bone-tibia-left",
      "musc-gluteus-maximus-left",
      "musc-gluteus-medius-left",
      "musc-iliopsoas-left",
      "musc-rectus-femoris-left",
      "musc-vastus-lateralis-left",
      "musc-vastus-medialis-left",
      "musc-adductor-magnus-left",
      "art-femoral-left",
    ],
    clinicalRelevance:
      "The angled femoral neck is the classic 'hip fracture' site in older adults with osteoporosis; because delicate vessels climb up the neck to feed the femoral head, displaced neck fractures often require partial or total hip replacement.",
    clinicalImpact:
      "A femoral shaft fracture causes dramatic leg shortening, severe pain, and potentially 1 to 1.5 liters of internal bleeding into the thigh compartments—making rapid splinting and emergency orthopedic stabilization critical.",
    funFact:
      "Inside the curved neck of your femur, microscopic spongy bone struts (trabeculae) automatically align themselves along exact lines of compression and tension—the same mathematical truss geometry used by engineers in suspension bridges.",
    researchSectionId: "skeletal-architecture",
    layerDepth: 2,
    shapeKind: "bone",
    organShape: {
      kind: "femur",
      center: [0.112, 0.694, -0.002],
      scale: [0.024, 0.212, 0.024],
    },
    sources: [
      {
        title: "8.4 Bones of the Lower Limb",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-4-bones-of-the-lower-limb",
      },
      {
        title: "Anatomy, Bony Pelvis and Lower Limb: Femur",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK532982/",
      },
    ],
  },
  {
    id: "bone-femur-right",
    name: "Right Femur (Thighbone)",
    latinName: "Femur dextrum",
    system: "skeletal",
    subsystem: "Lower Limb & Foot",
    region: "lower_limb",
    color: "#e2e8f0",
    radiusMm: 14.0,
    points: [
      [-0.090, 0.902, 0.002],
      [-0.116, 0.898, -0.004],
      [-0.134, 0.888, -0.006],
      [-0.122, 0.785, -0.002],
      [-0.110, 0.680, 0.002],
      [-0.102, 0.578, 0.0],
      [-0.098, 0.486, -0.004],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Longest, strongest bone in the body (~25% of standing height)",
    whatItDoes:
      "Forms the colossal load-bearing column of the right thigh, multiplying hip-abductor and quadriceps torque while bearing forces up to four to six times body weight during running and landing.",
    pathwaySummary:
      "Projects laterally from the right hip socket across the femoral neck to the greater trochanter, then descends medially along a smooth anterior bow to the broad right femoral condyles resting atop the tibial plateau.",
    connectedTo: [
      "bone-ilium-right",
      "bone-ischium-right",
      "bone-patella-right",
      "bone-tibia-right",
      "musc-gluteus-maximus-right",
      "musc-gluteus-medius-right",
      "musc-iliopsoas-right",
      "musc-rectus-femoris-right",
      "musc-vastus-lateralis-right",
      "musc-vastus-medialis-right",
      "musc-adductor-magnus-right",
      "art-femoral-right",
    ],
    clinicalRelevance:
      "Running down the back ridge of the femur (linea aspera) are heavy muscle insertions; repetitive running overload in distance athletes can occasionally spark stress fractures along the femoral neck or shaft.",
    clinicalImpact:
      "Fracture of the right femoral neck or shaft halts weight-bearing immediately, causes outward rolling and shortening of the leg, and requires surgical fixation to restore walking and prevent immobility clots.",
    funFact:
      "By measuring just the length of a single adult femur, forensic anatomists can estimate a person's original standing height within a few centimeters—because the femur consistently accounts for roughly one-quarter of total stature.",
    researchSectionId: "skeletal-architecture",
    layerDepth: 2,
    shapeKind: "bone",
    organShape: {
      kind: "femur",
      center: [-0.112, 0.694, -0.002],
      scale: [0.024, 0.212, 0.024],
    },
    sources: [
      {
        title: "8.4 Bones of the Lower Limb",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-4-bones-of-the-lower-limb",
      },
      {
        title: "Anatomy, Bony Pelvis and Lower Limb: Femur",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK532982/",
      },
    ],
  },
  {
    id: "bone-patella-left",
    name: "Left Patella (Kneecap)",
    latinName: "Patella sinistra",
    system: "skeletal",
    subsystem: "Lower Limb & Foot",
    region: "lower_limb",
    color: "#f1f5f9",
    radiusMm: 9.0,
    points: [
      [0.098, 0.502, 0.036],
      [0.098, 0.486, 0.042],
      [0.098, 0.470, 0.038],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Largest sesamoid bone — boosts quadriceps knee leverage by ~30%",
    whatItDoes:
      "Rides inside the quadriceps tendon like a smooth low-friction pulley block in front of the left knee, lifting the tendon outward away from the joint axis to amplify knee-straightening power by roughly 30% while shielding the front of the knee joint.",
    pathwaySummary:
      "Glides vertically inside the smooth trochlear groove on the front of the distal left femur, linked below to the tibial tuberosity by the thick patellar ligament.",
    connectedTo: [
      "bone-femur-left",
      "bone-tibia-left",
      "musc-rectus-femoris-left",
      "musc-vastus-lateralis-left",
      "musc-vastus-medialis-left",
    ],
    clinicalRelevance:
      "Uneven pull between outer and inner thigh muscles can tilt the kneecap slightly outward, irritating the thick cartilage behind it (patellofemoral pain syndrome, or 'runner's knee') or causing lateral patellar dislocation.",
    clinicalImpact:
      "A transverse fracture splitting the patella breaks the extensor chain of the knee, making it impossible to lift the lower leg straight against gravity.",
    funFact:
      "Babies are actually born with soft cartilage kneecaps—your patellae do not begin turning into solid bone until roughly ages 3 to 5 after you have already been walking and running for years.",
    researchSectionId: "skeletal-architecture",
    layerDepth: 2,
    shapeKind: "bone",
    sources: [
      {
        title: "8.4 Bones of the Lower Limb — Patella",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-4-bones-of-the-lower-limb",
      },
      {
        title: "Anatomy, Bony Pelvis and Lower Limb: Patella",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK519534/",
      },
    ],
  },
  {
    id: "bone-patella-right",
    name: "Right Patella (Kneecap)",
    latinName: "Patella dextra",
    system: "skeletal",
    subsystem: "Lower Limb & Foot",
    region: "lower_limb",
    color: "#f1f5f9",
    radiusMm: 9.0,
    points: [
      [-0.098, 0.502, 0.036],
      [-0.098, 0.486, 0.042],
      [-0.098, 0.470, 0.038],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Largest sesamoid bone — boosts quadriceps knee leverage by ~30%",
    whatItDoes:
      "Protects the anterior right knee joint, prevents the quadriceps tendon from chafing directly on the femur during thousands of daily bends, and multiplies mechanical leverage whenever you stand up, climb stairs, or kick.",
    pathwaySummary:
      "Embedded seamlessly inside the convergence of the right quadriceps tendon anteriorly over the knee joint, tapering downward to the patellar apex and ligament.",
    connectedTo: [
      "bone-femur-right",
      "bone-tibia-right",
      "musc-rectus-femoris-right",
      "musc-vastus-lateralis-right",
      "musc-vastus-medialis-right",
    ],
    clinicalRelevance:
      "The cartilage coating the underside of the patella is the thickest articular cartilage anywhere in the human body (up to 5–6 mm) to withstand crushing forces during deep squats and stairs.",
    clinicalImpact:
      "Direct dashboard impact or hard falls onto a bent right knee can crack the patella or tear the patellar tendon, disabling active knee extension.",
    funFact:
      "When your right knee sits completely relaxed and straight, you can gently wiggle your kneecap side-to-side with two fingers—proof that it floats suspended inside tendon fibers rather than being fused to another bone.",
    researchSectionId: "skeletal-architecture",
    layerDepth: 2,
    shapeKind: "bone",
    sources: [
      {
        title: "8.4 Bones of the Lower Limb — Patella",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-4-bones-of-the-lower-limb",
      },
      {
        title: "Anatomy, Bony Pelvis and Lower Limb: Patella",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK519534/",
      },
    ],
  },
  {
    id: "bone-tibia-left",
    name: "Left Tibia (Shinbone)",
    latinName: "Tibia sinistra",
    system: "skeletal",
    subsystem: "Lower Limb & Foot",
    region: "lower_limb",
    color: "#e2e8f0",
    radiusMm: 12.0,
    points: [
      [0.096, 0.470, 0.004],
      [0.095, 0.392, 0.006],
      [0.093, 0.305, 0.008],
      [0.091, 0.215, 0.008],
      [0.090, 0.132, 0.008],
      [0.088, 0.078, 0.008],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Second largest bone in the body — carries ~85–90% of lower-leg load",
    whatItDoes:
      "Carries nearly the entire vertical body weight between the left knee and ankle, supports the C-shaped shock-absorbing menisci on its flat top plateau, anchors the patellar ligament in front, and forms the inner bony wall (medial malleolus) of the ankle mortise.",
    pathwaySummary:
      "Extends straight down the medial front of the left lower leg from the flared tibial plateau beneath the femur to the sturdy medial malleolus gripping the inner side of the talus bone at the ankle.",
    connectedTo: [
      "bone-femur-left",
      "bone-patella-left",
      "bone-fibula-left",
      "bone-foot-left",
      "musc-tibialis-anterior-left",
      "musc-soleus-left",
      "art-tibial-pedis-left",
      "vein-tibial-left",
    ],
    clinicalRelevance:
      "Because the front ridge of the shin sits directly under skin with thin soft-tissue padding, the tibia is the most commonly fractured major long bone—and high-energy shin fractures carry the highest risk of acute compartment syndrome.",
    clinicalImpact:
      "A broken left tibia makes weight-bearing impossible immediately; severe swelling inside surrounding muscle compartments can compress tibial arteries and nerves unless monitored closely.",
    funFact:
      "The triangular cross-section of your shinbone acts like a structural steel I-beam—specifically resisting forward-to-backward bending stresses every time your heel strikes the pavement.",
    researchSectionId: "skeletal-architecture",
    layerDepth: 2,
    shapeKind: "bone",
    sources: [
      {
        title: "8.4 Bones of the Lower Limb — Tibia",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-4-bones-of-the-lower-limb",
      },
      {
        title: "Anatomy, Bony Pelvis and Lower Limb: Tibia",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK526053/",
      },
    ],
  },
  {
    id: "bone-tibia-right",
    name: "Right Tibia (Shinbone)",
    latinName: "Tibia dextra",
    system: "skeletal",
    subsystem: "Lower Limb & Foot",
    region: "lower_limb",
    color: "#e2e8f0",
    radiusMm: 12.0,
    points: [
      [-0.096, 0.470, 0.004],
      [-0.095, 0.392, 0.006],
      [-0.093, 0.305, 0.008],
      [-0.091, 0.215, 0.008],
      [-0.090, 0.132, 0.008],
      [-0.088, 0.078, 0.008],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Second largest bone in the body — carries ~85–90% of lower-leg load",
    whatItDoes:
      "Forms the primary load-bearing pillar of the right shin, receives the full pull of the quadriceps via the rough anterior tibial tuberosity, and stabilizes the inner rim of the right ankle joint.",
    pathwaySummary:
      "Descends vertically from the right knee's medial and lateral tibial condyles straight down to the inner ankle prominence (medial malleolus) cradling the talus.",
    connectedTo: [
      "bone-femur-right",
      "bone-patella-right",
      "bone-fibula-right",
      "bone-foot-right",
      "musc-tibialis-anterior-right",
      "musc-soleus-right",
      "art-tibial-pedis-right",
      "vein-tibial-right",
    ],
    clinicalRelevance:
      "In rapidly growing teens playing jumping sports, repeated quadriceps tugging on the still-soft tibial tuberosity growth plate causes Osgood–Schlatter disease—a tender bump just below the kneecap.",
    clinicalImpact:
      "Tibial stress fractures from sudden running volume jumps cause pinpoint shin pain that worsens with impact, while complete fractures eliminate standing stability.",
    funFact:
      "In emergency resuscitation when arm veins collapse completely, paramedics can deliver life-saving fluids straight into the rich spongy marrow cavity of the upper tibia within seconds (intraosseous access).",
    researchSectionId: "skeletal-architecture",
    layerDepth: 2,
    shapeKind: "bone",
    sources: [
      {
        title: "8.4 Bones of the Lower Limb — Tibia",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-4-bones-of-the-lower-limb",
      },
      {
        title: "Anatomy, Bony Pelvis and Lower Limb: Tibia",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK526053/",
      },
    ],
  },
  {
    id: "bone-fibula-left",
    name: "Left Fibula",
    latinName: "Fibula sinistra",
    system: "skeletal",
    subsystem: "Lower Limb & Foot",
    region: "lower_limb",
    color: "#cbd5e1",
    radiusMm: 5.8,
    points: [
      [0.118, 0.452, -0.012],
      [0.119, 0.372, -0.010],
      [0.119, 0.282, -0.008],
      [0.119, 0.190, -0.006],
      [0.118, 0.112, -0.005],
      [0.116, 0.068, -0.004],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Slender lateral splint bone anchoring ankle ligaments & leg muscles",
    whatItDoes:
      "Acts as the slender outer strut parallel to the left tibia—carrying minimal direct knee weight, yet providing crucial muscle anchor area and extending downward past the inner ankle to form the protective outer ankle bumper (lateral malleolus).",
    pathwaySummary:
      "Starts just below the outer left knee joint (never entering the knee joint itself), drops straight down the lateral calf tethered to the tibia by an interosseous sheet, and ends lower than the medial ankle as the lateral malleolus.",
    connectedTo: [
      "bone-tibia-left",
      "bone-foot-left",
      "musc-soleus-left",
      "musc-hamstrings-left",
      "pns-tibial-fibular-left",
    ],
    clinicalRelevance:
      "Because the outer ankle's lateral malleolus extends lower than the inner malleolus, rolling the foot inward severely stresses the outer ankle ligaments—and twisting falls frequently snap the lower fibula (distal fibular ankle fracture).",
    clinicalImpact:
      "A fracture near the upper fibular neck can bruise the common fibular nerve wrapping tightly around it, causing sudden left foot drop; lower ankle fractures destabilize the ankle hinge.",
    funFact:
      "Because the middle shaft of the fibula carries so little weight, reconstructive surgeons can actually harvest a living section of it (with its blood vessels intact!) to rebuild a shattered jawbone without stopping the patient from walking normally.",
    researchSectionId: "skeletal-architecture",
    layerDepth: 2,
    shapeKind: "bone",
    sources: [
      {
        title: "8.4 Bones of the Lower Limb — Fibula",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-4-bones-of-the-lower-limb",
      },
      {
        title: "Anatomy, Bony Pelvis and Lower Limb: Fibula",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK470591/",
      },
    ],
  },
  {
    id: "bone-fibula-right",
    name: "Right Fibula",
    latinName: "Fibula dextra",
    system: "skeletal",
    subsystem: "Lower Limb & Foot",
    region: "lower_limb",
    color: "#cbd5e1",
    radiusMm: 5.8,
    points: [
      [-0.118, 0.452, -0.012],
      [-0.119, 0.372, -0.010],
      [-0.119, 0.282, -0.008],
      [-0.119, 0.190, -0.006],
      [-0.118, 0.112, -0.005],
      [-0.116, 0.068, -0.004],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Slender lateral splint bone anchoring ankle ligaments & leg muscles",
    whatItDoes:
      "Locks the outer wall of the right ankle joint around the talus to prevent excessive outward sliding, anchors the biceps femoris hamstring tendon at its top head, and gives deep calf and peroneal muscles wide bony attachment.",
    pathwaySummary:
      "Descends along the posterolateral edge of the right lower leg from the fibular head beneath the outer knee down to the lateral malleolus forming the outside bump of the right ankle.",
    connectedTo: [
      "bone-tibia-right",
      "bone-foot-right",
      "musc-soleus-right",
      "musc-hamstrings-right",
      "pns-tibial-fibular-right",
    ],
    clinicalRelevance:
      "Severe high ankle sprains can tear the tough syndesmosis ligaments between tibia and fibula—sending force upward to fracture the upper fibula even when the twist happened at the ankle (Maisonneuve fracture).",
    clinicalImpact:
      "Ankle-level fibular fractures destabilize the mortise grip around the talus, causing swelling, outer-ankle tenderness, and risk of long-term ankle arthritis if the joint shifts out of true.",
    funFact:
      "The Latin word 'fibula' literally means 'clasp' or 'brooch pin'—describing how this slender bone clasps neatly alongside the much thicker tibia like the pin on an ancient Roman cloak.",
    researchSectionId: "skeletal-architecture",
    layerDepth: 2,
    shapeKind: "bone",
    sources: [
      {
        title: "8.4 Bones of the Lower Limb — Fibula",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-4-bones-of-the-lower-limb",
      },
      {
        title: "Anatomy, Bony Pelvis and Lower Limb: Fibula",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK470591/",
      },
    ],
  },
  {
    id: "bone-foot-left",
    name: "Left Foot (Calcaneus, Tarsals, Metatarsals & Phalanges)",
    latinName: "Ossa pedis sinistri (calcaneus, tarsus, metatarsus et phalanges)",
    system: "skeletal",
    subsystem: "Lower Limb & Foot",
    region: "lower_limb",
    color: "#e2e8f0",
    radiusMm: 9.0,
    points: [
      [0.100, 0.032, -0.030],
      [0.100, 0.064, 0.002],
      [0.102, 0.052, 0.038],
      [0.104, 0.034, 0.078],
      [0.106, 0.022, 0.112],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "26 arched bones: 7 tarsals, 5 metatarsals, 14 toe phalanges",
    whatItDoes:
      "Arranges 26 interlocking bones into three springy structural arches (medial, lateral, and transverse) that absorb impact softly on heel strike, adapt to uneven ground, and lock into a rigid propulsion lever when pushing off the big toe.",
    pathwaySummary:
      "Begins at the rugged heel bone (calcaneus) beneath the domed talus ankle bone, steps forward through the navicular, cuboid, and three cuneiform tarsals into 5 arched metatarsals and 14 toe phalanges.",
    connectedTo: [
      "bone-tibia-left",
      "bone-fibula-left",
      "musc-achilles-tendon-left",
      "musc-tibialis-anterior-left",
      "skin-plantar-left",
      "art-tibial-pedis-left",
      "pns-tibial-fibular-left",
    ],
    clinicalRelevance:
      "Marching or sudden intense running can trigger stress fractures in the slender 2nd or 3rd metatarsals, while a sharp inward ankle roll can snap the outer base of the 5th metatarsal (Jones fracture).",
    clinicalImpact:
      "Fractures of the heel bone (calcaneus) or midfoot Lisfranc joint collapse the structural foot arch, causing prolonged swelling, pain on standing, and altered gait mechanics.",
    funFact:
      "Together, your two feet contain 52 bones—meaning your hands (54) and feet (52) account for 106 of the 206 bones in your entire adult body, more than half of the whole skeleton!",
    researchSectionId: "skeletal-architecture",
    layerDepth: 2,
    shapeKind: "bone",
    sources: [
      {
        title: "8.4 Bones of the Lower Limb — Bones of the Foot",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-4-bones-of-the-lower-limb",
      },
      {
        title: "6.1 The Functions of the Skeletal System",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/6-1-the-functions-of-the-skeletal-system",
      },
    ],
  },
  {
    id: "bone-foot-right",
    name: "Right Foot (Calcaneus, Tarsals, Metatarsals & Phalanges)",
    latinName: "Ossa pedis dextri (calcaneus, tarsus, metatarsus et phalanges)",
    system: "skeletal",
    subsystem: "Lower Limb & Foot",
    region: "lower_limb",
    color: "#e2e8f0",
    radiusMm: 9.0,
    points: [
      [-0.100, 0.032, -0.030],
      [-0.100, 0.064, 0.002],
      [-0.102, 0.052, 0.038],
      [-0.104, 0.034, 0.078],
      [-0.106, 0.022, 0.112],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "26 arched bones: 7 tarsals, 5 metatarsals, 14 toe phalanges",
    whatItDoes:
      "Transforms the downward load of the right tibia into cushioned shock absorption and crisp elastic rebound through 26 arched bones, 33 joints, and over a hundred stabilizing ligaments.",
    pathwaySummary:
      "Spans from the rear right calcaneus heel anchoring the Achilles tendon up over the talus ankle keystone, down across the tarsal midfoot and 5 metatarsals, and out through the 14 phalanges of the toes.",
    connectedTo: [
      "bone-tibia-right",
      "bone-fibula-right",
      "musc-achilles-tendon-right",
      "musc-tibialis-anterior-right",
      "skin-plantar-right",
      "art-tibial-pedis-right",
      "pns-tibial-fibular-right",
    ],
    clinicalRelevance:
      "Because the domed talus sits wedged cleanly inside the ankle joint with zero direct muscle attachments of its own, displaced talar neck fractures risk interrupting its delicate blood supply.",
    clinicalImpact:
      "Right foot arch collapse or metatarsal fractures disrupt every stride, shifting extra twisting strain upward into the ankle, knee, hip, and lower back.",
    funFact:
      "The talus bone at the top of your foot is the ultimate mechanical bridge: it transfers 100% of your leg's weight into your foot yet has not a single muscle or tendon attached to it!",
    researchSectionId: "skeletal-architecture",
    layerDepth: 2,
    shapeKind: "bone",
    sources: [
      {
        title: "8.4 Bones of the Lower Limb — Bones of the Foot",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-4-bones-of-the-lower-limb",
      },
      {
        title: "6.1 The Functions of the Skeletal System",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/6-1-the-functions-of-the-skeletal-system",
      },
    ],
  },
];

interface BoneResearchMeta {
  researchKey: string;
  histology: string;
  biologyTopics: string[];
  bloodSupply: string;
  articulations: string;
  organShapeOverride?: AnatomyStructure["organShape"];
}

const CORE_BONE_RESEARCH: Readonly<Record<string, BoneResearchMeta>> = {
  "bone-frontal": {
    researchKey: "skeletal/frontal-bone",
    histology: "Flat cranial bone with inner and outer compact cortical tables sandwiching vascular spongy diploe, lined inside by respiratory epithelium inside the frontal sinuses.",
    biologyTopics: ["Intramembranous ossification of skull vault", "Metopic suture fusion timing", "Paranasal sinus pneumatization & resonance", "Diploe energy-absorbing sandwich architecture"],
    bloodSupply: "Supraorbital, supratrochlear, and anterior branches of the middle meningeal artery.",
    articulations: "Coronal suture with both parietal bones; sphenoid, ethmoid, both zygomatic, maxillary, nasal, and lacrimal bones.",
  },
  "bone-parietal-left": {
    researchKey: "skeletal/parietal-bone",
    histology: "Curved flat bone displaying dense outer and inner cortical lamellae around trabecular diploe with deep internal grooves for middle meningeal vessels.",
    biologyTopics: ["Cranial suture biomechanics & growth", "Intramembranous ossification", "Pterion thin-bone clinical vulnerability", "Diploe venous emissary channels"],
    bloodSupply: "Middle meningeal artery internally; superficial temporal and occipital arteries externally.",
    articulations: "Sagittal suture (right parietal), coronal (frontal), lambdoid (occipital), squamous (left temporal), and sphenoid at the pterion.",
  },
  "bone-parietal-right": {
    researchKey: "skeletal/parietal-bone",
    histology: "Curved flat bone displaying dense outer and inner cortical lamellae around trabecular diploe with deep internal grooves for middle meningeal vessels.",
    biologyTopics: ["Cranial suture biomechanics & growth", "Intramembranous ossification", "Pterion thin-bone clinical vulnerability", "Diploe venous emissary channels"],
    bloodSupply: "Middle meningeal artery internally; superficial temporal and occipital arteries externally.",
    articulations: "Sagittal suture (left parietal), coronal (frontal), lambdoid (occipital), squamous (right temporal), and sphenoid at the pterion.",
  },
  "bone-temporal-left": {
    researchKey: "skeletal/temporal-bone",
    histology: "Composite cranial bone combining thin squamous plates, pneumatized mastoid air cells, and the rock-dense endochondral petrous pyramid encasing the membranous labyrinth.",
    biologyTopics: ["Petrous bone density & inner-ear insulation", "Mastoid air-cell pneumatization", "Facial nerve canal (fallopian) anatomy", "Temporomandibular joint (TMJ) socket"],
    bloodSupply: "Middle meningeal, posterior auricular, occipital, and superficial temporal arteries.",
    articulations: "Left parietal, occipital, sphenoid, left zygomatic (zygomatic arch), and mandibular condyle (left TMJ).",
  },
  "bone-temporal-right": {
    researchKey: "skeletal/temporal-bone",
    histology: "Composite cranial bone combining thin squamous plates, pneumatized mastoid air cells, and the rock-dense endochondral petrous pyramid encasing the membranous labyrinth.",
    biologyTopics: ["Petrous bone density & inner-ear insulation", "Mastoid air-cell pneumatization", "Carotid canal & sigmoid sinus pathways", "Temporomandibular joint (TMJ) socket"],
    bloodSupply: "Middle meningeal, posterior auricular, occipital, and superficial temporal arteries.",
    articulations: "Right parietal, occipital, sphenoid, right zygomatic (zygomatic arch), and mandibular condyle (right TMJ).",
  },
  "bone-occipital": {
    researchKey: "skeletal/occipital-bone",
    histology: "Mixed-origin flat/irregular cranial bone: squamous part forms by intramembranous ossification while the basilar/condylar base around the foramen magnum forms by endochondral ossification.",
    biologyTopics: ["Foramen magnum & brainstem transition", "Atlanto-occipital nodding joint mechanics", "Endochondral vs intramembranous skull base", "Nuchal line & ligament attachment"],
    bloodSupply: "Occipital artery, posterior meningeal artery, and vertebral artery branches.",
    articulations: "Lambdoid suture with both parietal bones; temporal bones, sphenoid at the clivus, and C1 atlas via paired occipital condyles.",
  },
  "bone-sphenoid": {
    researchKey: "skeletal/sphenoid-bone",
    histology: "Irregular pneumatized cranial base keystone with thin cortical walls framing the air-filled sphenoid sinus, sella turcica cortical saddle, and dense neural foramen collars.",
    biologyTopics: ["Sella turcica & pituitary gland cradle", "Superior orbital fissure & cranial nerve exits", "Transsphenoidal surgical corridor", "Optic canal bone remodeling"],
    bloodSupply: "Middle meningeal, internal carotid cavernous branches, and sphenopalatine arteries.",
    articulations: "Directly touches all 7 other cranial bones (frontal, both parietals, both temporals, occipital, ethmoid) plus zygomatic, palatine, vomer, and maxilla.",
  },
  "bone-zygomatic-left": {
    researchKey: "skeletal/zygomatic-bone",
    histology: "Compact facial buttress bone with thick cortical stress-bearing rim and small internal cancellous core forming part of the zygomaticomaxillary masticatory pillar.",
    biologyTopics: ["Facial force-transfer buttress pillars", "Tripod fracture biomechanics", "Infraorbital & zygomaticofacial foramina", "Orbital floor & rim protection"],
    bloodSupply: "Maxillary (infraorbital), transverse facial, and lacrimal arteries.",
    articulations: "Left frontal, left maxilla, sphenoid greater wing, and left temporal bone (zygomatic arch).",
  },
  "bone-zygomatic-right": {
    researchKey: "skeletal/zygomatic-bone",
    histology: "Compact facial buttress bone with thick cortical stress-bearing rim and small internal cancellous core forming part of the zygomaticomaxillary masticatory pillar.",
    biologyTopics: ["Facial force-transfer buttress pillars", "Tripod fracture biomechanics", "Infraorbital & zygomaticofacial foramina", "Orbital floor & rim protection"],
    bloodSupply: "Maxillary (infraorbital), transverse facial, and lacrimal arteries.",
    articulations: "Right frontal, right maxilla, sphenoid greater wing, and right temporal bone (zygomatic arch).",
  },
  "bone-maxilla": {
    researchKey: "skeletal/maxilla",
    histology: "Pneumatized irregular facial bone lined internally by ciliated respiratory mucosa inside the maxillary sinuses, thickening into dense alveolar bone sockets around the upper tooth roots.",
    biologyTopics: ["Alveolar bone remodeling & orthodontics", "Maxillary sinus mucociliary clearance", "Le Fort midface fracture planes", "Hard palate & nasal floor development"],
    bloodSupply: "Superior alveolar, infraorbital, greater palatine, and sphenopalatine branches of the maxillary artery.",
    articulations: "Paired left/right maxillae meet at the intermaxillary suture; articulate with frontal, zygomatic, nasal, lacrimal, ethmoid, palatine, vomer, inferior conchae, and upper teeth.",
  },
  "bone-mandible": {
    researchKey: "skeletal/mandible",
    histology: "Thickest, densest facial bone formed of heavy outer cortical plates enclosing cancellous marrow, alveolar tooth sockets, and the bony mandibular canal shielding the inferior alveolar nerve.",
    biologyTopics: ["Class-III jaw lever biomechanics", "Temporomandibular joint fibrocartilage disc", "Alveolar remodeling with tooth loss", "Mandibular growth via condylar cartilage"],
    bloodSupply: "Inferior alveolar artery (maxillary artery) and facial artery submental/periosteal branches.",
    articulations: "Bilateral temporomandibular joints (TMJ) with temporal bones; lower dental arch occludes with maxilla.",
  },
  "bone-hyoid": {
    researchKey: "skeletal/hyoid-bone",
    histology: "Small U-shaped endochondral bone derived from the 2nd and 3rd pharyngeal arches, transitioning from cartilage-linked greater horns in youth to ossified adult cornu.",
    biologyTopics: ["Pharyngeal arch embryology", "Swallowing elevation & epiglottis seal", "Suprahyoid & infrahyoid muscle suspension", "Forensic & airway trauma landmarks"],
    bloodSupply: "Lingual artery (suprahyoid branch) and superior thyroid artery (infrahyoid branch).",
    articulations: "Unique floating bone — forms zero direct bony joints; suspended by stylohyoid ligaments and neck musculature.",
  },
  "bone-vertebra-c1-atlas": {
    researchKey: "skeletal/c1-atlas",
    histology: "Ring-shaped irregular bone with thick cortical lateral masses carrying concave hyaline-covered superior facets and a smooth anterior fovea dentis for the C2 odontoid peg.",
    biologyTopics: ["Atlanto-occipital nodding kinematics", "Transverse ligament safety harness", "Vertebral artery groove on posterior arch", "Jefferson axial-load burst fracture"],
    bloodSupply: "Vertebral artery muscular/periosteal twigs and ascending pharyngeal artery.",
    articulations: "Superiorly with occipital condyles of skull; inferiorly and anteriorly with C2 axis (lateral masses & median atlantoaxial pivot joint).",
    organShapeOverride: { kind: "vertebra", center: [0.0, 1.540, -0.044], scale: [0.028, 0.011, 0.022] },
  },
  "bone-vertebra-c2-axis": {
    researchKey: "skeletal/c2-axis",
    histology: "Irregular cervical vertebra featuring an elongated vertical cortical-cancellous odontoid process (dens) wrapped in hyaline cartilage anteriorly and thick laminae behind.",
    biologyTopics: ["Embryologic migration of C1 body into C2 dens", "Axial head rotation (~50% of total turn)", "Alar & transverse stabilizing ligaments", "Odontoid fracture blood-supply watershed"],
    bloodSupply: "Vertebral artery, ascending pharyngeal artery, and apical arcade branches feeding the dens.",
    articulations: "Superiorly with C1 atlas (median pivot & lateral facet joints); inferiorly with C3 vertebra via disc and facet joints.",
    organShapeOverride: { kind: "vertebra", center: [0.0, 1.522, -0.045], scale: [0.026, 0.015, 0.024] },
  },
  "bone-spine-cervical-c3-c7": {
    researchKey: "skeletal/cervical-vertebrae-c3-c7",
    histology: "Small oval cancellous vertebral bodies enclosed by thin cortical endplates, bifid spinous processes, and lateral transverse foramina rimmed by dense cortical rings.",
    biologyTopics: ["Cervical lordosis shock distribution", "Uncovertebral (Luschka) joints", "Vertebral artery transverse foramen course", "Cervical radiculopathy (C5–C7)"],
    bloodSupply: "Vertebral arteries and ascending/deep cervical arteries.",
    articulations: "C2 axis superiorly, T1 vertebra inferiorly; intervertebral discs and angled facet (zygapophyseal) joints across C3–C7.",
  },
  "bone-spine-thoracic-upper": {
    researchKey: "skeletal/thoracic-vertebrae-t1-t4",
    histology: "Heart-shaped cancellous vertebral bodies with hyaline-lined costal demifacets on both body and transverse processes; dense overlapping spinous laminae.",
    biologyTopics: ["Costovertebral rib-cage bracing", "T4 sternal angle anatomical plane", "Sympathetic chain origin (T1–L2)", "Thoracic canal diameter & cord vulnerability"],
    bloodSupply: "Supreme and upper posterior intercostal arteries.",
    articulations: "C7 superiorly, T5 inferiorly; ribs 1–4 via costovertebral and costotransverse joints.",
  },
  "bone-spine-thoracic-mid": {
    researchKey: "skeletal/thoracic-vertebrae-t5-t8",
    histology: "Classic heart-shaped cancellous thoracic bodies packed with vertical load-bearing trabeculae, prone to osteoporotic anterior wedging when trabecular struts thin.",
    biologyTopics: ["Primary thoracic kyphosis curve", "Osteoporotic wedge compression fractures", "Steep shingled spinous processes", "Watershed spinal cord blood supply (T4–T8)"],
    bloodSupply: "Posterior intercostal arteries from descending thoracic aorta.",
    articulations: "T4 superiorly, T9 inferiorly; ribs 5–8 via paired costal body and transverse facets.",
  },
  "bone-spine-thoracic-lower": {
    researchKey: "skeletal/thoracic-vertebrae-t9-t12",
    histology: "Broadening transitional cancellous vertebral blocks with single full costal facets on T10–T12 and thickened cortical pedicles absorbing thoracolumbar bending moments.",
    biologyTopics: ["Thoracolumbar junction stress concentration", "Conus medullaris termination (L1/L2)", "Great radicular artery of Adamkiewicz", "Diaphragmatic crura vertebral anchoring"],
    bloodSupply: "Lower posterior intercostal and subcostal arteries.",
    articulations: "T8 superiorly, L1 inferiorly; ribs 9–12 posteriorly (ribs 11–12 lack transverse facets).",
  },
  "bone-spine-lumbar-l1-l5": {
    researchKey: "skeletal/lumbar-vertebrae-l1-l5",
    histology: "Massive kidney-shaped cancellous bodies reinforced by dense orthogonal vertical and horizontal trabeculae, stout pedicles, and sagittal-oriented interlocking facet joints.",
    biologyTopics: ["Lumbar lordosis & bipedal weight bearing", "Intervertebral disc nucleus pulposus loading", "Spinal stenosis & cauda equina protection", "Pedicle screw surgical anchor anatomy"],
    bloodSupply: "Paired lumbar arteries branching directly off the abdominal aorta.",
    articulations: "T12 superiorly, sacrum (S1) inferiorly via L5–S1 disc and paired facet joints.",
  },
  "bone-sacrum": {
    researchKey: "skeletal/sacrum",
    histology: "Triangular wedge of 5 fused cancellous-cortical vertebrae pierced anteriorly and posteriorly by 4 pairs of sacral foramina for S1–S4 nerve roots.",
    biologyTopics: ["Force transmission through sacroiliac joints", "Sex-related pelvic curvature differences", "Sacral canal & caudal epidural block", "Sacrotuberous & sacrospinous ligament bracing"],
    bloodSupply: "Median sacral artery, lateral sacral arteries (internal iliac), and iliolumbar artery.",
    articulations: "L5 vertebra superiorly, coccyx inferiorly, and both iliac wings laterally via auricular sacroiliac (SI) joints.",
  },
  "bone-coccyx": {
    researchKey: "skeletal/coccyx",
    histology: "3–5 fused vestigial cancellous-cortical vertebral ossicles linked by a fibrous or synovial sacrococcygeal disc joint.",
    biologyTopics: ["Tripod sitting load distribution", "Pelvic floor levator ani posterior anchor", "Coccydynia trauma & healing", "Fusion timing in young adulthood"],
    bloodSupply: "Median sacral artery and lateral sacral artery terminal twigs.",
    articulations: "Apex of the sacrum at the sacrococcygeal joint.",
  },
  "bone-sternum-manubrium": {
    researchKey: "skeletal/manubrium",
    histology: "Flat cancellous bone packed with active lifelong red marrow inside thin cortical walls, indented laterally with fibrocartilaginous and hyaline articular notches.",
    biologyTopics: ["Sternal angle (Louis) landmark", "Sternoclavicular joint shock absorption", "Adult red marrow persistence", "Mediastinal great-vessel shielding"],
    bloodSupply: "Internal thoracic (mammary) artery perforating and sternal branches.",
    articulations: "Both clavicles (sternoclavicular joints), costal cartilages of ribs 1 and 2, and sternal body (manubriosternal joint).",
  },
  "bone-sternum-body": {
    researchKey: "skeletal/sternal-body",
    histology: "Four fused sternebrae of dense flat cortical armor enclosing rich hematopoietic red marrow trabeculae throughout adult life.",
    biologyTopics: ["CPR compression biomechanics", "Median sternotomy cardiac access", "Hematopoiesis in flat axial bones", "Developmental fusion of sternebrae"],
    bloodSupply: "Paired internal thoracic arteries running just lateral behind costal cartilages.",
    articulations: "Manubrium superiorly, xiphoid process inferiorly, and direct costal cartilages of true ribs 2–7 laterally.",
  },
  "bone-sternum-xiphoid": {
    researchKey: "skeletal/xiphoid-process",
    histology: "Begins as flexible hyaline cartilage plate in youth, progressively undergoing endochondral ossification between ages 25 and 40+.",
    biologyTopics: ["Late-life cartilage-to-bone ossification", "Anterior diaphragm & linea alba anchor", "CPR safety margin above liver", "Epigastric palpation variations"],
    bloodSupply: "Superior epigastric and musculophrenic branches of internal thoracic artery.",
    articulations: "Sternal body superiorly at the xiphisternal symphysis; borders 7th costal cartilage.",
  },
  "bone-clavicle-left": {
    researchKey: "skeletal/clavicle",
    histology: "Unique S-curved long bone lacking a classic hollow medullary cavity; forms mostly via intramembranous ossification with dense cortical walls over spongy bone.",
    biologyTopics: ["First bone to ossify, last to fuse", "Mid-third fracture mechanics", "Subclavian neurovascular arch clearance", "Rotary 'key' motion during arm elevation"],
    bloodSupply: "Suprascapular, thoracoacromial, and internal thoracic arteries.",
    articulations: "Medially with manubrium (sternoclavicular joint); laterally with left scapula acromion (acromioclavicular joint).",
  },
  "bone-clavicle-right": {
    researchKey: "skeletal/clavicle",
    histology: "Unique S-curved long bone lacking a classic hollow medullary cavity; forms mostly via intramembranous ossification with dense cortical walls over spongy bone.",
    biologyTopics: ["First bone to ossify, last to fuse", "Mid-third fracture mechanics", "AC joint ligament stabilization", "Rotary 'key' motion during arm elevation"],
    bloodSupply: "Suprascapular, thoracoacromial, and internal thoracic arteries.",
    articulations: "Medially with manubrium (sternoclavicular joint); laterally with right scapula acromion (acromioclavicular joint).",
  },
  "bone-scapula-left": {
    researchKey: "skeletal/scapula",
    histology: "Paper-thin translucent flat blade reinforced around its lateral pillar, scapular spine, coracoid, and glenoid rim by thick compact cortical ridges.",
    biologyTopics: ["Scapulothoracic gliding mechanics", "2:1 glenohumeral-scapulothoracic rhythm", "17 muscle attachment topography", "Glenoid labrum socket deepening"],
    bloodSupply: "Suprascapular, circumflex scapular, and dorsal scapular anastomotic ring.",
    articulations: "Left clavicle (AC joint) and left humeral head (glenohumeral joint); glides functionally over posterior ribs 2–7.",
  },
  "bone-scapula-right": {
    researchKey: "skeletal/scapula",
    histology: "Paper-thin translucent flat blade reinforced around its lateral pillar, scapular spine, coracoid, and glenoid rim by thick compact cortical ridges.",
    biologyTopics: ["Scapulothoracic gliding mechanics", "2:1 glenohumeral-scapulothoracic rhythm", "17 muscle attachment topography", "Glenoid labrum socket deepening"],
    bloodSupply: "Suprascapular, circumflex scapular, and dorsal scapular anastomotic ring.",
    articulations: "Right clavicle (AC joint) and right humeral head (glenohumeral joint); glides functionally over posterior ribs 2–7.",
  },
  "bone-humerus-left": {
    researchKey: "skeletal/humerus",
    histology: "Classic long bone: thick cylindrical cortical diaphysis enclosing marrow cavity, widening into trabecular epiphyses capped with smooth hyaline articular cartilage.",
    biologyTopics: ["Three nerve-danger fracture zones", "Surgical vs anatomical neck mechanics", "Bicipital groove tendon pulley", "Elbow carrying angle geometry"],
    bloodSupply: "Anterior/posterior circumflex humeral arteries (head) and profunda brachii nutrient artery (shaft).",
    articulations: "Left scapula glenoid (shoulder), left radius (capitulum), and left ulna (trochlea).",
  },
  "bone-humerus-right": {
    researchKey: "skeletal/humerus",
    histology: "Classic long bone: thick cylindrical cortical diaphysis enclosing marrow cavity, widening into trabecular epiphyses capped with smooth hyaline articular cartilage.",
    biologyTopics: ["Three nerve-danger fracture zones", "Surgical vs anatomical neck mechanics", "Supracondylar elbow vulnerability", "Elbow carrying angle geometry"],
    bloodSupply: "Anterior/posterior circumflex humeral arteries (head) and profunda brachii nutrient artery (shaft).",
    articulations: "Right scapula glenoid (shoulder), right radius (capitulum), and right ulna (trochlea).",
  },
  "bone-radius-left": {
    researchKey: "skeletal/radius",
    histology: "Slender curved long bone with thick triangular cortical shaft broadening distally into dense trabecular wrist bone for compressive load transfer.",
    biologyTopics: ["Pronation-supination pivot geometry", "Interosseous membrane force sharing", "Colles distal wrist fracture", "Radial head annular ligament mechanics"],
    bloodSupply: "Anterior interosseous nutrient artery and radial artery periosteal branches.",
    articulations: "Left humerus capitulum, left ulna (proximal & distal radioulnar joints), and scaphoid/lunate carpals at wrist.",
  },
  "bone-radius-right": {
    researchKey: "skeletal/radius",
    histology: "Slender curved long bone with thick triangular cortical shaft broadening distally into dense trabecular wrist bone for compressive load transfer.",
    biologyTopics: ["Pronation-supination pivot geometry", "Interosseous membrane force sharing", "Nursemaid's elbow subluxation", "Radial pulse anatomical landmark"],
    bloodSupply: "Anterior interosseous nutrient artery and radial artery periosteal branches.",
    articulations: "Right humerus capitulum, right ulna (proximal & distal radioulnar joints), and scaphoid/lunate carpals at wrist.",
  },
  "bone-ulna-left": {
    researchKey: "skeletal/ulna",
    histology: "Tapered long bone broadest at its proximal cancellous olecranon hook and slender distally near the ulnar head, edged by a crisp subcutaneous cortical crest.",
    biologyTopics: ["Trochlear hinge joint stability", "Olecranon triceps lever arm", "Triangular fibrocartilage complex (TFCC)", "Nightstick & Monteggia fracture patterns"],
    bloodSupply: "Anterior interosseous nutrient artery and ulnar collateral arteries.",
    articulations: "Left humerus trochlea (elbow hinge) and left radius (proximal & distal radioulnar pivot joints).",
  },
  "bone-ulna-right": {
    researchKey: "skeletal/ulna",
    histology: "Tapered long bone broadest at its proximal cancellous olecranon hook and slender distally near the ulnar head, edged by a crisp subcutaneous cortical crest.",
    biologyTopics: ["Trochlear hinge joint stability", "Olecranon triceps lever arm", "Triangular fibrocartilage complex (TFCC)", "Nightstick & Monteggia fracture patterns"],
    bloodSupply: "Anterior interosseous nutrient artery and ulnar collateral arteries.",
    articulations: "Right humerus trochlea (elbow hinge) and right radius (proximal & distal radioulnar pivot joints).",
  },
  "bone-hand-left": {
    researchKey: "skeletal/hand-complex",
    histology: "27 miniature short and long bones combining thick cortical shafts for finger flexion strength with thin hyaline-coated gliding articular surfaces at 29+ joints.",
    biologyTopics: ["Thumb carpometacarpal saddle opposition", "Flexor pulley (A1–A5) biomechanics", "Carpal tunnel osseofibrous arch", "Precision pinch vs power grip"],
    bloodSupply: "Superficial and deep palmar arterial arches (radial and ulnar arteries).",
    articulations: "Left radius (radiocarpal joint) and TFCC across 8 carpals, 5 metacarpals, and 14 phalanges.",
    organShapeOverride: { kind: "hand_bones", center: [0.340, 0.808, 0.022], scale: [0.026, 0.056, 0.016] },
  },
  "bone-hand-right": {
    researchKey: "skeletal/hand-complex",
    histology: "27 miniature short and long bones combining thick cortical shafts for finger flexion strength with thin hyaline-coated gliding articular surfaces at 29+ joints.",
    biologyTopics: ["Thumb carpometacarpal saddle opposition", "Flexor pulley (A1–A5) biomechanics", "Carpal tunnel osseofibrous arch", "Precision pinch vs power grip"],
    bloodSupply: "Superficial and deep palmar arterial arches (radial and ulnar arteries).",
    articulations: "Right radius (radiocarpal joint) and TFCC across 8 carpals, 5 metacarpals, and 14 phalanges.",
    organShapeOverride: { kind: "hand_bones", center: [-0.340, 0.808, 0.022], scale: [0.026, 0.056, 0.016] },
  },
  "bone-ilium-left": {
    researchKey: "skeletal/ilium",
    histology: "Broad flat pelvic bone packed with persistent adult hematopoietic red marrow between smooth cortical plates, thickening sharply along the iliac crest and sciatic buttress.",
    biologyTopics: ["Tri-radiate acetabular cartilage fusion", "Adult bone marrow biopsy landmark", "Sacroiliac load-transfer arch", "Bipedal gluteal lever evolution"],
    bloodSupply: "Iliolumbar, superior gluteal, deep circumflex iliac, and obturator arteries.",
    articulations: "Sacrum (left SI joint), left ischium, left pubis, and left femoral head via upper acetabulum.",
  },
  "bone-ilium-right": {
    researchKey: "skeletal/ilium",
    histology: "Broad flat pelvic bone packed with persistent adult hematopoietic red marrow between smooth cortical plates, thickening sharply along the iliac crest and sciatic buttress.",
    biologyTopics: ["Tri-radiate acetabular cartilage fusion", "Intercristal L4 spinal tap landmark", "Sacroiliac load-transfer arch", "Bipedal gluteal lever evolution"],
    bloodSupply: "Iliolumbar, superior gluteal, deep circumflex iliac, and obturator arteries.",
    articulations: "Sacrum (right SI joint), right ischium, right pubis, and right femoral head via upper acetabulum.",
  },
  "bone-ischium-left": {
    researchKey: "skeletal/ischium",
    histology: "Heavy curved cortical-cancellous bone reinforced at the weight-bearing ischial tuberosity to resist tensile pull from proximal hamstring tendons.",
    biologyTopics: ["Seated weight-bearing tuberosity", "Greater & lesser sciatic notches", "Hamstring apophyseal avulsion injuries", "Obturator foramen weight optimization"],
    bloodSupply: "Inferior gluteal, internal pudendal, and obturator arteries.",
    articulations: "Left ilium, left pubis, and left femoral head (posteroinferior acetabulum).",
  },
  "bone-ischium-right": {
    researchKey: "skeletal/ischium",
    histology: "Heavy curved cortical-cancellous bone reinforced at the weight-bearing ischial tuberosity to resist tensile pull from proximal hamstring tendons.",
    biologyTopics: ["Seated weight-bearing tuberosity", "Greater & lesser sciatic notches", "Hamstring apophyseal avulsion injuries", "Obturator foramen weight optimization"],
    bloodSupply: "Inferior gluteal, internal pudendal, and obturator arteries.",
    articulations: "Right ilium, right pubis, and right femoral head (posteroinferior acetabulum).",
  },
  "bone-pubis-symphysis": {
    researchKey: "skeletal/pubic-symphysis",
    histology: "Paired cortical-cancellous pubic bones capped by thin hyaline cartilage plates fused centrally by a resilient fibrocartilaginous interpubic disc.",
    biologyTopics: ["Cartilaginous symphysis shock absorption", "Relaxin-mediated pregnancy flexibility", "Anterior pelvic ring stability", "Osteitis pubis in kicking athletes"],
    bloodSupply: "Obturator, inferior epigastric, and internal pudendal arterial twigs.",
    articulations: "Connects left and right pubic bones at midline; continuous with ilia and ischia forming the obturator ring.",
  },
  "bone-femur-left": {
    researchKey: "skeletal/femur",
    histology: "Thickest cortical long-bone tube in humans; femoral head and neck feature orthogonal tension/compression trabecular arcs (Ward triangle) lined with thick hyaline cartilage.",
    biologyTopics: ["Trabecular stress-line remodeling (Wolff law)", "Femoral head retinacular blood supply", "Bicondylar valgus knee angle", "Hip fracture biomechanical zones"],
    bloodSupply: "Medial & lateral femoral circumflex arteries (head/neck); profunda femoris perforating nutrient arteries (shaft).",
    articulations: "Left acetabulum (hip ball-and-socket), left patella, and left tibia (knee condyles).",
  },
  "bone-femur-right": {
    researchKey: "skeletal/femur",
    histology: "Thickest cortical long-bone tube in humans; femoral head and neck feature orthogonal tension/compression trabecular arcs (Ward triangle) lined with thick hyaline cartilage.",
    biologyTopics: ["Trabecular stress-line remodeling (Wolff law)", "Femoral head retinacular blood supply", "Bicondylar valgus knee angle", "Hip fracture biomechanical zones"],
    bloodSupply: "Medial & lateral femoral circumflex arteries (head/neck); profunda femoris perforating nutrient arteries (shaft).",
    articulations: "Right acetabulum (hip ball-and-socket), right patella, and right tibia (knee condyles).",
  },
  "bone-patella-left": {
    researchKey: "skeletal/patella",
    histology: "Largest sesamoid bone: dense cancellous interior wrapped in thin anterior cortex and the thickest hyaline articular cartilage in the body (up to 5–6 mm) posteriorly.",
    biologyTopics: ["Sesamoid pulley leverage (+30% extension)", "Thickest articular cartilage wear mechanics", "Patellofemoral Q-angle tracking", "Childhood endochondral ossification (ages 3–5)"],
    bloodSupply: "Peripatellar anastomotic arterial ring (genicular arteries).",
    articulations: "Trochlear groove of distal left femur (patellofemoral joint).",
  },
  "bone-patella-right": {
    researchKey: "skeletal/patella",
    histology: "Largest sesamoid bone: dense cancellous interior wrapped in thin anterior cortex and the thickest hyaline articular cartilage in the body (up to 5–6 mm) posteriorly.",
    biologyTopics: ["Sesamoid pulley leverage (+30% extension)", "Thickest articular cartilage wear mechanics", "Patellofemoral Q-angle tracking", "Childhood endochondral ossification (ages 3–5)"],
    bloodSupply: "Peripatellar anastomotic arterial ring (genicular arteries).",
    articulations: "Trochlear groove of distal right femur (patellofemoral joint).",
  },
  "bone-tibia-left": {
    researchKey: "skeletal/tibia",
    histology: "Heavy triangular cortical diaphysis engineered like an I-beam against anterior-posterior bending; wide cancellous proximal plateau cushioned by C-shaped fibrocartilage menisci.",
    biologyTopics: ["Meniscal shock-distribution mechanics", "Watershed distal third fracture healing", "Intraosseous emergency marrow access", "Ankle mortise medial malleolus grip"],
    bloodSupply: "Posterior tibial nutrient artery (largest in body) and anterior tibial periosteal twigs.",
    articulations: "Left femur condyles (knee), left fibula (superior & inferior tibiofibular joints), and left talus (ankle).",
  },
  "bone-tibia-right": {
    researchKey: "skeletal/tibia",
    histology: "Heavy triangular cortical diaphysis engineered like an I-beam against anterior-posterior bending; wide cancellous proximal plateau cushioned by C-shaped fibrocartilage menisci.",
    biologyTopics: ["Meniscal shock-distribution mechanics", "Osgood-Schlatter apophyseal traction", "Intraosseous emergency marrow access", "Ankle mortise medial malleolus grip"],
    bloodSupply: "Posterior tibial nutrient artery (largest in body) and anterior tibial periosteal twigs.",
    articulations: "Right femur condyles (knee), right fibula (superior & inferior tibiofibular joints), and right talus (ankle).",
  },
  "bone-fibula-left": {
    researchKey: "skeletal/fibula",
    histology: "Slender non-weight-bearing cortical splint bone with thin marrow core, rich interosseous periosteal surface for muscle attachment, and expanded distal malleolus.",
    biologyTopics: ["Ankle mortise lateral stability", "Free vascularized fibular bone grafting", "Common fibular nerve neck vulnerability", "Maisonneuve high ankle sprain force path"],
    bloodSupply: "Fibular (peroneal) artery nutrient and periosteal branches.",
    articulations: "Left tibia (proximal & distal tibiofibular joints) and left talus (lateral ankle mortise).",
  },
  "bone-fibula-right": {
    researchKey: "skeletal/fibula",
    histology: "Slender non-weight-bearing cortical splint bone with thin marrow core, rich interosseous periosteal surface for muscle attachment, and expanded distal malleolus.",
    biologyTopics: ["Ankle mortise lateral stability", "Free vascularized fibular bone grafting", "Common fibular nerve neck vulnerability", "Maisonneuve high ankle sprain force path"],
    bloodSupply: "Fibular (peroneal) artery nutrient and periosteal branches.",
    articulations: "Right tibia (proximal & distal tibiofibular joints) and right talus (lateral ankle mortise).",
  },
  "bone-foot-left": {
    researchKey: "skeletal/foot-complex",
    histology: "26 short and miniature long bones arranged into three interlocking load-bearing arches with spongy impact-absorbing tarsals and thick plantar cortical metatarsal beams.",
    biologyTopics: ["Windlass mechanism of plantar arch stiffening", "Medial, lateral & transverse arch geometry", "Heel-strike to toe-off gait lever shift", "Metatarsal stress fracture remodeling"],
    bloodSupply: "Dorsalis pedis, lateral/medial plantar arteries, and deep plantar arterial arch.",
    articulations: "Left tibia and fibula (ankle mortise) across 7 tarsals, 5 metatarsals, and 14 phalanges.",
    organShapeOverride: { kind: "foot_bones", center: [0.102, 0.038, 0.044], scale: [0.036, 0.028, 0.088] },
  },
  "bone-foot-right": {
    researchKey: "skeletal/foot-complex",
    histology: "26 short and miniature long bones arranged into three interlocking load-bearing arches with spongy impact-absorbing tarsals and thick plantar cortical metatarsal beams.",
    biologyTopics: ["Windlass mechanism of plantar arch stiffening", "Medial, lateral & transverse arch geometry", "Heel-strike to toe-off gait lever shift", "Metatarsal stress fracture remodeling"],
    bloodSupply: "Dorsalis pedis, lateral/medial plantar arteries, and deep plantar arterial arch.",
    articulations: "Right tibia and fibula (ankle mortise) across 7 tarsals, 5 metatarsals, and 14 phalanges.",
    organShapeOverride: { kind: "foot_bones", center: [-0.102, 0.038, 0.044], scale: [0.036, 0.028, 0.088] },
  },
};

function enrichCoreBone(b: AnatomyStructure): AnatomyStructure {
  const meta = CORE_BONE_RESEARCH[b.id];
  if (!meta) return b;
  return {
    ...b,
    researchKey: meta.researchKey,
    histology: meta.histology,
    biologyTopics: meta.biologyTopics,
    bloodSupply: meta.bloodSupply,
    articulations: meta.articulations,
    ...(meta.organShapeOverride ? { organShape: meta.organShapeOverride } : {}),
  };
}

/* =========================================================================
 * F. EXPANDED FACIAL, CRANIAL & AUDITORY OSSICLE BONES (+18)
 * ========================================================================= */
const FACIAL_AND_OSSICLE_BONES: AnatomyStructure[] = [
  ...([
    { key: "left", label: "Left", latin: "sinistra", sign: 1 as const },
    { key: "right", label: "Right", latin: "dextra", sign: -1 as const },
  ]).map((s): AnatomyStructure => ({
    id: `bone-maxilla-${s.key}`,
    name: `${s.label} Maxilla`,
    latinName: `Maxilla ${s.latin}`,
    system: "skeletal",
    subsystem: "Facial & Sensory Bones",
    region: "head_neck",
    color: "#e2e8f0",
    radiusMm: 7.4,
    points: [
      [0.008 * s.sign, 1.592, 0.080],
      [0.022 * s.sign, 1.596, 0.078],
      [0.036 * s.sign, 1.600, 0.068],
      [0.042 * s.sign, 1.594, 0.052],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: `Paired ${s.key} upper jawbone, orbital floor & maxillary sinus chamber`,
    whatItDoes: `Forms the ${s.key} half of the upper dental arch, anterior hard palate roof, lateral nasal wall, and orbital floor while housing the air-filled ${s.key} maxillary sinus.`,
    pathwaySummary: `Extends from the intermaxillary midline suture laterally under the ${s.key} eye socket toward the ${s.key} zygomatic cheekbone, climbing nasally as the frontal process to brace the nasal bridge.`,
    connectedTo: ["bone-maxilla", "bone-frontal", `bone-zygomatic-${s.key}`, `bone-nasal-${s.key}`, `bone-lacrimal-${s.key}`, `bone-palatine-${s.key}`, "bone-mandible"],
    clinicalRelevance: `The ${s.key} infraorbital nerve exits directly beneath the orbital rim; orbital floor blowout fractures can trap eye muscles or numb the upper cheek and lip on the ${s.key} side.`,
    clinicalImpact: `Fracture of the ${s.key} maxilla shifts upper molar alignment, bruises the lower eyelid, and can fill the ${s.key} maxillary sinus with blood.`,
    funFact: `Each maxilla contributes to three major facial cavities at once: the roof of your mouth, the floor of your eye socket, and the sidewall of your nose.`,
    researchSectionId: "skeletal-architecture",
    researchKey: "skeletal/maxilla",
    histology: "Pneumatized irregular facial bone with compact alveolar ridges around upper tooth roots and thin sinus walls lined by pseudostratified ciliated respiratory epithelium.",
    biologyTopics: ["Maxillary sinus drainage ostium", "Alveolar socket periodontal ligament", "Infraorbital foramen anatomy", "Midface buttress force dispersion"],
    bloodSupply: "Superior alveolar, infraorbital, and greater palatine branches of the maxillary artery.",
    articulations: `Opposite maxilla at midline, frontal, ${s.key} zygomatic, ${s.key} nasal, ${s.key} lacrimal, ${s.key} palatine, ethmoid, vomer, and upper teeth.`,
    layerDepth: 2,
    shapeKind: "bone",
    sources: [
      { title: "Anatomy, Head and Neck, Maxilla", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK538527/" },
      { title: "7.2 The Skull", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-2-the-skull" },
    ],
  })),
  ...([
    { key: "left", label: "Left", latin: "sinistrum", sign: 1 as const },
    { key: "right", label: "Right", latin: "dextrum", sign: -1 as const },
  ]).map((s): AnatomyStructure => ({
    id: `bone-nasal-${s.key}`,
    name: `${s.label} Nasal Bone`,
    latinName: `Os nasale ${s.latin}`,
    system: "skeletal",
    subsystem: "Facial & Sensory Bones",
    region: "head_neck",
    color: "#f1f5f9",
    radiusMm: 3.4,
    points: [
      [0.004 * s.sign, 1.638, 0.082],
      [0.008 * s.sign, 1.628, 0.087],
      [0.011 * s.sign, 1.618, 0.090],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: `Small oblong bony plate forming the upper ${s.key} bridge of the nose`,
    whatItDoes: `Pairs across the midline to form the sturdy upper bony bridge of the nose and anchor the flexible upper lateral nasal cartilages that shape the nostril airway.`,
    pathwaySummary: `Drops slightly forward and outward from the frontal bone's nasal notch down to meet the upper lateral nasal cartilage and ${s.key} maxilla frontal process.`,
    connectedTo: ["bone-frontal", `bone-maxilla-${s.key}`, "bone-ethmoid", "skin-facial-epidermis"],
    clinicalRelevance: `Because they jut forward with minimal soft-tissue padding, the nasal bones are the single most frequently fractured bones in the entire human face.`,
    clinicalImpact: `A broken ${s.key} nasal bone causes brisk nosebleeds, rapid periorbital bruising, crooked bridge alignment, or partial airway blockage if the septum shifts too.`,
    funFact: `Only the upper third of your nose is actually bone—the lower two-thirds you can wiggle gently from side to side are sculpted from springy hyaline cartilage.`,
    researchSectionId: "skeletal-architecture",
    researchKey: "skeletal/nasal-bone",
    histology: "Thin flat dermal (intramembranous) bone plate transitioning inferiorly into flexible hyaline nasal cartilage.",
    biologyTopics: ["Nasal bridge fracture patterns", "Septal hematoma screening", "Intramembranous facial bone origin", "Cartilage-bone airway transition"],
    bloodSupply: "Dorsal nasal (ophthalmic), angular (facial), and anterior ethmoidal arteries.",
    articulations: `Opposite nasal bone at internasal suture, frontal bone, ${s.key} maxilla, and perpendicular plate of ethmoid.`,
    layerDepth: 2,
    shapeKind: "bone",
    sources: [
      { title: "Anatomy, Thorax, Intercostal Nerves", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK538238/" },
      { title: "7.2 The Skull", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-2-the-skull" },
    ],
  })),
  {
    id: "bone-ethmoid",
    name: "Ethmoid Bone",
    latinName: "Os ethmoidale",
    system: "skeletal",
    subsystem: "Cranial Vault",
    region: "head_neck",
    color: "#cbd5e1",
    radiusMm: 6.2,
    points: [
      [0.0, 1.630, 0.056],
      [0.0, 1.622, 0.064],
      [0.0, 1.610, 0.062],
      [0.0, 1.600, 0.056],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Feather-light honeycomb bone housing olfactory cribriform plate & ethmoid air cells",
    whatItDoes: "Sits tucked between both eye sockets forming the roof of the nasal cavity, the upper bony nasal septum, the delicate honeycomb ethmoid air sinuses, and the tiny perforated cribriform plate through which smell fibers reach the brain.",
    pathwaySummary: "Spans downward from the midline crista galli and cribriform plate inside the anterior cranial fossa into the perpendicular septal plate and two scrolled lateral labyrinths (superior and middle nasal conchae).",
    connectedTo: ["bone-frontal", "bone-sphenoid", "bone-vomer", "bone-nasal-left", "bone-nasal-right", "cns-cn1-olfactory", "resp-nasal-cavity"],
    clinicalRelevance: "Because its paper-thin cribriform plate sits millimeters beneath the brain's frontal lobe, severe midface blows can crack it—causing clear watery CSF fluid to drip from the nose and risking loss of smell (anosmia).",
    clinicalImpact: "Ethmoid fractures risk CSF rhinorrhea, meningitis exposure, orbital wall bleeding, or shearing of delicate olfactory nerve filaments entering the cranial vault.",
    funFact: "Its lateral wall between your eye socket and nose (the lamina papyracea) is literally translated as 'paper-thin plate'—often thinner than a single sheet of postcard paper.",
    researchSectionId: "skeletal-architecture",
    researchKey: "skeletal/ethmoid-bone",
    histology: "Ultra-thin endochondral cortical honeycomb walls enclosing mucus-lined ethmoidal air cells and perforated by olfactory foramina.",
    biologyTopics: ["Cribriform plate & smell transduction", "Ethmoid air-cell sinus drainage", "Turbinate airflow warming & humidification", "CSF rhinorrhea barrier anatomy"],
    bloodSupply: "Anterior and posterior ethmoidal arteries (ophthalmic artery) and sphenopalatine artery.",
    articulations: "Frontal, sphenoid, vomer, both maxillae, nasals, lacrimals, palatines, and inferior nasal conchae.",
    layerDepth: 2,
    shapeKind: "bone",
    sources: [
      { title: "Anatomy, Head and Neck, Ethmoid Bone", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK544328/" },
      { title: "7.2 The Skull", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-2-the-skull" },
    ],
  },
  {
    id: "bone-vomer",
    name: "Vomer",
    latinName: "Vomer",
    system: "skeletal",
    subsystem: "Facial & Sensory Bones",
    region: "head_neck",
    color: "#cbd5e1",
    radiusMm: 3.4,
    points: [
      [0.0, 1.610, 0.036],
      [0.0, 1.602, 0.048],
      [0.0, 1.594, 0.062],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Plowshare-shaped lower posterior blade of the bony nasal septum",
    whatItDoes: "Forms the sturdy lower-rear partition separating the left and right nasal airway passages so incoming air flows smoothly in two conditioned streams toward the throat.",
    pathwaySummary: "Wedged obliquely between the sphenoid body behind, the ethmoid perpendicular plate above, the septal cartilage in front, and the hard palate floor below.",
    connectedTo: ["bone-sphenoid", "bone-ethmoid", "bone-maxilla", "bone-palatine-left", "bone-palatine-right", "resp-nasal-cavity"],
    clinicalRelevance: "Subtle bending or overgrowth along the vomer-cartilage seam is a classic cause of a deviated nasal septum, narrowing one nostril and causing chronic congestion or snoring.",
    clinicalImpact: "Fracture or sharp deviation of the vomer obstructs smooth nasal airflow and can injure the richly vascularized septal mucosa, causing brisk posterior nosebleeds.",
    funFact: "Its Latin name means 'plowshare'—early anatomists saw an uncanny resemblance between this slender tilted blade and the curved iron share on a wooden farm plow.",
    researchSectionId: "skeletal-architecture",
    researchKey: "skeletal/vomer",
    histology: "Thin flat midline intramembranous bone plate lined on both sides by vascular respiratory nasal mucosa.",
    biologyTopics: ["Deviated nasal septum mechanics", "Kiesselbach & posterior septal blood supply", "Endochondral vs dermal septum development", "Bilateral laminar nasal airflow"],
    bloodSupply: "Sphenopalatine artery (posterior septal branch), anterior ethmoidal, and greater palatine arteries.",
    articulations: "Sphenoid, ethmoid perpendicular plate, septal cartilage, both maxillae, and both palatine bones.",
    layerDepth: 2,
    shapeKind: "bone",
    sources: [
      { title: "7.1 Divisions of the Skeletal System", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-1-divisions-of-the-skeletal-system" },
      { title: "7.2 The Skull", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-2-the-skull" },
    ],
  },
  ...([
    { key: "left", label: "Left", latin: "sinistrum", sign: 1 as const },
    { key: "right", label: "Right", latin: "dextrum", sign: -1 as const },
  ]).map((s): AnatomyStructure => ({
    id: `bone-lacrimal-${s.key}`,
    name: `${s.label} Lacrimal Bone`,
    latinName: `Os lacrimale ${s.latin}`,
    system: "skeletal",
    subsystem: "Facial & Sensory Bones",
    region: "head_neck",
    color: "#dbe4ee",
    radiusMm: 2.8,
    points: [
      [0.016 * s.sign, 1.628, 0.068],
      [0.018 * s.sign, 1.620, 0.064],
      [0.016 * s.sign, 1.612, 0.060],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: `Smallest, most fragile facial bone cradling the ${s.key} tear drainage sac`,
    whatItDoes: `Shapes the delicate front-inner wall of the ${s.key} eye socket and carves a smooth vertical groove (lacrimal fossa) cradling the tear sac that drains tears into the nose.`,
    pathwaySummary: `Tucked neatly inside the medial orbit between the frontal process of the ${s.key} maxilla anteriorly and the paper-thin ethmoid plate posteriorly.`,
    connectedTo: ["bone-frontal", `bone-maxilla-${s.key}`, "bone-ethmoid", `bone-nasal-concha-inferior-${s.key}`],
    clinicalRelevance: `Blockage along the tear duct cradled in the lacrimal groove causes constant watery eyes (epiphora) or painful inner-corner tear-sac infection (dacryocystitis).`,
    clinicalImpact: `Blunt medial orbital trauma can easily crack this fingernail-sized bone, risking tear-duct scarring or nosebleed into the corner of the eye.`,
    funFact: `Each lacrimal bone is roughly the exact size, thickness, and curved shape of a small pinky fingernail—yet it builds the plumbing channel that makes your nose run whenever you cry!`,
    researchSectionId: "skeletal-architecture",
    researchKey: "skeletal/lacrimal-bone",
    histology: "Ultra-thin delicate flat intramembranous facial bone forming a smooth concave groove for the membranous lacrimal sac.",
    biologyTopics: ["Nasolacrimal tear drainage system", "Medial orbital wall anatomy", "Dacryocystitis infection pathway", "Facial intramembranous bones"],
    bloodSupply: "Anterior ethmoidal and angular arteries.",
    articulations: `Frontal bone, ethmoid labyrinth, ${s.key} maxilla, and ${s.key} inferior nasal concha.`,
    layerDepth: 2,
    shapeKind: "bone",
    sources: [
      { title: "Anatomy, Head and Neck, Lacrimal Bone", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK539851/" },
      { title: "7.2 The Skull", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-2-the-skull" },
    ],
  })),
  ...([
    { key: "left", label: "Left", latin: "sinistrum", sign: 1 as const },
    { key: "right", label: "Right", latin: "dextrum", sign: -1 as const },
  ]).map((s): AnatomyStructure => ({
    id: `bone-palatine-${s.key}`,
    name: `${s.label} Palatine Bone`,
    latinName: `Os palatinum ${s.latin}`,
    system: "skeletal",
    subsystem: "Facial & Sensory Bones",
    region: "head_neck",
    color: "#dbe4ee",
    radiusMm: 3.8,
    points: [
      [0.010 * s.sign, 1.590, 0.042],
      [0.018 * s.sign, 1.594, 0.046],
      [0.020 * s.sign, 1.606, 0.048],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: `L-shaped bone finishing the rear roof of the mouth & ${s.key} nasal wall`,
    whatItDoes: `Completes the posterior quarter of the hard palate roof of the mouth, contributes a narrow strip to the back of the nasal wall, and reaches upward to support the deep rear corner of the ${s.key} eye socket.`,
    pathwaySummary: `Locks behind the ${s.key} maxilla with a horizontal plate forming the rear hard palate and a vertical plate climbing straight behind the maxillary sinus to meet the sphenoid.`,
    connectedTo: [`bone-maxilla-${s.key}`, "bone-sphenoid", "bone-vomer", "bone-ethmoid", "dig-oral-cavity"],
    clinicalRelevance: `Dentists and surgeons access the greater palatine foramen tucked at the rear corner of this bone to numb the entire back half of the roof of the mouth cleanly.`,
    clinicalImpact: `Developmental incomplete fusion of the palatine horizontal plates causes cleft palate, challenging infant sucking and clear speech until repaired.`,
    funFact: `Run your tongue all the way back along the hard roof of your mouth right before it turns soft—that final firm bony rim is formed by your two L-shaped palatine bones.`,
    researchSectionId: "skeletal-architecture",
    researchKey: "skeletal/palatine-bone",
    histology: "Thin L-shaped intramembranous bone coated orally by thick keratinized palatal mucoperiosteum and nasally by respiratory mucosa.",
    biologyTopics: ["Embryologic palatal shelf fusion & cleft palate", "Greater palatine neurovascular block", "Sphenopalatine foramen arterial entry", "Hard-to-soft palate biomechanics"],
    bloodSupply: "Greater and lesser palatine arteries (descending palatine branch of maxillary artery).",
    articulations: `Opposite palatine bone, ${s.key} maxilla, sphenoid, ethmoid, vomer, and ${s.key} inferior nasal concha.`,
    layerDepth: 2,
    shapeKind: "bone",
    sources: [
      { title: "20.5 Circulatory Pathways", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-5-circulatory-pathways" },
      { title: "7.2 The Skull", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-2-the-skull" },
    ],
  })),
  ...([
    { key: "left", label: "Left", latin: "sinistra", sign: 1 as const },
    { key: "right", label: "Right", latin: "dextra", sign: -1 as const },
  ]).map((s): AnatomyStructure => ({
    id: `bone-nasal-concha-inferior-${s.key}`,
    name: `${s.label} Inferior Nasal Concha`,
    latinName: `Concha nasalis inferior ${s.latin}`,
    system: "skeletal",
    subsystem: "Facial & Sensory Bones",
    region: "head_neck",
    color: "#cbd5e1",
    radiusMm: 3.0,
    points: [
      [0.012 * s.sign, 1.598, 0.068],
      [0.013 * s.sign, 1.599, 0.056],
      [0.012 * s.sign, 1.598, 0.044],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: `Scrolled independent turbinate bone warming, filtering & humidifying inhaled air`,
    whatItDoes: `Creates a curved shelf inside the lower ${s.key} nostril that swirls incoming cold dry air into turbulent contact with warm moist mucosa—humidifying, warming, and trapping airborne dust before air reaches the lungs.`,
    pathwaySummary: `Mounts horizontally along the inner sidewall of the ${s.key} maxillary sinus below the ethmoid's middle concha, roofing the inferior meatus where the tear duct drains.`,
    connectedTo: [`bone-maxilla-${s.key}`, `bone-palatine-${s.key}`, `bone-lacrimal-${s.key}`, "bone-ethmoid", "resp-nasal-cavity"],
    clinicalRelevance: `During colds or allergies, the cavernous venous tissue blanketing the inferior conchae swells markedly—causing that unmistakable stuffy, alternating single-nostril blockage.`,
    clinicalImpact: `Chronic hypertrophy of the ${s.key} inferior concha restricts smooth nasal breathing, encouraging mouth breathing and disrupted sleep.`,
    funFact: `Unlike the superior and middle conchae (which belong to the ethmoid bone), the inferior nasal concha is its own standalone bone—giving you a pair of dedicated curved air-conditioner baffles!`,
    researchSectionId: "skeletal-architecture",
    researchKey: "skeletal/inferior-nasal-concha",
    histology: "Thin scrolled porous bone blanketed by erectile venous sinusoids and ciliated pseudostratified goblet-cell mucosa.",
    biologyTopics: ["Nasal cycle alternating venous engorgement", "Turbulent air conditioning & particulate trapping", "Inferior meatus nasolacrimal drainage", "Allergic rhinitis mucosal swelling"],
    bloodSupply: "Sphenopalatine, greater palatine, and anterior ethmoidal arteries.",
    articulations: `${s.key} maxilla, ${s.key} lacrimal, ethmoid uncinate process, and ${s.key} palatine bone.`,
    layerDepth: 2,
    shapeKind: "bone",
    sources: [
      { title: "Anatomy, Head and Neck, Nasal Turbinates", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK546636/" },
      { title: "7.2 The Skull", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-2-the-skull" },
    ],
  })),
  /* Middle ear auditory ossicles (6 tiny real bones: malleus, incus, stapes L/R) */
  ...([
    { key: "left", label: "Left", latin: "sinister", sign: 1 as const },
    { key: "right", label: "Right", latin: "dexter", sign: -1 as const },
  ]).flatMap((s): AnatomyStructure[] => [
    {
      id: `bone-malleus-${s.key}`,
      name: `${s.label} Malleus (Hammer)`,
      latinName: `Malleus ${s.latin}`,
      system: "skeletal",
      subsystem: "Facial & Sensory Bones",
      region: "head_neck",
      color: "#f8fafc",
      radiusMm: 1.8,
      points: [
        [0.058 * s.sign, 1.608, -0.016],
        [0.054 * s.sign, 1.605, -0.016],
      ],
      flowDirection: 0,
      signalOrFlowSpeed: `Outer ossicular lever coupled straight to the ${s.key} eardrum (~8 mm long)`,
      whatItDoes: `Captures delicate acoustic vibrations directly from the inner face of the ${s.key} tympanic membrane (eardrum) and pivots them cleanly onto the incus, starting the mechanical sound-amplification chain.`,
      pathwaySummary: `Suspends inside the ${s.key} tympanic cavity of the temporal bone with its handle embedded in the eardrum and its rounded head locking onto the ${s.key} incus.`,
      connectedTo: [`bone-temporal-${s.key}`, `bone-incus-${s.key}`, "cns-cn8-vestibulocochlear"],
      clinicalRelevance: `Tympanometry and otoscopy inspect the malleus handle shining softly through the translucent eardrum; loud bangs trigger the tensor tympani muscle attached to it to stiffen the drum against noise damage.`,
      clinicalImpact: `Fracture, dislocation, or fixation of the ${s.key} malleus dampens sound energy entering the inner ear, producing conductive hearing loss.`,
      funFact: `Already full adult size before you are even born, the malleus is one of the very few bones in the human body that never needs to grow taller during childhood!`,
      researchSectionId: "skeletal-architecture",
      researchKey: "skeletal/malleus",
      histology: "Dense lamellar compact bone lacking marrow cavities, coated by ultra-thin middle-ear simple squamous mucosa.",
      biologyTopics: ["Acoustic impedance matching & lever amplification", "First pharyngeal arch ossicle origin", "Tensor tympani acoustic reflex", "Conductive hearing loss mechanics"],
      bloodSupply: "Anterior tympanic artery (maxillary artery) and stylomastoid artery.",
      articulations: `Lateral surface embedded in ${s.key} tympanic membrane; head forms saddle synovial joint with ${s.key} incus.`,
      layerDepth: 2,
      shapeKind: "bone",
      sources: [
        { title: "Anatomy, Head and Neck, Ear Ossicles", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK554509/" },
        { title: "14.1 Sensory Perception — Audition", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/14-1-sensory-perception" },
      ],
    },
    {
      id: `bone-incus-${s.key}`,
      name: `${s.label} Incus (Anvil)`,
      latinName: `Incus ${s.latin}`,
      system: "skeletal",
      subsystem: "Facial & Sensory Bones",
      region: "head_neck",
      color: "#f8fafc",
      radiusMm: 1.8,
      points: [
        [0.053 * s.sign, 1.606, -0.017],
        [0.050 * s.sign, 1.604, -0.018],
      ],
      flowDirection: 0,
      signalOrFlowSpeed: `Central ossicular bridge transferring eardrum force to the ${s.key} stapes`,
      whatItDoes: `Acts as the precision middle lever between the malleus and stapes, channeling airborne eardrum motion cleanly across the ${s.key} middle ear cavity with a ~1.3:1 mechanical advantage.`,
      pathwaySummary: `Articulates anteriorly with the ${s.key} malleus head inside the petrous temporal bone and drops a delicate long crus downward to touch the ${s.key} stapes head.`,
      connectedTo: [`bone-temporal-${s.key}`, `bone-malleus-${s.key}`, `bone-stapes-${s.key}`, "cns-cn8-vestibulocochlear"],
      clinicalRelevance: `Because the tiny tip of its long crus has a delicate blood supply, chronic middle-ear infections most frequently erode the incus first among all three ossicles.`,
      clinicalImpact: `Erosion or separation of the ${s.key} incus breaks the mechanical hearing bridge, causing moderate-to-severe conductive deafness until rebuilt with a micro-prosthesis.`,
      funFact: `Together, your malleus, incus, and stapes multiply eardrum sound pressure by roughly 20 times before pressing into the dense fluid of the inner ear.`,
      researchSectionId: "skeletal-architecture",
      researchKey: "skeletal/incus",
      histology: "Solid avascular-core lamellar compact bone covered by thin respiratory-derived middle-ear mucosa.",
      biologyTopics: ["Ossicular chain lever ratio", "Chronic otitis media bone erosion", "Ossiculoplasty prosthetic reconstruction", "First pharyngeal arch embryology"],
      bloodSupply: "Anterior tympanic and posterior auricular (stylomastoid) arterial twigs.",
      articulations: `Incudomalleolar saddle joint with ${s.key} malleus and incudostapedial ball-and-socket joint with ${s.key} stapes.`,
      layerDepth: 2,
      shapeKind: "bone",
      sources: [
        { title: "Anatomy, Head and Neck, Ear Ossicles", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK554509/" },
        { title: "14.1 Sensory Perception — Audition", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/14-1-sensory-perception" },
      ],
    },
    {
      id: `bone-stapes-${s.key}`,
      name: `${s.label} Stapes (Stirrup)`,
      latinName: `Stapes ${s.latin}`,
      system: "skeletal",
      subsystem: "Facial & Sensory Bones",
      region: "head_neck",
      color: "#f8fafc",
      radiusMm: 1.5,
      points: [
        [0.049 * s.sign, 1.604, -0.018],
        [0.046 * s.sign, 1.603, -0.018],
      ],
      flowDirection: 0,
      signalOrFlowSpeed: `Smallest bone in the entire human body (~3 mm) pumping fluid waves into the cochlea`,
      whatItDoes: `Acts like a microscopic acoustic piston rocking smoothly against the oval window of the ${s.key} cochlea, turning airborne sound vibrations into fluid pressure waves that hair cells decode as hearing.`,
      pathwaySummary: `Links the tiny lenticular tip of the ${s.key} incus via two arched stirrup legs to an oval footplate sealed neatly inside the inner ear oval window.`,
      connectedTo: [`bone-temporal-${s.key}`, `bone-incus-${s.key}`, "cns-cn8-vestibulocochlear", "cns-cn7-facial"],
      clinicalRelevance: `Abnormal spongy bone growth around the stapes footplate (otosclerosis) freezes the stirrup shut, causing progressive painless conductive hearing loss often treated by micro-laser stapedotomy.`,
      clinicalImpact: `Stapes fixation or trauma silences efficient fluid wave generation in the ${s.key} cochlea, while paralysis of its tiny stapedius muscle (CN VII) makes ordinary sounds echo painfully loud (hyperacusis).`,
      funFact: `Weighing only 2 to 4 milligrams—less than a single grain of rice—the stapes is the smallest, lightest named bone in the entire human skeleton.`,
      researchSectionId: "skeletal-architecture",
      researchKey: "skeletal/stapes",
      histology: "Microscopic stirrup-shaped compact lamellar bone ring with hyaline cartilage rimming its footplate facing the oval window.",
      biologyTopics: ["Smallest bone in human anatomy", "Oval-window piston fluid coupling", "Stapedius acoustic dampening reflex", "Otosclerosis pathophysiology"],
      bloodSupply: "Stylomastoid, inferior tympanic, and petrosal arterial twigs.",
      articulations: `Head meets ${s.key} incus; footplate seals into the oval window of the ${s.key} temporal bone cochlea.`,
      layerDepth: 2,
      shapeKind: "bone",
      sources: [
        { title: "Anatomy, Head and Neck, Ear Ossicles", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK554509/" },
        { title: "14.1 Sensory Perception — Audition", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/14-1-sensory-perception" },
      ],
    },
  ]),
];

/* =========================================================================
 * G. INDIVIDUAL VERTEBRAE (C3–C7, T12, L1–L5) & INTERVERTEBRAL DISCS (+15)
 * ========================================================================= */
const INDIVIDUAL_VERTEBRAE_AND_DISCS: AnatomyStructure[] = [
  ...[
    { n: 3, y: 1.506, z: -0.048, note: "Upper mid-cervical vertebra protecting C3–C4 phrenic nerve roots driving the diaphragm." },
    { n: 4, y: 1.486, z: -0.046, note: "Apex of the cervical forward curve (lordosis) level with the upper thyroid cartilage and carotid bifurcation." },
    { n: 5, y: 1.466, z: -0.049, note: "High-mobility mid-neck segment flanking the C5–C6 disc; shields deltoid & biceps nerve roots." },
    { n: 6, y: 1.446, z: -0.054, note: "Carries prominent carotid tubercle (Chassaignac) and protects wrist-extensor C6/C7 nerve roots." },
    { n: 7, y: 1.425, z: -0.059, note: "Vertebra prominens—long non-bifid spinous bump palpable straight at the base of the neck." },
  ].map((v): AnatomyStructure => ({
    id: `bone-vertebra-c${v.n}`,
    name: `C${v.n} Cervical Vertebra`,
    latinName: `Vertebra cervicalis ${v.n}`,
    system: "skeletal",
    subsystem: "Vertebral Column",
    region: "head_neck",
    color: "#e2e8f0",
    radiusMm: 9.2 + (v.n - 3) * 0.3,
    points: [
      [0.0, v.y + 0.005, v.z],
      [0.0, v.y - 0.005, v.z - 0.001],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: `Individual cervical segment C${v.n} with transverse vertebral-artery canals`,
    whatItDoes: `${v.note} Pairs bilateral facet joints and a springy disc to balance head weight while permitting wide neck turning and nodding.`,
    pathwaySummary: `Sits stacked between C${v.n - 1} above and ${v.n < 7 ? `C${v.n + 1}` : "T1"} below inside the graceful forward cervical lordosis arch.`,
    connectedTo: ["bone-spine-cervical-c3-c7", "bone-disc-cervical", "cns-spinal-cervical", "organ-spine", v.n === 7 ? "bone-spine-thoracic-upper" : `bone-vertebra-c${v.n + 1}`],
    clinicalRelevance: v.n >= 5 ? `C${v.n} bears peak flexion-extension stress during desk posture and driving, making it a frequent level for cervical disc bulges and pinched arm nerve roots.` : `Injuries at C${v.n} require strict collar immobilization because the phrenic nerve roots (C3–C5) sustaining spontaneous breathing arise directly adjacent to this bone.`,
    clinicalImpact: `Compression or fracture of C${v.n} risks radiating arm tingling, grip weakness, or severe cord injury affecting breathing and limb strength below C${v.n}.`,
    funFact: v.n === 7 ? `C7 is the only cervical vertebra whose spinous tip doesn't split into a tiny fork—making it a smooth unmistakable landmark right under your fingertips.` : `Every typical cervical vertebra carries two little bony side tunnels specifically carved to armor your vertebral arteries as they climb toward the brain.`,
    researchSectionId: "skeletal-architecture",
    researchKey: `skeletal/vertebra-c${v.n}`,
    histology: "Oval cancellous bone body with thin cortical endplates, bilateral transverse foramina, and hyaline-lined oblique facet joints.",
    biologyTopics: [`C${v.n} myotome & dermatome mapping`, "Cervical lordosis flexion kinematics", "Uncovertebral joint arthrosis", "Vertebral artery protection"],
    bloodSupply: "Vertebral artery radicular branches and ascending/deep cervical arteries.",
    articulations: `C${v.n - 1} superiorly and ${v.n < 7 ? `C${v.n + 1}` : "T1"} inferiorly via intervertebral discs, facet joints, and uncovertebral joints.`,
    layerDepth: 2,
    shapeKind: "bone",
    organShape: { kind: "vertebra", center: [0.0, v.y, v.z], scale: [0.024, 0.011, 0.021] },
    sources: [
      { title: "7.3 The Vertebral Column", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-3-the-vertebral-column" },
      { title: "Anatomy, Head and Neck, Cervical Spine", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK557516/" },
    ],
  })),
  {
    id: "bone-vertebra-t12",
    name: "T12 Thoracic Vertebra",
    latinName: "Vertebra thoracica XII",
    system: "skeletal",
    subsystem: "Vertebral Column",
    region: "spine_trunk",
    color: "#e2e8f0",
    radiusMm: 13.4,
    points: [
      [0.0, 1.136, -0.062],
      [0.0, 1.124, -0.060],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Biomechanical hinge transitioning stiff rib-locked chest to flexible lower back",
    whatItDoes: "Anchors the lowest floating 12th rib pair and pivots the facet joint orientation from thoracic twisting planes into lumbar forward-bending planes—shielding the terminal conus medullaris of the spinal cord.",
    pathwaySummary: "Connects T11 above to L1 below directly behind the diaphragmatic aortic hiatus where the thoracic aorta enters the abdomen.",
    connectedTo: ["bone-spine-thoracic-lower", "bone-vertebra-l1", "bone-rib-12-left", "bone-rib-12-right", "bone-disc-thoracic", "organ-spine"],
    clinicalRelevance: "Because rigid thoracic motion meets flexible lumbar motion right at T12–L1, this is the single most common vertebral level for traumatic burst and compression fractures in falls or car crashes.",
    clinicalImpact: "Backward bone displacement at T12 can compress the conus medullaris or upper cauda equina, threatening lower-limb power and bowel/bladder control.",
    funFact: "T12 is a true architectural hybrid: its upper facets twist like a chest vertebra, while its lower facets bend forward like a lower-back vertebra!",
    researchSectionId: "skeletal-architecture",
    researchKey: "skeletal/vertebra-t12",
    histology: "Large transitional cancellous vertebral body with thick cortical pedicles and full paired single costal facets laterally.",
    biologyTopics: ["Thoracolumbar junction fracture mechanics", "Facet plane transition (coronal to sagittal)", "Conus medullaris level", "Aortic hiatus relationship"],
    bloodSupply: "Paired 11th posterior intercostal and subcostal arteries.",
    articulations: "T11 superiorly, L1 inferiorly, and 12th floating ribs bilaterally.",
    layerDepth: 2,
    shapeKind: "bone",
    organShape: { kind: "vertebra", center: [0.0, 1.130, -0.061], scale: [0.029, 0.015, 0.026] },
    sources: [
      { title: "7.3 The Vertebral Column", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-3-the-vertebral-column" },
      { title: "Anatomy, Back, Thoracic Vertebrae", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK459153/" },
    ],
  },
  ...[
    { n: 1, y: 1.124, z: -0.059, note: "Typical ending plane of the adult solid spinal cord (conus medullaris) where the cauda equina begins." },
    { n: 2, y: 1.090, z: -0.053, note: "Carries the renal vessel level anteriorly and encloses freely floating cauda equina roots safely bathed in CSF." },
    { n: 3, y: 1.055, z: -0.049, note: "Apex of the inward lumbar lordosis arch—widest horizontal stability platform in the mid-lower back." },
    { n: 4, y: 1.020, z: -0.050, note: "Aligned straight across both top iliac crests (Tuffier line), guiding safe lumbar puncture positioning." },
    { n: 5, y: 0.986, z: -0.055, note: "Largest, heaviest wedge-shaped movable vertebra in the entire spine carrying full upper-body weight onto the sacrum." },
  ].map((v): AnatomyStructure => ({
    id: `bone-vertebra-l${v.n}`,
    name: `L${v.n} Lumbar Vertebra`,
    latinName: `Vertebra lumbalis ${v.n}`,
    system: "skeletal",
    subsystem: "Vertebral Column",
    region: "spine_trunk",
    color: "#e2e8f0",
    radiusMm: 14.0 + v.n * 0.45,
    points: [
      [0.0, v.y + 0.007, v.z],
      [0.0, v.y - 0.007, v.z - 0.001],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: `Massive weight-bearing lumbar vertebra L${v.n} enclosing CSF-bathed cauda equina`,
    whatItDoes: `${v.note} Anchors the psoas major, quadratus lumborum, multifidus, and erector spinae to brace the trunk during standing and lifting.`,
    pathwaySummary: `Stacked between ${v.n > 1 ? `L${v.n - 1}` : "T12"} above and ${v.n < 5 ? `L${v.n + 1}` : "the sacrum"} below inside the curved lower-back lumbar lordosis.`,
    connectedTo: ["bone-spine-lumbar-l1-l5", v.n === 5 ? "bone-disc-l5-s1" : "bone-disc-lumbar", "cns-cauda-equina", "organ-spine", v.n === 5 ? "bone-sacrum" : `bone-vertebra-l${v.n + 1}`],
    clinicalRelevance: v.n >= 4 ? `Over 90% of symptomatic lumbar disc herniations occur at L4–L5 or L5–S1, frequently irritating the L5 or S1 roots to spark shooting sciatica down the leg.` : `Clinicians routinely insert lumbar puncture needles safely between L3–L4 or L4–L5 below the adult spinal cord end at L1–L2.`,
    clinicalImpact: `Compression, disc bulge, or bony slippage (spondylolisthesis) at L${v.n} can narrow the nerve exit canal, triggering lower-back aching, leg numbness, weakness, or sciatica.`,
    funFact: v.n === 5 ? `L5 is deliberately taller in front than in back—a subtle trapezoidal wedge shaped specifically to smooth the sharp turn from your lower back onto your tilted sacrum.` : `Each adult lumbar vertebra is massive enough to support several times your total body weight without crushing when properly aligned.`,
    researchSectionId: "skeletal-architecture",
    researchKey: `skeletal/vertebra-l${v.n}`,
    histology: "Kidney-shaped dense cancellous bone block enclosed by thick cortical endplates, heavy short pedicles, and sagittal interlocking facet joints.",
    biologyTopics: [`L${v.n} weight-bearing load distribution`, "Lumbar puncture safe interspace", "Spondylolisthesis pars interarticularis", "Discogenic low back pain"],
    bloodSupply: "Paired segmental lumbar arteries arising directly from the abdominal aorta.",
    articulations: `${v.n > 1 ? `L${v.n - 1}` : "T12"} superiorly and ${v.n < 5 ? `L${v.n + 1}` : "S1 sacrum"} inferiorly via intervertebral discs and sagittal zygapophyseal facets.`,
    layerDepth: 2,
    shapeKind: "bone",
    organShape: { kind: "vertebra", center: [0.0, v.y, v.z], scale: [0.032 + v.n * 0.001, 0.016, 0.027] },
    sources: [
      { title: "Anatomy, Back, Lumbar Spine", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK557616/" },
      { title: "7.3 The Vertebral Column", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-3-the-vertebral-column" },
    ],
  })),
  /* Intervertebral Discs (4 regional + L5-S1 wedge) */
  {
    id: "bone-disc-cervical",
    name: "Cervical Intervertebral Discs (C2–C7)",
    latinName: "Disci intervertebrales cervicales",
    system: "skeletal",
    subsystem: "Vertebral Column",
    region: "head_neck",
    color: "#94a3b8",
    radiusMm: 7.5,
    points: [
      [0.0, 1.514, -0.046],
      [0.0, 1.496, -0.047],
      [0.0, 1.476, -0.048],
      [0.0, 1.456, -0.052],
      [0.0, 1.435, -0.057],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "5 fibrocartilage pads buffering head motion & maintaining cervical lordosis",
    whatItDoes: "Cushions every bony joint between C2 and C7 using a hydrated gel center (nucleus pulposus) wrapped inside criss-crossed collagen rings (annulus fibrosus) so the neck twists and bends smoothly without grinding bone-on-bone.",
    pathwaySummary: "Sandwiched cleanly between adjacent cervical vertebral bodies from C2–C3 down through C6–C7, slightly taller anteriorly to maintain the natural cervical forward arch.",
    connectedTo: ["bone-vertebra-c2-axis", "bone-spine-cervical-c3-c7", "cns-spinal-cervical"],
    clinicalRelevance: "Degenerative dehydration narrows disc height and allows annular tears that bulge backward against exiting C5–C7 nerve roots, sparking classic neck-to-hand pain and tingling.",
    clinicalImpact: "Cervical disc herniation can irritate exiting arm nerve roots (radiculopathy) or press centrally against the cervical spinal cord (myelopathy).",
    funFact: "Because adult discs have no direct internal blood vessels, they actually 'drink' fresh nutrients like a damp sponge—soaking up fluid when you lie flat asleep and squeezing waste out gently as you move during the day!",
    researchSectionId: "skeletal-architecture",
    researchKey: "skeletal/intervertebral-disc",
    histology: "Outer concentric lamellae of Type I collagen fibrocartilage (annulus fibrosus) ringing a hydrated proteoglycan-rich Type II collagen gel core (nucleus pulposus).",
    biologyTopics: ["Avascular diffusion nutrition", "Diurnal disc hydration height change", "Herniation & radiculopathy pathophysiology", "Viscoelastic creep mechanics"],
    bloodSupply: "Largely avascular; nourished by diffusion across cartilaginous endplates fed by vertebral artery twigs.",
    articulations: "Symphyses uniting adjacent cervical vertebral bodies C2 through C7.",
    layerDepth: 2,
    shapeKind: "bone",
    sources: [
      { title: "Anatomy, Back, Intervertebral Discs", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK470583/" },
      { title: "7.3 The Vertebral Column", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-3-the-vertebral-column" },
    ],
  },
  {
    id: "bone-disc-thoracic",
    name: "Thoracic Intervertebral Discs (T1–T12)",
    latinName: "Disci intervertebrales thoracici",
    system: "skeletal",
    subsystem: "Vertebral Column",
    region: "spine_trunk",
    color: "#94a3b8",
    radiusMm: 9.0,
    points: [
      [0.0, 1.404, -0.062],
      [0.0, 1.320, -0.075],
      [0.0, 1.248, -0.076],
      [0.0, 1.152, -0.065],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "12 thin uniform fibrocartilage discs braced securely by the ribcage",
    whatItDoes: "Separates T1 through T12 with resilient shock-absorbing cushions that resist twisting shear while staying thinner and stiffer than neck or lower-back discs to protect the vital mediastinal organs in front.",
    pathwaySummary: "Spans the entire thoracic column between vertebral bodies T1–T2 down through T12–L1 directly behind the heart, lungs, and aorta.",
    connectedTo: ["bone-spine-thoracic-upper", "bone-spine-thoracic-mid", "bone-spine-thoracic-lower", "cns-spinal-thoracic"],
    clinicalRelevance: "Braced solidly by the ribs and sternum, thoracic discs herniate far less often than cervical or lumbar discs—accounting for less than 1% of symptomatic disc surgeries.",
    clinicalImpact: "Rare calcified central thoracic disc herniations demand close monitoring because the mid-thoracic spinal canal leaves minimal spare space around the cord.",
    funFact: "Because thoracic discs are slightly shorter than lumbar discs, they contribute less height per segment—yet all your discs combined still make up roughly 25% of your total spine length!",
    researchSectionId: "skeletal-architecture",
    researchKey: "skeletal/intervertebral-disc",
    histology: "Thin concentric Type I collagen lamellae encircling a smaller viscoelastic nucleus pulposus bonded to hyaline vertebral endplates.",
    biologyTopics: ["Ribcage-mediated disc protection", "Spine height fraction from discs", "Axial rotation shear stiffness", "Endplate calcification with aging"],
    bloodSupply: "Avascular core; endplate diffusion supplied by posterior intercostal arteries.",
    articulations: "Symphyses uniting thoracic vertebral bodies T1 through T12.",
    layerDepth: 2,
    shapeKind: "bone",
    sources: [
      { title: "Anatomy, Back, Intervertebral Discs", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK470583/" },
      { title: "7.3 The Vertebral Column", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-3-the-vertebral-column" },
    ],
  },
  {
    id: "bone-disc-lumbar",
    name: "Lumbar Intervertebral Discs (L1–L5)",
    latinName: "Disci intervertebrales lumbales",
    system: "skeletal",
    subsystem: "Vertebral Column",
    region: "spine_trunk",
    color: "#94a3b8",
    radiusMm: 11.5,
    points: [
      [0.0, 1.107, -0.056],
      [0.0, 1.073, -0.051],
      [0.0, 1.038, -0.049],
      [0.0, 1.003, -0.052],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Thickest shock pads in the entire body absorbing multi-ton lifting loads",
    whatItDoes: "Absorbs walking, jumping, and heavy-lifting impacts across L1–L5 while preserving smooth bending mechanics and spacing bony nerve doorways cleanly open.",
    pathwaySummary: "Wedged between the massive lumbar vertebral bodies from L1–L2 through L4–L5 right ahead of the cauda equina nerve roots.",
    connectedTo: ["bone-spine-lumbar-l1-l5", "bone-vertebra-l4", "bone-vertebra-l5", "cns-cauda-equina"],
    clinicalRelevance: "Because the posterior longitudinal ligament narrows down the center back wall of the lumbar spine, posterolateral disc bulges here most commonly irritate exiting L4 or L5 roots.",
    clinicalImpact: "Degeneration or rupture of the lumbar discs collapses neural foramen height, producing nagging axial low-back pain or radiating leg sciatica.",
    funFact: "You are measurably up to 1.5 to 2 cm taller right when you wake up in the morning than before bedtime—purely because gravity gently squeezes water out of your lumbar discs all day long!",
    researchSectionId: "skeletal-architecture",
    researchKey: "skeletal/intervertebral-disc",
    histology: "Thick ~10–12 mm criss-crossed lamellar collagen rings surrounding a water-rich proteoglycan nucleus pulposus.",
    biologyTopics: ["Morning-to-evening stature shift", "Posterolateral herniation biomechanics", "Proteoglycan loss & aging", "Intradiscal pressure in sitting vs standing"],
    bloodSupply: "Avascular core; nourished by diffusion from endplate capillaries fed by lumbar arteries.",
    articulations: "Symphyses uniting adjacent lumbar vertebral bodies L1 through L5.",
    layerDepth: 2,
    shapeKind: "bone",
    sources: [
      { title: "Anatomy, Back, Intervertebral Discs", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK470583/" },
      { title: "7.3 The Vertebral Column", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-3-the-vertebral-column" },
    ],
  },
  {
    id: "bone-disc-l5-s1",
    name: "L5–S1 Lumbosacral Disc",
    latinName: "Discus intervertebralis lumbosacralis (L5–S1)",
    system: "skeletal",
    subsystem: "Vertebral Column",
    region: "abdomen_pelvis",
    color: "#94a3b8",
    radiusMm: 12.2,
    points: [
      [0.0, 0.983, -0.056],
      [0.0, 0.976, -0.058],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Highest-shear wedge pad anchoring the entire spine onto the pelvis",
    whatItDoes: "Carries the full weight of your entire upper body across the steep tilted lumbosacral angle onto the sacrum, resisting constant forward sliding shear every time you stand, bend, or sprint.",
    pathwaySummary: "Wedged taller in front than in back directly between L5 above and the sacral promontory below, guarded anteriorly by the iliolumbar ligaments and abdominal aortic bifurcation.",
    connectedTo: ["bone-vertebra-l5", "bone-sacrum", "cns-cauda-equina", "pns-sciatic-left", "pns-sciatic-right"],
    clinicalRelevance: "Together with L4–L5, the L5–S1 disc accounts for the overwhelming majority of herniated lumbar discs—often compressing the S1 nerve root to cause calf-to-foot shooting pain and a diminished Achilles reflex.",
    clinicalImpact: "Severe central L5–S1 disc extrusion can compress multiple sacral nerve roots simultaneously (cauda equina syndrome), an orthopedic emergency requiring rapid decompression.",
    funFact: "Because this disc slopes steeply forward at ~30–40 degrees, thick fibrous iliolumbar 'guy-wires' tether L5 straight to both hip wings to stop your upper spine from sliding forward off your pelvis!",
    researchSectionId: "skeletal-architecture",
    researchKey: "skeletal/l5-s1-disc",
    histology: "Heavily wedge-shaped viscoelastic fibrocartilage symphysis reinforced anteriorly by thick anterior longitudinal ligament fibers.",
    biologyTopics: ["Lumbosacral shear-force biomechanics", "S1 radiculopathy & Achilles reflex loss", "Iliolumbar ligament anchoring", "Degenerative disc disease"],
    bloodSupply: "Avascular core; nourished by endplate diffusion from iliolumbar and median sacral vessels.",
    articulations: "L5 inferior endplate above and S1 superior sacral endplate below.",
    layerDepth: 2,
    shapeKind: "bone",
    sources: [
      { title: "Anatomy, Back, Intervertebral Discs", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK470583/" },
      { title: "Anatomy, Back, Lumbar Spine", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK557616/" },
    ],
  },
];

/* =========================================================================
 * H. COSTAL CARTILAGES (+4) & PELVIC SUB-BONES (+4)
 * ========================================================================= */
const COSTAL_AND_PELVIC_SUB_BONES: AnatomyStructure[] = [
  ...([
    { key: "left", label: "Left", latin: "sinistrae", sign: 1 as const },
    { key: "right", label: "Right", latin: "dextrae", sign: -1 as const },
  ]).flatMap((s): AnatomyStructure[] => [
    {
      id: `bone-costal-cartilage-true-${s.key}`,
      name: `${s.label} True Costal Cartilages (1–7)`,
      latinName: `Cartilagines costales I–VII ${s.latin}`,
      system: "skeletal",
      subsystem: "Thoracic Cage",
      region: "thorax",
      color: "#cbd5e1",
      radiusMm: 5.5,
      points: [
        [0.022 * s.sign, 1.392, 0.082],
        [0.044 * s.sign, 1.326, 0.098],
        [0.056 * s.sign, 1.258, 0.099],
        [0.022 * s.sign, 1.224, 0.098],
      ],
      flowDirection: 0,
      signalOrFlowSpeed: `Flexible hyaline bridges joining ${s.key} ribs 1–7 straight to the sternum`,
      whatItDoes: `Gives the front of the rigid bony ribcage elastic springiness—twisting smoothly on every inhale so your chest expands effortlessly during breathing and bending slightly during blunt CPR compressions without snapping bone.`,
      pathwaySummary: `Links the anterior bone ends of ${s.key} true ribs 1–7 directly into notched sockets along the manubrium, sternal body, and upper xiphisternal junction.`,
      connectedTo: ["bone-sternum-manubrium", "bone-sternum-body", "bone-sternum-xiphoid", `bone-rib-1-${s.key}`, `bone-rib-5-${s.key}`, `bone-rib-7-${s.key}`],
      clinicalRelevance: `Localized tenderness right beside the breastbone where these flexible hyaline bars meet the sternum is costochondritis—a common harmless cause of sharp chest-wall soreness worsened by deep breaths.`,
      clinicalImpact: `Costochondral separation after sports collisions causes clicking pain with breathing, twisting, or pushing motions and heals slower than bone because cartilage lacks dense blood vessels.`,
      funFact: `Your elastic costal cartilages act like coiled springs—storing energy while you inhale so quiet exhaling can happen almost effortlessly through passive elastic recoil!`,
      researchSectionId: "skeletal-architecture",
      researchKey: "skeletal/costal-cartilage",
      histology: "Solid bars of avascular hyaline cartilage (Type II collagen & proteoglycans) wrapped in vascular perichondrium; slowly calcifies superficially in later decades.",
      biologyTopics: ["Costochondritis chest-wall pain", "Elastic recoil in quiet expiration", "CPR anterior chest compliance", "Hyaline cartilage perichondrial nutrition"],
      bloodSupply: "Avascular core; nourished by perichondrial diffusion from internal thoracic (mammary) artery branches.",
      articulations: `Medially with sternal costal notches; laterally continuous with anterior tips of ${s.key} ribs 1–7.`,
      layerDepth: 2,
      shapeKind: "bone",
      sources: [
        { title: "7.4 The Thoracic Cage", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-4-the-thoracic-cage" },
        { title: "Anatomy, Thorax, Ribs", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK538328/" },
      ],
    },
    {
      id: `bone-costal-margin-false-${s.key}`,
      name: `${s.label} Costal Margin Arch (8–10)`,
      latinName: `Arcus costalis ${s.latin}`,
      system: "skeletal",
      subsystem: "Thoracic Cage",
      region: "thorax",
      color: "#cbd5e1",
      radiusMm: 5.2,
      points: [
        [0.036 * s.sign, 1.214, 0.095],
        [0.072 * s.sign, 1.192, 0.088],
        [0.102 * s.sign, 1.164, 0.074],
        [0.118 * s.sign, 1.138, 0.062],
      ],
      flowDirection: 0,
      signalOrFlowSpeed: `Shared curved front arch uniting ${s.key} false ribs 8–10 beneath the sternum`,
      whatItDoes: `Creates the sturdy palpable sweeping rim flanking the upper abdomen—anchoring the diaphragm and abdominal obliques while shielding the underlying ${s.key === "right" ? "liver edge" : "spleen and stomach fundus"}.`,
      pathwaySummary: `Slopes smoothly downward and outward from the 7th costal cartilage along the fused cartilage ends of ${s.key} false ribs 8, 9, and 10.`,
      connectedTo: ["bone-sternum-xiphoid", `bone-rib-8-${s.key}`, `bone-rib-9-${s.key}`, `bone-rib-10-${s.key}`, "musc-diaphragm", s.key === "right" ? "organ-liver" : "organ-stomach"],
      clinicalRelevance: `Clinicians palpate smoothly beneath the ${s.key} costal margin during abdominal exams to check whether the ${s.key === "right" ? "liver" : "spleen"} is enlarged below its protective bony rim.`,
      clinicalImpact: `Direct side impacts can detach the 8th–10th costal cartilages ('slipping rib syndrome'), causing painful clicking underneath the lower chest edge when twisting or laughing.`,
      funFact: `That smooth curved edge you can feel along the bottom front of your chest is actually pure fused cartilage—not bone!`,
      researchSectionId: "skeletal-architecture",
      researchKey: "skeletal/costal-margin",
      histology: "Confluent bars of elastic-resistant hyaline cartilage bound externally by perichondrium and muscular aponeurotic insertions.",
      biologyTopics: ["Infrasternal angle variation", "Abdominal organ palpation landmarks", "Slipping rib syndrome", "Anterior diaphragm attachment"],
      bloodSupply: "Musculophrenic and superior epigastric branches of internal thoracic artery.",
      articulations: `Merges upward into ${s.key} 7th costal cartilage; unites anterior ends of ${s.key} ribs 8–10.`,
      layerDepth: 2,
      shapeKind: "bone",
      sources: [
        { title: "7.4 The Thoracic Cage", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-4-the-thoracic-cage" },
        { title: "Anatomy, Thorax, Ribs", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK538328/" },
      ],
    },
    {
      id: `bone-pubis-${s.key}`,
      name: `${s.label} Pubis (Pubic Bone)`,
      latinName: `Os pubis ${s.latin}`,
      system: "skeletal",
      subsystem: "Pelvic Girdle",
      region: "abdomen_pelvis",
      color: "#e2e8f0",
      radiusMm: 7.8,
      points: [
        [0.084 * s.sign, 0.896, 0.020],
        [0.052 * s.sign, 0.884, 0.058],
        [0.016 * s.sign, 0.878, 0.075],
      ],
      flowDirection: 0,
      signalOrFlowSpeed: `Anterior pelvic ring strut anchoring rectus abdominis & inner thigh adductors`,
      whatItDoes: `Forms the anterior-medial fifth of the ${s.key} hip bone and socket, shielding the front of the urinary bladder while anchoring the rectus abdominis above and groin adductors below.`,
      pathwaySummary: `Runs forward from the ${s.key} acetabulum along the superior pubic ramus to the pubic body beside the midline symphysis, sending the inferior ramus backward to fuse with the ${s.key} ischium.`,
      connectedTo: ["bone-pubis-symphysis", `bone-ilium-${s.key}`, `bone-ischium-${s.key}`, `bone-acetabulum-${s.key}`, "musc-rectus-abdominis", `musc-adductor-magnus-${s.key}`],
      clinicalRelevance: `Low-energy falls in older adults with osteoporosis frequently crack the slender superior or inferior pubic rami—causing sharp groin pain when walking, though usually healing cleanly without surgery.`,
      clinicalImpact: `Bilateral pubic rami fractures ('straddle fracture') destabilize the anterior pelvic arch and prompt immediate checks for urinary bladder or urethral bruising.`,
      funFact: `The sharp little bony ridge along the top of the pubic bone (pectineal line) doubles as the doorway rim directly behind the femoral artery entering your thigh.`,
      researchSectionId: "skeletal-architecture",
      researchKey: "skeletal/pubis",
      histology: "Thin cortical struts enclosing spongy marrow trabeculae, thickening around the pubic tubercle and acetabular junction.",
      biologyTopics: ["Pelvic ring double-break rule", "Pubic rami osteoporosis fractures", "Inguinal ligament medial anchor", "Bladder protective shielding"],
      bloodSupply: "Obturator artery (pubic branch) and inferior epigastric artery.",
      articulations: `Opposite pubis at midline symphysis, ${s.key} ilium, and ${s.key} ischium inside the tri-radiate acetabulum.`,
      layerDepth: 2,
      shapeKind: "bone",
      sources: [
        { title: "8.3 The Pelvic Girdle and Pelvis", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-3-the-pelvic-girdle-and-pelvis" },
        { title: "8.4 Bones of the Lower Limb", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-4-bones-of-the-lower-limb" },
      ],
    },
    {
      id: `bone-acetabulum-${s.key}`,
      name: `${s.label} Acetabulum (Hip Socket)`,
      latinName: `Acetabulum ${s.latin}`,
      system: "skeletal",
      subsystem: "Pelvic Girdle",
      region: "abdomen_pelvis",
      color: "#cbd5e1",
      radiusMm: 10.5,
      points: [
        [0.094 * s.sign, 0.916, 0.002],
        [0.088 * s.sign, 0.902, 0.008],
        [0.094 * s.sign, 0.888, -0.004],
      ],
      flowDirection: 0,
      signalOrFlowSpeed: `Deep hemispherical cup fused from ilium, ischium & pubis locking the ${s.key} femur`,
      whatItDoes: `Cradles nearly half of the spherical ${s.key} femoral head inside a deep horseshoe-shaped cartilage cup rimmed by a fibrocartilage labrum—delivering rock-solid weight-bearing stability combined with smooth multi-axis hip movement.`,
      pathwaySummary: `Faces outward, forward, and downward on the lateral wall of the ${s.key} hip bone where the ilium (40%), ischium (40%), and pubis (20%) meet inside a fused Y-shaped seam.`,
      connectedTo: [`bone-ilium-${s.key}`, `bone-ischium-${s.key}`, `bone-pubis-${s.key}`, `bone-femur-${s.key}`],
      clinicalRelevance: `Wear of the horseshoe hyaline cartilage lining here produces classic hip osteoarthritis (deep groin ache), while high-energy dashboard car crashes can drive the femoral head backward through the rear wall of the socket.`,
      clinicalImpact: `Acetabular fractures disrupt joint congruity and risk early post-traumatic arthritis, sciatic nerve bruising, or femoral head blood-supply injury.`,
      funFact: `The word 'acetabulum' is Latin for 'little vinegar cup'—named after the exact round dipping bowls Romans used at the dinner table!`,
      researchSectionId: "skeletal-architecture",
      researchKey: "skeletal/acetabulum",
      histology: "Dense subchondral cortical cup lined with a C-shaped hyaline lunate surface, central fat pad fossa, and circumferential fibrocartilaginous acetabular labrum.",
      biologyTopics: ["Tri-radiate growth plate fusion", "Acetabular labrum suction seal", "Hip osteoarthritis cartilage wear", "Femoroacetabular impingement"],
      bloodSupply: "Acetabular branch of obturator artery and medial femoral circumflex / superior gluteal anastomoses.",
      articulations: `Receives the spherical head of the ${s.key} femur to form the hip (coxofemoral) ball-and-socket joint.`,
      layerDepth: 2,
      shapeKind: "bone",
      sources: [
        { title: "8.3 The Pelvic Girdle and Pelvis", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-3-the-pelvic-girdle-and-pelvis" },
        { title: "Anatomy, Bony Pelvis and Lower Limb: Hip Joint", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK470555/" },
      ],
    },
  ]),
];

/* =========================================================================
 * I. HAND BONE SUBDIVISIONS (+8) & FOOT BONE SUBDIVISIONS (+10)
 * ========================================================================= */
const HAND_SUB_BONES: AnatomyStructure[] = [
  ...([
    { key: "left", label: "Left", latin: "sinister", sign: 1 as const },
    { key: "right", label: "Right", latin: "dexter", sign: -1 as const },
  ]).flatMap((s): AnatomyStructure[] => [
    {
      id: `bone-carpals-${s.key}`,
      name: `${s.label} Carpal Bones (Wrist Cluster)`,
      latinName: `Ossa carpi ${s.latin}`,
      system: "skeletal",
      subsystem: "Upper Limb & Hand",
      region: "upper_limb",
      color: "#e2e8f0",
      radiusMm: 6.2,
      points: [
        [0.320 * s.sign, 0.854, 0.012],
        [0.328 * s.sign, 0.850, 0.018],
        [0.338 * s.sign, 0.848, 0.022],
      ],
      flowDirection: 0,
      signalOrFlowSpeed: `8 pebble-shaped wrist bones in two curved rows framing the ${s.key} carpal tunnel`,
      whatItDoes: `Arranges scaphoid, lunate, triquetrum, pisiform, trapezium, trapezoid, capitate, and hamate into a flexible cobblestone arch that lets your wrist glide in all planes while roofing the protective carpal tunnel.`,
      pathwaySummary: `Sits packed between the distal ${s.key} radius/TFCC above and the bases of the 5 metacarpals below.`,
      connectedTo: [`bone-hand-${s.key}`, `bone-radius-${s.key}`, `bone-ulna-${s.key}`, `bone-scaphoid-${s.key}`, `bone-metacarpals-${s.key}`, `pns-median-${s.key}`],
      clinicalRelevance: `The thick transverse carpal ligament bridges across the palm side of these wrist bones to form the carpal tunnel—any swelling inside squeezes the median nerve.`,
      clinicalImpact: `Wrist dislocation of the central lunate bone compromises the median nerve and interrupts smooth wrist bending.`,
      funFact: `Count across your wrist from thumb to pinky with the classic rhyme: "Some Lovers Try Positions That They Can't Handle"—Scaphoid, Lunate, Triquetrum, Pisiform, Trapezium, Trapezoid, Capitate, Hamate!`,
      researchSectionId: "skeletal-architecture",
      researchKey: "skeletal/carpal-bones",
      histology: "8 short cuboidal cancellous bones encased in thin cortical shells with smooth hyaline articular facets on intercarpal faces.",
      biologyTopics: ["Carpal tunnel osseofibrous arch", "Two-row carpal kinematics", "Ligamentous intercalated instability", "Pediatric wrist bone-age X-rays"],
      bloodSupply: "Radial and ulnar carpal arterial arches (dorsal and palmar).",
      articulations: `Proximally with ${s.key} radius (and TFCC over ulna); distally with all 5 ${s.key} metacarpals.`,
      layerDepth: 2,
      shapeKind: "bone",
      sources: [
        { title: "8.2 Bones of the Upper Limb — Bones of the Wrist and Hand", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-2-bones-of-the-upper-limb" },
        { title: "Anatomy, Shoulder and Upper Limb, Hand Bones", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK547684/" },
      ],
    },
    {
      id: `bone-scaphoid-${s.key}`,
      name: `${s.label} Scaphoid Bone`,
      latinName: `Os scaphoideum ${s.latin}`,
      system: "skeletal",
      subsystem: "Upper Limb & Hand",
      region: "upper_limb",
      color: "#f1f5f9",
      radiusMm: 4.0,
      points: [
        [0.338 * s.sign, 0.854, 0.022],
        [0.342 * s.sign, 0.846, 0.024],
      ],
      flowDirection: 0,
      signalOrFlowSpeed: `Boat-shaped thumb-side wrist bridge — #1 most commonly broken carpal bone`,
      whatItDoes: `Spans mechanically across both rows of wrist bones to transfer load cleanly from the thumb and index finger straight into the broad lower end of the ${s.key} radius.`,
      pathwaySummary: `Rests immediately beneath the 'anatomical snuffbox' hollow at the base of the ${s.key} thumb.`,
      connectedTo: [`bone-carpals-${s.key}`, `bone-radius-${s.key}`, `bone-metacarpals-${s.key}`],
      clinicalRelevance: `Because its main artery enters at its FAR end and feeds backward toward the wrist, a missed fracture across its waist starves the near half of blood (avascular necrosis).`,
      clinicalImpact: `Unhealed scaphoid fractures progress silently into painful chronic wrist arthritis years after an everyday 'wrist sprain.'`,
      funFact: `Spread your thumb wide and look at the little triangular dimple at the wrist base—that's the anatomical snuffbox, and pressing gently inside it lands straight onto your scaphoid bone!`,
      researchSectionId: "skeletal-architecture",
      researchKey: "skeletal/scaphoid",
      histology: "Short peanut-shaped cancellous carpal bone coated ~80% with smooth hyaline articular cartilage, leaving limited surface for blood vessel entry.",
      biologyTopics: ["Retrograde distal-to-proximal blood supply", "Avascular necrosis risk", "Anatomical snuffbox exam", "Delayed radiographic fracture visibility"],
      bloodSupply: "Dorsal carpal branch of radial artery (retrograde perfusion to proximal pole).",
      articulations: `${s.key} radius, lunate, capitate, trapezium, and trapezoid.`,
      layerDepth: 2,
      shapeKind: "bone",
      sources: [
        { title: "Anatomy, Shoulder and Upper Limb, Wrist Scaphoid", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK536907/" },
        { title: "8.2 Bones of the Upper Limb", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-2-bones-of-the-upper-limb" },
      ],
    },
    {
      id: `bone-metacarpals-${s.key}`,
      name: `${s.label} Metacarpals (Palm Bones I–V)`,
      latinName: `Ossa metacarpi I–V ${s.latin}`,
      system: "skeletal",
      subsystem: "Upper Limb & Hand",
      region: "upper_limb",
      color: "#e2e8f0",
      radiusMm: 5.8,
      points: [
        [0.332 * s.sign, 0.840, 0.019],
        [0.338 * s.sign, 0.822, 0.022],
        [0.344 * s.sign, 0.806, 0.025],
      ],
      flowDirection: 0,
      signalOrFlowSpeed: `5 arched tubular beams framing the ${s.key} palm & knuckles`,
      whatItDoes: `Creates the hollow arched palm that cups objects securely while spreading outward into the five knuckles where fingers hinge; the mobile 1st (thumb) metacarpal swings freely across the palm.`,
      pathwaySummary: `Fans radially downward from the distal carpal row to the convex metacarpal heads forming the knuckles.`,
      connectedTo: [`bone-hand-${s.key}`, `bone-carpals-${s.key}`, `bone-hand-phalanges-${s.key}`],
      clinicalRelevance: `Punching a hard surface commonly snaps the slender neck of the 5th (pinky) metacarpal ('boxer's fracture'), flattening the outer knuckle.`,
      clinicalImpact: `Rotational misalignment during healing makes a clenched finger cross awkwardly over its neighbor when making a fist.`,
      funFact: `Make a fist and glance across your knuckles—those rounded peaks are NOT your finger bones, they are the rounded far heads of your 5 palm metacarpals!`,
      researchSectionId: "skeletal-architecture",
      researchKey: "skeletal/metacarpals",
      histology: "Miniature long bones with curved concave-palmar cortical diaphyses and broad trabecular bases and rounded knuckle heads.",
      biologyTopics: ["Boxer's fracture 5th metacarpal neck", "Thumb CMC saddle opposition", "Transverse palmar arch cupping", "Interosseous muscle metacarpal anchors"],
      bloodSupply: "Palmar and dorsal metacarpal arteries from deep palmar arch.",
      articulations: `Proximally with distal carpal row; distally with proximal ${s.key} hand phalanges (MCP knuckles).`,
      layerDepth: 2,
      shapeKind: "bone",
      sources: [
        { title: "8.2 Bones of the Upper Limb — Bones of the Wrist and Hand", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-2-bones-of-the-upper-limb" },
        { title: "Anatomy, Shoulder and Upper Limb, Hand Bones", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK547684/" },
      ],
    },
    {
      id: `bone-hand-phalanges-${s.key}`,
      name: `${s.label} Hand Phalanges (Finger & Thumb Bones)`,
      latinName: `Phalanges manus ${s.latin}`,
      system: "skeletal",
      subsystem: "Upper Limb & Hand",
      region: "upper_limb",
      color: "#e2e8f0",
      radiusMm: 5.0,
      points: [
        [0.344 * s.sign, 0.802, 0.025],
        [0.349 * s.sign, 0.782, 0.027],
        [0.354 * s.sign, 0.764, 0.028],
      ],
      flowDirection: 0,
      signalOrFlowSpeed: `14 precision-hinged digital levers (2 in thumb, 3 in each finger)`,
      whatItDoes: `Executes delicate typing, instrument playing, pinching, and firm grasping through precision hinge joints (PIP and DIP) guided cleanly by tendon pulleys and collateral ligaments.`,
      pathwaySummary: `Projects distally from the 5 knuckles along proximal, middle (absent in thumb), and flat fingernail-bearing distal phalanges.`,
      connectedTo: [`bone-hand-${s.key}`, `bone-metacarpals-${s.key}`, `skin-palmar-${s.key}`],
      clinicalRelevance: `Jamming a fingertip straight onto a ball can snap the extensor tendon at the distal phalanx ('mallet finger'), letting the fingertip droop helplessly until splinted straight.`,
      clinicalImpact: `Fractures or tendon pulley tears disrupt smooth finger curling and fine pinch precision, often causing lasting stiffness if immobilized too long.`,
      funFact: `Look at your fingertips—the broad flat bony tufts of your distal phalanges spread force neatly beneath the most densely touch-sensitive skin pads on the human body.`,
      researchSectionId: "skeletal-architecture",
      researchKey: "skeletal/hand-phalanges",
      histology: "Miniature tubular long bones flat on the palmar side for smooth flexor tendon gliding, ending in rough spade-shaped distal ungual tufts.",
      biologyTopics: ["Flexor digitorum superficialis vs profundus inserts", "Mallet finger & jersey finger", "Volar plate & collateral joint stability", "Fingertip mechanoreceptor tuft"],
      bloodSupply: "Proper palmar digital arteries running along both sides of every digit.",
      articulations: `${s.key} metacarpal heads proximally (MCP joints) and interphalangeal hinge joints (PIP/DIP) between digits.`,
      layerDepth: 2,
      shapeKind: "bone",
      sources: [
        { title: "8.2 Bones of the Upper Limb — Bones of the Wrist and Hand", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-2-bones-of-the-upper-limb" },
        { title: "Anatomy, Shoulder and Upper Limb, Hand Bones", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK547684/" },
      ],
    },
  ]),
];

const FOOT_SUB_BONES: AnatomyStructure[] = [
  ...([
    { key: "left", label: "Left", latin: "sinister", sign: 1 as const },
    { key: "right", label: "Right", latin: "dexter", sign: -1 as const },
  ]).flatMap((s): AnatomyStructure[] => [
    {
      id: `bone-calcaneus-${s.key}`,
      name: `${s.label} Calcaneus (Heel Bone)`,
      latinName: `Calcaneus ${s.latin}`,
      system: "skeletal",
      subsystem: "Lower Limb & Foot",
      region: "lower_limb",
      color: "#e2e8f0",
      radiusMm: 10.5,
      points: [
        [0.100 * s.sign, 0.028, -0.036],
        [0.100 * s.sign, 0.036, -0.014],
        [0.100 * s.sign, 0.044, 0.008],
      ],
      flowDirection: 0,
      signalOrFlowSpeed: `Largest tarsal bone — strikes the ground first & anchors the ${s.key} Achilles tendon`,
      whatItDoes: `Takes the initial impact spike on every walking step, acts as a forceful rear lever arm for the calf muscles via the Achilles tendon, and forms the rear pier of the longitudinal foot arch.`,
      pathwaySummary: `Projects backward beneath the ${s.key} talus dome to form the heel tuberosity and forward to articulate with the cuboid bone.`,
      connectedTo: [`bone-foot-${s.key}`, `bone-talus-${s.key}`, `bone-tarsals-midfoot-${s.key}`, `musc-achilles-tendon-${s.key}`, `skin-plantar-${s.key}`],
      clinicalRelevance: `Heavy direct heel landings (falling from a ladder) can crush the calcaneus like a hard-boiled egg ('lover's fracture'), flattening the heel and triggering subtalar arthritis.`,
      clinicalImpact: `Calcaneal fracture causes severe heel swelling, inability to bear weight, and painful stiffness walking across sloped or uneven ground.`,
      funFact: `That thin protective inner-side bony shelf on your calcaneus (sustentaculum tali) literally translates as 'shelf for the talus'—acting as a rock-solid ledge holding up the entire ankle above it.`,
      researchSectionId: "skeletal-architecture",
      researchKey: "skeletal/calcaneus",
      histology: "Large irregular cancellous tarsal bone enclosed by an eggshell-thin cortical rim; dense internal trabecular compression arches resist heel-strike load.",
      biologyTopics: ["Subtalar inversion/eversion mechanics", "Achilles lever arm torque", "Plantar fascia heel-spur traction", "Böhler angle trauma check"],
      bloodSupply: "Medial & lateral calcaneal branches of posterior tibial and fibular arteries.",
      articulations: `${s.key} talus superiorly (subtalar joint) and cuboid anteriorly.`,
      layerDepth: 2,
      shapeKind: "bone",
      sources: [
        { title: "6.1 The Functions of the Skeletal System", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/6-1-the-functions-of-the-skeletal-system" },
        { title: "8.4 Bones of the Lower Limb — Bones of the Foot", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-4-bones-of-the-lower-limb" },
      ],
    },
    {
      id: `bone-talus-${s.key}`,
      name: `${s.label} Talus (Ankle Keystone)`,
      latinName: `Talus ${s.latin}`,
      system: "skeletal",
      subsystem: "Lower Limb & Foot",
      region: "lower_limb",
      color: "#f1f5f9",
      radiusMm: 8.8,
      points: [
        [0.099 * s.sign, 0.068, -0.002],
        [0.100 * s.sign, 0.060, 0.014],
        [0.101 * s.sign, 0.054, 0.026],
      ],
      flowDirection: 0,
      signalOrFlowSpeed: `Muscle-free ankle keystone channeling 100% of ${s.key} leg weight into the foot`,
      whatItDoes: `Receives the entire vertical weight of the ${s.key} tibia and distributes it rearward to the heel (calcaneus) and forward into the arch (navicular)—all without a single direct muscle attachment of its own!`,
      pathwaySummary: `Sits wedged neatly inside the ankle mortise grip formed by the inner tibia malleolus and outer fibula malleolus atop the calcaneus.`,
      connectedTo: [`bone-foot-${s.key}`, `bone-tibia-${s.key}`, `bone-fibula-${s.key}`, `bone-calcaneus-${s.key}`, `bone-tarsals-midfoot-${s.key}`],
      clinicalRelevance: `Because roughly 60% of the talus is draped in slick joint cartilage, displaced talar neck fractures risk interrupting its delicate arterial supply (Hawkins sign check) and causing avascular necrosis.`,
      clinicalImpact: `Talar injury or arthritis makes every up-and-down ankle bend or side-to-side uneven ground adjustment intensely painful.`,
      funFact: `Romans carved early dice out of animal talus bones because their curved smooth sides rolled unpredictably—which is why the ancient word for dice gave us the name of your ankle keystone!`,
      researchSectionId: "skeletal-architecture",
      researchKey: "skeletal/talus",
      histology: "Short irregular cancellous keystone bone ~60–70% coated by smooth hyaline articular cartilage; zero muscular/tendon insertions.",
      biologyTopics: ["Zero-muscle keystone transmission", "Ankle mortise dorsiflexion wedge lock", "Avascular necrosis of talar dome", "Subtalar triplanar motion"],
      bloodSupply: "Artery of the tarsal canal (posterior tibial), artery of tarsal sinus, and dorsalis pedis twigs.",
      articulations: `${s.key} tibia & fibula (talocrural ankle mortise), calcaneus (subtalar), and navicular anteriorly.`,
      layerDepth: 2,
      shapeKind: "bone",
      sources: [
        { title: "Anatomy, Bony Pelvis and Lower Limb: Talus", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK539738/" },
        { title: "8.4 Bones of the Lower Limb — Bones of the Foot", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-4-bones-of-the-lower-limb" },
      ],
    },
    {
      id: `bone-tarsals-midfoot-${s.key}`,
      name: `${s.label} Midfoot Tarsals (Navicular, Cuboid & Cuneiforms)`,
      latinName: `Ossa tarsi media ${s.latin}`,
      system: "skeletal",
      subsystem: "Lower Limb & Foot",
      region: "lower_limb",
      color: "#e2e8f0",
      radiusMm: 7.4,
      points: [
        [0.092 * s.sign, 0.056, 0.032],
        [0.104 * s.sign, 0.050, 0.044],
        [0.114 * s.sign, 0.044, 0.038],
      ],
      flowDirection: 0,
      signalOrFlowSpeed: `5 Roman-arch wedge stones (navicular, cuboid, 3 cuneiforms) locking the midfoot`,
      whatItDoes: `Locks together like sculpted Roman bridge keystones across the top of the instep—adapting smoothly to bumpy trails on heel strike and locking rigid at push-off so no energy leaks out of your stride.`,
      pathwaySummary: `Bridges forward from the talus and calcaneus rearfoot into the bases of all five ${s.key} metatarsals.`,
      connectedTo: [`bone-foot-${s.key}`, `bone-talus-${s.key}`, `bone-calcaneus-${s.key}`, `bone-metatarsals-${s.key}`],
      clinicalRelevance: `Twisting or crushing the midfoot Lisfranc ligament seam linking the medial cuneiform to the 2nd metatarsal requires rapid diagnosis so the entire foot arch doesn't collapse.`,
      clinicalImpact: `Unrecognized Lisfranc or navicular stress fractures cause persistent dorsal midfoot swelling and flat-foot collapse under standing load.`,
      funFact: `The three wedge-shaped cuneiform bones literally get their name from the ancient Sumerian 'wedge-shaped' writing style (cuneiform)—engineered as exact tapered stone arches inside your instep!`,
      researchSectionId: "skeletal-architecture",
      researchKey: "skeletal/midfoot-tarsals",
      histology: "Five short cancellous wedge/cube bones encased in thin cortical shells interlocked by massive plantar ligaments.",
      biologyTopics: ["Roman-arch wedge stability", "Lisfranc ligament complex", "Navicular avascular stress zone", "Rigid-lever vs flexible-adapter gait transition"],
      bloodSupply: "Dorsalis pedis, lateral tarsal, and medial/lateral plantar arteries.",
      articulations: `${s.key} talus & calcaneus posteriorly; bases of all 5 ${s.key} metatarsals anteriorly.`,
      layerDepth: 2,
      shapeKind: "bone",
      sources: [
        { title: "8.4 Bones of the Lower Limb — Bones of the Foot", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-4-bones-of-the-lower-limb" },
        { title: "6.1 The Functions of the Skeletal System", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/6-1-the-functions-of-the-skeletal-system" },
      ],
    },
    {
      id: `bone-metatarsals-${s.key}`,
      name: `${s.label} Metatarsals (Forefoot Beams I–V)`,
      latinName: `Ossa metatarsi I–V ${s.latin}`,
      system: "skeletal",
      subsystem: "Lower Limb & Foot",
      region: "lower_limb",
      color: "#e2e8f0",
      radiusMm: 6.4,
      points: [
        [0.098 * s.sign, 0.044, 0.048],
        [0.102 * s.sign, 0.036, 0.070],
        [0.105 * s.sign, 0.028, 0.092],
      ],
      flowDirection: 0,
      signalOrFlowSpeed: `5 arched forefoot struts forming the springy ball of the ${s.key} foot`,
      whatItDoes: `Creates the sloped forward half of your foot arch, widening at the thick 1st metatarsal (big toe) to carry over twice the push-off load of each lesser toe ray during running and jumping.`,
      pathwaySummary: `Spans forward from the tarsometatarsal (Lisfranc) midfoot row to the ball of the foot at the metatarsophalangeal (MTP) joints.`,
      connectedTo: [`bone-foot-${s.key}`, `bone-tarsals-midfoot-${s.key}`, `bone-foot-phalanges-${s.key}`, `art-tibial-pedis-${s.key}`],
      clinicalRelevance: `Sudden jumps in running mileage commonly crack the slender 2nd or 3rd metatarsal neck ('march fracture'), while an inward ankle twist can snap the outer 5th metatarsal base (Jones fracture).`,
      clinicalImpact: `Metatarsal stress fractures cause pinpoint forefoot aching on every push-off step, demanding protective offloading before complete break occurs.`,
      funFact: `Tucked neatly right underneath the head of your 1st metatarsal sit two tiny pea-sized sesamoid bones that act just like miniature kneecaps for your big toe push-off!`,
      researchSectionId: "skeletal-architecture",
      researchKey: "skeletal/metatarsals",
      histology: "Miniature long bones with arched cortical diaphyses; 1st metatarsal is short and ultra-thick while 2nd–5th are slender load-sharing rays.",
      biologyTopics: ["March stress fracture remodeling", "Jones 5th metatarsal watershed", "Hallux sesamoid pulley pair", "Ball-of-foot push-off mechanics"],
      bloodSupply: "Dorsal and plantar metatarsal arterial arches (dorsalis pedis & lateral plantar).",
      articulations: `${s.key} midfoot tarsals proximally; proximal toe phalanges distally (MTP joints).`,
      layerDepth: 2,
      shapeKind: "bone",
      sources: [
        { title: "8.4 Bones of the Lower Limb — Bones of the Foot", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-4-bones-of-the-lower-limb" },
        { title: "6.1 The Functions of the Skeletal System", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/6-1-the-functions-of-the-skeletal-system" },
      ],
    },
    {
      id: `bone-foot-phalanges-${s.key}`,
      name: `${s.label} Foot Phalanges (Toe Bones)`,
      latinName: `Phalanges pedis ${s.latin}`,
      system: "skeletal",
      subsystem: "Lower Limb & Foot",
      region: "lower_limb",
      color: "#e2e8f0",
      radiusMm: 4.8,
      points: [
        [0.105 * s.sign, 0.025, 0.096],
        [0.106 * s.sign, 0.022, 0.106],
        [0.106 * s.sign, 0.020, 0.114],
      ],
      flowDirection: 0,
      signalOrFlowSpeed: `14 compact toe bones gripping the floor & launching final stride push-off`,
      whatItDoes: `Stabilizes standing balance through subtle floor grip and triggers the 'windlass mechanism' when bending upward at toe-off—pulling the plantar fascia taut to lock your entire foot arch rigid for efficient running.`,
      pathwaySummary: `Projects distally from the 5 MTP ball-of-foot joints (2 sturdy phalanges in the big toe, 3 shorter phalanges in each lesser toe).`,
      connectedTo: [`bone-foot-${s.key}`, `bone-metatarsals-${s.key}`, `skin-plantar-${s.key}`],
      clinicalRelevance: `Hyperextending the big toe forcefully on artificial turf tears the plantar joint plate beneath the hallux ('turf toe'), making athletic push-off painful. Crystal deposits here also trigger classic gout flares.`,
      clinicalImpact: `Stubbing injuries or turf-toe sprains undermine balance and explosive push-off power during sprinting, cutting, and stair climbing.`,
      funFact: `Even though your big toe (hallux) has only two bones instead of three, it supplies roughly 40% of your entire forefoot's forward push-off power on every stride!`,
      researchSectionId: "skeletal-architecture",
      researchKey: "skeletal/foot-phalanges",
      histology: "Short compact miniature long bones; hallux phalanges are notably stout to withstand final propulsion loads.",
      biologyTopics: ["Windlass arch-locking mechanism", "Turf toe plantar plate sprain", "First MTP gout predilection", "Balance proprioception in toes"],
      bloodSupply: "Plantar and dorsal digital arteries.",
      articulations: `${s.key} metatarsal heads proximally (MTP joints) and interphalangeal hinge joints between phalanges.`,
      layerDepth: 2,
      shapeKind: "bone",
      sources: [
        { title: "8.4 Bones of the Lower Limb — Bones of the Foot", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-4-bones-of-the-lower-limb" },
        { title: "6.1 The Functions of the Skeletal System", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/6-1-the-functions-of-the-skeletal-system" },
      ],
    },
  ]),
];


/* =========================================================================
 * Joints, Ligaments, Menisci, Labra, Articular Discs & Flexor Retinaculum
 * 35 anatomically anchored structures (layerDepth: 2, subsystem: "Joints & Ligaments")
 * ========================================================================= */
const JOINTS_AND_LIGAMENTS: AnatomyStructure[] = [
  // ── Knee (L/R): ACL, PCL, MCL, LCL, Medial Meniscus, Lateral Meniscus ──
  ...(["left", "right"] as const).flatMap((key): AnatomyStructure[] => {
    const sign = key === "left" ? 1 : -1;
    const label = key === "left" ? "Left" : "Right";
    const latin = key === "left" ? "sinister" : "dexter";
    const latinF = key === "left" ? "sinistra" : "dextra";
    const x = (v: number) => Number((v * sign).toFixed(4));
    return [
      {
        id: `lig-knee-acl-${key}`,
        name: `${label} Anterior Cruciate Ligament (ACL)`,
        latinName: `Ligamentum cruciatum anterius ${latin === "sinister" ? "sinistrum" : "dextrum"}`,
        system: "skeletal",
        subsystem: "Joints & Ligaments",
        region: "lower_limb",
        color: "#e8d5b7",
        radiusMm: 4.5,
        points: [
          [x(0.104), 0.492, -0.010],
          [x(0.098), 0.480, 0.002],
          [x(0.093), 0.470, 0.014],
        ],
        flowDirection: 0,
        signalOrFlowSpeed: "Primary anterior-shift & rotational restraint of the knee joint",
        whatItDoes:
          "Prevents the shin bone (tibia) from sliding forward beneath the thigh bone (femur) and controls pivoting twists during sudden stops, landings, and direction cuts.",
        pathwaySummary: `Runs diagonally inside the ${key} knee joint capsule from the posteromedial wall of the lateral femoral condyle downward, forward, and medially to the anterior intercondylar area of the tibia.`,
        connectedTo: [`bone-femur-${key}`, `bone-tibia-${key}`, `lig-knee-pcl-${key}`, `cart-knee-medial-meniscus-${key}`, `cart-knee-lateral-meniscus-${key}`],
        clinicalRelevance:
          "Non-contact pivoting tears are among the most common major sports injuries; clinicians check ACL integrity with the Lachman and anterior drawer tests, and complete tears typically require arthroscopic graft reconstruction for cutting sports.",
        clinicalImpact: `A ${key} ACL rupture causes an audible pop, rapid joint swelling (hemarthrosis), and feeling of the knee 'giving way' during twisting motions.`,
        funFact:
          "The ACL sits inside the knee joint cavity yet outside the lubricating synovial membrane (intracapsular, extrasynovial)—which is why torn ends bathe in joint fluid instead of healing smoothly on their own.",
        researchSectionId: "skeletal-architecture",
        researchKey: "joints/acl",
        histology:
          "Dense regular Type I collagen fibrous band organized in anteromedial and posterolateral bundles wrapped by a thin synovial fold; rich in proprioceptive Ruffini and Pacinian mechanoreceptors.",
        biologyTopics: ["Anteromedial vs posterolateral bundles", "Lachman & pivot-shift tests", "Poor intrinsic healing & graft remodeling", "Knee proprioception"],
        bloodSupply: "Middle genicular artery branches entering the surrounding synovial envelope.",
        innervation: "Posterior articular branches of the tibial nerve (proprioception and pain).",
        articulations: `Links distal ${key} femur (lateral condyle) to proximal ${key} tibia (anterior intercondylar spine).`,
        layerDepth: 2,
        shapeKind: "bone",
        sources: [
          { title: "Anatomy, Bony Pelvis and Lower Limb: Knee Anterior Cruciate Ligament", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK499848/" },
          { title: "9.6 Anatomy of Selected Synovial Joints — The Knee", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/9-6-anatomy-of-selected-synovial-joints" },
        ],
      },
      {
        id: `lig-knee-pcl-${key}`,
        name: `${label} Posterior Cruciate Ligament (PCL)`,
        latinName: `Ligamentum cruciatum posterius ${latin === "sinister" ? "sinistrum" : "dextrum"}`,
        system: "skeletal",
        subsystem: "Joints & Ligaments",
        region: "lower_limb",
        color: "#d9c3a0",
        radiusMm: 5.2,
        points: [
          [x(0.091), 0.490, 0.010],
          [x(0.096), 0.478, -0.004],
          [x(0.100), 0.466, -0.016],
        ],
        flowDirection: 0,
        signalOrFlowSpeed: "Broadest, strongest intra-articular stabilizer preventing backward tibial shift",
        whatItDoes:
          "Stops the shin bone (tibia) from sliding backward behind the thigh bone (femur), providing major stability when walking downhill, descending stairs, or kneeling.",
        pathwaySummary: `Crosses behind the ACL in an X inside the ${key} knee notch, angling from the lateral face of the medial femoral condyle downward, backward, and laterally to the posterior intercondylar tibial rim.`,
        connectedTo: [`bone-femur-${key}`, `bone-tibia-${key}`, `lig-knee-acl-${key}`, key === "left" ? "art-popliteal-left" : "art-femoral-right"],
        clinicalRelevance:
          "Roughly twice as thick and strong as the ACL; classically injured by 'dashboard trauma' striking the front of a bent knee straight backward. Assessed via the posterior sag sign and posterior drawer test.",
        clinicalImpact: `A ${key} PCL tear allows the shin bone to sag backward under gravity when the knee bends, increasing long-term stress on the kneecap and medial compartment.`,
        funFact:
          "Together, the ACL and PCL are named 'cruciate' from the Latin word for cross—forming a tight miniature X right in the geographic center of your knee.",
        researchSectionId: "skeletal-architecture",
        researchKey: "joints/pcl",
        histology:
          "Thick dense regular Type I collagen cord split into anterolateral (tight in flexion) and posteromedial (tight in extension) functional bundles.",
        biologyTopics: ["Dashboard injury mechanism", "Posterior sag sign", "AL vs PM bundle tension", "Higher non-operative healing rate than ACL"],
        bloodSupply: "Middle genicular artery and inferior medial/lateral genicular branches.",
        innervation: "Articular twigs of the tibial nerve.",
        articulations: `Links distal ${key} femur (medial condyle) to proximal ${key} posterior tibia.`,
        layerDepth: 2,
        shapeKind: "bone",
        sources: [
          { title: "Anatomy, Bony Pelvis and Lower Limb: Knee Posterior Cruciate Ligament", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK430726/" },
          { title: "9.6 Anatomy of Selected Synovial Joints — The Knee", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/9-6-anatomy-of-selected-synovial-joints" },
        ],
      },
      {
        id: `lig-knee-mcl-${key}`,
        name: `${label} Medial Collateral Ligament (MCL)`,
        latinName: `Ligamentum collaterale tibiale ${latin === "sinister" ? "sinistrum" : "dextrum"}`,
        system: "skeletal",
        subsystem: "Joints & Ligaments",
        region: "lower_limb",
        color: "#e2cfb0",
        radiusMm: 4.8,
        points: [
          [x(0.072), 0.500, 0.000],
          [x(0.070), 0.478, 0.002],
          [x(0.074), 0.452, 0.004],
        ],
        flowDirection: 0,
        signalOrFlowSpeed: "Broad inner knee ribbon resisting outward (valgus) collapse",
        whatItDoes:
          "Braces the inner wall of the knee so the joint cannot buckle inward (valgus collapse) when struck from the outside of the thigh or knee.",
        pathwaySummary: `Runs as a wide, flat fibrous band along the medial side of the ${key} knee from the medial femoral epicondyle down to the upper medial tibial shaft, firmly adhering to the outer rim of the medial meniscus.`,
        connectedTo: [`bone-femur-${key}`, `bone-tibia-${key}`, `cart-knee-medial-meniscus-${key}`],
        clinicalRelevance:
          "Because of its generous extra-articular blood supply, isolated Grade I–II MCL sprains usually heal reliably with bracing. Severe lateral tackles can produce the 'unhappy triad' injuring MCL, medial meniscus, and ACL together.",
        clinicalImpact: `A ${key} MCL injury produces inner-knee tenderness and side-to-side looseness during a valgus stress exam at 30° flexion.`,
        funFact:
          "Unlike the rope-like LCL, the broad flat MCL literally fuses with the inner edge of the medial meniscus—one big reason medial meniscus tears occur far more often than lateral tears.",
        researchSectionId: "skeletal-architecture",
        researchKey: "joints/mcl",
        histology:
          "Superficial and deep dense regular collagen layers; the deep meniscofemoral/meniscotibial lamina blends directly into the joint capsule and medial meniscus.",
        biologyTopics: ["Valgus stress stabilization", "Unhappy triad injury pattern", "Strong healing vascularity", "Medial meniscus attachment"],
        bloodSupply: "Superior and inferior medial genicular arteries (well-vascularized extra-articular ligament).",
        innervation: "Articular branches of the femoral (saphenous) and tibial nerves.",
        articulations: `Spans medial ${key} femoral epicondyle to proximal medial ${key} tibia.`,
        layerDepth: 2,
        shapeKind: "bone",
        sources: [
          { title: "Anatomy, Bony Pelvis and Lower Limb: Knee Medial Collateral Ligament", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK534821/" },
          { title: "9.6 Anatomy of Selected Synovial Joints — The Knee", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/9-6-anatomy-of-selected-synovial-joints" },
        ],
      },
      {
        id: `lig-knee-lcl-${key}`,
        name: `${label} Lateral Collateral Ligament (LCL)`,
        latinName: `Ligamentum collaterale fibulare ${latin === "sinister" ? "sinistrum" : "dextrum"}`,
        system: "skeletal",
        subsystem: "Joints & Ligaments",
        region: "lower_limb",
        color: "#dfd0b6",
        radiusMm: 4.0,
        points: [
          [x(0.122), 0.496, -0.006],
          [x(0.125), 0.476, -0.009],
          [x(0.120), 0.454, -0.012],
        ],
        flowDirection: 0,
        signalOrFlowSpeed: "Cord-like outer knee cable resisting inward (varus) bowing",
        whatItDoes:
          "Guards the outer side of the knee against outward bowing (varus stress) and teams up with the popliteus tendon to stabilize the posterolateral corner during walking and standing.",
        pathwaySummary: `Descends freely as a rounded fibrous cord outside the ${key} joint capsule from the lateral femoral epicondyle straight to the head of the fibula, completely separated from the lateral meniscus by the popliteus tendon.`,
        connectedTo: [`bone-femur-${key}`, `bone-fibula-${key}`, `cart-knee-lateral-meniscus-${key}`, `musc-popliteus-${key}`],
        clinicalRelevance:
          "Checked by pushing outward from inside the knee (varus stress test) while the leg rests in a 'figure-4' position, making the cord pop cleanly beneath the fingers. High-grade injuries often involve the posterolateral corner.",
        clinicalImpact: `A ${key} LCL rupture allows the outer knee to gap open during weight-bearing, creating bow-legged instability and risking nearby common fibular nerve stretch.`,
        funFact:
          "Because a thin lubricating sleeve and the popliteus tendon separate the LCL from the lateral meniscus, the outer meniscus stays far more mobile and tears less easily than the inner one.",
        researchSectionId: "skeletal-architecture",
        researchKey: "joints/lcl",
        histology:
          "Rounded extra-articular cord of parallel Type I collagen fascicles with minimal capsular blending.",
        biologyTopics: ["Varus stability & posterolateral corner", "Figure-4 palpation test", "Popliteus tendon separation from meniscus", "Common fibular nerve proximity"],
        bloodSupply: "Superior and inferior lateral genicular arteries.",
        innervation: "Articular branches of the common fibular nerve.",
        articulations: `Links lateral ${key} femoral epicondyle to the ${key} fibular head.`,
        layerDepth: 2,
        shapeKind: "bone",
        sources: [
          { title: "20.5 Circulatory Pathways", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-5-circulatory-pathways" },
          { title: "9.6 Anatomy of Selected Synovial Joints — The Knee", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/9-6-anatomy-of-selected-synovial-joints" },
        ],
      },
      {
        id: `cart-knee-medial-meniscus-${key}`,
        name: `${label} Medial Meniscus`,
        latinName: `Meniscus medialis ${latin}`,
        system: "skeletal",
        subsystem: "Joints & Ligaments",
        region: "lower_limb",
        color: "#b8d4e8",
        radiusMm: 5.5,
        points: [
          [x(0.088), 0.474, 0.020],
          [x(0.078), 0.474, 0.004],
          [x(0.088), 0.474, -0.014],
        ],
        flowDirection: 0,
        signalOrFlowSpeed: "C-shaped fibrocartilage shock absorber spreading load across medial knee",
        whatItDoes:
          "Deepens the flat inner surface of the shin bone so the rounded thigh condyle glides smoothly—absorbing shock, spreading up to half of standing knee pressure, and nourishing the joint cartilage.",
        pathwaySummary: `Rests on the medial tibial plateau of the ${key} knee as a broad C-shaped fibrocartilage wedge whose outer edge fuses directly to the joint capsule and deep MCL.`,
        connectedTo: [`bone-femur-${key}`, `bone-tibia-${key}`, `lig-knee-mcl-${key}`, `lig-knee-acl-${key}`],
        clinicalRelevance:
          "Only the outer third ('red-red zone') receives capillary blood supply; inner 'white-white' tears rarely heal on their own. Twisted weight-bearing loads can create locked bucket-handle tears detected on MRI and the McMurray test.",
        clinicalImpact: `A ${key} medial meniscus tear causes joint-line pain, clicking, catching, or true mechanical locking when a flipped cartilage flap jams the hinge.`,
        funFact:
          "Menisci work like hoop-stress barrels: when weight squishes them downward, concentric collagen rings convert vertical compression into outward ring tension so the joint cartilage doesn't crush!",
        researchSectionId: "skeletal-architecture",
        researchKey: "joints/medial-meniscus",
        histology:
          "Wedge-shaped fibrocartilage with circumferential Type I collagen hoops resisting radial extrusion and radial tie fibers; blood vessels confined to outer 10–30% rim.",
        biologyTopics: ["Red-red vs white-white vascular zones", "Hoop-stress load distribution", "Bucket-handle tears & joint locking", "Osteoarthritis risk post-meniscectomy"],
        bloodSupply: "Peripheral perimeniscal capillary plexus from medial genicular arteries; central 70% nourished by synovial fluid diffusion.",
        innervation: "Pain and proprioceptive nerve endings primarily in the vascular outer rim and horns.",
        articulations: `Interposed between ${key} medial femoral condyle and medial tibial plateau.`,
        layerDepth: 2,
        shapeKind: "bone",
        organShape: {
          kind: "joint_capsule",
          center: [x(0.098), 0.476, 0.004],
          scale: [0.032, 0.036, 0.030],
        },
        sources: [
          { title: "Anatomy, Head and Neck, Dura Mater", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK545301/" },
          { title: "9.6 Anatomy of Selected Synovial Joints — The Knee", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/9-6-anatomy-of-selected-synovial-joints" },
        ],
      },
      {
        id: `cart-knee-lateral-meniscus-${key}`,
        name: `${label} Lateral Meniscus`,
        latinName: `Meniscus lateralis ${latin}`,
        system: "skeletal",
        subsystem: "Joints & Ligaments",
        region: "lower_limb",
        color: "#b8d4e8",
        radiusMm: 5.5,
        points: [
          [x(0.106), 0.474, 0.018],
          [x(0.118), 0.474, 0.002],
          [x(0.106), 0.474, -0.014],
        ],
        flowDirection: 0,
        signalOrFlowSpeed: "O-shaped mobile fibrocartilage cushion on outer tibial plateau",
        whatItDoes:
          "Absorbs impact and matches the convex outer thigh condyle against the shin plateau, shifting smoothly backward during deep knee bends so full flexion remains pain-free.",
        pathwaySummary: `Covers nearly 80% of the lateral tibial plateau of the ${key} knee as a nearly circular O-shaped fibrocartilage ring, detached from the LCL so the popliteus tendon can retract it posteriorly.`,
        connectedTo: [`bone-femur-${key}`, `bone-tibia-${key}`, `lig-knee-lcl-${key}`, `lig-knee-acl-${key}`],
        clinicalRelevance:
          "Bears up to ~70% of lateral compartment load, so removing torn outer meniscus speeds up osteoarthritis even faster than medial loss—making surgical repair strongly preferred whenever tissue is viable.",
        clinicalImpact: `A ${key} lateral meniscus tear triggers outer joint-line swelling, popping during deep squats, and reduced cushioning during running and jumping.`,
        funFact:
          "Easy anatomy memory trick: the Medial meniscus is shaped like a wide C (less mobile, anchored to MCL), while the Lateral meniscus is a tight nearly-closed O (more mobile).",
        researchSectionId: "skeletal-architecture",
        researchKey: "joints/lateral-meniscus",
        histology:
          "Dense fibrocartilage rich in circumferential collagen bundles and proteoglycans; peripheral vascular zone narrower near the popliteal hiatus.",
        biologyTopics: ["C-shaped vs O-shaped meniscus comparison", "Higher lateral compartment load sharing", "Popliteal hiatus mobility", "Discoid lateral meniscus variant"],
        bloodSupply: "Lateral genicular arteries supplying outer rim (small avascular gap at popliteal hiatus).",
        innervation: "Tibial and common fibular articular nerve endings in peripheral third.",
        articulations: `Interposed between ${key} lateral femoral condyle and lateral tibial plateau.`,
        layerDepth: 2,
        shapeKind: "bone",
        sources: [
          { title: "Anatomy, Head and Neck, Dura Mater", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK545301/" },
          { title: "9.6 Anatomy of Selected Synovial Joints — The Knee", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/9-6-anatomy-of-selected-synovial-joints" },
        ],
      },
      // ── Shoulder (L/R): Glenoid Labrum, AC Ligament, CC Ligament ──
      {
        id: `cart-shoulder-glenoid-labrum-${key}`,
        name: `${label} Glenoid Labrum`,
        latinName: `Labrum glenoidale ${latin === "sinister" ? "sinistrum" : "dextrum"}`,
        system: "skeletal",
        subsystem: "Joints & Ligaments",
        region: "upper_limb",
        color: "#b8d4e8",
        radiusMm: 5.0,
        points: [
          [x(0.190), 1.422, -0.008],
          [x(0.196), 1.404, 0.002],
          [x(0.192), 1.388, -0.010],
          [x(0.186), 1.406, -0.020],
        ],
        flowDirection: 0,
        signalOrFlowSpeed: "Fibrocartilage gasket deepening shoulder socket ~50% for suction stability",
        whatItDoes:
          "Deepens the shallow shoulder socket (glenoid fossa) like a rubber suction gasket around the humeral head—keeping the arm centered through extreme overhead motion without restricting mobility.",
        pathwaySummary: `Rings the bony rim of the ${key} scapular glenoid cavity, blending superiorly with the long head of the biceps tendon and peripherally with the glenohumeral ligaments and joint capsule.`,
        connectedTo: [`bone-scapula-${key}`, `bone-humerus-${key}`, `tendon-rotator-cuff-${key}`, `musc-biceps-brachii-${key}`],
        clinicalRelevance:
          "Anterior-inferior tears occur during shoulder dislocations (Bankart lesion), while overhead throwing athletes commonly peel the superior anchor where the biceps attaches (SLAP tear).",
        clinicalImpact: `A ${key} labral tear causes deep aching, catching, clicking during overhead lifts, and a feeling that the shoulder might slip out of socket.`,
        funFact:
          "The glenoid socket is normally shallow like a golf tee under a golf ball—the labrum adds ~50% depth and creates subtle negative pressure suction helping hold your arm comfortably in place.",
        researchSectionId: "skeletal-architecture",
        researchKey: "joints/glenoid-labrum",
        histology:
          "Circular fibrocartilaginous rim anchored to hyaline glenoid cartilage and fibrous glenohumeral capsule; sparse blood supply superiorly.",
        biologyTopics: ["Bankart vs SLAP labral tears", "Negative intra-articular suction seal", "Biceps long-head superior anchor", "Shoulder mobility-stability tradeoff"],
        bloodSupply: "Suprascapular, circumflex scapular, and posterior humeral circumflex arterial branches.",
        innervation: "Suprascapular and axillary nerve articular branches (mechanoreception).",
        articulations: `Deepens the ${key} glenohumeral ball-and-socket articulation between scapula and humeral head.`,
        layerDepth: 2,
        shapeKind: "bone",
        organShape: {
          kind: "joint_capsule",
          center: [x(0.194), 1.405, -0.008],
          scale: [0.028, 0.032, 0.028],
          rotation: [0, 0, x(-1.26)],
        },
        sources: [
          { title: "Anatomy, Shoulder and Upper Limb, Glenohumeral Joint", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK537018/" },
          { title: "9.6 Anatomy of Selected Synovial Joints — The Shoulder", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/9-6-anatomy-of-selected-synovial-joints" },
        ],
      },
      {
        id: `lig-shoulder-ac-${key}`,
        name: `${label} Acromioclavicular (AC) Ligament`,
        latinName: `Ligamentum acromioclaviculare ${latin === "sinister" ? "sinistrum" : "dextrum"}`,
        system: "skeletal",
        subsystem: "Joints & Ligaments",
        region: "upper_limb",
        color: "#e2cfb0",
        radiusMm: 3.8,
        points: [
          [x(0.180), 1.430, 0.002],
          [x(0.188), 1.431, -0.004],
          [x(0.194), 1.426, -0.012],
        ],
        flowDirection: 0,
        signalOrFlowSpeed: "Horizontal stabilizer locking lateral collarbone to shoulder roof",
        whatItDoes:
          "Binds the outer tip of the collarbone (clavicle) directly to the bony acromion arch of the shoulder blade, resisting forward-backward sliding across the top of the shoulder.",
        pathwaySummary: `Bridges the superior and posterior capsule of the ${key} acromioclavicular plane joint between the distal clavicle and acromial process of the scapula.`,
        connectedTo: [`bone-clavicle-${key}`, `bone-scapula-${key}`, `lig-shoulder-cc-${key}`],
        clinicalRelevance:
          "A direct fall onto the point of the shoulder causes an 'AC separation'—Grade I–II tear mainly the AC ligament, while higher-grade separations also tear the deeper coracoclavicular ligaments causing a visible bump.",
        clinicalImpact: `A ${key} AC ligament sprain causes sharp pinpoint tenderness right atop the shoulder and pain when reaching across the chest.`,
        funFact:
          "The AC joint is the only bony strut linking your entire upper limb skeleton to your central trunk—every push-up or heavy carry transfers force right through this thumb-sized joint!",
        researchSectionId: "skeletal-architecture",
        researchKey: "joints/ac-ligament",
        histology:
          "Superior and inferior capsular thickening of dense regular Type I collagen fibers spanning a plane synovial joint containing a partial fibrocartilage disc.",
        biologyTopics: ["Rockwood AC separation grades I–VI", "Horizontal vs vertical shoulder stability", "Cross-body adduction exam", "Distal clavicle osteolysis"],
        bloodSupply: "Suprascapular and thoracoacromial arterial branches.",
        innervation: "Suprascapular and lateral pectoral nerve articular twigs.",
        articulations: `Connects lateral ${key} clavicle to ${key} scapular acromion.`,
        layerDepth: 2,
        shapeKind: "bone",
        sources: [
          { title: "Anatomy, Shoulder and Upper Limb, Acromioclavicular Joint", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK499858/" },
          { title: "8.1 The Pectoral Girdle", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-1-the-pectoral-girdle" },
        ],
      },
      {
        id: `lig-shoulder-cc-${key}`,
        name: `${label} Coracoclavicular (CC) Ligament`,
        latinName: `Ligamentum coracoclaviculare ${latin === "sinister" ? "sinistrum" : "dextrum"}`,
        system: "skeletal",
        subsystem: "Joints & Ligaments",
        region: "upper_limb",
        color: "#d9c3a0",
        radiusMm: 4.2,
        points: [
          [x(0.162), 1.424, 0.026],
          [x(0.164), 1.410, 0.014],
          [x(0.166), 1.396, 0.002],
        ],
        flowDirection: 0,
        signalOrFlowSpeed: "Heavy vertical suspension cable (conoid & trapezoid parts)",
        whatItDoes:
          "Suspends the entire weight of the shoulder blade and arm vertically from the collarbone and helps rotate the clavicle smoothly upward whenever you lift your arm overhead.",
        pathwaySummary: `Descends from the underside of the lateral ${key} clavicle straight down to the hook-like coracoid process of the scapula as two tough angled parts: medial conoid and lateral trapezoid ligaments.`,
        connectedTo: [`bone-clavicle-${key}`, `bone-scapula-${key}`, `lig-shoulder-ac-${key}`],
        clinicalRelevance:
          "Acts as the primary backup preventing vertical separation of the shoulder. Rupture of both conoid and trapezoid parts allows the arm weight to drop downward while the collarbone rides high (Rockwood Grade III–V AC separation).",
        clinicalImpact: `Tearing the ${key} CC ligament causes a dramatic step-off deformity above the shoulder and weakness during overhead lifting.`,
        funFact:
          "Because the conoid ligament attaches slightly behind the curved shaft of the clavicle, lifting your shoulder blade literally cranks the collarbone like a bent handle to clear extra room for your arm!",
        researchSectionId: "skeletal-architecture",
        researchKey: "joints/cc-ligament",
        histology:
          "Paired high-tensile dense regular collagen cables (fan-shaped conoid + quadrilateral trapezoid) built to withstand vertical distraction.",
        biologyTopics: ["Conoid vs trapezoid anatomy", "Vertical shoulder suspension", "Clavicular crank-shaft rotation", "High-grade AC separation surgery"],
        bloodSupply: "Thoracoacromial and suprascapular arterial branches.",
        innervation: "Suprascapular and lateral pectoral nerves.",
        articulations: `Suspends ${key} scapular coracoid process beneath the ${key} lateral clavicle.`,
        layerDepth: 2,
        shapeKind: "bone",
        sources: [
          { title: "Anatomy, Shoulder and Upper Limb, Acromioclavicular Joint", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK499858/" },
          { title: "8.1 The Pectoral Girdle", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-1-the-pectoral-girdle" },
        ],
      },
      // ── Hip (L/R): Acetabular Labrum, Iliofemoral (Y) Ligament ──
      {
        id: `cart-hip-acetabular-labrum-${key}`,
        name: `${label} Acetabular Labrum`,
        latinName: `Labrum acetabulare ${latin === "sinister" ? "sinistrum" : "dextrum"}`,
        system: "skeletal",
        subsystem: "Joints & Ligaments",
        region: "lower_limb",
        color: "#b8d4e8",
        radiusMm: 5.5,
        points: [
          [x(0.092), 0.916, 0.008],
          [x(0.102), 0.902, 0.014],
          [x(0.092), 0.888, 0.004],
          [x(0.084), 0.902, -0.004],
        ],
        flowDirection: 0,
        signalOrFlowSpeed: "Deepening fibrocartilage ring maintaining pressurized hip fluid seal",
        whatItDoes:
          "Extends the bony cup of the hip socket beyond a hemisphere, trapping a thin cushion of pressurized synovial fluid around the femoral head for silky friction-free weight bearing and suction stability.",
        pathwaySummary: `Forms a horseshoe-shaped fibrocartilage rim along the outer margin of the ${key} acetabulum, bridged inferiorly across the acetabular notch by the transverse acetabular ligament.`,
        connectedTo: [`bone-acetabulum-${key}`, `bone-femur-${key}`, `lig-hip-iliofemoral-${key}`],
        clinicalRelevance:
          "Pinching between abnormal bony shapes on the femur/socket (femoroacetabular impingement, FAI) frays the anterior-superior labrum—causing sharp deep groin pain during deep squats or pivoting.",
        clinicalImpact: `A ${key} hip labral tear breaks the fluid suction seal, leading to clicking, catching, micro-instability, and accelerated hip cartilage wear.`,
        funFact:
          "By wrapping slightly past the widest equator of the femoral head, the hip labrum literally grips your thigh ball with fluid suction so standing relaxed uses far less muscle power.",
        researchSectionId: "skeletal-architecture",
        researchKey: "joints/acetabular-labrum",
        histology:
          "Dense circular fibrocartilage anchored smoothly to articular cartilage and bony rim; vascularized mainly along outer capsular third.",
        biologyTopics: ["Fluid suction seal & synovial pressure", "Femoroacetabular impingement (cam/pincer)", "Anterior groin pain referral", "Hip arthroscopy labral repair"],
        bloodSupply: "Obturator, superior gluteal, and inferior gluteal arteries via capsular vascular ring.",
        innervation: "Articular branches of femoral, obturator, and nerve to quadratus femoris.",
        articulations: `Deepens the ${key} acetabular hip socket around the ${key} femoral head.`,
        layerDepth: 2,
        shapeKind: "bone",
        organShape: {
          kind: "joint_capsule",
          center: [x(0.094), 0.902, 0.006],
          scale: [0.030, 0.034, 0.030],
          rotation: [0, 0, x(-0.52)],
        },
        sources: [
          { title: "Anatomy, Bony Pelvis and Lower Limb: Hip Joint", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK470555/" },
          { title: "9.6 Anatomy of Selected Synovial Joints — The Hip", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/9-6-anatomy-of-selected-synovial-joints" },
        ],
      },
      {
        id: `lig-hip-iliofemoral-${key}`,
        name: `${label} Iliofemoral (Y) Ligament`,
        latinName: `Ligamentum iliofemorale ${latin === "sinister" ? "sinistrum" : "dextrum"}`,
        system: "skeletal",
        subsystem: "Joints & Ligaments",
        region: "lower_limb",
        color: "#e8d5b7",
        radiusMm: 6.2,
        points: [
          [x(0.114), 0.946, 0.036],
          [x(0.112), 0.912, 0.028],
          [x(0.106), 0.878, 0.016],
        ],
        flowDirection: 0,
        signalOrFlowSpeed: "Strongest ligament in the human body (>350 kg tensile strength)",
        whatItDoes:
          "Acts like an automatic standing kickstand across the front of the hip—wrapping taut when you stand upright so your trunk rests passively without burning constant hip muscle energy, while blocking backward hip hyperextension.",
        pathwaySummary: `Sweeps downward in an inverted Y shape (ligament of Bigelow) across the anterior capsule of the ${key} hip joint from the anterior inferior iliac spine (AIIS) down to the intertrochanteric line of the femur.`,
        connectedTo: [`bone-ilium-${key}`, `bone-acetabulum-${key}`, `bone-femur-${key}`, `cart-hip-acetabular-labrum-${key}`],
        clinicalRelevance:
          "Its extraordinary tensile strength prevents anterior hip collapse and lets humans stand upright effortlessly for hours; surgeons repairing hips carefully preserve or re-tension this capsule to stop post-op dislocation.",
        clinicalImpact: `Laxity or tearing of the ${key} iliofemoral ligament causes anterior hip micro-instability and pain during hip extension and sprinting toe-off.`,
        funFact:
          "Because the iliofemoral ligament is the strongest ligament in your entire body—withstanding more than 350 kg (770 lb) of pull—your femur bone normally fractures before this inverted Y ever snaps!",
        researchSectionId: "skeletal-architecture",
        researchKey: "joints/iliofemoral-ligament",
        histology:
          "Thickest capsular reinforcement in the body: two heavy diverging bands of dense regular Type I collagen running obliquely across the anterior hip capsule.",
        biologyTopics: ["Passive upright standing efficiency", "Inverted Y-ligament of Bigelow", "Hip hyperextension limit", "Capsular stability in hip replacement"],
        bloodSupply: "Lateral and medial femoral circumflex arterial branches.",
        innervation: "Anterior hip articular branches of femoral nerve (proprioception).",
        articulations: `Links ${key} anterior inferior iliac spine to the ${key} femoral intertrochanteric line.`,
        layerDepth: 2,
        shapeKind: "bone",
        sources: [
          { title: "Anatomy, Bony Pelvis and Lower Limb: Hip Joint", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK470555/" },
          { title: "9.6 Anatomy of Selected Synovial Joints — The Hip", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/9-6-anatomy-of-selected-synovial-joints" },
        ],
      },
      // ── Ankle (L/R): ATFL, Deltoid Ligament ──
      {
        id: `lig-ankle-atfl-${key}`,
        name: `${label} Anterior Talofibular Ligament (ATFL)`,
        latinName: `Ligamentum talofibulare anterius ${latin === "sinister" ? "sinistrum" : "dextrum"}`,
        system: "skeletal",
        subsystem: "Joints & Ligaments",
        region: "lower_limb",
        color: "#e2cfb0",
        radiusMm: 3.5,
        points: [
          [x(0.116), 0.072, 0.000],
          [x(0.112), 0.068, 0.012],
          [x(0.106), 0.064, 0.020],
        ],
        flowDirection: 0,
        signalOrFlowSpeed: "Most frequently sprained ligament in the human body",
        whatItDoes:
          "Tethers the front of the ankle bone (talus) to the outer ankle knob (lateral malleolus), preventing the foot from rolling inward and sliding forward when your toes point downward.",
        pathwaySummary: `Passes horizontally forward and medially across the anterolateral corner of the ${key} ankle joint from the anterior border of the distal fibula to the lateral neck of the talus.`,
        connectedTo: [`bone-fibula-${key}`, `bone-talus-${key}`, `bone-foot-${key}`],
        clinicalRelevance:
          "Involved in roughly 85% of ankle sprains when landing on an inverted, plantarflexed foot. Assessed via the anterior drawer ankle test; rehab focuses on peroneal strength and balance training to prevent chronic instability.",
        clinicalImpact: `Tearing the ${key} ATFL triggers immediate outer-ankle swelling, bruising, and a tendency to 'roll' the ankle repeatedly on uneven ground.`,
        funFact:
          "When your foot is flat or bent upward, the wide front of the talus wedges snugly inside the ankle mortise—only when you point your toes (plantarflexion) does the narrow rear slip in, exposing the slender ATFL to twisting loads.",
        researchSectionId: "skeletal-architecture",
        researchKey: "joints/atfl",
        histology:
          "Short, flat intracapsular thickening of dense regular Type I collagen fibers spanning ~20 mm long × 10 mm wide.",
        biologyTopics: ["Inversion ankle sprain mechanism", "Anterior drawer ankle test", "Chronic lateral ankle instability", "Proprioceptive balance rehab"],
        bloodSupply: "Perforating branches of the fibular artery and lateral anterior malleolar artery.",
        innervation: "Deep fibular and sural nerve articular branches.",
        articulations: `Connects distal ${key} fibula (lateral malleolus) to ${key} talus neck.`,
        layerDepth: 2,
        shapeKind: "bone",
        sources: [
          { title: "Anatomy, Bony Pelvis and Lower Limb: Ankle Joint", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK459241/" },
          { title: "Ankle Sprains", publisher: "MedlinePlus (NIH)", url: "https://medlineplus.gov/anklesprains.html" },
        ],
      },
      {
        id: `lig-ankle-deltoid-${key}`,
        name: `${label} Deltoid (Medial Ankle) Ligament`,
        latinName: `Ligamentum collaterale mediale (deltoideum) ${latin === "sinister" ? "sinistrum" : "dextrum"}`,
        system: "skeletal",
        subsystem: "Joints & Ligaments",
        region: "lower_limb",
        color: "#d9c3a0",
        radiusMm: 4.8,
        points: [
          [x(0.088), 0.082, 0.006],
          [x(0.090), 0.064, 0.012],
          [x(0.092), 0.048, 0.004],
        ],
        flowDirection: 0,
        signalOrFlowSpeed: "Fan-shaped inner ankle fortress preventing outward (eversion) roll",
        whatItDoes:
          "Forms an extraordinarily strong triangular shield bracing the inner ankle against rolling outward (eversion) and keeping the talus bone centered squarely beneath the shin bone.",
        pathwaySummary: `Fans downward from the medial malleolus of the ${key} tibia as four interwoven bands (anterior/posterior tibiotalar, tibiocalcaneal, and tibionavicular) anchoring solidly onto the talus, calcaneus, and navicular bones.`,
        connectedTo: [`bone-tibia-${key}`, `bone-talus-${key}`, `bone-calcaneus-${key}`, `bone-foot-${key}`],
        clinicalRelevance:
          "So strong that extreme outward twisting often snaps off a piece of inner tibial bone (avulsion fracture) rather than tearing the ligament cleanly. High-energy eversion sprains may pair with a fibular fracture.",
        clinicalImpact: `A severe ${key} deltoid sprain destabilizes the entire ankle mortise and causes prolonged inner-ankle swelling and pain during push-off.`,
        funFact:
          "Named 'deltoid' after the triangular Greek letter Delta (Δ), this inner ligament is far thicker and stronger than all three outer ankle ligaments combined!",
        researchSectionId: "skeletal-architecture",
        researchKey: "joints/deltoid-ligament",
        histology:
          "Multi-layered triangular fan of thick superficial and deep dense regular Type I collagen bundles.",
        biologyTopics: ["Eversion injury vs avulsion fracture", "Four-band triangular fan", "Ankle mortise alignment", "Medial arch stabilization"],
        bloodSupply: "Posterior tibial artery medial malleolar branches and dorsalis pedis twigs.",
        innervation: "Articular branches of the tibial and saphenous nerves.",
        articulations: `Links ${key} medial malleolus (tibia) to ${key} talus, calcaneus, and navicular.`,
        layerDepth: 2,
        shapeKind: "bone",
        sources: [
          { title: "Anatomy, Bony Pelvis and Lower Limb: Ankle Joint", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK459241/" },
          { title: "9.6 Anatomy of Selected Synovial Joints", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/9-6-anatomy-of-selected-synovial-joints" },
        ],
      },
      // ── Jaw: TMJ Articular Disc & Capsule (L/R) ──
      {
        id: `joint-tmj-disc-capsule-${key}`,
        name: `${label} TMJ Articular Disc & Capsule`,
        latinName: `Discus et capsula articulationis temporomandibularis ${latinF}`,
        system: "skeletal",
        subsystem: "Joints & Ligaments",
        region: "head_neck",
        color: "#b8d4e8",
        radiusMm: 4.5,
        points: [
          [x(0.060), 1.602, 0.008],
          [x(0.058), 1.594, 0.010],
          [x(0.058), 1.586, 0.008],
        ],
        flowDirection: 0,
        signalOrFlowSpeed: "Dual-compartment hinge-and-glide jaw joint moving ~2,000 times daily",
        whatItDoes:
          "Divides the jaw joint into two stacked sliding cavities—letting the lower jaw both hinge open like a door (lower compartment) and glide smoothly forward (upper compartment) for effortless speaking, yawning, and chewing.",
        pathwaySummary: `Sits between the mandibular condyle and the mandibular fossa/articular tubercle of the ${key} temporal bone, wrapped in a fibrous capsule reinforced laterally by the temporomandibular ligament.`,
        connectedTo: [`bone-temporal-${key}`, `bone-mandible`, `musc-masseter-${key}`, `musc-temporalis-${key}`, `cns-cn5-trigeminal`],
        clinicalRelevance:
          "Temporomandibular joint disorder (TMD) occurs when the biconcave disc slips slightly forward, causing jaw clicking, popping, or painful locking when opening wide. Clenching and teeth grinding (bruxism) heavily overload the disc.",
        clinicalImpact: `Inflammation or disc displacement in the ${key} TMJ triggers ear-area jaw pain, clicking on wide opening, chewing fatigue, and tension headaches.`,
        funFact:
          "Unlike almost every other limb joint lined with glassy hyaline cartilage, the TMJ's working surfaces use tough fibrocartilage—giving it extra resistance against the sideways grinding forces of chewing!",
        researchSectionId: "skeletal-architecture",
        researchKey: "joints/tmj",
        histology:
          "Biconcave avascular dense fibrocartilage disc enclosed by a collagenous synovial capsule; articular surfaces covered by fibrocartilage rather than hyaline cartilage.",
        biologyTopics: ["Hinge vs glide dual compartments", "Disc displacement clicking/locking", "Fibrocartilage vs hyaline joint surfaces", "Bruxism & TMD biomechanics"],
        bloodSupply: "Superficial temporal and maxillary arteries (retrodiskal pad richly vascularized).",
        innervation: "Auriculotemporal and masseteric branches of mandibular nerve (CN V3).",
        articulations: `Articulates ${key} mandibular condyle against ${key} temporal mandibular fossa.`,
        layerDepth: 2,
        shapeKind: "bone",
        organShape: {
          kind: "joint_capsule",
          center: [x(0.059), 1.594, 0.009],
          scale: [0.012, 0.013, 0.011],
        },
        sources: [
          { title: "Anatomy, Head and Neck: Temporomandibular Joint", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK538486/" },
          { title: "9.6 Anatomy of Selected Synovial Joints", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/9-6-anatomy-of-selected-synovial-joints" },
        ],
      },
      // ── Elbow (L/R): Ulnar Collateral Ligament (UCL) ──
      {
        id: `lig-elbow-ucl-${key}`,
        name: `${label} Elbow Ulnar Collateral Ligament (UCL)`,
        latinName: `Ligamentum collaterale ulnare cubiti ${latin === "sinister" ? "sinistrum" : "dextrum"}`,
        system: "skeletal",
        subsystem: "Joints & Ligaments",
        region: "upper_limb",
        color: "#e2cfb0",
        radiusMm: 3.6,
        points: [
          [x(0.252), 1.124, -0.008],
          [x(0.254), 1.110, -0.012],
          [x(0.258), 1.096, -0.014],
        ],
        flowDirection: 0,
        signalOrFlowSpeed: "Primary inner-elbow restraint against throwing valgus whip forces",
        whatItDoes:
          "Locks the inner side of the elbow hinge together, absorbing massive sideways (valgus) whipping forces whenever you throw overhead, swing a racket, or brace a fall.",
        pathwaySummary: `Spans the medial aspect of the ${key} elbow joint from the medial epicondyle of the humerus down to the coronoid process and olecranon of the ulna across anterior, posterior, and transverse bundles.`,
        connectedTo: [`bone-humerus-${key}`, `bone-ulna-${key}`, `pns-ulnar-${key}`],
        clinicalRelevance:
          "Chronic micro-tears or acute rupture in baseball pitchers led Dr. Frank Jobe to invent 'Tommy John surgery'—reconstructing the anterior UCL bundle using a donor tendon (often palmaris longus).",
        clinicalImpact: `A ${key} UCL tear causes sharp inner-elbow pain during overhead throwing, loss of velocity, and occasional tingling along the adjacent ulnar nerve into the pinky.`,
        funFact:
          "During a 95 mph baseball fastball, the throwing elbow experiences valgus torque strong enough to snap an unassisted UCL—relying heavily on forearm flexor muscles firing in sync to protect the ligament!",
        researchSectionId: "skeletal-architecture",
        researchKey: "joints/elbow-ucl",
        histology:
          "Triangular dense regular Type I collagen complex whose anterior oblique bundle carries ~70% of valgus throwing restraint.",
        biologyTopics: ["Anterior oblique bundle restraint", "Tommy John reconstruction surgery", "Valgus stress in overhead throwing", "Ulnar nerve cubital tunnel proximity"],
        bloodSupply: "Ulnar collateral and ulnar recurrent arterial anastomoses.",
        innervation: "Articular twigs of the ulnar and median nerves.",
        articulations: `Links ${key} medial humeral epicondyle to proximal ${key} ulna.`,
        layerDepth: 2,
        shapeKind: "bone",
        sources: [
          { title: "Anatomy, Shoulder and Upper Limb, Elbow Ulnar Collateral Ligament", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK534828/" },
          { title: "9.6 Anatomy of Selected Synovial Joints — The Elbow", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/9-6-anatomy-of-selected-synovial-joints" },
        ],
      },
      // ── Wrist (L/R): Flexor Retinaculum (Carpal Tunnel Roof) ──
      {
        id: `lig-wrist-flexor-retinaculum-${key}`,
        name: `${label} Flexor Retinaculum (Carpal Tunnel Roof)`,
        latinName: `Retinaculum musculorum flexorum manus ${latin === "sinister" ? "sinistrum" : "dextrum"}`,
        system: "skeletal",
        subsystem: "Joints & Ligaments",
        region: "upper_limb",
        color: "#e6d8c3",
        radiusMm: 4.0,
        points: [
          [x(0.342), 0.856, 0.028],
          [x(0.330), 0.852, 0.029],
          [x(0.318), 0.850, 0.024],
        ],
        flowDirection: 0,
        signalOrFlowSpeed: "Rigid transverse bridge roofing 9 flexor tendons + the median nerve",
        whatItDoes:
          "Acts like a tough leather wrist strap holding all nine finger-bending tendons snug against the cupped carpal bones so they don't bowstring outward when you grip firmly.",
        pathwaySummary: `Stretches transversely across the palmar front of the ${key} wrist from the scaphoid and trapezium tubercles (thumb side) to the pisiform and hook of hamate (pinky side), turning the carpal arch into the rigid carpal tunnel.`,
        connectedTo: [`bone-carpals-${key}`, `bone-hand-${key}`, `pns-median-${key}`, `musc-forearm-flexors-${key}`],
        clinicalRelevance:
          "Because neither bone nor this stiff ligament roof stretches, any swelling of the nine flexor tendon sheaths inside pinches the median nerve—causing classic carpal tunnel syndrome (numbness in thumb, index, middle, and half of ring finger). Surgical release simply cuts this strap.",
        clinicalImpact: `Compression beneath the ${key} flexor retinaculum produces nighttime hand numbness, tingling, dropped objects, and eventually thumb-pad muscle wasting.`,
        funFact:
          "You can literally feel this tight tunnel work by bending your wrist forward (Phalen's test)—narrowing the rigid archway enough to reproduce tingling if the median nerve is irritated!",
        researchSectionId: "skeletal-architecture",
        researchKey: "joints/flexor-retinaculum",
        histology:
          "Heavy transverse band of dense regular Type I collagen fibers (~2–4 mm thick) anchored directly into the four carpal pillars.",
        biologyTopics: ["Carpal tunnel contents (9 tendons + median nerve)", "Tendon bowstringing prevention", "Phalen's & Tinel's clinical tests", "Carpal tunnel surgical release"],
        bloodSupply: "Superficial palmar arch, radial artery palmar branch, and ulnar artery twigs.",
        innervation: "Palmar cutaneous branches of median and ulnar nerves.",
        articulations: `Bridges radial (${key} scaphoid/trapezium) to ulnar (${key} pisiform/hamate) carpal pillars.`,
        layerDepth: 2,
        shapeKind: "bone",
        sources: [
          { title: "Anatomy, Shoulder and Upper Limb, Carpal Tunnel", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK448179/" },
          { title: "Carpal Tunnel Syndrome", publisher: "MedlinePlus (NIH)", url: "https://medlineplus.gov/carpaltunnelsyndrome.html" },
        ],
      },
    ];
  }),
  // ── Spine Midline Ligaments (ALL, PLL, Ligamentum Flavum) ──
  {
    id: "lig-spine-all",
    name: "Anterior Longitudinal Ligament (ALL)",
    latinName: "Ligamentum longitudinale anterius",
    system: "skeletal",
    subsystem: "Joints & Ligaments",
    region: "spine_trunk",
    color: "#e2cfb0",
    radiusMm: 5.5,
    points: [
      [0.0, 1.538, -0.026],
      [0.0, 1.460, -0.036],
      [0.0, 1.335, -0.056],
      [0.0, 1.198, -0.052],
      [0.0, 1.056, -0.030],
      [0.0, 0.960, -0.048],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Full-spine anterior strap limiting backward arching & front disc bulges",
    whatItDoes:
      "Runs like a continuous heavy packing tape down the entire front face of every vertebral body and disc—stopping your spine from arching too far backward and blocking spinal discs from slipping forward.",
    pathwaySummary:
      "Descends from the anterior base of the skull (occipital bone and C1 tubercle) down the anterior vertebral bodies and intervertebral discs all the way to the front of the upper sacrum, widening progressively from neck to lower back.",
    connectedTo: [
      "bone-vertebra-c1-atlas",
      "bone-spine-cervical-c3-c7",
      "bone-spine-thoracic-mid",
      "bone-spine-lumbar-l1-l5",
      "bone-sacrum",
      "bone-disc-lumbar",
    ],
    clinicalRelevance:
      "The ONLY spinal ligament that strongly resists hyperextension. High-speed rear-end whiplash collisions can sprain the cervical ALL, and chronic degeneration can calcify it into bony bridges (DISH).",
    clinicalImpact:
      "Sprain or tearing of the ALL destabilizes anterior spinal alignment during backward bending and increases vulnerability to disc slippage.",
    funFact:
      "Its width widens cleanly down the column like a widening bridge cable—broad and thick in the lumbar back to counter massive upper-body extension forces!",
    researchSectionId: "skeletal-architecture",
    researchKey: "joints/anterior-longitudinal-ligament",
    histology:
      "Strong multi-layered dense regular Type I collagen ribbon tightly fused to vertebral bodies and intervertebral disc annuli.",
    biologyTopics: ["Hyperextension limitation", "Whiplash injury mechanics", "Diffuse idiopathic skeletal hyperostosis (DISH)", "Full-length vertebral reinforcement"],
    bloodSupply: "Segmental cervical, intercostal, and lumbar spinal arterial branches.",
    innervation: "Sinuvertebral (recurrent meningeal) nerves providing deep spinal pain and stretch awareness.",
    articulations: "Links anterior vertebral bodies from occiput/C1 through upper sacrum.",
    layerDepth: 2,
    shapeKind: "bone",
    sources: [
      { title: "Anatomy, Back, Lumbar Spine", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK557616/" },
      { title: "7.3 The Vertebral Column", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-3-the-vertebral-column" },
    ],
  },
  {
    id: "lig-spine-pll",
    name: "Posterior Longitudinal Ligament (PLL)",
    latinName: "Ligamentum longitudinale posterius",
    system: "skeletal",
    subsystem: "Joints & Ligaments",
    region: "spine_trunk",
    color: "#d9c3a0",
    radiusMm: 4.5,
    points: [
      [0.0, 1.536, -0.048],
      [0.0, 1.460, -0.056],
      [0.0, 1.335, -0.074],
      [0.0, 1.198, -0.070],
      [0.0, 1.056, -0.050],
      [0.0, 0.962, -0.064],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Inside-canal midline ribbon limiting forward slouching & central herniation",
    whatItDoes:
      "Lines the front wall of the spinal canal directly behind every vertebral body and disc, weakly checking forward flexion and steering herniated disc bulges off to the sides rather than straight back into the spinal cord.",
    pathwaySummary:
      "Continues upward as the tectorial membrane onto the skull base and narrows as it travels downward along the posterior vertebral bodies inside the spinal canal to the sacrum, fanning out slightly over each disc.",
    connectedTo: [
      "bone-vertebra-c2-axis",
      "bone-spine-cervical-c3-c7",
      "bone-spine-thoracic-mid",
      "bone-spine-lumbar-l1-l5",
      "bone-disc-lumbar",
      "bone-disc-l5-s1",
    ],
    clinicalRelevance:
      "Because it is thickest right down the center line and tapers away laterally, classic lumbar disc herniations burst posterolaterally into the side exit where the spinal nerve root sits—causing classic sciatica!",
    clinicalImpact:
      "Weakness or ossification of the PLL (OPLL, especially in the neck) narrows the spinal canal directly in front of the delicate spinal cord.",
    funFact:
      "Unlike the wide ALL that broadens downward, the PLL actually narrows from neck to lower back—explaining why posterolateral lower-back herniations are so common!",
    researchSectionId: "skeletal-architecture",
    researchKey: "joints/posterior-longitudinal-ligament",
    histology:
      "Narrower ribbon of dense regular Type I collagen fibers adherent tightly to intervertebral disc rims while bowing slightly clear of vertebral centers for basivertebral veins.",
    biologyTopics: ["Posterolateral disc herniation pathway", "Tectorial membrane continuation", "Forward flexion restraint", "Ossification of PLL (OPLL)"],
    bloodSupply: "Anterior internal vertebral venous plexus surrounds; supplied by segmental spinal arteries.",
    innervation: "Richly innervated by sinuvertebral nerves—source of deep central backache when discs bulge against it.",
    articulations: "Links posterior vertebral bodies inside the spinal canal from C2/occiput to sacrum.",
    layerDepth: 2,
    shapeKind: "bone",
    sources: [
      { title: "Anatomy, Back, Lumbar Spine", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK557616/" },
      { title: "7.3 The Vertebral Column", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-3-the-vertebral-column" },
    ],
  },
  {
    id: "lig-spine-flavum",
    name: "Ligamentum Flavum (Yellow Ligament)",
    latinName: "Ligamentum flavum",
    system: "skeletal",
    subsystem: "Joints & Ligaments",
    region: "spine_trunk",
    color: "#e6d875",
    radiusMm: 4.8,
    points: [
      [0.0, 1.528, -0.062],
      [0.0, 1.456, -0.068],
      [0.0, 1.330, -0.088],
      [0.0, 1.196, -0.082],
      [0.0, 1.054, -0.062],
      [0.0, 0.960, -0.078],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "High-elastin (~80%) springy sheet linking adjacent vertebral arches",
    whatItDoes:
      "Connects the rear bony arches (laminae) of every neighboring vertebra like thick yellow bungee cords—storing elastic stretch when you bend forward and snapping smoothly flat so it never buckles inward onto your spinal cord.",
    pathwaySummary:
      "Spans segmentally between adjacent laminae along the posterior wall of the vertebral canal from C2 down to S1, creating a smooth protective roof behind the dural sac.",
    connectedTo: [
      "bone-vertebra-c2-axis",
      "bone-spine-cervical-c3-c7",
      "bone-spine-thoracic-mid",
      "bone-spine-lumbar-l1-l5",
      "bone-sacrum",
    ],
    clinicalRelevance:
      "Clinicians feel a distinctive 'pop' (loss of resistance) as an epidural or lumbar puncture needle slides through the tough ligamentum flavum. With aging, it can thicken and fold inward, narrowing the spinal canal (lumbar spinal stenosis).",
    clinicalImpact:
      "Hypertrophy of the ligamentum flavum crowds the lumbar nerve roots, causing leg cramping and heaviness when walking that eases when leaning forward on a shopping cart.",
    funFact:
      "Its Latin name literally means 'yellow ligament'—packed with roughly 80% yellow elastin fibers instead of white collagen, making it the stretchiest major ligament in the human spine!",
    researchSectionId: "skeletal-architecture",
    researchKey: "joints/ligamentum-flavum",
    histology:
      "Unique elastic ligament containing ~80% yellow elastin fibers and ~20% Type I collagen arranged vertically between adjacent laminae.",
    biologyTopics: ["80% elastin elastic recoil", "Epidural needle 'loss of resistance'", "Lumbar spinal stenosis hypertrophy", "Posterior canal smooth lining"],
    bloodSupply: "Posterior segmental spinal branches.",
    innervation: "Medial branches of dorsal primary rami.",
    articulations: "Links adjacent vertebral laminae sequentially from C2 through S1.",
    layerDepth: 2,
    shapeKind: "bone",
    sources: [
      { title: "Anatomy, Back, Lumbar Spine", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK557616/" },
      { title: "7.1 Divisions of the Skeletal System", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-1-divisions-of-the-skeletal-system" },
    ],
  },
];

export const SKELETAL_STRUCTURES: AnatomyStructure[] = [
  ...CORE_SKELETAL_STRUCTURES.map(enrichCoreBone),
  ...buildPairedRibStructures(),
  ...FACIAL_AND_OSSICLE_BONES,
  ...INDIVIDUAL_VERTEBRAE_AND_DISCS,
  ...COSTAL_AND_PELVIC_SUB_BONES,
  ...HAND_SUB_BONES,
  ...FOOT_SUB_BONES,
  ...JOINTS_AND_LIGAMENTS,
];
