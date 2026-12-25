import type { AnatomyStructure } from "../types.ts";

export const ARTERIAL_STRUCTURES: AnatomyStructure[] = [
  {
    id: "art-aorta-asc",
    name: "Ascending Aorta",
    latinName: "Aorta ascendens",
    system: "arterial",
    subsystem: "Aorta & Great Vessels",
    region: "thorax",
    color: "#dc2626",
    radiusMm: 14.5,
    points: [
      [0.015, 1.265, 0.04],
      [0.012, 1.278, 0.039],
      [0.008, 1.292, 0.038],
      [0.004, 1.307, 0.036],
      [0.002, 1.318, 0.034],
      [0.005, 1.325, 0.032],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Peak 100–120 cm/s (systole); mean ~25–30 cm/s",
    whatItDoes:
      "The body's largest arterial outflow segment, receiving every drop of oxygenated blood pumped by the left ventricle and absorbing systolic pressure waves through its elastic wall.",
    pathwaySummary:
      "Begins at the aortic valve root inside the pericardial sac, ascends slightly forward and to the anatomical right for about 5 cm, and transitions into the aortic arch at the level of the sternal angle (T4/T5).",
    connectedTo: [
      "organ-heart",
      "art-coronary-left",
      "art-coronary-right",
      "art-aorta-arch",
    ],
    clinicalRelevance:
      "Dilation of the aortic root or ascending aorta (thoracic aortic aneurysm) and Stanford Type A aortic dissection are life-threatening emergencies because they can disrupt the aortic valve, block coronary ostia, or rupture into the pericardium causing tamponade.",
    funFact:
      "Rich concentric sheets of elastin let the ascending aorta expand slightly with every heartbeat and recoil during diastole—the Windkessel effect that keeps blood flowing smoothly between beats.",
    researchSectionId: "systemic-arterial-tree",
    sources: [
      {
        title: "Anatomy, Thorax, Heart Aorta",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK538140/",
        note: "Covers aortic segments, wall layers, root sinuses, and dissection zones.",
      },
      {
        title: "20.5 Circulatory Pathways",
        publisher: "OpenStax Anatomy & Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-5-circulatory-pathways",
      },
      {
        title: "Aortic Aneurysm",
        publisher: "MedlinePlus (NLM)",
        url: "https://medlineplus.gov/aorticaneurysm.html",
      },
    ],
  },
  {
    id: "art-aorta-arch",
    name: "Aortic Arch",
    latinName: "Arcus aortae",
    system: "arterial",
    subsystem: "Aorta & Great Vessels",
    region: "thorax",
    color: "#dc2626",
    radiusMm: 13.5,
    points: [
      [0.005, 1.325, 0.032],
      [-0.008, 1.345, 0.024],
      [0.001, 1.352, 0.017],
      [0.007, 1.35, 0.014],
      [0.014, 1.348, 0.007],
      [0.02, 1.344, 0.0],
      [0.02, 1.339, -0.011],
      [0.015, 1.33, -0.02],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Peak 80–110 cm/s (systole)",
    whatItDoes:
      "Distributes oxygenated blood upward to the brain, face, neck, and both arms via three major branches while redirecting the remaining high-pressure stream downward toward the trunk and legs.",
    pathwaySummary:
      "Curves superiorly, posteriorly, and to the anatomical left over the pulmonary trunk and left main bronchus, giving off the brachiocephalic trunk, left common carotid artery, and left subclavian artery before becoming the descending thoracic aorta.",
    connectedTo: [
      "art-aorta-asc",
      "art-brachiocephalic",
      "art-carotid-common-left",
      "art-subclavian-left",
      "art-aorta-thoracic",
    ],
    clinicalRelevance:
      "Coarctation of the aorta (congenital narrowing near the ligamentum arteriosum) raises blood pressure in the arms while reducing femoral pulses; arch atherosclerosis also raises embolic stroke risk.",
    funFact:
      "The aortic arch carries built-in stretch sensors (baroreceptors) that fire continuously to the brainstem so your heart rate adjusts within seconds when you stand up.",
    researchSectionId: "systemic-arterial-tree",
    sources: [
      {
        title: "The Aorta",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/thorax/vessels/aorta/",
      },
      {
        title: "Anatomy, Thorax, Heart Aorta",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK538140/",
      },
      {
        title: "20.5 Circulatory Pathways",
        publisher: "OpenStax Anatomy & Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-5-circulatory-pathways",
      },
    ],
  },
  {
    id: "art-aorta-thoracic",
    name: "Descending Thoracic Aorta",
    latinName: "Aorta thoracica",
    system: "arterial",
    subsystem: "Aorta & Great Vessels",
    region: "thorax",
    color: "#ef4444",
    radiusMm: 11.8,
    points: [
      [0.015, 1.33, -0.02],
      [0.018, 1.305, -0.023],
      [0.017, 1.278, -0.025],
      [0.015, 1.25, -0.026],
      [0.014, 1.224, -0.026],
      [0.013, 1.202, -0.025],
      [0.012, 1.18, -0.025],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Peak 70–95 cm/s (systole)",
    whatItDoes:
      "Conveys systemic blood down the posterior chest wall while feeding the intercostal muscles, spinal cord, esophagus, bronchi, and pericardium via slender paired and unpaired branches.",
    pathwaySummary:
      "Begins at the T4 vertebral level distal to the aortic arch, descends in the posterior mediastinum just left of the vertebral midline, and passes through the diaphragm's aortic hiatus at T12.",
    connectedTo: ["art-aorta-arch", "art-aorta-abdominal"],
    clinicalRelevance:
      "Blunt rapid-deceleration trauma (such as high-speed collisions) can tear the aorta near the junction of the arch and thoracic segment (aortic isthmus). Descending thoracic aneurysms can also compress the esophagus or recurrent laryngeal nerve.",
    funFact:
      "Its posterior intercostal branches anastomose with anterior intercostals, giving the ribcage a redundant arterial loop that can enlarge dramatically in aortic coarctation.",
    researchSectionId: "systemic-arterial-tree",
    sources: [
      {
        title: "Anatomy, Thorax, Heart Aorta",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK538140/",
      },
      {
        title: "The Aorta",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/thorax/vessels/aorta/",
      },
      {
        title: "20.1 Structure and Function of Blood Vessels",
        publisher: "OpenStax Anatomy & Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-1-structure-and-function-of-blood-vessels",
      },
    ],
  },
  {
    id: "art-aorta-abdominal",
    name: "Abdominal Aorta",
    latinName: "Aorta abdominalis",
    system: "arterial",
    subsystem: "Aorta & Visceral Branches",
    region: "abdomen_pelvis",
    color: "#ef4444",
    radiusMm: 10.5,
    points: [
      [0.012, 1.18, -0.025],
      [0.011, 1.155, -0.024],
      [0.011, 1.132, -0.023],
      [0.011, 1.108, -0.023],
      [0.011, 1.076, -0.022],
      [0.011, 1.045, -0.021],
      [0.01, 1.022, -0.02],
      [0.01, 1.0, -0.02],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Peak 60–90 cm/s (pulsatile, triphasic at rest)",
    whatItDoes:
      "Serves as the main retroperitoneal arterial trunk supplying the liver, stomach, spleen, intestines, kidneys, adrenal glands, gonads, abdominal wall, and both lower limbs.",
    pathwaySummary:
      "Enters the abdomen at T12 immediately anterior to the lumbar spine, gives off the celiac trunk (T12), SMA (L1), renal arteries (L1–L2), and IMA (L3), and bifurcates at L4 (roughly umbilical level) into the left and right common iliac arteries.",
    connectedTo: [
      "art-aorta-thoracic",
      "art-celiac-trunk",
      "art-mesenteric-superior",
      "art-renal-left",
      "art-renal-right",
      "art-mesenteric-inferior",
      "art-iliac-left",
      "art-iliac-right",
    ],
    clinicalRelevance:
      "Most abdominal aortic aneurysms (AAAs) form below the renal arteries where elastin density tapers. Ultrasound screening is recommended for older adults with smoking history or family risk because rupture carries very high mortality.",
    funFact:
      "In slender adults lying supine, the abdominal aorta's pulse can be visibly seen and gently felt just above and slightly left of the belly button.",
    researchSectionId: "visceral-and-limb-perfusion",
    sources: [
      {
        title: "Aortic Aneurysm",
        publisher: "MedlinePlus (NLM)",
        url: "https://medlineplus.gov/aorticaneurysm.html",
      },
      {
        title: "Anatomy, Thorax, Heart Aorta",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK538140/",
      },
      {
        title: "20.5 Circulatory Pathways",
        publisher: "OpenStax Anatomy & Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-5-circulatory-pathways",
      },
    ],
  },
  {
    id: "art-coronary-left",
    name: "Left Coronary Artery (LAD & Circumflex)",
    latinName: "Arteria coronaria sinistra",
    system: "arterial",
    subsystem: "Coronary Circulation",
    region: "thorax",
    color: "#f43f5e",
    radiusMm: 2.3,
    points: [
      [0.024, 1.268, 0.044],
      [0.036, 1.265, 0.056],
      [0.046, 1.258, 0.068],
      [0.052, 1.244, 0.074],
      [0.056, 1.228, 0.076],
      [0.06, 1.215, 0.074],
      [0.064, 1.205, 0.072],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Peak 25–45 cm/s (predominantly diastolic flow)",
    whatItDoes:
      "Delivers oxygenated blood to the bulk of the left ventricle, the anterior two-thirds of the interventricular septum, and the left atrium via its left anterior descending (LAD) and circumflex branches.",
    pathwaySummary:
      "Originates from the left aortic sinus just above the aortic valve, passes between the pulmonary trunk and left auricle, and divides into the LAD descending the anterior interventricular groove toward the cardiac apex and the circumflex sweeping posteriorly.",
    connectedTo: ["art-aorta-asc", "organ-heart"],
    clinicalRelevance:
      "Proximal occlusion of the LAD cuts blood flow to a massive share of the left ventricle's pumping muscle, producing severe anterior ST-elevation myocardial infarction (STEMI) and cardiogenic shock if not rapidly reopened.",
    funFact:
      "Unlike nearly every other artery in the body, coronary blood flow peaks during diastole—when the heart muscle relaxes and stops squeezing its own embedded vessels.",
    researchSectionId: "coronary-circulation",
    sources: [
      {
        title: "Anatomy, Thorax, Heart Coronary Arteries",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK534790/",
      },
      {
        title: "Coronary Arteries",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/thorax/vessels/coronary-arteries/",
      },
      {
        title: "Coronary Artery Disease",
        publisher: "MedlinePlus (NLM)",
        url: "https://medlineplus.gov/coronaryarterydisease.html",
      },
    ],
  },
  {
    id: "art-coronary-right",
    name: "Right Coronary Artery",
    latinName: "Arteria coronaria dextra",
    system: "arterial",
    subsystem: "Coronary Circulation",
    region: "thorax",
    color: "#f43f5e",
    radiusMm: 2.1,
    points: [
      [0.008, 1.266, 0.048],
      [-0.003, 1.258, 0.06],
      [-0.009, 1.244, 0.066],
      [-0.006, 1.226, 0.068],
      [0.002, 1.21, 0.066],
      [0.012, 1.198, 0.062],
      [0.022, 1.196, 0.05],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Peak 20–40 cm/s (diastolic dominant)",
    whatItDoes:
      "Supplies the right atrium, right ventricle, inferior wall of the left ventricle (in right-dominant hearts), and the heart's electrical pacemakers—the SA node and AV node.",
    pathwaySummary:
      "Arises from the anterior (right) aortic sinus, courses anteriorly and downward in the right atrioventricular sulcus, gives off marginal branches along the inferior border, and turns posteriorly toward the crux of the heart.",
    connectedTo: ["art-aorta-asc", "organ-heart"],
    clinicalRelevance:
      "Blockage of the right coronary artery frequently triggers inferior myocardial infarction accompanied by slow heart rates (bradycardia) or AV heart block because it supplies the cardiac conduction nodes in most adults.",
    funFact:
      "Roughly 80–85% of humans are 'right-dominant,' meaning the right coronary artery gives rise to the posterior descending artery supplying the back third of the septum.",
    researchSectionId: "coronary-circulation",
    sources: [
      {
        title: "Anatomy, Thorax, Heart Coronary Arteries",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK534790/",
      },
      {
        title: "19.1 Heart Anatomy",
        publisher: "OpenStax Anatomy & Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/19-1-heart-anatomy",
      },
      {
        title: "American Heart Association Health Topics",
        publisher: "American Heart Association",
        url: "https://www.heart.org/en/health-topics/",
      },
    ],
  },
  {
    id: "art-brachiocephalic",
    name: "Brachiocephalic Trunk",
    latinName: "Truncus brachiocephalicus",
    system: "arterial",
    subsystem: "Aorta & Great Vessels",
    region: "thorax",
    color: "#dc2626",
    radiusMm: 6.2,
    points: [
      [-0.008, 1.345, 0.024],
      [-0.014, 1.358, 0.023],
      [-0.02, 1.371, 0.021],
      [-0.026, 1.383, 0.018],
      [-0.032, 1.394, 0.016],
      [-0.036, 1.402, 0.014],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Peak 70–100 cm/s (systole)",
    whatItDoes:
      "The first and widest branch of the aortic arch, routing oxygenated blood to the entire anatomical right side of the head, neck, and right upper limb.",
    pathwaySummary:
      "Ascends obliquely upward, posteriorly, and to the anatomical right behind the right sternoclavicular joint for 4–5 cm before dividing into the right common carotid artery and right subclavian artery.",
    connectedTo: [
      "art-aorta-arch",
      "art-carotid-common-right",
      "art-subclavian-right",
    ],
    clinicalRelevance:
      "In older adults, tortuosity or atherosclerotic stenosis of the brachiocephalic trunk can cause dizziness, arm claudication, or asymmetric blood pressure readings between the left and right arms.",
    funFact:
      "In normal human anatomy, only the right side has a brachiocephalic artery—on the left, the common carotid and subclavian arteries arise directly from the aortic arch.",
    researchSectionId: "systemic-arterial-tree",
    sources: [
      {
        title: "The Aorta",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/thorax/vessels/aorta/",
      },
      {
        title: "20.5 Circulatory Pathways",
        publisher: "OpenStax Anatomy & Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-5-circulatory-pathways",
      },
    ],
  },
  {
    id: "art-carotid-common-left",
    name: "Left Common Carotid Artery",
    latinName: "Arteria carotis communis sinistra",
    system: "arterial",
    subsystem: "Cerebral & Neck Supply",
    region: "head_neck",
    color: "#ef4444",
    radiusMm: 4.1,
    points: [
      [0.007, 1.35, 0.014],
      [0.015, 1.376, 0.016],
      [0.023, 1.404, 0.017],
      [0.031, 1.432, 0.017],
      [0.037, 1.458, 0.015],
      [0.041, 1.482, 0.013],
      [0.042, 1.505, 0.012],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Peak 60–95 cm/s (systole)",
    whatItDoes:
      "Carries oxygenated blood straight from the aortic arch up the left side of the neck to supply the left cerebral hemisphere, face, scalp, and neck structures.",
    pathwaySummary:
      "Arises directly from the aortic arch as its second branch, travels vertically inside the left carotid sheath alongside the internal jugular vein and vagus nerve, and bifurcates near the upper border of the thyroid cartilage (C3–C4).",
    connectedTo: ["art-aorta-arch", "art-carotid-internal-left"],
    clinicalRelevance:
      "Because it travels superficially beside the trachea, clinicians palpate the carotid pulse here during cardiac arrest checks and listen with a stethoscope for bruits caused by atherosclerotic plaque.",
    funFact:
      "The slight widening just before its fork—the carotid sinus—acts as a real-time blood pressure gauge that helps prevent fainting.",
    researchSectionId: "cerebral-perfusion",
    sources: [
      {
        title: "Carotid System",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/head/vessels/carotid-system/",
      },
      {
        title: "Carotid Artery Disease",
        publisher: "MedlinePlus (NLM)",
        url: "https://medlineplus.gov/carotidarterydisease.html",
      },
      {
        title: "Anatomy, Head and Neck: Cerebral Blood Flow",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK538134/",
      },
    ],
  },
  {
    id: "art-carotid-common-right",
    name: "Right Common Carotid Artery",
    latinName: "Arteria carotis communis dextra",
    system: "arterial",
    subsystem: "Cerebral & Neck Supply",
    region: "head_neck",
    color: "#ef4444",
    radiusMm: 4.1,
    points: [
      [-0.036, 1.402, 0.014],
      [-0.037, 1.422, 0.015],
      [-0.038, 1.442, 0.016],
      [-0.04, 1.462, 0.015],
      [-0.041, 1.484, 0.014],
      [-0.042, 1.505, 0.012],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Peak 60–95 cm/s (systole)",
    whatItDoes:
      "Delivers oxygen-rich blood up the anatomical right side of the neck toward the right cerebral hemisphere, eye, face, and oral/nasal cavities.",
    pathwaySummary:
      "Branches from the brachiocephalic trunk behind the right sternoclavicular joint, climbs within the right carotid sheath alongside the internal jugular vein and vagus nerve, and divides at the C3–C4 level into internal and external carotids.",
    connectedTo: ["art-brachiocephalic", "art-carotid-internal-right"],
    clinicalRelevance:
      "The common carotid bifurcation is a hotspot for turbulent shear stress and fatty plaque buildup; narrowing greater than 70% may warrant carotid endarterectomy or stenting to reduce ischemic stroke risk.",
    funFact:
      "Even though the brain makes up only ~2% of adult body weight, the paired carotids plus vertebral arteries deliver roughly 15–20% of the heart's entire resting output.",
    researchSectionId: "cerebral-perfusion",
    sources: [
      {
        title: "Carotid System",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/head/vessels/carotid-system/",
      },
      {
        title: "Carotid Artery Disease",
        publisher: "MedlinePlus (NLM)",
        url: "https://medlineplus.gov/carotidarterydisease.html",
      },
      {
        title: "20.5 Circulatory Pathways",
        publisher: "OpenStax Anatomy & Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-5-circulatory-pathways",
      },
    ],
  },
  {
    id: "art-carotid-internal-left",
    name: "Left Internal & External Carotid Artery",
    latinName: "Arteria carotis interna et externa sinistra",
    system: "arterial",
    subsystem: "Cerebral & Neck Supply",
    region: "head_neck",
    color: "#f43f5e",
    radiusMm: 2.8,
    points: [
      [0.042, 1.505, 0.012],
      [0.041, 1.525, 0.01],
      [0.039, 1.545, 0.008],
      [0.034, 1.564, 0.009],
      [0.027, 1.582, 0.012],
      [0.021, 1.596, 0.014],
      [0.016, 1.608, 0.014],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Peak 50–80 cm/s (low-resistance continuous brain flow)",
    whatItDoes:
      "The internal carotid supplies the anterior two-thirds of the left cerebral hemisphere and left eye via the ophthalmic artery, while its companion external carotid feeds the left face, tongue, jaw, and scalp.",
    pathwaySummary:
      "Continues upward from the C3–C4 carotid bifurcation; the internal branch gives off zero neck branches, enters the skull through the petrous carotid canal, winds in an S-shaped carotid siphon through the cavernous sinus, and joins the Circle of Willis.",
    connectedTo: [
      "art-carotid-common-left",
      "art-circle-willis",
      "organ-brain",
    ],
    clinicalRelevance:
      "Tiny clots dislodged from plaque here can cause transient monocular blindness (amaurosis fugax) or right-sided weakness and aphasia (a left-hemisphere ischemic stroke).",
    funFact:
      "The internal carotid makes a dramatic hairpin curve inside the skull base called the carotid siphon, helping dampen sharp blood-pressure spikes before delicate brain capillaries receive them.",
    researchSectionId: "cerebral-perfusion",
    sources: [
      {
        title: "Carotid System",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/head/vessels/carotid-system/",
      },
      {
        title: "Anatomy, Head and Neck: Cerebral Blood Flow",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK538134/",
      },
      {
        title: "Stroke",
        publisher: "MedlinePlus (NLM)",
        url: "https://medlineplus.gov/stroke.html",
      },
    ],
  },
  {
    id: "art-carotid-internal-right",
    name: "Right Internal & External Carotid Artery",
    latinName: "Arteria carotis interna et externa dextra",
    system: "arterial",
    subsystem: "Cerebral & Neck Supply",
    region: "head_neck",
    color: "#f43f5e",
    radiusMm: 2.8,
    points: [
      [-0.042, 1.505, 0.012],
      [-0.041, 1.525, 0.01],
      [-0.039, 1.545, 0.008],
      [-0.034, 1.564, 0.009],
      [-0.027, 1.582, 0.012],
      [-0.021, 1.596, 0.014],
      [-0.016, 1.608, 0.014],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Peak 50–80 cm/s (low-resistance continuous brain flow)",
    whatItDoes:
      "The internal carotid supplies the anterior two-thirds of the right cerebral hemisphere and right retina, while the external carotid perfuses the right facial muscles, jaw, scalp, and outer dura mater.",
    pathwaySummary:
      "Ascends from the right carotid bifurcation at C3–C4, passes through the temporal bone's carotid canal and the cavernous sinus siphon, and feeds into the right side of the Circle of Willis.",
    connectedTo: [
      "art-carotid-common-right",
      "art-circle-willis",
      "organ-brain",
    ],
    clinicalRelevance:
      "Internal carotid artery dissection—sometimes triggered by severe coughing, sudden neck rotation, or trauma—can present with one-sided neck pain, drooping eyelid (Horner's syndrome), and stroke symptoms.",
    funFact:
      "Unlike the internal carotid's uninterrupted low-resistance flow, the external carotid shows a high-resistance pulse because facial skin and scalp demand far less resting energy than neurons.",
    researchSectionId: "cerebral-perfusion",
    sources: [
      {
        title: "Carotid System",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/head/vessels/carotid-system/",
      },
      {
        title: "Anatomy, Head and Neck: Cerebral Blood Flow",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK538134/",
      },
      {
        title: "Stroke",
        publisher: "MedlinePlus (NLM)",
        url: "https://medlineplus.gov/stroke.html",
      },
    ],
  },
  {
    id: "art-circle-willis",
    name: "Circle of Willis & Cerebral Arteries",
    latinName: "Circulus arteriosus cerebri",
    system: "arterial",
    subsystem: "Cerebral & Neck Supply",
    region: "head_neck",
    color: "#f43f5e",
    radiusMm: 1.9,
    points: [
      [0.016, 1.608, 0.014],
      [0.012, 1.616, 0.025],
      [0.0, 1.62, 0.029],
      [-0.012, 1.616, 0.025],
      [-0.016, 1.608, 0.014],
      [-0.013, 1.606, -0.004],
      [0.0, 1.605, -0.012],
      [0.013, 1.606, -0.004],
      [0.016, 1.608, 0.014],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Mean 45–65 cm/s (bidirectional collateral ring)",
    whatItDoes:
      "Forms a protective arterial roundabout at the base of the brain linking both internal carotids (anterior circulation) with the vertebrobasilar system (posterior circulation) to feed the anterior, middle, and posterior cerebral arteries.",
    pathwaySummary:
      "Encircles the optic chiasm and pituitary stalk along the ventral surface of the brain, uniting anterior cerebral arteries via the anterior communicating artery and posterior cerebral arteries via paired posterior communicating arteries.",
    connectedTo: [
      "art-carotid-internal-left",
      "art-carotid-internal-right",
      "organ-brain",
    ],
    clinicalRelevance:
      "Branch junctions around the Circle of Willis are the most common sites for saccular ('berry') brain aneurysms; rupture causes sudden 'thunderclap' headache and subarachnoid hemorrhage requiring urgent care.",
    funFact:
      "Only about one-quarter to one-third of people possess a textbook-complete, perfectly symmetrical Circle of Willis—small variations in vessel caliber are completely normal.",
    researchSectionId: "cerebral-perfusion",
    sources: [
      {
        title: "Neuroanatomy, Circle of Willis",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK534861/",
      },
      {
        title: "Anatomy, Head and Neck: Cerebral Blood Flow",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK538134/",
      },
      {
        title: "Stroke",
        publisher: "MedlinePlus (NLM)",
        url: "https://medlineplus.gov/stroke.html",
      },
    ],
  },
  {
    id: "art-subclavian-left",
    name: "Left Subclavian & Axillary Artery",
    latinName: "Arteria subclavia et axillaris sinistra",
    system: "arterial",
    subsystem: "Upper Limb Arterial Tree",
    region: "upper_limb",
    color: "#ef4444",
    radiusMm: 4.3,
    points: [
      [0.02, 1.344, 0.0],
      [0.044, 1.384, 0.004],
      [0.078, 1.41, 0.005],
      [0.125, 1.418, 0.004],
      [0.168, 1.416, 0.002],
      [0.2, 1.41, 0.0],
      [0.212, 1.376, -0.002],
      [0.218, 1.34, -0.004],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Peak 65–100 cm/s (triphasic at rest)",
    whatItDoes:
      "Supplies the entire left upper limb, sends the left vertebral artery upward to the posterior brain, and nourishes the chest wall and thyroid region via the internal thoracic and thyrocervical branches.",
    pathwaySummary:
      "Arises directly from the aortic arch, arches laterally over the left lung apex and first rib behind the clavicle, becomes the axillary artery past the rib's outer border, and transitions to the brachial artery at the lower edge of teres major.",
    connectedTo: ["art-aorta-arch", "art-brachial-left"],
    clinicalRelevance:
      "A proximal stenosis before the vertebral branch can trigger 'subclavian steal syndrome,' where vigorous left-arm exercise actually reverses blood flow down the vertebral artery, causing dizziness.",
    funFact:
      "Its internal thoracic (mammary) branch runs straight down behind the ribs and is the gold-standard conduit used by surgeons in coronary artery bypass grafting.",
    researchSectionId: "visceral-and-limb-perfusion",
    sources: [
      {
        title: "The Subclavian Artery",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/upper-limb/vessels/subclavian/",
      },
      {
        title: "20.5 Circulatory Pathways",
        publisher: "OpenStax Anatomy & Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-5-circulatory-pathways",
      },
    ],
  },
  {
    id: "art-subclavian-right",
    name: "Right Subclavian & Axillary Artery",
    latinName: "Arteria subclavia et axillaris dextra",
    system: "arterial",
    subsystem: "Upper Limb Arterial Tree",
    region: "upper_limb",
    color: "#ef4444",
    radiusMm: 4.3,
    points: [
      [-0.036, 1.402, 0.014],
      [-0.068, 1.414, 0.01],
      [-0.098, 1.418, 0.006],
      [-0.125, 1.418, 0.004],
      [-0.168, 1.416, 0.002],
      [-0.2, 1.41, 0.0],
      [-0.212, 1.376, -0.002],
      [-0.218, 1.34, -0.004],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Peak 65–100 cm/s (triphasic at rest)",
    whatItDoes:
      "Feeds the right upper limb, shoulder girdle, anterior chest wall, and posterior brain via the right vertebral artery.",
    pathwaySummary:
      "Begins at the bifurcation of the brachiocephalic trunk behind the right sternoclavicular joint, arches across the first rib between the anterior and middle scalene muscles, passes through the axilla, and continues as the brachial artery.",
    connectedTo: ["art-brachiocephalic", "art-brachial-right"],
    clinicalRelevance:
      "Compression where the artery crosses between the scalene muscles and first rib can cause arterial thoracic outlet syndrome—producing coldness, numbness, or fatigue when the arm is raised overhead.",
    funFact:
      "Because it travels closely wrapped by cords of the brachial plexus nerve network, axillary injuries often affect both pulse and arm sensation simultaneously.",
    researchSectionId: "visceral-and-limb-perfusion",
    sources: [
      {
        title: "The Subclavian Artery",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/upper-limb/vessels/subclavian/",
      },
      {
        title: "20.5 Circulatory Pathways",
        publisher: "OpenStax Anatomy & Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-5-circulatory-pathways",
      },
    ],
  },
  {
    id: "art-brachial-left",
    name: "Left Brachial Artery",
    latinName: "Arteria brachialis sinistra",
    system: "arterial",
    subsystem: "Upper Limb Arterial Tree",
    region: "upper_limb",
    color: "#ef4444",
    radiusMm: 2.9,
    points: [
      [0.218, 1.34, -0.004],
      [0.228, 1.295, -0.004],
      [0.238, 1.248, -0.004],
      [0.248, 1.2, -0.005],
      [0.258, 1.152, -0.005],
      [0.265, 1.11, -0.005],
      [0.272, 1.078, 0.002],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Peak 50–85 cm/s",
    whatItDoes:
      "Serves as the main high-pressure pipeline down the upper arm, feeding the biceps, triceps, humerus, and elbow joint before splitting to supply the forearm and hand.",
    pathwaySummary:
      "Continues from the left axillary artery at the lower border of teres major, travels medially alongside the median nerve, crosses the front of the elbow in the cubital fossa medial to the biceps tendon, and bifurcates into radial and ulnar arteries.",
    connectedTo: ["art-subclavian-left", "art-radial-ulnar-left"],
    clinicalRelevance:
      "This is the classic artery compressed by an upper-arm cuff and listened to with a stethoscope (Korotkoff sounds) to measure systolic and diastolic blood pressure.",
    funFact:
      "In the cubital fossa, the biceps aponeurosis shields the brachial artery while allowing the median cubital vein above it to be accessed safely for blood draws.",
    researchSectionId: "visceral-and-limb-perfusion",
    sources: [
      {
        title: "Anatomy, Shoulder and Upper Limb, Brachial Artery",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK537145/",
      },
      {
        title: "20.5 Circulatory Pathways",
        publisher: "OpenStax Anatomy & Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-5-circulatory-pathways",
      },
    ],
  },
  {
    id: "art-brachial-right",
    name: "Right Brachial Artery",
    latinName: "Arteria brachialis dextra",
    system: "arterial",
    subsystem: "Upper Limb Arterial Tree",
    region: "upper_limb",
    color: "#ef4444",
    radiusMm: 2.9,
    points: [
      [-0.218, 1.34, -0.004],
      [-0.228, 1.295, -0.004],
      [-0.238, 1.248, -0.004],
      [-0.248, 1.2, -0.005],
      [-0.258, 1.152, -0.005],
      [-0.265, 1.11, -0.005],
      [-0.272, 1.078, 0.002],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Peak 50–85 cm/s",
    whatItDoes:
      "Supplies the muscles and bone of the right upper arm and routes arterial flow across the front of the elbow into the right forearm and hand.",
    pathwaySummary:
      "Extends from the right axillary artery down the medial bicipital groove, gives off the deep brachial (profunda brachii) branch behind the humerus, crosses the cubital fossa, and bifurcates distal to the elbow crease.",
    connectedTo: ["art-subclavian-right", "art-radial-ulnar-right"],
    clinicalRelevance:
      "Supracondylar fractures of the humerus (especially common after childhood falls onto an outstretched hand) can kink or injure the brachial artery, threatening blood flow to the forearm.",
    funFact:
      "Clinicians measure blood pressure in both arms on a first visit—differences above 10–15 mmHg can signal narrowing in the subclavian or brachiocephalic pathway.",
    researchSectionId: "visceral-and-limb-perfusion",
    sources: [
      {
        title: "Anatomy, Shoulder and Upper Limb, Brachial Artery",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK537145/",
      },
      {
        title: "20.5 Circulatory Pathways",
        publisher: "OpenStax Anatomy & Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-5-circulatory-pathways",
      },
    ],
  },
  {
    id: "art-radial-ulnar-left",
    name: "Left Radial, Ulnar & Palmar Arch",
    latinName: "Arteria radialis, ulnaris et arcus palmaris sinister",
    system: "arterial",
    subsystem: "Upper Limb Arterial Tree",
    region: "upper_limb",
    color: "#f43f5e",
    radiusMm: 1.7,
    points: [
      [0.272, 1.078, 0.002],
      [0.286, 1.028, 0.006],
      [0.299, 0.976, 0.011],
      [0.312, 0.92, 0.015],
      [0.325, 0.86, 0.02],
      [0.337, 0.816, 0.026],
      [0.345, 0.78, 0.03],
      [0.332, 0.775, 0.034],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Peak 35–65 cm/s",
    whatItDoes:
      "Delivers oxygenated blood down the thumb (radial) and pinky (ulnar) sides of the left forearm and interconnects inside the palm so fingers stay perfused even if one vessel is compressed.",
    pathwaySummary:
      "Forks from the brachial artery just below the elbow, tracks superficially down the lateral wrist crease (radial pulse site), and curves through the palm as the superficial and deep palmar arches supplying the digital arteries.",
    connectedTo: ["art-brachial-left"],
    clinicalRelevance:
      "The radial artery at the wrist is the preferred entry site for modern heart catheterizations and coronary stenting, as well as routine arterial blood gas sampling.",
    funFact:
      "Before drawing from the radial artery, clinicians perform the modified Allen test to confirm the ulnar artery alone can keep the entire hand warm and pink.",
    researchSectionId: "visceral-and-limb-perfusion",
    sources: [
      {
        title: "The Radial Artery",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/upper-limb/vessels/arteries/radial-artery/",
      },
      {
        title: "20.5 Circulatory Pathways",
        publisher: "OpenStax Anatomy & Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-5-circulatory-pathways",
      },
    ],
  },
  {
    id: "art-radial-ulnar-right",
    name: "Right Radial, Ulnar & Palmar Arch",
    latinName: "Arteria radialis, ulnaris et arcus palmaris dexter",
    system: "arterial",
    subsystem: "Upper Limb Arterial Tree",
    region: "upper_limb",
    color: "#f43f5e",
    radiusMm: 1.7,
    points: [
      [-0.272, 1.078, 0.002],
      [-0.286, 1.028, 0.006],
      [-0.299, 0.976, 0.011],
      [-0.312, 0.92, 0.015],
      [-0.325, 0.86, 0.02],
      [-0.337, 0.816, 0.026],
      [-0.345, 0.78, 0.03],
      [-0.332, 0.775, 0.034],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Peak 35–65 cm/s",
    whatItDoes:
      "Supplies the right forearm flexor and extensor compartments and links the radial and ulnar routes across the palm for redundant fingertip perfusion.",
    pathwaySummary:
      "Branches from the right brachial artery in the cubital fossa, descends toward the lateral wrist where the radial pulse is palpable against the distal radius, and loops into the palmar arterial arches.",
    connectedTo: ["art-brachial-right"],
    clinicalRelevance:
      "Because it lies directly on bone at the wrist, pressing two fingers over the right radial pulse gives an instant check of heart rate and rhythm anywhere without equipment.",
    funFact:
      "When you grip a heavy handle tightly, the palmar arches route blood seamlessly around compressed digital segments so your fingertips recover warmth immediately on release.",
    researchSectionId: "visceral-and-limb-perfusion",
    sources: [
      {
        title: "The Radial Artery",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/upper-limb/vessels/arteries/radial-artery/",
      },
      {
        title: "20.5 Circulatory Pathways",
        publisher: "OpenStax Anatomy & Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-5-circulatory-pathways",
      },
    ],
  },
  {
    id: "art-celiac-trunk",
    name: "Celiac Trunk (Hepatic, Splenic & Gastric)",
    latinName: "Truncus coeliacus",
    system: "arterial",
    subsystem: "Aorta & Visceral Branches",
    region: "abdomen_pelvis",
    color: "#dc2626",
    radiusMm: 4.0,
    points: [
      [0.011, 1.155, -0.024],
      [0.008, 1.157, -0.004],
      [0.008, 1.158, 0.016],
      [0.028, 1.155, 0.028],
      [0.056, 1.151, 0.028],
      [0.082, 1.155, 0.01],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Peak 80–120 cm/s (increases markedly after meals)",
    whatItDoes:
      "Supplies the foregut organs—liver, gallbladder, stomach, spleen, lower esophagus, and upper duodenum—via three classic branches: common hepatic, splenic, and left gastric arteries.",
    pathwaySummary:
      "Emerges as a short, wide unpaired vessel from the anterior abdominal aorta at T12 immediately beneath the diaphragm, then trifurcates anteriorly toward the liver (right) and stomach/spleen (left).",
    connectedTo: ["art-aorta-abdominal", "organ-liver", "organ-stomach"],
    clinicalRelevance:
      "Deep stomach or duodenal ulcers can erode into gastroduodenal or splenic branches, causing brisk upper GI bleeding; median arcuate ligament compression can also pinch the trunk, producing post-meal pain.",
    funFact:
      "The splenic branch is famously corkscrew-shaped (tortuous) so it can stretch smoothly when the stomach distends after a big meal.",
    researchSectionId: "visceral-and-limb-perfusion",
    sources: [
      {
        title: "Anatomy, Abdomen and Pelvis: Celiac Trunk",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK459241/",
      },
      {
        title: "20.5 Circulatory Pathways",
        publisher: "OpenStax Anatomy & Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-5-circulatory-pathways",
      },
    ],
  },
  {
    id: "art-mesenteric-superior",
    name: "Superior Mesenteric Artery",
    latinName: "Arteria mesenterica superior",
    system: "arterial",
    subsystem: "Aorta & Visceral Branches",
    region: "abdomen_pelvis",
    color: "#ef4444",
    radiusMm: 3.7,
    points: [
      [0.011, 1.132, -0.023],
      [0.009, 1.127, 0.002],
      [0.006, 1.118, 0.025],
      [-0.003, 1.092, 0.036],
      [-0.016, 1.064, 0.038],
      [-0.028, 1.038, 0.037],
      [-0.038, 1.015, 0.034],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Peak 85–135 cm/s fasting (surges postprandially)",
    whatItDoes:
      "Feeds the entire embryonic midgut: lower duodenum, jejunum, ileum, cecum, appendix, ascending colon, and proximal two-thirds of the transverse colon.",
    pathwaySummary:
      "Branches from the front of the abdominal aorta at L1 roughly 1–2 cm below the celiac trunk, descends anterior to the left renal vein and duodenum into the root of the small bowel mesentery, and fans toward the right lower quadrant.",
    connectedTo: ["art-aorta-abdominal"],
    clinicalRelevance:
      "An acute blood clot lodging in the SMA causes sudden acute mesenteric ischemia—classic 'pain out of proportion to exam'—a surgical emergency that rapidly damages the small intestine if untreated.",
    funFact:
      "Its jejunal and ileal branches form looping capillary arcades inside the mesentery, providing backup pathways around individual small-bowel segments.",
    researchSectionId: "visceral-and-limb-perfusion",
    sources: [
      {
        title: "Anatomy, Abdomen and Pelvis: Superior Mesenteric Artery",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK519560/",
      },
      {
        title: "20.5 Circulatory Pathways",
        publisher: "OpenStax Anatomy & Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-5-circulatory-pathways",
      },
    ],
  },
  {
    id: "art-mesenteric-inferior",
    name: "Inferior Mesenteric Artery",
    latinName: "Arteria mesenterica inferior",
    system: "arterial",
    subsystem: "Aorta & Visceral Branches",
    region: "abdomen_pelvis",
    color: "#ef4444",
    radiusMm: 2.2,
    points: [
      [0.011, 1.045, -0.021],
      [0.015, 1.032, -0.006],
      [0.021, 1.012, 0.006],
      [0.024, 0.99, 0.01],
      [0.023, 0.966, 0.009],
      [0.018, 0.942, 0.005],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Peak 50–80 cm/s",
    whatItDoes:
      "Supplies the hindgut: distal third of the transverse colon, splenic flexure, descending colon, sigmoid colon, and upper rectum.",
    pathwaySummary:
      "Originates from the anterior-left abdominal aorta at the L3 vertebral level about 3–4 cm above the iliac bifurcation, descends leftward through the retroperitoneum, and terminates as the superior rectal artery entering the pelvis.",
    connectedTo: ["art-aorta-abdominal"],
    clinicalRelevance:
      "The splenic flexure sits at a 'watershed zone' where SMA and IMA territories meet, making it especially sensitive to ischemic colitis during severe drops in blood pressure.",
    funFact:
      "The marginal artery of Drummond connects the SMA and IMA continuously along the colon border, often keeping the entire large bowel alive even if the IMA is ligated during aortic aneurysm repair.",
    researchSectionId: "visceral-and-limb-perfusion",
    sources: [
      {
        title: "Anatomy, Abdomen and Pelvis: Inferior Mesenteric Artery",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK482156/",
      },
      {
        title: "20.5 Circulatory Pathways",
        publisher: "OpenStax Anatomy & Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-5-circulatory-pathways",
      },
    ],
  },
  {
    id: "art-renal-left",
    name: "Left Renal Artery",
    latinName: "Arteria renalis sinistra",
    system: "arterial",
    subsystem: "Aorta & Visceral Branches",
    region: "abdomen_pelvis",
    color: "#dc2626",
    radiusMm: 3.1,
    points: [
      [0.011, 1.108, -0.023],
      [0.025, 1.109, -0.026],
      [0.039, 1.11, -0.029],
      [0.053, 1.111, -0.032],
      [0.066, 1.112, -0.034],
      [0.078, 1.112, -0.036],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Peak 70–110 cm/s (high-flow, low-resistance)",
    whatItDoes:
      "Routes roughly one-tenth of total cardiac output directly to the left kidney so nephrons can continuously filter waste products, balance electrolytes, and regulate blood pressure.",
    pathwaySummary:
      "Branches laterally off the abdominal aorta at the L1–L2 level slightly higher than its right counterpart and travels a shorter horizontal path straight into the left renal hilum posterior to the left renal vein.",
    connectedTo: ["art-aorta-abdominal", "organ-kidney-left"],
    clinicalRelevance:
      "Narrowing of a renal artery (from atherosclerosis or fibromuscular dysplasia) tricks the kidney into sensing low pressure, unleashing renin and causing difficult-to-treat renovascular hypertension.",
    funFact:
      "Because the aorta sits slightly left of center, the left renal artery is noticeably shorter than the right—making left kidneys frequently preferred for living-donor transplantation.",
    researchSectionId: "visceral-and-limb-perfusion",
    sources: [
      {
        title: "Anatomy, Abdomen and Pelvis, Renal Artery",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK459158/",
      },
      {
        title: "20.5 Circulatory Pathways",
        publisher: "OpenStax Anatomy & Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-5-circulatory-pathways",
      },
    ],
  },
  {
    id: "art-renal-right",
    name: "Right Renal Artery",
    latinName: "Arteria renalis dextra",
    system: "arterial",
    subsystem: "Aorta & Visceral Branches",
    region: "abdomen_pelvis",
    color: "#dc2626",
    radiusMm: 3.1,
    points: [
      [0.011, 1.108, -0.023],
      [-0.008, 1.107, -0.026],
      [-0.027, 1.105, -0.029],
      [-0.046, 1.104, -0.032],
      [-0.063, 1.103, -0.034],
      [-0.078, 1.102, -0.036],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Peak 70–110 cm/s (high-flow, low-resistance)",
    whatItDoes:
      "Delivers oxygenated blood directly to the right kidney's filtration cortex and medulla, enabling continuous waste clearance and fluid homeostasis.",
    pathwaySummary:
      "Leaves the right side of the abdominal aorta at L1–L2, passes behind the inferior vena cava on a slightly longer and downward-slanted trajectory to clear the liver above, and enters the right renal hilum.",
    connectedTo: ["art-aorta-abdominal", "organ-kidney-right"],
    clinicalRelevance:
      "About 25–30% of people have an accessory renal artery feeding one pole of a kidney—critical to identify on CT angiography before kidney surgery or stent placement.",
    funFact:
      "Together, the two renal arteries funnel roughly 1.1 liters of blood per minute through kidneys that weigh barely 300 grams combined.",
    researchSectionId: "visceral-and-limb-perfusion",
    sources: [
      {
        title: "Anatomy, Abdomen and Pelvis, Renal Artery",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK459158/",
      },
      {
        title: "20.5 Circulatory Pathways",
        publisher: "OpenStax Anatomy & Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-5-circulatory-pathways",
      },
    ],
  },
  {
    id: "art-iliac-left",
    name: "Left Common, External & Internal Iliac Artery",
    latinName: "Arteria iliaca communis, externa et interna sinistra",
    system: "arterial",
    subsystem: "Lower Limb Arterial Tree",
    region: "abdomen_pelvis",
    color: "#dc2626",
    radiusMm: 5.5,
    points: [
      [0.01, 1.0, -0.02],
      [0.026, 0.981, -0.014],
      [0.042, 0.962, -0.007],
      [0.056, 0.942, 0.0],
      [0.071, 0.92, 0.008],
      [0.082, 0.9, 0.015],
      [0.09, 0.88, 0.02],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Peak 75–115 cm/s (triphasic at rest)",
    whatItDoes:
      "Routes high-pressure blood from the terminal aorta into the left pelvic organs (bladder, reproductive organs, gluteal muscles via internal iliac) and onward into the entire left leg (external iliac).",
    pathwaySummary:
      "Splits from the abdominal aorta at L4, runs obliquely anterolaterally across the left psoas muscle, divides near the sacroiliac joint into internal and external branches, and becomes the femoral artery as it passes beneath the inguinal ligament.",
    connectedTo: ["art-aorta-abdominal", "art-femoral-left"],
    clinicalRelevance:
      "Atherosclerotic narrowing in the aortoiliac segment can trigger buttock and thigh cramping while walking (Leriche syndrome when bilateral) and severely limit leg circulation.",
    funFact:
      "The internal iliac branch acts like a pelvic hub with over ten distinct offshoots serving everything from hip stabilizer muscles to the pelvic floor.",
    researchSectionId: "visceral-and-limb-perfusion",
    sources: [
      {
        title: "Common Iliac Artery",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/abdomen/vessels/arteries/common-iliac/",
      },
      {
        title: "Peripheral Arterial Disease",
        publisher: "MedlinePlus (NLM)",
        url: "https://medlineplus.gov/peripheralarterialdisease.html",
      },
    ],
  },
  {
    id: "art-iliac-right",
    name: "Right Common, External & Internal Iliac Artery",
    latinName: "Arteria iliaca communis, externa et interna dextra",
    system: "arterial",
    subsystem: "Lower Limb Arterial Tree",
    region: "abdomen_pelvis",
    color: "#dc2626",
    radiusMm: 5.5,
    points: [
      [0.01, 1.0, -0.02],
      [-0.01, 0.981, -0.014],
      [-0.032, 0.962, -0.007],
      [-0.056, 0.942, 0.0],
      [-0.071, 0.92, 0.008],
      [-0.082, 0.9, 0.015],
      [-0.09, 0.88, 0.02],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Peak 75–115 cm/s (triphasic at rest)",
    whatItDoes:
      "Carries systemic blood to the right pelvic organs, pelvic wall, and gluteal musculature via the internal iliac, and directly feeds the right lower extremity via the external iliac.",
    pathwaySummary:
      "Bifurcates from the abdominal aorta at L4 slightly anterior to the inferior vena cava confluence, tracks obliquely down the pelvic brim, divides into internal and external branches, and exits beneath the inguinal ligament as the right femoral artery.",
    connectedTo: ["art-aorta-abdominal", "art-femoral-right"],
    clinicalRelevance:
      "Surgeons frequently inspect iliac vessel caliber and tortuosity before transcatheter aortic valve replacement (TAVR) or endovascular stent-graft procedures because large catheters ascend through here.",
    funFact:
      "Because the aorta lies slightly left of the spine, the right common iliac artery is a bit longer than the left and arches right over the left common iliac vein.",
    researchSectionId: "visceral-and-limb-perfusion",
    sources: [
      {
        title: "Common Iliac Artery",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/abdomen/vessels/arteries/common-iliac/",
      },
      {
        title: "Peripheral Arterial Disease",
        publisher: "MedlinePlus (NLM)",
        url: "https://medlineplus.gov/peripheralarterialdisease.html",
      },
    ],
  },
  {
    id: "art-femoral-left",
    name: "Left Femoral & Popliteal Artery",
    latinName: "Arteria femoralis et poplitea sinistra",
    system: "arterial",
    subsystem: "Lower Limb Arterial Tree",
    region: "lower_limb",
    color: "#ef4444",
    radiusMm: 4.1,
    points: [
      [0.09, 0.88, 0.02],
      [0.088, 0.805, 0.018],
      [0.086, 0.725, 0.012],
      [0.085, 0.642, 0.004],
      [0.088, 0.56, -0.008],
      [0.095, 0.48, -0.015],
      [0.096, 0.435, -0.012],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Peak 65–100 cm/s (triphasic at rest)",
    whatItDoes:
      "Serves as the primary high-volume supply line to the left thigh and knee, feeding the quadriceps and hamstrings (via profunda femoris) before supplying the lower leg.",
    pathwaySummary:
      "Enters the thigh midway beneath the inguinal ligament inside the femoral triangle, descends through the adductor canal along the medial femur, passes posteriorly through the adductor hiatus to become the popliteal artery behind the knee, and ends at the popliteus lower border.",
    connectedTo: ["art-iliac-left", "art-tibial-pedis-left"],
    clinicalRelevance:
      "The superficial femoral artery inside the adductor canal is the single most common location for peripheral arterial disease (PAD) narrowing, causing reproducible calf pain during brisk walking (intermittent claudication).",
    funFact:
      "In the femoral triangle, the order of major structures from outer to inner is remembered by clinicians as 'NAVEL'—Nerve, Artery, Vein, Empty space, Lymphatics.",
    researchSectionId: "visceral-and-limb-perfusion",
    sources: [
      {
        title: "Anatomy, Bony Pelvis and Lower Limb, Femoral Artery",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK544319/",
      },
      {
        title: "Peripheral Arterial Disease",
        publisher: "MedlinePlus (NLM)",
        url: "https://medlineplus.gov/peripheralarterialdisease.html",
      },
    ],
  },
  {
    id: "art-femoral-right",
    name: "Right Femoral & Popliteal Artery",
    latinName: "Arteria femoralis et poplitea dextra",
    system: "arterial",
    subsystem: "Lower Limb Arterial Tree",
    region: "lower_limb",
    color: "#ef4444",
    radiusMm: 4.1,
    points: [
      [-0.09, 0.88, 0.02],
      [-0.088, 0.805, 0.018],
      [-0.086, 0.725, 0.012],
      [-0.085, 0.642, 0.004],
      [-0.088, 0.56, -0.008],
      [-0.095, 0.48, -0.015],
      [-0.096, 0.435, -0.012],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Peak 65–100 cm/s (triphasic at rest)",
    whatItDoes:
      "Delivers oxygenated blood down the right thigh, branches richly into the deep thigh muscles, crosses behind the knee joint to remain protected during flexion, and supplies the calf and foot below.",
    pathwaySummary:
      "Continues from the right external iliac artery beneath the inguinal ligament, descends the anterior-medial thigh through Hunter's (adductor) canal, emerges posteriorly in the popliteal fossa, and bifurcates below the knee.",
    connectedTo: ["art-iliac-right", "art-tibial-pedis-right"],
    clinicalRelevance:
      "High-energy knee dislocations can stretch or tear the tethered popliteal artery behind the joint, making immediate distal pulse checks mandatory after knee trauma.",
    funFact:
      "While running or squatting, the artery's curved route along the back of the knee keeps it from getting crushed between the femur and tibia.",
    researchSectionId: "visceral-and-limb-perfusion",
    sources: [
      {
        title: "Anatomy, Bony Pelvis and Lower Limb, Femoral Artery",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK544319/",
      },
      {
        title: "Peripheral Arterial Disease",
        publisher: "MedlinePlus (NLM)",
        url: "https://medlineplus.gov/peripheralarterialdisease.html",
      },
    ],
  },
  {
    id: "art-tibial-pedis-left",
    name: "Left Tibial & Dorsalis Pedis Artery",
    latinName: "Arteria tibialis et dorsalis pedis sinistra",
    system: "arterial",
    subsystem: "Lower Limb Arterial Tree",
    region: "lower_limb",
    color: "#f43f5e",
    radiusMm: 2.1,
    points: [
      [0.096, 0.435, -0.012],
      [0.098, 0.365, -0.004],
      [0.099, 0.292, 0.002],
      [0.1, 0.215, 0.006],
      [0.1, 0.142, 0.008],
      [0.1, 0.08, 0.01],
      [0.103, 0.048, 0.048],
      [0.105, 0.03, 0.085],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Peak 40–70 cm/s (triphasic at rest)",
    whatItDoes:
      "Supplies the muscles of the left shin and calf before reaching the ankle and fanning across the top of the foot and toes as the dorsalis pedis artery.",
    pathwaySummary:
      "Divides from the left popliteal artery below the knee, travels down the leg compartments parallel to the tibia, crosses anterior to the ankle joint midway between the malleoli, and runs forward along the dorsum of the foot.",
    connectedTo: ["art-femoral-left"],
    clinicalRelevance:
      "Clinicians routinely palpate both the dorsalis pedis (top of foot) and posterior tibial (behind inner ankle) pulses when screening diabetic patients and evaluating suspected PAD or ankle fractures.",
    funFact:
      "Comparing systolic pressure at the ankle against the arm gives the Ankle-Brachial Index (ABI)—a fast, painless bedside test for leg artery blockages.",
    researchSectionId: "visceral-and-limb-perfusion",
    sources: [
      {
        title: "Tibial Arteries",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/lower-limb/vessels/arteries/tibial/",
      },
      {
        title: "Peripheral Arterial Disease",
        publisher: "MedlinePlus (NLM)",
        url: "https://medlineplus.gov/peripheralarterialdisease.html",
      },
    ],
  },
  {
    id: "art-tibial-pedis-right",
    name: "Right Tibial & Dorsalis Pedis Artery",
    latinName: "Arteria tibialis et dorsalis pedis dextra",
    system: "arterial",
    subsystem: "Lower Limb Arterial Tree",
    region: "lower_limb",
    color: "#f43f5e",
    radiusMm: 2.1,
    points: [
      [-0.096, 0.435, -0.012],
      [-0.098, 0.365, -0.004],
      [-0.099, 0.292, 0.002],
      [-0.1, 0.215, 0.006],
      [-0.1, 0.142, 0.008],
      [-0.1, 0.08, 0.01],
      [-0.103, 0.048, 0.048],
      [-0.105, 0.03, 0.085],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Peak 40–70 cm/s (triphasic at rest)",
    whatItDoes:
      "Feeds the right lower leg compartments, ankle joint, and toes, finishing as the palpable dorsalis pedis artery running across the top of the right foot.",
    pathwaySummary:
      "Branches from the right popliteal artery below the knee, courses alongside the tibia and deep fibular nerve to the front of the ankle, and continues across the metatarsals toward the first web space.",
    connectedTo: ["art-femoral-right"],
    clinicalRelevance:
      "Severe swelling inside the closed fascial compartments of the shin after trauma or fracture (acute compartment syndrome) can choke tibial vessels and muscles within hours if pressure isn't relieved.",
    funFact:
      "Standing still on a warm day increases hydrostatic pressure inside foot vessels markedly—yet arterial tone and skeletal muscle pumping keep fresh blood arriving down to every toe.",
    researchSectionId: "visceral-and-limb-perfusion",
    sources: [
      {
        title: "Tibial Arteries",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/lower-limb/vessels/arteries/tibial/",
      },
      {
        title: "Peripheral Arterial Disease",
        publisher: "MedlinePlus (NLM)",
        url: "https://medlineplus.gov/peripheralarterialdisease.html",
      },
    ],
  },
  {
    id: "pulm-trunk",
    name: "Pulmonary Trunk",
    latinName: "Truncus pulmonalis",
    system: "pulmonary",
    subsystem: "Pulmonary Outflow",
    region: "thorax",
    color: "#a855f7",
    radiusMm: 13.0,
    points: [
      [0.014, 1.258, 0.068],
      [0.017, 1.272, 0.062],
      [0.02, 1.287, 0.055],
      [0.024, 1.302, 0.046],
      [0.028, 1.315, 0.036],
      [0.032, 1.325, 0.026],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Peak 60–90 cm/s (low-pressure ~25/10 mmHg)",
    whatItDoes:
      "Carries the entire body's venous return—oxygen-depleted, CO2-rich blood—out of the right ventricle toward the lungs so it can release carbon dioxide and pick up fresh oxygen.",
    pathwaySummary:
      "Exits the right ventricular outflow tract through the pulmonary semilunar valve, ascends obliquely leftward and posteriorly anterior to the ascending aorta, and splits beneath the aortic arch into left and right pulmonary arteries.",
    connectedTo: [
      "organ-heart",
      "pulm-artery-left",
      "pulm-artery-right",
    ],
    clinicalRelevance:
      "A large blood clot wedging right across this bifurcation ('saddle pulmonary embolism') can abruptly block lung blood flow and trigger life-threatening right-heart strain and shock.",
    funFact:
      "The pulmonary trunk and its branches are the only major arteries after birth that carry dark, deoxygenated blood—named 'arteries' strictly because they carry blood away from the heart.",
    researchSectionId: "pulmonary-circuit",
    sources: [
      {
        title: "Anatomy, Thorax, Heart Pulmonary Arteries",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK534812/",
      },
      {
        title: "Pulmonary Embolism",
        publisher: "MedlinePlus (NLM)",
        url: "https://medlineplus.gov/pulmonaryembolism.html",
      },
      {
        title: "19.1 Heart Anatomy",
        publisher: "OpenStax Anatomy & Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/19-1-heart-anatomy",
      },
    ],
  },
  {
    id: "pulm-artery-left",
    name: "Left Pulmonary Artery",
    latinName: "Arteria pulmonalis sinistra",
    system: "pulmonary",
    subsystem: "Pulmonary Outflow",
    region: "thorax",
    color: "#c084fc",
    radiusMm: 9.2,
    points: [
      [0.032, 1.325, 0.026],
      [0.048, 1.323, 0.022],
      [0.066, 1.32, 0.017],
      [0.082, 1.316, 0.012],
      [0.098, 1.312, 0.008],
      [0.114, 1.305, 0.001],
      [0.128, 1.298, -0.006],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Peak 50–80 cm/s (low-pressure circuit)",
    whatItDoes:
      "Delivers deoxygenated blood straight into the capillary networks wrapping millions of alveoli in the left lung's upper and lower lobes for gas exchange.",
    pathwaySummary:
      "Splits shorter and higher than the right pulmonary artery, courses horizontally leftward in front of the descending thoracic aorta and left main bronchus, enters the left lung hilum, and subdivides alongside the bronchial tree.",
    connectedTo: ["pulm-trunk", "organ-lung-left", "pulm-vein-left"],
    clinicalRelevance:
      "Because lung vessels operate at roughly one-fifth of systemic blood pressure, chronic elevation (pulmonary hypertension) strains the right ventricle and causes progressive shortness of breath.",
    funFact:
      "The ligamentum arteriosum tethers the top of the left pulmonary artery to the underside of the aortic arch—the healed remnant of a fetal bypass vessel (ductus arteriosus) that closed shortly after birth.",
    researchSectionId: "pulmonary-circuit",
    sources: [
      {
        title: "Anatomy, Thorax, Heart Pulmonary Arteries",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK534812/",
      },
      {
        title: "Pulmonary Embolism",
        publisher: "MedlinePlus (NLM)",
        url: "https://medlineplus.gov/pulmonaryembolism.html",
      },
    ],
  },
  {
    id: "pulm-artery-right",
    name: "Right Pulmonary Artery",
    latinName: "Arteria pulmonalis dextra",
    system: "pulmonary",
    subsystem: "Pulmonary Outflow",
    region: "thorax",
    color: "#c084fc",
    radiusMm: 9.5,
    points: [
      [0.032, 1.325, 0.026],
      [0.006, 1.323, 0.021],
      [-0.022, 1.32, 0.016],
      [-0.052, 1.316, 0.011],
      [-0.08, 1.312, 0.008],
      [-0.098, 1.31, 0.006],
      [-0.114, 1.302, -0.001],
      [-0.128, 1.294, -0.008],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Peak 50–80 cm/s (low-pressure circuit)",
    whatItDoes:
      "Routes deoxygenated blood from the pulmonary trunk across the chest to supply all three lobes of the right lung for rapid oxygen uptake and carbon dioxide release.",
    pathwaySummary:
      "Takes a longer horizontal path rightward behind the ascending aorta and superior vena cava (SVC), passes beneath the aortic arch to reach the right lung hilum, and branches alongside the lobar bronchi.",
    connectedTo: [
      "pulm-trunk",
      "vein-svc",
      "organ-lung-right",
      "pulm-vein-right",
    ],
    clinicalRelevance:
      "Like its left partner, clots traveling up from deep leg veins (DVT) can lodge inside right pulmonary branches, causing sudden chest pain, fast heart rate, and sharp drops in blood oxygen.",
    funFact:
      "Unlike systemic arteries that dilate when oxygen falls, pulmonary arterioles actually *constrict* around poorly ventilated alveoli—smartly diverting blood toward better-aired parts of the lung.",
    researchSectionId: "pulmonary-circuit",
    sources: [
      {
        title: "Anatomy, Thorax, Heart Pulmonary Arteries",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK534812/",
      },
      {
        title: "Pulmonary Embolism",
        publisher: "MedlinePlus (NLM)",
        url: "https://medlineplus.gov/pulmonaryembolism.html",
      },
    ],
  },
];
