// Pure data & brief-formatting catalog for the Builder Learning Studio.
// Zero React, DOM, window, document, or canvas globals so Node tests can import directly.

export type LearningDomain =
  | "Biology & Medicine"
  | "Earth & Space"
  | "Engineering & Physics"
  | "History & Civic Systems";

export type ConceptComplexity = "Ready Next" | "Medium Sprint" | "Flagship";

export interface DataSourceRef {
  name: string;
  agency: string;
  url: string;
  what: string;
}

export interface LiveLearningModule {
  id: string;
  title: string;
  subtitle: string;
  route: string;
  reportId: string;
  domain: LearningDomain | "Research & Knowledge";
  status: "LIVE 3D" | "LIVE RESEARCH";
  accent: string;
  accentSecondary: string;
  highlights: string[];
  glbPath?: string;
  badge: string;
  description: string;
}

export interface PreviewTheme {
  primary: string;
  secondary: string;
  bgFrom: string;
  bgTo: string;
  glyph:
    | "faults"
    | "heart"
    | "cell"
    | "jet"
    | "circuit"
    | "ocean"
    | "orbit"
    | "silicon"
    | "molecule"
    | "bridge"
    | "city"
    | "brain";
  metrics: { label: string; value: string }[];
}

export interface FutureLearningConcept {
  id: string;
  /** Set once this blueprint is built: the LIVE_LEARNING_MODULES entry it became. */
  liveModuleId?: string;
  title: string;
  domain: LearningDomain;
  tagline: string;
  summary: string;
  interactiveLines: string[];
  dataSources: DataSourceRef[];
  researchReportPlan: string;
  builderReuse: string;
  complexity: ConceptComplexity;
  estimatedSystems: string[];
  previewTheme: PreviewTheme;
}

export const LEARNING_DOMAINS: readonly LearningDomain[] = [
  "Biology & Medicine",
  "Earth & Space",
  "Engineering & Physics",
  "History & Civic Systems",
];

export const LIVE_LEARNING_MODULES: readonly LiveLearningModule[] = [
  {
    id: "anatomy-3d",
    title: "Human Body 3D Anatomy",
    subtitle: "837-Structure 11-System Atlas with Solo System Mode & Biology Profiles",
    route: "/anatomy",
    reportId: "anatomy-vascular-nervous",
    domain: "Biology & Medicine",
    status: "LIVE 3D",
    accent: "#f43f5e",
    accentSecondary: "#38bdf8",
    highlights: [
      "837 adult human structures across all 11 systems (Skin 38, Muscles 138, Skeleton 169, Arteries 75, Veins 66, Pulmonary 55, CNS 62, PNS 60 incl. CN I–XII + Ear, Autonomic 41, Organs/Endocrine/GI/Urinary 93, Lymphatic 40)",
      "One-click Solo System Atlas bar with subsystem pills plus 12 sculpted 3D organ, vertebra, hand/foot, thyroid, adrenal & deep-brain shapes",
      "Research-Tab-Ready biology profiles (researchKey, histology, biologyTopics, bloodSupply, innervation, origin/insertion, articulations) on every piece",
    ],
    glbPath:
      "C:/Users/Josh/Documents/LanternLive/learning-models/anatomy/adult_body_vascular_nervous_v1.glb",
    badge: "837 Structures · All 11 Systems",
    description:
      "Interactive adult human body atlas built so every single system can be studied solo in depth or layered together in Fresnel X-Ray, 3-axis CT slice, and 0–5 peel modes. Every structure carries structured histology and biology-topic metadata ready to link directly into dedicated research tabs.",
  },
  {
    id: "heart-hemodynamics-3d",
    title: "Human Heart & Valve Hemodynamics Cutaway",
    subtitle: "4 Animated Valves, Conduction Wave, 6 Clinical Presets & Live Wiggers/ECG",
    route: "/heart",
    reportId: "human-heart-hemodynamics",
    domain: "Biology & Medicine",
    status: "LIVE 3D",
    accent: "#ef4444",
    accentSecondary: "#60a5fa",
    highlights: [
      "7-phase cardiac cycle synced across 4 animated hinged valves, LV volume contraction, and crimson/cobalt blood-flow particles",
      "SA → AV → His → Purkinje electrical conduction wave synced to a live interactive P-QRS-T ECG & Wiggers pressure chart",
      "6 clinical presets (Normal Sinus, Athletic, Exercise, Aortic Stenosis, Mitral Regurgitation, AFib) with S1/S2 markers",
    ],
    badge: "4 Valves · Wiggers + ECG",
    description:
      "Interactive 4-chamber cutaway heart paired with synchronized pressure, volume, and ECG physiology. Scrub through systole and diastole, inspect valvular pathology effects in slow motion, and open the linked Research v2 cardiac-cycle paper beside the scene.",
  },
  {
    id: "socal-faults-3d",
    title: "SoCal Earthquake Faults & Plate Tectonics 3D",
    subtitle: "7 Active Faults, 5 Rupture Scenarios, P/S Seismic Waves & 0–20 km Depth Slice",
    route: "/faults",
    reportId: "socal-earthquake-faults",
    domain: "Earth & Space",
    status: "LIVE 3D",
    accent: "#f97316",
    accentSecondary: "#22d3ee",
    highlights: [
      "Translucent OC/LA surface relief revealing 7 dipping fault ribbons (San Andreas, Newport–Inglewood, Elsinore, Whittier, San Jacinto, Palos Verdes, Puente Hills)",
      "5 historic & scenario ruptures with animated P-wave (6.0 km/s) and S-wave (3.5 km/s) wavefronts plus S–P early-warning lag telemetry",
      "Interactive 0–20 km brittle/ductile depth slice with basin amplification and live city Modified Mercalli Intensity (MMI) shaking table",
    ],
    badge: "7 Faults · P/S Waves",
    description:
      "Subsurface Southern California tectonic cutaway mounted beneath the Orange County elevation model. Launch historic or scenario ruptures, watch P- and S-waves race across bedrock vs. alluvial basins, and cross-reference USGS/SCEC data inside the floating Research v2 paper.",
  },
  {
    id: "circuits-rf-3d",
    title: "Circuits & Radio Waves 3D",
    subtitle: "Live Circuit Solver, 4 Experiments & a Half-Wave Antenna Field",
    route: "/circuits",
    reportId: "electronic-circuits-rf",
    domain: "Engineering & Physics",
    status: "LIVE 3D",
    accent: "#0ea5e9",
    accentSecondary: "#a3e635",
    highlights: [
      "Voltage divider, RC charge and discharge, LC radio tuning circuit and half-wave antenna, each with live sliders",
      "Wires coloured by voltage, with beads that follow the solved current and flip between current and electrons",
      "Live node voltages, branch currents, stored energy and Kirchhoff checks beside a scope trace",
    ],
    badge: "4 Experiments · Live Solver",
    description:
      "A 3D circuit bench where every colour, bead and energy bar comes from a real circuit solver. Charge a capacitor, tune a coil and capacitor to a radio frequency, then see the electric and magnetic waves that leave an antenna half a wavelength long.",
  },
  {
    id: "us-vehicles-3d",
    title: "US Vehicle Engineering 3D",
    subtitle: "Six Common Cars, Six Ways to Build One",
    route: "/vehicles",
    reportId: "us-vehicle-engineering",
    domain: "Engineering & Physics",
    status: "LIVE 3D",
    accent: "#60a5fa",
    accentSecondary: "#fb923c",
    highlights: [
      "Cutaways of the F-150, Wrangler Rubicon, Civic, Camry Hybrid, Model Y and Mustang GT, with six layers to switch on and off",
      "Live gearing, tyre grip, weight shift, hybrid power split, energy recovery and towing sums",
      "Any two cars side by side, with the differences marked and why each one matters",
    ],
    badge: "6 Cars · Live Numbers",
    description:
      "See how six cars that are everywhere on US roads are built in six different ways. Drive each one with sliders, watch the power reach its wheels, and compare any two. Every number has a source or is marked as an estimate.",
  },
  {
    id: "oc-map-3d",
    title: "Orange County 3D Terrain, Weather & Population",
    subtitle: "Elevation Relief, Rainfall Cells & 34-City Towers",
    route: "/oc-map",
    reportId: "oc-terrain-weather-population",
    domain: "Earth & Space",
    status: "LIVE 3D",
    accent: "#10b981",
    accentSecondary: "#f59e0b",
    highlights: [
      "Sculpted Santa Ana Mountains relief rising to Santiago Peak (5,689 ft) with coastal bluff and basin contours",
      "Orographic high-elevation rainfall cells and microclimate banding mapped directly over terrain ridges",
      "Proportional city and ZIP-code population density towers covering all 34 Orange County cities",
    ],
    glbPath:
      "C:/Users/Josh/Documents/LanternLive/learning-models/ocmap/orange_county_terrain_v1.glb",
    badge: "34 Cities · 5,689 ft Peak",
    description:
      "Regional geospatial sandbox uniting elevation, hydrology, and demographics on a single blocky terrain mesh. Inspect how moist marine air lifts over the Santa Ana Mountains toward Santiago Peak, compare coastal vs. inland precipitation patterns, and toggle population towers to see how geography shapes settlement across Orange County.",
  },
  {
    id: "research-helix",
    title: "Research Sources 3D Helix",
    subtitle: "Rotating Knowledge Spine Linked to Live Builder Reports",
    route: "/helix",
    reportId: "learning-models-roadmap",
    domain: "Research & Knowledge",
    status: "LIVE 3D",
    accent: "#818cf8",
    accentSecondary: "#22d3ee",
    highlights: [
      "Continuously rotating 3D double-helix mapping primary agencies, papers, and technical references",
      "Cross-linked topic nodes connecting source authority directly to Builder research report sections",
      "Fast camera focus controls for inspecting citations without breaking workspace context",
    ],
    badge: "Live Source Spine",
    description:
      "Spatial index for verifying where every Builder learning model pulls its numbers and diagrams. Orbit the turning 3D source helix, click strands to preview linked references, and jump straight into the corresponding Research v2 roadmap report.",
  },
  {
    id: "research-library",
    title: "Research Library & Floating Papers",
    subtitle: "Structured Reports, Timelines & Dockable Reading Panels",
    route: "/research",
    reportId: "learning-models-roadmap",
    domain: "Research & Knowledge",
    status: "LIVE RESEARCH",
    accent: "#fbbf24",
    accentSecondary: "#a78bfa",
    highlights: [
      "Live Research v2 report catalog with structured sections, citations, and milestone timelines",
      "Draggable floating paper drawers that dock cleanly beside any active 3D learning view",
      "Persistent reading state so switching scenes or tabs keeps your place and notes intact",
    ],
    badge: "Floating Papers",
    description:
      "The unified knowledge hub powering every 3D study scene. Browse full Research v2 dossiers, scan chronological timelines, and pop any report into a floating paper panel beside the Anatomy, OC Map, or future studio views.",
  },
];

