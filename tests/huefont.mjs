// 🎨 HUEFONT: red on base, green here. No server: node tests/huefont.mjs
//  1. a board font picked by NAME ("display", "handwritten") reaches the live part as a real CSS stack; size, weight, align ride along
//  2. the board's copy wears the look on the part and everything inside it (wordsCss), colour as words, never a fill
//  3. the wheel opens clear of the part, outside the board's edge when there is room
//  4. the side board offers hundreds of families and a spectrum that round-trips a colour
import fs from "node:fs";

let bad = 0;
const check = (what, ok, got = "") => { console.log(`${ok ? "PASS" : "FAIL"} ${what}${ok ? "" : `  (got ${got})`}`); if (!ok) bad++; };
const tryImport = async (p) => { try { return await import(p); } catch (e) { return { missing: String(e.message).slice(0, 90) }; } };

const FAMILY = { display: "'Impact', 'Arial Black', ui-sans-serif, sans-serif", handwritten: "'Segoe Print', 'Comic Sans MS', cursive", serif: "Georgia, 'Times New Roman', serif" };
const W = await tryImport("../src/features/agents/panel/wordsLook.ts");
const disp = W.wordsLook?.({ font: { family: "display" } }, FAMILY) ?? {};
check("a family picked by name is its CSS stack, not the bare name", disp.font === FAMILY.display, JSON.stringify(disp));
const hand = W.wordsLook?.({ font: { family: "handwritten", face: "Caveat" } }, FAMILY) ?? {};
check("a carried face goes first, its family's stack behind it", hand.font === `"Caveat", ${FAMILY.handwritten}`, JSON.stringify(hand));
const all = W.wordsLook?.({ colour: { text: "oklch(0.95 0.32 269)" }, font: { size: 1.4, weight: 700 }, text: { align: "end" } }, FAMILY) ?? {};
check("size, weight and align ride with colour", all.color === "oklch(0.95 0.32 269)" && all.scale === 1.4 && all.weight === 700 && all.align === "right", JSON.stringify(all));
const css = W.wordsCss?.({ color: "#f00", font: "serif", align: "center" }) ?? {};
check("the copy's words css colours the words (no fill) and sets font and align", css.color === "#f00" && css["-webkit-text-fill-color"] === "#f00" && !css.background && !css["background-color"] && css["font-family"] === "serif" && css["text-align"] === "center", JSON.stringify(css));

const reflow = fs.readFileSync(new URL("../src/features/studio/interface/pick/reflow.ts", import.meta.url), "utf8");
check("the copy puts the words look on every element inside the part", /el\.querySelectorAll<HTMLElement>\("\*"\)[^]{0,600}?d\.words/.test(reflow));
const real = fs.readFileSync(new URL("../src/features/studio/interface/pick/realParts.ts", import.meta.url), "utf8");
check("the live part's look waits for Confirm (staged, not set)", /stagePartLook\(name, l/.test(real) && !/setPartLook\(name, \{ color/.test(real));

const C = await tryImport("../src/features/studio/radial/clearSpot.ts");
const part = { left: 600, top: 400, right: 800, bottom: 440 }, board = { left: 400, top: 100, right: 1000, bottom: 800 };
const scr = { w: 1600, h: 1000, below: 220 }, R = 195;
const at = C.clearSpot?.({ x: 620, y: 420 }, part, board, R, scr) ?? [620, 420];
const overlaps = (r, [x, y]) => x + R > r.left && x - R < r.right && y + R > r.top && y - R < r.bottom;
check("the wheel opens clear of the part it is about", !overlaps(part, at), JSON.stringify(at));
check("…and outside the board's edge when there is room", !overlaps(board, at), JSON.stringify(at));
const tight = C.clearSpot?.({ x: 620, y: 420 }, part, { left: 0, top: 0, right: 1600, bottom: 1000 }, R, scr) ?? [620, 420];
check("a board that fills the screen: the wheel still stands clear of the part", !overlaps(part, tight), JSON.stringify(tight));

const F = await tryImport("../src/features/agents/panel/fontboard/fontList.ts");
check("the side board offers hundreds of families", (F.FONT_LIST?.length ?? 0) >= 300, String(F.FONT_LIST?.length ?? F.missing));
check("a family's stack names it first", F.stackOf?.({ name: "Lobster", kind: "display" })?.startsWith("'Lobster',") && F.familyIn?.("'Lobster', Impact")?.name === "Lobster");
const S = fs.existsSync(new URL("../src/features/agents/panel/fontboard/Spectrum.tsx", import.meta.url)) ? fs.readFileSync(new URL("../src/features/agents/panel/fontboard/Spectrum.tsx", import.meta.url), "utf8") : "";
check("the side board has a colour spectrum (square and hue strip)", /data-huefont-sv/.test(S) && /data-huefont-hue/.test(S));

const radial = fs.readFileSync(new URL("../src/features/studio/radial/RadialMenu.tsx", import.meta.url), "utf8");
check("the green level is cut on the blue rings", /const G = BLUE_RINGS;/.test(radial));

console.log(bad ? `${bad} failed` : "all passed");
process.exit(bad ? 1 : 0);
