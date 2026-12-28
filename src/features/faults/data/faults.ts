import type {
  CrustLayer,
  GeoBounds,
  LatLng,
  RuptureScenario,
  SoCalCity,
  SoCalFault,
  WorldXZ,
} from "../types.ts";

/** Regional Southern California bounds framing OC, LA Basin, Inland Empire, Mojave & Salton margin. */
export const SOCAL_BOUNDS: GeoBounds = {
  minLat: 33.25,
  maxLat: 35.85,
  minLng: -119.05,
  maxLng: -115.65,
};

/** World dimensions in Three.js units proportioned to cos(34.2 deg) * dLng vs dLat. */
export const FAULTS_WORLD_WIDTH = 140;
export const FAULTS_WORLD_DEPTH = 128;

/** Maximum subsurface depth rendered in the 3D cutaway block (km). */
export const FAULTS_MAX_DEPTH_KM = 20;

/** Total world vertical span corresponding to 0..20 km depth (~2.7x exaggeration for clarity). */
export const FAULTS_WORLD_DEPTH_SPAN = 24;

export const KM_PER_DEG_LAT = 110.92;
export const KM_PER_DEG_LNG = 92.17; // cos(34.1 deg) * 111.32

/** Convert geographic lat/lng to Three.js world XZ (North = -Z, South = +Z, West = -X, East = +X). */
export function latLngToFaultWorld(lat: number, lng: number): WorldXZ {
  const safeLat = Number.isFinite(lat) ? lat : 33.75;
  const safeLng = Number.isFinite(lng) ? lng : -117.85;
  const u = (safeLng - SOCAL_BOUNDS.minLng) / (SOCAL_BOUNDS.maxLng - SOCAL_BOUNDS.minLng);
  const v = (SOCAL_BOUNDS.maxLat - safeLat) / (SOCAL_BOUNDS.maxLat - SOCAL_BOUNDS.minLat);
  return {
    x: (u - 0.5) * FAULTS_WORLD_WIDTH,
    z: (v - 0.5) * FAULTS_WORLD_DEPTH,
  };
}

/** Exact inverse of latLngToFaultWorld. */
export function faultWorldToLatLng(x: number, z: number): LatLng {
  const safeX = Number.isFinite(x) ? x : 0;
  const safeZ = Number.isFinite(z) ? z : 0;
  const u = safeX / FAULTS_WORLD_WIDTH + 0.5;
  const v = safeZ / FAULTS_WORLD_DEPTH + 0.5;
  return {
    lat: SOCAL_BOUNDS.maxLat - v * (SOCAL_BOUNDS.maxLat - SOCAL_BOUNDS.minLat),
    lng: SOCAL_BOUNDS.minLng + u * (SOCAL_BOUNDS.maxLng - SOCAL_BOUNDS.minLng),
  };
}

/** Convert subsurface depth in km (0 = sea level, 20 = lower seismogenic crust) to negative world Y. */
export function depthKmToWorldY(depthKm: number): number {
  const clamped = Number.isFinite(depthKm)
    ? Math.max(0, Math.min(FAULTS_MAX_DEPTH_KM, depthKm))
    : 0;
  return clamped === 0 ? 0 : -(clamped / FAULTS_MAX_DEPTH_KM) * FAULTS_WORLD_DEPTH_SPAN;
}

/** Approximate km-to-world horizontal unit factor for circular seismic wavefront rings. */
export function kmToWorldHorizontal(km: number): number {
  if (!Number.isFinite(km) || km <= 0) return 0;
  const spanKmX = (SOCAL_BOUNDS.maxLng - SOCAL_BOUNDS.minLng) * KM_PER_DEG_LNG;
  const spanKmZ = (SOCAL_BOUNDS.maxLat - SOCAL_BOUNDS.minLat) * KM_PER_DEG_LAT;
  const avgScale = 0.5 * (FAULTS_WORLD_WIDTH / spanKmX + FAULTS_WORLD_DEPTH / spanKmZ);
  return km * avgScale;
}

/** Offset a lat/lng point by north/east displacements in kilometers. */
export function offsetLatLngByKm(origin: LatLng, northKm: number, eastKm: number): LatLng {
  const n = Number.isFinite(northKm) ? northKm : 0;
  const e = Number.isFinite(eastKm) ? eastKm : 0;
  return {
    lat: origin.lat + n / KM_PER_DEG_LAT,
    lng: origin.lng + e / KM_PER_DEG_LNG,
  };
}

