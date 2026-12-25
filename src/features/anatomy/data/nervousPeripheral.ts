import type { AnatomyStructure } from "../types.ts";

/**
 * Peripheral Somatic (17 pathways) & Autonomic (4 hubs/trunks) Nervous System structures.
 *
 * Coordinate convention (Adult 1.75 m human standing upright, facing +Z):
 *   - Y: vertical height in meters (0.00 = soles of feet, 1.75 = crown of head)
 *   - X: anatomical RIGHT = -X (viewer's left), anatomical LEFT = +X (viewer's right)
 *   - Z: anterior (chest/face) = +Z, posterior (back/spine) = -Z
 *
 * Every pathway stays strictly within y ∈ [0.02, 1.54], |x| <= 0.36, |z| <= 0.11
 * and runs slightly offset from parallel arteries/veins so all three systems
 * remain visually separable inside the translucent body shell.
 */
export const PERIPHERAL_NERVOUS_STRUCTURES: AnatomyStructure[] = [
  {
    id: "pns-phrenic-left",
    name: "Left Phrenic Nerve",
    latinName: "Nervus phrenicus sinister",
    system: "peripheral",
    subsystem: "Cervical Plexus (C3–C5)",
    region: "thorax",
    color: "#facc15",
    radiusMm: 2.1,
    points: [
      [0.022, 1.50, -0.044],
      [0.036, 1.45, -0.018],
      [0.044, 1.39, 0.012],
      [0.056, 1.33, 0.036],
      [0.072, 1.27, 0.048],
      [0.076, 1.21, 0.042],
      [0.068, 1.175, 0.028],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "50–70 m/s (myelinated Aα motor & Aδ sensory fibers)",
    whatItDoes:
      "Carries the sole voluntary and automatic motor commands that make the left dome of the diaphragm contract, pulling air into the lungs on every breath, while sending back touch and pain sensations from the central diaphragm, pericardium, and mediastinal pleura.",
    pathwaySummary:
      "Forms from cervical spinal roots C3, C4, and C5 (mostly C4), descends anteriorly across the anterior scalene muscle in the neck, enters the chest anterior to the left subclavian artery, sweeps across the left surface of the pericardium anterior to the lung root, and pierces the left hemidiaphragm.",
    connectedTo: [
      "cns-spinal-cervical",
      "organ-lung-left",
      "organ-heart",
      "art-subclavian-left",
      "ans-cardiac-plexus",
    ],
    clinicalRelevance:
      "Remembered by the classic rule 'C3, 4, 5 keeps the diaphragm alive.' Irritation causes repetitive spasms known as hiccups (singultus) and can refer pain up to the left shoulder tip via shared C3–C4 skin nerves. High neck injuries or thoracic surgery can paralyze the left hemidiaphragm, causing shortness of breath when lying flat.",
    funFact:
      "Because it originates high in the neck rather than inside the chest, the phrenic nerve actually has to travel past the heart and lungs to reach the breathing muscle underneath them—a leftover route from early embryonic development.",
    researchSectionId: "peripheral-somatic-nerves",
    sources: [
      {
        title: "Anatomy, Thorax, Phrenic Nerves",
        publisher: "StatPearls / NCBI Bookshelf",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK513325/",
        note: "Covers C3–C5 origins, mediastinal course, and motor/sensory distribution.",
      },
      {
        title: "13.4 The Peripheral Nervous System",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/13-4-the-peripheral-nervous-system",
        note: "Overview of cervical plexus nerves including the phrenic nerve.",
      },
    ],
  },
  {
    id: "pns-phrenic-right",
    name: "Right Phrenic Nerve",
    latinName: "Nervus phrenicus dexter",
    system: "peripheral",
    subsystem: "Cervical Plexus (C3–C5)",
    region: "thorax",
    color: "#facc15",
    radiusMm: 2.1,
    points: [
      [-0.022, 1.50, -0.044],
      [-0.036, 1.45, -0.018],
      [-0.040, 1.39, 0.010],
      [-0.042, 1.33, 0.024],
      [-0.048, 1.27, 0.026],
      [-0.056, 1.21, 0.024],
      [-0.060, 1.18, 0.018],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "50–70 m/s (myelinated Aα motor & Aδ sensory fibers)",
    whatItDoes:
      "Provides the sole motor drive to the right dome of the diaphragm, powering quiet and deep breathing, and relays sensory signals from the right mediastinal lining, pericardium, and the capsule of the liver beneath the diaphragm.",
    pathwaySummary:
      "Arises from the C3–C5 cervical spinal nerve roots, runs nearly vertically down the front of the anterior scalene muscle, passes into the thorax lateral to the superior vena cava and right atrium, travels anterior to the right lung root, and enters the diaphragm near the caval opening.",
    connectedTo: [
      "cns-spinal-cervical",
      "organ-lung-right",
      "organ-heart",
      "organ-liver",
      "vein-svc",
    ],
    clinicalRelevance:
      "Compared with the left phrenic nerve, the right path is shorter and more vertical, hugging the superior vena cava. Inflammation beneath the right diaphragm (such as gallbladder disease or a liver abscess) can irritate right phrenic sensory fibers and cause referred pain in the right shoulder tip (Kehr-like irritation).",
    funFact:
      "You can override your automatic breathing rhythm temporarily because the phrenic nerve carries conscious somatic commands from the brain's motor cortex as well as automatic pacemaker pulses from the brainstem.",
    researchSectionId: "peripheral-somatic-nerves",
    sources: [
      {
        title: "Anatomy, Thorax, Phrenic Nerves",
        publisher: "StatPearls / NCBI Bookshelf",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK513325/",
        note: "Compares right and left thoracic courses alongside the SVC and pericardium.",
      },
      {
        title: "13.4 The Peripheral Nervous System",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/13-4-the-peripheral-nervous-system",
        note: "Describes spinal nerve plexuses and somatic motor supply to the diaphragm.",
      },
    ],
  },
  {
    id: "pns-brachial-plexus-left",
    name: "Left Brachial Plexus",
    latinName: "Plexus brachialis sinister",
    system: "peripheral",
    subsystem: "Upper Limb Nerve Network (C5–T1)",
    region: "upper_limb",
    color: "#eab308",
    radiusMm: 3.6,
    points: [
      [0.020, 1.47, -0.052],
      [0.052, 1.45, -0.044],
      [0.092, 1.43, -0.032],
      [0.132, 1.41, -0.022],
      [0.168, 1.395, -0.017],
      [0.194, 1.375, -0.015],
      [0.212, 1.345, -0.014],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "55–75 m/s (mixed motor, sensory, and sympathetic fibers)",
    whatItDoes:
      "Acts as the master switching junction for the entire left arm, shoulder, forearm, and hand—sorting nerve fibers from five spinal levels into specialized peripheral cables so muscles can move cleanly together and skin sensation stays precisely mapped.",
    pathwaySummary:
      "Emerges as anterior rami roots C5–T1 between the anterior and middle scalene muscles, merges into three trunks (superior, middle, inferior), splits into anterior and posterior divisions beneath the clavicle, reorganizes into three cords around the axillary artery, and ends in the radial, median, ulnar, musculocutaneous, and axillary nerves.",
    connectedTo: [
      "cns-spinal-cervical",
      "cns-spinal-thoracic",
      "pns-radial-left",
      "pns-median-left",
      "pns-ulnar-left",
      "art-subclavian-left",
    ],
    clinicalRelevance:
      "Severe downward traction on the shoulder or head (such as during difficult childbirth or a motorcycle crash) can tear upper roots (C5–C6), causing Erb–Duchenne palsy ('waiter's tip' arm posture), while upward pulling injuries damage lower roots (C8–T1), causing Klumpke palsy with claw-hand weakness.",
    funFact:
      "Medical students memorize its five-stage wiring architecture—Roots, Trunks, Divisions, Cords, Branches—because it lets clinicians pinpoint the exact millimeter of a shoulder or neck nerve injury from a quick hand-strength exam.",
    researchSectionId: "peripheral-somatic-nerves",
    sources: [
      {
        title: "Anatomy, Head and Neck, Brachial Plexus",
        publisher: "StatPearls / NCBI Bookshelf",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK531473/",
        note: "Detailed breakdown of roots, trunks, divisions, cords, and terminal branches.",
      },
      {
        title: "The Brachial Plexus",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/upper-limb/nerves/brachial-plexus/",
        note: "Visual and clinical guide to Erb's and Klumpke's palsies.",
      },
    ],
  },
  {
    id: "pns-brachial-plexus-right",
    name: "Right Brachial Plexus",
    latinName: "Plexus brachialis dexter",
    system: "peripheral",
    subsystem: "Upper Limb Nerve Network (C5–T1)",
    region: "upper_limb",
    color: "#eab308",
    radiusMm: 3.6,
    points: [
      [-0.020, 1.47, -0.052],
      [-0.052, 1.45, -0.044],
      [-0.092, 1.43, -0.032],
      [-0.132, 1.41, -0.022],
      [-0.168, 1.395, -0.017],
      [-0.194, 1.375, -0.015],
      [-0.212, 1.345, -0.014],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "55–75 m/s (mixed motor, sensory, and sympathetic fibers)",
    whatItDoes:
      "Serves as the high-capacity neural junction box for the right upper limb, blending motor and sensory axons from spinal segments C5–T1 so every movement from shoulder lifting to fingertip typing is coordinated.",
    pathwaySummary:
      "Leaves the right side of the cervical and top thoracic spinal cord, passes between the scalene muscles behind the collarbone, reorganizes behind the pectoral muscles into lateral, medial, and posterior cords hugging the axillary artery, and branches into the major nerves of the right arm.",
    connectedTo: [
      "cns-spinal-cervical",
      "cns-spinal-thoracic",
      "pns-radial-right",
      "pns-median-right",
      "pns-ulnar-right",
      "art-subclavian-right",
    ],
    clinicalRelevance:
      "Compression where the plexus crosses the narrow gap between the collarbone and first rib causes neurogenic thoracic outlet syndrome—producing aching, tingling, or grip fatigue down the inner arm, especially when lifting the hand overhead.",
    funFact:
      "Even a single forearm muscle often pulls fibers from two or three separate spinal roots inside the brachial plexus, giving the body built-in backup wiring if one spinal root gets mildly pinched by a disc bulge.",
    researchSectionId: "peripheral-somatic-nerves",
    sources: [
      {
        title: "Anatomy, Head and Neck, Brachial Plexus",
        publisher: "StatPearls / NCBI Bookshelf",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK531473/",
        note: "Covers C5–T1 root architecture and compression syndromes.",
      },
      {
        title: "13.4 The Peripheral Nervous System",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/13-4-the-peripheral-nervous-system",
        note: "Standard textbook coverage of the brachial plexus.",
      },
    ],
  },
  {
    id: "pns-radial-left",
    name: "Left Radial Nerve",
    latinName: "Nervus radialis sinister",
    system: "peripheral",
    subsystem: "Posterior Cord Terminal Branch (C5–T1)",
    region: "upper_limb",
    color: "#facc15",
    radiusMm: 2.3,
    points: [
      [0.194, 1.375, -0.015],
      [0.214, 1.325, -0.024],
      [0.230, 1.26, -0.025],
      [0.258, 1.185, -0.024],
      [0.285, 1.11, -0.015],
      [0.306, 1.015, -0.008],
      [0.326, 0.925, -0.002],
      [0.340, 0.85, 0.005],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "55–70 m/s (motor to extensors, sensory to dorsal hand)",
    whatItDoes:
      "Powers every muscle that straightens the left elbow (triceps), rotates the palm upward (supinator), and lifts the wrist and fingers backward, while supplying touch sensation along the back of the arm, forearm, and the thumb side of the back of the hand.",
    pathwaySummary:
      "Continues straight off the posterior cord of the left brachial plexus, spirals behind the midshaft of the humerus inside the radial groove, swings forward around the outer (lateral) elbow epicondyle, and splits into deep motor and superficial sensory branches running down to the dorsal wrist.",
    connectedTo: [
      "pns-brachial-plexus-left",
      "art-brachial-left",
      "art-radial-ulnar-left",
    ],
    clinicalRelevance:
      "Known for 'Saturday night palsy'—sleeping heavily with the back of the arm draped over a hard chair edge compresses the radial nerve against the humerus, causing sudden 'wrist drop' (inability to lift the wrist or fingers straight) and numbness over the web space between thumb and index finger.",
    funFact:
      "Midshaft upper-arm fractures are famous for injuring the radial nerve because it literally wraps flush against the bare spiral groove of the humerus bone without much cushioning muscle underneath.",
    researchSectionId: "peripheral-somatic-nerves",
    sources: [
      {
        title: "The Radial Nerve",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/upper-limb/nerves/radial-nerve/",
        note: "Course through the radial groove, motor/sensory map, and wrist-drop pathology.",
      },
      {
        title: "Peripheral Nerve Disorders",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/peripheralnervedisorders.html",
        note: "Plain-language overview of nerve compression and mononeuropathy recovery.",
      },
    ],
  },
  {
    id: "pns-radial-right",
    name: "Right Radial Nerve",
    latinName: "Nervus radialis dexter",
    system: "peripheral",
    subsystem: "Posterior Cord Terminal Branch (C5–T1)",
    region: "upper_limb",
    color: "#facc15",
    radiusMm: 2.3,
    points: [
      [-0.194, 1.375, -0.015],
      [-0.214, 1.325, -0.024],
      [-0.230, 1.26, -0.025],
      [-0.258, 1.185, -0.024],
      [-0.285, 1.11, -0.015],
      [-0.306, 1.015, -0.008],
      [-0.326, 0.925, -0.002],
      [-0.340, 0.85, 0.005],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "55–70 m/s (motor to extensors, sensory to dorsal hand)",
    whatItDoes:
      "Drives right elbow extension, forearm supination, and wrist/finger extension so you can open your hand, turn a doorknob, or push a door away, while feeling light touch along the back of the arm and thumb-side back of the hand.",
    pathwaySummary:
      "Originates from the posterior cord of the right brachial plexus, wraps posteriorly around the humeral spiral groove alongside the deep brachial artery, pierces toward the outer elbow, and travels down the forearm's thumb edge into superficial dorsal hand branches.",
    connectedTo: [
      "pns-brachial-plexus-right",
      "art-brachial-right",
      "art-radial-ulnar-right",
    ],
    clinicalRelevance:
      "Poorly fitted crutches pressing upward into the armpit can compress the radial nerve high up, weakening both the triceps and wrist extensors. Lower down at the wrist, tight watchbands or handcuffs can pinch the superficial sensory branch (cheiralgia paresthetica), causing burning or tingling on the back of the thumb.",
    funFact:
      "Your fingers lose grip strength dramatically during wrist drop—not because the finger-closing muscles are paralyzed, but because those muscles need the radial nerve's wrist extensors to hold the wrist straight as an anchor.",
    researchSectionId: "peripheral-somatic-nerves",
    sources: [
      {
        title: "The Radial Nerve",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/upper-limb/nerves/radial-nerve/",
        note: "Anatomical relations in the arm, elbow, and dorsal wrist.",
      },
      {
        title: "Peripheral Neuropathy",
        publisher: "NINDS / NIH",
        url: "https://www.ninds.nih.gov/health-information/disorders/peripheral-neuropathy",
        note: "Explains focal nerve injury, symptoms, and nerve regeneration.",
      },
    ],
  },
  {
    id: "pns-median-left",
    name: "Left Median Nerve",
    latinName: "Nervus medianus sinister",
    system: "peripheral",
    subsystem: "Lateral & Medial Cord Branch (C5–T1)",
    region: "upper_limb",
    color: "#eab308",
    radiusMm: 2.2,
    points: [
      [0.194, 1.375, -0.012],
      [0.214, 1.32, 0.004],
      [0.238, 1.255, 0.012],
      [0.252, 1.18, 0.014],
      [0.260, 1.11, 0.015],
      [0.285, 1.02, 0.022],
      [0.312, 0.928, 0.028],
      [0.330, 0.85, 0.032],
      [0.345, 0.78, 0.036],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "50–65 m/s (precision pinch & anterior forearm flexion)",
    whatItDoes:
      "Controls most wrist- and finger-flexing muscles on the front of the left forearm plus the fleshy thumb-base (thenar) muscles needed for pinching and opposition, while delivering crisp fingertip sensation to the thumb, index, middle, and half the ring finger.",
    pathwaySummary:
      "Unites from lateral and medial cords of the left brachial plexus, runs straight down the inner arm alongside the brachial artery, crosses the front center of the elbow (cubital fossa), tracks down the midline of the forearm, slips beneath the tight transverse carpal ligament through the carpal tunnel, and fans into the palm.",
    connectedTo: [
      "pns-brachial-plexus-left",
      "art-brachial-left",
      "art-radial-ulnar-left",
    ],
    clinicalRelevance:
      "Squeezing of the median nerve inside the narrow carpal tunnel causes carpal tunnel syndrome—the most common nerve entrapment disorder—producing nighttime numbness, tingling, or burning in the thumb, index, and middle fingers, and eventually weakening thumb pinch strength if untreated.",
    funFact:
      "The median nerve is nicknamed the 'laborer's nerve' because without its control over opposing your thumb against your index and middle fingertips, picking up a coin, writing with a pen, or buttoning a shirt becomes nearly impossible.",
    researchSectionId: "peripheral-somatic-nerves",
    sources: [
      {
        title: "Carpal Tunnel Syndrome",
        publisher: "NINDS / NIH",
        url: "https://www.ninds.nih.gov/health-information/disorders/carpal-tunnel-syndrome",
        note: "Authoritative overview of median nerve entrapment at the wrist.",
      },
      {
        title: "The Median Nerve",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/upper-limb/nerves/median-nerve/",
        note: "Detailed course through the cubital fossa and carpal tunnel.",
      },
    ],
  },
  {
    id: "pns-median-right",
    name: "Right Median Nerve",
    latinName: "Nervus medianus dexter",
    system: "peripheral",
    subsystem: "Lateral & Medial Cord Branch (C5–T1)",
    region: "upper_limb",
    color: "#eab308",
    radiusMm: 2.2,
    points: [
      [-0.194, 1.375, -0.012],
      [-0.214, 1.32, 0.004],
      [-0.238, 1.255, 0.012],
      [-0.252, 1.18, 0.014],
      [-0.260, 1.11, 0.015],
      [-0.285, 1.02, 0.022],
      [-0.312, 0.928, 0.028],
      [-0.330, 0.85, 0.032],
      [-0.345, 0.78, 0.036],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "50–65 m/s (precision pinch & anterior forearm flexion)",
    whatItDoes:
      "Drives right forearm pronation, wrist flexion, and precision thumb opposition for dominant-hand tools and fine motor tasks, while supplying sensation to the palmar side of the lateral three-and-a-half digits and their fingernail beds.",
    pathwaySummary:
      "Forms around the right axillary artery, tracks alongside the right brachial artery through the upper arm, enters the forearm through the cubital fossa, runs down the midline between deep and superficial finger flexors, passes through the carpal tunnel at the wrist crease, and distributes into the palm and digits.",
    connectedTo: [
      "pns-brachial-plexus-right",
      "art-brachial-right",
      "art-radial-ulnar-right",
    ],
    clinicalRelevance:
      "Because it shares the tight carpal tunnel with nine long finger tendons, repetitive wrist bending or swelling around those tendons pinches the median nerve. Clinicians test it with Phalen's wrist-flexion test and Tinel's tap sign right over the palm crease.",
    funFact:
      "The tiny sensory branch supplying the flat skin at the center of your palm actually travels over the roof of the carpal tunnel instead of through it—which is why early carpal tunnel syndrome numbs the fingertips while sparing the middle of the palm.",
    researchSectionId: "peripheral-somatic-nerves",
    sources: [
      {
        title: "Carpal Tunnel Syndrome",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/carpaltunnelsyndrome.html",
        note: "Symptoms, causes, and ergonomic/medical care for median nerve compression.",
      },
      {
        title: "The Median Nerve",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/upper-limb/nerves/median-nerve/",
        note: "Motor branches, palmar cutaneous branch, and clinical tests.",
      },
    ],
  },
  {
    id: "pns-ulnar-left",
    name: "Left Ulnar Nerve",
    latinName: "Nervus ulnaris sinister",
    system: "peripheral",
    subsystem: "Medial Cord Terminal Branch (C8–T1)",
    region: "upper_limb",
    color: "#facc15",
    radiusMm: 2.1,
    points: [
      [0.194, 1.375, -0.016],
      [0.210, 1.318, -0.014],
      [0.224, 1.255, -0.014],
      [0.236, 1.182, -0.018],
      [0.245, 1.11, -0.022],
      [0.268, 1.02, -0.008],
      [0.295, 0.928, 0.004],
      [0.315, 0.85, 0.012],
      [0.330, 0.78, 0.020],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "50–68 m/s (intrinsic hand precision & pinky-side sensation)",
    whatItDoes:
      "Operates the majority of the tiny intrinsic muscles inside the left hand—spreading the fingers apart, pulling them together, and steadying fine finger posture—while providing sensation to the entire pinky finger and the pinky-side half of the ring finger.",
    pathwaySummary:
      "Emerges from the medial cord of the left brachial plexus (roots C8–T1), glides down the inner upper arm, passes directly behind the bony medial epicondyle of the elbow inside the cubital tunnel, tracks along the ulna bone in the forearm, and enters the hand through Guyon's canal beside the pisiform bone.",
    connectedTo: [
      "pns-brachial-plexus-left",
      "art-brachial-left",
      "art-radial-ulnar-left",
    ],
    clinicalRelevance:
      "Resting elbows on hard desks or sleeping with bent elbows traps the nerve inside the cubital tunnel—causing cubital tunnel syndrome with tingling in the ring and pinky fingers and clumsy finger spreading. It is the exact unprotected cable you jolt when hitting your 'funny bone.'",
    funFact:
      "That sharp electric shock from bumping your elbow isn't a bone sensation at all—it is raw mechanical compression of the ulnar nerve sandwiched between skin and the humerus bone (a pun on 'humerus' and 'humorous').",
    researchSectionId: "peripheral-somatic-nerves",
    sources: [
      {
        title: "The Ulnar Nerve",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/upper-limb/nerves/ulnar-nerve/",
        note: "Course behind the medial epicondyle, Guyon's canal, and intrinsic hand muscles.",
      },
      {
        title: "Peripheral Neuropathy",
        publisher: "NINDS / NIH",
        url: "https://www.ninds.nih.gov/health-information/disorders/peripheral-neuropathy",
        note: "Explains entrapment mononeuropathies such as cubital tunnel syndrome.",
      },
    ],
  },
  {
    id: "pns-ulnar-right",
    name: "Right Ulnar Nerve",
    latinName: "Nervus ulnaris dexter",
    system: "peripheral",
    subsystem: "Medial Cord Terminal Branch (C8–T1)",
    region: "upper_limb",
    color: "#facc15",
    radiusMm: 2.1,
    points: [
      [-0.194, 1.375, -0.016],
      [-0.210, 1.318, -0.014],
      [-0.224, 1.255, -0.014],
      [-0.236, 1.182, -0.018],
      [-0.245, 1.11, -0.022],
      [-0.268, 1.02, -0.008],
      [-0.295, 0.928, 0.004],
      [-0.315, 0.85, 0.012],
      [-0.330, 0.78, 0.020],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "50–68 m/s (intrinsic hand precision & pinky-side sensation)",
    whatItDoes:
      "Controls fine dexterity across the right hand—especially the interosseous muscles used by musicians, artists, and typists—and relays touch, warmth, and pain from the medial palm, little finger, and medial half of the ring finger.",
    pathwaySummary:
      "Runs off the medial cord of the right brachial plexus down the inner arm, hugs the groove behind the medial elbow epicondyle, travels alongside the ulnar artery down the forearm's pinky side, passes over the carpal tunnel roof inside Guyon's canal, and curves deeply across the palm.",
    connectedTo: [
      "pns-brachial-plexus-right",
      "art-brachial-right",
      "art-radial-ulnar-right",
    ],
    clinicalRelevance:
      "Cyclists gripping drop handlebars for long rides can compress the right ulnar nerve inside Guyon's canal at the wrist ('handlebar palsy'), weakening thumb-to-index pinching and numbing the pinky without hurting the elbow.",
    funFact:
      "Nicknamed the 'musician's nerve,' the ulnar nerve drives more individual hand muscles than the median and radial nerves combined, making independent finger spreading possible for piano chords and guitar frets.",
    researchSectionId: "peripheral-somatic-nerves",
    sources: [
      {
        title: "The Ulnar Nerve",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/upper-limb/nerves/ulnar-nerve/",
        note: "Covers cubital tunnel, Guyon's canal, and Froment's sign.",
      },
      {
        title: "Peripheral Nerve Disorders",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/peripheralnervedisorders.html",
        note: "Clinical context on nerve entrapment and protective padding.",
      },
    ],
  },
  {
    id: "pns-intercostal-thoracic",
    name: "Thoracic Intercostal Nerves (T1–T11)",
    latinName: "Nervi intercostales (T1–T11)",
    system: "peripheral",
    subsystem: "Segmental Thoracic Spinal Nerves",
    region: "thorax",
    color: "#eab308",
    radiusMm: 2.0,
    points: [
      [-0.018, 1.32, -0.056],
      [-0.088, 1.30, -0.044],
      [-0.140, 1.275, -0.008],
      [-0.132, 1.255, 0.058],
      [0.0, 1.248, 0.088],
      [0.132, 1.255, 0.058],
      [0.140, 1.275, -0.008],
      [0.088, 1.30, -0.044],
      [0.018, 1.32, -0.056],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "45–65 m/s (segmental motor & dermatomal sensory rings)",
    whatItDoes:
      "Form eleven stacked pairs of wrap-around nerves between the ribs that lift and stabilize the ribcage during every breath, tense the upper abdominal wall during coughing or posture bracing, and carry skin sensation in horizontal bands around the chest.",
    pathwaySummary:
      "This representative mid-thoracic loop illustrates the bilateral anterior rami of thoracic spinal nerves T1–T11: exiting beside the thoracic spine, tucked inside the costal groove beneath each rib directly below the intercostal vein and artery, wrapping forward around the chest wall to meet near the sternum.",
    connectedTo: [
      "cns-spinal-thoracic",
      "organ-ribcage",
      "organ-spine",
      "ans-sympathetic-chain-left",
      "ans-sympathetic-chain-right",
    ],
    clinicalRelevance:
      "Because they travel in strict single-rib bands without forming a plexus, dormant shingles virus (herpes zoster) flaring along one thoracic nerve creates an unmistakable painful blistering stripe wrapping halfway around one side of the chest—stopping sharply at the midline.",
    funFact:
      "Under each rib sits a famous 'VAN' sandwich from top to bottom—Vein, Artery, Nerve—so emergency physicians always slide breathing needles or chest tubes along the top border of the rib below to keep the intercostal nerve completely safe.",
    researchSectionId: "spinal-cord-and-reflexes",
    sources: [
      {
        title: "Anatomy, Thorax, Intercostal Nerves",
        publisher: "StatPearls / NCBI Bookshelf",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK538275/",
        note: "Covers T1–T11 segmental pathways, costal groove relations, and nerve blocks.",
      },
      {
        title: "13.4 The Peripheral Nervous System",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/13-4-the-peripheral-nervous-system",
        note: "Explains thoracic nerves staying independent instead of forming plexuses.",
      },
    ],
  },
  {
    id: "pns-femoral-left",
    name: "Left Femoral & Saphenous Nerve",
    latinName: "Nervus femoralis et saphenus sinister",
    system: "peripheral",
    subsystem: "Lumbar Plexus (L2–L4)",
    region: "lower_limb",
    color: "#facc15",
    radiusMm: 2.5,
    points: [
      [0.032, 1.02, -0.044],
      [0.045, 0.99, -0.035],
      [0.072, 0.935, 0.002],
      [0.092, 0.88, 0.035],
      [0.098, 0.77, 0.048],
      [0.095, 0.66, 0.045],
      [0.088, 0.56, 0.034],
      [0.082, 0.48, 0.020],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "55–72 m/s (quadriceps extension & patellar knee-jerk reflex)",
    whatItDoes:
      "Commands the hip flexors and the large quadriceps muscles on the front of the left thigh to straighten the knee during walking, climbing stairs, and standing up, while extending downward as the saphenous nerve to sense touch along the inner shin and ankle.",
    pathwaySummary:
      "Forms from lumbar nerve roots L2–L4 within the psoas muscle, slips beneath the inguinal ligament just lateral to the femoral artery, fans into motor and skin branches across the anterior thigh, and continues medially toward the knee and inner leg as the purely sensory saphenous nerve.",
    connectedTo: [
      "cns-spinal-lumbar",
      "art-femoral-left",
      "art-iliac-left",
    ],
    clinicalRelevance:
      "The femoral nerve forms the entire wire loop of the doctor's classic knee-jerk (patellar) reflex hammer test—tapping below the kneecap stretches the quadriceps and fires an instant L2–L4 spinal reflex. Injury makes the knee buckle when stepping downstairs.",
    funFact:
      "In the groin, medical teams remember structures from outer hip inward with the acronym 'NAVEL': Nerve (femoral), Artery, Vein, Empty space, Lymphatics—keeping the femoral nerve safely lateral to the big pulse vessels.",
    researchSectionId: "spinal-cord-and-reflexes",
    sources: [
      {
        title: "The Femoral Nerve",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/lower-limb/nerves/femoral-nerve/",
        note: "Lumbar plexus roots, femoral triangle relations, and saphenous continuation.",
      },
      {
        title: "13.4 The Peripheral Nervous System",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/13-4-the-peripheral-nervous-system",
        note: "Covers lumbar plexus branches serving the anterior thigh.",
      },
    ],
  },
  {
    id: "pns-femoral-right",
    name: "Right Femoral & Saphenous Nerve",
    latinName: "Nervus femoralis et saphenus dexter",
    system: "peripheral",
    subsystem: "Lumbar Plexus (L2–L4)",
    region: "lower_limb",
    color: "#facc15",
    radiusMm: 2.5,
    points: [
      [-0.032, 1.02, -0.044],
      [-0.045, 0.99, -0.035],
      [-0.072, 0.935, 0.002],
      [-0.092, 0.88, 0.035],
      [-0.098, 0.77, 0.048],
      [-0.095, 0.66, 0.045],
      [-0.088, 0.56, 0.034],
      [-0.082, 0.48, 0.020],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "55–72 m/s (quadriceps extension & patellar knee-jerk reflex)",
    whatItDoes:
      "Drives right hip flexion and forceful knee extension through the quadriceps femoris while supplying light touch and pain sensation to the front of the right thigh and continuing down the inner knee as the saphenous nerve.",
    pathwaySummary:
      "Arises from spinal nerve roots L2–L4, exits the lateral edge of the psoas major muscle, passes beneath the right inguinal ligament outside the femoral artery sheath, branches quickly into anterior thigh muscle trunks, and sends its longest sensory branch (saphenous) past the medial knee.",
    connectedTo: [
      "cns-spinal-lumbar",
      "art-femoral-right",
      "art-iliac-right",
    ],
    clinicalRelevance:
      "Surgeons and anesthesiologists commonly numb this nerve with an ultrasound-guided femoral nerve block before knee replacement or thigh fracture repair, cutting severe pain without putting the whole brain to sleep.",
    funFact:
      "Its saphenous branch is the longest purely sensory nerve branch in the human lower body, traveling all the way from the groin down past the knee to the arch of the inner foot.",
    researchSectionId: "spinal-cord-and-reflexes",
    sources: [
      {
        title: "The Femoral Nerve",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/lower-limb/nerves/femoral-nerve/",
        note: "Anatomical course beneath the inguinal ligament and clinical nerve blocks.",
      },
      {
        title: "Peripheral Nerve Disorders",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/peripheralnervedisorders.html",
        note: "General reference on localized leg nerve compression and neuropathy.",
      },
    ],
  },
  {
    id: "pns-sciatic-left",
    name: "Left Sciatic Nerve",
    latinName: "Nervus ischiadicus sinister",
    system: "peripheral",
    subsystem: "Sacral Plexus (L4–S3)",
    region: "lower_limb",
    color: "#facc15",
    radiusMm: 4.1,
    points: [
      [0.035, 0.93, -0.055],
      [0.072, 0.90, -0.060],
      [0.105, 0.86, -0.062],
      [0.108, 0.77, -0.055],
      [0.102, 0.66, -0.045],
      [0.100, 0.56, -0.038],
      [0.098, 0.49, -0.032],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "50–68 m/s (largest & thickest single nerve in the body)",
    whatItDoes:
      "Serves as the main neural trunk for the entire back of the left leg—powering the hamstring muscles that bend the knee and pull the hip back, and carrying every motor and sensory cable destined for the lower leg, ankle, and foot.",
    pathwaySummary:
      "Assembles from sacral plexus roots L4–S3 inside the pelvis, leaves through the greater sciatic foramen below the piriformis muscle, sweeps deep beneath the gluteal muscles halfway between the sit-bone and outer hip, runs straight down the back of the thigh, and forks just above the back of the knee (popliteal fossa) into tibial and common fibular nerves.",
    connectedTo: [
      "cns-cauda-equina",
      "pns-tibial-fibular-left",
      "art-iliac-left",
    ],
    clinicalRelevance:
      "Compression or inflammation of its lower-back nerve roots—most often from a herniated lumbar disc—triggers sciatica: burning, electric-shock, or aching pain shooting from the buttock down the back of the thigh and calf. Safe gluteal injections target the upper-outer quadrant to avoid hitting it.",
    funFact:
      "At its widest point inside the buttock, the sciatic nerve is roughly as thick as an adult thumb (about 1.5–2 cm wide), making it both the thickest and longest single nerve cable in the human body.",
    researchSectionId: "peripheral-somatic-nerves",
    sources: [
      {
        title: "Anatomy, Sciatic Nerve",
        publisher: "StatPearls / NCBI Bookshelf",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK482431/",
        note: "Covers L4–S3 roots, greater sciatic foramen exit, and popliteal bifurcation.",
      },
      {
        title: "Sciatica",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/sciatica.html",
        note: "Plain-English guide to sciatic pain, disc compression, and symptoms.",
      },
    ],
  },
  {
    id: "pns-sciatic-right",
    name: "Right Sciatic Nerve",
    latinName: "Nervus ischiadicus dexter",
    system: "peripheral",
    subsystem: "Sacral Plexus (L4–S3)",
    region: "lower_limb",
    color: "#facc15",
    radiusMm: 4.1,
    points: [
      [-0.035, 0.93, -0.055],
      [-0.072, 0.90, -0.060],
      [-0.105, 0.86, -0.062],
      [-0.108, 0.77, -0.055],
      [-0.102, 0.66, -0.045],
      [-0.100, 0.56, -0.038],
      [-0.098, 0.49, -0.032],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "50–68 m/s (largest & thickest single nerve in the body)",
    whatItDoes:
      "Forms the superhighway connecting the lower spine to the back of the right thigh, calf, and foot—driving knee flexion, hip extension, and indirectly all ankle and toe movements plus nearly all lower-leg skin sensation.",
    pathwaySummary:
      "Merges from anterior rami L4–S3 in front of the right sacrum, emerges inferior to the piriformis muscle into the deep buttock, tracks vertically down the posterior thigh deep to the biceps femoris muscle, and separates near the top of the right popliteal fossa into tibial and common fibular trunks.",
    connectedTo: [
      "cns-cauda-equina",
      "pns-tibial-fibular-right",
      "art-iliac-right",
    ],
    clinicalRelevance:
      "Tightness or spasm of the deep piriformis muscle in the buttock can irritate the right sciatic nerve directly ('piriformis syndrome'), mimicking a lumbar disc herniation. Sitting on a thick wallet in the back pocket can trigger the same dull ache.",
    funFact:
      "Inside its tough outer sheath, the sciatic nerve is already secretly bundled into two separate highways—the tibial and common fibular divisions—wrapped side-by-side until they physically part ways behind the knee.",
    researchSectionId: "peripheral-somatic-nerves",
    sources: [
      {
        title: "Anatomy, Sciatic Nerve",
        publisher: "StatPearls / NCBI Bookshelf",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK482431/",
        note: "Detailed anatomy and relationship to the piriformis muscle.",
      },
      {
        title: "The Sciatic Nerve",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/lower-limb/nerves/sciatic-nerve/",
        note: "Course through the gluteal region and posterior compartment of the thigh.",
      },
    ],
  },
  {
    id: "pns-tibial-fibular-left",
    name: "Left Tibial & Common Fibular Nerves",
    latinName: "Nervus tibialis et fibularis communis sinister",
    system: "peripheral",
    subsystem: "Sciatic Terminal Divisions (L4–S3)",
    region: "lower_limb",
    color: "#eab308",
    radiusMm: 2.3,
    points: [
      [0.098, 0.49, -0.032],
      [0.106, 0.43, -0.022],
      [0.104, 0.34, -0.020],
      [0.102, 0.23, -0.016],
      [0.100, 0.12, -0.010],
      [0.101, 0.065, 0.008],
      [0.102, 0.04, 0.040],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "45–62 m/s (calf push-off, ankle lift & foot sole sensation)",
    whatItDoes:
      "Together handle every muscle below the left knee: the tibial branch powers calf push-off, tiptoe standing, and sole sensation, while its partner common fibular (peroneal) branch lifts the ankle and toes upward and feels the top of the foot.",
    pathwaySummary:
      "Splits from the left sciatic nerve at the back of the knee. The tibial division drops vertically deep behind the calf beside the posterior tibial vessels and bends behind the inner ankle into the sole; the common fibular division wraps around the outer fibular neck down toward the front shin and top of the foot.",
    connectedTo: [
      "pns-sciatic-left",
      "art-tibial-pedis-left",
    ],
    clinicalRelevance:
      "Because the common fibular nerve loops right under the skin around the bony outer neck of the fibula, tight leg casts, knee dislocations, or sitting cross-legged for hours can compress it and cause 'foot drop'—the toes drag on the floor with every step.",
    funFact:
      "Tapping your Achilles tendon tests the S1 spinal root through the tibial nerve; lifting your foot against gravity tests L4–L5 through the common fibular nerve—giving doctors a two-second map of lower-back nerve health.",
    researchSectionId: "peripheral-somatic-nerves",
    sources: [
      {
        title: "Anatomy, Bony Pelvis and Lower Limb: Common Peroneal Nerve",
        publisher: "StatPearls / NCBI Bookshelf",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK532968/",
        note: "Explains the fibular-neck wrapping course and foot drop injuries.",
      },
      {
        title: "Anatomy, Bony Pelvis and Lower Limb: Tibial Nerve",
        publisher: "StatPearls / NCBI Bookshelf",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK537028/",
        note: "Covers posterior calf motor supply and tarsal tunnel syndrome.",
      },
    ],
  },
  {
    id: "pns-tibial-fibular-right",
    name: "Right Tibial & Common Fibular Nerves",
    latinName: "Nervus tibialis et fibularis communis dexter",
    system: "peripheral",
    subsystem: "Sciatic Terminal Divisions (L4–S3)",
    region: "lower_limb",
    color: "#eab308",
    radiusMm: 2.3,
    points: [
      [-0.098, 0.49, -0.032],
      [-0.106, 0.43, -0.022],
      [-0.104, 0.34, -0.020],
      [-0.102, 0.23, -0.016],
      [-0.100, 0.12, -0.010],
      [-0.101, 0.065, 0.008],
      [-0.102, 0.04, 0.040],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "45–62 m/s (calf push-off, ankle lift & foot sole sensation)",
    whatItDoes:
      "Drive balance, walking push-off, ankle rolling, and toe curling/lifting in the right lower leg and foot, while reporting ground texture, temperature, and pain from the heel, sole, outer shin, and top of the foot.",
    pathwaySummary:
      "Branches from the right sciatic nerve at the popliteal fossa behind the knee. The tibial division descends down the back of the calf into the tarsal tunnel beneath the inner ankle bone, while the common fibular division curves across the fibular neck to feed the front and outer leg compartments down to the dorsal foot.",
    connectedTo: [
      "pns-sciatic-right",
      "art-tibial-pedis-right",
    ],
    clinicalRelevance:
      "Entrapment of the tibial division beneath the inner ankle's flexor retinaculum produces tarsal tunnel syndrome—the ankle version of carpal tunnel—causing burning, tingling, or electric aches along the arch and sole of the foot after long standing.",
    funFact:
      "A tiny sliver of the deep fibular branch supplies skin sensation exclusively in the V-shaped webbing between your big toe and second toe—giving doctors an instant target spot to test right fibular nerve integrity.",
    researchSectionId: "peripheral-somatic-nerves",
    sources: [
      {
        title: "Anatomy, Bony Pelvis and Lower Limb: Tibial Nerve",
        publisher: "StatPearls / NCBI Bookshelf",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK537028/",
        note: "Posterior compartment innervation and tarsal tunnel entrapment.",
      },
      {
        title: "Anatomy, Bony Pelvis and Lower Limb: Common Peroneal Nerve",
        publisher: "StatPearls / NCBI Bookshelf",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK532968/",
        note: "Dorsiflexion, eversion, and sensory distribution to the foot.",
      },
    ],
  },
  {
    id: "ans-sympathetic-chain-left",
    name: "Left Sympathetic Chain Ganglia",
    latinName: "Truncus sympathicus sinister (T1–L2)",
    system: "autonomic",
    subsystem: "Sympathetic Paravertebral Trunk",
    region: "spine_trunk",
    color: "#10b981",
    radiusMm: 2.6,
    points: [
      [0.026, 1.44, -0.048],
      [0.026, 1.37, -0.048],
      [0.026, 1.30, -0.048],
      [0.026, 1.23, -0.048],
      [0.026, 1.16, -0.048],
      [0.026, 1.09, -0.048],
      [0.026, 1.02, -0.048],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "1–15 m/s (thinly myelinated B & unmyelinated C visceral fibers)",
    whatItDoes:
      "Acts as the left-side relay ladder for the body's 'fight-or-flight' response—distributing rapid adrenaline-linked signals that speed the heart, widen airways, raise blood pressure, trigger sweating, and shift blood flow to working muscles under stress or exercise.",
    pathwaySummary:
      "A beaded vertical cord of paired autonomic ganglia lying just alongside the left edges of the vertebral bodies from the stellate ganglion at the base of the neck (~T1) down to L2 in the upper lumbar spine. Short spinal wires feed preganglionic impulses in, which then shoot up, down, or straight out to the heart, lungs, sweat glands, blood vessels, and abdominal splanchnic nerves.",
    connectedTo: [
      "cns-spinal-thoracic",
      "cns-spinal-lumbar",
      "organ-spine",
      "ans-cardiac-plexus",
      "ans-celiac-enteric-plexus",
      "pns-intercostal-thoracic",
    ],
    clinicalRelevance:
      "Damage to the upper end (stellate ganglion) produces Horner syndrome on the left face: a slightly droopy eyelid, smaller pupil, and dry non-sweating skin. Physicians also use targeted sympathetic ganglion blocks to interrupt stubborn chronic pain or extreme hand sweating.",
    funFact:
      "Unlike somatic motor nerves that run in one unbroken cable from spine to muscle, sympathetic signals always stop to 'change trains' inside a relay ganglion—allowing one spinal signal to fan out simultaneously across dozens of organs.",
    researchSectionId: "autonomic-regulation",
    sources: [
      {
        title: "Anatomy, Autonomic Nervous System",
        publisher: "StatPearls / NCBI Bookshelf",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK539845/",
        note: "Covers thoracolumbar outflow and paravertebral sympathetic chain structure.",
      },
      {
        title: "15.1 Divisions of the Autonomic Nervous System",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/15-1-divisions-of-the-autonomic-nervous-system",
        note: "Clear overview of sympathetic chain ganglia and fight-or-flight reflexes.",
      },
    ],
  },
  {
    id: "ans-sympathetic-chain-right",
    name: "Right Sympathetic Chain Ganglia",
    latinName: "Truncus sympathicus dexter (T1–L2)",
    system: "autonomic",
    subsystem: "Sympathetic Paravertebral Trunk",
    region: "spine_trunk",
    color: "#10b981",
    radiusMm: 2.6,
    points: [
      [-0.026, 1.44, -0.048],
      [-0.026, 1.37, -0.048],
      [-0.026, 1.30, -0.048],
      [-0.026, 1.23, -0.048],
      [-0.026, 1.16, -0.048],
      [-0.026, 1.09, -0.048],
      [-0.026, 1.02, -0.048],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "1–15 m/s (thinly myelinated B & unmyelinated C visceral fibers)",
    whatItDoes:
      "Provides the right-side thoracolumbar distribution ladder for involuntary fight-or-flight control—coordinating blood-vessel tone, pupil dilation, sweat release, and rapid energy mobilization across the right half of the trunk and limbs as well as internal thoracic and abdominal organs.",
    pathwaySummary:
      "Runs vertically along the right side of the thoracic and upper lumbar vertebral column from the fused stellate (cervicothoracic) ganglion down to L2, receiving preganglionic fibers via white rami communicantes and sending postganglionic fibers out through gray rami, cardiac nerves, and splanchnic trunks.",
    connectedTo: [
      "cns-spinal-thoracic",
      "cns-spinal-lumbar",
      "organ-spine",
      "ans-cardiac-plexus",
      "ans-celiac-enteric-plexus",
      "pns-intercostal-thoracic",
    ],
    clinicalRelevance:
      "High spinal cord injuries above T6 can disconnect the sympathetic chain from calm brainstem control, triggering autonomic dysreflexia—a dangerous sudden spike in blood pressure and pounding headache set off by an everyday bladder or skin irritation below the injury.",
    funFact:
      "Every single blood vessel in your skin is under continuous gentle 'tone' from the sympathetic chain; simply dialing that signal up or down instantly makes you pale with cold or flush warm after exercise.",
    researchSectionId: "autonomic-regulation",
    sources: [
      {
        title: "Anatomy, Autonomic Nervous System",
        publisher: "StatPearls / NCBI Bookshelf",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK539845/",
        note: "Details white/gray rami communicantes and visceral distribution.",
      },
      {
        title: "Autonomic Nervous System Disorders",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/autonomicnervoussystemdisorders.html",
        note: "Patient-friendly summary of autonomic dysfunction and dysautonomia.",
      },
    ],
  },
  {
    id: "ans-cardiac-plexus",
    name: "Cardiac & Pulmonary Autonomic Plexus",
    latinName: "Plexus cardiacus et pulmonalis",
    system: "autonomic",
    subsystem: "Thoracic Visceral Autonomic Hub",
    region: "thorax",
    color: "#2dd4bf",
    radiusMm: 2.8,
    points: [
      [0.026, 1.35, -0.040],
      [0.018, 1.325, -0.012],
      [0.004, 1.305, 0.014],
      [0.020, 1.285, 0.030],
      [0.034, 1.265, 0.040],
      [-0.014, 1.298, 0.018],
      [-0.046, 1.285, 0.012],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "1–12 m/s (dual vagal brake & sympathetic accelerator fibers)",
    whatItDoes:
      "Acts as the fine-tuning thermostat perched above the heart and airways—blending sympathetic 'gas pedal' signals (faster heartbeat, stronger pumping, wider bronchi) with parasympathetic vagal 'brake pedal' signals (slower resting pulse, narrower resting airways).",
    pathwaySummary:
      "Weaves together beneath and around the aortic arch and tracheal bifurcation, uniting incoming cardiac branches from both left and right sympathetic chains with descending parasympathetic fibers from the vagus nerves (CN X), then fanning out across the heart's pacemaker nodes, coronary vessels, and both lung roots.",
    connectedTo: [
      "cns-cn10-vagus",
      "ans-sympathetic-chain-left",
      "ans-sympathetic-chain-right",
      "organ-heart",
      "organ-lung-left",
      "organ-lung-right",
      "art-aorta-arch",
    ],
    clinicalRelevance:
      "Imbalance here drives everyday sensations and serious disorders alike: diabetic autonomic neuropathy can flatten normal heart-rate variability and mask chest pain during a heart attack, while overactive vagal firing triggers fainting (vasovagal syncope). Athletes often train stronger resting vagal braking, giving them calm 45–55 bpm pulses.",
    funFact:
      "Your heart's built-in pacemaker naturally wants to beat around 100 times per minute all by itself; it only rests peacefully near 60–75 bpm because the vagus nerve keeps applying a steady gentle brake through this plexus.",
    researchSectionId: "autonomic-regulation",
    sources: [
      {
        title: "Anatomy, Thorax, Heart",
        publisher: "StatPearls / NCBI Bookshelf",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK470256/",
        note: "Covers cardiac autonomic plexus control of SA/AV nodes and coronary tone.",
      },
      {
        title: "15.2 Autonomic Reflexes and Homeostasis",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/15-2-autonomic-reflexes-and-homeostasis",
        note: "Explains dual sympathetic and parasympathetic control of heart and lungs.",
      },
    ],
  },
  {
    id: "ans-celiac-enteric-plexus",
    name: "Celiac Ganglion & Enteric Nervous System",
    latinName: "Plexus coeliacus et systema nervosum entericum",
    system: "autonomic",
    subsystem: "Abdominal Autonomic & Gut Brain",
    region: "abdomen_pelvis",
    color: "#2dd4bf",
    radiusMm: 3.2,
    points: [
      [-0.024, 1.15, -0.044],
      [0.024, 1.15, -0.044],
      [0.0, 1.128, -0.018],
      [0.0, 1.11, 0.008],
      [0.044, 1.112, 0.032],
      [-0.044, 1.12, 0.028],
      [0.0, 1.072, 0.020],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "0.5–10 m/s (visceral sensory, splanchnic & gut peristalsis)",
    whatItDoes:
      "Serves as the largest autonomic nerve hub in the abdomen—popularly called the 'solar plexus'—coordinating blood flow, digestive secretions, and wave-like gut contractions across the stomach, liver, pancreas, gallbladder, spleen, and intestines through the semi-independent enteric nervous system.",
    pathwaySummary:
      "Surrounds the base of the celiac trunk and superior mesenteric artery directly in front of the upper abdominal aorta at T12–L1, integrating sympathetic splanchnic nerves from the chain ganglia with parasympathetic fibers from the vagus nerve (CN X), then radiating outward to wrap the liver, stomach, and intestinal wall nerve layers.",
    connectedTo: [
      "ans-sympathetic-chain-left",
      "ans-sympathetic-chain-right",
      "cns-cn10-vagus",
      "art-celiac-trunk",
      "art-mesenteric-superior",
      "organ-stomach",
      "organ-liver",
      "organ-kidney-left",
      "organ-kidney-right",
    ],
    clinicalRelevance:
      "A sharp punch right below the breastbone shocks this exposed nerve hub, briefly disrupting diaphragm rhythm—the classic feeling of getting 'the wind knocked out.' Because upper abdominal organ pain signals converge here, doctors can perform a celiac plexus block to relieve severe pancreatic pain.",
    funFact:
      "The enteric nervous system lining your digestive tract holds roughly 200 to 600 million neurons—more than the entire spinal cord—and earns the nickname 'second brain' because it can run full digestive waves even without instructions from your head.",
    researchSectionId: "autonomic-regulation",
    sources: [
      {
        title: "Anatomy, Abdomen and Pelvis: Celiac Plexus",
        publisher: "StatPearls / NCBI Bookshelf",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK531451/",
        note: "Covers T12–L1 location around the celiac trunk and pain-relay pathways.",
      },
      {
        title: "Autonomic Nervous System Disorders",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/autonomicnervoussystemdisorders.html",
        note: "Describes how autonomic damage impacts stomach emptying and digestion.",
      },
    ],
  },
];
