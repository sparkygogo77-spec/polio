import type {
  CityShakingResult,
  CrustLayer,
  LatLng,
  RuptureScenario,
  SiteClass,
  SoCalCity,
  WaveSnapshot,
} from "../types.ts";
import { CRUST_LAYERS, SOCAL_CITIES } from "./faults.ts";

/** Representative Southern California crustal compressional P-wave velocity (km/s). */
export const P_WAVE_VELOCITY_KM_S = 6.0;

/** Representative Southern California crustal shear S-wave velocity (km/s). */
export const S_WAVE_VELOCITY_KM_S = 3.5;

const EARTH_RADIUS_KM = 6371;

function safeNumber(v: number, fallback: number): number {
  return Number.isFinite(v) ? v : fallback;
}

function clamp(v: number, lo: number, hi: number): number {
  if (!Number.isFinite(v)) return lo;
  return v < lo ? lo : v > hi ? hi : v;
}

/** Great-circle surface distance in km (Haversine formula with NaN guards). */
export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  if (
    !Number.isFinite(lat1) ||
    !Number.isFinite(lng1) ||
    !Number.isFinite(lat2) ||
    !Number.isFinite(lng2)
  ) {
    return 0;
  }
  const toRad = Math.PI / 180;
  const dLat = (lat2 - lat1) * toRad;
  const dLng = (lng2 - lng1) * toRad;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * toRad) *
      Math.cos(lat2 * toRad) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const clampedA = clamp(a, 0, 1);
  return 2 * EARTH_RADIUS_KM * Math.atan2(Math.sqrt(clampedA), Math.sqrt(1 - clampedA));
}

/** 3D hypocentral slant distance (km) from rupture hypocenter to a surface point. */
export function hypocentralDistanceKm(
  epicentralDistKm: number,
  hypocenterDepthKm: number,
): number {
  const epi = Math.max(0, safeNumber(epicentralDistKm, 0));
  const depth = Math.max(0, safeNumber(hypocenterDepthKm, 0));
  return Math.hypot(epi, depth);
}

/** P-wave arrival time in seconds at a given hypocentral distance (km). */
export function pWaveArrivalSec(slantDistKm: number): number {
  const d = Math.max(0, safeNumber(slantDistKm, 0));
  return d / P_WAVE_VELOCITY_KM_S;
}

/** S-wave arrival time in seconds at a given hypocentral distance (km). */
export function sWaveArrivalSec(slantDistKm: number): number {
  const d = Math.max(0, safeNumber(slantDistKm, 0));
  return d / S_WAVE_VELOCITY_KM_S;
}

/** Early-warning S - P lead time in seconds between first P detection and damaging S arrival. */
export function spWarningLagSec(slantDistKm: number): number {
  const d = Math.max(0, safeNumber(slantDistKm, 0));
  return sWaveArrivalSec(d) - pWaveArrivalSec(d);
}

/** Compute 3D spherical and surface-intersection P/S wavefront radii at elapsedSec. */
export function computeWaveSnapshot(
  elapsedSec: number,
  hypocenterDepthKm: number,
): WaveSnapshot {
  const t = Math.max(0, safeNumber(elapsedSec, 0));
  const depth = Math.max(0, safeNumber(hypocenterDepthKm, 0));
  const pRadiusKm = t * P_WAVE_VELOCITY_KM_S;
  const sRadiusKm = t * S_WAVE_VELOCITY_KM_S;
  const surfacePRadiusKm =
    pRadiusKm > depth ? Math.sqrt(pRadiusKm * pRadiusKm - depth * depth) : 0;
  const surfaceSRadiusKm =
    sRadiusKm > depth ? Math.sqrt(sRadiusKm * sRadiusKm - depth * depth) : 0;

  return {
    elapsedSec: t,
    pRadiusKm,
    sRadiusKm,
    surfacePRadiusKm,
    surfaceSRadiusKm,
    pWaveVisible: pRadiusKm > 0,
    sWaveVisible: sRadiusKm > 0,
  };
}

/** Return the 0–20 km Southern California crustal rheology layer containing depthKm. */
export function classifyCrustLayer(depthKm: number): CrustLayer {
  const d = clamp(depthKm, 0, 20);
  for (const layer of CRUST_LAYERS) {
    if (d >= layer.minDepthKm && d <= layer.maxDepthKm) {
      return layer;
    }
  }
  return CRUST_LAYERS[CRUST_LAYERS.length - 1] as CrustLayer;
}

