#!/usr/bin/env node
/**
 * Every anatomy structure opens in its own research tab: the documents, how `live.ts` reaches them,
 * and which section of the Anatomy paper a part points at.
 *
 * Run with:
 *   node tests/anatomy-research-tabs.mjs
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath } from "node:url";

import { ALL_ANATOMY_STRUCTURES, ANATOMY_LAYERS, REGION_LABELS, SYSTEM_META, getStructureById, getStructureLayerDepth } from "../src/features/anatomy/catalog.ts";
import { ANATOMY_REPORT_SECTION_MAP, paperSectionFor } from "../src/features/anatomy/paperSections.ts";
import { anatomyProfileDoc, anatomyProfileId, isAnatomyProfileId } from "../src/features/research/anatomyProfiles.ts";
import { readDoc, safeId } from "../src/features/research/format.ts";
import { ANATOMY_REPORT } from "../src/features/research/reports/anatomyVascularNervous.ts";

const read = (path) => readFileSync(new URL(`../src/features/${path}`, import.meta.url), "utf8");
const docOf = (structureId) => anatomyProfileDoc(anatomyProfileId(structureId));
const section = (doc, id) => doc.sections.find((s) => s.id === id);

let passed = 0;
async function check(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  ok   ${name}`);
  } catch (err) {
    process.exitCode = 1;
    console.error(` FAIL  ${name}\n       ${err instanceof Error ? err.message : String(err)}`);
  }
}

await check("all 837 parts give a whole document with its own id", () => {
  assert.equal(ALL_ANATOMY_STRUCTURES.length, 837);
  const ids = new Set();
  for (const part of ALL_ANATOMY_STRUCTURES) {
    const id = anatomyProfileId(part.id);
    assert.equal(safeId(id), id, `${id} is not a safe file id`);
    const doc = anatomyProfileDoc(id);
    assert.ok(doc, `${id}: no document`);
    assert.deepEqual(readDoc(doc), doc, `${id}: readDoc changed it`);
    assert.equal(doc.id, id);
    assert.equal(doc.title, part.name);
    assert.equal(doc.status, "done");
    assert.ok(doc.sections.length >= 2, `${id}: ${doc.sections.length} sections`);
    for (const s of doc.sections) assert.ok(s.heading.trim() && s.body.trim(), `${id}/${s.id} is empty`);
    assert.equal(doc.sources.length, part.sources.length, `${id}: sources lost`);
    for (const s of doc.sources) assert.match(s.url, /^https:\/\//, `${id}: ${s.url}`);
    assert.equal(doc.next.length, part.biologyTopics.length);
    ids.add(doc.id);
  }
  assert.equal(ids.size, 837);
});

await check("a section is there exactly when the catalog has its text, in the catalog's words", () => {
  const fields = [
    ["tissue", ["histology"]],
    ["blood-supply", ["bloodSupply"]],
    ["nerve-supply", ["innervation"]],
    ["attachments-joints", ["originInsertion", "articulations"]],
    ["what-it-does", ["whatItDoes", "pathwaySummary"]],
    ["clinical", ["clinicalImpact", "clinicalRelevance"]],
    ["fun-fact", ["funFact"]],
  ];
  for (const part of ALL_ANATOMY_STRUCTURES) {
    const doc = docOf(part.id);
    for (const [id, keys] of fields) {
      const texts = keys.map((k) => part[k]?.trim()).filter(Boolean);
      assert.equal(!!section(doc, id), texts.length > 0, `${part.id}/${id}`);
      for (const text of texts) assert.ok(section(doc, id).body.includes(text), `${part.id}/${id} lost text`);
    }
  }
});

await check("quick facts come first, topics worth looking up come last, all in the catalog's own values", () => {
  for (const part of ALL_ANATOMY_STRUCTURES) {
    const doc = docOf(part.id);
    assert.equal(doc.sections[0].id, "quick-facts", part.id);
    const depth = getStructureLayerDepth(part);
    for (const fact of [SYSTEM_META[part.system].label, REGION_LABELS[part.region], `Layer: ${depth} of 5, ${ANATOMY_LAYERS[depth].label}`, `${part.radiusMm.toFixed(1)} mm`]) {
      assert.ok(fact && doc.sections[0].body.includes(fact), `${part.id}: ${fact}`);
    }
    const topics = (part.biologyTopics ?? []).map((t) => t.trim()).filter(Boolean);
    assert.equal(!!section(doc, "worth-looking-up"), topics.length > 0, part.id);
    for (const topic of topics) assert.ok(section(doc, "worth-looking-up").body.includes(topic), `${part.id}: ${topic}`);
    if (topics.length) assert.equal(doc.sections.at(-1).id, "worth-looking-up");
  }
});

await check("nothing is claimed that the catalog does not say: no claims, stance, reach or excerpts", () => {
  for (const part of ALL_ANATOMY_STRUCTURES) {
    const doc = docOf(part.id);
    assert.ok(doc.sections.every((s) => s.claims.length === 0), part.id);
    for (const s of doc.sources) assert.ok(!s.stance && !s.reach && !s.excerpts, part.id);
  }
});

await check("left and right parts sharing a researchKey have different documents", () => {
  const left = getStructureById("bone-femur-left");
  const right = getStructureById("bone-femur-right");
  assert.ok(left?.researchKey && left.researchKey === right?.researchKey);
  const [a, b] = [docOf(left.id), docOf(right.id)];
  assert.notEqual(a.id, b.id);
  assert.notEqual(a.title, b.title);
  assert.notDeepEqual(a.sections, b.sections);
});

await check("unknown ids give null, and a second read gives the same object", () => {
  assert.equal(docOf("no-such-part"), null);
  assert.equal(anatomyProfileDoc("organ-heart"), null, "a bare structure id is not a profile id");
  assert.equal(anatomyProfileDoc("anatomy-vascular-nervous"), null);
  assert.equal(isAnatomyProfileId("anatomy-vascular-nervous"), false);
  assert.equal(docOf("organ-heart"), docOf("organ-heart"));
});

await check("live.ts loads the profiles only on demand", () => {
  const live = read("research/live.ts");
  assert.doesNotMatch(live, /^\s*(import|export)\b[^;(]*anatomyProfiles/m, "static import of anatomyProfiles");
  assert.doesNotMatch(live, /features\/anatomy|\.\.\/anatomy/);
  assert.match(live, /await import\("\.\/anatomyProfiles\.ts"\)/);
});

await check("fetchDoc answers a profile id with no request, and still asks for an ordinary report", async () => {
  /* The app's own `@/` and extensionless imports, for plain Node. */
  const src = new URL("../src/", import.meta.url).href;
  const hooks = registerHooks({
    resolve(spec, context, next) {
      const base = spec.startsWith("@/") ? src + spec.slice(2)
        : spec.startsWith(".") && context.parentURL?.startsWith(src) ? new URL(spec, context.parentURL).href : null;
      const file = base && [".ts", ".tsx", "/index.ts"].map((end) => base + end).find((f) => existsSync(fileURLToPath(f)));
      return next(file || spec, context);
    },
  });
  const asked = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url) => { asked.push(String(url)); return { ok: false }; };
  try {
    const { fetchDoc } = await import("../src/features/research/live.ts");
    assert.equal(await fetchDoc(anatomyProfileId("organ-heart")), docOf("organ-heart"));
    assert.equal(await fetchDoc(anatomyProfileId("no-such-part")), null);
    assert.deepEqual(asked, []);
    assert.equal((await fetchDoc("anatomy-vascular-nervous"))?.id, "anatomy-vascular-nervous");
    assert.equal(asked.length, 2);
  } finally {
    globalThis.fetch = realFetch;
    hooks.deregister();
  }
});