export const FUTURE_LEARNING_CONCEPTS: readonly FutureLearningConcept[] = [
  {
    id: "socal-earthquake-faults",
    liveModuleId: "socal-faults-3d",
    title: "SoCal Earthquake Faults & Plate Tectonics 3D",
    domain: "Earth & Space",
    tagline:
      "Slice beneath Orange County and LA to watch active fault planes rupture and seismic waves race outward.",
    summary:
      "An underground tectonic extension of the existing Orange County terrain model revealing the Pacific–North American plate boundary system. Toggle surface relief translucent to inspect dipping fault ribbons along the San Andreas, Newport–Inglewood, Elsinore, Whittier, and San Jacinto faults, scrub historic rupture hypocenters, and compare fast compressional P-waves against slower, damaging shear S-waves.",
    interactiveLines: [
      "3D fault trace ribbons (San Andreas, Newport–Inglewood, Elsinore, Whittier, San Jacinto) with strike-slip and thrust vector arrows",
      "Animated P-wave (fast radial) and S-wave (slower transverse) seismic wavefront rings expanding from selectable hypocenter depths",
      "Vertical cross-section depth-slice lines marking brittle seismogenic crust (0–18 km) vs. ductile lower crust",
      "Peak ground acceleration and Modified Mercalli shaking intensity contour bands draped onto basin sediments vs. bedrock",
    ],
    dataSources: [
      {
        name: "USGS Earthquake Hazards Program",
        agency: "U.S. Geological Survey",
        url: "https://earthquake.usgs.gov/",
        what: "Real-time and historical Southern California seismicity catalogs, hypocenter depths, focal mechanisms, and ShakeMap intensity grids.",
      },
      {
        name: "USGS Quaternary Fault and Fold Database",
        agency: "U.S. Geological Survey",
        url: "https://www.usgs.gov/programs/earthquake-hazards/faults",
        what: "Mapped surface traces, slip-rate classes, fault geometry, and paleoseismic rupture intervals across California.",
      },
      {
        name: "Southern California Earthquake Center (SCEC)",
        agency: "SCEC / USC",
        url: "https://www.scec.org/",
        what: "Community Fault Model 3D surfaces and regional basin velocity structures for realistic wave amplification.",
      },
    ],
    researchReportPlan:
      "Publish a fault-by-fault dossier comparing slip rates (mm/yr), recurrence intervals, maximum plausible magnitudes, basin amplification in the LA/OC alluvial plain, and plain-English preparedness takeaways linked to clickable rupture scenarios.",
    builderReuse:
      "Mounts directly underneath the existing orange_county_terrain_v1.glb surface mesh using the shared camera presets, layer opacity slider, and docked floating paper component from /oc-map.",
    complexity: "Ready Next",
    estimatedSystems: [
      "Subsurface fault ribbon mesh & dip-angle generator",
      "Dual P-wave / S-wave propagation timer & shader rings",
      "Hypocenter depth slice plane & ShakeMap contour overlay",
      "Floating rupture dossier synced to selected fault ID",
    ],
    previewTheme: {
      primary: "#f97316",
      secondary: "#fbbf24",
      bgFrom: "#1f120b",
      bgTo: "#3a1d10",
      glyph: "faults",
      metrics: [
        { label: "Major Faults", value: "5 Active" },
        { label: "Depth Slice", value: "0–20 km" },
        { label: "Wave Speeds", value: "P 6 / S 3.5" },
      ],
    },
  },
  {
    id: "human-heart-hemodynamics",
    liveModuleId: "heart-hemodynamics-3d",
    title: "Human Heart & Valve Hemodynamics Cutaway",
    domain: "Biology & Medicine",
    tagline:
      "Four-chamber animated cutaway uniting blood-flow valves, ECG electrical timing, and Wiggers pressure loops.",
    summary:
      "A high-focus hero zoom-in attached to the vascular core of the live anatomy model. Watch the right and left atria and ventricles contract in physiological sequence as the tricuspid, pulmonary, mitral, and aortic valves snap open and closed, synchronized to the traveling ECG electrical impulse and real-time chamber pressure/volume curves.",
    interactiveLines: [
      "Color-coded arterial (oxygen-rich) and venous (oxygen-poor) streamline ribbons pulsing through all four chambers and great vessels",
      "Electrical conduction pathway glowing from SA node → internodal tracts → AV node → Bundle of His → Purkinje fibers",
      "Valve leaflet hinge lines and shear-arrow markers distinguishing normal laminar flow from regurgitant backflow modes",
      "Live Wiggers diagram cursor lines linking atrial, ventricular, and aortic pressure curves directly to the P-QRS-T ECG wave",
    ],
    dataSources: [
      {
        name: "NHLBI: How the Heart Works",
        agency: "NIH National Heart, Lung, and Blood Institute",
        url: "https://www.nhlbi.nih.gov/health/heart/how-the-heart-works",
        what: "Clinical overview of cardiac chambers, valves, blood flow direction, and the electrical conduction system.",
      },
      {
        name: "StatPearls: Physiology, Cardiac Cycle",
        agency: "NCBI / National Library of Medicine",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK459327/",
        what: "Peer-reviewed phase breakdown of systole, diastole, valve closure sounds (S1/S2), and Wiggers pressure relationships.",
      },
      {
        name: "OpenStax Anatomy & Physiology 2e — Heart",
        agency: "Rice University / OpenStax",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/19-1-heart-anatomy",
        what: "Structured anatomical naming, coronary circulation references, and open educational diagrams.",
      },
    ],
    researchReportPlan:
      "Author a cardiac-cycle floating paper breaking down the 7 mechanical phases, heart sounds (lub-dub), coronary artery perfusion timing during diastole, and how common valve stenosis or arrhythmia alters the ECG waveform.",
    builderReuse:
      "Extends /anatomy with a dedicated hero cutaway mode, reusing the existing arterial/venous palette tokens, GLB animation clip controller, and synced Research v2 floating drawer.",
    complexity: "Ready Next",
    estimatedSystems: [
      "4-chamber cutaway GLB with animated valve clips",
      "SA-to-Purkinje electrical impulse glow sequencer",
      "Interactive BPM scrubber & slow-motion cardiac cycle loop",
      "Synced Wiggers pressure & P-QRS-T ECG floating chart",
    ],
    previewTheme: {
      primary: "#f43f5e",
      secondary: "#fda4af",
      bgFrom: "#230a12",
      bgTo: "#401220",
      glyph: "heart",
      metrics: [
        { label: "Valves", value: "4 Animated" },
        { label: "ECG Trace", value: "P-QRS-T" },
        { label: "Resting HR", value: "60–100 BPM" },
      ],
    },
  },
  {
    id: "eukaryotic-cell-dna",
    title: "Eukaryotic Cell & DNA Transcription Explorer",
    domain: "Biology & Medicine",
    tagline:
      "Dive inside a cutaway cell to trace genetic instructions from DNA double helix to folded protein.",
    summary:
      "A layered microscopic sandbox showing how organelles coordinate like a miniature city. Orbit the nuclear envelope, step into mitochondrial cristae generating ATP gradients, and trigger a live transcription-to-translation chain where RNA polymerase reads DNA into mRNA and carries it through a nuclear pore to rough ER ribosomes building polypeptide chains.",
    interactiveLines: [
      "DNA unwinding fork → RNA polymerase II transcription track → glowing mRNA export ribbon passing through nuclear pores",
      "Rough ER → COPII transport vesicle → Golgi cis/trans stack → secretory vesicle trafficking arrows",
      "Mitochondrial proton-gradient circulation arrows feeding ATP synthase rotary markers across inner cristae",
      "Ribosome codon-to-tRNA reading indicator displaying live amino acid sequence assembly along the growing polypeptide line",
    ],
    dataSources: [
      {
        name: "NHGRI Talking Glossary of Genomic Terms",
        agency: "NIH National Human Genome Research Institute",
        url: "https://www.genome.gov/genetics-glossary",
        what: "Authoritative definitions for transcription, translation, RNA polymerase, ribosomes, and eukaryotic organelles.",
      },
      {
        name: "NCBI Molecular Biology of the Cell",
        agency: "National Library of Medicine",
        url: "https://www.ncbi.nlm.nih.gov/books/NBK21054/",
        what: "Reference architecture for vesicular trafficking, nuclear transport, mitochondria bioenergetics, and gene expression.",
      },
      {
        name: "OpenStax Biology 2e — Eukaryotic Cells",
        agency: "Rice University / OpenStax",
        url: "https://openstax.org/books/biology-2e/pages/4-3-eukaryotic-cells",
        what: "Clear structural comparisons of animal cell organelles and baseline textbook measurements.",
      },
    ],
    researchReportPlan:
      "Build a two-part floating paper pairing an organelle directory (scale in micrometers, core job, key failure modes) with a step-by-step Central Dogma walkthrough illustrating transcription, RNA splicing, and translation.",
    builderReuse:
      "Reuses the cutaway shell transparency controls from /anatomy and the double-helix visual grammar from /helix to keep molecular navigation instantly familiar.",
    complexity: "Medium Sprint",
    estimatedSystems: [
      "Cutaway eukaryotic cell & organelle isolation GLB",
      "Step-by-step DNA → mRNA → ribosome pathway animation",
      "Scale bar readout (nm to µm) synced to camera zoom",
      "Interactive codon decoder strip inside floating panel",
    ],
    previewTheme: {
      primary: "#2dd4bf",
      secondary: "#a78bfa",
      bgFrom: "#071e20",
      bgTo: "#132136",
      glyph: "cell",
      metrics: [
        { label: "Diameter", value: "10–30 µm" },
        { label: "Pipeline", value: "DNA → Protein" },
        { label: "Organelles", value: "12+ Tagged" },
      ],
    },
  },
  {
    id: "turbofan-jet-engine",
    title: "Turbofan Jet Engine & Thermodynamic Cutaway",
    domain: "Engineering & Physics",
    tagline:
      "Inspect a high-bypass airliner engine while live airflow, pressure, and Brayton cycle lines respond to throttle.",
    summary:
      "A mechanical cross-section of a modern twin-spool high-bypass turbofan showing how roughly 80% of thrust comes from cool bypass air accelerated by the massive front fan while the hot core drives multi-stage axial compressors, an annular combustor, and high/low-pressure turbines. Drag the throttle slider to see RPM, compression ratio, turbine inlet temperature, and exhaust velocity shift together.",
    interactiveLines: [
      "Dual bypass vs. core mass-flow streamlines colored continuously from cool intake blue through compressed cyan to combustor orange-white",
      "Concentric twin-spool shaft torque lines linking HP turbine to HP compressor and LP turbine to the front bypass fan",
      "Station-by-station axial pressure/temperature gradient markers (Stations 1–8) mapped directly onto a live Brayton T–s cycle curve",
      "Thrust vector force-balance arrows showing fan bypass thrust vs. core nozzle jet thrust across idle, climb, and cruise throttle",
    ],
    dataSources: [
      {
        name: "NASA Glenn Beginner's Guide to Propulsion",
        agency: "NASA Glenn Research Center",
        url: "https://www.grc.nasa.gov/www/k-12/airplane/bgp.html",
        what: "Fundamental equations for turbofan thrust, bypass ratio, Brayton cycle stations, and axial compressor/turbine stages.",
      },
      {
        name: "MIT OCW: Thermodynamics & Propulsion",
        agency: "Massachusetts Institute of Technology",
        url: "https://ocw.mit.edu/courses/16-01-unified-engineering-i-ii-iii-iv-fall-2005-spring-2006/",
        what: "University lecture material on gas-turbine cycle efficiency, pressure ratios, and nozzle expansion physics.",
      },
    ],
    researchReportPlan:
      "Deliver a station-by-station propulsion paper explaining why high bypass ratios drastically cut fuel burn, why single-crystal turbine blades require film cooling above melting point, and how the ideal vs. real Brayton cycle shapes design trade-offs.",
    builderReuse:
      "Uses the Builder part-isolation and clipping-plane viewer pattern, adding a lightweight pure-TS Brayton station solver decoupled from rendering so Node tests verify thrust and efficiency trends.",
    complexity: "Medium Sprint",
    estimatedSystems: [
      "Half-cutaway twin-spool turbofan GLB with spin clips",
      "Bypass vs. core thermal streamline particle ribbons",
      "Pure-TS Brayton cycle station calculator (Stations 1–8)",
      "Throttle slider tied to RPM, temp readout & thrust bars",
    ],
    previewTheme: {
      primary: "#38bdf8",
      secondary: "#fb923c",
      bgFrom: "#0b1626",
      bgTo: "#2c1610",
      glyph: "jet",
      metrics: [
        { label: "Bypass Ratio", value: "9:1 – 12:1" },
        { label: "Core Temp", value: "~1,700 °C" },
        { label: "Cycle", value: "Brayton T–s" },
      ],
    },
  },
  {
    id: "electronic-circuit-rf",
    liveModuleId: "circuits-rf-3d",
    title: "Electronic Circuit & Radio-Wave Field Visualizer",
    domain: "Engineering & Physics",
    tagline:
      "See voltage drop, electron drift, LC resonance, and 3D dipole radio waves spring off a live circuit bench.",
    summary:
      "An interactive 3D electronics breadboard paired with a transparent dipole antenna mast. Switch between DC resistor-divider networks, RC charging curves, and AC resonant LC tanks to watch conventional current vs. electron flow markers move, nodes glow by voltage potential, and orthogonal electric (E) and magnetic (B) waves radiate into space.",
    interactiveLines: [
      "Toggleable electron drift vs. conventional current flow beads along copper traces scaled proportionally to branch amperage",
      "Node-by-node voltage heatmap ribbons verifying Ohm's law (V = I·R) and Kirchhoff's voltage/current loop sums live",
      "LC tank energy exchange lines pulsing between magnetic inductor flux loops and electric capacitor plate field bars",
      "3D orthogonal E-field (vertical) and B-field (horizontal) sinusoidal wave vectors propagating outward from a half-wave dipole antenna",
    ],
    dataSources: [
      {
        name: "NIST Fundamental Physical Constants",
        agency: "National Institute of Standards and Technology",
        url: "https://physics.nist.gov/cuu/Constants/",
        what: "Standard constants for speed of light, vacuum permittivity/permeability, elementary charge, and impedance of free space.",
      },
      {
        name: "MIT OCW: Circuits and Electronics (6.002)",
        agency: "Massachusetts Institute of Technology",
        url: "https://ocw.mit.edu/courses/6-002-circuits-and-electronics-spring-2007/",
        what: "Canonical derivation of Kirchhoff's laws, nodal analysis, RC/RLC transients, and sinusoidal steady-state resonance.",
      },
      {
        name: "OpenStax University Physics Vol. 2 — EM Waves",
        agency: "Rice University / OpenStax",
        url: "https://openstax.org/books/university-physics-volume-2/pages/16-3-plane-electromagnetic-waves",
        what: "Rigorous yet accessible breakdown of orthogonal E/B fields, Poynting energy flux, and dipole radiation patterns.",
      },
    ],
    researchReportPlan:
      "Provide a compact lab manual floating paper covering Ohm's/Kirchhoff's intuition, why LC resonance selects radio channels, and how antenna length matches half-wavelength across Wi-Fi, FM, and AM bands.",
    builderReuse:
      "Built on clean procedural box-and-ribbon geometry in the existing Builder 3D canvas with a pure-TS nodal circuit solver that runs identically in headless Node verification tests.",
    complexity: "Ready Next",
    estimatedSystems: [
      "Pure-TS DC/RC/LC nodal circuit & resonance solver",
      "Trace current-bead & node voltage glow visualizer",
      "3D E-field / B-field dipole radiation wave generator",
      "Preset lab selector (Divider, RC, LC Tank, Dipole)",
    ],
    previewTheme: {
      primary: "#0ea5e9",
      secondary: "#a3e635",
      bgFrom: "#061922",
      bgTo: "#102418",
      glyph: "circuit",
      metrics: [
        { label: "Laws", value: "Ohm + KCL/KVL" },
        { label: "Fields", value: "E ⊥ B Waves" },
        { label: "Modes", value: "DC / LC / RF" },
      ],
    },
  },
  {
    id: "global-ocean-jetstream",
    title: "Global Ocean Currents & Jet Stream Climate Globe",
    domain: "Earth & Space",
    tagline:
      "Wrap weather and deep-ocean conveyors onto a spinning Earth to connect El Niño directly to California rain.",
    summary:
      "A planetary-scale sibling to the Orange County weather map showing why coastal California swings between multi-year drought and atmospheric-river deluges. Peel back surface ocean warmth to inspect the global thermohaline conveyor belt, toggle between El Niño, La Niña, and Neutral Pacific states, and watch polar and subtropical jet streams steer storm tracks straight toward the U.S. West Coast.",
    interactiveLines: [
      "Global thermohaline circulation ribbons diving into deep cold salty currents (blue) and returning as warm surface streams (amber/red)",
      "Polar and subtropical jet stream Rossby-wave tubes meandering around both hemispheres at 250 hPa altitude",
      "Atmospheric river moisture plumes ('Pineapple Express') carrying tropical Pacific vapor directly into California coastal ranges",
      "ENSO sea-surface temperature anomaly contours sliding along the equatorial Pacific to show Walker circulation reversal",
    ],
    dataSources: [
      {
        name: "NOAA Climate.gov — El Niño & La Niña (ENSO)",
        agency: "NOAA",
        url: "https://www.climate.gov/enso",
        what: "Official Pacific sea-surface temperature anomaly tracking, Walker circulation explanations, and U.S. seasonal impact maps.",
      },
      {
        name: "NOAA Ocean Service — Global Conveyor Belt",
        agency: "NOAA",
        url: "https://oceanservice.noaa.gov/facts/conveyor.html",
        what: "Reference model for density-driven thermohaline circulation and ocean heat transport timescales.",
      },
      {
        name: "NASA Earth Observatory",
        agency: "NASA",
        url: "https://earthobservatory.nasa.gov/",
        what: "Global satellite SST, cloud water vapor, and jet stream imagery illustrating atmospheric river corridors.",
      },
    ],
    researchReportPlan:
      "Pair a global circulation briefing with a focused California link chapter explaining how equatorial Pacific anomalies bend the jet stream, feed atmospheric rivers, and connect directly to the precipitation cells in /oc-map.",
    builderReuse:
      "Reuses /oc-map color-ramp legends, seasonal layer controls, and floating Research v2 citations, adding a spherical stream-ribbon globe engine that links back to OC rainfall.",
    complexity: "Flagship",
    estimatedSystems: [
      "Interactive 3D Earth globe with bathymetry/relief shell",
      "Thermohaline deep vs. surface current ribbon network",
      "ENSO state switcher (El Niño / Neutral / La Niña)",
      "Jet stream & atmospheric river storm-track animator",
    ],
    previewTheme: {
      primary: "#06b6d4",
      secondary: "#f59e0b",
      bgFrom: "#061926",
      bgTo: "#13293d",
      glyph: "ocean",
      metrics: [
        { label: "Conveyor", value: "~1,000 yr loop" },
        { label: "Modes", value: "ENSO + AR" },
        { label: "Jet Alt", value: "~9–12 km" },
      ],
    },
  },
  {
    id: "solar-system-orbits",
    title: "Solar System & Exoplanet Orbital Mechanics Lab",
    domain: "Earth & Space",
    tagline:
      "Bend gravity wells, inspect Lagrange parking orbits, and plot fuel-optimal Hohmann transfers across deep space.",
    summary:
      "A physically grounded orbital sandbox turning Kepler's laws and mission design into tangible 3D geometry. Deform a wireframe gravity-well sheet under the Sun and planets, highlight Earth–Sun L1–L5 Lagrange balance points (showing why JWST orbits L2), and launch simulated Hohmann transfer arcs or inspect iconic deep-space flyby trajectories.",
    interactiveLines: [
      "Eccentric Keplerian orbit ellipses with perihelion/aphelion speed vectors illustrating equal-area sweeps in real time",
      "3D gravitational potential-well grid lines dipping deepest at the Sun and warping locally around Jupiter and Earth",
      "Hohmann transfer ellipse arcs marking Δv burn vectors for Earth-to-Mars launch windows and phase-angle alignment",
      "Historical NASA/JPL spacecraft trajectory splines for Voyager 1 & 2, JWST (L2 halo), and Artemis cislunar figure-eight transfers",
    ],
    dataSources: [
      {
        name: "NASA/JPL Horizons System",
        agency: "NASA Jet Propulsion Laboratory",
        url: "https://ssd.jpl.nasa.gov/horizons/",
        what: "Precision planetary ephemeris elements, orbital periods, semi-major axes, eccentricities, and spacecraft states.",
      },
      {
        name: "NASA Space Place — What is a Lagrange Point?",
        agency: "NASA",
        url: "https://spaceplace.nasa.gov/lagrange-points/en/",
        what: "Clear orbital-balance mechanics for Sun–Earth L1 through L5 mission staging points.",
      },
      {
        name: "NASA Exoplanet Archive",
        agency: "NASA / Caltech IPAC",
        url: "https://exoplanetarchive.ipac.caltech.edu/",
        what: "Verified multi-planet exoplanet systems for side-by-side habitable-zone and compact-orbit comparisons.",
      },
    ],
    researchReportPlan:
      "Compile an astrodynamics reference paper covering Kepler's three laws, the vis-viva equation in plain English, why Lagrange halo orbits save station-keeping fuel, and a comparative mission log for Voyager, JWST, and Artemis.",
    builderReuse:
      "Uses the Builder orbit-camera framework, time-scrubbing toolbar, and crisp voxel-styled planetary bodies paired with high-precision spline lines and floating mission dossiers.",
    complexity: "Medium Sprint",
    estimatedSystems: [
      "Pure-TS Keplerian orbit & Hohmann Δv solver",
      "Dynamic 3D gravity potential-well wireframe mesh",
      "Earth–Sun L1–L5 balance marker & halo orbit view",
      "Mission trajectory selector (Voyager, JWST, Artemis)",
    ],
    previewTheme: {
      primary: "#818cf8",
      secondary: "#38bdf8",
      bgFrom: "#0b0d24",
      bgTo: "#181e42",
      glyph: "orbit",
      metrics: [
        { label: "Lagrange", value: "L1 – L5" },
        { label: "Missions", value: "3 Flagship" },
        { label: "Log Scale", value: "0.4 – 30 AU" },
      ],
    },
  },
  {
    id: "gpu-cpu-silicon-arch",
    title: "GPU & CPU Silicon Architecture Explorer",
    domain: "Engineering & Physics",
    tagline:
      "Tour a glowing die floorplan and watch a single AI transformer token race through HBM, caches, and tensor cores.",
    summary:
      "A clear hardware mental model comparing latency-optimized CPU cores against throughput-optimized GPU streaming multiprocessors. Explode the die into layered silicon blocks, inspect the memory wall across L1/L2/L3 caches and stacked HBM memory, and step clock-by-clock through matrix multiplication and attention traffic during modern LLM inference.",
    interactiveLines: [
      "Hierarchical memory data-bus lines lighting up across HBM stacks → L2/L3 cache banks → L1/SRAM scratchpads → register files",
      "Warp scheduler dispatch lanes fanning identical instructions across parallel SIMD/CUDA execution blocks",
      "Systolic-array tensor core matrix flow lines showing tiles of activations and weights crossing during a token step",
      "Memory-bandwidth vs. compute-utilization traffic gauges pinpointing when a workload is bandwidth-bound vs. compute-bound",
    ],
    dataSources: [
      {
        name: "NVIDIA CUDA C++ Programming Guide — Hardware Model",
        agency: "NVIDIA Developer Docs",
        url: "https://docs.nvidia.com/cuda/cuda-c-programming-guide/index.html",
        what: "Architectural overview of streaming multiprocessors, warps, shared memory hierarchies, and tensor execution.",
      },
      {
        name: "MIT OCW: Computation Structures (6.004)",
        agency: "Massachusetts Institute of Technology",
        url: "https://ocw.mit.edu/courses/6-004-computation-structures-spring-2017/",
        what: "Foundational CPU pipeline, branch prediction, cache locality, and memory hierarchy engineering.",
      },
      {
        name: "UC Berkeley Computer Architecture Resources",
        agency: "UC Berkeley EECS",
        url: "https://www2.eecs.berkeley.edu/Research/Areas/ARC/",
        what: "Open hardware architecture context on roofline performance models, systolic arrays, and domain-specific accelerators.",
      },
    ],
    researchReportPlan:
      "Write a latency-and-bandwidth floating paper contrasting CPU vs. GPU silicon budgets, explaining why moving bytes costs far more energy than multiplying them, and stepping through a single transformer prefill vs. decode token.",
    builderReuse:
      "Ideal fit for Builder's crisp voxel/box geometry grammar—layered silicon blocks render sharply with NearestFilter die-label textures, hover highlights, and timeline playback controls.",
    complexity: "Medium Sprint",
    estimatedSystems: [
      "Layered CPU + GPU die floorplan blocky 3D mesh",
      "Memory-hierarchy traffic tracer (HBM → L2 → L1 → Core)",
      "Step-by-step transformer token inference playback",
      "Roofline bandwidth vs. compute bottleneck chart",
    ],
    previewTheme: {
      primary: "#a3e635",
      secondary: "#22d3ee",
      bgFrom: "#0e1a0c",
      bgTo: "#0b1f24",
      glyph: "silicon",
      metrics: [
        { label: "Hierarchy", value: "L1 / L2 / HBM" },
        { label: "Array", value: "Systolic Tensor" },
        { label: "Workload", value: "1 Token Trace" },
      ],
    },
  },
  {
    id: "chemical-bonding-studio",
    title: "Chemical Bonding & Molecular Geometry Studio",
    domain: "Engineering & Physics",
    tagline:
      "Shape molecules in 3D, reveal hybridized electron clouds, and ride over activation-energy reaction hills.",
    summary:
      "A tactile chemistry studio explaining why atoms lock into tetrahedral, bent, trigonal planar, or linear shapes rather than flat textbook drawings. Toggle translucent sp/sp²/sp³ orbital lobes, inspect dipole pull lines across polar covalent vs. ionic vs. hydrogen bonds, and scrub a live reaction coordinate curve to see bond breaking and formation peak at the transition state.",
    interactiveLines: [
      "VSEPR electron-pair repulsion angle arcs measuring exact bond angles (e.g., 109.5° CH₄, 104.5° H₂O, 120° BF₃, 180° CO₂)",
      "Bond polarity and dipole-moment vector arrows highlighting partial charges (δ+ / δ−) and hydrogen-bond donor/acceptor bridges",
      "Hybridized sp, sp², and sp³ orbital lobe shells toggling cleanly over σ (sigma) head-on and π (pi) side-by-side overlap axes",
      "Animated reaction coordinate path tracking reactant bonds stretching over the activation-energy barrier (Ea) into products",
    ],
    dataSources: [
      {
        name: "PubChem Compound & 3D Conformer Database",
        agency: "NCBI / National Library of Medicine",
        url: "https://pubchem.ncbi.nlm.nih.gov/",
        what: "Verified 3D atomic coordinates, molecular formulas, bond orders, and electronegativity/polarity metadata.",
      },
      {
        name: "OpenStax Chemistry 2e — Chemical Bonding",
        agency: "Rice University / OpenStax",
        url: "https://openstax.org/books/chemistry-2e/pages/7-6-molecular-structure-and-polarity",
        what: "Comprehensive VSEPR geometry rules, lone-pair repulsion distortion tables, and hybrid orbital explanations.",
      },
      {
        name: "NIST Chemistry WebBook",
        agency: "National Institute of Standards and Technology",
        url: "https://webbook.nist.gov/chemistry/",
        what: "Reference enthalpies of formation, bond dissociation energies, and thermochemical reaction curves.",
      },
    ],
    researchReportPlan:
      "Author a concise visual guide covering electronegativity thresholds (ionic vs. polar vs. nonpolar), why water's bent geometry and hydrogen bonding unlock life, and how catalysts lower activation energy without shifting equilibrium.",
    builderReuse:
      "Uses voxelized atomic spheres and crisp dipole line overlays in the Builder 3D sandbox, paired with a pure-TS VSEPR & reaction-energy helper module verified in Node.",
    complexity: "Ready Next",
    estimatedSystems: [
      "Molecule preset library (H₂O, CH₄, CO₂, NH₃, NaCl, C₆H₆)",
      "VSEPR angle arc & partial-charge dipole overlay",
      "Toggleable sp / sp² / sp³ orbital lobe shells",
      "Scrubbable activation-energy reaction coordinate view",
    ],
    previewTheme: {
      primary: "#c084fc",
      secondary: "#2dd4bf",
      bgFrom: "#190c26",
      bgTo: "#0c2224",
      glyph: "molecule",
      metrics: [
        { label: "Hybrid", value: "sp / sp² / sp³" },
        { label: "Angles", value: "104.5° – 180°" },
        { label: "Bonds", value: "Ion / Cov / H" },
      ],
    },
  },
  {
    id: "bridge-earthquake-loads",
    title: "Structural Bridge & Earthquake Load-Path Simulator",
    domain: "Engineering & Physics",
    tagline:
      "Drive live loads, crosswinds, and seismic shakes across bridges to see tension and compression paths light up.",
    summary:
      "A structural engineering playground contrasting classic suspension, cable-stayed, and steel truss spans. Move a heavy truck convoy across the deck, dial up steady wind vortex shedding, or trigger a synthetic ground shake to watch every cable, tower, diagonal strut, and base-isolation bearing change color in real time as forces reroute to the foundations.",
    interactiveLines: [
      "Color-coded axial force-path lines separating tension members (cool cyan) from compression struts/towers (amber/crimson)",
      "Live bending-moment and shear-force diagram ribbons rising beneath the roadway deck directly under the moving vehicle load",
      "Deck resonance oscillation vectors showing aerodynamic vortex shedding and torsional sway amplitude",
      "Base-isolator slip-displacement and tuned-mass damper counter-motion lines comparing fixed vs. isolated seismic foundations",
    ],
    dataSources: [
      {
        name: "FHWA Bridge Engineering & Load Rating Guidance",
        agency: "Federal Highway Administration",
        url: "https://www.fhwa.dot.gov/bridge/",
        what: "Public structural design standards, live-load envelopes, inspection classifications, and seismic retrofit references.",
      },
      {
        name: "NIST Engineering Laboratory — Earthquake Engineering",
        agency: "National Institute of Standards and Technology",
        url: "https://www.nist.gov/el/earthquake-engineering",
        what: "Research data on structural damping, seismic base isolation, and performance-based resilience design.",
      },
      {
        name: "MIT OCW: Mechanics and Design of Structures",
        agency: "Massachusetts Institute of Technology",
        url: "https://ocw.mit.edu/courses/1-050-engineering-mechanics-i-fall-2007/",
        what: "Foundational static equilibrium, method of joints truss analysis, bending moment diagrams, and cable tension geometry.",
      },
    ],
    researchReportPlan:
      "Deliver a structural comparison paper contrasting why suspension bridges excel at extreme spans, why cable-stayed decks resist deflection efficiently, and what historic wind/seismic failures taught engineers about damping and isolation.",
    builderReuse:
      "Connects directly with the seismic scenario tokens from SoCal Earthquake Faults and leverages Builder's existing physics/truss verification mindset with a pure-TS 2D/3D axial load solver.",
    complexity: "Medium Sprint",
    estimatedSystems: [
      "Pure-TS truss, cable & bending-moment force solver",
      "3 swappable spans (Suspension, Cable-Stayed, Truss)",
      "Tension/compression color map & live truck load cursor",
      "Wind vortex & seismic shake mode with base-isolator toggle",
    ],
    previewTheme: {
      primary: "#fbbf24",
      secondary: "#22d3ee",
      bgFrom: "#1f1809",
      bgTo: "#0b1e29",
      glyph: "bridge",
      metrics: [
        { label: "Spans", value: "3 Bridge Types" },
        { label: "Forces", value: "T / C Live Map" },
        { label: "Loads", value: "Truck/Wind/EQ" },
      ],
    },
  },
  {
    id: "historical-city-growth",
    title: "Historical 3D City Growth & Trade Route Timelines",
    domain: "History & Civic Systems",
    tagline:
      "Scrub centuries of urban footprints, aqueducts, rail corridors, and maritime trade lines backed by primary records.",
    summary:
      "A time-traveling civic geography viewer connecting physical terrain, water infrastructure, and trade economics. Drag a master century slider to watch blocky city districts expand outward from rivers and harbors, light up overland Silk Road caravans and maritime spice routes, and click era milestones to open digitized primary maps, charters, and historical documents in the floating paper.",
    interactiveLines: [
      "Chronological urban-footprint contour rings and district density blocks stepping smoothly across century milestones",
      "Overland Silk Road caravan and maritime monsoon trade-route arcs weighted by era trade volume and commodity flow",
      "Infrastructure expansion spines tracing Roman/civic aqueduct lines, canal locks, telegraph networks, and transcontinental rail corridors",
      "Geolocated primary-source pin threads anchoring historical letters, maps, and decrees directly to the year and city they shaped",
    ],
    dataSources: [
      {
        name: "Library of Congress Digital Collections",
        agency: "Library of Congress",
        url: "https://www.loc.gov/collections/",
        what: "High-resolution historical city maps, civic charters, rail surveys, and digitized primary-source documents.",
      },
      {
        name: "David Rumsey Historical Map Collection",
        agency: "Stanford Libraries / David Rumsey",
        url: "https://www.davidrumsey.com/",
        what: "Georeferenced historical atlases and maritime trade charts spanning antiquity through the 20th century.",
      },
      {
        name: "Metropolitan Museum of Art Heilbrunn Timeline",
        agency: "The Metropolitan Museum of Art",
        url: "https://www.metmuseum.org/toah/",
        what: "Curated cross-cultural timelines linking trade routes, architecture, and civic technology across regions.",
      },
    ],
    researchReportPlan:
      "Assemble era-by-era historical dossiers connecting geography, fresh water access, and trade bottlenecks to population growth—including links to verified primary documents and comparative civic timeline charts.",
    builderReuse:
      "Builds directly on /oc-map's extruded city-block tower pipeline and Research v2's timeline reader, turning static historical essays into scrubbable 3D civic evolution.",
    complexity: "Flagship",
    estimatedSystems: [
      "Century timeline scrubber & district footprint morpher",
      "Overland & maritime trade-route arc renderer",
      "Aqueduct / canal / rail infrastructure layer toggles",
      "Primary-source floating document pins linked by era",
    ],
    previewTheme: {
      primary: "#f59e0b",
      secondary: "#d97706",
      bgFrom: "#21160b",
      bgTo: "#2d1f14",
      glyph: "city",
      metrics: [
        { label: "Span", value: "300 BCE–2000" },
        { label: "Layers", value: "Trade + Water" },
        { label: "Sources", value: "Primary Maps" },
      ],
    },
  },
  {
    id: "human-brain-connectome",
    title: "Human Brain Connectome & Functional Regions 3D",
    domain: "Biology & Medicine",
    tagline:
      "Turn the cortex translucent to light up white-matter highways and watch cognitive tasks route across the brain.",
    summary:
      "A flagship neural upgrade to the existing human anatomy studio. Rather than static colored lobes, trigger real cognitive tasks—reading a sentence aloud, catching a ball, recalling a memory, or seeing a flash of light—to trace active signal pulses flying along major white-matter fiber tracts connecting cortical regions, deep nuclei, and the cerebellum.",
    interactiveLines: [
      "Arcuate fasciculus language arc looping between Wernicke's comprehension area and Broca's speech-production region",
      "Hippocampal–fornix–mammillary memory circuit (Papez loop) highlighting episodic encoding and consolidation pathways",
      "Corticospinal motor and somatosensory homunculus projection tracts descending smoothly from cortex to brainstem",
      "Optic chiasm → lateral geniculate nucleus → optic radiation visual tracts illuminating contralateral visual cortex mapping",
    ],
    dataSources: [
      {
        name: "Allen Brain Atlas",
        agency: "Allen Institute for Brain Science",
        url: "https://portal.brain-map.org/",
        what: "High-resolution anatomical parcellation, cortical/subcortical structure trees, and reference connectivity data.",
      },
      {
        name: "Human Connectome Project",
        agency: "NIH / Connectome Coordination Facility",
        url: "https://www.humanconnectome.org/",
        what: "Population-scale structural diffusion tractography and functional task-network mapping benchmarks.",
      },
      {
        name: "NINDS Brain Basics: Know Your Brain",
        agency: "NIH National Institute of Neurological Disorders and Stroke",
        url: "https://www.ninds.nih.gov/health-information/public-education/brain-basics/brain-basics-know-your-brain",
        what: "Plain-English reference connecting major brain lobes, brainstem, cerebellum, and everyday functions.",
      },
    ],
    researchReportPlan:
      "Write a task-oriented neuroscience floating paper profiling each major white-matter tract, classic clinical lesion signs (e.g., Broca vs. Wernicke aphasia, visual field cuts), and clear distinctions between simplified teaching pathways and full connectome complexity.",
    builderReuse:
      "Directly expands the CNS brain/spinal core in adult_body_vascular_nervous_v1.glb, reusing /anatomy's translucent shell shader, nervous pathway color system, and docked Research v2 paper.",
    complexity: "Flagship",
    estimatedSystems: [
      "Translucent cortical/subcortical parcellation GLB",
      "4 animated white-matter tract fiber bundles",
      "Cognitive task trigger bar (Speak, See, Remember, Move)",
      "Synced clinical lesion & region-function floating paper",
    ],
    previewTheme: {
      primary: "#e879f9",
      secondary: "#38bdf8",
      bgFrom: "#200c26",
      bgTo: "#0c1d30",
      glyph: "brain",
      metrics: [
        { label: "Tracts", value: "4 Hero Loops" },
        { label: "Tasks", value: "Speak/See/Move" },
        { label: "Neurons", value: "~86 Billion" },
      ],
    },
  },
];