/** Site amplification factor mapping soil/basin class vs crystalline bedrock. */
export function siteAmplificationFactor(siteClass: SiteClass, custom?: number): number {
  if (typeof custom === "number" && Number.isFinite(custom) && custom > 0) {
    return clamp(custom, 0.65, 2.2);
  }
  switch (siteClass) {
    case "alluvial_basin":
      return 1.45;
    case "stiff_soil":
      return 1.2;
    case "bedrock":
      return 0.9;
  }
}

/**
 * Median PGA coefficients of Boore, Stewart, Seyhan & Atkinson (2014), "NGA-West2 Equations for Predicting PGA,
 * PGV, and 5% Damped PSA for Shallow Crustal Earthquakes", Earthquake Spectra 30(3), 1057-1085: the "pga" row,
 * unspecified fault type, California. Copied from the OpenQuake engine's table:
 * https://github.com/gem/oq-engine/blob/master/openquake/hazardlib/gsim/boore_2014.py
 */
const BSSA14_PGA = {
  e0: 0.4473,
  e4: 1.431,
  e5: 0.05053,
  e6: -0.1662,
  hingeMw: 5.5,
  c1: -1.134,
  c2: 0.1917,
  c3: -0.008088,
  h: 4.5,
  refMw: 4.5,
  refKm: 1,
} as const;

/**
 * Peak ground acceleration (g) from the Boore et al. (2014) equation.
 *
 * `distKm` is the equation's own distance: along the ground to the rupture's surface projection. Burial depth is not
 * added to it, because the equation already carries a fitted depth term (h).
 * The equation is used at its reference rock (Vs30 760 m/s) and its site term is left out, so `amplification` is the
 * only site effect. It does not weaken under very strong shaking the way real soft soil does.
 */
export function estimatePgaG(magnitudeMw: number, distKm: number, amplification = 1.0): number {
  const k = BSSA14_PGA;
  const mw = clamp(magnitudeMw, 3.0, 8.5); // the range the equation was fitted for
  const amp = clamp(amplification, 0.6, 2.2);
  const r = Math.hypot(Math.max(0, safeNumber(distKm, 0)), k.h);
  const dm = mw - k.hingeMw;
  const source = k.e0 + (dm <= 0 ? k.e4 * dm + k.e5 * dm * dm : k.e6 * dm);
  const path = (k.c1 + k.c2 * (mw - k.refMw)) * Math.log(r / k.refKm) + k.c3 * (r - k.refKm);
  return clamp(Math.exp(source + path) * amp, 0.0005, 1.85);
}

/** Shortest ground distance (km) from a point to a trace, measured to the lines between its points too. */
export function distanceToTraceKm(lat: number, lng: number, trace: readonly LatLng[]): number {
  const kmPerDeg = (EARTH_RADIUS_KM * Math.PI) / 180;
  const kmPerLng = kmPerDeg * Math.cos((lat * Math.PI) / 180);
  // Flat map centred on the point: well under 1% off at Southern California distances.
  const pts = trace.map((p) => ({ x: (p.lng - lng) * kmPerLng, y: (p.lat - lat) * kmPerDeg }));
  let best = pts[0] ? Math.hypot(pts[0].x, pts[0].y) : Infinity;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    const t = len2 > 0 ? clamp(-(a.x * dx + a.y * dy) / len2, 0, 1) : 0;
    best = Math.min(best, Math.hypot(a.x + t * dx, a.y + t * dy));
  }
  return best;
}

/** Where the two Wald et al. (1999) lines below give the same intensity: about 66 cm/s^2, MMI 5. */
const MMI_SWITCH_LOG10_PGA = (1.0 + 1.66) / (3.66 - 2.2);

/** Convert PGA (in g) to continuous Modified Mercalli Intensity (Wald et al. 1999). */
export function pgaToMmi(pgaG: number): number {
  const safeG = Math.max(0.0005, safeNumber(pgaG, 0.0005));
  const logPga = Math.log10(safeG * 980.665);
  const raw = logPga < MMI_SWITCH_LOG10_PGA ? 2.2 * logPga + 1.0 : 3.66 * logPga - 1.66;
  return clamp(raw, 1.0, 10.5);
}

