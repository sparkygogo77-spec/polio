#!/usr/bin/env node
/**
 * 🎛️ PANEL2 (J's Builder mark-up, 24 Nov 2026, press 18:41:11Z; brief Pleo/handovers/open/panel2-brief.md): the
 * coordinator panel gets tighter and clearer. One check (or more) per item, against a stand-in Helper:
 *
 *   1. the terminal line has ONE + key (no ^ beside it, no New coordinator box); open, the send screen has "Send to"
 *      as one dropdown and a new coordinator's model and effort as ONE dropdown; no tick box; Send to a new coordinator
 *      sends the line's own words with that model and effort;
 *   2. the queue bars: two changes at the same place are one bar (×2), no grey outline, no white stripes, thicker, and
 *      a label J can read ("2 changes waiting");
 *   3. Show chats by colour is in the coordinator's head, its dots vivid inside a black ring;
 *   4. the colour button stands right after the C-number; the C-number is a press that renames the coordinator
 *      (POST /lanes/name);
 *   5. docked, the coordinator's border is the chat panes' thin one (2 px) with a slight glow, not the 7 px bezel;
 *   6. the age ("25m") is on the slider's line;
 *   7. the orbit's fold is at the right of the head's top line; shut, nothing of the orbit takes a row;
 *   8. no line of its own above the coordinator panel (the "Orbit · N chats" row is folded into the head);
 *   9. the questions menu is one small key in the send screen and opens Questions & guides.
 *
 *   node --import file:///C:/Users/that_/Downloads/Pleo-laptop/Pleo/shared/pw-args.mjs tests/panel2-coord.mjs http://localhost:3166 [shots-dir]
 *
 * Covers: src/features/agents/AgentsLeft.tsx, src/features/agents/AgentsManager.tsx, src/features/agents/coordpanel/,
 * src/features/agents/panel/MessageVoid.tsx, src/features/queuebar/
 */
import { checker, openPanel } from "./lib/bezel-panel.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3166").replace(/\/$/, "");
const { check, done } = checker();
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
/* Two changes POLISH2 is building (the same bar twice), one nobody took, one live. */
const MARKS = { updated: new Date().toISOString(), by: "C25", groups: [
  { id: "g1", title: "Bigger heading", state: "building", chat: { code: "POLISH2", emoji: "💠", id: uid(31) }, edits: [{ press: "p1", n: [1] }] },
  { id: "g2", title: "Tighter footer", state: "building", chat: { code: "POLISH2", emoji: "💠", id: uid(31) }, edits: [{ press: "p1", n: [2] }] },
  { id: "g3", title: "New logo", state: "sent", chat: null, edits: [{ press: "p2", n: [1] }] },
  { id: "g4", title: "Old fix", state: "live", chat: { code: "VOID", id: uid(33) }, edits: [] },
] };

