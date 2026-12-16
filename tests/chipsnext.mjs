/**
 * 🏷 CHIPSNEXT (J, 12 Dec 2026): every chip is the one chip, in the look made from the two he rated 8 (the underline and the
 * arrow), in the prompt line, the notes, a sent message and a prompt box's pictures; a right press changes its look for that
 * kind or for every chip, kept over a reload; "Take it out" and a second right press take it out.
 *
 *   node --import ./tests/lib/ts-alias.mjs tests/chipsnext.mjs                                part A, no browser
 *   node --import ./tests/lib/ts-alias.mjs tests/chipsnext.mjs http://localhost:3784 [shots]
 *
 * Covers: src/features/agents/panel/chips/*, src/features/studio/interface/pick/ChipLayer.tsx
 */
const { sentRuns } = await import("../src/features/agents/panel/chips/sentChips.ts");
const { expandRefs } = await import("../src/features/agents/panel/inlineTokens.ts");
const { CHIP_PICK: L_PICK, CHIP_PREFS, cleanChipPrefs, drawnAs, inkOf, lookOf, withInk, withLook } = await import("../src/features/agents/panel/chips/look.ts");
const { checker, openPanel } = await import("./lib/bezel-panel.mjs");
const { check, done } = checker();

const REFS = { "[note 3]": 'keep the "wood" dark', "[line ANVIL]": "Run the tests", "[question 4]": "Which fade?", "[files 1]": "C:\\Users\\x\\My docs\\brief.md", "[files 1]#name": "brief.md", "[ui 2 the\u00a0line]": "drawn in a.tsx:3", "[ui 2 the line]": "drawn in a.tsx:3" };
const TYPED = "make [ui 2 the line] like [note 3] and ask [line ANVIL] about [question 4] with [files 1] on [model Opus medium] [research] [gemini audit] [nano banana] [iterations 9] done";
{
  const runs = sentRuns(expandRefs(TYPED, REFS)), chips = runs.flatMap((r) => ("chip" in r ? [r.chip] : []));
  check("A1. a sent message's spelled-out chips are read back, each with its word", chips.map((c) => `${c.kind}:${c.word}`).join("|") === "ui:the line|note:N3|chat:ANVIL|ask:4|file:brief.md|model:Opus medium|research:research|gem:audit|nano:nano|iter:×9", chips.map((c) => `${c.kind}:${c.word}`).join("|"));
  check("A1. what a chip stood for is kept whole, quotes and all", chips[1].whole === REFS["[note 3]"] && chips[4].whole === REFS["[files 1]"]);
  check("A1. the words between stay as typed", runs[0].text === "make " && runs.at(-1).text === " done");
  check("A1. plain words and unknown brackets are left alone", JSON.stringify(sentRuns("a [thing] and array[3]")) === JSON.stringify([{ text: "a [thing] and array[3]" }]));
  const p = withLook(CHIP_PREFS, "e", "pic");
  check("A2. a look for one kind leaves the rest; one for every chip lets go of it", lookOf(p, "pic") === "e" && lookOf(p, "note") === L_PICK && lookOf(withLook(p, "c"), "pic") === "c");
  check("A2. a colour on and off again; bad kept values are dropped", inkOf(withInk(p, "pic", "#112233"), "pic") === "#112233" && inkOf(withInk(withInk(p, "pic", "#112233"), "pic", ""), "pic") === "#ff4d5e" && JSON.stringify(cleanChipPrefs({ all: "z", kind: { pic: "b", x: "a" }, ink: { pic: "red" } })) === JSON.stringify({ all: L_PICK, kind: { pic: "b" }, ink: {} }));
  check("A2. look G: orders are arrows, the rest underlined", drawnAs("g", "model") === "g2" && drawnAs("g", "note") === "g1" && drawnAs("a", "model") === "a");
}
const BASE = process.argv[2]?.replace(/\/$/, "");
if (!BASE) done();

