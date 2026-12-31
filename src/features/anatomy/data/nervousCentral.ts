import type { AnatomyStructure } from "../types.ts";

/**
 * Central Nervous System & Cranial Nerve catalog for an adult 1.75 m human.
 * Coordinate convention:
 *   Y = vertical height in meters (0.00 soles .. 1.75 crown)
 *   X = anatomical right (-X) / anatomical left (+X), facing +Z
 *   Z = anterior (+Z, face/chest) / posterior (-Z, back/spine)
 * All control points stay strictly within y ∈ [0.88, 1.73], |x| <= 0.14, |z| <= 0.10.
 * Paired cerebral lobes and cranial nerves are rendered along a representative curve
 * (left +X for unilateral cranial nerves, crossing midline for CN II optic chiasm)
 * while their anatomical descriptions explicitly note bilateral symmetry.
 */
const BASE_CNS_STRUCTURES: AnatomyStructure[] = [
  {
    id: "cns-cerebrum-frontal",
    name: "Frontal Lobe & Primary Motor Cortex",
    latinName: "Lobus frontalis et gyrus precentralis",
    system: "cns",
    subsystem: "Cerebral Cortex",
    region: "head_neck",
    color: "#fbbf24",
    radiusMm: 16,
    points: [
      [0.0, 1.635, 0.062],
      [0.018, 1.658, 0.059],
      [0.028, 1.685, 0.048],
      [0.026, 1.706, 0.030],
      [0.018, 1.710, 0.015],
      [0.0, 1.696, 0.018],
    ],
    flowDirection: 1,
    signalOrFlowSpeed:
      "60–120 m/s along myelinated corticospinal (A-alpha) axons; ~1–2 ms delay per cortical synapse",
    whatItDoes:
      "Acts as the brain's executive command center. The prefrontal cortex plans decisions, regulates judgment and personality, and holds working memory; the dominant inferior frontal gyrus (Broca's area) shapes spoken language; and the primary motor cortex (precentral gyrus) dispatches precise voluntary commands to skeletal muscles on the opposite side of the body.",
    pathwaySummary:
      "Paired bilaterally anterior to the central sulcus and superior to the lateral (Sylvian) fissure. Voluntary motor commands originate in giant Betz cells of the precentral gyrus, descend through the corona radiata and internal capsule into the midbrain cerebral peduncles, continue through the pons, and cross (decussate) primarily in the medullary pyramids to enter the contralateral spinal cord.",
    connectedTo: [
      "organ-brain",
      "cns-cerebrum-parietal",
      "cns-cerebrum-temporal",
      "cns-brainstem-midbrain",
      "cns-cn1-olfactory",
    ],
    clinicalRelevance:
      "Middle cerebral artery (MCA) stroke involving the precentral gyrus causes contralateral weakness favoring the face and arm, while anterior cerebral artery (ACA) stroke preferentially weakens the contralateral leg. Damage to dominant-hemisphere Broca's area yields nonfluent (expressive) aphasia with relatively preserved comprehension. Bilateral prefrontal injury disrupts impulse control, planning, and social judgment.",
    funFact:
      "Because the primary motor cortex is laid out like a distorted body map (the motor homunculus), the human hand, lips, and tongue take up far more brain real estate than the entire trunk and legs combined.",
    researchSectionId: "central-nervous-architecture",
    sources: [
      {
        title: "Anatomy and Physiology 2e — 13.2 The Central Nervous System",
        publisher: "OpenStax",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/13-2-the-central-nervous-system",
        note: "Cerebral lobes, precentral gyrus, and functional localization.",
      },
      {
        title: "Anatomy and Physiology 2e — 14.3 Motor Responses",
        publisher: "OpenStax",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/14-3-motor-responses",
        note: "Cortical planning and descending voluntary motor pathways.",
      },
      {
        title: "Brain Basics: Know Your Brain",
        publisher: "NINDS (NIH)",
        url: "https://www.ninds.nih.gov/health-information/public-education/brain-basics/brain-basics-know-your-brain",
        note: "Plain-English guide to frontal lobe executive and motor roles.",
      },
    ],
  },
  {
    id: "cns-cerebrum-parietal",
    name: "Parietal Lobe & Somatosensory Cortex",
    latinName: "Lobus parietalis et gyrus postcentralis",
    system: "cns",
    subsystem: "Cerebral Cortex",
    region: "head_neck",
    color: "#fde047",
    radiusMm: 15,
    points: [
      [0.0, 1.714, 0.010],
      [0.020, 1.719, -0.002],
      [0.032, 1.714, -0.018],
      [0.030, 1.700, -0.034],
      [0.018, 1.682, -0.047],
      [0.0, 1.672, -0.050],
    ],
    flowDirection: -1,
    signalOrFlowSpeed:
      "35–75 m/s via myelinated A-beta touch/proprioception fibers relayed through the thalamus (~15–25 ms hand-to-cortex latency)",
    whatItDoes:
      "Assembles your physical sense of touch, pressure, vibration, joint position, pain, and temperature, and fuses them into a live 3D map of where your body is in space. It also powers spatial navigation, mental arithmetic, and hand-eye guidance so you can catch a ball or reach into a pocket without looking.",
    pathwaySummary:
      "Paired bilaterally directly behind the central sulcus and ahead of the parieto-occipital sulcus. Ascending somatosensory signals from the spinal cord and trigeminal nuclei synapse in the ventral posterolateral (VPL) and ventral posteromedial (VPM) nuclei of the thalamus before fanning upward into the postcentral gyrus (primary somatosensory cortex, S1).",
    connectedTo: [
      "organ-brain",
      "cns-cerebrum-frontal",
      "cns-cerebrum-occipital",
      "cns-cerebrum-temporal",
      "cns-brainstem-midbrain",
    ],
    clinicalRelevance:
      "Stroke or tumor in the postcentral gyrus causes contralateral loss of discriminative touch and proprioception. Non-dominant (usually right) parietal lobe injury can produce hemispatial neglect, where a person fails to attend to the entire left side of space and even their own left limbs. Dominant parietal angular gyrus damage can cause Gerstmann syndrome (difficulty writing, calculating, telling left from right, and naming fingers).",
    funFact:
      "Your somatosensory cortex can remap itself within weeks of changed sensory input—braille readers and string musicians develop measurably expanded cortical zones for their fingertips.",
    researchSectionId: "central-nervous-architecture",
    sources: [
      {
        title: "Anatomy and Physiology 2e — 13.2 The Central Nervous System",
        publisher: "OpenStax",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/13-2-the-central-nervous-system",
        note: "Parietal lobe borders and postcentral gyrus anatomy.",
      },
      {
        title: "Anatomy and Physiology 2e — 14.1 Sensory Perception",
        publisher: "OpenStax",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/14-1-sensory-perception",
        note: "General senses, mechanoreceptors, and cortical processing.",
      },
      {
        title: "Stroke Information",
        publisher: "NINDS (NIH)",
        url: "https://www.ninds.nih.gov/health-information/disorders/stroke",
        note: "Clinical presentation and warning signs of cortical stroke.",
      },
    ],
  },
  {
    id: "cns-cerebrum-temporal",
    name: "Temporal Lobe & Auditory/Memory Cortex",
    latinName: "Lobus temporalis",
    system: "cns",
    subsystem: "Cerebral Cortex",
    region: "head_neck",
    color: "#f59e0b",
    radiusMm: 13,
    points: [
      [0.044, 1.638, 0.030],
      [0.055, 1.634, 0.018],
      [0.060, 1.626, 0.004],
      [0.057, 1.615, -0.008],
      [0.048, 1.606, -0.018],
      [0.036, 1.602, -0.010],
    ],
    flowDirection: -1,
    signalOrFlowSpeed:
      "30–70 m/s through the lateral lemniscus and auditory radiations; ~10–14 ms cochlea-to-primary-auditory-cortex arrival",
    whatItDoes:
      "Processes sound, pitch, and spoken language, recognizes faces and objects, and anchors long-term declarative memory. Its superior surface houses the primary auditory cortex (Heschl's gyrus), its dominant posterior section houses Wernicke's language comprehension area, and its tucked medial border holds the hippocampus and amygdala for memory formation and emotional tagging.",
    pathwaySummary:
      "Paired bilaterally inferior to the lateral (Sylvian) fissure along the sides of the skull (representative curve shown along the left +X lobe). Auditory input from CN VIII relays through brainstem cochlear/olivary nuclei, the inferior colliculus, and the medial geniculate nucleus of the thalamus to reach the superior temporal gyrus; olfactory input from CN I projects directly to the medial temporal piriform cortex and uncus.",
    connectedTo: [
      "organ-brain",
      "cns-cerebrum-frontal",
      "cns-cerebrum-parietal",
      "cns-cerebrum-occipital",
      "cns-cn1-olfactory",
      "cns-cn8-vestibulocochlear",
    ],
    clinicalRelevance:
      "Damage to dominant-hemisphere Wernicke's area causes fluent (receptive) aphasia—speech flows smoothly with normal grammar but lacks meaning, and comprehension of spoken and written words is impaired. Medial temporal sclerosis is the most common cause of focal (temporal lobe) epilepsy, often starting with olfactory/gustatory auras or déjà vu. Bilateral hippocampal damage prevents forming new long-term memories.",
    funFact:
      "Deep inside the temporal lobe sits the fusiform face area, a specialized patch of cortex so tuned to human faces that a tiny injury there can cause prosopagnosia—normal vision everywhere else, yet inability to recognize even close family members by sight.",
    researchSectionId: "central-nervous-architecture",
    sources: [
      {
        title: "Anatomy and Physiology 2e — 13.2 The Central Nervous System",
        publisher: "OpenStax",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/13-2-the-central-nervous-system",
        note: "Temporal lobe organization and association areas.",
      },
      {
        title: "Brain Basics: Know Your Brain",
        publisher: "NINDS (NIH)",
        url: "https://www.ninds.nih.gov/health-information/public-education/brain-basics/brain-basics-know-your-brain",
        note: "Auditory processing, language comprehension, and memory hubs.",
      },
      {
        title: "Stroke — Health Topic",
        publisher: "MedlinePlus (NLM)",
        url: "https://medlineplus.gov/stroke.html",
        note: "Overview of aphasia and cortical stroke rehabilitation.",
      },
    ],
  },
  {
    id: "cns-cerebrum-occipital",
    name: "Occipital Lobe & Visual Cortex",
    latinName: "Lobus occipitalis et cortex visualis primarius",
    system: "cns",
    subsystem: "Cerebral Cortex",
    region: "head_neck",
    color: "#fde047",
    radiusMm: 14,
    points: [
      [-0.022, 1.632, -0.066],
      [-0.012, 1.652, -0.071],
      [0.0, 1.668, -0.068],
      [0.014, 1.656, -0.070],
      [0.024, 1.634, -0.064],
      [0.016, 1.610, -0.048],
    ],
    flowDirection: -1,
    signalOrFlowSpeed:
      "30–70 m/s along myelinated optic radiations; ~55–65 ms from retinal photon hit to first visual cortex spike",
    whatItDoes:
      "Serves as the brain's dedicated visual decoding studio. The primary visual cortex (V1, flanking the calcarine sulcus) extracts edges, orientation, depth, and contrast from the opposite visual field, while neighboring association zones assemble color, motion, and recognizable shapes before sending them to the temporal ('what') and parietal ('where') streams.",
    pathwaySummary:
      "Paired bilaterally at the posterior pole of the cerebrum, resting directly above the tentorium cerebelli. Retinal signals travel via CN II through the optic chiasm and optic tracts to the lateral geniculate nucleus (LGN) of the thalamus, then fan backward through superior and inferior optic radiations (Meyer's loop) to terminate in the calcarine cortex of V1.",
    connectedTo: [
      "organ-brain",
      "cns-cerebrum-parietal",
      "cns-cerebrum-temporal",
      "cns-cerebellum",
      "cns-cn2-optic",
    ],
    clinicalRelevance:
      "Posterior cerebral artery (PCA) occlusion affecting one occipital lobe causes contralateral homonymous hemianopia—blindness in the opposite half of vision in both eyes—often with macular sparing due to dual middle cerebral artery blood supply at the occipital pole. Striking the back of the head can cause brief 'seeing stars' (phosphenes) from mechanical stimulation of V1, or transient cortical blindness despite completely healthy eyes.",
    funFact:
      "About 30% of the entire human cerebral cortex participates directly or indirectly in vision—more than any other sense—and the image projected onto V1 is upside down and mirrored relative to the outside world.",
    researchSectionId: "central-nervous-architecture",
    sources: [
      {
        title: "Anatomy and Physiology 2e — 13.2 The Central Nervous System",
        publisher: "OpenStax",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/13-2-the-central-nervous-system",
        note: "Occipital lobe anatomy and calcarine visual cortex.",
      },
      {
        title: "Anatomy and Physiology 2e — 14.1 Sensory Perception",
        publisher: "OpenStax",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/14-1-sensory-perception",
        note: "Special senses and retinotopic cortical mapping.",
      },
      {
        title: "Brain Basics: Know Your Brain",
        publisher: "NINDS (NIH)",
        url: "https://www.ninds.nih.gov/health-information/public-education/brain-basics/brain-basics-know-your-brain",
        note: "Overview of occipital visual interpretation.",
      },
    ],
  },
  {
    id: "cns-cerebellum",
    name: "Cerebellum",
    latinName: "Cerebellum",
    system: "cns",
    subsystem: "Hindbrain / Motor Coordination",
    region: "head_neck",
    color: "#f59e0b",
    radiusMm: 14,
    points: [
      [-0.036, 1.588, -0.050],
      [-0.020, 1.598, -0.060],
      [0.0, 1.602, -0.063],
      [0.020, 1.598, -0.060],
      [0.036, 1.588, -0.050],
      [0.018, 1.572, -0.042],
      [0.0, 1.568, -0.038],
    ],
    flowDirection: 0,
    signalOrFlowSpeed:
      "50–100 m/s along mossy and spinocerebellar tracts; rapid inhibitory Purkinje cell firing up to 50–100 Hz for real-time error correction",
    whatItDoes:
      "Compares what your frontal lobe intends to do with live feedback from your muscles, joints, and inner ear—then trims every movement so it is smooth, accurate, and balanced. It calibrates posture, eye tracking, speech rhythm, and learned motor skills like riding a bike, playing piano, or typing without watching the keys.",
    pathwaySummary:
      "Sits in the posterior cranial fossa behind the pons and medulla and underneath the tentorium cerebelli, made of two folded hemispheres joined by a midline vermis. It exchanges dense bidirectional traffic with the brainstem through three paired stalks: superior (output to midbrain/thalamus), middle (massive input from pons/cerebral cortex), and inferior (input from medulla, spinal cord, and vestibular system) cerebellar peduncles.",
    connectedTo: [
      "organ-brain",
      "cns-cerebrum-occipital",
      "cns-brainstem-midbrain",
      "cns-brainstem-pons",
      "cns-brainstem-medulla",
      "cns-cn8-vestibulocochlear",
    ],
    clinicalRelevance:
      "Unlike the cerebrum, cerebellar damage produces movement errors on the SAME (ipsilateral) side of the body. Hallmarks include ataxia (wide-based staggering gait), dysmetria (overshooting or undershooting a target on finger-to-nose testing), intention tremor, dysdiadochokinesia (clumsy rapid alternating movements), and slurred scanning speech. Acute cerebellar stroke or hemorrhage is a life-threatening emergency because swelling inside the tight posterior fossa can rapidly compress the brainstem.",
    funFact:
      "Even though the cerebellum makes up only about 10% of the brain's weight, its tightly pleated folds pack roughly 80% of all neurons in the entire human brain.",
    researchSectionId: "central-nervous-architecture",
    sources: [
      {
        title: "Anatomy and Physiology 2e — 13.2 The Central Nervous System",
        publisher: "OpenStax",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/13-2-the-central-nervous-system",
        note: "Cerebellar hemispheres, vermis, peduncles, and comparator role.",
      },
      {
        title: "Brain Basics: Know Your Brain",
        publisher: "NINDS (NIH)",
        url: "https://www.ninds.nih.gov/health-information/public-education/brain-basics/brain-basics-know-your-brain",
        note: "Balance, posture, and learned movement coordination.",
      },
      {
        title: "Anatomy, Head and Neck, Subarachnoid Space",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK557521/",
        note: "Posterior cranial fossa cisterns surrounding cerebellum and brainstem.",
      },
    ],
  },
  {
    id: "cns-brainstem-midbrain",
    name: "Midbrain (Mesencephalon)",
    latinName: "Mesencephalon",
    system: "cns",
    subsystem: "Brainstem",
    region: "head_neck",
    color: "#fbbf24",
    radiusMm: 10,
    points: [
      [0.0, 1.630, -0.008],
      [0.0, 1.623, -0.010],
      [0.0, 1.615, -0.012],
      [0.0, 1.608, -0.013],
      [0.0, 1.601, -0.013],
    ],
    flowDirection: 0,
    signalOrFlowSpeed:
      "50–100 m/s through cerebral peduncle projection tracts; ~20–40 ms visual/auditory orienting reflex turnaround",
    whatItDoes:
      "Forms the uppermost segment of the brainstem linking the forebrain to the pons and cerebellum. It orchestrates eye movements and pupil constriction (via CN III and IV), triggers rapid head-and-eye reflex turns toward sudden sights (superior colliculus) or loud sounds (inferior colliculus), produces dopamine in the substantia nigra to smooth movement initiation, and helps gate pain and alertness.",
    pathwaySummary:
      "Descends anteriorly to the cerebellum between the diencephalon (thalamus/hypothalamus) above and the pons below. Its anterior cerebral peduncles carry descending corticospinal and corticobulbar motor highways; the narrow cerebral aqueduct channels cerebrospinal fluid (CSF) between the third and fourth ventricles; and its dorsal tectum houses the four colliculi (corpora quadrigemina).",
    connectedTo: [
      "organ-brain",
      "cns-cerebrum-frontal",
      "cns-cerebrum-parietal",
      "cns-cerebellum",
      "cns-brainstem-pons",
      "cns-cn2-optic",
    ],
    clinicalRelevance:
      "Progressive loss of dopamine-producing neurons in the midbrain's substantia nigra drives Parkinson's disease (tremor, rigidity, slowed movement, postural instability). Weber syndrome (midbrain peduncle stroke) produces a classic crossed deficit: ipsilateral oculomotor (CN III) palsy with a 'down-and-out' eye and drooping lid, plus contralateral arm/leg weakness. Narrowing of the cerebral aqueduct causes obstructive hydrocephalus.",
    funFact:
      "The substantia nigra gets its name—literally 'black substance'—from neuromelanin pigment packed inside its dopamine neurons, making two dark crescent ribbons visible to the naked eye in a cross-section of the midbrain.",
    researchSectionId: "central-nervous-architecture",
    sources: [
      {
        title: "Anatomy and Physiology 2e — 13.2 The Central Nervous System",
        publisher: "OpenStax",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/13-2-the-central-nervous-system",
        note: "Midbrain tectum, tegmentum, cerebral peduncles, and aqueduct.",
      },
      {
        title: "Brain Basics: Know Your Brain",
        publisher: "NINDS (NIH)",
        url: "https://www.ninds.nih.gov/health-information/public-education/brain-basics/brain-basics-know-your-brain",
        note: "Midbrain relay networks, eye movement, and reflex control.",
      },
      {
        title: "Stroke Information",
        publisher: "NINDS (NIH)",
        url: "https://www.ninds.nih.gov/health-information/disorders/stroke",
        note: "Brainstem vascular syndromes and emergency neurological assessment.",
      },
    ],
  },
  {
    id: "cns-brainstem-pons",
    name: "Pons",
    latinName: "Pons",
    system: "cns",
    subsystem: "Brainstem",
    region: "head_neck",
    color: "#fbbf24",
    radiusMm: 12,
    points: [
      [0.0, 1.601, -0.013],
      [0.0, 1.596, -0.011],
      [0.0, 1.592, -0.014],
      [0.0, 1.586, -0.018],
      [0.0, 1.579, -0.021],
    ],
    flowDirection: 0,
    signalOrFlowSpeed:
      "45–100 m/s across transverse pontocerebellar and longitudinal corticospinal bundles",
    whatItDoes:
      "Literally Latin for 'bridge,' the pons routes motor instructions from the cerebral cortex straight across to the cerebellum, shapes smooth inhale-to-exhale transitions via its pneumotaxic and apneustic respiratory centers, generates REM sleep paralysis, and houses the relay nuclei for Cranial Nerves V, VI, VII, and VIII—handling facial sensation, blinking, chewing, lateral eye movement, hearing, and balance.",
    pathwaySummary:
      "Bulges anteriorly between the midbrain above and medulla below, just in front of the fourth ventricle and cerebellum. Longitudinal fibers carry ascending sensory and descending motor tracts straight through its core, while massive transverse pontine fibers peel laterally into the middle cerebellar peduncles to brief the cerebellum on every planned movement.",
    connectedTo: [
      "organ-brain",
      "cns-brainstem-midbrain",
      "cns-brainstem-medulla",
      "cns-cerebellum",
      "cns-cn5-trigeminal",
      "cns-cn7-facial",
      "cns-cn8-vestibulocochlear",
    ],
    clinicalRelevance:
      "Large basilar artery strokes destroying the ventral pons while sparing upper consciousness networks cause 'locked-in syndrome': complete paralysis of limbs, face, and swallowing with preserved awareness and vertical eye movement. Rapidly overcorrecting severe hyponatremia can injure pontine myelin (osmotic demyelination syndrome). Compression at the pontomedullary junction affects CN VII and VIII together.",
    funFact:
      "During REM dreaming, specialized pontine circuits actively switch off spinal motor neurons so you stay safely still in bed instead of physically acting out every sprint or leap in your dreams.",
    researchSectionId: "central-nervous-architecture",
    sources: [
      {
        title: "Anatomy and Physiology 2e — 13.2 The Central Nervous System",
        publisher: "OpenStax",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/13-2-the-central-nervous-system",
        note: "Pontine bridge fibers, fourth ventricle floor, and respiratory groups.",
      },
      {
        title: "Neuroanatomy, Cranial Nerve 5 (Trigeminal)",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK482283/",
        note: "Lateral pontine emergence and trigeminal brainstem nuclei.",
      },
      {
        title: "Neuroanatomy, Cranial Nerve 7 (Facial)",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK554569/",
        note: "Pontomedullary junction origin and facial motor nucleus.",
      },
    ],
  },
  {
    id: "cns-brainstem-medulla",
    name: "Medulla Oblongata",
    latinName: "Medulla oblongata",
    system: "cns",
    subsystem: "Brainstem",
    region: "head_neck",
    color: "#f59e0b",
    radiusMm: 9,
    points: [
      [0.0, 1.579, -0.021],
      [0.0, 1.572, -0.024],
      [0.0, 1.565, -0.028],
      [0.0, 1.555, -0.035],
      [0.0, 1.545, -0.042],
    ],
    flowDirection: 0,
    signalOrFlowSpeed:
      "50–100 m/s in descending pyramidal motor tracts; pre-Bötzinger pacemaker bursts cycle every ~3–5 seconds at rest",
    whatItDoes:
      "Serves as the body's non-negotiable autopilot for survival. Its cardiovascular centers regulate heart rate and blood vessel tone second by second; the pre-Bötzinger complex sets your automatic breathing rhythm; and dedicated reflex hubs trigger coughing, sneezing, swallowing, gagging, hiccuping, and vomiting. It also hosts the nuclei for Cranial Nerves IX, X, XI, and XII.",
    pathwaySummary:
      "Tapers inferiorly from the pontomedullary junction to the foramen magnum at the base of the skull, where it becomes the cervical spinal cord. Roughly 85–90% of descending corticospinal motor axons cross to the opposite side inside the ventral medullary pyramids (pyramidal decussation), while fine-touch sensory signals cross slightly higher via the internal arcuate fibers.",
    connectedTo: [
      "organ-brain",
      "cns-brainstem-pons",
      "cns-cerebellum",
      "cns-spinal-cervical",
      "cns-cn10-vagus",
      "ans-cardiac-plexus",
    ],
    clinicalRelevance:
      "Lateral medullary (Wallenberg) syndrome—usually from vertebral or PICA occlusion—produces vertigo, hoarseness, difficulty swallowing, ipsilateral Horner syndrome, and crossed pain/temperature loss (ipsilateral face, contralateral body). Because vital heart and breathing pacemakers live here, downward brainstem herniation through the foramen magnum or high medullary compression causes immediate cardiopulmonary arrest.",
    funFact:
      "Even in deep unconsciousness, your medulla monitors dissolved carbon dioxide in arterial blood continuously—so CO2 buildup, not low oxygen alone, is what forces the urgent urge to take your next breath.",
    researchSectionId: "central-nervous-architecture",
    sources: [
      {
        title: "Anatomy and Physiology 2e — 13.2 The Central Nervous System",
        publisher: "OpenStax",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/13-2-the-central-nervous-system",
        note: "Medullary pyramids, autonomic centers, and cranial nerve nuclei.",
      },
      {
        title: "Neuroanatomy, Spinal Cord Morphology",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK545206/",
        note: "Transition of medulla oblongata into cervical spinal cord at foramen magnum.",
      },
      {
        title: "Neuroanatomy, Cranial Nerve 10 (Vagus)",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK537171/",
        note: "Medullary dorsal motor nucleus, nucleus ambiguus, and solitary tract.",
      },
    ],
  },
  {
    id: "cns-spinal-cervical",
    name: "Cervical Spinal Cord (C1–C8)",
    latinName: "Medulla spinalis, pars cervicalis",
    system: "cns",
    subsystem: "Spinal Cord",
    region: "head_neck",
    color: "#fbbf24",
    radiusMm: 7.5,
    points: [
      [0.0, 1.545, -0.042],
      [0.0, 1.522, -0.046],
      [0.0, 1.498, -0.047],
      [0.0, 1.472, -0.049],
      [0.0, 1.446, -0.053],
      [0.0, 1.420, -0.058],
    ],
    flowDirection: 0,
    signalOrFlowSpeed:
      "70–120 m/s in A-alpha motor & proprioceptive tracts; ~15–25 ms rapid spinal stretch reflex loop",
    whatItDoes:
      "Forms the thickest, highest-traffic segment of the spinal cord, carrying every signal to and from the entire body below the head. Its C3–C5 levels power the diaphragm for breathing via the phrenic nerves, while its widened lower cervical enlargement (C5–T1) houses the dense motor pools that animate the shoulders, arms, wrists, and dexterous fingers via the brachial plexus.",
    pathwaySummary:
      "Extends inside the cervical vertebral canal from the foramen magnum down to the C7/T1 junction, following a gentle forward-curving (lordotic) arch. Eight pairs of cervical spinal nerves (C1–C8) exit through intervertebral foramina—C1 through C7 above their matching vertebrae, and C8 between C7 and T1—forming cervical and brachial nerve plexuses on both sides.",
    connectedTo: [
      "organ-spine",
      "cns-brainstem-medulla",
      "cns-spinal-thoracic",
      "pns-phrenic-left",
      "pns-phrenic-right",
      "pns-brachial-plexus-left",
      "pns-brachial-plexus-right",
    ],
    clinicalRelevance:
      "Because all body tracts pass through the neck, severe cervical spinal cord injury can produce tetraplegia (quadriplegia). The clinical mnemonic 'C3, 4, 5 keeps the diaphragm alive' highlights that complete injuries at or above C3–C4 typically require mechanical ventilation. Disc herniation compressing a single cervical root causes dermatomal neck-to-hand pain, numbness, and weakened arm reflexes (radiculopathy).",
    funFact:
      "Humans have seven cervical vertebrae yet eight cervical spinal nerve pairs—because C1 squeezes out above the very first vertebra (atlas) and C8 exits below C7, every lower nerve then exits beneath its matching bone.",
    researchSectionId: "spinal-cord-and-reflexes",
    sources: [
      {
        title: "Neuroanatomy, Spinal Cord Morphology",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK545206/",
        note: "Cervical enlargement, segmental roots C1–C8, and white/gray matter layout.",
      },
      {
        title: "Spinal Cord Injury",
        publisher: "NINDS (NIH)",
        url: "https://www.ninds.nih.gov/health-information/disorders/spinal-cord-injury",
        note: "Injury levels, respiratory impact, and emergency stabilization.",
      },
      {
        title: "Spinal Cord Injuries — Health Topic",
        publisher: "MedlinePlus (NLM)",
        url: "https://medlineplus.gov/spinalcordinjuries.html",
        note: "Patient overview of cervical cord trauma and rehabilitation.",
      },
    ],
  },
  {
    id: "cns-spinal-thoracic",
    name: "Thoracic Spinal Cord (T1–T12)",
    latinName: "Medulla spinalis, pars thoracica",
    system: "cns",
    subsystem: "Spinal Cord",
    region: "spine_trunk",
    color: "#fbbf24",
    radiusMm: 6,
    points: [
      [0.0, 1.420, -0.058],
      [0.0, 1.375, -0.066],
      [0.0, 1.320, -0.072],
      [0.0, 1.265, -0.074],
      [0.0, 1.210, -0.073],
      [0.0, 1.160, -0.072],
      [0.0, 1.120, -0.064],
    ],
    flowDirection: 0,
    signalOrFlowSpeed:
      "50–110 m/s in somatic spinal cord tracts; 3–15 m/s along thinly myelinated preganglionic sympathetic (B) fibers",
    whatItDoes:
      "Links the upper spinal cord to the lumbar cord while driving the chest wall, upper back, and abdominal muscles via paired intercostal nerves. Crucially, its slender lateral gray horn holds nearly all preganglionic sympathetic ('fight-or-flight') motor neurons in the body (T1–L2), broadcasting heart-rate, blood-vessel, sweating, and airway commands out to the sympathetic chain.",
    pathwaySummary:
      "Runs down the posterior curve (thoracic kyphosis) of the rib-braced vertebral canal from C7/T1 down to approximately the T9–T10 vertebral body, slightly shorter than the bones around it because the spine grows faster than the cord after early childhood. Twelve pairs of thoracic nerves exit beneath each matching vertebra without forming a large limb plexus (except T1 contributing to the brachial plexus).",
    connectedTo: [
      "organ-spine",
      "cns-spinal-cervical",
      "cns-spinal-lumbar",
      "pns-intercostal-thoracic",
      "ans-sympathetic-chain-left",
      "ans-sympathetic-chain-right",
    ],
    clinicalRelevance:
      "Thoracic cord injuries spare the arms and diaphragm but cause paraplegia and trunk/leg sensory loss below the affected dermatome (e.g., T4 = nipple line, T10 = belly button). High thoracic injuries above T6 can trigger autonomic dysreflexia—a dangerous spike in blood pressure provoked by bladder fullness or skin irritation below the lesion. Narrow midline blood supply leaves the mid-thoracic cord (T4–T8) as a vulnerable 'watershed zone' during severe hypotension.",
    funFact:
      "By the time a human reaches adulthood, vertebral levels and spinal cord segments no longer line up one-to-one—so the bottom of the thoracic cord (T12) actually sits tucked higher up behind the T9–T10 vertebrae.",
    researchSectionId: "spinal-cord-and-reflexes",
    sources: [
      {
        title: "Neuroanatomy, Spinal Cord Morphology",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK545206/",
        note: "Thoracic lateral horn, arterial watershed zones, and vertebral mismatch.",
      },
      {
        title: "Anatomy and Physiology 2e — 15.1 Divisions of the Autonomic Nervous System",
        publisher: "OpenStax",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/15-1-divisions-of-the-autonomic-nervous-system",
        note: "Thoracolumbar (T1–L2) sympathetic outflow organization.",
      },
      {
        title: "Spinal Cord Injury",
        publisher: "NINDS (NIH)",
        url: "https://www.ninds.nih.gov/health-information/disorders/spinal-cord-injury",
        note: "Paraplegia, sensory levels, and autonomic complications.",
      },
    ],
  },
  {
    id: "cns-spinal-lumbar",
    name: "Lumbar & Sacral Cord / Conus Medullaris (L1–S5)",
    latinName: "Intumescentia lumbosacralis et conus medullaris",
    system: "cns",
    subsystem: "Spinal Cord",
    region: "spine_trunk",
    color: "#f59e0b",
    radiusMm: 6.5,
    points: [
      [0.0, 1.120, -0.064],
      [0.0, 1.104, -0.062],
      [0.0, 1.088, -0.060],
      [0.0, 1.072, -0.058],
      [0.0, 1.056, -0.057],
      [0.0, 1.040, -0.056],
    ],
    flowDirection: 0,
    signalOrFlowSpeed:
      "60–115 m/s in lumbosacral motor/sensory roots; ~30–40 ms patellar tendon reflex arc",
    whatItDoes:
      "Houses the dense lumbosacral enlargement powering hip flexion, knee extension, standing, walking, and foot push-off, plus the sacral parasympathetic (S2–S4) centers that coordinate bladder emptying, bowel control, and sexual function. In adults, the solid spinal cord tapers to a cone-shaped tip—the conus medullaris—and terminates right at the L1–L2 vertebral level (y = 1.04 m).",
    pathwaySummary:
      "Packed compactly between roughly vertebral bodies T10 and L1/L2 inside the lower thoracolumbar canal, where all lumbar (L1–L5), sacral (S1–S5), and coccygeal (Co1) cord segments crowd together before sending long trailing roots downward as the cauda equina. A slender fibrous tether, the filum terminale, anchors the tip of the conus medullaris all the way down to the coccyx.",
    connectedTo: [
      "organ-spine",
      "cns-spinal-thoracic",
      "cns-cauda-equina",
      "pns-femoral-left",
      "pns-femoral-right",
      "pns-sciatic-left",
      "pns-sciatic-right",
    ],
    clinicalRelevance:
      "Because the solid adult spinal cord ends at L1–L2 (whereas newborns end near L3), clinicians safely perform lumbar punctures (spinal taps) lower down at the L3–L4 or L4–L5 interspace to sample CSF without piercing the cord. Compression right at the conus medullaris (conus medullaris syndrome) causes sudden, mostly symmetric leg weakness, numbness over the groin/perineum ('saddle anesthesia'), and early, severe loss of bladder and bowel control.",
    funFact:
      "A common myth says the spinal cord runs all the way to your tailbone—in reality, the solid cord stops roughly a third of the way up your back at L1–L2, leaving a spacious fluid-filled chamber below it.",
    researchSectionId: "spinal-cord-and-reflexes",
    sources: [
      {
        title: "Cauda Equina and Conus Medullaris Syndromes",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK537200/",
        note: "L1–L2 adult termination level and conus medullaris clinical features.",
      },
      {
        title: "Neuroanatomy, Spinal Cord Morphology",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK545206/",
        note: "Lumbosacral enlargement, filum terminale, and safe lumbar puncture levels.",
      },
      {
        title: "Spinal Cord Injuries — Health Topic",
        publisher: "MedlinePlus (NLM)",
        url: "https://medlineplus.gov/spinalcordinjuries.html",
        note: "Lower spinal cord trauma symptoms and urgent warning signs.",
      },
    ],
  },
  {
    id: "cns-cauda-equina",
    name: "Cauda Equina",
    latinName: "Cauda equina",
    system: "cns",
    subsystem: "Lumbosacral Nerve Roots",
    region: "abdomen_pelvis",
    color: "#fde047",
    radiusMm: 5.5,
    points: [
      [0.0, 1.040, -0.056],
      [-0.008, 1.015, -0.054],
      [0.006, 0.990, -0.054],
      [0.0, 0.960, -0.054],
      [-0.006, 0.930, -0.057],
      [0.0, 0.900, -0.060],
    ],
    flowDirection: 0,
    signalOrFlowSpeed:
      "50–100 m/s along myelinated lower-motor-neuron ventral roots and sensory dorsal roots floating in CSF",
    whatItDoes:
      "Carries the long, swaying bundle of lumbar, sacral, and coccygeal nerve roots that fan downward from the tip of the spinal cord (L1–L2) to innervate the hips, legs, ankles, feet, pelvic floor, bladder, rectum, and perineal skin. Although technically peripheral nerve roots once they peel off the cord, they reside inside the central dural sac bathed in cerebrospinal fluid.",
    pathwaySummary:
      "Fans directly off the conus medullaris at L1–L2 (y = 1.04 m), descends through the roomy lumbar CSF cistern (y = 0.96 m), and funnels into the sacral canal down to y = 0.90 m. Each pair of roots peels off laterally through its designated lumbar or sacral intervertebral foramen to join the femoral, obturator, sciatic, and pudendal nerve pathways.",
    connectedTo: [
      "organ-spine",
      "cns-spinal-lumbar",
      "pns-femoral-left",
      "pns-femoral-right",
      "pns-sciatic-left",
      "pns-sciatic-right",
    ],
    clinicalRelevance:
      "Cauda equina syndrome is a true neurosurgical emergency—most often triggered by a massive central L4–L5 or L5–S1 disc herniation, tumor, infection, or fracture. Warning 'red flags' include severe low back pain, shooting bilateral or asymmetric sciatica, leg weakness or foot drop, saddle anesthesia (numbness where you would sit on a saddle), and sudden urinary retention or bowel incontinence. Emergency surgical decompression within 24–48 hours offers the best chance to restore function.",
    funFact:
      "The Latin name literally means 'horse's tail'—anatomists coined it because the trailing white nerve roots drifting inside clear CSF look remarkably like a horse's tail swishing underwater.",
    researchSectionId: "spinal-cord-and-reflexes",
    sources: [
      {
        title: "Cauda Equina and Conus Medullaris Syndromes",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK537200/",
        note: "Anatomy of lumbosacral roots, red flags, and urgent decompression.",
      },
      {
        title: "Anatomy and Physiology 2e — 13.2 The Central Nervous System",
        publisher: "OpenStax",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/13-2-the-central-nervous-system",
        note: "Conus medullaris, filum terminale, and cauda equina development.",
      },
      {
        title: "Spinal Cord Injuries — Health Topic",
        publisher: "MedlinePlus (NLM)",
        url: "https://medlineplus.gov/spinalcordinjuries.html",
        note: "Overview of lower spinal canal nerve root compression.",
      },
    ],
  },
  {
    id: "cns-cn1-olfactory",
    name: "CN I — Olfactory Nerve & Bulb",
    latinName: "Nervus olfactorius et bulbus olfactorius",
    system: "cns",
    subsystem: "Cranial Nerves (Special Sensory)",
    region: "head_neck",
    color: "#38bdf8",
    radiusMm: 2.8,
    points: [
      [0.008, 1.608, 0.064],
      [0.009, 1.618, 0.056],
      [0.010, 1.620, 0.044],
      [0.012, 1.619, 0.028],
      [0.018, 1.617, 0.016],
      [0.032, 1.612, 0.004],
    ],
    flowDirection: -1,
    signalOrFlowSpeed:
      "0.5–2 m/s along unmyelinated C-fiber olfactory axons (slowest cranial nerve); ~150–300 ms odor-to-cortex perception",
    whatItDoes:
      "Transmits our sense of smell (olfaction)—and accounts for the vast majority of what we experience as nuanced 'flavor' when eating. It is the only sensory pathway wired directly into the brain's emotional and memory hubs (amygdala and hippocampus) without first stopping at the thalamus for filtering.",
    pathwaySummary:
      "Paired bilaterally along the roof of the nasal cavity (representative curve shown on the left +X side). Microscopic receptor neurons in the superior nasal mucosa send delicate unmyelinated filaments straight upward through tiny holes in the ethmoid bone's cribriform plate into the olfactory bulb tucked beneath the frontal lobe. From there, the olfactory tract sweeps backward to the primary olfactory cortex in the medial temporal lobe.",
    connectedTo: [
      "organ-brain",
      "cns-cerebrum-frontal",
      "cns-cerebrum-temporal",
    ],
    clinicalRelevance:
      "Head trauma that fractures the delicate cribriform plate can shear the olfactory filaments, causing partial or total loss of smell (anosmia) and occasionally clear CSF leaking from the nose (CSF rhinorrhea). Viral upper respiratory infections commonly cause temporary or prolonged smell loss. Unexplained loss of smell is also one of the earliest subtle warning signs of neurodegenerative disorders like Parkinson's and Alzheimer's disease.",
    funFact:
      "Olfactory receptor neurons are one of the very few nerve cell types in the human nervous system that continuously die off and regenerate from stem cells throughout your entire adult life—roughly every 30 to 60 days.",
    researchSectionId: "cranial-nerve-pathways",
    sources: [
      {
        title: "Anatomy and Physiology 2e — 13.4 The Peripheral Nervous System",
        publisher: "OpenStax",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/13-4-the-peripheral-nervous-system",
        note: "Cranial nerve I classification, cribriform plate, and olfactory tract.",
      },
      {
        title: "Anatomy and Physiology 2e — 14.1 Sensory Perception",
        publisher: "OpenStax",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/14-1-sensory-perception",
        note: "Olfactory chemoreceptors and direct cortical projection.",
      },
    ],
  },
  {
    id: "cns-cn2-optic",
    name: "CN II — Optic Nerve & Chiasm",
    latinName: "Nervus opticus et chiasma opticum",
    system: "cns",
    subsystem: "Cranial Nerves (Special Sensory)",
    region: "head_neck",
    color: "#38bdf8",
    radiusMm: 3.4,
    points: [
      [0.032, 1.622, 0.066],
      [0.016, 1.618, 0.038],
      [0.0, 1.616, 0.018],
      [-0.022, 1.616, -0.002],
      [-0.030, 1.618, -0.016],
      [-0.038, 1.626, -0.044],
      [-0.022, 1.632, -0.066],
    ],
    flowDirection: -1,
    signalOrFlowSpeed:
      "20–50 m/s along oligodendrocyte-myelinated optic axons (roughly 1.2 million fibers per nerve)",
    whatItDoes:
      "Carries high-definition visual signals—brightness, color, edges, depth, and motion—from the retina of each eye to the brain, and drives the automatic pupillary light reflex so your pupils shrink in bright light and widen in the dark. Embryologically, it is actually an outward extension of brain white matter rather than a typical peripheral nerve.",
    pathwaySummary:
      "Paired nerves exit the back of both globes through the optic canals and meet at the X-shaped optic chiasm directly above the pituitary gland (visualized here from the left +X eye crossing midline through the chiasm into the right -X optic tract). Fibers carrying the left visual field route together into the right thalamus (LGN) and right occipital lobe, while right visual field fibers route to the left occipital lobe.",
    connectedTo: [
      "organ-brain",
      "cns-cerebrum-occipital",
      "cns-brainstem-midbrain",
    ],
    clinicalRelevance:
      "Pituitary tumors growing upward press on the middle of the optic chiasm, selectively damaging crossing nasal retinal fibers and causing classic 'tunnel-like' bitemporal hemianopia (loss of outer peripheral vision on both sides). Demyelination in multiple sclerosis often presents first as painful unilateral optic neuritis. Because the optic nerve is wrapped in brain meninges and CSF, elevated intracranial pressure visibly swells the optic disc (papilledema) on an eye exam.",
    funFact:
      "Because the optic nerve is myelinated by central oligodendrocytes instead of peripheral Schwann cells, its fibers cannot regenerate after being severed—the same reason spinal cord injuries are so much harder to heal than cut finger nerves.",
    researchSectionId: "cranial-nerve-pathways",
    sources: [
      {
        title: "Anatomy and Physiology 2e — 13.4 The Peripheral Nervous System",
        publisher: "OpenStax",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/13-4-the-peripheral-nervous-system",
        note: "Optic canal course, optic chiasm decussation, and optic tract.",
      },
      {
        title: "Anatomy and Physiology 2e — 14.1 Sensory Perception",
        publisher: "OpenStax",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/14-1-sensory-perception",
        note: "Retinal ganglion cells, LGN relay, and visual field mapping.",
      },
    ],
  },
  {
    id: "cns-cn5-trigeminal",
    name: "CN V — Trigeminal Nerve (V1 / V2 / V3)",
    latinName: "Nervus trigeminus",
    system: "cns",
    subsystem: "Cranial Nerves (CNS Roots)",
    region: "head_neck",
    color: "#38bdf8",
    radiusMm: 3.6,
    organShape: {
      kind: "cranial_nerve_root",
      center: [0.026, 1.596, 0.012],
      scale: [0.012, 0.011, 0.014],
    },
    points: [
      [0.015, 1.594, -0.008],
      [0.028, 1.596, 0.014],
      [0.038, 1.598, 0.032],
      [0.036, 1.601, 0.046],
      [0.030, 1.602, 0.058],
      [0.020, 1.600, 0.067],
    ],
    flowDirection: 0,
    signalOrFlowSpeed:
      "40–70 m/s for light touch & corneal blink reflex (A-beta); 1–30 m/s for facial pain and temperature (A-delta / C fibers)",
    whatItDoes:
      "Acts as the largest cranial nerve and the face's main sensory cable—reporting touch, pain, temperature, and toothache across the forehead, eyes, sinuses, cheeks, teeth, jaw, and front two-thirds of the tongue. Its third branch also supplies motor power to the strong chewing muscles (masseter, temporalis, and pterygoids) and triggers the sensory half of the protective corneal blink reflex.",
    pathwaySummary:
      "Paired bilaterally emerging from the mid-lateral pons (representative curve tracks the left +X trunk and maxillary V2 path). Sensory fibers converge in the crescent-shaped trigeminal (Gasserian) ganglion before splitting into three divisions: V1 Ophthalmic (superior orbital fissure to forehead/cornea), V2 Maxillary (foramen rotundum to cheek/upper teeth/palate), and V3 Mandibular (foramen ovale to jaw/lower teeth/tongue sensation plus chewing muscles).",
    connectedTo: [
      "organ-brain",
      "cns-brainstem-pons",
      "cns-cn7-facial",
    ],
    clinicalRelevance:
      "Trigeminal neuralgia—often triggered by an arterial loop pulsing against the nerve root near the pons—causes excruciating, sudden electric-shock pains along V2 or V3 triggered by gentle triggers like brushing teeth, talking, or a light breeze. Testing a cotton wisp on the cornea checks CN V1 (sensory input) paired with CN VII (blink output). Shingles reactivation in V1 (herpes zoster ophthalmicus) risks dangerous corneal scarring.",
    funFact:
      "That piercing 'brain freeze' you feel on the roof of your mouth and behind your forehead after gulping ice cream too fast is actually a rapid cold-pain reflex fired through the maxillary (V2) branch of the trigeminal nerve.",
    researchSectionId: "cranial-nerve-pathways",
    sources: [
      {
        title: "Neuroanatomy, Cranial Nerve 5 (Trigeminal)",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK482283/",
        note: "V1/V2/V3 skull foramina, trigeminal ganglion, and masticatory muscles.",
      },
      {
        title: "Trigeminal Neuralgia",
        publisher: "NINDS (NIH)",
        url: "https://www.ninds.nih.gov/health-information/disorders/trigeminal-neuralgia",
        note: "Symptoms, neurovascular compression, and treatment overview.",
      },
      {
        title: "Trigeminal Neuralgia — Health Topic",
        publisher: "MedlinePlus (NLM)",
        url: "https://medlineplus.gov/trigeminalneuralgia.html",
        note: "Plain-English guide to trigeminal facial pain syndromes.",
      },
    ],
  },
  {
    id: "cns-cn7-facial",
    name: "CN VII — Facial Nerve",
    latinName: "Nervus facialis",
    system: "cns",
    subsystem: "Cranial Nerves (CNS Roots)",
    region: "head_neck",
    color: "#38bdf8",
    radiusMm: 3.1,
    organShape: {
      kind: "cranial_nerve_root",
      center: [0.022, 1.582, -0.014],
      scale: [0.009, 0.008, 0.010],
    },
    points: [
      [0.016, 1.580, -0.018],
      [0.034, 1.584, -0.014],
      [0.045, 1.586, -0.006],
      [0.048, 1.572, -0.012],
      [0.056, 1.578, 0.016],
      [0.046, 1.594, 0.048],
      [0.028, 1.604, 0.066],
    ],
    flowDirection: 0,
    signalOrFlowSpeed:
      "45–75 m/s in branchial motor facial expression fibers; ~40 ms blink reflex efferent completion",
    whatItDoes:
      "Powers every subtle expression on your face—smiling, frowning, raising eyebrows, winking, puffing cheeks, and sealing your lips. It also carries taste from the front two-thirds of the tongue (via the chorda tympani), drives tear and salivary glands for crying and digestion, and tenses the tiny stapedius muscle in the middle ear to dampen dangerously loud noises.",
    pathwaySummary:
      "Paired bilaterally emerging from the pontomedullary junction (left +X path shown). It enters the internal acoustic meatus inside the temporal bone alongside CN VIII, snakes tightly through the bony facial canal (bending sharply at the geniculate ganglion), exits behind the earlobe via the stylomastoid foramen, passes straight through the parotid salivary gland, and fans into five terminal facial branches (temporal, zygomatic, buccal, marginal mandibular, cervical).",
    connectedTo: [
      "organ-brain",
      "cns-brainstem-pons",
      "cns-cn5-trigeminal",
      "cns-cn8-vestibulocochlear",
    ],
    clinicalRelevance:
      "Bell's palsy—acute inflammation swelling CN VII inside its tight bony canal—causes sudden paralysis of the ENTIRE half of the face (including forehead), inability to fully close the eye, loss of anterior taste, dry eye or excess tearing, and painfully loud sounds (hyperacusis). By contrast, a cerebral stroke sparing the lower motor neuron typically weakens the lower face while sparing forehead wrinkling because upper forehead muscles receive bilateral cortical input.",
    funFact:
      "Five terminal facial branches are classically remembered by medical students with the phrase 'To Zanzibar By Motor Car'—and despite weaving right through the parotid saliva gland, CN VII doesn't actually turn it on (that job belongs to CN IX).",
    researchSectionId: "cranial-nerve-pathways",
    sources: [
      {
        title: "Neuroanatomy, Cranial Nerve 7 (Facial)",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK554569/",
        note: "Facial canal route, chorda tympani taste, and stylomastoid exit.",
      },
      {
        title: "Bell's Palsy",
        publisher: "NINDS (NIH)",
        url: "https://www.ninds.nih.gov/health-information/disorders/bells-palsy",
        note: "Acute facial nerve inflammation, recovery outlook, and care.",
      },
      {
        title: "Bell's Palsy — Health Topic",
        publisher: "MedlinePlus (NLM)",
        url: "https://medlineplus.gov/bellspalsy.html",
        note: "Symptoms distinguishing peripheral Bell's palsy from stroke.",
      },
    ],
  },
  {
    id: "cns-cn8-vestibulocochlear",
    name: "CN VIII — Vestibulocochlear Nerve",
    latinName: "Nervus vestibulocochlearis",
    system: "cns",
    subsystem: "Cranial Nerves (CNS Roots)",
    region: "head_neck",
    color: "#38bdf8",
    radiusMm: 2.9,
    organShape: {
      kind: "cranial_nerve_root",
      center: [0.024, 1.582, -0.018],
      scale: [0.009, 0.008, 0.010],
    },
    points: [
      [0.048, 1.586, -0.008],
      [0.042, 1.585, -0.011],
      [0.036, 1.584, -0.014],
      [0.024, 1.581, -0.020],
      [0.016, 1.579, -0.022],
      [0.010, 1.576, -0.026],
    ],
    flowDirection: -1,
    signalOrFlowSpeed:
      "30–60 m/s in myelinated auditory and vestibular afferents; sub-millisecond timing cues compare left vs. right ear for sound localization",
    whatItDoes:
      "Combines two high-precision sensory systems packed inside the inner ear: the cochlear division converts sound-wave vibrations into electrical notes for hearing, while the vestibular division reads head tilts, linear acceleration, and 3D rotation from the semicircular canals, utricle, and saccule to keep your balance steady and your gaze locked on target when your head moves.",
    pathwaySummary:
      "Paired bilaterally running from the bony inner ear inside the petrous temporal bone to the brainstem (left +X path shown). Auditory axons from the spiral ganglion and balance axons from Scarpa's ganglion travel together medially through the internal acoustic meatus right next to CN VII, cross the cerebellopontine angle, and enter the lateral pontomedullary junction to synapse in the cochlear and vestibular nuclei.",
    connectedTo: [
      "organ-brain",
      "cns-brainstem-pons",
      "cns-cerebellum",
      "cns-cerebrum-temporal",
      "cns-cn7-facial",
    ],
    clinicalRelevance:
      "Vestibular schwannomas (acoustic neuromas)—benign slow-growing tumors inside the internal acoustic meatus or cerebellopontine angle—classically cause gradual one-sided hearing loss, ringing in the ear (tinnitus), and imbalance; larger tumors also compress adjacent CN VII and the cerebellum. Sudden unilateral inflammation (vestibular neuritis) triggers dramatic spinning vertigo, nausea, and involuntary jerking eye movements (nystagmus).",
    funFact:
      "Your vestibular division drives the vestibulo-ocular reflex—one of the fastest reflexes in the human body—turning your eyes in the exact opposite direction of your head motion within roughly 7–10 milliseconds so the world stays rock-steady while you jog.",
    researchSectionId: "cranial-nerve-pathways",
    sources: [
      {
        title: "Anatomy and Physiology 2e — 13.4 The Peripheral Nervous System",
        publisher: "OpenStax",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/13-4-the-peripheral-nervous-system",
        note: "Internal acoustic meatus course and cochlear/vestibular divisions.",
      },
      {
        title: "Anatomy and Physiology 2e — 14.1 Sensory Perception",
        publisher: "OpenStax",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/14-1-sensory-perception",
        note: "Hair-cell mechanotransduction for hearing and equilibrium.",
      },
    ],
  },
  {
    id: "cns-cn10-vagus",
    name: "CN X — Vagus Nerve",
    latinName: "Nervus vagus",
    system: "cns",
    subsystem: "Cranial Nerves (CNS Roots)",
    region: "thorax",
    color: "#38bdf8",
    radiusMm: 3.5,
    organShape: {
      kind: "cranial_nerve_root",
      center: [0.016, 1.564, -0.020],
      scale: [0.010, 0.009, 0.011],
    },
    points: [
      [0.012, 1.565, -0.022],
      [0.020, 1.548, -0.012],
      [0.028, 1.480, 0.005],
      [0.027, 1.400, 0.014],
      [0.025, 1.320, 0.018],
      [0.020, 1.240, 0.015],
      [0.010, 1.140, 0.005],
      [0.015, 1.080, 0.015],
    ],
    flowDirection: 0,
    signalOrFlowSpeed:
      "3–15 m/s in preganglionic parasympathetic (B) axons; 0.5–2 m/s in visceral afferent (C) gut-to-brain fibers (~80% of fibers carry upward sensory data)",
    whatItDoes:
      "Named for the Latin word meaning 'wandering,' CN X is the body's main parasympathetic 'rest-and-digest' superhighway—supplying roughly 75% of all parasympathetic traffic. It slows resting heart rate, constricts resting airways, boosts stomach acid and gut motility down to the distal colon, relays organ status back to the brain (the gut-brain axis), and drives throat and vocal cord muscles for speech, coughing, and swallowing.",
    pathwaySummary:
      "Paired bilaterally leaving the medulla via the jugular foramen (representative left +X vagus traced continuously down the trunk). It descends through the neck inside the carotid sheath alongside the internal jugular vein and common carotid artery, gives off recurrent laryngeal branches looping into the voice box, weaves through the cardiac and pulmonary plexuses in the chest, rides the esophagus through the diaphragm, and fans across the stomach and celiac/enteric plexuses.",
    connectedTo: [
      "organ-brain",
      "cns-brainstem-medulla",
      "organ-heart",
      "organ-lung-left",
      "organ-lung-right",
      "organ-stomach",
      "ans-cardiac-plexus",
      "ans-celiac-enteric-plexus",
    ],
    clinicalRelevance:
      "Damage to the recurrent laryngeal branch during neck or chest surgery causes hoarseness and weak coughing; bilateral injury can dangerously narrow the airway. Overactivation triggers vasovagal syncope (fainting from sudden heart-rate and blood-pressure drop). High resting vagal tone (measured as healthy heart-rate variability) is linked with resilient cardiovascular recovery, and implanted vagus nerve stimulators (VNS) are FDA-approved to reduce seizures in drug-resistant epilepsy and treat refractory depression.",
    funFact:
      "People assume the vagus is mostly an outbound command cable from the brain—yet roughly 80% of its nerve fibers actually run UPWARD, constantly sending your brain live status reports from your heart, lungs, and digestive tract.",
    researchSectionId: "autonomic-regulation",
    sources: [
      {
        title: "Neuroanatomy, Cranial Nerve 10 (Vagus)",
        publisher: "NCBI StatPearls",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK537171/",
        note: "Jugular foramen exit, carotid sheath course, and thoracoabdominal viscera.",
      },
      {
        title: "Anatomy and Physiology 2e — 15.1 Divisions of the Autonomic Nervous System",
        publisher: "OpenStax",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/15-1-divisions-of-the-autonomic-nervous-system",
        note: "Craniosacral parasympathetic outflow and vagal dominance.",
      },
      {
        title: "Anatomy and Physiology 2e — 12.4 The Action Potential",
        publisher: "OpenStax",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/12-4-the-action-potential",
        note: "Neural signaling dynamics across myelinated and unmyelinated axons.",
      },
    ],
  },
  {
    id: "cns-insula-cortex",
    name: "Insular Cortex (Insula)",
    latinName: "Lobus insularis (insula)",
    system: "cns",
    subsystem: "Cerebral Cortex & Limbic System",
    region: "head_neck",
    color: "#f59e0b",
    radiusMm: 7.5,
    layerDepth: 5,
    points: [
      [0.036, 1.646, 0.024],
      [0.038, 1.644, 0.012],
      [0.039, 1.640, 0.000],
      [0.037, 1.636, -0.010],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "30–65 m/s along fronto-insular and limbic projection fibers",
    whatItDoes:
      "Tucked deep beneath the lateral (Sylvian) fissure, the insula monitors internal body state (interoception)—heartbeat, gut fullness, pain intensity, temperature, taste, and disgust—and blends physical sensations into conscious emotion, empathy, and autonomic control.",
    pathwaySummary:
      "Paired bilaterally deep to the frontal, parietal, and temporal opercula (representative curve shown on the left +X side). Receives visceral and taste signals from the solitary tract and parabrachial nuclei via the thalamus, then relays upward to the anterior cingulate cortex and amygdala.",
    connectedTo: ["organ-brain", "cns-cerebrum-frontal", "cns-cerebrum-temporal", "cns-amygdala-left", "cns-thalamus-left"],
    clinicalRelevance:
      "Insular strokes can trigger cardiac arrhythmias, autonomic blood-pressure swings, altered taste, and impaired pain or body-awareness perception. The anterior insula is also heavily implicated in craving, pain chronicity, and focal insular epilepsy.",
    funFact:
      "Anatomists consider the insula the brain's hidden fifth lobe because it lies completely folded out of sight behind the overlying frontal, parietal, and temporal cortex.",
    researchSectionId: "central-nervous-architecture",
    researchKey: "anatomy-cns-insula-cortex",
    histology: "Agranular anterior to granular posterior paralimbic neocortex rich in spindle-shaped von Economo projection neurons.",
    biologyTopics: ["Interoception", "Gustation", "Salience Network", "Autonomic Integration", "Pain Perception"],
    bloodSupply: "Middle cerebral artery (M2 insular branches)",
    sources: [
      { title: "13.3 Circulation and the Central Nervous System", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/13-3-circulation-and-the-central-nervous-system" },
      { title: "Anatomy and Physiology 2e — 13.2 The Central Nervous System", publisher: "OpenStax", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/13-2-the-central-nervous-system" },
    ],
  },
  {
    id: "cns-cingulate-gyrus",
    name: "Cingulate Gyrus (Limbic Cortex)",
    latinName: "Gyrus cinguli",
    system: "cns",
    subsystem: "Cerebral Cortex & Limbic System",
    region: "head_neck",
    color: "#fbbf24",
    radiusMm: 7.0,
    layerDepth: 5,
    points: [
      [0.008, 1.656, 0.044],
      [0.008, 1.674, 0.026],
      [0.008, 1.678, 0.002],
      [0.008, 1.672, -0.022],
      [0.008, 1.654, -0.036],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "35–65 m/s through the cingulum white-matter association bundle",
    whatItDoes:
      "Arches directly over the corpus callosum to link emotion with decision-making, attention, conflict monitoring, and memory retrieval. The anterior cingulate weighs effort, error detection, and emotional pain, while the posterior cingulate supports self-referential thought and spatial navigation.",
    pathwaySummary:
      "Runs anteroposteriorly along the medial wall of both cerebral hemispheres directly superior to the corpus callosum, carrying the cingulum fiber tract from the frontal lobe back into the parahippocampal gyrus and hippocampus (Papez circuit).",
    connectedTo: ["organ-brain", "cns-corpus-callosum", "cns-hippocampus-left", "cns-thalamus-left", "cns-cerebrum-frontal"],
    clinicalRelevance:
      "Anterior cingulate injury causes apathy, akinetic mutism (loss of drive to speak or move despite intact muscles), and flattened emotional response to pain. Posterior cingulate metabolic decline is one of the earliest imaging hallmarks of Alzheimer's disease.",
    funFact:
      "The word 'cingulate' comes from the Latin for 'belt' or 'girdle' because this graceful arc of cortex wraps tightly around the top of the corpus callosum like a collar.",
    researchSectionId: "central-nervous-architecture",
    researchKey: "anatomy-cns-cingulate-gyrus",
    histology: "Transitional limbic allocortex/mesocortex (anterior agranular motor-affective zone; posterior granular associative zone) containing von Economo neurons.",
    biologyTopics: ["Papez Circuit", "Conflict Monitoring", "Emotional Regulation", "Default Mode Network", "Pain Affect"],
    bloodSupply: "Anterior cerebral artery (pericallosal branch) and posterior cerebral artery (posterior segment)",
    sources: [
      { title: "Neuroanatomy, Cingulate Cortex", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK537077/" },
      { title: "Brain Basics: Know Your Brain", publisher: "NINDS (NIH)", url: "https://www.ninds.nih.gov/health-information/public-education/brain-basics/brain-basics-know-your-brain" },
    ],
  },
  {
    id: "cns-hippocampus-left",
    name: "Left Hippocampus",
    latinName: "Hippocampus sinister",
    system: "cns",
    subsystem: "Limbic System & Memory",
    region: "head_neck",
    color: "#f59e0b",
    radiusMm: 5.5,
    layerDepth: 5,
    organShape: {
      kind: "hippocampus",
      center: [0.025, 1.620, -0.005],
      scale: [0.013, 0.014, 0.020],
    },
    points: [
      [0.025, 1.612, 0.010],
      [0.029, 1.615, -0.002],
      [0.028, 1.622, -0.014],
      [0.022, 1.630, -0.020],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Trisynaptic loop (~10–25 ms per cycle); theta oscillations at 4–8 Hz during memory encoding",
    whatItDoes:
      "Converts short-term experiences into durable long-term episodic and semantic memories, anchors verbal and narrative recall (dominant hemisphere), and maintains a spatial cognitive map of environments via specialized place cells and grid-cell inputs.",
    pathwaySummary:
      "Curved seahorse-shaped structure tucked along the floor of the left lateral ventricle's temporal horn inside the medial temporal lobe. Receives multimodal cortex input via the entorhinal cortex and projects its main output bundle through the fimbria and fornix to the mammillary bodies.",
    connectedTo: ["organ-brain", "cns-cerebrum-temporal", "cns-fornix", "cns-amygdala-left", "cns-ventricles-lateral"],
    clinicalRelevance:
      "Among the very first structures injured in Alzheimer's disease and famously vulnerable to oxygen deprivation (global hypoxia) and prolonged seizures (mesial temporal sclerosis). Damage prevents forming new declarative memories (anterograde amnesia) while leaving old childhood memories and motor skills intact.",
    funFact:
      "Its curved cross-section resembles a curled seahorse—leading anatomists to name it after the Greek word 'hippokampos' (sea monster with horse front and curved tail).",
    researchSectionId: "central-nervous-architecture",
    researchKey: "anatomy-cns-hippocampus",
    histology: "Three-layered archicortex organized into dentate gyrus granule cells and CA1–CA3 pyramidal neurons exhibiting long-term potentiation (LTP).",
    biologyTopics: ["Long-Term Potentiation", "Episodic Memory", "Spatial Navigation", "Adult Neurogenesis", "Memory Consolidation"],
    bloodSupply: "Posterior cerebral artery (hippocampal branches) and anterior choroidal artery",
    sources: [
      { title: "Neuroanatomy, Hippocampus", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK482171/" },
      { title: "Brain Basics: Know Your Brain", publisher: "NINDS (NIH)", url: "https://www.ninds.nih.gov/health-information/public-education/brain-basics/brain-basics-know-your-brain" },
    ],
  },
  {
    id: "cns-hippocampus-right",
    name: "Right Hippocampus",
    latinName: "Hippocampus dexter",
    system: "cns",
    subsystem: "Limbic System & Memory",
    region: "head_neck",
    color: "#f59e0b",
    radiusMm: 5.5,
    layerDepth: 5,
    organShape: {
      kind: "hippocampus",
      center: [-0.025, 1.620, -0.005],
      scale: [0.013, 0.014, 0.020],
    },
    points: [
      [-0.025, 1.612, 0.010],
      [-0.029, 1.615, -0.002],
      [-0.028, 1.622, -0.014],
      [-0.022, 1.630, -0.020],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Trisynaptic loop (~10–25 ms per cycle); theta oscillations at 4–8 Hz during navigation",
    whatItDoes:
      "Works in tandem with the left hippocampus to encode new long-term memories, specializing strongly in visuospatial landmarks, mental route mapping, and remembering layouts of rooms and cities.",
    pathwaySummary:
      "Lies inside the medial right temporal lobe lining the inferior horn of the right lateral ventricle, feeding output through the right alveus, fimbria, and crus of the fornix toward the hypothalamus and anterior thalamus.",
    connectedTo: ["organ-brain", "cns-cerebrum-temporal", "cns-fornix", "cns-amygdala-right", "cns-ventricles-lateral"],
    clinicalRelevance:
      "Selective right hippocampal injury disproportionately impairs visual and route memory, whereas bilateral injury causes profound amnesia. High-resolution MRI measures hippocampal volume on both sides to track early Alzheimer's progression and temporal lobe epilepsy.",
    funFact:
      "Neuroimaging studies famously found that experienced London taxi drivers who memorize 25,000 streets develop measurably enlarged posterior hippocampi compared to non-drivers.",
    researchSectionId: "central-nervous-architecture",
    researchKey: "anatomy-cns-hippocampus",
    histology: "Three-layered archicortex (CA1–CA4 pyramidal layer and dentate gyrus) with dense NMDA-receptor glutamatergic synapses.",
    biologyTopics: ["Spatial Navigation", "Place Cells", "Synaptic Plasticity", "Memory Consolidation", "Hypoxic Vulnerability"],
    bloodSupply: "Posterior cerebral artery and anterior choroidal artery",
    sources: [
      { title: "Neuroanatomy, Hippocampus", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK482171/" },
      { title: "Anatomy and Physiology 2e — 13.2 The Central Nervous System", publisher: "OpenStax", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/13-2-the-central-nervous-system" },
    ],
  },
  {
    id: "cns-amygdala-left",
    name: "Left Amygdala",
    latinName: "Corpus amygdaloideum sinistrum",
    system: "cns",
    subsystem: "Limbic System & Memory",
    region: "head_neck",
    color: "#ea580c",
    radiusMm: 4.5,
    layerDepth: 5,
    points: [
      [0.022, 1.612, 0.018],
      [0.024, 1.614, 0.014],
      [0.025, 1.612, 0.010],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Fast subcortical threat relay ~12–20 ms; slower cortical appraisal ~40–60 ms",
    whatItDoes:
      "Acts as the brain's rapid emotional alarm and salience detector—evaluating threats, facial expressions, and emotionally charged events, strengthening emotional memories stored in the hippocampus, and triggering autonomic fear/alert responses via the hypothalamus.",
    pathwaySummary:
      "Almond-shaped nuclear cluster tucked directly anterior to the left hippocampus head inside the uncus of the medial temporal lobe. Connects bidirectionally with the prefrontal cortex, hippocampus, olfactory bulb, insula, and via the stria terminalis to the hypothalamus and brainstem.",
    connectedTo: ["organ-brain", "cns-hippocampus-left", "cns-hypothalamus", "cns-insula-cortex", "cns-cn1-olfactory"],
    clinicalRelevance:
      "Hyperactivity in amygdalar circuits underlies anxiety disorders, panic attacks, and PTSD. Rare bilateral amygdalar destruction (Klüver–Bucy syndrome) blunts fear recognition and emotional reactivity.",
    funFact:
      "The word 'amygdala' is Greek for 'almond'—and its direct wiring from the olfactory system explains why a single faint smell can instantly spark vivid emotion before you even name the scent.",
    researchSectionId: "central-nervous-architecture",
    researchKey: "anatomy-cns-amygdala",
    histology: "Heterogeneous basolateral (cortex-like glutamatergic) and centromedial (striatum-like GABAergic) nuclear complexes.",
    biologyTopics: ["Fear Conditioning", "Emotional Salience", "Stress Response", "Olfactory-Limbic Link", "Social Cognition"],
    bloodSupply: "Anterior choroidal artery and temporal branches of middle/posterior cerebral arteries",
    sources: [
      { title: "Neuroanatomy, Amygdala", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK537102/" },
      { title: "Brain Basics: Know Your Brain", publisher: "NINDS (NIH)", url: "https://www.ninds.nih.gov/health-information/public-education/brain-basics/brain-basics-know-your-brain" },
    ],
  },
  {
    id: "cns-amygdala-right",
    name: "Right Amygdala",
    latinName: "Corpus amygdaloideum dextrum",
    system: "cns",
    subsystem: "Limbic System & Memory",
    region: "head_neck",
    color: "#ea580c",
    radiusMm: 4.5,
    layerDepth: 5,
    points: [
      [-0.022, 1.612, 0.018],
      [-0.024, 1.614, 0.014],
      [-0.025, 1.612, 0.010],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Fast subcortical threat relay ~12–20 ms to brainstem and hypothalamus",
    whatItDoes:
      "Coordinates rapid autonomic arousal, threat detection, and emotional tagging—showing especially strong involvement in fast automatic fear responses and reading emotional tone in faces and voices.",
    pathwaySummary:
      "Located in the anterior medial right temporal lobe just ahead of the right hippocampus and inferior horn of the lateral ventricle; outputs through the ventral amygdalofugal pathway and stria terminalis toward the hypothalamus and sympathetic brainstem centers.",
    connectedTo: ["organ-brain", "cns-hippocampus-right", "cns-hypothalamus", "cns-cerebrum-temporal"],
    clinicalRelevance:
      "Structural or functional alterations in the right amygdala are studied closely in chronic stress, mood disorders, and temporal lobe seizures that begin with sudden intense fear (ictal fear aura).",
    funFact:
      "Because your thalamus shoots a fast 'low-road' signal straight to the amygdala before the visual cortex finishes analyzing a shape, you instinctively flinch from a coiled rope before realizing it isn't a snake.",
    researchSectionId: "central-nervous-architecture",
    researchKey: "anatomy-cns-amygdala",
    histology: "Basolateral glutamatergic nuclei paired with GABAergic central and medial output nuclei.",
    biologyTopics: ["Threat Detection", "Autonomic Arousal", "Emotional Memory", "HPA Axis Activation"],
    bloodSupply: "Anterior choroidal artery and posterior/middle cerebral perforators",
    sources: [
      { title: "Neuroanatomy, Amygdala", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK537102/" },
      { title: "Anatomy and Physiology 2e — 13.2 The Central Nervous System", publisher: "OpenStax", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/13-2-the-central-nervous-system" },
    ],
  },
  {
    id: "cns-fornix",
    name: "Fornix",
    latinName: "Fornix cerebri",
    system: "cns",
    subsystem: "Limbic System & White Matter",
    region: "head_neck",
    color: "#fde047",
    radiusMm: 3.5,
    layerDepth: 5,
    points: [
      [0.020, 1.630, -0.020],
      [0.008, 1.648, -0.016],
      [0.0, 1.652, -0.002],
      [0.0, 1.644, 0.012],
      [0.0, 1.628, 0.014],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "25–55 m/s along heavily myelinated hippocampal output axons",
    whatItDoes:
      "Serves as the main C-shaped output highway of the hippocampus—carrying newly encoded memory signals forward to the mammillary bodies of the hypothalamus and septal nuclei so memories can circulate through the Papez circuit and link with emotion and motivation.",
    pathwaySummary:
      "Sweeps upward and forward from each hippocampal fimbria as bilateral crura, arches under the corpus callosum as the midline body of the fornix above the third ventricle, and splits anteriorly into columns diving straight into the mammillary bodies.",
    connectedTo: ["organ-brain", "cns-hippocampus-left", "cns-hippocampus-right", "cns-hypothalamus", "cns-corpus-callosum"],
    clinicalRelevance:
      "Bilateral injury to the fornix—or to the mammillary bodies it feeds (as in thiamine deficiency / Wernicke–Korsakoff syndrome)—can produce severe memory loss even when the hippocampus itself remains structurally intact.",
    funFact:
      "The word 'fornix' means 'arch' or 'vault' in Latin—and the two halves briefly cross-communicate across the midline so left and right memory circuits stay synchronized.",
    researchSectionId: "central-nervous-architecture",
    researchKey: "anatomy-cns-fornix",
    histology: "Dense C-shaped bundle of myelinated projection and commissural axons wrapped by oligodendrocytes and ependymal lining along its ventricular face.",
    biologyTopics: ["Papez Circuit", "Memory Relay", "White Matter Tract", "Hippocampal Output"],
    bloodSupply: "Anterior cerebral artery (short perforators) and posterior choroidal arteries",
    sources: [
      { title: "13.3 Circulation and the Central Nervous System", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/13-3-circulation-and-the-central-nervous-system" },
      { title: "Anatomy and Physiology 2e — 13.2 The Central Nervous System", publisher: "OpenStax", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/13-2-the-central-nervous-system" },
    ],
  },
  {
    id: "cns-thalamus-left",
    name: "Left Thalamus",
    latinName: "Thalamus sinister",
    system: "cns",
    subsystem: "Diencephalon",
    region: "head_neck",
    color: "#fbbf24",
    radiusMm: 8.0,
    layerDepth: 5,
    points: [
      [0.012, 1.640, -0.012],
      [0.014, 1.642, 0.000],
      [0.012, 1.638, 0.010],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "35–75 m/s bidirectional thalamocortical relay loops",
    whatItDoes:
      "Acts as the brain's central sensory and motor switchboard—filtering and routing almost every conscious sense except smell (touch, pain, temperature, vision, hearing, taste) plus cerebellar and basal-ganglia motor loops up to the left cerebral cortex, while regulating sleep-wake alertness.",
    pathwaySummary:
      "Egg-shaped deep gray-matter nucleus forming the left lateral wall of the third ventricle right above the midbrain. Its specialized subnuclei (VPL/VPM for body/face touch, LGN for vision, MGN for hearing, VL/VA for motor feedback) send myelinated projections straight up through the internal capsule to dedicated cortical zones.",
    connectedTo: ["organ-brain", "cns-ventricle-third", "cns-internal-capsule", "cns-cerebrum-parietal", "cns-brainstem-midbrain"],
    clinicalRelevance:
      "Lacunar stroke in the left thalamus causes contralateral sensory loss across the entire right face, arm, and leg—and can later trigger agonizing central post-stroke pain (thalamic pain / Dejerine–Roussy syndrome). Disruption of intralaminar thalamic arousal nuclei impairs consciousness.",
    funFact:
      "The thalamus doesn't just passively forward messages—it receives roughly ten times more feedback fibers *downward* from the cortex than upward from the senses, letting attention actively dial down background noise.",
    researchSectionId: "central-nervous-architecture",
    researchKey: "anatomy-cns-thalamus",
    histology: "Paired ovoid diencephalic gray matter divided by the Y-shaped internal medullary lamina into ~50 distinct relay and association nuclei.",
    biologyTopics: ["Sensory Gating", "Thalamocortical Loops", "Sleep Spindles", "Consciousness", "Motor Relay"],
    bloodSupply: "Posterior cerebral artery (perforating thalamogeniculate/paramedian branches) and posterior communicating artery",
    sources: [
      { title: "Neuroanatomy, Thalamus", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK542184/" },
      { title: "Anatomy and Physiology 2e — 13.2 The Central Nervous System", publisher: "OpenStax", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/13-2-the-central-nervous-system" },
    ],
  },
  {
    id: "cns-thalamus-right",
    name: "Right Thalamus",
    latinName: "Thalamus dexter",
    system: "cns",
    subsystem: "Diencephalon",
    region: "head_neck",
    color: "#fbbf24",
    radiusMm: 8.0,
    layerDepth: 5,
    points: [
      [-0.012, 1.640, -0.012],
      [-0.014, 1.642, 0.000],
      [-0.012, 1.638, 0.010],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "35–75 m/s bidirectional thalamocortical relay loops",
    whatItDoes:
      "Filters and relays touch, pain, temperature, visual, auditory, and motor-planning signals to the right cerebral hemisphere while coordinating deep sleep rhythms and conscious attention.",
    pathwaySummary:
      "Forms the right lateral wall of the third ventricle just above the right midbrain tegmentum, linked to its left twin across the midline by the variable interthalamic adhesion and fanning upward via the right internal capsule.",
    connectedTo: ["organ-brain", "cns-ventricle-third", "cns-internal-capsule", "cns-cerebrum-parietal", "cns-brainstem-midbrain"],
    clinicalRelevance:
      "Right thalamic lesions cause left-sided hemisensory loss and occasionally hemispatial neglect; deep-brain stimulation of the ventral intermediate (VIM) thalamic nucleus dramatically calms severe essential tremor.",
    funFact:
      "During deep sleep, thalamic reticular neurons shift into rhythmic bursting waves that physically gate out external sounds and gentle touches so your cortex can rest and consolidate memories.",
    researchSectionId: "central-nervous-architecture",
    researchKey: "anatomy-cns-thalamus",
    histology: "Glutamatergic relay nuclei encircled by the thin GABAergic thalamic reticular shell.",
    biologyTopics: ["Sensory Relay", "Reticular Gating", "Tremor Circuits", "Sleep Physiology"],
    bloodSupply: "Posterior cerebral artery and posterior communicating artery perforators",
    sources: [
      { title: "Neuroanatomy, Thalamus", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK542184/" },
      { title: "Anatomy and Physiology 2e — 13.2 The Central Nervous System", publisher: "OpenStax", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/13-2-the-central-nervous-system" },
    ],
  },
  {
    id: "cns-hypothalamus",
    name: "Hypothalamus",
    latinName: "Hypothalamus",
    system: "cns",
    subsystem: "Diencephalon & Neuroendocrine",
    region: "head_neck",
    color: "#f97316",
    radiusMm: 5.5,
    layerDepth: 5,
    points: [
      [0.0, 1.630, 0.002],
      [0.0, 1.626, 0.010],
      [0.0, 1.621, 0.016],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Neurosecretory hormone release (seconds–minutes); autonomic neural output 1–15 m/s",
    whatItDoes:
      "Serves as the body's master homeostasis thermostat—no larger than an almond, yet regulating body temperature, hunger, thirst, blood osmolarity, circadian sleep-wake rhythm (suprachiasmatic nucleus), emotional drive, autonomic balance, and pituitary hormone secretion.",
    pathwaySummary:
      "Sits directly below the thalamus forming the lower walls and floor of the third ventricle right above the optic chiasm. Connects downward via the slender pituitary stalk (infundibulum) to control both the anterior pituitary (via portal blood) and posterior pituitary (via direct axons).",
    connectedTo: ["organ-brain", "cns-thalamus-left", "cns-pituitary-gland", "cns-ventricle-third", "cns-amygdala-left", "cns-fornix"],
    clinicalRelevance:
      "Injury to the hypothalamus causes diabetes insipidus (inability to concentrate urine from ADH loss), severe temperature instability, uncontrolled weight gain or wasting, disrupted sleep cycles, and broad endocrine failure.",
    funFact:
      "Tiny osmoreceptor neurons in the hypothalamus taste the saltiness of your blood continuously—a rise of barely 1% triggers thirst and releases antidiuretic hormone to make your kidneys conserve water.",
    researchSectionId: "central-nervous-architecture",
    researchKey: "anatomy-cns-hypothalamus",
    histology: "Clustered neuroendocrine nuclei (supraoptic, paraventricular, suprachiasmatic, arcuate, ventromedial) containing magnocellular and parvocellular secretory neurons.",
    biologyTopics: ["Homeostasis", "Circadian Rhythm", "Thermoregulation", "HPA Axis", "Appetite & Thirst"],
    bloodSupply: "Circle of Willis perforating branches (ACA, ACom, PCom, ICA)",
    sources: [
      { title: "Physiology, Hypothalamus", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK535380/" },
      { title: "Anatomy and Physiology 2e — 13.2 The Central Nervous System", publisher: "OpenStax", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/13-2-the-central-nervous-system" },
    ],
  },
  {
    id: "cns-pituitary-gland",
    name: "Pituitary Gland (Hypophysis)",
    latinName: "Glandula pituitaria (hypophysis)",
    system: "cns",
    subsystem: "Diencephalon & Neuroendocrine",
    region: "head_neck",
    color: "#ec4899",
    radiusMm: 4.5,
    layerDepth: 5,
    points: [
      [0.0, 1.618, 0.016],
      [0.0, 1.612, 0.017],
      [0.0, 1.608, 0.017],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Endocrine hormone surges via hypophyseal portal & cavernous venous drainage",
    whatItDoes:
      "Known as the endocrine 'master gland'—its anterior lobe (adenohypophysis) releases six key hormones governing growth (GH), thyroid (TSH), adrenal stress (ACTH), reproduction (LH/FSH), and milk production (prolactin), while its posterior lobe (neurohypophysis) releases ADH (water balance) and oxytocin directly from hypothalamic axons.",
    pathwaySummary:
      "Hangs beneath the hypothalamus inside the bony cup of the sella turcica of the sphenoid bone, flanked laterally by the cavernous sinuses and resting directly beneath the optic chiasm.",
    connectedTo: ["cns-hypothalamus", "cns-cn2-optic", "vein-sinus-cavernous-left", "bone-sphenoid"],
    clinicalRelevance:
      "Pituitary adenomas (usually benign) can either overproduce hormones (e.g., acromegaly, Cushing disease, prolactinoma) or compress the optic chiasm above, classically causing outer peripheral vision loss in both eyes (bitemporal hemianopia). Because it sits directly above the sphenoid sinus, surgeons often remove pituitary tumors through the nose.",
    funFact:
      "Although the entire pituitary gland is only about the size of a single green pea (~0.5 g), its anterior and posterior halves actually come from completely different embryonic tissues—one from the roof of the mouth and one from the developing brain!",
    researchSectionId: "central-nervous-architecture",
    researchKey: "anatomy-cns-pituitary-gland",
    histology: "Anterior lobe of acidophilic, basophilic, and chromophobe epithelial cords; posterior lobe of unmyelinated hypothalamic axons and glial pituicytes.",
    biologyTopics: ["Hypophyseal Portal System", "Endocrine Regulation", "Anterior vs Posterior Lobes", "Water Balance (ADH)", "Oxytocin"],
    bloodSupply: "Superior and inferior hypophyseal arteries from internal carotid artery",
    sources: [
      { title: "Anatomy, Head and Neck, Pituitary Gland", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK459247/" },
      { title: "Pituitary Disorders", publisher: "MedlinePlus (NLM)", url: "https://medlineplus.gov/pituitarydisorders.html" },
    ],
  },
  {
    id: "cns-pineal-gland",
    name: "Pineal Gland (Epiphysis)",
    latinName: "Glandula pinealis",
    system: "cns",
    subsystem: "Diencephalon & Neuroendocrine",
    region: "head_neck",
    color: "#f472b6",
    radiusMm: 3.2,
    layerDepth: 5,
    points: [
      [0.0, 1.635, -0.015],
      [0.0, 1.634, -0.020],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Circadian nocturnal melatonin peak (~2–4 AM) secreted into CSF and blood",
    whatItDoes:
      "Translates light-dark cues relayed from the retina and hypothalamus into nightly pulses of melatonin, helping synchronize internal sleep-wake timing and seasonal circadian rhythms.",
    pathwaySummary:
      "Tiny pinecone-shaped midline structure attached to the posterior epithalamus at the back edge of the third ventricle, perched directly above the superior colliculi of the midbrain.",
    connectedTo: ["organ-brain", "cns-ventricle-third", "cns-brainstem-midbrain", "cns-hypothalamus"],
    clinicalRelevance:
      "Normal age-related calcium deposits ('brain sand') make the pineal gland a bright midline landmark on head CT scans. Pineal region cysts or tumors can squeeze the nearby cerebral aqueduct (hydrocephalus) or superior colliculi, causing Parinaud syndrome (trouble looking upward).",
    funFact:
      "Descartes famously mistook the pineal gland for the 'seat of the soul' because it was the only single midline brain structure he noticed—today we know it is a master chemical timekeeper for darkness and sleep.",
    researchSectionId: "central-nervous-architecture",
    researchKey: "anatomy-cns-pineal-gland",
    histology: "Lobules of melatonin-secreting pinealocytes and supporting glial cells with characteristic age-related calcified corpora arenacea ('brain sand').",
    biologyTopics: ["Melatonin Synthesis", "Circadian Clock", "Retinohypothalamic Pathway", "Epithalamus"],
    bloodSupply: "Posterior choroidal branches of the posterior cerebral artery",
    sources: [
      { title: "Physiology, Pineal Gland", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK525955/" },
      { title: "Anatomy and Physiology 2e — 13.2 The Central Nervous System", publisher: "OpenStax", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/13-2-the-central-nervous-system" },
    ],
  },
  {
    id: "cns-caudate-nucleus-left",
    name: "Left Caudate Nucleus",
    latinName: "Nucleus caudatus sinister",
    system: "cns",
    subsystem: "Basal Ganglia",
    region: "head_neck",
    color: "#eab308",
    radiusMm: 5.0,
    layerDepth: 5,
    points: [
      [0.014, 1.648, 0.026],
      [0.016, 1.656, 0.008],
      [0.020, 1.652, -0.014],
      [0.026, 1.634, -0.020],
      [0.026, 1.618, 0.002],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Striatal medium spiny neuron loops (~10–30 ms cortico-basal-thalamic gating)",
    whatItDoes:
      "Forms part of the dorsal striatum alongside the putamen, helping initiate goal-directed actions, suppress unwanted movements, switch mental tasks, and consolidate procedural habits and reward-based learning.",
    pathwaySummary:
      "C-shaped ribbon hugging the outer curve of the left lateral ventricle: its bulbous head forms the wall of the frontal horn, its body curves posteriorly, and its slender tail arches down to meet the amygdala in the temporal lobe.",
    connectedTo: ["organ-brain", "cns-putamen-left", "cns-globus-pallidus", "cns-internal-capsule", "cns-substantia-nigra"],
    clinicalRelevance:
      "Selective degeneration of GABAergic medium spiny neurons in the caudate head is the classic hallmark of Huntington's disease, causing involuntary dance-like movements (chorea), cognitive changes, and characteristic 'boxcar' widening of the frontal horns on MRI.",
    funFact:
      "The word 'caudate' literally means 'having a tail'—its dramatic C-curve tracks the embryonic growth sweep of the cerebral hemisphere almost all the way back to the amygdala.",
    researchSectionId: "central-nervous-architecture",
    researchKey: "anatomy-cns-caudate-nucleus",
    histology: "Striatal gray matter packed ~95% with GABAergic medium spiny neurons receiving cortical glutamate and nigral dopamine.",
    biologyTopics: ["Basal Ganglia Loops", "Direct & Indirect Pathways", "Habit Learning", "Motor Gating", "Dopamine Modulation"],
    bloodSupply: "Anterior cerebral artery (recurrent artery of Heubner) and middle cerebral artery (lenticulostriate branches)",
    sources: [
      { title: "Neuroanatomy, Caudate Nucleus", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK557407/" },
      { title: "Brain Basics: Know Your Brain", publisher: "NINDS (NIH)", url: "https://www.ninds.nih.gov/health-information/public-education/brain-basics/brain-basics-know-your-brain" },
    ],
  },
  {
    id: "cns-caudate-nucleus-right",
    name: "Right Caudate Nucleus",
    latinName: "Nucleus caudatus dexter",
    system: "cns",
    subsystem: "Basal Ganglia",
    region: "head_neck",
    color: "#eab308",
    radiusMm: 5.0,
    layerDepth: 5,
    points: [
      [-0.014, 1.648, 0.026],
      [-0.016, 1.656, 0.008],
      [-0.020, 1.652, -0.014],
      [-0.026, 1.634, -0.020],
      [-0.026, 1.618, 0.002],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Striatal medium spiny neuron loops (~10–30 ms cortico-basal-thalamic gating)",
    whatItDoes:
      "Pairs with the left caudate and right putamen to filter competing motor and cognitive impulses, smooth planned movement sequences, and adapt habits based on feedback.",
    pathwaySummary:
      "Follows the lateral margin of the right lateral ventricle from its anterior head through body and tail into the right temporal lobe, separated from the right putamen by the sweeping anterior limb of the internal capsule.",
    connectedTo: ["organ-brain", "cns-putamen-right", "cns-globus-pallidus", "cns-internal-capsule", "cns-substantia-nigra"],
    clinicalRelevance:
      "Small deep strokes of the recurrent artery of Heubner or lenticulostriate arteries injuring the caudate head produce acute behavioral changes, abulia, or contralateral involuntary movements.",
    funFact:
      "Fine gray bridges of tissue literally stripe across the white internal capsule linking caudate and putamen together—which is why the pair is called the 'striatum' (striped body).",
    researchSectionId: "central-nervous-architecture",
    researchKey: "anatomy-cns-caudate-nucleus",
    histology: "Striatal matrix and striosome compartments populated mainly by GABAergic medium spiny neurons.",
    biologyTopics: ["Action Selection", "Dopaminergic Signaling", "Executive Loops", "Motor Control"],
    bloodSupply: "Recurrent artery of Heubner (ACA) and lateral lenticulostriate arteries (MCA)",
    sources: [
      { title: "Neuroanatomy, Caudate Nucleus", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK557407/" },
      { title: "Anatomy and Physiology 2e — 13.2 The Central Nervous System", publisher: "OpenStax", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/13-2-the-central-nervous-system" },
    ],
  },
  {
    id: "cns-putamen-left",
    name: "Left Putamen",
    latinName: "Putamen sinistrum",
    system: "cns",
    subsystem: "Basal Ganglia",
    region: "head_neck",
    color: "#f59e0b",
    radiusMm: 6.0,
    layerDepth: 5,
    points: [
      [0.028, 1.638, 0.016],
      [0.030, 1.638, 0.002],
      [0.028, 1.636, -0.010],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Direct 'go' and indirect 'brake' striatopallidal gating loops",
    whatItDoes:
      "Serves as the primary motor input hub of the basal ganglia—receiving commands from the sensorimotor cortex to reinforce desired voluntary movements, dampen competing background twitches, and store automatic movement routines like typing or walking.",
    pathwaySummary:
      "Rounded shell-shaped nucleus tucked lateral to the globus pallidus and just medial to the external capsule and insular cortex on the left side. Together with the globus pallidus it forms the wedge-shaped lentiform nucleus.",
    connectedTo: ["organ-brain", "cns-caudate-nucleus-left", "cns-globus-pallidus", "cns-substantia-nigra", "cns-insula-cortex"],
    clinicalRelevance:
      "The putamen is the single most common location for hypertensive intracerebral hemorrhage (deep brain bleed from fragile lenticulostriate arteries), rapidly compressing the nearby internal capsule to cause sudden contralateral weakness. Dopamine loss in the putamen drives the slowness and stiffness of Parkinson's disease.",
    funFact:
      "Even though it handles mostly motor routines, the putamen also fires strongly during learned rewards and musical rhythm synchronization.",
    researchSectionId: "central-nervous-architecture",
    researchKey: "anatomy-cns-putamen",
    histology: "Dense GABAergic medium spiny neurons interspersed with cholinergic interneurons forming the outer shell of the lentiform nucleus.",
    biologyTopics: ["Motor Execution", "Direct/Indirect Pathways", "Parkinson's Circuit", "Lenticulostriate Bleeds"],
    bloodSupply: "Lateral lenticulostriate branches of the middle cerebral artery (M1 segment)",
    sources: [
      { title: "Neuroanatomy, Putamen", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK542170/" },
      { title: "Anatomy and Physiology 2e — 13.2 The Central Nervous System", publisher: "OpenStax", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/13-2-the-central-nervous-system" },
    ],
  },
  {
    id: "cns-putamen-right",
    name: "Right Putamen",
    latinName: "Putamen dextrum",
    system: "cns",
    subsystem: "Basal Ganglia",
    region: "head_neck",
    color: "#f59e0b",
    radiusMm: 6.0,
    layerDepth: 5,
    points: [
      [-0.028, 1.638, 0.016],
      [-0.030, 1.638, 0.002],
      [-0.028, 1.636, -0.010],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Direct 'go' and indirect 'brake' striatopallidal gating loops",
    whatItDoes:
      "Receives sensorimotor cortical plans for the left side of the body, regulating force, timing, and automatic motor habits through reciprocal loops with the globus pallidus, substantia nigra, and thalamus.",
    pathwaySummary:
      "Sits deep inside the right cerebral hemisphere between the external capsule laterally and the right globus pallidus medially, paired functionally with the right caudate as the right dorsal striatum.",
    connectedTo: ["organ-brain", "cns-caudate-nucleus-right", "cns-globus-pallidus", "cns-substantia-nigra"],
    clinicalRelevance:
      "Vulnerable to chronic high blood pressure causing Charcot–Bouchard microaneurysms and deep putaminal bleeds, as well as toxin/metabolic injury (such as methanol toxicity or Wilson's disease).",
    funFact:
      "The word 'putamen' is Latin for 'shell' or 'husk'—because it forms a curved outer cap around the paler globus pallidus sitting just inside it.",
    researchSectionId: "central-nervous-architecture",
    researchKey: "anatomy-cns-putamen",
    histology: "Striatal medium spiny neurons receiving dense nigrostriatal dopamine and corticostriatal glutamate.",
    biologyTopics: ["Motor Regulation", "Lentiform Nucleus", "Movement Disorders", "Dopamine Pathways"],
    bloodSupply: "Lateral lenticulostriate branches of the right middle cerebral artery",
    sources: [
      { title: "Neuroanatomy, Putamen", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK542170/" },
      { title: "Anatomy and Physiology 2e — 13.2 The Central Nervous System", publisher: "OpenStax", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/13-2-the-central-nervous-system" },
    ],
  },
  {
    id: "cns-globus-pallidus",
    name: "Globus Pallidus (GPe & GPi)",
    latinName: "Globus pallidus (externus et internus)",
    system: "cns",
    subsystem: "Basal Ganglia",
    region: "head_neck",
    color: "#fde047",
    radiusMm: 5.0,
    layerDepth: 5,
    points: [
      [-0.020, 1.637, 0.002],
      [-0.012, 1.638, 0.004],
      [0.012, 1.638, 0.004],
      [0.020, 1.637, 0.002],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "High-frequency tonic GABAergic inhibition (~60–80 Hz baseline firing)",
    whatItDoes:
      "Acts as the chief output brake of the basal ganglia. Its internal segment (GPi) continuously fires inhibitory GABA signals to hold the thalamus in check until a chosen movement briefly pauses that brake to let the motor cortex fire smoothly.",
    pathwaySummary:
      "Paired triangular wedge sitting directly medial to each putamen and lateral to the posterior limb of the internal capsule. Projects via the ansa lenticularis and lenticular fasciculus to the ventral anterior and ventral lateral (VA/VL) thalamic nuclei.",
    connectedTo: ["organ-brain", "cns-putamen-left", "cns-putamen-right", "cns-thalamus-left", "cns-thalamus-right", "cns-substantia-nigra"],
    clinicalRelevance:
      "Deep-brain stimulation (DBS) targeting the internal globus pallidus (GPi) is a proven surgical therapy for dystonia and advanced Parkinson's dyskinesias. The globus pallidus is also distinctively susceptible to symmetric injury from severe carbon monoxide poisoning.",
    funFact:
      "It earns its name—literally 'pale globe'—because so many heavily myelinated white axons weave through it that it looks noticeably paler than the darker putamen right beside it.",
    researchSectionId: "central-nervous-architecture",
    researchKey: "anatomy-cns-globus-pallidus",
    histology: "Large tonically active GABAergic projection neurons embedded in dense myelinated striatopallidal and pallidothalamic fiber sheets.",
    biologyTopics: ["Basal Ganglia Output", "GABAergic Inhibition", "Deep Brain Stimulation", "Dystonia", "Carbon Monoxide Vulnerability"],
    bloodSupply: "Anterior choroidal artery and medial lenticulostriate branches of MCA",
    sources: [
      { title: "Neuroanatomy, Globus Pallidus", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK557755/" },
      { title: "Brain Basics: Know Your Brain", publisher: "NINDS (NIH)", url: "https://www.ninds.nih.gov/health-information/public-education/brain-basics/brain-basics-know-your-brain" },
    ],
  },
  {
    id: "cns-substantia-nigra",
    name: "Substantia Nigra",
    latinName: "Substantia nigra",
    system: "cns",
    subsystem: "Basal Ganglia & Midbrain",
    region: "head_neck",
    color: "#d97706",
    radiusMm: 4.5,
    layerDepth: 5,
    points: [
      [-0.012, 1.616, -0.008],
      [-0.006, 1.616, -0.007],
      [0.006, 1.616, -0.007],
      [0.012, 1.616, -0.008],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Tonic nigrostriatal dopamine release (3–8 Hz pacemaker spikes) modulating movement initiation",
    whatItDoes:
      "Produces the brain's primary motor dopamine supply inside its pars compacta (SNc)—simultaneously accelerating the 'go' pathway and quieting the 'brake' pathway in the striatum so movement feels fluid and effortless. Its pars reticulata (SNr) partners with the GPi to regulate eye saccades and motor output.",
    pathwaySummary:
      "Paired crescent bands nestled between the anterior cerebral peduncles and the dorsal tegmentum inside the midbrain. Ascending nigrostriatal axons sweep directly upward to innervate the caudate and putamen bilaterally.",
    connectedTo: ["cns-brainstem-midbrain", "cns-caudate-nucleus-left", "cns-putamen-left", "cns-globus-pallidus"],
    clinicalRelevance:
      "Loss of roughly 60–80% of pigmented dopamine neurons in the pars compacta produces classic Parkinson's disease—resting tremor, cogwheel rigidity, bradykinesia (slow movement), and postural instability. Levodopa replenishes dopamine chemically across this pathway.",
    funFact:
      "Neuromelanin—a dark pigment byproduct of dopamine synthesis—gives the substantia nigra its striking black crescent appearance on brain slices, which visibly fades in Parkinson's disease.",
    researchSectionId: "central-nervous-architecture",
    researchKey: "anatomy-cns-substantia-nigra",
    histology: "Pars compacta packed with neuromelanin-rich dopaminergic neurons; pars reticulata composed of GABAergic projection neurons.",
    biologyTopics: ["Dopamine Synthesis", "Nigrostriatal Pathway", "Parkinson's Disease", "Neuromelanin", "Motor Initiation"],
    bloodSupply: "Paramedian and peduncular perforating branches of the posterior cerebral and basilar arteries",
    sources: [
      { title: "Neuroanatomy, Substantia Nigra", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK536995/" },
      { title: "Parkinson's Disease", publisher: "NINDS (NIH)", url: "https://www.ninds.nih.gov/health-information/disorders/parkinsons-disease" },
    ],
  },
  {
    id: "cns-corpus-callosum",
    name: "Corpus Callosum",
    latinName: "Corpus callosum",
    system: "cns",
    subsystem: "White Matter Tracts",
    region: "head_neck",
    color: "#fde047",
    radiusMm: 7.5,
    layerDepth: 5,
    organShape: {
      kind: "corpus_callosum",
      center: [0.0, 1.656, 0.002],
      scale: [0.032, 0.020, 0.044],
    },
    points: [
      [0.0, 1.646, 0.036],
      [0.0, 1.662, 0.024],
      [0.0, 1.666, 0.002],
      [0.0, 1.660, -0.020],
      [0.0, 1.646, -0.034],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "50–100 m/s across ~200 million myelinated interhemispheric axons (~4–15 ms left-to-right transfer)",
    whatItDoes:
      "Forms the brain's largest white-matter superhighway, stitching the left and right cerebral hemispheres together so language, vision, touch, memory, and bimanual coordination operate as one unified mind.",
    pathwaySummary:
      "Spans the midline floor of the longitudinal fissure directly above the lateral ventricles and beneath the cingulate gyrus—divided front-to-back into four named parts: rostrum, genu (linking frontal lobes), body (parietal/motor/temporal), and thick splenium (linking visual occipital lobes).",
    connectedTo: ["organ-brain", "cns-cerebrum-frontal", "cns-cerebrum-parietal", "cns-cerebrum-occipital", "cns-cingulate-gyrus", "cns-ventricles-lateral"],
    clinicalRelevance:
      "Rarely severed surgically (corpus callosotomy) to stop life-threatening drop seizures, producing classic 'split-brain' findings where each hemisphere processes information independently. Infarction or tumor crossing the splenium causes rare disconnection syndromes such as alexia without agraphia (able to write, unable to read).",
    funFact:
      "Packing roughly 200 to 250 million axons—more than twice the number in both optic nerves combined—the corpus callosum keeps left- and right-hand actions like playing piano synchronized to the millisecond.",
    researchSectionId: "central-nervous-architecture",
    researchKey: "anatomy-cns-corpus-callosum",
    histology: "Compact transverse sheets of heavily myelinated commissural axons wrapped by oligodendrocytes and fibrous astrocytes.",
    biologyTopics: ["Interhemispheric Integration", "Commissural Fibers", "Split-Brain Physiology", "Myelination"],
    bloodSupply: "Anterior cerebral artery (pericallosal branch) and posterior cerebral artery (splenium)",
    sources: [
      { title: "Neuroanatomy, Corpus Callosum", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK448209/" },
      { title: "Anatomy and Physiology 2e — 13.2 The Central Nervous System", publisher: "OpenStax", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/13-2-the-central-nervous-system" },
    ],
  },
  {
    id: "cns-internal-capsule",
    name: "Internal Capsule",
    latinName: "Capsula interna",
    system: "cns",
    subsystem: "White Matter Projection Tracts",
    region: "head_neck",
    color: "#fde047",
    radiusMm: 5.5,
    layerDepth: 5,
    points: [
      [0.018, 1.662, 0.016],
      [0.016, 1.646, 0.004],
      [0.014, 1.630, -0.006],
      [0.010, 1.616, -0.008],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "60–120 m/s in densely packed corticospinal, corticobulbar, and thalamocortical fibers",
    whatItDoes:
      "Funneling almost every ascending sensory signal and descending voluntary motor command through a remarkably tight V-shaped bottleneck, the internal capsule links the entire cerebral cortex cleanly with the thalamus, basal ganglia, brainstem, and spinal cord.",
    pathwaySummary:
      "Wedges deeply between the caudate/thalamus medially and the lentiform nucleus (putamen/globus pallidus) laterally (left +X tract visualized). Consists of an anterior limb (frontopontine/thalamic), genu (face corticobulbar motor), and posterior limb (arm/leg corticospinal motor & sensory radiations).",
    connectedTo: ["organ-brain", "cns-thalamus-left", "cns-caudate-nucleus-left", "cns-putamen-left", "cns-brainstem-midbrain", "cns-cerebrum-frontal"],
    clinicalRelevance:
      "Because all motor axons for the entire opposite half of the body squeeze through a strip only millimeters wide, a tiny lacunar stroke in the posterior limb produces dramatic 'pure motor hemiparesis'—equal weakness of the contralateral face, arm, and leg.",
    funFact:
      "Think of the internal capsule as the neck of a funnel: broad fanning highways across the upper hemisphere (corona radiata) squeeze down through this single narrow corridor before dropping into the brainstem.",
    researchSectionId: "central-nervous-architecture",
    researchKey: "anatomy-cns-internal-capsule",
    histology: "Heavily myelinated longitudinal projection axons bundled tightly with oligodendrocyte rows and penetrating end-arterioles.",
    biologyTopics: ["Corticospinal Tract", "Somatotopic Packing", "Lacunar Stroke", "Corona Radiata"],
    bloodSupply: "Lenticulostriate branches of MCA, recurrent artery of Heubner (ACA), and anterior choroidal artery",
    sources: [
      { title: "Neuroanatomy, Internal Capsule", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK542181/" },
      { title: "Anatomy and Physiology 2e — 14.3 Motor Responses", publisher: "OpenStax", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/14-3-motor-responses" },
    ],
  },
  {
    id: "cns-ventricles-lateral",
    name: "Lateral Ventricles & Choroid Plexus",
    latinName: "Ventriculi laterales et plexus choroideus",
    system: "cns",
    subsystem: "Ventricular System & CSF",
    region: "head_neck",
    color: "#38bdf8",
    radiusMm: 6.5,
    layerDepth: 5,
    organShape: {
      kind: "ventricles",
      center: [0.0, 1.626, -0.006],
      scale: [0.034, 0.056, 0.048],
    },
    points: [
      [0.012, 1.652, 0.032],
      [0.014, 1.658, 0.004],
      [0.018, 1.650, -0.024],
      [0.024, 1.632, -0.022],
      [0.024, 1.616, 0.006],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "CSF generated ~500 mL/day (~0.35 mL/min); total volume ~150 mL recycled ~3× daily",
    whatItDoes:
      "Forms the paired C-shaped fluid reservoirs inside the cerebral hemispheres whose ribbon-like choroid plexus tissue manufactures crystal-clear cerebrospinal fluid (CSF)—buoying the brain so it weighs only ~50 g functionally, cushioning impacts, and washing away metabolic waste.",
    pathwaySummary:
      "Each hemisphere contains one lateral ventricle (frontal horn, body, occipital horn, temporal horn; left +X arch shown) draining through the narrow interventricular foramen (of Monro) directly into the midline third ventricle.",
    connectedTo: ["organ-brain", "cns-ventricle-third", "cns-corpus-callosum", "cns-hippocampus-left", "cns-caudate-nucleus-left"],
    clinicalRelevance:
      "Enlargement of the lateral ventricles signals either blocked CSF outflow (obstructive hydrocephalus), poor reabsorption (normal-pressure hydrocephalus: gait trouble, memory decline, urinary urgency), or shrinking surrounding brain tissue (atrophy).",
    funFact:
      "Without the buoyant upward lift of CSF produced in these chambers, the weight of your brain would crush its own soft blood vessels and brainstem against the skull floor.",
    researchSectionId: "central-nervous-architecture",
    researchKey: "anatomy-cns-lateral-ventricles",
    histology: "Ependymal cuboidal ciliated epithelial lining with specialized vascular choroid plexus fronds containing fenestrated capillaries and tight-junction epithelial cells.",
    biologyTopics: ["CSF Production", "Blood-CSF Barrier", "Hydrocephalus", "Brain Buoyancy", "Glymphatic Clearance"],
    bloodSupply: "Anterior choroidal artery and medial/lateral posterior choroidal arteries",
    sources: [
      { title: "13.2 The Central Nervous System", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/13-2-the-central-nervous-system" },
      { title: "Anatomy and Physiology 2e — 13.3 Circulation and the Central Nervous System", publisher: "OpenStax", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/13-3-circulation-and-the-central-nervous-system" },
    ],
  },
  {
    id: "cns-ventricle-third",
    name: "Third Ventricle & Cerebral Aqueduct",
    latinName: "Ventriculus tertius et aqueductus mesencephali",
    system: "cns",
    subsystem: "Ventricular System & CSF",
    region: "head_neck",
    color: "#38bdf8",
    radiusMm: 4.0,
    layerDepth: 5,
    points: [
      [0.0, 1.644, 0.012],
      [0.0, 1.636, 0.000],
      [0.0, 1.624, -0.010],
      [0.0, 1.608, -0.016],
      [0.0, 1.594, -0.022],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Continuous pulsatile CSF flow synchronized with arterial systole down into the fourth ventricle",
    whatItDoes:
      "Forms the narrow midline CSF chamber sandwiched right between the left and right thalami above the hypothalamus, channeling CSF downward through the pencil-thin cerebral aqueduct (of Sylvius) across the midbrain into the fourth ventricle.",
    pathwaySummary:
      "Receives CSF from both lateral ventricles via the foramina of Monro, carries choroid plexus along its roof, and funnels posteriorly and inferiorly through the ~1.5 cm cerebral aqueduct inside the midbrain.",
    connectedTo: ["cns-ventricles-lateral", "cns-ventricle-fourth", "cns-thalamus-left", "cns-thalamus-right", "cns-hypothalamus", "cns-brainstem-midbrain"],
    clinicalRelevance:
      "Because the cerebral aqueduct is only ~1–2 mm wide, scarring, congenital narrowing, or a small nearby tumor can completely dam CSF flow above it, causing rapid, life-threatening non-communicating (obstructive) hydrocephalus.",
    funFact:
      "The entire ~500 mL of fresh CSF your brain makes every day has to squeeze single-file through a channel barely wider than a piece of spaghetti right through the heart of the midbrain.",
    researchSectionId: "central-nervous-architecture",
    researchKey: "anatomy-cns-third-ventricle",
    histology: "Slit-like diencephalic cavity lined by ciliated ependyma and specialized tanycytes along the hypothalamic floor.",
    biologyTopics: ["CSF Circulation", "Aqueductal Stenosis", "Obstructive Hydrocephalus", "Circumventricular Organs"],
    bloodSupply: "Medial posterior choroidal artery and posterior cerebral perforators",
    sources: [
      { title: "13.2 The Central Nervous System", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/13-2-the-central-nervous-system" },
      { title: "Anatomy and Physiology 2e — 13.3 Circulation and the Central Nervous System", publisher: "OpenStax", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/13-3-circulation-and-the-central-nervous-system" },
    ],
  },
  {
    id: "cns-ventricle-fourth",
    name: "Fourth Ventricle",
    latinName: "Ventriculus quartus",
    system: "cns",
    subsystem: "Ventricular System & CSF",
    region: "head_neck",
    color: "#38bdf8",
    radiusMm: 4.8,
    layerDepth: 5,
    points: [
      [0.0, 1.594, -0.022],
      [0.0, 1.586, -0.028],
      [0.0, 1.576, -0.033],
      [0.0, 1.564, -0.038],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Exits via 3 foramina (2 lateral Luschka, 1 midline Magendie) into subarachnoid cisterns",
    whatItDoes:
      "Diamond-shaped CSF cavity tucked between the brainstem (pons and medulla) in front and the cerebellum behind. Releases freshly made CSF out into the subarachnoid space surrounding the entire brain and spinal cord while housing the chemoreceptor vomiting trigger zone (area postrema) along its lower floor.",
    pathwaySummary:
      "Receives fluid from the cerebral aqueduct above, continues into the tiny central canal of the spinal cord below, and vents CSF outward through the paired lateral apertures (foramina of Luschka) and single midline aperture (foramen of Magendie).",
    connectedTo: ["cns-ventricle-third", "cns-brainstem-pons", "cns-brainstem-medulla", "cns-cerebellum", "cns-meninges-arachnoid"],
    clinicalRelevance:
      "Posterior fossa tumors (such as medulloblastoma or ependymoma in children) or cerebellar hemorrhage can rapidly block or compress the fourth ventricle, triggering sudden headaches, vomiting, and acute hydrocephalus.",
    funFact:
      "The tiny 'area postrema' on the floor of the fourth ventricle intentionally lacks the usual tight blood-brain barrier so it can sample the bloodstream directly for toxins and trigger protective nausea if needed.",
    researchSectionId: "central-nervous-architecture",
    researchKey: "anatomy-cns-fourth-ventricle",
    histology: "Ependyma-lined rhombencephalic chamber with vascular choroid plexus projecting across its lower roof.",
    biologyTopics: ["CSF Exit Apertures", "Area Postrema", "Posterior Fossa", "Hydrocephalus"],
    bloodSupply: "Posterior inferior cerebellar artery (PICA) and anterior inferior cerebellar artery (AICA)",
    sources: [
      { title: "Neuroanatomy, Fourth Ventricle", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK546577/" },
      { title: "Anatomy and Physiology 2e — 13.3 Circulation and the Central Nervous System", publisher: "OpenStax", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/13-3-circulation-and-the-central-nervous-system" },
    ],
  },
  {
    id: "cns-meninges-dura",
    name: "Dura Mater (Falx Cerebri & Tentorium)",
    latinName: "Dura mater encephali et spinalis",
    system: "cns",
    subsystem: "Meninges & Protective Layers",
    region: "head_neck",
    color: "#94a3b8",
    radiusMm: 3.5,
    layerDepth: 4,
    points: [
      [0.0, 1.640, 0.068],
      [0.0, 1.694, 0.040],
      [0.0, 1.714, -0.008],
      [0.0, 1.682, -0.058],
      [0.0, 1.612, -0.072],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Static structural barrier; dural folds partition cranial vault and house venous sinuses",
    whatItDoes:
      "The toughest, outermost leathery membrane protecting the brain and spinal cord. Its outer layer lines the skull bone directly, while its inner meningeal layer folds inward as rigid baffles—the falx cerebri between the cerebral hemispheres and the tentorium cerebelli over the cerebellum—to prevent the brain from sloshing sideways and to enclose the dural venous sinuses.",
    pathwaySummary:
      "Lines the entire cranial vault and descends inside the vertebral canal as the spinal dural sac ending at S2, forming protective sleeves around emerging nerve roots.",
    connectedTo: ["organ-brain", "vein-sinus-superior-sagittal", "cns-meninges-arachnoid", "cns-cn5-trigeminal"],
    clinicalRelevance:
      "Tearing the middle meningeal artery between skull bone and dura creates a lens-shaped epidural hematoma (classic trauma emergency with a 'lucid interval'). Stretching pain-sensitive dural nerve endings (CN V) is also a major source of headache.",
    funFact:
      "The brain tissue itself has zero pain receptors—so when a headache throbs, you are largely feeling pain sensors inside the tough dura mater and its blood vessels reacting to pressure or inflammation.",
    researchSectionId: "central-nervous-architecture",
    researchKey: "anatomy-cns-dura-mater",
    histology: "Dense irregular collagenous connective tissue arranged in two fused cranial layers (periosteal and meningeal) separating at dural venous sinuses.",
    biologyTopics: ["Cranial Protection", "Dural Folds", "Epidural Space", "Headache Innervation"],
    bloodSupply: "Middle meningeal artery (maxillary branch of ECA) and smaller anterior/posterior meningeal vessels",
    innervation: "Trigeminal nerve (CN V1–V3), vagus nerve (CN X), and upper cervical nerves (C1–C3)",
    sources: [
      { title: "Anatomy, Head and Neck, Dura Mater", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK545301/" },
      { title: "Anatomy and Physiology 2e — 13.3 Circulation and the Central Nervous System", publisher: "OpenStax", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/13-3-circulation-and-the-central-nervous-system" },
    ],
  },
  {
    id: "cns-meninges-arachnoid",
    name: "Arachnoid Mater & Subarachnoid Space",
    latinName: "Arachnoidea mater et spatium subarachnoideum",
    system: "cns",
    subsystem: "Meninges & Protective Layers",
    region: "head_neck",
    color: "#7dd3fc",
    radiusMm: 2.8,
    layerDepth: 4,
    points: [
      [0.018, 1.638, 0.064],
      [0.022, 1.690, 0.036],
      [0.022, 1.710, -0.010],
      [0.018, 1.674, -0.056],
      [0.012, 1.608, -0.066],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Continuous CSF bath cushioned by spiderweb collagen trabeculae; reabsorbed via arachnoid villi",
    whatItDoes:
      "The delicate middle meningeal layer bridging over the brain's folds. Beneath it sits the CSF-filled subarachnoid space—home to the brain's main surface arteries, bridging veins, and pressure-relieving arachnoid granulations that return spent CSF directly into the superior sagittal venous sinus.",
    pathwaySummary:
      "Hugs the inner surface of the dura mater around the entire brain and down to S2 around the cauda equina, widening at the skull base into protective CSF cisterns (including the lumbar cistern tapped during spinal taps).",
    connectedTo: ["cns-meninges-dura", "cns-meninges-pia", "vein-sinus-superior-sagittal", "cns-ventricle-fourth", "art-circle-willis"],
    clinicalRelevance:
      "Ruptured cerebral aneurysms bleed directly into this space, causing a subarachnoid hemorrhage ('worst headache of my life'). Tearing fragile bridging veins traversing the arachnoid causes a crescent-shaped subdural hematoma, especially in older adults.",
    funFact:
      "The delicate translucent threads stretching across the subarachnoid space reminded early anatomists of a spider's web—hence 'arachnoid' (from Greek 'arachne', spider).",
    researchSectionId: "central-nervous-architecture",
    researchKey: "anatomy-cns-arachnoid-mater",
    histology: "Avascular thin fibroblast-mesothelial barrier with collagen trabeculae spanning the CSF-filled subarachnoid space and one-way arachnoid villi.",
    biologyTopics: ["Subarachnoid Hemorrhage", "CSF Reabsorption", "Arachnoid Granulations", "Lumbar Cistern"],
    bloodSupply: "Avascular membrane nourished by CSF diffusion and adjacent pial/dural vessels",
    sources: [
      { title: "Anatomy, Head and Neck, Subarachnoid Space", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK557521/" },
      { title: "Anatomy and Physiology 2e — 13.3 Circulation and the Central Nervous System", publisher: "OpenStax", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/13-3-circulation-and-the-central-nervous-system" },
    ],
  },
  {
    id: "cns-meninges-pia",
    name: "Pia Mater",
    latinName: "Pia mater encephali et spinalis",
    system: "cns",
    subsystem: "Meninges & Protective Layers",
    region: "head_neck",
    color: "#fda4af",
    radiusMm: 2.2,
    layerDepth: 5,
    points: [
      [0.026, 1.634, 0.056],
      [0.030, 1.682, 0.030],
      [0.030, 1.700, -0.012],
      [0.026, 1.666, -0.048],
      [0.016, 1.600, -0.058],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Perivascular Virchow–Robin spaces support glymphatic fluid exchange around cortical arterioles",
    whatItDoes:
      "The paper-thin, tightly adherent innermost membrane hugging every single ridge and groove (gyrus and sulcus) of the brain and spinal cord. Carries fine blood vessels into neural tissue and anchors the spinal cord side-to-side via sawtooth denticulate ligaments.",
    pathwaySummary:
      "Clings microscopically to the brain's outer astrocyte end-feet (glia limitans), dives into every cortical sulcus, extends along entering arterioles, and continues off the tip of the spinal cord as the slender filum terminale.",
    connectedTo: ["organ-brain", "cns-meninges-arachnoid", "cns-spinal-sacral-coccygeal"],
    clinicalRelevance:
      "Forms part of the blood-brain/pia interface keeping CSF and immune cells regulated. Leptomeningeal infection (meningitis) or tumor spread inflames the pia and arachnoid together, causing fever, stiff neck, and light sensitivity.",
    funFact:
      "'Pia mater' translates from Latin as 'tender mother' because it gently wraps every delicate fold of brain tissue like a tight silk glove.",
    researchSectionId: "central-nervous-architecture",
    researchKey: "anatomy-cns-pia-mater",
    histology: "Thin vascularized sheet of flattened pial fibroblasts, fine elastic/collagen fibers, and adjacent astrocyte glia limitans.",
    biologyTopics: ["Blood-Brain Interface", "Glymphatic System", "Denticulate Ligaments", "Meningitis"],
    bloodSupply: "Cortical pial arterial plexus and spinal radicular branches",
    sources: [
      { title: "Anatomy, Head and Neck, Meninges", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK539882/" },
      { title: "Anatomy and Physiology 2e — 13.3 Circulation and the Central Nervous System", publisher: "OpenStax", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/13-3-circulation-and-the-central-nervous-system" },
    ],
  },
  {
    id: "cns-cerebellar-vermis",
    name: "Cerebellar Vermis",
    latinName: "Vermis cerebelli",
    system: "cns",
    subsystem: "Hindbrain / Motor Coordination",
    region: "head_neck",
    color: "#d97706",
    radiusMm: 6.0,
    layerDepth: 5,
    points: [
      [0.0, 1.598, -0.044],
      [0.0, 1.594, -0.056],
      [0.0, 1.582, -0.058],
      [0.0, 1.572, -0.048],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "50–100 Hz Purkinje inhibitory calibration along spinocerebellar midline posture tracts",
    whatItDoes:
      "The narrow midline strip bridging the left and right cerebellar hemispheres—dedicated to upright balance, trunk and core posture, head stabilization, and steady straight-line walking.",
    pathwaySummary:
      "Runs anteroposteriorly between the two cerebellar hemispheres directly behind the fourth ventricle, receiving proprioceptive trunk maps from the spinocerebellar tracts and balance cues from CN VIII.",
    connectedTo: ["cns-cerebellum", "cns-ventricle-fourth", "cns-cn8-vestibulocochlear", "cns-brainstem-medulla"],
    clinicalRelevance:
      "Midline vermian degeneration (classic in chronic alcohol toxicity or thiamine deficiency) causes severe wide-based truncal ataxia—difficulty sitting upright or walking heel-to-toe even when arm coordination stays fairly normal.",
    funFact:
      "'Vermis' is Latin for 'worm'—early anatomists named it after the finely ringed, caterpillar-like horizontal ridges running straight down the center of the cerebellum.",
    researchSectionId: "central-nervous-architecture",
    researchKey: "anatomy-cns-cerebellar-vermis",
    histology: "Three-layered cerebellar cortex (molecular, Purkinje, granular) draped over deep fastigial nucleus white matter.",
    biologyTopics: ["Truncal Posture", "Vestibulocerebellum", "Spinocerebellar Input", "Ataxia"],
    bloodSupply: "Superior cerebellar artery (SCA) and posterior inferior cerebellar artery (PICA)",
    sources: [
      { title: "Neuroanatomy, Cerebellum", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK538167/" },
      { title: "Anatomy and Physiology 2e — 13.2 The Central Nervous System", publisher: "OpenStax", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/13-2-the-central-nervous-system" },
    ],
  },
  {
    id: "cns-spinal-sacral-coccygeal",
    name: "Sacral & Coccygeal Cord / Filum Terminale",
    latinName: "Pars sacralis et coccygea medullae spinalis / filum terminale",
    system: "cns",
    subsystem: "Spinal Cord",
    region: "abdomen_pelvis",
    color: "#f59e0b",
    radiusMm: 3.0,
    layerDepth: 5,
    points: [
      [0.0, 1.040, -0.056],
      [0.0, 0.990, -0.055],
      [0.0, 0.940, -0.058],
      [0.0, 0.892, -0.062],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Parasympathetic S2–S4 pelvic outflow (~2–12 m/s); fibrous filum anchors cord tip downward",
    whatItDoes:
      "Houses the S2–S4 parasympathetic reflex centers controlling bladder emptying, bowel function, and sexual reflexes, then tapers into the filum terminale—a thin, silvery fibrous tether anchoring the spinal cord cleanly down to the tailbone.",
    pathwaySummary:
      "Originates anatomically within the conus medullaris (ending at L1–L2), sends S1–Co1 nerve roots straight through the cauda equina, and continues as the thin midline filum terminale attaching to the back of the coccyx.",
    connectedTo: ["cns-spinal-lumbar", "cns-cauda-equina", "cns-meninges-pia", "ans-pelvic-splanchnic-nerves", "pns-pudendal-nerve", "bone-coccyx"],
    clinicalRelevance:
      "A thickened or abnormally inelastic filum terminale can produce tethered cord syndrome—stretching the lower spinal cord during growth and causing progressive leg weakness, back pain, and bladder dysfunction.",
    funFact:
      "Even though the solid spinal cord stopped growing upward near your lower ribcage, this delicate elastic cord-like anchor runs all the way down through the fluid sac to gently hold the cord centered in your tailbone.",
    researchSectionId: "spinal-cord-and-reflexes",
    researchKey: "anatomy-cns-sacral-filum-terminale",
    histology: "Lower cord gray horn holding S2–S4 preganglionic neurons transitioning into pia-derived fibroelastic collagen tether with scattered ependymal remnants.",
    biologyTopics: ["Micturition Reflex", "Sacral Parasympathetics", "Tethered Cord", "Conus Medullaris"],
    bloodSupply: "Anterior/posterior spinal arteries augmented by lateral sacral radicular branches",
    sources: [
      { title: "13.2 The Central Nervous System", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/13-2-the-central-nervous-system" },
      { title: "Cauda Equina and Conus Medullaris Syndromes", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK537200/" },
    ],
  },
  // ─── Special Senses — Bilateral Eye Anatomy (16 structures) ───
  {
    id: "cns-eye-cornea-left",
    name: "Left Cornea",
    latinName: "Cornea sinistra",
    system: "cns",
    subsystem: "Special Senses — Visual",
    region: "head_neck",
    color: "#bae6fd",
    radiusMm: 4.5,
    layerDepth: 4,
    points: [
      [0.026, 1.624, 0.082],
      [0.032, 1.628, 0.085],
      [0.038, 1.624, 0.082],
      [0.032, 1.620, 0.085],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Provides ~43 diopters (~65–75%) of the eye's total optical focusing power; zero blood vessels for clarity",
    whatItDoes:
      "Forms the crystal-clear, dome-shaped front window of the left eye—bending incoming light sharply toward the pupil while acting as a tough, hypersensitive shield against dust, microbes, and drying.",
    pathwaySummary:
      "Spans the anterior one-sixth of the left eyeball directly continuous with the white sclera at the limbus, bathed anteriorly by the tear film and nourished posteriorly by aqueous humor.",
    connectedTo: ["cns-eye-sclera-choroid-left", "cns-eye-iris-pupil-left", "cns-eye-lacrimal-gland-left", "cns-cn5-trigeminal"],
    clinicalRelevance:
      "Because it has the highest sensory nerve density of any surface tissue in the body (CN V1), even a microscopic corneal abrasion causes intense pain, tearing, and light sensitivity. Laser eye surgery (LASIK/PRK) reshapes the corneal stroma to correct focus.",
    funFact:
      "The cornea contains zero blood vessels so nothing obscures your vision—instead, it breathes oxygen straight out of the open air dissolved through your tears!",
    researchSectionId: "special-senses-visual",
    researchKey: "anatomy-cns-eye-cornea",
    histology: "Five layered avascular tissue: non-keratinized stratified squamous epithelium, Bowman's layer, orthogonally arranged collagen stroma (lamellae), Descemet's membrane, and Na+/K+-ATPase pump endothelium.",
    biologyTopics: ["Refraction", "Avascular Transparency", "Corneal Blink Reflex", "Stem Cell Limbus", "LASIK"],
    bloodSupply: "Avascular; nourished by tear film oxygen, aqueous humor diffusion, and perilimbal capillary arcade",
    innervation: "Ophthalmic nerve (CN V1) via long ciliary nerves (sensory afferent for corneal blink reflex)",
    sources: [
      { title: "Anatomy, Head and Neck, Eye Cornea", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK470340/" },
      { title: "How the Eyes Work", publisher: "National Eye Institute (NIH)", url: "https://www.nei.nih.gov/learn-about-eye-health/healthy-vision/how-eyes-work" },
    ],
  },
  {
    id: "cns-eye-cornea-right",
    name: "Right Cornea",
    latinName: "Cornea dextra",
    system: "cns",
    subsystem: "Special Senses — Visual",
    region: "head_neck",
    color: "#bae6fd",
    radiusMm: 4.5,
    layerDepth: 4,
    points: [
      [-0.026, 1.624, 0.082],
      [-0.032, 1.628, 0.085],
      [-0.038, 1.624, 0.082],
      [-0.032, 1.620, 0.085],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Provides ~43 diopters (~65–75%) of the eye's total optical focusing power; zero blood vessels for clarity",
    whatItDoes:
      "Mirrors the left cornea as the clear domed refracting front surface of the right eye—focusing light onto the lens and retina while guarding the anterior chamber.",
    pathwaySummary:
      "Continuous with the right sclera at the corneoscleral limbus, projecting smoothly anteriorly into the palpebral fissure behind the tear film.",
    connectedTo: ["cns-eye-sclera-choroid-right", "cns-eye-iris-pupil-right", "cns-eye-lacrimal-gland-right", "cns-cn5-trigeminal"],
    clinicalRelevance:
      "Uneven corneal curvature produces astigmatism; progressive thinning/cone bulging causes keratoconus. Corneal transplants succeed remarkably often because avascular tissue enjoys immune privilege.",
    funFact:
      "Corneal surface epithelial cells are among the fastest-healing tissues in the entire human body—minor scratches often resurface cleanly within 24 to 48 hours.",
    researchSectionId: "special-senses-visual",
    researchKey: "anatomy-cns-eye-cornea",
    histology: "Five-layer avascular transparent dome with precisely spaced stromal collagen fibrils minimizing light scatter.",
    biologyTopics: ["Astigmatism", "Immune Privilege", "Rapid Epithelial Repair", "Refraction"],
    bloodSupply: "Avascular; limbal vascular loops, tear film, and aqueous humor",
    innervation: "Right ophthalmic division (CN V1) long ciliary sensory fibers",
    sources: [
      { title: "Anatomy, Head and Neck, Eye Cornea", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK470340/" },
      { title: "How the Eyes Work", publisher: "National Eye Institute (NIH)", url: "https://www.nei.nih.gov/learn-about-eye-health/healthy-vision/how-eyes-work" },
    ],
  },
  {
    id: "cns-eye-iris-pupil-left",
    name: "Left Iris & Pupil",
    latinName: "Iris et pupilla sinistra",
    system: "cns",
    subsystem: "Special Senses — Visual",
    region: "head_neck",
    color: "#38bdf8",
    radiusMm: 3.8,
    layerDepth: 4,
    points: [
      [0.027, 1.624, 0.080],
      [0.032, 1.629, 0.080],
      [0.037, 1.624, 0.080],
      [0.032, 1.619, 0.080],
      [0.027, 1.624, 0.080],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Pupil adjusts diameter (~2–8 mm) in ~200–500 ms via autonomic sphincter/dilator smooth muscle",
    whatItDoes:
      "Works just like a camera aperture: the pigmented muscular iris opens and narrows the central pupil opening to control how much light hits the retina—shrinking in bright sun (parasympathetic sphincter) and widening in dim light or excitement (sympathetic dilator).",
    pathwaySummary:
      "Suspended vertically inside the aqueous humor between the cornea in front and crystalline lens behind, attaching peripherally to the left ciliary body.",
    connectedTo: ["cns-eye-cornea-left", "cns-eye-lens-left", "cns-eye-ciliary-body-left", "ans-ganglion-ciliary-left", "ans-ganglion-cervical-sup-left"],
    clinicalRelevance:
      "Unequal pupil sizes (anisocoria) or an unreactive pupil serve as urgent bedside clues for brainstem compression, CN III aneurysm, Horner syndrome, or drug toxicity. Shining light in one eye shrinks BOTH pupils (direct + consensual reflex).",
    funFact:
      "Eye color is controlled almost entirely by melanin density inside the front iris stroma—blue eyes actually contain zero blue pigment; they look blue from Rayleigh light scattering, just like the daytime sky!",
    researchSectionId: "special-senses-visual",
    researchKey: "anatomy-cns-eye-iris-pupil",
    histology: "Vascular connective tissue stroma containing melanocytes, circular sphincter pupillae smooth muscle, radial myoepithelial dilator layer, and dark posterior double pigment epithelium.",
    biologyTopics: ["Pupillary Light Reflex", "Autonomic Balance", "Melanin Scattering", "Camera Aperture Optics"],
    bloodSupply: "Major arterial circle of the iris (anterior and long posterior ciliary arteries)",
    innervation: "Parasympathetic (CN III via ciliary ganglion) constricts; Sympathetic (SCG/T1) dilates",
    sources: [
      { title: "Anatomy, Shoulder and Upper Limb, Forearm Radial Artery", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK546626/" },
      { title: "How the Eyes Work", publisher: "National Eye Institute (NIH)", url: "https://www.nei.nih.gov/learn-about-eye-health/healthy-vision/how-eyes-work" },
    ],
  },
  {
    id: "cns-eye-iris-pupil-right",
    name: "Right Iris & Pupil",
    latinName: "Iris et pupilla dextra",
    system: "cns",
    subsystem: "Special Senses — Visual",
    region: "head_neck",
    color: "#38bdf8",
    radiusMm: 3.8,
    layerDepth: 4,
    points: [
      [-0.027, 1.624, 0.080],
      [-0.032, 1.629, 0.080],
      [-0.037, 1.624, 0.080],
      [-0.032, 1.619, 0.080],
      [-0.027, 1.624, 0.080],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Pupil adjusts diameter (~2–8 mm) in ~200–500 ms via autonomic sphincter/dilator smooth muscle",
    whatItDoes:
      "Mirrors the left iris diaphragm to meter incoming brightness into the right eye, sharpen depth of field during close-up reading, and match pupil size reflexively to the left eye.",
    pathwaySummary:
      "Divides the anterior segment of the right eye into the anterior chamber (front) and posterior chamber (behind), continuously regulating aqueous humor flow toward the trabecular drainage angle.",
    connectedTo: ["cns-eye-cornea-right", "cns-eye-lens-right", "cns-eye-ciliary-body-right", "ans-ganglion-ciliary-right", "ans-ganglion-cervical-sup-right"],
    clinicalRelevance:
      "A swinging-flashlight test comparing right and left pupil constriction quickly detects optic nerve damage (relative afferent pupillary defect / Marcus Gunn pupil). Iris bowing forward can trigger acute angle-closure glaucoma.",
    funFact:
      "Every person's iris crypts, furrows, and collagen patterns are more unique than fingerprints—even identical twins carry completely distinct left and right irises.",
    researchSectionId: "special-senses-visual",
    researchKey: "anatomy-cns-eye-iris-pupil",
    histology: "Anterior pigmented fibrovascular stroma, dual autonomic smooth-muscle effectors, and light-blocking posterior pigmented epithelium.",
    biologyTopics: ["Swinging Flashlight Test", "Angle-Closure Glaucoma", "Biometric Uniqueness", "Depth of Field"],
    bloodSupply: "Right major arterial circle of the iris",
    innervation: "Right parasympathetic CN III (constrict) and sympathetic SCG (dilate)",
    sources: [
      { title: "Anatomy, Shoulder and Upper Limb, Forearm Radial Artery", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK546626/" },
      { title: "How the Eyes Work", publisher: "National Eye Institute (NIH)", url: "https://www.nei.nih.gov/learn-about-eye-health/healthy-vision/how-eyes-work" },
    ],
  },
  {
    id: "cns-eye-lens-left",
    name: "Left Crystalline Lens",
    latinName: "Lens sinistra",
    system: "cns",
    subsystem: "Special Senses — Visual",
    region: "head_neck",
    color: "#e0f2fe",
    radiusMm: 3.6,
    layerDepth: 4,
    points: [
      [0.028, 1.624, 0.077],
      [0.032, 1.626, 0.078],
      [0.036, 1.624, 0.077],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Fine-tunes ~15–30 diopters dynamically during accommodation (~300–500 ms shift)",
    whatItDoes:
      "Provides dynamic fine focus behind the cornea and pupil—flattening to sharpen distant scenery and rounding plumply (accommodation) so close-up text locks crisply onto the fovea.",
    pathwaySummary:
      "Elastic transparent biconvex disc suspended by delicate zonule fibers from the left ciliary body right behind the iris and ahead of the vitreous gel.",
    connectedTo: ["cns-eye-iris-pupil-left", "cns-eye-ciliary-body-left", "cns-eye-retina-macula-left"],
    clinicalRelevance:
      "Clumping of lens crystallin proteins over aging or UV exposure clouds the lens into a cataract—the world's leading treatable cause of blindness. Gradual lens stiffening after age ~40 produces presbyopia (needing reading glasses).",
    funFact:
      "Your lens keeps stacking brand-new microscopic transparent fiber rings around itself like onion layers for your entire life without ever shedding the old ones!",
    researchSectionId: "special-senses-visual",
    researchKey: "anatomy-cns-eye-lens",
    histology: "Avascular encapsulated disc of organelle-free hexagonal lens fiber cells packed densely with α/β/γ-crystallin proteins.",
    biologyTopics: ["Accommodation", "Cataracts", "Presbyopia", "Crystallin Proteins"],
    bloodSupply: "Avascular; nourished solely by surrounding aqueous humor diffusion",
    innervation: "None directly (shaped mechanically via zonules by ciliary muscle)",
    sources: [
      { title: "7.2 The Skull", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-2-the-skull" },
      { title: "Cataracts", publisher: "National Eye Institute (NIH)", url: "https://www.nei.nih.gov/learn-about-eye-health/eye-conditions-and-diseases/cataracts" },
    ],
  },
  {
    id: "cns-eye-lens-right",
    name: "Right Crystalline Lens",
    latinName: "Lens dextra",
    system: "cns",
    subsystem: "Special Senses — Visual",
    region: "head_neck",
    color: "#e0f2fe",
    radiusMm: 3.6,
    layerDepth: 4,
    points: [
      [-0.028, 1.624, 0.077],
      [-0.032, 1.626, 0.078],
      [-0.036, 1.624, 0.077],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Fine-tunes ~15–30 diopters dynamically during accommodation (~300–500 ms shift)",
    whatItDoes:
      "Mirrors the left crystalline lens to dynamically fine-focus incoming light through the right vitreous chamber straight onto the right macula.",
    pathwaySummary:
      "Anchored symmetrically behind the right iris by 360° suspensory zonules (of Zinn) tethered to the right ciliary processes.",
    connectedTo: ["cns-eye-iris-pupil-right", "cns-eye-ciliary-body-right", "cns-eye-retina-macula-right"],
    clinicalRelevance:
      "Marfan syndrome weakens the suspensory zonule fibrillin proteins, causing lenses to drift upward and outward (ectopia lentis). Modern cataract surgery swaps a cloudy lens for a crystal-clear artificial intraocular lens (IOL).",
    funFact:
      "Its interior fiber cells dissolve their own cell nuclei before birth so nothing inside can scatter incoming photons!",
    researchSectionId: "special-senses-visual",
    researchKey: "anatomy-cns-eye-lens",
    histology: "Elastic collagen IV capsule enclosing anterior cuboidal epithelium and densely packed crystallin fiber layers.",
    biologyTopics: ["Zonules of Zinn", "Intraocular Lens", "Ectopia Lentis", "UV Protection"],
    bloodSupply: "Avascular; aqueous humor nutrient exchange",
    innervation: "Indirect mechanical control via ciliary body (CN III parasympathetic)",
    sources: [
      { title: "7.2 The Skull", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-2-the-skull" },
      { title: "How the Eyes Work", publisher: "National Eye Institute (NIH)", url: "https://www.nei.nih.gov/learn-about-eye-health/healthy-vision/how-eyes-work" },
    ],
  },
  {
    id: "cns-eye-ciliary-body-left",
    name: "Left Ciliary Body & Muscle",
    latinName: "Corpus ciliare sinistrum",
    system: "cns",
    subsystem: "Special Senses — Visual",
    region: "head_neck",
    color: "#0ea5e9",
    radiusMm: 3.4,
    layerDepth: 4,
    points: [
      [0.024, 1.624, 0.076],
      [0.032, 1.631, 0.076],
      [0.040, 1.624, 0.076],
      [0.032, 1.617, 0.076],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Manufactures aqueous humor (~2–3 µL/min) maintaining ~10–21 mmHg intraocular pressure",
    whatItDoes:
      "Performs two vital jobs in one muscular ring: its smooth muscle contracts to slacken the zonules so the lens pops rounder for near reading, and its folded ciliary processes continuously secrete the clear aqueous humor nourishing the lens and cornea.",
    pathwaySummary:
      "Forms a complete muscular collar around the inside front rim of the left eyeball directly behind the root of the iris and ahead of the choroid.",
    connectedTo: ["cns-eye-iris-pupil-left", "cns-eye-lens-left", "cns-eye-sclera-choroid-left", "ans-ganglion-ciliary-left"],
    clinicalRelevance:
      "Aqueous humor flows forward past the pupil and drains at the trabecular meshwork; blocked drainage pushes intraocular pressure high and damages the optic nerve (glaucoma). Beta-blocker eye drops slow aqueous production directly here.",
    funFact:
      "Counterintuitively, your lens only gets *rounder* for close-up reading when the ring-shaped ciliary muscle **contracts** inward—taking tension off the tiny guy-wires holding the lens flat!",
    researchSectionId: "special-senses-visual",
    researchKey: "anatomy-cns-eye-ciliary-body",
    histology: "Three-orientation smooth muscle (longitudinal, radial, circular) lined internally by double-layer non-pigmented/pigmented secretory ciliary epithelium.",
    biologyTopics: ["Aqueous Humor", "Intraocular Pressure", "Glaucoma", "Near Accommodation"],
    bloodSupply: "Major arterial circle of iris (anterior and long posterior ciliary arteries)",
    innervation: "Parasympathetic postganglionic fibers from left ciliary ganglion (CN III)",
    sources: [
      { title: "7.2 The Skull", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-2-the-skull" },
      { title: "Glaucoma", publisher: "National Eye Institute (NIH)", url: "https://www.nei.nih.gov/learn-about-eye-health/eye-conditions-and-diseases/glaucoma" },
    ],
  },
  {
    id: "cns-eye-ciliary-body-right",
    name: "Right Ciliary Body & Muscle",
    latinName: "Corpus ciliare dextrum",
    system: "cns",
    subsystem: "Special Senses — Visual",
    region: "head_neck",
    color: "#0ea5e9",
    radiusMm: 3.4,
    layerDepth: 4,
    points: [
      [-0.024, 1.624, 0.076],
      [-0.032, 1.631, 0.076],
      [-0.040, 1.624, 0.076],
      [-0.032, 1.617, 0.076],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Manufactures aqueous humor (~2–3 µL/min) maintaining ~10–21 mmHg intraocular pressure",
    whatItDoes:
      "Mirrors the left ciliary ring to focus the right crystalline lens for reading and pump clear nutrient-rich aqueous humor around the right anterior segment.",
    pathwaySummary:
      "Bridges the base of the right iris anteriorly with the vascular right choroid posteriorly around the entire circumference of the globe.",
    connectedTo: ["cns-eye-iris-pupil-right", "cns-eye-lens-right", "cns-eye-sclera-choroid-right", "ans-ganglion-ciliary-right"],
    clinicalRelevance:
      "Inflammation here (anterior uveitis / iridocyclitis) causes painful eye redness, light sensitivity, and spasm of the ciliary muscle when trying to focus up close.",
    funFact:
      "Every 90 to 100 minutes your ciliary bodies completely replace the clear aqueous fluid filling the front chambers of both eyes!",
    researchSectionId: "special-senses-visual",
    researchKey: "anatomy-cns-eye-ciliary-body",
    histology: "Vascularized uveal smooth muscle ring with pleated secretory ciliary processes forming the blood-aqueous barrier.",
    biologyTopics: ["Blood-Aqueous Barrier", "Uveitis", "Glaucoma Drops", "Lens Focus"],
    bloodSupply: "Right anterior and long posterior ciliary arteries",
    innervation: "Parasympathetic postganglionic fibers from right ciliary ganglion (CN III)",
    sources: [
      { title: "7.2 The Skull", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-2-the-skull" },
      { title: "How the Eyes Work", publisher: "National Eye Institute (NIH)", url: "https://www.nei.nih.gov/learn-about-eye-health/healthy-vision/how-eyes-work" },
    ],
  },
  {
    id: "cns-eye-retina-macula-left",
    name: "Left Retina & Macula (Fovea)",
    latinName: "Retina et macula lutea (fovea centralis) sinistra",
    system: "cns",
    subsystem: "Special Senses — Visual",
    region: "head_neck",
    color: "#fde047",
    radiusMm: 4.6,
    layerDepth: 5,
    points: [
      [0.022, 1.624, 0.068],
      [0.028, 1.624, 0.061],
      [0.032, 1.624, 0.060],
      [0.038, 1.624, 0.062],
      [0.042, 1.624, 0.069],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~126 million photoreceptors (~120M rods, ~6M cones) converting photons into spikes in ~30–50 ms",
    whatItDoes:
      "Actual outpost of the brain lining the back inner cup of the left eye: rods detect dim night motion peripherally, while the central pinhead-sized macula and fovea pack ultra-dense color cones for razor-sharp reading, facial recognition, and daylight acuity.",
    pathwaySummary:
      "Curved neural sheet spanning from the ora serrata anteriorly to the left optic disc posteriorly, funneling ~1.2 million ganglion cell axons into CN II (optic nerve) toward the optic chiasm and occipital visual cortex.",
    connectedTo: ["cns-eye-optic-disc-left", "cns-eye-sclera-choroid-left", "cns-eye-lens-left", "cns-cn2-optic", "cns-cerebrum-occipital"],
    clinicalRelevance:
      "Age-related macular degeneration (AMD) destroys central reading vision while sparing peripheral sight; diabetic retinopathy leaks fragile vessels across the retina; and retinal detachment separates neural photoreceptors from their nourishing pigment/choroid layer (urgent surgical emergency).",
    funFact:
      "Human retinas are wired 'backwards': light actually has to dive straight through clear nerve fibers and blood cells before striking the rods and cones tucked way in the very back!",
    researchSectionId: "special-senses-visual",
    researchKey: "anatomy-cns-eye-retina-macula",
    histology: "Ten distinct laminar layers including outer pigmented epithelium (RPE), rod/cone photoreceptors, bipolar/horizontal/amacrine interneurons, and retinal ganglion cell axon layer.",
    biologyTopics: ["Phototransduction", "Rods vs Cones", "Foveal Acuity", "Macular Degeneration", "Retinal Detachment"],
    bloodSupply: "Inner 2/3 by central retinal artery; outer 1/3 (photoreceptors) by diffusion from choroid (choriocapillaris)",
    innervation: "Specialized CNS neuroepithelium projecting via retinal ganglion axons into CN II",
    sources: [
      { title: "7.2 The Skull", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-2-the-skull" },
      { title: "How the Eyes Work", publisher: "National Eye Institute (NIH)", url: "https://www.nei.nih.gov/learn-about-eye-health/healthy-vision/how-eyes-work" },
    ],
  },
  {
    id: "cns-eye-retina-macula-right",
    name: "Right Retina & Macula (Fovea)",
    latinName: "Retina et macula lutea (fovea centralis) dextra",
    system: "cns",
    subsystem: "Special Senses — Visual",
    region: "head_neck",
    color: "#fde047",
    radiusMm: 4.6,
    layerDepth: 5,
    points: [
      [-0.022, 1.624, 0.068],
      [-0.028, 1.624, 0.061],
      [-0.032, 1.624, 0.060],
      [-0.038, 1.624, 0.062],
      [-0.042, 1.624, 0.069],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "~126 million photoreceptors (~120M rods, ~6M cones) converting photons into spikes in ~30–50 ms",
    whatItDoes:
      "Mirrors the left neural retina—converting inverted upside-down light images focused onto the right eye into color-coded, motion-sensitive electrical maps relayed to both cerebral hemispheres via the optic chiasm.",
    pathwaySummary:
      "Lines the posterior inner hemisphere of the right globe; nasal-half retinal axons cross inside the optic chiasm while temporal-half axons remain on the right side to project to the right occipital cortex.",
    connectedTo: ["cns-eye-optic-disc-right", "cns-eye-sclera-choroid-right", "cns-eye-lens-right", "cns-cn2-optic", "cns-cerebrum-occipital"],
    clinicalRelevance:
      "Central retinal artery occlusion causes sudden, painless monocular blindness with a classic pale retina and 'cherry-red spot' at the fovea. Flashes of light and new floaters warn of possible retinal tear or detachment.",
    funFact:
      "Right in the foveal pit, your retinal blood vessels and extra nerve layers peel politely off to the side so photons hit your sharpest color cones completely unobstructed!",
    researchSectionId: "special-senses-visual",
    researchKey: "anatomy-cns-eye-retina-macula",
    histology: "Ten-layer CNS laminar retina featuring cone-exclusive foveola at the optical axis and yellow carotenoid lutein/zeaxanthin pigment in the macula lutea.",
    biologyTopics: ["Hemiretinal Crossing", "Cherry-Red Spot", "Rhodopsin", "Color Vision (S/M/L Cones)"],
    bloodSupply: "Right central retinal artery and choriocapillaris",
    innervation: "Specialized CNS neuroepithelium projecting into right CN II",
    sources: [
      { title: "7.2 The Skull", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-2-the-skull" },
      { title: "Macular Degeneration", publisher: "National Eye Institute (NIH)", url: "https://www.nei.nih.gov/learn-about-eye-health/eye-conditions-and-diseases/age-related-macular-degeneration" },
    ],
  },
  {
    id: "cns-eye-sclera-choroid-left",
    name: "Left Sclera & Choroid",
    latinName: "Sclera et choroidea sinistra",
    system: "cns",
    subsystem: "Special Senses — Visual",
    region: "head_neck",
    color: "#e2e8f0",
    radiusMm: 6.2,
    layerDepth: 4,
    points: [
      [0.021, 1.624, 0.072],
      [0.032, 1.635, 0.072],
      [0.043, 1.624, 0.072],
      [0.032, 1.613, 0.072],
      [0.032, 1.624, 0.060],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Choroid delivers ~85% of total ocular blood flow to dissipate light-heat and feed outer retina",
    whatItDoes:
      "Pairs the tough opaque white outer wall (sclera) that keeps the eyeball pressurized and anchors the six eye-moving muscles with the dark brown spongy vascular lining (choroid) inside it that nourishes photoreceptors and absorbs stray scattered light.",
    pathwaySummary:
      "Wraps the posterior five-sixths of the left eyeball from the anterior limbus back to the optic nerve exit sheath, continuous posteriorly with the dura mater of the brain.",
    connectedTo: ["cns-eye-cornea-left", "cns-eye-ciliary-body-left", "cns-eye-retina-macula-left", "cns-eye-optic-disc-left", "art-carotid-internal-left"],
    clinicalRelevance:
      "Yellowing of the sclera (scleral icterus) is one of the earliest visible signs of elevated bilirubin / jaundice from liver or bile-duct disease. Thin bluish sclerae can signal connective-tissue disorders like osteogenesis imperfecta.",
    funFact:
      "Humans are the *only* primates with strikingly bright white sclerae wrapping the dark iris—scientists think this evolved to make our gaze direction instantly readable for social teamwork!",
    researchSectionId: "special-senses-visual",
    researchKey: "anatomy-cns-eye-sclera-choroid",
    histology: "Dense interwoven type I collagen scleral shell over the richly fenestrated vascular choriocapillaris, Bruch's membrane, and melanocyte-rich choroidal stroma.",
    biologyTopics: ["Scleral Icterus", "Choroidal Heat Dissipation", "Bruch's Membrane", "Eye Muscle Insertion"],
    bloodSupply: "Short and long posterior ciliary arteries; drained by four vortex veins",
    innervation: "Short and long ciliary sensory nerves (CN V1)",
    sources: [
      { title: "Anatomy, Head and Neck, Eye Sclera", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK554513/" },
      { title: "How the Eyes Work", publisher: "National Eye Institute (NIH)", url: "https://www.nei.nih.gov/learn-about-eye-health/healthy-vision/how-eyes-work" },
    ],
    organShape: {
      kind: "eye_globe",
      center: [0.032, 1.624, 0.072],
      scale: [0.012, 0.012, 0.012],
    },
  },
  {
    id: "cns-eye-sclera-choroid-right",
    name: "Right Sclera & Choroid",
    latinName: "Sclera et choroidea dextra",
    system: "cns",
    subsystem: "Special Senses — Visual",
    region: "head_neck",
    color: "#e2e8f0",
    radiusMm: 6.2,
    layerDepth: 4,
    points: [
      [-0.021, 1.624, 0.072],
      [-0.032, 1.635, 0.072],
      [-0.043, 1.624, 0.072],
      [-0.032, 1.613, 0.072],
      [-0.032, 1.624, 0.060],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Choroid delivers ~85% of total ocular blood flow to dissipate light-heat and feed outer retina",
    whatItDoes:
      "Mirrors the left structural-vascular shell: anchors the six right extraocular muscles, absorbs stray internal photons like flat black paint inside a camera, and sustains the metabolically ravenous outer retina.",
    pathwaySummary:
      "Forms the posterior five-sixths tunic of the right globe between the corneoscleral junction and the lamina cribrosa where right optic nerve axons exit.",
    connectedTo: ["cns-eye-cornea-right", "cns-eye-ciliary-body-right", "cns-eye-retina-macula-right", "cns-eye-optic-disc-right", "art-carotid-internal-right"],
    clinicalRelevance:
      "Deep aching eye redness can signal episcleritis (benign superficial inflammation) versus scleritis (severe, sight-threatening autoimmune inflammation). High myopia stretches and thins both sclera and choroid posteriorly.",
    funFact:
      "Per gram of tissue, the choroid carries one of the highest blood-flow rates anywhere in the entire human body—higher even than the brain or kidneys!",
    researchSectionId: "special-senses-visual",
    researchKey: "anatomy-cns-eye-sclera-choroid",
    histology: "Outer fibrous collagen sclera lined internally by dark melanocytic choroid and fenestrated choriocapillaris.",
    biologyTopics: ["Ocular Rigidity", "Myopic Stretching", "Vortex Veins", "Scleritis"],
    bloodSupply: "Right posterior ciliary arteries; drained by right vortex veins",
    innervation: "Right short and long ciliary sensory nerves (CN V1)",
    sources: [
      { title: "Anatomy, Head and Neck, Eye Sclera", publisher: "NCBI StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK554513/" },
      { title: "How the Eyes Work", publisher: "National Eye Institute (NIH)", url: "https://www.nei.nih.gov/learn-about-eye-health/healthy-vision/how-eyes-work" },
    ],
    organShape: {
      kind: "eye_globe",
      center: [-0.032, 1.624, 0.072],
      scale: [0.012, 0.012, 0.012],
    },
  },
  {
    id: "cns-eye-optic-disc-left",
    name: "Left Optic Disc (Optic Nerve Head)",
    latinName: "Discus nervi optici sinister",
    system: "cns",
    subsystem: "Special Senses — Visual",
    region: "head_neck",
    color: "#fbbf24",
    radiusMm: 2.2,
    layerDepth: 5,
    points: [
      [0.029, 1.624, 0.061],
      [0.028, 1.623, 0.056],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "Collects ~1.2 million unmyelinated retinal ganglion axons crossing the lamina cribrosa into CN II",
    whatItDoes:
      "Marks the exit portal where every single visual nerve fiber from the left retina bundles together to plunge out the back of the eyeball as CN II—plus the entry doorway for the central retinal artery and vein. Contains zero photoreceptors, creating each eye's natural blind spot.",
    pathwaySummary:
      "Located ~3–4 mm slightly nasal to the left macula at the posterior scleral canal (lamina cribrosa), leading directly into the retrobulbar segment of the left optic nerve.",
    connectedTo: ["cns-eye-retina-macula-left", "cns-cn2-optic", "cns-eye-sclera-choroid-left"],
    clinicalRelevance:
      "The ONLY place in the entire human body where a doctor can look straight through clear tissue at a living piece of brain/meningeal sheath and live blood vessels without surgery! Swollen blurry disc margins (papilledema) warn of dangerously raised intracranial pressure, while deepened central 'cupping' tracks glaucoma.",
    funFact:
      "You never notice the hole in your vision from your optic disc because your opposite eye overlaps it AND your visual cortex smoothly paints in the missing background texture automatically!",
    researchSectionId: "special-senses-visual",
    researchKey: "anatomy-cns-eye-optic-disc",
    histology: "Unmyelinated retinal ganglion axons converging at a 90° bend through the sieve-like collagen lamina cribrosa before gaining oligodendrocyte myelin behind the globe.",
    biologyTopics: ["Blind Spot", "Papilledema", "Glaucomatous Cupping", "Fundoscopy", "Lamina Cribrosa"],
    bloodSupply: "Circle of Zinn–Haller (short posterior ciliary arteries) and central retinal artery",
    innervation: "Contains ~1.2 million afferent retinal ganglion axons forming CN II",
    sources: [
      { title: "20.5 Circulatory Pathways", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-5-circulatory-pathways" },
      { title: "How the Eyes Work", publisher: "National Eye Institute (NIH)", url: "https://www.nei.nih.gov/learn-about-eye-health/healthy-vision/how-eyes-work" },
    ],
  },
  {
    id: "cns-eye-optic-disc-right",
    name: "Right Optic Disc (Optic Nerve Head)",
    latinName: "Discus nervi optici dexter",
    system: "cns",
    subsystem: "Special Senses — Visual",
    region: "head_neck",
    color: "#fbbf24",
    radiusMm: 2.2,
    layerDepth: 5,
    points: [
      [-0.029, 1.624, 0.061],
      [-0.028, 1.623, 0.056],
    ],
    flowDirection: -1,
    signalOrFlowSpeed: "Collects ~1.2 million unmyelinated retinal ganglion axons crossing the lamina cribrosa into CN II",
    whatItDoes:
      "Mirrors the left blind spot / exit hub where right retinal ganglion axons leave the globe through the lamina cribrosa to enter the right optic nerve alongside the central retinal vessels.",
    pathwaySummary:
      "Positioned ~3–4 mm nasal to the right fovea centralis, exiting posteriorly into the right orbit wrapped by pia, arachnoid, and dura mater.",
    connectedTo: ["cns-eye-retina-macula-right", "cns-cn2-optic", "cns-eye-sclera-choroid-right"],
    clinicalRelevance:
      "Optic disc swelling on one side points toward optic neuritis or ischemic optic neuropathy; bilateral swelling (papilledema) demands urgent brain imaging to rule out mass, clot, or hydrocephalus.",
    funFact:
      "You can easily prove your right optic disc blind spot exists in 5 seconds: close your left eye, stare at a dot on the left of a screen, and slowly watch a pen tip to the right vanish into thin air!",
    researchSectionId: "special-senses-visual",
    researchKey: "anatomy-cns-eye-optic-disc",
    histology: "Convergence zone of unmyelinated axons traversing fenestrated scleral lamina cribrosa collagen sheets.",
    biologyTopics: ["Fundoscopic Exam", "Cup-to-Disc Ratio", "Optic Neuritis", "CSF Sheath"],
    bloodSupply: "Right short posterior ciliary arteries and central retinal artery",
    innervation: "Contains ~1.2 million afferent retinal ganglion axons forming right CN II",
    sources: [
      { title: "20.5 Circulatory Pathways", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-5-circulatory-pathways" },
      { title: "Glaucoma", publisher: "National Eye Institute (NIH)", url: "https://www.nei.nih.gov/learn-about-eye-health/eye-conditions-and-diseases/glaucoma" },
    ],
  },
  {
    id: "cns-eye-lacrimal-gland-left",
    name: "Left Lacrimal Gland",
    latinName: "Glandula lacrimalis sinistra",
    system: "cns",
    subsystem: "Special Senses — Visual",
    region: "head_neck",
    color: "#67e8f9",
    radiusMm: 3.0,
    layerDepth: 4,
    points: [
      [0.045, 1.636, 0.072],
      [0.041, 1.633, 0.077],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Continuous basal tear output (~1–2 µL/min) sweeping across cornea toward nasal puncta",
    whatItDoes:
      "Almond-sized tear factory tucked under the outer upper rim of the left eye socket—manufacturing the aqueous layer of tears packed with antibacterial lysozyme, IgA antibodies, nutrients, and oxygen to keep the cornea glass-smooth and infection-free.",
    pathwaySummary:
      "Rests in the lacrimal fossa of the left frontal bone superolaterally, emptying via 6–12 tiny ducts into the upper eyelid crease so blinking sweeps tears diagonally inward toward the nasal lacrimal sac and nose.",
    connectedTo: ["cns-eye-cornea-left", "bone-frontal", "bone-lacrimal-left", "ans-ganglion-pterygopalatine-left", "cns-cn7-facial"],
    clinicalRelevance:
      "Autoimmune attack in Sjögren syndrome dries out both lacrimal and salivary glands, risking painful dry eye and corneal ulcers. Cranial nerve VII palsy cuts parasympathetic drive to the gland.",
    funFact:
      "That's why crying makes your nose run: excess tears drain straight through two pinhole ducts in your inner eyelid corners down into the floor of your nose!",
    researchSectionId: "special-senses-visual",
    researchKey: "anatomy-cns-eye-lacrimal-gland",
    histology: "Tubuloacinar serous exocrine gland lined by pyramid-shaped secretory acinar cells wrapped by contractile myoepithelial cells and plasma cells secreting IgA.",
    biologyTopics: ["Tear Film Physiology", "Lysozyme & IgA", "Reflex Tearing", "Sjögren Syndrome"],
    bloodSupply: "Lacrimal artery (branch of ophthalmic artery from ICA)",
    innervation: "Parasympathetic CN VII via greater petrosal nerve & pterygopalatine ganglion",
    sources: [
      { title: "7.2 The Skull", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-2-the-skull" },
      { title: "Dry Eye", publisher: "National Eye Institute (NIH)", url: "https://www.nei.nih.gov/learn-about-eye-health/eye-conditions-and-diseases/dry-eye" },
    ],
  },
  {
    id: "cns-eye-lacrimal-gland-right",
    name: "Right Lacrimal Gland",
    latinName: "Glandula lacrimalis dextra",
    system: "cns",
    subsystem: "Special Senses — Visual",
    region: "head_neck",
    color: "#67e8f9",
    radiusMm: 3.0,
    layerDepth: 4,
    points: [
      [-0.045, 1.636, 0.072],
      [-0.041, 1.633, 0.077],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Continuous basal tear output (~1–2 µL/min) sweeping across cornea toward nasal puncta",
    whatItDoes:
      "Mirrors the left lacrimal gland to produce basal, reflex (irritant), and emotional tears washing across the right cornea with every blink.",
    pathwaySummary:
      "Sits superolaterally inside the right orbit beneath the frontal process, divided into orbital and palpebral lobes by the levator palpebrae aponeurosis.",
    connectedTo: ["cns-eye-cornea-right", "bone-frontal", "bone-lacrimal-right", "ans-ganglion-pterygopalatine-right", "cns-cn7-facial"],
    clinicalRelevance:
      "Right orbital lacrimal enlargement (dacryoadenitis) causes an S-shaped swelling of the outer upper eyelid, often from viral infection or autoimmune inflammation.",
    funFact:
      "Emotional tears actually carry slightly different chemical hormone and protein traces than the quick reflex tears triggered by chopping an onion!",
    researchSectionId: "special-senses-visual",
    researchKey: "anatomy-cns-eye-lacrimal-gland",
    histology: "Compound serous tubuloacinar exocrine gland with myoepithelial cells and interstitial IgA-secreting lymphocytes.",
    biologyTopics: ["Exocrine Secretion", "Nasolacrimal Drainage", "Dacryoadenitis"],
    bloodSupply: "Right lacrimal artery (ophthalmic branch of ICA)",
    innervation: "Right parasympathetic CN VII via pterygopalatine ganglion",
    sources: [
      { title: "7.2 The Skull", publisher: "OpenStax Anatomy and Physiology 2e", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-2-the-skull" },
      { title: "Dry Eye", publisher: "National Eye Institute (NIH)", url: "https://www.nei.nih.gov/learn-about-eye-health/eye-conditions-and-diseases/dry-eye" },
    ],
  },
];

const CNS_ENRICHMENT: Record<string, Pick<AnatomyStructure, "researchKey" | "histology" | "biologyTopics" | "bloodSupply">> = {
  "cns-cerebrum-frontal": { researchKey: "anatomy-cns-frontal-lobe", histology: "Six-layered isocortex (agranular primary motor strip with giant Betz pyramidal cells in layer V).", biologyTopics: ["Executive Function", "Motor Homunculus", "Broca's Area", "Corticospinal Tract", "Working Memory"], bloodSupply: "Anterior cerebral artery (medial) and middle cerebral artery (lateral)" },
  "cns-cerebrum-parietal": { researchKey: "anatomy-cns-parietal-lobe", histology: "Six-layered granular sensory isocortex (thick layer IV in postcentral gyrus receiving thalamic inputs).", biologyTopics: ["Somatosensation", "Body Schema", "Spatial Attention", "Sensory Homunculus"], bloodSupply: "Middle cerebral artery (lateral) and anterior cerebral artery (medial leg area)" },
  "cns-cerebrum-temporal": { researchKey: "anatomy-cns-temporal-lobe", histology: "Six-layered auditory/association neocortex transitioning medially into three-layered allocortex.", biologyTopics: ["Auditory Processing", "Wernicke's Area", "Face Recognition", "Semantic Memory"], bloodSupply: "Middle cerebral artery (superior/lateral) and posterior cerebral artery (inferior/medial)" },
  "cns-cerebrum-occipital": { researchKey: "anatomy-cns-occipital-lobe", histology: "Six-layered striate cortex (V1) featuring the prominent myelinated Line of Gennari in layer IV.", biologyTopics: ["Retinotopic Mapping", "Visual Streams", "Edge & Motion Detection", "Macular Sparing"], bloodSupply: "Posterior cerebral artery (with dual MCA collaterals at occipital pole)" },
  "cns-cerebellum": { researchKey: "anatomy-cns-cerebellum", histology: "Three-layered pleated cortex (molecular, Purkinje monolayer, dense granule layer) over four deep nuclei.", biologyTopics: ["Motor Coordination", "Purkinje Plasticity", "Error Correction", "Motor Learning"], bloodSupply: "SCA, AICA, and PICA branches of vertebrobasilar system" },
  "cns-brainstem-midbrain": { researchKey: "anatomy-cns-midbrain", histology: "White cerebral peduncles anteriorly, dopaminergic/serotonergic tegmental nuclei, and layered dorsal colliculi.", biologyTopics: ["Pupillary Reflex", "Dopamine", "Orienting Reflexes", "Cerebral Aqueduct"], bloodSupply: "Posterior cerebral and basilar paramedian/circumferential branches" },
  "cns-brainstem-pons": { researchKey: "anatomy-cns-pons", histology: "Decussating pontocerebellar white tracts intermixed with pontine relay nuclei and cranial nerve nuclei V–VIII.", biologyTopics: ["Respiratory Rhythm", "REM Atonia", "Pontocerebellar Relay", "Cranial Nerve Nuclei"], bloodSupply: "Pontine perforators and AICA/SCA branches of the basilar artery" },
  "cns-brainstem-medulla": { researchKey: "anatomy-cns-medulla", histology: "Myelinated corticospinal pyramids, inferior olivary ribbon, and vital cardiorespiratory autonomic nuclei.", biologyTopics: ["Automatic Breathing", "Baroreflex", "Swallowing & Cough", "Pyramidal Decussation"], bloodSupply: "Vertebral arteries, PICA, and anterior spinal artery" },
  "cns-spinal-cervical": { researchKey: "anatomy-cns-spinal-cervical", histology: "Large oval cross-section with high white-to-gray ratio and expanded C5–T1 ventral motor horns.", biologyTopics: ["Phrenic Breathing Control", "Brachial Motor Pools", "Descending Tracts", "Dermatomes"], bloodSupply: "Anterior spinal artery, paired posterior spinal arteries, and vertebral/cervical radicular feeders" },
  "cns-spinal-thoracic": { researchKey: "anatomy-cns-spinal-thoracic", histology: "Slender round cord with distinct lateral (intermediolateral) gray horn holding sympathetic preganglionic neurons.", biologyTopics: ["Sympathetic Outflow", "Intercostal Reflexes", "Watershed Zone", "Dermatomes"], bloodSupply: "Anterior/posterior spinal arteries and Artery of Adamkiewicz (lower thoracic)" },
  "cns-spinal-lumbar": { researchKey: "anatomy-cns-spinal-lumbar", histology: "Expanded ventral/dorsal gray matter horns tapering sharply at the L1–L2 conus medullaris.", biologyTopics: ["Locomotion", "Stretch Reflexes", "Bladder Control", "Conus Medullaris"], bloodSupply: "Artery of Adamkiewicz (great radicular artery) and anterior spinal artery" },
  "cns-cauda-equina": { researchKey: "anatomy-cns-cauda-equina", histology: "Schwann-cell myelinated dorsal sensory and ventral motor nerve roots suspended inside the CSF-filled dural sac.", biologyTopics: ["Lower Motor Neurons", "Lumbar Puncture", "Saddle Sensation", "Neurosurgical Emergency"], bloodSupply: "Radicular arteries traveling alongside individual lumbosacral roots" },
  "cns-cn1-olfactory": { researchKey: "anatomy-cns-cn1-olfactory", histology: "Unmyelinated bipolar olfactory receptor axons terminating in mitral-cell glomeruli of the olfactory bulb.", biologyTopics: ["Chemosensation", "Neural Regeneration", "Direct Limbic Input", "Flavor"], bloodSupply: "Anterior cerebral artery and ethmoidal branches of ophthalmic artery" },
  "cns-cn2-optic": { researchKey: "anatomy-cns-cn2-optic", histology: "CNS white-matter tract wrapped in all three meninges and myelinated by oligodendrocytes (~1.2M retinal ganglion axons).", biologyTopics: ["Visual Fields", "Optic Chiasm Crossing", "Pupillary Light Reflex", "Papilledema"], bloodSupply: "Ophthalmic artery, central retinal artery, and hypophyseal/ACA branches" },
  "cns-cn5-trigeminal": { researchKey: "anatomy-cns-cn5-trigeminal", histology: "Pseudounipolar sensory ganglion cells (Gasserian) and myelinated alpha motor axons to mastication muscles.", biologyTopics: ["Facial Sensation", "Corneal Blink Reflex", "Mastication", "Trigeminal Neuralgia"], bloodSupply: "Superior cerebellar, AICA, and cavernous internal carotid branches" },
  "cns-cn7-facial": { researchKey: "anatomy-cns-cn7-facial", histology: "Mixed Schwann-cell myelinated branchial motor, geniculate sensory/taste, and parasympathetic secretory axons.", biologyTopics: ["Facial Expression", "Anterior Tongue Taste", "Lacrimal & Salivary Reflex", "Bell's Palsy"], bloodSupply: "AICA (labyrinthine), middle meningeal (petrosal), and stylomastoid arteries" },
  "cns-cn8-vestibulocochlear": { researchKey: "anatomy-cns-cn8-vestibulocochlear", histology: "Bipolar spiral (cochlear) and Scarpa's (vestibular) ganglion afferents myelinated centrally by oligodendrocytes and peripherally by Schwann cells.", biologyTopics: ["Hearing Transduction", "Vestibulo-Ocular Reflex", "Equilibrium", "CPA Tumors"], bloodSupply: "Labyrinthine (internal auditory) branch of AICA" },
  "cns-cn10-vagus": { researchKey: "anatomy-cns-cn10-vagus", histology: "Mixed nerve carrying ~80% visceral afferent C/Aδ fibers alongside preganglionic parasympathetic B fibers and laryngeal motor axons.", biologyTopics: ["Rest-and-Digest", "Gut-Brain Axis", "Heart Rate Variability", "Voice & Swallowing"], bloodSupply: "Posterior inferior cerebellar artery (proximal) and segmental carotid/esophageal vessels" },
};

const CNS_INNER_ADD: Record<string, string> = {
  "cns-hippocampus-left": "Entorhinal cortex (perforant path), medial septal cholinergic & raphe serotonergic inputs; outputs via fornix",
  "cns-hippocampus-right": "Right entorhinal cortex (perforant path), medial septal cholinergic inputs; outputs via fornix",
  "cns-corpus-callosum": "Interhemispheric callosal projection neurons (cortical layers II/III & V); perivascular autonomic twigs",
  "cns-ventricles-lateral": "Choroid plexus autonomic vasomotor innervation (SCG sympathetics & vagal/glossopharyngeal parasympathetics)",
  "cns-cn5-trigeminal": "V1 forehead/cornea, V2 cheek/upper teeth, V3 jaw/anterior 2/3 tongue sensation & mastication muscles",
  "cns-cn7-facial": "Facial expression muscles, stapedius, anterior 2/3 tongue taste, lacrimal/submandibular/sublingual glands",
  "cns-cn8-vestibulocochlear": "Cochlear organ of Corti hair cells (hearing) and semicircular canal/utricle/saccule maculae (balance)",
  "cns-cn10-vagus": "Pharynx/larynx muscles, external ear sensory, thoracic/abdominal viscera & ~80% gut-brain afferents",
};

const CNS_SUBSYSTEM_NORMALIZE: Record<string, string> = {
  "Cerebral Cortex": "Cerebral Cortex",
  "Cerebral Cortex & Limbic System": "Cerebral Cortex",
  "Limbic System & Memory": "Limbic System & Memory",
  "Limbic System & White Matter": "Limbic System & Memory",
  "Diencephalon": "Diencephalon & Neuroendocrine",
  "Diencephalon & Neuroendocrine": "Diencephalon & Neuroendocrine",
  "Basal Ganglia": "Basal Ganglia",
  "Basal Ganglia & Midbrain": "Basal Ganglia",
  "White Matter Commissures": "White Matter Tracts",
  "White Matter Projection Tracts": "White Matter Tracts",
  "Ventricular System & CSF": "Ventricular System & CSF",
  "Brainstem": "Brainstem & Cerebellum",
  "Hindbrain / Motor Coordination": "Brainstem & Cerebellum",
  "Spinal Cord": "Spinal Cord & Nerve Roots",
  "Lumbosacral Nerve Roots": "Spinal Cord & Nerve Roots",
  "Meninges & Protective Layers": "Meninges & Protective Layers",
  "Cranial Nerves (CNS Roots)": "Cranial Nerves (CNS Roots)",
  "Cranial Nerves (Special Sensory)": "Cranial Nerves (CNS Roots)",
  "Cranial Nerves (Mixed Sensory & Motor)": "Cranial Nerves (CNS Roots)",
  "Cranial Nerves (Mixed Motor, Sensory & Parasympathetic)": "Cranial Nerves (CNS Roots)",
  "Cranial Nerves (Parasympathetic & Mixed Visceral)": "Cranial Nerves (CNS Roots)",
  "Special Senses — Visual": "Special Senses — Visual",
};

export const CNS_STRUCTURES: AnatomyStructure[] = BASE_CNS_STRUCTURES.map((item) => {
  const extra = CNS_ENRICHMENT[item.id];
  const merged = extra ? { ...item, ...extra } : item;
  const subsystem = CNS_SUBSYSTEM_NORMALIZE[merged.subsystem] ?? merged.subsystem;
  const innervation = merged.innervation ?? CNS_INNER_ADD[merged.id];
  return innervation ? { ...merged, subsystem, innervation } : { ...merged, subsystem };
});
