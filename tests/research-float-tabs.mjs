// 📚 RESEARCH v2 + multi-tab floating papers: verifies the 7 bundled learning
// reports (schema, sections, source URLs/fields/claims/excerpts, glossary linking),
// parity with handovers/open/research/*.json on disk, sampleOf()/learningReportRows()
// routing + dedup, and the float.ts multi-tab state machine.
// Zero-server plain Node: `node tests/research-float-tabs.mjs`.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const F = await import("../src/features/research/format.ts");
const Lib = await import("../src/features/research/library.ts");
const LR = await import("../src/features/research/learningReports.ts");
const SL = await import("../src/features/research/sampleLibrary.ts");
const FL = await import("../src/features/research/float.ts");

let n = 0;
const ok = (name, fn) => {
  fn();
  n++;
  console.log("ok -", name);
};

const EXPECTED_IDS = [
  "anatomy-vascular-nervous",
  "oc-terrain-weather-population",
  "learning-models-roadmap",
  "socal-earthquake-faults",
  "human-heart-hemodynamics",
  "electronic-circuits-rf",
  "us-vehicle-engineering",
];

const REQUIRED_SECTIONS = {
  "anatomy-vascular-nervous": [
    "arterial-system",
    "venous-return",
    "pulmonary-circuit",
    "central-nervous",
    "peripheral-nerves",
    "autonomic-control",
    "neurovascular-coupling",
  ],
  "oc-terrain-weather-population": [
    "santa-ana-mountains",
    "coastal-plain-basins",
    "orographic-rain-storms",
    "marine-layer-santa-ana-winds",
    "city-population-patterns",
    "zip-density-corridors",
  ],
};

const MIN_SOURCES = {
  "anatomy-vascular-nervous": 12,
  "oc-terrain-weather-population": 12,
  "learning-models-roadmap": 10,
  "socal-earthquake-faults": 10,
  "human-heart-hemodynamics": 10,
  "electronic-circuits-rf": 10,
  "us-vehicle-engineering": 10,
};

const MIN_GLOSSARY = {
  "anatomy-vascular-nervous": 18,
  "oc-terrain-weather-population": 16,
  "learning-models-roadmap": 14,
  "socal-earthquake-faults": 12,
  "human-heart-hemodynamics": 18,
  "electronic-circuits-rf": 12,
  "us-vehicle-engineering": 12,
};

const FORBIDDEN_URL = /(?:example\.invalid|localhost|placeholder)/i;

// 1. Schema, IDs, status, kind, closing, premises, thinking, forUs, next
const docs = new Map();
ok("all 7 bundled LEARNING_REPORTS parse cleanly with readDoc()", () => {
  assert.equal(LR.LEARNING_REPORTS.length, 7);
  assert.deepEqual([...LR.LEARNING_REPORT_IDS], EXPECTED_IDS);
  assert.deepEqual(SL.LEARNING_REPORTS, LR.LEARNING_REPORTS, "sampleLibrary re-exports LEARNING_REPORTS");

  for (const raw of LR.LEARNING_REPORTS) {
    const doc = F.readDoc(raw);
    assert.ok(doc, "readDoc must return a valid ResearchDoc");
    assert.ok(EXPECTED_IDS.includes(doc.id), `unexpected id: ${doc.id}`);
    assert.equal(doc.status, "done", `${doc.id} status must be done`);
    assert.equal(doc.kind, "report", `${doc.id} kind must be report`);
    assert.ok(doc.title.trim().length > 0, `${doc.id} missing title`);
    assert.ok(doc.question.trim().length > 0, `${doc.id} missing question`);
    assert.ok(doc.closing.summary.trim().length > 0, `${doc.id} missing closing.summary`);
    assert.ok(doc.closing.consensus.trim().length > 0, `${doc.id} missing closing.consensus`);
    assert.ok(doc.closing.thesis.trim().length > 0, `${doc.id} missing closing.thesis`);
    assert.ok(doc.premises.length >= 2, `${doc.id} needs >= 2 premises (got ${doc.premises.length})`);
    assert.ok(doc.thinking.length >= 6, `${doc.id} needs >= 6 thinking steps (got ${doc.thinking.length})`);
    assert.ok(doc.forUs.length >= 3, `${doc.id} needs >= 3 forUs entries (got ${doc.forUs.length})`);
    assert.ok(doc.next.length >= 3, `${doc.id} needs >= 3 next questions (got ${doc.next.length})`);
    docs.set(doc.id, doc);
  }
  assert.deepEqual([...docs.keys()].sort(), [...EXPECTED_IDS].sort());
});