/** The live module a blueprint became, or null while it is still to be built. */
export function liveModuleFor(concept: FutureLearningConcept): LiveLearningModule | null {
  return LIVE_LEARNING_MODULES.find((m) => m.id === concept.liveModuleId) ?? null;
}

/** Blueprints still to be built. */
export const NEXT_LEARNING_CONCEPTS: readonly FutureLearningConcept[] =
  FUTURE_LEARNING_CONCEPTS.filter((c) => !liveModuleFor(c));

export const COMPLEXITY_RANK: Record<ConceptComplexity, number> = {
  "Ready Next": 0,
  "Medium Sprint": 1,
  Flagship: 2,
};

function getSelectedConcepts(
  selectedIds: readonly string[],
): { concepts: FutureLearningConcept[]; usedDefault: boolean } {
  const uniqueIds = Array.from(new Set(selectedIds));
  const byId = new Map<string, FutureLearningConcept>(
    FUTURE_LEARNING_CONCEPTS.map((c) => [c.id, c]),
  );
  const picked: FutureLearningConcept[] = [];
  for (const id of uniqueIds) {
    const match = byId.get(id);
    if (match) picked.push(match);
  }
  if (picked.length > 0) {
    return { concepts: picked, usedDefault: false };
  }
  /* Easiest first, and never one that is already live. */
  const defaults = [...NEXT_LEARNING_CONCEPTS]
    .sort((a, b) => COMPLEXITY_RANK[a.complexity] - COMPLEXITY_RANK[b.complexity])
    .slice(0, 3);
  return { concepts: defaults, usedDefault: true };
}

