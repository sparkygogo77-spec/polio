// 🔤 PANELFONT: J's name faces as defaults by icon, the font reel, Thickness, the dark opposite pane ground, thumbed-down names, the look menu at the right-click.
// Node part: `node tests/panelfont.mjs`. Browser part (dev server): `node --import "file:///C:/Users/Josh/Downloads/New folder/shared/pw-args.mjs" tests/panelfont.mjs http://localhost:3291`
import { readFileSync } from "node:fs";
import { PICK_GROUPS, REEL, J_PICKS, reelStep, reelIndex, reelStack, groupFor, nameFontFor, thicknessOf, thicknessLook, THICK_MAX } from "../src/features/agents/panel/fontboard/picks.ts";
import { oppositeDark, rgbOf, contrast, NO_KIT_FILL } from "../src/features/agents/panel/paneFill.ts";
import { readDowned, isDowned, NAME_RULES } from "../src/features/agents/naming/downNames.ts";

let fails = 0, n = 0;
const check = (what, ok, extra = "") => { n++; if (!ok) fails++; console.log(`${ok ? "ok  " : "FAIL"} ${what}${extra ? `  (${extra})` : ""}`); };
const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const list = src("src/features/agents/panel/fontboard/fontList.ts");

/* 1. J's four faces lead their families; every reel face is a real family of the list (so it loads). */
check("J's four faces (GODZILLA3, NIGHTBEASTS, FEEL, WASP) lead four families", J_PICKS.every((p, i) => PICK_GROUPS[i].names[0] === p));
check("two new families beside them", PICK_GROUPS.filter((g) => g.from === "new").length === 2);
const missing = REEL.filter((f) => !new RegExp(`[|"]${f.name}[|"]`).test(list)).map((f) => f.name);
check("every reel face is in the 500+ list", missing.length === 0, missing.join(", "));
check("no face twice in the reel", new Set(REEL.map((f) => f.name)).size === REEL.length);

/* 2. The reel steps one face per notch, round the end, from no face too. */
const first = reelStack(REEL[0]);
check("a step down from J's first face is the next face", reelStep(first, 1).name === REEL[1].name);
check("a step up from the first goes round to the last", reelStep(first, -1).name === REEL[REEL.length - 1].name);
check("a step from no face starts at the first", reelStep(undefined, 1).name === REEL[0].name);
check("a stack finds its place", reelIndex(`'Sacramento', cursive`) === REEL.findIndex((f) => f.name === "Sacramento"));

/* 3. The face matches the icon; the same chat always gets the same face; J's size. */
check("a bug icon gets the script family (WASP's)", groupFor("🐝", "WASP").id === "script");
check("a beast icon gets the poster family", groupFor("🦖", "GODZILLA").id === "poster");
check("a tool icon gets the tech family", groupFor("🛠", "FORGE").id === "tech");
check("a game icon gets the pixel family", groupFor("🎮", "ARCADE").id === "pixel");
check("a skull gets the creature family", groupFor("💀", "BONES").id === "beast");
const a = nameFontFor("🐝", "WASP"), b = nameFontFor("🐝", "WASP");
check("the same chat keeps its face", a.fontFamily === b.fontFamily && a.fontSize === 18);
check("a chat with no icon still gets one of J's families", ["tech", "poster", "wide", "script"].includes(groupFor("", "ANYTHING").id));

/* 4. Thickness: weights 100-900, then an outline past the heaviest; reads back what it wrote. */
check("Thickness 1 is weight 100", thicknessLook(1).weight === 100 && !thicknessLook(1).stroke);
check("Thickness 9 is weight 900 with no outline", thicknessLook(9).weight === 900 && !thicknessLook(9).stroke);
check("Thickness past 9 adds an outline", thicknessLook(THICK_MAX).weight === 900 && thicknessLook(THICK_MAX).stroke > 1);
check("every Thickness reads back the same", Array.from({ length: THICK_MAX }, (_, i) => i + 1).every((t) => thicknessOf(thicknessLook(t)) === t));
check("lookStyle draws the outline in the words' own colour", /WebkitTextStroke = `\$\{l\.stroke\}px currentColor`/.test(src("src/features/agents/panel/partLook.ts")));
check("a family is asked for with its weight range (thickness reaches it)", /wght@100\.\.900/.test(src("src/features/agents/panel/fontboard/loadFont.ts")));

