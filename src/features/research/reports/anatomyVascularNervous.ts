/**
 * Adult Human Vascular & Nervous Systems — Interactive Anatomy Reference (Research v2).
 * Mirrors handovers/open/research/anatomy-vascular-nervous.json verbatim.
 * Import-free so plain Node tests and Vite/TypeScript builds share one clean data module.
 */
export const ANATOMY_REPORT = {
  "version": 1,
  "kind": "report",
  "id": "anatomy-vascular-nervous",
  "title": "Adult Human Vascular & Nervous Systems — Interactive Anatomy Reference",
  "subject": "Human Anatomy — Vascular & Nervous Systems",
  "question": "How do the adult human arterial, venous, pulmonary, central, peripheral, and autonomic systems coordinate oxygen delivery, rapid electrical signaling, and neurovascular homeostasis across the body?",
  "status": "done",
  "startedAt": 1798228800000,
  "updatedAt": 1798232400000,
  "by": {
    "code": "ANATOMY",
    "emoji": "❤️"
  },
  "premises": [
    {
      "id": "p1",
      "text": "The adult cardiovascular system operates as two closed loops in series—a high-pressure systemic circuit and a low-pressure pulmonary circuit—whose flow obeys pressure-resistance hemodynamics modulated by elastic arterial walls, resistance arterioles, and compliant venous reservoirs."
    },
    {
      "id": "p2",
      "text": "Rapid whole-body signaling depends on a strict structural hierarchy dividing central integration (brain and spinal cord) from peripheral distribution (cranial nerves, spinal plexuses, and dermatomes), accelerated by voltage-gated action potentials and myelin sheath insulation."
    },
    {
      "id": "p3",
      "text": "Tissue perfusion and neural activity are bidirectionally coupled: autonomic baroreflex loops stabilize systemic arterial pressure beat-to-beat while the neurovascular unit and blood-brain barrier match local cerebral blood flow to metabolic demand within a protected chemical microenvironment."
    }
  ],
  "thinking": [
    {
      "at": 1798228800000,
      "kind": "plan",
      "text": "Mapped the seven anatomical chapters directly to the 3D anatomy viewer: systemic arteries, venous return, pulmonary circulation, CNS, PNS, autonomic control, and cerebral neurovascular coupling.",
      "sources": [
        "openstax-pathways",
        "openstax-nervous-overview",
        "nhlbi-blood-flow"
      ],
      "learn": "Studying vascular and nervous trees together highlights how pressure waves and electrical impulses share the same body corridors—neurovascular bundles run side by side inside protective fascial sheaths."
    },
    {
      "at": 1798229200000,
      "kind": "wrote",
      "fills": "arterial-system",
      "text": "Compiled systemic arterial hemodynamics, Windkessel recoil of the aorta, coronary perfusion during diastole, and Poiseuille arteriolar resistance across the high-pressure arterial tree.",
      "sources": [
        "openstax-hemodynamics",
        "openstax-pathways",
        "aha-blood-pressure",
        "statpearls-blood-vessels"
      ],
      "learn": "Because resistance scales inversely with the fourth power of vessel radius (r^4), cutting an arteriole's radius in half increases flow resistance sixteen-fold."
    },
    {
      "at": 1798229650000,
      "kind": "wrote",
      "fills": "venous-return",
      "text": "Drafted venous return mechanics covering the vena cava, bicuspid venous valves, skeletal muscle and respiratory pumps, and high-capacitance venous pooling.",
      "sources": [
        "statpearls-blood-vessels",
        "openstax-hemodynamics",
        "openstax-pathways",
        "nhlbi-blood-flow"
      ],
      "learn": "Roughly 60–64% of total blood volume rests in the systemic veins at any moment, turning the venous bed into a dynamic volume reserve that adjusts cardiac preload."
    },
    {
      "at": 1798230100000,
      "kind": "wrote",
      "fills": "pulmonary-circuit",
      "text": "Integrated pulmonary circulation pressure ranges, alveolar-capillary gas diffusion, and hypoxic pulmonary vasoconstriction that keeps blood matched to ventilated air sacs.",
      "sources": [
        "statpearls-pulmonary-circ",
        "nhlbi-blood-flow",
        "openstax-pathways"
      ],
      "learn": "Unlike systemic vessels that dilate when oxygen drops, pulmonary arterioles constrict in low-oxygen regions to reroute blood away from poorly ventilated alveoli."
    },
    {
      "at": 1798230550000,
      "kind": "wrote",
      "fills": "central-nervous",
      "text": "Outlined CNS organization from cerebral cortex and brainstem through ascending and descending spinal cord tracts, paired with action potential propagation along myelinated axons.",
      "sources": [
        "openstax-nervous-overview",
        "openstax-action-potential",
        "statpearls-cns"
      ],
      "learn": "Gray matter houses neuron cell bodies and synapses for local computation; white matter packs myelinated tracts that carry signals rapidly between brain lobes and spinal segments."
    },
    {
      "at": 1798231000000,
      "kind": "wrote",
      "fills": "peripheral-nerves",
      "text": "Mapped the peripheral nervous system across cranial nerves, the brachial plexus, the sciatic nerve, and the overlapping clinical logic of dermatomes versus peripheral nerve fields.",
      "sources": [
        "openstax-nervous-overview",
        "statpearls-brachial-plexus",
        "openstax-action-potential"
      ],
      "learn": "A nerve plexus reshuffles spinal root fibers (C5–T1 for the arm, L4–S3 for the posterior leg) so a single injured spinal root rarely paralyzes an entire limb muscle alone."
    },
    {
      "at": 1798231450000,
      "kind": "wrote",
      "fills": "autonomic-control",
      "text": "Synthesized dual autonomic innervation via the sympathetic chain and parasympathetic division, anchoring beat-to-beat pressure stability in the carotid and aortic baroreceptor reflex.",
      "sources": [
        "openstax-ans-divisions",
        "statpearls-baroreceptors"
      ],
      "learn": "The sinoatrial node would beat near 100 times per minute on its own; steady resting vagus nerve tone slows it down to roughly 60–80 beats per minute."
    },
    {
      "at": 1798231900000,
      "kind": "wrote",
      "fills": "neurovascular-coupling",
      "text": "Added cerebral collateral anatomy of the Circle of Willis—noting frequent incomplete variants—alongside blood-brain barrier tight junctions and neurovascular unit coupling.",
      "sources": [
        "statpearls-circle-of-willis",
        "statpearls-bbb",
        "statpearls-baroreceptors"
      ],
      "learn": "Textbook diagrams show a complete arterial ring at the base of the brain, yet many healthy adults carry hypoplastic or absent communicating arteries that alter stroke collateral reserve."
    },
    {
      "at": 1798232400000,
      "kind": "wrote",
      "fills": "closing",
      "text": "Verified all 21 claims against 14 authoritative references, confirmed all 20 glossary terms appear in context, and synthesized the closing summary, consensus, and thesis.",
      "sources": [
        "openstax-hemodynamics",
        "statpearls-circle-of-willis",
        "statpearls-bbb"
      ],
      "learn": "Strong anatomy references pair structural maps with variation notes and homeostatic feedback loops so learners understand both where a vessel sits and why it behaves dynamically."
    }
  ],
  "sections": [
    {
      "id": "arterial-system",
      "heading": "1. The Systemic Arterial Tree & High-Pressure Distribution",
      "status": "done",
      "body": "Every rhythmic contraction triggered by the sinoatrial node drives the left ventricle to eject oxygenated blood through the aortic valve into the aorta, the body's largest elastic artery. Thick lamellae of elastin inside the aortic tunica media expand during systole and recoil during diastole—the Windkessel effect—smoothing discrete ventricular pulses into continuous forward perfusion across resting adult pressures centered below 120/80 mmHg. Immediately distal to the valve cusps, the left and right coronary arteries branch off the aortic sinuses to perfuse the myocardium itself, receiving the bulk of their flow during ventricular diastole when cardiac wall compression relaxes.\n\nFrom the aortic arch, three major trunks supply the head and upper limbs: the brachiocephalic trunk (splitting into the right subclavian and right common carotid artery), the left common carotid artery, and the left subclavian artery. The descending thoracic and abdominal aorta then distribute high-pressure flow to the intercostal, celiac, mesenteric, renal, and iliac trees before dividing into peripheral conduits serving the legs. Along this branching cascade, elastic conducting arteries transition into muscular distributing arteries and finally into smooth-muscle-wrapped arterioles—the primary site of systemic vascular resistance.\n\nBecause Poiseuille's law governs resistance inversely with the fourth power of vessel radius, subtle arteriolar constriction or dilation dramatically redirects cardiac output to active tissues while maintaining mean arterial pressure upstream. At the downstream end of the arterioles, pressure drops sharply before entering each microscopic capillary bed, where single-cell endothelial walls optimize diffusion of oxygen, glucose, and metabolic wastes without rupturing delicate exchange membranes.",
      "claims": [
        {
          "id": "c1",
          "text": "Elastic recoil of the aorta and major conducting arteries sustains continuous diastolic blood flow while arterioles generate the greatest share of systemic vascular resistance.",
          "sources": [
            "openstax-hemodynamics",
            "statpearls-blood-vessels"
          ]
        },
        {
          "id": "c2",
          "text": "The aortic arch branches into the brachiocephalic trunk, left common carotid artery, and left subclavian artery, while the coronary arteries arise immediately above the aortic valve.",
          "sources": [
            "openstax-pathways",
            "nhlbi-blood-flow"
          ]
        },
        {
          "id": "c3",
          "text": "Clinical blood pressure staging classifies normal adult resting systemic arterial pressure as below 120 mmHg systolic and below 80 mmHg diastolic.",
          "sources": [
            "aha-blood-pressure"
          ]
        }
      ]
    },
    {
      "id": "venous-return",
      "heading": "2. Venous Return, One-Way Valves & Capacitance Reservoirs",
      "status": "done",
      "body": "Once blood finishes exchanging gases and solutes across a capillary bed, it drains through thin-walled venules into progressively larger systemic veins. Unlike thick-walled arteries engineered to withstand pulsatile pressure, veins possess large lumens, compliant walls, and sparse smooth muscle. As a result, systemic veins hold roughly 60–64% of the adult blood volume at rest, acting as high-capacitance reservoirs that can mobilize extra blood toward the heart within seconds during exercise or orthostatic stress via sympathetically mediated venoconstriction.\n\nMoving blood upward against gravity from the feet back to the right atrium presents a formidable mechanical challenge because intraluminal venous pressure falls to near single-digit millimeters of mercury. Three coordinated mechanisms maintain venous return: first, rhythmic contraction of surrounding skeletal muscles squeezes deep limb veins (the skeletal muscle pump); second, paired intimal folds known as venous valves snap shut between contractions to block retrograde flow; and third, diaphragmatic descent during inspiration drops intrathoracic pressure while raising intra-abdominal pressure, creating a suction gradient (the respiratory pump) that pulls blood toward the thorax.\n\nUpper-body drainage converges via the internal jugular, subclavian, and brachiocephalic veins into the superior vena cava, while lower-body, pelvic, and hepatic-portal-filtered abdominal blood ascends through the inferior vena cava. Both trunks empty directly into the right atrium, matching venous return to cardiac output beat-by-beat under the Frank–Starling mechanism so left and right heart chambers stay balanced over every cycle.",
      "claims": [
        {
          "id": "c4",
          "text": "Systemic veins function as low-pressure capacitance vessels that contain the majority of circulating blood volume at rest.",
          "sources": [
            "statpearls-blood-vessels",
            "openstax-hemodynamics"
          ]
        },
        {
          "id": "c5",
          "text": "Paired venous valves work alongside the skeletal muscle pump and inspiratory respiratory pump to prevent backflow and return deoxygenated blood to the right atrium.",
          "sources": [
            "openstax-hemodynamics",
            "openstax-pathways"
          ]
        },
        {
          "id": "c6",
          "text": "Deoxygenated systemic venous blood enters the right atrium primarily through the superior vena cava and inferior vena cava before passing into the right ventricle.",
          "sources": [
            "openstax-pathways",
            "nhlbi-blood-flow"
          ]
        }
      ]
    },
    {
      "id": "pulmonary-circuit",
      "heading": "3. The Pulmonary Circuit & Alveolar Gas Exchange",
      "status": "done",
      "body": "The pulmonary circulation forms a compact, low-pressure, high-flow loop wired strictly in series with the systemic circuit, receiving the entire output of the right ventricle—roughly five liters per minute at rest. Deoxygenated venous blood exits the right ventricle through the pulmonary valve into the pulmonary trunk, which divides beneath the aortic arch into the right and left pulmonary arteries. Uniquely in the adult body, these arteries carry oxygen-poor, carbon-dioxide-rich blood away from the heart while the pulmonary veins return fully oxygenated blood.\n\nNormal pulmonary arterial pressure averages only about 25/10 mmHg (mean ~15 mmHg), roughly one-fifth to one-sixth of systemic arterial pressure, because short, wide, distensible pulmonary vessels offer very low vascular resistance. Inside the lungs, arterial branches track alongside the bronchial tree until fanning out into a dense alveolar capillary bed wrapping each air sac. Here, the blood–gas barrier measures well under a micrometer thick, permitting rapid passive diffusion of oxygen into hemoglobin and carbon dioxide out into alveolar air down their respective partial pressure gradients.\n\nTo prevent wasted perfusion through collapsed or mucus-blocked alveoli, pulmonary arterioles display hypoxic pulmonary vasoconstriction—narrowing in response to local alveolar hypoxia to divert blood toward better-ventilated lung units and preserve ventilation–perfusion matching. Oxygenated blood then gathers into four main pulmonary veins (left and right, superior and inferior) that enter the smooth posterior wall of the left atrium, priming the left ventricle for the next systemic ejection.",
      "claims": [
        {
          "id": "c7",
          "text": "The pulmonary circuit carries the entire cardiac output at far lower pressures than the systemic circuit because pulmonary vessels are short, compliant, and low-resistance.",
          "sources": [
            "statpearls-pulmonary-circ"
          ]
        },
        {
          "id": "c8",
          "text": "Pulmonary arteries uniquely transport deoxygenated blood from the right ventricle to alveolar capillaries, whereas four pulmonary veins return oxygenated blood to the left atrium.",
          "sources": [
            "openstax-pathways",
            "nhlbi-blood-flow"
          ]
        },
        {
          "id": "c9",
          "text": "Hypoxic pulmonary vasoconstriction redirects blood away from poorly ventilated alveoli to optimize systemic oxygenation.",
          "sources": [
            "statpearls-pulmonary-circ"
          ]
        }
      ]
    },
    {
      "id": "central-nervous",
      "heading": "4. Central Nervous System: Brain, Brainstem & Spinal Tracts",
      "status": "done",
      "body": "The central nervous system (CNS) integrates sensory perception, cognition, motor planning, and vital homeostasis within the protective armor of the skull, vertebral canal, three meningeal layers, and buoyant cerebrospinal fluid. Inside the cranium, the folded cerebral cortex splits into frontal, parietal, temporal, and occipital lobes governing executive decisions, somatosensory mapping, language, memory, and vision. Deep subcortical structures—the thalamus (sensory relay), basal ganglia (movement scaling), hypothalamus (endocrine and autonomic integration), and cerebellum (motor error-correction and balance)—coordinate smooth execution before signals reach the brainstem's midbrain, pons, and medulla oblongata.\n\nEvery computation inside the CNS relies on the all-or-nothing action potential, an electrochemical wave triggered when membrane depolarization crosses threshold and opens voltage-gated sodium channels, followed by potassium-driven repolarization. To transmit those impulses rapidly across long distances without signal decay, oligodendrocytes wrap central axons in concentric lipid layers called a myelin sheath. Voltage-gated ion channels cluster at microscopic unmyelinated gaps—the nodes of Ranvier—allowing impulses to leap forward via saltatory conduction at speeds vastly exceeding unmyelinated fibers.\n\nMacroscopically, this cellular split creates gray matter (neuron cell bodies, dendrites, and synapses in the cortex, deep nuclei, and central spinal butterfly) and white matter (myelinated axon bundles). Within the spinal cord, white matter organizes into paired ascending and descending spinal cord tracts: the dorsal column–medial lemniscus carries fine touch and proprioception, the spinothalamic tract relays pain and temperature, and the lateral corticospinal tract drives voluntary fine motor commands from the primary motor cortex down to contralateral limb muscles after decussating in the medullary pyramids.",
      "claims": [
        {
          "id": "c10",
          "text": "The brain and spinal cord form the central nervous system, organizing neuron cell bodies into gray matter nuclei/cortex and myelinated axon bundles into white matter tracts.",
          "sources": [
            "openstax-nervous-overview",
            "statpearls-cns"
          ]
        },
        {
          "id": "c11",
          "text": "Voltage-gated sodium and potassium channels generate the all-or-nothing action potential, while myelin sheath insulation accelerates propagation through saltatory conduction.",
          "sources": [
            "openstax-action-potential"
          ]
        },
        {
          "id": "c12",
          "text": "Specialized ascending and descending spinal cord tracts segregate fine touch, pain and temperature, and voluntary motor commands along distinct white matter columns.",
          "sources": [
            "statpearls-cns"
          ]
        }
      ]
    },
    {
      "id": "peripheral-nerves",
      "heading": "5. Peripheral Nervous System: Cranial Nerves, Plexuses & Dermatomes",
      "status": "done",
      "body": "Everything outside the brain and spinal cord belongs to the peripheral nervous system (PNS), linking central command centers to skin receptors, skeletal muscles, blood vessels, and internal organs. Twelve pairs of cranial nerves emerge mostly from the brainstem to handle special senses, facial expression, chewing, eye movement, swallowing, and widespread visceral regulation—most famously the vagus nerve (CN X), which descends through the neck and thorax into the abdomen. Below the skull, thirty-one pairs of spinal nerves (8 cervical, 12 thoracic, 5 lumbar, 5 sacral, 1 coccygeal) exit the vertebral column via intervertebral foramina after merging sensory dorsal roots and motor ventral roots.\n\nOutside the thoracic wall—where intercostal nerves run segmentally between ribs—ventral rami braid together into complex sorting networks called nerve plexuses. The brachial plexus (formed by spinal roots C5 through T1) passes between the anterior and middle scalene muscles, descends beneath the clavicle, and organizes into roots, trunks, divisions, cords, and terminal branches: the musculocutaneous, axillary, radial, median, and ulnar nerves controlling the entire upper limb. In the pelvis, the lumbosacral plexus gives rise to the femoral nerve anteriorly and the massive sciatic nerve (L4–S3) posteriorly, which descends down the posterior thigh before splitting into the tibial and common fibular nerves.\n\nIn the PNS, Schwann cells wrap individual large axons in a myelin sheath while guiding regeneration after mild crush injury, unlike central oligodendrocytes. Because plexuses redistribute multiple spinal roots into each named peripheral nerve, clinicians carefully distinguish dermatomes—the strip of skin innervated by a single spinal dorsal root—from peripheral nerve territories supplied by terminal branches like the median or ulnar nerve. This dual map allows neurologists to pinpoint whether numbness stems from a herniated spinal disc or a compressed peripheral tunnel such as the carpal tunnel.",
      "claims": [
        {
          "id": "c13",
          "text": "The peripheral nervous system consists of cranial nerves, spinal nerves, ganglia, and sensory receptors bridging the CNS with somatic and visceral targets.",
          "sources": [
            "openstax-nervous-overview"
          ]
        },
        {
          "id": "c14",
          "text": "The brachial plexus reorganizes C5–T1 ventral rami through roots, trunks, divisions, and cords into the major motor and sensory nerves of the upper extremity.",
          "sources": [
            "statpearls-brachial-plexus"
          ]
        },
        {
          "id": "c15",
          "text": "Because Schwann cells myelinate peripheral axons and plexuses blend multiple spinal roots into single nerves, sensory loss maps differ between dermatomes and named peripheral nerves.",
          "sources": [
            "openstax-nervous-overview",
            "statpearls-brachial-plexus"
          ]
        }
      ]
    },
    {
      "id": "autonomic-control",
      "heading": "6. Autonomic Control: Sympathetic Fight-or-Flight & Parasympathetic Rest",
      "status": "done",
      "body": "Without conscious thought, the autonomic nervous system regulates heart rate, arteriolar tone, airway caliber, digestion, sweating, and pupil size through a two-neuron efferent chain: a preganglionic neuron in the CNS synapsing onto a postganglionic neuron in an autonomic ganglion. Its two main motor branches usually operate in dynamic balance via dual innervation. The sympathetic division originates in the thoracolumbar spinal cord (T1–L2) and projects through the paired paravertebral sympathetic chain running alongside the vertebral column; postganglionic fibers release norepinephrine onto adrenergic receptors to accelerate the heart, constrict splanchnic and skin vessels, dilate bronchi, and mobilize glucose during exercise or threat.\n\nCounterbalancing that drive, the parasympathetic division emerges from craniosacral origins—cranial nerves III, VII, IX, and X plus sacral segments S2–S4—with long preganglionic fibers reaching ganglia close to or inside target organs. Acetylcholine released by the vagus nerve slows the sinoatrial node, decreases atrioventricular conduction speed, promotes bronchoconstriction, and stimulates gastrointestinal peristalsis and secretion. Most blood vessels lack significant parasympathetic innervation; systemic arterial resistance instead rises or falls primarily by increasing or withdrawing baseline sympathetic vasomotor tone.\n\nBeat-to-beat cardiovascular homeostasis hinges on the arterial baroreceptor reflex. Specialized stretch-sensitive nerve endings called baroreceptor terminals sit in the carotid sinuses (at the internal carotid bifurcation) and the aortic arch. When blood pressure spikes, vessel wall stretch boosts afferent firing along the glossopharyngeal nerve (CN IX) and vagus nerve (CN X) to the nucleus tractus solitarius in the medulla oblongata. The brainstem immediately dials up parasympathetic vagal output to slow the heart while inhibiting sympathetic outflow to relax arterioles and veins—rapidly returning pressure toward its homeostatic set point within seconds.",
      "claims": [
        {
          "id": "c16",
          "text": "The autonomic nervous system uses thoracolumbar sympathetic outflow and craniosacral parasympathetic outflow to balance visceral activity through a two-neuron peripheral pathway.",
          "sources": [
            "openstax-ans-divisions"
          ]
        },
        {
          "id": "c17",
          "text": "High-pressure baroreceptors in the carotid sinus and aortic arch relay wall-stretch signals via cranial nerves IX and X to the medulla to stabilize arterial blood pressure.",
          "sources": [
            "statpearls-baroreceptors"
          ]
        },
        {
          "id": "c18",
          "text": "Rising baroreceptor firing increases vagal parasympathetic slowing of the heart while withdrawing sympathetic vasoconstrictor tone to lower blood pressure toward set point.",
          "sources": [
            "statpearls-baroreceptors",
            "openstax-ans-divisions"
          ]
        }
      ]
    },
    {
      "id": "neurovascular-coupling",
      "heading": "7. Neurovascular Coupling, Circle of Willis & Blood-Brain Barrier",
      "status": "done",
      "body": "Although the adult brain represents only about 2% of total body weight, it consumes roughly 20% of resting oxygen and cardiac output—and lacks meaningful energy reserves, losing consciousness within seconds of severe ischemia. Four large ascending arteries feed the cranium: paired internal branches from each carotid artery (anterior circulation) and paired vertebral arteries merging into the basilar artery (posterior circulation). At the ventral base of the brain surrounding the optic chiasm and pituitary stalk, these trees anastomose into the hexagonal Circle of Willis via anterior and posterior communicating arteries, designed to equalize pressure and offer collateral bypass routes if one upstream conduit narrows.\n\nCrucially, real-world clinical imaging complicates the classic textbook ring. Anatomical variations—including hypoplastic or absent posterior communicating arteries, unilateral A1 anterior cerebral absence, or fetal-type posterior cerebral origins—leave only a minority of adults with a fully symmetric, complete Circle of Willis. Recognizing this variability is vital in stroke neurology and vascular neurosurgery because incomplete segments markedly restrict cross-hemispheric collateral rescue during acute carotid or basilar occlusion.\n\nInside the parenchyma, cerebral vessels adopt specialized gatekeeping architecture called the neurovascular unit: endothelial cells welded by impermeable tight junctions, wrapping contractile pericytes, basement membrane, and enveloping astrocytic endfeet. Together they create the blood-brain barrier (BBB), strictly regulating ion balance, neurotransmitters, and large-molecule transport while permitting lipophilic gases like oxygen and carbon dioxide plus carrier-mediated glucose uptake. Exceptions occur at tiny circumventricular organs—such as the area postrema—where fenestrated capillaries sample circulating hormones and toxins directly. Whenever local neurons fire vigorously, astrocytes and pericytes release vasoactive mediators that dilate adjacent arterioles within fractions of a second (functional hyperemia), linking electrical thought directly to blood flow—the physiological signal captured by modern fMRI.",
      "claims": [
        {
          "id": "c19",
          "text": "The Circle of Willis connects the internal carotid and vertebrobasilar arterial circulations at the base of the brain to provide potential collateral perfusion pathways.",
          "sources": [
            "statpearls-circle-of-willis"
          ]
        },
        {
          "id": "c20",
          "text": "Frequent anatomical variations—such as hypoplastic or absent communicating arteries—mean a classically complete Circle of Willis is absent in many healthy adults, limiting collateral reserve.",
          "sources": [
            "statpearls-circle-of-willis"
          ]
        },
        {
          "id": "c21",
          "text": "Endothelial tight junctions reinforced by pericytes and astrocyte endfeet form the blood-brain barrier within the neurovascular unit, selectively protecting central synaptic chemistry while excluding most water-soluble solutes.",
          "sources": [
            "statpearls-bbb"
          ]
        }
      ]
    }
  ],
  "sources": [
    {
      "id": "openstax-hemodynamics",
      "title": "Anatomy and Physiology 2e — 20.2 Blood Flow, Blood Pressure, and Resistance",
      "url": "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-2-blood-flow-blood-pressure-and-resistance",
      "publisher": "OpenStax (Rice University)",
      "publisherKind": "textbook",
      "published": "2022-04-20",
      "gist": "Peer-reviewed open textbook chapter detailing systolic/diastolic/pulse/mean arterial pressures, Poiseuille resistance, arteriolar control, and venous return pumps.",
      "forYou": "Core quantitative backbone for understanding why tiny radius changes in arterioles dominate blood pressure and how muscle and respiratory pumps lift venous blood.",
      "stance": "supports",
      "stanceOn": "p1",
      "stanceWhy": "Directly derives the pressure-gradient, resistance, and compliance relationships governing closed-circuit vascular transport.",
      "reach": {
        "level": 5,
        "audiences": [
          "students",
          "educators",
          "public"
        ],
        "evidence": "Widely adopted open-access undergraduate A&P textbook used across North American universities.",
        "measured": false
      },
      "excerpts": [
        {
          "id": "x1",
          "text": "Paraphrase: Vessel diameter exerts the single strongest adjustable effect on peripheral vascular resistance, while elastic arterial recoil dampens systolic pressure peaks into steadier flow toward capillary beds.",
          "where": "Section 20.2: Resistance & Variables Affecting Blood Flow",
          "claims": [
            "c1"
          ]
        },
        {
          "id": "x2",
          "text": "Paraphrase: Because systemic venous pressure falls very low after passing through capillaries, venous return back to the heart depends on one-way valves assisted by skeletal muscle contraction and thoracic pressure shifts during breathing.",
          "where": "Section 20.2: Venous Return & Blood Pressure",
          "claims": [
            "c4",
            "c5"
          ]
        }
      ]
    },
    {
      "id": "openstax-pathways",
      "title": "Anatomy and Physiology 2e — 20.5 Circulatory Pathways",
      "url": "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-5-circulatory-pathways",
      "publisher": "OpenStax (Rice University)",
      "publisherKind": "textbook",
      "published": "2022-04-20",
      "gist": "Comprehensive anatomical atlas chapter tracing the pulmonary trunk, aortic arch branches, systemic arterial tree, and major venous drainage into the venae cavae.",
      "forYou": "Best single map to cross-check exact branch order when exploring the 3D systemic and pulmonary vessel trees.",
      "stance": "supports",
      "stanceOn": "p1",
      "stanceWhy": "Confirms the dual-circuit layout connecting left/right heart chambers to exact named systemic and pulmonary vessels.",
      "reach": {
        "level": 5,
        "audiences": [
          "students",
          "educators",
          "public"
        ],
        "evidence": "Standard open-access curriculum reference paired with labeled anatomical plates.",
        "measured": false
      },
      "excerpts": [
        {
          "id": "x1",
          "text": "Paraphrase: The aortic arch issues three primary branches—the brachiocephalic trunk, left common carotid artery, and left subclavian artery—while coronary arteries arise from the ascending aorta just superior to the aortic valve.",
          "where": "Section 20.5: Systemic Circulation / Aortic Arch",
          "claims": [
            "c2"
          ]
        },
        {
          "id": "x2",
          "text": "Paraphrase: Deoxygenated systemic blood collects into the superior and inferior venae cavae to enter the right atrium, whereas the pulmonary trunk conveys blood to the lungs and four pulmonary veins return oxygenated blood to the left atrium.",
          "where": "Section 20.5: Pulmonary Circulation & Major Veins",
          "claims": [
            "c5",
            "c6",
            "c8"
          ]
        }
      ]
    },
    {
      "id": "statpearls-blood-vessels",
      "title": "Anatomy, Blood Vessels",
      "url": "https://www.ncbi.nlm.nih.gov/books/NBK470401/",
      "publisher": "NCBI Bookshelf / StatPearls",
      "publisherKind": "medical-reference",
      "published": "2023",
      "publishedGuess": true,
      "gist": "Clinical anatomy monograph detailing tunica intima/media/adventitia wall layers, elastic versus muscular arteries, resistance arterioles, capillaries, and venous capacitance.",
      "forYou": "Explains how microscopic vessel wall structure directly dictates whether a tube cushions pressure, regulates resistance, exchanges gas, or stores volume.",
      "stance": "supports",
      "stanceOn": "p1",
      "stanceWhy": "Links histological elastin, smooth muscle, and valve architecture directly to arterial pressure damping and venous capacitance roles.",
      "reach": {
        "level": 4,
        "audiences": [
          "clinicians",
          "students",
          "researchers"
        ],
        "evidence": "Peer-reviewed NCBI Bookshelf chapter indexed in PubMed/NLM medical education portals.",
        "measured": false
      },
      "excerpts": [
        {
          "id": "x1",
          "text": "Paraphrase: Elastic arteries buffer pulsatile ventricular ejection through high elastin content, muscular arteries and arterioles modulate regional resistance, and compliant veins serve as capacitance vessels holding most systemic blood volume.",
          "where": "Structure and Function / Physiological Roles",
          "claims": [
            "c1",
            "c4"
          ]
        }
      ]
    },
    {
      "id": "statpearls-pulmonary-circ",
      "title": "Physiology, Pulmonary Circulation",
      "url": "https://www.ncbi.nlm.nih.gov/books/NBK518997/",
      "publisher": "NCBI Bookshelf / StatPearls",
      "publisherKind": "medical-reference",
      "published": "2023",
      "publishedGuess": true,
      "gist": "Clinical physiology review of right ventricular output, low pulmonary vascular resistance, alveolar gas diffusion, and hypoxic pulmonary vasoconstriction.",
      "forYou": "Highlights why the lungs operate at roughly one-fifth of systemic pressure and reverse the usual hypoxic dilation rule to protect blood oxygenation.",
      "stance": "supports",
      "stanceOn": "p1",
      "stanceWhy": "Details how the low-resistance pulmonary circuit operates in series with systemic circulation while actively matching perfusion to ventilation.",
      "reach": {
        "level": 4,
        "audiences": [
          "clinicians",
          "students",
          "researchers"
        ],
        "evidence": "Peer-reviewed StatPearls reference maintained on the U.S. National Library of Medicine Bookshelf.",
        "measured": false
      },
      "excerpts": [
        {
          "id": "x1",
          "text": "Paraphrase: Pulmonary vessels maintain low pressure and resistance relative to the systemic tree despite accepting the full cardiac output of the right ventricle.",
          "where": "Mechanism & Pulmonary Vascular Resistance",
          "claims": [
            "c7"
          ]
        },
        {
          "id": "x2",
          "text": "Paraphrase: Unlike systemic arterioles, pulmonary arterioles constrict in regions of low alveolar oxygen tension—hypoxic pulmonary vasoconstriction—shunting flow toward well-ventilated alveoli.",
          "where": "Regulation of Pulmonary Blood Flow",
          "claims": [
            "c9"
          ]
        }
      ]
    },
    {
      "id": "nhlbi-blood-flow",
      "title": "How the Heart Works — How Blood Flows Through the Heart",
      "url": "https://www.nhlbi.nih.gov/health/heart/blood-flow",
      "publisher": "NHLBI / National Institutes of Health",
      "publisherKind": "government-agency",
      "published": "2022",
      "publishedGuess": true,
      "gist": "Plain-language NIH overview tracing chamber-by-chamber blood flow through the right atrium, right ventricle, pulmonary vessels, left atrium, left ventricle, and aorta.",
      "forYou": "Fast visual check for tracing oxygen-poor versus oxygen-rich blood across valves and great vessels without jargon overload.",
      "stance": "supports",
      "stanceOn": "p1",
      "stanceWhy": "Confirms the sequential chamber and great-vessel pathway separating pulmonary and systemic loops.",
      "reach": {
        "level": 5,
        "audiences": [
          "public",
          "patients",
          "students"
        ],
        "evidence": "Official U.S. federal health education portal from the National Heart, Lung, and Blood Institute.",
        "measured": false
      },
      "excerpts": [
        {
          "id": "x1",
          "text": "Paraphrase: Oxygen-poor blood returns to the right atrium via the venae cavae, enters the right ventricle to reach the lungs through the pulmonary arteries, and returns oxygen-rich via the pulmonary veins to the left heart for ejection into the aorta and coronary arteries.",
          "where": "Blood Flow Through the Heart and Lungs",
          "claims": [
            "c2",
            "c6",
            "c8"
          ]
        }
      ]
    },
    {
      "id": "aha-blood-pressure",
      "title": "Understanding Blood Pressure Readings",
      "url": "https://www.heart.org/en/health-topics/high-blood-pressure/understanding-blood-pressure-readings",
      "publisher": "American Heart Association",
      "publisherKind": "medical-society",
      "published": "2024",
      "publishedGuess": true,
      "gist": "Clinical guideline summary defining systolic and diastolic readings and staging normal, elevated, and hypertensive adult arterial blood pressures.",
      "forYou": "Anchors textbook millimeter-of-mercury hemodynamics directly to the cuff readings physicians check at every appointment.",
      "stance": "neutral",
      "stanceOn": "p1",
      "stanceWhy": "Provides standardized clinical thresholds rather than testing mechanistic hemodynamic hypotheses.",
      "reach": {
        "level": 5,
        "audiences": [
          "public",
          "clinicians",
          "patients"
        ],
        "evidence": "Primary clinical guideline educator for cardiovascular health in the United States.",
        "measured": false
      },
      "excerpts": [
        {
          "id": "x1",
          "text": "Paraphrase: Normal adult resting blood pressure is defined as systolic pressure below 120 mmHg and diastolic pressure below 80 mmHg, capturing peak ejection force and arterial resting pressure between beats.",
          "where": "Blood Pressure Categories",
          "claims": [
            "c3"
          ]
        }
      ]
    },
    {
      "id": "openstax-nervous-overview",
      "title": "Anatomy and Physiology 2e — 12.1 Basic Structure and Function of the Nervous System",
      "url": "https://openstax.org/books/anatomy-and-physiology-2e/pages/12-1-basic-structure-and-function-of-the-nervous-system",
      "publisher": "OpenStax (Rice University)",
      "publisherKind": "textbook",
      "published": "2022-04-20",
      "gist": "Introductory neuroanatomy chapter distinguishing CNS from PNS structures, gray versus white matter, nuclei versus ganglia, and tracts versus nerves.",
      "forYou": "Saves hours of terminology confusion by clarifying why the exact same bundle of axons is called a tract in the brain but a nerve in the arm.",
      "stance": "supports",
      "stanceOn": "p2",
      "stanceWhy": "Defines the anatomical and functional division between central integration centers and peripheral communication lines.",
      "reach": {
        "level": 5,
        "audiences": [
          "students",
          "educators",
          "public"
        ],
        "evidence": "Widely assigned peer-reviewed open textbook foundation chapter.",
        "measured": false
      },
      "excerpts": [
        {
          "id": "x1",
          "text": "Paraphrase: The CNS comprises the brain and spinal cord—where cell bodies group into nuclei and axons form tracts—whereas the PNS contains all nervous tissue outside them, organized into ganglia and cranial or spinal nerves.",
          "where": "Section 12.1: Anatomical Divisions & Nervous Tissue Terminology",
          "claims": [
            "c10",
            "c13",
            "c15"
          ]
        }
      ]
    },
    {
      "id": "openstax-action-potential",
      "title": "Anatomy and Physiology 2e — 12.4 The Action Potential",
      "url": "https://openstax.org/books/anatomy-and-physiology-2e/pages/12-4-the-action-potential",
      "publisher": "OpenStax (Rice University)",
      "publisherKind": "textbook",
      "published": "2022-04-20",
      "gist": "Biophysics lesson explaining resting membrane potential, threshold depolarization, voltage-gated Na+ and K+ channel kinetics, refractory periods, and myelinated propagation.",
      "forYou": "Turns abstract electrical wiring into clear ion-channel mechanics so conduction speed and demyelination symptoms make intuitive sense.",
      "stance": "supports",
      "stanceOn": "p2",
      "stanceWhy": "Explains the regenerative electrical mechanism and myelin acceleration underlying rapid long-distance neural signaling.",
      "reach": {
        "level": 5,
        "audiences": [
          "students",
          "educators"
        ],
        "evidence": "Peer-reviewed open curriculum text detailing membrane electrophysiology.",
        "measured": false
      },
      "excerpts": [
        {
          "id": "x1",
          "text": "Paraphrase: Once membrane voltage crosses threshold, sequential opening of voltage-gated sodium and potassium channels drives rapid depolarization and repolarization, while myelin segments enable fast saltatory conduction across nodes.",
          "where": "Section 12.4: Phases & Propagation of the Action Potential",
          "claims": [
            "c11"
          ]
        }
      ]
    },
    {
      "id": "statpearls-cns",
      "title": "Anatomy, Central Nervous System",
      "url": "https://www.ncbi.nlm.nih.gov/books/NBK542179/",
      "publisher": "NCBI Bookshelf / StatPearls",
      "publisherKind": "medical-reference",
      "published": "2023",
      "publishedGuess": true,
      "gist": "Structured review of brain divisions, brainstem nuclei, ventricular CSF drainage, gray/white matter organization, and principal ascending/descending spinal cord tracts.",
      "forYou": "Connects high-level brain lobes directly down to specific white-matter pathways clinicians test with pinprick, vibration, and reflex exams.",
      "stance": "supports",
      "stanceOn": "p2",
      "stanceWhy": "Documents the hierarchical architecture separating cortical integration, brainstem relay nuclei, and organized spinal cord tracts.",
      "reach": {
        "level": 4,
        "audiences": [
          "clinicians",
          "students",
          "researchers"
        ],
        "evidence": "Peer-reviewed medical education chapter hosted on NCBI Bookshelf.",
        "measured": false
      },
      "excerpts": [
        {
          "id": "x1",
          "text": "Paraphrase: Cerebral lobes, deep nuclei, brainstem, and cerebellum integrate sensory and motor data, while spinal white matter organizes ascending sensory columns and descending corticospinal motor pathways.",
          "where": "Structure and Function / Spinal Cord Organization",
          "claims": [
            "c10",
            "c12"
          ]
        }
      ]
    },
    {
      "id": "statpearls-brachial-plexus",
      "title": "Anatomy, Head and Neck: Brachial Plexus",
      "url": "https://www.ncbi.nlm.nih.gov/books/NBK531473/",
      "publisher": "NCBI Bookshelf / StatPearls",
      "publisherKind": "medical-reference",
      "published": "2023",
      "publishedGuess": true,
      "gist": "Detailed anatomical guide mapping C5–T1 ventral rami through roots, trunks, divisions, cords, and terminal upper-limb nerves alongside clinical injury patterns.",
      "forYou": "Concrete blueprint showing why plexus sorting separates spinal dermatome maps from individual peripheral nerve injury zones.",
      "stance": "supports",
      "stanceOn": "p2",
      "stanceWhy": "Illustrates how peripheral plexuses systematically redistribute spinal root fibers into named motor and cutaneous limb nerves.",
      "reach": {
        "level": 4,
        "audiences": [
          "clinicians",
          "students",
          "surgeons"
        ],
        "evidence": "Peer-reviewed StatPearls reference used in medical anatomy and neurology board preparation.",
        "measured": false
      },
      "excerpts": [
        {
          "id": "x1",
          "text": "Paraphrase: Five spinal ventral rami (C5–T1) interweave through trunks, divisions, and cords into five primary terminal branches—musculocutaneous, axillary, radial, median, and ulnar—creating blended peripheral nerve territories distinct from single-root dermatomes.",
          "where": "Structure and Function / Terminal Branches",
          "claims": [
            "c14",
            "c15"
          ]
        }
      ]
    },
    {
      "id": "openstax-ans-divisions",
      "title": "Anatomy and Physiology 2e — 15.1 Divisions of the Autonomic Nervous System",
      "url": "https://openstax.org/books/anatomy-and-physiology-2e/pages/15-1-divisions-of-the-autonomic-nervous-system",
      "publisher": "OpenStax (Rice University)",
      "publisherKind": "textbook",
      "published": "2022-04-20",
      "gist": "Foundational autonomic chapter contrasting thoracolumbar sympathetic chain outflow against craniosacral parasympathetic division pathways and dual organ innervation.",
      "forYou": "Crystal-clear side-by-side comparison explaining how the body speeds up during stress and restores calm at rest without conscious commands.",
      "stance": "supports",
      "stanceOn": "p3",
      "stanceWhy": "Demonstrates how opposing sympathetic and parasympathetic efferents dynamically tune cardiovascular and visceral homeostasis.",
      "reach": {
        "level": 5,
        "audiences": [
          "students",
          "educators"
        ],
        "evidence": "Core peer-reviewed open-access textbook section on autonomic physiology.",
        "measured": false
      },
      "excerpts": [
        {
          "id": "x1",
          "text": "Paraphrase: Sympathetic preganglionic neurons arise from thoracolumbar segments (T1–L2) near paravertebral chain ganglia, while parasympathetic preganglionic neurons originate in cranial nerves and sacral segments (S2–S4) to project near target organs.",
          "where": "Section 15.1: Sympathetic & Parasympathetic Divisions",
          "claims": [
            "c16",
            "c18"
          ]
        }
      ]
    },
    {
      "id": "statpearls-baroreceptors",
      "title": "Physiology, Baroreceptors",
      "url": "https://www.ncbi.nlm.nih.gov/books/NBK538172/",
      "publisher": "NCBI Bookshelf / StatPearls",
      "publisherKind": "medical-reference",
      "published": "2023",
      "publishedGuess": true,
      "gist": "Neurocardiology review of high-pressure carotid sinus and aortic arch stretch receptors, CN IX/X afferent arcs, medullary integration, and rapid negative-feedback pressure buffering.",
      "forYou": "Shows the exact electrical-to-vascular feedback loop that keeps you from fainting every time you stand up quickly.",
      "stance": "supports",
      "stanceOn": "p3",
      "stanceWhy": "Directly documents bidirectional neurovascular coupling between arterial wall stretch sensors and autonomic cardiac/vasomotor output.",
      "reach": {
        "level": 4,
        "audiences": [
          "clinicians",
          "students",
          "researchers"
        ],
        "evidence": "Peer-reviewed StatPearls physiology monograph hosted by NLM/NCBI.",
        "measured": false
      },
      "excerpts": [
        {
          "id": "x1",
          "text": "Paraphrase: Arterial baroreceptors embedded in the carotid sinus and aortic arch detect stretch caused by rising pressure and fire via CN IX and CN X to the medulla, prompting increased vagal parasympathetic slowing and reduced sympathetic tone.",
          "where": "Mechanism / High-Pressure Baroreceptors",
          "claims": [
            "c17",
            "c18"
          ]
        }
      ]
    },
    {
      "id": "statpearls-circle-of-willis",
      "title": "Neuroanatomy, Circle of Willis",
      "url": "https://www.ncbi.nlm.nih.gov/books/NBK534861/",
      "publisher": "NCBI Bookshelf / StatPearls",
      "publisherKind": "medical-reference",
      "published": "2023",
      "publishedGuess": true,
      "gist": "Clinical neuroanatomy review of the anterior and posterior cerebral arterial ring, communicating branches, collateral blood flow, and high prevalence of incomplete variants.",
      "forYou": "Important reality check: textbook drawings show a symmetric hexagon, yet many healthy adults lack one or more full-sized communicating segments.",
      "stance": "complicates",
      "stanceOn": "p3",
      "stanceWhy": "Highlights frequent congenital hypoplasia and absent communicating vessels that undermine the assumption of uniform collateral protection across all brains.",
      "reach": {
        "level": 4,
        "audiences": [
          "clinicians",
          "neuroradiologists",
          "students"
        ],
        "evidence": "Peer-reviewed NCBI Bookshelf chapter synthesizing cadaveric and angiographic Circle of Willis variation literature.",
        "measured": false
      },
      "excerpts": [
        {
          "id": "x1",
          "text": "Paraphrase: The Circle of Willis links the internal carotid and vertebrobasilar systems at the ventral base of the brain, providing collateral channels when an upstream artery narrows.",
          "where": "Structure and Function / Collateral Circulation",
          "claims": [
            "c19"
          ]
        },
        {
          "id": "x2",
          "text": "Paraphrase: Substantial anatomic variation—including hypoplasia or absence of anterior or posterior communicating arteries—means a classically complete circle is not present in every individual, directly affecting stroke collateral reserve.",
          "where": "Physiologic Variants & Clinical Significance",
          "claims": [
            "c20"
          ]
        }
      ]
    },
    {
      "id": "statpearls-bbb",
      "title": "Anatomy, Head and Neck: Blood Brain Barrier",
      "url": "https://www.ncbi.nlm.nih.gov/books/NBK519556/",
      "publisher": "NCBI Bookshelf / StatPearls",
      "publisherKind": "medical-reference",
      "published": "2023",
      "publishedGuess": true,
      "gist": "Microanatomical review of brain endothelial tight junctions, pericytes, astrocyte endfeet, selective transport, and circumventricular organ exceptions.",
      "forYou": "Explains why the brain needs its own selective border wall between circulating blood and synaptic signaling—and why designing CNS drugs is uniquely challenging.",
      "stance": "supports",
      "stanceOn": "p3",
      "stanceWhy": "Demonstrates how cellular components of the neurovascular unit protect neural excitability while regulating nutrient delivery.",
      "reach": {
        "level": 4,
        "audiences": [
          "clinicians",
          "neuroscientists",
          "students"
        ],
        "evidence": "Peer-reviewed StatPearls reference indexed on the NCBI Bookshelf.",
        "measured": false
      },
      "excerpts": [
        {
          "id": "x1",
          "text": "Paraphrase: Continuous non-fenestrated endothelial cells joined by tight junctions, enveloped by basement membrane, pericytes, and astrocyte endfeet, selectively restrict solute entry to preserve CNS homeostasis—except at specialized circumventricular organs.",
          "where": "Structure and Function / Cellular Components",
          "claims": [
            "c21"
          ]
        }
      ]
    }
  ],
  "glossary": [
    {
      "id": "aorta",
      "term": "aorta",
      "aliases": [
        "aortic arch",
        "descending aorta"
      ],
      "def": "The body's largest elastic artery, rising from the left ventricle to distribute oxygenated blood across systemic branches while recoiling during diastole to sustain steady flow.",
      "field": "Cardiovascular Anatomy",
      "see": [
        "coronary-arteries",
        "carotid-artery",
        "baroreceptor"
      ],
      "sources": [
        "openstax-pathways",
        "statpearls-blood-vessels"
      ]
    },
    {
      "id": "carotid-artery",
      "term": "carotid artery",
      "aliases": [
        "common carotid artery",
        "internal carotid"
      ],
      "def": "Paired major arteries ascending the neck to supply the head and neck, dividing into external facial branches and internal trunks feeding the anterior brain.",
      "field": "Vascular Anatomy",
      "see": [
        "aorta",
        "circle-of-willis",
        "baroreceptor"
      ],
      "sources": [
        "openstax-pathways",
        "statpearls-circle-of-willis"
      ]
    },
    {
      "id": "vena-cava",
      "term": "vena cava",
      "aliases": [
        "superior vena cava",
        "inferior vena cava",
        "venae cavae"
      ],
      "def": "The two massive low-pressure systemic venous trunks returning oxygen-poor blood from the upper and lower body directly into the right atrium of the heart.",
      "field": "Vascular Anatomy",
      "see": [
        "venous-valves",
        "pulmonary-circulation"
      ],
      "sources": [
        "openstax-pathways",
        "nhlbi-blood-flow"
      ]
    },
    {
      "id": "pulmonary-circulation",
      "term": "pulmonary circulation",
      "aliases": [
        "pulmonary circuit"
      ],
      "def": "The short, low-pressure vascular loop carrying oxygen-poor blood from the right ventricle through the lungs for gas exchange before returning oxygen-rich blood to the left atrium.",
      "field": "Cardiopulmonary Physiology",
      "see": [
        "capillary-bed",
        "vena-cava"
      ],
      "sources": [
        "statpearls-pulmonary-circ",
        "nhlbi-blood-flow"
      ]
    },
    {
      "id": "capillary-bed",
      "term": "capillary bed",
      "aliases": [
        "alveolar capillary bed",
        "capillaries"
      ],
      "def": "A dense branching network of microscopic single-cell-walled exchange vessels where oxygen, carbon dioxide, nutrients, and wastes diffuse between blood and surrounding tissues.",
      "field": "Microcirculation",
      "see": [
        "pulmonary-circulation",
        "venous-valves",
        "blood-brain-barrier"
      ],
      "sources": [
        "openstax-hemodynamics",
        "statpearls-blood-vessels"
      ]
    },
    {
      "id": "action-potential",
      "term": "action potential",
      "aliases": [
        "action potentials"
      ],
      "def": "A rapid, all-or-nothing electrical spike generated when voltage-gated sodium and potassium channels sequentially depolarize and repolarize an excitable neuron membrane.",
      "field": "Neurophysiology",
      "see": [
        "myelin-sheath",
        "spinal-cord-tracts"
      ],
      "sources": [
        "openstax-action-potential"
      ]
    },
    {
      "id": "myelin-sheath",
      "term": "myelin sheath",
      "aliases": [
        "myelin",
        "myelinated"
      ],
      "def": "Lipid-rich insulating layers wrapped around axons by oligodendrocytes (CNS) or Schwann cells (PNS), accelerating electrical signaling via saltatory conduction across nodes of Ranvier.",
      "field": "Cellular Neurobiology",
      "see": [
        "action-potential",
        "spinal-cord-tracts"
      ],
      "sources": [
        "openstax-action-potential",
        "openstax-nervous-overview"
      ]
    },
    {
      "id": "vagus-nerve",
      "term": "vagus nerve",
      "aliases": [
        "CN X",
        "vagal"
      ],
      "def": "The tenth cranial nerve, delivering major parasympathetic slowing signals to the heart and stimulating digestion while carrying sensory feedback from the heart, lungs, and gut.",
      "field": "Neuroanatomy",
      "see": [
        "parasympathetic-division",
        "baroreceptor",
        "sinoatrial-node"
      ],
      "sources": [
        "openstax-ans-divisions",
        "statpearls-baroreceptors"
      ]
    },
    {
      "id": "brachial-plexus",
      "term": "brachial plexus",
      "aliases": [],
      "def": "An interwoven network of spinal nerve roots C5–T1 organized into trunks, divisions, cords, and terminal branches supplying sensation and motor power to the shoulder and arm.",
      "field": "Peripheral Neuroanatomy",
      "see": [
        "sciatic-nerve",
        "spinal-cord-tracts"
      ],
      "sources": [
        "statpearls-brachial-plexus"
      ]
    },
    {
      "id": "sciatic-nerve",
      "term": "sciatic nerve",
      "aliases": [],
      "def": "The largest single peripheral nerve in the body, formed by lumbosacral roots L4–S3 to supply the posterior thigh before splitting into tibial and common fibular branches for the lower leg and foot.",
      "field": "Peripheral Neuroanatomy",
      "see": [
        "brachial-plexus"
      ],
      "sources": [
        "openstax-nervous-overview"
      ]
    },
    {
      "id": "sympathetic-chain",
      "term": "sympathetic chain",
      "aliases": [
        "paravertebral sympathetic chain"
      ],
      "def": "Paired vertical strings of autonomic ganglia flanking the vertebral column that distribute thoracolumbar fight-or-flight fibers to blood vessels, sweat glands, heart, and airways.",
      "field": "Autonomic Neuroanatomy",
      "see": [
        "parasympathetic-division",
        "baroreceptor"
      ],
      "sources": [
        "openstax-ans-divisions"
      ]
    },
    {
      "id": "parasympathetic-division",
      "term": "parasympathetic division",
      "aliases": [
        "parasympathetic"
      ],
      "def": "The craniosacral rest-and-digest branch of the autonomic nervous system, conserving energy by slowing heart rate and promoting digestion through acetylcholine signaling.",
      "field": "Autonomic Physiology",
      "see": [
        "sympathetic-chain",
        "vagus-nerve",
        "sinoatrial-node"
      ],
      "sources": [
        "openstax-ans-divisions"
      ]
    },
    {
      "id": "blood-brain-barrier",
      "term": "blood-brain barrier",
      "aliases": [
        "BBB"
      ],
      "def": "A selective endothelial barrier welded by tight junctions and supported by pericytes and astrocyte endfeet that guards central neural chemistry against toxins and ion fluctuations.",
      "field": "Neurovascular Biology",
      "see": [
        "neurovascular-unit",
        "capillary-bed"
      ],
      "sources": [
        "statpearls-bbb"
      ]
    },
    {
      "id": "circle-of-willis",
      "term": "Circle of Willis",
      "aliases": [
        "cerebral arterial circle"
      ],
      "def": "An anastomotic arterial ring at the base of the brain linking the internal carotid and vertebrobasilar circulations to provide potential collateral flow—though frequently incomplete in adults.",
      "field": "Cerebrovascular Anatomy",
      "see": [
        "carotid-artery",
        "neurovascular-unit"
      ],
      "sources": [
        "statpearls-circle-of-willis"
      ]
    },
    {
      "id": "baroreceptor",
      "term": "baroreceptor",
      "aliases": [
        "baroreceptors",
        "baroreceptor reflex"
      ],
      "def": "Stretch-sensitive mechanoreceptor endings in the carotid sinuses and aortic arch that continuously report arterial pressure changes to the medulla to trigger rapid autonomic compensation.",
      "field": "Cardiovascular Reflexes",
      "see": [
        "carotid-artery",
        "aorta",
        "vagus-nerve"
      ],
      "sources": [
        "statpearls-baroreceptors"
      ]
    },
    {
      "id": "neurovascular-unit",
      "term": "neurovascular unit",
      "aliases": [
        "neurovascular coupling"
      ],
      "def": "The functional ensemble of neurons, astrocytes, pericytes, basement membrane, and endothelial cells that maintains the blood-brain barrier and rapidly matches local blood flow to firing demand.",
      "field": "Neurovascular Biology",
      "see": [
        "blood-brain-barrier",
        "circle-of-willis"
      ],
      "sources": [
        "statpearls-bbb"
      ]
    },
    {
      "id": "venous-valves",
      "term": "venous valves",
      "aliases": [
        "one-way valves"
      ],
      "def": "Paired delicate intimal flaps inside limb veins that open toward the heart and snap closed against gravity to prevent backward pooling between skeletal muscle contractions.",
      "field": "Vascular Anatomy",
      "see": [
        "vena-cava",
        "capillary-bed"
      ],
      "sources": [
        "openstax-hemodynamics",
        "statpearls-blood-vessels"
      ]
    },
    {
      "id": "coronary-arteries",
      "term": "coronary arteries",
      "aliases": [
        "coronary"
      ],
      "def": "Left and right arteries branching off the root of the aorta just above the aortic valve to deliver oxygen-rich blood directly to the heart muscle, primarily during diastole.",
      "field": "Cardiac Anatomy",
      "see": [
        "aorta",
        "sinoatrial-node"
      ],
      "sources": [
        "openstax-pathways",
        "nhlbi-blood-flow"
      ]
    },
    {
      "id": "spinal-cord-tracts",
      "term": "spinal cord tracts",
      "aliases": [
        "ascending and descending spinal cord tracts",
        "corticospinal tract",
        "spinothalamic tract"
      ],
      "def": "Bundled myelinated white-matter highways inside the spinal cord carrying segregated sensory information upward to the brain and voluntary motor commands downward to spinal motor neurons.",
      "field": "Central Neuroanatomy",
      "see": [
        "myelin-sheath",
        "action-potential",
        "brachial-plexus"
      ],
      "sources": [
        "statpearls-cns"
      ]
    },
    {
      "id": "sinoatrial-node",
      "term": "sinoatrial node",
      "aliases": [
        "SA node"
      ],
      "def": "The heart's natural pacemaker cluster in the upper right atrium, firing rhythmic electrical impulses tuned upward by sympathetic nerves and slowed downward by the vagus nerve.",
      "field": "Cardiac Electrophysiology",
      "see": [
        "vagus-nerve",
        "parasympathetic-division",
        "coronary-arteries"
      ],
      "sources": [
        "nhlbi-blood-flow",
        "openstax-ans-divisions"
      ]
    }
  ],
  "models": [],
  "events": [],
  "eras": [],
  "matrix": {
    "scale": "time",
    "group": "era",
    "depth": 3,
    "axis": "down"
  },
  "forUs": [
    {
      "text": "Add a pulsing Windkessel pressure wave and diastolic coronary flow overlay to the 3D aorta so learners can watch oxygenated pulses slow into steady capillary flow.",
      "action": "anatomy-viewer:layer-arterial-pulse"
    },
    {
      "text": "Animate bidirectional saltatory conduction sparks jumping across node-of-Ranvier gaps along the 3D spinal cord tracts and brachial plexus.",
      "action": "anatomy-viewer:layer-saltatory-signals"
    },
    {
      "text": "Include a toggleable Circle of Willis variant selector (complete classic ring vs. absent posterior communicating artery) showing simulated collateral dropoff during carotid occlusion.",
      "action": "anatomy-viewer:layer-willis-variants"
    },
    {
      "text": "Wire the floating baroreceptor reflex slider so raising simulated arterial pressure boosts CN IX/X firing, slows the SA node animation, and widens systemic arterioles in real time.",
      "action": "anatomy-viewer:sim-baroreflex"
    }
  ],
  "next": [
    {
      "question": "How do the liver's hepatic portal vein and renal glomeruli modify standard single-capillary-bed vascular design?",
      "why": "Explores portal systems where two capillary beds run in series for metabolic filtering and pressure-driven urine filtration."
    },
    {
      "question": "What happens to blood-brain barrier permeability and neurovascular coupling during acute concussion or ischemic stroke?",
      "why": "Connects baseline tight-junction and pericyte anatomy to secondary edema, inflammation, and therapeutic delivery windows."
    },
    {
      "question": "Why does cardiac chest pain often radiate down the medial left arm or jaw via referred visceral pain?",
      "why": "Maps shared spinal cord dorsal horn convergence between sympathetic cardiac afferents and somatic dermatomes."
    },
    {
      "question": "How do peripheral nerve regeneration speeds differ between Schwann-cell-myelinated axons and oligodendrocyte-myelinated spinal cord tracts?",
      "why": "Contrasts permissive PNS repair conduits with inhibitory CNS glial scarring after mechanical trauma."
    }
  ],
  "closing": {
    "summary": "Adult human vitality depends on two tightly intertwined transport networks operating at vastly different speeds: a dual-loop closed vascular system moving oxygen and nutrients from the high-pressure aorta through low-resistance pulmonary capillaries and high-capacitance venous return trunks, and a hierarchical nervous system dispatching millisecond action potentials from the brain and spinal cord tracts out through cranial nerves and limb plexuses.",
    "consensus": "Across OpenStax, NCBI StatPearls, NHLBI, and AHA references, cardiovascular hemodynamics, saltatory conduction, dual autonomic innervation, and blood-brain barrier tight-junction selectivity stand as foundational consensus mechanisms—while angiographic studies firmly caution that classic textbook symmetry in structures like the Circle of Willis masks frequent congenital variations that matter deeply during clinical ischemia.",
    "thesis": "Viewing arteries, veins, and nerves as isolated textbook diagrams hides how the living body actually solves homeostasis: real anatomy is a closed-loop neurovascular conversation where baroreceptors tune vascular tone, pericytes and astrocytes steer blood toward active thoughts, and structural variations shape resilience when any single pathway fails."
  }
};
