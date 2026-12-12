/** 🧮 EDITBATCH: the part of tests/editbatch.mjs that draws in a real Builder: a small shop put on the page, marked with the mouse. */
import { openPanel } from "./bezel-panel.mjs";

const ROWS = { Header: ["Logo", "Shop", "About", "Search", "Cart"], Plans: ["Basic card", "Pro card", "Team card"], Footer: ["Footer links", "Newsletter", "Address", "Socials"] };

const why = (x) => String(x?.message ?? x).split("\n").slice(0, 4).join(" ");

/** The panel with the shop on the page and the markup open. */
async function open(base) {
  const st = await openPanel(base, process.env.SHOTS ?? null, { kept: false, path: "/studio" }); /* the board itself: /builder opens on Home, which has no Add strip and so no ⋯ */
  const { page } = st;
  try {
    await page.evaluate((rows) => {
      const d = document.createElement("div");
      d.setAttribute("data-shop", "page"); d.setAttribute("aria-label", "Shop page");
      d.style.cssText = "position:fixed;left:640px;top:130px;width:820px;padding:20px 80px;background:#fff;color:#111;z-index:60;display:flex;flex-direction:column;gap:40px";
      for (const [h, names] of Object.entries(rows)) {
        const r = document.createElement("div");
        r.setAttribute("data-shop", h); r.setAttribute("aria-label", h); r.style.cssText = "display:flex;gap:16px;padding:10px;background:#eef";
        for (const n of names) { const b = document.createElement("button"); b.setAttribute("data-shop", n); b.setAttribute("aria-label", n); b.textContent = n; b.style.cssText = "width:108px;height:44px;flex:none;background:#cde;border:1px solid #456"; r.append(b); }
        d.append(r);
      }
      document.body.append(d);
    }, ROWS);
    await page.locator("[data-line-markup]").first().click();
    await page.locator("[data-markup-layer]").waitFor();
    return st;
  } catch (x) {
    const seen = await Promise.race([page.evaluate(() => document.body.innerText.slice(0, 300)), new Promise((r) => setTimeout(() => r("(page does not answer)"), 20000))]).catch(() => "");
    await st.browser.close().catch(() => {});
    throw new Error(`${why(x)} || page errors: ${st.errors.slice(0, 2).join(" | ")} || on screen: ${seen.replace(/\s+/g, " ")}`);
  }
}

