#!/usr/bin/env node
/**
 * 🏠 HOMEHUB (J, 10 Dec 2026): Home is the first page, every Builder page is in it by category, the creature cards' moves are the animation map's icons, still models face front.
 *
 *   node --import ../shared/pw-args.mjs tests/homehub.mjs http://localhost:3287
 *
 * Checks only this branch has: "/" answers with Home; a reload on a filled board lands on Home; Home's "Every page"
 * tier (`[data-home-page]`) with the sandbox and the animation map inside the Lantern Ring mod, no two keys on the
 * same pixels; the .glb clip-name reader and the move icons (`hub/clipNames.ts`); a still model's card camera on
 * its +Z face (`models/poseTile.ts` frameCamera's `still`).
 */
import fs from "node:fs";
import * as THREE from "three";
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { clipNamesIn, clipIcon } from "../src/features/hub/clipNames.ts";
import { frameCamera } from "../src/features/models/poseTile.ts";

const BASE = (process.argv[2] ?? "http://localhost:3287").replace(/\/$/, "");
const GLB = "C:/Users/Josh/Documents/LanternLive/movement/webswing/round-6/webswing_r6f_f2.glb";
const { check, done } = checker();

/* ---- no browser: the reader, the icons, the camera ---- */
if (fs.existsSync(GLB)) {
  const b = fs.readFileSync(GLB);
  const names = clipNamesIn(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
  check("1. a .glb's clip names read from its JSON chunk, without building the model", names.length > 0 && names.every((n) => typeof n === "string"), names.slice(0, 6).join(", "));
} else check("1. (no sample .glb on this PC: reader not tried)", true, "skipped");
check("1b. not a .glb: no names", clipNamesIn(new ArrayBuffer(40)).length === 0);
const icons = ["croc_walk", "croc_run", "croc_death", "croc_idle", "croc_bite", "croc_threat_rear", "croc_hurt", "croc_claw_swipe", "titan_coil_squeeze", "odd_thing"].map(clipIcon);
check("2. walk run death idle bite roar hurt claw-swipe squeeze each get the animation map's icon; an unknown gets the plain one",
  icons.join(" ") === "walk run death idle bite roar hurt attack grab move", icons.join(" "));

const box = new THREE.Box3(new THREE.Vector3(-0.35, 0, -0.35), new THREE.Vector3(0.35, 1.5, 0.35));
const root = new THREE.Object3D();
const cam = new THREE.PerspectiveCamera(30, 1, 0.01, 1e4);
const still = frameCamera(root, box, cam, true);
const moving = frameCamera(root, box, cam, false);
check("3. a still model with no head (a lantern) is framed from its +Z face, the Dark Lantern's side", still.z > Math.abs(still.x) * 0.5 && still.z > 0, `offset ${still.toArray().map((v) => v.toFixed(2))}`);
check("3b. a moving model with no head keeps the long-side rule (a square base: +X)", moving.x > 0 && moving.x > moving.z, `offset ${moving.toArray().map((v) => v.toFixed(2))}`);

/* ---- the Builder ---- */
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 950 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
try {
  const r = await fetch(`${BASE}/`, { redirect: "manual" });
  check("4. the root address opens Home", r.status >= 300 && r.status < 400 && /\/home$/.test(r.headers.get("location") ?? ""), `${r.status} → ${r.headers.get("location")}`);

  /* A place kept as "board" (he had left Home for a site's page): a fresh load still lands on Home. */
  await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded" });
  await page.evaluate(() => { localStorage.setItem("polio.home.place", JSON.stringify({ at: "board", base: "board" })); localStorage.setItem("polio.home.open", "0"); });
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.__home, null, { timeout: 120_000 });
  await page.waitForTimeout(2500);
  const st = await page.evaluate(() => ({ ...window.__home.state(), path: location.pathname }));
  check("5. a load of the Builder lands on Home even when the board was last up", st.open && st.path === "/home", JSON.stringify(st));

  /* 🏠 HOMEFLOAT: the pages are a pane, one category at a time. */
  await page.click('[data-home-tab="pages"]', { timeout: 60_000 });
  await page.waitForSelector("[data-home-pages]", { timeout: 60_000 }).catch(() => {});
  const pages = { groups: [], list: [], lanterns: [], boxes: [] }, tabs = await page.evaluate(() => [...document.querySelectorAll("[data-home-page-tab]")].map((e) => e.dataset.homePageTab));
  for (const t of [...tabs, "make"]) { await page.click(`[data-home-page-tab="${t}"]`); await page.waitForTimeout(120); const one = await page.evaluate(() => ({
    groups: window.__homePages?.groups() ?? [],
    list: window.__homePages?.list() ?? [],
    lanterns: [...document.querySelectorAll('[data-home-page-group="lanterns"] [data-home-page]')].map((e) => e.getAttribute("data-home-page")),
    boxes: [...document.querySelectorAll("[data-home-page]")].map((e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; }),
  })); if (pages.groups.includes(t)) continue; const n = tabs.indexOf(t) * 10000; pages.groups.push(...one.groups); pages.list.push(...one.list); pages.lanterns.push(...one.lanterns); pages.boxes.push(...one.boxes.map(([a, b, c, d]) => [a + n, b, c + n, d])); }
  check("6. Home lists every page in categories (make, models, Lantern Ring mod, research, chats, helpers)",
    ["make", "models", "lanterns", "research", "chats", "helpers"].every((g) => pages.groups.includes(g)) && pages.list.length >= 25, `${pages.groups.join(", ")}; ${pages.list.length} pages`);
  check("6a. every registered page has a category (none left under Other pages)", !pages.groups.includes("other"), pages.groups.join(", "));
  check("6b. the sandbox and the animation map are inside the Lantern Ring mod", pages.lanterns.includes("sandbox") && pages.lanterns.includes("animmap"), pages.lanterns.join(", "));
  const hits = [];
  pages.boxes.forEach((a, i) => pages.boxes.forEach((b, j) => { if (j > i && a[0] < b[2] - 1 && b[0] < a[2] - 1 && a[1] < b[3] - 1 && b[1] < a[3] - 1) hits.push(`${pages.list[i]}×${pages.list[j]}`); }));
  check("6c. no two page keys share pixels", hits.length === 0, hits.slice(0, 4).join(" "));

  /* A press opens the page: Builds (its own address now that "/" is Home). */
  await page.click('[data-home-page="builds"]');
  await page.waitForURL(/\/builds$/, { timeout: 60_000 }).catch(() => {});
  check("7. a press on a page key opens it (Builds at /builds)", /\/builds$/.test(page.url()), page.url());
  check("8. no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
} finally {
  await browser.close();
}
done();
