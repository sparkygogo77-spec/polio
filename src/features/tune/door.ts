/**
 * 🎛 LIVETUNE: the door for chats. `window.__tune` reads and sets any registered setting on the Builder in view, so a
 * lane or the coordinator can fix a setting and J sees it move (and the panel shows who did it). Every call goes
 * through the registry: clamped, logged with `who`, undoable, kept for this sandbox.
 *
 *   __tune.list("sight")              → [{ key, label, group, value, def, min, max, … }]
 *   __tune.set("senses.sight", 2, "🎛 LIVETUNE")
 *   __tune.get("senses.sight")  · __tune.reset(key, who) · __tune.undo(who) · __tune.redo(who)
 *   __tune.changed() · __tune.log() · __tune.scope()
 */
import { canRedo, canUndo, changed, change, history, keptNow, read, redo, reset, resetAll, scopeNow, search, setting, undo, type Setting } from "./registry";

const row = (s: Setting) => ({ key: s.key, label: s.label, group: s.group, hint: s.hint ?? "", kind: s.kind, value: read(s.key), def: s.def, min: s.min, max: s.max, step: s.step, unit: s.unit, choices: s.choices?.map((c) => c.value), owner: s.owner });

export function tuneDoor() {
  return {
    list: (q = "") => search(q).map(row),
    get: (key: string) => { const s = setting(key); return s ? row(s) : null; },
    set: (key: string, value: unknown, who = "chat") => change(key, value, who),
    reset: (key: string, who = "chat") => reset(key, who),
    resetAll: (who = "chat") => resetAll(who),
    undo: (who = "chat") => undo(who),
    redo: (who = "chat") => redo(who),
    changed: () => changed(),
    log: () => history(),
    can: () => ({ undo: canUndo(), redo: canRedo() }),
    scope: () => ({ id: scopeNow(), kept: keptNow() }),
  };
}

export function installDoor() {
  if (typeof window === "undefined") return;
  (window as unknown as { __tune?: unknown }).__tune = tuneDoor();
}