/** Simplified Southern California coastline for crisp 3D reference orientation. */
export const SOCAL_COASTLINE: LatLng[] = [
  { lat: 34.43, lng: -119.05 },
  { lat: 34.27, lng: -118.98 },
  { lat: 34.15, lng: -118.92 },
  { lat: 34.03, lng: -118.78 },
  { lat: 34.01, lng: -118.50 },
  { lat: 33.89, lng: -118.42 },
  { lat: 33.76, lng: -118.41 }, // Palos Verdes Peninsula
  { lat: 33.71, lng: -118.30 },
  { lat: 33.75, lng: -118.19 }, // Long Beach Harbor
  { lat: 33.74, lng: -118.11 }, // Seal Beach
  { lat: 33.66, lng: -118.00 }, // Huntington Beach
  { lat: 33.59, lng: -117.88 }, // Newport Beach
  { lat: 33.54, lng: -117.78 }, // Laguna Beach
  { lat: 33.46, lng: -117.71 }, // Dana Point
  { lat: 33.42, lng: -117.62 }, // San Clemente
  { lat: 33.25, lng: -117.44 }, // Camp Pendleton / Oceanside north
];

/** 0–20 km Southern California crustal rheology layers (alluvial basins -> brittle -> ductile). */
export const CRUST_LAYERS: CrustLayer[] = [
  {
    id: "sediments",
    name: "Alluvial Basin & Marine Sediments",
    minDepthKm: 0,
    maxDepthKm: 4,
    regime: "sediments",
    color: "#856a4e",
    summary:
      "Unconsolidated sand, silt, and Pliocene–Miocene marine fill up to 4–9 km deep beneath downtown LA and central OC. Traps and amplifies seismic S-waves and surface waves.",
  },
  {
    id: "upper_brittle",
    name: "Upper Brittle Crystalline Crust",
    minDepthKm: 4,
    maxDepthKm: 12,
    regime: "brittle",
    color: "#475569",
    summary:
      "Granitic batholith and metamorphic basement rock where elastic strain accumulates over decades to centuries and releases abruptly as shallow earthquakes.",
  },
  {
    id: "lower_brittle",
    name: "Lower Seismogenic Locking Zone",
    minDepthKm: 12,
    maxDepthKm: 16,
    regime: "transition",
    color: "#334155",
    summary:
      "High confining pressure and rising temperature (~250–300°C). Most Southern California fault ruptures nucleate between 6 km and 15 km before terminating near the base of this zone.",
  },
  {
    id: "ductile",
    name: "Brittle–Ductile Transition & Ductile Creep",
    minDepthKm: 16,
    maxDepthKm: 20,
    regime: "ductile",
    color: "#7c2d12",
    summary:
      "Above ~300–350°C, quartz and feldspar flow plastically instead of snapping. Deep fault roots creep continuously, steadily loading the locked brittle crust above.",
  },
];

