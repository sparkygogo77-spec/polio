/**
 * 🌎 ONEVIEW (J, 17 Dec 2026 20:07, note 2380: "make one model the focus of what im selected on … fix teh fact that the
 * spider is open as a model with my gun which im trying to view they shouldnt be seperate openings like that or atleast
 * not be forcing the mob view over the item, which i cant close one or the other it bugs out").
 *
 * The selection contract shared through RELAY96 (PANEL96 draws the rating rail from it, MOTION96 reads which actor is in
 * focus, CITY96 keeps the scene): one view in control, one world, the actors standing in it (the view's own model is
 * "main", every other one is a sandbox guest, items included), and exactly ONE focus, which is also the one rating
 * target. Nothing here moves the camera or opens a window: a model joining the world never takes the focus from an item
 * J is looking at, and closing one actor leaves the others (and the world) as they are.
 */
import { create } from "zustand";
import { useSandbox } from "@/features/creatures/sandbox";
import { onAnvil } from "../anvil/items";
import { sameFile } from "../spawn";
import { removeFloating, useFloatModels } from "./store";

export type OneActor = { id: string; name: string; url: string; kind: "item" | "creature" };
export type OneSelection = {
  /** The float model id of the one view in control (null: nothing in view). */
  view: string | null;
  /** Every actor standing in that view's world, the view's own model first ("main"). */
  actors: OneActor[];
  /** The one actor J is on: what the rail rates, what Close closes first. */
  focus: OneActor | null;
  /** Always the focus's id: there is never a second rating target. */
  rateTarget: string | null;
};

/** The focused actor of the view in control ("main" or a sandbox guest id). */
export const useOneFocus = create<{ view: string | null; actor: string }>(() => ({ view: null, actor: "main" }));

const kindOf = (name: string, url: string): OneActor["kind"] => (onAnvil(name, url) ? "item" : "creature");

/** The actors of the view in control, from the float store and the sandbox (pure read). */
export function actorsOf(view: string | null = useSandbox.getState().view): OneActor[] {
  const m = view ? useFloatModels.getState().models.find((x) => x.id === view) : undefined;
  if (!m?.url) return [];
  const sb = useSandbox.getState();
  const guests = sb.view === m.id ? sb.guests : [];
  return [{ id: "main", name: m.name, url: m.url, kind: kindOf(m.name, m.url) }, ...guests.map((g) => ({ id: g.id, name: g.name, url: g.url, kind: kindOf(g.name, g.url) }))];
}

/** The one selection now. The focus falls back to the main when the focused actor is gone. */
export function selection(): OneSelection {
  const fm = useFloatModels.getState();
  const view = useSandbox.getState().view && fm.models.some((m) => m.id === useSandbox.getState().view) && fm.columns.some((c) => c.kind === "model" && c.id === useSandbox.getState().view) ? useSandbox.getState().view : fm.focused;
  const actors = actorsOf(view);
  const f = useOneFocus.getState();
  const focus = (f.view === view ? actors.find((a) => a.id === f.actor) : undefined) ?? actors[0] ?? null;
  return { view, actors, focus, rateTarget: focus?.id ?? null };
}

/**
 * J puts the focus on one actor (its row in Models here, its name chip). A creature also becomes the sandbox's selected
 * one (its behaviour pane); an item keeps the creature pane where it was, so the camera does not swing to a mob.
 */
export function focusActor(id: string) {
  const sb = useSandbox.getState();
  const a = actorsOf(sb.view).find((x) => x.id === id);
  if (!a) return false;
  useOneFocus.setState({ view: sb.view, actor: id });
  if (a.kind === "creature" && sb.selected !== id) sb.select(id);
  return true;
}

/**
 * A model joined the world of the view in control (`toSandbox`). An item J pressed takes the focus (it is what he wants
 * to see and rate); a creature joining while an item has the focus stands in the world without taking it: the
 * sandbox's selection goes back to what it was, so nothing swings the view to the mob.
 */
export type BeforeJoin = { selected: string; focus: OneActor | null };
/** What stood before a model joins: read it first, then hand it to `joined`. */
export const beforeJoin = (): BeforeJoin => ({ selected: useSandbox.getState().selected, focus: selection().focus });
export function joined(id: string, before: BeforeJoin) {
  const sb = useSandbox.getState();
  const a = actorsOf(sb.view).find((x) => x.id === id);
  if (!a) return;
  if (a.kind === "item") { useOneFocus.setState({ view: sb.view, actor: id }); if (sb.selected !== before.selected) sb.select(before.selected); return; }
  if (before.focus?.kind === "item") { useOneFocus.setState({ view: sb.view, actor: before.focus.id }); if (sb.selected !== before.selected) sb.select(before.selected); return; }
  useOneFocus.setState({ view: sb.view, actor: id });
}

/** A model pressed while a world is in view joins it (or, already there, takes the focus). */
export function joinWorld(src: { name: string; url: string }) {
  const sb = useSandbox.getState();
  if (sb.main && sameFile(src.url, sb.main)) { focusActor("main"); return "main"; }
  const had = sb.guests.find((g) => sameFile(g.url, src.url));
  if (had) { focusActor(had.id); return had.id; }
  const before = beforeJoin();
  const id = sb.add({ name: src.name, url: src.url });
  if (id) joined(id, before);
  return id;
}

/** The focus follows J's own pick of a creature in the world (a press on it, Shift-click, its picture in the strip). */
if (typeof window !== "undefined") {
  let last = useSandbox.getState().selected;
  useSandbox.subscribe((s) => {
    if (s.selected === last) return;
    last = s.selected;
    const a = actorsOf(s.view).find((x) => x.id === s.selected);
    const f = useOneFocus.getState();
    const cur = f.view === s.view ? actorsOf(s.view).find((x) => x.id === f.actor) : undefined;
    /* an item keeps the focus when the sandbox only falls back to its main (a guest closed) */
    if (a && !(cur?.kind === "item" && s.selected === "main" && cur.id !== "main")) useOneFocus.setState({ view: s.view, actor: a.id });
  });
}

/**
 * Close one actor and only that one. A guest leaves the world (the rest stay, the camera stays). The view's own model
 * hands the lead to the next creature there (the view steps to its file, the others and the scene go with it); with
 * nobody else there the view closes.
 */
export function closeActor(id: string): boolean {
  const sel = selection(), sb = useSandbox.getState();
  if (!sel.view) return false;
  if (id !== "main") { if (sb.view !== sel.view || !sb.guests.some((g) => g.id === id)) return false; sb.remove(id); return true; }
  const next = sb.view === sel.view ? sb.guests.find((g) => !onAnvil(g.name, g.url)) ?? sb.guests[0] : undefined;
  if (!next) { removeFloating(sel.view); return true; }
  sb.remove(next.id);
  sb.setMain(next.url);
  return true;
}

/** window.__floatModels hooks for the checks (tests/oneview-focus.local.mjs): read the selection, focus or close by file. */
export function oneViewHooks() {
  const byUrl = (url: string) => selection().actors.find((a) => a.url === url)?.id ?? null;
  return {
    selection: () => JSON.parse(JSON.stringify(selection())) as OneSelection,
    focusActor: (url: string) => { const id = byUrl(url); return id ? focusActor(id) : false; },
    closeOne: (url: string) => { const id = byUrl(url); return id ? closeActor(id) : null; },
    sandboxNow: () => { const sb = useSandbox.getState(); return { view: sb.view, main: sb.main, selected: sb.selected, guests: sb.guests.map((g) => g.name) }; },
  };
}
