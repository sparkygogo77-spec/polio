import type { AnatomyStructure } from "../types.ts";

/**
 * Integumentary System & Superficial Fascia — 15 peelable cutaneous zones (`layerDepth: 0`).
 *
 * Coordinate convention (Adult 1.75 m standing human, facing +Z):
 *   - Y: 0.00 (soles) to 1.75 (crown)
 *   - X: anatomical RIGHT = -X (viewer's left), anatomical LEFT = +X (viewer's right)
 *   - Z: anterior = +Z, posterior = -Z
 * All control points remain strictly within y ∈ [0.01, 1.75], |x| <= 0.39, |z| <= 0.15.
 */
export const INTEGUMENTARY_STRUCTURES: AnatomyStructure[] = [
  {
    id: "skin-cranial-scalp",
    name: "Cranial Scalp & Epicranial Aponeurosis",
    latinName: "Cutis capitis et galea aponeurotica",
    system: "integumentary",
    subsystem: "Cranial Cutaneous Vault",
    region: "head_neck",
    color: "#d4a373",
    radiusMm: 14,
    points: [
      [0.0, 1.675, 0.088],
      [0.0, 1.724, 0.056],
      [0.0, 1.746, 0.002],
      [0.0, 1.734, -0.056],
      [0.0, 1.682, -0.098],
      [0.0, 1.608, -0.092],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Dense capillary bed & rapid thermal radiation (~5 layers: SCALP)",
    whatItDoes:
      "Forms a tough five-layer cushion (Skin, Connective tissue, Aponeurosis, Loose areolar tissue, Pericranium) wrapping the top and back of the head to insulate the brain, anchor scalp hair follicles, and absorb blunt glancing impacts.",
    pathwaySummary:
      "Arches smoothly from the brow ridge (supraorbital margin) up across the frontal and parietal vault down to the superior nuchal line at the back of the skull, tethered to the frontalis and occipitalis muscles through the fibrous galea aponeurotica.",
    connectedTo: [
      "skin-facial-epidermis",
      "bone-frontal",
      "bone-parietal-left",
      "bone-parietal-right",
      "bone-occipital",
      "vein-dural-sinuses",
    ],
    clinicalRelevance:
      "Because blood vessels in the dense connective layer are held open by fibrous bands, even shallow scalp cuts bleed heavily and require prompt direct pressure or closure. Infections in the loose areolar layer can spread rapidly across the cranial dome.",
    clinicalImpact:
      "A deep scalp laceration causes brisk bleeding that can shock vulnerable patients if uncontrolled; tearing the fibrous galea creates a wide gaping wound requiring layered closure to protect the skull below.",
    funFact:
      "Medical trainees remember all five tissue sheets of the scalp simply by spelling the word SCALP: Skin, Connective tissue, Aponeurosis, Loose connective tissue, and Pericranium.",
    researchSectionId: "integumentary-barrier",
    layerDepth: 0,
    shapeKind: "shell",
    organShape: {
      kind: "skin_shell",
      center: [0.0, 1.695, -0.010],
      scale: [0.086, 0.068, 0.102],
    },
    sources: [
      {
        title: "Anatomy, Head and Neck, Scalp",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK551565/",
        note: "Covers the five SCALP tissue layers, vascular arcade, and clinical danger space.",
      },
      {
        title: "5.1 Layers of the Skin",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/5-1-layers-of-the-skin",
        note: "Epidermal, dermal, and hypodermal structure and barrier physiology.",
      },
    ],
  },
  {
    id: "skin-facial-epidermis",
    name: "Facial Epidermis & Superficial Fascia (SMAS)",
    latinName: "Cutis faciei et fascia superficialis faciei",
    system: "integumentary",
    subsystem: "Facial Cutaneous Mask",
    region: "head_neck",
    color: "#e2b58b",
    radiusMm: 12,
    points: [
      [-0.062, 1.615, 0.056],
      [-0.044, 1.648, 0.082],
      [0.0, 1.656, 0.092],
      [0.044, 1.648, 0.082],
      [0.062, 1.615, 0.056],
      [0.038, 1.566, 0.072],
      [0.0, 1.552, 0.078],
      [-0.038, 1.566, 0.072],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "High-density trigeminal sensory receptors & dynamic mimicry plane",
    whatItDoes:
      "Provides thin, supple, richly innervated facial skin directly tethered to underlying expression muscles through the superficial musculoaponeurotic system (SMAS), enabling subtle smiles, blinks, speech lip-sealing, and instant touch and temperature feedback.",
    pathwaySummary:
      "Drapes from the hairline and temples across the forehead, eyelids, cheeks, nose, lips, and chin, blending laterally over the parotid fascia and inferiorly into the thin cervical platysma plane.",
    connectedTo: [
      "skin-cranial-scalp",
      "skin-cervical-platysma",
      "cns-cn5-trigeminal",
      "cns-cn7-facial",
      "bone-maxilla",
      "bone-mandible",
      "musc-masseter-left",
      "musc-masseter-right",
    ],
    clinicalRelevance:
      "Eyelid skin is the thinnest on the entire human body (~0.5 mm), making it quick to swell with fluid or bruising after facial trauma. Facial skin also receives abundant external carotid blood flow, allowing clean lacerations to heal rapidly with minimal infection risk.",
    clinicalImpact:
      "Injury to facial skin and the underlying SMAS risks nicking superficial facial nerve branches (causing asymmetrical drooping or weak eyelid closure) or damaging tear and salivary ducts.",
    funFact:
      "Unlike limb skin that glides loosely over deep fascia, facial muscles insert directly into the dermis—which is why tiny contractions instantly fold the skin into thousands of recognizable expressions.",
    researchSectionId: "integumentary-barrier",
    layerDepth: 0,
    shapeKind: "shell",
    organShape: {
      kind: "skin_shell",
      center: [0.0, 1.608, 0.068],
      scale: [0.068, 0.064, 0.034],
    },
    sources: [
      {
        title: "Anatomy, Head and Neck, Skin",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK557675/",
        note: "Covers facial skin thickness, tension lines, and subcutaneous fascia.",
      },
      {
        title: "5.1 Layers of the Skin",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/5-1-layers-of-the-skin",
      },
    ],
  },
  {
    id: "skin-cervical-platysma",
    name: "Cervical Skin & Platysma Fascia",
    latinName: "Cutis colli et fascia cervicalis superficialis",
    system: "integumentary",
    subsystem: "Cervical Cutaneous Collar",
    region: "head_neck",
    color: "#d4a373",
    radiusMm: 12,
    points: [
      [-0.060, 1.528, 0.022],
      [-0.044, 1.488, 0.056],
      [0.0, 1.468, 0.066],
      [0.044, 1.488, 0.056],
      [0.060, 1.528, 0.022],
      [0.064, 1.448, 0.034],
      [0.0, 1.432, 0.062],
      [-0.064, 1.448, 0.034],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Flexible gliding skin sleeve with embedded platysma muscle sheet",
    whatItDoes:
      "Wraps the neck in elastic skin and superficial fascia housing the paper-thin platysma sheet, protecting the shallow external jugular veins and airway while allowing full 180-degree head turning and swallowing motion.",
    pathwaySummary:
      "Spans downward from the lower border of the mandible and mastoid tips across the front and sides of the neck to blend smoothly with the deltopectoral and upper chest fascia over the clavicles.",
    connectedTo: [
      "skin-facial-epidermis",
      "skin-thorax-anterior",
      "musc-scm-left",
      "musc-scm-right",
      "vein-jugular-ext-left",
      "vein-jugular-ext-right",
      "bone-hyoid",
    ],
    clinicalRelevance:
      "Surgeons align neck incisions horizontally along natural Langer skin tension lines so scars heal almost invisibly. Clinicians treat the thin platysma muscle as the critical trauma boundary: wounds breaching deeper than the platysma require immediate evaluation for carotid, jugular, tracheal, or esophageal injury.",
    clinicalImpact:
      "Penetrating neck trauma that pierces through cervical skin and platysma fascia exposes major carotid arteries, jugular veins, and the trachea within millimeters, making rapid airway and bleeding control essential.",
    funFact:
      "When you clench your jaw tightly and pull the corners of your mouth downward, the tight vertical cords rippling under your neck skin are the edges of the platysma embedded right inside this superficial fascial layer.",
    researchSectionId: "integumentary-barrier",
    layerDepth: 0,
    shapeKind: "shell",
    sources: [
      {
        title: "Anatomy, Head and Neck, Neck Fascia",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK541091/",
        note: "Covers superficial cervical fascia, platysma boundary, and deep investing layers.",
      },
      {
        title: "The Fascial Layers of the Neck",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/neck/misc/fascia/",
      },
    ],
  },
  {
    id: "skin-thorax-anterior",
    name: "Anterior Thoracic Skin & Pectoral Fascia",
    latinName: "Cutis thoracis anterior et fascia pectoralis",
    system: "integumentary",
    subsystem: "Thoracic Cutaneous Shield",
    region: "thorax",
    color: "#d4a373",
    radiusMm: 16,
    points: [
      [-0.148, 1.402, 0.072],
      [-0.082, 1.385, 0.114],
      [0.0, 1.375, 0.118],
      [0.082, 1.385, 0.114],
      [0.148, 1.402, 0.072],
      [0.136, 1.245, 0.110],
      [0.0, 1.225, 0.122],
      [-0.136, 1.245, 0.110],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Segmented T1–T6 dermatomal touch map & thermoregulatory sweat zone",
    whatItDoes:
      "Covers the front chest wall with resilient dermis, insulating subcutaneous fat, and dense pectoral fascia that stretches freely as the ribcage expands on every breath while carrying thoracic sensory signals back to spinal segments T1–T6.",
    pathwaySummary:
      "Extends from the collarbones and sternal notch across the pectoral contour down to the lower costal margin, wrapping laterally toward the armpits and blending inferiorly into the anterior abdominal cutaneous sheet.",
    connectedTo: [
      "skin-cervical-platysma",
      "skin-abdominal-wall",
      "musc-pec-major-left",
      "musc-pec-major-right",
      "bone-sternum-body",
      "pns-intercostal-thoracic",
    ],
    clinicalRelevance:
      "Anterior chest skin is divided into crisp horizontal spinal dermatomes (for example, T4 crosses the nipple line), allowing clinicians to map spinal cord injury levels and recognize shingles rashes immediately. Tight circumferential chest burns can restrict breathing expansion if eschar stiffens the skin.",
    clinicalImpact:
      "Full-thickness burns or deep chest-wall scarring across the anterior thorax can act like an inflexible band that restricts rib expansion and impairs deep breathing unless released.",
    funFact:
      "The skin across your chest wall shifts and stretches several centimeters with every deep inhale and arm reach, yet returns cleanly to its resting shape thanks to woven dermal elastin fibers.",
    researchSectionId: "integumentary-barrier",
    layerDepth: 0,
    shapeKind: "shell",
    organShape: {
      kind: "skin_shell",
      center: [0.0, 1.310, 0.104],
      scale: [0.162, 0.115, 0.028],
    },
    sources: [
      {
        title: "5.4 Functions of the Integumentary System",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/5-4-functions-of-the-integumentary-system",
        note: "Barrier protection, thermoregulation, vitamin D synthesis, and cutaneous sensation.",
      },
      {
        title: "Anatomy, Thorax, Wall",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK535414/",
      },
    ],
  },
  {
    id: "skin-dorsal-thoracolumbar",
    name: "Posterior Dorsal Skin & Thoracolumbar Fascia",
    latinName: "Cutis dorsi et fascia thoracolumbalis",
    system: "integumentary",
    subsystem: "Dorsal Cutaneous & Fascial Armor",
    region: "spine_trunk",
    color: "#c89666",
    radiusMm: 16,
    points: [
      [-0.125, 1.405, -0.072],
      [0.0, 1.415, -0.095],
      [0.125, 1.405, -0.072],
      [0.132, 1.240, -0.106],
      [0.0, 1.210, -0.112],
      [-0.132, 1.240, -0.106],
      [-0.112, 1.035, -0.096],
      [0.0, 1.015, -0.102],
      [0.112, 1.035, -0.096],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Thickest trunk dermis (up to 4 mm) + high-tension lumbar force belt",
    whatItDoes:
      "Forms the thickest protective dermis of the entire trunk and anchors the diamond-shaped thoracolumbar fascia—a gleaming fibrous tension sheet that transfers force seamlessly between the latissimus dorsi, gluteal muscles, abdominal corset, and spine.",
    pathwaySummary:
      "Runs from the base of the neck across the shoulder blades and thoracic back down into the dense lower-back thoracolumbar aponeurosis anchored to the lumbar spinous processes, iliac crests, and sacrum.",
    connectedTo: [
      "skin-pelvic-gluteal",
      "musc-trapezius-left",
      "musc-trapezius-right",
      "musc-latissimus-left",
      "musc-latissimus-right",
      "musc-erector-spinae-left",
      "musc-erector-spinae-right",
      "bone-spine-lumbar-l1-l5",
    ],
    clinicalRelevance:
      "Because back skin has fewer touch receptors per square centimeter than fingertips, two-point touch discrimination here spans several centimeters. Meanwhile, stiffness or micro-tears in the richly innervated thoracolumbar fascia contribute significantly to mechanical low back pain.",
    clinicalImpact:
      "Injury or chronic fibrosis of the thoracolumbar fascia reduces trunk load transfer between shoulders and hips, causing localized aching and stiffer forward bending.",
    funFact:
      "The dermis across your upper back can reach roughly 4 millimeters thick—nearly eight times thicker than the delicate skin covering your eyelids.",
    researchSectionId: "integumentary-barrier",
    layerDepth: 0,
    shapeKind: "shell",
    organShape: {
      kind: "skin_shell",
      center: [0.0, 1.215, -0.100],
      scale: [0.155, 0.210, 0.026],
    },
    sources: [
      {
        title: "Anatomy, Back, Thoracolumbar Fascia",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK557644/",
        note: "Three-layer lumbar fascial anatomy and mechanical coupling to core muscles.",
      },
      {
        title: "5.1 Layers of the Skin",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/5-1-layers-of-the-skin",
      },
    ],
  },
  {
    id: "skin-abdominal-wall",
    name: "Abdominal Cutaneous Layer & Superficial Fascia",
    latinName: "Cutis abdominis (fascia superficialis Camper et Scarpa)",
    system: "integumentary",
    subsystem: "Abdominal Cutaneous Wall",
    region: "abdomen_pelvis",
    color: "#d4a373",
    radiusMm: 16,
    points: [
      [-0.132, 1.195, 0.102],
      [0.0, 1.205, 0.118],
      [0.132, 1.195, 0.102],
      [0.138, 1.075, 0.104],
      [0.0, 1.055, 0.116],
      [-0.138, 1.075, 0.104],
      [-0.115, 0.965, 0.094],
      [0.0, 0.945, 0.106],
      [0.115, 0.965, 0.094],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Compliant two-layer subcutis (fatty Camper + membranous Scarpa fascia)",
    whatItDoes:
      "Shields the soft anterior belly where no bone cage sits, combining pliable epidermis with a cushioning fatty layer (Camper fascia) and a deeper fibrous sheet (Scarpa fascia) that anchors skin smoothly to the abdominal muscles and guides fluid drainage.",
    pathwaySummary:
      "Covers the front and flanks of the abdomen from the lower rib margins down across the umbilicus (T10 dermatome) to the inguinal creases and pubic symphysis, fusing firmly with the fascia lata just below the groin fold.",
    connectedTo: [
      "skin-thorax-anterior",
      "skin-pelvic-gluteal",
      "musc-rectus-abdominis",
      "musc-external-oblique-left",
      "musc-external-oblique-right",
      "bone-pubis-symphysis",
    ],
    clinicalRelevance:
      "Surgeons routinely close Scarpa's membranous fascia during abdominal procedures because it adds clean holding strength beneath the skin. The belly button marks the classic T10 sensory dermatome, making it an essential neurological landmark.",
    clinicalImpact:
      "Deep burns or surgical dehiscence of the abdominal wall integument expose underlying muscle and viscera to fluid loss and infection; stretching rapidly beyond dermal collagen tolerance creates stretch marks (striae).",
    funFact:
      "Scarpa's fascia fuses tightly to the thigh's fascia just below the groin crease—creating a natural anatomical dam that stops fluid or bruising in the lower abdominal wall from tracking straight down the front of the thighs.",
    researchSectionId: "integumentary-barrier",
    layerDepth: 0,
    shapeKind: "shell",
    organShape: {
      kind: "skin_shell",
      center: [0.0, 1.075, 0.102],
      scale: [0.148, 0.125, 0.026],
    },
    sources: [
      {
        title: "Anatomy, Abdomen and Pelvis: Abdominal Wall",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK551649/",
        note: "Covers Camper and Scarpa superficial fasciae and abdominal wall layers.",
      },
      {
        title: "5.4 Functions of the Integumentary System",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/5-4-functions-of-the-integumentary-system",
      },
    ],
  },
  {
    id: "skin-pelvic-gluteal",
    name: "Pelvic & Gluteal Integument",
    latinName: "Cutis pelvis et regionis glutealis",
    system: "integumentary",
    subsystem: "Pelvic Cushioning Mantle",
    region: "abdomen_pelvis",
    color: "#c89666",
    radiusMm: 16,
    points: [
      [-0.142, 0.995, -0.068],
      [-0.088, 0.945, -0.112],
      [0.0, 0.925, -0.106],
      [0.088, 0.945, -0.112],
      [0.142, 0.995, -0.068],
      [0.132, 0.875, -0.098],
      [0.0, 0.862, -0.088],
      [-0.132, 0.875, -0.098],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Load-bearing seated subcutaneous fat pad & fibrous retinacula",
    whatItDoes:
      "Cushions the hips, sacrum, and sit-bones (ischial tuberosities) with thick fibrous-partitioned adipose pads that distribute body weight comfortably when sitting and protect the gluteal muscles and sciatic nerve underneath.",
    pathwaySummary:
      "Wraps posteriorly from the iliac crests down over the sacrum and gluteal prominence to the horizontal gluteal folds, wrapping laterally across the greater trochanters to join the thigh sleeves.",
    connectedTo: [
      "skin-dorsal-thoracolumbar",
      "skin-abdominal-wall",
      "skin-lower-limb-left",
      "skin-lower-limb-right",
      "musc-gluteus-maximus-left",
      "musc-gluteus-maximus-right",
      "bone-sacrum",
      "bone-ischium-left",
      "bone-ischium-right",
    ],
    clinicalRelevance:
      "When immobile patients lie or sit in one position for hours, sustained pressure over the sacrum or sit-bones squeezes dermal capillaries shut and can trigger pressure injuries (bedsores), making routine repositioning vital.",
    clinicalImpact:
      "Prolonged capillary compression over the sacral and ischial skin starves tissue of oxygen, leading to skin breakdown and deep pressure ulcers if pressure is not periodically offloaded.",
    funFact:
      "Tough collagen septa tether the gluteal skin to the deep fascia in honeycomb-like pockets, keeping the protective fat cushion from sliding away from your sit-bones when you sit on hard benches.",
    researchSectionId: "integumentary-barrier",
    layerDepth: 0,
    shapeKind: "shell",
    sources: [
      {
        title: "Pressure Injuries (Pressure Ulcers) and Wound Care",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/pressuresores.html",
        note: "Explains tissue perfusion loss over bony sacral and ischial prominences.",
      },
      {
        title: "Anatomy, Bony Pelvis and Lower Limb: Gluteal Region",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK556144/",
      },
    ],
  },
  {
    id: "skin-upper-limb-left",
    name: "Left Upper Limb Cutaneous Sleeve & Brachial Fascia",
    latinName: "Cutis et fascia membri superioris sinistri",
    system: "integumentary",
    subsystem: "Appendicular Cutaneous Sleeve",
    region: "upper_limb",
    color: "#d4a373",
    radiusMm: 14,
    points: [
      [0.212, 1.435, 0.018],
      [0.242, 1.345, 0.026],
      [0.264, 1.240, 0.026],
      [0.284, 1.125, 0.026],
      [0.308, 1.015, 0.032],
      [0.328, 0.918, 0.034],
      [0.340, 0.858, 0.036],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Flexible epidermal sleeve + C5–T1 cutaneous sensory map",
    whatItDoes:
      "Encloses the left shoulder, arm, and forearm in supple skin and tough deep brachial/antebrachial fascia that anchors muscles in functional compartments, dissipates excess body heat through superficial veins, and senses light touch and temperature.",
    pathwaySummary:
      "Extends continuously from the left deltoid cap down the upper arm across the flexible elbow crease and forearm down to the transverse wrist skin creases where it meets the thick palmar skin.",
    connectedTo: [
      "skin-thorax-anterior",
      "skin-palmar-left",
      "musc-deltoid-left",
      "musc-biceps-brachii-left",
      "musc-forearm-flexors-left",
      "vein-cephalic-basilic-left",
    ],
    clinicalRelevance:
      "Because forearm muscles sit inside tight inelastic antebrachial fascial compartments beneath this skin, severe bleeding or swelling after a fracture can spike compartment pressure and choke off blood flow to the hand (acute compartment syndrome).",
    clinicalImpact:
      "Deep circumferential burns or extreme intracompartmental swelling beneath the arm fascia can restrict blood supply to the forearm and fingers, producing pain, numbness, and weakened hand movement.",
    funFact:
      "The skin across the back of your elbow forms extra accordion-like folds so your arm can bend more than 140 degrees without stretching the epidermis tight.",
    researchSectionId: "integumentary-barrier",
    layerDepth: 0,
    shapeKind: "shell",
    sources: [
      {
        title: "5.1 Layers of the Skin",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/5-1-layers-of-the-skin",
      },
      {
        title: "Anatomy, Shoulder and Upper Limb, Forearm Fascia",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK539784/",
        note: "Covers antebrachial fascial compartments and cutaneous innervation.",
      },
    ],
  },
  {
    id: "skin-upper-limb-right",
    name: "Right Upper Limb Cutaneous Sleeve & Brachial Fascia",
    latinName: "Cutis et fascia membri superioris dextri",
    system: "integumentary",
    subsystem: "Appendicular Cutaneous Sleeve",
    region: "upper_limb",
    color: "#d4a373",
    radiusMm: 14,
    points: [
      [-0.212, 1.435, 0.018],
      [-0.242, 1.345, 0.026],
      [-0.264, 1.240, 0.026],
      [-0.284, 1.125, 0.026],
      [-0.308, 1.015, 0.032],
      [-0.328, 0.918, 0.034],
      [-0.340, 0.858, 0.036],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Flexible epidermal sleeve + C5–T1 cutaneous sensory map",
    whatItDoes:
      "Protects the right shoulder, upper arm, and forearm with a waterproof keratinized barrier, houses superficial cooling veins (cephalic and basilic) inside its subcutaneous layer, and delivers sharp C5–T1 touch localization.",
    pathwaySummary:
      "Drapes from the right acromial shoulder contour down the outer and inner arm, over the cubital fossa, and along the forearm to the carpal wrist creases.",
    connectedTo: [
      "skin-thorax-anterior",
      "skin-palmar-right",
      "musc-deltoid-right",
      "musc-biceps-brachii-right",
      "musc-forearm-flexors-right",
      "vein-cephalic-basilic-right",
    ],
    clinicalRelevance:
      "Clinicians test specific skin patches along the arm—such as the outer shoulder badge (C5/axillary), thumb (C6), and pinky (C8)—to locate pinched cervical spinal nerve roots in seconds.",
    clinicalImpact:
      "Loss of sensory innervation in a forearm dermatome leaves the skin prone to unnoticed cuts or thermal burns, while deep fascial swelling after trauma can compress underlying nerves and arteries.",
    funFact:
      "The outer forearm contains hundreds of eccrine sweat glands per square centimeter that evaporate water cleanly off the skin surface to shed excess heat during exercise.",
    researchSectionId: "integumentary-barrier",
    layerDepth: 0,
    shapeKind: "shell",
    sources: [
      {
        title: "5.1 Layers of the Skin",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/5-1-layers-of-the-skin",
      },
      {
        title: "Anatomy, Shoulder and Upper Limb, Forearm Fascia",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK539784/",
      },
    ],
  },
  {
    id: "skin-palmar-left",
    name: "Left Palmar Thick Skin & Palmar Aponeurosis",
    latinName: "Cutis palmae et aponeurosis palmaris sinistra",
    system: "integumentary",
    subsystem: "Glabrous High-Friction Skin",
    region: "upper_limb",
    color: "#e2b58b",
    radiusMm: 10,
    points: [
      [0.334, 0.854, 0.032],
      [0.342, 0.822, 0.036],
      [0.348, 0.790, 0.038],
      [0.352, 0.764, 0.038],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Hairless 5-layer thick epidermis with peak tactile receptor density",
    whatItDoes:
      "Equips the left palm and fingertips with friction-ridged, hairless thick skin containing an extra protective translucent layer (stratum lucidum) and tightly anchored palmar fascia so tools never slip while fingertips detect textures down to microns.",
    pathwaySummary:
      "Begins at the distal wrist flexion crease, anchors firmly to the triangular palmar aponeurosis across the hollow of the palm, and wraps onto the fingertip pads and nail beds.",
    connectedTo: [
      "skin-upper-limb-left",
      "bone-hand-left",
      "pns-median-left",
      "pns-ulnar-left",
      "art-radial-ulnar-left",
    ],
    clinicalRelevance:
      "Progressive thickening and shortening of the fibrous palmar aponeurosis underneath this skin causes Dupuytren contracture, gently pulling the ring and little fingers curled toward the palm.",
    clinicalImpact:
      "Severe palmar burns or lacerations can scar tightly across flexion creases and limit finger extension, while median or ulnar sensory loss turns everyday grasping awkward because fingertip feedback vanishes.",
    funFact:
      "Your fingertip pads pack thousands of Meissner and Merkel touch sensors per square centimeter—giving human hands tactile precision delicate enough to feel a single ridge barely a few micrometers tall.",
    researchSectionId: "integumentary-barrier",
    layerDepth: 0,
    shapeKind: "shell",
    sources: [
      {
        title: "5.1 Layers of the Skin — Thick vs. Thin Skin",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/5-1-layers-of-the-skin",
        note: "Contrasts five-layer glabrous thick skin of palms/soles with four-layer thin skin.",
      },
      {
        title: "Anatomy, Shoulder and Upper Limb, Hand Palmar Fascia",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK554504/",
      },
    ],
  },
  {
    id: "skin-palmar-right",
    name: "Right Palmar Thick Skin & Palmar Aponeurosis",
    latinName: "Cutis palmae et aponeurosis palmaris dextra",
    system: "integumentary",
    subsystem: "Glabrous High-Friction Skin",
    region: "upper_limb",
    color: "#e2b58b",
    radiusMm: 10,
    points: [
      [-0.334, 0.854, 0.032],
      [-0.342, 0.822, 0.036],
      [-0.348, 0.790, 0.038],
      [-0.352, 0.764, 0.038],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Hairless 5-layer thick epidermis with peak tactile receptor density",
    whatItDoes:
      "Provides abrasion-resistant, non-slip grip across the right palm and digits using thickened keratinized stratum corneum, unique dermal friction ridges (fingerprints), and dense vertical anchors into the palmar aponeurosis.",
    pathwaySummary:
      "Spans from the right wrist crease across the thenar and hypothenar pads into the palmar surfaces of all five fingers, terminating in specialized keratinized fingernails that reinforce fingertip stability.",
    connectedTo: [
      "skin-upper-limb-right",
      "bone-hand-right",
      "pns-median-right",
      "pns-ulnar-right",
      "art-radial-ulnar-right",
    ],
    clinicalRelevance:
      "Because palmar fascia tethers skin tightly to deep compartments, pus from a deep fingertip infection (felon) cannot expand outward easily and creates intense throbbing pain that requires timely drainage.",
    clinicalImpact:
      "Damage to the palmar skin barrier or underlying aponeurosis reduces grip shear resistance and fine fingertip touch, making writing, buttoning, and tool control difficult.",
    funFact:
      "Fingerprints form permanently in the womb around week 10–17 from tiny folding ridges in the dermis—and even identical twins who share 100% of their DNA develop completely different fingerprint whorls.",
    researchSectionId: "integumentary-barrier",
    layerDepth: 0,
    shapeKind: "shell",
    sources: [
      {
        title: "5.1 Layers of the Skin — Thick vs. Thin Skin",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/5-1-layers-of-the-skin",
      },
      {
        title: "Anatomy, Shoulder and Upper Limb, Hand Palmar Fascia",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK554504/",
      },
    ],
  },
  {
    id: "skin-lower-limb-left",
    name: "Left Lower Limb Cutaneous Sleeve & Fascia Lata",
    latinName: "Cutis membri inferioris et fascia lata sinistra",
    system: "integumentary",
    subsystem: "Appendicular Cutaneous Sleeve",
    region: "lower_limb",
    color: "#d4a373",
    radiusMm: 16,
    points: [
      [0.105, 0.865, 0.052],
      [0.108, 0.725, 0.056],
      [0.106, 0.585, 0.050],
      [0.104, 0.480, 0.046],
      [0.106, 0.335, 0.042],
      [0.105, 0.195, 0.036],
      [0.104, 0.088, 0.034],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Compression-stocking deep fascia (fascia lata + crural fascia)",
    whatItDoes:
      "Wraps the left thigh and lower leg in protective skin overlying the tough stocking-like fascia lata (thickened laterally into the iliotibial tract) and crural fascia—stabilizing muscle power and squeezing leg veins to aid upward blood return.",
    pathwaySummary:
      "Descends from the left inguinal ligament and gluteal fold around the thigh, across the kneecap and popliteal crease, and down the shin and calf to the ankle malleoli.",
    connectedTo: [
      "skin-pelvic-gluteal",
      "skin-plantar-left",
      "musc-rectus-femoris-left",
      "musc-vastus-lateralis-left",
      "musc-gastrocnemius-left",
      "vein-saphenous-left",
    ],
    clinicalRelevance:
      "Tight friction of the thickened outer fascia lata (iliotibial band) over the outer knee bone causes runner's IT-band pain. Beneath the shin skin, tight crural fascia makes tibia fractures a prime cause of lower-leg compartment syndrome.",
    clinicalImpact:
      "Chronic venous pooling beneath lower-leg skin starves the dermis around the inner ankle of oxygen, causing dark skin staining and slow-healing venous ulcers if left untreated.",
    funFact:
      "The deep fascia wrapping your thigh and calf acts literally like a built-in compression stocking—preventing bulging calf muscles from pushing outward so every contraction drives blood forcefully upward toward your heart.",
    researchSectionId: "integumentary-barrier",
    layerDepth: 0,
    shapeKind: "shell",
    sources: [
      {
        title: "Anatomy, Bony Pelvis and Lower Limb: Fascia Lata",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK554516/",
        note: "Covers thigh investing fascia, iliotibial tract, and venous pump support.",
      },
      {
        title: "5.4 Functions of the Integumentary System",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/5-4-functions-of-the-integumentary-system",
      },
    ],
  },
  {
    id: "skin-lower-limb-right",
    name: "Right Lower Limb Cutaneous Sleeve & Fascia Lata",
    latinName: "Cutis membri inferioris et fascia lata dextra",
    system: "integumentary",
    subsystem: "Appendicular Cutaneous Sleeve",
    region: "lower_limb",
    color: "#d4a373",
    radiusMm: 16,
    points: [
      [-0.105, 0.865, 0.052],
      [-0.108, 0.725, 0.056],
      [-0.106, 0.585, 0.050],
      [-0.104, 0.480, 0.046],
      [-0.106, 0.335, 0.042],
      [-0.105, 0.195, 0.036],
      [-0.104, 0.088, 0.034],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Compression-stocking deep fascia (fascia lata + crural fascia)",
    whatItDoes:
      "Protects the right thigh, knee, shin, and calf against impact, abrasion, and dehydration while reinforcing leg muscles inside taut deep fascial sleeves that boost walking efficiency and stabilize the outer knee.",
    pathwaySummary:
      "Extends seamlessly from the right pelvic brim and hip down over the quadriceps, hamstrings, patella, anterior shin, and gastrocnemius calf down to the ankle retinacula.",
    connectedTo: [
      "skin-pelvic-gluteal",
      "skin-plantar-right",
      "musc-rectus-femoris-right",
      "musc-vastus-lateralis-right",
      "musc-gastrocnemius-right",
      "vein-saphenous-right",
    ],
    clinicalRelevance:
      "Clinicians inspect lower-leg skin for warmth, shininess, redness, or pitting indentation—key clues for cellulitis infection, fluid overload, or deep vein blood clots beneath the fascia.",
    clinicalImpact:
      "Breaks in lower-limb skin combined with poor circulation or diabetes heal slowly and invite bacterial cellulitis, while deep trauma inside tight shin compartments can endanger both muscle and nerve vitality.",
    funFact:
      "The skin across the front of your shin sits almost directly on top of bare tibia bone with virtually no intervening muscle—which is why even a minor bump against a coffee table feels disproportionately sharp.",
    researchSectionId: "integumentary-barrier",
    layerDepth: 0,
    shapeKind: "shell",
    sources: [
      {
        title: "Anatomy, Bony Pelvis and Lower Limb: Fascia Lata",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK554516/",
      },
      {
        title: "5.4 Functions of the Integumentary System",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/5-4-functions-of-the-integumentary-system",
      },
    ],
  },
  {
    id: "skin-plantar-left",
    name: "Left Plantar Thick Skin & Plantar Fascia",
    latinName: "Cutis plantae et aponeurosis plantaris sinistra",
    system: "integumentary",
    subsystem: "Glabrous Weight-Bearing Sole",
    region: "lower_limb",
    color: "#e2b58b",
    radiusMm: 11,
    points: [
      [0.102, 0.022, -0.028],
      [0.102, 0.018, 0.014],
      [0.104, 0.016, 0.062],
      [0.106, 0.015, 0.112],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Thickest stratum corneum + shock-absorbing heel pad & arch bowstring",
    whatItDoes:
      "Shields the sole of the left foot with thick five-layer hairless skin over a compartmentalized heel fat pad and the cable-strong plantar fascia, absorbing repeated running impact and acting like a springy bowstring to hold up the foot arch.",
    pathwaySummary:
      "Anchors posteriorly beneath the left heel bone (calcaneus), spans forward under the longitudinal arch of the foot, and fans out into five fibrous slips attaching toward the bases of the toes.",
    connectedTo: [
      "skin-lower-limb-left",
      "bone-foot-left",
      "musc-achilles-tendon-left",
      "pns-tibial-fibular-left",
    ],
    clinicalRelevance:
      "Micro-tears and chronic overload where the plantar fascia meets the heel bone cause plantar fasciitis—classic stabbing heel pain on the very first steps out of bed in the morning.",
    clinicalImpact:
      "Loss of plantar skin sensation (such as in diabetic neuropathy) allows small blisters or pebbles to erode deep foot ulcers unnoticed, while plantar fascia inflammation makes standing and walking sharply painful.",
    funFact:
      "Under repetitive mechanical pressure, plantar epidermal stem cells automatically speed up cell division and stack extra keratin sheets—forming protective calluses right where your stride strikes hardest.",
    researchSectionId: "integumentary-barrier",
    layerDepth: 0,
    shapeKind: "shell",
    sources: [
      {
        title: "Anatomy, Bony Pelvis and Lower Limb: Plantar Fascia",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK554551/",
        note: "Covers windlass mechanism, calcaneal attachment, and heel fat pad.",
      },
      {
        title: "Plantar Fasciitis",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/ency/article/007021.htm",
      },
    ],
  },
  {
    id: "skin-plantar-right",
    name: "Right Plantar Thick Skin & Plantar Fascia",
    latinName: "Cutis plantae et aponeurosis plantaris dextra",
    system: "integumentary",
    subsystem: "Glabrous Weight-Bearing Sole",
    region: "lower_limb",
    color: "#e2b58b",
    radiusMm: 11,
    points: [
      [-0.102, 0.022, -0.028],
      [-0.102, 0.018, 0.014],
      [-0.104, 0.016, 0.062],
      [-0.106, 0.015, 0.112],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Thickest stratum corneum + shock-absorbing heel pad & arch bowstring",
    whatItDoes:
      "Endures full body-weight loading and shear across the right sole through heavy keratinized epidermis, shock-damping heel chambers, and the tense plantar aponeurosis that stiffens the arch into a rigid lever during push-off.",
    pathwaySummary:
      "Runs forward from the medial calcaneal tubercle under the right heel, cushions the instep and ball of the foot, and blends into the skin pads beneath all five toes.",
    connectedTo: [
      "skin-lower-limb-right",
      "bone-foot-right",
      "musc-achilles-tendon-right",
      "pns-tibial-fibular-right",
    ],
    clinicalRelevance:
      "Tight calf muscles and Achilles tendons pull upward on the heel bone and ramp up strain across the plantar fascia—which is why gentle calf stretching is a mainstay treatment for heel pain.",
    clinicalImpact:
      "Injury to the plantar skin or aponeurosis disrupts the windlass arch mechanism, causing painful flat-foot collapse during push-off and increased strain up the ankle and knee.",
    funFact:
      "Every time your toes bend upward right before your foot leaves the ground, the plantar fascia wraps tighter around the toe joints like a winch cable—automatically lifting your arch for a springier step.",
    researchSectionId: "integumentary-barrier",
    layerDepth: 0,
    shapeKind: "shell",
    sources: [
      {
        title: "Anatomy, Bony Pelvis and Lower Limb: Plantar Fascia",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK554551/",
      },
      {
        title: "Plantar Fasciitis",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/ency/article/007021.htm",
      },
    ],
  },
];