/** 7 major Southern California & Orange County faults with real USGS / SCEC / CGS parameters. */
export const SOCAL_FAULTS: SoCalFault[] = [
  {
    id: "san-andreas",
    name: "San Andreas Fault (Mojave / Coachella)",
    shortName: "San Andreas",
    kind: "right_lateral_strike_slip",
    kindLabel: "Right-Lateral Strike-Slip",
    color: "#f43f5e",
    slipRateMmYr: 28,
    slipRateRange: "20–35 mm/yr",
    dipDeg: 88,
    dipDirectionDeg: 45,
    topDepthKm: 0,
    bottomDepthKm: 16,
    maxMw: 7.8,
    recurrenceYears: "100–220 yrs",
    lastMajorEvent: "1857 Fort Tejon M7.9 (Mojave); ~1690–1726 (Coachella)",
    summary:
      "California's primary Pacific–North American plate boundary transform fault. Locked for more than 165–300+ years along its Mojave and Coachella segments, storing meters of slip deficit.",
    ocImpact:
      "Located ~65–95 km northeast of central Orange County. A M7.8 ShakeOut rupture sends ~40–60 s of basin-amplified shaking and prolonged surface waves across the LA/OC plain.",
    segments: [
      {
        id: "saf-mojave",
        name: "Mojave Segment",
        trace: [
          { lat: 34.82, lng: -118.88 },
          { lat: 34.67, lng: -118.42 },
          { lat: 34.51, lng: -117.95 },
          { lat: 34.34, lng: -117.55 },
          { lat: 34.23, lng: -117.40 },
        ],
        lengthKm: 140,
        topDepthKm: 0,
        bottomDepthKm: 16,
        maxMw: 7.8,
        slipRateMmYr: 30,
      },
      {
        id: "saf-coachella",
        name: "San Bernardino–Coachella Segment",
        trace: [
          { lat: 34.23, lng: -117.40 },
          { lat: 34.12, lng: -117.16 },
          { lat: 33.97, lng: -116.72 },
          { lat: 33.76, lng: -116.25 },
          { lat: 33.54, lng: -115.93 },
          { lat: 33.36, lng: -115.72 },
        ],
        lengthKm: 185,
        topDepthKm: 0,
        bottomDepthKm: 15,
        maxMw: 7.8,
        slipRateMmYr: 24,
      },
    ],
    sources: [
      {
        label: "USGS UCERF3 Fault Sections",
        org: "USGS",
        url: "https://www.usgs.gov/programs/earthquake-hazards/science/ucerf3-uniform-california-earthquake-rupture-forecast",
      },
      {
        label: "SCEC ShakeOut Scenario",
        org: "SCEC",
        url: "https://www.shakeout.org/scenario/",
      },
    ],
  },
  {
    id: "newport-inglewood",
    name: "Newport–Inglewood Fault Zone",
    shortName: "Newport–Inglewood",
    kind: "right_lateral_strike_slip",
    kindLabel: "Right-Lateral Strike-Slip",
    color: "#fb923c",
    slipRateMmYr: 1.0,
    slipRateRange: "0.5–1.5 mm/yr",
    dipDeg: 85,
    dipDirectionDeg: 55,
    topDepthKm: 0,
    bottomDepthKm: 14,
    maxMw: 7.1,
    recurrenceYears: "1,000–2,000+ yrs",
    lastMajorEvent: "1933 Long Beach M6.4",
    summary:
      "Runs directly beneath coastal West LA, Long Beach, Seal Beach, Huntington Beach, and Newport Beach, forming the uplifted mesas and structural oil traps along the OC shoreline before stepping offshore as the Rose Canyon system.",
    ocImpact:
      "Highest direct coastal hazard for Orange County: severe near-field shaking, coastal bluff instability, and widespread liquefaction potential in sandy delta soils near Seal Beach, Sunset Beach, and Newport Peninsula.",
    segments: [
      {
        id: "ni-north",
        name: "Inglewood–Long Beach Segment",
        trace: [
          { lat: 34.05, lng: -118.41 },
          { lat: 33.96, lng: -118.35 },
          { lat: 33.86, lng: -118.27 },
          { lat: 33.78, lng: -118.17 },
          { lat: 33.74, lng: -118.11 },
        ],
        lengthKm: 45,
        topDepthKm: 0,
        bottomDepthKm: 14,
        maxMw: 6.9,
        slipRateMmYr: 1.0,
      },
      {
        id: "ni-oc",
        name: "Huntington–Newport Offshore Segment",
        trace: [
          { lat: 33.74, lng: -118.11 },
          { lat: 33.66, lng: -118.00 },
          { lat: 33.58, lng: -117.87 },
          { lat: 33.48, lng: -117.75 },
          { lat: 33.34, lng: -117.61 },
        ],
        lengthKm: 66,
        topDepthKm: 0,
        bottomDepthKm: 14,
        maxMw: 7.1,
        slipRateMmYr: 1.1,
      },
    ],
    sources: [
      {
        label: "CGS Alquist-Priolo Fault Zones",
        org: "CGS",
        url: "https://www.conservation.ca.gov/cgs/alquist-priolo",
      },
      {
        label: "USGS 1933 Long Beach M6.4",
        org: "USGS",
        url: "https://earthquake.usgs.gov/earthquakes/eventpage/ci3011343/executive",
      },
    ],
  },
  {
    id: "elsinore",
    name: "Elsinore Fault Zone",
    shortName: "Elsinore",
    kind: "right_lateral_strike_slip",
    kindLabel: "Right-Lateral Strike-Slip",
    color: "#eab308",
    slipRateMmYr: 5.0,
    slipRateRange: "4–6 mm/yr",
    dipDeg: 82,
    dipDirectionDeg: 230,
    topDepthKm: 0,
    bottomDepthKm: 15,
    maxMw: 7.4,
    recurrenceYears: "250–600 yrs",
    lastMajorEvent: "1910 Glen Ivy M6.0 (minor); ~1200–1400 CE full",
    summary:
      "Fastest-slipping fault directly bordering Orange County, slicing along the steep eastern escarpment of the Santa Ana Mountains near Corona, Lake Elsinore, and Temecula. Branches northwest into the Whittier and Chino faults.",
    ocImpact:
      "Generates strong shaking across eastern OC foothills, Corona, Yorba Linda, and Santa Ana Canyon, and feeds regional strain into the Whittier Fault.",
    segments: [
      {
        id: "els-glen-ivy",
        name: "Glen Ivy–Temescal Segment",
        trace: [
          { lat: 33.89, lng: -117.64 },
          { lat: 33.79, lng: -117.52 },
          { lat: 33.67, lng: -117.34 },
          { lat: 33.57, lng: -117.22 },
        ],
        lengthKm: 54,
        topDepthKm: 0,
        bottomDepthKm: 15,
        maxMw: 7.1,
        slipRateMmYr: 5.0,
      },
      {
        id: "els-temecula",
        name: "Temecula–Julian Segment",
        trace: [
          { lat: 33.57, lng: -117.22 },
          { lat: 33.46, lng: -117.09 },
          { lat: 33.32, lng: -116.92 },
        ],
        lengthKm: 42,
        topDepthKm: 0,
        bottomDepthKm: 15,
        maxMw: 7.3,
        slipRateMmYr: 5.2,
      },
    ],
    sources: [
      {
        label: "USGS Quaternary Faults Database",
        org: "USGS",
        url: "https://www.usgs.gov/programs/earthquake-hazards/faults",
      },
      {
        label: "SCEC Southern California Fault Map",
        org: "SCEC",
        url: "https://www.scec.org/",
      },
    ],
  },
  {
    id: "whittier",
    name: "Whittier Fault",
    shortName: "Whittier",
    kind: "strike_slip_oblique",
    kindLabel: "Right-Lateral Oblique",
    color: "#38bdf8",
    slipRateMmYr: 2.5,
    slipRateRange: "2–3 mm/yr",
    dipDeg: 75,
    dipDirectionDeg: 25,
    topDepthKm: 0,
    bottomDepthKm: 14,
    maxMw: 6.9,
    recurrenceYears: "1,000–1,600 yrs",
    lastMajorEvent: "No historic M6.5+; 2008 Chino Hills M5.4 nearby",
    summary:
      "Northwestern branch of the Elsinore Fault running along the steep southern base of the Puente and Chino Hills through Yorba Linda, Brea, La Habra, and Whittier. Carries roughly half of the Elsinore system's slip into the eastern LA Basin.",
    ocImpact:
      "Direct surface-rupture hazard along northern Orange County (Yorba Linda, Brea, La Habra, Fullerton hills) and strong shaking across Anaheim and Santa Ana.",
    segments: [
      {
        id: "whittier-main",
        name: "Puente Hills Margin Segment",
        trace: [
          { lat: 34.03, lng: -118.08 },
          { lat: 33.97, lng: -117.98 },
          { lat: 33.93, lng: -117.89 },
          { lat: 33.89, lng: -117.78 },
          { lat: 33.87, lng: -117.68 },
        ],
        lengthKm: 42,
        topDepthKm: 0,
        bottomDepthKm: 14,
        maxMw: 6.9,
        slipRateMmYr: 2.5,
      },
    ],
    sources: [
      {
        label: "CGS Fault Activity Map",
        org: "CGS",
        url: "https://www.conservation.ca.gov/cgs/maps-data/fault-activity-map",
      },
      {
        label: "USGS Quaternary Faults",
        org: "USGS",
        url: "https://www.usgs.gov/programs/earthquake-hazards/faults",
      },
    ],
  },
  {
    id: "san-jacinto",
    name: "San Jacinto Fault Zone",
    shortName: "San Jacinto",
    kind: "right_lateral_strike_slip",
    kindLabel: "Right-Lateral Strike-Slip",
    color: "#a855f7",
    slipRateMmYr: 12,
    slipRateRange: "10–15 mm/yr",
    dipDeg: 86,
    dipDirectionDeg: 225,
    topDepthKm: 0,
    bottomDepthKm: 16,
    maxMw: 7.4,
    recurrenceYears: "100–250 yrs",
    lastMajorEvent: "1918 San Jacinto M6.8; 1968 Borrego M6.5",
    summary:
      "Most seismically active fault zone in Southern California, accommodating nearly one-third of the plate boundary slip parallel to and just west of the San Andreas through San Bernardino, Riverside, Hemet, and Anza.",
    ocImpact:
      "Produces frequent felt quakes across Orange County. A M7.1–7.4 rupture near San Bernardino sends strong shear waves across the Santa Ana Canyon corridor within ~15–22 seconds.",
    segments: [
      {
        id: "sj-sbv",
        name: "San Bernardino Valley Segment",
        trace: [
          { lat: 34.28, lng: -117.46 },
          { lat: 34.13, lng: -117.34 },
          { lat: 33.99, lng: -117.18 },
          { lat: 33.83, lng: -117.02 },
        ],
        lengthKm: 64,
        topDepthKm: 0,
        bottomDepthKm: 16,
        maxMw: 7.2,
        slipRateMmYr: 12,
      },
      {
        id: "sj-anza",
        name: "San Jacinto Valley–Anza Segment",
        trace: [
          { lat: 33.83, lng: -117.02 },
          { lat: 33.66, lng: -116.82 },
          { lat: 33.48, lng: -116.58 },
          { lat: 33.30, lng: -116.34 },
        ],
        lengthKm: 86,
        topDepthKm: 0,
        bottomDepthKm: 16,
        maxMw: 7.4,
        slipRateMmYr: 12.5,
      },
    ],
    sources: [
      {
        label: "USGS San Jacinto Hazard Overview",
        org: "USGS",
        url: "https://www.usgs.gov/programs/earthquake-hazards/science/ucerf3-uniform-california-earthquake-rupture-forecast",
      },
      {
        label: "SCEC Southern California Faults",
        org: "SCEC",
        url: "https://www.scec.org/",
      },
    ],
  },
  {
    id: "palos-verdes",
    name: "Palos Verdes Fault Zone",
    shortName: "Palos Verdes",
    kind: "reverse_oblique",
    kindLabel: "Right-Lateral Reverse Oblique",
    color: "#2dd4bf",
    slipRateMmYr: 3.0,
    slipRateRange: "2.5–3.5 mm/yr",
    dipDeg: 70,
    dipDirectionDeg: 235,
    topDepthKm: 0,
    bottomDepthKm: 14,
    maxMw: 7.3,
    recurrenceYears: "700–1,200 yrs",
    lastMajorEvent: "Prehistoric Holocene ruptures",
    summary:
      "Major offshore–onshore fault uplifting the Palos Verdes Peninsula and continuing southeast beneath the San Pedro Shelf just off Long Beach, Seal Beach, and Huntington Beach.",
    ocImpact:
      "Close offshore proximity exposes coastal Orange County and the ports of Long Beach/Los Angeles to high peak ground acceleration and submarine landslide / local tsunami hazards.",
    segments: [
      {
        id: "pv-main",
        name: "Santa Monica Bay–San Pedro Shelf",
        trace: [
          { lat: 33.96, lng: -118.55 },
          { lat: 33.83, lng: -118.42 },
          { lat: 33.74, lng: -118.31 },
          { lat: 33.63, lng: -118.18 },
          { lat: 33.48, lng: -118.01 },
        ],
        lengthKm: 74,
        topDepthKm: 0,
        bottomDepthKm: 14,
        maxMw: 7.3,
        slipRateMmYr: 3.0,
      },
    ],
    sources: [
      {
        label: "USGS Offshore Faults (Southern California)",
        org: "USGS",
        url: "https://www.usgs.gov/programs/earthquake-hazards/faults",
      },
      {
        label: "CGS Fault Activity Map",
        org: "CGS",
        url: "https://www.conservation.ca.gov/cgs/maps-data/fault-activity-map",
      },
    ],
  },
  {
    id: "puente-hills",
    name: "Puente Hills Blind Thrust",
    shortName: "Puente Hills",
    kind: "blind_thrust",
    kindLabel: "Blind Thrust (Buried)",
    color: "#ec4899",
    slipRateMmYr: 0.9,
    slipRateRange: "0.4–1.7 mm/yr",
    dipDeg: 27,
    dipDirectionDeg: 18,
    topDepthKm: 3.0,
    bottomDepthKm: 15.0,
    maxMw: 7.5,
    recurrenceYears: "2,000–3,000 yrs",
    lastMajorEvent: "1987 Whittier Narrows M5.9 (partial); ~4 major in 11 kyr",
    summary:
      "Shallowly dipping (~25–30° N) buried reverse fault hidden 3–15 km beneath downtown Los Angeles, Santa Fe Springs, and northern Orange County (Coyote Hills). Does not break the surface, folding sediments into hills above.",
    ocImpact:
      "Widely regarded by USGS/SCEC as one of the highest-loss urban seismic scenarios in the U.S.: extreme vertical shaking directly over the hanging wall across LA, Fullerton, Buena Park, and Anaheim.",
    segments: [
      {
        id: "ph-la",
        name: "Los Angeles Segment",
        trace: [
          { lat: 34.04, lng: -118.36 },
          { lat: 34.02, lng: -118.21 },
          { lat: 33.99, lng: -118.09 },
        ],
        lengthKm: 26,
        topDepthKm: 3.0,
        bottomDepthKm: 15.0,
        maxMw: 7.2,
        slipRateMmYr: 0.7,
      },
      {
        id: "ph-sf-coyote",
        name: "Santa Fe Springs & Coyote Hills Segments",
        trace: [
          { lat: 33.97, lng: -118.09 },
          { lat: 33.93, lng: -117.99 },
          { lat: 33.90, lng: -117.88 },
          { lat: 33.89, lng: -117.80 },
        ],
        lengthKm: 29,
        topDepthKm: 2.8,
        bottomDepthKm: 14.5,
        maxMw: 7.5,
        slipRateMmYr: 1.0,
      },
    ],
    sources: [
      {
        label: "USGS Puente Hills Blind Thrust Study",
        org: "USGS",
        url: "https://pubs.usgs.gov/of/2003/0375/",
      },
      {
        label: "SCEC Community Fault Model",
        org: "SCEC",
        url: "https://www.scec.org/research/cfm",
      },
    ],
  },
];

