/**
 * One research document per anatomy structure, built from the anatomy catalog when it is asked for, so every
 * body part opens in its own floating tab. No React or DOM: Node tests import it directly.
 *
 * `live.ts` loads this file with `import()` only, because it pulls in the whole anatomy catalog.
 *
 * Only what the catalog says is written here. A field the catalog lacks has no section, and a part's sources are
 * listed for the part as a whole: the catalog does not say which sentence each one backs, so no claim cites them.
 */
import {
  ANATOMY_LAYERS,
  REGION_LABELS,
  SYSTEM_META,
  getConnectedStructures,
  getStructureById,
  getStructureLayerDepth,
  getStructureResearchProfile,
  type AnatomyStructure,
} from "../anatomy/catalog.ts";
import { readDoc, type ResearchDoc } from "./format.ts";

/** `live.ts` repeats this prefix, so it can tell a profile id without loading this file. */
export const ANATOMY_PROFILE_PREFIX = "anatomy-structure-";

/** Fixed, so a part's document never looks newly changed. */
const WRITTEN_AT = Date.UTC(2026, 11, 26);

/** Keyed by structure id, not `researchKey`: many parts (left/right pairs mostly) share a researchKey. */
export const anatomyProfileId = (structureId: string): string => ANATOMY_PROFILE_PREFIX + structureId;

export const isAnatomyProfileId = (id: string): boolean => id.startsWith(ANATOMY_PROFILE_PREFIX);

/** The texts that are there, trimmed, without repeats, one paragraph each. */
const paragraphs = (...texts: (string | null | undefined)[]): string =>
  [...new Set(texts.map((t) => t?.trim()).filter(Boolean))].join("\n\n");

const labelled = (label: string, text: string | null): string | null => (text ? `${label}: ${text}` : null);

/** Connected parts, one paragraph per body system. */
function connectedText(structureId: string): string {
  const bySystem = new Map<string, string[]>();
  for (const part of getConnectedStructures(structureId)) {
    const system = SYSTEM_META[part.system].label;
    bySystem.set(system, [...(bySystem.get(system) ?? []), part.name]);
  }
  return [...bySystem].map(([system, names]) => `${system}: ${names.join(", ")}.`).join("\n\n");
}

/** System, region, layer and size: the figures the 3D page shows for the part. */
function quickFacts(part: AnatomyStructure): string {
  const depth = getStructureLayerDepth(part);
  return [
    `System: ${SYSTEM_META[part.system].label}`,
    `Region: ${REGION_LABELS[part.region]}`,
    `Layer: ${depth} of ${ANATOMY_LAYERS.length - 1}, ${ANATOMY_LAYERS[depth]?.label ?? ""}`,
    `Size: ${part.radiusMm.toFixed(1)} mm radius in the 3D model`,
  ].join(" · ");
}

function build(part: AnatomyStructure): ResearchDoc | null {
  const profile = getStructureResearchProfile(part);
  const sections = [
    { id: "quick-facts", heading: "Quick facts", body: quickFacts(part) },
    { id: "what-it-does", heading: "What it does", body: paragraphs(part.whatItDoes, part.pathwaySummary) },
    { id: "tissue", heading: "Tissue", body: paragraphs(profile.histology) },
    { id: "blood-supply", heading: "Blood supply", body: paragraphs(profile.bloodSupply) },
    { id: "nerve-supply", heading: "Nerve supply", body: paragraphs(profile.innervation) },
    {
      id: "attachments-joints",
      heading: "Attachments and joints",
      body: paragraphs(labelled("Origin and insertion", profile.originInsertion), labelled("Joints", profile.articulations)),
    },
    { id: "clinical", heading: "Clinical", body: paragraphs(part.clinicalImpact, part.clinicalRelevance) },
    { id: "connected-parts", heading: "Connected parts", body: connectedText(part.id) },
    { id: "fun-fact", heading: "Fun fact", body: paragraphs(part.funFact) },
    { id: "worth-looking-up", heading: "Worth looking up", body: paragraphs(...profile.biologyTopics) },
  ].filter((s) => s.body);

  return readDoc({
    version: 1,
    kind: "report",
    id: anatomyProfileId(part.id),
    title: part.name,
    subject: SYSTEM_META[part.system].label,
    question: `${part.latinName} · ${part.subsystem}`,
    status: "done",
    startedAt: WRITTEN_AT,
    updatedAt: WRITTEN_AT,
    sections: sections.map((s) => ({ ...s, status: "done", claims: [] })),
    sources: part.sources
      .filter((s) => s.url.startsWith("https://"))
      .map((s, i) => ({ id: `s${i + 1}`, title: s.title, url: s.url, publisher: s.publisher, note: s.note })),
    next: profile.biologyTopics.map((topic) => ({
      question: `${part.name}: ${topic}`,
      why: "A biology topic listed for this part.",
    })),
  });
}

const built = new Map<string, ResearchDoc>();

/** The document for a profile id, the same object on every read; null when no such part exists. */
export function anatomyProfileDoc(id: string): ResearchDoc | null {
  const kept = built.get(id);
  if (kept) return kept;
  const part = isAnatomyProfileId(id) ? getStructureById(id.slice(ANATOMY_PROFILE_PREFIX.length)) : undefined;
  const doc = part ? build(part) : null;
  if (doc) built.set(id, doc);
  return doc;
}
