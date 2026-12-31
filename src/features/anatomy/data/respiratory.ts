import type { AnatomyStructure } from "../types.ts";

/**
 * Respiratory System — Upper Airway, Paranasal Sinuses, Pharynx, Larynx,
 * Tracheobronchial Tree (Main, All 5 Lobar & Major Segmental Bronchi),
 * Lung Lobes, Gas-Exchange Zones, Visceral/Parietal Pleurae & Diaphragm.
 * (42 standard adult human structures.)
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
    subsystem: "Upper Airway & Pharynx",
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
      "resp-sinus-frontal",
      "resp-sinus-maxillary",
      "resp-sinus-ethmoid",
      "resp-sinus-sphenoid",
      "resp-pharynx",
      "resp-nasopharynx",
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
    researchKey: "nasal-cavity",
    histology:
      "Pseudostratified ciliated columnar respiratory epithelium with goblet cells over vascular lamina propria; olfactory epithelium in the superior roof; keratinized stratified squamous vestibule.",
    biologyTopics: [
      "Air conditioning & humidification",
      "Mucociliary escalator",
      "Olfactory transduction",
      "Kiesselbach vascular plexus",
      "Nasal cycle autonomic control",
    ],
    bloodSupply: "Sphenopalatine, anterior/posterior ethmoidal, greater palatine, and superior labial arteries.",
    innervation: "Olfactory nerve (CN I) for smell; trigeminal nerve (CN V1/V2) for sensation; pterygopalatine autonomic fibers for secretion.",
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
    id: "resp-sinus-frontal",
    name: "Frontal Paranasal Sinuses",
    latinName: "Sinus frontales",
    system: "pulmonary",
    subsystem: "Paranasal Sinuses",
    region: "head_neck",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#7dd3fc",
    radiusMm: 7.5,
    points: [
      [-0.022, 1.654, 0.068],
      [-0.008, 1.662, 0.072],
      [0.008, 1.662, 0.072],
      [0.022, 1.654, 0.068],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Mucociliary drainage via frontonasal duct into middle nasal meatus",
    whatItDoes:
      "Paired air-filled cavities hollowed inside the brow portion of the frontal bone that lighten the anterior skull, add warm resonance to the voice, cushion frontal impacts, and generate nitric oxide gas that helps sterilize inhaled air.",
    pathwaySummary:
      "Lie bilaterally above the medial eyebrows between the outer and inner tables of the frontal bone, separated by an asymmetric midline septum and draining downward into the middle nasal meatus via the frontonasal duct.",
    connectedTo: [
      "resp-nasal-cavity",
      "resp-sinus-ethmoid",
      "bone-frontal",
      "cns-cn5-trigeminal",
    ],
    clinicalRelevance:
      "Narrow drainage channels make frontal sinuses susceptible to aching forehead pressure during upper respiratory infections; their thin posterior wall sits directly in front of the frontal brain lobe and meninges.",
    clinicalImpact:
      "Blocked ostia cause intense supraorbital headache worse when bending forward; rarely, untreated bacterial frontal sinusitis can extend backward toward orbital or intracranial tissues.",
    funFact:
      "Frontal sinuses don't exist at birth—they gradually hollow out inside your forehead bone during childhood and don't reach adult size until the late teens.",
    researchSectionId: "cardiopulmonary-exchange",
    researchKey: "frontal-sinus",
    histology:
      "Thin pseudostratified ciliated columnar epithelium (Schneiderian membrane) with fewer goblet cells and glands than the main nasal cavity, tightly adherent to bone periosteum.",
    biologyTopics: [
      "Paranasal pneumatization",
      "Nitric oxide synthesis",
      "Voice resonance",
      "Ostial mucociliary clearance",
    ],
    bloodSupply: "Supraorbital and anterior ethmoidal arteries; drainage via supraorbital and superior ophthalmic veins.",
    innervation: "Supraorbital branch of ophthalmic nerve (CN V1).",
    sources: [
      {
        title: "The Paranasal Sinuses",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/head/organs/the-nose/paranasal-sinuses/",
        note: "Covers frontal sinus relations, drainage pathway, and innervation.",
      },
      {
        title: "7.2 The Skull",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-2-the-skull",
        note: "Detailed surgical and clinical anatomy of frontal sinus tables.",
      },
    ],
  },
  {
    id: "resp-sinus-maxillary",
    name: "Maxillary Paranasal Sinuses",
    latinName: "Sinus maxillares",
    system: "pulmonary",
    subsystem: "Paranasal Sinuses",
    region: "head_neck",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#7dd3fc",
    radiusMm: 9.0,
    points: [
      [-0.036, 1.594, 0.056],
      [-0.022, 1.602, 0.058],
      [0.022, 1.602, 0.058],
      [0.036, 1.594, 0.056],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Upward ciliary transport toward high maxillary ostium in middle meatus",
    whatItDoes:
      "The largest paranasal sinuses, pyramidal air chambers inside each cheekbone that reduce facial bone mass, warm and humidify incoming nasal air, produce defensive nitric oxide, and deepen vocal resonance.",
    pathwaySummary:
      "Fill the bodies of the left and right maxillae directly beneath the eye sockets (orbits) and above the roots of the upper premolar and molar teeth, opening high on their medial wall into the hiatus semilunaris of the middle meatus.",
    connectedTo: [
      "resp-nasal-cavity",
      "resp-sinus-ethmoid",
      "bone-maxilla",
      "dig-dental-arch-upper",
      "cns-cn5-trigeminal",
    ],
    clinicalRelevance:
      "Because their drainage opening sits high near the roof rather than the floor, mucus must fight gravity via ciliary sweeping—explaining why maxillary sinusitis is the most common sinus infection and can mimic upper toothache.",
    clinicalImpact:
      "Inflammation produces cheek fullness, aching upper molars, and thick nasal drip; deep dental root infections can break upward into the maxillary sinus floor.",
    funFact:
      "Your upper molar tooth roots sit so close beneath the maxillary sinus floor that sometimes only a paper-thin sheet of bone—or just sinus membrane—separates them.",
    researchSectionId: "cardiopulmonary-exchange",
    researchKey: "maxillary-sinus",
    histology:
      "Ciliated pseudostratified columnar epithelium rich in mucociliary beat coordination directing secretions upward toward the superior ostium.",
    biologyTopics: [
      "Gravity-opposed ciliary transport",
      "Ostiomeatal complex",
      "Odontogenic sinus relations",
      "Craniofacial biomechanics",
    ],
    bloodSupply: "Infraorbital, anterior/middle/posterior superior alveolar, and greater palatine arteries.",
    innervation: "Infraorbital and superior alveolar branches of maxillary nerve (CN V2).",
    sources: [
      {
        title: "The Paranasal Sinuses",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/head/organs/the-nose/paranasal-sinuses/",
        note: "Explains the high maxillary ostium and hiatus semilunaris drainage.",
      },
      {
        title: "Anatomy, Head and Neck, Maxillary Sinus",
        publisher: "StatPearls / NCBI Bookshelf",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK513272/",
        note: "Covers pyramidal borders, orbital roof, and molar root relationships.",
      },
    ],
  },
  {
    id: "resp-sinus-ethmoid",
    name: "Ethmoid Air Cells (Sinuses)",
    latinName: "Cellulae ethmoidales",
    system: "pulmonary",
    subsystem: "Paranasal Sinuses",
    region: "head_neck",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#38bdf8",
    radiusMm: 6.5,
    points: [
      [-0.018, 1.622, 0.044],
      [-0.008, 1.626, 0.036],
      [0.008, 1.626, 0.036],
      [0.018, 1.622, 0.044],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Anterior/middle drain to middle meatus; posterior drains to superior meatus",
    whatItDoes:
      "A honeycomb labyrinth of tiny interconnected air cells positioned between the eyes that dampens air turbulence, buffers the orbital walls and brain base, and links the frontal and maxillary drainage pathways into the ostiomeatal complex.",
    pathwaySummary:
      "Nestled bilaterally inside the lateral masses of the ethmoid bone strictly between the nasal cavity medially and the thin lamina papyracea of the eye socket laterally, beneath the anterior cranial fossa.",
    connectedTo: [
      "resp-nasal-cavity",
      "resp-sinus-frontal",
      "resp-sinus-maxillary",
      "resp-sinus-sphenoid",
      "cns-cn1-olfactory",
    ],
    clinicalRelevance:
      "Because the orbital wall (lamina papyracea) is paper-thin, aggressive ethmoid sinus infection—especially in children—can spread sideways into the eye socket (orbital cellulitis) and swell the eyelids.",
    clinicalImpact:
      "Swelling clogs the narrow ostiomeatal crossroads triggering cascading frontal and maxillary blockage, deep pain between the eyes, or rare orbital swelling requiring prompt care.",
    funFact:
      "The bone separating your ethmoid sinuses from your eye socket is literally called 'lamina papyracea'—Latin for 'paper-thin plate'—because light shines straight through it.",
    researchSectionId: "cardiopulmonary-exchange",
    researchKey: "ethmoid-sinus",
    histology:
      "Respiratory-type pseudostratified ciliated columnar epithelium lining delicate trabecular bony septa with subepithelial seromucous glands.",
    biologyTopics: [
      "Ostiomeatal complex",
      "Orbital barrier anatomy",
      "Mucosal immunology",
      "Cribriform plate adjacency",
    ],
    bloodSupply: "Anterior and posterior ethmoidal branches of the ophthalmic artery and sphenopalatine artery.",
    innervation: "Anterior and posterior ethmoidal nerves (CN V1) and orbital branches of CN V2.",
    sources: [
      {
        title: "The Paranasal Sinuses",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/head/organs/the-nose/paranasal-sinuses/",
        note: "Details anterior, middle, and posterior ethmoid air cell groups.",
      },
      {
        title: "Sinusitis",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/sinusitis.html",
        note: "Clinical overview of ethmoid and paranasal sinus inflammation.",
      },
    ],
  },
  {
    id: "resp-sinus-sphenoid",
    name: "Sphenoid Paranasal Sinuses",
    latinName: "Sinus sphenoidales",
    system: "pulmonary",
    subsystem: "Paranasal Sinuses",
    region: "head_neck",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#38bdf8",
    radiusMm: 7.0,
    points: [
      [-0.012, 1.616, 0.018],
      [0.0, 1.620, 0.012],
      [0.012, 1.616, 0.018],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Drains anteriorly into sphenoethmoidal recess behind superior concha",
    whatItDoes:
      "Deepest paired midline air chambers hollowed inside the body of the sphenoid bone, lightening the central skull base, contributing to acoustic vocal resonance, and providing a safe transnasal corridor used by neurosurgeons to reach the pituitary gland.",
    pathwaySummary:
      "Sit posterior to the upper nasal cavity and ethmoid air cells directly beneath the pituitary fossa (sella turcica), flanked immediately by the internal carotid arteries, cavernous venous sinuses, and optic nerves.",
    connectedTo: [
      "resp-nasal-cavity",
      "resp-sinus-ethmoid",
      "bone-sphenoid",
      "art-carotid-internal-left",
      "art-carotid-internal-right",
      "cns-cn2-optic",
    ],
    clinicalRelevance:
      "Because vital cranial nerves and the internal carotid artery bulge directly into its side walls, neurosurgeons use endoscopes through the nostril and sphenoid sinus to remove pituitary tumors without opening the skull.",
    clinicalImpact:
      "Sphenoid sinusitis typically produces deep, vague headache at the crown or behind the eyes; severe infection risks irritating neighboring optic nerves or cavernous sinuses.",
    funFact:
      "The sphenoid sinus is the body's natural 'keyhole' to the center of the brain—surgeons pass tiny cameras straight through the nose and across this air chamber to gently operate beneath the pituitary.",
    researchSectionId: "cardiopulmonary-exchange",
    researchKey: "sphenoid-sinus",
    histology:
      "Pseudostratified ciliated columnar epithelium lining thin lamellar bone adjacent to sella turcica dura and cavernous sinus endothelium.",
    biologyTopics: [
      "Skull-base pneumatization",
      "Transsphenoidal surgical corridor",
      "Cavernous sinus neurovascular relations",
    ],
    bloodSupply: "Posterior ethmoidal artery and pharyngeal/septal branches of the maxillary artery.",
    innervation: "Posterior ethmoidal nerve (CN V1) and orbital branches of pterygopalatine ganglion (CN V2).",
    sources: [
      {
        title: "The Paranasal Sinuses",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/head/organs/the-nose/paranasal-sinuses/",
        note: "Covers sphenoethmoidal recess drainage and pituitary relations.",
      },
      {
        title: "7.2 The Skull",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-2-the-skull",
        note: "Details optic nerve and internal carotid wall prominences.",
      },
    ],
  },
  {
    id: "resp-pharynx",
    name: "Nasopharynx & Oropharynx",
    latinName: "Pharynx (nasopharynx et oropharynx)",
    system: "pulmonary",
    subsystem: "Upper Airway & Pharynx",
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
      "resp-nasopharynx",
      "resp-oropharynx",
      "resp-laryngopharynx",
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
    researchKey: "pharynx-overview",
    histology:
      "Transitional zones from pseudostratified ciliated columnar epithelium (nasopharynx) to tough non-keratinized stratified squamous epithelium (oro/laryngopharynx) over skeletal constrictor muscle.",
    biologyTopics: [
      "Deglutition reflex coordination",
      "Airway patency mechanics",
      "Pharyngeal plexus",
      "Eustachian pressure equalization",
    ],
    bloodSupply: "Ascending pharyngeal, facial, lingual, and maxillary arterial branches.",
    innervation: "Pharyngeal plexus: vagus (CN X) motor (except stylopharyngeus by CN IX) and glossopharyngeal (CN IX) sensory.",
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
    id: "resp-nasopharynx",
    name: "Nasopharynx & Auditory Tube Openings",
    latinName: "Pars nasalis pharyngis",
    system: "pulmonary",
    subsystem: "Upper Airway & Pharynx",
    region: "head_neck",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#38bdf8",
    radiusMm: 9.0,
    points: [
      [0.0, 1.594, 0.022],
      [0.0, 1.588, 0.012],
      [0.0, 1.576, 0.008],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Strictly respiratory airflow; Eustachian equalizations on swallow/yawn",
    whatItDoes:
      "Strictly air-conducting upper chamber of the throat that guides nasal airflow smoothly downward behind the soft palate, houses the pharyngeal tonsil (adenoid) on its roof, and opens laterally to both Eustachian tubes to equalize middle-ear air pressure.",
    pathwaySummary:
      "Lies directly behind the posterior nasal apertures (choanae) from the skull base (sphenoid/occiput) down to the level of the soft palate and C1 anterior arch.",
    connectedTo: [
      "resp-nasal-cavity",
      "resp-pharynx",
      "resp-oropharynx",
      "lymph-tonsil-pharyngeal",
      "lymph-tonsils-waldeyer",
    ],
    clinicalRelevance:
      "In children, enlarged adenoids sitting on the nasopharyngeal roof can block nasal breathing and plug the nearby Eustachian tubes, leading to recurring middle-ear fluid and infections.",
    clinicalImpact:
      "Obstruction forces chronic mouth breathing, causes muffled hyponasal speech, and disrupts ear pressure equalization during flights or altitude changes.",
    funFact:
      "Your ears 'pop' on airplanes or elevators specifically when your tensor veli palatini muscle pulls open the tiny cartilage flaps flanking this nasopharyngeal chamber.",
    researchSectionId: "cardiopulmonary-exchange",
    researchKey: "nasopharynx",
    histology:
      "Pseudostratified ciliated columnar epithelium with abundant subepithelial MALT lymphoid follicles in the roof (pharyngeal tonsil).",
    biologyTopics: [
      "Eustachian ventilation",
      "Soft palate velopharyngeal seal",
      "Adenoidal immune sampling",
    ],
    bloodSupply: "Ascending pharyngeal artery and pharyngeal branch of the maxillary artery.",
    innervation: "Maxillary nerve (CN V2) via pharyngeal branch; vagus (CN X) motor to soft palate elevators.",
    sources: [
      {
        title: "The Pharynx",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/neck/viscera/pharynx/",
        note: "Covers torus tubarius, pharyngeal recess, and adenoids.",
      },
      {
        title: "22.1 Organs and Structures of the Respiratory System",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/22-1-organs-and-structures-of-the-respiratory-system",
        note: "Details nasopharynx epithelium and strictly respiratory role.",
      },
    ],
  },
  {
    id: "resp-oropharynx",
    name: "Oropharynx",
    latinName: "Pars oralis pharyngis",
    system: "pulmonary",
    subsystem: "Upper Airway & Pharynx",
    region: "head_neck",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#38bdf8",
    radiusMm: 9.8,
    points: [
      [0.0, 1.572, 0.008],
      [0.0, 1.556, 0.006],
      [0.0, 1.540, 0.008],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Dual air & swallowed food conduit; rapid gag/swallow reflex zone",
    whatItDoes:
      "Forms the middle shared hallway between the soft palate and the upper tip of the epiglottis, allowing both inhaled air and chewed food boluses to pass while hosting the paired palatine tonsils that guard the digestive-respiratory junction.",
    pathwaySummary:
      "Spans vertically anterior to cervical vertebrae C2–C3 from the soft palate down to the hyoid bone/epiglottic tip, opening anteriorly into the oral cavity at the palatoglossal arch.",
    connectedTo: [
      "resp-pharynx",
      "resp-nasopharynx",
      "resp-laryngopharynx",
      "dig-oral-cavity",
      "dig-tongue",
      "lymph-tonsil-palatine-left",
      "lymph-tonsil-palatine-right",
    ],
    clinicalRelevance:
      "The soft palate, tongue base, and pharyngeal sidewalls of the oropharynx are the primary site of airway collapse in obstructive sleep apnea, and the sensory limb of the protective gag reflex is monitored right here by CN IX.",
    clinicalImpact:
      "Severe tonsillar or posterior pharyngeal swelling narrows both breathing and swallowing corridors; loss of CN IX sensation silences the protective gag reflex.",
    funFact:
      "Because it rubs against rough, warm, and spicy food every single day, the oropharynx swaps out delicate nasal cilia for tough multi-layered squamous armor similar to the lining of your mouth.",
    researchSectionId: "cardiopulmonary-exchange",
    researchKey: "oropharynx",
    histology:
      "Non-keratinized stratified squamous epithelium resisting mechanical abrasion from swallowed food boluses, overlying superior and middle pharyngeal constrictors.",
    biologyTopics: [
      "Gag reflex arc (CN IX/X)",
      "Obstructive sleep apnea biomechanics",
      "Tonsillar fossa defense",
    ],
    bloodSupply: "Tonsillar and ascending palatine branches of facial artery, ascending pharyngeal, and dorsal lingual arteries.",
    innervation: "Glossopharyngeal nerve (CN IX) general sensation; vagus nerve (CN X) constrictor motor.",
    sources: [
      {
        title: "The Pharynx",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/neck/viscera/pharynx/",
        note: "Details palatoglossal/palatopharyngeal arches and C2–C3 boundaries.",
      },
      {
        title: "22.1 Organs and Structures of the Respiratory System",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/22-1-organs-and-structures-of-the-respiratory-system",
        note: "Covers oropharyngeal epithelium transition and dual pathway.",
      },
    ],
  },
  {
    id: "resp-laryngopharynx",
    name: "Laryngopharynx (Hypopharynx)",
    latinName: "Pars laryngea pharyngis",
    system: "pulmonary",
    subsystem: "Upper Airway & Pharynx",
    region: "head_neck",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#38bdf8",
    radiusMm: 9.2,
    points: [
      [0.0, 1.540, 0.008],
      [0.0, 1.524, 0.004],
      [0.0, 1.504, -0.006],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Routes air anteriorly into larynx & food laterally through piriform recesses",
    whatItDoes:
      "Funnel-shaped lowest section of the throat that precisely separates traffic: air passes straight forward into the laryngeal inlet, while liquids and soft food glide smoothly around the sides of the voice box through paired gutters (piriform recesses) into the esophagus.",
    pathwaySummary:
      "Runs anterior to C4–C6 from the upper tip of the epiglottis down to the lower border of the cricoid cartilage where it seamlessly becomes the upper esophageal sphincter.",
    connectedTo: [
      "resp-pharynx",
      "resp-oropharynx",
      "resp-epiglottis",
      "resp-larynx",
      "dig-esophagus-upper",
      "cns-cn10-vagus",
    ],
    clinicalRelevance:
      "Sharp fish bones or pills frequently snag inside the side piriform recesses; the internal laryngeal nerve passes right beneath that delicate recess lining, so injury here can dull the protective cough reflex.",
    clinicalImpact:
      "Loss of coordinated inferior constrictor and cricopharyngeus relaxation traps food above the esophagus and raises aspiration risk into the trachea right in front.",
    funFact:
      "The paired piriform recesses work like twin rainwater gutters around the voice box, allowing babies to channel milk cleanly around the airway.",
    researchSectionId: "cardiopulmonary-exchange",
    researchKey: "laryngopharynx",
    histology:
      "Non-keratinized stratified squamous epithelium supported by middle and inferior pharyngeal constrictor muscles and the cricopharyngeus sphincter.",
    biologyTopics: [
      "Piriform recess swallowing diversion",
      "Upper esophageal sphincter coordination",
      "Aspiration protection",
    ],
    bloodSupply: "Superior thyroid, lingual, and ascending pharyngeal arteries.",
    innervation: "Vagus nerve (CN X) via internal laryngeal (sensory) and pharyngeal plexus (motor).",
    sources: [
      {
        title: "The Pharynx",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/neck/viscera/pharynx/",
        note: "Covers C4–C6 hypopharynx borders and piriform fossa nerve hazard.",
      },
      {
        title: "22.1 Organs and Structures of the Respiratory System",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/22-1-organs-and-structures-of-the-respiratory-system",
        note: "Explains transition of laryngopharynx into esophagus and larynx.",
      },
    ],
  },
  {
    id: "resp-epiglottis",
    name: "Epiglottis",
    latinName: "Epiglottis",
    system: "pulmonary",
    subsystem: "Larynx & Trachea",
    region: "head_neck",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#22d3ee",
    radiusMm: 6.2,
    points: [
      [0.0, 1.536, 0.014],
      [0.0, 1.524, 0.016],
      [0.0, 1.512, 0.018],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Flips backward across laryngeal inlet in <150 ms during swallowing",
    whatItDoes:
      "A leaf-shaped flap of springy elastic cartilage anchored behind the tongue base that stays upright to admit free airflow while breathing, then folds snugly downward like a protective lid over the voice box every time you swallow.",
    pathwaySummary:
      "Stalk attaches inside the inner angle of the thyroid cartilage directly beneath the hyoid bone; its broad rounded blade rises behind the root of the tongue facing the oropharynx.",
    connectedTo: [
      "resp-laryngopharynx",
      "resp-larynx",
      "resp-thyroid-cartilage",
      "dig-tongue",
      "bone-hyoid",
      "cns-cn10-vagus",
    ],
    clinicalRelevance:
      "Acute bacterial swelling of the epiglottis (epiglottitis) rapidly enlarges this leaf until it threatens to seal the entire airway—a critical emergency producing muffled voice, drooling, and upright 'tripod' posture.",
    clinicalImpact:
      "Swelling or sluggish folding turns every sip into a choking hazard, risking aspiration pneumonia or sudden life-threatening suffocation if inflamed tissue blocks the inlet.",
    funFact:
      "Because it is built from elastic cartilage—the exact same springy material in your outer ear—the epiglottis can fold flat thousands of times a day for decades and always snap straight back open.",
    researchSectionId: "cardiopulmonary-exchange",
    researchKey: "epiglottis",
    histology:
      "Flexible elastic cartilage core covered anteriorly by stratified squamous epithelium (facing food) and posteriorly by respiratory ciliated epithelium transitioning near the larynx.",
    biologyTopics: [
      "Elastic cartilage recoil",
      "Swallowing airway closure",
      "Protective cough/laryngospasm reflex",
    ],
    bloodSupply: "Superior laryngeal branch of the superior thyroid artery.",
    innervation: "Internal branch of superior laryngeal nerve (CN X) for mucosal sensation.",
    sources: [
      {
        title: "The Larynx",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/neck/viscera/larynx/organ/",
        note: "Covers epiglottic cartilage attachment and vallecular recesses.",
      },
      {
        title: "Epiglottitis",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/ency/article/000605.htm",
        note: "Plain-English guide to acute epiglottic swelling and airway urgency.",
      },
    ],
  },
  {
    id: "resp-thyroid-cartilage",
    name: "Thyroid Cartilage",
    latinName: "Cartilago thyroidea",
    system: "pulmonary",
    subsystem: "Larynx & Trachea",
    region: "head_neck",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#67e8f9",
    radiusMm: 9.0,
    points: [
      [-0.014, 1.506, 0.020],
      [0.0, 1.508, 0.028],
      [0.014, 1.506, 0.020],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Rigid shield protecting anterior vocal cords (laryngeal prominence)",
    whatItDoes:
      "The largest protective shield of the voice box: two hyaline cartilage plates fuse cleanly in front to form the laryngeal prominence ('Adam's apple'), guarding the delicate vocal cords from frontal impact while anchoring the front tips of the vocal folds and key pitch-changing muscles.",
    pathwaySummary:
      "Positioned midline across C4–C5 directly beneath the hyoid bone (linked by the thyrohyoid membrane) and perched above the cricoid cartilage ring, framed laterally by the lobes of the thyroid gland.",
    connectedTo: [
      "resp-larynx",
      "resp-epiglottis",
      "resp-cricoid-cartilage",
      "resp-vocal-folds",
      "endo-thyroid-isthmus",
      "bone-hyoid",
    ],
    clinicalRelevance:
      "Testosterone during puberty widens and angles the two laminae sharper (~90° vs ~120°), lengthening the vocal folds to deepen adult voice pitch and making the Adam's apple more prominent.",
    clinicalImpact:
      "Severe blunt neck blows (dashboard or sports trauma) can fracture the thyroid cartilage shield, distorting vocal cord tension and causing internal airway swelling and hoarseness.",
    funFact:
      "Its name doesn't mean 'butterflies'—'thyroid' comes from the Greek 'thyreos' for an oblong war shield, describing how these paired plates armor the front of the throat.",
    researchSectionId: "cardiopulmonary-exchange",
    researchKey: "thyroid-cartilage",
    histology:
      "Hyaline cartilage plate that progressively calcifies and partially ossifies with adult aging; perichondrium anchors extrinsic thyrohyoid and sternothyroid muscles.",
    biologyTopics: [
      "Hyaline cartilage ossification",
      "Vocal pitch biomechanics",
      "Cricothyroid pivot joint",
    ],
    bloodSupply: "Superior and inferior thyroid/laryngeal arteries.",
    innervation: "External superior laryngeal nerve (cricothyroid tensor) and recurrent laryngeal nerve (internal mechanics).",
    sources: [
      {
        title: "The Larynx — Cartilages",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/neck/viscera/larynx/organ/",
        note: "Details thyroid laminae angle differences and laryngeal prominence.",
      },
      {
        title: "22.1 Organs and Structures of the Respiratory System",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/22-1-organs-and-structures-of-the-respiratory-system",
        note: "Explains thyroid cartilage shield protecting vocal folds.",
      },
    ],
  },
  {
    id: "resp-cricoid-cartilage",
    name: "Cricoid Cartilage Ring",
    latinName: "Cartilago cricoidea",
    system: "pulmonary",
    subsystem: "Larynx & Trachea",
    region: "head_neck",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#67e8f9",
    radiusMm: 8.2,
    points: [
      [-0.012, 1.486, 0.016],
      [0.0, 1.488, 0.022],
      [0.012, 1.486, 0.016],
      [0.0, 1.486, 0.008],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Only complete 360° rigid cartilage ring keeping airway open continuously",
    whatItDoes:
      "Forms the rock-solid circular foundation of the entire lower airway—shaped like a signet ring (narrow arch in front, tall plate in back) so it resists collapse completely and acts as the anchor base for the paired arytenoid cartilages that open and close the vocal cords.",
    pathwaySummary:
      "Marks vertebral level C6 immediately below the thyroid cartilage (linked by the palpable cricothyroid membrane) and directly above the first C-shaped tracheal cartilage ring.",
    connectedTo: [
      "resp-larynx",
      "resp-thyroid-cartilage",
      "resp-trachea",
      "resp-tracheal-rings",
      "endo-thyroid-isthmus",
    ],
    clinicalRelevance:
      "The soft dip right above the cricoid arch (cricothyroid membrane) is the exact emergency surgical airway landmark (cricothyrotomy) used when swelling or trauma blocks the vocal cords above.",
    clinicalImpact:
      "Because this ring is completely closed and inflexible, internal swelling right inside the cricoid circle (such as pediatric croup or prolonged intubation scarring) rapidly pinches the narrowest fixed airway spot.",
    funFact:
      "Unlike the C-shaped windpipe rings beneath it that leave a soft gap in back, the cricoid is the ONLY complete 360-degree solid cartilage ring anywhere along the human respiratory tree.",
    researchSectionId: "cardiopulmonary-exchange",
    researchKey: "cricoid-cartilage",
    histology:
      "Thick hyaline cartilage forming a complete annular ring; articulates via synovial cricothyroid and cricoarytenoid joints.",
    biologyTopics: [
      "C6 anatomical landmark",
      "Signet-ring structural mechanics",
      "Emergency cricothyrotomy access",
    ],
    bloodSupply: "Cricothyroid and inferior laryngeal arterial branches.",
    innervation: "Recurrent laryngeal nerve enters larynx posterior to the cricothyroid joint.",
    sources: [
      {
        title: "The Larynx — Cartilages",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/neck/viscera/larynx/organ/",
        note: "Covers complete signet-ring shape and C6 landmark significance.",
      },
      {
        title: "20.5 Circulatory Pathways",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-5-circulatory-pathways",
        note: "Details synovial cricoarytenoid pivot and airway narrowing vulnerability.",
      },
    ],
  },
  {
    id: "resp-larynx",
    name: "Larynx & Vocal Cords",
    latinName: "Larynx et plicae vocales",
    system: "pulmonary",
    subsystem: "Upper Airway & Pharynx",
    region: "head_neck",
    layerDepth: 3,
    shapeKind: "organ",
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
      "resp-laryngopharynx",
      "resp-epiglottis",
      "resp-thyroid-cartilage",
      "resp-cricoid-cartilage",
      "resp-vocal-folds",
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
    researchKey: "larynx-complex",
    histology:
      "Hyaline/elastic cartilage skeleton lined predominantly by respiratory ciliated epithelium except over the true vocal folds (stratified squamous).",
    biologyTopics: [
      "Phonation aerodynamics",
      "Valsalva thoracic bracing",
      "Intrinsic laryngeal musculature",
      "Recurrent laryngeal nerve control",
    ],
    bloodSupply: "Superior laryngeal (from superior thyroid) and inferior laryngeal (from inferior thyroid) arteries.",
    innervation: "Vagus nerve (CN X): internal/external superior laryngeal nerves and recurrent laryngeal nerves.",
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
    organShape: {
      kind: "larynx",
      center: [0.0, 1.500, 0.018],
      scale: [0.020, 0.024, 0.020],
    },
  },
  {
    id: "resp-vocal-folds",
    name: "True Vocal Folds & Glottis",
    latinName: "Plicae vocales et rima glottidis",
    system: "pulmonary",
    subsystem: "Larynx & Trachea",
    region: "head_neck",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#e0f2fe",
    radiusMm: 4.5,
    points: [
      [-0.009, 1.500, 0.012],
      [0.0, 1.500, 0.022],
      [0.009, 1.500, 0.012],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Oscillates 80–300+ times/sec via Bernoulli aerodynamic wave",
    whatItDoes:
      "Paired pearly-white mucosal-ligament vibration reeds stretching from the inner thyroid angle to the mobile arytenoid cartilages. Exhaled air ripples their layered lamina propria (myoelastic-aerodynamic vibration) to create fundamental sound, while rapid adduction locks the airway for coughing and core bracing.",
    pathwaySummary:
      "Span horizontally inside the mid-larynx strictly below the false vestibular folds, bounding the V-shaped glottic gap (rima glottidis)—the narrowest segment of the entire adult upper airway.",
    connectedTo: [
      "resp-larynx",
      "resp-thyroid-cartilage",
      "resp-cricoid-cartilage",
      "cns-cn10-vagus",
    ],
    clinicalRelevance:
      "Because their white surface is practically avascular (Reinke's space), vocal overuse causes smooth swelling nodules ('singer's nodules'), and unilateral recurrent laryngeal nerve injury leaves one fold immobile causing a breathy, weak voice.",
    clinicalImpact:
      "Bilateral vocal cord paralysis fixes both folds near the midline, producing loud inspiratory stridor and acute airway narrowing; scarring stiffens mucosal waves and causes permanent raspiness.",
    funFact:
      "The classic pearly-white sheen of healthy vocal cords happens because they contain almost zero surface blood vessels—preventing micro-bleeds even when vibrating hundreds of times per second.",
    researchSectionId: "cardiopulmonary-exchange",
    researchKey: "vocal-folds-glottis",
    histology:
      "Layered cover-body structure: non-keratinized stratified squamous epithelium over gel-like superficial lamina propria (Reinke's space), elastic vocal ligament, and vocalis skeletal muscle.",
    biologyTopics: [
      "Myoelastic-aerodynamic phonation",
      "Reinke's space wave propagation",
      "Posterior cricoarytenoid abduction",
      "Vocal fold nodule pathology",
    ],
    bloodSupply: "Minimal superficial capillary arcade derived from superior and inferior laryngeal arteries.",
    innervation: "Recurrent laryngeal nerve (all intrinsic muscles except cricothyroid); internal superior laryngeal nerve sensory above folds.",
    sources: [
      {
        title: "The Larynx — Vocal Cords",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/neck/viscera/larynx/muscles/",
        note: "Covers intrinsic abductor/adductor/tensor muscles and glottic opening.",
      },
      {
        title: "Voice Disorders",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/voicedisorders.html",
        note: "Explains laryngitis, nodules, polyps, and vocal fold paralysis.",
      },
    ],
  },
  {
    id: "resp-trachea",
    name: "Trachea (Cartilaginous C-Ring Airway)",
    latinName: "Trachea",
    system: "pulmonary",
    subsystem: "Larynx & Trachea",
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
      "resp-tracheal-rings",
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
    researchKey: "trachea",
    histology:
      "Pseudostratified ciliated columnar epithelium with goblet cells, lamina propria with seromucous glands, C-shaped hyaline cartilage rings bridged posteriorly by smooth trachealis muscle, and fibrous adventitia.",
    biologyTopics: [
      "Mucociliary escalator",
      "C-ring collapse prevention",
      "Cough velocity acceleration",
      "Esophageal compliance wall",
    ],
    bloodSupply: "Inferior thyroid arteries (upper trachea) and bronchial arteries (lower trachea).",
    innervation: "Recurrent laryngeal nerves (CN X) and thoracic sympathetic fibers regulating trachealis tone.",
    sources: [
      {
        title: "Anatomy, Head and Neck, Trachea",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK448070/",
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
    id: "resp-tracheal-rings",
    name: "Tracheal Cartilage C-Rings & Trachealis",
    latinName: "Cartilagines tracheales et musculus trachealis",
    system: "pulmonary",
    subsystem: "Larynx & Trachea",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "node_chain",
    color: "#a5f3fc",
    radiusMm: 7.4,
    points: [
      [0.0, 1.472, 0.016],
      [0.0, 1.448, 0.014],
      [0.0, 1.424, 0.012],
      [0.0, 1.400, 0.009],
      [0.0, 1.376, 0.006],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "16–20 stacked hyaline C-arches resisting -30 cmH2O inspiratory suction",
    whatItDoes:
      "Stack of 16 to 20 springy hyaline cartilage bands open posteriorly where the smooth trachealis muscle bridges the gap—combining front-and-side rigidity against suction collapse with rear flexibility so swallowed food glides past inside the esophagus right behind.",
    pathwaySummary:
      "Wrap anteriorly and laterally around the entire 10–12 cm tracheal column between the cricoid cartilage (C6) and carina (T4–T5), connected vertically by elastic annular ligaments.",
    connectedTo: [
      "resp-trachea",
      "resp-cricoid-cartilage",
      "resp-carina",
      "dig-esophagus-upper",
      "dig-esophagus-mid",
    ],
    clinicalRelevance:
      "Chronic cartilage softening (tracheomalacia) causes the airway rings to sag inward during forceful coughing or exhaling, producing wheezing and air trapping. Tracheostomy tubes are placed between rings 2–4.",
    clinicalImpact:
      "Weakening or crushing the C-rings collapses the airway dynamically during deep breaths or coughs, preventing effective mucus clearance.",
    funFact:
      "You can gently feel your own upper tracheal rings marching downward right below your Adam's apple—just like tiny stacked ridges of a flexible vacuum-cleaner hose.",
    researchSectionId: "cardiopulmonary-exchange",
    researchKey: "tracheal-rings",
    histology:
      "Incomplete hyaline cartilage arcs surrounded by dense perichondrium, elastic annular ligaments, and posterior transverse smooth muscle fibers (trachealis).",
    biologyTopics: [
      "Transmural airway mechanics",
      "Tracheomalacia pathophysiology",
      "Dynamic cough compression",
    ],
    bloodSupply: "Segmental lateral longitudinal anastomoses from inferior thyroid and bronchial arteries.",
    innervation: "Vagal parasympathetic fibers (bronchoconstriction) and sympathetic fibers (relaxation).",
    sources: [
      {
        title: "Anatomy, Head and Neck, Trachea",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK448070/",
        note: "Covers 16–20 C-shaped rings, annular ligaments, and trachealis muscle.",
      },
      {
        title: "22.1 Organs and Structures of the Respiratory System",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/22-1-organs-and-structures-of-the-respiratory-system",
        note: "Explains balance between airway patency and esophageal expansion.",
      },
    ],
  },
  {
    id: "resp-carina",
    name: "Tracheal Carina Bifurcation",
    latinName: "Carina tracheae",
    system: "pulmonary",
    subsystem: "Larynx & Trachea",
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
    researchKey: "tracheal-carina",
    histology:
      "Hyaline cartilage keel lined by densely innervated pseudostratified ciliated columnar epithelium rich in intraepithelial vagal irritant receptors.",
    biologyTopics: [
      "T4/T5 sternal angle landmark",
      "Vagal cough reflex afferent arc",
      "Subcarinal lymph node relations",
    ],
    bloodSupply: "Bronchial arteries branching from the descending thoracic aorta.",
    innervation: "Dense vagal (CN X) irritant receptor fibers triggering rapid medullary cough bursts.",
    sources: [
      {
        title: "Anatomy, Head and Neck, Trachea",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK448070/",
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
      "lymph-hilar-right",
    ],
    clinicalRelevance:
      "Because it drops at a steeper angle and wider bore from the trachea, accidentally inhaled peanuts, coins, or stomach contents travel down the right main bronchus far more often than the left—and an endotracheal tube pushed too deep typically enters the right side first.",
    clinicalImpact:
      "A lodged object, thick mucus plug, or tumor blocking the right main bronchus collapses airflow to the entire right lung (atelectasis), sharply cutting oxygen uptake and causing shortness of breath.",
    funFact:
      "Its straighter highway off the windpipe explains why doctors always listen to BOTH sides of the chest after placing a breathing tube—to be sure air isn't inflating only the right lung.",
    researchSectionId: "cardiopulmonary-exchange",
    researchKey: "right-main-bronchus",
    histology:
      "Respiratory epithelium over complete smooth muscle layer and C-shaped hyaline cartilage plates; bronchus-associated lymphoid tissue (BALT) patches.",
    biologyTopics: [
      "Aspiration asymmetry mechanics",
      "Bronchial blood vs pulmonary blood",
      "Hilar airway layout",
    ],
    bloodSupply: "Right bronchial artery (typically arising from the right third posterior intercostal artery).",
    innervation: "Anterior and posterior pulmonary nerve plexuses (CN X + T2–T5 sympathetics).",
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
      "lymph-hilar-left",
    ],
    clinicalRelevance:
      "Because it passes directly between the aortic arch above and the left atrium below, marked left-atrial enlargement or an aortic arch aneurysm can mildly compress or elevate the left main bronchus.",
    clinicalImpact:
      "Narrowing or blockage of the left main bronchus starves both lobes of the left lung of fresh air, triggering wheezing, rapid breathing, and low oxygen levels as blood passes through unventilated lung tissue.",
    funFact:
      "It has to take nearly twice as long a detour as the right main bronchus solely to steer cleanly past the tilting heart and overhanging arch of the aorta.",
    researchSectionId: "cardiopulmonary-exchange",
    researchKey: "left-main-bronchus",
    histology:
      "Pseudostratified ciliated columnar epithelium with goblet cells, spiral smooth muscle band, and hyaline cartilage plates.",
    biologyTopics: [
      "Aortic-arch-bronchus relationship",
      "Left atrial compression effects",
      "Ventilation distribution",
    ],
    bloodSupply: "Two left bronchial arteries arising directly from the descending thoracic aorta.",
    innervation: "Pulmonary autonomic plexus (vagal bronchoconstriction, sympathetic bronchodilation).",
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
      "resp-seg-r-apical",
      "resp-seg-r-posterior",
      "resp-seg-r-anterior",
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
    researchKey: "right-superior-lobar-bronchus",
    histology:
      "Intrapulmonary bronchus lined with ciliated respiratory epithelium, submucosal mucous glands, circular smooth muscle, and irregular hyaline cartilage plates.",
    biologyTopics: [
      "Eparterial bronchus landmark",
      "Apical V/Q ratio physiology",
      "Segmental branching",
    ],
    bloodSupply: "Right bronchial artery and accompanying peribronchial venous return.",
    innervation: "Right pulmonary plexus (CN X and sympathetic postganglionics).",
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
      "resp-seg-r-mid-lat",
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
    researchKey: "right-middle-lobar-bronchus",
    histology:
      "Secondary bronchial wall with irregular cartilage plates, helical smooth muscle, and ciliated epithelium surrounded by hilar lymph node cuffs.",
    biologyTopics: [
      "Middle lobe syndrome compression",
      "Bronchus intermedius anatomy",
      "Right heart border radiology",
    ],
    bloodSupply: "Right bronchial artery.",
    innervation: "Right pulmonary autonomic plexus.",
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
      "resp-seg-r-inf-sup",
      "resp-seg-r-inf-post",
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
    researchKey: "right-inferior-lobar-bronchus",
    histology:
      "Intrapulmonary bronchus with discontinuous cartilage plates, elastic lamina, goblet cells, and abundant mucociliary epithelium.",
    biologyTopics: [
      "Gravity-dependent aspiration",
      "Basal perfusion matching",
      "Segmentectomy surgical anatomy",
    ],
    bloodSupply: "Right bronchial artery.",
    innervation: "Right pulmonary plexus (CN X and sympathetic fibers).",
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
      "resp-seg-l-apicopost",
      "resp-seg-l-lingular",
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
    researchKey: "left-superior-lobar-bronchus",
    histology:
      "Ciliated pseudostratified columnar epithelium, submucosal seromucous glands, circular smooth muscle, and hyaline cartilage islands.",
    biologyTopics: [
      "Lingular homology",
      "Asthma bronchoconstriction",
      "Silhouette sign radiology",
    ],
    bloodSupply: "Left bronchial arteries from the descending thoracic aorta.",
    innervation: "Left pulmonary autonomic plexus.",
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
      "resp-seg-l-inf-sup",
      "resp-seg-l-inf-post",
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
    researchKey: "left-inferior-lobar-bronchus",
    histology:
      "Discontinuous hyaline cartilage plates transitioning toward elastic bronchiolar smooth muscle walls distally.",
    biologyTopics: [
      "Post-operative atelectasis",
      "Airway resistance drop across generations",
      "V/Q matching",
    ],
    bloodSupply: "Left bronchial arteries.",
    innervation: "Left pulmonary plexus (CN X and sympathetic fibers).",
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
    id: "resp-seg-r-apical",
    name: "Right Apical Segmental Bronchus (B1)",
    latinName: "Bronchus segmentalis apicalis dexter (B1)",
    system: "pulmonary",
    subsystem: "Bronchial Tree",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#5eead4",
    radiusMm: 3.4,
    points: [
      [-0.084, 1.352, 0.005],
      [-0.088, 1.376, 0.004],
      [-0.086, 1.396, 0.002],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Supplies independent pyramidal apex segment (S1) of right lung",
    whatItDoes:
      "Ventilates the highest pointed apex of the right lung rising above the first rib, accompanied by its own dedicated pulmonary arterial branch while venous blood exits along intersegmental septa.",
    pathwaySummary:
      "Climbs nearly straight upward from the right superior lobar bronchus into the superior-most cap of the right upper lobe.",
    connectedTo: ["resp-bronchus-lobar-right-sup", "resp-lobe-right-sup"],
    clinicalRelevance:
      "Because upright gravity reduces perfusion relative to air at the apex (high V/Q ratio and high oxygen tension), apical segments are classic sites for reactivated tuberculosis.",
    clinicalImpact:
      "Obstruction collapses only the apex wedge without flattening neighboring upper-lobe segments thanks to independent segmental ventilation.",
    funFact:
      "Every bronchopulmonary segment has its own private bronchus and artery, like a tree branch sharing a fence line—its vein—only with the neighbor next door.",
    researchSectionId: "cardiopulmonary-exchange",
    researchKey: "segmental-bronchus-r-b1",
    histology:
      "Small intrapulmonary bronchus with pseudostratified ciliated epithelium, club cells emerging distally, and scattered cartilage plates.",
    biologyTopics: [
      "Bronchopulmonary segment independence",
      "West zone 1 high V/Q ratio",
    ],
    bloodSupply: "Right bronchial artery and apical segmental branch of right pulmonary artery.",
    innervation: "Right pulmonary plexus.",
    sources: [
      {
        title: "The Lungs — Bronchopulmonary Segments",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/thorax/organs/lungs/",
        note: "Catalogs the 10 right bronchopulmonary segments and surgical resection planes.",
      },
      {
        title: "22.2 The Lungs",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/22-2-the-lungs",
        note: "Details arterial centering and intersegmental venous boundaries.",
      },
    ],
  },
  {
    id: "resp-seg-r-posterior",
    name: "Right Posterior Segmental Bronchus (B2)",
    latinName: "Bronchus segmentalis posterior dexter (B2)",
    system: "pulmonary",
    subsystem: "Bronchial Tree",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#5eead4",
    radiusMm: 3.3,
    points: [
      [-0.084, 1.352, 0.005],
      [-0.098, 1.354, -0.012],
      [-0.110, 1.350, -0.026],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Ventilates posterior wedge (S2) of right superior lobe",
    whatItDoes:
      "Carries air backward and slightly upward into the dorsal portion of the right upper lobe against the upper back ribs.",
    pathwaySummary:
      "Peels posterolaterally from the right superior lobar bronchus toward the upper posterior right chest wall just above the oblique fissure.",
    connectedTo: ["resp-bronchus-lobar-right-sup", "resp-lobe-right-sup"],
    clinicalRelevance:
      "When someone inhales fluid while lying flat on their back (supine aspiration), the posterior segment of the right upper lobe (S2) is a classic gravity-fed pneumonia target.",
    clinicalImpact:
      "Localized obstruction causes posterior upper-lobe consolidation visible on lateral chest X-rays.",
    funFact:
      "Respiratory therapists deliberately tilt patients into specific postural-drainage angles matched to B2's tilt to help gravity slide trapped mucus toward the throat.",
    researchSectionId: "cardiopulmonary-exchange",
    researchKey: "segmental-bronchus-r-b2",
    histology: "Tertiary bronchus lined with ciliated epithelium, goblet cells, and patchy hyaline cartilage.",
    biologyTopics: ["Supine aspiration anatomy", "Postural mucus drainage"],
    bloodSupply: "Right bronchial and posterior segmental pulmonary arteries.",
    innervation: "Right pulmonary plexus.",
    sources: [
      {
        title: "22.2 The Lungs",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/22-2-the-lungs",
        note: "Explains supine aspiration into right S2 posterior segment.",
      },
      {
        title: "The Lungs — Bronchopulmonary Segments",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/thorax/organs/lungs/",
        note: "Maps upper lobe segmental numbering B1–B3.",
      },
    ],
  },
  {
    id: "resp-seg-r-anterior",
    name: "Right Anterior Segmental Bronchus (B3)",
    latinName: "Bronchus segmentalis anterior dexter (B3)",
    system: "pulmonary",
    subsystem: "Bronchial Tree",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#5eead4",
    radiusMm: 3.3,
    points: [
      [-0.084, 1.352, 0.005],
      [-0.098, 1.344, 0.022],
      [-0.108, 1.334, 0.040],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Ventilates anterior subclavicular zone (S3) of right upper lobe",
    whatItDoes:
      "Distributes air forward behind the upper right ribs and collarbone into the anterior bronchopulmonary segment of the right superior lobe.",
    pathwaySummary:
      "Extends anteriorly and slightly downward from the right superior lobar trifurcation directly above the horizontal fissure.",
    connectedTo: ["resp-bronchus-lobar-right-sup", "resp-lobe-right-sup"],
    clinicalRelevance:
      "Sits directly behind the upper right anterior chest wall, making anterior segment breath sounds easy to auscultate just beneath the collarbone.",
    clinicalImpact:
      "Blockage collapses only the anterior upper-right wedge while preserving apical and posterior gas exchange.",
    funFact:
      "Because it rides right above the horizontal fissure, surgeons can lift this segment cleanly away from the right middle lobe along a smooth natural membrane.",
    researchSectionId: "cardiopulmonary-exchange",
    researchKey: "segmental-bronchus-r-b3",
    histology: "Tertiary bronchus transitioning into smaller bronchioles surrounded by smooth muscle.",
    biologyTopics: ["Horizontal fissure relations", "Segmental ventilation"],
    bloodSupply: "Right bronchial and anterior segmental pulmonary arteries.",
    innervation: "Right pulmonary plexus.",
    sources: [
      {
        title: "22.3 The Process of Breathing",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/22-3-the-process-of-breathing",
        note: "Covers anterior segmental bronchi and fissure boundaries.",
      },
      {
        title: "22.2 The Lungs",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/22-2-the-lungs",
        note: "Overview of tertiary segmental bronchi.",
      },
    ],
  },
  {
    id: "resp-seg-r-mid-lat",
    name: "Right Middle Lateral & Medial Bronchi (B4/B5)",
    latinName: "Bronchi segmentales lateralis et medialis dextri (B4/B5)",
    system: "pulmonary",
    subsystem: "Bronchial Tree",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#5eead4",
    radiusMm: 3.1,
    points: [
      [-0.082, 1.280, 0.026],
      [-0.096, 1.272, 0.042],
      [-0.106, 1.262, 0.046],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Supplies twin lateral (S4) and medial (S5) wedges of right middle lobe",
    whatItDoes:
      "Divides the right middle lobe into its outer lateral wedge toward the rib flank and inner medial wedge hugging the right border of the heart.",
    pathwaySummary:
      "Forks from the right middle lobar bronchus anteriorly behind ribs 4–5 on the right chest wall.",
    connectedTo: ["resp-bronchus-lobar-right-mid", "resp-lobe-right-mid"],
    clinicalRelevance:
      "Loss of air in the medial segment (S5) erases the crisp outline of the right heart border on a front chest X-ray—the classic 'silhouette sign'.",
    clinicalImpact:
      "Narrow airways easily trap mucus here during chronic infections, leading to persistent bronchiectasis or middle-lobe collapse.",
    funFact:
      "The medial segment sits so snugly beside the heart's right atrium that doctors listen over the front-right fourth intercostal space specifically to check it.",
    researchSectionId: "cardiopulmonary-exchange",
    researchKey: "segmental-bronchus-r-b4-b5",
    histology: "Narrow tertiary conducting airways with ciliated epithelium and diminishing cartilage plates.",
    biologyTopics: ["Right heart border silhouette sign", "Middle lobe drainage"],
    bloodSupply: "Right bronchial and middle lobar pulmonary artery branches.",
    innervation: "Right pulmonary autonomic plexus.",
    sources: [
      {
        title: "The Lungs — Bronchopulmonary Segments",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/thorax/organs/lungs/",
        note: "Covers lateral (S4) and medial (S5) segments of the right middle lobe.",
      },
      {
        title: "22.2 The Lungs",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/22-2-the-lungs",
        note: "Explains middle lobe radiographic landmarks.",
      },
    ],
  },
  {
    id: "resp-seg-r-inf-sup",
    name: "Right Superior Basal Segmental Bronchus (B6)",
    latinName: "Bronchus segmentalis superior lobi inferioris dextri (B6)",
    system: "pulmonary",
    subsystem: "Bronchial Tree",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#5eead4",
    radiusMm: 3.4,
    points: [
      [-0.072, 1.280, -0.010],
      [-0.088, 1.282, -0.026],
      [-0.104, 1.278, -0.038],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Direct posterior takeoff into top shelf (S6) of right lower lobe",
    whatItDoes:
      "Peels straight backward into the uppermost shelf of the right lower lobe, ventilating posterior lung tissue tucked beneath the shoulder blade.",
    pathwaySummary:
      "Originates horizontally from the back wall of the right inferior lobar bronchus opposite the middle lobar takeoff.",
    connectedTo: ["resp-bronchus-lobar-right-inf", "resp-lobe-right-inf"],
    clinicalRelevance:
      "Together with right S2, this posterior-facing segment (S6) is the #1 destination for aspirated material in bedridden patients lying on their backs.",
    clinicalImpact:
      "Consolidation here causes deep back-side crackles heard right between the spine and right shoulder blade.",
    funFact:
      "It is the very first branch off the lower lobar bronchus—heading straight backward while the four basal branches keep dropping downward.",
    researchSectionId: "cardiopulmonary-exchange",
    researchKey: "segmental-bronchus-r-b6",
    histology: "Tertiary intrapulmonary bronchus with ciliated columnar epithelium and elastic submucosa.",
    biologyTopics: ["Bedridden aspiration risk", "Posterior auscultation"],
    bloodSupply: "Right bronchial and superior segmental pulmonary arteries.",
    innervation: "Right pulmonary plexus.",
    sources: [
      {
        title: "22.2 The Lungs",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/22-2-the-lungs",
        note: "Notes supine aspiration predilection for superior segment S6.",
      },
      {
        title: "The Lungs — Bronchopulmonary Segments",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/thorax/organs/lungs/",
        note: "Maps B6–B10 branches of the right inferior lobe.",
      },
    ],
  },
  {
    id: "resp-seg-r-inf-post",
    name: "Right Posterior Basal Bronchus (B10)",
    latinName: "Bronchus segmentalis basalis posterior dexter (B10)",
    system: "pulmonary",
    subsystem: "Bronchial Tree",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#5eead4",
    radiusMm: 3.3,
    points: [
      [-0.088, 1.242, -0.018],
      [-0.104, 1.216, -0.030],
      [-0.114, 1.192, -0.034],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Feeds deepest gravity-dependent basal gas-exchange zone of right lung",
    whatItDoes:
      "Carries air deep into the lowest posterior gutter above the right diaphragm where capillary blood pressure and perfusion peak while upright.",
    pathwaySummary:
      "Descends nearly vertically down the deepest posterior axis of the right lower lobe toward the costodiaphragmatic recess.",
    connectedTo: ["resp-bronchus-lobar-right-inf", "resp-lobe-right-inf", "resp-alveolar-right"],
    clinicalRelevance:
      "Upright aspiration and gravity-pulled edema settle readily right into B10/S10, making deep lung base listening on the lower back vital during chest exams.",
    clinicalImpact:
      "Fluid or mucus pooling here directly creates low-oxygen shunting because blood keeps rushing through this heavily perfused base.",
    funFact:
      "B10 drops almost like a plumb line down the back corner of your right chest—resting only a centimeter or two above the back curve of your liver.",
    researchSectionId: "cardiopulmonary-exchange",
    researchKey: "segmental-bronchus-r-b10",
    histology: "Conducting bronchus transitioning sharply into branching terminal and respiratory bronchioles.",
    biologyTopics: ["West zone 3 high perfusion", "Intrapulmonary shunting"],
    bloodSupply: "Right bronchial and posterior basal pulmonary arteries.",
    innervation: "Right pulmonary plexus.",
    sources: [
      {
        title: "22.4 Gas Exchange",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/22-4-gas-exchange",
        note: "Covers dependent basal blood perfusion and gas-exchange efficiency.",
      },
      {
        title: "The Lungs — Bronchopulmonary Segments",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/thorax/organs/lungs/",
        note: "Lists medial, anterior, lateral, and posterior basal segments.",
      },
    ],
  },
  {
    id: "resp-seg-l-apicopost",
    name: "Left Apicoposterior Segmental Bronchus (B1+2)",
    latinName: "Bronchus segmentalis apicoposterior sinister (B1+2)",
    system: "pulmonary",
    subsystem: "Bronchial Tree",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#5eead4",
    radiusMm: 3.4,
    points: [
      [0.080, 1.330, 0.004],
      [0.086, 1.358, -0.006],
      [0.088, 1.384, -0.014],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Combined apical + posterior airway serving upper-left lung dome",
    whatItDoes:
      "Merges the work that two separate bronchi (B1 and B2) perform on the right side—ventilating the high apex and upper rear cap of the left lung inside a single efficient segmental trunk.",
    pathwaySummary:
      "Ascends superoposteriorly from the superior division of the left upper lobar bronchus toward the left lung apex above rib 1.",
    connectedTo: ["resp-bronchus-lobar-left-sup", "resp-lobe-left-sup"],
    clinicalRelevance:
      "Because it shares high oxygen tension at the left apex, it carries the same vulnerability to apical pulmonary scarring and upper-lobe infections as its right-sided counterparts.",
    clinicalImpact:
      "Blockage compromises both apical and upper-posterior ventilation of the left superior lobe simultaneously.",
    funFact:
      "Combining apical and posterior segments (plus anteromedial basal below) leaves the left lung with 8–9 segments compared to the right lung's classic 10.",
    researchSectionId: "cardiopulmonary-exchange",
    researchKey: "segmental-bronchus-l-b1-2",
    histology: "Intrapulmonary tertiary bronchus with hyaline cartilage plates and ciliated respiratory mucosa.",
    biologyTopics: ["Left-right segmental fusion", "Apical V/Q gradient"],
    bloodSupply: "Left bronchial arteries and left apicoposterior pulmonary artery.",
    innervation: "Left pulmonary autonomic plexus.",
    sources: [
      {
        title: "The Lungs — Bronchopulmonary Segments",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/thorax/organs/lungs/",
        note: "Compares left fused B1+2 against right separate B1 and B2.",
      },
      {
        title: "22.2 The Lungs",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/22-2-the-lungs",
        note: "Details left superior lobe segmental divisions.",
      },
    ],
  },
  {
    id: "resp-seg-l-lingular",
    name: "Left Lingular Segmental Bronchus (B4/B5)",
    latinName: "Bronchus lingularis sinister (B4/B5)",
    system: "pulmonary",
    subsystem: "Bronchial Tree",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#5eead4",
    radiusMm: 3.1,
    points: [
      [0.094, 1.344, 0.014],
      [0.104, 1.304, 0.032],
      [0.108, 1.264, 0.042],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Supplies superior (S4) & inferior (S5) lingular segments beside left heart",
    whatItDoes:
      "Routes air forward and downward into the tongue-shaped lingula wrapping gracefully against the left ventricle of the heart—acting as the anatomical counterpart of the right middle lobe.",
    pathwaySummary:
      "Drops off the lower division of the left superior lobar bronchus along the anterior chest wall flanking the pericardium.",
    connectedTo: ["resp-bronchus-lobar-left-sup", "resp-lobe-left-sup", "organ-heart"],
    clinicalRelevance:
      "Consolidation inside the lingula blurs the crisp left border of the heart on an upright chest X-ray, helping clinicians localize pneumonia instantly without CT.",
    clinicalImpact:
      "Airway obstruction or infection causes left anterior chest pain worsened by deep breaths and can mimic pericardial irritation.",
    funFact:
      "'Lingula' literally means 'little tongue' in Latin—naming the delicate flap of left lung that peeks around the side of the beating heart.",
    researchSectionId: "cardiopulmonary-exchange",
    researchKey: "segmental-bronchus-l-lingula",
    histology: "Tertiary bronchus lined with pseudostratified ciliated epithelium and diminishing cartilage plates.",
    biologyTopics: ["Left heart border silhouette sign", "Lingular anatomy"],
    bloodSupply: "Left bronchial arteries and lingular pulmonary arterial branches.",
    innervation: "Left pulmonary autonomic plexus.",
    sources: [
      {
        title: "The Lungs — Bronchopulmonary Segments",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/thorax/organs/lungs/",
        note: "Explains superior and inferior lingular divisions.",
      },
      {
        title: "22.2 The Lungs",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/22-2-the-lungs",
        note: "Covers cardiac notch and lingular shape.",
      },
    ],
  },
  {
    id: "resp-seg-l-inf-sup",
    name: "Left Superior Basal Segmental Bronchus (B6)",
    latinName: "Bronchus segmentalis superior lobi inferioris sinistri (B6)",
    system: "pulmonary",
    subsystem: "Bronchial Tree",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#5eead4",
    radiusMm: 3.3,
    points: [
      [0.080, 1.278, -0.010],
      [0.094, 1.278, -0.026],
      [0.106, 1.272, -0.036],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Posterior shelf branch supplying upper rear of left lower lobe",
    whatItDoes:
      "Ventilates the uppermost posterior shelf of the left lower lobe tucked behind the left hilum and directly beneath the oblique fissure.",
    pathwaySummary:
      "Branches directly posteriorly off the proximal left inferior lobar bronchus toward the left mid-back ribs.",
    connectedTo: ["resp-bronchus-lobar-left-inf", "resp-lobe-left-inf"],
    clinicalRelevance:
      "Evaluated carefully behind the left scapula for early fluid settling or supine aspiration pneumonia.",
    clinicalImpact:
      "Obstruction reduces aeration of the dorsal left mid-lung while preserving lower basal segments.",
    funFact:
      "Its straight rearward direction mirrors right B6 almost symmetrically—offering both lower lobes a rapid rear-airway express lane.",
    researchSectionId: "cardiopulmonary-exchange",
    researchKey: "segmental-bronchus-l-b6",
    histology: "Tertiary bronchus lined with ciliated epithelium and elastic fiber bundles.",
    biologyTopics: ["Segmental lung symmetry", "Dorsal lobe ventilation"],
    bloodSupply: "Left bronchial arteries and superior segmental pulmonary artery.",
    innervation: "Left pulmonary autonomic plexus.",
    sources: [
      {
        title: "22.2 The Lungs",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/22-2-the-lungs",
        note: "Maps left inferior lobe superior segment S6.",
      },
      {
        title: "The Lungs — Bronchopulmonary Segments",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/thorax/organs/lungs/",
        note: "Covers left lower lobe segmental airways.",
      },
    ],
  },
  {
    id: "resp-seg-l-inf-post",
    name: "Left Posterior Basal Bronchus (B10)",
    latinName: "Bronchus segmentalis basalis posterior sinister (B10)",
    system: "pulmonary",
    subsystem: "Bronchial Tree",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#5eead4",
    radiusMm: 3.3,
    points: [
      [0.094, 1.240, -0.016],
      [0.106, 1.214, -0.028],
      [0.114, 1.190, -0.032],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Feeds deepest posterior base of left lower lobe above left diaphragm",
    whatItDoes:
      "Supplies the deep gravity-dependent posterior base of the left lung, matching abundant basal blood flow with steady tidal ventilation.",
    pathwaySummary:
      "Descends posteriorly and laterally behind the heart directly toward the left costodiaphragmatic recess above the stomach fundus and spleen.",
    connectedTo: ["resp-bronchus-lobar-left-inf", "resp-lobe-left-inf", "resp-alveolar-left"],
    clinicalRelevance:
      "Frequently develops temporary subsegmental collapse (atelectasis) after abdominal or cardiac surgery due to shallow pain-limited breathing.",
    clinicalImpact:
      "Loss of inflation creates right-to-left blood shunting that lowers fingertip pulse oximeter oxygen readings until re-expanded.",
    funFact:
      "Taking a slow deep yawn expands collapsed alveoli down inside B10 and pops surfactant-coated walls back open like tiny parachutes.",
    researchSectionId: "cardiopulmonary-exchange",
    researchKey: "segmental-bronchus-l-b10",
    histology: "Small conducting bronchus feeding distal bronchioles and alveolar capillary units.",
    biologyTopics: ["Post-op atelectasis", "Surfactant recruitment"],
    bloodSupply: "Left bronchial arteries and posterior basal pulmonary artery.",
    innervation: "Left pulmonary autonomic plexus.",
    sources: [
      {
        title: "22.4 Gas Exchange",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/22-4-gas-exchange",
        note: "Covers dependent basal ventilation and oxygen diffusion.",
      },
      {
        title: "The Lungs — Bronchopulmonary Segments",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/thorax/organs/lungs/",
        note: "Covers left posterior basal segment anatomy.",
      },
    ],
  },
  {
    id: "resp-bronchioles-terminal-right",
    name: "Right Terminal Bronchioles",
    latinName: "Bronchioli terminales dextri",
    system: "pulmonary",
    subsystem: "Terminal Airways & Alveoli",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#99f6e4",
    radiusMm: 2.8,
    points: [
      [-0.100, 1.296, 0.008],
      [-0.114, 1.276, 0.012],
      [-0.124, 1.254, 0.008],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "End of conducting zone; smooth-muscle resistance tuned continuously",
    whatItDoes:
      "Final cartilage-free branches of the right conducting tree that dynamically adjust airflow resistance to each lung lobule by tightening or relaxing their helical smooth-muscle sleeves before handing air off to gas-exchange respiratory bronchioles.",
    pathwaySummary:
      "Radiate outward within every right lung lobe beyond 16 airway generations, entering microscopic pulmonary lobules to feed alveolar acini.",
    connectedTo: ["resp-lobe-right-sup", "resp-lobe-right-mid", "resp-lobe-right-inf", "resp-alveolar-right"],
    clinicalRelevance:
      "Without cartilage plates to hold them rigid, terminal bronchioles are prime sites for airway narrowing in asthma, chronic bronchitis, and COPD—where trapped stale air hyperinflates the lung.",
    clinicalImpact:
      "Bronchospasm, mucus plugging, or small-airway scarring multiplies resistance sharply, forcing labored wheezing exhalation.",
    funFact:
      "By the time inhaled air reaches these tiny ~0.5 mm tubes, there are tens of thousands of them operating in parallel—so air slows down dramatically.",
    researchSectionId: "cardiopulmonary-exchange",
    researchKey: "terminal-bronchioles-right",
    histology:
      "Simple ciliated cuboidal epithelium interspersed with dome-shaped club (Clara) cells that secrete protective surfactant-like fluid and detoxify inhaled toxins; zero cartilage, prominent smooth muscle ring.",
    biologyTopics: ["Club cell detoxification", "Poiseuille airway resistance", "Asthma bronchospasm"],
    bloodSupply: "Terminal bronchial artery twigs and capillary plexus.",
    innervation: "Autonomic beta-2 adrenergic bronchodilation and muscarinic M3 bronchoconstriction.",
    sources: [
      {
        title: "22.1 Organs and Structures of the Respiratory System",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/22-1-organs-and-structures-of-the-respiratory-system",
        note: "Explains conducting-to-respiratory zone transition at terminal bronchioles.",
      },
      {
        title: "Asthma",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/asthma.html",
        note: "Overview of small-airway smooth-muscle tightening and inflammation.",
      },
    ],
  },
  {
    id: "resp-bronchioles-terminal-left",
    name: "Left Terminal Bronchioles",
    latinName: "Bronchioli terminales sinistri",
    system: "pulmonary",
    subsystem: "Terminal Airways & Alveoli",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#99f6e4",
    radiusMm: 2.8,
    points: [
      [0.098, 1.292, 0.008],
      [0.112, 1.272, 0.010],
      [0.120, 1.250, 0.006],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "End of conducting zone; smooth-muscle resistance tuned continuously",
    whatItDoes:
      "Steers conditioned air across the left lung's pulmonary lobules right up to the respiratory bronchioles while balancing airway caliber locally against blood oxygen and carbon dioxide levels.",
    pathwaySummary:
      "Fan throughout both superior and inferior lobes of the left lung directly upstream of alveolar ducts and sacs.",
    connectedTo: ["resp-lobe-left-sup", "resp-lobe-left-inf", "resp-alveolar-left"],
    clinicalRelevance:
      "Small-airway inflammation (bronchiolitis) from viral infections like RSV hits these slender cartilage-free tubes especially hard in infants and older adults.",
    clinicalImpact:
      "Inflammatory swelling traps air distally, increasing work of breathing and dropping oxygen transfer efficiency.",
    funFact:
      "Club cells lining your terminal bronchioles act as miniature chemical clean-up crews—neutralizing airborne pollutants and dividing to replace damaged airway cells.",
    researchSectionId: "cardiopulmonary-exchange",
    researchKey: "terminal-bronchioles-left",
    histology: "Simple ciliated cuboidal epithelium with club cells, absent cartilage/goblet cells, circumferential smooth muscle.",
    biologyTopics: ["Bronchiolitis mechanics", "Beta-2 receptor bronchodilation"],
    bloodSupply: "Bronchial arterial twigs anastomosing with pulmonary capillaries.",
    innervation: "Vagal muscarinic and sympathetic adrenergic fibers.",
    sources: [
      {
        title: "22.1 Organs and Structures of the Respiratory System",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/22-1-organs-and-structures-of-the-respiratory-system",
        note: "Covers microscopic bronchioles and respiratory zone onset.",
      },
      {
        title: "Bronchitis and Bronchiolitis",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/bronchitis.html",
        note: "Plain-language reference on airway inflammation and mucus obstruction.",
      },
    ],
  },
  {
    id: "resp-alveolar-right",
    name: "Right Alveolar-Capillary Gas Exchange Zone",
    latinName: "Alveoli et rete capillare pulmonis dextri",
    system: "pulmonary",
    subsystem: "Terminal Airways & Alveoli",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#c4b5fd",
    radiusMm: 10.5,
    points: [
      [-0.104, 1.320, 0.008],
      [-0.120, 1.268, 0.012],
      [-0.118, 1.216, 0.004],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "O2 & CO2 diffuse across ~0.5 μm blood-air barrier in <0.25 seconds",
    whatItDoes:
      "Packs roughly 160–170 million bubble-like alveoli wrapped in dense capillary nets inside the right lung. Thin type I cells maximize diffusion speed while type II cells secrete detergent-like surfactant so tiny air sacs never collapse on exhale, and roving macrophages engulf stray microscopic dust.",
    pathwaySummary:
      "Occupies the spongy peripheral parenchyma of all three right lung lobes, directly linking terminal/respiratory bronchioles to the right pulmonary capillary bed feeding right pulmonary veins.",
    connectedTo: [
      "resp-bronchioles-terminal-right",
      "resp-seg-r-inf-post",
      "organ-lung-right",
      "pulm-artery-right",
      "pulm-vein-right",
    ],
    clinicalRelevance:
      "Fluid filling the alveoli (pneumonia, heart-failure pulmonary edema) or destruction of elastic walls (emphysema) destroys surface area and lengthens the diffusion gap, dropping blood oxygen saturation.",
    clinicalImpact:
      "Surfactant loss, thickening fibrosis, or fluid flooding slows oxygen transfer into red blood cells, causing shortness of breath, rapid heartbeat, and hypoxemia.",
    funFact:
      "Every red blood cell passes through a lung capillary in about 0.75 seconds—yet picks up a full load of fresh oxygen in just the first 0.25 seconds, leaving huge reserve time for heavy exercise.",
    researchSectionId: "cardiopulmonary-exchange",
    researchKey: "alveolar-exchange-right",
    histology:
      "Simple squamous Type I pneumocytes (gas diffusion), cuboidal Type II pneumocytes (surfactant lamellar bodies), fused basement membrane (~0.5 μm), capillary endothelium, and alveolar macrophages.",
    biologyTopics: ["Fick's law diffusion", "Laplace law & surfactant", "Hemoglobin O2 loading", "Alveolar macrophage defense"],
    bloodSupply: "Right pulmonary artery capillary network draining to right superior and inferior pulmonary veins.",
    innervation: "Minimal autonomic fibers; local hypoxic pulmonary vasoconstriction (HPV) autoregulation.",
    sources: [
      {
        title: "22.4 Gas Exchange",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/22-4-gas-exchange",
        note: "Explains respiratory membrane layers and partial pressure gradients.",
      },
      {
        title: "Lung Diseases",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/lungdiseases.html",
        note: "Overview of pneumonia, emphysema, and interstitial fibrosis.",
      },
    ],
  },
  {
    id: "resp-alveolar-left",
    name: "Left Alveolar-Capillary Gas Exchange Zone",
    latinName: "Alveoli et rete capillare pulmonis sinistri",
    system: "pulmonary",
    subsystem: "Terminal Airways & Alveoli",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#c4b5fd",
    radiusMm: 10.2,
    points: [
      [0.100, 1.314, 0.008],
      [0.116, 1.262, 0.010],
      [0.114, 1.212, 0.002],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "O2 & CO2 diffuse across ~0.5 μm blood-air barrier in <0.25 seconds",
    whatItDoes:
      "Contains roughly 140–150 million microscopic air sacs across both left lung lobes performing effortless passive oxygen uptake and carbon dioxide offloading across paper-thin capillary meshes.",
    pathwaySummary:
      "Fills the entire peripheral lung tissue of the left superior lobe, lingula, and left inferior lobe bridging left respiratory bronchioles to the left pulmonary veins returning oxygenated blood to the left atrium.",
    connectedTo: [
      "resp-bronchioles-terminal-left",
      "resp-seg-l-inf-post",
      "organ-lung-left",
      "pulm-artery-left",
      "pulm-vein-left",
    ],
    clinicalRelevance:
      "A remarkable automatic reflex—hypoxic pulmonary vasoconstriction—pinches blood vessels around poorly ventilated alveoli so blood is automatically rerouted toward healthier, oxygen-rich regions.",
    clinicalImpact:
      "Loss of alveolar elasticity or capillary blockage (pulmonary embolism) impairs carbon dioxide clearance and causes abrupt oxygen desaturation.",
    funFact:
      "Without Type II surfactant coating every microscopic wet bubble inside your lungs, water surface tension would glue your alveoli shut and make every breath require the force of a deadlift.",
    researchSectionId: "cardiopulmonary-exchange",
    researchKey: "alveolar-exchange-left",
    histology:
      "Type I squamous pneumocytes, surfactant-producing Type II pneumocytes, elastin/collagen alveolar septa, capillary endothelial sheet, and resident macrophages.",
    biologyTopics: ["Surfactant surface tension", "Hypoxic pulmonary vasoconstriction", "CO2/HCO3- offloading"],
    bloodSupply: "Left pulmonary artery capillary bed returning through left pulmonary veins to left atrium.",
    innervation: "Local chemical/oxygen-sensing vascular tone with sparse autonomic endings.",
    sources: [
      {
        title: "22.4 Gas Exchange",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/22-4-gas-exchange",
        note: "Covers O2/CO2 partial pressure gradients across the alveolar membrane.",
      },
      {
        title: "Pulmonary Embolism",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/pulmonaryembolism.html",
        note: "Explains dead-space ventilation when capillary perfusion is blocked.",
      },
    ],
  },
  {
    id: "resp-lobe-right-sup",
    name: "Right Superior Lung Lobe",
    latinName: "Lobus superior pulmonis dextri",
    system: "pulmonary",
    subsystem: "Lung Lobes & Fissures",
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
      "resp-pleura-visceral-right",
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
    researchKey: "right-superior-lobe",
    histology: "Spongy elastic alveolar parenchyma organized into lobules separated by thin connective septa and encased in visceral mesothelium.",
    biologyTopics: ["Apical gravity compliance", "Horizontal fissure anatomy", "Pneumothorax apex risk"],
    bloodSupply: "Right superior pulmonary artery & vein branches; bronchial nutrient vessels.",
    innervation: "Autonomic pulmonary plexus (visceral stretch/volume afferent fibers).",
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
    subsystem: "Lung Lobes & Fissures",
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
      "resp-pleura-visceral-right",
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
    researchKey: "right-middle-lobe",
    histology: "Alveolar parenchyma organized into medial and lateral segments beneath glossy visceral pleura.",
    biologyTopics: ["Anterior chest auscultation", "Right middle lobe syndrome"],
    bloodSupply: "Right pulmonary middle lobar branches and bronchial nutrient supply.",
    innervation: "Right pulmonary autonomic plexus.",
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
    subsystem: "Lung Lobes & Fissures",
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
      "resp-pleura-visceral-right",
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
    researchKey: "right-inferior-lobe",
    histology: "Dense elastic alveolar network with rich basal capillary perfusion and five independent bronchopulmonary segments.",
    biologyTopics: ["Diaphragmatic base expansion", "Basal V/Q perfusion"],
    bloodSupply: "Right inferior pulmonary artery and vein branches; bronchial arteries.",
    innervation: "Right pulmonary autonomic plexus.",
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
    subsystem: "Lung Lobes & Fissures",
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
      "resp-pleura-visceral-left",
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
    researchKey: "left-superior-lobe",
    histology: "Spongy alveolar parenchyma divided into upper and lingular segments covered by smooth visceral pleura.",
    biologyTopics: ["Cardiac notch echocardiographic window", "Lingular anatomy"],
    bloodSupply: "Left superior pulmonary artery & vein; left bronchial arteries.",
    innervation: "Left pulmonary autonomic plexus.",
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
    subsystem: "Lung Lobes & Fissures",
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
      "resp-pleura-visceral-left",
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
    researchKey: "left-inferior-lobe",
    histology: "Elastic alveolar lobules with dense capillary beds over diaphragmatic visceral pleura.",
    biologyTopics: ["Costodiaphragmatic excursion", "Post-operative atelectasis"],
    bloodSupply: "Left inferior pulmonary artery & vein branches; left bronchial arteries.",
    innervation: "Left pulmonary autonomic plexus.",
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
    subsystem: "Pleura & Breathing Mechanics",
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
      "resp-pleura-visceral-right",
      "resp-pleura-parietal-right",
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
    researchKey: "right-pleural-cavity",
    histology:
      "Potential serous space (~10–20 μm wide) filled with ultrafiltrate fluid between opposing mesothelial sheets.",
    biologyTopics: ["Negative intrapleural pressure", "Pleural effusion Starling forces", "Pneumothorax recoil"],
    bloodSupply: "Fluid formed via parietal pleural intercostal capillaries and resorbed by pleural lymphatic stomata.",
    innervation: "Parietal layer: intercostal and phrenic somatic pain fibers; visceral layer: autonomic only.",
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
    subsystem: "Pleura & Breathing Mechanics",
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
      "resp-pleura-visceral-left",
      "resp-pleura-parietal-left",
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
    researchKey: "left-pleural-cavity",
    histology: "Thin serous fluid film separating simple squamous mesothelial layers.",
    biologyTopics: ["Tension pneumothorax mediastinal shift", "Costodiaphragmatic recess"],
    bloodSupply: "Parietal intercostal capillaries and visceral bronchial/pulmonary circulation.",
    innervation: "Somatic intercostal and phrenic pain nerves on outer parietal wall.",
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
    id: "resp-pleura-visceral-right",
    name: "Right Visceral Pleura",
    latinName: "Pleura visceralis pulmonis dextri",
    system: "pulmonary",
    subsystem: "Pleura & Breathing Mechanics",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "shell",
    color: "#bfdbfe",
    radiusMm: 4.5,
    points: [
      [-0.088, 1.376, 0.014],
      [-0.128, 1.300, 0.032],
      [-0.126, 1.214, 0.016],
      [-0.100, 1.224, -0.034],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Adherent lung skin dipping deep into horizontal & oblique fissures",
    whatItDoes:
      "Hugs the outer surface of every right lung lobe tightly—even dipping into the horizontal and oblique fissures—so lobes glide silently past one another while retaining elastic recoil.",
    pathwaySummary:
      "Fused directly to the right lung parenchyma everywhere except at the medial hilum, where it reflects continuously outward to become the parietal pleura.",
    connectedTo: ["resp-pleura-right", "organ-lung-right", "resp-lobe-right-sup", "resp-lobe-right-mid", "resp-lobe-right-inf"],
    clinicalRelevance:
      "Lacks sharp somatic pain fibers; visceral pleura only hurts when inflamed fluid rubs it against the sensitive outer parietal sheet.",
    clinicalImpact:
      "A tear or ruptured surface air bleb through the visceral pleura leaks inhaled air directly into the pleural vacuum, causing spontaneous pneumothorax.",
    funFact:
      "You cannot peel the visceral pleura off a lung like a jacket—it bonds tightly to the lung's elastic collagen lattice.",
    researchSectionId: "cardiopulmonary-exchange",
    researchKey: "visceral-pleura-right",
    histology: "Single layer of microvilli-coated mesothelial cells resting on a rich submesothelial elastic fiber network.",
    biologyTopics: ["Mesothelial microvilli lubrication", "Fissural gliding"],
    bloodSupply: "Right bronchial and peripheral pulmonary capillary networks.",
    innervation: "Autonomic pulmonary plexus (insensitive to sharp cutting pain).",
    sources: [
      {
        title: "The Pleurae",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/thorax/organs/pleurae/",
        note: "Contrasts visceral insensitivity vs parietal pain fibers.",
      },
      {
        title: "22.2 The Lungs",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/22-2-the-lungs",
        note: "Covers visceral pleura reflection at the pulmonary hilum.",
      },
    ],
  },
  {
    id: "resp-pleura-visceral-left",
    name: "Left Visceral Pleura",
    latinName: "Pleura visceralis pulmonis sinistri",
    system: "pulmonary",
    subsystem: "Pleura & Breathing Mechanics",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "shell",
    color: "#bfdbfe",
    radiusMm: 4.5,
    points: [
      [0.086, 1.370, 0.014],
      [0.124, 1.296, 0.030],
      [0.122, 1.212, 0.014],
      [0.098, 1.222, -0.034],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Adherent lung skin dipping into left oblique fissure",
    whatItDoes:
      "Forms the smooth wet outer membrane tightly bonded to both lobes of the left lung, secreting lubricating hyaluronic-rich fluid so the lobes slide frictionlessly along the heart and ribs.",
    pathwaySummary:
      "Wraps the left superior lobe, lingula, cardiac notch, and inferior lobe, reflecting continuously at the left lung root and pulmonary ligament.",
    connectedTo: ["resp-pleura-left", "organ-lung-left", "resp-lobe-left-sup", "resp-lobe-left-inf"],
    clinicalRelevance:
      "Pleural-based scarring or fibrous thickening after pneumonia can tether the visceral surface and limit full expansion of the left lung.",
    clinicalImpact:
      "Small subpleural blebs popping across this lining allow lung air to enter the pleural gap, collapsing the lung until drained and sealed.",
    funFact:
      "Microscopic tufts (microvilli) across the visceral pleura trap a watery cushion so the lungs rub against the chest wall roughly 20,000 times a day with zero wear.",
    researchSectionId: "cardiopulmonary-exchange",
    researchKey: "visceral-pleura-left",
    histology: "Simple squamous mesothelium over dense elastic collagenous submesothelial layer.",
    biologyTopics: ["Subpleural bleb rupture", "Pleural lymphatic drainage"],
    bloodSupply: "Left bronchial arteries and peripheral pulmonary vessels.",
    innervation: "Autonomic stretch/irritation fibers from left pulmonary plexus.",
    sources: [
      {
        title: "The Pleurae",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/thorax/organs/pleurae/",
        note: "Covers left visceral pleura and pulmonary ligament sleeve.",
      },
      {
        title: "22.2 The Lungs",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/22-2-the-lungs",
        note: "Explains visceral-to-parietal serous continuity.",
      },
    ],
  },
  {
    id: "resp-pleura-parietal-right",
    name: "Right Parietal Pleura",
    latinName: "Pleura parietalis dextra",
    system: "pulmonary",
    subsystem: "Pleura & Breathing Mechanics",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "shell",
    color: "#60a5fa",
    radiusMm: 4.8,
    points: [
      [-0.090, 1.404, 0.008],
      [-0.146, 1.334, 0.024],
      [-0.154, 1.244, 0.026],
      [-0.142, 1.168, -0.014],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Chest-wall serous lining sensitive to sharp touch, stretch & inflammation",
    whatItDoes:
      "Lines the inner surface of the right ribcage, right diaphragm, mediastinum, and neck root (cervical pleura), anchoring lymphatic stomata that constantly drain excess fluid out of the pleural space.",
    pathwaySummary:
      "Subdivided into costal, diaphragmatic, mediastinal, and cervical domes lining the interior right hemithorax.",
    connectedTo: ["resp-pleura-right", "resp-diaphragm", "organ-ribcage", "pns-intercostal-thoracic", "pns-phrenic-right"],
    clinicalRelevance:
      "Rich somatic innervation explains why costal pleurisy stabs locally along the ribs while irritation of the central diaphragmatic pleura sends referred pain right up to the right shoulder tip (C3–C5).",
    clinicalImpact:
      "Stabbing pain with each inhale forces shallow guarding breaths, risking lower-lobe collapse and poor cough clearance.",
    funFact:
      "Doctors draining pleural fluid (thoracentesis) carefully insert the needle along the TOP edge of a rib to avoid nicking the intercostal nerve and artery hiding in the groove underneath.",
    researchSectionId: "cardiopulmonary-exchange",
    researchKey: "parietal-pleura-right",
    histology: "Mesothelial sheet containing lymphatic stomata openings into subpleural lacunae above endothoracic fascia.",
    biologyTopics: ["Parietal lymphatic stomata", "C3–C5 phrenic referred pain", "Thoracentesis safe triangle"],
    bloodSupply: "Posterior intercostal, internal thoracic, and musculophrenic arteries.",
    innervation: "Intercostal nerves (costal/peripheral diaphragm) and right phrenic nerve (mediastinal/central diaphragm).",
    sources: [
      {
        title: "The Pleurae",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/thorax/organs/pleurae/",
        note: "Covers four parietal subdivisions and somatic nerve supply.",
      },
      {
        title: "Pleural Disorders",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/pleuraldisorders.html",
        note: "Plain-English guide to pleurisy pain and pleural fluid drainage.",
      },
    ],
  },
  {
    id: "resp-pleura-parietal-left",
    name: "Left Parietal Pleura",
    latinName: "Pleura parietalis sinistra",
    system: "pulmonary",
    subsystem: "Pleura & Breathing Mechanics",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "shell",
    color: "#60a5fa",
    radiusMm: 4.8,
    points: [
      [0.088, 1.398, 0.008],
      [0.142, 1.330, 0.022],
      [0.150, 1.242, 0.024],
      [0.138, 1.166, -0.014],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Chest-wall serous lining sensitive to sharp touch, stretch & inflammation",
    whatItDoes:
      "Lines the interior left ribcage, pericardial side wall, and left hemidiaphragm dome, forming the airtight low-pressure chamber required for effortless left lung inflation.",
    pathwaySummary:
      "Covers the inner left thoracic wall from the cervical dome above rib 1 down to the costodiaphragmatic recess along ribs 8–10.",
    connectedTo: ["resp-pleura-left", "resp-diaphragm", "organ-ribcage", "pns-intercostal-thoracic", "pns-phrenic-left"],
    clinicalRelevance:
      "Left lower-chest or spleen-area irritation beneath the left diaphragm frequently refers sharp aching directly to the left shoulder tip via shared C3–C5 phrenic sensory wires.",
    clinicalImpact:
      "Inflammation produces razor-sharp breathing pain; trauma breaching this membrane allows outside air to instantly collapse the left lung.",
    funFact:
      "Your left parietal pleura extends roughly two full ribs LOWER than the resting bottom edge of your left lung—giving deep breaths a cozy spare garage to expand into.",
    researchSectionId: "cardiopulmonary-exchange",
    researchKey: "parietal-pleura-left",
    histology: "Simple squamous mesothelium over endothoracic fascia with lymphatic drainage pores.",
    biologyTopics: ["Phrenic referred shoulder pain", "Costodiaphragmatic reserve space"],
    bloodSupply: "Left intercostal, internal thoracic, and superior phrenic arteries.",
    innervation: "Left intercostal nerves and left phrenic nerve (C3–C5).",
    sources: [
      {
        title: "The Pleurae",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/thorax/organs/pleurae/",
        note: "Details parietal pleura surface markings vs. resting lung edge.",
      },
      {
        title: "Pleural Disorders",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/pleuraldisorders.html",
        note: "Explains pleuritic pain, effusion, and thoracentesis.",
      },
    ],
  },
  {
    id: "resp-diaphragm",
    name: "Thoracic Diaphragm Dome",
    latinName: "Diaphragma thoracis",
    system: "pulmonary",
    subsystem: "Pleura & Breathing Mechanics",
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
    researchKey: "thoracic-diaphragm",
    histology:
      "Fatigue-resistant skeletal muscle (high Type I and IIa fiber density) converging into a tough trefoil collagenous central tendon sandwiched between pleura/pericardium above and peritoneum below.",
    biologyTopics: ["Boyle's law inspiratory suction", "T8/T10/T12 diaphragmatic hiatuses", "Abdominal-thoracic venous pump", "Phrenic C3–C5 motor rule"],
    bloodSupply: "Superior/inferior phrenic, musculophrenic, and pericardiacophrenic arteries.",
    innervation: "Motor solely by bilateral phrenic nerves (C3–C5); peripheral rim sensory by lower intercostal nerves (T6–T11).",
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