/* 5. The pane ground: the name colour's opposite hue, dark like the old blue, white words readable. */
const hue = (rgb) => { const [r, g, bb] = rgb.map((v) => v / 255), mx = Math.max(r, g, bb), mn = Math.min(r, g, bb), d = mx - mn; if (!d) return 0; let h = mx === r ? ((g - bb) / d) % 6 : mx === g ? (bb - r) / d + 2 : (r - g) / d + 4; return (h * 60 + 360) % 360; };
for (const [name, c] of [["red GODZILLA3", "#ff4d4d"], ["green NIGHTBEASTS", "#5ef01f"], ["purple FEEL", "#9a6bff"], ["pink WASP", "#ff7aa8"]]) {
  const f = rgbOf(oppositeDark(c).replace(/^rgb\((\d+), (\d+), (\d+)\)$/, (_, r, g, bb) => "#" + [r, g, bb].map((x) => Number(x).toString(16).padStart(2, "0")).join("")));
  const dh = Math.abs(((hue(f) - hue(rgbOf(c)) + 540) % 360) - 180);
  check(`${name}: its ground is the opposite hue, dark, words readable`, f && dh > 155 && contrast([255, 255, 255], f) >= 4.5 && Math.max(...f) < 50, `${oppositeDark(c)}, hues ${Math.round(dh)} degrees apart`);
}
check("no colour: the old ground", oppositeDark(null) === NO_KIT_FILL && oppositeDark("#ffffff") === NO_KIT_FILL);

/* 6. Names: thumbed-down names are kept, number aside; the route is told; one real word. */
check("thumbed-down names read back, junk dropped", readDowned(["RAGEFEAR", 3, "x", "WASP"]).join() === "RAGEFEAR,WASP");
check("a thumbed-down name matches with its number aside", isDowned("RAGEFEAR2", ["RAGEFEAR"]) && !isDowned("WASP", ["RAGEFEAR"]));
check("the naming route says one real word, not two run together", /RAGEFEAR/.test(NAME_RULES) && /NAME_RULES/.test(src("src/app/api/agents/name/route.ts")) && /disliked/.test(src("src/app/api/agents/name/route.ts")));
check("the naming card sends and skips thumbed-down names", /disliked: downedNames\(\)/.test(src("src/features/agents/naming/NamingCard.tsx")) && /isDowned/.test(src("src/features/agents/naming/NamingCard.tsx")));
const am = src("src/features/agents/AgentsManager.tsx");
check("a chat pane's name has the thumb", /<NameThumb id=\{chat\.id\}/.test(am));
check("a start card's name has the thumb", /<NameThumb id=\{x\.id\}/.test(src("src/features/agents/queue/QueueLine.tsx")));
check("the pane ground follows the name colour", /fill=\{oppositeDark\(headLook\.color \?\? own\)\}/.test(am));
check("docked, ended chats' questions are in the coordinator's terminal, not among the chats", /\{isDocked \? null : carried\}/.test(am) && /isDocked && carried \? <div data-coord-carried/.test(am));
check("the side board is gone; the right-click opens the look menu", /<LookMenu /.test(src("src/features/agents/panel/PartLookPanel.tsx")) && !/import .*FontBoard/.test(src("src/features/agents/panel/PartLookPanel.tsx")));
check("the notes are a part the right-click reaches", /data-part-look="notes"/.test(src("src/features/agents/coordpanel/NoteStack.tsx")));

/* 6b. Round 2 (J, 11 Dec 03:59): every part takes a right-click; reset; icons; asking; no highlight. */
const { markOf, anyLookCss, selectorOf } = await import("../src/features/agents/panel/fontboard/anyPart.ts");
check("an unnamed part goes by its nearest own mark", markOf([["class", "data-state"], ["data-manager-cube", "title"]]) === "el:data-manager-cube");
check("state marks never name a part", markOf([["data-state", "data-open"]]) === null);
const css = anyLookCss({ "el:data-manager-cube": { color: "#ff0000", font: "'Goldman', sans-serif", weight: 900, stroke: 0.8, size: 16 }, "head:x": { color: "#00ff00" } });
check("its look reaches every part with that mark, over their own styles", css.includes("[data-agents-left] [data-manager-cube] *{") && /font-family:'Goldman', sans-serif!important/.test(css) && /-webkit-text-stroke:0.8px/.test(css) && !css.includes("head:x"));
check("a bad mark makes no rule", selectorOf("el:data-x;}body{") === null);
const plp = src("src/features/agents/panel/PartLookPanel.tsx"), lm = src("src/features/agents/panel/fontboard/LookMenu.tsx");
check("a right-click lets go of the word the browser selected", /removeAllRanges\(\)/.test(plp));
check("the menu has Reset every font, the chat's icon and an ask line", /data-panelfont-reset-all/.test(lm) && /<EmojiRow chat=\{chat\}/.test(lm) && /<AskRow /.test(lm) && /resetAllLooks/.test(src("src/features/agents/panel/partLook.ts")));
check("file tiles and question cards keep their own right-click", /data-cpanel-files-model\], \[data-qcards-answer\]/.test(plp));

