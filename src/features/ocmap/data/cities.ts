import type { OcCity, SourceRef } from "../types.ts";

const CENSUS_2020_SOURCE: SourceRef = {
  label: "2020 Decennial Census & Gazetteer Files",
  org: "U.S. Census Bureau",
  url: "https://data.census.gov/",
  note: "Population counts and land area in square miles for Orange County cities and CDPs.",
};

const ACS_5YR_SOURCE: SourceRef = {
  label: "American Community Survey 5-Year Estimates (Table B19013)",
  org: "U.S. Census Bureau",
  url: "https://data.census.gov/table/ACSDT5Y2023.B19013",
  note: "Median household income benchmarks for municipalities and census-designated places.",
};

const CA_DOF_SOURCE: SourceRef = {
  label: "E-1 Population Estimates for Cities, Counties, and the State",
  org: "California Department of Finance",
  url: "https://dof.ca.gov/forecasting/demographics/estimates-e1/",
  note: "Annual incorporated city population cross-check for Orange County (total ~3.18M).",
};

const USGS_GNIS_SOURCE: SourceRef = {
  label: "Geographic Names Information System (GNIS)",
  org: "U.S. Geological Survey",
  url: "https://www.usgs.gov/tools/geographic-names-information-system-gnis",
  note: "Official coordinates and approximate civic center elevations in feet.",
};

export const OC_CITY_SOURCES: SourceRef[] = [
  CENSUS_2020_SOURCE,
  ACS_5YR_SOURCE,
  CA_DOF_SOURCE,
  USGS_GNIS_SOURCE,
];

const UNINCORPORATED_SOURCES: SourceRef[] = [
  CENSUS_2020_SOURCE,
  ACS_5YR_SOURCE,
  USGS_GNIS_SOURCE,
];

type CitySeed = Omit<OcCity, "densityPerSqMi" | "sources"> & {
  sources?: SourceRef[];
};

function makeCity(seed: CitySeed): OcCity {
  return {
    ...seed,
    densityPerSqMi: Math.round(seed.population / seed.areaSqMi),
    sources:
      seed.sources ??
      (seed.kind === "city" ? OC_CITY_SOURCES : UNINCORPORATED_SOURCES),
  };
}

/**
 * All 34 incorporated cities and 8 major unincorporated communities of
 * Orange County, California (42 real places total), ordered alphabetically
 * within each kind.
 */
