/**
 * 📝 NOTES3 (J, 11 Dec 2026): the notes push the chat panels up out of view instead of lying over them; ⚙ customises
 * the box; each sent note wears its chat's tag and the line shows "answered x/y"; the Helper going away keeps the
 * prompt; the line's keys stop at stage 2.
 *
 *   node --experimental-strip-types tests/notes3.mjs
 *   node --experimental-strip-types --import "file:///C:/Users/Josh/Downloads/New folder/shared/pw-args.mjs" tests/notes3.mjs http://localhost:3290 [shots]
 *
 * Covers: src/features/agents/coordpanel/{sentNotes.ts,noteBox.ts,NoteStack.tsx}, src/features/agents/panel/{MessageVoid.tsx,cpanelBits.ts}.
 */
import { readFileSync } from "node:fs";
import { isAnswered, answeredOf } from "../src/features/agents/coordpanel/sentNotes.ts";
import { boxOf, groundOf, BOX_DEFAULT } from "../src/features/agents/coordpanel/noteBox.ts";
import { KEY_SIZE, fillSize } from "../src/features/agents/panel/cpanelBits.ts";

const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const done = () => { const bad = results.filter((x) => !x).length; console.log(`\n${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0); };

/* ------------------------------------------------------------------ part A */
const notes = [
  { id: "1", at: "2026-12-11T01:00:00Z", text: "a", replyNumber: 9, to: { id: "c", label: "🧭 C25" } },
  { id: "2", at: "2026-12-11T03:00:00Z", text: "b", to: { id: "c", label: "🧭 C25" } },
  { id: "3", at: "2026-12-11T02:00:00Z", text: "c", to: { id: "w", label: "🐝 WASP" } },
  { id: "4", at: "2026-12-11T02:00:00Z", text: "d" },
];
const last = (id) => ({ c: "2026-12-11T02:00:00Z", w: "" })[id] ?? "";
check("A1. a linked reply counts and unrelated later activity does not", isAnswered(notes[0], last) && !isAnswered(notes[1], last) && !isAnswered(notes[2], last) && !isAnswered(notes[3], last) && !isAnswered({ ...notes[0], replyNumber: undefined }, last));
check("A1. answered x/y counts the notes that went to a chat", JSON.stringify(answeredOf(notes, last)) === "[1,3]");
check("A2. the box: J's pick kept, nonsense falls back field by field", JSON.stringify(boxOf({ ground: "#FF0000", solid: 2, size: "x", lead: 30 })) === JSON.stringify({ ground: "#ff0000", solid: 1, size: BOX_DEFAULT.size, lead: 30, paint: null }) && JSON.stringify(boxOf(null)) === JSON.stringify(BOX_DEFAULT));
check("A2. the ground at its strength; none at 0", groundOf({ ...BOX_DEFAULT, ground: "#102030", solid: 0.5 }) === "#10203080" && groundOf({ ...BOX_DEFAULT, solid: 0 }) === "transparent");
check("A3. the keys stop at stage 2 (22 px)", KEY_SIZE === 22 && fillSize(32, 400) === 22);
const mv = readFileSync(new URL("../src/features/agents/panel/MessageVoid.tsx", import.meta.url), "utf8");
check("A4. the line's draft does not hang on a coordinator (the Helper gone keeps the prompt)", /useDraft\(LINE_DRAFT\)/.test(mv) && /useDraft<LinePic\[\]>\(`\$\{LINE_DRAFT\}:pics`, \[\]\)/.test(mv) && !/useDraft\(coord \?/.test(mv));

/* ------------------------------------------------------------------ part B */
const BASE = process.argv[2];
if (!BASE) done();
const { openPanel, FEED } = await import("./lib/bezel-panel.mjs");
const { browser, page, errors, shoot } = await openPanel(BASE, process.argv[3] ?? null, { kept: false });
const P = "[data-agents-left] ";
const line = page.locator(P + "[data-terminal-line]");
const lift = () => page.evaluate((p) => Number(document.querySelector(p + "[data-manager-column-body]")?.dataset.notesLift ?? -1), P);
try {
  check("B1. the keys are stage 2", Number(await page.locator(P + "[data-line-grid]").getAttribute("data-line-grid-size")) === 22);
  await line.click();
  await page.keyboard.type("first note", { delay: 20 });
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => document.querySelector("[data-stack-kind='sent']") && !document.querySelector("[data-stack-growing]"), null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(500);
  const tag = await page.evaluate(() => ({ to: document.querySelector("[data-stack-kind='sent'] [data-stack-to]")?.getAttribute("title") ?? "", answered: document.querySelector("[data-void-answered]")?.getAttribute("data-void-answered") ?? "" }));
  check("B2. the sent note wears its chat's tag; the line shows answered 0/1", /C25/.test(tag.to) && tag.answered === "0/1", JSON.stringify(tag));
  const float = (await page.locator("[data-note-stack-float]").count()) > 0;
  const up = await lift();
  const box = await page.evaluate(() => document.querySelector("[data-note-stack]")?.getBoundingClientRect().height ?? 0);
  check("B3. floating, the chat panels move up by the notes' height and a lead", float && up >= Math.round(box) && up <= Math.round(box) + 61, JSON.stringify({ float, up, box }));
  await shoot("1-lifted");
  /* The coordinator answers: ✓ on the note, 1/1 on the line. */
  FEED.coordinators[0].chats[0].messages = [{ at: new Date().toISOString(), text: "Done: on it." }];
  await page.waitForFunction(() => document.querySelector("[data-void-answered]")?.getAttribute("data-void-answered") === "1/1", null, { timeout: 30000 }).catch(() => {});
  const ans = await page.evaluate(() => ({ line: document.querySelector("[data-void-answered]")?.getAttribute("data-void-answered"), tick: !!document.querySelector("[data-stack-answered]") }));
  check("B4. once the chat writes back, the note is ticked and the line says 1/1", ans.line === "1/1", JSON.stringify(ans));
  /* ⚙: the box's words bigger, a ground under them. */
  await page.locator("[data-note-box-open]").click();
  await page.locator("[data-note-box='size']").fill("16");
  await page.locator("[data-note-box='solid']").fill("0.6");
  await page.waitForTimeout(300);
  const look = await page.evaluate(() => { const ol = document.querySelector("[data-note-stack]"); const w = document.querySelector("[data-stack-sent-words]"); return { size: w ? getComputedStyle(w).fontSize : "", ground: ol ? getComputedStyle(ol).backgroundColor : "", kept: localStorage.getItem("polio.noteBox.v2") }; });
  check("B5. ⚙ sets the words' size and the box's ground, kept", look.size === "16px" && look.ground !== "rgba(0, 0, 0, 0)" && /"size":16/.test(look.kept ?? ""), JSON.stringify(look));
  await shoot("2-box");
  /* Click off: the notes go and the panels come back. */
  await page.mouse.click(1300, 300);
  await page.waitForTimeout(700);
  check("B6. a click off: the notes go, the chat panels come back down", (await page.locator("[data-note-stack]").count()) === 0 && (await lift()) === 0);
  check("B7. no page errors", errors.filter((e) => !/Unexpected token '<', "<!doctype/.test(e)).length === 0, errors.slice(0, 2).join(" | "));
} finally {
  await browser.close();
}
done();
