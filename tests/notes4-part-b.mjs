/**
 * 📝 NOTES4 Part B (tests/notes4.mjs runs it with a Builder URL): the C-Panel's line and notes in a browser, a made-up
 * feed and a stand-in Helper (tests/lib/bezel-panel.mjs).
 *   B1 the line's name (N2) and its answered ring sit right of the box, not between the keys and the words (J 07:39).
 *   B2 with two prompts in the line, the one not being typed shows no half row at the box's top (J 07:38 "the black line").
 *   B3 a sent note keeps its picture: a red numbered chip, shown big on hover, a click takes it out; while the note types
 *      itself in no "[pic" letters show (J 07:43, 07:58).
 *   B4 the notes sit on a dark ground, and the chat panels end a lead above the notes' top, also while the line grows (J 07:39, 07:44).
 *   B5 a right-click on the notes offers their ground; picking one changes it (J 07:44, 07:46).
 *   B6 a right-click on C-Panel words: 👎 puts the part in the line as a chip with the thumb (J 08:39).
 *   B7 the crosshair: Shift+Enter puts the outlined part in the line as a chip; no swap card opens (J 07:57).
 *   B8 no page errors.
 */
import { openPanel } from "./lib/bezel-panel.mjs";

export async function partB(BASE, shots, check) {
  const { browser, page, errors, shoot } = await openPanel(BASE, shots, { kept: false });
  const P = "[data-agents-left] ";
  const line = page.locator(P + "[data-terminal-line]");
  try {
    /* B1 */
    await line.click();
    await page.keyboard.type("first prompt is long enough to wrap onto a second row in the box", { delay: 5 });
    await page.keyboard.press("Shift+Enter");
    await page.keyboard.type("second", { delay: 10 });
    await page.waitForTimeout(500);
    const g = await page.evaluate((p) => {
      const r = (s) => document.querySelector(p + s)?.getBoundingClientRect();
      const box = r("[data-void-type-box]"), det = r("[data-void-line-details]");
      return { box: box && { l: Math.round(box.left), r: Math.round(box.right) }, det: det && { l: Math.round(det.left), r: Math.round(det.right) }, name: document.querySelector(p + "[data-void-letter]")?.getAttribute("data-void-letter") };
    }, P);
    check("B1. the line keeps its name (N2) with no strip of its own (🎡 WHEELBACK)", !!g.box && !g.det && g.name === "N2", JSON.stringify(g));
    /* B2 */
    const rows = await page.evaluate((p) => [...document.querySelectorAll(p + "[data-void-row]")].map((e) => getComputedStyle(e).visibility), P);
    check("B2. the prompt not being typed is hidden in the box (no half row at its top)", rows.length === 2 && rows[0] === "hidden" && rows[1] === "visible", JSON.stringify(rows));
    await shoot("1-two-prompts");
    /* Empty the line. */
    await page.keyboard.press("Control+a"); await page.keyboard.press("Control+a"); await page.keyboard.press("Delete"); /* one press takes the note he is in, two take them all */

    /* B3: a picture pasted into the line, then sent. */
    await line.click();
    await page.keyboard.type("look ", { delay: 10 });
    await page.evaluate(async ({ p }) => {
      const c = document.createElement("canvas"); c.width = 80; c.height = 60; const g = c.getContext("2d"); g.fillStyle = "#f00"; g.fillRect(0, 0, 80, 60);
      const bytes = await new Promise((ok) => c.toBlob(ok, "image/png"));
      const dt = new DataTransfer();
      dt.items.add(new File([bytes], "red.png", { type: "image/png" }));
      document.querySelector(p + "[data-terminal-line]").dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
    }, { p: P });
    /* A paste may open the picture editor first (🎯 CROSSCHIP); where it does, Done puts it at the caret. */
    await page.waitForTimeout(1000);
    if (await page.locator("[data-pastepic-done]").count()) await page.locator("[data-pastepic-done]").click();
    await page.waitForTimeout(800);
    await page.keyboard.type(" here", { delay: 10 });
    const typed = await line.inputValue();
    let sawRaw = false;
    await page.evaluate(() => { window.__rawPic = false; const mo = new MutationObserver(() => { for (const e of document.querySelectorAll("[data-stack-typing]")) if (/\[pic/.test(e.textContent ?? "")) window.__rawPic = true; }); mo.observe(document.body, { subtree: true, childList: true, characterData: true }); window.__rawMo = mo; });
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.querySelector("[data-stack-kind='sent'] [data-pic-chip]") && !document.querySelector("[data-stack-growing]"), null, { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(1200);
    sawRaw = await page.evaluate(() => { window.__rawMo?.disconnect(); return window.__rawPic; });
    const chip = page.locator("[data-stack-kind='sent'] [data-pic-chip]").first();
    const c = await page.evaluate(() => { const e = document.querySelector("[data-stack-kind='sent'] [data-pic-chip]"); return e ? { n: e.getAttribute("data-pic-chip"), src: e.hasAttribute("data-pic-chip-src"), colour: getComputedStyle(e).color } : null; });
    check("B3. the sent note's picture is a red chip with its number, its picture kept", /\[pic \d+\]/.test(typed) && !!c && c.src && /255, 77, 94/.test(c.colour), JSON.stringify({ typed, c }));
    check("B3. while the note typed itself in, no \"[pic\" letters showed", sawRaw === false);
    await chip.hover();
    await page.waitForTimeout(400);
    check("B3. hover shows the picture big", (await page.locator("[data-void-picture-big]").count()) > 0);
    await shoot("2-picture-hover");
    /* 🏷 CHIPSNEXT: a right press opens the chip's looks, with Take it out. */
    await chip.click({ button: "right" });
    await page.locator("[data-chip-menu-out]").click();
    await page.waitForTimeout(500);
    const after = await page.evaluate(() => [...document.querySelectorAll("[data-stack-kind='sent'] [data-stack-sent-words]")].map((e) => e.textContent ?? "").pop());
    check("B3. a right click takes the picture out, the words stay", (await page.locator("[data-stack-kind='sent'] [data-pic-chip]").count()) === 0 && /look/.test(after ?? "") && /here/.test(after ?? ""), JSON.stringify(after));

    /* B4 */
    await line.click();
    await page.waitForTimeout(600);
    const lift = async () => page.evaluate((p) => {
      const ol = document.querySelector("[data-note-stack]"), body = document.querySelector(p + "[data-manager-column-body]");
      if (!ol || !body) return null;
      return { olTop: Math.round(ol.getBoundingClientRect().top), bodyBottom: Math.round(body.getBoundingClientRect().bottom), ground: getComputedStyle(ol).backgroundColor, float: ol.hasAttribute("data-note-stack-float") };
    }, P);
    const l1 = await lift();
    check("B4. the notes sit on a dark ground", !!l1 && l1.ground !== "rgba(0, 0, 0, 0)", JSON.stringify(l1));
    check("B4. the chat panels end above the notes' top", !!l1 && (!l1.float || l1.bodyBottom <= l1.olTop - 10), JSON.stringify(l1));
    await page.keyboard.type("a long prompt that keeps going so the line grows taller row after row and pushes everything up with it as J types it in", { delay: 2 });
    await page.waitForTimeout(800);
    const l2 = await lift();
    check("B4. as the line grows the chats are pushed up too", !!l2 && (!l2.float || (l2.bodyBottom <= l2.olTop - 10 && l2.olTop < l1.olTop)), JSON.stringify({ l1, l2 }));
    await shoot("3-line-grown");
    await page.keyboard.press("Control+a"); await page.keyboard.press("Delete");

    /* B5 */
    const words = page.locator("[data-stack-kind='sent'] [data-stack-sent-words]").last();
    await words.click({ button: "right" });
    await page.waitForTimeout(500);
    await page.locator('[data-shard="ground"]').click();
    const ground = page.locator("[data-notes-ground]");
    const hasGround = (await ground.count()) > 0;
    if (hasGround) await page.locator("[data-notes-ground-pick='#0d1a14']").click();
    await page.waitForTimeout(300);
    const bg = await page.evaluate(() => getComputedStyle(document.querySelector("[data-note-stack]") ?? document.body).backgroundColor);
    check("B5. a right-click on the notes offers their ground; a pick changes it", hasGround && /13, 26, 20/.test(bg), JSON.stringify({ hasGround, bg }));
    await shoot("4-ground-menu");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);

    /* B6 */
    const target = page.locator(P + "[data-manager-pane]").first();
    if (await target.count()) {
      await target.click({ button: "right", position: { x: 40, y: 10 } });
      await page.waitForTimeout(500);
      if (await page.locator('[data-shard="prompt"]').count()) await page.locator('[data-shard="prompt"]').click();
      const down = page.locator('[data-shard="prompt-down"]');
      if (await down.count()) await down.click();
      await page.waitForTimeout(1500);
    }
    const v6 = await line.inputValue();
    check("B6. 👎 from the right-click puts the part in the line with the thumb", /👎 \[ui\s\d+/.test(v6), JSON.stringify(v6));
    await shoot("5-thumb-chip");
    await line.click(); await page.keyboard.press("Control+a"); await page.keyboard.press("Delete");

    /* B7 */
    const press = page.locator("[data-dissect-press]").first();
    if (await press.count()) {
      await press.click();
      await page.waitForTimeout(600);
      const head = await page.locator(P + "[data-manager-pane]").first().boundingBox();
      if (head) { await page.mouse.move(head.x + 30, head.y + 12); await page.waitForTimeout(400); await page.mouse.move(head.x + 34, head.y + 14); }
      await page.waitForTimeout(1500);
      await page.keyboard.press("Shift+Enter");
      await page.waitForTimeout(1500);
      /* 🎯 CROSSCHIP: picking goes on after a Shift pick. */
      await page.keyboard.press("Escape");
    }
    const v7 = await line.inputValue();
    const card = await page.locator("[data-live-control], [data-marklive]").count();
    check("B7. the crosshair's Shift+Enter puts the part in the line as a chip; no swap card", /\[ui\s\d+/.test(v7) && card === 0, JSON.stringify({ v7, card, press: await press.count() }));
    await shoot("6-crosshair-chip");

    /* B8 */
    const bad = errors.filter((e) => !/Unexpected token '<', "<!doctype/.test(e));
    check("B8. no page errors", bad.length === 0, bad.slice(0, 2).join(" | "));
  } catch (e) {
    check("B ran to the end", false, String(e?.stack ?? e).slice(0, 500));
  } finally {
    await browser.close();
  }
}
