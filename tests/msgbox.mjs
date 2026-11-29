#!/usr/bin/env node
/**
 * ✉ MSGBOX: THE MESSAGE BOX KEEPS EVERY PICTURE WITH ITS LINE AND NEVER SAYS "TOO FULL" (J, 27 Nov 2026: "too full to
 * keep it? not parked? i wanted to add a 2nd image from another interface in the same prompt and instead it turned
 * into this parked prompt that i cant edit and have to send? … the prompts shouldnt fold without me and each line
 * should clearly have its pictures on the same line just aligned right"; brief Pleo/handovers/open/msgbox-brief.md).
 *
 *   1. parked prompts live in IndexedDB: with localStorage full, a prompt with a picture still parks, survives a
 *      reload, and what an older Builder parked in localStorage is moved over and kept;
 *   2. a second picture joins the prompt being written, on the line being typed; nothing parks on its own;
 *   3. Edit on a parked prompt puts its words and pictures back in the box, each picture on its line;
 *   4. J's sent lines stay open until he presses one to fold it;
 *   5. each line's pictures sit at that line's right end, in the box and in the sent lines.
 *   Part 2 (coordinator 34, J's Builder asks of 28 Nov): P2.1 picking a part on the board never parks the prompt being
 *   written, it only adds that picture to the line being typed; P2.2 the terminal shows the picture itself on its line,
 *   not "(picture 1 below)" and a "Picture J added: …" row.
 *
 * Part A, no browser: the pure parts (park/lines.ts, panel/textPrefs.ts). Part B, the Builder with a stand-in Helper.
 *
 *   npx next dev --webpack -p 3118
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/msgbox.mjs http://localhost:3118 [shots-dir]
 *
 * Covers: src/features/agents/park/park.ts, park/ParkTray.tsx, panel/MessageVoid.tsx, panel/ChatText.tsx,
 *         panel/textPrefs.ts, panel/voidFeed.ts
 */
import { checker, openPanel } from "./lib/bezel-panel.mjs";

const { check, done } = checker();

/* ------------------------------------------------------------------ part A */
const P = await import("../src/features/agents/park/lines.ts");
const T = await import("../src/features/agents/panel/textPrefs.ts");
check("2. typing on the same line keeps a picture there", P.lineAfter(1, "a\nb", "a\nbc") === 1);
check("2. a new line above moves a picture down", P.lineAfter(1, "a\nb", "a\nx\nb") === 2);
check("2. Enter at the very start of its line pushes it down with its words", P.lineAfter(1, "a\nb", "a\n\nb") === 2);
check("2. Enter at the end of its line leaves it on its line", P.lineAfter(1, "a\nb", "a\nb\n") === 1);
check("2. a line taken out above moves it up", P.lineAfter(2, "a\nb\nc", "a\nc") === 1);
check("2. its own line joined to the one above: it goes with it", P.lineAfter(1, "a\nb", "ab") === 0);
const rows = T.noteLines("one\n\ntwo");
check("5. a sent line knows the row it started on", rows.length === 2 && rows[0].row === 0 && rows[1].row === 2, JSON.stringify(rows));