await check("every paper section named in the map is in the paper, and only vessels and nerves have one", () => {
  const real = new Set(ANATOMY_REPORT.sections.map((s) => s.id));
  for (const [from, to] of Object.entries(ANATOMY_REPORT_SECTION_MAP)) assert.ok(real.has(to), `${from} -> ${to}`);
  const none = new Set(["integumentary", "muscular", "skeletal", "organ", "lymphatic"]);
  for (const part of ALL_ANATOMY_STRUCTURES) {
    const to = paperSectionFor(part);
    if (none.has(part.system) || /^(special-senses|endocrine)/.test(part.researchSectionId)) assert.equal(to, undefined, part.id);
    else if (to !== undefined) assert.ok(real.has(to), part.id);
  }
  const at = (id) => paperSectionFor(getStructureById(id));
  assert.equal(at("art-aorta-arch"), "arterial-system");
  assert.equal(at("cns-cn10-vagus"), "autonomic-control");
  const spinal = ALL_ANATOMY_STRUCTURES.filter((s) => s.researchSectionId === "spinal-cord-and-reflexes");
  assert.equal(paperSectionFor(spinal.find((s) => s.system === "cns")), "central-nervous");
  assert.equal(paperSectionFor(spinal.find((s) => s.system === "peripheral")), "peripheral-nerves");
  assert.equal(paperSectionFor(null), undefined);
});

