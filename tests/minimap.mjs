#!/usr/bin/env node
/**
 * 🗺 MINIMAP (J, 3 Dec 00:21): who rules the area, worked out with no server.
 *   - a creature's power is its bulk, how whole it is and its mood; a dead one has none;
 *   - the ground goes to whoever pushes hardest: a big one rules most of it, a small one keeps the ground at its feet;
 *   - icons are true to size on the map (never under 3 px), the map's top is -z;
 *   - the outline colours are the behaviour pane's own status colours.
 *
 *   node tests/minimap.mjs
 *
 * Red on base: src/features/creatures/minimap/power.ts does not exist.
 */
import { readFileSync } from "node:fs";
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
const load = async (p) => { try { return await import(p); } catch (e) { return { __err: e.message }; } };
const P = await load("../src/features/creatures/minimap/power.ts");
check("1. The minimap's power module is there", !P.__err && typeof P.rulers === "function", P.__err ?? "ok");
if (P.__err) done();

const dot = (id, x, z, r, o = {}) => ({ id, name: id, x, z, r, mood: "calm", hp: 20, maxHp: 20, dead: false, heading: 0, ...o });
const crab = dot("crab", 0, 0, 3), spider = dot("spider", 14, 0, 1);
check("2. Bigger is stronger: a crab of radius 3 has 27 times a spider of radius 1's power", Math.abs(P.powerOf(crab) / P.powerOf(spider) - 27) < 1e-9);
check("3. Mood pushes: enraged > hunting > calm, same body",
  P.powerOf(dot("a", 0, 0, 1, { mood: "enraged" })) > P.powerOf(dot("a", 0, 0, 1, { mood: "hunting" })) && P.powerOf(dot("a", 0, 0, 1, { mood: "hunting" })) > P.powerOf(spider));
check("4. Hurt weakens (5/20 health is under half), dead is nothing", P.powerOf(dot("a", 0, 0, 1, { hp: 5 })) < P.powerOf(spider) / 2 && P.powerOf(dot("a", 0, 0, 1, { hp: 0, dead: true })) === 0);

const f = P.frameOf([crab, spider]);
check("5. The map's square holds everyone with room to spare", Math.abs(f.span - 18 * 1.35) < 1e-9 && Math.abs(f.cx - 6) < 1e-9, JSON.stringify(f));
const { grid, share } = P.rulers([crab, spider], f, 24);
check("6. The crab rules most of the ground, the spider still holds some", share.crab > 0.6 && share.spider > 0.02 && Math.abs(share.crab + share.spider - 1) < 1e-9, JSON.stringify(share));
const [sx, sy] = P.toMap(f, 24, spider.x, spider.z);
check("7. The patch under the spider's feet is the spider's", grid[Math.floor(sy) * 24 + Math.floor(sx)] === 1);
const dead = P.rulers([crab, { ...spider, dead: true, hp: 0 }], f, 24);
check("8. A dead one rules nothing; the living one takes it all", dead.share.spider === 0 && Math.abs(dead.share.crab - 1) < 1e-9);
const mad = P.rulers([dot("crab", 0, 0, 1.2), dot("spider", 6, 0, 1.2, { mood: "enraged" })], P.frameOf([dot("crab", 0, 0, 1.2), dot("spider", 6, 0, 1.2)]), 24);
check("9. Two the same size: the enraged one rules more", mad.share.spider > mad.share.crab, JSON.stringify(mad.share));
check("10. Ranked: strongest first, the dead last", P.ranked([{ ...crab, dead: true, hp: 0 }, spider, dot("x", 30, 0, 0.5)], { crab: 0, spider: 0.7, x: 0.3 }).map((x) => x.id).join() === "spider,x,crab");

const r3 = P.iconRadius(f, 156, 3), r1 = P.iconRadius(f, 156, 1);
check("11. Icons true to size: the crab's is 3 times the spider's on the map, its radius at the map's scale", Math.abs(r3 / r1 - 3) < 1e-9 && Math.abs(r3 - (3 * 156) / f.span) < 1e-9, `${r3.toFixed(2)} vs ${r1.toFixed(2)}`);
check("12. A tiny one is still a dot you can press (3 px at least)", P.iconRadius({ cx: 0, cz: 0, span: 400 }, 156, 0.2) === 3);
const [, top] = P.toMap(f, 156, 0, f.cz - 5);
check("13. -z is up on the map", top < 78);

const outline = readFileSync(new URL("../src/features/models/stage/outline.ts", import.meta.url), "utf8");
check("14. The outlines take the behaviour pane's status colours (MOODS) and show none on the dead",
  /import \{ MOODS[^}]*\} from "@\/features\/creatures\/status"/.test(outline) && /if \(s\.dead\) return null/.test(outline));
check("15. The outlines are mild: a rim strength under a half, see-through, added light", /OUTLINE_STRENGTH = 0\.[0-4]\d*/.test(outline) && /transparent: true/.test(outline) && /AdditiveBlending/.test(outline));
const fm = readFileSync(new URL("../src/features/models/float/FloatModels.tsx", import.meta.url), "utf8");
check("16. Mark up no longer hides the behaviour pane (only Round does)", /const paneOn = ctrl && !desk;/.test(fm));
done();