export const OC_CITIES: OcCity[] = [
  // ── 34 Incorporated Cities ──────────────────────────────────────────────
  makeCity({
    id: "aliso-viejo",
    name: "Aliso Viejo",
    kind: "city",
    lat: 33.5685,
    lng: -117.7263,
    elevationFt: 420,
    population: 52176,
    areaSqMi: 6.93,
    medianIncomeUsd: 122800,
    zipCodes: ["92656"],
    microclimateZone: "south_foothills",
    summary:
      "Master-planned South County city incorporated in 2001, bordered by Aliso and Wood Canyons Wilderness Park. Its compact residential villages sit along terraced ridges just inland from Laguna Beach.",
    terrainNotes:
      "Perched on elevated marine-terrace ridges of the San Joaquin Hills with marine-layer morning fog spilling through Aliso Canyon.",
  }),
  makeCity({
    id: "anaheim",
    name: "Anaheim",
    kind: "city",
    lat: 33.8366,
    lng: -117.9143,
    elevationFt: 157,
    population: 346799,
    areaSqMi: 50.27,
    medianIncomeUsd: 89400,
    zipCodes: ["92801", "92802", "92804", "92805", "92806", "92807", "92808"],
    microclimateZone: "inland_basin",
    summary:
      "Orange County's most populous city and second-largest by land area, stretching from the central basin up the Santa Ana River corridor into Anaheim Hills. It anchors the region's tourism, sports, and industrial districts.",
    terrainNotes:
      "Flat alluvial plain of the Santa Ana River in the west rising sharply into dry chaparral ridges in Anaheim Hills along the eastern Santa Ana Canyon wind chute.",
  }),
  makeCity({
    id: "brea",
    name: "Brea",
    kind: "city",
    lat: 33.9167,
    lng: -117.9001,
    elevationFt: 361,
    population: 47301,
    areaSqMi: 12.33,
    medianIncomeUsd: 109600,
    zipCodes: ["92821", "92822", "92823"],
    microclimateZone: "north_hills",
    summary:
      "Foothill city along the northern edge of Orange County bordering Los Angeles and San Bernardino counties. Evolved from early citrus and oil fields into a major retail, corporate, and suburban center.",
    terrainNotes:
      "Nestled against the southern flank of the Puente Hills and Chino Hills with Carbon Canyon funneling warm Santa Ana gusts.",
  }),
  makeCity({
    id: "buena-park",
    name: "Buena Park",
    kind: "city",
    lat: 33.8675,
    lng: -117.9981,
    elevationFt: 75,
    population: 83972,
    areaSqMi: 10.55,
    medianIncomeUsd: 89800,
    zipCodes: ["90620", "90621"],
    microclimateZone: "inland_basin",
    summary:
      "Northwest Orange County crossroads known for its entertainment corridor along Beach Boulevard and dense suburban neighborhoods. Serves as a gateway linking the county to southeast Los Angeles.",
    terrainNotes:
      "Broad, nearly level coastal-basin alluvial plain between Coyote Creek and the San Gabriel River floodplain, allowing afternoon sea breezes to moderate summer heat.",
  }),
  makeCity({
    id: "costa-mesa",
    name: "Costa Mesa",
    kind: "city",
    lat: 33.6411,
    lng: -117.9187,
    elevationFt: 98,
    population: 112178,
    areaSqMi: 15.65,
    medianIncomeUsd: 104300,
    zipCodes: ["92626", "92627"],
    microclimateZone: "coast",
    summary:
      "Cultural and commercial hub immediately inland from Newport Beach, spanning South Coast Plaza to Westside surf and design districts. It blends dense urban retail with established residential grids.",
    terrainNotes:
      "Elevated flat coastal mesa above the Santa Ana River mouth and Upper Newport Bay bluffs, catching consistent onshore marine airflow.",
  }),
  makeCity({
    id: "cypress",
    name: "Cypress",
    kind: "city",
    lat: 33.8169,
    lng: -118.0373,
    elevationFt: 39,
    population: 50149,
    areaSqMi: 6.58,
    medianIncomeUsd: 109400,
    zipCodes: ["90630"],
    microclimateZone: "inland_basin",
    summary:
      "Compact suburban city in west-central Orange County with strong residential stability, corporate campuses, and Cypress College. Formerly known for dairy farms before mid-century suburban growth.",
    terrainNotes:
      "Low-lying western coastal plain with minimal slope and sandy-loam soils, regularly transitioning from coastal morning stratus to sunny afternoons.",
  }),
  makeCity({
    id: "dana-point",
    name: "Dana Point",
    kind: "city",
    lat: 33.467,
    lng: -117.6981,
    elevationFt: 144,
    population: 33118,
    areaSqMi: 6.5,
    medianIncomeUsd: 117900,
    zipCodes: ["92624", "92629"],
    microclimateZone: "coast",
    summary:
      "Harbor city anchored by dramatic coastal headlands, Doheny State Beach, and the San Juan Creek outflow. Popular for sailing, whale watching, and bluff-top neighborhoods.",
    terrainNotes:
      "Steep sandstone headlands and wave-cut marine terraces dropping abruptly to pocket beaches and a sheltered harbor basin.",
  }),
  makeCity({
    id: "fountain-valley",
    name: "Fountain Valley",
    kind: "city",
    lat: 33.709,
    lng: -117.9544,
    elevationFt: 33,
    population: 57055,
    areaSqMi: 9.02,
    medianIncomeUsd: 104900,
    zipCodes: ["92708"],
    microclimateZone: "coast",
    summary:
      "Planned residential city west of the Santa Ana River, named for the historically high artesian water table beneath its former farmland. Anchored by Mile Square Regional Park.",
    terrainNotes:
      "Exceptionally flat lower Santa Ana River floodplain less than five miles inland, moderating extremes with steady afternoon ocean breezes.",
  }),
  makeCity({
    id: "fullerton",
    name: "Fullerton",
    kind: "city",
    lat: 33.8704,
    lng: -117.9242,
    elevationFt: 164,
    population: 143720,
    areaSqMi: 22.35,
    medianIncomeUsd: 97600,
    zipCodes: ["92831", "92832", "92833", "92835"],
    microclimateZone: "north_hills",
    summary:
      "Historic North County university city hosting Cal State Fullerton, a walkable downtown rail district, and leafy mid-century neighborhoods. It bridges flat basin commerce with wooded Coyote Hills estates.",
    terrainNotes:
      "Lower plain rises northward across the Coyote Hills anticline toward 600-foot ridgelines, creating cooler overnight drainage into valley pockets.",
  }),
  makeCity({
    id: "garden-grove",
    name: "Garden Grove",
    kind: "city",
    lat: 33.7743,
    lng: -117.938,
    elevationFt: 89,
    population: 171976,
    areaSqMi: 17.98,
    medianIncomeUsd: 86500,
    zipCodes: ["92840", "92841", "92843", "92844", "92845"],
    microclimateZone: "inland_basin",
    summary:
      "Densely populated central Orange County city bisected by the Garden Grove Freeway (SR-22), home to vibrant Vietnamese- and Korean-American commercial corridors. Largely built out with single-family grids and mid-rise apartments.",
    terrainNotes:
      "Level central alluvial fan sloping gently southwest toward the Pacific, trapping daytime warmth inland when the sea breeze weakens.",
  }),
  makeCity({
    id: "huntington-beach",
    name: "Huntington Beach",
    kind: "city",
    lat: 33.6595,
    lng: -117.9988,
    elevationFt: 39,
    population: 198794,
    areaSqMi: 27.0,
    medianIncomeUsd: 113200,
    zipCodes: ["92646", "92647", "92648", "92649"],
    microclimateZone: "coast",
    summary:
      "Major coastal city renowned for nearly ten miles of wide sandy shoreline, Bolsa Chica Ecological Reserve, and its iconic ocean pier. Fourth most populous municipality in Orange County.",
    terrainNotes:
      "Low barrier-beach plains and tidal salt marshes separated by elevated coastal mesas such as Huntington Mesa and Bolsa Chica Mesa.",
  }),
  makeCity({
    id: "irvine",
    name: "Irvine",
    kind: "city",
    lat: 33.6846,
    lng: -117.8265,
    elevationFt: 56,
    population: 307656,
    areaSqMi: 65.61,
    medianIncomeUsd: 129600,
    zipCodes: [
      "92602",
      "92603",
      "92604",
      "92606",
      "92612",
      "92614",
      "92617",
      "92618",
      "92620",
    ],
    microclimateZone: "inland_basin",
    summary:
      "Largest city by land area in Orange County and a leading master-planned employment, technology, and university hub anchored by UC Irvine. Extends from the San Joaquin Marsh to Loma Ridge.",
    terrainNotes:
      "Occupies the broad Tustin Plain floor flanked by the San Joaquin Hills to the southwest and Loma Ridge foothills to the northeast, producing notable microclimate swings across neighborhoods.",
  }),
  makeCity({
    id: "la-habra",
    name: "La Habra",
    kind: "city",
    lat: 33.9319,
    lng: -117.9461,
    elevationFt: 299,
    population: 63093,
    areaSqMi: 7.38,
    medianIncomeUsd: 92400,
    zipCodes: ["90631"],
    microclimateZone: "north_hills",
    summary:
      "Orange County's northernmost city, tucked against the Puente Hills along the Los Angeles County line. Known for tight-knit neighborhoods, historic avocado heritage, and regional shopping along Imperial Highway.",
    terrainNotes:
      "Gentle south-facing valley floor rising directly onto the Puente Hills fault scarp, experiencing hotter summer afternoons and brisk canyon winds.",
  }),
  makeCity({
    id: "la-palma",
    name: "La Palma",
    kind: "city",
    lat: 33.8464,
    lng: -118.0467,
    elevationFt: 46,
    population: 15589,
    areaSqMi: 1.82,
    medianIncomeUsd: 112600,
    zipCodes: ["90623"],
    microclimateZone: "inland_basin",
    summary:
      "Smallest incorporated city in Orange County by land area, situated in the northwest corner beside Cerritos and Buena Park. High-density suburban residential tracts surround a compact business center.",
    terrainNotes:
      "Nearly flat western basin terrain along Coyote Creek with minimal elevation relief and mild coastal-influenced nights.",
  }),
  makeCity({
    id: "laguna-beach",
    name: "Laguna Beach",
    kind: "city",
    lat: 33.5427,
    lng: -117.7854,
    elevationFt: 20,
    population: 23032,
    areaSqMi: 8.85,
    medianIncomeUsd: 141300,
    zipCodes: ["92651"],
    microclimateZone: "coast",
    summary:
      "Scenic coastal arts colony tucked between steep canyon walls and seven miles of coves, sea caves, and tidepools. Protected greenbelt open space isolates the city from adjacent inland sprawl.",
    terrainNotes:
      "Dramatic San Joaquin Hills drop straight into rocky coves; steep Laguna Canyon channels cool marine fog inward and concentrates runoff during winter storms.",
  }),
  makeCity({
    id: "laguna-hills",
    name: "Laguna Hills",
    kind: "city",
    lat: 33.5997,
    lng: -117.6995,
    elevationFt: 381,
    population: 31315,
    areaSqMi: 6.67,
    medianIncomeUsd: 120800,
    zipCodes: ["92653", "92637"],
    microclimateZone: "south_foothills",
    summary:
      "Rolling hillside community in the Saddleback Valley corridor centered on I-5 and El Toro Road. Features established residential tracts, equestrian pockets, and regional medical centers.",
    terrainNotes:
      "Dissected sandstone hills and arroyos along the western flank of the Saddleback Valley, warmer inland than neighboring Laguna Beach.",
  }),
  makeCity({
    id: "laguna-niguel",
    name: "Laguna Niguel",
    kind: "city",
    lat: 33.5225,
    lng: -117.7076,
    elevationFt: 410,
    population: 64355,
    areaSqMi: 14.86,
    medianIncomeUsd: 125100,
    zipCodes: ["92677"],
    microclimateZone: "south_foothills",
    summary:
      "Hilly master-planned city overlooking the Pacific coast north of Dana Point, with over a third of its area preserved as open space and regional parks.",
    terrainNotes:
      "High rolling coastal ridges separated by deep canyons such as Salt Creek, giving hilltop homes sweeping ocean views and cooler breezes.",
  }),
  makeCity({
    id: "laguna-woods",
    name: "Laguna Woods",
    kind: "city",
    lat: 33.6103,
    lng: -117.7253,
    elevationFt: 381,
    population: 17644,
    areaSqMi: 3.15,
    medianIncomeUsd: 59500,
    zipCodes: ["92637"],
    microclimateZone: "south_foothills",
    summary:
      "Compact South County city formed primarily around Laguna Woods Village, one of California's largest active-adult retirement communities. Notable for high civic participation and greenbelt trails.",
    terrainNotes:
      "Gently undulating foothill benches along Aliso Creek bordered by open hills that experience bright sunny afternoons and moderate marine influence.",
  }),
  makeCity({
    id: "lake-forest",
    name: "Lake Forest",
    kind: "city",
    lat: 33.6469,
    lng: -117.6892,
    elevationFt: 489,
    population: 85858,
    areaSqMi: 16.77,
    medianIncomeUsd: 118400,
    zipCodes: ["92630", "92610"],
    microclimateZone: "south_foothills",
    summary:
      "Major Saddleback Valley city stretching from the I-5 commercial corridor northeast to Foothill Ranch along the Santa Ana Mountain fringe. Combines man-made lakes, business parks, and hillside tracts.",
    terrainNotes:
      "Rises steadily from valley floor terraces toward Whiting Ranch badlands and sandstone canyons, increasing daytime heat and wildfire-wind exposure.",
  }),
  makeCity({
    id: "los-alamitos",
    name: "Los Alamitos",
    kind: "city",
    lat: 33.8031,
    lng: -118.0726,
    elevationFt: 23,
    population: 11779,
    areaSqMi: 4.05,
    medianIncomeUsd: 108700,
    zipCodes: ["90720"],
    microclimateZone: "coast",
    summary:
      "Small northwest city bordering Long Beach, home to the Joint Forces Training Base and Los Alamitos Race Course. Known for top-rated local schools shared with neighboring Rossmoor.",
    terrainNotes:
      "Low-lying western alluvial plain near the San Gabriel River channel with frequent overnight marine stratus and mild temperatures year-round.",
  }),
  makeCity({
    id: "mission-viejo",
    name: "Mission Viejo",
    kind: "city",
    lat: 33.5969,
    lng: -117.6582,
    elevationFt: 564,
    population: 93653,
    areaSqMi: 17.74,
    medianIncomeUsd: 121900,
    zipCodes: ["92691", "92692"],
    microclimateZone: "south_foothills",
    summary:
      "One of the largest master-planned suburban cities in the United States, curved around Lake Mission Viejo and Oso Creek greenbelts in the heart of Saddleback Valley.",
    terrainNotes:
      "Undulating valley-and-ridge terrain rising toward Santiago Peak's western foothills, producing warm dry summer afternoons and crisp clear mornings.",
  }),
  makeCity({
    id: "newport-beach",
    name: "Newport Beach",
    kind: "city",
    lat: 33.6189,
    lng: -117.9298,
    elevationFt: 10,
    population: 85227,
    areaSqMi: 23.79,
    medianIncomeUsd: 152400,
    zipCodes: ["92660", "92661", "92662", "92663", "92657"],
    microclimateZone: "coast",
    summary:
      "Affluent harbor and beachfront city encompassing Balboa Peninsula, Corona del Mar, Newport Coast, and one of the largest recreational boat harbors on the West Coast.",
    terrainNotes:
      "Sandspit barrier peninsula and tidal bay ringed by steep marine bluffs rising into the San Joaquin Hills at Newport Coast.",
  }),
  makeCity({
    id: "orange",
    name: "Orange",
    kind: "city",
    lat: 33.7878,
    lng: -117.8531,
    elevationFt: 194,
    population: 139887,
    areaSqMi: 25.67,
    medianIncomeUsd: 106800,
    zipCodes: ["92865", "92866", "92867", "92868", "92869"],
    microclimateZone: "inland_basin",
    summary:
      "Historic central city famous for its preserved Old Towne Plaza and Chapman University, extending east across Santiago Creek into foothill communities near Irvine Lake.",
    terrainNotes:
      "Central alluvial basin around Old Towne transitions eastward across rocky Santiago Creek terraces into the rugged Santa Ana foothills.",
  }),
  makeCity({
    id: "placentia",
    name: "Placentia",
    kind: "city",
    lat: 33.8722,
    lng: -117.8703,
    elevationFt: 272,
    population: 51233,
    areaSqMi: 6.62,
    medianIncomeUsd: 109100,
    zipCodes: ["92870"],
    microclimateZone: "north_hills",
    summary:
      "Quiet North County bedroom community tucked between Fullerton, Anaheim, and Yorba Linda with roots in Valencia orange groves. Features a compact historic Old Town rail corridor.",
    terrainNotes:
      "Sloping bench north of the Santa Ana River floodplain that sits warmer and drier than coastal zones during inland high-pressure spells.",
  }),
  makeCity({
    id: "rancho-santa-margarita",
    name: "Rancho Santa Margarita",
    kind: "city",
    lat: 33.6409,
    lng: -117.6031,
    elevationFt: 948,
    population: 47949,
    areaSqMi: 12.96,
    medianIncomeUsd: 127800,
    zipCodes: ["92688"],
    microclimateZone: "south_foothills",
    summary:
      "High-elevation master-planned city at the eastern edge of suburban Orange County, built around Lago Santa Margarita with direct views of Saddleback's peaks.",
    terrainNotes:
      "Sits on the Plano Trabuco alluvial mesa nearly 1,000 feet above sea level against the steep Santa Ana Mountain front, with strong diurnal swings and intense Santa Ana winds.",
  }),
  makeCity({
    id: "san-clemente",
    name: "San Clemente",
    kind: "city",
    lat: 33.427,
    lng: -117.612,
    elevationFt: 233,
    population: 64293,
    areaSqMi: 18.55,
    medianIncomeUsd: 127200,
    zipCodes: ["92672", "92673"],
    microclimateZone: "coast",
    summary:
      "Orange County's southernmost city, known as the 'Spanish Village by the Sea' for its red-tile coastal architecture, world-class surf breaks at Trestles, and bluff-top trails.",
    terrainNotes:
      "Steep eroded coastal bluffs and canyon arroyos meeting narrow surf-carved beaches, bordered inland by dry chaparral hills.",
  }),
  makeCity({
    id: "san-juan-capistrano",
    name: "San Juan Capistrano",
    kind: "city",
    lat: 33.5017,
    lng: -117.6626,
    elevationFt: 121,
    population: 35119,
    areaSqMi: 14.28,
    medianIncomeUsd: 109400,
    zipCodes: ["92675"],
    microclimateZone: "south_foothills",
    summary:
      "Historic mission town founded around Mission San Juan Capistrano in 1776, retaining equestrian estates, Los Rios Historic District, and Amtrak/Metrolink rail service.",
    terrainNotes:
      "Broad confluence valley of San Juan and Trabuco Creeks framed by rounded coastal hills, funneling marine cooling inland through the river gap.",
  }),
  makeCity({
    id: "santa-ana",
    name: "Santa Ana",
    kind: "city",
    lat: 33.7455,
    lng: -117.8677,
    elevationFt: 115,
    population: 310227,
    areaSqMi: 27.27,
    medianIncomeUsd: 82400,
    zipCodes: ["92701", "92703", "92704", "92705", "92706", "92707"],
    microclimateZone: "inland_basin",
    summary:
      "County seat and geographic heart of Orange County, ranking among the densest mid-sized cities in California. Anchored by its historic downtown civic center, arts district, and transit corridors.",
    terrainNotes:
      "Flat central basin alluvial plain east of the Santa Ana River; dense urban streetscape produces a modest heat-island effect on calm summer evenings.",
  }),
  makeCity({
    id: "seal-beach",
    name: "Seal Beach",
    kind: "city",
    lat: 33.7414,
    lng: -118.1048,
    elevationFt: 13,
    population: 25242,
    areaSqMi: 11.29,
    medianIncomeUsd: 78600,
    zipCodes: ["90740"],
    microclimateZone: "coast",
    summary:
      "Northernmost coastal city in Orange County, comprising Old Town beachfront, the Leisure World senior community, and the Naval Weapons Station encompassing Seal Beach National Wildlife Refuge.",
    terrainNotes:
      "Low coastal beach and estuarine marshland bordering the San Gabriel River mouth, directly exposed to Pacific swell and cool marine layer.",
  }),
  makeCity({
    id: "stanton",
    name: "Stanton",
    kind: "city",
    lat: 33.8025,
    lng: -117.9931,
    elevationFt: 66,
    population: 37949,
    areaSqMi: 3.1,
    medianIncomeUsd: 74900,
    zipCodes: ["90680"],
    microclimateZone: "inland_basin",
    summary:
      "Compact, densely populated west-central city positioned along Beach Boulevard between Anaheim, Cypress, and Garden Grove. Experiencing steady mixed-use infill and park redevelopment.",
    terrainNotes:
      "Uniformly flat basin terrain with paved urban drainage channels and minimal vertical relief.",
  }),
  makeCity({
    id: "tustin",
    name: "Tustin",
    kind: "city",
    lat: 33.7458,
    lng: -117.8262,
    elevationFt: 138,
    population: 80268,
    areaSqMi: 11.08,
    medianIncomeUsd: 97800,
    zipCodes: ["92780", "92782"],
    microclimateZone: "inland_basin",
    summary:
      "Central city known for its historic Old Town core and the massive blimp hangars of the former Marine Corps Air Station Tustin, now redeveloping as Tustin Legacy.",
    terrainNotes:
      "Level fertile Tustin Plain rising gently toward Peters Canyon and Loma Ridge at its northeastern edge.",
  }),
  makeCity({
    id: "villa-park",
    name: "Villa Park",
    kind: "city",
    lat: 33.8145,
    lng: -117.8131,
    elevationFt: 341,
    population: 5831,
    areaSqMi: 2.08,
    medianIncomeUsd: 211500,
    zipCodes: ["92861"],
    microclimateZone: "inland_basin",
    summary:
      "Orange County's least populous incorporated city, completely surrounded by the City of Orange. Preserves semi-rural large-lot estates and a small central town plaza.",
    terrainNotes:
      "Gently rolling bench above Santiago Creek and the central basin, enjoying clear foothill skies and warmer daytime highs than coastal towns.",
  }),
  makeCity({
    id: "westminster",
    name: "Westminster",
    kind: "city",
    lat: 33.7513,
    lng: -117.994,
    elevationFt: 39,
    population: 90911,
    areaSqMi: 10.05,
    medianIncomeUsd: 83600,
    zipCodes: ["92683"],
    microclimateZone: "inland_basin",
    summary:
      "West-central city internationally recognized as home to Little Saigon, the largest Vietnamese-American cultural and commercial district outside Vietnam.",
    terrainNotes:
      "Flat low-elevation coastal plain just inland of Huntington Beach and Seal Beach, receiving reliable afternoon ocean breezes.",
  }),
  makeCity({
    id: "yorba-linda",
    name: "Yorba Linda",
    kind: "city",
    lat: 33.8886,
    lng: -117.8131,
    elevationFt: 381,
    population: 65237,
    areaSqMi: 19.48,
    medianIncomeUsd: 147900,
    zipCodes: ["92886", "92887"],
    microclimateZone: "north_hills",
    summary:
      "Affluent suburban and equestrian foothill city known as the 'Land of Gracious Living' and birthplace of Richard Nixon. Extends into Chino Hills State Park open space.",
    terrainNotes:
      "Steep south-facing slopes above Santa Ana Canyon where dry desert air accelerates into strong Santa Ana wind events each autumn.",
  }),

  // ── 8 Major Unincorporated Communities ──────────────────────────────────
  makeCity({
    id: "north-tustin",
    name: "North Tustin",
    kind: "unincorporated",
    lat: 33.7634,
    lng: -117.7987,
    elevationFt: 259,
    population: 25718,
    areaSqMi: 6.58,
    medianIncomeUsd: 177400,
    zipCodes: ["92705"],
    microclimateZone: "inland_basin",
    summary:
      "Largest unincorporated community in Orange County by population, nestled between Tustin, Orange, and Peters Canyon with spacious ranch-style estates and mature tree canopy.",
    terrainNotes:
      "Rolling foothill apron along Peters Canyon Wash rising toward Red Hill and Panorama Heights, sheltered from direct coastal fog.",
  }),
  makeCity({
    id: "ladera-ranch",
    name: "Ladera Ranch",
    kind: "unincorporated",
    lat: 33.5494,
    lng: -117.6416,
    elevationFt: 446,
    population: 26170,
    areaSqMi: 4.95,
    medianIncomeUsd: 162300,
    zipCodes: ["92694"],
    microclimateZone: "south_foothills",
    summary:
      "Master-planned South County community built in the early 2000s south of Mission Viejo, characterized by village greens, extensive trail systems, and family-oriented neighborhoods.",
    terrainNotes:
      "Sits on sculpted sandstone ridges flanking Oso and San Juan Creek valleys with warm sunny days and occasional ocean breeze through the valley gap.",
  }),
  makeCity({
    id: "coto-de-caza",
    name: "Coto de Caza",
    kind: "unincorporated",
    lat: 33.5973,
    lng: -117.588,
    elevationFt: 705,
    population: 14710,
    areaSqMi: 7.8,
    medianIncomeUsd: 241800,
    zipCodes: ["92679"],
    microclimateZone: "south_foothills",
    summary:
      "Gated equestrian and golf community tucked inside a secluded valley east of Mission Viejo and south of Rancho Santa Margarita. Among Orange County's highest-income communities.",
    terrainNotes:
      "Enclosed inland valley ringed by oak-studded foothills and Riley Wilderness Park, producing noticeably hotter summers and colder winter mornings than the coast.",
  }),
  makeCity({
    id: "rancho-mission-viejo",
    name: "Rancho Mission Viejo",
    kind: "unincorporated",
    lat: 33.5284,
    lng: -117.5968,
    elevationFt: 415,
    population: 10800,
    areaSqMi: 9.2,
    medianIncomeUsd: 148500,
    zipCodes: ["92694"],
    microclimateZone: "south_foothills",
    summary:
      "Fast-growing master-planned ranch community unfolding along Ortega Highway east of San Juan Capistrano, balancing new villages like Sendero and Esencia with vast open-space reserves.",
    terrainNotes:
      "Broad coastal-sage ridges overlooking the San Juan Creek riparian corridor; bridges inland Santa Ana foothills with marine air entering along SR-74.",
  }),
  makeCity({
    id: "rossmoor",
    name: "Rossmoor",
    kind: "unincorporated",
    lat: 33.7889,
    lng: -118.0812,
    elevationFt: 16,
    population: 10625,
    areaSqMi: 1.56,
    medianIncomeUsd: 204600,
    zipCodes: ["90720"],
    microclimateZone: "coast",
    summary:
      "Cohesive, tree-lined residential enclave in northwest Orange County bordered by Los Alamitos and Seal Beach, renowned for mid-century architecture and its signature red-brick perimeter wall.",
    terrainNotes:
      "Flat low-lying alluvial plain less than three miles from the ocean near the San Gabriel River channel, enjoying cool marine-moderated temperatures.",
  }),
  makeCity({
    id: "midway-city",
    name: "Midway City",
    kind: "unincorporated",
    lat: 33.7445,
    lng: -117.9881,
    elevationFt: 43,
    population: 8485,
    areaSqMi: 0.61,
    medianIncomeUsd: 79200,
    zipCodes: ["92655"],
    microclimateZone: "inland_basin",
    summary:
      "Compact, densely settled unincorporated pocket surrounded by Westminster and adjacent to Huntington Beach, historically named for sitting halfway between Santa Ana and Long Beach.",
    terrainNotes:
      "Level coastal-basin terrain with sandy soils and steady afternoon sea breezes drifting inland off Huntington Beach.",
  }),
  makeCity({
    id: "silverado-modjeska",
    name: "Silverado / Modjeska",
    kind: "unincorporated",
    lat: 33.7464,
    lng: -117.6384,
    elevationFt: 1089,
    population: 2050,
    areaSqMi: 7.45,
    medianIncomeUsd: 132400,
    zipCodes: ["92676"],
    microclimateZone: "santa_ana_mountains",
    summary:
      "Rural canyon communities tucked deep inside the Cleveland National Forest beneath Santiago Peak and Modjeska Peak, preserving historic cabins, oak groves, and quiet mountain character.",
    terrainNotes:
      "Steep V-shaped mountain canyons with dramatic orographic rainfall during Pacific storms, cool shady creek bottoms, and elevated wildfire exposure in Santa Ana winds.",
  }),
  makeCity({
    id: "trabuco-canyon",
    name: "Trabuco Canyon",
    kind: "unincorporated",
    lat: 33.6662,
    lng: -117.5892,
    elevationFt: 991,
    population: 1150,
    areaSqMi: 7.28,
    medianIncomeUsd: 158700,
    zipCodes: ["92679", "92678"],
    microclimateZone: "santa_ana_mountains",
    summary:
      "Semi-rural mountain foothill community lining Trabuco Creek along the western flank of the Santa Ana Mountains, gateway to Holy Jim Canyon and Saddleback trailheads.",
    terrainNotes:
      "Sycamore-lined alluvial canyon floor flanked by steep chaparral walls below Santiago Peak, amplifying both winter storm runoff and down-canyon dry winds.",
  }),
];