const { browser, page, errors, shoot } = await openPanel(BASE, process.argv[3] ?? null, { kept: false });
const L = "[data-agents-left] ", LINE = `${L}textarea[data-terminal-line]`, line = page.locator(LINE);
const looks = (sel) => page.evaluate((sel) => [...document.querySelectorAll(sel)].map((e) => ({ kind: e.dataset.chipKind, look: e.dataset.look, word: e.querySelector("b")?.textContent ?? "", w: Math.round(e.getBoundingClientRect().width), h: Math.round(e.getBoundingClientRect().height), cut: [...e.querySelectorAll("b > span")].some((s) => s.scrollWidth > s.clientWidth + 1) })), sel);
const mid = (sel) => page.evaluate((sel) => { const r = document.querySelector(sel)?.getBoundingClientRect(); return r ? [r.x + r.width / 2, r.y + r.height / 2] : null; }, sel);
const right = async (sel) => { const at = await mid(sel); if (!at) throw new Error(`nothing at ${sel}`); await page.mouse.move(...at); await page.mouse.click(...at, { button: "right" }); await page.waitForTimeout(250); return at; };
const menu = page.locator("[data-chip-menu]"), BOX = `${L}[data-void-input] `;
const inLine = (kind) => `${BOX}[data-chip-over][data-chip-kind="${kind}"]`;
const type = async (t) => { await line.click(); await line.fill(""); /* a line swapped whole would touch its chips, and those go whole (healTokens) */ await line.fill(t); await page.waitForTimeout(400); };
const openLine = async () => { await page.locator("[data-agents-key]").first().waitFor({ timeout: 90_000 }); await page.waitForTimeout(1500); if (!(await line.isVisible())) await page.locator("[data-agents-key]").first().click(); await line.waitFor({ timeout: 60_000 }); };
try {
  await page.evaluate((r) => { localStorage.setItem("polio.noteat.refs", JSON.stringify(r)); }, REFS);
  await page.reload({ waitUntil: "domcontentloaded" }); await page.locator("[data-agents-key]").first().waitFor({ timeout: 90_000 });
  await openLine();

  /* 1. the prompt line */
  for (const [k, t] of [["a", "make [ui 2 the line] like [note 3] and ask [line ANVIL] about [question 4]"], ["b", "with [files 1] on [model Opus medium] [research] [gemini audit] [nano banana] [iterations 9]"]]) {
    await type(t);
    const got = await looks(`${BOX}[data-chip-over]`), want = k === "a" ? "ui note chat ask" : "file model research gem nano iter";
    check(`1${k}. each chip in the line is the arrow and the line, with room for its word`, got.map((c) => c.kind).join(" ") === want && got.every((c) => c.look === L_PICK && c.word && c.h >= 14 && c.w >= 40), JSON.stringify(got));
    await shoot(`1${k}-line`);
  }
  await type("look ");
  await page.evaluate(async (sel) => {
    const c = document.createElement("canvas"); c.width = 640; c.height = 360; const g = c.getContext("2d"); g.fillStyle = "#2a6"; g.fillRect(0, 0, 640, 360); g.fillStyle = "#fd4"; g.fillRect(200, 90, 240, 180);
    const b = await new Promise((r) => c.toBlob(r, "image/png")), d = new DataTransfer(); d.items.add(new File([b], "gun.png", { type: "image/png" }));
    document.querySelector(sel).dispatchEvent(new ClipboardEvent("paste", { clipboardData: d, bubbles: true, cancelable: true }));
  }, LINE);
  await page.waitForTimeout(1200);
  if (await page.locator("[data-pastepic-done]").count()) { await page.locator("[data-pastepic-done]").click(); await page.waitForTimeout(800); }
  const pic = await page.evaluate((sel) => { const e = document.querySelector(sel); if (!e) return null; const s = getComputedStyle(e); return { bg: s.backgroundImage.slice(0, 8), size: s.backgroundSize, glyph: !!e.querySelector("i svg"), w: e.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight) }; }, inLine("pic"));
  check("1c. a picture in the line: its symbol, the whole picture, its number", pic?.bg.startsWith("url(") && pic.size === "contain" && pic.glyph && pic.w >= 14 /* H: the arrow tip takes its share; as wide as the line is high */, JSON.stringify(pic));
  await shoot("1c-picture");

  /* 2. right press: the looks, by kind, for all, kept */
  const before = await line.inputValue();
  await right(inLine("pic"));
  const box = await menu.boundingBox();
  check("2. a right press on a chip opens its nine looks inside the window, and takes nothing out", (await page.locator("[data-chip-look-pick]").count()) === 9 && box.x >= 0 && box.y >= 0 && box.x + box.width <= 1500 && box.y + box.height <= 950 && (await line.inputValue()) === before, JSON.stringify(box));
  check("2. no other right-click menu opens with it", (await page.locator("[data-part-menu], [data-look-menu], [data-small-wheel]").count()) === 0);
  await shoot("2-menu");
  await page.locator('[data-chip-look-pick="e"]').click();
  check("2. a press on a look is worn at once", (await looks(inLine("pic")))[0]?.look === "e");
  await page.keyboard.press("Escape");
  check("2. Esc shuts it", (await menu.count()) === 0);
  await type(`${before} [note 3]`);
  check("2. only that kind changed", (await looks(inLine("note")))[0]?.look === L_PICK);
  await right(inLine("note"));
  await page.locator('[data-chip-scope="every"]').click(); await page.locator('[data-chip-look-pick="c"]').click();
  await page.mouse.click(1200, 300);
  check("2. Every chip changes them all; a press elsewhere shuts the menu", (await looks(`${BOX}[data-chip-over]`)).every((c) => c.look === "c") && (await menu.count()) === 0);
  await page.reload({ waitUntil: "domcontentloaded" }); await openLine(); await page.waitForTimeout(800);
  check("2. the look is there after a reload", (await looks(inLine("note")))[0]?.look === "c", JSON.stringify(await looks(`${BOX}[data-chip-over]`)));
  await right(inLine("note"));
  await page.locator('[data-chip-scope="every"]').click(); await page.locator('[data-chip-look-pick="a"]').click();
  await page.locator("[data-chip-menu-out]").click(); await page.waitForTimeout(300);
  check("2. Take it out takes the chip out", !(await line.inputValue()).includes("[note 3]") && (await line.inputValue()).includes("[pic"), await line.inputValue());
  const at = await right(inLine("pic")); const gap = await page.evaluate(([, y]) => y - document.querySelector("[data-chip-menu-out]").getBoundingClientRect().bottom, at);
  check("2. the menu leaves the chip in view, Take it out just over it", gap > 0 && gap < 32, String(gap));
  await page.mouse.click(...at, { button: "right" }); await page.waitForTimeout(300);
  check("2. a second right press takes the chip out too", !(await line.inputValue()).includes("[pic"), await line.inputValue());

  /* 3. sent: the note and the message in the chat */
  const paste = () => page.evaluate(async (sel) => { const c = document.createElement("canvas"); c.width = 320; c.height = 180; const g = c.getContext("2d"); g.fillStyle = "#2a6"; g.fillRect(0, 0, 320, 180); g.fillStyle = "#fd4"; g.fillRect(100, 45, 120, 90); const b = await new Promise((r) => c.toBlob(r, "image/png")), d = new DataTransfer(); d.items.add(new File([b], "gun.png", { type: "image/png" })); document.querySelector(sel).dispatchEvent(new ClipboardEvent("paste", { clipboardData: d, bubbles: true, cancelable: true })); }, LINE);
  await type(""); await paste(); await page.waitForTimeout(1200);
  if (await page.locator("[data-pastepic-done]").count()) { await page.locator("[data-pastepic-done]").click(); await page.waitForTimeout(800); }
  await line.click(); await page.keyboard.press("Control+End"); await page.keyboard.insertText(` ${TYPED}`); await page.waitForTimeout(400);
  await page.keyboard.press("Enter"); await page.waitForTimeout(3500);
  const kinds = async (sel) => [...new Set((await looks(sel)).map((c) => c.kind))].sort().join(" "), all = "ask chat file gem iter model nano note pic research ui";
  const notes = await looks(`[data-stack-kind='sent'] [data-chip-kind]`);
  check("3. the note in the stack wears every chip, only as wide as its word", (await kinds(`[data-stack-kind='sent'] [data-chip-kind]`)) === all && notes.every((c) => c.look === "a" && !c.cut) && notes.find((c) => c.kind === "note").w < 60, JSON.stringify(notes));
  const inkAt = (s) => page.locator(s).first().evaluate((e) => e.style.getPropertyValue("--c")), noteInk = await inkAt("[data-stack-kind='sent'] [data-chip-kind='note']");
  await shoot("3-note");
  /* the picture taken out of the note, its words and other chips staying */
  const noteNow = () => page.evaluate(() => ({ words: [...document.querySelectorAll("[data-stack-kind='sent'] [data-stack-sent-words]")].map((e) => e.textContent).pop() ?? null, pics: document.querySelectorAll("[data-stack-kind='sent'] [data-pic-chip]").length, chips: document.querySelectorAll("[data-stack-kind='sent'] [data-chip-kind]").length }));
  const n0 = await noteNow();
  await right("[data-stack-kind='sent'] [data-pic-chip]"); const n1 = await noteNow(); await shoot("3b-note-menu");
  await page.locator("[data-chip-menu-out]").click(); await page.waitForTimeout(500); const n2 = await noteNow(); await shoot("3c-note-out");
  check("3. Take it out takes the picture out of a note, the rest stays", n0.pics === 1 && n2.pics === 0 && n2.chips === n0.chips - 1 && /make/.test(n2.words ?? ""), JSON.stringify([n0, n1, n2]));
  if (!(await page.locator(`${L}[data-void-lines]`).isVisible().catch(() => false))) await page.locator(`${L}[data-terminal-toggle]`).click();
  await page.waitForTimeout(900);
  await page.locator(`${L}[data-void-line='you']`).last().scrollIntoViewIfNeeded();
  const said = await looks(`${L}[data-void-line='you'] [data-sent-chip]`);
  check("3. the sent message in the chat shows the same chips, not spelled-out brackets", (await kinds(`${L}[data-void-line='you'] [data-sent-chip]`)) === all && said.every((c) => c.w > 20) && !/\[J dropped|\[research:/.test(await page.locator(`${L}[data-void-line='you']`).last().innerText()), JSON.stringify(said));
  await shoot("4-chat");
  check("3. a note's chip is its own colour in both", (await inkAt(`${L}[data-void-line='you'] [data-sent-chip="note"]`)) === noteInk);
  if (said.length) { await right(`${L}[data-void-line='you'] [data-sent-chip="file"]`); check("3. a right press there opens its looks, with nothing to take out", (await menu.count()) === 1 && (await page.locator("[data-chip-menu-out]").count()) === 0); await page.keyboard.press("Escape"); }
  /* The stand-in Helper answers a door it does not know with a page, which a reader of JSON says so about: not the Builder's. */
  const bad = errors.filter((e) => !/"<!doctype "\.\.\. is not valid JSON/.test(e));
  check("4. no page errors", bad.length === 0, bad.slice(0, 3).join(" | "));
} catch (e) { check("the run", false, String(e).slice(0, 700)); await shoot("stopped"); }
await browser.close();
done();
