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
export const CNS_STRUCTURES: AnatomyStructure[] = [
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
    subsystem: "Cranial Nerves (Mixed Sensory & Motor)",
    region: "head_neck",
    color: "#38bdf8",
    radiusMm: 3.6,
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
    subsystem: "Cranial Nerves (Mixed Motor, Sensory & Parasympathetic)",
    region: "head_neck",
    color: "#38bdf8",
    radiusMm: 3.1,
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
    subsystem: "Cranial Nerves (Special Sensory)",
    region: "head_neck",
    color: "#38bdf8",
    radiusMm: 2.9,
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
    subsystem: "Cranial Nerves (Parasympathetic & Mixed Visceral)",
    region: "thorax",
    color: "#38bdf8",
    radiusMm: 3.5,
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
];
