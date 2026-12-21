#!/usr/bin/env node
// Covers: src/features/whatsnew/summary.ts, src/features/whatsnew/MergeNews.tsx, src/features/whatsnew/WhatsNew.tsx, src/features/models/float/rateCustomize.ts, src/features/models/float/FloatModels.tsx
/**
 * W23 (21 Dec 2026): J's three notes.
 *   > i had to manually open the whats new tab the small tabs in each place was all that opened ...
 *   > the floating neighborhood models should be in a void instead of this sandbox its not a mob or a item
 *   > need an undo ctrl z for changes here, i need more fragmentation of the selectable parts for the customization
 * No server: Node 24 runs the import-free rules directly; the wiring is read from the sources.
 *   node tests/whatsnew-float-w23.mjs
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as rc from "../src/features/models/float/rateCustomize.ts";
import * as sum from "../src/features/whatsnew/summary.ts";

const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail && ok !== true ? ` — ${detail}` : ""}`); };
const J = (x) => JSON.stringify(x);
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = (p) => readFileSync(join(root, p), "utf8");

console.log("— 1. What's New: one summary with the count, opening the whole list");
check("1a. label counts updates", sum.updatesLabel(12) === "What's New (12 updates)", sum.updatesLabel(12));
check("1b. one update is singular", sum.updatesLabel(1) === "What's New (1 update)");
check("1c. count is every added and removed line across entries", sum.countUpdates([{ added: [1, 2], removed: [3] }, { added: [4], removed: [] }]) === 4);
const all = Array.from({ length: 50 }, (_, i) => ({ merge: i + 1 }));
const more = sum.withOlder([{ merge: 49 }, { merge: 50 }], all, 10);
check("1d. Older updates adds the newest older entries, each once, oldest first", J(more.map((m) => m.merge)) === J([41, 42, 43, 44, 45, 46, 47, 48, 49, 50]), J(more.map((m) => m.merge)));
const merge = src("src/features/whatsnew/MergeNews.tsx");
check("1e. the merge card's header is the summary label", /data-merge-news-summary=\{count\}/.test(merge) && /updatesLabel\(count\)/.test(merge));
check("1f. the card folds to one pill that opens the full list in one press", /data-merge-news-pill/.test(merge) && /onClick=\{\(\) => setFolded\(false\)\}/.test(merge));
check("1g. folding marks nothing seen (only Got it / clear writes seen)", !/setFolded\(true\)[^\n]*writeSeen/.test(merge) && /const clear = React\.useCallback\(\(\) => \{\s*if \(!run \|\| leaving\) return;\s*writeSeen/.test(merge));
check("1h. the card tells the small tip list when it is up", /dispatchEvent\(new CustomEvent\(MERGE_CARD_EVENT/.test(merge));
const tips = src("src/features/whatsnew/WhatsNew.tsx");
check("1i. the small tip list steps aside while the full card is up", /addEventListener\(MERGE_CARD_EVENT/.test(tips) && /&&\(!mergeUp\|\|replay\)/.test(tips));
check("1j. the tip list's own button uses the same summary label", /updatesLabel\(remaining\.length\)/.test(tips));

console.log("— 2. Places open in a void, with a Void / Sandbox key");
const places = ["neighborhood_v3", "Neighbourhood", "city_block_A", "cityscape", "citadel_keep", "nuketown_2025", "cruise_ship", "house_small", "lighthouse", "office_building", "map_dust", "terrain_hills", "SuburbHouse", "creatures/maps/arena_01.glb"];
const notPlaces = ["mammoth_r3_t1", "spider_orb", "neon_gun_m16a2_v2", "dark_lantern", "croc_r1_t1", "capacity_meter", "maple_bow", "titanoboa_r1_t1"];
const missedPlaces = places.filter((n) => !rc.isArchitectural(n));
const wrongPlaces = notPlaces.filter((n) => rc.isArchitectural(n));
check("2a. every place name is a place", !missedPlaces.length, J(missedPlaces));
check("2b. mobs, guns and items are not", !wrongPlaces.length, J(wrongPlaces));
check("2c. the file path counts too", rc.isArchitectural("Model", "http://x/api/file?path=creatures%2Fneighborhood%2Fblock.glb"));
check("2d. a place defaults to the void, a mob to the sandbox", rc.defaultBackdrop("nuketown") === "void" && rc.defaultBackdrop("mammoth") === "sandbox");
const mem = new Map();
const store = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
const blocked = { getItem() { throw Error(); }, setItem() { throw Error(); } };
check("2e. no choice kept: the default", rc.readBackdrop(store, "city.glb") === "void");
rc.saveBackdrop(store, "city.glb", "sandbox");
check("2f. J's choice is kept per model", rc.readBackdrop(store, "city.glb") === "sandbox" && rc.readBackdrop(store, "town_hall.glb") === "void");
check("2g. blocked storage still gives the default", rc.readBackdrop(blocked, "house.glb") === "void" && rc.saveBackdrop(blocked, "house.glb", "sandbox") === "sandbox");
const floats = src("src/features/models/float/FloatModels.tsx");
check("2h. a place never joins the sandbox as a guest", /if \(isArchitectural\(src\.name, src\.url\)\) return null;/.test(floats));
check("2i. in the void no world is built (no anvil, no creature world)", /const voidOn = backdropRef\.current === "void";/.test(floats) && /const sim = !voidOn && /.test(floats) && /const item = !voidOn && !sim && /.test(floats));
check("2j. a swap builds the view again (with or without its world)", /\}, \[m\.id, worldRev\]\);/.test(floats));
check("2k. the void has no floor grid and its own dark fill", /setFloor\(focused && !inSandbox && backdrop !== "void"\)/.test(floats) && /backdrop === "void" \? VOID_FILL/.test(floats));
check("2l. one-press Void / Sandbox key in the model view", /data-model-backdrop-key=\{b\}/.test(floats) && /onClick=\{\(\) => changeBackdrop\(b\)\}/.test(floats));

console.log("— 3. Finer parts and Ctrl+Z");
check("3a. a compound card name splits into its parts", J(rc.fragmentsOf("slide+frame")) === J(["slide", "frame"]) && J(rc.fragmentsOf("grip / mag")) === J(["grip", "mag"]));
check("3b. a long mesh name splits into its words (no numbers, no 'mesh')", J(rc.fragmentsOf("upper_receiver_rail_Mesh_02")) === J(["upper", "receiver", "rail"]), J(rc.fragmentsOf("upper_receiver_rail_Mesh_02")));
check("3c. camelCase splits too", J(rc.fragmentsOf("frontSightPost")) === J(["front", "Sight", "Post"]), J(rc.fragmentsOf("frontSightPost")));
check("3d. a one-word name has no finer pieces", rc.fragmentsOf("Barrel").length === 0 && rc.fragmentsOf("Mesh_12").length === 0);
const chips = rc.fragmentParts(["slide+frame", "frame", "Barrel", "barrel_shroud"]);
check("3e. each name, then its pieces under it, each id once", J(chips) === J([{ id: "slide+frame", parent: null }, { id: "slide", parent: "slide+frame" }, { id: "frame", parent: "slide+frame" }, { id: "Barrel", parent: null }, { id: "barrel_shroud", parent: null }, { id: "barrel", parent: "barrel_shroud" }, { id: "shroud", parent: "barrel_shroud" }]), J(chips));
check("3f. fragmenting gives more selectable parts than the names alone", rc.fragmentParts(["upper_receiver", "lower_receiver", "grip"]).length > 3);
check("3g. the list is capped (big models stay light)", rc.fragmentParts(Array.from({ length: 2000 }, (_, i) => `part_${i}_x`), 600).length === 600);
check("3h. a fragment is selectable (selectPart accepts it)", rc.selectPart(chips.map((c) => c.id), "shroud") === "shroud");

const u = new rc.UndoStack(3, 600);
let scale = 1, part = null, bd = "void";
const setScale = (v, t) => { const was = scale; u.push("scale", `scale ${was}`, () => { scale = was; }, true, t); scale = v; };
setScale(1.2, 1000); setScale(1.4, 1100); setScale(1.6, 1200);
check("3i. a slider drag is one undo step", u.size === 1);
const wasPart = part; part = "slide"; u.push("part", "part", () => { part = wasPart; }, false, 5000);
const wasBd = bd; bd = "sandbox"; u.push("backdrop", "backdrop", () => { bd = wasBd; }, false, 5100);
check("3j. Ctrl+Z takes back the backdrop first", u.undo() === "backdrop" && bd === "void" && part === "slide");
check("3k. then the part pick", u.undo() === "part" && part === null);
check("3l. then the whole drag, back to where it started", u.undo() === "scale 1" && scale === 1);
check("3m. nothing left: undo says so", u.undo() === null && u.size === 0);
const capped = new rc.UndoStack(2);
for (let i = 0; i < 5; i++) capped.push("k" + i, "s" + i, () => {}, false, i * 10000);
check("3n. the stack keeps the newest steps only", capped.size === 2 && capped.peek().label === "s4");
check("3o. Ctrl+Z and Cmd+Z undo; Shift (redo), Alt and typing in a field do not",
  rc.isUndoKey({ ctrlKey: true, code: "KeyZ" }) && rc.isUndoKey({ metaKey: true, key: "z" }) &&
  !rc.isUndoKey({ ctrlKey: true, shiftKey: true, code: "KeyZ" }) && !rc.isUndoKey({ ctrlKey: true, altKey: true, code: "KeyZ" }) &&
  !rc.isUndoKey({ ctrlKey: true, code: "KeyZ" }, true) && !rc.isUndoKey({ code: "KeyZ" }));
check("3p. the view listens for Ctrl+Z while in view (mark-up keeps its own undo)", /isUndoKey\(e,/.test(floats) && /customizeUndo\.undo\(\)/.test(floats) && /useMarkup\.getState\(\)\.on\) return;/.test(floats));
check("3q. scale, part and backdrop changes all set down a way back", /customizeUndo\.push\(`scale:/.test(floats) && /customizeUndo\.push\(`part:/.test(floats) && /customizeUndo\.push\(`backdrop:/.test(floats));
check("3r. the Customize list shows the fragments and the groups above each mesh", /fragmentParts\(\[\.\.\.partIds, \.\.\.meshes\.flatMap/.test(floats) && /data-part-fragment=/.test(floats));

const failed = results.filter((r) => !r).length;
console.log(failed ? `\n${failed} of ${results.length} FAILED` : `\nall ${results.length} passed`);
process.exit(failed ? 1 : 0);
