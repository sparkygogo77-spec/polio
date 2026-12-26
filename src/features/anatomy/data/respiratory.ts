import type { AnatomyStructure } from "../types.ts";

/**
 * Respiratory System — Upper & Lower Airway, Bronchial Tree, Lung Lobes,
 * Pleural Cavities, and Thoracic Diaphragm (20 standard adult structures).
 *
 * Coordinate convention (Adult 1.75 m human standing upright, facing +Z):
 *   - Y: 0.00 (soles) to 1.75 (crown)
 *   - X: anatomical RIGHT = -X (viewer's left), anatomical LEFT = +X (viewer's right)
 *   - Z: anterior = +Z, posterior = -Z
 *
 * Pure TypeScript data module — zero DOM, window, or Three.js imports.
 */
export const RESPIRATORY_STRUCTURES: AnatomyStructure[] = [
  {
    id: "resp-nasal-cavity",
    name: "Nasal Cavity & Paranasal Sinuses",
    latinName: "Cavitas nasi et sinus paranasales",
    system: "pulmonary",
    subsystem: "Upper Airway",
    region: "head_neck",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#38bdf8",
    radiusMm: 10.5,
    points: [
      [0.0, 1.592, 0.074],
      [0.0, 1.602, 0.062],
      [0.0, 1.608, 0.048],
      [0.0, 1.604, 0.034],
      [0.0, 1.594, 0.022],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "~6–8 L/min resting airflow (~12–16 breaths/min)",
    whatItDoes:
      "Filters, warms, and humidifies every inhaled breath before air reaches the delicate lower lungs. Curved bony shelves (conchae) spin incoming air across sticky mucus and microscopic cilia to trap dust and microbes while delivering odor molecules upward to olfactory smell receptors.",
    pathwaySummary:
      "Extends horizontally backward from the external nostrils (nares) along the midline above the hard palate and beneath the ethmoid cribriform plate, flanked by air-filled frontal, maxillary, ethmoid, and sphenoid sinuses, and opens posteriorly through the choanae into the nasopharynx.",
    connectedTo: [
      "resp-pharynx",
      "cns-cn1-olfactory",
      "cns-cn5-trigeminal",
      "lymph-tonsils-waldeyer",
    ],
    clinicalRelevance:
      "Swelling of the rich nasal blood vessel plexus during viral colds or allergies narrows airflow and blocks sinus drainage openings (ostia), producing sinus pressure and congestion. The anterior septum (Kiesselbach plexus) is the most common source of nosebleeds.",
    clinicalImpact:
      "Blockage or injury forces mouth breathing (drying the throat and bypassing dust filtration), dulls smell and flavor perception, or causes brisk nosebleeds and facial sinus pressure.",
    funFact:
      "Your left and right nostrils silently trade the bulk of breathing work every few hours in an automatic rhythm called the nasal cycle, giving each side's mucus lining time to recharge moisture.",
    researchSectionId: "cardiopulmonary-exchange",
    sources: [
      {
        title: "22.1 Organs and Structures of the Respiratory System",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/22-1-organs-and-structures-of-the-respiratory-system",
        note: "Covers nasal conchae, mucociliary escalator, and paranasal sinuses.",
      },
      {
        title: "The Nasal Cavity",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/head/organs/the-nose/nasal-cavity/",
        note: "Detailed walls, meatuses, and blood supply of the nasal passages.",
      },
    ],
  },
  {
    id: "resp-pharynx",
    name: "Nasopharynx & Oropharynx",
    latinName: "Pharynx (nasopharynx et oropharynx)",
    system: "pulmonary",
    subsystem: "Upper Airway",
    region: "head_neck",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#38bdf8",
    radiusMm: 11.0,
    points: [
      [0.0, 1.594, 0.022],
      [0.0, 1.578, 0.008],
      [0.0, 1.560, 0.004],
      [0.0, 1.540, 0.006],
      [0.0, 1.522, 0.010],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Bidirectional airflow (~1–2 m/s quiet breathing); rapid swallow switch",
    whatItDoes:
      "Serves as the muscular throat crossroads shared by breathing and swallowing. The upper nasopharynx routes air strictly from the nose and equalizes middle-ear pressure via the Eustachian tubes, while the middle oropharynx channels both inhaled air toward the voice box and swallowed food toward the esophagus.",
    pathwaySummary:
      "Descends vertically as a fibro-muscular funnel directly anterior to the upper cervical vertebrae (C1–C6) from the base of the skull behind the nasal and oral cavities down to the top of the larynx and esophagus.",
    connectedTo: [
      "resp-nasal-cavity",
      "resp-larynx",
      "dig-oral-cavity",
      "dig-esophagus",
      "lymph-tonsils-waldeyer",
      "cns-cn10-vagus",
    ],
    clinicalRelevance:
      "Relaxation of pharyngeal wall muscles during sleep can narrow or briefly seal this airway, causing snoring or obstructive sleep apnea. Throat infections (pharyngitis) inflame the surrounding mucosal lining and nearby tonsillar ring.",
    clinicalImpact:
      "Swelling, relaxation, or coordination loss in the throat restricts air intake during sleep or breathing and raises the danger of food or liquid slipping toward the windpipe instead of the esophagus.",
    funFact:
      "During every swallow, your soft palate lifts to seal the nasopharynx while the epiglottis tilts over the larynx—coordinating over two dozen throat muscles in less than a second.",
    researchSectionId: "cardiopulmonary-exchange",
    sources: [
      {
        title: "22.1 Organs and Structures of the Respiratory System",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/22-1-organs-and-structures-of-the-respiratory-system",
        note: "Divides the pharynx into nasopharynx, oropharynx, and laryngopharynx.",
      },
      {
        title: "The Pharynx",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/neck/viscera/pharynx/",
        note: "Covers pharyngeal constrictor muscles, innervation, and airway relations.",
      },
    ],
  },
  {
    id: "resp-larynx",
    name: "Larynx & Vocal Cords",
    latinName: "Larynx et plicae vocales",
    system: "pulmonary",
    subsystem: "Upper Airway",
    region: "head_neck",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#22d3ee",
    radiusMm: 10.5,
    points: [
      [0.0, 1.522, 0.012],
      [0.0, 1.512, 0.018],
      [0.0, 1.500, 0.022],
      [0.0, 1.488, 0.018],
      [0.0, 1.480, 0.015],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Vocal fold vibration ~100–250 Hz during everyday speech",
    whatItDoes:
      "Protects the lower airway during swallowing like a spring-loaded trapdoor and generates human voice by vibrating two taut mucosal vocal folds as exhaled air passes between them. Tiny intrinsic muscles fine-tune fold tension and gap width for pitch, whispering, coughing, and heavy lifting.",
    pathwaySummary:
      "Positioned midline in the anterior neck at vertebral levels C3–C6, framed by the shield-shaped thyroid cartilage ('Adam's apple'), complete ring-shaped cricoid cartilage, leaf-like epiglottis above, and paired arytenoid cartilages behind, leading directly into the trachea.",
    connectedTo: [
      "resp-pharynx",
      "resp-trachea",
      "cns-cn10-vagus",
      "lymph-cervical-left",
      "lymph-cervical-right",
    ],
    clinicalRelevance:
      "Viral inflammation of the vocal cords (laryngitis) swells the vibrating folds and turns voice hoarse; severe allergic swelling of the glottis or a lodged food bolus here causes acute life-threatening airway obstruction.",
    clinicalImpact:
      "Direct neck trauma, vocal cord swelling, or recurrent laryngeal nerve injury causes hoarseness, weak coughing, painful swallowing, or rapid stridor and suffocation if the narrow glottic opening closes.",
    funFact:
      "Every time you brace your core to lift something heavy, your vocal cords slam tightly shut to trap air inside the chest—turning your torso into a pressurized support cylinder.",
    researchSectionId: "cardiopulmonary-exchange",
    sources: [
      {
        title: "22.1 Organs and Structures of the Respiratory System",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/22-1-organs-and-structures-of-the-respiratory-system",
        note: "Details thyroid, cricoid, epiglottic cartilages and vocal fold mechanics.",
      },
      {
        title: "Voice Disorders",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/voicedisorders.html",
        note: "Plain-English reference on laryngitis, vocal fold injury, and speech.",
      },
    ],
  },
  {
    id: "resp-trachea",
    name: "Trachea (Cartilaginous C-Ring Airway)",
    latinName: "Trachea",
    system: "pulmonary",
    subsystem: "Lower Conducting Airway",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#22d3ee",
    radiusMm: 9.8,
    points: [
      [0.0, 1.482, 0.015],
      [0.0, 1.454, 0.013],
      [0.0, 1.426, 0.010],
      [0.0, 1.398, 0.008],
      [0.0, 1.372, 0.005],
      [0.0, 1.350, 0.003],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "~1–3 m/s quiet breathing; surges past 100 km/h during a forceful cough",
    whatItDoes:
      "Forms the main central windpipe routing every breath cleanly between the neck and chest without collapsing under suction. Sixteen to twenty C-shaped hyaline cartilage rings hold the airway rigidly open in front and on the sides, while a flexible rear smooth-muscle wall lets the esophagus behind it bulge forward when swallowing large bites.",
    pathwaySummary:
      "Descends vertically along the midline from the cricoid cartilage (C6, Y=1.48 m) through the lower neck and superior mediastinum directly anterior to the esophagus and posterior to the sternum and left brachiocephalic vein, terminating at the carina at T4–T5 (Y=1.35 m).",
    connectedTo: [
      "resp-larynx",
      "resp-carina",
      "dig-esophagus",
      "lymph-thymus",
      "lymph-mediastinal-hilar",
      "art-aorta-arch",
    ],
    clinicalRelevance:
      "Emergency breathing tubes (endotracheal intubation) pass through the vocal cords into the mid-trachea just above the carina, while long-term airway bypasses enter the neck via tracheostomy between cartilage rings 2 and 4. Millions of beating cilia sweep trapped dust upward out of the chest continuously.",
    clinicalImpact:
      "Crushing trauma, severe swelling, or external compression of the trachea immediately cuts airflow to both lungs at once, causing severe air hunger and rapidly dropping blood oxygen.",
    funFact:
      "During a sharp cough, the soft back trachealis muscle contracts to narrow the windpipe by nearly a third—accelerating escaping air like putting your thumb over a garden hose to blast mucus clear.",
    researchSectionId: "cardiopulmonary-exchange",
    sources: [
      {
        title: "The Trachea",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/thorax/organs/trachea/",
        note: "Covers C-shaped hyaline rings, trachealis muscle, and mediastinal relations.",
      },
      {
        title: "22.1 Organs and Structures of the Respiratory System",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/22-1-organs-and-structures-of-the-respiratory-system",
        note: "Explains pseudostratified ciliated epithelium and tracheal bifurcation.",
      },
    ],
    organShape: {
      kind: "trachea",
      center: [0.0, 1.416, 0.009],
      scale: [0.012, 0.066, 0.012],
    },
  },
  {
    id: "resp-carina",
    name: "Tracheal Carina Bifurcation",
    latinName: "Carina tracheae",
    system: "pulmonary",
    subsystem: "Lower Conducting Airway",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#06b6d4",
    radiusMm: 9.2,
    points: [
      [-0.010, 1.344, 0.002],
      [-0.004, 1.348, 0.003],
      [0.0, 1.352, 0.003],
      [0.004, 1.348, 0.003],
      [0.010, 1.344, 0.002],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "High-sensitivity cough trigger ridge dividing airflow right and left",
    whatItDoes:
      "Forms a sharp keel-shaped cartilage ridge at the bottom fork of the trachea that splits incoming air cleanly into the right and left main bronchi. Packed with ultra-sensitive vagal irritant receptors, it fires the body's most powerful protective cough reflex the moment a stray crumb or liquid drop touches it.",
    pathwaySummary:
      "Sits deep in the central mediastinum at the level of the sternal angle (T4–T5), directly beneath the aortic arch, behind the pulmonary trunk bifurcation, and surrounded by tracheobronchial lymph nodes.",
    connectedTo: [
      "resp-trachea",
      "resp-bronchus-main-right",
      "resp-bronchus-main-left",
      "lymph-mediastinal-hilar",
      "ans-cardiac-plexus",
      "pulm-trunk",
    ],
    clinicalRelevance:
      "Radiologists and pulmonologists check the carinal angle (~60–75 degrees) on chest imaging and bronchoscopy; widening or flattening of the carina can signal enlarged subcarinal lymph nodes or an enlarged left atrium pushing upward from below.",
    clinicalImpact:
      "Irritation here triggers uncontrollable coughing spasms; severe obstruction right across the carina blocks ventilation to both lungs simultaneously and is a critical airway emergency.",
    funFact:
      "The word 'carina' is Latin for the keel of a ship—because looking straight down a bronchoscope, the dividing cartilage ridge looks just like an inverted boat hull splitting a channel.",
    researchSectionId: "cardiopulmonary-exchange",
    sources: [
      {
        title: "The Trachea",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/thorax/organs/trachea/",
        note: "Describes the T4/T5 sternal angle bifurcation and carinal sensitivity.",
      },
      {
        title: "22.1 Organs and Structures of the Respiratory System",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/22-1-organs-and-structures-of-the-respiratory-system",
        note: "Covers the carina's role in initiating defensive coughing.",
      },
    ],
  },
  {
    id: "resp-bronchus-main-right",
    name: "Right Main Bronchus",
    latinName: "Bronchus principalis dexter",
    system: "pulmonary",
    subsystem: "Bronchial Tree",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#06b6d4",
    radiusMm: 8.2,
    points: [
      [-0.008, 1.346, 0.002],
      [-0.024, 1.338, 0.001],
      [-0.040, 1.328, 0.0],
      [-0.056, 1.316, -0.002],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Delivers ~53–55% of total inhaled tidal volume to the 3-lobe right lung",
    whatItDoes:
      "Routes slightly more than half of every breath from the carina directly into the right lung's three lobar bronchi while its cartilage rings keep the main entry channel propped open against chest pressure swings.",
    pathwaySummary:
      "Angles steeply downward and rightward for roughly 2.5 cm—noticeably wider, shorter, and more vertical than the left main bronchus—passing posterior to the superior vena cava and entering the right lung hilum alongside the right pulmonary artery.",
    connectedTo: [
      "resp-carina",
      "resp-bronchus-lobar-right-sup",
      "resp-bronchus-lobar-right-mid",
      "resp-bronchus-lobar-right-inf",
      "organ-lung-right",
      "pulm-artery-right",
    ],
    clinicalRelevance:
      "Because it drops at a steeper angle and wider bore from the trachea, accidentally inhaled peanuts, coins, or stomach contents travel down the right main bronchus far more often than the left—and an endotracheal tube pushed too deep typically enters the right side first.",
    clinicalImpact:
      "A lodged object, thick mucus plug, or tumor blocking the right main bronchus collapses airflow to the entire right lung (atelectasis), sharply cutting oxygen uptake and causing shortness of breath.",
    funFact:
      "Its straighter highway off the windpipe explains why doctors always listen to BOTH sides of the chest after placing a breathing tube—to be sure air isn't inflating only the right lung.",
    researchSectionId: "cardiopulmonary-exchange",
    sources: [
      {
        title: "The Lungs — Bronchial Tree",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/thorax/organs/lungs/",
        note: "Compares right and left main bronchial length, width, and vertical angle.",
      },
      {
        title: "22.1 Organs and Structures of the Respiratory System",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/22-1-organs-and-structures-of-the-respiratory-system",
        note: "Covers primary bronchi and branching into secondary lobar airways.",
      },
    ],
  },
  {
    id: "resp-bronchus-main-left",
    name: "Left Main Bronchus",
    latinName: "Bronchus principalis sinister",
    system: "pulmonary",
    subsystem: "Bronchial Tree",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#06b6d4",
    radiusMm: 7.2,
    points: [
      [0.008, 1.346, 0.002],
      [0.028, 1.338, 0.0],
      [0.048, 1.326, -0.002],
      [0.068, 1.312, -0.004],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Delivers ~45–47% of inhaled tidal volume to the 2-lobe left lung",
    whatItDoes:
      "Channels incoming and outgoing air smoothly between the carina and the left lung's two lobes, navigating around the aortic arch and heart with reinforced cartilage plates and mucus-clearing ciliated walls.",
    pathwaySummary:
      "Runs about 5 cm—longer, slightly narrower, and more horizontal than the right main bronchus—slipping underneath the aortic arch and anterior to the esophagus and descending thoracic aorta before reaching the left lung hilum.",
    connectedTo: [
      "resp-carina",
      "resp-bronchus-lobar-left-sup",
      "resp-bronchus-lobar-left-inf",
      "organ-lung-left",
      "pulm-artery-left",
      "art-aorta-arch",
    ],
    clinicalRelevance:
      "Because it passes directly between the aortic arch above and the left atrium below, marked left-atrial enlargement or an aortic arch aneurysm can mildly compress or elevate the left main bronchus.",
    clinicalImpact:
      "Narrowing or blockage of the left main bronchus starves both lobes of the left lung of fresh air, triggering wheezing, rapid breathing, and low oxygen levels as blood passes through unventilated lung tissue.",
    funFact:
      "It has to take nearly twice as long a detour as the right main bronchus solely to steer cleanly past the tilting heart and overhanging arch of the aorta.",
    researchSectionId: "cardiopulmonary-exchange",
    sources: [
      {
        title: "The Lungs — Bronchial Tree",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/thorax/organs/lungs/",
        note: "Details left main bronchus course beneath the aortic arch.",
      },
      {
        title: "22.1 Organs and Structures of the Respiratory System",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/22-1-organs-and-structures-of-the-respiratory-system",
        note: "Overview of primary bronchial asymmetry and bronchial tree anatomy.",
      },
    ],
  },
  {
    id: "resp-bronchus-lobar-right-sup",
    name: "Right Superior Lobar Bronchus",
    latinName: "Bronchus lobaris superior dexter",
    system: "pulmonary",
    subsystem: "Bronchial Tree",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#2dd4bf",
    radiusMm: 5.6,
    points: [
      [-0.048, 1.322, -0.001],
      [-0.066, 1.338, 0.002],
      [-0.084, 1.352, 0.005],
      [-0.100, 1.362, 0.006],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Feeds 3 segmental bronchi (apical, posterior, anterior) of upper right lung",
    whatItDoes:
      "Splits off early from the right main bronchus to ventilate the entire top lobe of the right lung, dividing immediately into apical, posterior, and anterior segmental branches that reach up toward the collarbone.",
    pathwaySummary:
      "Uniquely originates above the level of the right pulmonary artery ('eparterial bronchus') just outside the right hilum, then arches upward and outward into the right superior lobe.",
    connectedTo: [
      "resp-bronchus-main-right",
      "resp-lobe-right-sup",
      "organ-lung-right",
    ],
    clinicalRelevance:
      "Airborne infections that thrive in high-oxygen zones—classic post-primary tuberculosis—favor the well-aerated upper-lobe segments supplied by this bronchus. Its early takeoff is a key visual landmark during bronchoscopy.",
    clinicalImpact:
      "Blockage of this lobar airway collapses the upper third of the right lung, reducing lung volume and trapping secretions that easily develop into localized upper-lobe pneumonia.",
    funFact:
      "Because it branches off so early, it is the only lobar bronchus in the human body that enters the lung ABOVE its partner pulmonary artery.",
    researchSectionId: "cardiopulmonary-exchange",
    sources: [
      {
        title: "The Lungs — Bronchial Tree",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/thorax/organs/lungs/",
        note: "Covers eparterial superior lobar bronchus and bronchopulmonary segments.",
      },
      {
        title: "22.2 The Lungs",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/22-2-the-lungs",
        note: "Explains secondary lobar bronchi supplying independent lung lobes.",
      },
    ],
  },
  {
    id: "resp-bronchus-lobar-right-mid",
    name: "Right Middle Lobar Bronchus",
    latinName: "Bronchus lobaris medius dexter",
    system: "pulmonary",
    subsystem: "Bronchial Tree",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#2dd4bf",
    radiusMm: 5.0,
    points: [
      [-0.056, 1.316, -0.002],
      [-0.068, 1.296, 0.012],
      [-0.082, 1.280, 0.026],
      [-0.096, 1.266, 0.038],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Feeds lateral and medial segmental bronchi of the right middle lobe",
    whatItDoes:
      "Carries air forward and slightly downward into the compact anterior wedge of the right middle lung lobe, branching into medial and lateral segmental airways that sit right beside the right border of the heart.",
    pathwaySummary:
      "Peels anteriorly off the lower right bronchus intermedius below the right pulmonary artery and curves forward toward the front right chest wall.",
    connectedTo: [
      "resp-bronchus-main-right",
      "resp-lobe-right-mid",
      "organ-lung-right",
    ],
    clinicalRelevance:
      "Because this bronchus is relatively narrow, long, and surrounded by a tight collar of lymph nodes, swollen nodes or thick secretions can pinch it easily—causing recurring right middle lobe collapse ('middle lobe syndrome').",
    clinicalImpact:
      "Pinching or mucus plugging traps airless tissue right next to the right heart border, causing nagging cough, recurrent localized infections, and reduced breathing reserve.",
    funFact:
      "Only the right lung has a middle lobar bronchus; on the left side, the heart claims that exact front-chest neighborhood, shrinking the counterpart into the tongue-shaped lingula.",
    researchSectionId: "cardiopulmonary-exchange",
    sources: [
      {
        title: "The Lungs — Bronchial Tree",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/thorax/organs/lungs/",
        note: "Describes bronchus intermedius division into middle and inferior lobar branches.",
      },
      {
        title: "Lung Diseases",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/lungdiseases.html",
        note: "Overview of airway obstruction, mucus plugging, and atelectasis.",
      },
    ],
  },
  {
    id: "resp-bronchus-lobar-right-inf",
    name: "Right Inferior Lobar Bronchus",
    latinName: "Bronchus lobaris inferior dexter",
    system: "pulmonary",
    subsystem: "Bronchial Tree",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#2dd4bf",
    radiusMm: 6.0,
    points: [
      [-0.056, 1.316, -0.002],
      [-0.072, 1.280, -0.010],
      [-0.088, 1.242, -0.018],
      [-0.102, 1.202, -0.024],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Feeds 5 basal & superior segmental bronchi of the right lower lobe",
    whatItDoes:
      "Continues straight downward to supply the largest, most richly perfused lobe of the right lung, fanning into five separate segmental branches that fill the back and bottom base above the right diaphragm.",
    pathwaySummary:
      "Descends nearly vertically as the direct continuation of the right bronchus intermedius, curving slightly backward into the deep posterior right lower lobe.",
    connectedTo: [
      "resp-bronchus-main-right",
      "resp-lobe-right-inf",
      "organ-lung-right",
    ],
    clinicalRelevance:
      "Gravity steers inhaled food or liquid straight down the right main bronchus into this inferior lobar airway—making the right lower lobe the single most frequent location for aspiration pneumonia when upright or lying down.",
    clinicalImpact:
      "Blockage or fluid filling here impairs the lung zone with the richest blood flow, producing a noticeable drop in blood oxygen saturation and deep crackling breath sounds at the right back base.",
    funFact:
      "Its five bronchopulmonary segments each operate like self-contained mini-lungs with their own airway and artery—allowing surgeons to remove a single diseased segment while sparing the rest of the lobe.",
    researchSectionId: "cardiopulmonary-exchange",
    sources: [
      {
        title: "22.2 The Lungs",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/22-2-the-lungs",
        note: "Covers inferior lobe anatomy and bronchopulmonary segment independence.",
      },
      {
        title: "The Lungs — Bronchial Tree",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/thorax/organs/lungs/",
        note: "Details the five segmental branches of the right inferior lobar bronchus.",
      },
    ],
  },
  {
    id: "resp-bronchus-lobar-left-sup",
    name: "Left Superior Lobar Bronchus & Lingula",
    latinName: "Bronchus lobaris superior sinister",
    system: "pulmonary",
    subsystem: "Bronchial Tree",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#2dd4bf",
    radiusMm: 5.5,
    points: [
      [0.068, 1.312, -0.004],
      [0.080, 1.330, 0.004],
      [0.094, 1.344, 0.014],
      [0.104, 1.320, 0.028],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Splits into upper division & lingular bronchi for the left upper lobe",
    whatItDoes:
      "Supplies both the high apical dome of the left lung and the lower tongue-like lingula wrapping beside the left ventricle—doing the combined front-chest duty that two separate lobes perform on the right.",
    pathwaySummary:
      "Branches superolaterally off the left main bronchus inside the left hilum beneath the left pulmonary artery, quickly forking into a superior division rising toward the apex and a lingular division sweeping anteriorly.",
    connectedTo: [
      "resp-bronchus-main-left",
      "resp-lobe-left-sup",
      "organ-lung-left",
    ],
    clinicalRelevance:
      "Like any bronchial airway ringed by smooth muscle, allergic triggers or asthma can tighten the smaller branches stemming from here, narrowing the lumen and creating high-pitched expiratory wheezing.",
    clinicalImpact:
      "Obstruction collapses the entire upper front half of the left lung, lowering vital capacity and leaving the left heart border blurred on chest X-ray when the lingula loses air.",
    funFact:
      "Even though the left lung lacks a separate middle lobe, its lingular bronchus mirrors the right middle lobe almost branch-for-branch.",
    researchSectionId: "cardiopulmonary-exchange",
    sources: [
      {
        title: "The Lungs — Bronchial Tree",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/thorax/organs/lungs/",
        note: "Covers left superior and lingular divisions.",
      },
      {
        title: "Asthma",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/asthma.html",
        note: "Explains bronchial smooth-muscle constriction and airway inflammation.",
      },
    ],
  },
  {
    id: "resp-bronchus-lobar-left-inf",
    name: "Left Inferior Lobar Bronchus",
    latinName: "Bronchus lobaris inferior sinister",
    system: "pulmonary",
    subsystem: "Bronchial Tree",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#2dd4bf",
    radiusMm: 5.8,
    points: [
      [0.068, 1.312, -0.004],
      [0.080, 1.278, -0.010],
      [0.094, 1.240, -0.016],
      [0.104, 1.204, -0.022],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Feeds superior and 4 basal segmental bronchi of the left lower lobe",
    whatItDoes:
      "Directs fresh air deep into the posterior and basal segments of the left lower lung lobe, where gravity ensures dense capillary blood flow for efficient oxygen pickup on every breath.",
    pathwaySummary:
      "Continues downward and backward from the left main bronchus past the hilum, fanning into segmental airways resting above the left dome of the diaphragm and behind the heart.",
    connectedTo: [
      "resp-bronchus-main-left",
      "resp-lobe-left-inf",
      "organ-lung-left",
    ],
    clinicalRelevance:
      "After upper-abdominal or chest surgery, shallow breathing from pain often lets tiny airways at the base of the left lower lobe collapse temporarily (post-operative atelectasis), which deep-breathing exercises quickly pop back open.",
    clinicalImpact:
      "Mucus plugging or airway narrowing here cuts ventilation to the heavily perfused left lung base, causing shortness of breath, fever if secretions infect, and lowered blood oxygen.",
    funFact:
      "From this lobar bronchus down to the tiniest alveolar sacs, the airway forks roughly 20 more times—multiplying total cross-sectional area so much that rushing wind slows to gentle molecular diffusion.",
    researchSectionId: "cardiopulmonary-exchange",
    sources: [
      {
        title: "22.2 The Lungs",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/22-2-the-lungs",
        note: "Details left inferior lobe segments and bronchial tree branching.",
      },
      {
        title: "22.4 Gas Exchange",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/22-4-gas-exchange",
        note: "Explains ventilation-perfusion matching across upper and lower lung zones.",
      },
    ],
  },
  {
    id: "resp-lobe-right-sup",
    name: "Right Superior Lung Lobe",
    latinName: "Lobus superior pulmonis dextri",
    system: "pulmonary",
    subsystem: "Right Lung Lobes",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#60a5fa",
    radiusMm: 14.5,
    points: [
      [-0.074, 1.384, 0.004],
      [-0.094, 1.366, 0.016],
      [-0.112, 1.342, 0.022],
      [-0.116, 1.318, 0.012],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "High ventilation-to-perfusion alveolar exchange zone (~12–16 cycles/min)",
    whatItDoes:
      "Houses tens of millions of spongy microscopic air sacs (alveoli) filling the upper apex of the right chest, transferring oxygen into pulmonary capillaries and offloading carbon dioxide across a barrier thinner than a red blood cell.",
    pathwaySummary:
      "Occupies the superior right thoracic cage from just above the first rib down to the horizontal fissure (around the 4th rib in front) and upper oblique fissure behind, nestled lateral to the trachea and superior vena cava.",
    connectedTo: [
      "organ-lung-right",
      "resp-bronchus-lobar-right-sup",
      "resp-pleura-right",
      "pulm-artery-right",
      "pulm-vein-right",
    ],
    clinicalRelevance:
      "Because its pointed apex rises slightly above the collarbone, penetrating neck or shoulder trauma—or misplaced subclavian central lines—can puncture this lobe and leak air into the pleural space (pneumothorax).",
    clinicalImpact:
      "Puncture, infection, or collapse of this lobe cuts roughly a sixth of total lung surface area and can press against nearby brachial plexus nerves or sympathetic fibers at the chest apex.",
    funFact:
      "While standing upright, alveoli at the very top of this lobe start out slightly wider and more stretched by the lung's own hanging weight than alveoli at the bottom.",
    researchSectionId: "cardiopulmonary-exchange",
    sources: [
      {
        title: "22.2 The Lungs",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/22-2-the-lungs",
        note: "Covers horizontal and oblique fissures defining the three right lobes.",
      },
      {
        title: "The Lungs",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/thorax/organs/lungs/",
        note: "Surface landmarks of the right lung apex and superior lobe.",
      },
    ],
  },
  {
    id: "resp-lobe-right-mid",
    name: "Right Middle Lung Lobe",
    latinName: "Lobus medius pulmonis dextri",
    system: "pulmonary",
    subsystem: "Right Lung Lobes",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#38bdf8",
    radiusMm: 13.5,
    points: [
      [-0.068, 1.294, 0.036],
      [-0.088, 1.278, 0.048],
      [-0.108, 1.258, 0.044],
      [-0.114, 1.240, 0.028],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Continuous anterior alveolar oxygen/CO2 diffusion (~14 breaths/min)",
    whatItDoes:
      "Forms the compact anterior wedge of the right lung responsible for quiet front-chest gas exchange, expanding forward against ribs 4 through 6 during inhalation.",
    pathwaySummary:
      "Sandwiched cleanly between the horizontal fissure above and the oblique fissure below, sitting almost entirely in the anterior right thorax directly beside the right atrium of the heart.",
    connectedTo: [
      "organ-lung-right",
      "resp-bronchus-lobar-right-mid",
      "resp-pleura-right",
      "pulm-artery-right",
      "pulm-vein-right",
    ],
    clinicalRelevance:
      "Because it sits strictly in front, a doctor listening only to your back cannot hear the right middle lobe well—clinicians place the stethoscope on the right front and side chest to detect right middle lobe pneumonia.",
    clinicalImpact:
      "Fluid consolidation or collapse of this wedge reduces anterior breathing excursion, causes sharp chest discomfort on deep inhales, and can obscure the right heart silhouette on chest X-rays.",
    funFact:
      "It is the smallest of all five human lung lobes, yet its double-fissure boundaries let it glide smoothly like a well-oiled cushion between the upper and lower lobes on every breath.",
    researchSectionId: "cardiopulmonary-exchange",
    sources: [
      {
        title: "22.2 The Lungs",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/22-2-the-lungs",
        note: "Explains the right horizontal fissure separating superior and middle lobes.",
      },
      {
        title: "The Lungs",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/thorax/organs/lungs/",
        note: "Anatomical borders and clinical auscultation of the right middle lobe.",
      },
    ],
  },
  {
    id: "resp-lobe-right-inf",
    name: "Right Inferior Lung Lobe",
    latinName: "Lobus inferior pulmonis dextri",
    system: "pulmonary",
    subsystem: "Right Lung Lobes",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#7dd3fc",
    radiusMm: 15.5,
    points: [
      [-0.082, 1.274, -0.030],
      [-0.104, 1.246, -0.036],
      [-0.120, 1.214, -0.026],
      [-0.114, 1.186, -0.006],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "High-perfusion basal alveolar bed driven by right diaphragm descent",
    whatItDoes:
      "Performs a massive share of resting and exercise oxygen transfer because its broad base sits directly over the muscular right diaphragm, stretching wide with every inhale while gravity delivers abundant pulmonary blood flow.",
    pathwaySummary:
      "Occupies the posterior and inferior bulk of the right chest beneath the oblique fissure, curving smoothly over the right hemidiaphragm dome above the liver.",
    connectedTo: [
      "organ-lung-right",
      "resp-bronchus-lobar-right-inf",
      "resp-pleura-right",
      "resp-diaphragm",
      "pulm-artery-right",
      "pulm-vein-right",
    ],
    clinicalRelevance:
      "Fluid from pneumonia or pulmonary edema settles readily into this dependent basal lobe; clinicians listen across the lower right back to catch fine crackles or dullness to percussion.",
    clinicalImpact:
      "Infection, fluid accumulation, or chest-wall trauma over the lower right ribs severely restricts deep breathing and lowers blood oxygen because this heavily perfused base cannot oxygenate passing blood.",
    funFact:
      "Its gently hollowed-out concave underside is molded directly by the upward dome of the diaphragm and the heavy right lobe of the liver resting just millimeters below.",
    researchSectionId: "cardiopulmonary-exchange",
    sources: [
      {
        title: "22.2 The Lungs",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/22-2-the-lungs",
        note: "Covers basal diaphragmatic surface and right lower lobe proportions.",
      },
      {
        title: "The Lungs",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/thorax/organs/lungs/",
        note: "Describes oblique fissure path and posterior dominance of inferior lobes.",
      },
    ],
  },
  {
    id: "resp-lobe-left-sup",
    name: "Left Superior Lung Lobe (with Cardiac Notch)",
    latinName: "Lobus superior pulmonis sinistri",
    system: "pulmonary",
    subsystem: "Left Lung Lobes",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#60a5fa",
    radiusMm: 14.5,
    points: [
      [0.072, 1.380, 0.004],
      [0.094, 1.352, 0.020],
      [0.112, 1.310, 0.036],
      [0.108, 1.258, 0.040],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Continuous upper & anterior left-lung gas exchange (~14 breaths/min)",
    whatItDoes:
      "Handles oxygen pickup and carbon dioxide clearance across the entire upper and front half of the left chest while carving out a graceful medial indentation—the cardiac notch—so the heart can beat freely right beside it.",
    pathwaySummary:
      "Extends from the left lung apex above rib 1 down along the anterior chest wall to the oblique fissure, ending anteroinferiorly in the tongue-shaped lingula cradling the left side of the pericardium.",
    connectedTo: [
      "organ-lung-left",
      "resp-bronchus-lobar-left-sup",
      "resp-pleura-left",
      "organ-heart",
      "pulm-artery-left",
      "pulm-vein-left",
    ],
    clinicalRelevance:
      "Because it hugs the left side of the heart, inflammation or infection in the lingula can irritate the nearby pericardium or mimic left-sided cardiac chest pain on deep breathing.",
    clinicalImpact:
      "Loss of inflation or infection in the left superior lobe cuts nearly half of left-sided gas exchange and produces noticeable breathlessness during exertion.",
    funFact:
      "The cardiac notch isn't an empty gap—it is where the front pericardium of your heart comes closest to the ribs, giving doctors an acoustic window for heart ultrasound (echocardiography) without air-filled lung blocking the sound waves.",
    researchSectionId: "cardiopulmonary-exchange",
    sources: [
      {
        title: "22.2 The Lungs",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/22-2-the-lungs",
        note: "Describes the cardiac notch, lingula, and two-lobe left lung design.",
      },
      {
        title: "The Lungs",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/thorax/organs/lungs/",
        note: "Details left superior lobe borders and cardiac relations.",
      },
    ],
  },
  {
    id: "resp-lobe-left-inf",
    name: "Left Inferior Lung Lobe",
    latinName: "Lobus inferior pulmonis sinistri",
    system: "pulmonary",
    subsystem: "Left Lung Lobes",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#7dd3fc",
    radiusMm: 15.0,
    points: [
      [0.080, 1.276, -0.028],
      [0.102, 1.246, -0.036],
      [0.116, 1.214, -0.026],
      [0.110, 1.184, -0.004],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "High-perfusion left basal alveolar zone expanded by left diaphragm",
    whatItDoes:
      "Drives roughly half of the left lung's oxygen absorption and carbon dioxide removal across its deep, well-perfused posterior and lower base sitting directly over the left hemidiaphragm.",
    pathwaySummary:
      "Fills the posterior and lower half of the left thoracic cavity below the oblique fissure, curving downward behind the heart above the stomach fundus and spleen.",
    connectedTo: [
      "organ-lung-left",
      "resp-bronchus-lobar-left-inf",
      "resp-pleura-left",
      "resp-diaphragm",
      "pulm-artery-left",
      "pulm-vein-left",
    ],
    clinicalRelevance:
      "An enlarged heart or fluid collecting in the left pleural space frequently compresses the adjacent left lower lobe; doctors examine the left lower back to hear clear breath sounds down to the diaphragm.",
    clinicalImpact:
      "Collapse, fluid buildup, or pneumonia here diminishes deep-breath capacity, causes pleuritic pain in the lower left back, and drops arterial oxygen saturation.",
    funFact:
      "When you take a deep sigh, the bottom edges of both inferior lung lobes slide more than 5 centimeters downward into reserve side-pockets of the pleural cavity.",
    researchSectionId: "cardiopulmonary-exchange",
    sources: [
      {
        title: "22.2 The Lungs",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/22-2-the-lungs",
        note: "Covers left oblique fissure and basal surface over the diaphragm.",
      },
      {
        title: "Lung Diseases",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/lungdiseases.html",
        note: "Overview of lower-lobe pneumonia, atelectasis, and gas-exchange issues.",
      },
    ],
  },
  {
    id: "resp-pleura-right",
    name: "Right Pleural Cavity & Serous Lining",
    latinName: "Cavitas pleuralis dextra",
    system: "pulmonary",
    subsystem: "Pleural Membranes",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "shell",
    color: "#93c5fd",
    radiusMm: 6.5,
    points: [
      [-0.088, 1.390, 0.008],
      [-0.132, 1.345, 0.026],
      [-0.146, 1.275, 0.032],
      [-0.144, 1.205, 0.014],
      [-0.128, 1.176, -0.024],
      [-0.104, 1.245, -0.044],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Negative intrapleural suction (~ -4 to -8 cmH2O) with ~10 mL lubricating fluid",
    whatItDoes:
      "Wraps the right lung inside a frictionless, airtight double-walled water-seal sac. Thin serous fluid lets the visceral lining (stuck to the lung) glide effortlessly against the parietal lining (stuck to the ribs and diaphragm), while slight negative vacuum suction forces the elastic lung to expand whenever the chest wall widens.",
    pathwaySummary:
      "Completely encloses the right lung independently of the left chest—extending slightly lower than the lung edge into the costodiaphragmatic recess along ribs 8–10 so the lung has spare room during deep breaths.",
    connectedTo: [
      "organ-lung-right",
      "resp-lobe-right-sup",
      "resp-lobe-right-mid",
      "resp-lobe-right-inf",
      "resp-diaphragm",
      "organ-ribcage",
    ],
    clinicalRelevance:
      "Air breaking the vacuum seal causes a pneumothorax (collapsed lung), blood creates a hemothorax, and excess watery fluid creates a pleural effusion. Because right and left pleural sacs are completely separate, one lung can stay fully inflated even if the other collapses.",
    clinicalImpact:
      "Breaking the vacuum seal from a cracked rib or puncture lets the right lung recoil inward like a deflated balloon, causing sudden sharp chest pain and severe shortness of breath; inflammatory rubbing causes painful pleurisy.",
    funFact:
      "The surface tension holding your two pleural layers together works just like two wet panes of glass—they slide across each other almost without friction, yet resist being pulled straight apart.",
    researchSectionId: "cardiopulmonary-exchange",
    sources: [
      {
        title: "The Pleurae",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/thorax/organs/pleurae/",
        note: "Covers visceral vs. parietal pleura, pleural recesses, and pneumothorax.",
      },
      {
        title: "Pleural Disorders",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/pleuraldisorders.html",
        note: "Plain-English guide to pleurisy, pleural effusion, and collapsed lung.",
      },
    ],
  },
  {
    id: "resp-pleura-left",
    name: "Left Pleural Cavity & Serous Lining",
    latinName: "Cavitas pleuralis sinistra",
    system: "pulmonary",
    subsystem: "Pleural Membranes",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "shell",
    color: "#93c5fd",
    radiusMm: 6.5,
    points: [
      [0.086, 1.384, 0.008],
      [0.128, 1.342, 0.024],
      [0.142, 1.272, 0.030],
      [0.140, 1.202, 0.012],
      [0.124, 1.174, -0.024],
      [0.102, 1.242, -0.044],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Negative intrapleural suction (~ -4 to -8 cmH2O) with ~10 mL lubricating fluid",
    whatItDoes:
      "Seals the left lung inside its own independent low-pressure gliding chamber, translating every millimeter of ribcage lift and left diaphragm descent directly into gentle lung inflation without painful friction.",
    pathwaySummary:
      "Lines the inner surface of the left ribs, left diaphragm dome, and left mediastinum around the pericardium, folding smoothly onto the left lung surface at the hilum and leaving a reserve costodiaphragmatic gutter along the lower ribs.",
    connectedTo: [
      "organ-lung-left",
      "resp-lobe-left-sup",
      "resp-lobe-left-inf",
      "resp-diaphragm",
      "organ-ribcage",
    ],
    clinicalRelevance:
      "Unlike lung tissue itself (which feels no sharp pain), the outer parietal pleura is packed with pain nerves from the intercostal and phrenic nerves—which is why pleurisy or a small left pneumothorax produces knife-sharp pain with every inhale or cough.",
    clinicalImpact:
      "Air, blood, or excess fluid entering the left pleural space squeezes the left lung inward; if pressure builds under tension, it can even push the heart and great vessels sideways and drop blood pressure rapidly.",
    funFact:
      "Even though the pleural cavity sounds huge, in a healthy adult the gap between its two slippery walls is only about 10 to 20 micrometers wide—narrower than a single human hair.",
    researchSectionId: "cardiopulmonary-exchange",
    sources: [
      {
        title: "The Pleurae",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/thorax/organs/pleurae/",
        note: "Explains parietal pain innervation and independent left/right sacs.",
      },
      {
        title: "Pleural Disorders",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/pleuraldisorders.html",
        note: "Clinical overview of pneumothorax, hemothorax, and pleural effusion.",
      },
    ],
  },
  {
    id: "resp-diaphragm",
    name: "Thoracic Diaphragm Dome",
    latinName: "Diaphragma thoracis",
    system: "pulmonary",
    subsystem: "Primary Breathing Muscle",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#fb7185",
    radiusMm: 13.5,
    points: [
      [-0.140, 1.134, 0.010],
      [-0.106, 1.164, 0.018],
      [-0.068, 1.172, 0.020],
      [0.0, 1.155, 0.024],
      [0.068, 1.162, 0.018],
      [0.104, 1.152, 0.014],
      [0.136, 1.128, 0.008],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Descends 1–2 cm quiet breath (up to 10 cm deep breath), ~20,000 cycles/day",
    whatItDoes:
      "Acts as the body's primary breathing engine—a dome-shaped sheet of skeletal muscle and central tendon separating the chest from the abdomen. When it contracts, its domes flatten downward like a syringe plunger, expanding chest volume to draw air into both lungs while gently boosting venous return upward toward the heart.",
    pathwaySummary:
      "Anchors around the lower costal margin (ribs 7–12), xiphoid sternum, and upper lumbar vertebrae via muscular crura, arching upward into two domes centered near Y=1.155 m (with the right dome sitting ~1 cm higher over the liver than the left dome over the stomach) and pierced cleanly by three openings for the IVC (T8), esophagus (T10), and aorta (T12).",
    connectedTo: [
      "pns-phrenic-left",
      "pns-phrenic-right",
      "organ-lung-left",
      "organ-lung-right",
      "resp-lobe-right-inf",
      "resp-lobe-left-inf",
      "resp-pleura-right",
      "resp-pleura-left",
      "organ-heart",
      "organ-liver",
      "organ-stomach",
      "dig-esophagus",
      "vein-ivc",
      "art-aorta-thoracic",
      "organ-ribcage",
    ],
    clinicalRelevance:
      "Powered solely by the left and right phrenic nerves (C3–C5), the diaphragm handles roughly 70–80% of quiet breathing work. Weakness around its esophageal opening lets part of the upper stomach slide into the chest (hiatal hernia), while involuntary spasms cause everyday hiccups.",
    clinicalImpact:
      "Spinal cord injury above C3–C5 or bilateral phrenic nerve injury paralyzes the diaphragm and halts independent breathing, while a blunt tear (diaphragmatic rupture) lets abdominal organs push upward and compress the lungs.",
    funFact:
      "Your diaphragm never gets to take a vacation—it contracts smoothly roughly 20,000 times every single day, yet seamlessly switches from autopilot while you sleep to precision voluntary control when you sing, laugh, or blow out birthday candles.",
    researchSectionId: "cardiopulmonary-exchange",
    sources: [
      {
        title: "22.3 The Process of Breathing",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/22-3-the-process-of-breathing",
        note: "Covers diaphragmatic contraction, Boyle's law pressure drop, and ventilation.",
      },
      {
        title: "The Diaphragm",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/thorax/muscles/diaphragm/",
        note: "Details central tendon, right/left domes, T8/T10/T12 hiatuses, and phrenic nerve supply.",
      },
      {
        title: "Breathing Problems",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/breathingproblems.html",
        note: "Plain-English reference on respiratory mechanics and shortness of breath.",
      },
    ],
    organShape: {
      kind: "diaphragm",
      center: [0.0, 1.155, 0.018],
      scale: [0.140, 0.036, 0.072],
    },
  },
];
