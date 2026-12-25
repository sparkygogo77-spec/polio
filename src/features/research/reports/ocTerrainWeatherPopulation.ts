export const OC_MAP_REPORT = {
  "version": 1,
  "kind": "report",
  "id": "oc-terrain-weather-population",
  "title": "Orange County, CA — Terrain, Elevations, Microclimate Weather & Population",
  "subject": "Orange County Geography, Meteorology & Demographics",
  "question": "How do Orange County's elevation relief from sea level to Santiago Peak, coastal-to-canyon weather dynamics, orographic rainfall, and city/ZIP population gradients shape the region?",
  "status": "done",
  "startedAt": 1798229400000,
  "updatedAt": 1798233000000,
  "by": {
    "code": "OCMAP",
    "emoji": "🗺️"
  },
  "premises": [
    {
      "id": "p1",
      "text": "More than a mile of vertical elevation relief between sea level and the Santa Ana Mountains crest (Peninsular Ranges) acts as a topographic barrier that doubles rainfall on windward slopes and concentrates rapid storm runoff in steep western canyons."
    },
    {
      "id": "p2",
      "text": "Competing pressure regimes—the cool marine layer and coastal eddy off the Pacific versus dry, adiabatically compressed offshore Santa Ana winds—produce sharply divergent coastal-to-canyon microclimates across less than 25 miles."
    },
    {
      "id": "p3",
      "text": "Orange County's ~3.15–3.18 million residents cluster polycentrically across the flat northern and central alluvial plain, while coastal bluffs, protected wilderness parks, and steep mountain canyons strictly cap density along the eastern and southern margins."
    }
  ],
  "thinking": [
    {
      "at": 1798229400000,
      "kind": "plan",
      "text": "Structuring the Orange County spatial report into six linked sections matching the 3D terrain map: mountain crest, alluvial basin and coast, orographic storms, wind/marine microclimates, 34-city population centers, and ZIP/ZCTA density corridors.",
      "fills": "santa-ana-mountains",
      "learn": "Separating landform geometry from weather dynamics and human settlement makes cause-and-effect links visible on an elevation map."
    },
    {
      "at": 1798229760000,
      "kind": "search",
      "text": "Cross-checking authoritative benchmark elevations for Santiago Peak, Modjeska Peak, Pleasants Peak, and Signal Peak alongside fault-zone boundaries in the Santa Ana Mountains and San Joaquin Hills.",
      "fills": "santa-ana-mountains",
      "sources": [
        "usgs-gnis",
        "usgs-3dep",
        "usfs-cleveland",
        "cgs-faults"
      ],
      "learn": "Digital elevation models from 3DEP and GNIS feature benchmarks occasionally differ by a few feet depending on datum and summit survey marker."
    },
    {
      "at": 1798230120000,
      "kind": "wrote",
      "text": "Compiled Section 1 on the Santa Ana Mountains crest, Saddleback twin-peak silhouette, crystalline batholith bedrock, Elsinore fault scarp, and vertical lapse-rate temperature zones.",
      "fills": "santa-ana-mountains",
      "sources": [
        "usgs-gnis",
        "usgs-3dep",
        "usfs-cleveland",
        "cgs-faults",
        "open-meteo",
        "wrcc-dri"
      ]
    },
    {
      "at": 1798230480000,
      "kind": "read",
      "text": "Mapping how the Santa Ana River exits Prado Dam and fans across the Tustin and Santa Ana alluvial plain before meeting the Pacific between Huntington Beach and Newport Beach, bounded by the San Joaquin Hills and 42 miles of coast.",
      "fills": "coastal-plain-basins",
      "sources": [
        "oc-watersheds",
        "usgs-3dep",
        "cgs-faults",
        "usgs-gnis"
      ],
      "learn": "Coastal deltas form low flat corridors favorable for early rail grids and cities, while uplifted marine terraces create bluff-backed coves further south."
    },
    {
      "at": 1798230840000,
      "kind": "wrote",
      "text": "Compiled Section 2 covering the Santa Ana alluvial plain, San Joaquin Hills, Puente/Chino Hills, Newport-Inglewood fault zone, and the 42-mile coastline from Seal Beach to San Clemente.",
      "fills": "coastal-plain-basins",
      "sources": [
        "oc-watersheds",
        "usgs-3dep",
        "cgs-faults",
        "usgs-gnis"
      ]
    },
    {
      "at": 1798231200000,
      "kind": "found",
      "text": "Orographic lift over the Santa Ana ridge doubles mean annual rainfall compared to the coastal plain (~11–14 in vs 20–30+ in above 3,000 ft), while Pineapple Express atmospheric rivers can push wet-year totals above 50 inches on Santiago Peak.",
      "fills": "orographic-rain-storms",
      "sources": [
        "cw3e-scripps",
        "nws-sgx",
        "wrcc-dri",
        "open-meteo"
      ],
      "learn": "A narrow moisture plume tilted perpendicularly into a coastal mountain range generates far heavier runoff than a broad storm moving parallel to shore."
    },
    {
      "at": 1798231560000,
      "kind": "wrote",
      "text": "Compiled Section 3 on orographic lift, atmospheric rivers, rain-shadow contrast on the inland flank, canyon runoff in Santiago and Trabuco Creeks, and post-fire debris-flow hazards.",
      "fills": "orographic-rain-storms",
      "sources": [
        "cw3e-scripps",
        "nws-sgx",
        "wrcc-dri",
        "oc-watersheds",
        "usfs-cleveland"
      ]
    },
    {
      "at": 1798231860000,
      "kind": "doubt",
      "text": "Checking whether a single 'Orange County temperature' reading hides opposite seasonal extremes: spring/summer marine layer inversions keep Laguna and Newport 15–25°F cooler than Yorba Linda, whereas autumn Santa Ana events reverse the gradient with gusty hot downslope air.",
      "fills": "marine-layer-santa-ana-winds",
      "sources": [
        "nws-sgx",
        "nws-lox",
        "open-meteo",
        "wrcc-dri"
      ],
      "learn": "Because coastal stratus depth and offshore canyon gusts flip direction by season, microclimate maps must distinguish onshore marine flow from offshore compression."
    },
    {
      "at": 1798232160000,
      "kind": "wrote",
      "text": "Compiled Section 4 contrasting the California Current marine layer and coastal eddy against Great Basin high-pressure Santa Ana winds funneled through Santa Ana and Fremont Canyons.",
      "fills": "marine-layer-santa-ana-winds",
      "sources": [
        "nws-sgx",
        "nws-lox",
        "open-meteo",
        "wrcc-dri"
      ]
    },
    {
      "at": 1798232460000,
      "kind": "check",
      "text": "Reconciling U.S. Census QuickFacts county totals with California Department of Finance E-1 city estimates and CSUF CDR trends across Orange County's 34 incorporated cities—note slight annual spread between federal ACS and state E-1 benchmarks for Anaheim, Irvine, and Santa Ana.",
      "fills": "city-population-patterns",
      "sources": [
        "census-oc",
        "ca-dof-e1",
        "csuf-cdr"
      ],
      "learn": "Always cite state E-1 estimates alongside federal Census QuickFacts because housing-unit completion timing causes minor differences in fast-growing cities like Irvine."
    },
    {
      "at": 1798232640000,
      "kind": "wrote",
      "text": "Compiled Section 5 detailing Orange County's ~3.15–3.18 million residents, polycentric urban hierarchy across 34 cities, and the contrast between historic North OC and master-planned South OC.",
      "fills": "city-population-patterns",
      "sources": [
        "census-oc",
        "ca-dof-e1",
        "csuf-cdr"
      ]
    },
    {
      "at": 1798232820000,
      "kind": "wrote",
      "text": "Compiled Section 6 comparing high-density central urban ZCTAs (92701, 92703, 92704, 92804, 92805) with master-planned 92618, bluff-and-open-space 92651, and wilderness canyon 92676.",
      "fills": "zip-density-corridors",
      "sources": [
        "census-zcta",
        "csuf-cdr",
        "ca-dof-e1",
        "usfs-cleveland"
      ],
      "learn": "ZCTA boundaries routinely include uninhabited parklands and commercial corridors, which lowers raw density relative to neighborhood-scale built residential blocks."
    },
    {
      "at": 1798233000000,
      "kind": "check",
      "text": "Verified all 6 section IDs, 14 authoritative URLs, excerpt-to-claim links, 18 glossary cross-references, and closing synthesis for consistency with the 3D Orange County terrain map.",
      "fills": "closing",
      "sources": [
        "usgs-3dep",
        "nws-sgx",
        "cw3e-scripps",
        "census-oc",
        "ca-dof-e1",
        "census-zcta"
      ]
    }
  ],
  "sections": [
    {
      "id": "santa-ana-mountains",
      "heading": "1. The Santa Ana Mountains, Saddleback & High-Elevation Relief",
      "status": "done",
      "body": "Rising along Orange County's eastern boundary as the northernmost crest of the Peninsular Ranges, the Santa Ana Mountains create one of Southern California's most dramatic urban-to-alpine elevation gradients. Their signature double-peaked skyline—locally known as Saddleback—is anchored by Santiago Peak at 5,689 feet (1,734 m) and neighboring Modjeska Peak at approximately 5,496–5,499 feet (1,675–1,676 m), separated by a narrow saddle that dominates views from the coastal plain. Further north along the crest, Pleasants Peak reaches 4,007 feet (1,221 m), framing a continuous ridgeline protected largely inside Cleveland National Forest.\n\nGeologically, the range exposes a tilted fault block carved from Mesozoic crystalline batholith granite and older metavolcanic rock, pushed sharply upward along the eastern Elsinore Fault zone. The steep eastern escarpment drops precipitously toward Lake Elsinore and Corona, whereas the western flank slopes more gradually down into deep V-shaped canyons—including Silverado, Modjeska, Harding, and Trabuco Canyons—dissected into sandstone, shale, and conglomerate foothills.\n\nBecause elevation climbs more than a vertical mile from the shoreline within roughly 25 miles, standard atmospheric lapse-rate cooling lowers average high-elevation air temperatures by roughly 15–20°F relative to the valley floor below. In winter storms, this vertical relief regularly brings frost, rime ice, and light snowfall to Santiago Peak even while citrus groves and beaches below stay comfortably above 55°F.",
      "claims": [
        {
          "id": "c1",
          "text": "Santiago Peak (5,689 ft / 1,734 m) and Modjeska Peak (~5,496–5,499 ft / 1,675–1,676 m) form the twin-peaked Saddleback summit crest of the Santa Ana Mountains inside the Peninsular Ranges and Cleveland National Forest.",
          "sources": [
            "usgs-gnis",
            "usgs-3dep",
            "usfs-cleveland"
          ]
        },
        {
          "id": "c2",
          "text": "Pleasants Peak (4,007 ft / 1,221 m) marks the northern crest of the uplifted crystalline batholith block bounded by the active Elsinore Fault escarpment.",
          "sources": [
            "usgs-3dep",
            "cgs-faults",
            "usfs-cleveland"
          ]
        },
        {
          "id": "c3",
          "text": "More than 5,600 feet of relief creates measurable lapse-rate cooling, producing cooler mountain temperatures and occasional winter snow on Saddleback while coastal lowlands remain mild.",
          "sources": [
            "open-meteo",
            "wrcc-dri"
          ]
        }
      ]
    },
    {
      "id": "coastal-plain-basins",
      "heading": "2. The Santa Ana Alluvial Plain, San Joaquin Hills & Coastal Terraces",
      "status": "done",
      "body": "West of the foothills, Orange County opens into the broad Santa Ana alluvial plain—part of the southern Los Angeles Basin built over millions of years by sand, silt, and gravel washed down from the Peninsular and Transverse Ranges. The dominant drainage axis is the Santa Ana River, the largest coastal stream wholly inside Southern California. Regulated at Prado Dam near the Riverside County line, the river passes through Santa Ana Canyon and crosses the flat Tustin Plain before reaching the Pacific Ocean between Huntington Beach and Newport Beach.\n\nFraming this low-lying basin are distinct secondary uplands. Along the northern border, the folded sedimentary ridges of the Puente and Chino Hills shelter Yorba Linda, Brea, and La Habra. To the south, the uplifted San Joaquin Hills rise abruptly behind Newport Beach, Irvine, and Laguna Beach, culminating at Signal Peak (~1,164–1,168 ft / 355–356 m). Along the coastal margin, tectonic activity along the Newport-Inglewood Fault zone has uplifted mesas such as Huntington Beach Mesa and Bolsa Chica Mesa while carving structural wetlands between them.\n\nOrange County's 42 miles of Pacific coastline reflect that structural shift directly. From Seal Beach south through Huntington Beach and Newport Beach, broad sandy barrier beaches and former river-delta marshes give way to dramatic wave-cut coastal bluffs, pocket coves, and marine terraces stretching past Laguna Beach, Dana Point, and San Clemente.",
      "claims": [
        {
          "id": "c4",
          "text": "The Santa Ana River watershed exits Prado Dam, threads Santa Ana Canyon, and spans the Tustin and Santa Ana alluvial plain to meet the Pacific between Huntington Beach and Newport Beach.",
          "sources": [
            "oc-watersheds",
            "usgs-3dep"
          ]
        },
        {
          "id": "c5",
          "text": "The San Joaquin Hills (Signal Peak ~1,164–1,168 ft / 355–356 m), Puente/Chino Hills, and Newport-Inglewood Fault zone divide the low-lying basin into distinct mesas, wetlands, and foothill corridors.",
          "sources": [
            "cgs-faults",
            "usgs-gnis",
            "usgs-3dep"
          ]
        },
        {
          "id": "c6",
          "text": "Across 42 miles of coastline from Seal Beach to San Clemente, broad sandy delta beaches transition southward into uplifted coastal bluffs and wave-cut marine terraces.",
          "sources": [
            "usgs-3dep",
            "oc-watersheds"
          ]
        }
      ]
    },
    {
      "id": "orographic-rain-storms",
      "heading": "3. Orographic Lift, Atmospheric Rivers & Mountain Rain Gradients",
      "status": "done",
      "body": "Although Orange County shares Southern California's Mediterranean winter-wet, summer-dry rhythm, rainfall totals vary dramatically with elevation. When Pacific winter storm tracks or warm, moisture-laden atmospheric rivers—often nicknamed the Pineapple Express—sweep onshore from the southwest, they slam nearly head-on into the Santa Ana Mountains. Forced upward over the ridge, moist air expands, cools adiabatically, and condenses into heavy precipitation through orographic lift, leaving a drier rain shadow immediately east of the crest across Corona and the Perris Valley.\n\nLong-term station records demonstrate roughly a twofold precipitation jump from sea level to summit. Coastal cities and the flat plain (Newport Beach, Laguna Beach, Santa Ana, and Irvine) typically average about 11–14 inches of rain per year. Foothill valleys such as Silverado Canyon step up to roughly 14–23 inches depending on station placement, while upper slopes above 3,000 feet near Santiago Peak average 20–30+ inches annually—and can exceed 50 inches during exceptionally wet atmospheric-river winters.\n\nThis steep rainfall gradient governs hydrology and hazard planning across the county. High-intensity bursts drain rapidly down narrow rocky canyons into Santiago Creek, Trabuco Creek, and San Juan Creek before joining engineered flood-control channels across the plain. Whenever wildfire strips chaparral vegetation from steep Santa Ana Mountain slopes, subsequent winter atmospheric rivers elevate the risk of fast-moving post-fire debris flows and mudslides threatening canyon communities.",
      "claims": [
        {
          "id": "c7",
          "text": "Pacific storm tracks and narrow atmospheric-river moisture plumes forced up the Santa Ana Mountain ridge generate intense orographic lift on western slopes and a drier rain shadow inland.",
          "sources": [
            "cw3e-scripps",
            "nws-sgx"
          ]
        },
        {
          "id": "c8",
          "text": "Mean annual rainfall roughly doubles from ~11–14 inches along the coastal plain to ~14–23 inches in Silverado Canyon and 20–30+ inches above 3,000 ft near Santiago Peak, occasionally topping 50 inches in extreme wet years.",
          "sources": [
            "wrcc-dri",
            "nws-sgx",
            "open-meteo"
          ]
        },
        {
          "id": "c9",
          "text": "Rapid canyon runoff into Santiago Creek and Trabuco Creek surges during atmospheric rivers, amplifying flash-flood and post-fire debris-flow hazards below burned chaparral watersheds.",
          "sources": [
            "oc-watersheds",
            "usfs-cleveland",
            "cw3e-scripps"
          ]
        }
      ]
    },
    {
      "id": "marine-layer-santa-ana-winds",
      "heading": "4. Marine Layer Inversions vs. Offshore Santa Ana Wind Corridors",
      "status": "done",
      "body": "Two opposing atmospheric regimes give Orange County its remarkably sharp coastal-to-inland microclimates. From late spring through summer, the cool California Current chills air directly above the ocean surface, creating a shallow marine layer capped beneath a warm high-pressure temperature inversion. Frequently reinforced by a swirling coastal eddy over the Southern California Bight, low stratus clouds and fog push inland each night before burning back toward the beach by midday. As a result, afternoon highs in Laguna Beach and Newport Beach commonly stay 15–25°F cooler than inland neighborhoods in Yorba Linda, Anaheim Hills, or Coto de Caza.\n\nIn autumn and winter, the thermal gradient flips abruptly whenever strong surface high pressure builds over the cold Great Basin desert to the northeast. Air spilling southwestward toward lower coastal pressure funnels through low mountain passes—especially Santa Ana Canyon along SR-91 and Fremont Canyon flanking the northern Santa Ana Mountains—accelerating downward as offshore Santa Ana winds. As the descending air compresses, it heats adiabatically and strips out moisture, frequently driving gusts past 60–80 mph in exposed canyons and dropping relative humidity into the single digits.\n\nBecause onshore cooling and offshore heating pull the landscape in opposite directions, a single countywide forecast obscures wide daily swings. Inland valleys show a much larger diurnal range than ocean-buffered beaches, while foothill passes shift rapidly between calm fog, scorching canyon gusts, and extreme wildfire weather within a single season.",
      "claims": [
        {
          "id": "c10",
          "text": "A cool California Current marine layer capped by a temperature inversion—often deepened by a coastal eddy—keeps Laguna Beach and Newport Beach 15–25°F cooler than inland Yorba Linda and Anaheim Hills in spring and summer.",
          "sources": [
            "nws-sgx",
            "nws-lox",
            "open-meteo"
          ]
        },
        {
          "id": "c11",
          "text": "Autumn and winter Great Basin high pressure drives dry, adiabatically compressed Santa Ana winds through Santa Ana and Fremont Canyons, producing gusts over 60–80 mph and single-digit relative humidity.",
          "sources": [
            "nws-sgx",
            "nws-lox",
            "wrcc-dri"
          ]
        },
        {
          "id": "c12",
          "text": "Sharp coastal-to-inland differences in diurnal range, stratus persistence, and wind exposure require microclimate-level observation rather than a single countywide weather value.",
          "sources": [
            "open-meteo",
            "nws-sgx",
            "wrcc-dri"
          ]
        }
      ]
    },
    {
      "id": "city-population-patterns",
      "heading": "5. Orange County's 34 Cities & Polycentric Population Distribution",
      "status": "done",
      "body": "Home to roughly 3.15–3.18 million residents across approximately 790–799 square miles of land, Orange County ranks as California's third most populous county despite lacking a single dominant downtown skyscraper core. Instead, growth followed a polycentric pattern stitched across 34 incorporated cities and unincorporated canyon communities, linked originally by citrus rail spurs and later by the I-5, SR-55, I-405, and toll-road corridors.\n\nThree anchor cities above 300,000 residents define the county's demographic spine. Anaheim (~341,000–345,000) leads the historic North OC urban-industrial and tourism corridor. Irvine (~318,000–321,000) has surged as the county's fastest-growing master-planned residential, university, and technology hub, rivaling Santa Ana (~315,000–317,000), the dense historic county seat with deeply rooted civic and transit corridors.\n\nSurrounding those three hubs, mid-sized cities reflect distinct planning eras and terrain settings. Along the flat plain and coast sit Huntington Beach (~191,000–197,000), Garden Grove (~171,000), Orange (~139,000–141,000), Fullerton (~140,000–143,000), Costa Mesa (~109,000–112,000), Buena Park (~83,000–84,000), Newport Beach (~82,000–85,000), and Tustin (~79,000–80,000). Across the hilly foothill and South OC valleys, master-planned communities such as Mission Viejo (~90,000–93,000), Lake Forest (~86,000–88,000), and Yorba Linda (~66,000–68,000) curve around ridgelines, arroyos, and preserved open space.",
      "claims": [
        {
          "id": "c13",
          "text": "Orange County contains approximately 3.15–3.18 million residents across ~790–799 sq mi of land, making it California's third most populous county.",
          "sources": [
            "census-oc",
            "ca-dof-e1"
          ]
        },
        {
          "id": "c14",
          "text": "Anaheim (~341k–345k), Irvine (~318k–321k), and Santa Ana (~315k–317k) anchor a polycentric 34-city network bridging historic North OC and fast-growing master-planned Central/South OC.",
          "sources": [
            "ca-dof-e1",
            "csuf-cdr"
          ]
        },
        {
          "id": "c15",
          "text": "Mid-sized cities range from coastal/plain hubs (Huntington Beach ~191k–197k, Garden Grove ~171k, Orange and Fullerton ~140k, Costa Mesa ~109k–112k, Buena Park, Newport Beach, Tustin ~79k–85k) to hilly South/Northeast communities (Mission Viejo ~90k–93k, Lake Forest ~86k–88k, Yorba Linda ~66k–68k).",
          "sources": [
            "ca-dof-e1",
            "csuf-cdr",
            "census-oc"
          ]
        }
      ]
    },
    {
      "id": "zip-density-corridors",
      "heading": "6. ZIP Code (ZCTA) Density Corridors & Terrain Constraints",
      "status": "done",
      "body": "Switching from city totals to U.S. Census ZIP Code Tabulation Areas (ZCTAs) exposes dramatic neighborhood-scale gradients in population density. The county's highest concentrations sit directly atop the flat, easily gridded central alluvial plain between downtown Santa Ana and western Anaheim. Santa Ana's 92701 holds roughly 48,000–49,500 residents across just 3.2 square miles (~14,800–15,200 people per sq mi), joined by adjacent 92703 (~14,350/sq mi) and 92704 (~11,100/sq mi). Immediately north, Anaheim's 92805 (~11,980/sq mi) and 92804 (~11,700–12,100/sq mi) sustain similarly intense apartment, duplex, and small-lot urban fabrics along legacy arterial grids.\n\nBy contrast, master-planned infill corridors like Irvine's 92618 (covering Irvine Spectrum, Great Park, and adjacent business parks) demonstrate how land-use mix moderates raw ZCTA density. Although 92618 houses more than 66,000 residents and adds high-density mid-rise housing rapidly, its sprawling ~20.7-square-mile footprint spreads jobs, transit, and preserved buffers evenly—producing an overall average near ~3,190 people per square mile.\n\nPhysical topography and conservation law create the sharpest drop-offs at the county's edges. Laguna Beach's 92651 ZCTA (~22.1 sq mi) wraps around coastal bluffs and canyon wilderness preserves, dropping overall density to ~1,070–1,330 people per sq mi even though the built city limits (~8.9 sq mi) average ~2,590 per sq mi. Inland in the Santa Ana Mountains, 92676 (Silverado, Modjeska, and Trabuco Canyons) spans ~69.5 square miles of steep watershed and national forest with roughly 2,000 residents—only ~30–40 people per square mile, nearly 400 times less dense than central Santa Ana.",
      "claims": [
        {
          "id": "c16",
          "text": "Central flat-plain ZCTAs carry Orange County's highest residential densities: Santa Ana's 92701 (~14,800–15,200/sq mi), 92703 (~14,350/sq mi), and 92704 (~11,100/sq mi), alongside Anaheim's 92805 (~11,980/sq mi) and 92804 (~11,700–12,100/sq mi).",
          "sources": [
            "census-zcta",
            "csuf-cdr"
          ]
        },
        {
          "id": "c17",
          "text": "Irvine's fast-growing 92618 ZCTA (Spectrum/Great Park, ~66k residents across ~20.7 sq mi) averages ~3,190 people/sq mi because multi-family nodes share space with large commercial and open-space parcels.",
          "sources": [
            "census-zcta",
            "ca-dof-e1"
          ]
        },
        {
          "id": "c18",
          "text": "Canyon terrain and protected parkland sharply cap edge densities: 92651 Laguna Beach ZCTA averages ~1,070–1,330/sq mi (~2,590/sq mi inside city limits), while mountain ZCTA 92676 Silverado/Trabuco Canyons drops to ~30–40/sq mi.",
          "sources": [
            "census-zcta",
            "usfs-cleveland",
            "csuf-cdr"
          ]
        }
      ]
    }
  ],
  "sources": [
    {
      "id": "usgs-3dep",
      "title": "3D Elevation Program (3DEP)",
      "url": "https://www.usgs.gov/3d-elevation-program",
      "publisher": "U.S. Geological Survey",
      "publisherKind": "government",
      "published": "2025",
      "gist": "National lidar-derived bare-earth elevation models supporting terrain relief, slope, watershed, and coastal bluff mapping across the United States.",
      "forYou": "Primary elevation reference for the 3D Orange County heightfield, Saddleback relief, and San Joaquin Hills contours.",
      "stance": "supports",
      "stanceOn": "p1",
      "stanceWhy": "Directly documents high-resolution elevation relief from sea level to Peninsular Ranges ridges driving runoff and terrain boundaries.",
      "reach": {
        "level": 5,
        "audiences": ["scientists", "engineers", "planners", "public"],
        "evidence": "Official national elevation framework used across federal, state, and local mapping systems.",
        "measured": true
      },
      "excerpts": [
        {
          "id": "x1",
          "text": "3DEP provides high-resolution, lidar-derived three-dimensional elevation data essential for flood risk management, geologic hazard assessment, watershed delineation, and infrastructure planning.",
          "where": "Program overview",
          "claims": ["c1", "c2", "c4", "c6"]
        }
      ]
    },
    {
      "id": "usgs-gnis",
      "title": "Geographic Names Information System (GNIS)",
      "url": "https://www.usgs.gov/tools/geographic-names-information-system-gnis",
      "publisher": "U.S. Geological Survey",
      "publisherKind": "government",
      "published": "2025",
      "gist": "Official federal repository for domestic geographic feature names, coordinates, and summit/hill elevations including Santiago, Modjeska, and Signal Peaks.",
      "forYou": "Verifies exact peak labels and benchmark coordinates pinned onto the 3D OC map.",
      "stance": "supports",
      "stanceOn": "p1",
      "stanceWhy": "Confirms official summit heights and ridge groupings across the Santa Ana Mountains and San Joaquin Hills.",
      "reach": {
        "level": 4,
        "audiences": ["cartographers", "scientists", "public"],
        "evidence": "Federal standard database for U.S. topographic map feature naming.",
        "measured": true
      },
      "excerpts": [
        {
          "id": "x1",
          "text": "GNIS serves as the federal standard for official names, locational coordinates, and feature classifications of peaks, canyons, streams, and populated places shown on USGS topographic maps.",
          "where": "System description",
          "claims": ["c1", "c5"]
        }
      ]
    },
    {
      "id": "nws-sgx",
      "title": "NWS San Diego / Orange County Weather Forecast Office",
      "url": "https://www.weather.gov/sgx/",
      "publisher": "NOAA National Weather Service",
      "publisherKind": "government",
      "published": "2026",
      "gist": "Operational forecasts, marine-layer outlooks, Santa Ana wind advisories, red-flag warnings, and mountain rainfall observations covering all of Orange County.",
      "forYou": "Best live benchmark for coastal-to-canyon temperature spreads, wind gusts, and storm alerts on the weather overlay.",
      "stance": "supports",
      "stanceOn": "p2",
      "stanceWhy": "Issues separate coastal, inland-valley, and Santa Ana Mountain zones specifically because marine layers and offshore winds create sharp local gradients.",
      "reach": {
        "level": 5,
        "audiences": ["public", "emergency-managers", "meteorologists"],
        "evidence": "Official U.S. weather warning authority for Orange, San Diego, and western Riverside/San Bernardino counties.",
        "measured": true
      },
      "excerpts": [
        {
          "id": "x1",
          "text": "Forecast zones partition Orange County into coastal areas, inland valleys, and Santa Ana Mountain slopes to capture marine stratus penetration, orographic rain enhancement, and locally extreme Santa Ana wind gusts.",
          "where": "Orange County forecast zones",
          "claims": ["c7", "c8", "c10", "c11"]
        }
      ]
    },
    {
      "id": "nws-lox",
      "title": "NWS Los Angeles / Oxnard Climatology & Marine Layer Guidance",
      "url": "https://www.weather.gov/lox/",
      "publisher": "NOAA National Weather Service",
      "publisherKind": "government",
      "published": "2026",
      "gist": "Regional Southern California Bight meteorology covering coastal eddy formation, temperature inversions, and synoptic Great Basin high-pressure Santa Ana events.",
      "forYou": "Explains the larger Southern California air-mass setup driving Orange County's morning fog and autumn canyon winds.",
      "stance": "supports",
      "stanceOn": "p2",
      "stanceWhy": "Documents how Catalina/coastal eddies and offshore pressure gradients govern stratus depth and gust corridors across the basin.",
      "reach": {
        "level": 4,
        "audiences": ["meteorologists", "public", "marine-users"],
        "evidence": "Primary adjacent NWS office modeling the Southern California Bight.",
        "measured": true
      },
      "excerpts": [
        {
          "id": "x1",
          "text": "A strengthened coastal eddy deepens the marine inversion across the Southern California Bight, pulling cool stratus inland, whereas surface high pressure over the Great Basin reverses flow into dry, gusty offshore Santa Ana winds.",
          "where": "Regional meteorological discussions",
          "claims": ["c10", "c11"]
        }
      ]
    },
    {
      "id": "open-meteo",
      "title": "Open-Meteo Weather & Elevation API Documentation",
      "url": "https://open-meteo.com/en/docs",
      "publisher": "Open-Meteo",
      "publisherKind": "data-platform",
      "published": "2026",
      "gist": "Open-access high-resolution numerical weather model and elevation API providing gridded temperature, precipitation, wind, and humidity sampling across arbitrary coordinates.",
      "forYou": "Practical live data endpoint for sampling point-by-point coastal, valley, and Santiago Peak weather layers inside Builder.",
      "stance": "complicates",
      "stanceOn": "p2",
      "stanceWhy": "Gridded weather models smooth narrow mountain passes and canyon bottoms, so fine-scale wind gusts and coastal fog edges can still diverge from station gauges.",
      "reach": {
        "level": 4,
        "audiences": ["engineers", "developers", "researchers"],
        "evidence": "Widely adopted open weather API aggregating NOAA, ECMWF, and DWD forecast grids.",
        "measured": false
      },
      "excerpts": [
        {
          "id": "x1",
          "text": "High-resolution elevation-adjusted forecast grids expose lapse-rate cooling and coastal-to-inland contrasts, though sub-kilometer canyon channeling and marine-layer boundaries still require local station comparison.",
          "where": "Model resolution & elevation downscaling docs",
          "claims": ["c3", "c8", "c12"]
        }
      ]
    },
    {
      "id": "cw3e-scripps",
      "title": "Center for Western Weather and Water Extremes (CW3E)",
      "url": "https://cw3e.ucsd.edu/",
      "publisher": "Scripps Institution of Oceanography, UC San Diego",
      "publisherKind": "university",
      "published": "2026",
      "gist": "Leading research program studying Pacific atmospheric rivers, integrated vapor transport, orographic precipitation, and Southern California extreme runoff.",
      "forYou": "Frames winter storm intensity and why a few atmospheric-river days produce most of Orange County's annual mountain rainfall.",
      "stance": "supports",
      "stanceOn": "p1",
      "stanceWhy": "Research directly ties moisture-plume orientation against coastal mountain ranges to extreme local precipitation totals and canyon flood risk.",
      "reach": {
        "level": 5,
        "audiences": ["scientists", "water-managers", "engineers"],
        "evidence": "UC San Diego research center partnering with California DWR and NOAA on atmospheric-river forecasting.",
        "measured": true
      },
      "excerpts": [
        {
          "id": "x1",
          "text": "Atmospheric rivers carry narrow corridors of concentrated water vapor across the Pacific; when tilted perpendicular to Southern California ranges, orographic uplift multiplies rainfall and runoff in steep foothill basins.",
          "where": "Atmospheric river overview",
          "claims": ["c7", "c9"]
        }
      ]
    },
    {
      "id": "census-oc",
      "title": "U.S. Census Bureau QuickFacts — Orange County, California",
      "url": "https://www.census.gov/quickfacts/orangecountycalifornia",
      "publisher": "U.S. Census Bureau",
      "publisherKind": "government",
      "published": "2025",
      "gist": "Official federal demographic snapshot for Orange County covering total population, land area (~793 sq mi), housing units, and countywide density.",
      "forYou": "Canonical baseline for countywide population and area metrics shown in map summary cards.",
      "stance": "supports",
      "stanceOn": "p3",
      "stanceWhy": "Establishes Orange County's ~3.15–3.18 million population concentration across roughly 790–799 square miles of land.",
      "reach": {
        "level": 5,
        "audiences": ["public", "planners", "researchers", "press"],
        "evidence": "Primary U.S. decennial census and annual population estimates portal.",
        "measured": true
      },
      "excerpts": [
        {
          "id": "x1",
          "text": "QuickFacts compiles decennial census counts and annual Population Estimates Program series alongside official land-area measurements to benchmark countywide density and demographic change.",
          "where": "Orange County QuickFacts profile",
          "claims": ["c13", "c15"]
        }
      ]
    },
    {
      "id": "census-zcta",
      "title": "U.S. Census Bureau — ZIP Code Tabulation Areas (ZCTAs)",
      "url": "https://www.census.gov/programs-surveys/geography/guidance/geo-areas/zctas.html",
      "publisher": "U.S. Census Bureau",
      "publisherKind": "government",
      "published": "2024",
      "gist": "Technical boundary definition explaining how USPS ZIP delivery routes are generalized into mappable polygon ZCTAs for ACS population and density reporting.",
      "forYou": "Crucial caveat when rendering ZIP polygons on the 3D map—explains why wilderness or commercial areas pull down raw density in 92618, 92651, and 92676.",
      "stance": "complicates",
      "stanceOn": "p3",
      "stanceWhy": "Because ZCTAs combine built neighborhoods with parks, campuses, and canyons inside postal-derived boundaries, raw ZCTA density can understate localized residential crowding.",
      "reach": {
        "level": 4,
        "audiences": ["gis-analysts", "demographers", "planners"],
        "evidence": "Official federal geographic documentation for ZIP-level mapping.",
        "measured": true
      },
      "excerpts": [
        {
          "id": "x1",
          "text": "ZIP Code Tabulation Areas are generalized areal representations of USPS ZIP Code service areas built from census blocks; boundaries can include large unpopulated parks, industrial zones, or mountainous terrain.",
          "where": "ZCTA geographic guidance",
          "claims": ["c16", "c17", "c18"]
        }
      ]
    },
    {
      "id": "ca-dof-e1",
      "title": "California Department of Finance — E-1 Population Estimates",
      "url": "https://dof.ca.gov/forecasting/demographics/estimates/",
      "publisher": "California Department of Finance",
      "publisherKind": "government",
      "published": "2025",
      "gist": "Official annual January 1 population and housing estimates for California's 58 counties and all 480+ incorporated cities, including Orange County's 34 cities.",
      "forYou": "Best consistent single-table source for ranking Anaheim, Irvine, Santa Ana, and all mid-sized OC cities.",
      "stance": "supports",
      "stanceOn": "p3",
      "stanceWhy": "Verifies Orange County's status as California's third most populous county and tracks Irvine's rapid housing-led climb alongside Anaheim and Santa Ana.",
      "reach": {
        "level": 5,
        "audiences": ["planners", "government", "researchers", "press"],
        "evidence": "California statutory benchmark for state budget allocations and local city population figures.",
        "measured": true
      },
      "excerpts": [
        {
          "id": "x1",
          "text": "The E-1 series provides annual January 1 population and housing estimates for every California county and incorporated city based on housing permits, births, deaths, and migration records.",
          "where": "E-1 City/County Population Estimates",
          "claims": ["c13", "c14", "c15"]
        }
      ]
    },
    {
      "id": "csuf-cdr",
      "title": "CSUF Center for Demographic Research — Orange County Progress & Projections",
      "url": "https://www.fullerton.edu/cdr/",
      "publisher": "California State University, Fullerton",
      "publisherKind": "university",
      "published": "2025",
      "gist": "Local demographic clearinghouse tracking Orange County household trends, small-area growth forecasts, and North-versus-South OC development patterns.",
      "forYou": "Contextualizes why historic North OC cities pack high density while South OC grows along master-planned corridors.",
      "stance": "supports",
      "stanceOn": "p3",
      "stanceWhy": "Shows persistent divergence between dense central urban infill around Santa Ana/Anaheim and lower-density edge growth constrained by canyons and open space.",
      "reach": {
        "level": 3,
        "audiences": ["planners", "local-government", "researchers"],
        "evidence": "Jointly sponsored regional research center for Orange County agencies and cities.",
        "measured": true
      },
      "excerpts": [
        {
          "id": "x1",
          "text": "Orange County growth reflects a polycentric shift pairing dense established neighborhoods in North and Central OC with newer planned communities and employment nodes extending toward Irvine and the southern foothills.",
          "where": "Orange County demographic projections",
          "claims": ["c14", "c15", "c16"]
        }
      ]
    },
    {
      "id": "oc-watersheds",
      "title": "OC Watersheds & Hydrology Monitoring Portal",
      "url": "https://ocwatersheds.com/",
      "publisher": "Orange County Public Works",
      "publisherKind": "government",
      "published": "2026",
      "gist": "County watershed mapping covering the Santa Ana River, Santiago Creek, Trabuco Creek, San Juan Creek, coastal bays, and flood-control runoff basins.",
      "forYou": "Links canyon rainfall directly to the stream lines and flood corridors drawn on the 3D terrain.",
      "stance": "supports",
      "stanceOn": "p1",
      "stanceWhy": "Maps how steep mountain sub-watersheds channel storm runoff rapidly across the alluvial plain toward 42 miles of coast.",
      "reach": {
        "level": 4,
        "audiences": ["engineers", "planners", "public"],
        "evidence": "Official Orange County agency managing flood channels, gauges, and watershed boundaries.",
        "measured": true
      },
      "excerpts": [
        {
          "id": "x1",
          "text": "Orange County's watersheds carry drainage from the Santa Ana Mountains, Chino/Puente Hills, and San Joaquin Hills through major creeks and the Santa Ana River corridor to coastal beaches and estuaries.",
          "where": "Watershed descriptions",
          "claims": ["c4", "c6", "c9"]
        }
      ]
    },
    {
      "id": "usfs-cleveland",
      "title": "Cleveland National Forest — Trabuco Ranger District",
      "url": "https://www.fs.usda.gov/cleveland",
      "publisher": "USDA Forest Service",
      "publisherKind": "government",
      "published": "2026",
      "gist": "Public land management guidance for the Santa Ana Mountains, Saddleback peaks, chaparral fire ecology, canyon access closures, and post-fire watershed recovery.",
      "forYou": "Explains why eastern Orange County remains sparsely populated and vulnerable to wildfire and post-burn debris flows.",
      "stance": "supports",
      "stanceOn": "p1",
      "stanceWhy": "Confirms both the steep protected status of Saddleback's high terrain and the wildfire/debris-flow cycle affecting canyon settlements.",
      "reach": {
        "level": 4,
        "audiences": ["public", "land-managers", "researchers"],
        "evidence": "Federal steward of the Trabuco Ranger District encompassing the Santa Ana Mountains.",
        "measured": true
      },
      "excerpts": [
        {
          "id": "x1",
          "text": "The Trabuco Ranger District protects steep chaparral-covered slopes of the Santa Ana Mountains, where rugged terrain limits development and post-wildfire storms increase flash-flood and debris-flow hazards.",
          "where": "District land & hazard overview",
          "claims": ["c1", "c2", "c9", "c18"]
        }
      ]
    },
    {
      "id": "wrcc-dri",
      "title": "Western Regional Climate Center — California Climate Summaries",
      "url": "https://wrcc.dri.edu/",
      "publisher": "Desert Research Institute (NOAA Partner)",
      "publisherKind": "research-institute",
      "published": "2025",
      "gist": "Historical California precipitation, temperature, and station climatology archives tracking long-term coastal, foothill, and mountain normals.",
      "forYou": "Anchors seasonal rainfall and temperature comparisons against multi-decade baseline averages.",
      "stance": "neutral",
      "stanceOn": "p1",
      "stanceWhy": "Provides neutral multi-decade historical climate baselines showing both wet atmospheric-river peaks and prolonged dry Mediterranean spells.",
      "reach": {
        "level": 4,
        "audiences": ["climatologists", "researchers", "engineers"],
        "evidence": "NOAA-affiliated regional archive for Western U.S. weather station records.",
        "measured": true
      }
    },
    {
      "id": "cgs-faults",
      "title": "Alquist-Priolo Earthquake Fault Zones",
      "url": "https://www.conservation.ca.gov/cgs/alquist-priolo",
      "publisher": "California Geological Survey",
      "publisherKind": "government",
      "published": "2025",
      "gist": "Official state fault-zone mapping detailing active faults shaping California basins, including the Elsinore Fault margin and the coastal Newport-Inglewood Fault zone.",
      "forYou": "Explains the geological faults controlling the steep eastern mountain front and uplifted coastal mesas.",
      "stance": "neutral",
      "stanceOn": "p1",
      "stanceWhy": "Establishes tectonic fault geometry underlying the county's mountains, mesas, and basin margins independently of weather or demographics.",
      "reach": {
        "level": 4,
        "audiences": ["geologists", "engineers", "planners"],
        "evidence": "Statutory California geological hazard mapping program.",
        "measured": true
      }
    }
  ],
  "glossary": [
    {
      "id": "orographic-lift",
      "term": "orographic lift",
      "aliases": ["orographic lifting", "orographic precipitation"],
      "def": "The upward forcing of moist air over a mountain barrier, which cools the air by expansion and triggers heavier clouds, rain, or snow on the windward slope.",
      "field": "Meteorology",
      "see": ["atmospheric-river", "rain-shadow", "lapse-rate"],
      "sources": ["cw3e-scripps", "nws-sgx"]
    },
    {
      "id": "atmospheric-river",
      "term": "atmospheric river",
      "aliases": ["Pineapple Express", "AR"],
      "def": "A long, narrow corridor of concentrated water vapor flowing through the lower atmosphere that delivers intense winter rain and mountain runoff when making landfall.",
      "field": "Meteorology",
      "see": ["orographic-lift", "watershed"],
      "sources": ["cw3e-scripps", "nws-sgx"]
    },
    {
      "id": "marine-layer",
      "term": "marine layer",
      "aliases": ["marine stratus", "May Gray", "June Gloom"],
      "def": "A cool, moist layer of ocean air hugging the surface along Southern California's coast, often filled with low clouds or fog and trapped beneath warmer air aloft.",
      "field": "Meteorology",
      "see": ["temperature-inversion", "coastal-eddy", "microclimate"],
      "sources": ["nws-sgx", "nws-lox"]
    },
    {
      "id": "santa-ana-winds",
      "term": "Santa Ana winds",
      "aliases": ["offshore winds", "devil winds"],
      "def": "Strong, hot, extremely dry downslope winds driven from high pressure over the Great Basin through coastal mountain passes toward Southern California's shoreline.",
      "field": "Meteorology",
      "see": ["diurnal-range", "microclimate"],
      "sources": ["nws-sgx", "nws-lox"]
    },
    {
      "id": "lapse-rate",
      "term": "lapse rate",
      "aliases": ["environmental lapse rate", "adiabatic cooling"],
      "def": "The rate at which air temperature decreases with increasing elevation—roughly 3.5°F per 1,000 ft on average—explaining cooler conditions on Santiago Peak.",
      "field": "Atmospheric physics",
      "see": ["orographic-lift", "santiago-peak", "temperature-inversion"],
      "sources": ["open-meteo", "wrcc-dri"]
    },
    {
      "id": "alluvial-plain",
      "term": "alluvial plain",
      "aliases": ["alluvial fan", "coastal plain"],
      "def": "A broad, gently sloping plain built from sand, silt, and gravel deposited by rivers and seasonal floods emerging from surrounding mountains.",
      "field": "Geomorphology",
      "see": ["santa-ana-river", "watershed"],
      "sources": ["oc-watersheds", "usgs-3dep"]
    },
    {
      "id": "santiago-peak",
      "term": "Santiago Peak",
      "aliases": ["Old Saddleback"],
      "def": "The highest point in Orange County and the Santa Ana Mountains at 5,689 ft (1,734 m), rising east of Silverado and Trabuco Canyons.",
      "field": "Geography",
      "see": ["saddleback", "peninsular-ranges", "lapse-rate"],
      "sources": ["usgs-gnis", "usfs-cleveland"]
    },
    {
      "id": "saddleback",
      "term": "Saddleback",
      "aliases": ["Old Saddleback"],
      "def": "The iconic twin-peaked profile of Santiago Peak and Modjeska Peak linked by a prominent high saddle visible across much of Orange County.",
      "field": "Geography",
      "see": ["santiago-peak", "peninsular-ranges"],
      "sources": ["usgs-gnis", "usfs-cleveland"]
    },
    {
      "id": "zcta",
      "term": "ZCTA",
      "aliases": ["ZIP Code Tabulation Area", "ZIP code polygon"],
      "def": "A U.S. Census Bureau polygon approximation of USPS ZIP Code delivery areas built from census blocks so population counts and densities can be mapped.",
      "field": "Demographics / GIS",
      "see": ["population-density"],
      "sources": ["census-zcta"]
    },
    {
      "id": "population-density",
      "term": "population density",
      "aliases": ["people per square mile", "residential density"],
      "def": "The number of residents divided by land area (usually people per square mile), highlighting crowding differences between flat urban grids and open-space canyons.",
      "field": "Demographics",
      "see": ["zcta", "alluvial-plain"],
      "sources": ["census-oc", "census-zcta", "csuf-cdr"]
    },
    {
      "id": "rain-shadow",
      "term": "rain shadow",
      "aliases": ["leeward dry zone"],
      "def": "A drier zone on the sheltered inland side of a mountain range created after passing storms drop most of their moisture while rising up the windward flank.",
      "field": "Meteorology",
      "see": ["orographic-lift", "peninsular-ranges"],
      "sources": ["cw3e-scripps", "wrcc-dri"]
    },
    {
      "id": "temperature-inversion",
      "term": "temperature inversion",
      "aliases": ["marine inversion", "inversion cap"],
      "def": "An atmospheric layer where warmer air sits above cooler surface air, acting like a lid that traps marine stratus, moisture, and pollutants near the ground.",
      "field": "Meteorology",
      "see": ["marine-layer", "lapse-rate", "coastal-eddy"],
      "sources": ["nws-sgx", "nws-lox"]
    },
    {
      "id": "watershed",
      "term": "watershed",
      "aliases": ["drainage basin", "catchment"],
      "def": "A land area bounded by ridgelines where all rainfall and runoff drain toward a common creek, river, wetland, or coastal outlet.",
      "field": "Hydrology",
      "see": ["santa-ana-river", "alluvial-plain", "orographic-lift"],
      "sources": ["oc-watersheds", "usgs-3dep"]
    },
    {
      "id": "peninsular-ranges",
      "term": "Peninsular Ranges",
      "aliases": ["Santa Ana block"],
      "def": "The major northwest-trending batholithic mountain chain extending from the Santa Ana Mountains south through San Diego County and Baja California.",
      "field": "Geology",
      "see": ["santiago-peak", "saddleback"],
      "sources": ["usgs-3dep", "cgs-faults", "usfs-cleveland"]
    },
    {
      "id": "santa-ana-river",
      "term": "Santa Ana River",
      "aliases": ["SAR"],
      "def": "Southern California's largest coastal river, crossing Prado Dam and Santa Ana Canyon before traversing Orange County's alluvial plain to the Pacific Ocean.",
      "field": "Hydrology",
      "see": ["watershed", "alluvial-plain"],
      "sources": ["oc-watersheds"]
    },
    {
      "id": "coastal-eddy",
      "term": "coastal eddy",
      "aliases": ["Catalina eddy"],
      "def": "A counterclockwise low-level wind swirl off the Southern California coast that thickens the marine layer and pushes cool stratus clouds deep inland.",
      "field": "Meteorology",
      "see": ["marine-layer", "temperature-inversion"],
      "sources": ["nws-lox", "nws-sgx"]
    },
    {
      "id": "diurnal-range",
      "term": "diurnal range",
      "aliases": ["daily temperature swing"],
      "def": "The difference between daytime high and nighttime low temperatures—narrow near the ocean and much wider in sheltered inland valleys and canyons.",
      "field": "Climatology",
      "see": ["microclimate", "santa-ana-winds", "marine-layer"],
      "sources": ["wrcc-dri", "open-meteo"]
    },
    {
      "id": "microclimate",
      "term": "microclimate",
      "aliases": ["local climate zone"],
      "def": "Distinct local temperature, wind, fog, and rainfall behavior over a small area caused by elevation, slope aspect, canyons, distance from shore, and urban cover.",
      "field": "Climatology",
      "see": ["marine-layer", "santa-ana-winds", "diurnal-range"],
      "sources": ["nws-sgx", "open-meteo", "wrcc-dri"]
    }
  ],
  "models": [],
  "forUs": [
    {
      "text": "Add a vertical elevation cross-section scrubber from Huntington Beach (0 ft) across Santa Ana and Silverado Canyon to Santiago Peak (5,689 ft) showing live temperature lapse rate and annual rainfall side by side.",
      "action": "Add elevation-rain profile drawer to the OC 3D map"
    },
    {
      "text": "Build a two-mode weather wind toggle comparing Spring Marine Layer onshore stratus flow against Autumn Santa Ana offshore gusts through Santa Ana and Fremont Canyons.",
      "action": "Add Marine Layer vs Santa Ana wind arrows overlay"
    },
    {
      "text": "Render color-ramped ZCTA density prisms distinguishing high-density plain ZIPs (92701, 92703, 92804, 92805) from parkland-diluted edge ZCTAs (92618, 92651, 92676) with tooltip disclaimers for uninhabited land.",
      "action": "Add ZCTA density toggle and hover breakdown card"
    },
    {
      "text": "Layer watershed drainage paths (Santa Ana River, Santiago Creek, Trabuco Creek) with optional post-fire debris-flow caution bands along steep Cleveland National Forest canyons.",
      "action": "Add watershed & canyon runoff overlay to terrain view"
    }
  ],
  "next": [
    {
      "question": "How closely do live Open-Meteo gridded forecasts match local canyon weather stations during peak Santa Ana wind gusts?",
      "why": "Quantifies smoothing error so the 3D wind layer does not under-report hazardous gusts inside Fremont and Silverado Canyons."
    },
    {
      "question": "Which Orange County ZCTAs grew fastest in housing units between 2020 and 2026 relative to flood-zone and wildfire-hazard boundaries?",
      "why": "Tests whether recent infill concentrates safely on flat transit corridors or pushes into higher-risk foothill edges."
    },
    {
      "question": "How much rainfall variation occurs between the wettest El Nino winters and driest drought years on Santiago Peak versus Newport Beach?",
      "why": "Helps scale the map's rain-accumulation slider across both average and extreme atmospheric-river seasons."
    },
    {
      "question": "How does urban heat-island cover across central Santa Ana and Anaheim amplify nighttime lows compared to shaded Irvine villages and Laguna Beach?",
      "why": "Reveals whether pavement and canopy differences reinforce coastal-to-inland microclimate gaps after sunset."
    }
  ],
  "events": [],
  "eras": [],
  "matrix": {
    "scale": "time",
    "group": "era",
    "depth": 3,
    "axis": "down"
  },
  "closing": {
    "summary": "Orange County compresses a mile of mountain relief, opposing coastal and desert wind regimes, a twofold coastal-to-peak rainfall jump, and a 400-fold density spread into roughly 790–799 square miles of land.",
    "consensus": "Federal and state terrain, meteorological, and demographic datasets agree that elevation barriers (Santa Ana Mountains, San Joaquin Hills), Pacific-versus-Great-Basin pressure flips, and flat-plain versus canyon land availability directly explain where rain falls, winds accelerate, and people live.",
    "thesis": "Orange County's geography acts as a unified physical system: the same fault-lifted ridges that turn atmospheric rivers into mountain runoff and channel offshore Santa Ana gusts also confine most of its 3.15–3.18 million residents to a polycentric urban plain framed by steep, low-density watershed buffers."
  }
};
