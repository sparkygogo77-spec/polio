#!/usr/bin/env node
/**
 * 🎛 STUDIO (J, 10 Dec: "if i can see iterations and the agent looking at parts of model i want to see it in my builder,
 * i want terminals opened in my builder too so if the program does that and acts like a studio so be it").
 *
 * Part 1, no server or browser (node tests/studio.mjs):
 *   - the Helper lists each modelling chat's iterations and the part it looks at (helper/server/studio.ts), Builder only
 *   - its pictures: newest and by number, nothing else
 *   - terminals: the dock (paired, as J) opens a real shell in the Pleo folder, types into it, reads it, stops it;
 *     the Builder page and a request with no token are refused; a folder outside Pleo is refused
 *   - the Builder's parser (src/features/studiolive/studioRows.ts)
 * Part 2, with a Builder (node --import <pw-args> tests/studio.mjs http://localhost:3296): /live-studio opens the Studio
 *   tab beside the coordinator; a stand-in Helper's chat shows its newest picture, the part it looks at (outline and
 *   words), its iterations (press one to hold it, Live to follow again), a new iteration appears without a reload, the
 *   terminal frame points at the Helper's terminal page, and the two sides never share pixels at 1280 or 700 wide.
 *
 * Red on base (no studio.ts, no /live-studio), green on claude/studio.
 */
import { existsSync, mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";

const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const B = "https://polio-two.vercel.app";
const PNG = Buffer.from("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082", "hex");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function call(port, path, { origin, method = "GET", token, body } = {}) {
  return new Promise((resolve, reject) => {
    const data = body ? JSON.stringify(body) : null;
    const r = request({ host: "127.0.0.1", port, path, method, headers: { host: `127.0.0.1:${port}`, ...(origin ? { origin } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}), ...(data ? { "content-type": "application/json", "content-length": Buffer.byteLength(data) } : {}) } }, (res) => {
      const parts = []; res.on("data", (c) => parts.push(c)); res.on("end", () => { const buf = Buffer.concat(parts); let j = null; try { j = JSON.parse(buf.toString("utf8")); } catch {} resolve({ status: res.statusCode, body: j, buf, headers: res.headers }); });
    });
    r.on("error", reject); if (data) r.write(data); r.end();
  });
}