export function formatMmiMeta(mmi: number): {
  roman: string;
  label: string;
  color: string;
} {
  const rounded = clamp(Math.round(safeNumber(mmi, 1)), 1, 10);
  switch (rounded) {
    case 1:
      return { roman: "I", label: "Not Felt", color: "#64748b" };
    case 2:
      return { roman: "II", label: "Weak", color: "#93c5fd" };
    case 3:
      return { roman: "III", label: "Weak", color: "#67e8f9" };
    case 4:
      return { roman: "IV", label: "Light", color: "#34d399" };
    case 5:
      return { roman: "V", label: "Moderate", color: "#facc15" };
    case 6:
      return { roman: "VI", label: "Strong", color: "#fb923c" };
    case 7:
      return { roman: "VII", label: "Very Strong", color: "#f97316" };
    case 8:
      return { roman: "VIII", label: "Severe", color: "#ef4444" };
    case 9:
      return { roman: "IX", label: "Violent", color: "#dc2626" };
    default:
      return { roman: "X", label: "Extreme", color: "#a855f7" };
  }
}

/**
 * Evaluate live seismic arrival & shaking response across SoCal/OC cities
 * for a given rupture scenario and elapsed simulation time.
 */
export function evaluateCityShaking(
  scenario: RuptureScenario,
  elapsedSec: number,
  cities: readonly SoCalCity[] = SOCAL_CITIES,
): CityShakingResult[] {
  const t = Math.max(0, safeNumber(elapsedSec, 0));
  const hypoLat = scenario.hypocenter.lat;
  const hypoLng = scenario.hypocenter.lng;
  const hypoDepthKm = Math.max(0, safeNumber(scenario.hypocenter.depthKm, 10));

  return cities
    .map((city) => {
      const epiKm = haversineDistanceKm(hypoLat, hypoLng, city.lat, city.lng);
      const slantKm = hypocentralDistanceKm(epiKm, hypoDepthKm);
      const pSec = pWaveArrivalSec(slantKm);
      const sSec = sWaveArrivalSec(slantKm);
      const spLag = sSec - pSec;
      const amp = siteAmplificationFactor(city.siteClass, city.amplification);
      const traceKm = distanceToTraceKm(city.lat, city.lng, scenario.ruptureTrace);
      const pgaG = estimatePgaG(scenario.magnitudeMw, traceKm, amp);
      const mmi = pgaToMmi(pgaG);
      const meta = formatMmiMeta(mmi);

      const pArrived = t >= pSec;
      const sArrived = t >= sSec;

      // Normalized live visual pulse: subtle rumble on P-wave, strong decaying wave train on S-wave.
      let liveShakeFactor = 0;
      if (sArrived) {
        const dt = t - sSec;
        const decaySec = Math.max(8, scenario.durationSec * 0.45);
        liveShakeFactor = clamp(Math.exp(-dt / decaySec) * (mmi / 9.0), 0.08, 1.0);
      } else if (pArrived) {
        const dt = t - pSec;
        liveShakeFactor = clamp(0.18 * Math.exp(-dt / 12.0), 0.05, 0.25);
      }

      return {
        city,
        epicentralDistanceKm: epiKm,
        hypocentralDistanceKm: slantKm,
        ruptureDistanceKm: Math.hypot(traceKm, scenario.ruptureTopDepthKm),
        pArrivalSec: pSec,
        sArrivalSec: sSec,
        spLagSec: spLag,
        pArrived,
        sArrived,
        pgaG,
        mmi,
        mmiRoman: meta.roman,
        mmiLabel: meta.label,
        mmiColor: meta.color,
        liveShakeFactor,
      };
    })
    .sort((a, b) => a.sArrivalSec - b.sArrivalSec);
}

/**
 * Simple educational crustal shear-modulus / brittle-strength ratio [0..1]
 * peaking near the ~12–14 km locking zone and dropping steeply past 16 km.
 */
export function brittleStrengthFactor(depthKm: number): number {
  const d = clamp(depthKm, 0, 20);
  if (d <= 12) {
    return clamp(0.2 + (d / 12) * 0.8, 0, 1);
  }
  const drop = (d - 12) / 8;
  return clamp(Math.max(0.05, 1.0 - drop * drop * 0.92), 0, 1);
}
