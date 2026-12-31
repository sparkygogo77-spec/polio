/**
 * Human Heart Hemodynamics & Cardiac Cycle — Interactive Reference (Research v2).
 * Import-free pure data module so plain Node tests and Next.js builds share one source.
 */
export const HEART_HEMODYNAMICS_REPORT = {
  "version": 1,
  "kind": "report",
  "id": "human-heart-hemodynamics",
  "title": "Human Heart Hemodynamics, Valves & Wiggers Cardiac Cycle",
  "subject": "Human Heart — 4-Chamber Hemodynamics & Electrophysiology",
  "question": "How do the heart's four chambers, one-way valves, pressure-volume mechanics, and SA→AV→His→Purkinje electrical conduction system coordinate every heartbeat across normal and diseased hemodynamic states?",
  "status": "done",
  "startedAt": 1798315200000,
  "updatedAt": 1798318800000,
  "by": {
    "code": "HEART",
    "emoji": "❤️"
  },
  "premises": [
    {
      "id": "p1",
      "text": "The adult heart acts as two muscular pumps wired strictly in series—a low-pressure pulmonary right heart (~25/10 mmHg) and a high-pressure systemic left heart (~120/80 mmHg)—moving matched stroke volumes through four passive, pressure-driven one-way valves."
    },
    {
      "id": "p2",
      "text": "Every mechanical heartbeat is precisely timed by a synchronized electrical depolarization cascade starting at the SA node, pausing briefly at the AV node for atrial emptying, and firing down the Bundle of His and Purkinje fibers to produce the Lead II P-QRS-T ECG trace."
    },
    {
      "id": "p3",
      "text": "Characteristic changes in valve opening area, leaflet sealing, preload, or organized atrial pacing produce distinct, diagnostic signatures across the Wiggers pressure curves, heart sounds (S1/S2), and ejection fraction."
    }
  ],
  "thinking": [
    {
      "at": 1798315200000,
      "kind": "plan",
      "text": "Structured five interactive chapters matching the 3D cutaway heart viewer: dual-circuit chambers and great vessels, the 7-phase Wiggers cardiac cycle, valve dynamics and heart sounds, electrical conduction, and clinical hemodynamic presets.",
      "sources": [
        "nhlbi-blood-flow",
        "openstax-heart-anatomy",
        "openstax-cardiac-cycle"
      ],
      "learn": "Mapping ECG events, pressure crossings, and heart sounds onto one shared horizontal timeline makes the entire heartbeat snap into focus immediately."
    },
    {
      "at": 1798315800000,
      "kind": "wrote",
      "fills": "chambers-dual-circuit",
      "text": "Compiled chamber wall-thickness ratios, right-versus-left operating pressures, great-vessel connections, interventricular septum insulation, and diastolic coronary perfusion.",
      "sources": [
        "nhlbi-blood-flow",
        "openstax-heart-anatomy"
      ],
      "learn": "Left ventricular muscle is roughly three times thicker than the right ventricle because it overcomes ~120 mmHg systemic resistance rather than ~25 mmHg pulmonary resistance."
    },
    {
      "at": 1798316400000,
      "kind": "wrote",
      "fills": "wiggers-cardiac-cycle",
      "text": "Mapped all seven phases from atrial systole through diastasis with quantitative LV/LA/aortic pressure milestones, EDV/ESV/SV/CO/EF% definitions, and the aortic dicrotic notch.",
      "sources": [
        "openstax-cardiac-cycle",
        "statpearls-cardiac-cycle"
      ],
      "learn": "Two phases are truly isovolumetric—contraction and relaxation—when all four valves stay slammed shut and ventricular pressure changes sharply at constant chamber volume."
    },
    {
      "at": 1798317000000,
      "kind": "wrote",
      "fills": "valves-heart-sounds",
      "text": "Documented passive leaflet physics for the tricuspid, pulmonary, mitral, and aortic valves, anchoring S1 (“lub”) and S2 (“dub”) directly to pressure-crossover closures.",
      "sources": [
        "openstax-heart-anatomy",
        "statpearls-cardiac-cycle"
      ],
      "learn": "Heart sounds do not come from muscle contraction itself; they come from sudden deceleration of blood when valve leaflets snap shut against a reversing pressure gradient."
    },
    {
      "at": 1798317600000,
      "kind": "wrote",
      "fills": "conduction-system",
      "text": "Traced the pacemaker hierarchy from SA node through AV nodal delay, Bundle of His, and Purkinje fibers alongside P wave, PR interval, QRS complex, and T wave generation.",
      "sources": [
        "nhlbi-heart-beats",
        "statpearls-conduction"
      ],
      "learn": "The ~100 ms electrical pause inside the AV node ensures the atria finish squeezing blood into the ventricles before the ventricles clamp down from the apex upward."
    },
    {
      "at": 1798318200000,
      "kind": "wrote",
      "fills": "clinical-hemodynamics",
      "text": "Contrasted normal sinus rhythm, athletic vagal bradycardia, exercise sympathetic surge, aortic stenosis systolic gradient, mitral regurgitation v-wave, and atrial fibrillation.",
      "sources": [
        "statpearls-aortic-stenosis",
        "statpearls-mitral-regurg",
        "statpearls-afib"
      ],
      "learn": "Each disorder produces a single unmistakable visual distortion on the live Wiggers graph—making pressure curves far easier to remember than static definitions."
    },
    {
      "at": 1798318800000,
      "kind": "wrote",
      "fills": "closing",
      "text": "Verified all 12 claims against 10 NIH NHLBI, OpenStax, and NCBI StatPearls references, checked glossary coverage across chapters, and finalized the synthesis.",
      "sources": [
        "statpearls-cardiac-cycle",
        "nhlbi-heart-beats"
      ],
      "learn": "Pairing a real-time 3D cutaway heart with a synchronized Wiggers diagram turns abstract millimeter-of-mercury math into intuitive physical motion."
    }
  ],
  "sections": [
    {
      "id": "chambers-dual-circuit",
      "heading": "1. Four Chambers, Dual Series Circuits & Coronary Supply",
      "status": "done",
      "body": "Deoxygenated systemic venous blood enters the thin-walled right atrium through the superior vena cava and inferior vena cava, passes downward through the tricuspid valve into the crescent-shaped right ventricle, and exits upward through the pulmonary valve into the pulmonary trunk. Inside the low-resistance lungs—where resting pulmonary arterial pressure averages only 25/10 mmHg—red blood cells shed carbon dioxide and bind fresh oxygen before returning through four pulmonary veins straight into the smooth posterior wall of the left atrium.\n\nFrom the left atrium, freshly oxygenated blood descends through the mitral valve into the thick, conical left ventricle. Wrapped in dense spiral myocardium roughly 10–14 mm thick and separated from the right ventricle by the muscular interventricular septum, the left ventricle generates ~120 mmHg at rest to eject blood through the aortic valve into the aorta. Elastic recoil inside the aortic wall (the Windkessel effect) sustains forward arterial pressure near 80 mmHg between beats, driving steady perfusion across every organ.\n\nImmediately above the aortic valve cusps, the left and right coronary arteries branch directly off the aortic root to supply the myocardium itself. The left anterior descending artery runs down the front interventricular groove feeding the anterior left ventricle and front two-thirds of the septum, while the right coronary artery wraps rightward to supply the right heart and usually both pacemaker nodes. Because thick left ventricular muscle crushes intramural vessels during systole, left ventricular coronary perfusion peaks during ventricular diastole.",
      "claims": [
        {
          "id": "c1",
          "text": "The right heart drives deoxygenated blood through the low-pressure pulmonary circuit (~25/10 mmHg), whereas the left heart pumps oxygenated blood through the high-pressure systemic circuit (~120/80 mmHg).",
          "sources": [
            "nhlbi-blood-flow",
            "openstax-heart-anatomy"
          ]
        },
        {
          "id": "c2",
          "text": "Left ventricular wall thickness substantially exceeds right ventricular thickness to overcome systemic arterial resistance, while the interventricular septum prevents oxygenated and deoxygenated blood from mixing.",
          "sources": [
            "openstax-heart-anatomy"
          ]
        }
      ]
    },
    {
      "id": "wiggers-cardiac-cycle",
      "heading": "2. The 7-Phase Wiggers Cardiac Cycle & Pressure-Volume Metrics",
      "status": "done",
      "body": "Carl Wiggers unified electrophysiology, chamber pressures, ventricular volume, and acoustics onto a single repeating heartbeat timeline spanning roughly 0.83 seconds at 72 BPM. The cycle divides cleanly into seven phases: (1) Atrial Systole delivers the final ~18–20% preload boost (“atrial kick”) just after the P wave, raising LV volume to end-diastolic volume (EDV, ~120 mL); (2) Isovolumetric Contraction begins as the AV valves snap shut with all four valves closed, rocketing LV pressure straight upward at constant volume; (3) Rapid Ejection begins once LV pressure surpasses ~80 mmHg aortic diastolic pressure, expelling most of the stroke volume; and (4) Reduced Ejection slows forward flow during T-wave repolarization down to end-systolic volume (ESV, ~50 mL).\n\nDiastole then reverses the sequence: (5) Isovolumetric Relaxation opens immediately after aortic valve closure—carving the sharp dicrotic notch in the aortic trace while all four valves stay sealed and LV pressure plummets toward single digits; (6) Rapid Inflow surges passively once LV pressure falls below left atrial pressure (~7–10 mmHg), restoring the bulk of ventricular filling; and (7) Diastasis equilibrates pressures with gentle continued filling and smooth Windkessel aortic pressure decay before the next SA node impulse arrives.\n\nThree headline ratios summarize every beat: Stroke Volume (SV = EDV − ESV ≈ 70 mL), Cardiac Output (CO = HR × SV ≈ 5.0 L/min at rest), and Ejection Fraction (EF = SV / EDV × 100% ≈ 58%). Normal resting left atrial pressure traces three gentle ripples—the a wave (atrial contraction), c wave (closed mitral bulge during early systole), and v wave (passive venous return while the mitral valve stays sealed).",
      "claims": [
        {
          "id": "c3",
          "text": "The cardiac cycle encompasses atrial systole, isovolumetric contraction, rapid ejection, reduced ejection, isovolumetric relaxation, rapid inflow, and diastasis across one repeatable Wiggers diagram.",
          "sources": [
            "openstax-cardiac-cycle",
            "statpearls-cardiac-cycle"
          ]
        },
        {
          "id": "c4",
          "text": "During both isovolumetric contraction and isovolumetric relaxation, all four valves remain closed so ventricular pressure shifts steeply while ventricular volume stays constant.",
          "sources": [
            "statpearls-cardiac-cycle"
          ]
        },
        {
          "id": "c5",
          "text": "Cardiac output equals heart rate multiplied by stroke volume (EDV minus ESV), and resting left ventricular ejection fraction normally sits near 55–70%.",
          "sources": [
            "openstax-cardiac-cycle",
            "statpearls-cardiac-cycle"
          ]
        }
      ]
    },
    {
      "id": "valves-heart-sounds",
      "heading": "3. Passive One-Way Valves & Acoustic Heart Sounds (S1 / S2)",
      "status": "done",
      "body": "None of the heart's four valves contain active muscles that pull them open or shut. Instead, every leaflet opens and seals purely in response to upstream-versus-downstream pressure gradients. The two atrioventricular valves—the three-leaflet tricuspid valve on the right and two-leaflet mitral valve on the left—are tethered by fibrous chordae tendineae anchored to papillary muscles inside the ventricles, preventing leaflets from flipping backward into the atria under peak systolic pressure.\n\nThe two semilunar valves—the pulmonary valve and aortic valve—each feature three crescent-shaped pocket cusps resting inside the outflow tracts without chordae tendineae. When ventricular ejection ends and arterial pressure slightly exceeds falling ventricular pressure, tiny eddies fill the pockets and snap all three cusps briskly together against the center.\n\nThe classic “lub–dub” stethoscope cadence records those exact closure shocks: S1 (“lub”) sounds as mitral and tricuspid closure seals off the ventricles at the onset of isovolumetric contraction (aligned just after the QRS spike), whereas S2 (“dub”) sounds as aortic and pulmonary closure stops arterial backflow at the start of isovolumetric relaxation—carving the aortic dicrotic notch right beside it.",
      "claims": [
        {
          "id": "c6",
          "text": "Cardiac valves open and close passively according to chamber-to-vessel pressure gradients, with chordae tendineae and papillary muscles preventing AV valve prolapse during systole.",
          "sources": [
            "openstax-heart-anatomy",
            "statpearls-cardiac-cycle"
          ]
        },
        {
          "id": "c7",
          "text": "The S1 (“lub”) heart sound arises from AV valve closure initiating systole, and S2 (“dub”) arises from semilunar valve closure marking the onset of diastole and the aortic dicrotic notch.",
          "sources": [
            "openstax-cardiac-cycle",
            "statpearls-cardiac-cycle"
          ]
        }
      ]
    },
    {
      "id": "conduction-system",
      "heading": "4. Electrical Conduction System: SA → AV → His → Purkinje",
      "status": "done",
      "body": "Unlike skeletal muscle driven by voluntary nerves, specialized cardiac pacemaker cells in the sinoatrial node (SA node) high in the right atrium depolarize spontaneously, setting normal sinus rhythm. Without nervous input, the SA node fires near 100 times per minute; steady resting vagus nerve parasympathetic tone slows healthy adult heart rate to roughly 60–80 BPM while sympathetic drive accelerates it rapidly during exercise.\n\nElectrical current radiates across both atria—producing the rounded P wave on Lead II ECG—before converging at the atrioventricular node (AV node) just above the tricuspid valve. Here conduction deliberately slows for ~100–120 ms (the PR interval), granting the atria crucial time to finish emptying before the ventricles squeeze.\n\nOnce past the AV gate, the impulse races rapidly down the Bundle of His inside the interventricular septum, splitting into right and left bundle branches toward the cardiac apex before fanning upward through ultra-fast Purkinje fibers (3–4 m/s). Synchronized ventricular activation produces the tall narrow QRS complex, driving unified bottom-to-top ejection toward the outflow valves. Repolarization then sweeps back across the ventricles to trace the rounded positive T wave.",
      "claims": [
        {
          "id": "c8",
          "text": "Normal electrical depolarization travels from the SA node through the atria, pauses briefly inside the AV node, and propagates rapidly down the Bundle of His and Purkinje network.",
          "sources": [
            "nhlbi-heart-beats",
            "statpearls-conduction"
          ]
        },
        {
          "id": "c9",
          "text": "On a Lead II ECG, the P wave reflects atrial depolarization, the QRS complex represents rapid ventricular depolarization, and the T wave captures ventricular repolarization.",
          "sources": [
            "openstax-cardiac-cycle",
            "statpearls-conduction"
          ]
        }
      ]
    },
    {
      "id": "clinical-hemodynamics",
      "heading": "5. Clinical Hemodynamic Signatures Across 6 States",
      "status": "done",
      "body": "Switching between physiologic and diseased presets instantly exposes how structural or electrical defects reshape the Wiggers curves. In trained endurance athletes at rest (52 BPM), prolonged diastole and high vagal tone boost EDV (~155 mL) so stroke volume climbs near 100 mL with fewer beats per minute. During vigorous exercise (145 BPM), sympathetic stimulation elevates contractility, peak pressure (~162 mmHg), and venous return together, pushing cardiac output near 15 L/min.\n\nIn calcific aortic stenosis, stiff narrow aortic cusps restrict opening area and resist outflow. The left ventricle compensates with fierce pressure overload—peaking near 178 mmHg while downstream aortic systolic pressure lags blunted around 118 mmHg, opening a stark 60 mmHg systolic gradient gap between the LV and aortic curves.\n\nIn mitral regurgitation, incomplete leaflet sealing allows pressurized LV blood to jet backward into the left atrium during systole, elevating the LA v-wave dramatically (up to ~34 mmHg) and overloading left-sided volume. Finally, in atrial fibrillation, chaotic electrical wavelets erase organized P waves in favor of a quivering fibrillatory baseline, abolishing the atrial kick and trimming resting EDV by roughly 15%.",
      "claims": [
        {
          "id": "c10",
          "text": "Severe aortic stenosis creates a wide systolic pressure gradient between an elevated left ventricular curve and a blunted aortic pressure curve.",
          "sources": [
            "statpearls-aortic-stenosis"
          ]
        },
        {
          "id": "c11",
          "text": "Mitral regurgitation lets blood leak backward into the left atrium during ventricular systole, producing a tall systolic v-wave on the left atrial pressure curve.",
          "sources": [
            "statpearls-mitral-regurg"
          ]
        },
        {
          "id": "c12",
          "text": "Atrial fibrillation replaces organized P waves with irregular fibrillatory activity and eliminates the coordinated atrial kick component of ventricular filling.",
          "sources": [
            "statpearls-afib"
          ]
        }
      ]
    }
  ],
  "sources": [
    {
      "id": "nhlbi-blood-flow",
      "title": "How the Heart Works — How Blood Flows Through the Heart",
      "url": "https://www.nhlbi.nih.gov/health/heart/blood-flow",
      "publisher": "NHLBI / National Institutes of Health",
      "publisherKind": "government-agency",
      "published": "2022",
      "publishedGuess": true,
      "gist": "Official NIH overview tracing right-to-left blood flow across all four chambers, valves, and great vessels.",
      "forYou": "Clean plain-language blueprint for following blue deoxygenated vs. red oxygenated pathways inside the 3D cutaway heart.",
      "stance": "supports",
      "stanceOn": "p1",
      "stanceWhy": "Verifies sequential chamber and valve routing through pulmonary and systemic circuits.",
      "reach": {
        "level": 5,
        "audiences": ["public", "students", "patients"],
        "evidence": "U.S. federal health education portal from NHLBI.",
        "measured": false
      },
      "excerpts": [
        {
          "id": "x1",
          "text": "Paraphrase: Venous blood enters the right atrium, passes to the right ventricle and lungs, and returns oxygen-rich to the left atrium and left ventricle for systemic ejection into the aorta.",
          "where": "Blood Flow Through the Heart",
          "claims": ["c1"]
        }
      ]
    },
    {
      "id": "nhlbi-heart-beats",
      "title": "How the Heart Works — How the Heart Beats",
      "url": "https://www.nhlbi.nih.gov/health/heart/heart-beats",
      "publisher": "NHLBI / National Institutes of Health",
      "publisherKind": "government-agency",
      "published": "2022",
      "publishedGuess": true,
      "gist": "Step-by-step explanation of electrical impulse travel from SA node to AV node, Bundle of His, and Purkinje fibers.",
      "forYou": "Directly explains the yellow-to-lime electrical wave animating inside the 3D heart model.",
      "stance": "supports",
      "stanceOn": "p2",
      "stanceWhy": "Details the exact anatomical sequence driving synchronized contraction.",
      "reach": {
        "level": 5,
        "audiences": ["public", "students"],
        "evidence": "U.S. federal NHLBI educational reference.",
        "measured": false
      },
      "excerpts": [
        {
          "id": "x1",
          "text": "Paraphrase: Electrical signals originate in the sinoatrial node, pause at the AV node, and spread through the His-Purkinje system to trigger coordinated ventricular pumping.",
          "where": "Electrical System",
          "claims": ["c8"]
        }
      ]
    },
    {
      "id": "openstax-heart-anatomy",
      "title": "Anatomy and Physiology 2e — 19.1 Heart Anatomy",
      "url": "https://openstax.org/books/anatomy-and-physiology-2e/pages/19-1-heart-anatomy",
      "publisher": "OpenStax (Rice University)",
      "publisherKind": "textbook",
      "published": "2022-04-20",
      "gist": "Open-access textbook chapter covering heart chambers, septa, coronary vessels, chordae tendineae, and valves.",
      "forYou": "Best single labeled reference for comparing wall thickness, valve cusps, and coronary groove branches.",
      "stance": "supports",
      "stanceOn": "p1",
      "stanceWhy": "Confirms anatomical structure underlying chamber pressure asymmetry and passive valve closure.",
      "reach": {
        "level": 5,
        "audiences": ["students", "educators"],
        "evidence": "Widely adopted peer-reviewed undergraduate A&P textbook.",
        "measured": false
      },
      "excerpts": [
        {
          "id": "x1",
          "text": "Paraphrase: The left ventricle features markedly thicker myocardium than the right ventricle to generate high systemic pressure, and chordae tendineae anchor AV valve cusps during contraction.",
          "where": "Section 19.1: Chambers & Heart Valves",
          "claims": ["c1", "c2", "c6"]
        }
      ]
    },
    {
      "id": "openstax-cardiac-cycle",
      "title": "Anatomy and Physiology 2e — 19.3 Cardiac Cycle",
      "url": "https://openstax.org/books/anatomy-and-physiology-2e/pages/19-3-cardiac-cycle",
      "publisher": "OpenStax (Rice University)",
      "publisherKind": "textbook",
      "published": "2022-04-20",
      "gist": "Quantitative breakdown of filling, systole, ejection, relaxation, EDV/ESV, heart sounds, and ECG alignment.",
      "forYou": "Core quantitative walkthrough linking textbook curves directly to our live Wiggers chart.",
      "stance": "supports",
      "stanceOn": "p2",
      "stanceWhy": "Synchronizes electrical P-QRS-T landmarks directly with mechanical phases and heart sounds.",
      "reach": {
        "level": 5,
        "audiences": ["students", "educators"],
        "evidence": "Standard peer-reviewed open physiology textbook.",
        "measured": false
      },
      "excerpts": [
        {
          "id": "x1",
          "text": "Paraphrase: Ventricular systole, ejection, and diastole unfold across predictable pressure thresholds generating S1 at AV closure and S2 at semilunar valve closure.",
          "where": "Section 19.3: Phases of the Cardiac Cycle",
          "claims": ["c3", "c5", "c7", "c9"]
        }
      ]
    },
    {
      "id": "statpearls-cardiac-cycle",
      "title": "Physiology, Cardiac Cycle",
      "url": "https://www.ncbi.nlm.nih.gov/books/NBK459327/",
      "publisher": "NCBI Bookshelf / StatPearls",
      "publisherKind": "medical-reference",
      "published": "2023",
      "publishedGuess": true,
      "gist": "Clinical review of the 7-phase Wiggers diagram, isovolumetric phases, atrial a/c/v waves, and dicrotic notch.",
      "forYou": "Essential clinical precision behind pressure crossovers, stroke volume math, and S1/S2 mechanics.",
      "stance": "supports",
      "stanceOn": "p1",
      "stanceWhy": "Details exact phase boundaries and valve mechanics governing every pressure curve.",
      "reach": {
        "level": 4,
        "audiences": ["clinicians", "students", "researchers"],
        "evidence": "Peer-reviewed NLM/NCBI Bookshelf chapter.",
        "measured": false
      },
      "excerpts": [
        {
          "id": "x1",
          "text": "Paraphrase: Isovolumetric contraction and relaxation occur with all four valves closed, yielding sharp ventricular pressure swings at constant chamber volume.",
          "where": "Mechanism & Wiggers Diagram",
          "claims": ["c3", "c4", "c5", "c6", "c7"]
        }
      ]
    },
    {
      "id": "statpearls-conduction",
      "title": "Anatomy, Thorax, Heart Electrical Conduction System",
      "url": "https://www.ncbi.nlm.nih.gov/books/NBK535361/",
      "publisher": "NCBI Bookshelf / StatPearls",
      "publisherKind": "medical-reference",
      "published": "2023",
      "publishedGuess": true,
      "gist": "Detailed electrophysiology guide covering SA pacemaker cells, AV nodal delay, His bundle branches, and Purkinje velocity.",
      "forYou": "Shows why the AV node delays impulse spread and how fast Purkinje fibers sharpen the QRS spike.",
      "stance": "supports",
      "stanceOn": "p2",
      "stanceWhy": "Confirms conduction hierarchy, velocities, and ECG waveform mapping.",
      "reach": {
        "level": 4,
        "audiences": ["clinicians", "students"],
        "evidence": "Peer-reviewed StatPearls reference indexed on PubMed/NCBI.",
        "measured": false
      },
      "excerpts": [
        {
          "id": "x1",
          "text": "Paraphrase: Deliberate conduction delay in the AV node permits complete atrial emptying before rapid His-Purkinje activation synchronizes ventricular systole.",
          "where": "Structure and Function",
          "claims": ["c8", "c9"]
        }
      ]
    },
    {
      "id": "statpearls-aortic-stenosis",
      "title": "Aortic Stenosis",
      "url": "https://www.ncbi.nlm.nih.gov/books/NBK557628/",
      "publisher": "NCBI Bookshelf / StatPearls",
      "publisherKind": "medical-reference",
      "published": "2023",
      "publishedGuess": true,
      "gist": "Clinical pathology overview detailing narrowed aortic orifice resistance, LV hypertrophy, and systolic pressure gradients.",
      "forYou": "Explains the dramatic gap between LV and aortic curves when toggling the Aortic Stenosis preset.",
      "stance": "supports",
      "stanceOn": "p3",
      "stanceWhy": "Validates systolic LV-to-aorta pressure gradient widening under valvular obstruction.",
      "reach": {
        "level": 4,
        "audiences": ["clinicians", "students"],
        "evidence": "Peer-reviewed NCBI Bookshelf clinical monograph.",
        "measured": false
      },
      "excerpts": [
        {
          "id": "x1",
          "text": "Paraphrase: Narrowed aortic valve opening forces elevated left ventricular systolic pressure above blunted downstream aortic pressure, creating a measurable transvalvular gradient.",
          "where": "Pathophysiology & Evaluation",
          "claims": ["c10"]
        }
      ]
    },
    {
      "id": "statpearls-mitral-regurg",
      "title": "Mitral Regurgitation",
      "url": "https://www.ncbi.nlm.nih.gov/books/NBK553135/",
      "publisher": "NCBI Bookshelf / StatPearls",
      "publisherKind": "medical-reference",
      "published": "2023",
      "publishedGuess": true,
      "gist": "Pathophysiology of incompetent mitral closure causing systolic backflow into the left atrium and tall v-waves.",
      "forYou": "Matches the purple retrograde jet and rising LA v-wave in the Mitral Regurgitation preset.",
      "stance": "supports",
      "stanceOn": "p3",
      "stanceWhy": "Confirms elevated systolic LA v-wave and regurgitant flow signature.",
      "reach": {
        "level": 4,
        "audiences": ["clinicians", "students"],
        "evidence": "Peer-reviewed NCBI Bookshelf reference.",
        "measured": false
      },
      "excerpts": [
        {
          "id": "x1",
          "text": "Paraphrase: Regurgitant flow from the left ventricle back into the left atrium during systole spikes left atrial pressure and generates a prominent v-wave.",
          "where": "Pathophysiology",
          "claims": ["c11"]
        }
      ]
    },
    {
      "id": "statpearls-afib",
      "title": "Atrial Fibrillation",
      "url": "https://www.ncbi.nlm.nih.gov/books/NBK526072/",
      "publisher": "NCBI Bookshelf / StatPearls",
      "publisherKind": "medical-reference",
      "published": "2023",
      "publishedGuess": true,
      "gist": "Electrophysiology review describing absent P waves, fibrillatory baselines, AV filtering, and lost atrial kick.",
      "forYou": "Explains why the ECG P wave vanishes and EDV drops in the Atrial Fibrillation preset.",
      "stance": "supports",
      "stanceOn": "p3",
      "stanceWhy": "Demonstrates how disorganized atrial activation alters both ECG and ventricular filling.",
      "reach": {
        "level": 4,
        "audiences": ["clinicians", "students"],
        "evidence": "Peer-reviewed NCBI Bookshelf clinical summary.",
        "measured": false
      },
      "excerpts": [
        {
          "id": "x1",
          "text": "Paraphrase: Rapid chaotic atrial impulses eliminate discrete P waves and remove effective atrial kick contribution to end-diastolic ventricular filling.",
          "where": "Pathophysiology & Electrocardiography",
          "claims": ["c12"]
        }
      ]
    },
    {
      "id": "nhlbi-valves",
      "title": "How the Heart Works — Heart Valves",
      "url": "https://www.nhlbi.nih.gov/health/heart/valves",
      "publisher": "NHLBI / National Institutes of Health",
      "publisherKind": "government-agency",
      "published": "2022",
      "publishedGuess": true,
      "gist": "Clear anatomical overview of tricuspid, pulmonary, mitral, and aortic valves and backflow prevention.",
      "forYou": "Quick refresher tying leaflet mechanics back to stenosis and regurgitation.",
      "stance": "supports",
      "stanceOn": "p1",
      "stanceWhy": "Confirms passive unidirectional valve function separating chambers and great vessels.",
      "reach": {
        "level": 5,
        "audiences": ["public", "patients", "students"],
        "evidence": "Official U.S. federal NHLBI health guide.",
        "measured": false
      },
      "excerpts": [
        {
          "id": "x1",
          "text": "Paraphrase: Four heart valves open and close tightly once per beat to maintain strictly forward blood flow without backflow.",
          "where": "Heart Valves Overview",
          "claims": ["c6"]
        }
      ]
    }
  ],
  "glossary": [
    { "id": "wiggers-diagram", "term": "Wiggers diagram", "aliases": [], "def": "A synchronized graph stacking ventricular, atrial, and aortic pressures alongside LV volume, ECG trace, and heart sounds across one cardiac cycle.", "field": "Cardiovascular Physiology", "see": ["cardiac-cycle", "dicrotic-notch"], "sources": ["statpearls-cardiac-cycle"] },
    { "id": "stroke-volume", "term": "stroke volume", "aliases": ["SV"], "def": "Volume of blood ejected by one ventricle per heartbeat, calculated as EDV minus ESV (~70 mL at rest).", "field": "Hemodynamics", "see": ["ejection-fraction", "cardiac-output"], "sources": ["openstax-cardiac-cycle"] },
    { "id": "ejection-fraction", "term": "ejection fraction", "aliases": ["EF"], "def": "Percentage of end-diastolic ventricular blood pumped out per beat (SV / EDV × 100%, normally ~55–70%).", "field": "Hemodynamics", "see": ["stroke-volume", "cardiac-output"], "sources": ["openstax-cardiac-cycle"] },
    { "id": "cardiac-output", "term": "cardiac output", "aliases": ["CO"], "def": "Total volume of blood pumped by a ventricle per minute, calculated as heart rate multiplied by stroke volume (~5 L/min at rest).", "field": "Hemodynamics", "see": ["stroke-volume", "ejection-fraction"], "sources": ["statpearls-cardiac-cycle"] },
    { "id": "dicrotic-notch", "term": "dicrotic notch", "aliases": ["incisura"], "def": "Sharp brief dip on the aortic pressure curve caused by slight backflow rebound as the aortic valve snaps closed at S2.", "field": "Hemodynamics", "see": ["wiggers-diagram", "aortic-valve"], "sources": ["statpearls-cardiac-cycle"] },
    { "id": "isovolumetric-contraction", "term": "isovolumetric contraction", "aliases": [], "def": "Early systolic phase when all four valves remain closed while ventricular pressure skyrockets at constant volume.", "field": "Cardiac Cycle", "see": ["isovolumetric-relaxation", "s1"], "sources": ["statpearls-cardiac-cycle"] },
    { "id": "isovolumetric-relaxation", "term": "isovolumetric relaxation", "aliases": [], "def": "Early diastolic phase after semilunar valve closure when all four valves stay sealed and ventricular pressure plummets at constant volume.", "field": "Cardiac Cycle", "see": ["isovolumetric-contraction", "s2"], "sources": ["statpearls-cardiac-cycle"] },
    { "id": "atrial-kick", "term": "atrial kick", "aliases": ["atrial systole"], "def": "The final ~18–20% of ventricular filling actively pushed in by atrial contraction just before the ventricles contract.", "field": "Cardiac Cycle", "see": ["atrial-fibrillation", "p-wave"], "sources": ["openstax-cardiac-cycle"] },
    { "id": "s1", "term": "S1", "aliases": ["lub"], "def": "First heart sound generated when mitral and tricuspid valves snap shut at the onset of ventricular systole.", "field": "Cardiac Acoustics", "see": ["s2", "mitral-valve"], "sources": ["openstax-cardiac-cycle"] },
    { "id": "s2", "term": "S2", "aliases": ["dub"], "def": "Second heart sound produced by aortic and pulmonary valve closure marking the start of diastole.", "field": "Cardiac Acoustics", "see": ["s1", "dicrotic-notch"], "sources": ["statpearls-cardiac-cycle"] },
    { "id": "sa-node", "term": "sinoatrial node", "aliases": ["SA node"], "def": "Primary natural pacemaker located in the upper right atrium that initiates each coordinated heartbeat.", "field": "Electrophysiology", "see": ["av-node", "purkinje-fibers"], "sources": ["nhlbi-heart-beats"] },
    { "id": "av-node", "term": "atrioventricular node", "aliases": ["AV node"], "def": "Electrical gatekeeper at the AV junction that delays impulses ~100–120 ms so atria empty before ventricles contract.", "field": "Electrophysiology", "see": ["sa-node", "bundle-of-his"], "sources": ["statpearls-conduction"] },
    { "id": "bundle-of-his", "term": "Bundle of His", "aliases": ["His bundle"], "def": "Fast conducting fiber tract passing through the septum to link the AV node to right and left ventricular bundle branches.", "field": "Electrophysiology", "see": ["av-node", "purkinje-fibers"], "sources": ["statpearls-conduction"] },
    { "id": "purkinje-fibers", "term": "Purkinje fibers", "aliases": [], "def": "Ultra-fast subendocardial conducting web distributing excitation upward from the apex to synchronize ventricular ejection.", "field": "Electrophysiology", "see": ["bundle-of-his", "qrs-complex"], "sources": ["statpearls-conduction"] },
    { "id": "p-wave", "term": "P wave", "aliases": [], "def": "Small rounded Lead II ECG deflection representing electrical depolarization across both atria.", "field": "Electrocardiography", "see": ["qrs-complex", "atrial-kick"], "sources": ["openstax-cardiac-cycle"] },
    { "id": "qrs-complex", "term": "QRS complex", "aliases": ["QRS"], "def": "Tall sharp spike on the ECG tracing rapid ventricular depolarization that triggers systolic contraction.", "field": "Electrocardiography", "see": ["p-wave", "purkinje-fibers"], "sources": ["statpearls-conduction"] },
    { "id": "aortic-stenosis", "term": "aortic stenosis", "aliases": [], "def": "Narrowing of the aortic valve orifice causing elevated LV systolic pressure and a wide LV-to-aorta pressure gradient.", "field": "Valvular Disease", "see": ["aortic-valve", "mitral-regurgitation"], "sources": ["statpearls-aortic-stenosis"] },
    { "id": "mitral-regurgitation", "term": "mitral regurgitation", "aliases": [], "def": "Incomplete mitral valve sealing permitting systolic backflow into the left atrium and raising the LA v-wave.", "field": "Valvular Disease", "see": ["mitral-valve", "aortic-stenosis"], "sources": ["statpearls-mitral-regurg"] },
    { "id": "atrial-fibrillation", "term": "atrial fibrillation", "aliases": ["AFib"], "def": "Disorganized atrial arrhythmia that replaces P waves with irregular f-waves and abolishes the coordinated atrial kick.", "field": "Arrhythmia", "see": ["atrial-kick", "av-node"], "sources": ["statpearls-afib"] },
    { "id": "windkessel-effect", "term": "Windkessel effect", "aliases": [], "def": "Elastic expansion of the aorta during systole followed by diastolic recoil that sustains continuous forward arterial blood flow.", "field": "Hemodynamics", "see": ["dicrotic-notch", "cardiac-output"], "sources": ["openstax-heart-anatomy"] }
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
      "text": "Overlay live acoustic audio pulses timed softly to S1 and S2 heart sound markers with toggleable murmur synthesis for aortic stenosis and mitral regurgitation.",
      "action": "heart-viewer:audio-sounds"
    },
    {
      "text": "Add an interactive Pressure-Volume Loop (PV loop) toggle beside the Wiggers chart showing stroke work area and preload/afterload shifts live.",
      "action": "heart-viewer:pv-loop"
    },
    {
      "text": "Highlight chordae tendineae and papillary muscles tensioning in sync with isovolumetric contraction when inspecting mitral or tricuspid valves.",
      "action": "heart-viewer:chordae-tension"
    }
  ],
  "next": [
    {
      "question": "How does the Frank–Starling law automatically equalize right and left ventricular stroke volumes over several consecutive beats?",
      "why": "Connects venous return changes and stretched sarcomere overlap directly to EDV and systolic force."
    },
    {
      "question": "Why does inspiration produce normal physiologic splitting of the second heart sound (A2 before P2)?",
      "why": "Links intrathoracic negative pressure to increased right-sided venous return and delayed pulmonary valve closure."
    },
    {
      "question": "How do coronary artery diastolic pressure gradients fail first inside the subendocardium during severe aortic stenosis?",
      "why": "Ties high LV wall tension and shortened diastole directly to angina symptoms even without plaque blockage."
    }
  ],
  "closing": {
    "summary": "Every heartbeat synchronizes an electrical wave (SA→AV→His→Purkinje), four passive one-way valves, and a dual-series muscular pump across seven repeatable Wiggers phases—maintaining ~5 L/min of systemic and pulmonary perfusion at rest and tripling rapidly on demand.",
    "consensus": "Across NIH NHLBI, OpenStax, and NCBI StatPearls clinical texts, pressure-gradient valve mechanics, isovolumetric pressure swings, S1/S2 closure acoustics, and classic clinical curve distortions (aortic stenosis gradient, mitral regurgitation v-wave, AFib loss of atrial kick) represent universal cardiovascular physiology.",
    "thesis": "Seeing the 3D cutaway heart contract, valves hinge, conduction spark, and Wiggers curves scroll in lockstep transforms heart physiology from static textbook curves into one unified mechanical story."
  }
} as const;
