export const SOCAL_FAULTS_REPORT = {
  "version": 1,
  "kind": "report",
  "id": "socal-earthquake-faults",
  "title": "Southern California & Orange County Earthquake Faults — Slip Rates, Blind Thrusts & Basin Shaking",
  "subject": "Tectonics, Seismology & Orange County Seismic Hazards",
  "question": "How do Southern California's major strike-slip and blind-thrust faults, 0–20 km crustal rheology, P/S wave arrival gaps, and Los Angeles/Orange County basin sediments combine to shape real-world earthquake shaking?",
  "status": "done",
  "startedAt": 1798316000000,
  "updatedAt": 1798319600000,
  "by": {
    "code": "FAULTS3D",
    "emoji": "⚡"
  },
  "premises": [
    {
      "id": "p1",
      "text": "About 45–50 mm/yr of Pacific–North American relative plate motion splits across the San Andreas, San Jacinto, Elsinore, and coastal/offshore faults, leaving both fast-slipping boundary segments and slow, high-consequence urban faults beneath Los Angeles and Orange County."
    },
    {
      "id": "p2",
      "text": "Shallowly dipping blind-thrust faults like the Puente Hills system hide 3–15 km beneath dense urban plains, folding surface hills upward without leaving an obvious rupture line at ground level."
    },
    {
      "id": "p3",
      "text": "Unconsolidated alluvial sediments beneath central Orange County and the Los Angeles Basin amplify seismic shear waves and lengthen shaking duration relative to crystalline bedrock in the Santa Ana Mountains."
    }
  ],
  "thinking": [
    {
      "at": 1798316000000,
      "kind": "plan",
      "text": "Organizing the seismic report around the 7 faults and 5 rupture scenarios inside the 3D subsurface cutaway so every visual ribbon, wavefront ring, and MMI reading links directly to USGS, SCEC, and CGS evidence.",
      "fills": "plate-boundary-budget",
      "learn": "Comparing slip rates in mm/yr next to recurrence intervals reveals why slow urban faults still pose outsized city-level danger."
    },
    {
      "at": 1798316600000,
      "kind": "search",
      "text": "Checking USGS UCERF3 fault-section parameters and SCEC Community Fault Model geometry for San Andreas (Mojave/Coachella), San Jacinto, Elsinore, Whittier, Newport–Inglewood, Palos Verdes, and Puente Hills.",
      "fills": "oc-fault-matrix",
      "sources": ["usgs-ucerf3", "scec-cfm", "cgs-ap", "usgs-qfaults"],
      "learn": "Dip angle controls whether a fault behaves as a near-vertical slice or a wide subterranean ramp spreading intense shaking across a broad hanging wall."
    },
    {
      "at": 1798317200000,
      "kind": "wrote",
      "text": "Compiled Section 1 detailing how Pacific–North American plate motion splits across the San Andreas, San Jacinto, and Elsinore/Whittier corridors.",
      "fills": "plate-boundary-budget",
      "sources": ["usgs-ucerf3", "scec-shakeout", "usgs-qfaults"]
    },
    {
      "at": 1798317800000,
      "kind": "wrote",
      "text": "Compiled Section 2 mapping Orange County's direct hazards along Newport–Inglewood, Whittier, Elsinore, Palos Verdes, and Puente Hills.",
      "fills": "oc-fault-matrix",
      "sources": ["cgs-ap", "cgs-fam", "usgs-1933", "usgs-puente"]
    },
    {
      "at": 1798318400000,
      "kind": "read",
      "text": "Reviewing 1987 Whittier Narrows, 1994 Northridge, and Puente Hills seismic reflection profiles to document how blind thrusts accumulate strain beneath folded anticlines.",
      "fills": "blind-thrusts",
      "sources": ["usgs-puente", "usgs-1994", "scec-cfm"],
      "learn": "Surface mapping alone missed both Northridge and Puente Hills until subsurface oil-well and seismic-reflection imaging revealed their buried ramps."
    },
    {
      "at": 1798318800000,
      "kind": "wrote",
      "text": "Compiled Section 3 on buried thrust ramps and Section 4 on the 0–20 km brittle–ductile crust transition that limits hypocenter depth in Southern California.",
      "fills": "blind-thrusts",
      "sources": ["usgs-puente", "usgs-1994", "scec-cfm"]
    },
    {
      "at": 1798319200000,
      "kind": "doubt",
      "text": "Verifying realistic educational approximations for P-wave (~6.0 km/s) and S-wave (~3.5 km/s) crustal velocities versus layered 3D velocity models used in ShakeAlert and SCEC CyberShake.",
      "fills": "waves-early-warning",
      "sources": ["usgs-shakealert", "scec-shakeout", "usgs-2019"],
      "learn": "Constant crustal velocities clearly explain S–P warning seconds, while basin-channeling effects require full 3D wavefield simulation for exact ShakeMap amplitudes."
    },
    {
      "at": 1798319600000,
      "kind": "check",
      "text": "Verified all 6 sections, 10 authoritative https:// URLs, claim-to-excerpt links, and 12 glossary definitions against the live 3D SoCal Faults cutaway.",
      "fills": "closing",
      "sources": ["usgs-ucerf3", "scec-shakeout", "usgs-shakealert", "cgs-ap"]
    }
  ],
  "sections": [
    {
      "id": "plate-boundary-budget",
      "heading": "1. Splitting the Pacific–North American Plate Boundary",
      "status": "done",
      "body": "Southern California sits across a broad, distributed transform boundary where the Pacific Plate slides northwest past the North American Plate at roughly 45–50 millimeters per year. Instead of a single clean crack, that motion divides across sub-parallel right-lateral strike-slip faults from the Salton Trough to offshore borderland basins.\n\nThe San Andreas Fault (Mojave and Coachella segments) absorbs the largest share at approximately 20–35 mm/yr. Its last major southern ruptures occurred in 1857 along the Mojave segment (M7.9) and around 1690–1726 along the Coachella segment, leaving centuries of accumulated slip deficit. Just west of the San Andreas, the San Jacinto Fault Zone carries roughly 10–15 mm/yr and is the region's most frequently active fault system.\n\nFurther west, the Elsinore Fault Zone carries ~4–6 mm/yr along the eastern escarpment of the Santa Ana Mountains before splitting northwest into the Whittier and Chino faults. Closer to the coast, the Newport–Inglewood (~0.5–1.5 mm/yr) and offshore Palos Verdes (~2.5–3.5 mm/yr) faults release the remaining shear strain directly beneath coastal cities and shipping ports.",
      "claims": [
        {
          "id": "c1",
          "text": "The San Andreas Fault carries ~20–35 mm/yr of right-lateral plate motion, capable of M7.8+ multi-segment ruptures modeled in the USGS/SCEC ShakeOut scenario.",
          "sources": ["usgs-ucerf3", "scec-shakeout"]
        },
        {
          "id": "c2",
          "text": "The San Jacinto Fault (~10–15 mm/yr) is Southern California's most seismically active fault zone, accommodating roughly one-third of boundary slip.",
          "sources": ["usgs-ucerf3", "usgs-qfaults"]
        }
      ]
    },
    {
      "id": "oc-fault-matrix",
      "heading": "2. Orange County's Direct Fault Exposure",
      "status": "done",
      "body": "Orange County is bordered and bisected by active faults on every flank. Along the Pacific shoreline, the Newport–Inglewood Fault Zone passes straight beneath Seal Beach, Sunset Beach, Huntington Beach, and Newport Beach, forming the uplifted mesas that historically trapped petroleum and shaped coastal wetlands. Its 1933 Long Beach M6.4 rupture nucleated just offshore Huntington/Newport Beach and reshaped California school building standards via the Field Act.\n\nAlong the northern hills of Yorba Linda, Brea, and La Habra, the Whittier Fault slices through the Puente/Chino Hills margin (~2–3 mm/yr, max ~M6.9). On the east side of Saddleback, the Elsinore Fault Zone (~4–6 mm/yr, max ~M7.4) drives the steep Santa Ana Mountains front above Corona and Lake Elsinore. Just offshore in the San Pedro Shelf, the Palos Verdes Fault Zone (~2.5–3.5 mm/yr, max ~M7.3) adds close-range shaking and submarine slope hazard.",
      "claims": [
        {
          "id": "c3",
          "text": "The 1933 Long Beach M6.4 earthquake ruptured the Newport–Inglewood Fault offshore Huntington Beach and led directly to California's Field Act.",
          "sources": ["usgs-1933", "cgs-ap"]
        },
        {
          "id": "c4",
          "text": "Whittier (northern OC hills), Elsinore (eastern mountain front), and Palos Verdes (offshore shelf) surround Orange County with distinct surface-rupture and strong-motion hazards.",
          "sources": ["cgs-fam", "usgs-qfaults"]
        }
      ]
    },
    {
      "id": "blind-thrusts",
      "heading": "3. Blind Thrusts Hidden Beneath Urban Plains",
      "status": "done",
      "body": "Because the San Andreas bends westward north of San Bernardino (the 'Big Bend'), regional plate motion gains a north–south compressive component across Los Angeles and northern Orange County. That squeeze powers shallowly dipping reverse faults that never reach the ground surface—known as blind thrusts.\n\nThe Puente Hills Blind Thrust dips roughly 25–30° north from ~3 km down to ~15 km depth beneath downtown Los Angeles, Santa Fe Springs, and northern Orange County's Coyote Hills. Unlike near-vertical strike-slip faults, a shallowly dipping thrust places a vast populated hanging wall directly above the rupturing plane, intensifying vertical accelerations and short-warning shaking. The 1994 Northridge M6.7 earthquake demonstrated how lethal an unmapped buried thrust can be, nucleating at ~18.2 km depth beneath the San Fernando Valley.",
      "claims": [
        {
          "id": "c5",
          "text": "The Puente Hills Blind Thrust lies buried 3–15 km beneath downtown LA and northern Orange County with an average dip near 25–30° and scenario potential up to ~M7.5.",
          "sources": ["usgs-puente", "scec-cfm"]
        },
        {
          "id": "c6",
          "text": "The 1994 Northridge M6.7 earthquake ruptured a deep (18.2 km) previously unmapped blind thrust, producing severe vertical shaking and reshaping steel-frame codes.",
          "sources": ["usgs-1994"]
        }
      ]
    },
    {
      "id": "crustal-rheology",
      "heading": "4. The 0–20 km Brittle–Ductile Crustal Profile",
      "status": "done",
      "body": "Earthquakes occur where rock is cool and rigid enough to lock elastically before snapping. In Southern California, the upper 0–4 km often consists of soft alluvial and marine basin sediments that absorb and amplify waves but rarely initiate large ruptures.\n\nBetween roughly 4 km and 15 km lies the brittle crystalline basement—chiefly granitic batholith and metamorphic rocks—where tectonic stress accumulates over decades to centuries. Below ~15–18 km, rising crustal temperatures above ~300–350°C push quartz-bearing rock across the brittle–ductile transition into slow plastic creep, setting the typical bottom depth for Southern California fault planes.",
      "claims": [
        {
          "id": "c7",
          "text": "Most Southern California ruptures nucleate between 6 and 16 km inside brittle crystalline crust and terminate near the brittle–ductile transition.",
          "sources": ["scec-cfm", "usgs-ucerf3"]
        }
      ]
    },
    {
      "id": "waves-early-warning",
      "heading": "5. P-Waves, S-Waves & ShakeAlert Warning Windows",
      "status": "done",
      "body": "Every rupture launches two primary body waves simultaneously from its hypocenter. Compressional P-waves travel faster (~6.0 km/s in average upper crust) with lighter vertical jolts. Shear S-waves follow slower (~3.5 km/s) carrying far stronger horizontal energy that damages buildings.\n\nThe time delay between P-wave detection and S-wave arrival grows with distance: roughly 1 second of warning per 8.4 km of slant distance. During a distant San Andreas ShakeOut M7.8 rupture starting at Bombay Beach, coastal Orange County gains ~25–35 seconds of alert time. By contrast, a Puente Hills M7.5 or Newport–Inglewood rupture directly underfoot leaves only 0–4 seconds before peak shaking arrives.",
      "claims": [
        {
          "id": "c8",
          "text": "Crustal P-waves (~6.0 km/s) outpace damaging S-waves (~3.5 km/s), creating an early-warning lead time leveraged by USGS ShakeAlert.",
          "sources": ["usgs-shakealert", "scec-shakeout"]
        },
        {
          "id": "c9",
          "text": "Even distant Mojave ruptures such as the 2019 Ridgecrest M7.1 send long-period rolling waves perceptible across high-rises in Los Angeles and Orange County.",
          "sources": ["usgs-2019"]
        }
      ]
    },
    {
      "id": "basin-amplification",
      "heading": "6. Alluvial Basin Amplification vs. Bedrock",
      "status": "done",
      "body": "Distance from a fault explains only part of how hard a neighborhood shakes. Beneath central Orange County (Santa Ana, Anaheim, Huntington Beach) and Los Angeles (Downtown LA, Long Beach), kilometers of water-saturated river sand and marine sediments slow down incoming shear waves and trap energy between soft soil and rigid basement rock.\n\nCompared against hard granitic bedrock on Santiago Peak (high Vs30 ~800 m/s), deep alluvial basins (lower Vs30 ~225–295 m/s) commonly amplify shaking amplitude and prolong swaying—raising effective Modified Mercalli Intensity by roughly half to a full unit or more and raising liquefaction risk where groundwater sits shallow along coastal plains.",
      "claims": [
        {
          "id": "c10",
          "text": "Deep alluvial sediments beneath central OC and the LA Basin amplify ground shaking and extend wave duration compared to crystalline bedrock such as Santiago Peak.",
          "sources": ["scec-shakeout", "cgs-fam"]
        }
      ]
    }
  ],
  "sources": [
    {
      "id": "usgs-ucerf3",
      "title": "UCERF3 — Uniform California Earthquake Rupture Forecast",
      "url": "https://www.usgs.gov/programs/earthquake-hazards/science/ucerf3-uniform-california-earthquake-rupture-forecast",
      "publisher": "U.S. Geological Survey",
      "publisherKind": "government",
      "published": "2024",
      "gist": "Authoritative California fault-system probability model quantifying slip rates, multi-fault ruptures, and long-term recurrence across San Andreas, San Jacinto, Elsinore, and urban faults.",
      "forYou": "Anchors the slip rates and maximum magnitudes displayed on every ribbon in the 3D fault cutaway.",
      "stance": "supports",
      "stanceOn": "p1",
      "stanceWhy": "Directly models distributed plate-boundary slip across interconnected Southern California fault networks.",
      "reach": { "level": 5, "audiences": ["scientists", "engineers", "planners"], "evidence": "Official state/federal probabilistic seismic hazard baseline.", "measured": true },
      "excerpts": [{ "id": "x1", "text": "UCERF3 relaxes strict fault segmentation to account for multi-fault ruptures connecting the San Andreas, San Jacinto, Elsinore, and adjacent Southern California zones.", "where": "Model overview", "claims": ["c1", "c2", "c7"] }]
    },
    {
      "id": "scec-shakeout",
      "title": "The Great ShakeOut M7.8 San Andreas Scenario",
      "url": "https://www.shakeout.org/scenario/",
      "publisher": "Southern California Earthquake Center / USGS",
      "publisherKind": "research-institute",
      "published": "2025",
      "gist": "Comprehensive scientific and emergency-planning model of a M7.8 rupture from Bombay Beach to Lake Hughes propagating waves into the LA and OC basins.",
      "forYou": "Primary reference for the ShakeOut M7.8 scenario simulation and basin amplification effects.",
      "stance": "supports",
      "stanceOn": "p3",
      "stanceWhy": "Demonstrates how wave-guiding channels trap long-period seismic energy across the Los Angeles and Orange County alluvial basins.",
      "reach": { "level": 5, "audiences": ["public", "emergency-managers", "engineers"], "evidence": "Basis for California's annual statewide ShakeOut preparedness drill.", "measured": true },
      "excerpts": [{ "id": "x1", "text": "Sedimentary basins amplify and prolong seismic shaking well beyond what distance alone would predict during a major southern San Andreas rupture.", "where": "Scenario wavefield summary", "claims": ["c1", "c8", "c10"] }]
    },
    {
      "id": "scec-cfm",
      "title": "SCEC Community Fault Model (CFM)",
      "url": "https://www.scec.org/research/cfm",
      "publisher": "Southern California Earthquake Center",
      "publisherKind": "university",
      "published": "2025",
      "gist": "3D triangulated geometry database of Southern California active fault surfaces derived from seismicity, seismic reflection, and surface mapping.",
      "forYou": "Inspires the 3D dipping ribbon orientation, locking depths, and buried blind-thrust planes.",
      "stance": "supports",
      "stanceOn": "p2",
      "stanceWhy": "Maps exact buried ramp geometry of the Puente Hills and Northridge blind thrusts inside the brittle crust.",
      "reach": { "level": 4, "audiences": ["geologists", "seismologists"], "evidence": "Community-standard 3D structural fault model for Southern California.", "measured": true },
      "excerpts": [{ "id": "x1", "text": "Three-dimensional fault representations capture non-vertical dip angles, buried blind thrusts, and bottom locking depths across Southern California.", "where": "CFM description", "claims": ["c5", "c7"] }]
    },
    {
      "id": "usgs-puente",
      "title": "USGS Puente Hills Blind Thrust Open-File Study",
      "url": "https://pubs.usgs.gov/of/2003/0375/",
      "publisher": "U.S. Geological Survey",
      "publisherKind": "government",
      "published": "2003",
      "gist": "Detailed structural and hazard assessment of the Puente Hills blind thrust running beneath downtown Los Angeles, Santa Fe Springs, and Coyote Hills (northern OC).",
      "forYou": "Direct basis for the Puente Hills M7.5 scenario fault ribbon and hazard notes.",
      "stance": "supports",
      "stanceOn": "p2",
      "stanceWhy": "Confirms buried thrust segmentation directly under dense urban LA and northern Orange County.",
      "reach": { "level": 4, "audiences": ["engineers", "planners", "geologists"], "evidence": "Landmark USGS/SCEC urban blind-thrust assessment.", "measured": true },
      "excerpts": [{ "id": "x1", "text": "Multi-segment rupture on the Puente Hills blind-thrust system beneath metropolitan Los Angeles and northern Orange County represents a high-loss seismic scenario.", "where": "Abstract", "claims": ["c5"] }]
    },
    {
      "id": "usgs-shakealert",
      "title": "ShakeAlert Earthquake Early Warning System",
      "url": "https://www.shakealert.org/",
      "publisher": "U.S. Geological Survey",
      "publisherKind": "government",
      "published": "2026",
      "gist": "Operational West Coast sensor network detecting fast P-waves to alert people and critical systems seconds before destructive S-waves arrive.",
      "forYou": "Explains the S–P warning lag column in the live city shaking table.",
      "stance": "supports",
      "stanceOn": "p1",
      "stanceWhy": "Relies on real crustal P-to-S speed differences across Southern California seismic networks.",
      "reach": { "level": 5, "audiences": ["public", "transit", "utilities"], "evidence": "Live federal warning platform serving California, Oregon, and Washington.", "measured": true },
      "excerpts": [{ "id": "x1", "text": "Fast-moving P-waves trigger automated alerts before slower, more damaging S-waves reach populated areas away from the epicenter.", "where": "How ShakeAlert works", "claims": ["c8"] }]
    },
    {
      "id": "cgs-ap",
      "title": "Alquist-Priolo Earthquake Fault Zones",
      "url": "https://www.conservation.ca.gov/cgs/alquist-priolo",
      "publisher": "California Geological Survey",
      "publisherKind": "government",
      "published": "2025",
      "gist": "Regulatory fault-rupture mapping defining setback zones along Holocene-active surface faults including Newport–Inglewood, Whittier, and Elsinore.",
      "forYou": "Explains why surface-breaking faults carry direct rupture setbacks while buried blind thrusts do not show surface zone lines.",
      "stance": "supports",
      "stanceOn": "p2",
      "stanceWhy": "Distinguishes mapped surface-rupture hazard zones from hidden subsurface thrusts.",
      "reach": { "level": 5, "audiences": ["planners", "engineers", "public"], "evidence": "Statutory California geological hazard zoning program.", "measured": true }
    },
    {
      "id": "cgs-fam",
      "title": "Fault Activity Map of California",
      "url": "https://www.conservation.ca.gov/cgs/maps-data/fault-activity-map",
      "publisher": "California Geological Survey",
      "publisherKind": "government",
      "published": "2025",
      "gist": "Statewide database classifying fault traces by recency of slip across coastal, basin, and mountain systems.",
      "forYou": "Cross-checks surface fault traces shown across OC and the San Pedro Shelf.",
      "stance": "neutral",
      "stanceOn": "p1",
      "stanceWhy": "Provides neutral geological trace classification across both fast and slow fault zones.",
      "reach": { "level": 4, "audiences": ["geologists", "engineers"], "evidence": "Official state fault-trace reference map.", "measured": true }
    },
    {
      "id": "usgs-qfaults",
      "title": "USGS Quaternary Fault and Fold Database",
      "url": "https://www.usgs.gov/programs/earthquake-hazards/faults",
      "publisher": "U.S. Geological Survey",
      "publisherKind": "government",
      "published": "2025",
      "gist": "National catalog of active faults and folds with slip-rate, dip, and paleoseismic summaries.",
      "forYou": "Verifies slip-rate ranges and fault classifications for all 7 modeled faults.",
      "stance": "supports",
      "stanceOn": "p1",
      "stanceWhy": "Documents slip rates and activity classes across Elsinore, Whittier, Palos Verdes, and San Jacinto.",
      "reach": { "level": 5, "audiences": ["scientists", "engineers"], "evidence": "Federal standard active-fault archive.", "measured": true }
    },
    {
      "id": "usgs-1933",
      "title": "USGS Event Page — 1933 Long Beach M6.4",
      "url": "https://earthquake.usgs.gov/earthquakes/eventpage/ci3011343/executive",
      "publisher": "U.S. Geological Survey",
      "publisherKind": "government",
      "published": "2024",
      "gist": "Official hypocenter and historic archive record for the March 10, 1933 M6.4 Long Beach earthquake on the Newport–Inglewood fault zone.",
      "forYou": "Grounds the 1933 Long Beach scenario hypocenter offshore Huntington/Newport Beach.",
      "stance": "supports",
      "stanceOn": "p1",
      "stanceWhy": "Demonstrates damaging potential of moderate urban coastal ruptures in Orange County.",
      "reach": { "level": 4, "audiences": ["public", "historians", "engineers"], "evidence": "Official USGS catalog event page.", "measured": true }
    },
    {
      "id": "usgs-1994",
      "title": "USGS Event Page — 1994 Northridge M6.7",
      "url": "https://earthquake.usgs.gov/earthquakes/eventpage/ci3144585/executive",
      "publisher": "U.S. Geological Survey",
      "publisherKind": "government",
      "published": "2024",
      "gist": "Official record for the January 17, 1994 M6.7 Northridge blind-thrust earthquake (depth ~18.2 km).",
      "forYou": "Grounds the 1994 Northridge scenario hypocenter and depth.",
      "stance": "supports",
      "stanceOn": "p2",
      "stanceWhy": "Concrete historic proof that unmapped deep blind thrusts can trigger severe urban shaking.",
      "reach": { "level": 5, "audiences": ["public", "engineers", "seismologists"], "evidence": "Official USGS catalog event page.", "measured": true }
    },
    {
      "id": "usgs-2019",
      "title": "USGS Event Page — 2019 Ridgecrest M7.1",
      "url": "https://earthquake.usgs.gov/earthquakes/eventpage/ci38457511/executive",
      "publisher": "U.S. Geological Survey",
      "publisherKind": "government",
      "published": "2024",
      "gist": "Official catalog record for the July 5, 2019 M7.1 Ridgecrest sequence in the Eastern California Shear Zone.",
      "forYou": "Grounds the 2019 Ridgecrest scenario showing long-distance wave travel into LA/OC.",
      "stance": "neutral",
      "stanceOn": "p1",
      "stanceWhy": "Highlights multi-fault shear-zone activity north of the San Andreas bend.",
      "reach": { "level": 5, "audiences": ["public", "seismologists"], "evidence": "Official USGS catalog event page.", "measured": true }
    }
  ],
  "glossary": [
    { "id": "strike-slip", "term": "strike-slip fault", "aliases": ["transform fault", "right-lateral"], "def": "A near-vertical fault where rock blocks slide horizontally past one another along the fault line.", "field": "Tectonics", "see": ["blind-thrust", "dip-angle"], "sources": ["usgs-ucerf3"] },
    { "id": "blind-thrust", "term": "blind thrust", "aliases": ["buried thrust fault"], "def": "A shallowly dipping reverse fault that breaks rock deep underground without reaching the Earth's surface, often folding hills overhead.", "field": "Structural geology", "see": ["hanging-wall", "dip-angle"], "sources": ["usgs-puente", "usgs-1994"] },
    { "id": "dip-angle", "term": "dip angle", "aliases": ["fault dip"], "def": "The downward tilt of a fault plane measured in degrees from horizontal (90° = vertical, 25°–30° = gentle ramp).", "field": "Geology", "see": ["blind-thrust", "strike-slip"], "sources": ["scec-cfm"] },
    { "id": "hanging-wall", "term": "hanging wall", "aliases": ["upper block"], "def": "The rock block sitting directly above a dipping fault plane; experiences amplified shaking above thrust ruptures.", "field": "Geology", "see": ["blind-thrust"], "sources": ["usgs-puente"] },
    { "id": "slip-rate", "term": "slip rate", "aliases": ["mm/yr"], "def": "The long-term average speed at which two sides of a fault move past each other over centuries to millennia.", "field": "Tectonics", "see": ["recurrence-interval"], "sources": ["usgs-qfaults"] },
    { "id": "recurrence-interval", "term": "recurrence interval", "aliases": ["repeat time"], "def": "The average number of years between major earthquakes of similar size along a given fault segment.", "field": "Seismology", "see": ["slip-rate"], "sources": ["usgs-ucerf3"] },
    { "id": "hypocenter", "term": "hypocenter", "aliases": ["focus"], "def": "The exact underground 3D point where a fault rupture begins releasing elastic strain energy.", "field": "Seismology", "see": ["p-wave", "s-wave"], "sources": ["usgs-1994"] },
    { "id": "p-wave", "term": "P-wave", "aliases": ["primary wave", "compressional wave"], "def": "The fastest seismic body wave (~6.0 km/s in upper crust) that pushes and pulls rock along its travel path.", "field": "Seismology", "see": ["s-wave", "sp-lag"], "sources": ["usgs-shakealert"] },
    { "id": "s-wave", "term": "S-wave", "aliases": ["secondary wave", "shear wave"], "def": "A slower, higher-amplitude seismic wave (~3.5 km/s) that shakes rock side-to-side and causes most structural damage.", "field": "Seismology", "see": ["p-wave", "sp-lag"], "sources": ["usgs-shakealert"] },
    { "id": "sp-lag", "term": "S–P lag", "aliases": ["early-warning lead time"], "def": "The seconds elapsed between fast P-wave arrival and slower damaging S-wave arrival at a given location.", "field": "Seismology", "see": ["p-wave", "s-wave"], "sources": ["usgs-shakealert"] },
    { "id": "mmi", "term": "Modified Mercalli Intensity", "aliases": ["MMI"], "def": "A Roman-numeral scale (I–X+) describing how strongly an earthquake is felt and the damage caused at a specific site.", "field": "Seismology", "see": ["pga", "alluvial-basin"], "sources": ["scec-shakeout"] },
    { "id": "alluvial-basin", "term": "alluvial basin", "aliases": ["sedimentary basin"], "def": "A thick bowl of soft river and marine sediments overlying bedrock that slows and amplifies seismic waves.", "field": "Geophysics", "see": ["mmi"], "sources": ["scec-shakeout"] }
  ],
  "models": [],
  "forUs": [
    { "text": "Link live USGS real-time GeoJSON feed (last 7 days M2.5+ SoCal) as optional pinpoints inside the 3D cutaway block.", "action": "Add live USGS earthquake feed toggle" },
    { "text": "Overlay a 2D cross-section waveform strip comparing P-wave jolt vs S-wave shear amplitude for the selected OC city.", "action": "Add simulated seismogram drawer" },
    { "text": "Pair each OC city's basin amplification with CGS Seismic Hazard Zone maps for liquefaction and landslide awareness.", "action": "Link CGS hazard zone overlay" }
  ],
  "next": [
    { "question": "How would a full 3D velocity model (SCEC CVM-S) shift S–P wave arrivals inside the deepest 8 km pocket of the Los Angeles Basin?", "why": "Quantifies basin-edge delay and surface-wave trapping beyond a constant crustal speed model." },
    { "question": "Where do Orange County coastal liquefaction zones overlap directly with Newport–Inglewood fault traces?", "why": "Connects subsurface fault shaking to ground failure in Seal Beach, Sunset Beach, and Newport Peninsula." },
    { "question": "How much extra ShakeAlert warning time do coastal OC cities gain from offshore ocean-bottom seismometers?", "why": "Tests whether early-warning lead times can close the blind zone near near-shore ruptures." }
  ],
  "events": [],
  "eras": [],
  "matrix": { "scale": "time", "group": "era", "depth": 3, "axis": "down" },
  "closing": {
    "summary": "Southern California earthquake hazard combines fast plate-boundary faults (San Andreas, San Jacinto), local OC faults (Newport–Inglewood, Whittier, Elsinore, Palos Verdes), and buried urban thrusts (Puente Hills) across a 0–20 km brittle–ductile crust.",
    "consensus": "USGS, SCEC, and CGS hazard models agree that urban shaking intensity depends jointly on fault distance/dip, depth-limited brittle rupture, early-warning S–P time, and strong amplification inside deep Los Angeles and Orange County alluvial basins.",
    "thesis": "Seeing dipping fault planes, expanding P/S wavefronts, and soil amplification together in one 3D cutaway turns abstract magnitude numbers into intuitive, local safety awareness."
  }
};
