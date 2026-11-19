/**
 * Which builds the ‹ › switcher steps through, and in what order.
 *
 * J (Mark up, 17 Nov 2026): "cycle back and forth between projects that
 * actively use the builder I am on". So: the builds that open on this board
 * (sites, and since 19 Nov 2026 an Interface too, which opens on this board:
 * 🔀 SWITCH, J: "once i go to site i cant goback to interfaces"; files, a
 * button or a model has a page of its own),
 * newest first, and only those in the open build's project when it is in one.
 *
 * The order is held once it is taken. Opening a build saves the one you leave,
 * which makes that one the newest: ordered afresh on every press, › then ‹
 * would not come back to where it started. It is taken afresh only when the
 * set of builds itself changes (one added, removed or moved between projects).
 */
import type { Project } from "../store";

/* As `kindOf` reads it: a build is a site unless it names another kind. Kept here, type-only on the store, so the checks can load this file alone. */
const OTHER_KINDS = ["files", "button", "model"];
const isSite = (p: Pick<Project, "kind">) => !p.kind || !OTHER_KINDS.includes(p.kind);

export function cycleOf(projects: Project[], activeId: string | null): Project[] {
  const sites = projects.filter(isSite);
  const active = sites.find((p) => p.id === activeId) ?? null;
  const pool = active?.group ? sites.filter((p) => p.group === active.group) : sites;
  return [...pool].sort((a, b) => b.updatedAt - a.updatedAt);
}

/** The build one step along (`dir` 1 is ›, -1 is ‹), wrapping at either end; null when there is nothing to step to. */
export function stepFrom(order: string[], activeId: string | null, dir: 1 | -1): string | null {
  if (order.length < 2) return null;
  const at = activeId ? order.indexOf(activeId) : -1;
  if (at < 0) return order[0] ?? null;
  return order[(at + dir + order.length) % order.length] ?? null;
}

let held: { key: string; order: string[] } | null = null;

/** The cycle's order, held across presses while the same builds are in it. */
export function heldOrder(projects: Project[], activeId: string | null): string[] {
  const fresh = cycleOf(projects, activeId);
  const key = fresh.map((p) => `${p.id}:${p.group ?? ""}`).sort().join("|");
  if (!held || held.key !== key) held = { key, order: fresh.map((p) => p.id) };
  return held.order;
}
