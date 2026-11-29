#!/usr/bin/env node
/**
 * 🔤 CHATTEXT Part 3: THE COORDINATOR COLOUR PICKER NO LONGER LAGS (J, 27 Nov 2026: "its very laggy and it tries to load
 * every single color if i drag through the picker and its very slowly going through each color after i let go";
 * brief Pleo/handovers/open/chattext-brief.md, Part 3).
 *
 *   P3.1 while he drags through the "Any colour" picker only the preview follows (the coordinator's swatch takes the
 *        colour), and no press goes to the Helper;
 *   P3.2 one press when he lets go (the browser's change), with the last colour only; with no change from the browser,
 *        one press once the picker is still for 300 ms;
 *   P3.3 a Helper too old for the colour press is said plainly ("double-click Update Polio Helper").
 *
 *   npx next dev --webpack -p 3113
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/colour-drag.mjs http://localhost:3113 [shots-dir]
 *
 * Covers: src/features/queuebar/ColourMenu.tsx, src/features/agents/coordpanel/ColourDrop.tsx, coordpanel/picks.ts
 */
import { checker, openPanel } from "./lib/bezel-panel.mjs";

const { check, done } = checker();
const BASE = (process.argv[2] ?? "http://localhost:3113").replace(/\/$/, "");
const { browser, page, errors, shoot, posts } = await openPanel(BASE, process.argv[3] ?? null, { kept: false });
const L = "[data-agents-left] ";
const colours = () => posts.filter((x) => x.path === "/lanes/press" && x.kind === "colour");
const rgb = (hex) => `rgb(${parseInt(hex.slice(1, 3), 16)}, ${parseInt(hex.slice(3, 5), 16)}, ${parseInt(hex.slice(5, 7), 16)})`;
/* A drag through the picker: the input event at every step, about a frame apart, as Chrome sends them. */
const drag = (values, change) => page.evaluate(async ({ values, change }) => {
  const el = document.querySelector("[data-qbar-colours] [data-swatch='own']");
  const seen = [];
  for (const v of values) {
    el.value = v;
    el.dispatchEvent(new Event("input", { bubbles: true }));
    await new Promise((r) => setTimeout(r, 20));
    const sw = document.querySelector("[data-agents-left] [data-colour-drop] span");
    seen.push(sw ? getComputedStyle(sw).backgroundColor : "");
  }
  if (change) el.dispatchEvent(new Event("change", { bubbles: true }));
  return seen;
}, { values, change });
const STEPS = Array.from({ length: 24 }, (_, i) => `#${(40 + i * 8).toString(16).padStart(2, "0")}${(200 - i * 6).toString(16).padStart(2, "0")}80`);
try {
  await page.locator(`${L}[data-colour-drop]`).first().click();
  await page.locator("[data-qbar-colours] [data-swatch='own']").first().waitFor({ state: "attached" });

  /* P3.1 + P3.2: a drag, then let go. */
  const n0 = colours().length;
  const seen = await drag(STEPS, false);
  const during = colours().length - n0;
  check("P3.1 dragging sends no press", during === 0, `${during} presses during a ${STEPS.length}-step drag`);
  check("P3.1 the coordinator's swatch follows the drag", seen.at(-1) === rgb(STEPS.at(-1)) && new Set(seen).size > STEPS.length / 3, JSON.stringify(seen.slice(-3)));
  await page.evaluate(() => document.querySelector("[data-qbar-colours] [data-swatch='own']").dispatchEvent(new Event("change", { bubbles: true })));
  await page.waitForTimeout(700);
  const after = colours().slice(n0);
  await shoot("colour-1-dragged");
  check("P3.2 letting go sends one press, with the last colour", after.length === 1 && after[0].value === STEPS.at(-1), JSON.stringify(after.map((p) => p.value)));

  /* P3.2: no change from the browser: one press once it is still. */
  const n1 = colours().length;
  await drag(["#ff4060", "#ff5070", "#ff6080"], false);
  await page.waitForTimeout(600);
  const settled = colours().slice(n1);
  check("P3.2 still for 300 ms with no change: one press, the last colour", settled.length === 1 && settled[0].value === "#ff6080", JSON.stringify(settled.map((p) => p.value)));
  await page.evaluate(() => document.querySelector("[data-qbar-colours] [data-swatch='own']").dispatchEvent(new Event("change", { bubbles: true })));
  await page.waitForTimeout(400);
  check("P3.2 the change after it does not send the same colour again", colours().length === n1 + 1);

  /* P3.3: an older Helper refuses the colour press. */
  await page.route("http://127.0.0.1:47821/lanes/press", (r) => r.request().method() === "POST"
    ? r.fulfill({ status: 400, contentType: "application/json", headers: { "access-control-allow-origin": new URL(BASE).origin }, body: JSON.stringify({ ok: false, error: "it is {kind, target}: kind one of model, choose, check, say, note, new-chat, delete, end, continue, merge, name" }) })
    : r.fallback());
  await page.locator("[data-qbar-colours] [data-swatch]").first().click();
  await page.waitForTimeout(800);
  const said = await page.locator("[data-qbar-colour-said]").innerText().catch(() => "");
  await shoot("colour-2-old-helper");
  check("P3.3 an older Helper is said plainly", said === "Your Polio Helper is older than this button: double-click Update Polio Helper.", said);
  check("P3.3 never the {kind, target} text", !/kind one of|\{kind/.test(said));
  check("no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
} catch (e) { check("ran to the end", false, String(e).slice(0, 300)); }
finally { await browser.close(); }
done();
