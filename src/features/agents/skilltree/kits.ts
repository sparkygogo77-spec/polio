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
import { create } from "zustand";
import type { LaneChat, LanesFeed } from "../lanes";

/** A kit's id: its folder name without `kit-` (a new kit folder is a new id, with no code change). */
export type KitId = string;

export interface Kit {
  id: KitId;
  /** What J reads: what the kit is for him, not how it is made. */
  name: string;
  /** Its skill's line: what it carries. */
  carries: string;
  /** 🧰 KITSPAGE: what it does for a chat, in plain words. */
  does?: string;
  /** The words its rule card adds to a chat (SKILL.md, counted). */
  words: number;
  /** Steps it allows a chat before the budget warning; null = none. */
  budget: number | null;
  /** Add-ons: the kits they hang off. */
  extends?: KitId[];
  colour: string;
  /** 🧰 KITSPAGE: the icon's name (e.g. "hammer"); unknown or missing: a puzzle piece. */
  icon?: string;
  /** 🧰 KITSPAGE: the places a chat on this kit may write (kit.json `write`). */
  may?: string[];
  /** 🧰 KITSPAGE: when SKILL.md or kit.json last changed (ISO); the Helper's read wins. */
  changed?: string | null;
}

/** The root every chat carries: the lane rules (handovers/lane-rules.md). */
export const CORE: Kit = { id: "core", name: "Every chat", carries: "The lane rules every chat keeps: limits, merges by file, how to talk to J.", does: "The rules every chat keeps whatever its kit: how many may run, heavy jobs in turns, merges sent as a file, and three short lines to J at the end.", words: 2119, budget: null, colour: "#f6f1ff", icon: "sprout", may: [] };

/** The kits as they stood on the PC on 28 Nov 2026; the Helper's `/lanes/kits` read is laid over these and adds new ones. */
export const KITS: Kit[] = [
  { id: "coordinator", name: "Coordinator", carries: "Starts lanes with kits, checks the live site, talks to J, sends merges.", does: "Runs the other chats for J: reads his sends, starts a chat with the right kit for each job, checks the live site after every merge and tells him what changed and where.", words: 2386, budget: null, colour: "#ffd34d", icon: "crown", may: ["handovers/", "agents/", ".claude/", "mods/"], changed: "2026-11-28T18:13:16Z" },
  { id: "builder-lane", name: "Builder", carries: "Changes the Polio Builder and ends in a pushed branch.", does: "Changes the Builder in its own copy of the code, tests just the change, and ends with the branch pushed and a merge request left for the coordinator.", words: 559, budget: 120, colour: "#ff9a3c", icon: "hammer", may: ["work-<code>/", "work-<lane>/", "handovers/open/<lane>*", "handovers/open/*-pr-body.md"], changed: "2026-11-26T21:43:50Z" },
  { id: "console-lane", name: "Console", carries: "Changes the Polio console beside the chat.", does: "Changes the Polio console that sits beside the chat (the columns, Running now, the questions), using the console's map so it reads only what it needs.", words: 424, budget: 80, colour: "#35c8ff", icon: "monitor", may: ["work-<code>/", "work-<lane>/", "handovers/open/<lane>*", "mods/polio-console/"], changed: "2026-11-15T21:46:43Z" },
  { id: "harness-lane", name: "Harness", carries: "Changes Pleo's hooks and agent scripts.", does: "Changes the machinery around the chats: the hooks that warn or stop them, and the scripts that start, label and watch them.", words: 235, budget: 120, colour: "#3dffae", icon: "wrench", may: ["handovers/open/<lane>*", "agents/running/"], changed: "2026-11-15T21:46:32Z" },
  { id: "modelling-lane", name: "Modelling", carries: "3D models in Blender through the Lantern bridge.", does: "Makes and changes 3D models in Blender through the Lantern bridge, and saves each take for J to look at.", words: 285, budget: 100, colour: "#b78cff", icon: "box", may: ["handovers/open/<lane>*", "work-<code>/", "work-<lane>/"], changed: "2026-11-26T21:33:13Z" },
  { id: "research-lane", name: "Research", carries: "Reads only, ends in one report.", does: "Reads code, notes and the web without changing anything, and ends with one report file.", words: 246, budget: 40, colour: "#5f9bff", icon: "telescope", may: ["handovers/open/<lane>*"], changed: "2026-11-15T21:46:32Z" },
  { id: "drawing-loop", name: "Drawing loop", carries: "Builds from J's drawing: picture, compare, fix, repeat.", does: "Added when J sends a drawing or a marked-up picture: take a picture of the result, lay it beside his drawing, fix what differs, repeat until it matches.", words: 276, budget: null, extends: ["builder-lane", "console-lane"], colour: "#ff5fb8", icon: "pen-tool", may: ["handovers/open/<lane>/"], changed: "2026-11-26T21:33:13Z" },
  { id: "merge-request", name: "Merge request", carries: "A pushed, green branch: the PR body and the merge file.", does: "Added at the end of a finished change: writes what J gets in plain words and files the merge request for the coordinator.", words: 425, budget: null, extends: ["builder-lane", "console-lane", "harness-lane"], colour: "#c6ff4d", icon: "git-merge", may: ["handovers/open/*-pr-body.md"], changed: "2026-11-27T22:41:18Z" },
];

/** One kit as the Helper reads it (GET /lanes/kits). */
export type KitRead = { id: string; words?: number; carries?: string; budget?: number | null; addOn?: boolean; may?: string[]; changed?: string | null; name?: string; icon?: string; colour?: string; does?: string; extends?: string[] };

