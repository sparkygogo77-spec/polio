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
export const VENOUS_STRUCTURES: AnatomyStructure[] = [
  {
    id: "vein-svc",
    name: "Superior Vena Cava",
    latinName: "Vena cava superior",
    system: "venous",
    subsystem: "Great Systemic Veins",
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
        url: "https://www.ncbi.nlm.nih.gov/books/NBK535400/",
      },
      {
        title: "Circulatory Pathways — Superior Vena Cava",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-5-circulatory-pathways",
      },
      {
        title: "The Superior Vena Cava",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/thorax/vessels/venous-drainage/",
      },
    ],
  },
  {
    id: "vein-ivc",
    name: "Inferior Vena Cava",
    latinName: "Vena cava inferior",
    system: "venous",
    subsystem: "Great Systemic Veins",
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
    subsystem: "Cerebral Venous System",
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
        url: "https://www.ncbi.nlm.nih.gov/books/NBK546664/",
      },
      {
        title: "The Dural Venous Sinuses",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/head/vessels/dural-venous-sinuses/",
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
        title: "Anatomy, Head and Neck, External Jugular Vein",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK554471/",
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
        title: "Anatomy, Head and Neck, External Jugular Vein",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK554471/",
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
    subsystem: "Great Systemic Veins",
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
        title: "Anatomy, Thorax, Brachiocephalic Vein",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK539887/",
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
    subsystem: "Great Systemic Veins",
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
        title: "Anatomy, Thorax, Brachiocephalic Vein",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK539887/",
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
    subsystem: "Upper Limb Veins",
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
        title: "Anatomy, Thorax, Subclavian Vein",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK537067/",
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
    subsystem: "Upper Limb Veins",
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
        title: "Anatomy, Thorax, Subclavian Vein",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK537067/",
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
    subsystem: "Upper Limb Veins",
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
    subsystem: "Upper Limb Veins",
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
        title: "Anatomy, Shoulder and Upper Limb, Cephalic Vein",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK535361/",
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
        title: "Anatomy, Shoulder and Upper Limb, Cephalic Vein",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK535361/",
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
    subsystem: "Hepatic Portal System",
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
    subsystem: "Hepatic Portal System",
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
    subsystem: "Abdominal Visceral Veins",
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
        title: "Anatomy, Abdomen and Pelvis: Renal Vein",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK534252/",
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
    subsystem: "Abdominal Visceral Veins",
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
        title: "Anatomy, Abdomen and Pelvis: Renal Vein",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK534252/",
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
    subsystem: "Pelvic & Lower Limb Veins",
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
        title: "Anatomy, Abdomen and Pelvis, Iliac Veins",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK539886/",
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
    subsystem: "Pelvic & Lower Limb Veins",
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
        title: "Anatomy, Abdomen and Pelvis, Iliac Veins",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK539886/",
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
    subsystem: "Deep Lower Limb Veins",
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
        title: "Anatomy, Abdomen and Pelvis: Femoral Vein",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK554534/",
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
    subsystem: "Deep Lower Limb Veins",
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
        title: "Anatomy, Abdomen and Pelvis: Femoral Vein",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK554534/",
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
        title: "Anatomy, Bony Pelvis and Lower Limb: Saphenous Vein",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK554443/",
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
        title: "Anatomy, Bony Pelvis and Lower Limb: Saphenous Vein",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK554443/",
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
    subsystem: "Deep Lower Limb Veins",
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
    subsystem: "Deep Lower Limb Veins",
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
    subsystem: "Pulmonary Circuit",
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
        title: "Anatomy, Thorax, Pulmonary Veins",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK534822/",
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
    subsystem: "Pulmonary Circuit",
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
        title: "Anatomy, Thorax, Pulmonary Veins",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK534822/",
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
];