/* ------------------------------------------------------------------ part B */
const BASE = (process.argv[2] ?? "").replace(/\/$/, "");
if (!BASE) done();
const { browser, page, errors, shoot, posts } = await openPanel(BASE, process.argv[3] ?? null, { kept: false });
const L = "[data-agents-left] ";
const pasteInto = (colour) => page.evaluate((colour) => {
  const el = document.querySelector("[data-agents-left] [data-void-text-input]");
  /* A big, noisy picture, so it is a real weight in storage. */
  const c = document.createElement("canvas"); c.width = 900; c.height = 700; const g = c.getContext("2d");
  for (let i = 0; i < 4000; i++) { g.fillStyle = `hsl(${(i * 37) % 360} 80% ${30 + (i % 40)}%)`; g.fillRect((i * 97) % 900, (i * 53) % 700, 14, 14); }
  g.fillStyle = colour; g.fillRect(0, 0, 120, 90);
  const bin = atob(c.toDataURL("image/png").split(",")[1]);
  const dt = new DataTransfer();
  dt.items.add(new File([Uint8Array.from(bin, (ch) => ch.charCodeAt(0))], "shot.png", { type: "image/png" }));
  el.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
}, colour);
const linePics = () => page.evaluate(() => [...document.querySelectorAll("[data-agents-left] [data-void-line-pics]")].map((s) => [Number(s.getAttribute("data-void-line-pics")), s.querySelectorAll("[data-void-picture]").length]));
const openBox = async () => {
  await page.locator("[data-agents-key]").first().waitFor({ timeout: 90_000 });
  if (!(await page.locator(`${L}[data-terminal-line]`).isVisible().catch(() => false))) await page.locator("[data-agents-key]").first().click();
  await page.locator(`${L}[data-terminal-line]`).waitFor({ timeout: 60_000 });
  if (!(await page.locator(`${L}[data-void-lines]`).isVisible().catch(() => false))) await page.locator(`${L}[data-terminal-toggle]`).click();
  await page.waitForTimeout(1500);
  if (!(await page.locator(`${L}[data-park-card]`).count()) && (await page.locator(`${L}[data-park-toggle='shut']`).count())) await page.locator(`${L}[data-park-toggle]`).click();
};
try {
  /* An older Builder's parked prompt in localStorage, and localStorage filled to the brim beside it. */
  await page.evaluate(() => {
    localStorage.setItem("polio.park.v1", JSON.stringify([{ id: "pold1", at: new Date().toISOString(), text: "an old parked prompt", target: "local_00000025-0000-4000-8000-000000000000", targetName: "C25", edits: [], pics: {}, pictures: [] }]));
    const chunk = "x".repeat(256 * 1024);
    for (let i = 0; i < 80; i++) { try { localStorage.setItem(`msgbox.filler.${i}`, chunk); } catch { break; } }
  });
  await page.reload();
  await openBox();
  const box = page.locator(`${L}[data-void-text-input]`);
  check("1. the old parked prompt was moved over and kept", (await page.locator(`${L}[data-park-card='pold1']`).count()) === 1);
  check("1. and localStorage let go of it", await page.evaluate(() => localStorage.getItem("polio.park.v1") === null));

  /* Part 2: line one with a picture, line two with a second picture (pasted "from another interface"). */
  await box.click();
  await box.type("the settings body");
  await pasteInto("#e33");
  await page.locator(`${L}[data-void-picture]`).first().waitFor({ timeout: 8000 });
  await page.keyboard.press("Shift+Enter");
  await box.type("this is where it should live");
  await pasteInto("#3e3");
  await page.waitForTimeout(800);
  check("2. the second picture joined the prompt: nothing parked", (await page.locator(`${L}[data-park-card]`).count()) === 1 && (await box.inputValue()).includes("the settings body\nthis is where it should live"), await box.inputValue());
  check("2. each picture is on the line it was added on", JSON.stringify(await linePics()) === "[[0,1],[1,1]]", JSON.stringify(await linePics()));
  await page.keyboard.press("Home");
  await page.keyboard.press("Shift+Enter");
  await page.waitForTimeout(300);
  check("2. a new line made above moves the picture down with its words", JSON.stringify(await linePics()) === "[[0,1],[2,1]]", JSON.stringify(await linePics()));
  await page.keyboard.press("Backspace");
  await page.waitForTimeout(300);
  /* Part 5 in the box: the pictures sit at the right end of their line, level with it. */
  const geo = await page.evaluate(() => {
    const wrap = document.querySelector("[data-agents-left] [data-void-type-box]").getBoundingClientRect();
    return [...document.querySelectorAll("[data-agents-left] [data-void-box-line]")].map((row) => {
      const r = row.getBoundingClientRect(), pic = row.querySelector("[data-void-picture]")?.getBoundingClientRect();
      return pic ? { right: Math.round(wrap.right - pic.right), dy: Math.round(pic.top - r.top) } : null;
    });
  });
  check("5. in the box, each picture is at the right end of its own line", geo.length === 2 && geo.every((g) => g && g.right >= 0 && g.right < 12 && Math.abs(g.dy) <= 3), JSON.stringify(geo));
  await shoot("1-box-two-lines");

  /* Part 1: localStorage is full, yet Park keeps it, and a reload brings it back with its pictures. */
  await page.locator(`${L}[data-void-park]`).click();
  await page.waitForTimeout(800);
  const says = await page.locator(`${L}[data-void-says]`).textContent();
  check("1. Park with localStorage full: parked, no 'too full'", !/too full/i.test(says) && (await page.locator(`${L}[data-park-card]`).count()) === 2 && (await box.inputValue()) === "", says);
  await page.waitForTimeout(800);
  await page.reload();
  await openBox();
  const fresh = page.locator(`${L}[data-park-card]:not([data-park-card='pold1'])`);
  check("1. after a reload it is still parked, both pictures with it", (await fresh.count()) === 1 && (await fresh.locator("[data-park-thumb]").count()) === 2);

  /* Part 3: Edit puts it back, each picture on its line. */
  await fresh.locator("[data-park-edit]").click();
  await page.waitForTimeout(500);
  check("3. Edit puts the words back in the box", (await box.inputValue()) === "the settings body\nthis is where it should live", await box.inputValue());
  check("3. and each picture back on its line", JSON.stringify(await linePics()) === "[[0,1],[1,1]]", JSON.stringify(await linePics()));

  /* Part 2, P2.1: a part picked on the board joins the line being typed (the second), and nothing parks. */
  await box.click();
  await page.keyboard.press("Control+End");
  await page.keyboard.press("ArrowUp"); await page.keyboard.press("ArrowDown");
  const part = await page.evaluate(() => {
    for (const el of document.querySelectorAll("[data-node-id]")) {
      const r = el.getBoundingClientRect();
      const x = r.x + r.width / 2, y = r.y + r.height / 2;
      if (r.width < 30 || r.height < 16 || r.width > 500 || x < 380 || x > innerWidth - 40 || y < 80 || y > innerHeight - 80) continue;
      if (document.elementFromPoint(x, y)?.closest("[data-node-id]") !== el) continue;
      return { x, y, id: el.getAttribute("data-node-id") };
    }
    return null;
  });
  const cardsBefore = await page.locator(`${L}[data-park-card]`).count();
  if (part) await page.mouse.click(part.x, part.y);
  await page.locator(`${L}[data-void-line-pics='1'] [data-void-picture]:nth-child(2)`).waitFor({ timeout: 15000 }).catch(() => {});
  check("P2.1 a part picked on the board joins the line being typed", !!part && JSON.stringify(await linePics()) === "[[0,1],[1,2]]", JSON.stringify({ part, pics: await linePics() }));
  check("P2.1 and nothing parked", (await page.locator(`${L}[data-park-card]`).count()) === cardsBefore && (await box.inputValue()) === "the settings body\nthis is where it should live");
  check("P3.1 the click on the board left his box open, the line as it was", await page.locator(`${L}[data-void-lines]`).isVisible() && (await box.inputValue()) === "the settings body\nthis is where it should live");
  const iterAt = await page.evaluate(() => {
    const k = document.querySelector("[data-agents-left] [data-void-iter]")?.getBoundingClientRect(), b = document.querySelector("[data-agents-left] [data-void-type-box]")?.getBoundingClientRect();
    return k && b ? { gap: Math.round(k.left - b.right), overlap: Math.min(k.bottom, b.bottom) - Math.max(k.top, b.top), glyph: !!document.querySelector("[data-agents-left] [data-void-iter] [data-iter-glyph]") } : null;
  });
  check("P3.2 Iterations is a glyph key at the right of the line, not above it", !!iterAt && iterAt.glyph && iterAt.gap >= 0 && iterAt.gap < 40 && iterAt.overlap > 10, JSON.stringify(iterAt));
  await shoot("1b-board-pick-on-line-2");

  /* Parts 4 and 5 in the terminal: send it, the lines are open, each with its picture at its right. */
  await page.evaluate(() => { for (let i = 0; i < 80; i++) localStorage.removeItem(`msgbox.filler.${i}`); });
  posts.length = 0;
  await box.click();
  await page.keyboard.press("Enter");
  await page.waitForTimeout(2500);
  const sent = posts.filter((x) => x.path === "/lanes/press").pop();
  check("5. one message with both pictures, each said on its line", sent?.kind === "markup" && (sent.edits ?? []).filter((e) => e.picture?.data).length === 3 && /on line 1/.test(sent.summary ?? "") && /on line 2/.test(sent.summary ?? ""), JSON.stringify(sent ? { kind: sent.kind, summary: sent.summary } : null));
  const you = page.locator(`${L}[data-void-line='you']`).last();
  await you.waitFor({ timeout: 5000 });
  const rowsNow = await you.evaluate((li) => {
    const right = li.getBoundingClientRect().right;
    return [...li.querySelectorAll("[data-you-line]")].map((b) => {
      const pic = [...b.querySelectorAll("[data-you-pic]")].pop()?.getBoundingClientRect(), t = b.querySelector("[data-you-text]").getBoundingClientRect();
      return { open: b.getAttribute("data-you-open"), text: b.querySelector("[data-you-text]").textContent, pic: pic ? { right: Math.round(right - pic.right), dy: Math.round(pic.top - t.top) } : null };
    });
  });
  check("4. every sent line is open until he folds it", rowsNow.length >= 2 && rowsNow.every((r) => r.open === "1"), JSON.stringify(rowsNow));
  const first = rowsNow.find((r) => r.text === "the settings body"), second = rowsNow.find((r) => r.text === "this is where it should live");
  check("5. in the terminal, each line's picture sits at its right end, level with it", !!first?.pic && !!second?.pic && first.pic.right < 16 && second.pic.right < 16 && Math.abs(first.pic.dy) <= 4 && Math.abs(second.pic.dy) <= 4, JSON.stringify(rowsNow));
  check("P2.2 the terminal shows the pictures, not rows naming them", rowsNow.length === 2 && !rowsNow.some((r) => /below\)|Picture J added/.test(r.text)) && second?.pic && (await you.locator("[data-you-line]").nth(1).locator("[data-you-pic]").count()) === 2, JSON.stringify(rowsNow));
  await you.locator("[data-you-line]").first().click();
  check("4. a press folds a line, and only that one", (await you.locator("[data-you-line]").first().getAttribute("data-you-open")) === "0" && (await you.locator("[data-you-line]").nth(1).getAttribute("data-you-open")) === "1");
  await shoot("2-terminal-lines");
  check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} catch (e) {
  check("ran to the end", false, String(e?.stack ?? e).slice(0, 600));
} finally {
  await browser.close();
}
done();