/** Exact 34 incorporated cities of Orange County (excluding unincorporated communities). */
export const OC_INCORPORATED_CITIES: OcCity[] = OC_CITIES.filter(
  (place) => place.kind === "city",
);

/** Combined population of all 42 cities and unincorporated communities in this dataset. */
export const OC_COUNTY_TOTAL_POPULATION: number = OC_CITIES.reduce(
  (sum, place) => sum + place.population,
  0,
);

const CITY_BY_ID: ReadonlyMap<string, OcCity> = new Map(
  OC_CITIES.map((place) => [place.id, place]),
);

const POPULATION_RANK_BY_ID: ReadonlyMap<string, number> = new Map(
  [...OC_CITIES]
    .sort((a, b) => b.population - a.population)
    .map((place, index) => [place.id, index + 1]),
);

export function getCityById(id: string): OcCity | undefined {
  return CITY_BY_ID.get(id);
}

/** 1-indexed population rank among all 42 OC_CITIES (returns 0 if id is unknown). */
export function getCityPopulationRank(id: string): number {
  return POPULATION_RANK_BY_ID.get(id) ?? 0;
}

const EARTH_RADIUS_MI = 3958.7613;
const DEG_TO_RAD = Math.PI / 180;

function haversineDistanceMi(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const dLat = (lat2 - lat1) * DEG_TO_RAD;
  const dLng = (lng2 - lng1) * DEG_TO_RAD;
  const rLat1 = lat1 * DEG_TO_RAD;
  const rLat2 = lat2 * DEG_TO_RAD;
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat + Math.cos(rLat1) * Math.cos(rLat2) * sinLng * sinLng;
  return 2 * EARTH_RADIUS_MI * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Returns the nearest Orange County city or community to the given lat/lng. */
export function findNearestCity(lat: number, lng: number): OcCity {
  const fallback = OC_CITIES[0];
  if (!fallback) {
    throw new Error("OC_CITIES must contain at least one entry.");
  }

  let bestCity: OcCity = fallback;
  let bestDist = haversineDistanceMi(lat, lng, fallback.lat, fallback.lng);

  for (let i = 1; i < OC_CITIES.length; i++) {
    const candidate = OC_CITIES[i];
    if (!candidate) continue;
    const dist = haversineDistanceMi(lat, lng, candidate.lat, candidate.lng);
    if (dist < bestDist) {
      bestDist = dist;
      bestCity = candidate;
    }
  }

  return bestCity;
}