/** 5 selectable historic & scenario ruptures spanning LA, OC, Mojave, and San Andreas. */
export const RUPTURE_SCENARIOS: RuptureScenario[] = [
  {
    id: "shakeout-78",
    name: "ShakeOut San Andreas",
    year: null,
    kind: "scenario",
    faultId: "san-andreas",
    faultLabel: "San Andreas Fault (Coachella → Mojave)",
    magnitudeMw: 7.8,
    hypocenter: {
      lat: 33.36,
      lng: -115.72,
      depthKm: 10.5,
      label: "Bombay Beach / Salton Sea",
    },
    ruptureTrace: [
      { lat: 33.36, lng: -115.72 },
      { lat: 33.76, lng: -116.25 },
      { lat: 33.97, lng: -116.72 },
      { lat: 34.12, lng: -117.16 },
      { lat: 34.23, lng: -117.40 },
      { lat: 34.51, lng: -117.95 },
      { lat: 34.67, lng: -118.42 },
    ],
    ruptureLengthKm: 300,
    ruptureTopDepthKm: 0,
    ruptureTopSource:
      "Breaks the surface: USGS Open-File Report 2008-1150 (The ShakeOut Scenario), primary surface rupture. https://pubs.usgs.gov/of/2008/1150/",
    durationSec: 110,
    simDurationSec: 95,
    summary:
      "The benchmark USGS/SCEC planning scenario: a M7.8 rupture starting at Bombay Beach races northwest ~300 km along the San Andreas through Cajon Pass to Lake Hughes, channeling long-period waves directly into the LA/OC basins.",
    historicNotes:
      "Models ~30–50 seconds of strong shaking in Los Angeles and Orange County with ~25–35 seconds of P-to-S early warning possible for coastal OC cities.",
    color: "#f43f5e",
    sourceUrl: "https://www.shakeout.org/scenario/",
  },
  {
    id: "puente-hills-75",
    name: "Puente Hills Blind Thrust",
    year: null,
    kind: "scenario",
    faultId: "puente-hills",
    faultLabel: "Puente Hills Blind Thrust",
    magnitudeMw: 7.5,
    hypocenter: {
      lat: 33.94,
      lng: -118.02,
      depthKm: 11.2,
      label: "Beneath Santa Fe Springs / La Mirada",
    },
    ruptureTrace: [
      { lat: 34.04, lng: -118.36 },
      { lat: 33.99, lng: -118.09 },
      { lat: 33.93, lng: -117.99 },
      { lat: 33.89, lng: -117.80 },
    ],
    ruptureLengthKm: 48,
    ruptureTopDepthKm: 3,
    ruptureTopSource:
      "Buried: the top of the Puente Hills thrust on this page's own fault card (3 km).",
    durationSec: 28,
    simDurationSec: 45,
    summary:
      "A shallowly dipping buried thrust rupture beneath downtown LA, Santa Fe Springs, and northern Orange County. Produces severe MMI VIII–IX+ shaking with almost zero S–P warning window for directly overlying cities.",
    historicNotes:
      "Paleoseismic trenches reveal at least four M7.2–7.5 events over the last 11,000 years beneath Coyote Hills and downtown Los Angeles.",
    color: "#ec4899",
    sourceUrl: "https://pubs.usgs.gov/of/2003/0375/",
  },
  {
    id: "long-beach-1933",
    name: "1933 Long Beach",
    year: 1933,
    kind: "historic",
    faultId: "newport-inglewood",
    faultLabel: "Newport–Inglewood Fault Zone",
    magnitudeMw: 6.4,
    hypocenter: {
      lat: 33.62,
      lng: -117.96,
      depthKm: 10.0,
      label: "Offshore Huntington / Newport Beach",
    },
    ruptureTrace: [
      { lat: 33.62, lng: -117.96 },
      { lat: 33.68, lng: -118.03 },
      { lat: 33.74, lng: -118.11 },
      { lat: 33.78, lng: -118.17 },
    ],
    ruptureLengthKm: 24,
    ruptureTopDepthKm: 3,
    ruptureTopSource:
      "Our estimate, not a measurement: Hough & Graves (2020) report no surface rupture, but no published depth to the top was found. https://pubs.usgs.gov/publication/70223191",
    durationSec: 15,
    simDurationSec: 40,
    summary:
      "Nucleated offshore just south of Huntington Beach and ruptured northwest into Seal Beach and Long Beach at 5:54 p.m. on March 10, 1933. Destroyed unreinforced masonry schools and downtown buildings across OC and LA.",
    historicNotes:
      "Directly triggered California's Field Act (1933) mandating seismic-resistant public school construction and modern unreinforced-masonry codes.",
    color: "#fb923c",
    sourceUrl: "https://earthquake.usgs.gov/earthquakes/eventpage/ci3011343/executive",
  },
  {
    id: "northridge-1994",
    name: "1994 Northridge",
    year: 1994,
    kind: "historic",
    faultId: null,
    faultLabel: "Northridge Blind Thrust (Pico/Oak Ridge system)",
    magnitudeMw: 6.7,
    hypocenter: {
      lat: 34.213,
      lng: -118.537,
      depthKm: 18.2,
      label: "Reseda / San Fernando Valley",
    },
    ruptureTrace: [
      { lat: 34.213, lng: -118.537 },
      { lat: 34.27, lng: -118.56 },
      { lat: 34.33, lng: -118.58 },
    ],
    ruptureLengthKm: 18,
    ruptureTopDepthKm: 5,
    ruptureTopSource:
      "Buried: the rupture stopped about 5-6 km down, USGS Open-File Report 96-263. https://pubs.usgs.gov/of/1996/ofr-96-0263/mainshk.htm",
    durationSec: 18,
    simDurationSec: 50,
    summary:
      "Struck on a previously unmapped south-dipping blind thrust at 4:31 a.m. PST on January 17, 1994. Deep 18.2 km nucleation produced extreme vertical accelerations (> 1.0 g in the Valley) and strong shaking felt throughout Orange County.",
    historicNotes:
      "Costliest U.S. earthquake at the time; reshaped modern steel moment-frame welding standards and blind-thrust seismic hazard mapping.",
    color: "#a855f7",
    sourceUrl: "https://earthquake.usgs.gov/earthquakes/eventpage/ci3144585/executive",
  },
  {
    id: "ridgecrest-2019",
    name: "2019 Ridgecrest",
    year: 2019,
    kind: "historic",
    faultId: null,
    faultLabel: "Eastern California Shear Zone (Little Lake / Airport Lake)",
    magnitudeMw: 7.1,
    hypocenter: {
      lat: 35.77,
      lng: -117.599,
      depthKm: 8.0,
      label: "Searles Valley / Naval Air Weapons Station",
    },
    ruptureTrace: [
      { lat: 35.84, lng: -117.66 },
      { lat: 35.77, lng: -117.60 },
      { lat: 35.64, lng: -117.46 },
      { lat: 35.51, lng: -117.34 },
    ],
    ruptureLengthKm: 50,
    ruptureTopDepthKm: 0,
    ruptureTopSource:
      "Broke the surface for about 50 km: DuRoss et al. (2020). https://pubs.usgs.gov/publication/70210864",
    durationSec: 25,
    simDurationSec: 80,
    summary:
      "California's strongest earthquake in 20 years (July 5, 2019), rupturing a complex orthogonal network of faults in the Mojave Desert ~34 hours after an M6.4 foreshock. Long-period rolling waves swayed high-rises across LA and Orange County.",
    historicNotes:
      "Demonstrated how multi-fault ruptures in the Eastern California Shear Zone can transfer stress near the Garlock Fault junction north of the San Andreas.",
    color: "#38bdf8",
    sourceUrl: "https://earthquake.usgs.gov/earthquakes/eventpage/ci38457511/executive",
  },
];

