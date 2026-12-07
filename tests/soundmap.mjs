#!/usr/bin/env node
/**
 * 🔊 SOUNDMAP (J, 6 Dec 2026: "a sound track that i can edit (not too thick of console please)").
 *
 *   0. pure (no server): the map lists the webshooters' sounds (the shot's slime squish at 0.5, pitch 1.9; the fling's
 *      crossbow shoot); dragging a mark changes its frame (tick) and the mod file carries it; a missing sound is flagged
 *      (the ring's charging is a gap with a suggestion, and a red "missing" mark on the track); a muted mark is left
 *      out of the mod file; studio sounds take the studio's own event name.
 *   1. with a URL (Lanterns → Animations): queue the web shot, the thin track shows its marks and a missing one for
 *      the ring's charging; dragging a mark moves its frame; a press opens the short swap list; Play plays the marks.
 *
 *   node tests/soundmap.mjs                                 # pure only
 *   node --import ../shared/pw-args.mjs tests/soundmap.mjs http://localhost:3651
 *
 * Covers: src/features/sound/soundmap.ts, src/features/sound/soundmapData.ts, src/features/sound/SoundTrack.tsx, src/features/sound/SoundMapPage.tsx
 */
import { allRows, dragTick, editMark, gaps, modFile, soundMap, soundsJsonAdds, swapList, trackMarks } from "../src/features/sound/soundmap.ts";

const BASE = (process.argv[2] ?? "").replace(/\/$/, "");
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

/* ---- 0. pure ---- */
const map = soundMap();
const web = map.find((m) => m.model === "webshooters");
const shot = web?.rows.find((r) => r.step === "web-fired");
check("the map lists the webshooters' sounds", (web?.rows.filter((r) => r.source === "minecraft").length ?? 0) >= 10, `${web?.rows.length} rows`);
check("the shot is the slime squish at 0.5, pitch 1.9, from the mod", shot?.sound === "minecraft:entity.slime.squish_small" && shot.volume === 0.5 && shot.pitch === 1.9 && /WebShooterClient/.test(shot.where ?? ""));
check("the spider's studio-made bite is on its strike at tick 3", allRows().some((r) => r.step === "spider_strike" && r.sound === "studio:spider-bite" && r.source === "made" && r.tick === 3));
check("models with nothing recorded are listed", map.some((m) => m.model === "kraken" && m.rows.length === 0));

const g = gaps();
check("a missing sound is flagged: charging's light build is a gap with a suggestion", g.some((r) => r.step === "charge-loop" && /hum/.test(r.suggest ?? "")));
check("a step with a sound is not a gap", !g.some((r) => r.step === "web-fired"));

const q = [{ key: "a", node: "web-fired", seconds: 0.5 }, { key: "b", node: "web-attached", seconds: 0.4 }, { key: "c", node: "charge-loop", seconds: 2 }, { key: "d", node: "construct-loop", seconds: 2, variantId: "construct-hammer" }];
const t0 = trackMarks(q);
const miss = t0.marks.find((m) => m.step === "charge-loop");
check("the track has a red missing mark for charging", !!miss?.missing && miss.name === "missing");
check("the track lays the steps end to end", Math.abs(t0.total - 4.9) < 1e-9 && t0.marks.find((m) => m.step === "web-attached")?.at === 0.5);
check("a variant uses its own rows (hammer: 3 sounds, the hit at tick 16)", t0.marks.filter((m) => m.step === "construct-hammer").length === 3 && t0.marks.some((m) => m.step === "construct-hammer" && m.tick === 16));

