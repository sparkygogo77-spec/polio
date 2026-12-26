import type { AnatomyStructure } from "../types.ts";

/**
 * Lymphatic & Immune System — Primary Lymphoid Organs, Major Collecting Ducts,
 * Regional Lymph Node Chains/Clusters, and Adult Red Bone Marrow Hubs
 * (18 standard adult human structures).
 *
 * Coordinate convention (Adult 1.75 m human standing upright, facing +Z):
 *   - Y: 0.00 (soles) to 1.75 (crown)
 *   - X: anatomical RIGHT = -X (viewer's left), anatomical LEFT = +X (viewer's right)
 *   - Z: anterior = +Z, posterior = -Z
 *
 * Pure TypeScript data module — zero DOM, window, or Three.js imports.
 */
export const LYMPHATIC_STRUCTURES: AnatomyStructure[] = [
  {
    id: "lymph-thymus",
    name: "Thymus Gland",
    latinName: "Thymus",
    system: "lymphatic",
    subsystem: "Primary Lymphoid Organ",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#4ade80",
    radiusMm: 12.5,
    points: [
      [-0.020, 1.372, 0.056],
      [-0.006, 1.352, 0.062],
      [0.010, 1.358, 0.060],
      [0.022, 1.370, 0.054],
      [0.004, 1.330, 0.058],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Trains immature bone-marrow precursors into self-tolerant T lymphocytes",
    whatItDoes:
      "Serves as the immune system's elite T-cell academy: immature lymphocyte recruits arriving from bone marrow pass strict positive and negative training tests here so they can recognize dangerous viruses and abnormal cells without attacking your own healthy tissues.",
    pathwaySummary:
      "Sits as a soft two-lobed gland high in the anterior superior mediastinum directly behind the manubrium of the sternum, in front of the aortic arch, left brachiocephalic vein, and upper pericardium.",
    connectedTo: [
      "lymph-marrow-sternal",
      "lymph-mediastinal-hilar",
      "vein-brachiocephalic-left",
      "art-aorta-arch",
      "resp-trachea",
    ],
    clinicalRelevance:
      "Most active during infancy and childhood, the thymus gradually shrinks and replaces much of its bulk with fat after puberty (involution) while continuing to maintain a long-lived repertoire of mature T cells throughout adulthood. Abnormal thymic enlargement is linked to myasthenia gravis.",
    clinicalImpact:
      "Congenital absence or early loss prevents T-cell maturation and severely weakens antiviral immunity; in adults, an enlarged thymic mass can crowd nearby chest veins or trigger autoimmune muscle weakness.",
    funFact:
      "Over 95% of trainee T cells entering the thymus never graduate—strict quality control eliminates any cell that either ignores real threats or reacts too aggressively against your own body.",
    researchSectionId: "lymphatic-immune-system",
    sources: [
      {
        title: "21.1 Anatomy of the Lymphatic and Immune Systems",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/21-1-anatomy-of-the-lymphatic-and-immune-systems",
        note: "Covers primary lymphoid organs (red bone marrow and thymus) and T-cell maturation.",
      },
      {
        title: "The Thymus",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/thorax/organs/thymus/",
        note: "Details anterior superior mediastinal relations and involution.",
      },
    ],
    organShape: {
      kind: "thymus",
      center: [0.0, 1.354, 0.058],
      scale: [0.028, 0.028, 0.014],
    },
  },
  {
    id: "lymph-cisterna-chyli",
    name: "Cisterna Chyli",
    latinName: "Cisterna chyli",
    system: "lymphatic",
    subsystem: "Central Lymphatic Reservoir",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#84cc16",
    radiusMm: 7.5,
    points: [
      [-0.004, 1.064, -0.034],
      [-0.002, 1.080, -0.036],
      [-0.002, 1.096, -0.036],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Collects ~2–3 L/day lower-body lymph & milky fat-rich intestinal chyle",
    whatItDoes:
      "Acts as the central collection tank of the lower body's lymphatic network, pooling clear tissue fluid rising from both legs and the pelvis together with milky, fat-rich chyle absorbed from the small intestine before launching it upward through the thoracic duct.",
    pathwaySummary:
      "Forms a dilated ~5 cm sac at vertebral levels L1–L2 (Y=1.08 m) directly in front of the lumbar spine, tucked immediately behind and slightly right of the abdominal aorta beneath the right diaphragmatic crus.",
    connectedTo: [
      "lymph-thoracic-duct",
      "lymph-mesenteric",
      "lymph-para-aortic",
      "art-aorta-abdominal",
      "organ-spine",
    ],
    clinicalRelevance:
      "After a rich meal, fluid passing through the cisterna chyli turns opaque white with tiny dietary fat droplets (chylomicrons). Deep abdominal surgery or trauma injuring this sac can leak milky lymph fluid into the belly (chylous ascites).",
    clinicalImpact:
      "Injury or blockage backs lymphatic fluid up into the legs, pelvis, and bowel wall—causing swelling, abdominal milky fluid buildup, and poor absorption of dietary fats and fat-soluble vitamins.",
    funFact:
      "Its name literally translates to 'juice tank'—because ancient anatomists opening the abdomen after a meal noticed this tiny retroperitoneal pouch glowing milky white with absorbed dietary fats.",
    researchSectionId: "lymphatic-immune-system",
    sources: [
      {
        title: "21.1 Anatomy of the Lymphatic and Immune Systems",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/21-1-anatomy-of-the-lymphatic-and-immune-systems",
        note: "Covers lumbar and intestinal trunk convergence into the cisterna chyli.",
      },
      {
        title: "Lymphatics of the Thorax",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/thorax/vessels/lymphatics/",
        note: "Details L1–L2 origin of the cisterna chyli and transition into thoracic duct.",
      },
    ],
  },
  {
    id: "lymph-thoracic-duct",
    name: "Thoracic Duct",
    latinName: "Ductus thoracicus",
    system: "lymphatic",
    subsystem: "Major Lymphatic Collecting Duct",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#84cc16",
    radiusMm: 3.4,
    points: [
      [-0.002, 1.096, -0.036],
      [-0.004, 1.158, -0.036],
      [-0.004, 1.225, -0.036],
      [-0.002, 1.285, -0.034],
      [0.010, 1.325, -0.026],
      [0.024, 1.366, -0.014],
      [0.040, 1.394, 0.004],
      [0.050, 1.385, 0.020],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "~1–2 mL/min resting (~2–3 L/day returned to left subclavian/jugular junction)",
    whatItDoes:
      "Serves as the body's grand lymphatic highway—returning recycled tissue fluid, leaked plasma proteins, immune lymphocytes, and absorbed gut fats from roughly three-quarters of the entire human body (both legs, abdomen, left chest, left arm, and left head/neck) smoothly back into the venous bloodstream.",
    pathwaySummary:
      "Ascends from the cisterna chyli through the diaphragm's aortic hiatus (T12) between the aorta and azygos vein, crosses obliquely behind the esophagus from right to left around T5, climbs into the root of the left neck, and arches forward to empty via a one-way valve straight into the left venous angle (junction of left internal jugular and left subclavian veins).",
    connectedTo: [
      "lymph-cisterna-chyli",
      "vein-brachiocephalic-left",
      "vein-jugular-int-left",
      "vein-subclavian-left",
      "lymph-mediastinal-hilar",
      "lymph-cervical-left",
      "lymph-axillary-left",
      "art-aorta-thoracic",
    ],
    clinicalRelevance:
      "Because it climbs right behind the esophagus and arches at the base of the left neck, chest surgery or left-sided neck procedures can nick it and cause milky chyle to pool inside the pleural cavity (chylothorax). A single enlarged lymph node right at its left-collarbone endpoint (Virchow's node) is a famous warning sign of abdominal disease.",
    clinicalImpact:
      "A tear or blockage leaks liters of protein- and fat-rich lymph into the chest—compressing the lung, depleting circulating immune cells, and causing severe malnutrition and swelling if not sealed.",
    funFact:
      "Your lymphatic system has no beating heart of its own—fluid rises all the way up this 40 cm vertical duct thanks to tiny one-way pocket valves, pulsing neighboring arteries, and negative chest suction every time you breathe in.",
    researchSectionId: "lymphatic-immune-system",
    sources: [
      {
        title: "21.1 Anatomy of the Lymphatic and Immune Systems",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/21-1-anatomy-of-the-lymphatic-and-immune-systems",
        note: "Explains asymmetric 75% body drainage into the left subclavian-jugular junction.",
      },
      {
        title: "Lymphatics of the Thorax",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/thorax/vessels/lymphatics/",
        note: "Traces the T12 hiatus, T5 midline crossing, and left venous angle drainage.",
      },
      {
        title: "Lymphatic Diseases",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/lymphaticdiseases.html",
        note: "Plain-English overview of lymphatic flow and obstruction.",
      },
    ],
  },
  {
    id: "lymph-right-duct",
    name: "Right Lymphatic Duct",
    latinName: "Ductus lymphaticus dexter",
    system: "lymphatic",
    subsystem: "Major Lymphatic Collecting Duct",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#84cc16",
    radiusMm: 3.0,
    points: [
      [-0.068, 1.404, 0.018],
      [-0.056, 1.396, 0.020],
      [-0.042, 1.385, 0.022],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Returns ~25% of body lymph (right upper quadrant) into right venous angle",
    whatItDoes:
      "Collects filtered lymph exclusively from the upper-right quarter of the body—the right half of the head and neck, right arm, and right side of the chest—and returns it seamlessly back into systemic venous circulation.",
    pathwaySummary:
      "Forms a short ~1–2 cm collecting trunk at the root of the right neck where the right jugular, right subclavian, and right bronchomediastinal lymphatic trunks converge, emptying through a one-way valve into the junction of the right internal jugular and right subclavian veins.",
    connectedTo: [
      "vein-brachiocephalic-right",
      "vein-jugular-int-right",
      "vein-subclavian-right",
      "lymph-cervical-right",
      "lymph-axillary-right",
      "lymph-mediastinal-hilar",
    ],
    clinicalRelevance:
      "Unlike the thoracic duct, the right lymphatic duct carries clear watery lymph rather than milky gut fat—and in some healthy adults its three feeding trunks simply enter the right venous angle separately right next to each other.",
    clinicalImpact:
      "Blockage or surgical disruption slows fluid drainage from the right arm, right chest wall, or right neck, leading to localized tissue swelling (lymphedema) and slower clearing of local inflammation.",
    funFact:
      "The human lymphatic drainage map is strikingly lopsided: the right duct handles just the top-right quarter of your body, leaving the thoracic duct on the left to drain the other three-quarters.",
    researchSectionId: "lymphatic-immune-system",
    sources: [
      {
        title: "21.1 Anatomy of the Lymphatic and Immune Systems",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/21-1-anatomy-of-the-lymphatic-and-immune-systems",
        note: "Contrasts right lymphatic duct vs. thoracic duct drainage territories.",
      },
      {
        title: "Lymphatics of the Thorax",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/thorax/vessels/lymphatics/",
        note: "Covers the right jugular, subclavian, and bronchomediastinal convergence.",
      },
    ],
  },
  {
    id: "lymph-tonsils-waldeyer",
    name: "Tonsils & Pharyngeal Lymphoid Ring",
    latinName: "Anulus lymphoideus pharyngis (tonsillae)",
    system: "lymphatic",
    subsystem: "Mucosal Immune Defense",
    region: "head_neck",
    layerDepth: 3,
    shapeKind: "node_chain",
    color: "#a3e635",
    radiusMm: 7.0,
    points: [
      [-0.020, 1.564, 0.020],
      [-0.012, 1.578, 0.012],
      [0.0, 1.584, 0.010],
      [0.012, 1.578, 0.012],
      [0.020, 1.564, 0.020],
      [0.0, 1.552, 0.024],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Continuous mucosal sampling of inhaled & swallowed antigens",
    whatItDoes:
      "Forms a protective sentry circle (Waldeyer's ring) of lymphoid tissue—palatine tonsils on the sides, pharyngeal adenoid on the roof, and lingual tonsil at the tongue base—that intentionally samples airborne and swallowed microbes inside surface crypts to train fast B-cell and T-cell defenses.",
    pathwaySummary:
      "Encircles the posterior junction where the nasal and oral cavities open into the pharynx, draining efferent lymph straight into the deep cervical lymph node chains on both sides of the neck.",
    connectedTo: [
      "resp-nasal-cavity",
      "resp-pharynx",
      "dig-oral-cavity",
      "lymph-cervical-left",
      "lymph-cervical-right",
    ],
    clinicalRelevance:
      "When fighting strep throat or viral colds, the palatine tonsils visibly swell and redden (tonsillitis). Chronic enlargement in children or adults can narrow the throat passage and contribute to nighttime snoring or sleep apnea.",
    clinicalImpact:
      "Severe swelling causes painful swallowing, muffled speech, and narrowed airway breathing—or deep throat abscesses if infection spreads behind the tonsil capsule.",
    funFact:
      "Unlike deep lymph nodes that wait for fluid to arrive through vessels, tonsils sit right out in the open throat with tiny pitted pockets built specifically to catch passing germs and introduce them to immune cells.",
    researchSectionId: "lymphatic-immune-system",
    sources: [
      {
        title: "21.1 Anatomy of the Lymphatic and Immune Systems",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/21-1-anatomy-of-the-lymphatic-and-immune-systems",
        note: "Covers tonsillar crypts and mucosa-associated lymphoid tissue (MALT).",
      },
      {
        title: "Tonsillitis",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/tonsillitis.html",
        note: "Plain-language guide to tonsil swelling, infection, and throat defense.",
      },
    ],
  },
  {
    id: "lymph-cervical-left",
    name: "Left Cervical Lymph Node Chain",
    latinName: "Nodi lymphoidei cervicales sinistri",
    system: "lymphatic",
    subsystem: "Head & Neck Lymph Nodes",
    region: "head_neck",
    layerDepth: 3,
    shapeKind: "node_chain",
    color: "#22c55e",
    radiusMm: 5.8,
    points: [
      [0.056, 1.528, 0.016],
      [0.058, 1.498, 0.016],
      [0.056, 1.464, 0.018],
      [0.054, 1.428, 0.020],
      [0.050, 1.396, 0.020],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Multi-stage filtration down left neck into left jugular trunk & thoracic duct",
    whatItDoes:
      "Filters lymph draining from the left scalp, ear, sinuses, teeth, tonsils, throat, and thyroid through dozens of bean-shaped immune checkpoints packed with macrophages and lymphocytes that trap microbes and launch tailored antibody responses.",
    pathwaySummary:
      "Descends vertically along the left internal and external jugular veins beneath and beside the sternocleidomastoid muscle from under the jaw angle down to the supraclavicular hollow, emptying into the thoracic duct.",
    connectedTo: [
      "lymph-tonsils-waldeyer",
      "dig-salivary-parotid-left",
      "resp-larynx",
      "lymph-thoracic-duct",
      "vein-jugular-int-left",
    ],
    clinicalRelevance:
      "Roughly one-third of all lymph nodes in the entire human body live in the head and neck—making tender, swollen 'glands' under the left jaw one of the earliest physical signs of a dental infection, earache, or sore throat.",
    clinicalImpact:
      "Acute infection swells these nodes into tender pea- to grape-sized lumps as immune cells rapidly multiply; chronic obstruction or surgical removal can cause localized neck or facial puffiness.",
    funFact:
      "When doctors feel your neck during a checkup, they aren't feeling saliva glands—they are checking whether these bean-sized lymph filters have temporarily ramped up immune-cell production.",
    researchSectionId: "lymphatic-immune-system",
    sources: [
      {
        title: "Lymphatic Drainage of the Head and Neck",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/neck/vessels/lymphatics/",
        note: "Maps superficial and deep cervical lymph node chains along the IJV.",
      },
      {
        title: "21.1 Anatomy of the Lymphatic and Immune Systems",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/21-1-anatomy-of-the-lymphatic-and-immune-systems",
        note: "Describes lymph node germinal centers and immune filtration.",
      },
    ],
  },
  {
    id: "lymph-cervical-right",
    name: "Right Cervical Lymph Node Chain",
    latinName: "Nodi lymphoidei cervicales dextri",
    system: "lymphatic",
    subsystem: "Head & Neck Lymph Nodes",
    region: "head_neck",
    layerDepth: 3,
    shapeKind: "node_chain",
    color: "#22c55e",
    radiusMm: 5.8,
    points: [
      [-0.056, 1.528, 0.016],
      [-0.058, 1.498, 0.016],
      [-0.056, 1.464, 0.018],
      [-0.054, 1.428, 0.020],
      [-0.048, 1.396, 0.022],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Multi-stage filtration down right neck into right lymphatic duct",
    whatItDoes:
      "Screens lymph flowing downward from the right side of the face, scalp, teeth, nasal sinuses, tonsils, and pharynx—clearing cellular debris and pathogens before clean fluid re-enters the bloodstream at the right venous angle.",
    pathwaySummary:
      "Tracks down the right side of the neck tightly paired along the right internal jugular vein from the right mandibular angle to the supraclavicular fossa, uniting into the right jugular trunk feeding the right lymphatic duct.",
    connectedTo: [
      "lymph-tonsils-waldeyer",
      "dig-salivary-parotid-right",
      "resp-larynx",
      "lymph-right-duct",
      "vein-jugular-int-right",
    ],
    clinicalRelevance:
      "Clinicians evaluate cervical node size, softness, and tenderness: soft, movable, slightly tender nodes usually reflect a healthy immune response to an everyday cold or throat infection, while persistently firm, painless enlargement prompts closer evaluation.",
    clinicalImpact:
      "Infection causes painful swelling along the right neck; blocking or removing these drainage nodes slows clearance of head-and-neck interstitial fluid and lowers local immune surveillance.",
    funFact:
      "Inside every single cervical lymph node, multiple incoming vessels funnel fluid into a tight maze with fewer exits—deliberately slowing lymph to a crawl so immune cells have plenty of time to inspect every drop.",
    researchSectionId: "lymphatic-immune-system",
    sources: [
      {
        title: "Lymphatic Drainage of the Head and Neck",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/neck/vessels/lymphatics/",
        note: "Details deep cervical chain and right jugular trunk outflow.",
      },
      {
        title: "Immune System and Disorders",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/immunesystemanddisorders.html",
        note: "Plain-English guide to lymph nodes and immune surveillance.",
      },
    ],
  },
  {
    id: "lymph-axillary-left",
    name: "Left Axillary Lymph Node Cluster",
    latinName: "Nodi lymphoidei axillares sinistri",
    system: "lymphatic",
    subsystem: "Upper Limb & Chest Wall Nodes",
    region: "upper_limb",
    layerDepth: 3,
    shapeKind: "node_chain",
    color: "#22c55e",
    radiusMm: 6.5,
    points: [
      [0.214, 1.338, 0.012],
      [0.194, 1.368, 0.018],
      [0.168, 1.394, 0.022],
      [0.132, 1.404, 0.024],
      [0.088, 1.398, 0.024],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Filters left arm, hand & upper chest wall lymph toward thoracic duct",
    whatItDoes:
      "Forms a 20–40 node immune gateway tucked inside the left armpit that filters all tissue fluid returning from the left hand, forearm, upper arm, shoulder, and left upper chest wall before feeding the left subclavian lymphatic trunk.",
    pathwaySummary:
      "Arranged in five anatomically staged groups (lateral, pectoral, subscapular, central, and apical) hugging the left axillary vein from the inner upper arm medially beneath the clavicle toward the thoracic duct.",
    connectedTo: [
      "lymph-thoracic-duct",
      "vein-subclavian-left",
      "vein-brachial-left",
      "art-subclavian-left",
    ],
    clinicalRelevance:
      "A scratch on the left hand, a vaccine injection in the left shoulder, or chest-wall inflammation commonly makes left axillary nodes temporarily swell as immune cells mobilize. Surgical dissection of these nodes can impair arm fluid drainage and cause arm lymphedema.",
    clinicalImpact:
      "Blockage or removal of axillary lymph nodes traps interstitial fluid inside the left arm, producing chronic heavy limb swelling (lymphedema) and raising skin infection risk.",
    funFact:
      "After a routine vaccination in your upper arm, antigen-carrying dendritic cells sprint straight into these axillary nodes within hours to train fresh antibody-producing B cells.",
    researchSectionId: "lymphatic-immune-system",
    sources: [
      {
        title: "Lymphatics of the Upper Limb",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/upper-limb/vessels/lymphatics/",
        note: "Maps all five axillary node groups and subclavian trunk drainage.",
      },
      {
        title: "Lymphedema",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/lymphedema.html",
        note: "Plain-English guide to lymphatic blockage and limb swelling.",
      },
    ],
  },
  {
    id: "lymph-axillary-right",
    name: "Right Axillary Lymph Node Cluster",
    latinName: "Nodi lymphoidei axillares dextri",
    system: "lymphatic",
    subsystem: "Upper Limb & Chest Wall Nodes",
    region: "upper_limb",
    layerDepth: 3,
    shapeKind: "node_chain",
    color: "#22c55e",
    radiusMm: 6.5,
    points: [
      [-0.214, 1.338, 0.012],
      [-0.194, 1.368, 0.018],
      [-0.168, 1.394, 0.022],
      [-0.132, 1.404, 0.024],
      [-0.088, 1.398, 0.024],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Filters right arm, hand & upper chest wall lymph toward right lymphatic duct",
    whatItDoes:
      "Screens returning tissue fluid from the entire right upper limb, shoulder girdle, and right chest wall across five interconnected axillary node stations—catching bacteria from cuts and returning balanced fluid volume via the right subclavian trunk.",
    pathwaySummary:
      "Clusters inside the adipose pad of the right axilla along the right axillary vein, stepping sequentially from peripheral arm and chest groups inward to apical nodes feeding the right lymphatic duct.",
    connectedTo: [
      "lymph-right-duct",
      "vein-subclavian-right",
      "vein-brachial-right",
      "art-subclavian-right",
    ],
    clinicalRelevance:
      "Sentinel node mapping identifies the exact first axillary node receiving fluid from a chest-wall or upper-limb zone, allowing modern surgeons to check immune spread accurately while sparing healthy surrounding nodes.",
    clinicalImpact:
      "Obstruction or extensive surgical loss interrupts right-arm lymph outflow, causing persistent tight swelling, aching heaviness, and vulnerability to cellulitis skin infections.",
    funFact:
      "Everyday arm swinging and finger gripping gently pump lymph upward through valved upper-limb vessels straight into these armpit checkpoints—which is why gentle movement helps reduce mild hand puffiness.",
    researchSectionId: "lymphatic-immune-system",
    sources: [
      {
        title: "Lymphatics of the Upper Limb",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/upper-limb/vessels/lymphatics/",
        note: "Details axillary node drainage into the right lymphatic duct.",
      },
      {
        title: "Lymphedema",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/lymphedema.html",
        note: "Explains causes and management of axillary lymphatic blockage.",
      },
    ],
  },
  {
    id: "lymph-mediastinal-hilar",
    name: "Mediastinal & Pulmonary Hilar Lymph Nodes",
    latinName: "Nodi lymphoidei mediastinales et tracheobronchiales",
    system: "lymphatic",
    subsystem: "Thoracic Lymph Nodes",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "node_chain",
    color: "#4ade80",
    radiusMm: 6.2,
    points: [
      [-0.062, 1.304, 0.006],
      [-0.028, 1.328, 0.010],
      [0.0, 1.342, 0.010],
      [0.028, 1.328, 0.010],
      [0.062, 1.304, 0.006],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Continuous clearing of lung interstitial fluid & inhaled dust particles",
    whatItDoes:
      "Keeps the delicate air sacs of both lungs dry and clean by draining excess capillary fluid from lung tissue while trapping inhaled smoke, dust, and airborne microbes swept back from the alveoli by lung macrophages.",
    pathwaySummary:
      "Clustered tightly at both right and left lung roots (hilar nodes), nested beneath the tracheal carina (subcarinal nodes), and climbing alongside the trachea and great vessels into the bronchomediastinal trunks feeding the thoracic and right lymphatic ducts.",
    connectedTo: [
      "resp-carina",
      "resp-trachea",
      "organ-lung-left",
      "organ-lung-right",
      "lymph-thymus",
      "lymph-thoracic-duct",
      "lymph-right-duct",
    ],
    clinicalRelevance:
      "In city dwellers and smokers, these nodes gradually darken from trapped carbon specks cleared out of the lungs. Markedly enlarged hilar or mediastinal nodes on chest scans are a key diagnostic clue to lung infections, sarcoidosis, or lymphoma.",
    clinicalImpact:
      "Severe enlargement can press against the neighboring bronchi, superior vena cava, or recurrent laryngeal nerve (causing coughing, facial swelling, or hoarseness), while blocked lung lymph drainage promotes fluid buildup in the chest.",
    funFact:
      "Your lungs' lymphatic sweepers work so continuously that healthy alveoli stay virtually bone-dry even though paper-thin blood vessels wrap every single air sac.",
    researchSectionId: "lymphatic-immune-system",
    sources: [
      {
        title: "Lymphatics of the Thorax",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/thorax/vessels/lymphatics/",
        note: "Covers pulmonary, hilar, tracheobronchial, and mediastinal node stations.",
      },
      {
        title: "21.1 Anatomy of the Lymphatic and Immune Systems",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/21-1-anatomy-of-the-lymphatic-and-immune-systems",
        note: "Overview of regional visceral lymph drainage and filtration.",
      },
    ],
  },
  {
    id: "lymph-mesenteric",
    name: "Mesenteric Lymph Nodes & Intestinal Lacteals",
    latinName: "Nodi lymphoidei mesenterici",
    system: "lymphatic",
    subsystem: "Abdominal Visceral Lymphatics",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "node_chain",
    color: "#a3e635",
    radiusMm: 6.5,
    points: [
      [-0.032, 1.008, 0.038],
      [-0.012, 1.032, 0.036],
      [0.014, 1.048, 0.028],
      [0.008, 1.068, 0.008],
      [-0.002, 1.080, -0.032],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Transports dietary fats (chyle) & screens gut microbes into cisterna chyli",
    whatItDoes:
      "Performs two vital abdominal roles: specialized intestinal lymph capillaries (lacteals) absorb long-chain dietary fats and fat-soluble vitamins too large to enter regular blood capillaries, while over 100 mesenteric lymph nodes inspect gut-derived fluid for invading foodborne pathogens before it reaches systemic circulation.",
    pathwaySummary:
      "Fans broadly through the double-layered mesentery supporting the jejunum, ileum, and colon alongside branches of the superior mesenteric artery, converging upward via the intestinal lymphatic trunk directly into the cisterna chyli.",
    connectedTo: [
      "lymph-cisterna-chyli",
      "dig-jejunum",
      "dig-ileum",
      "dig-cecum-appendix",
      "art-mesenteric-superior",
    ],
    clinicalRelevance:
      "Viral stomach or respiratory infections in children and young adults frequently inflame these nodes (mesenteric adenitis), producing sharp right-lower-abdominal pain that closely mimics appendicitis before resolving on its own.",
    clinicalImpact:
      "Inflammation causes tender mid- and right-lower-belly pain, while blockage of intestinal lacteals prevents dietary fat absorption and leaks protein back into the gut or belly.",
    funFact:
      "Because dietary fats ride these mesenteric lymphatics straight to the cisterna chyli and thoracic duct, fats from your meal actually bypass the liver on their first lap and pour straight into your left collarbone vein.",
    researchSectionId: "lymphatic-immune-system",
    sources: [
      {
        title: "21.1 Anatomy of the Lymphatic and Immune Systems",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/21-1-anatomy-of-the-lymphatic-and-immune-systems",
        note: "Covers intestinal lacteals, chyle transport, and mesenteric nodes.",
      },
      {
        title: "Lymphatic Diseases",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/lymphaticdiseases.html",
        note: "Overview of lymphadenitis and lymphatic transport disorders.",
      },
    ],
  },
  {
    id: "lymph-para-aortic",
    name: "Para-Aortic (Lumbar) Lymph Nodes",
    latinName: "Nodi lymphoidei lumbales (paraaortici)",
    system: "lymphatic",
    subsystem: "Abdominal Retroperitoneal Nodes",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "node_chain",
    color: "#22c55e",
    radiusMm: 6.2,
    points: [
      [0.0, 0.996, -0.026],
      [-0.006, 1.022, -0.030],
      [0.004, 1.048, -0.032],
      [-0.002, 1.074, -0.034],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Funneling hub linking legs, pelvis & kidneys into the cisterna chyli",
    whatItDoes:
      "Serves as the deep retroperitoneal filter station collecting lymph from both iliac chains (draining the entire lower limbs and pelvis) as well as directly from the kidneys, adrenal glands, and posterior abdominal wall before delivering clean fluid into the cisterna chyli.",
    pathwaySummary:
      "Stacks vertically along both sides and the front of the abdominal aorta and inferior vena cava from the L4 aortic bifurcation upward to L1–L2, merging into paired left and right lumbar lymphatic trunks.",
    connectedTo: [
      "lymph-cisterna-chyli",
      "lymph-iliac-left",
      "lymph-iliac-right",
      "art-aorta-abdominal",
      "vein-ivc",
      "organ-kidney-left",
      "organ-kidney-right",
      "dig-spleen",
    ],
    clinicalRelevance:
      "Because they sit deep behind the abdominal organs hugging the spine and aorta, enlarged para-aortic nodes cannot be felt easily on routine exam and are evaluated primarily via abdominal CT or ultrasound imaging.",
    clinicalImpact:
      "Severe enlargement or scarring here can choke lymphatic return from both legs at once (bilateral lower-body swelling) or press on adjacent ureters and great abdominal vessels.",
    funFact:
      "Every drop of interstitial fluid recycled from your toes has to clear at least three sequential checkpoints—inguinal, iliac, and finally these para-aortic nodes—before ever reaching the thoracic duct.",
    researchSectionId: "lymphatic-immune-system",
    sources: [
      {
        title: "21.1 Anatomy of the Lymphatic and Immune Systems",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/21-1-anatomy-of-the-lymphatic-and-immune-systems",
        note: "Covers lumbar lymphatic trunks draining pelvis, kidneys, and lower limbs.",
      },
      {
        title: "Lymphatics of the Lower Limb",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/lower-limb/vessels/lymphatics/",
        note: "Traces upward progression from inguinal to iliac and para-aortic nodes.",
      },
    ],
  },
  {
    id: "lymph-iliac-left",
    name: "Left Iliac Lymph Node Chain",
    latinName: "Nodi lymphoidei iliaci sinistri",
    system: "lymphatic",
    subsystem: "Pelvic Lymph Nodes",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "node_chain",
    color: "#22c55e",
    radiusMm: 5.5,
    points: [
      [0.086, 0.892, 0.024],
      [0.068, 0.924, 0.010],
      [0.044, 0.956, -0.006],
      [0.016, 0.992, -0.022],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Relays left leg & left pelvic visceral lymph upward to para-aortic nodes",
    whatItDoes:
      "Bridges the groin and lower abdomen along the left pelvic brim, receiving filtered fluid from the left inguinal cluster plus deep pelvic organs (left half of bladder and lower bowel) and steering it cleanly upward into the para-aortic lumbar chain.",
    pathwaySummary:
      "Tracks obliquely upward and inward along the left external, internal, and common iliac blood vessels from behind the left inguinal ligament up to the L4–L5 spine.",
    connectedTo: [
      "lymph-inguinal-left",
      "lymph-para-aortic",
      "art-iliac-left",
      "vein-iliac-left",
      "dig-colon-sigmoid",
      "urin-bladder",
    ],
    clinicalRelevance:
      "Pelvic surgery, radiation, or chronic inflammation along the iliac chains can narrow pelvic lymphatic channels and contribute to stubborn unilateral swelling of the left thigh and calf.",
    clinicalImpact:
      "Obstruction along this chain slows lymph clearance from the entire left leg and pelvis, causing progressive leg heaviness, swelling, and skin tightness.",
    funFact:
      "Just like deep veins, pelvic lymphatic channels hug the pulsing iliac arteries so every arterial heartbeat gently helps squeeze lymph uphill.",
    researchSectionId: "lymphatic-immune-system",
    sources: [
      {
        title: "Lymphatics of the Lower Limb",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/lower-limb/vessels/lymphatics/",
        note: "Covers external and common iliac nodal continuation above the groin.",
      },
      {
        title: "21.1 Anatomy of the Lymphatic and Immune Systems",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/21-1-anatomy-of-the-lymphatic-and-immune-systems",
        note: "Explains deep pelvic lymph return into the lumbar trunks.",
      },
    ],
  },
  {
    id: "lymph-iliac-right",
    name: "Right Iliac Lymph Node Chain",
    latinName: "Nodi lymphoidei iliaci dextri",
    system: "lymphatic",
    subsystem: "Pelvic Lymph Nodes",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "node_chain",
    color: "#22c55e",
    radiusMm: 5.5,
    points: [
      [-0.086, 0.892, 0.024],
      [-0.068, 0.924, 0.010],
      [-0.044, 0.956, -0.006],
      [-0.016, 0.992, -0.022],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Relays right leg & right pelvic visceral lymph upward to para-aortic nodes",
    whatItDoes:
      "Filters and channels upward-moving lymph from the right groin, right lower limb, right lower abdominal wall, and right pelvic organs cleanly toward the lumbar para-aortic nodes.",
    pathwaySummary:
      "Climbs along the right pelvic wall wrapping the right external, internal, and common iliac arteries and veins from the right inguinal ligament up to the L4–L5 aortic bifurcation.",
    connectedTo: [
      "lymph-inguinal-right",
      "lymph-para-aortic",
      "art-iliac-right",
      "vein-iliac-right",
      "dig-cecum-appendix",
      "urin-bladder",
    ],
    clinicalRelevance:
      "Works in tandem with right pelvic veins to keep pelvic tissues free of excess fluid; physicians inspect these stations on pelvic imaging when evaluating lower-body infection or nodal swelling.",
    clinicalImpact:
      "Blockage or scarring impedes right lower-limb lymphatic drainage, causing gradual swelling of the right leg, ankle puffiness, and discomfort after long standing.",
    funFact:
      "Iliac lymph vessels are lined with microscopic contractile smooth-muscle segments (lymphangions) that actually beat gently like miniature tubular hearts several times per minute.",
    researchSectionId: "lymphatic-immune-system",
    sources: [
      {
        title: "Lymphatics of the Lower Limb",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/lower-limb/vessels/lymphatics/",
        note: "Details external, internal, and common iliac node groups.",
      },
      {
        title: "Lymphedema",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/lymphedema.html",
        note: "Plain-English overview of pelvic and leg lymphatic flow obstruction.",
      },
    ],
  },
  {
    id: "lymph-inguinal-left",
    name: "Left Inguinal Lymph Node Cluster",
    latinName: "Nodi lymphoidei inguinales sinistri",
    system: "lymphatic",
    subsystem: "Lower Limb Lymph Nodes",
    region: "lower_limb",
    layerDepth: 3,
    shapeKind: "node_chain",
    color: "#22c55e",
    radiusMm: 6.2,
    points: [
      [0.092, 0.822, 0.038],
      [0.092, 0.850, 0.038],
      [0.090, 0.874, 0.034],
      [0.086, 0.892, 0.024],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "First major groin checkpoint filtering left foot, calf, thigh & lower trunk",
    whatItDoes:
      "Acts as the frontline immune checkpoint for the entire left leg, foot, lower abdominal wall, and perineal skin—catching bacteria from foot blisters, scraped shins, or insect bites before infection can spread upward into the pelvis and bloodstream.",
    pathwaySummary:
      "Arranged in a T-shaped superficial cluster directly beneath the left groin skin around the top of the great saphenous vein, feeding inward through deep inguinal nodes beside the left femoral vein into the left external iliac chain.",
    connectedTo: [
      "lymph-iliac-left",
      "vein-femoral-left",
      "vein-saphenous-left",
      "art-femoral-left",
    ],
    clinicalRelevance:
      "Small, rubbery inguinal nodes are often subtly palpable even in completely healthy adults because feet and legs encounter everyday scrapes constantly. A deeper skin infection on the left foot (cellulitis) makes these nodes swell and turn tender rapidly.",
    clinicalImpact:
      "Swelling causes groin tenderness during walking; chronic damage or removal of inguinal nodes impairs drainage against gravity and commonly leads to persistent left-leg lymphedema.",
    funFact:
      "Remember the medical groin landmark 'NAVEL' from outer to inner? The final 'L' stands specifically for this lymphatic cluster sitting right on the inner side of the femoral vein.",
    researchSectionId: "lymphatic-immune-system",
    sources: [
      {
        title: "Lymphatics of the Lower Limb",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/lower-limb/vessels/lymphatics/",
        note: "Maps superficial horizontal/vertical and deep inguinal lymph node groups.",
      },
      {
        title: "Lymphatic Diseases",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/lymphaticdiseases.html",
        note: "Overview of reactive lymph node swelling and lymphatic infections.",
      },
    ],
  },
  {
    id: "lymph-inguinal-right",
    name: "Right Inguinal Lymph Node Cluster",
    latinName: "Nodi lymphoidei inguinales dextri",
    system: "lymphatic",
    subsystem: "Lower Limb Lymph Nodes",
    region: "lower_limb",
    layerDepth: 3,
    shapeKind: "node_chain",
    color: "#22c55e",
    radiusMm: 6.2,
    points: [
      [-0.092, 0.822, 0.038],
      [-0.092, 0.850, 0.038],
      [-0.090, 0.874, 0.034],
      [-0.086, 0.892, 0.024],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "First major groin checkpoint filtering right foot, calf, thigh & lower trunk",
    whatItDoes:
      "Filters returning interstitial fluid from the right foot, ankle, shin, thigh, buttock, and lower abdominal wall—using resident macrophages and lymphocytes to neutralize local microbes and keep tissue fluid balanced.",
    pathwaySummary:
      "Forms superficial nodes just below the right inguinal ligament around the saphenofemoral junction and deep nodes tucked inside the right femoral canal, passing filtered lymph straight up into the right iliac chain.",
    connectedTo: [
      "lymph-iliac-right",
      "vein-femoral-right",
      "vein-saphenous-right",
      "art-femoral-right",
    ],
    clinicalRelevance:
      "One landmark deep inguinal node sitting right inside the top of the femoral canal (Cloquet's node) guards the transition from thigh into pelvis and sits directly next to where femoral hernias can protrude.",
    clinicalImpact:
      "Local lower-leg infections swell these nodes into tender groin lumps, while obstruction or surgical disruption backs lymph fluid down into the right foot and calf.",
    funFact:
      "Your calf and thigh muscles don't just pump venous blood uphill—every step you take also squeezes leg lymphatic vessels upward straight toward these groin filter stations.",
    researchSectionId: "lymphatic-immune-system",
    sources: [
      {
        title: "Lymphatics of the Lower Limb",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/lower-limb/vessels/lymphatics/",
        note: "Covers superficial and deep inguinal nodes including Cloquet's node.",
      },
      {
        title: "Lymphedema",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/lymphedema.html",
        note: "Plain-language reference on lower-limb lymphatic drainage.",
      },
    ],
  },
  {
    id: "lymph-marrow-sternal",
    name: "Sternal Red Bone Marrow Hub",
    latinName: "Medulla ossium rubra sterni",
    system: "lymphatic",
    subsystem: "Primary Lymphoid & Hematopoietic Organ",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#65a30d",
    radiusMm: 10.5,
    points: [
      [0.0, 1.386, 0.072],
      [0.0, 1.342, 0.084],
      [0.0, 1.292, 0.086],
      [0.0, 1.242, 0.080],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Continuous hematopoiesis producing billions of blood & immune cells/day",
    whatItDoes:
      "Functions as a lifelong adult stem-cell factory sheltered inside the spongy core of the flat breastbone—continuously manufacturing oxygen-carrying red blood cells, clotting platelets, frontline innate white blood cells, maturing B lymphocytes, and precursor T cells destined for the thymus.",
    pathwaySummary:
      "Runs vertically down the midline inside the manubrium and body of the sternum directly anterior to the thymus, heart, and great vessels.",
    connectedTo: [
      "lymph-thymus",
      "organ-ribcage",
      "organ-heart",
    ],
    clinicalRelevance:
      "While long arm and leg bone shafts gradually shift to yellow fat-storing marrow in adulthood, the flat sternum retains vibrant active red marrow for life—making it one of the body's steady reserves of immune and blood stem cells.",
    clinicalImpact:
      "Bone-marrow suppression from toxins, radiation, or marrow disorders causes anemia (fatigue from low red cells), easy bruising (low platelets), and vulnerability to severe infections (low white cells).",
    funFact:
      "Across all your red bone marrow hubs combined, your body builds roughly 2 million brand-new red blood cells every single second—plus billions of fresh white blood cells daily.",
    researchSectionId: "lymphatic-immune-system",
    sources: [
      {
        title: "18.2 Production of the Formed Elements",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/18-2-production-of-the-formed-elements",
        note: "Covers adult red bone marrow sites (sternum, pelvis, ribs, vertebrae) and stem cells.",
      },
      {
        title: "Bone Marrow Diseases",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/bonemarrowdiseases.html",
        note: "Plain-English overview of bone marrow blood and immune-cell production.",
      },
    ],
  },
  {
    id: "lymph-marrow-pelvic",
    name: "Pelvic Iliac Red Bone Marrow Hub",
    latinName: "Medulla ossium rubra ossis ilii",
    system: "lymphatic",
    subsystem: "Primary Lymphoid & Hematopoietic Organ",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#65a30d",
    radiusMm: 12.0,
    points: [
      [-0.128, 0.992, -0.012],
      [-0.098, 0.976, -0.036],
      [0.0, 0.956, -0.052],
      [0.098, 0.976, -0.036],
      [0.128, 0.992, -0.012],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Largest adult hematopoietic hub (~40% of active red bone marrow output)",
    whatItDoes:
      "Serves as the adult body's single largest red bone marrow reservoir—cradled safely inside the broad winged iliac bones of the pelvis to generate massive daily waves of red blood cells, platelets, neutrophils, macrophages, and mature B lymphocytes.",
    pathwaySummary:
      "Spans across the thick spongy bone of the left and right iliac crests and posterior superior iliac spines flanking the sacrum, releasing newly minted blood and immune cells straight into rich pelvic venous sinusoids.",
    connectedTo: [
      "organ-spine",
      "lymph-iliac-left",
      "lymph-iliac-right",
      "vein-iliac-left",
      "vein-iliac-right",
    ],
    clinicalRelevance:
      "Because the posterior iliac crest sits spacious, rich in active red marrow, and safely away from vital organs, hematologists routinely use this exact spot for diagnostic bone-marrow biopsies and life-saving stem-cell harvests.",
    clinicalImpact:
      "Major pelvic fractures can cause heavy marrow bleeding, while systemic marrow failure impairs red-cell oxygen transport, clotting, and adaptive immune regeneration throughout the entire body.",
    funFact:
      "Even B lymphocytes are named 'B cells' in humans largely because they stay right inside the bone marrow to complete their entire maturation—whereas T cells travel up to the thymus.",
    researchSectionId: "lymphatic-immune-system",
    sources: [
      {
        title: "21.1 Anatomy of the Lymphatic and Immune Systems",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/21-1-anatomy-of-the-lymphatic-and-immune-systems",
        note: "Explains B-cell maturation in red bone marrow and primary lymphoid roles.",
      },
      {
        title: "Bone Marrow Diseases",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/bonemarrowdiseases.html",
        note: "Covers iliac crest marrow biopsy and adult blood-cell synthesis.",
      },
    ],
  },
];
