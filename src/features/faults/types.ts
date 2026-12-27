export type FaultKind =
  | "right_lateral_strike_slip"
  | "blind_thrust"
  | "reverse_oblique"
  | "strike_slip_oblique";

export type SiteClass = "bedrock" | "stiff_soil" | "alluvial_basin";

export type FaultCameraPresetId =
  | "socal_overview"
  | "oc_cutaway"
  | "puente_hills_slice"
  | "san_andreas_mojave"
  | "top_down";

export interface LatLng {
  lat: number;
  lng: number;
}

export interface WorldXZ {
  x: number;
  z: number;
}

export interface GeoBounds {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
}

export interface FaultSourceRef {
  label: string;
  org: string;
  url: string;
}

export interface FaultSegment {
  id: string;
  name: string;
  /** Surface or projected-top trace coordinates ordered roughly NW -> SE (or W -> E). */
  trace: LatLng[];
  lengthKm: number;
  topDepthKm: number;
  bottomDepthKm: number;
  maxMw: number;
  slipRateMmYr: number;
}

export interface SoCalFault {
  id: string;
  name: string;
  shortName: string;
  kind: FaultKind;
  kindLabel: string;
  /** Accent hex color for 3D dipping ribbon and UI badges. */
  color: string;
  /** USGS / SCEC consensus slip rate range (mm/yr). */
  slipRateMmYr: number;
  slipRateRange: string;
  /** Average fault-plane dip angle in degrees (90 = vertical, < 90 = dipping). */
  dipDeg: number;
  /** Compass azimuth (degrees clockwise from North) toward which the fault dips down. */
  dipDirectionDeg: number;
  /** Uppermost rupture depth (0 for surface-breaking, > 0 for blind thrusts). */
  topDepthKm: number;
  /** Seismogenic locking depth base in km (typically 12–20 km in SoCal). */
  bottomDepthKm: number;
  /** Representative maximum earthquake moment magnitude (Mw). */
  maxMw: number;
  /** Mean recurrence interval in years for large ruptures. */
  recurrenceYears: string;
  /** Notable historic earthquake on this system, if any. */
  lastMajorEvent: string;
  summary: string;
  ocImpact: string;
  segments: FaultSegment[];
  sources: FaultSourceRef[];
}

export interface RuptureScenario {
  id: string;
  name: string;
  year: number | null;
  kind: "historic" | "scenario";
  /** The fault card this rupture belongs to, or null when none of the faults drawn here caused it. */
  faultId: string | null;
  faultLabel: string;
  magnitudeMw: number;
  hypocenter: {
    lat: number;
    lng: number;
    depthKm: number;
    label: string;
  };
  /** Optional rupture path coordinates along fault for visualization. */
  ruptureTrace: LatLng[];
  /** Depth to the top of the rupture in km: 0 where it broke the surface, more where it stayed buried. */
  ruptureTopDepthKm: number;
  /** Where that depth comes from. */
  ruptureTopSource: string;
  ruptureLengthKm: number;
  durationSec: number;
  /** Peak simulation scrub window in seconds. */
  simDurationSec: number;
  summary: string;
  historicNotes: string;
  color: string;
  sourceUrl: string;
}

export interface SoCalCity {
  id: string;
  name: string;
  region: "Orange County" | "Los Angeles" | "Inland Empire" | "Mojave";
  lat: number;
  lng: number;
  siteClass: SiteClass;
  /** Basin amplification multiplier (alluvial basins amplify shaking vs crystalline bedrock). */
  amplification: number;
  /** Approximate Vs30 shear-wave velocity in m/s for geotechnical context. */
  vs30Ms: number;
  /** Representative sediment depth above crystalline basement in km. */
  basinDepthKm: number;
  isPrimaryOc?: boolean;
}

export interface CrustLayer {
  id: string;
  name: string;
  minDepthKm: number;
  maxDepthKm: number;
  regime: "sediments" | "brittle" | "transition" | "ductile";
  color: string;
  summary: string;
}

export interface WaveSnapshot {
  elapsedSec: number;
  pRadiusKm: number;
  sRadiusKm: number;
  surfacePRadiusKm: number;
  surfaceSRadiusKm: number;
  pWaveVisible: boolean;
  sWaveVisible: boolean;
}

export interface CityShakingResult {
  city: SoCalCity;
  epicentralDistanceKm: number;
  hypocentralDistanceKm: number;
  /** Closest distance to the rupture itself, which sets the shaking; the hypocentre only sets arrival times. */
  ruptureDistanceKm: number;
  pArrivalSec: number;
  sArrivalSec: number;
  spLagSec: number;
  pArrived: boolean;
  sArrived: boolean;
  /** Peak ground acceleration in units of g (9.81 m/s^2). */
  pgaG: number;
  /** Modified Mercalli Intensity on the I–X+ continuous float scale. */
  mmi: number;
  mmiRoman: string;
  mmiLabel: string;
  mmiColor: string;
  /** Normalized shaking intensity [0..1] for current elapsedSec (spikes on S-wave). */
  liveShakeFactor: number;
}

export interface FaultsViewState {
  selectedFaultId: string | null;
  activeScenarioId: string;
  elapsedSec: number;
  playing: boolean;
  depthSliceKm: number;
  surfaceOpacity: number;
  showPWaves: boolean;
  showSWaves: boolean;
  showFaultRibbons: boolean;
  showCityBeacons: boolean;
}
