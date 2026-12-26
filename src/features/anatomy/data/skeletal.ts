import type { AnatomyStructure } from "../types.ts";

/**
 * Skeletal System — 75 named adult human bones & major skeletal segments (`layerDepth: 2`).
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
        subsystem: `Thoracic Cage — ${catLabel}`,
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
    subsystem: "Neurocranium (Skull Vault)",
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
        title: "Anatomy, Head and Neck, Frontal Bone",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK532944/",
      },
    ],
  },
  {
    id: "bone-parietal-left",
    name: "Left Parietal Bone",
    latinName: "Os parietale sinistrum",
    system: "skeletal",
    subsystem: "Neurocranium (Skull Vault)",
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
        title: "Anatomy, Head and Neck, Parietal Bone",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK541078/",
      },
    ],
  },
  {
    id: "bone-parietal-right",
    name: "Right Parietal Bone",
    latinName: "Os parietale dextrum",
    system: "skeletal",
    subsystem: "Neurocranium (Skull Vault)",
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
        title: "Anatomy, Head and Neck, Parietal Bone",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK541078/",
      },
    ],
  },
  {
    id: "bone-temporal-left",
    name: "Left Temporal Bone",
    latinName: "Os temporale sinistrum",
    system: "skeletal",
    subsystem: "Neurocranium (Skull Base & Ear Vault)",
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
        title: "Anatomy, Head and Neck, Temporal Bone",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK554524/",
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
    subsystem: "Neurocranium (Skull Base & Ear Vault)",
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
        title: "Anatomy, Head and Neck, Temporal Bone",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK554524/",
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
    subsystem: "Neurocranium (Posterior Skull Base)",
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
        title: "Anatomy, Head and Neck, Occipital Bone",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK554497/",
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
    subsystem: "Neurocranium (Cranial Base Keystone)",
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
        title: "Anatomy, Head and Neck, Sphenoid Bone",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK554502/",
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
    subsystem: "Facial Skeleton (Viscerocranium)",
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
        title: "Anatomy, Head and Neck, Zygomatic Bone",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK554535/",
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
    subsystem: "Facial Skeleton (Viscerocranium)",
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
        title: "Anatomy, Head and Neck, Zygomatic Bone",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK554535/",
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
    subsystem: "Facial Skeleton (Viscerocranium)",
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
        url: "https://www.ncbi.nlm.nih.gov/books/NBK554503/",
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
    subsystem: "Facial Skeleton (Viscerocranium)",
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
        url: "https://www.ncbi.nlm.nih.gov/books/NBK549865/",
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
    subsystem: "Cervical Axial Skeleton",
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
        title: "Anatomy, Head and Neck, Hyoid Bone",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK539715/",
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
    subsystem: "Vertebral Column — Cervical",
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
        title: "Anatomy, Head and Neck, Atlas",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK557690/",
      },
    ],
  },
  {
    id: "bone-vertebra-c2-axis",
    name: "Axis (C2 Vertebra)",
    latinName: "Axis (Vertebra cervicalis II)",
    system: "skeletal",
    subsystem: "Vertebral Column — Cervical",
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
        title: "Anatomy, Head and Neck, Axis",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK557678/",
      },
    ],
  },
  {
    id: "bone-spine-cervical-c3-c7",
    name: "Cervical Vertebrae (C3–C7)",
    latinName: "Vertebrae cervicales III–VII",
    system: "skeletal",
    subsystem: "Vertebral Column — Cervical",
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
    subsystem: "Vertebral Column — Thoracic",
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
    subsystem: "Vertebral Column — Thoracic",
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
    subsystem: "Vertebral Column — Thoracic",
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
    subsystem: "Vertebral Column — Lumbar",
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
    subsystem: "Vertebral Column & Pelvic Keystone",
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
        title: "Anatomy, Abdomen and Pelvis, Sacrum",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK554442/",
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
    subsystem: "Vertebral Column — Terminal Anchor",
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
        title: "Anatomy, Back, Coccyx",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK557629/",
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
    subsystem: "Thoracic Cage — Sternum",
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
    subsystem: "Thoracic Cage — Sternum",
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
    subsystem: "Thoracic Cage — Sternum",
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
    subsystem: "Pectoral Girdle",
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
        url: "https://www.ncbi.nlm.nih.gov/books/NBK532265/",
      },
    ],
  },
  {
    id: "bone-clavicle-right",
    name: "Right Clavicle (Collarbone)",
    latinName: "Clavicula dextra",
    system: "skeletal",
    subsystem: "Pectoral Girdle",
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
        url: "https://www.ncbi.nlm.nih.gov/books/NBK532265/",
      },
    ],
  },
  {
    id: "bone-scapula-left",
    name: "Left Scapula (Shoulder Blade)",
    latinName: "Scapula sinistra",
    system: "skeletal",
    subsystem: "Pectoral Girdle",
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
        title: "Anatomy, Shoulder and Upper Limb, Scapula",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK531475/",
      },
    ],
  },
  {
    id: "bone-scapula-right",
    name: "Right Scapula (Shoulder Blade)",
    latinName: "Scapula dextra",
    system: "skeletal",
    subsystem: "Pectoral Girdle",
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
        title: "Anatomy, Shoulder and Upper Limb, Scapula",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK531475/",
      },
    ],
  },
  {
    id: "bone-humerus-left",
    name: "Left Humerus",
    latinName: "Humerus sinister",
    system: "skeletal",
    subsystem: "Upper Limb Long Bone",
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
    subsystem: "Upper Limb Long Bone",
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
    subsystem: "Forearm Long Bone (Lateral / Thumb Side)",
    region: "upper_limb",
    color: "#e2e8f0",
    radiusMm: 7.2,
    points: [
      [0.278, 1.104, 0.002],
      [0.294, 1.046, 0.008],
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
        url: "https://www.ncbi.nlm.nih.gov/books/NBK532976/",
      },
    ],
  },
  {
    id: "bone-radius-right",
    name: "Right Radius",
    latinName: "Radius dexter",
    system: "skeletal",
    subsystem: "Forearm Long Bone (Lateral / Thumb Side)",
    region: "upper_limb",
    color: "#e2e8f0",
    radiusMm: 7.2,
    points: [
      [-0.278, 1.104, 0.002],
      [-0.294, 1.046, 0.008],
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
        url: "https://www.ncbi.nlm.nih.gov/books/NBK532976/",
      },
    ],
  },
  {
    id: "bone-ulna-left",
    name: "Left Ulna",
    latinName: "Ulna sinistra",
    system: "skeletal",
    subsystem: "Forearm Long Bone (Medial / Pinky Side)",
    region: "upper_limb",
    color: "#dbe4ee",
    radiusMm: 7.0,
    points: [
      [0.256, 1.116, -0.016],
      [0.270, 1.050, -0.010],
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
        url: "https://www.ncbi.nlm.nih.gov/books/NBK547753/",
      },
    ],
  },
  {
    id: "bone-ulna-right",
    name: "Right Ulna",
    latinName: "Ulna dextra",
    system: "skeletal",
    subsystem: "Forearm Long Bone (Medial / Pinky Side)",
    region: "upper_limb",
    color: "#dbe4ee",
    radiusMm: 7.0,
    points: [
      [-0.256, 1.116, -0.016],
      [-0.270, 1.050, -0.010],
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
        url: "https://www.ncbi.nlm.nih.gov/books/NBK547753/",
      },
    ],
  },
  {
    id: "bone-hand-left",
    name: "Left Hand (Carpals, Metacarpals & Phalanges)",
    latinName: "Ossa manus sinistrae (carpus, metacarpus et phalanges)",
    system: "skeletal",
    subsystem: "Hand Skeleton (27 Bones)",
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
    subsystem: "Hand Skeleton (27 Bones)",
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
    subsystem: "Pelvic Girdle (Hip Bone)",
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
        url: "https://www.ncbi.nlm.nih.gov/books/NBK532255/",
      },
    ],
  },
  {
    id: "bone-ilium-right",
    name: "Right Ilium (Pelvic Wing)",
    latinName: "Os ilium dextrum",
    system: "skeletal",
    subsystem: "Pelvic Girdle (Hip Bone)",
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
        url: "https://www.ncbi.nlm.nih.gov/books/NBK532255/",
      },
    ],
  },
  {
    id: "bone-ischium-left",
    name: "Left Ischium (Sit-Bone)",
    latinName: "Os ischii sinistrum",
    system: "skeletal",
    subsystem: "Pelvic Girdle (Hip Bone)",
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
        url: "https://www.ncbi.nlm.nih.gov/books/NBK532255/",
      },
    ],
  },
  {
    id: "bone-ischium-right",
    name: "Right Ischium (Sit-Bone)",
    latinName: "Os ischii dextrum",
    system: "skeletal",
    subsystem: "Pelvic Girdle (Hip Bone)",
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
        url: "https://www.ncbi.nlm.nih.gov/books/NBK532255/",
      },
    ],
  },
  {
    id: "bone-pubis-symphysis",
    name: "Pubic Bones & Pubic Symphysis",
    latinName: "Os pubis et symphysis pubica",
    system: "skeletal",
    subsystem: "Pelvic Girdle (Anterior Ring)",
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
        title: "Anatomy, Abdomen and Pelvis: Pubic Symphysis",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK541068/",
      },
    ],
  },
  {
    id: "bone-femur-left",
    name: "Left Femur (Thighbone)",
    latinName: "Femur sinistrum",
    system: "skeletal",
    subsystem: "Lower Limb Long Bone",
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
    subsystem: "Lower Limb Long Bone",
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
    subsystem: "Sesamoid Knee Pulley",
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
    subsystem: "Sesamoid Knee Pulley",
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
    subsystem: "Lower Leg Weight-Bearing Bone",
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
    subsystem: "Lower Leg Weight-Bearing Bone",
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
    subsystem: "Lower Leg Lateral Stabilizer",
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
        url: "https://www.ncbi.nlm.nih.gov/books/NBK539873/",
      },
    ],
  },
  {
    id: "bone-fibula-right",
    name: "Right Fibula",
    latinName: "Fibula dextra",
    system: "skeletal",
    subsystem: "Lower Leg Lateral Stabilizer",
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
        url: "https://www.ncbi.nlm.nih.gov/books/NBK539873/",
      },
    ],
  },
  {
    id: "bone-foot-left",
    name: "Left Foot (Calcaneus, Tarsals, Metatarsals & Phalanges)",
    latinName: "Ossa pedis sinistri (calcaneus, tarsus, metatarsus et phalanges)",
    system: "skeletal",
    subsystem: "Foot Skeleton (26 Bones)",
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
        title: "Anatomy, Bony Pelvis and Lower Limb: Foot Bones",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK554494/",
      },
    ],
  },
  {
    id: "bone-foot-right",
    name: "Right Foot (Calcaneus, Tarsals, Metatarsals & Phalanges)",
    latinName: "Ossa pedis dextri (calcaneus, tarsus, metatarsus et phalanges)",
    system: "skeletal",
    subsystem: "Foot Skeleton (26 Bones)",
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
        title: "Anatomy, Bony Pelvis and Lower Limb: Foot Bones",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK554494/",
      },
    ],
  },
];

export const SKELETAL_STRUCTURES: AnatomyStructure[] = [
  ...CORE_SKELETAL_STRUCTURES,
  ...buildPairedRibStructures(),
];
