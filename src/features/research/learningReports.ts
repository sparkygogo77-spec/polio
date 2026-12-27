/**
 * Built-in Research v2 learning reports, bundled alongside the sample library
 * so Builder serves them both locally and on deployments without disk files.
 * Import-free at runtime beyond pure report data and `./format.ts`, so plain
 * Node tests (`tests/research-float-tabs.mjs`) run cleanly.
 */
import { progressOf, readDoc } from "./format.ts";
import type { ResearchRow } from "./disk.ts";
import { ANATOMY_REPORT } from "./reports/anatomyVascularNervous.ts";
import { OC_MAP_REPORT } from "./reports/ocTerrainWeatherPopulation.ts";
import { LEARNING_ROADMAP_REPORT } from "./reports/learningModelsRoadmap.ts";
import { SOCAL_FAULTS_REPORT } from "./reports/socalEarthquakeFaults.ts";
import { HEART_HEMODYNAMICS_REPORT } from "./reports/humanHeartHemodynamics.ts";
import { ELECTRONIC_CIRCUITS_REPORT } from "./reports/electronicCircuitsRf.ts";
import { US_VEHICLE_REPORT } from "./reports/usVehicleEngineering.ts";

export {
  ANATOMY_REPORT,
  OC_MAP_REPORT,
  LEARNING_ROADMAP_REPORT,
  SOCAL_FAULTS_REPORT,
  HEART_HEMODYNAMICS_REPORT,
  ELECTRONIC_CIRCUITS_REPORT,
  US_VEHICLE_REPORT,
};

export const LEARNING_REPORTS: readonly unknown[] = [
  ANATOMY_REPORT,
  OC_MAP_REPORT,
  LEARNING_ROADMAP_REPORT,
  SOCAL_FAULTS_REPORT,
  HEART_HEMODYNAMICS_REPORT,
  ELECTRONIC_CIRCUITS_REPORT,
  US_VEHICLE_REPORT,
];

export const LEARNING_REPORT_IDS = [
  "anatomy-vascular-nervous",
  "oc-terrain-weather-population",
  "learning-models-roadmap",
  "socal-earthquake-faults",
  "human-heart-hemodynamics",
  "electronic-circuits-rf",
  "us-vehicle-engineering",
] as const;

/** The bundled learning reports as Library list rows, skipping any id already seen on disk. */
export function learningReportRows(seen: ReadonlySet<string> = new Set()): ResearchRow[] {
  const rows: ResearchRow[] = [];
  for (const raw of LEARNING_REPORTS) {
    const d = readDoc(raw);
    if (!d || seen.has(d.id)) continue;
    rows.push({
      id: d.id,
      kind: d.kind,
      title: d.title,
      status: d.status,
      updatedAt: d.updatedAt,
      progress: progressOf(d),
      by: d.by,
      question: d.question,
      thesis: d.closing.thesis,
    });
  }
  return rows;
}