/** Major OC, LA, Inland Empire, and Mojave cities with geotechnical basin vs bedrock amplification. */
export const SOCAL_CITIES: SoCalCity[] = [
  {
    id: "santa-ana",
    name: "Santa Ana",
    region: "Orange County",
    lat: 33.7455,
    lng: -117.8677,
    siteClass: "alluvial_basin",
    amplification: 1.48,
    vs30Ms: 265,
    basinDepthKm: 3.4,
    isPrimaryOc: true,
  },
  {
    id: "anaheim",
    name: "Anaheim",
    region: "Orange County",
    lat: 33.8366,
    lng: -117.9143,
    siteClass: "alluvial_basin",
    amplification: 1.42,
    vs30Ms: 280,
    basinDepthKm: 3.1,
    isPrimaryOc: true,
  },
  {
    id: "irvine",
    name: "Irvine",
    region: "Orange County",
    lat: 33.6846,
    lng: -117.8265,
    siteClass: "stiff_soil",
    amplification: 1.24,
    vs30Ms: 340,
    basinDepthKm: 2.0,
    isPrimaryOc: true,
  },
  {
    id: "huntington-beach",
    name: "Huntington Beach",
    region: "Orange County",
    lat: 33.6595,
    lng: -117.9988,
    siteClass: "alluvial_basin",
    amplification: 1.54,
    vs30Ms: 235,
    basinDepthKm: 3.6,
    isPrimaryOc: true,
  },
  {
    id: "newport-beach",
    name: "Newport Beach",
    region: "Orange County",
    lat: 33.6189,
    lng: -117.9289,
    siteClass: "stiff_soil",
    amplification: 1.32,
    vs30Ms: 305,
    basinDepthKm: 2.5,
    isPrimaryOc: true,
  },
  {
    id: "santiago-peak",
    name: "Santiago Peak",
    region: "Orange County",
    lat: 33.7106,
    lng: -117.5342,
    siteClass: "bedrock",
    amplification: 0.88,
    vs30Ms: 820,
    basinDepthKm: 0.1,
    isPrimaryOc: true,
  },
  {
    id: "yorba-linda",
    name: "Yorba Linda",
    region: "Orange County",
    lat: 33.8886,
    lng: -117.8131,
    siteClass: "stiff_soil",
    amplification: 1.16,
    vs30Ms: 390,
    basinDepthKm: 1.1,
    isPrimaryOc: true,
  },
  {
    id: "downtown-la",
    name: "Downtown LA",
    region: "Los Angeles",
    lat: 34.0522,
    lng: -118.2437,
    siteClass: "alluvial_basin",
    amplification: 1.46,
    vs30Ms: 295,
    basinDepthKm: 4.2,
  },
  {
    id: "long-beach",
    name: "Long Beach",
    region: "Los Angeles",
    lat: 33.7701,
    lng: -118.1937,
    siteClass: "alluvial_basin",
    amplification: 1.58,
    vs30Ms: 225,
    basinDepthKm: 4.8,
  },
  {
    id: "san-bernardino",
    name: "San Bernardino",
    region: "Inland Empire",
    lat: 34.1083,
    lng: -117.2898,
    siteClass: "alluvial_basin",
    amplification: 1.38,
    vs30Ms: 310,
    basinDepthKm: 1.6,
  },
  {
    id: "palm-springs",
    name: "Palm Springs",
    region: "Inland Empire",
    lat: 33.8303,
    lng: -116.5453,
    siteClass: "alluvial_basin",
    amplification: 1.34,
    vs30Ms: 335,
    basinDepthKm: 2.2,
  },
  {
    id: "ridgecrest",
    name: "Ridgecrest",
    region: "Mojave",
    lat: 35.6225,
    lng: -117.6709,
    siteClass: "stiff_soil",
    amplification: 1.14,
    vs30Ms: 410,
    basinDepthKm: 0.9,
  },
];

export function getFaultById(id: string | null | undefined): SoCalFault | undefined {
  if (!id) return undefined;
  return SOCAL_FAULTS.find((f) => f.id === id);
}

export function getScenarioById(id: string | null | undefined): RuptureScenario | undefined {
  if (!id) return undefined;
  return RUPTURE_SCENARIOS.find((s) => s.id === id);
}