await check("the page's Study buttons open the selected part's own tab on the right", () => {
  const page = read("anatomy/AnatomyPage.tsx");
  assert.match(page, /openFloatPaper\(`\/research\/\$\{anatomyProfileId\(part\.id\)\}`, \{\s*title: part\.name,\s*dock: "right",\s*\}\)/);
  assert.equal(page.match(/Study \{selectedItem\.name\}/g)?.length, 2);
  assert.equal(page.match(/openStudyTab\(selectedItem\)/g)?.length, 3);
  assert.match(page, /Open Anatomy Research Paper/);
});

/* The real pages as HTML in Node. A report reads its document through live.ts, so that one import is swapped. */
await import("./lib/node-ts.mjs");
registerHooks({
  resolve(spec, context, next) {
    if (spec === "@site") spec = new URL("../site.config.ts", import.meta.url).href;
    if (/^next\/[a-z]+$/.test(spec)) spec += ".js";
    if (spec === "./live" && context.parentURL?.endsWith("/research/ReportPage.tsx")) {
      return { url: "data:text/javascript,export const useResearchDoc = () => ({ doc: globalThis.testDoc, reached: true });", shortCircuit: true };
    }
    return next(spec, context);
  },
  /* Only the bundler can read styles and the What's New count. */
  load(url, context, next) {
    const source = url.endsWith(".css") ? "" : url.endsWith("/version/updates.ts") ? "export const UPDATES = 0;" : null;
    return source === null ? next(url, context) : { format: "module", source, shortCircuit: true };
  },
});
const { createElement } = await import("react");
const { renderToStaticMarkup } = await import("react-dom/server");
const { ReportPage } = await import("../src/features/research/ReportPage.tsx");
const { AnatomyPage } = await import("../src/features/anatomy/AnatomyPage.tsx");
const reportHtml = (doc) => {
  globalThis.testDoc = doc;
  return renderToStaticMarkup(createElement(ReportPage, { params: { id: doc.id } }));
};

await check("a study tab prints no \"not recorded\", offers no replay, and puts ideas after the text", () => {
  const doc = docOf("organ-heart");
  const html = reportHtml(doc);
  assert.match(html, /data-sources/);
  assert.doesNotMatch(html, /not recorded/);
  assert.doesNotMatch(html, /Watch it compile/);
  const ideas = html.indexOf('data-ideas="report"');
  assert.ok(ideas > html.lastIndexOf("data-section="), "ideas must follow the last section");
});

await check("an ordinary paper keeps its blanks, its replay button and its ideas on top", () => {
  const doc = { ...ANATOMY_REPORT, sources: ANATOMY_REPORT.sources.map(({ stance, reach, published, date, ...s }) => s) };
  const html = reportHtml(readDoc(doc));
  for (const words of [">not recorded<", "stance not recorded", "reach not recorded", "Watch it compile"]) assert.ok(html.includes(words), words);
  const ideas = html.indexOf('data-ideas="report"');
  assert.ok(ideas > 0 && ideas < html.indexOf("data-section="), "ideas must come first");
  assert.doesNotMatch(reportHtml(readDoc({ ...doc, thinking: [] })), /Watch it compile/, "nothing to replay");
});

await check("the Anatomy header opens with its filter rows folded and every control still there", () => {
  const html = renderToStaticMarkup(createElement(AnatomyPage, { params: {} }));
  const header = html.slice(html.indexOf("data-anatomy-header"), html.indexOf("</header>"));
  assert.match(header, /data-anatomy-filters-toggle=""[^>]*aria-expanded="false"/);
  assert.doesNotMatch(header, /data-anatomy-filter-count/, "nothing is filtered yet");
  const [open, folded] = header.split(/<div id="anatomy-filters"[^>]*hidden=""[^>]*>/);
  assert.ok(folded, "the filter rows must start hidden");
  assert.match(open, /data-anatomy-view-modes/);
  for (const row of ["solo-bar", "region-jumps", "presets"]) {
    assert.ok(folded.includes(`data-anatomy-${row}`) && !open.includes(`data-anatomy-${row}`), row);
  }
  assert.equal(folded.match(/data-anatomy-solo-system=/g)?.length, 11);
  assert.ok(folded.match(/data-anatomy-region-jump=/g)?.length >= 5);
  assert.match(read("anatomy/AnatomyPage.tsx"), /data-anatomy-subsystem-pills/);
});

console.log(process.exitCode ? "Some checks failed." : `All ${passed} checks passed.`);
