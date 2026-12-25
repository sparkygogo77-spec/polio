/**
 * Built-in Research v2 report: Expanding the Builder — Next-Generation Interactive
 * 3D Learning Models. Identical data to handovers/open/research/learning-models-roadmap.json.
 * Import-free so plain Node tests and browser bundles both load it cleanly.
 */

export const LEARNING_ROADMAP_REPORT = {
  "version": 1,
  "kind": "report",
  "id": "learning-models-roadmap",
  "status": "done",
  "title": "Expanding the Builder: Next-Generation Interactive 3D Learning Models",
  "subject": "Interactive 3D Learning Models & Spatial Pedagogy",
  "question": "What next-generation interactive 3D learning model categories should expand the Builder beyond human anatomy and regional terrain maps, and how do floating research tabs turn 3D scenes into rigorous study labs?",
  "startedAt": 1798230000000,
  "updatedAt": 1798233600000,
  "by": {
    "code": "LEARN",
    "emoji": "🧠"
  },
  "premises": [
    {
      "id": "p1",
      "text": "Active 3D spatial manipulation reduces split-attention cognitive load and improves spatial understanding when paired with concise, spatially contiguous text and scaffolded controls."
    },
    {
      "id": "p2",
      "text": "Open scientific datasets and standards from USGS, NOAA, NASA, NIH 3D, RCSB PDB, and Cesium 3D Tiles allow accurate real-world interactive models to stream directly inside browser WebGL."
    },
    {
      "id": "p3",
      "text": "Pairing every interactive 3D scene with multi-tab deep-linked floating research papers, source stances, and clickable glossary definitions turns casual exploration into source-backed mastery."
    }
  ],
  "thinking": [
    {
      "at": 1798230000000,
      "kind": "plan",
      "text": "Frame the roadmap around two connected questions: which 10 high-value 3D learning model categories belong next in Builder after human anatomy and regional terrain, and how floating research tabs keep them rigorous instead of decorative.",
      "learn": "A useful product roadmap pairs what to build with the learning science explaining why it works."
    },
    {
      "at": 1798230300000,
      "kind": "search",
      "text": "Gather peer-reviewed evidence on multimedia learning, 3D anatomy visualization effectiveness, cognitive load theory, and interactive simulation design.",
      "sources": [
        "mayer-handbook",
        "yammine-violato-2015",
        "sweller-clt-2010",
        "phet-research"
      ]
    },
    {
      "at": 1798230600000,
      "kind": "doubt",
      "text": "Check the counter-case: high-fidelity 3D scenes do not automatically teach better. van Merriënboer and Sweller warn that extraneous interface clutter and unguided complexity can overload novice working memory and trigger an expertise reversal effect.",
      "fills": "spatial-learning-science",
      "sources": [
        "sweller-clt-2010",
        "phet-research"
      ],
      "learn": "Always include sources that complicate a premise so the design accounts for real failure modes."
    },
    {
      "at": 1798230900000,
      "kind": "wrote",
      "text": "Wrote Section 1 covering multimedia learning, spatial contiguity, cognitive load management, active retrieval, and scaffolded exploration.",
      "fills": "spatial-learning-science",
      "sources": [
        "mayer-handbook",
        "yammine-violato-2015",
        "sweller-clt-2010",
        "phet-research"
      ]
    },
    {
      "at": 1798231200000,
      "kind": "search",
      "text": "Audit open geospatial, seismic, and climate repositories from USGS, NOAA NCEI, and Cesium 3D Tiles for browser-ready streaming.",
      "fills": "earth-climate-models",
      "sources": [
        "usgs-earthquakes",
        "noaa-ncei",
        "cesium-3d-tiles"
      ]
    },
    {
      "at": 1798231500000,
      "kind": "wrote",
      "text": "Wrote Section 2 pairing SoCal fault ruptures and P/S wave propagation with global thermohaline circulation, ENSO, and Rossby waves.",
      "fills": "earth-climate-models",
      "sources": [
        "usgs-earthquakes",
        "noaa-ncei",
        "cesium-3d-tiles"
      ]
    },
    {
      "at": 1798231800000,
      "kind": "read",
      "text": "Review NIH 3D and RCSB Protein Data Bank collections for validated biological meshes covering cells, DNA, proteins, and four-chamber heart anatomy.",
      "fills": "life-molecular-models",
      "sources": [
        "nih-3d",
        "rcsb-pdb",
        "openstax-library"
      ]
    },
    {
      "at": 1798232100000,
      "kind": "wrote",
      "text": "Wrote Section 3 detailing organelle cutaways, transcription/translation mechanics, PDB protein folding, and ECG-synced cardiac hemodynamics.",
      "fills": "life-molecular-models",
      "sources": [
        "nih-3d",
        "rcsb-pdb",
        "openstax-library",
        "yammine-violato-2015"
      ]
    },
    {
      "at": 1798232400000,
      "kind": "wrote",
      "text": "Wrote Section 4 spanning four engineering and physical-science sandboxes: turbofan Brayton cycle cutaways, RF/phased-array fields, VSEPR orbitals, and structural load paths.",
      "fills": "engineering-physics-models",
      "sources": [
        "mit-ocw",
        "phet-research",
        "openstax-library",
        "rcsb-pdb"
      ]
    },
    {
      "at": 1798232700000,
      "kind": "found",
      "text": "Confirmed NASA Eyes already proves real ephemeris-driven orbital mechanics can stay fluid in the browser, while 3D historical reconstructions map naturally onto Builder's existing Timeline matrix.",
      "fills": "astronomy-history-models",
      "sources": [
        "nasa-eyes",
        "cesium-3d-tiles",
        "openstax-library"
      ],
      "learn": "Reusing an existing matrix or viewer structure cuts engineering overhead and keeps controls consistent across subjects."
    },
    {
      "at": 1798233000000,
      "kind": "wrote",
      "text": "Wrote Section 5 covering Keplerian orbits, Hohmann transfers, Lagrange points, eclipse shadows, and multi-era 3D city/battle timelines.",
      "fills": "astronomy-history-models",
      "sources": [
        "nasa-eyes",
        "cesium-3d-tiles",
        "openstax-library"
      ]
    },
    {
      "at": 1798233300000,
      "kind": "wrote",
      "text": "Wrote Section 6 defining the Builder integration contract: lazy next/dynamic bundles, pure Node-testable domain modules, deep-linked floating research tabs, and verified stance-tagged excerpts.",
      "fills": "builder-floating-research-architecture",
      "sources": [
        "mayer-handbook",
        "sweller-clt-2010",
        "mit-ocw",
        "openstax-library",
        "cesium-3d-tiles"
      ]
    },
    {
      "at": 1798233600000,
      "kind": "check",
      "text": "Verified every source URL resolves to an authoritative real publisher (replacing two mismatched IDs discovered during fact-checking), linked all excerpts to valid claim IDs, and confirmed full glossary coverage across all six sections.",
      "fills": "closing",
      "sources": [
        "yammine-violato-2015",
        "sweller-clt-2010",
        "mayer-handbook"
      ],
      "learn": "Cross-checking every DOI, PMID, and URL against its actual indexed record prevents silent citation drift."
    }
  ],
  "sections": [
    {
      "id": "spatial-learning-science",
      "heading": "1. Why Interactive 3D + Floating Research Tabs Work",
      "status": "done",
      "body": "Decades of research in multimedia learning show that learners construct durable mental models more effectively when visual structure and concise verbal explanation work together rather than in separate silos. Under Mayer's principle of spatial contiguity, placing labels, callouts, and source-backed explanations right beside the relevant visual part stops working memory from burning effort hunting back and forth between a distant paragraph and a diagram. In a static textbook, complex geometry forces readers to flatten three dimensions onto paper and mentally rotate hidden layers while tracking footnotes on another page. Interactive 3D removes that mental bottleneck—letting a learner slice a cutaway, orbit behind an occluding surface, and isolate one subsystem at a time.\n\nEmpirical evidence backs the advantage while setting realistic boundaries. Yammine and Violato's meta-analysis of 3D visualization technologies in anatomy education found its largest positive effect on spatial knowledge (d = 0.50), alongside moderate gains in factual recall (d = 0.30) and learner satisfaction (d = 0.28). Similarly, PhET's longitudinal simulation research shows that minimal-clutter interactive environments—refined through think-aloud interviews with students—often outperform passive instruction for building conceptual intuition. Crucially, the payoff comes from active retrieval and direct manipulation: when learners predict what happens before sliding a parameter or clicking an anatomical landmark, they test and update their own mental model rather than passively watching a prerecorded video.\n\nHowever, 3D richness creates a real failure mode if left undisciplined. As van Merriënboer and Sweller emphasize in cognitive load theory, limited working memory is easily swamped by extraneous load—crowded toolbars, floating paragraph walls, blinking highlights, and unguided controls that distract from the intrinsic concept being taught. Their work also highlights the expertise reversal effect: scaffolds that rescue a novice can slow down an advanced learner. Builder solves this tension through scaffolded exploration: scenes open cleanly with a focused camera and sparse, high-signal cues, while deep technical depth waits one click away inside collapsible floating research tabs.",
      "claims": [
        {
          "id": "c1",
          "text": "Pairing interactive 3D visuals with concise, spatially contiguous text outperforms static words or disconnected figures alone.",
          "sources": [
            "mayer-handbook",
            "yammine-violato-2015"
          ]
        },
        {
          "id": "c2",
          "text": "Interactive 3D visualization delivers its largest measured gains in complex spatial comprehension, with moderate gains in factual recall and learner satisfaction.",
          "sources": [
            "yammine-violato-2015",
            "phet-research"
          ]
        },
        {
          "id": "c3",
          "text": "Unscaffolded controls, redundant text, or excessive visual clutter increase extraneous cognitive load and can erase 3D learning advantages for novices.",
          "sources": [
            "sweller-clt-2010",
            "phet-research"
          ]
        }
      ]
    },
    {
      "id": "earth-climate-models",
      "heading": "2. Earth Systems: SoCal Faults, Earthquakes & Ocean-Atmosphere Currents",
      "status": "done",
      "body": "The highest-impact Earth-science expansion beyond Builder's existing terrain maps is an interactive seismic hazard lab (#1 Earthquakes & SoCal Faults). By draping mapped fault traces—the San Andreas, Newport-Inglewood, and Elsinore zones—over a regional digital elevation model (DEM) and slicing downward into a translucent crustal block, learners can inspect how strike-slip and blind-thrust planes actually dip beneath basins where millions of people live. Using live and archived feeds from the USGS Earthquake Hazards Program, a time-stepped rupture shader can propagate faster compressional P-waves ahead of destructive shear S-waves, revealing how soft sedimentary basins amplify shaking and why ShakeAlert warning seconds depend on epicenter distance.\n\nBelow the surface, adding a volumetric slice informed by seismic tomography helps learners understand what geologists normally show only as flat color-coded cross-sections. Toggling fault lock depth, hypocenter depth, and wave speed lets users compare shallow urban quakes against deep plate-boundary events. Streaming those regional terrains and subsurface geometry via 3D Tiles keeps initial browser loads light while supporting smooth zoom from continental tectonic plates down to a single Los Angeles basin canyon.\n\nA companion planetary sandbox (#6 Climate & Ocean Currents) extends the same volumetric visualization pattern to global fluid dynamics. Driven by long-term atmospheric and oceanic records from NOAA NCEI, learners can orbit a cutaway Earth displaying surface gyres diving into deep thermohaline circulation, animate the seasonal swing of El Niño and La Niña (ENSO) sea-surface temperature anomalies across the equatorial Pacific, and overlay upper-tropospheric jet stream Rossby waves. Seeing deep-ocean salinity density loops and atmospheric meanders simultaneously explains why a warm patch off Peru shifts winter storm tracks across Southern California.",
      "claims": [
        {
          "id": "c4",
          "text": "Open USGS seismic catalogs and hazard datasets support physically grounded interactive P-wave and S-wave propagation models along mapped Southern California faults.",
          "sources": [
            "usgs-earthquakes",
            "cesium-3d-tiles"
          ]
        },
        {
          "id": "c5",
          "text": "NOAA environmental archives enable time-stepped global models of thermohaline circulation, ENSO anomalies, and upper-tropospheric Rossby wave regimes.",
          "sources": [
            "noaa-ncei"
          ]
        },
        {
          "id": "c6",
          "text": "Hierarchical 3D Tiles built on glTF allow regional digital elevation models and subsurface fault planes to stream smoothly into browser WebGL scenes.",
          "sources": [
            "cesium-3d-tiles",
            "usgs-earthquakes"
          ]
        }
      ]
    },
    {
      "id": "life-molecular-models",
      "heading": "3. Life Sciences: Cell Cutaways, DNA Mechanics & Cardiac Hemodynamics",
      "status": "done",
      "body": "Builder's next biological leap moves inward across two dramatic scales: the eukaryotic cell and the beating human heart. Category #2 (Cell & Molecular Biology / DNA) pairs a peelable organelle cutaway—nucleus, rough endoplasmic reticulum, Golgi apparatus, mitochondria, and cytoskeleton tracks—with animated molecular mechanisms drawn directly from experimentally determined structures in the RCSB Protein Data Bank (PDB) and validated bioscientific meshes on NIH 3D. Learners can follow a messenger RNA transcript exiting a nuclear pore, scrub through ribosomal translation frame by frame, and spin real protein-folding ribbons to see how hydrophobic cores, alpha helices, and active-site pockets emerge from an amino-acid chain.\n\nCategory #3 (Cardiovascular Heart Pump Cutaway) bridges macro-anatomy with live physiology. Static heart diagrams notoriously obscure how the four chambers wrap around one another and why right-side and left-side pressures differ dramatically. A translucent cutaway driven by a cardiac-cycle scrubber animates hemodynamics continuously through systole and diastole: tricuspid, pulmonary, mitral, and aortic valves snapping shut on cue, color-coded oxygenated and deoxygenated blood particles tracing flow paths, and the myocardium contracting in sync with the sinoatrial-to-Purkinje electrical wave and a live ECG trace.\n\nBoth modules shine when paired with floating research cards tied to OpenStax biology and physiology chapters. Clicking a mitral valve leaflet, ATP synthase rotor, or RNA polymerase clamp highlights the mesh, pauses or isolates the phase if requested, and opens the exact paragraph explaining normal mechanics alongside clinical failure modes like regurgitation, arrhythmia, or misfolded-protein aggregation.",
      "claims": [
        {
          "id": "c7",
          "text": "Curated NIH 3D and RCSB PDB repositories supply peer-verified anatomical, cellular, and macromolecular geometries ready for browser-based inspection.",
          "sources": [
            "nih-3d",
            "rcsb-pdb"
          ]
        },
        {
          "id": "c8",
          "text": "Synchronizing four-chamber cardiac hemodynamics cutaways with conduction timelines clarifies how atrial depolarization, ventricular systole, and valve closure couple in 3D space.",
          "sources": [
            "nih-3d",
            "openstax-library",
            "yammine-violato-2015"
          ]
        },
        {
          "id": "c9",
          "text": "Interactive protein-folding and DNA transcription scenes anchored to real atomic coordinates bridge textbook chemistry diagrams and molecular mechanics.",
          "sources": [
            "rcsb-pdb",
            "openstax-library"
          ]
        }
      ]
    },
    {
      "id": "engineering-physics-models",
      "heading": "4. Engineering & Physics: Jet Cutaways, RF Waves, Chemistry & Structures",
      "status": "done",
      "body": "Four engineering and physical-science sandboxes transform abstract equations into hardware you can slice apart and test. Category #4 (Jet Engine & Mechanical Cutaways) renders a high-bypass turbofan opened lengthwise so learners can inspect counter-rotating fan blades, axial compressor stages, annular combustor flames, and turbine disks mapped directly to the thermodynamic Brayton cycle. Scrubbing throttle or altitude updates live pressure-temperature bars alongside particle streamlines, clarifying why high bypass ratios dominate commercial efficiency.\n\nCategory #5 (Electronics & RF Waves) turns invisible electromagnetism into spatial geometry: animated current loops pulsing across a multi-layer PCB trace, right-hand-rule magnetic flux rings around inductors, and translucent 3D antenna radiation lobes. Adding an interactive phased array slider lets learners shift relative phase delay between dipole elements and watch main lobes steer electronically while grating lobes and nulls shift in real time—one of the hardest concepts in radio engineering to grasp from 2D polar plots alone.\n\nRounding out the lab are Category #9 (Organic Chemistry & Electron Orbitals) and Category #10 (Structural Engineering Load Paths). The chemistry module pairs VSEPR theory bond-angle geometry with volumetric s, p, d, and f orbital phase lobes so hybridization, lone-pair repulsion, and stereochemistry become intuitive to rotate. Meanwhile, the structural sandbox applies lightweight finite-element analysis (FEA) over bridge trusses, arches, and seismically base-isolated building frames, coloring members by real-time tension versus compression as learners move a rolling truck load or shake the ground plane. Anchoring each sandbox to MIT OpenCourseWare problem sets and OpenStax textbooks supplies rigorous derivations without crowding the canvas.",
      "claims": [
        {
          "id": "c10",
          "text": "Cutaway turbofan animations mapped stage-by-stage to the Brayton cycle let learners trace pressure, temperature, and velocity changes across compressor, combustor, and turbine.",
          "sources": [
            "mit-ocw",
            "phet-research"
          ]
        },
        {
          "id": "c11",
          "text": "Interactive electromagnetic scenes linking PCB current loops, magnetic flux lines, antenna radiation lobes, and phased-array interference replace abstract equations with inspectable geometry.",
          "sources": [
            "mit-ocw",
            "phet-research",
            "openstax-library"
          ]
        },
        {
          "id": "c12",
          "text": "Browser-native VSEPR molecular geometry, orbital probability surfaces, and finite-element truss load paths let learners manipulate variables and watch stress or symmetry respond immediately.",
          "sources": [
            "openstax-library",
            "mit-ocw",
            "rcsb-pdb"
          ]
        }
      ]
    },
    {
      "id": "astronomy-history-models",
      "heading": "5. Cosmos & Civilization: Orbital Mechanics & 3D Historical Timelines",
      "status": "done",
      "body": "Two macro-scale modules close the loop between space and human history. Category #7 (Solar System & Orbital Mechanics) takes proven design cues from NASA Eyes on the Solar System, demonstrating that real ephemeris-driven motion can run smoothly in a standard browser tab. Rather than showing cartoonish concentric circles, learners manipulate a genuine Keplerian orbit sandbox: dragging eccentricity, inclination, and launch windows to plot Hohmann transfer ellipses between Earth and Mars, inspecting gravitational saddle stability at the five Sun–Earth Lagrange points (where observatories like JWST station-keep), and placing the camera directly inside the Moon's umbral cone to grasp why solar eclipses occur only along narrow tilted tracks.\n\nCategory #8 (Historical 3D City & Battle Timelines) pairs spatial geography with Builder's existing Timeline matrix. Instead of spinning up a separate viewer, historical eras—multi-phase urban expansions, aqueducts, harbor trade corridors, or classic terrain-shaped engagements—mount directly onto regional digital elevation models streamed as 3D Tiles. Scrubbing the Timeline matrix toggles era bands, depth levels (turning points only versus full in-between chronology), and spatial footprint layers while keeping the camera oriented across the battlefield or skyline.\n\nTogether, orbital mechanics and 3D historical timelines teach systems thinking across scale and time. Whether tracing how a delta-v burn months earlier determines planetary arrival geometry or how a ridge line and river ford shaped a historical flank maneuver, seeing cause and consequence unfold in coordinated 3D space anchors facts into lasting chronological frameworks.",
      "claims": [
        {
          "id": "c13",
          "text": "NASA Eyes demonstrates that real ephemeris-driven Keplerian trajectories, gravity-assist arcs, Lagrange points, and eclipse shadows run smoothly as explorable web scenes.",
          "sources": [
            "nasa-eyes"
          ]
        },
        {
          "id": "c14",
          "text": "Pairing multi-era 3D urban and battlefield reconstructions with Builder's Timeline matrix lets learners scrub across depth, era bands, and turning points without leaving the viewport.",
          "sources": [
            "cesium-3d-tiles",
            "openstax-library"
          ]
        }
      ]
    },
    {
      "id": "builder-floating-research-architecture",
      "heading": "6. Builder Architecture: Unified 3D Canvas + Multi-Tab Deep-Linked Research",
      "status": "done",
      "body": "Expanding to ten learning categories must never splinter Builder into separate throwaway pages or bloated bundle weights. Every module plugs into the unified Builder sandbox using a strict three-part contract. First, heavy WebGL geometry loaders, volumetric shaders, and 3D Tiles streaming run behind lazy next/dynamic imports so users pay bandwidth and frame-time cost only for the active scene. Second, all scientific parameters, lookup tables, orbital equations, truss matrices, and pedagogy metadata live in pure, import-free TypeScript modules free of browser globals—meaning plain Node test suites can verify physical sanity, data schemas, and claim-source integrity in milliseconds.\n\nThird, every interactive highlight—whether a San Andreas locked segment, a mitral valve leaflet, a turbofan combustor ring, or a Lagrange L2 marker—wires directly into Builder's floating multi-tab research viewer through explicit deep-linking (`openFloatPaper(path, { section, term })`). Clicking a 3D part focuses its floating tab beside the viewport without resetting the camera angle, erasing user ratings, or closing parallel chat and study tabs. That preserves spatial contiguity during investigation while keeping the 3D viewport clean when the learner wants unobstructed manipulation.\n\nInside each floating tab, Research v2 structure transforms a passive article into a rigorous lab notebook. Every claim links to named authoritative sources tagged with stance badges (supports, complicates, contradicts, or neutral), exact excerpt locations, and clickable glossary definitions that cross-link related concepts. Paired with short active retrieval prompts and scaffolded exploration presets (Novice, Standard, Deep Dive), the floating tab turns raw open coursework and textbook references into a tight feedback loop—avoiding the unguided reference-wall pitfall that can overwhelm self-directed learners tackling dense university material.",
      "claims": [
        {
          "id": "c15",
          "text": "Lazy dynamic module loading paired with import-free domain data modules keeps Builder fast on initial load while guaranteeing plain-Node testability for physics and pedagogy data.",
          "sources": [
            "cesium-3d-tiles",
            "phet-research"
          ]
        },
        {
          "id": "c16",
          "text": "Deep-linking clickable 3D parts and cutaway lines straight into floating multi-tab research papers enforces spatial contiguity while preserving camera angle, ratings, and parallel study tabs.",
          "sources": [
            "mayer-handbook",
            "sweller-clt-2010",
            "openstax-library"
          ]
        },
        {
          "id": "c17",
          "text": "Verified source excerpts, explicit stance badges, and clickable glossary definitions turn open-ended 3D exploration into active retrieval rather than passive browsing.",
          "sources": [
            "mayer-handbook",
            "mit-ocw",
            "openstax-library"
          ]
        }
      ]
    }
  ],
  "sources": [
    {
      "id": "mayer-handbook",
      "title": "The Cambridge Handbook of Multimedia Learning (3rd ed.)",
      "url": "https://doi.org/10.1017/9781108894333",
      "publisher": "Cambridge University Press",
      "publisherKind": "book",
      "published": "2021-11",
      "gist": "Edited by Richard E. Mayer and Logan Fiorella, this 46-chapter reference synthesizes cognitive theory and evidence-based principles for learning from words, illustrations, animations, and interactive digital environments.",
      "forYou": "Foundation for why labels, highlights, and floating research tabs belong directly adjacent to the 3D part they explain.",
      "stance": "supports",
      "stanceOn": "p1",
      "stanceWhy": "Directly documents spatial contiguity, coherence, and multimedia principles showing coordinated visuals and concise text strengthen comprehension.",
      "reach": {
        "level": 5,
        "audiences": [
          "researchers",
          "educators",
          "designers"
        ],
        "evidence": "Standard multi-edition academic handbook cited across educational psychology and instructional design.",
        "measured": true
      },
      "excerpts": [
        {
          "id": "x1",
          "text": "Summarizes 46 peer-reviewed chapters examining how words and visual media—including animations, interactive simulations, and virtual environments—jointly shape working-memory processing and durable learning transfer.",
          "where": "Book overview & Series description (3rd ed., 2021)",
          "claims": [
            "c1",
            "c16",
            "c17"
          ]
        }
      ]
    },
    {
      "id": "phet-research",
      "title": "PhET Interactive Simulations: Research & Design Principles",
      "url": "https://phet.colorado.edu/en/research",
      "publisher": "University of Colorado Boulder",
      "publisherKind": "university",
      "published": "2025",
      "publishedGuess": true,
      "gist": "Overview of PhET's research program covering simulation design principles, think-aloud student interviews, minimal-clutter interfaces, and conceptual learning outcomes versus traditional labs.",
      "forYou": "Practical blueprint for keeping Builder controls sparse, exploratory, and grounded in how learners actually click around.",
      "stance": "supports",
      "stanceOn": "p1",
      "stanceWhy": "Demonstrates that uncluttered, exploratory interactive simulations improve conceptual understanding when shaped by iterative student testing.",
      "reach": {
        "level": 5,
        "audiences": [
          "educators",
          "students",
          "researchers"
        ],
        "evidence": "Widely deployed university simulation project grounded in ongoing empirical studies and published papers.",
        "measured": true
      },
      "excerpts": [
        {
          "id": "x1",
          "text": "PhET evaluates every simulation through 4 to 6 think-aloud student interviews and intentionally trims interface clutter and text to support intuitive, game-like conceptual exploration.",
          "where": "Research Overview — Design Principles & Student Interviews",
          "claims": [
            "c2",
            "c3",
            "c10",
            "c11",
            "c15"
          ]
        }
      ]
    },
    {
      "id": "nih-3d",
      "title": "NIH 3D: Open Bioscientific & Medical 3D Model Repository",
      "url": "https://3d.nih.gov/",
      "publisher": "National Institute of Allergy and Infectious Diseases (NIH)",
      "publisherKind": "government",
      "published": "2026",
      "publishedGuess": true,
      "gist": "Open NIH-operated platform for discovering, sharing, and creating scientifically accurate 3D models of molecules, proteins, viruses, cells, organs, and anatomical reference atlases.",
      "forYou": "Primary open pipeline for verified cardiac, cellular, and molecular meshes instead of hand-sculpting biology from guesswork.",
      "stance": "supports",
      "stanceOn": "p2",
      "stanceWhy": "Supplies free, curated, browser- and VR-ready bioscientific 3D assets backed by NIH collections such as the Human Reference Atlas.",
      "reach": {
        "level": 4,
        "audiences": [
          "researchers",
          "educators",
          "students"
        ],
        "evidence": "Federal biomedical repository maintained by NIAID supporting interactive visualization, AR/VR, and 3D printing.",
        "measured": true
      },
      "excerpts": [
        {
          "id": "x1",
          "text": "Maintained by NIAID, NIH 3D hosts curated bioscientific collections—including molecules, cells, anatomical structures, and the Human Reference Atlas—formatted for interactive 3D visualization, VR/AR, and 3D printing.",
          "where": "Platform overview & Curated Collections",
          "claims": [
            "c7",
            "c8"
          ]
        }
      ]
    },
    {
      "id": "yammine-violato-2015",
      "title": "A Meta-Analysis of the Educational Effectiveness of Three-Dimensional Visualization Technologies in Teaching Anatomy",
      "url": "https://onlinelibrary.wiley.com/doi/10.1002/ase.1510",
      "publisher": "Anatomical Sciences Education (Wiley)",
      "publisherKind": "journal",
      "published": "2015-11",
      "gist": "Peer-reviewed meta-analysis comparing 3D visualization technologies against alternative 2D and traditional anatomy teaching methods across factual, spatial, and satisfaction measures.",
      "forYou": "Gives concrete effect sizes showing why 3D shines most when spatial geometry matters.",
      "stance": "supports",
      "stanceOn": "p1",
      "stanceWhy": "Reports statistically significant positive effects across factual knowledge (d = 0.30), spatial knowledge (d = 0.50), and learner satisfaction (d = 0.28).",
      "reach": {
        "level": 4,
        "audiences": [
          "researchers",
          "educators",
          "clinicians"
        ],
        "evidence": "Landmark meta-analysis published in Anatomical Sciences Education, vol. 8, issue 6, pp. 525–538.",
        "measured": true
      },
      "excerpts": [
        {
          "id": "x1",
          "text": "Across included studies, three-dimensional visualization technologies yielded higher spatial knowledge (d = 0.50), moderately higher factual knowledge (d = 0.30), and improved learner satisfaction (d = 0.28) relative to comparator methods.",
          "where": "Results summary — Anatomical Sciences Education 8(6): 525–538",
          "claims": [
            "c1",
            "c2",
            "c8"
          ]
        }
      ]
    },
    {
      "id": "sweller-clt-2010",
      "title": "Cognitive Load Theory in Health Professional Education: Design Principles and Strategies",
      "url": "https://pubmed.ncbi.nlm.nih.gov/20078759/",
      "publisher": "Medical Education (indexed on PubMed)",
      "publisherKind": "journal",
      "published": "2010-01",
      "gist": "Classic synthesis by Jeroen van Merriënboer and John Sweller distinguishing intrinsic, extraneous, and germane cognitive load with 15 instructional design guidelines and the expertise reversal effect.",
      "forYou": "Guardrail against overloading Builder screens with too many HUD sliders, popups, or simultaneous annotations.",
      "stance": "complicates",
      "stanceOn": "p1",
      "stanceWhy": "Warns that rich interactive media can overload working memory when extraneous UI clutter or unguided complexity exceeds learner expertise.",
      "reach": {
        "level": 5,
        "audiences": [
          "researchers",
          "educators",
          "designers"
        ],
        "evidence": "Highly cited PubMed-indexed peer-reviewed article (PMID: 20078759; DOI: 10.1111/j.1365-2923.2009.03498.x).",
        "measured": true
      },
      "excerpts": [
        {
          "id": "x1",
          "text": "Details 15 design guidelines across intrinsic, extraneous, and germane load—including worked examples, eliminating split-attention layouts, simple-to-complex sequencing, and adapting scaffolds to avoid the expertise reversal effect.",
          "where": "Abstract & Design Guidelines (PMID 20078759)",
          "claims": [
            "c3",
            "c16"
          ]
        }
      ]
    },
    {
      "id": "nasa-eyes",
      "title": "NASA Eyes on the Solar System",
      "url": "https://eyes.nasa.gov/apps/solar-system/",
      "publisher": "NASA Jet Propulsion Laboratory",
      "publisherKind": "government",
      "published": "2026",
      "publishedGuess": true,
      "gist": "Real-time browser WebGL 3D visualization of planets, moons, asteroids, and active spacecraft built directly on NASA ephemeris telemetry.",
      "forYou": "Live reference proving orbital mechanics, eclipses, and transfer trajectories belong comfortably inside a web viewport.",
      "stance": "supports",
      "stanceOn": "p2",
      "stanceWhy": "Demonstrates high-precision, real-time WebGL space visualization powered by open agency ephemeris data.",
      "reach": {
        "level": 5,
        "audiences": [
          "public",
          "students",
          "educators"
        ],
        "evidence": "Flagship public interactive web platform operated by NASA JPL.",
        "measured": true
      },
      "excerpts": [
        {
          "id": "x1",
          "text": "Interactive 3D solar-system simulator allowing browser users to scrub time, track real spacecraft trajectories, and inspect planetary orbits driven by NASA mission ephemeris data.",
          "where": "Application landing & real-time telemetry view",
          "claims": [
            "c13"
          ]
        }
      ]
    },
    {
      "id": "usgs-earthquakes",
      "title": "USGS Earthquake Hazards Program",
      "url": "https://earthquake.usgs.gov/",
      "publisher": "U.S. Geological Survey",
      "publisherKind": "government",
      "published": "2026",
      "publishedGuess": true,
      "gist": "Authoritative federal portal providing real-time earthquake feeds, fault-zone maps, ShakeMaps, and seismic hazard datasets across California and worldwide.",
      "forYou": "Direct source of real fault traces and live P/S seismic event feeds for the SoCal Earthquake module.",
      "stance": "supports",
      "stanceOn": "p2",
      "stanceWhy": "Provides open, continuously updated real-world seismic and fault data suitable for accurate educational simulations.",
      "reach": {
        "level": 5,
        "audiences": [
          "public",
          "researchers",
          "engineers"
        ],
        "evidence": "Official U.S. national seismic monitoring and hazard data program.",
        "measured": true
      },
      "excerpts": [
        {
          "id": "x1",
          "text": "Delivers real-time earthquake catalogs, mapped active fault zones, historical seismicity archives, and ground-shaking intensity products covering Southern California and global plate boundaries.",
          "where": "Earthquake Hazards Program portal overview",
          "claims": [
            "c4",
            "c6"
          ]
        }
      ]
    },
    {
      "id": "rcsb-pdb",
      "title": "RCSB Protein Data Bank (PDB)",
      "url": "https://www.rcsb.org/",
      "publisher": "RCSB Protein Data Bank",
      "publisherKind": "database",
      "published": "2026",
      "publishedGuess": true,
      "gist": "Global open repository of experimentally determined 3D atomic coordinates for proteins, nucleic acids, and macromolecular assemblies.",
      "forYou": "Lets Builder render true DNA helices, hemoglobin, enzymes, and spike proteins from verified coordinates rather than cartoon approximations.",
      "stance": "supports",
      "stanceOn": "p2",
      "stanceWhy": "Supplies standardized, peer-archived 3D molecular structures openly accessible for interactive web visualization.",
      "reach": {
        "level": 5,
        "audiences": [
          "researchers",
          "students",
          "educators"
        ],
        "evidence": "Primary international structural biology archive serving global life-science research and education.",
        "measured": true
      },
      "excerpts": [
        {
          "id": "x1",
          "text": "Provides open access to 3D structural data for biological macromolecules—including proteins, DNA, and RNA complexes—enabling accurate interactive visualization of folding, binding pockets, and molecular assemblies.",
          "where": "Portal overview & 3D structural archive",
          "claims": [
            "c7",
            "c9",
            "c12"
          ]
        }
      ]
    },
    {
      "id": "cesium-3d-tiles",
      "title": "3D Tiles Open Specification (OGC Community Standard)",
      "url": "https://cesium.com/why-cesium/3d-tiles/",
      "publisher": "Cesium / Open Geospatial Consortium",
      "publisherKind": "standard",
      "published": "2019-02",
      "gist": "Open hierarchical streaming specification built on glTF for rendering massive heterogeneous 3D terrain, photogrammetry, point clouds, and building datasets across desktop and mobile browsers.",
      "forYou": "Streaming backbone that keeps SoCal faults, regional DEMs, and multi-era historical cities fast inside WebGL.",
      "stance": "neutral",
      "stanceOn": "p2",
      "stanceWhy": "Provides neutral open streaming infrastructure; it enables massive scenes smoothly but leaves educational design and data curation to the application.",
      "reach": {
        "level": 4,
        "audiences": [
          "engineers",
          "industry",
          "researchers"
        ],
        "evidence": "Formally adopted OGC Community Standard built on Khronos glTF.",
        "measured": true
      },
      "excerpts": [
        {
          "id": "x1",
          "text": "Adopted as an OGC Community Standard in 2019, 3D Tiles uses hierarchical spatial indexing and glTF payloads to stream only visible terrain, buildings, point clouds, and CAD geometry to web clients.",
          "where": "OGC Community Standard specification summary",
          "claims": [
            "c4",
            "c6",
            "c14",
            "c15"
          ]
        }
      ]
    },
    {
      "id": "noaa-ncei",
      "title": "NOAA National Centers for Environmental Information (NCEI)",
      "url": "https://www.ncei.noaa.gov/",
      "publisher": "National Oceanic and Atmospheric Administration",
      "publisherKind": "government",
      "published": "2026",
      "publishedGuess": true,
      "gist": "World's largest public archive of oceanic, atmospheric, climate, and geophysical observations supporting ocean-current, ENSO, and weather reconstructions.",
      "forYou": "Reliable public dataset source for thermohaline flow fields, El Niño anomalies, and atmospheric wave overlays.",
      "stance": "supports",
      "stanceOn": "p2",
      "stanceWhy": "Openly distributes validated long-term ocean and atmospheric records needed for accurate global climate visuals.",
      "reach": {
        "level": 5,
        "audiences": [
          "researchers",
          "public",
          "educators"
        ],
        "evidence": "Primary U.S. federal archive for environmental, oceanic, and climate monitoring data.",
        "measured": true
      },
      "excerpts": [
        {
          "id": "x1",
          "text": "Stewards global ocean, atmospheric, coastal, and paleoclimate datasets used to analyze sea-surface temperature anomalies, circulation patterns, and historical storm tracks.",
          "where": "NCEI data archive overview",
          "claims": [
            "c5"
          ]
        }
      ]
    },
    {
      "id": "openstax-library",
      "title": "OpenStax Peer-Reviewed Open Textbooks",
      "url": "https://openstax.org/subjects",
      "publisher": "Rice University / OpenStax",
      "publisherKind": "university",
      "published": "2026",
      "publishedGuess": true,
      "gist": "Openly licensed, peer-reviewed textbooks spanning biology, anatomy and physiology, chemistry, physics, astronomy, and world history.",
      "forYou": "Ideal structured prose backbone to populate deep-linked floating research tabs with clean, citation-ready explanations.",
      "stance": "supports",
      "stanceOn": "p3",
      "stanceWhy": "Supplies clear, peer-reviewed, openly licensed chapters that map cleanly onto modular 3D anatomy, chemistry, physics, and history scenes.",
      "reach": {
        "level": 5,
        "audiences": [
          "students",
          "educators",
          "public"
        ],
        "evidence": "Widely adopted open-textbook library published by Rice University.",
        "measured": true
      },
      "excerpts": [
        {
          "id": "x1",
          "text": "Publishes peer-reviewed, openly licensed textbooks across science, mathematics, humanities, and anatomy designed for modular chapter-by-chapter study and digital reuse.",
          "where": "Subjects catalog overview",
          "claims": [
            "c8",
            "c9",
            "c11",
            "c12",
            "c14",
            "c16",
            "c17"
          ]
        }
      ]
    },
    {
      "id": "mit-ocw",
      "title": "MIT OpenCourseWare",
      "url": "https://ocw.mit.edu/",
      "publisher": "Massachusetts Institute of Technology",
      "publisherKind": "university",
      "published": "2026",
      "publishedGuess": true,
      "gist": "Free publication of undergraduate and graduate MIT course syllabi, lecture notes, problem sets, and exams across aerospace, electrical, structural, and earth sciences.",
      "forYou": "Supplies engineering-grade Brayton cycle, electromagnetics, and structural analysis rigor—when paired with guided prompts.",
      "stance": "complicates",
      "stanceOn": "p3",
      "stanceWhy": "Rich primary courseware deepens mastery, yet dumping unguided university lecture PDFs into floating tabs risks overwhelming learners without scaffolded summaries and active retrieval prompts.",
      "reach": {
        "level": 5,
        "audiences": [
          "students",
          "engineers",
          "educators"
        ],
        "evidence": "Global flagship open university curriculum archive covering thousands of STEM courses.",
        "measured": true
      },
      "excerpts": [
        {
          "id": "x1",
          "text": "Offers open lecture notes, worked problem sets, and technical derivations across aerospace propulsion, electromagnetics, chemistry, and structural mechanics that require curated entry points for self-directed learners.",
          "where": "OpenCourseWare catalog overview",
          "claims": [
            "c10",
            "c11",
            "c12",
            "c17"
          ]
        }
      ]
    }
  ],
  "glossary": [
    {
      "id": "multimedia-learning",
      "term": "multimedia learning",
      "aliases": [],
      "field": "Cognitive Science",
      "def": "Learning from coordinated words and pictures—including diagrams, animations, and interactive 3D scenes—processed jointly across verbal and visual channels.",
      "see": [
        "spatial-contiguity",
        "cognitive-load"
      ],
      "sources": [
        "mayer-handbook"
      ]
    },
    {
      "id": "spatial-contiguity",
      "term": "spatial contiguity",
      "aliases": [],
      "field": "Instructional Design",
      "def": "Mayer's principle that corresponding text and visuals should appear close together on screen so learners avoid wasting working memory scanning between separated panels.",
      "see": [
        "multimedia-learning",
        "deep-linking"
      ],
      "sources": [
        "mayer-handbook",
        "sweller-clt-2010"
      ]
    },
    {
      "id": "cognitive-load",
      "term": "cognitive load",
      "aliases": [
        "extraneous load",
        "intrinsic load"
      ],
      "field": "Cognitive Science",
      "def": "The mental effort used in limited working memory during a learning task, split between inherent topic complexity (intrinsic), avoidable UI friction (extraneous), and schema-building effort (germane).",
      "see": [
        "scaffolded-exploration",
        "multimedia-learning"
      ],
      "sources": [
        "sweller-clt-2010",
        "phet-research"
      ]
    },
    {
      "id": "active-retrieval",
      "term": "active retrieval",
      "aliases": [],
      "field": "Learning Science",
      "def": "Strengthening memory and understanding by recalling, predicting, or manipulating concepts directly rather than passively rereading or watching video.",
      "see": [
        "scaffolded-exploration",
        "deep-linking"
      ],
      "sources": [
        "phet-research",
        "mayer-handbook"
      ]
    },
    {
      "id": "3d-tiles",
      "term": "3D Tiles",
      "aliases": [],
      "field": "Geospatial Engineering",
      "def": "An OGC Community Standard built on glTF that uses spatial hierarchies to stream massive heterogeneous 3D terrain, point clouds, and city models smoothly in WebGL.",
      "see": [
        "digital-elevation-model"
      ],
      "sources": [
        "cesium-3d-tiles"
      ]
    },
    {
      "id": "digital-elevation-model",
      "term": "digital elevation model",
      "aliases": [
        "DEM"
      ],
      "field": "Geospatial Science",
      "def": "A 3D gridded representation of bare-earth terrain height used to drape faults, basins, watersheds, and historical reconstructions accurately.",
      "see": [
        "3d-tiles",
        "seismic-tomography"
      ],
      "sources": [
        "usgs-earthquakes",
        "cesium-3d-tiles"
      ]
    },
    {
      "id": "hemodynamics",
      "term": "hemodynamics",
      "aliases": [
        "cardiac hemodynamics"
      ],
      "field": "Physiology",
      "def": "The physics of blood flow, chamber pressures, and valve timing driving circulation through the heart and vascular tree during systole and diastole.",
      "see": [
        "multimedia-learning"
      ],
      "sources": [
        "nih-3d",
        "openstax-library"
      ]
    },
    {
      "id": "seismic-tomography",
      "term": "seismic tomography",
      "aliases": [],
      "field": "Geophysics",
      "def": "A technique using earthquake P-wave and S-wave travel times recorded across sensor networks to reconstruct 3D slices of subsurface rock velocity and basin structure.",
      "see": [
        "digital-elevation-model",
        "3d-tiles"
      ],
      "sources": [
        "usgs-earthquakes"
      ]
    },
    {
      "id": "vsepr-theory",
      "term": "VSEPR theory",
      "aliases": [
        "VSEPR"
      ],
      "field": "Chemistry",
      "def": "Valence Shell Electron Pair Repulsion theory, which predicts 3D molecular bond geometry from the electrostatic repulsion between bonding and lone electron pairs.",
      "see": [
        "active-retrieval"
      ],
      "sources": [
        "openstax-library",
        "rcsb-pdb"
      ]
    },
    {
      "id": "thermohaline-circulation",
      "term": "thermohaline circulation",
      "aliases": [],
      "field": "Oceanography",
      "def": "Global deep-ocean conveyor flow driven by temperature and salinity density gradients that redistributes heat across ocean basins over centuries.",
      "see": [
        "digital-elevation-model"
      ],
      "sources": [
        "noaa-ncei"
      ]
    },
    {
      "id": "keplerian-orbit",
      "term": "Keplerian orbit",
      "aliases": [
        "Keplerian orbits",
        "Keplerian trajectories"
      ],
      "field": "Astrodynamics",
      "def": "Two-body orbital path—ellipse, parabola, or hyperbola—defined by six classical elements such as eccentricity, semi-major axis, and inclination.",
      "see": [
        "finite-element-analysis"
      ],
      "sources": [
        "nasa-eyes"
      ]
    },
    {
      "id": "finite-element-analysis",
      "term": "finite-element analysis",
      "aliases": [
        "FEA",
        "finite-element"
      ],
      "field": "Structural Engineering",
      "def": "A numerical method that splits a structure into connected meshes or truss elements to calculate tension, compression, deflection, and stress paths under load.",
      "see": [
        "brayton-cycle"
      ],
      "sources": [
        "mit-ocw"
      ]
    },
    {
      "id": "brayton-cycle",
      "term": "Brayton cycle",
      "aliases": [],
      "field": "Thermodynamics",
      "def": "The continuous thermodynamic cycle governing jet engines and gas turbines: adiabatic compression, constant-pressure combustion, expansion through a turbine, and exhaust.",
      "see": [
        "finite-element-analysis"
      ],
      "sources": [
        "mit-ocw"
      ]
    },
    {
      "id": "phased-array",
      "term": "phased array",
      "aliases": [
        "phased arrays"
      ],
      "field": "Electromagnetics",
      "def": "A group of antennas fed with controlled relative phase shifts so constructive and destructive interference steers the radio beam electronically without rotating hardware.",
      "see": [
        "vsepr-theory"
      ],
      "sources": [
        "mit-ocw",
        "phet-research"
      ]
    },
    {
      "id": "deep-linking",
      "term": "deep-linking",
      "aliases": [
        "deep-linked"
      ],
      "field": "UI Architecture",
      "def": "Routing a click on a specific 3D mesh, line, or cutaway directly to the matching section and glossary term inside a floating research tab without disturbing the active scene.",
      "see": [
        "spatial-contiguity",
        "scaffolded-exploration"
      ],
      "sources": [
        "mayer-handbook",
        "sweller-clt-2010"
      ]
    },
    {
      "id": "scaffolded-exploration",
      "term": "scaffolded exploration",
      "aliases": [],
      "field": "Instructional Design",
      "def": "Presenting progressive presets and targeted cues that let novices build intuition safely while letting advanced learners uncover full controls and primary derivations on demand.",
      "see": [
        "cognitive-load",
        "active-retrieval"
      ],
      "sources": [
        "sweller-clt-2010",
        "phet-research"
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
      "text": "Ship the SoCal Faults & Earthquake Wave Lab (#1) first using our existing terrain map pipeline plus USGS live/archive feeds and a P/S wave cutaway shader.",
      "action": "build-earthquake-lab"
    },
    {
      "text": "Add a Cardiovascular Heart Pump Cutaway (#3) paired with synchronized systole/diastole valves, particle blood flow, and a live ECG conduction scrubber sourced from NIH 3D meshes.",
      "action": "build-cardiac-cutaway"
    },
    {
      "text": "Standardize the `openFloatPaper(path, { section, term })` deep-link contract across every 3D learning scene so clicking any highlighted part opens its exact source-backed floating tab without resetting camera or ratings.",
      "action": "wire-deep-linked-tabs"
    },
    {
      "text": "Enforce lazy `next/dynamic` scene loading and pure Node-testable domain modules (physics tables, orbital elements, FEA solvers, glossary checks) for all ten future categories.",
      "action": "scaffold-learning-plugin-api"
    },
    {
      "text": "Attach Novice / Standard / Deep Dive scaffold presets and one active-retrieval prompt card to every module so novices avoid extraneous cognitive load while power learners reach MIT OCW depth.",
      "action": "add-scaffold-presets"
    }
  ],
  "next": [
    {
      "question": "Which USGS Southern California fault geometry formats (GeoJSON, Shapefile, CFM 3D surfaces) convert most cleanly into lightweight glTF/3D Tiles layers under 4 MB per region?",
      "why": "Determines exact data preprocessing pipeline before building the SoCal Earthquake Wave Lab."
    },
    {
      "question": "How many interactive sliders or overlays can appear simultaneously in a Builder learning tab before novice comprehension drops under cognitive load testing?",
      "why": "Sets a hard measurable HUD budget informed by PhET think-aloud protocols and van Merriënboer & Sweller."
    },
    {
      "question": "Which RCSB PDB and NIH 3D assets already carry clean per-organ or per-chain mesh labels suitable for automatic deep-linking to OpenStax paragraphs?",
      "why": "Cuts manual authoring time for the Cell/DNA and Cardiac Hemodynamics modules."
    },
    {
      "question": "Can Builder's existing Timeline matrix host 3D historical city reconstructions smoothly using keyframed visibility masks without duplicating the terrain mesh per era?",
      "why": "Validates Category #8 memory and frame-rate headroom on integrated laptops."
    }
  ],
  "closing": {
    "summary": "Beyond human anatomy and regional terrain, ten high-leverage 3D categories naturally extend Builder: SoCal faults and earthquakes, cell/DNA molecular biology, cardiac hemodynamics, turbofan jet cutaways, electronics and RF phased arrays, global ocean-atmosphere climate currents, Keplerian orbital mechanics, 3D historical timelines synced to Builder's matrix, VSEPR chemistry orbitals, and finite-element structural load paths. All ten can run on verified open datasets from USGS, NOAA, NASA, NIH 3D, RCSB PDB, and OGC 3D Tiles inside lazy-loaded WebGL modules.",
    "consensus": "Educational research converges on a clear pairing rule: interactive 3D produces its strongest gains in spatial understanding when controls stay uncluttered, labels obey spatial contiguity, and learners engage in active retrieval—whereas raw unguided complexity or dumped lecture walls overwhelm novice working memory.",
    "thesis": "What turns Builder from a 3D model gallery into a serious study lab is not flashier shaders alone—it is deep-linking every clickable cutaway, wave front, and structural member straight into multi-tab floating Research v2 papers backed by real sources, honest stances, and clickable glossary definitions."
  }
};
