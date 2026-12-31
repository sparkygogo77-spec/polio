import type { AnatomyStructure } from "../types.ts";

/**
 * Venous & Pulmonary Venous Pathways — Adult 1.75m Coordinate System
 * - Facing +Z | Anatomical Right = -X | Anatomical Left = +X
 * - Bounds: y in [0.02, 1.72], |x| <= 0.37, |z| <= 0.12
 * - Point ordering: proximal (heart/liver end) -> distal (periphery/source),
 *   so flowDirection: -1 animates blood returning toward the heart (or liver for portal vein).
 * - Colors: systemic venous sapphire/cobalt/sky blue (#3b82f6 / #2563eb / #38bdf8);
 *   oxygenated pulmonary veins vivid rose-violet (#d946ef / #e879f9).
 */
const BASE_VENOUS_STRUCTURES: AnatomyStructure[] = [
  {
    id: "vein-svc",
    name: "Superior Vena Cava",
    latinName: "Vena cava superior",
    system: "venous",
    subsystem: "Great Systemic & Thoracic Veins",
    region: "thorax",
    color: "#2563eb",
    radiusMm: 11.5,
    points: [
      [-0.008, 1.270, 0.042],
      [-0.012, 1.292, 0.039],
      [-0.016, 1.314, 0.036],
      [-0.019, 1.335, 0.033],
      [-0.022, 1.355, 0.030],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~10–15 cm/s (low-pressure, respiration-modulated)",
    whatItDoes:
      "Collects almost all deoxygenated venous blood from the head, neck, upper limbs, and upper chest wall and delivers it directly into the right atrium of the heart. Because it is a wide, thin-walled, low-pressure vessel (central venous pressure ~2–6 mmHg), it contains no valves; instead, gravity and the thoracic respiratory pump — the drop in chest pressure each time you inhale — gently pull blood downward into the heart.",
    pathwaySummary:
      "Formed behind the right first costal cartilage where the right and left brachiocephalic veins unite, it descends straight down the right side of the upper mediastinum and enters the upper posterior wall of the right atrium.",
    connectedTo: [
      "organ-heart",
      "vein-brachiocephalic-right",
      "vein-brachiocephalic-left",
    ],
    clinicalRelevance:
      "The tip of a central venous catheter (CVC) is positioned at the cavoatrial junction (where the SVC meets the right atrium) for safe delivery of irritant drugs and accurate central venous pressure monitoring. Compression by a lung tumor or enlarged lymph nodes causes SVC syndrome, producing facial and arm swelling with dilated chest wall veins.",
    funFact:
      "Roughly one-third of all blood returning to the right side of the heart arrives through this single short tube that measures only about 7 cm long in an adult.",
    researchSectionId: "venous-return-and-valves",
    sources: [
      {
        title: "Anatomy, Thorax, Superior Vena Cava",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK545255/",
      },
      {
        title: "Circulatory Pathways — Superior Vena Cava",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-5-circulatory-pathways",
      },
      {
        title: "20.1 Structure and Function of Blood Vessels",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-1-structure-and-function-of-blood-vessels",
      },
    ],
  },
  {
    id: "vein-ivc",
    name: "Inferior Vena Cava",
    latinName: "Vena cava inferior",
    system: "venous",
    subsystem: "Great Systemic & Thoracic Veins",
    region: "abdomen_pelvis",
    color: "#2563eb",
    radiusMm: 13.0,
    points: [
      [-0.008, 1.230, 0.035],
      [-0.016, 1.198, 0.016],
      [-0.022, 1.150, -0.010],
      [-0.021, 1.105, -0.016],
      [-0.020, 1.072, -0.018],
      [-0.019, 1.032, -0.018],
      [-0.018, 0.990, -0.018],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~10–20 cm/s (phasic with breathing & atrial contraction)",
    whatItDoes:
      "Serves as the body's largest vein, acting as a high-capacity, low-pressure highway that returns roughly two-thirds of all systemic venous blood — from the legs, pelvis, kidneys, abdominal wall, and liver — back up to the right atrium. It has no internal valves along its trunk; upward flow against gravity relies on the abdominal-thoracic respiratory pump (inhaling raises abdominal pressure while lowering chest pressure), pushing blood steadily upward into the heart.",
    pathwaySummary:
      "Begins at the level of vertebra L5 where the left and right common iliac veins join just to the right of the abdominal aorta, ascends vertically along the right posterior abdominal wall, receives the renal veins, passes through a deep groove behind the liver where hepatic veins join, pierces the diaphragm at T8, and enters the lower right atrium.",
    connectedTo: [
      "organ-heart",
      "organ-liver",
      "vein-hepatic",
      "vein-renal-left",
      "vein-renal-right",
      "vein-iliac-left",
      "vein-iliac-right",
    ],
    clinicalRelevance:
      "During late pregnancy, lying flat on the back can press the uterus onto the IVC, cutting venous return to the heart and causing supine hypotensive syndrome (dizziness and low blood pressure). In patients who cannot safely take blood thinners after a deep vein thrombosis (DVT), doctors may place an IVC filter inside the infrarenal IVC to trap life-threatening clots before they reach the lungs.",
    funFact:
      "Because the venous system is far more compliant than the arterial system, the IVC acts as a flexible blood reservoir — its diameter actually narrows visibly on ultrasound every time you take a deep sniff.",
    researchSectionId: "venous-return-and-valves",
    sources: [
      {
        title: "Anatomy, Abdomen and Pelvis: Inferior Vena Cava",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK482353/",
      },
      {
        title: "Circulatory Pathways — Inferior Vena Cava",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-5-circulatory-pathways",
      },
      {
        title: "The Inferior Vena Cava",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/abdomen/vasculature/venous-drainage/",
      },
    ],
  },
  {
    id: "vein-dural-sinuses",
    name: "Dural Venous Sinuses (Superior Sagittal & Transverse)",
    latinName: "Sinus durae matris (sinus sagittalis superior et transversus)",
    system: "venous",
    subsystem: "Dural Sinuses & Cerebral Veins",
    region: "head_neck",
    color: "#38bdf8",
    radiusMm: 5.5,
    points: [
      [-0.048, 1.535, -0.022],
      [-0.055, 1.585, -0.052],
      [0.000, 1.610, -0.078],
      [0.000, 1.672, -0.062],
      [0.000, 1.708, -0.012],
      [0.000, 1.688, 0.042],
      [0.000, 1.635, 0.072],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~8–18 cm/s (valveless, gravity-assisted)",
    whatItDoes:
      "Forms a rigid network of endothelial-lined channels sandwiched between two layers of dura mater inside the skull. Unlike ordinary veins, dural sinuses have no muscular walls and no valves, keeping them permanently open to drain venous blood and reabsorbed cerebrospinal fluid (CSF via arachnoid granulations) from the brain safely down into the internal jugular veins.",
    pathwaySummary:
      "The superior sagittal sinus runs midline along the upper vault of the skull from the frontal bone back to the confluence of sinuses (torcular Herophili) at the occiput. From there, blood splits into the left and right transverse sinuses (the right is typically dominant, shown as the continuous trunk here), curving forward as the sigmoid sinuses to exit the skull through the jugular foramina into the internal jugular veins.",
    connectedTo: [
      "organ-brain",
      "vein-jugular-int-right",
      "vein-jugular-int-left",
    ],
    clinicalRelevance:
      "Cerebral venous sinus thrombosis (CVST) occurs when a blood clot blocks one of these channels, causing CSF and venous pressure to spike inside the rigid skull and leading to severe headache, vision loss, seizures, or stroke. Because the sinuses are valveless and connect with scalp and facial emissary veins, severe facial or ear infections can rarely spread inward.",
    funFact:
      "Every day, arachnoid granulations projecting into the superior sagittal sinus dump roughly 500 milliliters of used cerebrospinal fluid right back into the bloodstream.",
    researchSectionId: "cerebral-venous-drainage",
    sources: [
      {
        title: "Neuroanatomy, Dural Venous Sinuses",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK482257/",
      },
      {
        title: "20.1 Structure and Function of Blood Vessels",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-1-structure-and-function-of-blood-vessels",
      },
      {
        title: "Circulatory Pathways — Venous Return from the Brain",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-5-circulatory-pathways",
      },
    ],
  },
  {
    id: "vein-jugular-int-left",
    name: "Left Internal Jugular Vein",
    latinName: "Vena jugularis interna sinistra",
    system: "venous",
    subsystem: "Head & Neck Veins",
    region: "head_neck",
    color: "#3b82f6",
    radiusMm: 6.0,
    points: [
      [0.050, 1.385, 0.020],
      [0.048, 1.425, 0.014],
      [0.046, 1.468, 0.005],
      [0.046, 1.508, -0.008],
      [0.048, 1.535, -0.022],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~12–25 cm/s (gravity-assisted when upright)",
    whatItDoes:
      "Carries the majority of venous blood draining from the left half of the brain, face, and deep neck structures back toward the chest. A small bicuspid valve near its lower end helps prevent sudden spikes in chest pressure (such as during coughing or heavy lifting) from driving blood backward toward the brain.",
    pathwaySummary:
      "Emerges from the left jugular foramen as a continuation of the left sigmoid sinus, descends inside the carotid sheath lateral to the internal and common carotid arteries, and merges with the left subclavian vein behind the sternoclavicular joint to form the left brachiocephalic vein.",
    connectedTo: [
      "vein-dural-sinuses",
      "vein-brachiocephalic-left",
      "vein-subclavian-left",
    ],
    clinicalRelevance:
      "Doctors prefer the right IJV slightly over the left for central venous lines because the right provides a straighter shot to the SVC and avoids the thoracic duct (which empties into the left venous angle). Still, ultrasound-guided left IJV cannulation is routinely used when the right side is unavailable or previously clotted.",
    funFact:
      "When you stand upright, gravity pulls blood down the internal jugular veins so effectively that they partially collapse like flattened ribbons, shifting extra cerebral drainage to tiny vertebral vein plexuses along the spine.",
    researchSectionId: "cerebral-venous-drainage",
    sources: [
      {
        title: "Anatomy, Head and Neck, Internal Jugular Vein",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK513258/",
      },
      {
        title: "Venous Drainage of the Head and Neck",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/neck/vessels/venous-drainage/",
      },
    ],
  },
  {
    id: "vein-jugular-int-right",
    name: "Right Internal Jugular Vein",
    latinName: "Vena jugularis interna dextra",
    system: "venous",
    subsystem: "Head & Neck Veins",
    region: "head_neck",
    color: "#3b82f6",
    radiusMm: 6.5,
    points: [
      [-0.042, 1.385, 0.022],
      [-0.045, 1.425, 0.014],
      [-0.046, 1.468, 0.005],
      [-0.046, 1.508, -0.008],
      [-0.048, 1.535, -0.022],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~12–25 cm/s (gravity-assisted when upright)",
    whatItDoes:
      "Typically larger than the left internal jugular vein because the right transverse sinus usually carries most of the superior sagittal sinus outflow. It drains the brain, orbit, face, and deep neck structures into the right brachiocephalic vein, with a lower valve shielding the cranial circulation from coughing-induced back-pressure.",
    pathwaySummary:
      "Begins at the right jugular foramen as the continuation of the right sigmoid sinus, travels straight downward inside the carotid sheath lateral to the right carotid arteries, and unites with the right subclavian vein behind the right clavicle to form the short, straight right brachiocephalic vein.",
    connectedTo: [
      "vein-dural-sinuses",
      "vein-brachiocephalic-right",
      "vein-subclavian-right",
    ],
    clinicalRelevance:
      "The right IJV acts as a direct living pressure gauge for the heart: clinicians examine jugular venous pressure (JVP) pulsations on the right side of the neck to assess right heart function and fluid overload. It is also the single most common access site for placing central venous catheters and temporary dialysis lines because it drops almost straight down into the SVC.",
    funFact:
      "Because it connects so directly to the right atrium, doctors can watch two tiny flickering waves per heartbeat in the right IJV — one for the atrium squeezing and one for the atrium refilling.",
    researchSectionId: "cerebral-venous-drainage",
    sources: [
      {
        title: "Anatomy, Head and Neck, Internal Jugular Vein",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK513258/",
      },
      {
        title: "Venous Drainage of the Head and Neck",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/neck/vessels/venous-drainage/",
      },
      {
        title: "Jugular Venous Pressure",
        publisher: "MedlinePlus",
        url: "https://medlineplus.gov/ency/article/003081.htm",
      },
    ],
  },
  {
    id: "vein-jugular-ext-left",
    name: "Left External Jugular Vein",
    latinName: "Vena jugularis externa sinistra",
    system: "venous",
    subsystem: "Head & Neck Veins",
    region: "head_neck",
    color: "#38bdf8",
    radiusMm: 2.8,
    points: [
      [0.068, 1.390, 0.030],
      [0.066, 1.430, 0.026],
      [0.062, 1.468, 0.018],
      [0.060, 1.506, 0.012],
      [0.062, 1.538, 0.008],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~6–12 cm/s (superficial, low-pressure)",
    whatItDoes:
      "Drains superficial venous blood from the scalp, side of the head, and outer face (areas supplied by the external carotid artery) rather than the brain. It runs directly beneath the skin and thin platysma muscle, making it clearly visible when someone sings, shouts, lifts something heavy, or strains.",
    pathwaySummary:
      "Forms near the angle of the left jaw from the posterior division of the retromandibular vein and the posterior auricular vein, courses obliquely downward across the outer surface of the left sternocleidomastoid muscle, pierces the deep fascia above the clavicle, and drains into the left subclavian vein.",
    connectedTo: ["vein-subclavian-left"],
    clinicalRelevance:
      "Because it lies directly under the skin, paramedics and emergency clinicians sometimes use the external jugular vein for rapid peripheral IV access when arm veins have collapsed during shock. A laceration to the EJV above the collarbone carries a risk of air embolism because negative chest pressure on inhalation can pull air right into the open vein.",
    funFact:
      "You can spot your own external jugular vein in a mirror by gently humming loudly or blowing against closed lips while turning your head slightly away.",
    researchSectionId: "cerebral-venous-drainage",
    sources: [
      {
        title: "7.2 The Skull",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-2-the-skull",
      },
      {
        title: "Venous Drainage of the Head and Neck",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/neck/vessels/venous-drainage/",
      },
    ],
  },
  {
    id: "vein-jugular-ext-right",
    name: "Right External Jugular Vein",
    latinName: "Vena jugularis externa dextra",
    system: "venous",
    subsystem: "Head & Neck Veins",
    region: "head_neck",
    color: "#38bdf8",
    radiusMm: 2.8,
    points: [
      [-0.068, 1.390, 0.030],
      [-0.066, 1.430, 0.026],
      [-0.062, 1.468, 0.018],
      [-0.060, 1.506, 0.012],
      [-0.062, 1.538, 0.008],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~6–12 cm/s (superficial, low-pressure)",
    whatItDoes:
      "Collects venous blood from the right scalp, outer ear region, and superficial face and routes it back into the right subclavian vein. Two pairs of delicate valves — one near its lower junction and another higher in the neck — reduce backflow, though they cannot stop the vein from visibly bulging when chest pressure surges.",
    pathwaySummary:
      "Originates below the right ear near the parotid gland, drops superficially over the right sternocleidomastoid muscle toward the hollow behind the collarbone, dives through the investing deep fascia, and joins the right subclavian vein lateral to the internal jugular vein.",
    connectedTo: ["vein-subclavian-right"],
    clinicalRelevance:
      "Prominent distension of the right external jugular vein while sitting upright at 45 degrees is a classic bedside clue to elevated right heart pressure, heart failure, or cardiac tamponade. Clinicians avoid threading stiff guidewires past its sharp clavicular turn because valves and tight bends often block advancement.",
    funFact:
      "Unlike the internal jugular vein tucked safely beside the carotid artery, the external jugular sits just millimeters beneath the neck skin with only the paper-thin platysma muscle covering it.",
    researchSectionId: "cerebral-venous-drainage",
    sources: [
      {
        title: "7.2 The Skull",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-2-the-skull",
      },
      {
        title: "Venous Drainage of the Head and Neck",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/neck/vessels/venous-drainage/",
      },
    ],
  },
  {
    id: "vein-brachiocephalic-left",
    name: "Left Brachiocephalic Vein",
    latinName: "Vena brachiocephalica sinistra",
    system: "venous",
    subsystem: "Great Systemic & Thoracic Veins",
    region: "thorax",
    color: "#2563eb",
    radiusMm: 8.5,
    points: [
      [-0.022, 1.355, 0.030],
      [-0.004, 1.364, 0.036],
      [0.015, 1.372, 0.036],
      [0.034, 1.379, 0.030],
      [0.050, 1.385, 0.020],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~10–18 cm/s (valveless central vein)",
    whatItDoes:
      "Bridges the left arm and left half of the head across the midline of the upper chest to empty into the superior vena cava. It is nearly twice as long as its right counterpart because the SVC sits strictly on the right side of the chest. At the venous angle where it begins, the thoracic duct empties the body's lymph fluid back into the bloodstream.",
    pathwaySummary:
      "Formed behind the left sternoclavicular joint by the union of the left internal jugular and left subclavian veins, it crosses obliquely rightward and slightly downward directly behind the manubrium of the sternum and anterior to the three great branches of the aortic arch before joining the right brachiocephalic vein to form the SVC.",
    connectedTo: [
      "vein-svc",
      "vein-jugular-int-left",
      "vein-subclavian-left",
    ],
    clinicalRelevance:
      "Because it passes immediately behind the upper breastbone, the left brachiocephalic vein is vulnerable during open-heart sternotomy or severe chest trauma. Its junction with the left internal jugular and subclavian veins is also a classic landmark for thoracic duct lymph drainage, so injury here can cause a milky chest-fluid leak (chylothorax).",
    funFact:
      "Roughly three-quarters of all the lymph fluid recycled across your entire body — including fats absorbed from your last meal — pours silently into the circulation right at the origin of the left brachiocephalic vein.",
    researchSectionId: "venous-return-and-valves",
    sources: [
      {
        title: "Neuroanatomy, Ciliary Ganglion",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK553182/",
      },
      {
        title: "Circulatory Pathways — Brachiocephalic Veins",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-5-circulatory-pathways",
      },
    ],
  },
  {
    id: "vein-brachiocephalic-right",
    name: "Right Brachiocephalic Vein",
    latinName: "Vena brachiocephalica dextra",
    system: "venous",
    subsystem: "Great Systemic & Thoracic Veins",
    region: "thorax",
    color: "#2563eb",
    radiusMm: 8.5,
    points: [
      [-0.022, 1.355, 0.030],
      [-0.027, 1.363, 0.028],
      [-0.032, 1.371, 0.026],
      [-0.037, 1.378, 0.024],
      [-0.042, 1.385, 0.022],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~10–18 cm/s (valveless central vein)",
    whatItDoes:
      "Forms a short, nearly vertical conduit that carries deoxygenated blood from the right arm, right shoulder, and right side of the head and neck directly into the superior vena cava. It lacks valves and receives the right lymphatic duct (draining lymph from the right upper quadrant of the body) at its starting angle.",
    pathwaySummary:
      "Begins behind the right sternoclavicular joint where the right internal jugular and right subclavian veins converge, drops steeply about 2.5–3 cm downward along the right side of the upper mediastinum, and joins the longer left brachiocephalic vein to create the superior vena cava.",
    connectedTo: [
      "vein-svc",
      "vein-jugular-int-right",
      "vein-subclavian-right",
    ],
    clinicalRelevance:
      "Its short, straight vertical alignment with the right internal jugular vein and superior vena cava makes the right-sided pathway the preferred route for central venous catheters, implanted chest ports, and pacemaker leads — minimizing sharp turns that cause vessel irritation or thrombosis.",
    funFact:
      "Even though there is a right and left brachiocephalic *vein*, there is normally only one brachiocephalic *artery* (on the right) — the venous system stays symmetrical at the neck while swinging sharply right in the chest.",
    researchSectionId: "venous-return-and-valves",
    sources: [
      {
        title: "Neuroanatomy, Ciliary Ganglion",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK553182/",
      },
      {
        title: "Circulatory Pathways — Brachiocephalic Veins",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-5-circulatory-pathways",
      },
    ],
  },
  {
    id: "vein-subclavian-left",
    name: "Left Subclavian & Axillary Vein",
    latinName: "Vena subclavia et axillaris sinistra",
    system: "venous",
    subsystem: "Deep Upper Limb Veins",
    region: "upper_limb",
    color: "#3b82f6",
    radiusMm: 5.5,
    points: [
      [0.050, 1.385, 0.020],
      [0.090, 1.398, 0.032],
      [0.130, 1.408, 0.028],
      [0.174, 1.406, 0.020],
      [0.214, 1.398, 0.018],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~8–15 cm/s (respiration & arm-motion assisted)",
    whatItDoes:
      "Collects venous return from the entire left arm, left shoulder, and outer chest wall via the deep brachial and superficial cephalic/basilic veins, then funnels it beneath the collarbone into the left brachiocephalic vein. It contains a bicuspid valve near its outer end to stop blood from refluxing back into the arm during chest straining.",
    pathwaySummary:
      "Continues proximally from the left brachial and basilic veins as the axillary vein running through the armpit; upon crossing the outer edge of the first rib it is renamed the subclavian vein, arching medially beneath the clavicle anterior to the anterior scalene muscle to meet the left internal jugular vein.",
    connectedTo: [
      "vein-brachiocephalic-left",
      "vein-jugular-int-left",
      "vein-jugular-ext-left",
      "vein-brachial-left",
      "vein-cephalic-basilic-left",
    ],
    clinicalRelevance:
      "Because the left subclavian vein arcs smoothly into the left brachiocephalic vein, cardiologists frequently use it to guide pacemaker and defibrillator leads into the heart in right-handed patients. Tight compression between the clavicle and first rib — especially during heavy overhead arm exercise — can trigger effort-induced clotting called Paget–Schroetter syndrome.",
    funFact:
      "A single rib defines a name change here: the moment the axillary vein slips across the outer border of the very first rib, anatomists stop calling it the axillary vein and start calling it the subclavian vein.",
    researchSectionId: "venous-return-and-valves",
    sources: [
      {
        title: "20.5 Circulatory Pathways",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-5-circulatory-pathways",
      },
      {
        title: "Venous Drainage of the Upper Limb",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/upper-limb/vessels/veins/",
      },
    ],
  },
  {
    id: "vein-subclavian-right",
    name: "Right Subclavian & Axillary Vein",
    latinName: "Vena subclavia et axillaris dextra",
    system: "venous",
    subsystem: "Deep Upper Limb Veins",
    region: "upper_limb",
    color: "#3b82f6",
    radiusMm: 5.5,
    points: [
      [-0.042, 1.385, 0.022],
      [-0.085, 1.398, 0.032],
      [-0.128, 1.408, 0.028],
      [-0.172, 1.406, 0.020],
      [-0.214, 1.398, 0.018],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~8–15 cm/s (respiration & arm-motion assisted)",
    whatItDoes:
      "Returns deoxygenated blood from the entire right upper limb, shoulder girdle, and lateral chest wall toward the right brachiocephalic vein. It sits tightly anchored to the underside of the clavicle and first rib by fibrous tissue, preventing it from collapsing completely even during sudden drops in blood volume.",
    pathwaySummary:
      "Starts at the lower border of the teres major muscle where the right brachial and basilic veins unite into the axillary vein, rises medially through the axilla anterior to the axillary artery, crosses the first rib to become the subclavian vein, and joins the right internal jugular vein behind the right sternoclavicular joint.",
    connectedTo: [
      "vein-brachiocephalic-right",
      "vein-jugular-int-right",
      "vein-jugular-ext-right",
      "vein-brachial-right",
      "vein-cephalic-basilic-right",
    ],
    clinicalRelevance:
      "Its rigid, tethered position directly under the collarbone makes the subclavian vein accessible for emergency central lines during severe trauma when other veins collapse, though clinicians must take care because the apex of the right lung sits just millimeters behind it (risk of pneumothorax). Venous thoracic outlet syndrome can pinch this vein between the collarbone and first rib.",
    funFact:
      "Because fibrous bands hold the subclavian vein wide open against the first rib, it resists collapsing in dehydration far better than arm or leg veins.",
    researchSectionId: "venous-return-and-valves",
    sources: [
      {
        title: "20.5 Circulatory Pathways",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-5-circulatory-pathways",
      },
      {
        title: "Venous Drainage of the Upper Limb",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/upper-limb/vessels/veins/",
      },
    ],
  },
  {
    id: "vein-brachial-left",
    name: "Left Deep Brachial Vein",
    latinName: "Venae brachiales sinistrae",
    system: "venous",
    subsystem: "Deep Upper Limb Veins",
    region: "upper_limb",
    color: "#3b82f6",
    radiusMm: 3.0,
    points: [
      [0.214, 1.398, 0.018],
      [0.230, 1.330, 0.016],
      [0.246, 1.258, 0.014],
      [0.262, 1.184, 0.013],
      [0.278, 1.110, 0.014],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~4–10 cm/s (muscle-pump driven)",
    whatItDoes:
      "Runs deep inside the left upper arm alongside the brachial artery, collecting venous blood from the deep forearm veins, biceps, triceps, and humerus. Every time the arm muscles flex, they squeeze these thin-walled paired veins (venae comitantes), while one-way pocket valves stop blood from slipping back toward the elbow — and gentle arterial pulsations right beside them help nudge blood upward too.",
    pathwaySummary:
      "Formed near the left elbow crease where the deep radial and ulnar veins unite, it travels upward along the inner (medial) side of the upper arm flanking the brachial artery and merges with the basilic vein at the lower edge of the shoulder to become the left axillary vein.",
    connectedTo: ["vein-subclavian-left", "vein-cephalic-basilic-left"],
    clinicalRelevance:
      "Although far less common than leg DVT, blood clots can form inside the brachial veins — especially around long-term PICC lines (peripherally inserted central catheters) threaded through the upper arm into the SVC. Ultrasound is used to guide PICC placement safely away from the adjacent brachial artery and median nerve.",
    funFact:
      "Most deep limb veins come in matched pairs hugging their partner artery like twins — a clever heat-exchange design that warms cool blood returning from your hands before it reaches your heart.",
    researchSectionId: "venous-return-and-valves",
    sources: [
      {
        title: "Venous Drainage of the Upper Limb",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/upper-limb/vessels/veins/",
      },
      {
        title: "Circulatory Pathways — Veins of the Upper Limbs",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-5-circulatory-pathways",
      },
    ],
  },
  {
    id: "vein-brachial-right",
    name: "Right Deep Brachial Vein",
    latinName: "Venae brachiales dextrae",
    system: "venous",
    subsystem: "Deep Upper Limb Veins",
    region: "upper_limb",
    color: "#3b82f6",
    radiusMm: 3.0,
    points: [
      [-0.214, 1.398, 0.018],
      [-0.230, 1.330, 0.016],
      [-0.246, 1.258, 0.014],
      [-0.262, 1.184, 0.013],
      [-0.278, 1.110, 0.014],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~4–10 cm/s (muscle-pump driven)",
    whatItDoes:
      "Forms the main deep venous channel of the right upper arm, paired tightly beside the right brachial artery. Its one-way bicuspid valves prevent backflow while skeletal muscle contractions during everyday arm movement — plus the subtle rhythmic expansion of the neighboring artery — pump venous blood back toward the right shoulder and heart.",
    pathwaySummary:
      "Begins at the cubital fossa near the right elbow from the confluence of the deep radial and ulnar veins, ascends medially inside the anterior compartment of the arm parallel to the brachial artery, and joins the basilic vein near the teres major border to form the right axillary vein.",
    connectedTo: ["vein-subclavian-right", "vein-cephalic-basilic-right"],
    clinicalRelevance:
      "Deep brachial veins serve as a prime ultrasound landmark for locating the right brachial artery and median nerve during nerve blocks or arterial blood gas checks. Doctors frequently thread PICC lines into the right brachial or basilic vein to deliver weeks of antibiotics or chemotherapy.",
    funFact:
      "When your hands get icy cold outdoors, your body constricts surface veins and shunts returning blood deep into these brachial veins — keeping warm core blood insulated right next to your arterial heat source.",
    researchSectionId: "venous-return-and-valves",
    sources: [
      {
        title: "Venous Drainage of the Upper Limb",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/upper-limb/vessels/veins/",
      },
      {
        title: "Circulatory Pathways — Veins of the Upper Limbs",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-5-circulatory-pathways",
      },
    ],
  },
  {
    id: "vein-cephalic-basilic-left",
    name: "Left Cephalic, Basilic & Median Cubital Veins",
    latinName: "Vena cephalica, basilica et mediana cubiti sinistra",
    system: "venous",
    subsystem: "Superficial Upper Limb Veins",
    region: "upper_limb",
    color: "#38bdf8",
    radiusMm: 2.3,
    points: [
      [0.195, 1.412, 0.034],
      [0.236, 1.358, 0.032],
      [0.262, 1.260, 0.030],
      [0.288, 1.132, 0.028],
      [0.276, 1.098, 0.036],
      [0.312, 0.982, 0.042],
      [0.340, 0.862, 0.040],
      [0.356, 0.782, 0.042],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~3–8 cm/s (superficial, thermoregulatory)",
    whatItDoes:
      "Forms the visible blue-green superficial venous network just beneath the skin of the left hand, forearm, and upper arm. These veins carry extra blood close to the surface when you are hot so body heat can radiate outward, and contain one-way valves that keep blood flowing steadily upward toward the shoulder even when your arm hangs down at your side.",
    pathwaySummary:
      "Rises from the dorsal venous network of the left hand along the lateral forearm and outer biceps as the cephalic vein, links diagonally across the inner elbow crease to the medial basilic vein via the median cubital vein, and continues upward through the deltopectoral groove to dive into the left axillary/subclavian vein.",
    connectedTo: ["vein-subclavian-left", "vein-brachial-left"],
    clinicalRelevance:
      "The median cubital vein in the elbow crease is the world's #1 site for routine blood draws (venipuncture) and IV placement: it is large, easy to feel, anchored by tissue so it does not roll, and separated from the deeper brachial artery and median nerve by a tough fibrous sheet (bicipital aponeurosis). The forearm cephalic vein is also favored for creating kidney dialysis fistulas.",
    funFact:
      "You can actually *see* a venous valve work on your own forearm: press down with a fingertip near your wrist to block flow, stroke blood gently upward with another finger, and watch the emptied vein stay flat until a nearby valve stops it from refilling backward.",
    researchSectionId: "venous-return-and-valves",
    sources: [
      {
        title: "8.2 Bones of the Upper Limb",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-2-bones-of-the-upper-limb",
      },
      {
        title: "Venous Drainage of the Upper Limb",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/upper-limb/vessels/veins/",
      },
      {
        title: "Venipuncture",
        publisher: "MedlinePlus",
        url: "https://medlineplus.gov/ency/article/003423.htm",
      },
    ],
  },
  {
    id: "vein-cephalic-basilic-right",
    name: "Right Cephalic, Basilic & Median Cubital Veins",
    latinName: "Vena cephalica, basilica et mediana cubiti dextra",
    system: "venous",
    subsystem: "Superficial Upper Limb Veins",
    region: "upper_limb",
    color: "#38bdf8",
    radiusMm: 2.3,
    points: [
      [-0.195, 1.412, 0.034],
      [-0.236, 1.358, 0.032],
      [-0.262, 1.260, 0.030],
      [-0.288, 1.132, 0.028],
      [-0.276, 1.098, 0.036],
      [-0.312, 0.982, 0.042],
      [-0.340, 0.862, 0.040],
      [-0.356, 0.782, 0.042],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~3–8 cm/s (superficial, thermoregulatory)",
    whatItDoes:
      "Provides the superficial drainage and cooling network along the right hand, forearm, and upper arm. It works in tandem with the deep brachial veins via perforating vessels: during exercise, valves direct blood inward to deep veins for rapid pumping, while in warm weather the superficial veins dilate to dump excess body heat through the skin.",
    pathwaySummary:
      "Originates on the back of the right hand, climbs up the thumb-side forearm as the cephalic vein, connects across the front of the elbow via the median cubital vein to the medial basilic vein (which joins the brachial vein), and continues up the outer upper arm through the deltopectoral groove to empty into the right axillary/subclavian vein.",
    connectedTo: ["vein-subclavian-right", "vein-brachial-right"],
    clinicalRelevance:
      "Right-arm median cubital and forearm veins are everyday sites for blood tests, saline IV drips, and blood donation. Repeated needle sticks or irritating infusions here can cause superficial thrombophlebitis — a tender, red, rope-like cord that is uncomfortable but rarely dangerous compared to deep vein clots.",
    funFact:
      "The name 'cephalic' comes from the Greek word for 'head' — ancient physicians noticed it runs high toward the shoulder and mistakenly thought it drained directly from the brain.",
    researchSectionId: "venous-return-and-valves",
    sources: [
      {
        title: "8.2 Bones of the Upper Limb",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-2-bones-of-the-upper-limb",
      },
      {
        title: "Venous Drainage of the Upper Limb",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/upper-limb/vessels/veins/",
      },
      {
        title: "Venipuncture",
        publisher: "MedlinePlus",
        url: "https://medlineplus.gov/ency/article/003423.htm",
      },
    ],
  },
  {
    id: "vein-hepatic-portal",
    name: "Hepatic Portal Vein",
    latinName: "Vena portae hepatis",
    system: "venous",
    subsystem: "Hepatic Portal & Visceral Veins",
    region: "abdomen_pelvis",
    color: "#2563eb",
    radiusMm: 6.5,
    points: [
      [-0.056, 1.116, 0.016],
      [-0.038, 1.098, 0.010],
      [-0.020, 1.080, 0.006],
      [-0.004, 1.062, 0.004],
      [0.012, 1.044, 0.004],
      [0.036, 1.060, -0.004],
      [0.062, 1.082, -0.012],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~15–30 cm/s (rises sharply after meals)",
    whatItDoes:
      "Runs a unique detour between two capillary beds instead of going straight to the heart: it gathers nutrient-rich — yet oxygen-poor — blood from the stomach, intestines, pancreas, and spleen and delivers it straight to the liver for first-pass metabolism. There, liver cells absorb sugars and amino acids, store glycogen, filter gut bacteria, and detoxify alcohol and oral medications before the cleaned blood ever reaches the rest of the body.",
    pathwaySummary:
      "Forms behind the neck of the pancreas where the superior mesenteric vein (draining the intestines) and splenic vein (draining the spleen, stomach, and pancreas) unite, then climbs obliquely up and right inside the hepatoduodenal ligament to enter the liver's porta hepatis and branch into microscopic liver sinusoids.",
    connectedTo: ["organ-liver", "organ-stomach", "vein-hepatic"],
    clinicalRelevance:
      "When liver scarring (cirrhosis) stiffens the liver's internal channels, blood backs up in this valveless vein — causing portal hypertension. High portal pressure drives dangerous swollen varices in the esophagus and stomach that can bleed severely, triggers abdominal fluid buildup (ascites), enlarges the spleen, and causes visible veins radiating around the belly button.",
    funFact:
      "Although the hepatic portal vein carries partially deoxygenated blood, it supplies roughly 75% of the liver's total blood flow and about half of its oxygen — the other half arrives via the much smaller hepatic artery.",
    researchSectionId: "hepatic-portal-system",
    sources: [
      {
        title: "Anatomy, Abdomen and Pelvis: Portal System",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK554589/",
      },
      {
        title: "Circulatory Pathways — Hepatic Portal System",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-5-circulatory-pathways",
      },
      {
        title: "Portal Hypertension",
        publisher: "MedlinePlus",
        url: "https://medlineplus.gov/ency/article/000253.htm",
      },
    ],
  },
  {
    id: "vein-hepatic",
    name: "Hepatic Veins",
    latinName: "Venae hepaticae",
    system: "venous",
    subsystem: "Hepatic Portal & Visceral Veins",
    region: "abdomen_pelvis",
    color: "#3b82f6",
    radiusMm: 6.0,
    points: [
      [-0.022, 1.158, -0.008],
      [-0.040, 1.152, 0.004],
      [-0.062, 1.148, 0.018],
      [-0.088, 1.140, 0.026],
      [-0.106, 1.124, 0.022],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~12–25 cm/s (triphasic with right heart beat)",
    whatItDoes:
      "Serves as the final exit drain for the liver: after portal blood and hepatic-artery blood mix, deliver oxygen, and get filtered through millions of liver sinusoids, the three major hepatic veins (right, middle, and left) collect that freshly detoxified, glucose-balanced blood and empty it straight into the upper inferior vena cava.",
    pathwaySummary:
      "Collects blood from central veins across all functional liver lobes, coalescing inside the liver substance into the right, middle, and left hepatic veins (no extrahepatic trunk outside the liver) which drain directly into the anterior wall of the IVC just below the diaphragm.",
    connectedTo: ["organ-liver", "vein-ivc", "vein-hepatic-portal"],
    clinicalRelevance:
      "Clotting or blockage of the hepatic veins produces Budd–Chiari syndrome — a rare but serious condition causing sudden liver swelling, severe abdominal pain, and ascites because blood can enter the liver through the portal vein and artery but cannot leave. In right-sided heart failure, blood backs up directly into the hepatic veins, creating a congested 'nutmeg liver' on scans.",
    funFact:
      "Unlike nearly every other major vessel, the hepatic veins have virtually no outer connective-tissue sheath around them — and they actually anchor the heavy liver tightly against the IVC like structural guy-wires.",
    researchSectionId: "hepatic-portal-system",
    sources: [
      {
        title: "Anatomy, Abdomen and Pelvis, Liver",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK535438/",
      },
      {
        title: "Venous Drainage of the Abdomen — Hepatic Veins",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/abdomen/vasculature/venous-drainage/",
      },
    ],
  },
  {
    id: "vein-renal-left",
    name: "Left Renal Vein",
    latinName: "Vena renalis sinistra",
    system: "venous",
    subsystem: "Hepatic Portal & Visceral Veins",
    region: "abdomen_pelvis",
    color: "#3b82f6",
    radiusMm: 5.5,
    points: [
      [-0.020, 1.080, -0.016],
      [0.000, 1.082, -0.004],
      [0.026, 1.084, -0.006],
      [0.056, 1.085, -0.014],
      [0.082, 1.084, -0.022],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~18–30 cm/s (high steady renal outflow)",
    whatItDoes:
      "Returns newly filtered, remarkably clean blood from the left kidney — which processes roughly 10% of cardiac output every minute — across the midline into the inferior vena cava. Unlike the right side, the left renal vein also collects blood from the left adrenal gland and left gonadal (testicular or ovarian) vein along its path.",
    pathwaySummary:
      "Emerges from the left kidney hilum anterior to the left renal artery, runs roughly 7.5 cm rightward across the front of the abdominal aorta — squeezing directly underneath the origin of the superior mesenteric artery — and empties into the left side of the IVC slightly higher than the right renal vein.",
    connectedTo: ["organ-kidney-left", "vein-ivc"],
    clinicalRelevance:
      "Because it passes through the narrow 'V' angle between the abdominal aorta behind it and the superior mesenteric artery in front of it, the left renal vein can get pinched — a condition called nutcracker syndrome that causes flank pain and blood in the urine. Because the left gonadal vein drains into it at a sharp 90-degree angle, varicoceles (dilated scrotal veins) occur overwhelmingly on the left side.",
    funFact:
      "Thanks to its extra 5 cm of length, surgeons strongly prefer harvesting the left kidney over the right for living-donor kidney transplants — the longer vein is far easier to stitch into the recipient's pelvis.",
    researchSectionId: "venous-return-and-valves",
    sources: [
      {
        title: "25.2 Gross Anatomy of Urine Transport",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/25-2-gross-anatomy-of-urine-transport",
      },
      {
        title: "Venous Drainage of the Abdomen — Renal Veins",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/abdomen/vasculature/venous-drainage/",
      },
    ],
  },
  {
    id: "vein-renal-right",
    name: "Right Renal Vein",
    latinName: "Vena renalis dextra",
    system: "venous",
    subsystem: "Hepatic Portal & Visceral Veins",
    region: "abdomen_pelvis",
    color: "#3b82f6",
    radiusMm: 5.5,
    points: [
      [-0.020, 1.072, -0.018],
      [-0.036, 1.073, -0.018],
      [-0.052, 1.074, -0.019],
      [-0.068, 1.074, -0.021],
      [-0.084, 1.072, -0.024],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~18–30 cm/s (high steady renal outflow)",
    whatItDoes:
      "Drains freshly filtered, waste-cleared venous blood from the right kidney straight into the nearby inferior vena cava. Because the IVC already lies on the right side of the spine, this vein is dramatically shorter than the left renal vein and typically accepts no adrenal or gonadal branches.",
    pathwaySummary:
      "Exits the right kidney hilum (situated slightly lower than the left kidney to make room under the liver), courses horizontally just 2.5–3 cm inward in front of the right renal artery, and joins the right lateral wall of the IVC around vertebra L1–L2.",
    connectedTo: ["organ-kidney-right", "vein-ivc"],
    clinicalRelevance:
      "Certain kidney cancers (renal cell carcinoma) have a distinctive tendency to grow a tumor tongue straight down the renal vein into the IVC. Ultrasound and CT angiography carefully check the short right renal vein before kidney surgery so surgeons know how far any clot or tumor thrombus extends.",
    funFact:
      "Renal venous blood actually carries *more* oxygen than most other veins in your body because your kidneys filter massive amounts of plasma while using relatively little oxygen compared to muscle or brain tissue.",
    researchSectionId: "venous-return-and-valves",
    sources: [
      {
        title: "25.2 Gross Anatomy of Urine Transport",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/25-2-gross-anatomy-of-urine-transport",
      },
      {
        title: "Venous Drainage of the Abdomen — Renal Veins",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/abdomen/vasculature/venous-drainage/",
      },
    ],
  },
  {
    id: "vein-iliac-left",
    name: "Left Common & External Iliac Vein",
    latinName: "Vena iliaca communis et externa sinistra",
    system: "venous",
    subsystem: "Pelvic & Deep Lower Limb Veins",
    region: "abdomen_pelvis",
    color: "#2563eb",
    radiusMm: 7.5,
    points: [
      [-0.018, 0.990, -0.018],
      [0.008, 0.968, -0.016],
      [0.036, 0.942, -0.006],
      [0.064, 0.908, 0.010],
      [0.090, 0.870, 0.024],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~8–15 cm/s (phasic with respiration)",
    whatItDoes:
      "Carries all venous return from the entire left leg plus the left pelvic organs (via the joining internal iliac vein) up to the inferior vena cava. Its broad trunk generally lacks valves, meaning steady upward pressure from the calf and thigh muscle pumps — plus inhaling — keeps pelvic and leg blood moving back toward the heart.",
    pathwaySummary:
      "Begins behind the left inguinal ligament where the left femoral vein becomes the external iliac vein, climbs along the left pelvic brim, accepts the internal iliac vein near the sacroiliac joint to form the longer left common iliac vein, and crosses obliquely rightward behind the right common iliac artery to meet the right common iliac vein at L5.",
    connectedTo: ["vein-ivc", "vein-femoral-left"],
    clinicalRelevance:
      "Deep vein thrombosis (DVT) strikes the left leg far more often than the right because of May–Thurner syndrome: the right common iliac artery crosses directly over the left common iliac vein, pinning it against the lumbar spine and causing subtle chronic narrowing and turbulence that promotes blood clots.",
    funFact:
      "On average, left-sided leg DVTs outnumber right-sided ones by roughly 2 to 1 — purely because of how one big artery crosses over this single pelvic vein on the way down to the right leg.",
    researchSectionId: "venous-return-and-valves",
    sources: [
      {
        title: "Neuroanatomy, Pterygopalatine Ganglion",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK545308/",
      },
      {
        title: "Deep Vein Thrombosis (DVT)",
        publisher: "MedlinePlus",
        url: "https://medlineplus.gov/deepveinthrombosis.html",
      },
    ],
  },
  {
    id: "vein-iliac-right",
    name: "Right Common & External Iliac Vein",
    latinName: "Vena iliaca communis et externa dextra",
    system: "venous",
    subsystem: "Pelvic & Deep Lower Limb Veins",
    region: "abdomen_pelvis",
    color: "#2563eb",
    radiusMm: 7.5,
    points: [
      [-0.018, 0.990, -0.018],
      [-0.036, 0.962, -0.012],
      [-0.056, 0.932, -0.002],
      [-0.074, 0.902, 0.012],
      [-0.090, 0.870, 0.024],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~8–15 cm/s (phasic with respiration)",
    whatItDoes:
      "Collects deoxygenated venous blood from the right leg, groin, and right half of the pelvis (via the internal iliac vein) and delivers it straight up into the inferior vena cava. Compared to the left, it follows a shorter, steeper path that avoids crossing under the opposing iliac artery.",
    pathwaySummary:
      "Starts at the right inguinal ligament as the upward continuation of the right femoral vein, ascends along the inner pelvic wall as the external iliac vein, merges with the right internal iliac vein to become the shorter, nearly vertical right common iliac vein, and joins the left common iliac vein at vertebra L5 to form the IVC.",
    connectedTo: ["vein-ivc", "vein-femoral-right"],
    clinicalRelevance:
      "The right external iliac vein is frequently used as the venous target during kidney transplantation (the donor kidney's vein is sewn cleanly onto its side), because it lies close to the front wall of the pelvis and offers high, unobstructed return straight into the IVC.",
    funFact:
      "Because the iliac veins sit inside the true pelvis, prolonged sitting on long flights bends the hip crease sharply — slowing iliac outflow and raising DVT risk unless you periodically flex your ankles and walk.",
    researchSectionId: "venous-return-and-valves",
    sources: [
      {
        title: "Neuroanatomy, Pterygopalatine Ganglion",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK545308/",
      },
      {
        title: "Venous Drainage of the Lower Limb",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/lower-limb/vessels/venous-drainage/",
      },
    ],
  },
  {
    id: "vein-femoral-left",
    name: "Left Femoral & Popliteal Vein",
    latinName: "Vena femoralis et poplitea sinistra",
    system: "venous",
    subsystem: "Pelvic & Deep Lower Limb Veins",
    region: "lower_limb",
    color: "#3b82f6",
    radiusMm: 5.2,
    points: [
      [0.090, 0.870, 0.024],
      [0.096, 0.805, 0.026],
      [0.098, 0.710, 0.020],
      [0.094, 0.618, 0.004],
      [0.090, 0.548, -0.018],
      [0.088, 0.485, -0.028],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~6–14 cm/s (surges sharply with walking)",
    whatItDoes:
      "Carries nearly all deep venous blood up the left thigh against gravity using a series of sturdy bicuspid one-way valves spaced every few centimeters. Each step contracts the thigh and calf muscles, squeezing these deep veins like a toothpaste tube while lower valves snap shut to stop blood from slumping back down into the foot.",
    pathwaySummary:
      "Begins behind the left knee as the popliteal vein (collecting blood from the tibial veins), passes forward and upward through the adductor hiatus into the inner thigh as the femoral vein accompanying the femoral artery, receives the deep femoral vein and great saphenous vein in the femoral triangle, and crosses beneath the inguinal ligament to become the left external iliac vein.",
    connectedTo: [
      "vein-iliac-left",
      "vein-tibial-left",
      "vein-saphenous-left",
    ],
    clinicalRelevance:
      "Proximal DVT inside the popliteal or femoral vein is the most dangerous form of leg clot because large fragments can break loose, race up the IVC and right heart, and lodge in the lungs as a fatal pulmonary embolism (PE). Doctors also place emergency femoral central lines just medial to the palpable femoral artery pulse in the groin crease.",
    funFact:
      "When you stand perfectly still, hydrostatic pressure inside your lower leg veins climbs to nearly 90 mmHg — yet just two or three brisk steps cut that pressure in half as your muscle pumps empty the femoral vein.",
    researchSectionId: "venous-return-and-valves",
    sources: [
      {
        title: "8.4 Bones of the Lower Limb",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-4-bones-of-the-lower-limb",
      },
      {
        title: "Venous Drainage of the Lower Limb",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/lower-limb/vessels/venous-drainage/",
      },
      {
        title: "Deep Vein Thrombosis (DVT)",
        publisher: "American Heart Association",
        url: "https://www.heart.org/en/health-topics/venous-thromboembolism/what-is-venous-thromboembolism-vte",
      },
    ],
  },
  {
    id: "vein-femoral-right",
    name: "Right Femoral & Popliteal Vein",
    latinName: "Vena femoralis et poplitea dextra",
    system: "venous",
    subsystem: "Pelvic & Deep Lower Limb Veins",
    region: "lower_limb",
    color: "#3b82f6",
    radiusMm: 5.2,
    points: [
      [-0.090, 0.870, 0.024],
      [-0.096, 0.805, 0.026],
      [-0.098, 0.710, 0.020],
      [-0.094, 0.618, 0.004],
      [-0.090, 0.548, -0.018],
      [-0.088, 0.485, -0.028],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~6–14 cm/s (surges sharply with walking)",
    whatItDoes:
      "Forms the main high-flow deep conduit ascending through the right knee and thigh. Multiple pocket-shaped one-way valves divide the tall column of leg blood into short segments so your heart never has to lift the entire vertical weight of blood all at once; walking squeezes the veins empty and resets every segment upward.",
    pathwaySummary:
      "Forms behind the right knee where the deep tibial veins join into the popliteal vein, ascends through the adductor hiatus inside the medial thigh right beside the femoral artery, picks up the great saphenous vein at the saphenofemoral junction, and passes beneath the right inguinal ligament to become the right external iliac vein.",
    connectedTo: [
      "vein-iliac-right",
      "vein-tibial-right",
      "vein-saphenous-right",
    ],
    clinicalRelevance:
      "Doctors use Doppler ultrasound over the right femoral and popliteal veins to diagnose DVT — a healthy vein collapses flat when gently pressed with the ultrasound probe, whereas a vein filled with a clot stays stubbornly round and firm. Compression stockings help support valve closure in people with chronic venous insufficiency.",
    funFact:
      "To remember the groin anatomy from outside to inside, medical students recite 'NAVEL': Nerve, Artery, Vein (femoral), Empty space, Lymphatics — with the femoral vein sitting right next to the artery pulse.",
    researchSectionId: "venous-return-and-valves",
    sources: [
      {
        title: "8.4 Bones of the Lower Limb",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-4-bones-of-the-lower-limb",
      },
      {
        title: "Venous Drainage of the Lower Limb",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/lower-limb/vessels/venous-drainage/",
      },
      {
        title: "Deep Vein Thrombosis (DVT)",
        publisher: "American Heart Association",
        url: "https://www.heart.org/en/health-topics/venous-thromboembolism/what-is-venous-thromboembolism-vte",
      },
    ],
  },
  {
    id: "vein-saphenous-left",
    name: "Left Great Saphenous Vein",
    latinName: "Vena saphena magna sinistra",
    system: "venous",
    subsystem: "Superficial Lower Limb Veins",
    region: "lower_limb",
    color: "#38bdf8",
    radiusMm: 2.4,
    points: [
      [0.088, 0.840, 0.032],
      [0.082, 0.790, 0.038],
      [0.078, 0.680, 0.034],
      [0.074, 0.575, 0.026],
      [0.072, 0.485, 0.022],
      [0.072, 0.365, 0.020],
      [0.074, 0.220, 0.018],
      [0.075, 0.085, 0.022],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~3–8 cm/s (10–20 internal one-way valves)",
    whatItDoes:
      "Runs all the way from the inner left ankle up to the groin as the longest vein in the human body. Containing roughly 10 to 20 one-way pocket valves, it drains superficial blood from the skin of the foot and medial leg while constantly feeding extra blood inward into the deep femoral and tibial veins through tiny perforating veins so muscles can pump it efficiently back to the heart.",
    pathwaySummary:
      "Originates on the medial arch of the left foot, passes right in front of the inner ankle bone (medial malleolus), climbs smoothly along the inner calf, passes slightly behind the medial edge of the knee, ascends up the inner thigh beneath the skin, and dives deep through the saphenous opening in the groin to empty into the left femoral vein.",
    connectedTo: ["vein-femoral-left", "vein-tibial-left"],
    clinicalRelevance:
      "When the tiny one-way valves inside the great saphenous vein weaken or stretch out over years of standing, gravity drags blood backward and pools it under the skin — creating bulging, twisted varicose veins, ankle swelling, and aching legs. Remarkably, surgeons often harvest healthy segments of this spare vein (since deep veins easily handle the drainage) to build coronary artery bypass grafts around blocked heart arteries.",
    funFact:
      "The word 'saphenous' likely comes from the Greek for 'clearly visible' (or Arabic 'safin', hidden/deep) — and its rock-steady landmark directly in front of the inner ankle bone makes it a famous backup site for emergency IV access.",
    researchSectionId: "venous-return-and-valves",
    sources: [
      {
        title: "23.5 The Small and Large Intestines",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-5-the-small-and-large-intestines",
      },
      {
        title: "Varicose Veins",
        publisher: "MedlinePlus",
        url: "https://medlineplus.gov/varicoseveins.html",
      },
      {
        title: "Venous Drainage of the Lower Limb",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/lower-limb/vessels/venous-drainage/",
      },
    ],
  },
  {
    id: "vein-saphenous-right",
    name: "Right Great Saphenous Vein",
    latinName: "Vena saphena magna dextra",
    system: "venous",
    subsystem: "Superficial Lower Limb Veins",
    region: "lower_limb",
    color: "#38bdf8",
    radiusMm: 2.4,
    points: [
      [-0.088, 0.840, 0.032],
      [-0.082, 0.790, 0.038],
      [-0.078, 0.680, 0.034],
      [-0.074, 0.575, 0.026],
      [-0.072, 0.485, 0.022],
      [-0.072, 0.365, 0.020],
      [-0.074, 0.220, 0.018],
      [-0.075, 0.085, 0.022],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~3–8 cm/s (10–20 internal one-way valves)",
    whatItDoes:
      "Forms the longest vein on the right side of the body, returning superficial venous blood from the right foot, medial calf, and medial thigh back to the deep femoral vein at the groin. Equipped with 10 to 20 delicate bicuspid valves and linked via one-way perforating veins to the deep muscles, it works smoothly against the pull of gravity whenever you move.",
    pathwaySummary:
      "Begins along the inner margin of the dorsal venous arch of the right foot, passes just anterior to the right medial malleolus, ascends straight up the inner calf, runs along the posteromedial aspect of the knee, travels up the medial thigh, and joins the right femoral vein at the saphenofemoral junction.",
    connectedTo: ["vein-femoral-right", "vein-tibial-right"],
    clinicalRelevance:
      "Chronic valve failure at the saphenofemoral junction causes varicose veins that can be treated today with minimally invasive laser or radiofrequency ablation (sealing the leaky vein shut from inside). During heart bypass surgery, the great saphenous vein is still commonly inverted so its one-way valves point forward and act as a clean arterial detour around blocked coronary arteries.",
    funFact:
      "When a surgeon installs a harvested leg vein into your heart during bypass surgery, they literally flip it upside down first — otherwise its one-way valves would slam shut against the arterial blood trying to flow outward.",
    researchSectionId: "venous-return-and-valves",
    sources: [
      {
        title: "23.5 The Small and Large Intestines",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-5-the-small-and-large-intestines",
      },
      {
        title: "Varicose Veins",
        publisher: "MedlinePlus",
        url: "https://medlineplus.gov/varicoseveins.html",
      },
      {
        title: "Venous Drainage of the Lower Limb",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/lower-limb/vessels/venous-drainage/",
      },
    ],
  },
  {
    id: "vein-tibial-left",
    name: "Left Anterior & Posterior Tibial Veins",
    latinName: "Venae tibiales anteriores et posteriores sinistrae",
    system: "venous",
    subsystem: "Pelvic & Deep Lower Limb Veins",
    region: "lower_limb",
    color: "#3b82f6",
    radiusMm: 3.1,
    points: [
      [0.088, 0.485, -0.028],
      [0.090, 0.405, -0.018],
      [0.092, 0.310, -0.006],
      [0.092, 0.210, 0.006],
      [0.090, 0.115, 0.016],
      [0.092, 0.042, 0.052],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~4–12 cm/s (calf muscle 'second heart')",
    whatItDoes:
      "Forms the deep pumping core inside the left calf, paired alongside the anterior and posterior tibial arteries. Surrounded tightly by powerful gastrocnemius and soleus calf muscles encased in tough fascia, every ankle flex flattens these valved veins and blasts blood upward — earning the calf muscles their famous nickname, the body's 'second heart.'",
    pathwaySummary:
      "Drains the deep plantar and dorsal arches of the left foot, ascends upward through both the front (anterior tibial) and back (posterior tibial) compartments of the lower leg, receives perforating branches from the great saphenous vein, and merges behind the upper tibia to form the left popliteal vein behind the knee.",
    connectedTo: ["vein-femoral-left", "vein-saphenous-left"],
    clinicalRelevance:
      "Most lower-limb DVTs actually start silently inside these deep calf veins during bed rest, surgery recovery, or long immobilized flights. Calf pain, warmth, and asymmetric swelling prompt doctors to check them with ultrasound before clots can grow upward into the popliteal and femoral veins.",
    funFact:
      "Every single heel lift while walking can eject more than half of the blood pooled in your calf veins in less than a second — dramatically taking workload off your heart.",
    researchSectionId: "venous-return-and-valves",
    sources: [
      {
        title: "Venous Drainage of the Lower Limb",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/lower-limb/vessels/venous-drainage/",
      },
      {
        title: "Circulatory Pathways — Veins of the Lower Limbs",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-5-circulatory-pathways",
      },
    ],
  },
  {
    id: "vein-tibial-right",
    name: "Right Anterior & Posterior Tibial Veins",
    latinName: "Venae tibiales anteriores et posteriores dextrae",
    system: "venous",
    subsystem: "Pelvic & Deep Lower Limb Veins",
    region: "lower_limb",
    color: "#3b82f6",
    radiusMm: 3.1,
    points: [
      [-0.088, 0.485, -0.028],
      [-0.090, 0.405, -0.018],
      [-0.092, 0.310, -0.006],
      [-0.092, 0.210, 0.006],
      [-0.090, 0.115, 0.016],
      [-0.092, 0.042, 0.052],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~4–12 cm/s (calf muscle 'second heart')",
    whatItDoes:
      "Houses the paired deep venous trunks inside the right lower leg that gather blood from the sole, heel, instep, and deep calf muscles. Loaded with tight one-way bicuspid valves and wrapped inside the unyielding fascia of the calf, they harness the powerful squeezing force of the soleus and gastrocnemius muscles to defeat gravity and launch venous blood upward to the knee.",
    pathwaySummary:
      "Starts from the deep arches of the right foot, ascends along both the anterior and posterior tibial arteries up the lower leg, picks up inward-draining perforating veins from the superficial great saphenous vein, and converges just below the knee to form the right popliteal vein.",
    connectedTo: ["vein-femoral-right", "vein-saphenous-right"],
    clinicalRelevance:
      "Standing motionless for long periods (such as in retail, surgery, or guard duty) starves the calf veins of muscle-pump squeezing, allowing pooling that causes swollen ankles and raises varicose-vein risk. Simple seated heel raises and ankle circles reactivate these deep veins immediately.",
    funFact:
      "Soldiers standing rigidly at attention without subtly shifting their calves can actually faint within minutes because up to half a liter of blood pools inside their tibial and thigh veins instead of returning to the brain.",
    researchSectionId: "venous-return-and-valves",
    sources: [
      {
        title: "Venous Drainage of the Lower Limb",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/lower-limb/vessels/venous-drainage/",
      },
      {
        title: "Circulatory Pathways — Veins of the Lower Limbs",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-5-circulatory-pathways",
      },
    ],
  },
  {
    id: "pulm-vein-left",
    name: "Left Superior & Inferior Pulmonary Veins",
    latinName: "Venae pulmonales sinistrae (superior et inferior)",
    system: "pulmonary",
    subsystem: "Pulmonary Vascular Circuit",
    region: "thorax",
    color: "#d946ef",
    radiusMm: 6.2,
    points: [
      [0.042, 1.260, 0.018],
      [0.062, 1.260, 0.014],
      [0.088, 1.262, 0.012],
      [0.114, 1.268, 0.012],
      [0.138, 1.275, 0.014],
      [0.156, 1.280, 0.016],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~20–35 cm/s (oxygen-rich blood, low pressure)",
    whatItDoes:
      "Carries freshly oxygenated, carbon-dioxide-poor blood *from* the left lung directly *to* the left atrium — proving that 'vein' simply means a vessel carrying blood toward the heart, regardless of oxygen content! Drawn in vivid rose-violet to distinguish it from oxygen-poor blue systemic veins, these valveless short vessels keep the left heart continuously primed to pump bright red blood out through the aorta to the entire body.",
    pathwaySummary:
      "Collects oxygenated blood from the alveolar capillary beds of the left superior and inferior lung lobes, exits the left lung hilum anteriorly and slightly below the left pulmonary artery, and enters the posterolateral left side of the left atrium.",
    connectedTo: ["organ-heart", "organ-lung-left", "pulm-artery-left"],
    clinicalRelevance:
      "Heart muscle sleeves actually extend a short distance onto the outer roots of the pulmonary veins, and erratic electrical sparks firing inside these sleeves trigger the vast majority of atrial fibrillation (AFib) cases. Cardiologists perform pulmonary vein isolation (catheter ablation) right at these left-atrial junctions to silence rogue AFib signals.",
    funFact:
      "The pulmonary veins are the only veins in your entire adult body filled with bright oxygen-rich blood — roughly 97–99% saturated straight from the lungs' air sacs.",
    researchSectionId: "pulmonary-circuit",
    sources: [
      {
        title: "20.1 Structure and Function of Blood Vessels",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-1-structure-and-function-of-blood-vessels",
      },
      {
        title: "Circulatory Pathways — Pulmonary Circulation",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-5-circulatory-pathways",
      },
      {
        title: "Atrial Fibrillation",
        publisher: "American Heart Association",
        url: "https://www.heart.org/en/health-topics/atrial-fibrillation",
      },
    ],
  },
  {
    id: "pulm-vein-right",
    name: "Right Superior & Inferior Pulmonary Veins",
    latinName: "Venae pulmonales dextrae (superior et inferior)",
    system: "pulmonary",
    subsystem: "Pulmonary Vascular Circuit",
    region: "thorax",
    color: "#e879f9",
    radiusMm: 6.2,
    points: [
      [0.030, 1.260, 0.016],
      [0.005, 1.258, 0.006],
      [-0.028, 1.258, 0.004],
      [-0.062, 1.260, 0.006],
      [-0.095, 1.268, 0.010],
      [-0.125, 1.278, 0.014],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~20–35 cm/s (oxygen-rich blood, low pressure)",
    whatItDoes:
      "Returns bright, freshly oxygenated blood from all three lobes of the right lung (superior and middle lobes feeding the right superior vein; inferior lobe feeding the right inferior vein) across the midline behind the right atrium to empty into the left atrium. Like the left pulmonary veins, they lack valves and operate at very low pressures (~8–12 mmHg) so the lungs stay dry and never flood with fluid.",
    pathwaySummary:
      "Gathers oxygenated blood from right-lung capillary networks, emerges through the right lung hilum anterior to the bronchus and below the right pulmonary artery, courses horizontally behind the superior vena cava and right atrium, and enters the right posterolateral wall of the left atrium.",
    connectedTo: ["organ-heart", "organ-lung-right", "pulm-artery-right"],
    clinicalRelevance:
      "If the left side of the heart weakens (left-sided heart failure) or the mitral valve narrows, pressure backs straight up through these valveless pulmonary veins into the delicate lung air sacs — forcing fluid outward to cause pulmonary edema (shortness of breath and crackles in the lungs). Like the left veins, their openings are key ablation targets for curing atrial fibrillation.",
    funFact:
      "Because there are no valves between your left atrium and your lungs, every spike in left-atrial pressure ripples backward into your right pulmonary veins instantaneously — the exact reason heart failure makes people feel breathless when lying flat.",
    researchSectionId: "pulmonary-circuit",
    sources: [
      {
        title: "20.1 Structure and Function of Blood Vessels",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-1-structure-and-function-of-blood-vessels",
      },
      {
        title: "Circulatory Pathways — Pulmonary Circulation",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-5-circulatory-pathways",
      },
      {
        title: "Atrial Fibrillation",
        publisher: "American Heart Association",
        url: "https://www.heart.org/en/health-topics/atrial-fibrillation",
      },
    ],
  },
  // ─── Detailed Dural Venous Sinuses ───
  {
    id: "vein-sinus-superior-sagittal",
    name: "Superior Sagittal Sinus",
    latinName: "Sinus sagittalis superior",
    system: "venous",
    subsystem: "Dural Sinuses & Cerebral Veins",
    region: "head_neck",
    color: "#38bdf8",
    radiusMm: 4.5,
    layerDepth: 3,
    points: [
      [0.0, 1.610, -0.074],
      [0.0, 1.674, -0.060],
      [0.0, 1.710, -0.010],
      [0.0, 1.690, 0.042],
      [0.0, 1.636, 0.072],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~8–16 cm/s (triangular valveless dural channel)",
    whatItDoes:
      "Runs right down the crown of the skull inside the top edge of the falx cerebri—collecting venous blood from superficial cerebral veins and absorbing ~500 mL/day of spent cerebrospinal fluid (CSF) through protruding arachnoid granulations.",
    pathwaySummary:
      "Originates anteriorly near the ethmoid crista galli, arches backward along the inner skull midline, and terminates posteriorly at the confluence of sinuses (torcular Herophili) usually favoring the right transverse sinus.",
    connectedTo: ["vein-dural-sinuses", "vein-sinus-transverse-right", "vein-sinus-transverse-left", "cns-meninges-dura", "cns-meninges-arachnoid"],
    clinicalRelevance:
      "Most common site for cerebral venous sinus thrombosis (CVST), causing severe headache, papilledema, and bilateral leg-predominant venous strokes ('empty delta sign' on CT venogram).",
    funFact:
      "In cross-section it forms a rigid triangle tucked between bone and dura—so it can't collapse even when negative pressure develops in your head as you stand up!",
    researchSectionId: "cerebral-venous-drainage",
    researchKey: "anatomy-vein-superior-sagittal-sinus",
    histology: "Valveless endothelial-lined channel enclosed by dense fibrous periosteal and meningeal dura mater; lacks tunica media smooth muscle.",
    biologyTopics: ["CSF Reabsorption", "Arachnoid Granulations", "CVST", "Empty Delta Sign"],
    innervation: "Trigeminal (CN V1) dural pain fibers",
    sources: [
      { title: "Neuroanatomy, Dural Venous Sinuses", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK482257/" },
      { title: "20.1 Structure and Function of Blood Vessels", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-1-structure-and-function-of-blood-vessels" },
    ],
  },
  {
    id: "vein-sinus-inferior-sagittal",
    name: "Inferior Sagittal & Straight Sinuses",
    latinName: "Sinus sagittalis inferior et sinus rectus",
    system: "venous",
    subsystem: "Dural Sinuses & Cerebral Veins",
    region: "head_neck",
    color: "#38bdf8",
    radiusMm: 3.4,
    layerDepth: 3,
    points: [
      [0.0, 1.610, -0.074],
      [0.0, 1.618, -0.044],
      [0.0, 1.630, -0.018],
      [0.0, 1.650, -0.008],
      [0.0, 1.658, 0.022],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~6–14 cm/s (deep midline brain venous return)",
    whatItDoes:
      "Drains the *deep interior* of the brain—corpus callosum, thalamus, basal ganglia, and deep white matter (via the great cerebral vein of Galen)—straight backward into the confluence of sinuses.",
    pathwaySummary:
      "The inferior sagittal sinus rides along the bottom free border of the falx cerebri, meets the great cerebral vein of Galen, and forms the straight sinus traveling down the junction of the falx cerebri and tentorium cerebelli.",
    connectedTo: ["vein-dural-sinuses", "vein-sinus-transverse-left", "cns-corpus-callosum", "cns-thalamus-left"],
    clinicalRelevance:
      "Deep thrombosis obstructing the straight sinus and vein of Galen causes bilateral thalamic swelling—producing acute confusion, drowsiness, or coma.",
    funFact:
      "While the *superior* sagittal sinus usually empties into the right transverse sinus, the *straight* sinus classically favors draining into the *left* transverse sinus!",
    researchSectionId: "cerebral-venous-drainage",
    researchKey: "anatomy-vein-straight-sinus",
    histology: "Valveless endothelial-lined dural conduit suspended inside the falx-tentorium junction.",
    biologyTopics: ["Vein of Galen", "Deep Cerebral Drainage", "Bilateral Thalamic Venous Stroke"],
    innervation: "Tentorial branch of CN V1",
    sources: [
      { title: "Neuroanatomy, Dural Venous Sinuses", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK482257/" },
      { title: "20.1 Structure and Function of Blood Vessels", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-1-structure-and-function-of-blood-vessels" },
    ],
  },
  {
    id: "vein-sinus-transverse-left",
    name: "Left Transverse Sinus",
    latinName: "Sinus transversus sinister",
    system: "venous",
    subsystem: "Dural Sinuses & Cerebral Veins",
    region: "head_neck",
    color: "#38bdf8",
    radiusMm: 3.8,
    layerDepth: 3,
    points: [
      [0.048, 1.592, -0.044],
      [0.036, 1.602, -0.064],
      [0.018, 1.608, -0.072],
      [0.0, 1.610, -0.074],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~8–16 cm/s (lateral occipital shelf drainage)",
    whatItDoes:
      "Sweeps blood from the confluence of sinuses (especially the straight sinus from the deep brain) horizontally leftward along the back edge of the tentorium cerebelli toward the left sigmoid sinus and internal jugular vein.",
    pathwaySummary:
      "Runs laterally along the groove in the occipital bone inside the attached margin of the tentorium cerebelli, curving into the left sigmoid sinus behind the petrous temporal bone.",
    connectedTo: ["vein-sinus-superior-sagittal", "vein-sinus-inferior-sagittal", "vein-sinus-sigmoid-left", "cns-cerebellum"],
    clinicalRelevance:
      "Normal developmental narrowing of the left transverse sinus occurs in ~20% of people and must not be mistaken on brain scans for an acute blood clot (CVST).",
    funFact:
      "This horizontal venous groove carves such a clear track across the inside of your skull that forensic anatomists can see which side was dominant even centuries later.",
    researchSectionId: "cerebral-venous-drainage",
    researchKey: "anatomy-vein-transverse-sinus",
    histology: "Valveless endothelial channel walled by tentorial and periosteal dura mater.",
    biologyTopics: ["Sinus Dominance Variants", "CVST Mimic", "Tentorium Cerebelli"],
    innervation: "CN V/X posterior fossa meningeal fibers",
    sources: [
      { title: "Neuroanatomy, Dural Venous Sinuses", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK482257/" },
      { title: "20.1 Structure and Function of Blood Vessels", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-1-structure-and-function-of-blood-vessels" },
    ],
  },
  {
    id: "vein-sinus-transverse-right",
    name: "Right Transverse Sinus",
    latinName: "Sinus transversus dexter",
    system: "venous",
    subsystem: "Dural Sinuses & Cerebral Veins",
    region: "head_neck",
    color: "#38bdf8",
    radiusMm: 4.3,
    layerDepth: 3,
    points: [
      [-0.048, 1.592, -0.044],
      [-0.036, 1.602, -0.064],
      [-0.018, 1.608, -0.072],
      [0.0, 1.610, -0.074],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~10–20 cm/s (typically dominant drainage side)",
    whatItDoes:
      "Usually the wider, dominant horizontal venous highway receiving the majority of superficial brain blood and CSF straight out of the superior sagittal sinus and delivering it to the right sigmoid sinus and right internal jugular vein.",
    pathwaySummary:
      "Courses rightward from the confluence of sinuses along the attached occipital edge of the tentorium cerebelli to meet the right sigmoid sinus at the mastoid temporal ridge.",
    connectedTo: ["vein-sinus-superior-sagittal", "vein-sinus-sigmoid-right", "vein-dural-sinuses"],
    clinicalRelevance:
      "Right-sided temporal-bone fractures or severe middle-ear mastoid infections can spread directly into the transverse/sigmoid junction.",
    funFact:
      "Because this right channel carries extra flow in most adults, the *right* jugular foramen at the skull base is noticeably bigger than the left!",
    researchSectionId: "cerebral-venous-drainage",
    researchKey: "anatomy-vein-transverse-sinus",
    histology: "Rigid valveless dural venous channel.",
    biologyTopics: ["Right Venous Dominance", "Jugular Foramen Asymmetry"],
    innervation: "Tentorial/meningeal CN V1 and X twigs",
    sources: [
      { title: "Neuroanatomy, Dural Venous Sinuses", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK482257/" },
      { title: "20.1 Structure and Function of Blood Vessels", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-1-structure-and-function-of-blood-vessels" },
    ],
  },
  {
    id: "vein-sinus-sigmoid-left",
    name: "Left Sigmoid Sinus",
    latinName: "Sinus sigmoideus sinister",
    system: "venous",
    subsystem: "Dural Sinuses & Cerebral Veins",
    region: "head_neck",
    color: "#38bdf8",
    radiusMm: 3.8,
    layerDepth: 3,
    points: [
      [0.048, 1.535, -0.022],
      [0.052, 1.560, -0.032],
      [0.052, 1.580, -0.040],
      [0.048, 1.592, -0.044],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~10–22 cm/s (S-shaped funnel into left IJV)",
    whatItDoes:
      "Forms an S-curved drop-chute right behind the left inner ear/mastoid air cells, funneling venous blood from the transverse sinus directly through the jugular foramen into the left internal jugular vein.",
    pathwaySummary:
      "Continues seamlessly from the left transverse sinus down the temporal mastoid groove, receives petrosal drainage from the cavernous sinus, and exits through the left jugular foramen.",
    connectedTo: ["vein-sinus-transverse-left", "vein-jugular-int-left", "vein-sinus-cavernous-left"],
    clinicalRelevance:
      "A turbulent eddy in a widened sigmoid sinus can produce *pulsatile tinnitus*—hearing a rhythmic whooshing sound synchronized with your own heartbeat inside one ear!",
    funFact:
      "'Sigmoid' means 'shaped like the Greek letter S'—and this tight bend sits literally millimeters behind your ear bone.",
    researchSectionId: "cerebral-venous-drainage",
    researchKey: "anatomy-vein-sigmoid-sinus",
    histology: "Valveless dural venous channel transitioning into the muscular wall of the IJV bulb.",
    biologyTopics: ["Pulsatile Tinnitus", "Mastoiditis Complication", "Jugular Foramen"],
    innervation: "Meningeal CN V/X fibers",
    sources: [
      { title: "Neuroanatomy, Dural Venous Sinuses", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK482257/" },
      { title: "Anatomy, Head and Neck, Internal Jugular Vein", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK513258/" },
    ],
  },
  {
    id: "vein-sinus-sigmoid-right",
    name: "Right Sigmoid Sinus",
    latinName: "Sinus sigmoideus dexter",
    system: "venous",
    subsystem: "Dural Sinuses & Cerebral Veins",
    region: "head_neck",
    color: "#38bdf8",
    radiusMm: 4.3,
    layerDepth: 3,
    points: [
      [-0.048, 1.535, -0.022],
      [-0.052, 1.560, -0.032],
      [-0.052, 1.580, -0.040],
      [-0.048, 1.592, -0.044],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~12–24 cm/s (dominant S-shaped jugular funnel)",
    whatItDoes:
      "Channels venous return from the right transverse and petrosal sinuses straight down behind the right mastoid bone into the right internal jugular vein.",
    pathwaySummary:
      "S-shaped curve sweeping down the posterior temporal bone directly into the right jugular foramen alongside CN IX, X, and XI.",
    connectedTo: ["vein-sinus-transverse-right", "vein-jugular-int-right", "vein-sinus-cavernous-right"],
    clinicalRelevance:
      "Severe untreated middle-ear infections (mastoiditis) can erode the paper-thin bone plate separating ear air cells from this sinus, triggering septic sigmoid sinus thrombosis.",
    funFact:
      "It shares its bony doorway out of the skull with three major cranial nerves—the glossopharyngeal, vagus, and spinal accessory nerves.",
    researchSectionId: "cerebral-venous-drainage",
    researchKey: "anatomy-vein-sigmoid-sinus",
    histology: "Valveless dural venous channel continuous with the superior bulb of the internal jugular vein.",
    biologyTopics: ["Septic Thrombosis", "Mastoid Landmark", "Jugular Bulb"],
    innervation: "Meningeal CN V/X fibers",
    sources: [
      { title: "Neuroanatomy, Dural Venous Sinuses", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK482257/" },
      { title: "Anatomy, Head and Neck, Internal Jugular Vein", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK513258/" },
    ],
  },
  {
    id: "vein-sinus-cavernous-left",
    name: "Left Cavernous Sinus",
    latinName: "Sinus cavernosus sinister",
    system: "venous",
    subsystem: "Dural Sinuses & Cerebral Veins",
    region: "head_neck",
    color: "#60a5fa",
    radiusMm: 3.2,
    layerDepth: 3,
    points: [
      [0.044, 1.564, -0.022],
      [0.028, 1.592, 0.002],
      [0.018, 1.610, 0.016],
      [0.022, 1.618, 0.036],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "Slow trabeculated venous cavern draining orbit, face & pituitary",
    whatItDoes:
      "A spongy, trabeculated blood-filled vault flanking the left side of the pituitary gland—draining blood from the eye socket, central face, and pituitary, and uniquely hosting the internal carotid artery plus cranial nerves III, IV, V1, V2, and VI!",
    pathwaySummary:
      "Lies lateral to the sella turcica of the sphenoid bone; receives ophthalmic veins from the front of the face and empties backward via superior and inferior petrosal sinuses into the transverse/sigmoid/jugular system.",
    connectedTo: ["cns-pituitary-gland", "vein-sinus-sigmoid-left", "pns-cn3-oculomotor", "pns-cn4-trochlear", "pns-cn6-abducens", "art-carotid-internal-left"],
    clinicalRelevance:
      "Because it connects directly via valveless veins to the skin around the nose and upper lip ('danger triangle of the face'), untreated severe facial boils or sinus infections can spread backward into *cavernous sinus thrombosis*—causing eye bulging, severe pain, and paralyzed eye motion!",
    funFact:
      "It is the ONLY spot in the entire human body where a major high-pressure artery (the internal carotid) runs *completely immersed inside* a venous pool!",
    researchSectionId: "cerebral-venous-drainage",
    researchKey: "anatomy-vein-cavernous-sinus",
    histology: "Spongy valveless dural cavern partitioned by endothelial-lined fibrous trabeculae enclosing ICA and CN VI.",
    biologyTopics: ["Danger Triangle of Face", "CN III/IV/V1/V2/VI", "Pituitary Drainage", "Cavernous Thrombosis"],
    innervation: "Ophthalmic/maxillary (CN V1/V2) sensory fibers",
    sources: [
      { title: "Neuroanatomy, Cavernous Sinus", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK459244/" },
      { title: "Neuroanatomy, Dural Venous Sinuses", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK482257/" },
    ],
  },
  {
    id: "vein-sinus-cavernous-right",
    name: "Right Cavernous Sinus",
    latinName: "Sinus cavernosus dexter",
    system: "venous",
    subsystem: "Dural Sinuses & Cerebral Veins",
    region: "head_neck",
    color: "#60a5fa",
    radiusMm: 3.2,
    layerDepth: 3,
    points: [
      [-0.044, 1.564, -0.022],
      [-0.028, 1.592, 0.002],
      [-0.018, 1.610, 0.016],
      [-0.022, 1.618, 0.036],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "Slow trabeculated venous cavern linked across midline to left sinus",
    whatItDoes:
      "Mirrors the left cavernous sinus along the right wall of the pituitary sella, exchanging cross-midline venous bridges (intercavernous sinuses) with the left cavern while surrounding the right carotid siphon and eye-movement nerves.",
    pathwaySummary:
      "Receives right superior/inferior ophthalmic veins and drains posteriorly through the right petrosal sinuses into the right sigmoid sinus and internal jugular bulb.",
    connectedTo: ["cns-pituitary-gland", "vein-sinus-sigmoid-right", "vein-sinus-cavernous-left", "art-carotid-internal-right"],
    clinicalRelevance:
      "Cross-midline venous bridges explain why infection or thrombosis starting in one cavernous sinus can rapidly spread to *both* eyes within 24–48 hours if untreated.",
    funFact:
      "Gentle arterial pulsing of the internal carotid right inside the cavern may actually help pump venous blood steadily backward—acting like an internal mini-bellows!",
    researchSectionId: "cerebral-venous-drainage",
    researchKey: "anatomy-vein-cavernous-sinus",
    histology: "Trabeculated valveless dural venous plexus flanking the sphenoid sella.",
    biologyTopics: ["Intercavernous Bridges", "Carotid-Cavernous Fistula", "Orbital Drainage"],
    innervation: "CN V1/V2 dural sensory twigs",
    sources: [
      { title: "Neuroanatomy, Cavernous Sinus", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK459244/" },
      { title: "Neuroanatomy, Dural Venous Sinuses", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK482257/" },
    ],
  },
  // ─── Neck & Thoracic Wall Veins ───
  {
    id: "vein-jugular-anterior-left",
    name: "Left Anterior Jugular Vein",
    latinName: "Vena jugularis anterior sinistra",
    system: "venous",
    subsystem: "Head & Neck Veins",
    region: "head_neck",
    color: "#38bdf8",
    radiusMm: 2.0,
    layerDepth: 3,
    points: [
      [0.052, 1.396, 0.036],
      [0.022, 1.404, 0.044],
      [0.014, 1.454, 0.042],
      [0.012, 1.508, 0.042],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~4–10 cm/s (superficial anterior neck drainage)",
    whatItDoes:
      "Drains the chin, submandibular floor of the mouth, and front skin of the left neck right beneath the superficial fascia—linking with its right partner across the base of the throat via the jugular venous arch.",
    pathwaySummary:
      "Forms below the chin from superficial submental veins, drops straight down near the midline of the neck above the strap muscles, bends laterally behind the sternocleidomastoid above the collarbone, and empties into the external jugular or subclavian vein.",
    connectedTo: ["vein-jugular-ext-left", "vein-subclavian-left"],
    clinicalRelevance:
      "Surgeons watch carefully for the anterior jugular veins and midline jugular venous arch during tracheostomy and thyroidectomy to prevent brisk front-neck bleeding.",
    funFact:
      "These skinny front-neck veins are the ones that pop out dramatically beneath a collar during high-note singing or heavy deadlifts!",
    researchSectionId: "cerebral-venous-drainage",
    researchKey: "anatomy-vein-anterior-jugular",
    histology: "Thin-walled superficial valveless neck vein lying within superficial cervical fascia.",
    biologyTopics: ["Jugular Venous Arch", "Tracheostomy Landmark", "Anterior Neck Drainage"],
    innervation: "Superficial cervical plexus autonomic twigs",
    sources: [
      { title: "Venous Drainage of the Head and Neck", publisher: "TeachMeAnatomy", url: "https://teachmeanatomy.info/neck/vessels/venous-drainage/" },
      { title: "7.2 The Skull", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-2-the-skull" },
    ],
  },
  {
    id: "vein-jugular-anterior-right",
    name: "Right Anterior Jugular Vein",
    latinName: "Vena jugularis anterior dextra",
    system: "venous",
    subsystem: "Head & Neck Veins",
    region: "head_neck",
    color: "#38bdf8",
    radiusMm: 2.0,
    layerDepth: 3,
    points: [
      [-0.052, 1.396, 0.036],
      [-0.022, 1.404, 0.044],
      [-0.014, 1.454, 0.042],
      [-0.012, 1.508, 0.042],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~4–10 cm/s (superficial anterior neck drainage)",
    whatItDoes:
      "Mirrors the left anterior jugular vein along the right front edge of the throat, returning superficial chin and anterior neck blood to the right external jugular or subclavian vein.",
    pathwaySummary:
      "Descends slightly right of the larynx and trachea, links via the jugular venous arch in the suprasternal space, and turns outward beneath the right sternocleidomastoid.",
    connectedTo: ["vein-jugular-ext-right", "vein-subclavian-right", "vein-jugular-anterior-left"],
    clinicalRelevance:
      "Notable anatomical variability—sometimes one anterior jugular dominates and occasionally fuses into a single midline vein right over the trachea.",
    funFact:
      "The tiny space above your breastbone where the two veins join is literally called Burns' space (suprasternal space).",
    researchSectionId: "cerebral-venous-drainage",
    researchKey: "anatomy-vein-anterior-jugular",
    histology: "Thin-walled superficial venous channel without thick muscular valves.",
    biologyTopics: ["Suprasternal Space", "Thyroidectomy Landmark"],
    innervation: "Cervical sympathetic twigs",
    sources: [
      { title: "Venous Drainage of the Head and Neck", publisher: "TeachMeAnatomy", url: "https://teachmeanatomy.info/neck/vessels/venous-drainage/" },
      { title: "7.2 The Skull", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-2-the-skull" },
    ],
  },
  {
    id: "vein-azygos",
    name: "Azygos Vein",
    latinName: "Vena azygos",
    system: "venous",
    subsystem: "Great Systemic & Thoracic Veins",
    region: "thorax",
    color: "#2563eb",
    radiusMm: 4.5,
    layerDepth: 3,
    points: [
      [-0.012, 1.320, 0.022],
      [-0.022, 1.324, -0.008],
      [-0.024, 1.284, -0.036],
      [-0.022, 1.224, -0.042],
      [-0.020, 1.164, -0.040],
      [-0.020, 1.120, -0.036],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~8–15 cm/s (vital backup bypass linking IVC straight to SVC)",
    whatItDoes:
      "Drains the right chest wall, ribs, esophagus, and bronchi—AND serves as the body's brilliant secret bypass highway connecting the *inferior* vena cava straight up to the *superior* vena cava if either great vein gets blocked!",
    pathwaySummary:
      "Ascends along the *right* side of the thoracic vertebral column from the lumbar ascending vein/IVC region, arches gracefully forward right *over the root of the right lung*, and plugs into the posterior wall of the SVC.",
    connectedTo: ["vein-svc", "vein-ivc", "vein-hemiazygos", "organ-lung-right", "dig-esophagus"],
    clinicalRelevance:
      "When the IVC or SVC is blocked by tumor or clot, blood expands the azygos vein dramatically to keep returning to the heart. It also dilates visibly in severe portal hypertension and right heart failure.",
    funFact:
      "'Azygos' comes from Greek meaning 'unpaired'—it climbs solo up the right side of your spine and takes a graceful swan-dive arch straight over your right lung root!",
    researchSectionId: "venous-return-and-valves",
    researchKey: "anatomy-vein-azygos",
    histology: "Thin-walled compliant retroperitoneal/mediastinal vein with sparse incomplete valves enabling bidirectional collateral flow.",
    biologyTopics: ["SVC-IVC Collateral Bridge", "Posterior Intercostal Drainage", "Azygos Arch"],
    innervation: "Thoracic sympathetic plexus",
    sources: [
      { title: "20.5 Circulatory Pathways", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-5-circulatory-pathways" },
      { title: "Anatomy, Thorax, Superior Vena Cava", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK545255/" },
    ],
  },
  {
    id: "vein-hemiazygos",
    name: "Hemiazygos & Accessory Hemiazygos Veins",
    latinName: "Vena hemiazygos et hemiazygos accessoria",
    system: "venous",
    subsystem: "Great Systemic & Thoracic Veins",
    region: "thorax",
    color: "#3b82f6",
    radiusMm: 3.1,
    layerDepth: 3,
    points: [
      [-0.022, 1.258, -0.042],
      [0.018, 1.258, -0.044],
      [0.024, 1.312, -0.042],
      [0.024, 1.224, -0.044],
      [0.022, 1.158, -0.042],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~6–12 cm/s (left posterior chest wall venous bridge)",
    whatItDoes:
      "Collects posterior intercostal blood from the *left* side of the ribcage, lower left esophagus, and left mediastinum, then crosses straight across the front of the thoracic spine (around T8–T9) to empty into the azygos vein.",
    pathwaySummary:
      "Lower hemiazygos rises along the left lower thoracic spine (often linking down to the left renal vein!); accessory hemiazygos drops from T4–T8. Both cross horizontally right behind the aorta and thoracic duct into the azygos vein.",
    connectedTo: ["vein-azygos", "vein-renal-left", "lymph-thoracic-duct"],
    clinicalRelevance:
      "Because it connects the left renal vein upward into the chest wall, it provides another emergency detour route during IVC obstruction or nutcracker compression of the left renal vein.",
    funFact:
      "Literally means 'half-azygos'—together the hemiazygos and accessory hemiazygos act as the left-side half-ladder passing everything over to the main right-side azygos trunk.",
    researchSectionId: "venous-return-and-valves",
    researchKey: "anatomy-vein-hemiazygos",
    histology: "Thin-walled compliant mediastinal veins carrying minimal valves for flexible collateral drainage.",
    biologyTopics: ["Left Chest Wall Drainage", "Azygos Crossover", "Collateral Bypass"],
    innervation: "Thoracic sympathetic plexus",
    sources: [
      { title: "8.2 Bones of the Upper Limb", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-2-bones-of-the-upper-limb" },
      { title: "Anatomy, Thorax, Superior Vena Cava", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK545255/" },
    ],
  },
  // ─── Upper Limb Named Veins ───
  {
    id: "vein-axillary-left",
    name: "Left Axillary Vein",
    latinName: "Vena axillaris sinistra",
    system: "venous",
    subsystem: "Deep Upper Limb Veins",
    region: "upper_limb",
    color: "#2563eb",
    radiusMm: 4.8,
    layerDepth: 3,
    points: [
      [0.174, 1.406, 0.020],
      [0.194, 1.384, 0.018],
      [0.212, 1.358, 0.016],
      [0.220, 1.334, 0.016],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~8–15 cm/s (collects brachial + basilic + cephalic outflow)",
    whatItDoes:
      "Carries the combined deep and superficial venous return out of the entire left arm, armpit, and lateral chest wall into the left subclavian vein beneath the outer edge of the first rib.",
    pathwaySummary:
      "Forms at the lower border of teres major where the left basilic and brachial veins merge, runs medial and anterior to the left axillary artery, receives the cephalic vein high in the armpit, and becomes the subclavian vein at the first rib.",
    connectedTo: ["vein-subclavian-left", "vein-brachial-left", "vein-basilic-left", "vein-cephalic-left"],
    clinicalRelevance:
      "Carefully spared during axillary lymph-node surgery and widely used as an ultrasound-guided entry site for pacemaker leads and central lines because it lies slightly farther from the lung apex than the subclavian vein.",
    funFact:
      "A single big valve sits right at the junction where the axillary vein transitions into the subclavian vein—stopping arm blood from puffing backward when you cough.",
    researchSectionId: "venous-return-and-valves",
    researchKey: "anatomy-vein-axillary",
    histology: "Thin-walled compliant limb vein containing bicuspid endothelial valves.",
    biologyTopics: ["Pacemaker Lead Access", "Basilic-Brachial Union", "Axillary Sheath"],
    innervation: "Brachial plexus sympathetic fibers",
    sources: [
      { title: "8.2 Bones of the Upper Limb", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-2-bones-of-the-upper-limb" },
      { title: "Venous Drainage of the Upper Limb", publisher: "TeachMeAnatomy", url: "https://teachmeanatomy.info/upper-limb/vessels/veins/" },
    ],
  },
  {
    id: "vein-axillary-right",
    name: "Right Axillary Vein",
    latinName: "Vena axillaris dextra",
    system: "venous",
    subsystem: "Deep Upper Limb Veins",
    region: "upper_limb",
    color: "#2563eb",
    radiusMm: 4.8,
    layerDepth: 3,
    points: [
      [-0.174, 1.406, 0.020],
      [-0.194, 1.384, 0.018],
      [-0.212, 1.358, 0.016],
      [-0.220, 1.334, 0.016],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~8–15 cm/s (collects right arm deep + superficial return)",
    whatItDoes:
      "Mirrors the left axillary vein to collect all venous blood from the right arm, right shoulder, and right outer chest wall and hand it straight to the right subclavian vein.",
    pathwaySummary:
      "Begins at teres major where right basilic and brachial veins meet, ascends medial to the right axillary artery, and crosses the outer border of the first rib to become the right subclavian vein.",
    connectedTo: ["vein-subclavian-right", "vein-brachial-right", "vein-cephalic-basilic-right"],
    clinicalRelevance:
      "Repetitive overhead arm exertion (swimming, baseball pitching) can compress the axillary/subclavian junction and spark effort thrombosis (Paget–Schroetter syndrome).",
    funFact:
      "Because it glides completely outside the ribcage before diving under the collarbone, poking the axillary vein under ultrasound avoids pinching the lung far better than blind subclavian sticks.",
    researchSectionId: "venous-return-and-valves",
    researchKey: "anatomy-vein-axillary",
    histology: "Thin-walled compliant valved deep conduit.",
    biologyTopics: ["Paget-Schroetter Syndrome", "Ultrasound Cannulation"],
    innervation: "Right brachial plexus sympathetic fibers",
    sources: [
      { title: "8.2 Bones of the Upper Limb", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-2-bones-of-the-upper-limb" },
      { title: "Venous Drainage of the Upper Limb", publisher: "TeachMeAnatomy", url: "https://teachmeanatomy.info/upper-limb/vessels/veins/" },
    ],
  },
  {
    id: "vein-cephalic-left",
    name: "Left Cephalic Vein",
    latinName: "Vena cephalica sinistra",
    system: "venous",
    subsystem: "Superficial Upper Limb Veins",
    region: "upper_limb",
    color: "#38bdf8",
    radiusMm: 2.1,
    layerDepth: 3,
    points: [
      [0.212, 1.384, 0.024],
      [0.244, 1.334, 0.026],
      [0.268, 1.242, 0.028],
      [0.292, 1.124, 0.028],
      [0.320, 0.986, 0.036],
      [0.344, 0.858, 0.034],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~3–8 cm/s (lateral superficial arm vein)",
    whatItDoes:
      "Runs straight up the thumb side (lateral edge) of the left forearm and outer upper arm—helping dump body heat through the skin and serving as a prime vascular site for dialysis fistulas and pacemaker-lead cutdowns.",
    pathwaySummary:
      "Rises from the anatomical snuffbox on the thumb edge of the dorsal hand venous arch, tracks up the outer forearm and biceps border, glides through the deltopectoral groove between shoulder and chest, and dives into the axillary vein.",
    connectedTo: ["vein-axillary-left", "vein-median-cubital-left", "vein-cephalic-basilic-left"],
    clinicalRelevance:
      "The forearm cephalic vein joined to the radial artery creates the classic radiocephalic (Brescia–Cimino) AV fistula—the longest-lasting access for kidney hemodialysis.",
    funFact:
      "Bodybuilders love spotting the prominent vein snaking straight over the outer shoulder-chest crease—that's the cephalic vein riding smoothly through the deltopectoral groove!",
    researchSectionId: "venous-return-and-valves",
    researchKey: "anatomy-vein-cephalic",
    histology: "Superficial muscularized cutaneous vein equipped with bicuspid valves.",
    biologyTopics: ["Hemodialysis AV Fistula", "Deltopectoral Groove", "Thermoregulation"],
    innervation: "Cutaneous sympathetic fibers",
    sources: [
      { title: "8.2 Bones of the Upper Limb", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-2-bones-of-the-upper-limb" },
      { title: "Venous Drainage of the Upper Limb", publisher: "TeachMeAnatomy", url: "https://teachmeanatomy.info/upper-limb/vessels/veins/" },
    ],
  },
  {
    id: "vein-cephalic-right",
    name: "Right Cephalic Vein",
    latinName: "Vena cephalica dextra",
    system: "venous",
    subsystem: "Superficial Upper Limb Veins",
    region: "upper_limb",
    color: "#38bdf8",
    radiusMm: 2.1,
    layerDepth: 3,
    points: [
      [-0.212, 1.384, 0.024],
      [-0.244, 1.334, 0.026],
      [-0.268, 1.242, 0.028],
      [-0.292, 1.124, 0.028],
      [-0.320, 0.986, 0.036],
      [-0.344, 0.858, 0.034],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~3–8 cm/s (lateral superficial right arm vein)",
    whatItDoes:
      "Runs straight up the thumb side (lateral edge) of the right forearm and outer upper arm—dumping body heat through the skin and serving as a key superficial venous return channel.",
    pathwaySummary:
      "Rises from the thumb edge of the right dorsal hand venous arch, tracks up the outer forearm and biceps border, glides through the deltopectoral groove, and dives into the right axillary vein.",
    connectedTo: ["vein-axillary-right", "vein-median-cubital-right", "vein-cephalic-basilic-right"],
    clinicalRelevance:
      "Common superficial IV access site and backup venous conduit for hemodialysis fistulas and cardiac device lead placement.",
    funFact:
      "Mirrors the left cephalic vein in the classic deltopectoral groove across the front of the right shoulder.",
    researchSectionId: "venous-return-and-valves",
    researchKey: "anatomy-vein-cephalic",
    histology: "Superficial muscularized cutaneous vein equipped with bicuspid valves.",
    biologyTopics: ["Hemodialysis AV Fistula", "Deltopectoral Groove", "Thermoregulation"],
    innervation: "Right cutaneous sympathetic fibers",
    sources: [
      { title: "8.2 Bones of the Upper Limb", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-2-bones-of-the-upper-limb" },
      { title: "Venous Drainage of the Upper Limb", publisher: "TeachMeAnatomy", url: "https://teachmeanatomy.info/upper-limb/vessels/veins/" },
    ],
  },
  {
    id: "vein-basilic-left",
    name: "Left Basilic Vein",
    latinName: "Vena basilica sinistra",
    system: "venous",
    subsystem: "Superficial Upper Limb Veins",
    region: "upper_limb",
    color: "#38bdf8",
    radiusMm: 2.3,
    layerDepth: 3,
    points: [
      [0.220, 1.334, 0.016],
      [0.236, 1.258, 0.010],
      [0.252, 1.178, 0.008],
      [0.268, 1.102, 0.016],
      [0.296, 0.986, 0.014],
      [0.322, 0.862, 0.018],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~4–10 cm/s (straightest highway for PICC lines)",
    whatItDoes:
      "Climbs along the pinky side (medial edge) of the left forearm and inner upper arm, collecting hand and medial arm blood before diving deep midway up the upper arm to merge with the brachial veins and form the axillary vein.",
    pathwaySummary:
      "Starts on the ulnar side of the back of the hand, tracks upward past the inner elbow, pierces deep brachial fascia mid-arm, and joins the brachial veins at teres major.",
    connectedTo: ["vein-axillary-left", "vein-median-cubital-left", "vein-brachial-left"],
    clinicalRelevance:
      "The **#1 preferred vein for PICC lines** (long-term IV catheters threaded right into the SVC) because it is wide, runs straight upward with minimal sharp bends, and stays cleanly away from the brachial artery and median nerve!",
    funFact:
      "'Basilic' comes from the Greek/Arabic word meaning 'royal' or 'important'—ancient surgeons recognized it as one of the grandest drainage veins in the arm.",
    researchSectionId: "venous-return-and-valves",
    researchKey: "anatomy-vein-basilic",
    histology: "Large superficial-to-deep muscularized valved vein.",
    biologyTopics: ["PICC Line Highway", "Medial Arm Drainage", "Basilic Transposition Fistula"],
    innervation: "Cutaneous sympathetic fibers",
    sources: [
      { title: "8.2 Bones of the Upper Limb", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-2-bones-of-the-upper-limb" },
      { title: "Venous Drainage of the Upper Limb", publisher: "TeachMeAnatomy", url: "https://teachmeanatomy.info/upper-limb/vessels/veins/" },
    ],
  },
  {
    id: "vein-basilic-right",
    name: "Right Basilic Vein",
    latinName: "Vena basilica dextra",
    system: "venous",
    subsystem: "Superficial Upper Limb Veins",
    region: "upper_limb",
    color: "#38bdf8",
    radiusMm: 2.3,
    layerDepth: 3,
    points: [
      [-0.220, 1.334, 0.016],
      [-0.236, 1.258, 0.010],
      [-0.252, 1.178, 0.008],
      [-0.268, 1.102, 0.016],
      [-0.296, 0.986, 0.014],
      [-0.322, 0.862, 0.018],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~4–10 cm/s (straightest highway for right-arm PICC lines)",
    whatItDoes:
      "Climbs along the pinky side (medial edge) of the right forearm and inner upper arm, diving deep midway up to merge with the right brachial veins and form the right axillary vein.",
    pathwaySummary:
      "Starts on the ulnar side of the back of the right hand, tracks past the inner elbow, pierces deep fascia mid-arm, and joins the brachial veins at teres major.",
    connectedTo: ["vein-axillary-right", "vein-median-cubital-right", "vein-brachial-right"],
    clinicalRelevance:
      "Top preferred right-arm target for PICC lines thanks to its wide diameter and straight path toward the superior vena cava.",
    funFact:
      "The right basilic route offers an especially short, straight shot into the right brachiocephalic vein and SVC.",
    researchSectionId: "venous-return-and-valves",
    researchKey: "anatomy-vein-basilic",
    histology: "Large superficial-to-deep muscularized valved vein.",
    biologyTopics: ["PICC Line Highway", "Medial Arm Drainage", "Basilic Transposition Fistula"],
    innervation: "Right cutaneous sympathetic fibers",
    sources: [
      { title: "8.2 Bones of the Upper Limb", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-2-bones-of-the-upper-limb" },
      { title: "Venous Drainage of the Upper Limb", publisher: "TeachMeAnatomy", url: "https://teachmeanatomy.info/upper-limb/vessels/veins/" },
    ],
  },
  {
    id: "vein-median-cubital-left",
    name: "Left Median Cubital Vein",
    latinName: "Vena mediana cubiti sinistra",
    system: "venous",
    subsystem: "Superficial Upper Limb Veins",
    region: "upper_limb",
    color: "#60a5fa",
    radiusMm: 2.2,
    layerDepth: 3,
    points: [
      [0.292, 1.116, 0.028],
      [0.280, 1.098, 0.032],
      [0.268, 1.102, 0.016],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~4–9 cm/s (diagonal elbow bridge for blood draws)",
    whatItDoes:
      "Diagonal crossover bridge across the front crease of the left elbow—shunting blood smoothly from the outer cephalic vein into the wider inner basilic vein right above the protective bicipital aponeurosis.",
    pathwaySummary:
      "Runs obliquely upward and medially across the cubital fossa connecting the cephalic vein (lateral) to the basilic vein (medial).",
    connectedTo: ["vein-cephalic-left", "vein-basilic-left", "vein-cephalic-basilic-left"],
    clinicalRelevance:
      "The world's most frequently accessed blood vessel for routine blood tests, lab panels, IV starts, and blood donation—anchored securely so it doesn't roll away from the needle, and shielded above the deeper brachial artery and median nerve.",
    funFact:
      "That tough flat tendon sheet lying just underneath it—the bicipital aponeurosis—was literally nicknamed the *grâce à Dieu* ('thank God') fascia by early French doctors for protecting the brachial artery from misplaced blood-draw needles!",
    researchSectionId: "venous-return-and-valves",
    researchKey: "anatomy-vein-median-cubital",
    histology: "Anchored superficial communicating vein with minimal rolling mobility.",
    biologyTopics: ["Venipuncture Site", "Bicipital Aponeurosis", "Blood Donation"],
    innervation: "Cutaneous antebrachial sympathetic twigs",
    sources: [
      { title: "Venipuncture", publisher: "MedlinePlus", url: "https://medlineplus.gov/ency/article/003423.htm" },
      { title: "Venous Drainage of the Upper Limb", publisher: "TeachMeAnatomy", url: "https://teachmeanatomy.info/upper-limb/vessels/veins/" },
    ],
  },
  {
    id: "vein-median-cubital-right",
    name: "Right Median Cubital Vein",
    latinName: "Vena mediana cubiti dextra",
    system: "venous",
    subsystem: "Superficial Upper Limb Veins",
    region: "upper_limb",
    color: "#60a5fa",
    radiusMm: 2.2,
    layerDepth: 3,
    points: [
      [-0.292, 1.116, 0.028],
      [-0.280, 1.098, 0.032],
      [-0.268, 1.102, 0.016],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~4–9 cm/s (diagonal right elbow bridge for blood draws)",
    whatItDoes:
      "Diagonal crossover bridge across the front crease of the right elbow—shunting blood smoothly from the outer right cephalic vein into the wider inner right basilic vein above the protective bicipital aponeurosis.",
    pathwaySummary:
      "Runs obliquely upward and medially across the right cubital fossa connecting right cephalic (lateral) to right basilic (medial).",
    connectedTo: ["vein-cephalic-right", "vein-basilic-right", "vein-cephalic-basilic-right"],
    clinicalRelevance:
      "Prime bilateral venipuncture site for blood panels, IV starts, and blood donation, stabilized cleanly by superficial connective tissue.",
    funFact:
      "Shielded directly above the deeper right brachial artery by the tough fibrous bicipital aponeurosis.",
    researchSectionId: "venous-return-and-valves",
    researchKey: "anatomy-vein-median-cubital",
    histology: "Anchored superficial communicating vein with minimal rolling mobility.",
    biologyTopics: ["Venipuncture Site", "Bicipital Aponeurosis", "Blood Donation"],
    innervation: "Right cutaneous antebrachial sympathetic twigs",
    sources: [
      { title: "Venipuncture", publisher: "MedlinePlus", url: "https://medlineplus.gov/ency/article/003423.htm" },
      { title: "Venous Drainage of the Upper Limb", publisher: "TeachMeAnatomy", url: "https://teachmeanatomy.info/upper-limb/vessels/veins/" },
    ],
  },
  {
    id: "vein-radial-ulnar-left",
    name: "Left Deep Radial & Ulnar Veins",
    latinName: "Venae radiales et ulnares sinistrae",
    system: "venous",
    subsystem: "Deep Upper Limb Veins",
    region: "upper_limb",
    color: "#3b82f6",
    radiusMm: 2.0,
    layerDepth: 3,
    points: [
      [0.278, 1.110, 0.014],
      [0.296, 1.022, 0.014],
      [0.314, 0.930, 0.016],
      [0.332, 0.840, 0.022],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~3–8 cm/s (paired venae comitantes hugging forearm arteries)",
    whatItDoes:
      "Twin pairs of deep forearm veins flanking the radial and ulnar arteries inside the forearm muscles—capturing arterial pulse energy and muscle-squeeze force to drive blood upward into the deep brachial veins while exchanging heat.",
    pathwaySummary:
      "Originate from the deep and superficial palmar venous arches of the left hand, ascend alongside the radial and ulnar arteries, and merge just below the elbow into the deep brachial veins.",
    connectedTo: ["vein-brachial-left", "art-radial-left", "art-ulnar-left"],
    clinicalRelevance:
      "Like deep leg veins, they communicate via perforating veins with superficial cephalic/basilic channels, ensuring reliable return even when surface veins constrict in cold weather.",
    funFact:
      "Running deep twin veins tightly wrapped around a warm artery acts as a biological counter-current heat exchanger—warming cold blood returning from your fingers before it ever hits your chest!",
    researchSectionId: "venous-return-and-valves",
    researchKey: "anatomy-vein-radial-ulnar",
    histology: "Paired valved venae comitantes sharing a common vascular sheath with companion arteries.",
    biologyTopics: ["Venae Comitantes", "Counter-Current Heat Exchange", "Forearm Muscle Pump"],
    innervation: "Radial and ulnar sympathetic twigs",
    sources: [
      { title: "Venous Drainage of the Upper Limb", publisher: "TeachMeAnatomy", url: "https://teachmeanatomy.info/upper-limb/vessels/veins/" },
      { title: "20.5 Circulatory Pathways", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-5-circulatory-pathways" },
    ],
  },
  {
    id: "vein-radial-ulnar-right",
    name: "Right Deep Radial & Ulnar Veins",
    latinName: "Venae radiales et ulnares dextrae",
    system: "venous",
    subsystem: "Deep Upper Limb Veins",
    region: "upper_limb",
    color: "#3b82f6",
    radiusMm: 2.0,
    layerDepth: 3,
    points: [
      [-0.278, 1.110, 0.014],
      [-0.296, 1.022, 0.014],
      [-0.314, 0.930, 0.016],
      [-0.332, 0.840, 0.022],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~3–8 cm/s (paired venae comitantes hugging right forearm arteries)",
    whatItDoes:
      "Twin pairs of deep right forearm veins flanking the radial and ulnar arteries inside the forearm muscles—capturing pulse energy and muscle squeeze to push blood upward while exchanging heat.",
    pathwaySummary:
      "Originate from the right palmar venous arches, ascend paired alongside the right radial and ulnar arteries, and merge below the elbow into the right deep brachial veins.",
    connectedTo: ["vein-brachial-right", "art-radial-right", "art-ulnar-right"],
    clinicalRelevance:
      "Communicate via perforating veins with superficial right cephalic/basilic channels, ensuring reliable venous return even in cold vasoconstriction.",
    funFact:
      "Forms a biological counter-current heat exchanger wrapped around the warm right forearm arteries.",
    researchSectionId: "venous-return-and-valves",
    researchKey: "anatomy-vein-radial-ulnar",
    histology: "Paired valved venae comitantes sharing a common vascular sheath with companion arteries.",
    biologyTopics: ["Venae Comitantes", "Counter-Current Heat Exchange", "Forearm Muscle Pump"],
    innervation: "Right radial and ulnar sympathetic twigs",
    sources: [
      { title: "Venous Drainage of the Upper Limb", publisher: "TeachMeAnatomy", url: "https://teachmeanatomy.info/upper-limb/vessels/veins/" },
      { title: "20.5 Circulatory Pathways", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-5-circulatory-pathways" },
    ],
  },
  // ─── Hepatic Portal Tributaries & Abdominal Visceral Veins ───
  {
    id: "vein-splenic",
    name: "Splenic Vein",
    latinName: "Vena splenica (lienalis)",
    system: "venous",
    subsystem: "Hepatic Portal & Visceral Veins",
    region: "abdomen_pelvis",
    color: "#2563eb",
    radiusMm: 4.5,
    layerDepth: 3,
    points: [
      [0.012, 1.044, 0.004],
      [0.034, 1.064, -0.004],
      [0.056, 1.092, -0.010],
      [0.078, 1.124, -0.016],
      [0.098, 1.148, -0.020],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~12–22 cm/s (valveless straight portal tributary)",
    whatItDoes:
      "Drains the spleen, tail/body of the pancreas, and upper stomach straight rightward behind the pancreas to meet the superior mesenteric vein and create the hepatic portal vein.",
    pathwaySummary:
      "Runs remarkably *straight* (unlike the corkscrew splenic artery above it!) horizontally behind the pancreas inside the splenorenal ligament, receiving the inferior mesenteric vein before joining the SMV.",
    connectedTo: ["vein-hepatic-portal", "vein-imv", "dig-spleen", "dig-pancreas"],
    clinicalRelevance:
      "Acute pancreatitis or pancreatic tumors can clot the splenic vein right underneath the gland—triggering isolated 'left-sided' portal hypertension and swollen bleeding stomach veins (gastric varices).",
    funFact:
      "Whenever you look at the pancreas on a scan, the straight splenic vein draws a clean dark ribbon right behind it like a compass line pointing straight to the liver!",
    researchSectionId: "hepatic-portal-system",
    researchKey: "anatomy-vein-splenic",
    histology: "Thin-walled valveless portal venous tributary.",
    biologyTopics: ["Portal Formation", "Left-Sided Portal Hypertension", "Pancreatitis Complication"],
    innervation: "Splenic sympathetic plexus",
    sources: [
      { title: "Anatomy, Abdomen and Pelvis: Portal System", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK554589/" },
      { title: "Venous Drainage of the Abdomen", publisher: "TeachMeAnatomy", url: "https://teachmeanatomy.info/abdomen/vasculature/venous-drainage/" },
    ],
  },
  {
    id: "vein-smv",
    name: "Superior Mesenteric Vein (SMV)",
    latinName: "Vena mesenterica superior",
    system: "venous",
    subsystem: "Hepatic Portal & Visceral Veins",
    region: "abdomen_pelvis",
    color: "#2563eb",
    radiusMm: 4.8,
    layerDepth: 3,
    points: [
      [0.012, 1.044, 0.004],
      [-0.002, 1.028, 0.024],
      [-0.018, 1.010, 0.032],
      [-0.034, 0.996, 0.030],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~14–28 cm/s (surges with nutrient absorption after meals)",
    whatItDoes:
      "Hauls nearly ALL newly absorbed sugars, amino acids, electrolytes, and water-soluble vitamins from the small intestine, appendix, and right half of the colon straight into the hepatic portal vein so the liver can process them first.",
    pathwaySummary:
      "Climbs right beside (anatomically *to the right of*) the superior mesenteric artery inside the small-bowel mesentery, crosses in front of the duodenum, and unites with the splenic vein behind the pancreatic neck.",
    connectedTo: ["vein-hepatic-portal", "art-mesenteric-superior", "dig-jejunum", "dig-ileum", "dig-colon-ascending"],
    clinicalRelevance:
      "Thrombosis inside the SMV (from clotting disorders, infection, or dehydration) stalls venous drainage out of the bowel—causing severe swollen bowel congestion and life-threatening mesenteric venous ischemia.",
    funFact:
      "Almost every gram of glucose and protein from the meal you just ate rides upward through this single nutrient-packed highway straight into your liver!",
    researchSectionId: "hepatic-portal-system",
    researchKey: "anatomy-vein-smv",
    histology: "Thin-walled valveless splanchnic venous trunk.",
    biologyTopics: ["First-Pass Metabolism", "Nutrient Absorption", "Mesenteric Venous Thrombosis"],
    innervation: "Superior mesenteric plexus",
    sources: [
      { title: "Anatomy, Abdomen and Pelvis: Superior Mesenteric Vein", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK545162/" },
      { title: "Anatomy, Abdomen and Pelvis: Portal System", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK554589/" },
    ],
  },
  {
    id: "vein-imv",
    name: "Inferior Mesenteric Vein (IMV)",
    latinName: "Vena mesenterica inferior",
    system: "venous",
    subsystem: "Hepatic Portal & Visceral Veins",
    region: "abdomen_pelvis",
    color: "#3b82f6",
    radiusMm: 2.6,
    layerDepth: 3,
    points: [
      [0.034, 1.064, -0.004],
      [0.032, 1.032, 0.002],
      [0.028, 0.996, 0.006],
      [0.022, 0.952, 0.004],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~6–14 cm/s (drains left colon & upper rectum into portal tree)",
    whatItDoes:
      "Returns venous blood from the upper rectum, sigmoid colon, and descending colon upward into the splenic vein—creating the crucial portosystemic bridge inside the rectum where portal and systemic veins touch.",
    pathwaySummary:
      "Begins as the superior rectal vein in the pelvis, ascends straight up *farther left* than the IMA in the retroperitoneum, passes beside the ligament of Treitz, and typically drains into the splenic vein.",
    connectedTo: ["vein-splenic", "dig-colon-descending", "dig-colon-sigmoid", "dig-rectum"],
    clinicalRelevance:
      "Where its superior rectal tributary meets middle/inferior rectal veins draining to the IVC, cirrhosis triggers swollen *anorectal varices* (distinguished clinically from ordinary hemorrhoids).",
    funFact:
      "Unlike nearly every vein in your abdomen that hugs its matching artery step for step, the IMV runs solo far up to the splenic vein—ignoring its arterial cousin completely!",
    researchSectionId: "hepatic-portal-system",
    researchKey: "anatomy-vein-imv",
    histology: "Thin-walled valveless hindgut portal tributary.",
    biologyTopics: ["Portosystemic Anastomosis", "Rectal Varices", "Ligament of Treitz Landmark"],
    innervation: "Inferior mesenteric plexus",
    sources: [
      { title: "Anatomy, Abdomen and Pelvis: Portal System", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK554589/" },
      { title: "Venous Drainage of the Abdomen", publisher: "TeachMeAnatomy", url: "https://teachmeanatomy.info/abdomen/vasculature/venous-drainage/" },
    ],
  },
  {
    id: "vein-gonadal-left",
    name: "Left Gonadal Vein",
    latinName: "Vena testicularis / ovarica sinistra",
    system: "venous",
    subsystem: "Hepatic Portal & Visceral Veins",
    region: "abdomen_pelvis",
    color: "#3b82f6",
    radiusMm: 2.0,
    layerDepth: 3,
    points: [
      [0.044, 1.084, -0.012],
      [0.048, 1.032, -0.008],
      [0.054, 0.976, 0.000],
      [0.058, 0.920, 0.014],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~4–10 cm/s (drains at sharp 90° angle into left renal vein)",
    whatItDoes:
      "Drains the left gonad upward from the pelvis or inguinal canal directly into the *left renal vein* at a sharp perpendicular right angle—against gravity all the way up the abdomen.",
    pathwaySummary:
      "Forms from the pampiniform venous plexus, climbs retroperitoneally alongside the left gonadal artery over psoas major, and empties into the bottom edge of the left renal vein.",
    connectedTo: ["vein-renal-left", "art-gonadal-left"],
    clinicalRelevance:
      "Because it fights both gravity AND drains at a sharp 90° T-junction into the higher-pressure left renal vein, ~90% of scrotal *varicoceles* occur on the *left* side! Sudden left varicocele in an older adult raises suspicion for a left kidney tumor blocking the renal vein.",
    funFact:
      "A single sharp geometry difference—90° into a side vein on the left vs an easy oblique slide into the IVC on the right—creates a 9-to-1 asymmetry in real human medicine!",
    researchSectionId: "venous-return-and-valves",
    researchKey: "anatomy-vein-gonadal",
    histology: "Thin-walled muscularized retroperitoneal vein containing sparse valves distally.",
    biologyTopics: ["Left Varicocele Geometry", "Nutcracker Link", "Pampiniform Plexus"],
    innervation: "Renal sympathetic plexus",
    sources: [
      { title: "25.2 Gross Anatomy of Urine Transport", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/25-2-gross-anatomy-of-urine-transport" },
      { title: "Venous Drainage of the Abdomen", publisher: "TeachMeAnatomy", url: "https://teachmeanatomy.info/abdomen/vasculature/venous-drainage/" },
    ],
  },
  {
    id: "vein-gonadal-right",
    name: "Right Gonadal Vein",
    latinName: "Vena testicularis / ovarica dextra",
    system: "venous",
    subsystem: "Hepatic Portal & Visceral Veins",
    region: "abdomen_pelvis",
    color: "#3b82f6",
    radiusMm: 2.0,
    layerDepth: 3,
    points: [
      [-0.020, 1.056, -0.014],
      [-0.036, 1.010, -0.008],
      [-0.048, 0.962, 0.002],
      [-0.054, 0.918, 0.014],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~5–12 cm/s (drains smoothly obliquely straight into IVC)",
    whatItDoes:
      "Mirrors the left gonadal vein—but takes a low-resistance oblique shortcut straight into the anterior-right wall of the inferior vena cava just below the right renal vein.",
    pathwaySummary:
      "Ascends from the right pampiniform plexus along the right psoas major muscle, crossing the right ureter before joining the IVC directly.",
    connectedTo: ["vein-ivc", "art-gonadal-right"],
    clinicalRelevance:
      "Its smooth oblique angle into the low-pressure IVC protects the right side from varicoceles—so an *isolated right-sided* varicocele triggers careful evaluation for retroperitoneal or IVC compression.",
    funFact:
      "Think of a highway on-ramp: the right gonadal vein merges smoothly down-lane into the IVC, while the left gets stuck at a 90° T-intersection!",
    researchSectionId: "venous-return-and-valves",
    researchKey: "anatomy-vein-gonadal",
    histology: "Thin-walled retroperitoneal vein emptying directly into the IVC.",
    biologyTopics: ["Asymmetric Venous Drainage", "IVC Angle"],
    innervation: "Aorticorenal sympathetic plexus",
    sources: [
      { title: "Anatomy, Abdomen and Pelvis: Inferior Vena Cava", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK482353/" },
      { title: "Venous Drainage of the Abdomen", publisher: "TeachMeAnatomy", url: "https://teachmeanatomy.info/abdomen/vasculature/venous-drainage/" },
    ],
  },
  // ─── Pelvic & Lower Limb Named Veins ───
  {
    id: "vein-iliac-internal-left",
    name: "Left Internal Iliac Vein",
    latinName: "Vena iliaca interna sinistra",
    system: "venous",
    subsystem: "Pelvic & Deep Lower Limb Veins",
    region: "abdomen_pelvis",
    color: "#2563eb",
    radiusMm: 4.5,
    layerDepth: 3,
    points: [
      [0.036, 0.942, -0.006],
      [0.044, 0.916, -0.024],
      [0.042, 0.892, -0.026],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~6–12 cm/s (valveless pelvic venous plexus drain)",
    whatItDoes:
      "Collects blood from the left pelvic organs (bladder, rectum, prostate/uterus), pelvic wall, and massive gluteal muscles via rich interconnected pelvic plexuses—draining into the left common iliac vein.",
    pathwaySummary:
      "Forms near the upper greater sciatic foramen behind the left internal iliac artery and ascends briefly to join the left external iliac vein at the sacroiliac joint.",
    connectedTo: ["vein-iliac-left", "art-iliac-internal-left", "urin-bladder", "dig-rectum"],
    clinicalRelevance:
      "Its valveless connections with Batson's vertebral venous plexus explain why pelvic/prostate infections or tumors can bypass the lungs and spread straight upward to the spine bones.",
    funFact:
      "Because it drains the bladder and rectum via sponge-like valveless webs, pelvic veins act as a cushioning shock absorber inside your bony basin!",
    researchSectionId: "venous-return-and-valves",
    researchKey: "anatomy-vein-internal-iliac",
    histology: "Short wide valveless pelvic venous trunk.",
    biologyTopics: ["Batson's Plexus", "Pelvic Congestion Syndrome", "Valveless Spread"],
    innervation: "Hypogastric sympathetic plexus",
    sources: [
      { title: "Neuroanatomy, Pterygopalatine Ganglion", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK545308/" },
      { title: "Venous Drainage of the Lower Limb", publisher: "TeachMeAnatomy", url: "https://teachmeanatomy.info/lower-limb/vessels/venous-drainage/" },
    ],
  },
  {
    id: "vein-iliac-internal-right",
    name: "Right Internal Iliac Vein",
    latinName: "Vena iliaca interna dextra",
    system: "venous",
    subsystem: "Pelvic & Deep Lower Limb Veins",
    region: "abdomen_pelvis",
    color: "#2563eb",
    radiusMm: 4.5,
    layerDepth: 3,
    points: [
      [-0.056, 0.932, -0.002],
      [-0.046, 0.910, -0.022],
      [-0.042, 0.890, -0.026],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~6–12 cm/s (valveless pelvic venous drain)",
    whatItDoes:
      "Mirrors the left internal iliac vein to drain right pelvic viscera, perineum, and gluteal muscles into the right common iliac vein.",
    pathwaySummary:
      "Ascends behind the right internal iliac artery to join the right external iliac vein anterior to the right sacroiliac joint.",
    connectedTo: ["vein-iliac-right", "art-iliac-internal-right", "urin-bladder"],
    clinicalRelevance:
      "Deep pelvic venous thrombosis here can cause subtle unilateral hip/buttock fullness and poses pulmonary embolism risk alongside lower-limb DVTs.",
    funFact:
      "During high-pressure coughing or lifting, blood can briefly shunt sideways across pelvic venous plexuses between left and right internal iliac veins.",
    researchSectionId: "venous-return-and-valves",
    researchKey: "anatomy-vein-internal-iliac",
    histology: "Short wide valveless pelvic venous trunk.",
    biologyTopics: ["Pelvic Venous Network", "Internal Iliac DVT"],
    innervation: "Right hypogastric sympathetic plexus",
    sources: [
      { title: "Neuroanatomy, Pterygopalatine Ganglion", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK545308/" },
      { title: "Venous Drainage of the Lower Limb", publisher: "TeachMeAnatomy", url: "https://teachmeanatomy.info/lower-limb/vessels/venous-drainage/" },
    ],
  },
  {
    id: "vein-profunda-femoris-left",
    name: "Left Profunda Femoris (Deep Femoral) Vein",
    latinName: "Vena profunda femoris sinistra",
    system: "venous",
    subsystem: "Pelvic & Deep Lower Limb Veins",
    region: "lower_limb",
    color: "#3b82f6",
    radiusMm: 3.6,
    layerDepth: 3,
    points: [
      [0.094, 0.840, 0.022],
      [0.104, 0.774, 0.002],
      [0.108, 0.696, -0.014],
      [0.106, 0.612, -0.020],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~5–12 cm/s (deep thigh muscle pump collateral)",
    whatItDoes:
      "Returns venous blood from the deep thigh muscles (hamstrings, adductors, quadriceps) up into the femoral vein inside the femoral triangle—acting as a vital deep backup bypass if the superficial femoral vein clots.",
    pathwaySummary:
      "Runs anteriorly to its matching profunda femoris artery deep behind adductor longus, receives circumflex femoral and perforating hamstring veins, and empties into the posterior left femoral vein ~4–8 cm below the groin.",
    connectedTo: ["vein-femoral-left", "art-profunda-femoris-left"],
    clinicalRelevance:
      "Provides natural collateral bypass drainage around blocked femoral veins, though clots occasionally propagate directly between profunda and common femoral segments.",
    funFact:
      "Strong thigh contractions during squats or stair climbs squeeze this deep channel like a hydraulic cylinder!",
    researchSectionId: "venous-return-and-valves",
    researchKey: "anatomy-vein-profunda-femoris",
    histology: "Thin-walled compliant deep thigh vein containing multiple bicuspid pocket valves.",
    biologyTopics: ["Deep Thigh Drainage", "Femoral Bypass Collateral"],
    innervation: "Femoral sympathetic fibers",
    sources: [
      { title: "8.4 Bones of the Lower Limb", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-4-bones-of-the-lower-limb" },
      { title: "Venous Drainage of the Lower Limb", publisher: "TeachMeAnatomy", url: "https://teachmeanatomy.info/lower-limb/vessels/venous-drainage/" },
    ],
  },
  {
    id: "vein-profunda-femoris-right",
    name: "Right Profunda Femoris (Deep Femoral) Vein",
    latinName: "Vena profunda femoris dextra",
    system: "venous",
    subsystem: "Pelvic & Deep Lower Limb Veins",
    region: "lower_limb",
    color: "#3b82f6",
    radiusMm: 3.6,
    layerDepth: 3,
    points: [
      [-0.094, 0.840, 0.022],
      [-0.104, 0.774, 0.002],
      [-0.108, 0.696, -0.014],
      [-0.106, 0.612, -0.020],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~5–12 cm/s (deep right thigh muscle pump collateral)",
    whatItDoes:
      "Returns venous blood from the deep right thigh muscles up into the right femoral vein inside the femoral triangle—serving as a vital deep collateral bypass if the femoral vein clots.",
    pathwaySummary:
      "Runs anteriorly to the right profunda femoris artery deep behind adductor longus and empties into the posterior right femoral vein ~4–8 cm below the groin.",
    connectedTo: ["vein-femoral-right", "art-profunda-femoris-right"],
    clinicalRelevance:
      "Evaluated alongside the common femoral and popliteal veins during right lower-limb Doppler exams for deep vein thrombosis.",
    funFact:
      "Mirrors the left deep thigh hydraulic pump driven by hamstring, adductor, and quadriceps contractions.",
    researchSectionId: "venous-return-and-valves",
    researchKey: "anatomy-vein-profunda-femoris",
    histology: "Thin-walled compliant deep thigh vein containing multiple bicuspid pocket valves.",
    biologyTopics: ["Deep Thigh Drainage", "Femoral Bypass Collateral"],
    innervation: "Right femoral sympathetic fibers",
    sources: [
      { title: "8.4 Bones of the Lower Limb", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-4-bones-of-the-lower-limb" },
      { title: "Venous Drainage of the Lower Limb", publisher: "TeachMeAnatomy", url: "https://teachmeanatomy.info/lower-limb/vessels/venous-drainage/" },
    ],
  },
  {
    id: "vein-popliteal-left",
    name: "Left Popliteal Vein",
    latinName: "Vena poplitea sinistra",
    system: "venous",
    subsystem: "Pelvic & Deep Lower Limb Veins",
    region: "lower_limb",
    color: "#2563eb",
    radiusMm: 4.5,
    layerDepth: 3,
    points: [
      [0.094, 0.548, -0.012],
      [0.090, 0.498, -0.024],
      [0.088, 0.456, -0.022],
      [0.088, 0.422, -0.016],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~6–14 cm/s (prime DVT ultrasound checkpoint behind knee)",
    whatItDoes:
      "Funneling deep calf blood (anterior tibial, posterior tibial, fibular) plus superficial back-calf blood (small saphenous vein) across the back of the knee straight upward into the femoral vein.",
    pathwaySummary:
      "Forms below the knee where the tibial veins merge, rises through the popliteal fossa *directly between* the deeper popliteal artery and more superficial tibial nerve, and turns into the femoral vein at the adductor hiatus.",
    connectedTo: ["vein-femoral-left", "vein-anterior-tibial-left", "vein-posterior-tibial-left", "vein-saphenous-small-left", "art-popliteal-left"],
    clinicalRelevance:
      "Standard two-point bedside DVT ultrasound checks ONLY two spots—common femoral (groin) and *popliteal* (back of knee)—because almost all dangerous proximal leg clots appear in one or both!",
    funFact:
      "A tiny pocket of 3–4 sturdy bicuspid valves protects this single knee bottleneck from the full weight of blood standing inside your thigh.",
    researchSectionId: "venous-return-and-valves",
    researchKey: "anatomy-vein-popliteal",
    histology: "Thick-collared compliant deep knee vein containing 3–4 paired bicuspid valves.",
    biologyTopics: ["Bedside DVT Ultrasound", "NVA Knee Order", "Small Saphenous Junction"],
    innervation: "Tibial sympathetic fibers",
    sources: [
      { title: "Anatomy, Bony Pelvis and Lower Limb: Popliteal Vein", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK554574/" },
      { title: "Deep Vein Thrombosis (DVT)", publisher: "MedlinePlus", url: "https://medlineplus.gov/deepveinthrombosis.html" },
    ],
  },
  {
    id: "vein-popliteal-right",
    name: "Right Popliteal Vein",
    latinName: "Vena poplitea dextra",
    system: "venous",
    subsystem: "Pelvic & Deep Lower Limb Veins",
    region: "lower_limb",
    color: "#2563eb",
    radiusMm: 4.5,
    layerDepth: 3,
    points: [
      [-0.094, 0.548, -0.012],
      [-0.090, 0.498, -0.024],
      [-0.088, 0.456, -0.022],
      [-0.088, 0.422, -0.016],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~6–14 cm/s (prime right-knee DVT ultrasound checkpoint)",
    whatItDoes:
      "Funnels deep right calf blood (anterior tibial, posterior tibial, fibular) plus superficial back-calf blood (right small saphenous vein) across the back of the right knee straight upward into the right femoral vein.",
    pathwaySummary:
      "Forms below the right knee where tibial veins merge, rises through the right popliteal fossa directly between the deeper right popliteal artery and more superficial nerve, and becomes the right femoral vein at the adductor hiatus.",
    connectedTo: ["vein-femoral-right", "vein-anterior-tibial-right", "vein-posterior-tibial-right", "vein-saphenous-small-right", "art-popliteal-right"],
    clinicalRelevance:
      "Standard two-point bedside DVT ultrasound compresses both the right common femoral and right popliteal veins to rule out proximal leg clots.",
    funFact:
      "Protected by 3–4 sturdy bicuspid valves holding back the standing venous pressure column inside the right thigh.",
    researchSectionId: "venous-return-and-valves",
    researchKey: "anatomy-vein-popliteal",
    histology: "Thick-collared compliant deep knee vein containing 3–4 paired bicuspid valves.",
    biologyTopics: ["Bedside DVT Ultrasound", "NVA Knee Order", "Small Saphenous Junction"],
    innervation: "Right tibial sympathetic fibers",
    sources: [
      { title: "Anatomy, Bony Pelvis and Lower Limb: Popliteal Vein", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK554574/" },
      { title: "Deep Vein Thrombosis (DVT)", publisher: "MedlinePlus", url: "https://medlineplus.gov/deepveinthrombosis.html" },
    ],
  },
  {
    id: "vein-saphenous-small-left",
    name: "Left Small (Short) Saphenous Vein",
    latinName: "Vena saphena parva sinistra",
    system: "venous",
    subsystem: "Superficial Lower Limb Veins",
    region: "lower_limb",
    color: "#38bdf8",
    radiusMm: 2.0,
    layerDepth: 3,
    points: [
      [0.088, 0.456, -0.022],
      [0.098, 0.368, -0.044],
      [0.104, 0.246, -0.044],
      [0.106, 0.132, -0.032],
      [0.112, 0.056, -0.008],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~3–7 cm/s (7–12 valves up the back of the calf)",
    whatItDoes:
      "Runs straight up the *back midline* of the left calf from behind the outer ankle bone into the popliteal vein behind the knee—draining superficial skin blood from the heel, outer foot edge, and back calf.",
    pathwaySummary:
      "Originates on the lateral dorsal venous arch of the foot, passes *behind* the outer ankle bone (lateral malleolus), climbs vertically up the posterior calf right beside the sensory sural nerve, and dives into the popliteal vein.",
    connectedTo: ["vein-popliteal-left", "vein-tibial-left"],
    clinicalRelevance:
      "Valve failure here produces posterior-calf varicose veins. Vascular surgeons protect the sural nerve tightly clinging beside it during laser ablation so the outer foot doesn't go numb.",
    funFact:
      "Quick rule to never mix up the two saphenous veins: **Great** goes in *front* of the *inner* ankle; **Small** goes *behind* the *outer* ankle!",
    researchSectionId: "venous-return-and-valves",
    researchKey: "anatomy-vein-small-saphenous",
    histology: "Superficial cutaneous calf vein with 7–12 bicuspid pocket valves.",
    biologyTopics: ["Varicose Veins", "Sural Nerve Relation", "Saphenopopliteal Junction"],
    innervation: "Sural cutaneous sympathetic twigs",
    sources: [
      { title: "23.5 The Small and Large Intestines", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-5-the-small-and-large-intestines" },
      { title: "Venous Drainage of the Lower Limb", publisher: "TeachMeAnatomy", url: "https://teachmeanatomy.info/lower-limb/vessels/venous-drainage/" },
    ],
  },
  {
    id: "vein-saphenous-small-right",
    name: "Right Small (Short) Saphenous Vein",
    latinName: "Vena saphena parva dextra",
    system: "venous",
    subsystem: "Superficial Lower Limb Veins",
    region: "lower_limb",
    color: "#38bdf8",
    radiusMm: 2.0,
    layerDepth: 3,
    points: [
      [-0.088, 0.456, -0.022],
      [-0.098, 0.368, -0.044],
      [-0.104, 0.246, -0.044],
      [-0.106, 0.132, -0.032],
      [-0.112, 0.056, -0.008],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~3–7 cm/s (7–12 valves up the back of the calf)",
    whatItDoes:
      "Mirrors the left small saphenous vein to return superficial blood from the outer edge of the right foot and back of the right calf up into the right popliteal vein.",
    pathwaySummary:
      "Loops behind the right lateral malleolus, ascends straight up the midline between the gastrocnemius heads accompanied by the right sural nerve, and pierces deep fascia behind the knee.",
    connectedTo: ["vein-popliteal-right", "vein-tibial-right"],
    clinicalRelevance:
      "Because it travels inside a protective fascial sleeve on the calf, ultrasound easily differentiates it from smaller varicose side branches.",
    funFact:
      "Occasionally the small saphenous keeps climbing upward past the knee crease as the *vein of Giacomini*—linking right into the great saphenous vein up in the thigh!",
    researchSectionId: "venous-return-and-valves",
    researchKey: "anatomy-vein-small-saphenous",
    histology: "Superficial valved lower-leg vein wrapped inside a thin saphenous fascial compartment.",
    biologyTopics: ["Vein of Giacomini", "Lateral Malleolus Landmark"],
    innervation: "Right sural sympathetic twigs",
    sources: [
      { title: "23.5 The Small and Large Intestines", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-5-the-small-and-large-intestines" },
      { title: "Venous Drainage of the Lower Limb", publisher: "TeachMeAnatomy", url: "https://teachmeanatomy.info/lower-limb/vessels/venous-drainage/" },
    ],
  },
  {
    id: "vein-anterior-tibial-left",
    name: "Left Anterior Tibial Vein",
    latinName: "Venae tibiales anteriores sinistrae",
    system: "venous",
    subsystem: "Pelvic & Deep Lower Limb Veins",
    region: "lower_limb",
    color: "#3b82f6",
    radiusMm: 2.0,
    layerDepth: 3,
    points: [
      [0.088, 0.422, -0.016],
      [0.098, 0.354, 0.014],
      [0.100, 0.250, 0.022],
      [0.100, 0.144, 0.024],
      [0.100, 0.068, 0.032],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~4–10 cm/s (paired venae comitantes in front shin)",
    whatItDoes:
      "Drains the top (dorsum) of the left foot and the front shin muscles upward alongside the anterior tibial artery, piercing backward through the interosseous membrane to meet the popliteal vein behind the knee.",
    pathwaySummary:
      "Starts at the continuation of dorsalis pedis veins over the front ankle, ascends paired beside the anterior tibial artery between tibia and fibula, and joins posterior tibial veins below the knee.",
    connectedTo: ["vein-popliteal-left", "art-anterior-tibial-left"],
    clinicalRelevance:
      "Isolated clots in paired tibial veins are monitored closely because roughly 15–25% of untreated calf DVTs propagate upward into the popliteal or femoral veins.",
    funFact:
      "Lifting your toes upward 10 times while sitting on a long flight directly squeezes these front-shin veins back toward your knee!",
    researchSectionId: "venous-return-and-valves",
    researchKey: "anatomy-vein-anterior-tibial",
    histology: "Paired valved venae comitantes traveling beside the anterior tibial artery.",
    biologyTopics: ["Anterior Compartment", "Seated Ankle Pumps", "Calf DVT"],
    innervation: "Deep fibular sympathetic twigs",
    sources: [
      { title: "Venous Drainage of the Lower Limb", publisher: "TeachMeAnatomy", url: "https://teachmeanatomy.info/lower-limb/vessels/venous-drainage/" },
      { title: "20.5 Circulatory Pathways", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-5-circulatory-pathways" },
    ],
  },
  {
    id: "vein-anterior-tibial-right",
    name: "Right Anterior Tibial Vein",
    latinName: "Venae tibiales anteriores dextrae",
    system: "venous",
    subsystem: "Pelvic & Deep Lower Limb Veins",
    region: "lower_limb",
    color: "#3b82f6",
    radiusMm: 2.0,
    layerDepth: 3,
    points: [
      [-0.088, 0.422, -0.016],
      [-0.098, 0.354, 0.014],
      [-0.100, 0.250, 0.022],
      [-0.100, 0.144, 0.024],
      [-0.100, 0.068, 0.032],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~4–10 cm/s (paired venae comitantes in front right shin)",
    whatItDoes:
      "Drains the top (dorsum) of the right foot and front shin muscles upward alongside the right anterior tibial artery, piercing backward through the interosseous membrane to meet the right popliteal vein.",
    pathwaySummary:
      "Starts at the continuation of right dorsalis pedis veins over the front ankle, ascends paired beside the right anterior tibial artery, and joins right posterior tibial veins below the knee.",
    connectedTo: ["vein-popliteal-right", "art-anterior-tibial-right"],
    clinicalRelevance:
      "Monitored carefully with Doppler ultrasound after lower-leg trauma or immobilization to catch calf DVT before proximal propagation.",
    funFact:
      "Activated directly by ankle dorsiflexion pumps on long flights or during desk work.",
    researchSectionId: "venous-return-and-valves",
    researchKey: "anatomy-vein-anterior-tibial",
    histology: "Paired valved venae comitantes traveling beside the anterior tibial artery.",
    biologyTopics: ["Anterior Compartment", "Seated Ankle Pumps", "Calf DVT"],
    innervation: "Right deep fibular sympathetic twigs",
    sources: [
      { title: "Venous Drainage of the Lower Limb", publisher: "TeachMeAnatomy", url: "https://teachmeanatomy.info/lower-limb/vessels/venous-drainage/" },
      { title: "20.5 Circulatory Pathways", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-5-circulatory-pathways" },
    ],
  },
  {
    id: "vein-posterior-tibial-left",
    name: "Left Posterior Tibial Vein",
    latinName: "Venae tibiales posteriores sinistrae",
    system: "venous",
    subsystem: "Pelvic & Deep Lower Limb Veins",
    region: "lower_limb",
    color: "#3b82f6",
    radiusMm: 2.3,
    layerDepth: 3,
    points: [
      [0.088, 0.422, -0.016],
      [0.088, 0.336, -0.024],
      [0.086, 0.232, -0.022],
      [0.084, 0.132, -0.018],
      [0.078, 0.068, -0.010],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~5–14 cm/s (main deep calf pump draining sole of foot)",
    whatItDoes:
      "Serves as the heavy-duty deep pump behind the left shinbone—collecting blood from the plantar venous arch of the sole plus massive soleus muscle sinusoids and firing it upward toward the popliteal vein with every step.",
    pathwaySummary:
      "Runs behind the left medial malleolus beside the posterior tibial artery and tibial nerve, ascends deep between soleus and tibialis posterior, absorbs fibular veins, and joins the anterior tibial veins at the lower popliteal fossa.",
    connectedTo: ["vein-popliteal-left", "art-posterior-tibial-left", "pns-tibial-left"],
    clinicalRelevance:
      "Deep soleal and posterior tibial veins are the single most frequent birthplace of lower-limb DVT—highlighting why early walking, hydration, and calf compression after surgery are lifesaving.",
    funFact:
      "Every single footstep flattens the thick sponge-like venous plexus in the sole of your foot—priming this vein like the first stage of a two-stage rocket!",
    researchSectionId: "venous-return-and-valves",
    researchKey: "anatomy-vein-posterior-tibial",
    histology: "Heavily valved paired deep muscular veins receiving large thin-walled soleal sinusoids.",
    biologyTopics: ["Second Heart Calf Pump", "Plantar Pump", "Calf DVT Origin"],
    innervation: "Tibial sympathetic fibers",
    sources: [
      { title: "Venous Drainage of the Lower Limb", publisher: "TeachMeAnatomy", url: "https://teachmeanatomy.info/lower-limb/vessels/venous-drainage/" },
      { title: "Deep Vein Thrombosis (DVT)", publisher: "American Heart Association", url: "https://www.heart.org/en/health-topics/venous-thromboembolism/what-is-venous-thromboembolism-vte" },
    ],
  },
  {
    id: "vein-posterior-tibial-right",
    name: "Right Posterior Tibial Vein",
    latinName: "Venae tibiales posteriores dextrae",
    system: "venous",
    subsystem: "Pelvic & Deep Lower Limb Veins",
    region: "lower_limb",
    color: "#3b82f6",
    radiusMm: 2.3,
    layerDepth: 3,
    points: [
      [-0.088, 0.422, -0.016],
      [-0.088, 0.336, -0.024],
      [-0.086, 0.232, -0.022],
      [-0.084, 0.132, -0.018],
      [-0.078, 0.068, -0.010],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~5–14 cm/s (main deep right calf pump draining sole of foot)",
    whatItDoes:
      "Serves as the heavy-duty deep venous pump behind the right shinbone—collecting blood from the plantar venous arch and soleus sinusoids and driving it upward toward the right popliteal vein with every step.",
    pathwaySummary:
      "Runs behind the right medial malleolus beside the right posterior tibial artery and tibial nerve bundle, ascends deep between soleus and tibialis posterior, and joins the right anterior tibial veins at the lower popliteal fossa.",
    connectedTo: ["vein-popliteal-right", "art-posterior-tibial-right", "pns-tibial-fibular-right"],
    clinicalRelevance:
      "High-yield calf DVT site alongside the left side; early walking and calf compression keep these deep sinusoids cleared after surgery.",
    funFact:
      "Every right-foot step flattens the sponge-like plantar venous plexus to launch blood up this deep calf highway.",
    researchSectionId: "venous-return-and-valves",
    researchKey: "anatomy-vein-posterior-tibial",
    histology: "Heavily valved paired deep muscular veins receiving large thin-walled soleal sinusoids.",
    biologyTopics: ["Second Heart Calf Pump", "Plantar Pump", "Calf DVT Origin"],
    innervation: "Right tibial sympathetic fibers",
    sources: [
      { title: "Venous Drainage of the Lower Limb", publisher: "TeachMeAnatomy", url: "https://teachmeanatomy.info/lower-limb/vessels/venous-drainage/" },
      { title: "Deep Vein Thrombosis (DVT)", publisher: "American Heart Association", url: "https://www.heart.org/en/health-topics/venous-thromboembolism/what-is-venous-thromboembolism-vte" },
    ],
  },
];

const VENOUS_ENRICHMENT: Record<string, Pick<AnatomyStructure, "researchKey" | "histology" | "biologyTopics" | "innervation">> = {
  "vein-svc": { researchKey: "anatomy-vein-svc", histology: "Wide valveless compliant central vein with thin tunica media and adventitial collagen.", biologyTopics: ["Central Venous Pressure", "SVC Syndrome", "Respiratory Pump"], innervation: "Cardiac/thoracic autonomic plexus" },
  "vein-ivc": { researchKey: "anatomy-vein-ivc", histology: "Body's largest valveless thin-walled vein with longitudinal smooth-muscle bundles in adventitia.", biologyTopics: ["Venous Return", "IVC Filter", "Supine Hypotension"], innervation: "Abdominal sympathetic plexus" },
  "vein-dural-sinuses": { researchKey: "anatomy-vein-dural-sinuses", histology: "Rigid endothelial-lined valveless channels between periosteal and meningeal dura mater.", biologyTopics: ["CSF Reabsorption", "CVST", "Arachnoid Villi"], innervation: "Trigeminal (CN V1) dural pain fibers" },
  "vein-jugular-int-left": { researchKey: "anatomy-vein-internal-jugular", histology: "Compliant thin-walled vein with inferior bicuspid valve guarding against cough reflux.", biologyTopics: ["Carotid Sheath", "Thoracic Duct Angle", "Central Line"], innervation: "Cervical sympathetic twigs" },
  "vein-jugular-int-right": { researchKey: "anatomy-vein-internal-jugular", histology: "Typically dominant thin-walled internal jugular conduit with lower bicuspid valve.", biologyTopics: ["JVP Exam", "Right Heart Pressure", "Central Access"], innervation: "Right cervical sympathetic twigs" },
  "vein-jugular-ext-left": { researchKey: "anatomy-vein-external-jugular", histology: "Superficial thin-walled vein with two delicate valve pairs beneath platysma.", biologyTopics: ["Air Embolism Risk", "Emergency IV Access"], innervation: "Superficial cervical plexus twigs" },
  "vein-jugular-ext-right": { researchKey: "anatomy-vein-external-jugular", histology: "Superficial vein crossing sternocleidomastoid under platysma.", biologyTopics: ["45° Distension Sign", "Right Heart Failure"], innervation: "Right superficial cervical twigs" },
  "vein-brachiocephalic-left": { researchKey: "anatomy-vein-brachiocephalic", histology: "Valveless central vein spanning obliquely behind the manubrium.", biologyTopics: ["Thoracic Duct Drainage", "Chylothorax Risk"], innervation: "Thoracic autonomic twigs" },
  "vein-brachiocephalic-right": { researchKey: "anatomy-vein-brachiocephalic", histology: "Short vertical valveless central vein receiving right lymphatic duct.", biologyTopics: ["Straight Central Access", "Right Lymphatic Duct"], innervation: "Right thoracic autonomic twigs" },
  "vein-subclavian-left": { researchKey: "anatomy-vein-subclavian", histology: "Fibrous-tethered compliant vein resisting collapse during dehydration.", biologyTopics: ["Pacemaker Access", "Venous TOS"], innervation: "Stellate ganglion sympathetic twigs" },
  "vein-subclavian-right": { researchKey: "anatomy-vein-subclavian", histology: "Tethered compliant vein running anterior to scalene tubercle.", biologyTopics: ["Subclavian Central Line", "Pneumothorax Risk"], innervation: "Right stellate ganglion twigs" },
  "vein-brachial-left": { researchKey: "anatomy-vein-brachial", histology: "Paired valved venae comitantes sharing sheath with brachial artery.", biologyTopics: ["PICC Line", "Heat Exchange", "Muscle Pump"], innervation: "Brachial sympathetic fibers" },
  "vein-brachial-right": { researchKey: "anatomy-vein-brachial", histology: "Paired deep valved arm veins flanking right brachial artery.", biologyTopics: ["Ultrasound Landmark", "Deep Return"], innervation: "Right brachial sympathetic fibers" },
  "vein-cephalic-basilic-left": { researchKey: "anatomy-vein-superficial-arm", histology: "Muscularized superficial cutaneous veins equipped with one-way bicuspid valves.", biologyTopics: ["Blood Draws", "Dialysis Fistula", "Thermoregulation"], innervation: "Cutaneous sympathetic fibers" },
  "vein-cephalic-basilic-right": { researchKey: "anatomy-vein-superficial-arm", histology: "Superficial valved cutaneous drainage veins linked to deep system via perforators.", biologyTopics: ["IV Drips", "Superficial Thrombophlebitis"], innervation: "Right cutaneous sympathetic fibers" },
  "vein-hepatic-portal": { researchKey: "anatomy-vein-hepatic-portal", histology: "Unique valveless portal trunk bridging gut capillaries to fenestrated liver sinusoids.", biologyTopics: ["Portal Hypertension", "First-Pass Metabolism", "Esophageal Varices"], innervation: "Celiac/hepatic autonomic plexus" },
  "vein-hepatic": { researchKey: "anatomy-vein-hepatic", histology: "Thin-walled sheathless intrahepatic veins draining straight into IVC.", biologyTopics: ["Budd-Chiari Syndrome", "Nutmeg Liver"], innervation: "Hepatic autonomic plexus" },
  "vein-renal-left": { researchKey: "anatomy-vein-renal", histology: "Long compliant valveless vein crossing between aorta and SMA.", biologyTopics: ["Nutcracker Syndrome", "Left Transplant Preference", "Left Varicocele"], innervation: "Renal sympathetic plexus" },
  "vein-renal-right": { researchKey: "anatomy-vein-renal", histology: "Short straight valveless renal outflow vein entering right IVC.", biologyTopics: ["Renal Cell Carcinoma Thrombus", "High Venous O2"], innervation: "Right renal sympathetic plexus" },
  "vein-iliac-left": { researchKey: "anatomy-vein-common-iliac", histology: "Wide valveless pelvic conduit compressed behind right common iliac artery.", biologyTopics: ["May-Thurner Syndrome", "Left DVT Predominance"], innervation: "Iliac sympathetic plexus" },
  "vein-iliac-right": { researchKey: "anatomy-vein-common-iliac", histology: "Shorter vertical valveless pelvic vein favored for kidney transplant anastomosis.", biologyTopics: ["Kidney Transplant Target", "Flight Stasis"], innervation: "Right iliac sympathetic plexus" },
  "vein-femoral-left": { researchKey: "anatomy-vein-femoral", histology: "Deep compliant thigh conduit containing sturdy bicuspid pocket valves.", biologyTopics: ["Proximal DVT", "PE Risk", "NAVEL Landmark"], innervation: "Femoral sympathetic fibers" },
  "vein-femoral-right": { researchKey: "anatomy-vein-femoral", histology: "Thick-collared deep valved thigh vein evaluated by Doppler compression.", biologyTopics: ["Ultrasound Compressibility", "Compression Stockings"], innervation: "Right femoral sympathetic fibers" },
  "vein-saphenous-left": { researchKey: "anatomy-vein-great-saphenous", histology: "Body's longest muscularized superficial vein housing 10–20 bicuspid valves.", biologyTopics: ["Varicose Veins", "CABG Harvest", "Ankle Cutdown"], innervation: "Saphenous cutaneous sympathetic fibers" },
  "vein-saphenous-right": { researchKey: "anatomy-vein-great-saphenous", histology: "Long valved medial superficial vein drained via one-way perforators.", biologyTopics: ["Laser Ablation", "Inverted Bypass Graft"], innervation: "Right saphenous sympathetic fibers" },
  "vein-tibial-left": { researchKey: "anatomy-vein-tibial", histology: "Paired heavily valved deep calf veins enclosed in tight myofascial compartment.", biologyTopics: ["Calf Second Heart", "Silent DVT Start"], innervation: "Tibial sympathetic fibers" },
  "vein-tibial-right": { researchKey: "anatomy-vein-tibial", histology: "Paired deep calf pumping veins driven by soleus/gastrocnemius contractions.", biologyTopics: ["Orthostatic Pooling", "Heel-Raise Pump"], innervation: "Right tibial sympathetic fibers" },
  "pulm-vein-left": { researchKey: "anatomy-pulm-vein", histology: "Valveless low-pressure vein carrying ~98% O2 blood with proximal myocardial muscle sleeves.", biologyTopics: ["AFib Trigger Sleeves", "PVI Ablation", "Oxygenated Venous Blood"], innervation: "Left pulmonary autonomic plexus" },
  "pulm-vein-right": { researchKey: "anatomy-pulm-vein", histology: "Valveless low-pressure oxygenated lung return conduit with atrial myocardial cuff.", biologyTopics: ["Pulmonary Edema", "Left Heart Failure", "AFib Ablation"], innervation: "Right pulmonary autonomic plexus" },
};

export const VENOUS_STRUCTURES: AnatomyStructure[] = BASE_VENOUS_STRUCTURES.map((item) => {
  const extra = VENOUS_ENRICHMENT[item.id];
  return extra ? { ...item, ...extra } : item;
});
