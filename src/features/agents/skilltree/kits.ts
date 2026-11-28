/**
 * 🌳 SKILLTREE: the agents' kits as a skill tree (J, 28 Nov 2026: "gamifies most of the architecture like a skill
 * tree, literal skills packs (kits you call them) that chats are assigned associating icons of these kits which
 * resemble the type of skil the agent is given for proper delegation and token saving").
 *
 * One kit = one node: its icon and colour, what it carries (its skill's one-line description), its cost (the words
 * its rule card adds to a chat that calls it), and the chats that use it now and used it before. Add-ons hang off the
 * kits they extend. The list below is the kits as they stand on the PC (`.claude/skills/kit-*`, 28 Nov); a Helper that
 * has the `/lanes/kits` route sends the live words and the add-ons each chat's brief names, and wins over this.
 */
import type { LaneChat, LanesFeed } from "../lanes";

export type KitId = "core" | "coordinator" | "builder-lane" | "console-lane" | "harness-lane" | "modelling-lane" | "research-lane" | "drawing-loop" | "merge-request";

export interface Kit {
  id: KitId;
  /** What J reads: what the kit is for him, not how it is made. */
  name: string;
  /** Its skill's line: what it carries. */
  carries: string;
  /** The words its rule card adds to a chat (SKILL.md, counted). */
  words: number;
  /** Steps it allows a chat before the budget warning; null = none. */
  budget: number | null;
  /** Add-ons: the kits they hang off. */
  extends?: KitId[];
  colour: string;
}

/** The root every chat carries: the lane rules (handovers/lane-rules.md). */
export const CORE: Kit = { id: "core", name: "Every chat", carries: "The lane rules every chat keeps: limits, merges by file, how to talk to J.", words: 2119, budget: null, colour: "#f6f1ff" };

export const KITS: Kit[] = [
  { id: "coordinator", name: "Coordinator", carries: "Starts lanes with kits, checks the live site, talks to J, sends merges.", words: 2386, budget: null, colour: "#ffd34d" },
  { id: "builder-lane", name: "Builder", carries: "Changes the Polio Builder and ends in a pushed branch.", words: 559, budget: 120, colour: "#ff9a3c" },
  { id: "console-lane", name: "Console", carries: "Changes the Polio console beside the chat.", words: 424, budget: 80, colour: "#35c8ff" },
  { id: "harness-lane", name: "Harness", carries: "Changes Pleo's hooks and agent scripts.", words: 235, budget: 120, colour: "#3dffae" },
  { id: "modelling-lane", name: "Modelling", carries: "3D models in Blender through the Lantern bridge.", words: 285, budget: 100, colour: "#b78cff" },
  { id: "research-lane", name: "Research", carries: "Reads only, ends in one report.", words: 246, budget: 40, colour: "#5f9bff" },
  { id: "drawing-loop", name: "Drawing loop", carries: "Builds from J's drawing: picture, compare, fix, repeat.", words: 276, budget: null, extends: ["builder-lane", "console-lane"], colour: "#ff5fb8" },
  { id: "merge-request", name: "Merge request", carries: "A pushed, green branch: the PR body and the merge file.", words: 425, budget: null, extends: ["builder-lane", "console-lane", "harness-lane"], colour: "#c6ff4d" },
];

export const BASE_KITS = KITS.filter((k) => !k.extends);
export const ADD_ONS = KITS.filter((k) => k.extends);
export const kitById = (id: string): Kit | undefined => (id === "core" ? CORE : KITS.find((k) => k.id === id));

/** "builder-lane + drawing-loop", "kit-builder-lane", "Builder lane" → the kit ids it names, base kit first. */
export function kitsOf(kit: string | undefined | null): KitId[] {
  if (!kit) return [];
  const out: KitId[] = [];
  for (const part of kit.split(/[+,·&]/)) {
    const w = part.trim().toLowerCase().replace(/^kit[-:\s]*/, "").replace(/\s+/g, "-");
    if (!w) continue;
    const k = KITS.find((x) => x.id === w || x.id === `${w}-lane` || x.id.replace(/-lane$/, "") === w);
    if (k && !out.includes(k.id)) out.push(k.id);
  }
  return out.sort((a, b) => Number(!!kitById(a)?.extends) - Number(!!kitById(b)?.extends));
}

/** A coordinator chat wears the coordinator kit even when its row names none. */
export function chatKits(c: LaneChat, coordIds: Set<string>, extra?: Record<string, string[]>): KitId[] {
  const ids = kitsOf(c.kit);
  if (!ids.length && (c.kind === "coordinator" || coordIds.has(c.id))) ids.push("coordinator");
  for (const a of extra?.[c.id] ?? []) for (const k of kitsOf(a)) if (!ids.includes(k)) ids.push(k);
  return ids;
}

export type KitUse = { now: LaneChat[]; before: LaneChat[] };

/** Which chats use each kit now (working, waiting, idle) and used it before (done, parked, archived). */
export function usesOf(feed: LanesFeed | null, extra?: Record<string, string[]>): Record<string, KitUse> {
  const out: Record<string, KitUse> = {};
  for (const k of [CORE, ...KITS]) out[k.id] = { now: [], before: [] };
  if (!feed) return out;
  const coordIds = new Set(feed.coordinators.map((c) => c.id));
  const seen = new Set<string>();
  for (const co of feed.coordinators) {
    for (const c of co.chats) {
      if (seen.has(c.id)) continue;
      seen.add(c.id);
      const live = !co.retired && !c.archived && c.state !== "done" && c.state !== "park";
      const ids = chatKits(c, coordIds, extra);
      for (const id of ids.length ? ids : (["core"] as KitId[])) out[id]?.[live ? "now" : "before"].push(c);
    }
  }
  return out;
}

/** "2.4k words", "588 words". */
export const wordsLabel = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k words` : `${n} words`);