/* 7. Browser: the right-click menu at the pointer beside the part, the reel turns per scroll, Thickness reaches the words. */
const URL_BASE = process.argv[2];
if (URL_BASE) {
  const { openPanel } = await import("./lib/bezel-panel.mjs");
  const SHOTS = process.argv[3];
  const { browser, page, errors, shoot } = await openPanel(URL_BASE.replace(/\/$/, ""), SHOTS ?? null, { kept: false });
  const L = "[data-agents-left] ";
  try {
    const pane = page.locator(L + "[data-manager-pane]:has([data-manager-pane-head])").first();
    const name = pane.locator("[data-manager-name]").first();
    await name.waitFor({ timeout: 30000 });
    const part = await name.getAttribute("data-part-look");
    const face = await name.evaluate((el) => getComputedStyle(el).fontFamily);
    check("a chat name with no look of J's wears one of his faces, at his size", REEL.some((f) => face.includes(f.name)) && (await name.evaluate((el) => getComputedStyle(el).fontSize)) === "18px", face);
    const ground = await pane.evaluate((el) => { const fills = [el, ...el.querySelectorAll("*")].map((x) => getComputedStyle(x).backgroundColor); return fills; });
    const nameInk = await name.locator("[data-manager-name-words]").evaluate((el) => getComputedStyle(el).color);
    const want = await page.evaluate(() => 0); void want;
    check("the pane's ground is no longer the one old blue", !ground.slice(0, 3).includes("rgb(12, 10, 24)"), `${ground.slice(0, 3).join(" / ")} under ${nameInk}`);
    await name.hover();
    check("hovering the name shows its 👎", (await pane.locator("[data-name-thumb]").count()) === 1);
    const r = await name.boundingBox();
    await page.mouse.click(r.x + Math.min(30, r.width / 2), r.y + r.height / 2, { button: "right" });
    const menu = page.locator("[data-panelfont-menu]");
    await menu.waitFor({ timeout: 5000 }).catch(() => {});
    check("a right-click opens the look menu for that part", (await menu.getAttribute("data-part-look-panel").catch(() => null)) === part, String(part));
    /* 📝 NOTELINE (J, 11 Dec): the menu is a wheel at the pointer; each key opens its few controls beside the ring. */
    await page.locator('[data-shard="font"]').click();
    await page.waitForTimeout(250);
    const m = await page.locator("[data-small-wheel-tag]").boundingBox().catch(() => null), pr = await name.boundingBox();
    const over = m && pr && !(m.x >= pr.x + pr.width - 1 || m.x + m.width <= pr.x + 1 || m.y >= pr.y + pr.height - 1 || m.y + m.height <= pr.y + 1);
    check("a key's controls open beside the part, never over it", !!m && !over, JSON.stringify(m));
    await shoot("1-menu");
    const reel = page.locator("[data-panelfont-reel]");
    const rb = await reel.boundingBox();
    await page.mouse.move(rb.x + rb.width / 2, rb.y + rb.height / 2);
    const faces = [];
    for (let i = 0; i < 3; i++) {
      await page.mouse.wheel(0, 100);
      await page.waitForTimeout(200);
      faces.push(await name.evaluate((el) => getComputedStyle(el).fontFamily.split(",")[0]));
    }
    check("each scroll notch puts the next face on the part", new Set(faces).size === 3, faces.join(" | "));
    await page.waitForTimeout(1500);
    await shoot("2-scrolled");
    await page.locator('[data-shard="size"]').click();
    await page.locator("[data-panelfont-thick]").fill("12");
    await page.waitForTimeout(200);
    const st = await name.evaluate((el) => { const s = getComputedStyle(el.querySelector("[data-manager-name-words]") ?? el); return [s.fontWeight, s.webkitTextStrokeWidth]; });
    check("Thickness at its top makes the name heaviest with an outline", st[0] === "900" && parseFloat(st[1]) > 1, st.join(" "));
    await page.locator("[data-panelfont-thick]").fill("2");
    await page.waitForTimeout(200);
    const thin = await name.evaluate((el) => getComputedStyle(el.querySelector("[data-manager-name-words]") ?? el).fontWeight);
    check("Thickness down makes it thin", thin === "200", thin);
    await shoot("3-thin");
    await page.mouse.click(5, 940);
    await page.waitForTimeout(200);
    check("a click off the menu closes it", (await page.locator("[data-panelfont-menu]").count()) === 0);
  } catch (e) { check("ran", false, String(e).slice(0, 300)); }
  check("no page errors", errors.length === 0, errors.slice(0, 3).join(" / "));
  await browser.close();
}
console.log(`${n - fails}/${n} passed`);
process.exit(fails ? 1 : 0);
