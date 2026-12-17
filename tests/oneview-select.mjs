#!/usr/bin/env node
/**
 * 🌎 ONEVIEW (J, 17 Dec 20:07, note 2380: "make one model the focus of what im selected on … the spider is open as a model
 * with my gun which im trying to view … not be forcing the mob view over the item, which i cant close one or the other").
 * Runs the float store, the sandbox and the selection contract (`models/float/oneFocus.ts`) in Node, no page.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/oneview-select.mjs
 *
 * Red on base: a gun joining the spider's world is filtered out of the sandbox's members (no pick, no close) and the
 * rail rates the spider; a spider joining the gun's world takes the selection (the camera swings to it).
 */
import "./lib/node-ts.mjs";
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
const ROOT = new URL("..", import.meta.url);
const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
globalThis.fetch = () => Promise.reject(new Error("no network in this test"));
globalThis.window ??= globalThis;

const S = await import(new URL("src/features/models/float/store.ts", ROOT).href);
const { useSandbox } = await import(new URL("src/features/creatures/sandbox.ts", ROOT).href);
const O = await import(new URL("src/features/models/float/oneFocus.ts", ROOT).href);
const H = "https://helper.test/projects/model?project=lanterns&path=";
const GUN = { name: "astra96_gun_olympia_laurel", url: H + encodeURIComponent("creatures/astra96vault/astra96_gun_olympia_laurel.glb") };
const SPIDER = { name: "spider_orb", url: H + encodeURIComponent("creatures/spider/orb/spider_orb.glb") };
const sb = () => useSandbox.getState();
const sel = () => O.selection();
/* What the view in control does when it comes up (FloatModels: `bind` on ctrl). */
const open = (src) => { const id = S.viewModel(src, null); sb().bind(id, src.url, src.name); return id; };
const clear = () => { for (const m of S.useFloatModels.getState().models) S.removeFloating(m.id); };
const one = (s) => s.rateTarget === (s.focus?.id ?? null) && !!s.view;

/* 1. Gun, then spider. */
{
  const gun = open(GUN);
  const camSel = sb().selected;
  O.joinWorld(SPIDER);
  const s = sel();
  check("1a. Gun then spider: the spider stands in the gun's world (no second view)", s.view === gun && S.useFloatModels.getState().columns.length === 1 && s.actors.some((a) => a.name === SPIDER.name), JSON.stringify({ view: s.view, cols: S.useFloatModels.getState().columns.length, actors: s.actors.map((a) => a.name) }));
  check("1b. Gun then spider: the gun keeps the focus and the sandbox selection does not swing to the mob", s.focus?.name === GUN.name && sb().selected === camSel, JSON.stringify({ focus: s.focus?.name, selected: sb().selected }));
  check("1c. Gun then spider: one rating target, the gun", one(s) && s.rateTarget === "main", s.rateTarget);
  const spiderId = s.actors.find((a) => a.name === SPIDER.name).id;
  O.closeActor(spiderId);
  const t = sel();
  check("1d. Closing the spider alone leaves the gun focused in the same view", t.view === gun && t.focus?.name === GUN.name && t.actors.length === 1, JSON.stringify(t.actors.map((a) => a.name)));
  O.joinWorld(SPIDER);
  O.closeActor("main");
  check("1e. Closing the gun (the view's own) hands the world to the spider, nothing else closes", sb().main === SPIDER.url && !sb().guests.some((g) => g.url === SPIDER.url) && S.useFloatModels.getState().columns.length === 1, JSON.stringify({ main: sb().main?.slice(-30), guests: sb().guests.map((g) => g.name) }));
  clear();
}

/* 2. Spider, then gun. */
{
  const spider = open(SPIDER);
  O.joinWorld(GUN);
  const s = sel();
  const gunActor = s.actors.find((a) => a.name === GUN.name);
  check("2a. Spider then gun: the gun joins the spider's world as an item actor (listed, so it can be picked and closed)", s.view === spider && gunActor?.kind === "item" && S.useFloatModels.getState().columns.length === 1, JSON.stringify(s.actors));
  check("2b. Spider then gun: the gun takes the focus, the sandbox selection stays on the spider (no camera swing)", s.focus?.name === GUN.name && sb().selected === "main", JSON.stringify({ focus: s.focus?.name, selected: sb().selected }));
  check("2c. Spider then gun: one rating target, the gun", one(s) && s.rateTarget === gunActor?.id, s.rateTarget);
  O.closeActor(gunActor.id);
  const t = sel();
  check("2d. Closing the gun alone leaves the spider's world and focus", t.view === spider && t.focus?.name === SPIDER.name && t.actors.length === 1, JSON.stringify(t.actors.map((a) => a.name)));
  O.closeActor("main");
  check("2e. Closing the spider last closes the view, nothing left stuck", !S.useFloatModels.getState().columns.length && !sel().view, JSON.stringify(S.useFloatModels.getState().columns));
  clear();
}

/* 3. Four focus swaps (three complete version swaps and back): one target each time, the same view and actors. */
{
  const spider = open(SPIDER);
  O.joinWorld(GUN);
  const ids0 = sel().actors.map((a) => a.id).join(",");
  let good = 0;
  const seq = [SPIDER, GUN, SPIDER, GUN];
  for (const p of seq) {
    O.focusActor(sel().actors.find((a) => a.name === p.name).id);
    const s = sel();
    if (s.focus?.name === p.name && one(s) && s.view === spider) good++;
  }
  check("3a. Four focus swaps: exactly one rating target each time, one view", good === seq.length, `${good}/${seq.length}`);
  check("3b. The same actors through the swaps", sel().actors.map((a) => a.id).join(",") === ids0, ids0);
  /* a creature picked in the world (its pane) moves the focus to it; a closed guest falls back to the main */
  O.focusActor("main"); /* FloatModels' sandboxClick: a press on the spider in the world */
  check("3c. A press on the spider in the world puts the focus on it (the sandbox already had it selected)", sel().focus?.name === SPIDER.name, sel().focus?.name);
  O.joinWorld(GUN);
  check("3d. Pressing the gun again (already there) brings the focus back to it, no duplicate", sel().focus?.name === GUN.name && sel().actors.filter((a) => a.name === GUN.name).length === 1, JSON.stringify(sel().actors.map((a) => a.name)));
  clear();
}
done();
