import type { AnatomyStructure } from "../types.ts";

/**
 * Lymphatic & Immune System — Primary Lymphoid Organs (Thymus Cortex/Medulla,
 * Sternal/Pelvic/Femoral Red Bone Marrow), Secondary Organs (Spleen Red/White Pulp,
 * Waldeyer's Ring Tonsils, Peyer's Patches/GALT), Major Collecting Ducts, and
 * Full Regional Lymph Node Chains (40 standard adult human structures).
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
    subsystem: "Primary Lymphoid Organs",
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
      "lymph-thymus-cortex",
      "lymph-thymus-medulla",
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
    researchKey: "thymus-gland",
    histology:
      "Bilobed fibrous capsule sending septa into lobules containing dark basophilic cortex (immature thymocytes) and pale eosinophilic medulla (mature T cells + Hassall's corpuscles) over epithelial reticular cells.",
    biologyTopics: ["T-cell positive & negative selection", "Blood-thymus barrier", "Pubertal fatty involution", "Myasthenia gravis thymoma"],
    bloodSupply: "Internal thoracic and inferior thyroid arterial branches; thymic veins drain to left brachiocephalic vein.",
    innervation: "Autonomic fibers from vagus (CN X) and cervical sympathetic chain.",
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
    id: "lymph-thymus-cortex",
    name: "Thymus Cortex (Positive Selection Zone)",
    latinName: "Cortex thymi",
    system: "lymphatic",
    subsystem: "Primary Lymphoid Organs",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#22c55e",
    radiusMm: 8.5,
    points: [
      [-0.018, 1.366, 0.060],
      [0.018, 1.366, 0.060],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Shielded by blood-thymus barrier while screening MHC recognition",
    whatItDoes:
      "Densely packed outer training ring where bone-marrow-derived double-positive thymocytes proliferate rapidly and undergo positive selection—proving their T-cell receptors can recognize your own MHC protein billboards before advancing inward.",
    pathwaySummary:
      "Forms the dark-staining outer rind of each thymic lobule directly beneath the fibrous capsule behind the sternal manubrium.",
    connectedTo: ["lymph-thymus", "lymph-thymus-medulla", "lymph-marrow-sternal"],
    clinicalRelevance:
      "An airtight blood-thymus capillary barrier prevents stray bloodstream antigens from prematurely triggering or confusing developing thymocytes during positive selection.",
    clinicalImpact:
      "Failure of cortical selection leaves mature T cells blind to infected host cells, producing severe combined-type immune vulnerability.",
    funFact:
      "The thymus cortex is the ONLY place in your body where developing white blood cells sit isolated behind a tight blood-tissue fortress almost as strict as the blood-brain barrier!",
    researchSectionId: "lymphatic-immune-system",
    researchKey: "thymus-cortex",
    histology: "High density of basophilic immature thymocytes interlaced with stellate cortical epithelial reticular cells and macrophage scavengers.",
    biologyTopics: ["MHC restriction positive selection", "Blood-thymus barrier", "VDJ T-cell receptor rearrangement"],
    bloodSupply: "Cortical capillary loops with continuous non-fenestrated endothelium and perivascular sheaths.",
    innervation: "Autonomic vasomotor fibers accompanying capsular arterioles.",
    sources: [
      {
        title: "21.1 Anatomy of the Lymphatic and Immune Systems",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/21-1-anatomy-of-the-lymphatic-and-immune-systems",
        note: "Explains thymic lobule architecture and maturation zones.",
      },
      {
        title: "The Thymus",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/thorax/organs/thymus/",
        note: "Covers cortex vs medulla microscopic organization.",
      },
    ],
  },
  {
    id: "lymph-thymus-medulla",
    name: "Thymus Medulla (Negative Selection Zone)",
    latinName: "Medulla thymi",
    system: "lymphatic",
    subsystem: "Primary Lymphoid Organs",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#86efac",
    radiusMm: 7.0,
    points: [
      [-0.008, 1.350, 0.056],
      [0.008, 1.350, 0.056],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "AIRE-driven self-antigen testing eliminates autoimmune T cells",
    whatItDoes:
      "Pale central graduation hall housing AIRE-expressing epithelial cells that display sample proteins from all over the body—insulin, retina, thyroid, joints—destroying any trainee T cell that reacts too strongly against self before exporting safe CD4+ and CD8+ graduates into the bloodstream.",
    pathwaySummary:
      "Continuous pale core linking the interiors of adjacent thymic lobules beneath the surrounding dark thymic cortex.",
    connectedTo: ["lymph-thymus", "lymph-thymus-cortex", "vein-brachiocephalic-left"],
    clinicalRelevance:
      "Mutations in the AIRE gene weaken negative selection here, allowing self-reactive T cells to escape and attack multiple endocrine glands (APS-1 autoimmune syndrome).",
    clinicalImpact:
      "Broken central tolerance causes destructive autoimmune disorders attacking healthy organs like the thyroid, pancreas, and adrenal cortex.",
    funFact:
      "Look through a microscope at the thymus medulla and you'll spot tiny onion-like swirls called Hassall's corpuscles—now known to help nurture peacekeeping regulatory T cells (Tregs)!",
    researchSectionId: "lymphatic-immune-system",
    researchKey: "thymus-medulla",
    histology: "Sparsely populated mature CD4/CD8 thymocytes, dendritic cells, AIRE+ medullary epithelial cells, and concentric keratinized Hassall's corpuscles.",
    biologyTopics: ["Negative selection central tolerance", "AIRE tissue-restricted antigens", "Regulatory T-cell (Treg) induction"],
    bloodSupply: "Medullary venules with leaky junctions where mature naive T cells exit into systemic circulation.",
    innervation: "Autonomic fibers modulating thymic emigration.",
    sources: [
      {
        title: "21.1 Anatomy of the Lymphatic and Immune Systems",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/21-1-anatomy-of-the-lymphatic-and-immune-systems",
        note: "Covers thymic negative selection and Hassall's corpuscles.",
      },
      {
        title: "The Thymus",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/thorax/organs/thymus/",
        note: "Details medullary exit into systemic venous return.",
      },
    ],
  },
  {
    id: "lymph-spleen-red-pulp",
    name: "Spleen Red Pulp (Blood Filtration Beds)",
    latinName: "Pulpa rubra splenis",
    system: "lymphatic",
    subsystem: "Secondary & Mucosal Immunity",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#be123c",
    radiusMm: 10.5,
    points: [
      [0.114, 1.138, -0.022],
      [0.118, 1.116, -0.024],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Continuous RBC quality check & ~1/3 total body platelet storage",
    whatItDoes:
      "Makes up roughly 75–80% of the spleen's interior volume as blood-filled sponges (splenic cords of Billroth) and slit-walled sinusoids that physically test red blood cell flexibility—culling worn-out 120-day RBCs, recycling heme iron, and holding a spare reserve of ~30% of the body's platelets.",
    pathwaySummary:
      "Fills the deep vascular parenchyma surrounding scattered white-pulp immune islands inside the left upper quadrant spleen beneath ribs 9–11.",
    connectedTo: ["dig-spleen", "lymph-spleen-white-pulp", "art-celiac-trunk", "vein-hepatic-portal"],
    clinicalRelevance:
      "Enlarged red pulp in liver portal hypertension (splenomegaly) traps too many circulating platelets and RBCs, causing low platelet counts and easy bruising.",
    clinicalImpact:
      "Blunt abdominal impact can rupture the blood-gorged red pulp inside its fragile capsule, causing rapid internal bleeding.",
    funFact:
      "During heavy running or sudden blood loss, mild smooth-muscle contraction squeezes extra red cells and platelets straight out of your splenic red pulp into active circulation!",
    researchSectionId: "lymphatic-immune-system",
    researchKey: "spleen-red-pulp",
    histology: "Splenic cords of reticular fibers/macrophages interleaved with barrel-stave discontinuous endothelial sinusoids.",
    biologyTopics: ["Hemoglobin iron recycling", "Platelet sequestration", "Open vs closed splenic circulation"],
    bloodSupply: "Terminal splenic penicillar arterioles draining into splenic venous sinusoids -> splenic vein.",
    innervation: "Splenic sympathetic adrenergic fibers.",
    sources: [
      {
        title: "The Spleen",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/abdomen/viscera/spleen/",
        note: "Contrasts red pulp filtration against white pulp immunity.",
      },
      {
        title: "Spleen Diseases",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/spleendiseases.html",
        note: "Plain-English guide to splenomegaly and blood filtration.",
      },
    ],
  },
  {
    id: "lymph-spleen-white-pulp",
    name: "Spleen White Pulp (Blood Immune Hubs)",
    latinName: "Pulpa alba splenis",
    system: "lymphatic",
    subsystem: "Secondary & Mucosal Immunity",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "node_chain",
    color: "#a3e635",
    radiusMm: 7.5,
    points: [
      [0.106, 1.136, -0.016],
      [0.110, 1.114, -0.016],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Screens systemic blood directly for encapsulated bacterial threats",
    whatItDoes:
      "Pearly-gray immune sleeves wrapping central splenic arterioles: inner periarteriolar lymphoid sheaths (PALS) house T cells while neighboring lymphoid follicles house B cells and macrophages that rapidly tag and eliminate blood-borne encapsulated bacteria like Streptococcus pneumoniae.",
    pathwaySummary:
      "Scattered uniformly throughout the interior of the left upper quadrant spleen, encircled by a specialized antigen-trapping marginal zone separating it from the surrounding red pulp.",
    connectedTo: ["dig-spleen", "lymph-spleen-red-pulp", "lymph-para-aortic"],
    clinicalRelevance:
      "Patients living without a spleen (asplenia or sickle-cell autosplenectomy) lose white-pulp opsonization power—making vaccines against SHiN encapsulated microbes (S. pneumoniae, H. influenzae, N. meningitidis) essential.",
    clinicalImpact:
      "Loss of white pulp greatly elevates risk of rapid, life-threatening sepsis from encapsulated bloodstream bacteria.",
    funFact:
      "Unlike regular lymph nodes that only monitor tissue fluid, your splenic white pulp acts as the ONLY major immune station sampling your circulating BLOOD directly 24/7!",
    researchSectionId: "lymphatic-immune-system",
    researchKey: "spleen-white-pulp",
    histology: "Periarteriolar lymphoid sheaths (T cells around central arteriole), B-cell germinal center follicles, and macrophage-rich marginal zone.",
    biologyTopics: ["Encapsulated bacterial defense (SHiN)", "PALS T-cell sleeves", "Marginal zone antigen capture"],
    bloodSupply: "Central splenic arterioles branching off trabecular arteries.",
    innervation: "Splenic autonomic plexus.",
    sources: [
      {
        title: "21.1 Anatomy of the Lymphatic and Immune Systems",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/21-1-anatomy-of-the-lymphatic-and-immune-systems",
        note: "Covers splenic white pulp immune screening.",
      },
      {
        title: "The Spleen",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/abdomen/viscera/spleen/",
        note: "Details PALS, follicles, and post-splenectomy vaccination.",
      },
    ],
  },
  {
    id: "lymph-cisterna-chyli",
    name: "Cisterna Chyli",
    latinName: "Cisterna chyli",
    system: "lymphatic",
    subsystem: "Collecting Ducts & Cisterna Chyli",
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
      "lymph-celiac",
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
    researchKey: "cisterna-chyli",
    histology: "Thin-walled lymphatic sac lined by valved endothelium wrapped in sparse smooth muscle and adventitial collagen.",
    biologyTopics: ["Chylomicron lipid transport", "Lumbar + intestinal trunk convergence", "Chylous ascites"],
    bloodSupply: "Vasa vasorum from lumbar and aortic adventitial twigs.",
    innervation: "Autonomic fibers regulating gentle peristaltic lymphangion contractions.",
    sources: [
      {
        title: "21.1 Anatomy of the Lymphatic and Immune Systems",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/21-1-anatomy-of-the-lymphatic-and-immune-systems",
        note: "Covers lumbar and intestinal trunk convergence into the cisterna chyli.",
      },
      {
        title: "21.2 Barrier Defenses and the Innate Immune Response",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/21-2-barrier-defenses-and-the-innate-immune-response",
        note: "Details L1–L2 origin of the cisterna chyli and transition into thoracic duct.",
      },
    ],
  },
  {
    id: "lymph-thoracic-duct",
    name: "Thoracic Duct",
    latinName: "Ductus thoracicus",
    system: "lymphatic",
    subsystem: "Collecting Ducts & Cisterna Chyli",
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
      "lymph-supraclavicular-left",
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
    researchKey: "thoracic-duct",
    histology: "Three-layer collecting lymphatic vessel similar to a thin vein with frequent bicuspid semilunar valves preventing backflow and smooth muscle lymphangions.",
    biologyTopics: ["75% asymmetric body drainage", "Respiratory negative-pressure pump", "Chylothorax surgical risk", "Virchow's sentinel node"],
    bloodSupply: "Segmental aortic and intercostal adventitial vasa vasorum.",
    innervation: "Autonomic sympathetic fibers regulating lymphangion contraction frequency.",
    sources: [
      {
        title: "21.1 Anatomy of the Lymphatic and Immune Systems",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/21-1-anatomy-of-the-lymphatic-and-immune-systems",
        note: "Explains asymmetric 75% body drainage into the left subclavian-jugular junction.",
      },
      {
        title: "21.2 Barrier Defenses and the Innate Immune Response",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/21-2-barrier-defenses-and-the-innate-immune-response",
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
    subsystem: "Collecting Ducts & Cisterna Chyli",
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
      "lymph-supraclavicular-right",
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
    researchKey: "right-lymphatic-duct",
    histology: "Short endothelial-lined collecting trunk with ostial bicuspid valve preventing venous blood reflux.",
    biologyTopics: ["Right upper quadrant lymph territory", "Jugular/subclavian/bronchomediastinal convergence"],
    bloodSupply: "Tiny cervical adventitial twigs.",
    innervation: "Autonomic vasomotor innervation.",
    sources: [
      {
        title: "21.1 Anatomy of the Lymphatic and Immune Systems",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/21-1-anatomy-of-the-lymphatic-and-immune-systems",
        note: "Contrasts right lymphatic duct vs. thoracic duct drainage territories.",
      },
      {
        title: "21.2 Barrier Defenses and the Innate Immune Response",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/21-2-barrier-defenses-and-the-innate-immune-response",
        note: "Covers the right jugular, subclavian, and bronchomediastinal convergence.",
      },
    ],
  },
  {
    id: "lymph-tonsils-waldeyer",
    name: "Tonsils & Pharyngeal Lymphoid Ring",
    latinName: "Anulus lymphoideus pharyngis (tonsillae)",
    system: "lymphatic",
    subsystem: "Secondary & Mucosal Immunity",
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
      "lymph-tonsil-palatine-left",
      "lymph-tonsil-palatine-right",
      "lymph-tonsil-pharyngeal",
      "lymph-tonsil-lingual",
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
    researchKey: "waldeyers-ring",
    histology: "Partially encapsulated MALT lymphoid nodules beneath invaginated epithelial crypts rich in germinal centers and IgA plasma cells.",
    biologyTopics: ["MALT mucosal immunity", "Tonsillar crypt antigen sampling", "Secretory IgA defense"],
    bloodSupply: "Tonsillar branches of facial, lingual, ascending pharyngeal, and maxillary arteries.",
    innervation: "Glossopharyngeal (CN IX) and lesser palatine (CN V2) nerves.",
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
    id: "lymph-tonsil-palatine-left",
    name: "Left Palatine Tonsil",
    latinName: "Tonsilla palatina sinistra",
    system: "lymphatic",
    subsystem: "Secondary & Mucosal Immunity",
    region: "head_neck",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#bef264",
    radiusMm: 5.0,
    points: [
      [0.018, 1.564, 0.018],
      [0.020, 1.556, 0.018],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Primary lateral oropharyngeal gateway guarding swallowing entry",
    whatItDoes:
      "Almond-shaped mucosal immune organ sitting inside the left tonsillar fossa between the palatoglossal and palatopharyngeal arches—sampling swallowed food and air microbes inside deep branched crypts.",
    pathwaySummary:
      "Embedded in the left lateral wall of the oropharynx just lateral to the soft palate and medial to the superior constrictor; drains into the left jugulodigastric deep cervical node.",
    connectedTo: ["lymph-tonsils-waldeyer", "resp-oropharynx", "lymph-deep-cervical-sup-left"],
    clinicalRelevance:
      "Deep bacterial infection behind the capsule forms a peritonsillar abscess ('quinsy') pushing the uvula away from the swollen side and making mouth opening painful.",
    clinicalImpact:
      "Inflammation causes sharp throat pain radiating to the left ear (shared CN IX nerve) and painful swallowing.",
    funFact:
      "A single palatine tonsil contains up to 20 branching crypts—increasing its microbe-sampling surface area to match a small postcard tucked neatly behind your throat arch.",
    researchSectionId: "lymphatic-immune-system",
    researchKey: "palatine-tonsil-left",
    histology: "Non-keratinized stratified squamous epithelium invaginated into crypts packed with B-cell germinal centers and T-cell interfollicular zones.",
    biologyTopics: ["Jugulodigastric sentinel node", "Peritonsillar abscess anatomy", "CN IX otalgia referral"],
    bloodSupply: "Tonsillar branch of facial artery (plus lingual, ascending pharyngeal, descending palatine).",
    innervation: "Glossopharyngeal nerve (CN IX) tonsillar branches.",
    sources: [
      {
        title: "Anatomy, Head and Neck: Tonsils",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK539792/",
        note: "Covers tonsillar bed relations, blood supply, and CN IX referral.",
      },
      {
        title: "Tonsillitis",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/tonsillitis.html",
        note: "Plain-English guide to bacterial and viral tonsillitis.",
      },
    ],
  },
  {
    id: "lymph-tonsil-palatine-right",
    name: "Right Palatine Tonsil",
    latinName: "Tonsilla palatina dextra",
    system: "lymphatic",
    subsystem: "Secondary & Mucosal Immunity",
    region: "head_neck",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#bef264",
    radiusMm: 5.0,
    points: [
      [-0.018, 1.564, 0.018],
      [-0.020, 1.556, 0.018],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Primary lateral oropharyngeal gateway guarding swallowing entry",
    whatItDoes:
      "Mirrors the left palatine tonsil on the right side of the throat entrance, deploying rapid memory B cells and IgA-secreting plasma cells whenever respiratory viruses or bacteria enter.",
    pathwaySummary:
      "Nested inside the right tonsillar fossa strictly between anterior palatoglossal and posterior palatopharyngeal folds, draining to the right jugulodigastric lymph node.",
    connectedTo: ["lymph-tonsils-waldeyer", "resp-oropharynx", "lymph-deep-cervical-sup-right"],
    clinicalRelevance:
      "Notice the internal carotid artery sits roughly 2 cm posterolateral to the tonsillar bed—a key surgical safety margin during tonsillectomy.",
    clinicalImpact:
      "Severe asymmetric enlargement or abscess blocks swallowing and can radiate pain straight to the right middle ear via Jacobson's/CN IX branches.",
    funFact:
      "The tiny pale specks sometimes noticed on tonsils ('tonsil stones') are harmless hardened bits of shed lining cells, mucus, and minerals collected inside deep crypt pockets.",
    researchSectionId: "lymphatic-immune-system",
    researchKey: "palatine-tonsil-right",
    histology: "Stratified squamous crypt epithelium overlying reactive lymphoid follicles and partial fibrous hemicapsule.",
    biologyTopics: ["Internal carotid safety margin", "Tonsillolith crypt concretions"],
    bloodSupply: "Right tonsillar branch of facial artery; external palatine vein.",
    innervation: "Right glossopharyngeal nerve (CN IX).",
    sources: [
      {
        title: "Anatomy, Head and Neck: Tonsils",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK539792/",
        note: "Details arterial supply and peritonsillar venous plexus.",
      },
      {
        title: "Tonsillitis",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/tonsillitis.html",
        note: "Overview of tonsil care and tonsillectomy.",
      },
    ],
  },
  {
    id: "lymph-tonsil-pharyngeal",
    name: "Pharyngeal Tonsil (Adenoid)",
    latinName: "Tonsilla pharyngealis",
    system: "lymphatic",
    subsystem: "Secondary & Mucosal Immunity",
    region: "head_neck",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#bef264",
    radiusMm: 5.2,
    points: [
      [0.0, 1.588, 0.012],
      [0.0, 1.580, 0.008],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "First nasal-airflow lymphoid sentinel on roof of nasopharynx",
    whatItDoes:
      "Sits high behind the nose on the vaulted ceiling of the nasopharynx, greeting every inhaled nasal breath with immune antigen sampling to jump-start upper-airway memory immunity during childhood.",
    pathwaySummary:
      "Embedded in the posterior-superior mucous membrane of the nasopharynx directly between both Eustachian tube openings.",
    connectedTo: ["lymph-tonsils-waldeyer", "resp-nasopharynx", "lymph-deep-cervical-sup-left", "lymph-deep-cervical-sup-right"],
    clinicalRelevance:
      "Childhood adenoid hypertrophy frequently blocks nasal breathing (forcing chronic open-mouth breathing) and plugs the adjacent Eustachian tubes, triggering persistent middle-ear fluid.",
    clinicalImpact:
      "Swollen adenoids cause snoring, nasal-sounding speech, and recurring childhood ear infections before naturally shrinking during adolescence.",
    funFact:
      "Unlike palatine tonsils covered in tough mouth-type squamous lining, your adenoid wears waving respiratory cilia right on top so mucus streams cleanly across it!",
    researchSectionId: "lymphatic-immune-system",
    researchKey: "pharyngeal-tonsil-adenoid",
    histology: "Pseudostratified ciliated columnar epithelium folded into shallow pleats (no deep branched crypts) over lymphoid follicles.",
    biologyTopics: ["Eustachian obstruction & otitis media", "Pediatric lymphoid involution"],
    bloodSupply: "Ascending pharyngeal, ascending palatine, and pharyngeal maxillary twigs.",
    innervation: "Pharyngeal plexus (CN IX/X) and V2 pharyngeal branch.",
    sources: [
      {
        title: "21.1 Anatomy of the Lymphatic and Immune Systems",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/21-1-anatomy-of-the-lymphatic-and-immune-systems",
        note: "Covers pharyngeal tonsil (adenoid) location and defense role.",
      },
      {
        title: "Adenoids",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/adenoids.html",
        note: "Plain-English guide to enlarged adenoids and breathing effects.",
      },
    ],
  },
  {
    id: "lymph-tonsil-lingual",
    name: "Lingual Tonsil",
    latinName: "Tonsilla lingualis",
    system: "lymphatic",
    subsystem: "Secondary & Mucosal Immunity",
    region: "head_neck",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#bef264",
    radiusMm: 5.0,
    points: [
      [-0.008, 1.552, 0.022],
      [0.008, 1.552, 0.022],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Lower guard of Waldeyer's ring carpeting posterior tongue base",
    whatItDoes:
      "Completes the bottom floor of Waldeyer's protective throat ring as dozens of small bumpy lymphoid mounds spanning the back third of the tongue just ahead of the epiglottis.",
    pathwaySummary:
      "Lies beneath the mucosa of the posterior pharyngeal one-third of the tongue directly behind the V-shaped sulcus terminalis.",
    connectedTo: ["lymph-tonsils-waldeyer", "dig-tongue", "resp-oropharynx"],
    clinicalRelevance:
      "Marked lingual tonsil enlargement can subtly narrow the retro-lingual airway during sleep or complicate difficult airway viewing during intubation.",
    clinicalImpact:
      "Localized inflammation causes vague deep base-of-tongue soreness and mild swallowing discomfort.",
    funFact:
      "Each tiny bump across the back of your tongue has a miniature central crypt flushed clean by tiny mucous Weber's glands sitting right underneath it.",
    researchSectionId: "lymphatic-immune-system",
    researchKey: "lingual-tonsil",
    histology: "Non-keratinized stratified squamous epithelium with single shallow crypts housing discrete lymphoid follicles and underlying mucous glands.",
    biologyTopics: ["Waldeyer's ring floor", "Mucous gland crypt flushing"],
    bloodSupply: "Dorsal lingual branches of lingual arteries.",
    innervation: "Glossopharyngeal nerve (CN IX).",
    sources: [
      {
        title: "21.1 Anatomy of the Lymphatic and Immune Systems",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/21-1-anatomy-of-the-lymphatic-and-immune-systems",
        note: "Covers lingual tonsils completing Waldeyer's ring.",
      },
      {
        title: "Anatomy, Head and Neck, Tongue Taste Buds",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK539696/",
        note: "Details posterior 1/3 lingual tonsil lymphoid nodules.",
      },
    ],
  },
  {
    id: "lymph-cervical-left",
    name: "Left Cervical Lymph Node Chain",
    latinName: "Nodi lymphoidei cervicales sinistri",
    system: "lymphatic",
    subsystem: "Head & Neck Nodes",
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
      "lymph-deep-cervical-sup-left",
      "lymph-supraclavicular-left",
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
    researchKey: "cervical-nodes-left",
    histology: "Bean-shaped fibrous capsule, subcapsular sinus, B-cell cortical follicles, T-cell paracortex (with HEVs), and macrophage-lined medullary cords.",
    biologyTopics: ["Lymph node germinal center reaction", "High endothelial venule (HEV) lymphocyte homing"],
    bloodSupply: "Segmental twigs from carotid and thyrocervical branches.",
    innervation: "Autonomic fibers along hilar vessels.",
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
    organShape: {
      kind: "lymph_nodes",
      center: [0.0548, 1.4628, 0.0180],
      scale: [0.0164, 0.048, 0.014],
    },
  },
  {
    id: "lymph-cervical-right",
    name: "Right Cervical Lymph Node Chain",
    latinName: "Nodi lymphoidei cervicales dextri",
    system: "lymphatic",
    subsystem: "Head & Neck Nodes",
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
      "lymph-deep-cervical-sup-right",
      "lymph-supraclavicular-right",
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
    researchKey: "cervical-nodes-right",
    histology: "Standard encapsulated secondary lymphoid node architecture with cortical follicles, paracortex, and medullary sinuses.",
    biologyTopics: ["Reactive vs pathological lymphadenopathy", "Cervical neck levels I–V"],
    bloodSupply: "Right carotid and thyrocervical arterial twigs.",
    innervation: "Autonomic hilar twigs.",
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
    organShape: {
      kind: "lymph_nodes",
      center: [-0.0544, 1.4628, 0.0184],
      scale: [0.0175, 0.048, 0.014],
    },
  },
  {
    id: "lymph-deep-cervical-sup-left",
    name: "Left Superior Deep Cervical (Jugulodigastric) Nodes",
    latinName: "Nodi lymphoidei cervicales profundi superiores sinistri",
    system: "lymphatic",
    subsystem: "Head & Neck Nodes",
    region: "head_neck",
    layerDepth: 3,
    shapeKind: "node_chain",
    color: "#16a34a",
    radiusMm: 5.0,
    points: [
      [0.048, 1.536, 0.014],
      [0.052, 1.516, 0.016],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "First deep stop for left palatine tonsil & posterior tongue",
    whatItDoes:
      "High deep-neck sentinel cluster featuring the prominent jugulodigastric node—the classic tender knot tucked just beneath the left jaw corner during strep throat or tonsillitis.",
    pathwaySummary:
      "Rests directly beneath the left sternocleidomastoid along the upper internal jugular vein where the posterior belly of the digastric muscle crosses.",
    connectedTo: ["lymph-cervical-left", "lymph-tonsil-palatine-left", "lymph-tonsil-pharyngeal", "vein-jugular-int-left"],
    clinicalRelevance:
      "Clinicians palpate Level II deep cervical nodes routinely during every throat and dental exam as an instant readout of tonsillar and oral-pharyngeal immune activation.",
    clinicalImpact:
      "Enlargement causes tender neck fullness right below the jaw angle on swallowing or head turning.",
    funFact:
      "The jugulodigastric node is often called the 'tonsillar node' because it swells almost immediately whenever your palatine tonsil picks up a throat bug!",
    researchSectionId: "lymphatic-immune-system",
    researchKey: "jugulodigastric-node-left",
    histology: "Secondary lymph node rich in reactive B-cell germinal centers during upper-airway infection.",
    biologyTopics: ["Level II neck nodal station", "Tonsillar drainage pathway"],
    bloodSupply: "Occipital and ascending pharyngeal arterial twigs.",
    innervation: "Autonomic hilar fibers.",
    sources: [
      {
        title: "Lymphatic Drainage of the Head and Neck",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/neck/vessels/lymphatics/",
        note: "Highlights jugulodigastric and jugulo-omohyoid sentinel nodes.",
      },
      {
        title: "21.1 Anatomy of the Lymphatic and Immune Systems",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/21-1-anatomy-of-the-lymphatic-and-immune-systems",
        note: "Overview of lymph node filtration.",
      },
    ],
    organShape: {
      kind: "lymph_nodes",
      center: [0.0500, 1.5260, 0.0150],
      scale: [0.016, 0.025, 0.014],
    },
  },
  {
    id: "lymph-deep-cervical-sup-right",
    name: "Right Superior Deep Cervical (Jugulodigastric) Nodes",
    latinName: "Nodi lymphoidei cervicales profundi superiores dextri",
    system: "lymphatic",
    subsystem: "Head & Neck Nodes",
    region: "head_neck",
    layerDepth: 3,
    shapeKind: "node_chain",
    color: "#16a34a",
    radiusMm: 5.0,
    points: [
      [-0.048, 1.536, 0.014],
      [-0.052, 1.516, 0.016],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "First deep stop for right palatine tonsil & posterior tongue",
    whatItDoes:
      "Receives primary lymphatic outflow from the right palatine tonsil, posterior tongue, and upper oropharynx before relaying clean fluid down the right deep cervical chain.",
    pathwaySummary:
      "Follows the upper right internal jugular vein directly beneath the angle of the right mandible at the digastric muscle crossing.",
    connectedTo: ["lymph-cervical-right", "lymph-tonsil-palatine-right", "lymph-tonsil-pharyngeal", "vein-jugular-int-right"],
    clinicalRelevance:
      "Because it is normally the largest deep cervical node, doctors compare left-right symmetry and mobility carefully when assessing persistent neck lumps.",
    clinicalImpact:
      "Painful swelling accompanies right-sided dental or tonsillar infections; rarely can suppurate into a deep neck abscess.",
    funFact:
      "Every drop of immune-checked fluid passing this station moves through at least one more lower cervical node before ever meeting your collarbone vein.",
    researchSectionId: "lymphatic-immune-system",
    researchKey: "jugulodigastric-node-right",
    histology: "Encapsulated lymphoid parenchyma with multiple afferent lymphatic inlets and single efferent hilum.",
    biologyTopics: ["Bilateral Level II examination", "Deep neck fascial node planes"],
    bloodSupply: "Right carotid arterial branchlets.",
    innervation: "Autonomic hilar twigs.",
    sources: [
      {
        title: "Lymphatic Drainage of the Head and Neck",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/neck/vessels/lymphatics/",
        note: "Maps Level II jugulodigastric nodes.",
      },
      {
        title: "Immune System and Disorders",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/immunesystemanddisorders.html",
        note: "Plain-English guide to swollen neck nodes.",
      },
    ],
    organShape: {
      kind: "lymph_nodes",
      center: [-0.0500, 1.5260, 0.0150],
      scale: [0.016, 0.025, 0.014],
    },
  },
  {
    id: "lymph-supraclavicular-left",
    name: "Left Supraclavicular (Virchow's) Nodes",
    latinName: "Nodi lymphoidei supraclaviculares sinistri",
    system: "lymphatic",
    subsystem: "Head & Neck Nodes",
    region: "head_neck",
    layerDepth: 3,
    shapeKind: "node_chain",
    color: "#4ade80",
    radiusMm: 5.5,
    points: [
      [0.068, 1.414, 0.024],
      [0.056, 1.402, 0.022],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Direct sentinel window right onto terminal thoracic duct entry",
    whatItDoes:
      "Sits in the hollow just above the inner left collarbone right where the thoracic duct empties fluid from the abdomen, pelvis, and left chest into the left venous angle.",
    pathwaySummary:
      "Tucked inside the left supraclavicular fossa directly lateral to the sternocleidomastoid clavicular head and just above the left subclavian vein.",
    connectedTo: ["lymph-thoracic-duct", "lymph-cervical-left", "vein-subclavian-left"],
    clinicalRelevance:
      "Because it connects directly to the thoracic duct draining the entire belly, a hard painless left supraclavicular node ('Virchow's node' / Troisier's sign) is a classic warning clue prompting evaluation for deep abdominal or chest disease.",
    clinicalImpact:
      "Unlike common jaw nodes that swell with colds, persistent supraclavicular enlargement almost always warrants prompt medical evaluation.",
    funFact:
      "Named after 19th-century pathologist Rudolf Virchow, this single tiny node above your left collarbone acts like a diagnostic skylight looking all the way down into your abdomen!",
    researchSectionId: "lymphatic-immune-system",
    researchKey: "supraclavicular-nodes-left",
    histology: "Secondary lymphoid filter node adjacent to the terminal thoracic duct junction.",
    biologyTopics: ["Virchow's sentinel node", "Troisier's sign", "Abdominal-to-neck lymph route"],
    bloodSupply: "Transverse cervical and suprascapular arterial branches.",
    innervation: "Autonomic hilar twigs.",
    sources: [
      {
        title: "Lymphatic Drainage of the Head and Neck",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/neck/vessels/lymphatics/",
        note: "Explains Virchow's node connection to thoracic duct.",
      },
      {
        title: "Swollen Lymph Nodes",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/ency/article/003097.htm",
        note: "Clinical context on supraclavicular vs everyday reactive nodes.",
      },
    ],
    organShape: {
      kind: "lymph_nodes",
      center: [0.0620, 1.4080, 0.0230],
      scale: [0.0186, 0.0206, 0.014],
    },
  },
  {
    id: "lymph-supraclavicular-right",
    name: "Right Supraclavicular Lymph Nodes",
    latinName: "Nodi lymphoidei supraclaviculares dextri",
    system: "lymphatic",
    subsystem: "Head & Neck Nodes",
    region: "head_neck",
    layerDepth: 3,
    shapeKind: "node_chain",
    color: "#4ade80",
    radiusMm: 5.2,
    points: [
      [-0.068, 1.414, 0.024],
      [-0.056, 1.402, 0.022],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Monitors right chest, esophagus & upper right mediastinal drainage",
    whatItDoes:
      "Guards the hollow just above the right collarbone right where lymph from the right lung, chest wall, and right upper trunk converges toward the right lymphatic duct.",
    pathwaySummary:
      "Lies behind the medial right clavicle inside the inferior posterior triangle flanking the right venous angle.",
    connectedTo: ["lymph-right-duct", "lymph-cervical-right", "vein-subclavian-right"],
    clinicalRelevance:
      "While left supraclavicular nodes link strongly to abdominal drainage via the thoracic duct, right supraclavicular nodes selectively mirror intrathoracic drainage from the lungs and mediastinum.",
    clinicalImpact:
      "Enlargement can alert clinicians to hidden chest inflammation, infection, or malignancy early.",
    funFact:
      "Left vs. right collarbone lymph nodes tell completely different anatomical stories—left flags the abdomen AND chest, while right points mostly to the chest and right arm!",
    researchSectionId: "lymphatic-immune-system",
    researchKey: "supraclavicular-nodes-right",
    histology: "Standard encapsulated secondary lymph node stations.",
    biologyTopics: ["Right thoracic sentinel drainage", "Posterior triangle anatomy"],
    bloodSupply: "Right transverse cervical artery twigs.",
    innervation: "Autonomic hilar twigs.",
    sources: [
      {
        title: "Lymphatic Drainage of the Head and Neck",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/neck/vessels/lymphatics/",
        note: "Contrasts right vs left supraclavicular drainage territories.",
      },
      {
        title: "Swollen Lymph Nodes",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/ency/article/003097.htm",
        note: "Clinical reference on lymph node locations.",
      },
    ],
    organShape: {
      kind: "lymph_nodes",
      center: [-0.0620, 1.4080, 0.0230],
      scale: [0.0186, 0.0206, 0.014],
    },
  },
  {
    id: "lymph-axillary-left",
    name: "Left Axillary Lymph Node Cluster",
    latinName: "Nodi lymphoidei axillares sinistri",
    system: "lymphatic",
    subsystem: "Upper Limb & Axillary Nodes",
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
      "lymph-epitrochlear-left",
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
    researchKey: "axillary-nodes-left",
    histology: "Cluster of 20–40 encapsulated secondary lymph nodes organized across Levels I–III relative to pectoralis minor.",
    biologyTopics: ["Vaccine germinal center response", "Sentinel node mapping", "Upper-limb lymphedema"],
    bloodSupply: "Axillary artery branches (lateral thoracic, subscapular).",
    innervation: "Autonomic hilar twigs.",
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
    organShape: {
      kind: "lymph_nodes",
      center: [0.1592, 1.3804, 0.0200],
      scale: [0.042, 0.048, 0.0166],
    },
  },
  {
    id: "lymph-axillary-right",
    name: "Right Axillary Lymph Node Cluster",
    latinName: "Nodi lymphoidei axillares dextri",
    system: "lymphatic",
    subsystem: "Upper Limb & Axillary Nodes",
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
      "lymph-epitrochlear-right",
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
    researchKey: "axillary-nodes-right",
    histology: "Five-group axillary chain embedded in protective axillary adipose cushion.",
    biologyTopics: ["Five axillary node subgroups", "Post-surgical lymphedema care"],
    bloodSupply: "Right axillary artery tributaries.",
    innervation: "Autonomic hilar twigs.",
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
    organShape: {
      kind: "lymph_nodes",
      center: [-0.1592, 1.3804, 0.0200],
      scale: [0.042, 0.048, 0.0166],
    },
  },
  {
    id: "lymph-epitrochlear-left",
    name: "Left Epitrochlear (Supratrochlear) Nodes",
    latinName: "Nodi lymphoidei cubitales (epitrochleares) sinistri",
    system: "lymphatic",
    subsystem: "Upper Limb & Axillary Nodes",
    region: "upper_limb",
    layerDepth: 3,
    shapeKind: "node_chain",
    color: "#4ade80",
    radiusMm: 4.2,
    points: [
      [0.256, 1.132, 0.014],
      [0.246, 1.158, 0.012],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Elbow checkpoint filtering ulnar side of left hand & forearm",
    whatItDoes:
      "Small sentinel lymph nodes tucked above the inner left elbow crease filtering tissue fluid rising along the basilic vein from the pinky/ring fingers and inner forearm before relaying it upward to the left axillary cluster.",
    pathwaySummary:
      "Sit ~2–3 cm proximal to the medial humeral epicondyle directly beside the left basilic vein in the subcutaneous fascia.",
    connectedTo: ["lymph-axillary-left", "vein-cephalic-basilic-left"],
    clinicalRelevance:
      "Normally too small to feel, an enlarged tender left epitrochlear node reliably signals infection along the inner left forearm/hand (or systemic inflammatory conditions).",
    clinicalImpact:
      "Localized swelling causes tender inner-elbow nodularity accompanying cat scratches or hand cuts.",
    funFact:
      "Only the PINKY side of your hand stops at the elbow checkpoint—fluid from your thumb side skips straight up the cephalic vein highway toward your shoulder!",
    researchSectionId: "lymphatic-immune-system",
    researchKey: "epitrochlear-nodes-left",
    histology: "Small superficial encapsulated lymph nodes embedded beside the basilic venous trunk.",
    biologyTopics: ["Ulnar vs radial arm lymph split", "Basilic venous companion path"],
    bloodSupply: "Ulnar collateral arterial branches.",
    innervation: "Autonomic hilar twigs.",
    sources: [
      {
        title: "Lymphatics of the Upper Limb",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/upper-limb/vessels/lymphatics/",
        note: "Explains cubital/epitrochlear node position along the basilic vein.",
      },
      {
        title: "21.1 Anatomy of the Lymphatic and Immune Systems",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/21-1-anatomy-of-the-lymphatic-and-immune-systems",
        note: "Overview of regional node filtration chains.",
      },
    ],
    organShape: {
      kind: "lymph_nodes",
      center: [0.2510, 1.1450, 0.0130],
      scale: [0.0175, 0.0283, 0.014],
    },
  },
  {
    id: "lymph-epitrochlear-right",
    name: "Right Epitrochlear (Supratrochlear) Nodes",
    latinName: "Nodi lymphoidei cubitales (epitrochleares) dextri",
    system: "lymphatic",
    subsystem: "Upper Limb & Axillary Nodes",
    region: "upper_limb",
    layerDepth: 3,
    shapeKind: "node_chain",
    color: "#4ade80",
    radiusMm: 4.2,
    points: [
      [-0.256, 1.132, 0.014],
      [-0.246, 1.158, 0.012],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Elbow checkpoint filtering ulnar side of right hand & forearm",
    whatItDoes:
      "First lymph filtration gate for the ulnar fingers and inner forearm of the right arm, trapping bacteria before fluid ascends into the right axillary nodes.",
    pathwaySummary:
      "Rests just above the right medial epicondyle beside the right basilic vein in the lower inner arm.",
    connectedTo: ["lymph-axillary-right", "vein-cephalic-basilic-right"],
    clinicalRelevance:
      "Examined specifically by clinicians when checking inner-hand scratches, infections, or systemic lymphadenopathy.",
    clinicalImpact:
      "Tender swelling hints at active distal right ulnar-side skin infection.",
    funFact:
      "Your dominant hand's medial fingers often keep these tiny elbow nodes lightly busy fighting microscopic splinters and everyday paper cuts.",
    researchSectionId: "lymphatic-immune-system",
    researchKey: "epitrochlear-nodes-right",
    histology: "Standard small superficial secondary lymph nodes.",
    biologyTopics: ["Forearm superficial lymphatics", "Elbow clinical exam"],
    bloodSupply: "Right ulnar collateral arterial twigs.",
    innervation: "Autonomic hilar twigs.",
    sources: [
      {
        title: "Lymphatics of the Upper Limb",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/upper-limb/vessels/lymphatics/",
        note: "Covers cubital node drainage into axillary nodes.",
      },
      {
        title: "Swollen Lymph Nodes",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/ency/article/003097.htm",
        note: "Clinical guide to localized lymph node enlargement.",
      },
    ],
    organShape: {
      kind: "lymph_nodes",
      center: [-0.2510, 1.1450, 0.0130],
      scale: [0.0175, 0.0283, 0.014],
    },
  },
  {
    id: "lymph-mediastinal-hilar",
    name: "Mediastinal & Pulmonary Hilar Lymph Nodes",
    latinName: "Nodi lymphoidei mediastinales et tracheobronchiales",
    system: "lymphatic",
    subsystem: "Thoracic & Mediastinal Nodes",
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
      "lymph-hilar-right",
      "lymph-hilar-left",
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
    researchKey: "mediastinal-hilar-nodes",
    histology: "Anthracotic-carbon-laden thoracic lymph nodes organized into paratracheal, subcarinal, and bronchopulmonary stations.",
    biologyTopics: ["Pulmonary edema fluid clearance", "Carbon anthracosis", "Thoracic lymph staging"],
    bloodSupply: "Bronchial and mediastinal arterial twigs.",
    innervation: "Autonomic hilar twigs.",
    sources: [
      {
        title: "21.2 Barrier Defenses and the Innate Immune Response",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/21-2-barrier-defenses-and-the-innate-immune-response",
        note: "Covers pulmonary, hilar, tracheobronchial, and mediastinal node stations.",
      },
      {
        title: "21.1 Anatomy of the Lymphatic and Immune Systems",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/21-1-anatomy-of-the-lymphatic-and-immune-systems",
        note: "Overview of regional visceral lymph drainage and filtration.",
      },
    ],
    organShape: {
      kind: "lymph_nodes",
      center: [0.0000, 1.3212, 0.0084],
      scale: [0.042, 0.0349, 0.014],
    },
  },
  {
    id: "lymph-hilar-right",
    name: "Right Pulmonary Hilar (Bronchopulmonary) Nodes",
    latinName: "Nodi lymphoidei bronchopulmonales dextri",
    system: "lymphatic",
    subsystem: "Thoracic & Mediastinal Nodes",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "node_chain",
    color: "#86efac",
    radiusMm: 5.0,
    points: [
      [-0.058, 1.318, 0.002],
      [-0.048, 1.304, 0.004],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Primary gateway draining all 3 right lung lobes toward right duct",
    whatItDoes:
      "First major lymph station exiting the right lung root—collecting interstitial fluid, macrophages, and inhaled particulates from the right superior, middle, and inferior lobes before relaying upward to right tracheobronchial nodes.",
    pathwaySummary:
      "Clustered around the right main and lobar bronchi directly inside the right pulmonary hilum.",
    connectedTo: ["lymph-mediastinal-hilar", "resp-bronchus-main-right", "organ-lung-right"],
    clinicalRelevance:
      "Enlarged right hilar nodes can pinch the slender right middle lobar bronchus causing recurrent collapse ('middle lobe syndrome').",
    clinicalImpact:
      "Obstruction impairs right-lung fluid clearance and may signal underlying pneumonia, granulomatous disease, or thoracic malignancy.",
    funFact:
      "Right hilar nodes carry tiny souvenir specks of inhaled air particles for decades—giving older city-dwellers' nodes a speckled charcoal color!",
    researchSectionId: "lymphatic-immune-system",
    researchKey: "hilar-nodes-right",
    histology: "Bronchopulmonary lymph nodes rich in dust-filled sinusoidal macrophages.",
    biologyTopics: ["Middle lobe syndrome", "Pulmonary interstitial clearance"],
    bloodSupply: "Right bronchial artery.",
    innervation: "Right pulmonary plexus twigs.",
    sources: [
      {
        title: "21.2 Barrier Defenses and the Innate Immune Response",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/21-2-barrier-defenses-and-the-innate-immune-response",
        note: "Covers bronchopulmonary hilar node drainage.",
      },
      {
        title: "21.1 Anatomy of the Lymphatic and Immune Systems",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/21-1-anatomy-of-the-lymphatic-and-immune-systems",
        note: "Overview of thoracic immune filtering.",
      },
    ],
    organShape: {
      kind: "lymph_nodes",
      center: [-0.0530, 1.3110, 0.0030],
      scale: [0.0175, 0.0217, 0.014],
    },
  },
  {
    id: "lymph-hilar-left",
    name: "Left Pulmonary Hilar (Bronchopulmonary) Nodes",
    latinName: "Nodi lymphoidei bronchopulmonales sinistri",
    system: "lymphatic",
    subsystem: "Thoracic & Mediastinal Nodes",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "node_chain",
    color: "#86efac",
    radiusMm: 5.0,
    points: [
      [0.064, 1.314, 0.000],
      [0.052, 1.300, 0.002],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Primary gateway draining both left lung lobes toward thoracic duct",
    whatItDoes:
      "Captures excess fluid and inhaled particulate debris leaving the left superior and inferior lung lobes inside the left pulmonary hilum.",
    pathwaySummary:
      "Hug the left main bronchus, left pulmonary artery, and pulmonary veins at the left lung root below the aortic arch.",
    connectedTo: ["lymph-mediastinal-hilar", "resp-bronchus-main-left", "organ-lung-left"],
    clinicalRelevance:
      "Clinicians inspect both left and right hila symmetrically on chest radiographs; symmetric bilateral hilar enlargement is a classic hallmark of sarcoidosis.",
    clinicalImpact:
      "Enlargement can compress adjacent left bronchial branches or irritate nearby left pulmonary vessels.",
    funFact:
      "Pulmonologists sample these tiny hilar nodes without any skin incision by guiding a tiny ultrasound needle straight through the airway wall during bronchoscopy (EBUS)!",
    researchSectionId: "lymphatic-immune-system",
    researchKey: "hilar-nodes-left",
    histology: "Secondary lymphoid tissue often showing harmless anthracotic pigment inside medullary macrophages.",
    biologyTopics: ["Bilateral hilar symmetry", "EBUS minimally invasive staging"],
    bloodSupply: "Left bronchial arteries.",
    innervation: "Left pulmonary plexus twigs.",
    sources: [
      {
        title: "21.1 Anatomy of the Lymphatic and Immune Systems",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/21-1-anatomy-of-the-lymphatic-and-immune-systems",
        note: "Details left hilar to tracheobronchial progression.",
      },
      {
        title: "Sarcoidosis",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/sarcoidosis.html",
        note: "Clinical example of bilateral hilar lymphadenopathy.",
      },
    ],
    organShape: {
      kind: "lymph_nodes",
      center: [0.0580, 1.3070, 0.0010],
      scale: [0.0186, 0.0217, 0.014],
    },
  },
  {
    id: "lymph-celiac",
    name: "Celiac Lymph Nodes",
    latinName: "Nodi lymphoidei coeliaci",
    system: "lymphatic",
    subsystem: "Abdominal & Pelvic Nodes",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "node_chain",
    color: "#65a30d",
    radiusMm: 5.5,
    points: [
      [-0.006, 1.116, 0.004],
      [-0.002, 1.104, -0.012],
      [-0.002, 1.092, -0.028],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Preaortic funnel for liver, stomach, spleen, gallbladder & upper pancreas",
    whatItDoes:
      "Collects filtered foregut lymph from all upper-abdominal organs—stomach, liver, gallbladder, spleen, upper duodenum, and pancreas—channeling it directly into the intestinal lymphatic trunk and cisterna chyli.",
    pathwaySummary:
      "Ring the short celiac trunk artery right as it emerges off the front of the abdominal aorta at T12–L1 directly behind the lesser sac and pancreas.",
    connectedTo: ["lymph-cisterna-chyli", "art-celiac-trunk", "organ-liver", "organ-stomach", "dig-spleen", "dig-pancreas"],
    clinicalRelevance:
      "Serves as the final common abdominal relay hub for upper-GI infections and cancers before fluid climbs into the thoracic duct.",
    clinicalImpact:
      "Deep retroperitoneal swelling here requires abdominal CT/MRI or endoscopic ultrasound for evaluation.",
    funFact:
      "Your gut's three major abdominal arteries (celiac, SMA, IMA) each own a matching crown of lymph nodes perched right at their aortic root!",
    researchSectionId: "lymphatic-immune-system",
    researchKey: "celiac-lymph-nodes",
    histology: "Preaortic secondary lymphoid nodes receiving foregut visceral afferent lymphatics.",
    biologyTopics: ["Foregut visceral lymph drainage", "T12 preaortic hub"],
    bloodSupply: "Celiac trunk adventitial twigs.",
    innervation: "Celiac autonomic plexus.",
    sources: [
      {
        title: "21.1 Anatomy of the Lymphatic and Immune Systems",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/21-1-anatomy-of-the-lymphatic-and-immune-systems",
        note: "Covers abdominal intestinal trunk drainage into cisterna chyli.",
      },
      {
        title: "21.2 Barrier Defenses and the Innate Immune Response",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/21-2-barrier-defenses-and-the-innate-immune-response",
        note: "Details celiac, SMA, and IMA preaortic nodal hubs.",
      },
    ],
    organShape: {
      kind: "lymph_nodes",
      center: [-0.0033, 1.1040, -0.0120],
      scale: [0.016, 0.0272, 0.0276],
    },
  },
  {
    id: "lymph-mesenteric",
    name: "Mesenteric Lymph Nodes & Intestinal Lacteals",
    latinName: "Nodi lymphoidei mesenterici",
    system: "lymphatic",
    subsystem: "Abdominal & Pelvic Nodes",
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
      "lymph-peyers-patches",
      "dig-jejunum",
      "dig-ileum",
      "dig-cecum-appendix",
      "dig-mesentery",
      "art-mesenteric-superior",
    ],
    clinicalRelevance:
      "Viral stomach or respiratory infections in children and young adults frequently inflame these nodes (mesenteric adenitis), producing sharp right-lower-abdominal pain that closely mimics appendicitis before resolving on its own.",
    clinicalImpact:
      "Inflammation causes tender mid- and right-lower-belly pain, while blockage of intestinal lacteals prevents dietary fat absorption and leaks protein back into the gut or belly.",
    funFact:
      "Because dietary fats ride these mesenteric lymphatics straight to the cisterna chyli and thoracic duct, fats from your meal actually bypass the liver on their first lap and pour straight into your left collarbone vein.",
    researchSectionId: "lymphatic-immune-system",
    researchKey: "mesenteric-lymph-nodes",
    histology: "Over 100 secondary nodes embedded across the mesentery; central villus lacteals lined by overlapping button-junction endothelium.",
    biologyTopics: ["Chylomicron lipid bypass", "Mesenteric adenitis vs appendicitis", "Gut pathogen containment"],
    bloodSupply: "Superior mesenteric artery arcades.",
    innervation: "Superior mesenteric autonomic plexus.",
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
    organShape: {
      kind: "lymph_nodes",
      center: [-0.0048, 1.0472, 0.0156],
      scale: [0.0373, 0.048, 0.028],
    },
  },
  {
    id: "lymph-peyers-patches",
    name: "Peyer's Patches (GALT Ileal Follicles)",
    latinName: "Folliculi lymphatici aggregati (Peyer)",
    system: "lymphatic",
    subsystem: "Secondary & Mucosal Immunity",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "node_chain",
    color: "#d9f99d",
    radiusMm: 5.5,
    points: [
      [0.012, 0.962, 0.052],
      [-0.022, 0.948, 0.048],
      [-0.056, 0.954, 0.040],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Samples trillions of gut microbes to balance tolerance vs IgA defense",
    whatItDoes:
      "Flat egg-shaped clusters of gut-associated lymphoid tissue (GALT) embedded directly inside the wall of the lower small intestine (ileum). Specialized flat microfold (M) cells continuously grab samples of passing food proteins and gut bacteria—teaching your immune system to ignore helpful flora while neutralizing dangerous foodborne pathogens.",
    pathwaySummary:
      "Line the anti-mesenteric border of the ileum, heaviest near the terminal ileum just upstream of the ileocecal valve, draining into the mesenteric lymph nodes.",
    connectedTo: ["dig-ileum", "lymph-mesenteric", "dig-cecum-appendix"],
    clinicalRelevance:
      "Play a central role in secretory IgA gut defense, oral vaccine priming, and immune-tolerance balance; excessive inflammation around ileal lymphoid tissue occurs in Crohn's disease and typhoid fever.",
    clinicalImpact:
      "Disturbed GALT sampling contributes to chronic inflammatory bowel disease or heightened food allergies.",
    funFact:
      "Roughly 70% of your entire body's antibody-making immune cells live along your digestive lining—making Peyer's patches the quiet command hub of your biggest immune frontier!",
    researchSectionId: "lymphatic-immune-system",
    researchKey: "peyers-patches-galt",
    histology: "Aggregated B-cell lymphoid follicles with T-cell interfollicular zones situated beneath specialized dome epithelium containing antigen-ferrying M cells.",
    biologyTopics: ["M-cell transcytosis", "Secretory IgA mucosal barrier", "Oral immune tolerance"],
    bloodSupply: "Ileal vasa recta from superior mesenteric artery.",
    innervation: "Enteric mucosal immune-neuro crosstalk.",
    sources: [
      {
        title: "21.1 Anatomy of the Lymphatic and Immune Systems",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/21-1-anatomy-of-the-lymphatic-and-immune-systems",
        note: "Covers MALT and ileal Peyer's patches.",
      },
      {
        title: "The Small Intestine",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/abdomen/gi-tract/small-intestine/",
        note: "Identifies Peyer's patches as a hallmark histological feature of the ileum.",
      },
    ],
  },
  {
    id: "lymph-para-aortic",
    name: "Para-Aortic (Lumbar) Lymph Nodes",
    latinName: "Nodi lymphoidei lumbales (paraaortici)",
    system: "lymphatic",
    subsystem: "Abdominal & Pelvic Nodes",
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
    researchKey: "para-aortic-nodes",
    histology: "Chains of retroperitoneal secondary lymph nodes wrapped around the great abdominal vessels.",
    biologyTopics: ["Lumbar lymphatic trunks", "Retroperitoneal imaging staging"],
    bloodSupply: "Lumbar and aortic adventitial branches.",
    innervation: "Intermesenteric autonomic plexus.",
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
    organShape: {
      kind: "lymph_nodes",
      center: [-0.0010, 1.0350, -0.0305],
      scale: [0.0175, 0.048, 0.0144],
    },
  },
  {
    id: "lymph-iliac-left",
    name: "Left Iliac Lymph Node Chain",
    latinName: "Nodi lymphoidei iliaci sinistri",
    system: "lymphatic",
    subsystem: "Abdominal & Pelvic Nodes",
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
    researchKey: "iliac-nodes-left",
    histology: "External, internal, and common iliac nodal clusters embedded in retroperitoneal pelvic fascia.",
    biologyTopics: ["Arterial-pulsation lymph propulsion", "Pelvic nodal staging"],
    bloodSupply: "Iliac arterial twigs.",
    innervation: "Pelvic autonomic plexus.",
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
    organShape: {
      kind: "lymph_nodes",
      center: [0.0535, 0.9410, 0.0015],
      scale: [0.042, 0.048, 0.028],
    },
  },
  {
    id: "lymph-iliac-right",
    name: "Right Iliac Lymph Node Chain",
    latinName: "Nodi lymphoidei iliaci dextri",
    system: "lymphatic",
    subsystem: "Abdominal & Pelvic Nodes",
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
    researchKey: "iliac-nodes-right",
    histology: "Secondary lymphoid nodes paired along iliac vascular sheaths.",
    biologyTopics: ["Lymphangion rhythmic pumping", "Pelvic visceral drainage"],
    bloodSupply: "Right iliac arterial twigs.",
    innervation: "Pelvic autonomic plexus.",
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
    organShape: {
      kind: "lymph_nodes",
      center: [-0.0535, 0.9410, 0.0015],
      scale: [0.042, 0.048, 0.028],
    },
  },
  {
    id: "lymph-inguinal-left",
    name: "Left Inguinal Lymph Node Cluster",
    latinName: "Nodi lymphoidei inguinales sinistri",
    system: "lymphatic",
    subsystem: "Lower Limb & Inguinal Nodes",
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
      "lymph-popliteal-left",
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
    researchKey: "inguinal-nodes-left",
    histology: "Superficial T-shaped nodes and deep femoral-canal nodes (Cloquet's node) with classic follicular architecture.",
    biologyTopics: ["NAVEL femoral triangle landmark", "Foot-to-groin lymph relay"],
    bloodSupply: "Superficial circumflex iliac and superficial external pudendal twigs.",
    innervation: "Autonomic hilar twigs.",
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
    organShape: {
      kind: "lymph_nodes",
      center: [0.0900, 0.8595, 0.0335],
      scale: [0.016, 0.048, 0.0177],
    },
  },
  {
    id: "lymph-inguinal-right",
    name: "Right Inguinal Lymph Node Cluster",
    latinName: "Nodi lymphoidei inguinales dextri",
    system: "lymphatic",
    subsystem: "Lower Limb & Inguinal Nodes",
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
      "lymph-popliteal-right",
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
    researchKey: "inguinal-nodes-right",
    histology: "Superficial and deep inguinal lymph node packets inside Scarpa's fascia and femoral canal.",
    biologyTopics: ["Cloquet's femoral canal node", "Muscle-pump lymph ascent"],
    bloodSupply: "Right femoral arterial superficial branches.",
    innervation: "Autonomic hilar twigs.",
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
    organShape: {
      kind: "lymph_nodes",
      center: [-0.0900, 0.8595, 0.0335],
      scale: [0.016, 0.048, 0.0177],
    },
  },
  {
    id: "lymph-popliteal-left",
    name: "Left Popliteal Lymph Nodes",
    latinName: "Nodi lymphoidei poplitei sinistri",
    system: "lymphatic",
    subsystem: "Lower Limb & Inguinal Nodes",
    region: "lower_limb",
    layerDepth: 3,
    shapeKind: "node_chain",
    color: "#4ade80",
    radiusMm: 4.5,
    points: [
      [0.098, 0.492, -0.022],
      [0.098, 0.470, -0.026],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Behind-knee station filtering outer left foot & calf (small saphenous path)",
    whatItDoes:
      "Tucked deep behind the left knee to screen tissue fluid climbing up the back of the calf alongside the small saphenous vein from the heel and lateral foot edge before relaying it deep along femoral vessels to the groin.",
    pathwaySummary:
      "Embed in the adipose cushion of the left popliteal fossa directly behind the knee joint beside the popliteal artery and vein.",
    connectedTo: ["lymph-inguinal-left", "vein-saphenous-left", "vein-tibial-left"],
    clinicalRelevance:
      "Just like elbow nodes track the pinky side of the hand, popliteal nodes track the lateral/back side of the foot and heel—swelling with infections on the outer left ankle or heel.",
    clinicalImpact:
      "Deep location hides mild swelling unless significantly enlarged.",
    funFact:
      "Fluid from your big toe skips straight past the back of your knee all the way up to your groin—only the pinky-toe edge takes the pit stop here!",
    researchSectionId: "lymphatic-immune-system",
    researchKey: "popliteal-nodes-left",
    histology: "Small encapsulated lymph nodes (~4–6 nodes) inside popliteal fossa fat.",
    biologyTopics: ["Small vs great saphenous lymph split", "Lateral foot sentinel station"],
    bloodSupply: "Genicular twigs of left popliteal artery.",
    innervation: "Autonomic hilar twigs.",
    sources: [
      {
        title: "Lymphatics of the Lower Limb",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/lower-limb/vessels/lymphatics/",
        note: "Explains small saphenous lymph drainage into popliteal nodes.",
      },
      {
        title: "21.1 Anatomy of the Lymphatic and Immune Systems",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/21-1-anatomy-of-the-lymphatic-and-immune-systems",
        note: "Overview of lower-limb lymph node relay.",
      },
    ],
    organShape: {
      kind: "lymph_nodes",
      center: [0.0980, 0.4810, -0.0240],
      scale: [0.016, 0.0261, 0.014],
    },
  },
  {
    id: "lymph-popliteal-right",
    name: "Right Popliteal Lymph Nodes",
    latinName: "Nodi lymphoidei poplitei dextri",
    system: "lymphatic",
    subsystem: "Lower Limb & Inguinal Nodes",
    region: "lower_limb",
    layerDepth: 3,
    shapeKind: "node_chain",
    color: "#4ade80",
    radiusMm: 4.5,
    points: [
      [-0.098, 0.492, -0.022],
      [-0.098, 0.470, -0.026],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Behind-knee station filtering outer right foot & calf (small saphenous path)",
    whatItDoes:
      "Filters returning interstitial fluid from the right heel, posterior calf, and lateral foot border behind the right knee before sending clean fluid upward along the deep femoral chain.",
    pathwaySummary:
      "Resides deep inside the right popliteal fossa flanking the right popliteal vein and artery.",
    connectedTo: ["lymph-inguinal-right", "vein-saphenous-right", "vein-tibial-right"],
    clinicalRelevance:
      "Clinicians evaluate the popliteal fossa for tender nodes when a patient has persistent outer-foot or Achilles-area skin infections.",
    clinicalImpact:
      "Obstruction here slows back-of-calf lymph clearing, contributing to mild ankle puffiness.",
    funFact:
      "Every time you bend and straighten your knee on a walk, the popliteal space opens and squeezes gently like a bellows pushing lymph uphill!",
    researchSectionId: "lymphatic-immune-system",
    researchKey: "popliteal-nodes-right",
    histology: "Cluster of 4–6 small secondary lymphoid nodes nested in protective popliteal fat.",
    biologyTopics: ["Knee flexion bellows effect", "Small saphenous companion path"],
    bloodSupply: "Right popliteal genicular arterial twigs.",
    innervation: "Autonomic hilar twigs.",
    sources: [
      {
        title: "Lymphatics of the Lower Limb",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/lower-limb/vessels/lymphatics/",
        note: "Covers popliteal to deep inguinal drainage.",
      },
      {
        title: "Lymphedema",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/lymphedema.html",
        note: "Plain-English guide to leg fluid return.",
      },
    ],
    organShape: {
      kind: "lymph_nodes",
      center: [-0.0980, 0.4810, -0.0240],
      scale: [0.016, 0.0261, 0.014],
    },
  },
  {
    id: "lymph-marrow-sternal",
    name: "Sternal Red Bone Marrow Hub",
    latinName: "Medulla ossium rubra sterni",
    system: "lymphatic",
    subsystem: "Primary Lymphoid Organs",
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
    researchKey: "sternal-red-marrow",
    histology: "Hematopoietic cords of stem cells, megakaryocytes, erythroblastic islands, and developing B cells surrounding leaky fenestrated sinusoids inside cancellous trabeculae.",
    biologyTopics: ["Hematopoietic stem cell niche", "Adult red vs yellow marrow map", "B-lymphocyte bone marrow maturation"],
    bloodSupply: "Perforating sternal branches of internal thoracic arteries.",
    innervation: "Autonomic sympathetic fibers regulating stem-cell mobilization.",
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
    subsystem: "Primary Lymphoid Organs",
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
    researchKey: "pelvic-red-marrow",
    histology: "Dense hematopoietic marrow (~40–60% cellularity in mid-adults) packed between pelvic cancellous bone trabeculae.",
    biologyTopics: ["Iliac crest biopsy site", "Hematopoietic transplant harvest", "B-cell central tolerance"],
    bloodSupply: "Iliolumbar, superior gluteal, and deep circumflex iliac nutrient vessels.",
    innervation: "Periosteal and marrow sympathetic vasomotor nerves.",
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
  {
    id: "lymph-marrow-femoral-left",
    name: "Left Proximal Femoral Red Marrow",
    latinName: "Medulla ossium rubra femoris sinistri",
    system: "lymphatic",
    subsystem: "Primary Lymphoid Organs",
    region: "lower_limb",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#84cc16",
    radiusMm: 9.0,
    points: [
      [0.098, 0.858, -0.002],
      [0.096, 0.818, -0.002],
      [0.096, 0.772, -0.002],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Active proximal hip/neck red marrow reserve; converts to yellow distally",
    whatItDoes:
      "Preserves pockets of blood- and immune-cell-making red marrow inside the spongy head, neck, and upper shaft of the left femur—partnering with the pelvis and spine while the lower shaft stores energy-rich yellow fatty marrow.",
    pathwaySummary:
      "Extends inside the proximal medullary cavity and trabecular head/trochanters of the left femur directly adjacent to the hip joint.",
    connectedTo: ["bone-femur-left", "lymph-marrow-pelvic", "art-femoral-left"],
    clinicalRelevance:
      "During severe chronic anemia or major blood loss, fatty yellow marrow down the femoral shaft can actually switch back into active red marrow to ramp up RBC output!",
    clinicalImpact:
      "Femoral shaft fractures release marrow fat droplets that rarely travel to lung capillaries (fat embolism syndrome).",
    funFact:
      "At birth, nearly every single bone in your body is filled with bright red blood-making marrow—by adulthood, only flat axial bones plus the tops of your thigh and upper-arm bones keep the red factory running.",
    researchSectionId: "lymphatic-immune-system",
    researchKey: "femoral-red-marrow-left",
    histology: "Mixed trabecular red hematopoietic islands transitioning inferiorly into yellow adipocyte-rich marrow.",
    biologyTopics: ["Yellow-to-red marrow reconversion", "Fat embolism pathophysiology"],
    bloodSupply: "Medial/lateral circumflex femoral and proximal femoral nutrient arteries.",
    innervation: "Autonomic intraosseous nerves.",
    sources: [
      {
        title: "18.2 Production of the Formed Elements",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/18-2-production-of-the-formed-elements",
        note: "Covers red vs yellow bone marrow distribution in proximal femur.",
      },
      {
        title: "Bone Marrow Diseases",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/bonemarrowdiseases.html",
        note: "Overview of marrow physiology.",
      },
    ],
  },
  {
    id: "lymph-marrow-femoral-right",
    name: "Right Proximal Femoral Red Marrow",
    latinName: "Medulla ossium rubra femoris dextri",
    system: "lymphatic",
    subsystem: "Primary Lymphoid Organs",
    region: "lower_limb",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#84cc16",
    radiusMm: 9.0,
    points: [
      [-0.098, 0.858, -0.002],
      [-0.096, 0.818, -0.002],
      [-0.096, 0.772, -0.002],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Active proximal hip/neck red marrow reserve; converts to yellow distally",
    whatItDoes:
      "Works identically with the left proximal femur to retain lifelong hematopoietic stem cells producing red blood cells, platelets, neutrophils, and B lymphocytes right inside the upper hip bone shaft.",
    pathwaySummary:
      "Occupies the proximal cancellous head, neck, intertrochanteric region, and upper shaft cavity of the right femur.",
    connectedTo: ["bone-femur-right", "lymph-marrow-pelvic", "art-femoral-right"],
    clinicalRelevance:
      "MRI easily distinguishes healthy fatty yellow marrow (bright) from cellular active red marrow (darker), helping clinicians spot marrow stress or infiltration quickly.",
    clinicalImpact:
      "Severe hip trauma can disrupt delicate marrow blood flow inside the femoral head (avascular necrosis).",
    funFact:
      "Your body's marrow reserves inside both proximal thigh bones act as a built-in emergency backup generator whenever altitude or blood loss boosts oxygen demand.",
    researchSectionId: "lymphatic-immune-system",
    researchKey: "femoral-red-marrow-right",
    histology: "Trabecular hematopoietic sinusoids grading distally into fatty yellow marrow.",
    biologyTopics: ["Erythropoietin marrow stimulation", "MRI marrow signal interpretation"],
    bloodSupply: "Right circumflex femoral and nutrient femoral arteries.",
    innervation: "Autonomic intraosseous nerve fibers.",
    sources: [
      {
        title: "18.2 Production of the Formed Elements",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/18-2-production-of-the-formed-elements",
        note: "Details adult active red marrow hubs.",
      },
      {
        title: "Bone Marrow Diseases",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/bonemarrowdiseases.html",
        note: "Plain-English guide to blood-cell marrow function.",
      },
    ],
  },
];