const { browser, page, errors, shoot, posts } = await openPanel(BASE, process.argv[3] ?? null, { kept: false });
try {
  await page.context().route("http://127.0.0.1:47821/lanes/marks", (r) => r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ ok: true, ...MARKS }) }));
  await page.locator("[data-qbar-bar]").first().waitFor({ timeout: 20_000 }).catch(() => {});
  await page.waitForTimeout(800);
  await shoot("panel2-1");

  /* 8. and 7. Nothing of the orbit above the panel; its fold in the head's top line, at the right. */
  const top = await page.evaluate(() => {
    const aside = document.querySelector("[data-agents-left]"), head = aside?.querySelector("[data-manager-head]");
    const press = aside?.querySelector("[data-agents-orbit-press]");
    const r = (e) => e?.getBoundingClientRect();
    const label = aside?.querySelector("[data-manager-cnumber]");
    return { slimRow: !!aside?.querySelector("[data-agents-slim-row]"), pressInHead: !!(press && head?.contains(press)),
      pressRight: press && head ? Math.round(r(head).right - r(press).right) : null, pressTop: press && label ? Math.round(Math.abs((r(press).top + r(press).height / 2) - (r(label).top + r(label).height / 2))) : null,
      orbit: aside?.getAttribute("data-agents-orbit"), edge: !!aside?.querySelector("[data-top-edge]"), gap: head && aside ? Math.round(r(head).top - r(aside).top) : null };
  });
  check("8. no row of its own above the coordinator panel", !top.slimRow && top.gap !== null && top.gap <= 20, JSON.stringify(top));
  check("7. the orbit's fold is in the head, at the right of its top line", top.pressInHead && top.pressRight !== null && top.pressRight <= 24 && top.pressTop !== null && top.pressTop <= 12, JSON.stringify(top));
  check("7. shut, the orbit leaves no drag line across the panel", top.orbit === "shut" && !top.edge, JSON.stringify(top));
  await page.locator("[data-agents-orbit-press]").click();
  await page.waitForTimeout(400);
  const opened = await page.evaluate(() => { const a = document.querySelector("[data-agents-left]"); const o = a?.querySelector("[data-manager-orbs]"); return { orbit: a?.getAttribute("data-agents-orbit"), shown: !!o && getComputedStyle(o).display !== "none", edge: !!a?.querySelector("[data-top-edge]") }; });
  check("7. a press opens the orbit (and its drag line)", opened.orbit === "open" && opened.shown && opened.edge, JSON.stringify(opened));
  await page.locator("[data-agents-orbit-press]").click();

  /* 3. The colour filter: in the head, vivid, in a black ring. */
  const dots = await page.evaluate(() => {
    const head = document.querySelector("[data-agents-left] [data-manager-head]"), f = document.querySelector("[data-agents-left] [data-rings-filter]");
    return { inHead: !!(f && head?.contains(f)), dots: [...(f?.querySelectorAll("[data-rings-colour]") ?? [])].map((b) => { const c = getComputedStyle(b); return { k: b.getAttribute("data-rings-colour"), bg: c.backgroundColor, ring: c.borderTopColor }; }) };
  });
  const vivid = (rgb) => { const m = rgb.match(/\d+/g)?.map(Number) ?? []; return m.length >= 3 && Math.max(...m.slice(0, 3)) - Math.min(...m.slice(0, 3)) >= 200; };
  check("3. Show chats by colour stands in the coordinator's head", dots.inHead && dots.dots.length === 3, JSON.stringify(dots));
  check("3. its dots are vivid, each in a black ring", dots.dots.length === 3 && dots.dots.every((d) => vivid(d.bg) && d.ring === "rgb(0, 0, 0)"), JSON.stringify(dots.dots));

  /* 4. The colour button right after the C-number; the C-number renames. */
  const near = await page.evaluate(() => { const a = document.querySelector("[data-agents-left] [data-manager-cnumber]")?.getBoundingClientRect(), b = document.querySelector("[data-agents-left] [data-agents-colours]")?.getBoundingClientRect(); return a && b ? { gap: Math.round(b.left - a.right), dy: Math.round(Math.abs((a.top + a.height / 2) - (b.top + b.height / 2))) } : null; });
  check("4. the colour button stands right after the C-number", !!near && near.gap >= 0 && near.gap <= 12 && near.dy <= 6, JSON.stringify(near));
  await page.locator("[data-agents-left] [data-manager-cnumber]").click();
  const box = page.locator("[data-agents-left] [data-manager-rename]");
  check("4. a press on the C-number opens a box to rename it", (await box.count()) === 1 && (await box.inputValue()) === "C25");
  await box.fill("Skyline 7!");
  await box.press("Enter");
  await page.waitForTimeout(600);
  const named = posts.find((p) => p.path === "/lanes/name");
  check("4. Enter saves the name on the coordinator's row through the Helper", !!named && named.id === uid(25) && named.code === "Skyline7" && named.emoji === "🧭", JSON.stringify(named));
  check("4. the head shows the new name", ((await page.locator("[data-agents-left] [data-manager-cnumber]").textContent()) ?? "").trim() === "Skyline7");

  /* 5. The coordinator's border: the panes' thin one, a slight glow. */
  const border = await page.evaluate(() => { const s = document.querySelector("[data-agents-left] [data-manager-column]"), p = document.querySelector("[data-agents-left] [data-manager-pane]"); const c = s && getComputedStyle(s), q = p && getComputedStyle(p); return c && q ? { col: c.borderTopWidth, pane: q.borderTopWidth, glow: c.boxShadow } : null; });
  check("5. docked, the coordinator's border is the chat panes' width, not a bezel", !!border && border.col === border.pane && parseFloat(border.col) <= 2, JSON.stringify(border));
  check("5. with a slight glow", !!border && /px/.test(border.glow) && border.glow !== "none", border?.glow);

  /* 6. The age on the slider's line. */
  const line = await page.evaluate(() => { const s = document.querySelector("[data-agents-left] [data-chat-room-slider]")?.getBoundingClientRect(), a = document.querySelector("[data-agents-left] [data-manager-head] [data-manager-age]")?.getBoundingClientRect(); return s && a ? { dy: Math.round(Math.abs((s.top + s.height / 2) - (a.top + a.height / 2)) * 10) / 10, gap: Math.round(a.left - s.right) } : null; });
  check("6. the age sits on the slider's line, right after it", !!line && line.dy <= 2 && line.gap >= 0 && line.gap <= 40, JSON.stringify(line));

  /* 2. The queue bars. */
  const bars = await page.evaluate(() => {
    const q = document.querySelector("[data-qbar]");
    return { label: q?.querySelector("[data-qbar-count]")?.textContent?.trim(), bars: [...document.querySelectorAll("[data-qbar-bar]")].map((b) => {
      const t = b.querySelector("[data-qbar-track]"), f = b.querySelector("[data-qbar-fill]"), c = t && getComputedStyle(t);
      return { id: b.getAttribute("data-qbar-bar"), same: b.getAttribute("data-qbar-same"), h: t ? Math.round(t.getBoundingClientRect().height) : 0, track: c?.backgroundColor, ring: c?.boxShadow, fill: f ? getComputedStyle(f).backgroundImage : "" };
    }) };
  });
  check("2. two changes at the same place are one bar (×2), the other its own", bars.bars.length === 2 && bars.bars[0]?.same === "2" && bars.bars[1]?.same === "1", JSON.stringify(bars.bars.map((b) => [b.id, b.same])));
  check("2. a plain label: how many changes wait", bars.label === "3 changes waiting", bars.label);
  check("2. no grey outline and no white candy stripes; the bands touch", bars.bars.length > 0 && bars.bars.every((b) => !/154, 154, 163/.test(b.ring ?? "") && !/rgb\(255, 255, 255\)/.test(b.fill) && /repeating-linear-gradient/.test(b.fill)), JSON.stringify(bars.bars.map((b) => [b.ring, b.fill.slice(0, 80)])));
  check("2. thicker, on a dark track", bars.bars.every((b) => b.h >= 15 && b.track !== "rgb(244, 244, 246)"), JSON.stringify(bars.bars.map((b) => [b.h, b.track])));

  /* 1. One + on the line; open, the send screen. */
  const keys = await page.evaluate(() => { const a = document.querySelector("[data-agents-left]"); return { plus: a?.querySelectorAll("[data-terminal-plus]").length, newCoord: a?.querySelectorAll("[data-terminal-new-coord]").length, chevron: a?.querySelectorAll("[data-terminal-line] ~ * .lucide-chevron-up").length }; });
  check("1. the line has one + key, no separate New coordinator key", keys.plus === 1 && keys.newCoord === 0, JSON.stringify(keys));
  await page.locator("[data-terminal-plus]").click();
  await page.waitForTimeout(500);
  const screen = await page.evaluate(() => { const a = document.querySelector("[data-agents-left]"); return { term: a?.querySelector("[data-panel-slot='void']")?.getAttribute("data-terminal"), tick: a?.querySelectorAll("[data-void-new-coord-box], input[type=checkbox]").length, boxes: a?.querySelectorAll("[data-terminal-new-coord-box], [data-manager-new-coord-text]").length, to: a?.querySelector("[data-void-new-coord]")?.tagName, runs: a?.querySelectorAll("[data-void-model], [data-void-new-coord-runs]").length }; });
  check("1. the + opens the send screen", screen.term === "open", JSON.stringify(screen));
  check("1. no tick box and no second text box", screen.tick === 0 && screen.boxes === 0, JSON.stringify(screen));
  check("1. Send to is one dropdown; the model and effort one dropdown", screen.to === "SELECT" && screen.runs === 1, JSON.stringify(screen));
  await page.locator("[data-void-new-coord]").selectOption("fresh");
  const runs = page.locator("[data-void-new-coord-runs]");
  check("1. a new coordinator's every model and effort are in that one dropdown", (await runs.count()) === 1 && (await runs.locator("option").count()) === 20 && (await page.locator("[data-void-model]").count()) === 0);
  await runs.selectOption("Fable 5.2|high");
  await page.locator("[data-agents-left] [data-terminal-line]").fill("Run the blue seat for the console work.");
  await page.locator("[data-void-send='say']").click();
  await page.waitForTimeout(700);
  const started = posts.find((p) => p.path === "/lanes/press" && p.kind === "new-coordinator");
  check("1. Send starts a new coordinator with the line's own words, model and effort", !!started && started.mode === "fresh" && started.model === "Fable 5.2" && started.effort === "high" && started.text === "Run the blue seat for the console work.", JSON.stringify(started));
  check("1. after it, Send goes to this coordinator again", (await page.locator("[data-void-new-coord]").inputValue()) === "");

  /* 9. The questions, one small key in the send screen. */
  const q = page.locator("[data-agents-left] [data-void-questions]");
  check("9. the questions are one small key in the send screen", (await q.count()) === 1 && ((await q.boundingBox())?.height ?? 99) <= 24);
  await q.click();
  await page.waitForTimeout(500);
  check("9. a press opens Questions & guides", (await q.getAttribute("aria-pressed")) === "true" && (await page.locator('[data-head-open="questions"]').getAttribute("aria-pressed")) === "true");
  await shoot("panel2-2");

  check("no page errors", errors.length === 0, errors.join(" | "));
} catch (e) { check("ran to the end", false, String(e).slice(0, 300)); }
finally { await browser.close(); }
done();