export function formatCoordinatorBrief(selectedIds: readonly string[]): string {
  const { concepts, usedDefault } = getSelectedConcepts(selectedIds);
  const headerNote = usedDefault
    ? "No concepts were explicitly selected — defaulting to the 3 easiest concepts not built yet:"
    : `Selected ${concepts.length} concept${concepts.length === 1 ? "" : "s"} for the next Learning Studio sprint:`;

  const lines: string[] = [
    "# Builder Learning Studio — 4-Coordinator Sprint Brief",
    "",
    headerNote,
    "",
    "## Selected Learning Models",
  ];

  concepts.forEach((c, idx) => {
    lines.push(
      "",
      `### ${idx + 1}. ${c.title} (${c.id})`,
      `- **Domain:** ${c.domain} | **Complexity:** ${c.complexity}`,
      `- **Tagline:** ${c.tagline}`,
      `- **Builder Reuse:** ${c.builderReuse}`,
      `- **Interactive Lines:**`,
      ...c.interactiveLines.map((line) => `  - ${line}`),
      `- **Research Report Plan:** ${c.researchReportPlan}`,
      `- **Authoritative Data Sources:**`,
      ...c.dataSources.map(
        (src) => `  - ${src.name} (${src.agency}): ${src.url} — ${src.what}`,
      ),
      `- **Estimated Systems:** ${c.estimatedSystems.join("; ")}`,
    );
  });

  lines.push(
    "",
    "## 4-Coordinator Split (Zero File Overlap)",
    "- **Coordinator 1 (3D Assets & Geometry):** Build crisp voxel/box GLBs with embedded NearestFilter pixel atlases, flat normals, idle/action clips, and gate every model with `node agents/round-check.mjs --file <path.glb> --expect-clips`.",
    "- **Coordinator 2 (Pure Simulation & Data):** Author zero-DOM TypeScript solvers, real-world constant tables, and scenario presets under `src/features/learning/`, verified via headless Node tests.",
    "- **Coordinator 3 (Interactive View & Floating Paper):** Wire scene controls, camera presets, layer toggles, and docked Research v2 floating papers inside the unified Builder sandbox (lazy-loaded with `next/dynamic(..., { ssr: false })` and `onWheel` stopPropagation on scrollable panels).",
    "- **Coordinator 4 (Peer Review, Research Citations & Integration):** Audit every cited URL and scientific number, update shared registries/What's New as single integrator, and verify `npm run typecheck` + tests + build before ship.",
  );

  return lines.join("\n");
}