/** The kits now: KITS with the Helper's read laid over them, plus the add-ons each chat's brief names. */
export const useKits = create<{ kits: Kit[]; addOns: Record<string, string[]>; live: boolean }>()(() => ({ kits: KITS, addOns: {}, live: false }));

/** A steady, bright colour for a kit nobody coloured (its id hashed onto the hue wheel). */
export function colourOf(id: string): string {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return `hsl(${h % 360} 95% 64%)`;
}

const titled = (id: string) => id.replace(/-lane$/, "").split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");

/** KITS with the Helper's read laid over them; kits only the Helper knows are added after. */
export function mergeKits(read: KitRead[]): Kit[] {
  const byId = new Map(read.filter((r) => r && typeof r.id === "string").map((r) => [r.id.replace(/^kit-/, ""), r]));
  const known = KITS.map((k) => {
    const l = byId.get(k.id);
    if (!l) return k;
    return {
      ...k,
      words: typeof l.words === "number" && l.words > 0 ? l.words : k.words,
      budget: l.budget === undefined ? k.budget : l.budget,
      may: Array.isArray(l.may) && l.may.length ? l.may : k.may,
      changed: l.changed ?? k.changed,
      name: l.name ?? k.name, icon: l.icon ?? k.icon, colour: l.colour ?? k.colour, does: l.does ?? k.does,
      extends: l.extends ?? k.extends,
    };
  });
  const fresh: Kit[] = [...byId].filter(([id]) => id !== "core" && !KITS.some((k) => k.id === id)).map(([id, l]) => ({
    id, name: l.name ?? titled(id), carries: l.carries || "A new kit.", does: l.does ?? l.carries, words: l.words ?? 0, budget: l.budget ?? null,
    extends: l.extends ?? (l.addOn ? [] : undefined), colour: l.colour ?? colourOf(id), icon: l.icon, may: l.may ?? [], changed: l.changed ?? null,
  }));
  return [...known, ...fresh];
}

export const setLiveKits = (read: KitRead[], addOns: Record<string, string[]>) => useKits.setState({ kits: mergeKits(read), addOns, live: true });
const allKits = () => useKits.getState().kits;

export const BASE_KITS = KITS.filter((k) => !k.extends);
export const ADD_ONS = KITS.filter((k) => k.extends);
export const kitById = (id: string): Kit | undefined => (id === "core" ? CORE : allKits().find((k) => k.id === id));

/** "builder-lane + drawing-loop", "kit-builder-lane", "Builder lane" → the kit ids it names, base kit first. */
export function kitsOf(kit: string | undefined | null): KitId[] {
  if (!kit) return [];
  const out: KitId[] = [];
  for (const part of kit.split(/[+,·&]/)) {
    const w = part.trim().toLowerCase().replace(/^kit[-:\s]*/, "").replace(/\s+/g, "-");
    if (!w) continue;
    const k = allKits().find((x) => x.id === w || x.id === `${w}-lane` || x.id.replace(/-lane$/, "") === w);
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
  for (const k of [CORE, ...allKits()]) out[k.id] = { now: [], before: [] };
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

/** "today (28 Nov)", "3 days ago (25 Nov)", "15 Nov": when a kit last changed, in plain words. */
export function changedLabel(iso: string | null | undefined, now = Date.now()): string {
  if (!iso) return "not known";
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return "not known";
  const midnight = (ms: number) => { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const days = Math.round((midnight(now) - midnight(t)) / 86_400_000);
  const day = new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  if (days <= 0) return `today (${day})`;
  if (days === 1) return `yesterday (${day})`;
  if (days < 14) return `${days} days ago (${day})`;
  return day;
}

/** What a `write` path in kit.json means for J. Unknown paths are shown as they are. */
const MAY: [RegExp, string][] = [
  [/^work-<(code|lane)>\/$/, "its own copy of the code"],
  [/^handovers\/open\/\*-pr-body\.md$/, "the write-up of its merge"],
  [/^handovers\/open\/<lane>\/$/, "its own pictures"],
  [/^handovers\/open\/<lane>\*?$/, "its own notes"],
  [/^mods\/polio-console\/$/, "the Polio console"],
  [/^agents\/running\/$/, "the labels for what it leaves running"],
  [/^handovers\/$/, "every note and handover"],
  [/^agents\/$/, "the scripts that start and watch chats"],
  [/^\.claude\/$/, "the kits, skills and hooks"],
  [/^mods\/$/, "every mod beside the chat"],
];
export function mayWords(may: string[] | undefined): string[] {
  const out: string[] = [];
  for (const m of may ?? []) {
    const w = MAY.find(([re]) => re.test(m))?.[1] ?? m;
    if (!out.includes(w)) out.push(w);
  }
  return out;
}

/** "Started with kit builder-lane." → each kit it names, where it starts and how long the words are. */
export function kitMentions(text: string): { at: number; len: number; id: KitId }[] {
  const out: { at: number; len: number; id: KitId }[] = [];
  const re = /\bkit[\s:-]+([a-z][a-z0-9-]{1,40})/gi;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    const got = m[1] ?? "";
    const word = got.replace(/-+$/, "");
    const ids = kitsOf(word);
    if (ids[0]) out.push({ at: m.index, len: m[0].length - (got.length - word.length), id: ids[0] });
  }
  return out;
}