const tick = dragTick(0, 60, 600, t0.total); // 60 px of 600 px over 4.9 s = 0.49 s = 10 ticks
const edits = editMark({}, "web-fired~0", { tick });
const t1 = trackMarks(q, edits);
check("dragging a mark changes its frame", tick === 10 && t1.marks.find((m) => m.id === "web-fired~0")?.tick === 10 && t1.marks.find((m) => m.id === "web-fired~0")?.at === 0.5, `tick ${tick}`);
const file = modFile(edits);
check("the mod file carries the new frame", file.steps["web-fired"]?.[0]?.tick === 10 && file.steps["web-fired"]?.[0]?.sound === "minecraft:entity.slime.squish_small");
const muted = modFile(editMark(edits, "web-attached~0", { mute: true }));
check("a muted mark is left out of the mod file", !muted.steps["web-attached"]);
check("the mod file lists what is missing", file.missing.some((m) => m.step === "charge-loop"));
const swapped = modFile(editMark({}, "charge-loop~0", { sound: "minecraft:block.beacon.ambient", volume: 0.4 }));
check("a gap given a sound plays it and is no longer missing", swapped.steps["charge-loop"]?.[0]?.volume === 0.4 && !swapped.missing.some((m) => m.step === "charge-loop"));
check("the swap list is short and starts with the suggestion", (() => { const l = swapList("charge-loop"); return l.length <= 6 && l[0] === "minecraft:block.beacon.ambient"; })());
check("studio sounds take the studio's event name", file.steps["spider_strike"]?.[0]?.sound === "lanternring:entity.spider.bite" && !!soundsJsonAdds(file)["entity.spider.bite"]);

/* ---- 1. in the Builder ---- */
if (BASE) {
  const { chromium } = await import("playwright-core");
  const browser = await chromium.launch(globalThis.__pwArgs ?? {});
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 1000 } })).newPage();
  try {
    await page.goto(`${BASE}/sound?view=map`, { waitUntil: "load", timeout: 120000 });
    await page.waitForSelector("[data-soundmap-table]", { timeout: 90000 });
    const rows = await page.locator("[data-soundmap-row]").count();
    const gapsShown = await page.locator("[data-soundmap-gap]").count();
    check("the map page lists the rows and the gaps", rows >= 40 && gapsShown >= 10, `${rows} rows, ${gapsShown} gaps`);

    await page.evaluate(() => {
      localStorage.removeItem("polio.soundmap.v1");
      const q = [{ key: "a#0#1", anim: "shoot", node: "web-fired", variant: 0, label: "Web shot: fired", seconds: 0.5, sounds: [] },
        { key: "b#0#2", anim: "shoot", node: "web-attached", variant: 0, label: "Web shot: stuck", seconds: 0.4, sounds: [] },
        { key: "c#0#3", anim: "charge", node: "charge-loop", variant: 0, label: "Charging", seconds: 2, sounds: [] }];
      localStorage.setItem("polio.animmap.v1", JSON.stringify({ thing: "webshooters", kind: "webshooters", queue: q }));
    });
    await page.goto(`${BASE}/sound?view=track`, { waitUntil: "load" });
    await page.waitForSelector("[data-soundtrack]", { timeout: 90000 });
    const h = await page.locator("[data-soundtrack]").evaluate((e) => e.getBoundingClientRect().height);
    check("the track is thin (one line)", h <= 26, `${h}px`);
    check("the missing mark is flagged on the track", await page.locator("[data-soundmark][data-missing]").count() >= 1);
    const mark = page.locator('[data-soundmark="web-fired~0"]');
    const box = await mark.boundingBox();
    const tb = await page.locator("[data-soundtrack]").boundingBox();
    await page.mouse.move(box.x + 4, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + 4 + tb.width * 0.1, box.y + box.height / 2, { steps: 6 });
    await page.mouse.up();
    const frame = Number(await mark.getAttribute("data-tick"));
    check("dragging a mark changes its frame", frame >= 5, `tick ${frame}`);
    await page.locator('[data-soundmark="web-attached~0"]').click();
    check("a press opens the short swap list", await page.locator("[data-soundswap] [data-soundswap-pick]").count() >= 2);
    await page.locator("[data-soundswap] [data-soundswap-mute]").click();
    check("mute from the list", await page.locator('[data-soundmark="web-attached~0"][data-muted]').count() === 1);
    await page.evaluate(() => { window.__soundmapPlays = []; });
    await page.locator("[data-soundtrack-play]").click();
    await page.waitForTimeout(3500);
    const plays = await page.evaluate(() => (window.__soundmapPlays ?? []).map((p) => p.id));
    check("Play plays the marks in step (muted one silent)", plays.includes("web-fired~0") && !plays.includes("web-attached~0"), plays.join(","));
  } catch (e) { check("browser run", false, String(e).slice(0, 300)); }
  await browser.close();
}

const ok = results.filter(Boolean).length;
console.log(`\n${ok}/${results.length} passed`);
process.exit(ok === results.length ? 0 : 1);