const URL_ARG = process.argv[2];
if (!URL_ARG) {
  let S, Sv, Pa, Rows;
  try { S = await import("../helper/server/studio.ts"); Sv = await import("../helper/server/server.ts"); Pa = await import("../helper/server/pairing.ts"); } catch (e) { check("helper/server/studio.ts loads", false, e.message); }
  try { Rows = await import("../src/features/studiolive/studioRows.ts"); } catch (e) { check("src/features/studiolive/studioRows.ts loads", false, e.message); }

  if (S && Sv && Pa) {
    const pleo = mkdtempSync(join(tmpdir(), "studio-"));
    let h = null;
    try {
      mkdirSync(join(pleo, "handovers"), { recursive: true });
      mkdirSync(join(pleo, "work-demo", ".git"), { recursive: true });
      const lanesFile = join(pleo, "handovers", "lanes.json");
      writeFileSync(lanesFile, JSON.stringify({ lanes: [] }));
      const dir = join(pleo, "agents", "running", "render");
      const now = Date.now();
      // GODZILLA4 working: latest, progress with a look, three iterations (one with a box past the edge)
      const g = join(dir, "GODZILLA4");
      mkdirSync(join(g, "iters"), { recursive: true });
      writeFileSync(join(g, "latest.png"), PNG);
      writeFileSync(join(g, "progress.json"), JSON.stringify({ what: "back plates C:\\secret\\path neon pass", frame: 3, frames: 8, startedAt: new Date(now - 60_000).toISOString(), look: { part: "back plates", box: [0.2, 0.1, 0.5, 0.4] } }));
      for (const n of [1, 2, 3]) {
        writeFileSync(join(g, "iters", `000${n}.png`), PNG);
        writeFileSync(join(g, "iters", `000${n}.json`), JSON.stringify({ at: now - (4 - n) * 1000, what: `take ${n}`, look: n === 2 ? { part: "tail", box: [0.9, 0.9, 0.5, 0.5] } : n === 3 ? "head" : null }));
      }
      // an old chat: two days ago, not listed
      const old = join(dir, "CRAB3");
      mkdirSync(old, { recursive: true });
      writeFileSync(join(old, "latest.png"), PNG);
      const twoDays = (now - 2 * 86_400_000) / 1000;
      utimesSync(join(old, "latest.png"), twoDays, twoDays);

      const r = S.readStudio(dir, now);
      const gl = r.lanes.find((l) => l.lane === "GODZILLA4");
      check("1 a chat that made something today is listed, an old one is not", r.lanes.length === 1 && !!gl, JSON.stringify(r.lanes.map((l) => l.lane)));
      check("1 working, with frame n of m and what it makes (no path)", gl?.running === true && gl.frame === 3 && gl.frames === 8 && gl.what === "back plates neon pass", JSON.stringify(gl && { running: gl.running, what: gl.what }));
      check("1 the part it looks at now, with its box", gl?.look?.part === "back plates" && JSON.stringify(gl.look.box) === "[0.2,0.1,0.5,0.4]", JSON.stringify(gl?.look));
      check("1 every iteration in order, with its words and look (a box past the edge is cut to the picture)", gl?.iters.map((i) => i.n).join() === "1,2,3" && gl.iters[0].what === "take 1" && gl.iters[0].look === null && JSON.stringify(gl.iters[1].look?.box) === "[0.9,0.9,0.09999999999999998,0.09999999999999998]" && gl.iters[2].look?.part === "head", JSON.stringify(gl?.iters));
      check("1 nothing it sends holds a path", !JSON.stringify(r).includes("secret") && !JSON.stringify(r).includes(pleo.replace(/\\/g, "\\\\")));

      check("2 pictures: newest and by number", S.studioPictureAt(dir, "godzilla4", "latest", now)?.size === PNG.length && S.studioPictureAt(dir, "GODZILLA4", "2", now)?.size === PNG.length);
      check("2 pictures: nothing else (unknown number, odd name, a path, an old chat)", S.studioPictureAt(dir, "GODZILLA4", "9", now) === null && S.studioPictureAt(dir, "GODZILLA4", "progress", now) === null && S.studioPictureAt(dir, "..", "latest", now) === null && S.studioPictureAt(dir, "CRAB3", "latest", now) === null);

      let code = "";
      const pairing = new Pa.Pairing({ show: (c) => { code = c; } });
      h = await Sv.startHelperServer({ runner: { control: async () => ({ ok: false }), subscribe: () => () => {}, snapshot: () => [], submit: () => ({}) }, pairing, port: 0, builderOrigin: B, lanes: { file: lanesFile, beats: join(pleo, "beats") } });
      const port = h.port, dock = `http://127.0.0.1:${port}`;
      const list = await call(port, "/lanes/studio", { origin: B });
      check("3 GET /lanes/studio answers the Builder", list.status === 200 && list.headers["access-control-allow-origin"] === B && list.body?.lanes?.[0]?.lane === "GODZILLA4", `${list.status}`);
      check("3 other sites are refused", (await call(port, "/lanes/studio", { origin: "https://evil.example" })).status === 403);
      const pic = await call(port, "/lanes/studio/GODZILLA4/2.png");
      check("3 an iteration's picture loads in an <img> (no Origin)", pic.status === 200 && pic.headers["content-type"] === "image/png" && pic.buf.equals(PNG), `${pic.status}`);
      check("3 latest.png too; a missing one is 404", (await call(port, "/lanes/studio/GODZILLA4/latest.png")).status === 200 && (await call(port, "/lanes/studio/GODZILLA4/7.png")).status === 404);

      const page = await call(port, "/dock/term", { origin: undefined });
      check("4 the terminal page is served, framable only by the Builder", page.status === 200 && page.buf.toString().includes("data-term-input") && String(page.headers["content-security-policy"]).includes(`frame-ancestors ${B}`), `${page.status}`);
      check("4 the Builder page cannot open a terminal", (await call(port, "/studio/term", { origin: B, method: "POST", body: { by: "j", folder: "Pleo" } })).status === 403);
      check("4 the dock without the token cannot either", (await call(port, "/studio/term", { origin: dock, method: "POST", body: { by: "j", folder: "Pleo" } })).status === 401);
      pairing.start();
      const token = pairing.finish(code).token;
      const folders = await call(port, "/studio/term", { origin: dock, token });
      check("4 folders: Pleo and its work-* checkouts", folders.status === 200 && folders.body?.folders?.join() === "Pleo,work-demo", JSON.stringify(folders.body));
      check("4 a folder outside Pleo is refused", (await call(port, "/studio/term", { origin: dock, token, method: "POST", body: { by: "j", folder: "..\\Windows" } })).status === 400);
      check("4 a press not by J is refused", (await call(port, "/studio/term", { origin: dock, token, method: "POST", body: { by: "runner", folder: "Pleo" } })).status === 403);
      const opened = await call(port, "/studio/term", { origin: dock, token, method: "POST", body: { by: "j", folder: "work-demo" } });
      const id = opened.body?.term?.id;
      check("4 J opens a terminal in a checkout", opened.status === 200 && typeof id === "string" && opened.body.term.alive === true, JSON.stringify(opened.body));
      const typed = await call(port, `/studio/term/${id}/in`, { origin: dock, token, method: "POST", body: { by: "j", text: "echo studio-ok-$((6*7))".replace("$((6*7))", process.platform === "win32" ? "$(6*7)" : "$((6*7))") } });
      let text = "", seq = 0;
      for (let i = 0; i < 60 && !text.includes("studio-ok-42"); i++) {
        await sleep(250);
        const rd = await call(port, `/studio/term/${id}?after=${seq}`, { origin: dock, token });
        if (rd.body?.ok) { seq = rd.body.seq; text += rd.body.chunks.map((c) => c.text).join(""); }
      }
      check("4 a command runs and its output comes back", typed.status === 200 && text.includes("studio-ok-42") && text.includes("> echo studio-ok"), JSON.stringify(text.slice(-200)));
      const where = await call(port, `/studio/term/${id}/in`, { origin: dock, token, method: "POST", body: { by: "j", text: process.platform === "win32" ? "(Get-Location).Path" : "pwd" } });
      let wtext = "";
      for (let i = 0; i < 40 && !wtext.includes("work-demo"); i++) { await sleep(250); const rd = await call(port, `/studio/term/${id}?after=${seq}`, { origin: dock, token }); if (rd.body?.ok) { seq = rd.body.seq; wtext += rd.body.chunks.map((c) => c.text).join(""); } }
      check("4 it runs in the folder J picked", where.status === 200 && wtext.includes("work-demo"), JSON.stringify(wtext.slice(-160)));
      const stopped = await call(port, `/studio/term/${id}/stop`, { origin: dock, token, method: "POST", body: { by: "j" } });
      const after = await call(port, "/studio/term", { origin: dock, token });
      check("4 Close stops it and it leaves the list", stopped.status === 200 && after.body?.terms?.length === 0, JSON.stringify(after.body?.terms));
      const many = [];
      for (let i = 0; i < S.TERMS_MAX + 1; i++) many.push((await call(port, "/studio/term", { origin: dock, token, method: "POST", body: { by: "j", folder: "Pleo" } })).status);
      check(`4 at most ${S.TERMS_MAX} at once`, many.slice(0, -1).every((s) => s === 200) && many.at(-1) === 409, many.join());
    } finally {
      if (h) await h.close();
      await sleep(800);
      try { rmSync(pleo, { recursive: true, force: true }); } catch { /* a shell may still hold it for a moment */ }
    }
  }

  if (Rows) {
    const body = { lanes: [{ lane: "GODZILLA4", what: "neon", look: { part: "back", box: [0.1, 0.1, 0.2, 0.2] }, running: true, frame: 1, frames: 2, v: 5, updated: 9, iters: [{ n: 1, at: 1, v: 3, what: "t1", look: null }, { n: 2, at: 2, v: 4, what: "t2", look: { part: "tail" } }, { n: "x" }] }, { lane: "../bad" }] };
    const ls = Rows.lanesOf(body);
    check("5 the Builder reads lanes and iterations, dropping odd ones", ls.length === 1 && ls[0].iters.length === 2 && ls[0].look?.part === "back", JSON.stringify(ls));
    const o = "http://127.0.0.1:47821";
    const live = Rows.shownOf(o, ls[0], null), held = Rows.shownOf(o, ls[0], 2);
    check("5 live shows the newest picture and what it looks at now", live.src === `${o}/lanes/studio/GODZILLA4/latest.png?v=5` && live.look?.part === "back" && live.iter === null);
    check("5 a held iteration shows that picture and its own look", held.src === `${o}/lanes/studio/GODZILLA4/2.png?v=4` && held.look?.part === "tail" && held.iter?.n === 2);
    check("5 quick while a chat works, slow when none does, never hidden", Rows.nextPoll(ls, true) === Rows.POLL_WORKING_MS && Rows.nextPoll([{ ...ls[0], running: false }], true) === Rows.POLL_IDLE_MS && Rows.nextPoll(ls, false) === null);
  }
} else {
  const BASE = URL_ARG.replace(/\/$/, "");
  const { chromium } = await import("playwright-core");
  const { overlaps, panelBoxes, STUDIO_PANELS } = await import("./lib/no-overlap.mjs");
  const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
  const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    let iters = [1, 2, 3];
    const lanes = () => ({ ok: true, now: Date.now(), lanes: [{ lane: "GODZILLA4", what: "back plates, neon pass", look: { part: "back plates", box: [0.2, 0.1, 0.5, 0.4] }, running: true, frame: 3, frames: 8, v: 100 + iters.length, updated: Date.now(), iters: iters.map((n) => ({ n, at: n, v: n, what: `take ${n}`, look: n === 2 ? { part: "tail", box: [0.6, 0.5, 0.3, 0.3] } : null })) }] });
    const term = '<!doctype html><title>t</title><body style="background:#0b0d10;color:#ddd" data-fake-term>terminal page</body>';
    await ctx.route("http://127.0.0.1:47821/**", async (r) => {
      const u = new URL(r.request().url());
      const cors = { "access-control-allow-origin": "*" };
      if (u.pathname === "/lanes/studio") return r.fulfill({ status: 200, headers: cors, contentType: "application/json", body: JSON.stringify(lanes()) });
      if (u.pathname.startsWith("/lanes/studio/")) return r.fulfill({ status: 200, headers: cors, contentType: "image/png", body: PNG });
      if (u.pathname === "/dock/term") return r.fulfill({ status: 200, contentType: "text/html", body: term });
      return r.abort();
    });
    const page = await ctx.newPage();
    page.setDefaultTimeout(60_000);
    await page.goto(`${BASE}/live-studio`, { waitUntil: "domcontentloaded" });
    const tab = page.locator('[data-workspace-tab="/live-studio"]');
    await tab.waitFor({ timeout: 120_000 }).catch(() => {});
    check("6 /live-studio opens the Studio as a workspace tab in the Builder", (await tab.count()) === 1, page.url());
    const P = '[data-workspace-page="/live-studio"]';
    const model = page.locator(`${P} [data-studio-model="GODZILLA4"]`);
    await model.waitFor({ timeout: 60_000 }).catch(() => {});
    const img = await model.locator("[data-studio-picture] img").getAttribute("src").catch(() => null);
    check("6 the chat's newest picture, live", img === "http://127.0.0.1:47821/lanes/studio/GODZILLA4/latest.png?v=103", String(img));
    const look = (await model.locator("[data-studio-look]").textContent().catch(() => "")) ?? "";
    const box = await model.locator("[data-studio-look-box]").evaluate((e) => [e.style.left, e.style.top, e.style.width, e.style.height].join(" ")).catch(() => "");
    check("6 the part it looks at: named and outlined on the picture", look.includes("looking at: back plates") && box === "20% 10% 50% 40%", `${look} | ${box}`);
    check("6 its iterations line up underneath", (await model.locator("[data-studio-iter]").count()) === 3);
    await model.locator('[data-studio-iter="2"]').click();
    const held = await model.locator("[data-studio-picture] img").getAttribute("src").catch(() => null);
    const heldLook = (await model.locator("[data-studio-look]").textContent().catch(() => "")) ?? "";
    check("7 pressing an iteration holds it, with its own look", held === "http://127.0.0.1:47821/lanes/studio/GODZILLA4/2.png?v=2" && heldLook.includes("tail"), `${held} | ${heldLook}`);
    await model.locator("[data-studio-live-button]").click();
    check("7 Live follows the newest again", (await model.locator("[data-studio-picture] img").getAttribute("src").catch(() => null))?.includes("latest.png") === true);
    iters = [1, 2, 3, 4];
    await model.locator('[data-studio-iter="4"]').waitFor({ timeout: 8_000 }).catch(() => {});
    check("8 a new iteration appears without a reload", (await model.locator("[data-studio-iter]").count()) === 4);
    const owner = await page.locator(P).getAttribute("data-workspace-owner").catch(() => null);
    check("8 the tab belongs to that chat (Mark up goes to it)", typeof owner === "string" && owner.endsWith("GODZILLA4"), String(owner));
    const frame = await page.locator(`${P} [data-studio-term-frame]`).getAttribute("src").catch(() => null);
    check("9 the terminals are the Helper's own page, in a frame", frame === "http://127.0.0.1:47821/dock/term", String(frame));
    for (const w of [1280, 700]) {
      await page.setViewportSize({ width: w, height: 800 });
      await page.waitForTimeout(400);
      const boxes = await panelBoxes(page, STUDIO_PANELS);
      const bad = overlaps(boxes);
      check(`10 no part covers another at ${w} wide`, boxes.length === STUDIO_PANELS.length && bad.length === 0, JSON.stringify({ seen: boxes.length, bad }));
    }
    if (process.env.SHOT) { await page.setViewportSize({ width: 1280, height: 800 }); await page.waitForTimeout(300); await page.screenshot({ path: process.env.SHOT }); }
  } finally { await browser.close(); }
}

const pass = results.filter(Boolean).length;
console.log(`\n${pass}/${results.length} passed`);
process.exit(pass === results.length && results.length ? 0 : 1);
