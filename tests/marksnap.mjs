// ✏️ MARKSNAP: Mark up left-overs (J's marks of 8 Dec 02:13, 02:16, 02:18, 17:37, 19:58).
// Part A (Node only): each point is wired where J sees it.
//   node --experimental-strip-types tests/marksnap.mjs
// Part B (a dev server): the Builder opens with the changes compiled and no page error.
//   node --experimental-strip-types --import "file:///C:/Users/Josh/Downloads/New folder/shared/pw-args.mjs" tests/marksnap.mjs http://localhost:3304
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");
let pass = 0, fail = 0;
const check = (name, ok, why = "") => { ok ? pass++ : fail++; console.log(`${ok ? "PASS" : "FAIL"} ${name}${ok || !why ? "" : `: ${why}`}`); };

/* 1. 02:13: the floating twin never swaps the workspace on hover. */
const am = read("src/features/agents/AgentsManager.tsx");
check("1 floating panel: pointing at a question in the twin leaves the workspace alone",
  /onPreview: \(id: string \| null\) => \{\n\s*if \(pinnedAsk \|\| twin\) return;/.test(am) && /onHover: \(sl: Slide, on: boolean\) => \{\n\s*if \(pinnedAsk \|\| twin\) return;/.test(am));

/* 2. 02:16 + 19:58: the paste bar goes once its line is said; a picked snapshot dims all around it. */
const pl = read("src/features/pasteup/PasteLayer.tsx");
check("2a stuck box: the bar's last line clears after 8 s", /setTimeout\(\(\) => setSaid\(""\), 8000\)/.test(pl));
check("2b snapshot darkens around it (a mask with a hole per picture)", /data-pasteup-dim=/.test(pl) && /<mask id="pasteup-dim-mask">/.test(pl) && /fill="#000"/.test(pl));
check("2c the dim stays while marking the picture last picked", /marking && focus && layers\.some/.test(pl));

/* 3. 02:16 picture 3: each option's note row under that option, never one shared row at the foot. */
const qs = read("src/features/agents/panel/QuestionStack.tsx");
const inOption = qs.indexOf("data-qbox-judge-under={x.key}"), listEnd = qs.indexOf("</ul>", inOption);
check("3 one note per option: the Judge row sits inside the option's own place", inOption > 0 && listEnd > inOption && !/data-qbox-judge=\{at\}/.test(qs) && /option=\{x\.key\}/.test(qs));

/* 4. 17:37: the sandbox's menus are parts to Mark up's Move (Remove) and its controls ride on the model. */
const ml = read("src/features/markup/MarkupLayer.tsx");
check("4a Mark up's Move/Remove reaches the consoles over the sandbox", /function passHoles\(holes: Box\[\]\) \{\n\s*if \(partPick\) return;/.test(ml) && /partPick = mode === "builder" && \(tool === "move"/.test(ml));
const mw = read("src/features/markup/model/MarkWords3d.tsx");
check("4b stretch x/y/z and colour on the mark in the scene", /data-mark-stretch=\{a\}/.test(mw) && /session\.setStretch\(n, axis/.test(mw) && /session\.setColour\(n, e\.target\.value\)/.test(mw) && /<OnModel /.test(mw));
const stretchFrom = (from, dx) => Number(Math.min(10, Math.max(0.1, from * 2 ** (dx / 60))).toFixed(2));
check("4c a 60 px drag doubles, -60 halves, the ends hold", stretchFrom(1, 60) === 2 && stretchFrom(1, -60) === 0.5 && stretchFrom(8, 600) === 10 && stretchFrom(0.2, -600) === 0.1 && mw.includes("from * 2 ** (dx / 60)"));
const p3 = read("src/features/markup/model/Mark3dPanel.tsx");
check("4d no x/y/z keys in the console", !/StretchHandle|data-mark-stretch-key|"x ×|Y↔|Z↔/.test(p3));

/* 5. 02:18: picking the C-Panel floats the live panel instead of a copy. */
const pm = read("src/features/studio/interface/pick/PickMode.tsx");
check("5 imported coordinator panel is the live one", /export function livePanelPick/.test(pm) && /const whole = livePanelPick\(el\);/.test(pm) && /f\.setFloat\(true\)/.test(pm) && pm.indexOf("livePanelPick(el)") < pm.indexOf("await takePart(el)"));

/* 6. 19:58: J hands a kit to a chat himself. */
const st = read("src/features/agents/skilltree/SkillTree.tsx");
check("6 kits: Give it to a chat, one note to the coordinator", /data-kit-give=\{k\.id\}/.test(st) && /postPress\(\{ kind: "note", target: "coordinator", text: giveWords\(k, c\) \}\)/.test(st) && /<GiveKit k=\{k\}/.test(st));

/* Part B: the Builder compiles and opens with no page error. */
const url = process.argv[2];
if (url) {
  const { chromium } = await import("playwright-core");
  const browser = await chromium.launch(globalThis.PW_ARGS ?? {});
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${url}/builder`, { waitUntil: "domcontentloaded", timeout: 240000 });
  await page.waitForSelector("[data-agents-docked], [data-studio-scroll]", { timeout: 180000 }).catch(() => {});
  await page.waitForTimeout(3000);
  /* nextjs-portal always holds the dev tools badge; an error shows as a dialog inside its shadow root. */
  const overlay = await page.evaluate(() => [...document.querySelectorAll("nextjs-portal")].filter((p) => p.shadowRoot?.querySelector("[data-nextjs-dialog], [data-nextjs-dialog-overlay]")).length);
  check("B1 /builder opens, no page error, no error overlay", errors.length === 0 && overlay === 0, errors.slice(0, 2).join(" | ") || `overlay ${overlay}`);
  await browser.close();
}

console.log(`\n${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