// 2. Required sections
for (const id of EXPECTED_IDS) {
  ok(`sections for ${id}`, () => {
    const doc = docs.get(id);
    assert.ok(doc);
    const sectionIds = doc.sections.map((s) => s.id);
    const required = REQUIRED_SECTIONS[id];
    if (required) {
      for (const reqId of required) {
        assert.ok(sectionIds.includes(reqId), `${id} missing required section "${reqId}"`);
      }
    } else {
      assert.ok(doc.sections.length >= 5, `${id} needs >= 5 sections (got ${doc.sections.length})`);
    }
    for (const sec of doc.sections) {
      assert.ok(F.safeId(sec.id), `${id} invalid section id: ${sec.id}`);
      assert.ok(sec.heading.trim().length > 0, `${id}/${sec.id} empty heading`);
      assert.ok(sec.body.trim().length > 0, `${id}/${sec.id} empty body`);
    }
  });
}

// 3. Source integrity, URLs, v2 metadata, claim refs, excerpt claim refs
for (const id of EXPECTED_IDS) {
  ok(`source integrity for ${id}`, () => {
    const doc = docs.get(id);
    assert.ok(doc);
    const minCount = MIN_SOURCES[id];
    assert.ok(
      doc.sources.length >= minCount,
      `${id} needs >= ${minCount} sources (got ${doc.sources.length})`,
    );

    const sourceIds = new Set();
    for (const s of doc.sources) {
      assert.ok(!sourceIds.has(s.id), `${id} duplicate source id: ${s.id}`);
      sourceIds.add(s.id);
      assert.match(s.url, /^https:\/\//, `${id}/${s.id} URL must start with https:// (got "${s.url}")`);
      assert.ok(!FORBIDDEN_URL.test(s.url), `${id}/${s.id} URL must not be placeholder/local: ${s.url}`);
      assert.ok(s.publisher && s.publisher.trim().length > 0, `${id}/${s.id} missing publisher`);
      assert.ok(s.published && s.published.trim().length > 0, `${id}/${s.id} missing published`);
      assert.ok(s.gist && s.gist.trim().length > 0, `${id}/${s.id} missing gist`);
      assert.ok(
        s.stance && ["supports", "contradicts", "complicates", "neutral"].includes(s.stance),
        `${id}/${s.id} missing or invalid stance: ${s.stance}`,
      );
      assert.ok(s.reach && typeof s.reach.level === "number", `${id}/${s.id} missing reach`);
    }

    const claimIds = new Set();
    for (const sec of doc.sections) {
      assert.ok(sec.claims.length >= 1, `${id}/${sec.id} needs >= 1 claim`);
      for (const c of sec.claims) {
        if (c.id) claimIds.add(c.id);
        assert.ok(c.sources.length >= 1, `${id}/${sec.id} claim "${c.text}" needs >= 1 source`);
        for (const sid of c.sources) {
          assert.ok(sourceIds.has(sid), `${id}/${sec.id} claim references unknown source "${sid}"`);
        }
      }
    }

    for (const s of doc.sources) {
      for (const ex of s.excerpts ?? []) {
        for (const cid of ex.claims) {
          assert.ok(claimIds.has(cid), `${id}/${s.id} excerpt "${ex.id}" references unknown claim "${cid}"`);
        }
      }
    }
  });
}

// 4. Glossary counts and linkTerms() round-trip fidelity
for (const id of EXPECTED_IDS) {
  ok(`glossary & linkTerms() for ${id}`, () => {
    const doc = docs.get(id);
    assert.ok(doc);
    const minGlossary = MIN_GLOSSARY[id];
    assert.ok(
      doc.glossary.length >= minGlossary,
      `${id} needs >= ${minGlossary} glossary entries (got ${doc.glossary.length})`,
    );

    const linkedTerms = new Set();
    for (const sec of doc.sections) {
      const expectedParagraphs = sec.body.split(/\n{2,}/);
      const linked = Lib.linkTerms(sec.body, doc.glossary);
      assert.equal(linked.length, expectedParagraphs.length, `${id}/${sec.id} paragraph count changed`);
      for (let i = 0; i < expectedParagraphs.length; i++) {
        const rebuilt = linked[i].map((p) => p.text).join("");
        assert.equal(rebuilt, expectedParagraphs[i], `${id}/${sec.id} paragraph ${i} lost or altered characters`);
        for (const piece of linked[i]) {
          if (piece.term) linkedTerms.add(piece.term);
        }
      }
    }

    assert.ok(
      linkedTerms.size >= 8,
      `${id} must match >= 8 distinct glossary terms across sections (matched ${linkedTerms.size})`,
    );
  });
}

// 5. Disk JSON parity check against ../handovers/open/research/<id>.json
ok("disk JSON parity with ../handovers/open/research", () => {
  const dir = resolve(process.cwd(), "..", "handovers", "open", "research");
  if (!existsSync(dir)) {
    console.log("  (skipping disk parity: parent handovers/open/research not present)");
    return;
  }
  for (const id of EXPECTED_IDS) {
    const file = join(dir, `${id}.json`);
    assert.ok(existsSync(file), `missing disk JSON: ${file}`);
    const parsed = JSON.parse(readFileSync(file, "utf8"));
    const diskDoc = F.readDoc(parsed);
    assert.ok(diskDoc, `disk JSON failed readDoc(): ${file}`);
    const bundled = docs.get(id);
    assert.equal(diskDoc.id, bundled.id, `${id} disk id mismatch`);
    assert.deepEqual(
      diskDoc.sections.map((s) => s.id),
      bundled.sections.map((s) => s.id),
      `${id} disk section IDs must match bundled module`,
    );
    assert.equal(
      diskDoc.sources.length,
      bundled.sources.length,
      `${id} disk source count must match bundled module`,
    );
  }
});

// 6. sampleOf() & learningReportRows() routing and dedup
ok("sampleOf() resolves all 7 learning reports and legacy samples", () => {
  for (const id of EXPECTED_IDS) {
    const found = SL.sampleOf(id);
    assert.ok(found, `sampleOf("${id}") returned null`);
    const doc = F.readDoc(found);
    assert.equal(doc?.id, id);
  }
  assert.ok(SL.sampleOf("sample-bicycle-report"), "sample-bicycle-report must still resolve");
  assert.ok(SL.sampleOf("sample-library-report"), "sample-library-report must still resolve");
  assert.equal(SL.sampleOf("nonexistent-report-id"), null);
});

ok("learningReportRows() builds rows and deduplicates against seen", () => {
  const all = LR.learningReportRows();
  assert.equal(all.length, 7);
  for (const row of all) {
    assert.ok(EXPECTED_IDS.includes(row.id));
    assert.equal(row.kind, "report");
    assert.equal(row.status, "done");
    assert.equal(row.progress, 1);
    assert.ok(row.title && row.thesis);
  }
  const filtered = LR.learningReportRows(new Set(["anatomy-vascular-nervous"]));
  assert.equal(filtered.length, 6);
  assert.deepEqual(
    filtered.map((r) => r.id).sort(),
    ["electronic-circuits-rf", "human-heart-hemodynamics", "learning-models-roadmap", "oc-terrain-weather-population", "socal-earthquake-faults", "us-vehicle-engineering"],
  );
});

// 7. Multi-tab float.ts state machine
const activeTabOf = (s) => s.tabs.find((t) => t.path === s.path);

ok("float.ts multi-tab lifecycle, minimize, focus, close, legacy sync, and cap", () => {
  assert.equal(FL.MAX_FLOAT_TABS, 8, "MAX_FLOAT_TABS must be 8");
  FL.closeAllFloatTabs();

  // Verify empty baseline
  let s = FL.useFloat.getState();
  assert.equal(s.path, null);
  assert.equal(s.tabs.length, 0);
  assert.equal(s.minimized, false);

  // Open first tab with normalization, title, focus section, dock
  FL.openFloatPaper("anatomy-vascular-nervous", {
    title: "Anatomy",
    section: "arterial-system",
    dock: "right",
  });
  s = FL.useFloat.getState();
  assert.equal(s.path, "/research/anatomy-vascular-nervous");
  assert.equal(s.tabs.length, 1);
  assert.equal(s.dock, "right");
  assert.equal(s.minimized, false);
  assert.equal(activeTabOf(s)?.title, "Anatomy");
  assert.equal(activeTabOf(s)?.focusSection, "arterial-system");

  // Open second and third tabs without clobbering earlier tabs
  FL.openFloatPaper("oc-terrain-weather-population", { title: "OC Map", term: "santa-ana-winds" });
  FL.openFloatPaper("learning-models-roadmap", { title: "Roadmap", source: "openstax" });
  s = FL.useFloat.getState();
  assert.equal(s.tabs.length, 3);
  assert.equal(s.path, "/research/learning-models-roadmap");
  assert.deepEqual(
    s.tabs.map((t) => t.path),
    [
      "/research/anatomy-vascular-nervous",
      "/research/oc-terrain-weather-population",
      "/research/learning-models-roadmap",
    ],
  );
  assert.equal(activeTabOf(s)?.focusSource, "openstax");

  // Switch back cleanly with pickFloatTab
  FL.pickFloatTab("/research/anatomy-vascular-nervous");
  s = FL.useFloat.getState();
  assert.equal(s.path, "/research/anatomy-vascular-nervous");
  assert.equal(activeTabOf(s)?.focusSection, "arterial-system");

  // Update title helper
  FL.setFloatTabTitle("/research/anatomy-vascular-nervous", "Vascular & Nervous");
  assert.equal(activeTabOf(FL.useFloat.getState())?.title, "Vascular & Nervous");

  // Minimize keeps tabs and active path; openFloatPaper unminimizes
  FL.setFloatMinimized(true);
  s = FL.useFloat.getState();
  assert.equal(s.minimized, true);
  assert.equal(s.tabs.length, 3);
  assert.equal(s.path, "/research/anatomy-vascular-nervous");

  FL.openFloatPaper("anatomy-vascular-nervous", { section: "venous-return", term: "preload" });
  s = FL.useFloat.getState();
  assert.equal(s.minimized, false);
  assert.equal(s.tabs.length, 3, "reopening an existing tab must not duplicate it");
  assert.equal(activeTabOf(s)?.focusSection, "venous-return");
  assert.equal(activeTabOf(s)?.focusTerm, "preload");

  // clearFloatFocus clears focusSection, focusTerm, focusSource on active tab
  FL.clearFloatFocus();
  const activeAfterClear = activeTabOf(FL.useFloat.getState());
  assert.equal(activeAfterClear?.focusSection ?? null, null);
  assert.equal(activeAfterClear?.focusTerm ?? null, null);
  assert.equal(activeAfterClear?.focusSource ?? null, null);

  // closeFloatTab switches to neighbor; closing last resets cleanly
  FL.closeFloatTab("/research/anatomy-vascular-nervous");
  s = FL.useFloat.getState();
  assert.equal(s.tabs.length, 2);
  assert.ok(s.path && s.path !== "/research/anatomy-vascular-nervous");
  assert.ok(s.tabs.some((t) => t.path === s.path));

  FL.closeFloatTab(s.path);
  s = FL.useFloat.getState();
  assert.equal(s.tabs.length, 1);
  assert.ok(s.path);

  FL.closeFloatTab(s.path);
  s = FL.useFloat.getState();
  assert.equal(s.path, null);
  assert.equal(s.tabs.length, 0);
  assert.equal(s.minimized, false);

  // Legacy direct setState({ path }) auto-syncs into tabs
  FL.useFloat.setState({ path: "/research/sample-bicycle-report" });
  s = FL.useFloat.getState();
  assert.equal(s.path, "/research/sample-bicycle-report");
  assert.ok(
    s.tabs.some((t) => t.path === "/research/sample-bicycle-report"),
    "legacy setState({ path }) must auto-sync into tabs",
  );

  // Cap enforcement: opening 10 distinct tabs keeps at most MAX_FLOAT_TABS (8)
  FL.closeAllFloatTabs();
  for (let i = 1; i <= 10; i++) {
    FL.openFloatPaper(`cap-test-${i}`, { title: `Tab ${i}` });
  }
  s = FL.useFloat.getState();
  assert.equal(s.tabs.length, FL.MAX_FLOAT_TABS);
  assert.equal(s.path, "/research/cap-test-10");

  // Clean up
  FL.closeAllFloatTabs();
  s = FL.useFloat.getState();
  assert.equal(s.path, null);
  assert.equal(s.tabs.length, 0);
});

console.log(`${n} passed`);