export async function run(base, check) {
  /* A dev server on a busy PC hands over the first page with pieces missing (they were still compiling): opened again, they are there. */
  let st = null;
  if (/localhost|127\.0\.0\.1/.test(base)) { const warm = await open(base).catch(() => null); if (warm) { await warm.page.waitForTimeout(45_000); await warm.browser.close(); } }
  for (let i = 1; i <= 4 && !st; i++) st = await open(base).catch((x) => { console.log(`  opening it, try ${i}: ${x.message.slice(0, 900)}`); return null; });
  if (!st) { check("the Builder opened with the markup on", false); return; }
  const { browser, page, errors, posts } = st;
  const shoot = (name) => st.shoot(name).catch(() => console.log(`  (no picture: ${name})`));
  try {
    const tool = async (t) => { if (!(await page.locator(`[data-markup-tool='${t}']`).count())) await page.locator("[data-markup-more]").click(); await page.locator(`[data-markup-tool='${t}']`).first().click(); };
    const at = (n) => page.evaluate((n) => { const r = document.querySelector(`[data-shop="${n}"]`).getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }, n);
    const edits = () => page.evaluate(() => window.__markup.edits().map((e) => ({ id: e.id, kind: e.kind, after: e.after, name: e.target?.name ?? e.elements?.[0]?.name, drop: e.drop, landing: e.landing && { relation: e.landing.relation, of: e.landing.ofName, words: e.landing.words, row: e.landing.row?.seats.map((s) => s.name) } })));
    const drag = async (from, to) => { await page.mouse.move(...from); await page.mouse.down(); await page.mouse.move((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, { steps: 5 }); await page.mouse.move(...to, { steps: 8 }); await page.waitForTimeout(80); await page.mouse.up(); await page.waitForTimeout(200); };
    const pick = (b) => [b.x + 8, b.y + b.h / 2];

    await tool("move");
    const search = await at("Search"), logo = await at("Logo"), basic = await at("Basic card"), links = await at("Footer links");
    await drag(pick(await at("Socials")), [search.x + 10, search.y + 22]);
    const first = (await edits())[0];
    check("a move keeps the parts beside where it lands", first?.name === "Socials" && first.landing.relation === "before" && first.landing.row?.join() === ROWS.Header.join(), JSON.stringify(first));
    /* On the right half of the Socials copy. */
    await drag(pick(await at("About")), [first.drop.x + first.drop.w - 12, first.drop.y + first.drop.h / 2]);
    let e = await edits();
    check("a part let go on the copy of a moved one lands beside it, and goes under its edit", e[1]?.name === "About" && e[1].landing.relation === "after" && e[1].landing.of === "Socials" && e[1].after.join() === `${e[0].id}`, JSON.stringify(e[1]));
    const cart = await at("Cart");
    await drag([cart.x + cart.w - 8, cart.y + 22], [logo.x + 12, logo.y + 22]);
    await drag(pick(await at("Team card")), [basic.x + 10, basic.y + 22]);
    await drag(pick(await at("Address")), [links.x + 10, links.y + 22]);
    e = await edits();
    check("five moves drawn with the mouse", e.length === 5 && e.every((x) => x.kind === "move"), e.map((x) => `${x.name} ${x.landing?.words}`).join(" | "));
    /* A loop round the Cart copy. */
    await tool("auto");
    const c = e.find((x) => x.name === "Cart").drop, m = [c.x + c.w / 2, c.y + c.h / 2];
    await page.mouse.move(m[0] + 62, m[1]); await page.mouse.down();
    for (let i = 1; i <= 24; i++) await page.mouse.move(m[0] + 62 * Math.cos((i / 24) * 2 * Math.PI), m[1] + 34 * Math.sin((i / 24) * 2 * Math.PI));
    await page.mouse.up(); await page.waitForTimeout(300);
    await page.keyboard.type("make this red"); await page.waitForTimeout(300);
    e = await edits();
    const loop = e.find((x) => x.kind === "stroke");
    check("a circle on a moved part's copy is about that part, under its edit", loop?.name === "Cart" && loop.after.join() === `${e.find((x) => x.name === "Cart" && x.kind === "move").id}`, JSON.stringify(loop));

    /* The list: in order, in and out. */
    const rows = () => page.evaluate(() => [...document.querySelectorAll("[data-markup-list] [data-edit-row]")].map((r) => `${"-".repeat(Number(r.dataset.editDepth))}${r.querySelector("[data-markup-row-words]").textContent.match(/"([^"]+)"/)?.[1]}`).join(" "));
    if (!(await page.locator("[data-markup-list]").count())) await page.locator("[data-markup-more]").click();
    await page.locator("[data-markup-list]").waitFor();
    check("the list shows what builds on what", (await rows()) === "Socials -About Cart -Cart Team card Address", await rows());
    const grip = async (n) => {
      const [x, y, on, box] = await page.evaluate((n) => {
        const g = document.querySelector(`[data-markup-grip="${n}"]`); g.scrollIntoView({ block: "nearest" });
        const r = g.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, hit = document.elementFromPoint(x, y), l = g.closest("[data-markup-list]"), b = l.getBoundingClientRect();
        return [x, y, hit === g ? "" : hit?.outerHTML.slice(0, 160) ?? "nothing", `list ${[b.x, b.y, b.width, b.height].map(Math.round)} scroll ${l.scrollTop}/${l.scrollHeight} path ${location.pathname}`];
      }, n);
      if (on) console.log(`  grip ${n} at ${Math.round(x)},${Math.round(y)} has something over it: ${on} | ${box}`);
      return [x, y];
    };
    const stood = await grip(6); await page.mouse.move(...stood); await page.waitForTimeout(400);
    const still = await grip(6);
    check("pointing at a row does not move its grip", Math.abs(still[0] - stood[0]) < 2 && Math.abs(still[1] - stood[1]) < 2, `${stood.map(Math.round)} then ${still.map(Math.round)}`);
    const g6 = still, top = await page.evaluate(() => { const l = document.querySelector("[data-markup-list]"); return Math.max(l.getBoundingClientRect().y + 2, l.querySelector("[data-edit-row]").getBoundingClientRect().y - 2); });
    await page.mouse.move(...g6); await page.mouse.down(); await page.mouse.move(g6[0], top, { steps: 12 }); await page.waitForTimeout(1200); await page.mouse.up(); await page.waitForTimeout(300);
    check("a row dragged to the top is first", (await rows()) === "Address Socials -About Cart -Cart Team card", await rows());
    const g = await grip(6);
    await drag(g, [g[0] + 20, g[1]]);
    check("dragged to the right, it goes under the one above", (await rows()) === "Address Socials -About Cart -Cart -Team card", await rows());
    const h = await grip(6);
    await drag(h, [h[0] - 20, h[1]]);
    check("dragged to the left, it comes out", (await rows()) === "Address Socials -About Cart -Cart Team card", await rows());
    await shoot("editbatch-list");
    await page.locator("[data-markup-more]").click();

    /* The same list over the C-Panel's line. */
    await page.locator("[data-agents-left] textarea[data-terminal-line]").click({ force: true });
    await page.locator("[data-note-stack] [data-note-grip]").first().waitFor({ timeout: 8000 }).catch(() => {});
    const stack = () => page.evaluate(() => [...document.querySelectorAll("[data-note-stack] [data-edit-row]")].map((r) => r.dataset.editDepth).join(""));
    check("the notes over the line show the same order, with a grip each", (await stack()) === "001010", await stack());
    await shoot("editbatch-stack");
    const last = async () => { const b = await page.locator("[data-note-stack] [data-note-grip], [data-note-grip]").last().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
    let g0 = await last(); await drag(g0, [g0[0] + 20, g0[1]]);
    check("the same drag works in the notes over the line: in", (await stack()) === "001011", await stack());
    g0 = await last(); await drag(g0, [g0[0] - 20, g0[1]]);
    check("…and out", (await stack()) === "001010", await stack());

    const want = (await edits()).map((x) => x.id).join();
    const send = page.locator("[data-void-send='say'], [data-manager-term-send='say'], [data-markup-send]").filter({ visible: true });
    if (!(await send.count())) await page.locator("[data-terminal-plus]").first().click().catch(() => {});
    const key = await send.first().evaluate((b) => b.outerHTML.slice(0, 140));
    await send.first().click();
    /* Send draws each mark's picture first. */
    for (let i = 0; i < 360 && !posts.some((p) => p.kind === "markup"); i++) await page.waitForTimeout(250);
    const sent = posts.filter((p) => p.kind === "markup"), p = sent[0];
    check("one press sends all six, once, numbered in the order to do them", sent.length === 1 && p.edits.length === 6 && p.order.join() === "1,2,3,4,5,6" && want.split(",").length === 6, p ? JSON.stringify(p.order) : `pressed ${key} | it says: ${await page.evaluate(() => document.querySelector("[data-markup-said]")?.textContent ?? "")} | waiting: ${(await edits()).length} | posts: ${posts.map((x) => x.kind ?? x.path).join()}`);
    const s = p?.summary ?? "";
    check("the chat reads how the parts stand after each, and at the end", s.includes("Logo · Shop · Socials · About · Search · Cart") && /At the end: .*"Header" reads: Cart · Logo · Shop · Socials · About · Search/.test(s) && s.includes("Team card · Basic card · Pro card") && s.includes('Circle round "Cart"'), s);
    check("no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
  } catch (x) {
    check("ran to the end", false, why(x));
    /* Where Mark up's tool row is, and what lies over each place it could sit in. */
    console.log("  " + await page.evaluate(() => JSON.stringify({ bar: document.querySelector("[data-markup-bar]")?.dataset.markupBar, docks: [...document.querySelectorAll("[data-markup-dock]")].map((d) => { const r = d.getBoundingClientRect(), o = document.elementsFromPoint(r.x + r.width / 2, r.y + r.height / 2).slice(0, 3).map((e) => e.outerHTML.slice(0, 130)); return [d.dataset.markupDock, Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height), o]; }) })).catch(() => "")); await shoot("editbatch-stopped"); }
  await browser.close();
}
