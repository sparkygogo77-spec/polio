/**
 * 🧠 SMARTMOBS: how each kind of mob behaves, as plain data: one file per kind in `kinds/`, to open and edit by hand. No
 * code in them, only words and numbers, so the game mod can read the very same files.
 *
 *   match        names (patterns) of the models it stands for          lives     land, water, shore or air
 *   eats         meat, plants, both or none                             might     how strong for its size (1 = ordinary)
 *   kills/fears  kinds it beats / keeps away from (the apex chart wins) fearless  never runs
 *   smell        blocks: [at any size, more per block of its radius]    ears      1 = ordinary, 0 = deaf
 *   nightEyes    share of its sight left in the dark                    remembers seconds it keeps in mind where one was
 *   minutesTo    minutes until it is hungry, thirsty, tired             hungryAt  how hungry before it hunts (0..1)
 *   runsFor      seconds it can run before it is out of breath
 *   bold         0 runs early … 1 stands                                hunts     chase, pack, swarm, ambush, horde, none
 *   notices      🌋 blocks: anything with a smaller radius is beneath its notice (a hand pick in the size chart still wins)
 *   avoids       🌋 "villages": walks round them, unless it is after something
 *   active       day, night, dusk or any                                nest      has a home it goes back to
 *   does         how much it does of each trick, 0 (never) … 1 (always)
 */
import bigcat from "./kinds/bigcat.json" with { type: "json" };
import crab from "./kinds/crab.json" with { type: "json" };
import croc from "./kinds/croc.json" with { type: "json" };
import fish from "./kinds/fish.json" with { type: "json" };
import godzilla from "./kinds/godzilla.json" with { type: "json" };
import grazer from "./kinds/grazer.json" with { type: "json" };
import grizzly from "./kinds/grizzly.json" with { type: "json" };
import kraken from "./kinds/kraken.json" with { type: "json" };
import lizardman from "./kinds/lizardman.json" with { type: "json" };
import mammoth from "./kinds/mammoth.json" with { type: "json" };
import megalodon from "./kinds/megalodon.json" with { type: "json" };
import other from "./kinds/other.json" with { type: "json" };
import snake from "./kinds/snake.json" with { type: "json" };
import spider from "./kinds/spider.json" with { type: "json" };
import theropod from "./kinds/theropod.json" with { type: "json" };
import trex from "./kinds/trex.json" with { type: "json" };
import villager from "./kinds/villager.json" with { type: "json" };
import wasp from "./kinds/wasp.json" with { type: "json" };
import wolf from "./kinds/wolf.json" with { type: "json" };
import zombie from "./kinds/zombie.json" with { type: "json" };
import { giantSpeciesId } from "../giant.ts";

export type Trick = "herd" | "lookout" | "guardYoung" | "hide" | "shelter" | "highGround" | "drive" | "pushThrough" | "ambushWater" | "scavenge" | "steal" | "trail" | "opportunist" | "territory";
export type Kind = {
  v: number; id: string; label: string; match: string[];
  lives: "land" | "water" | "shore" | "air"; eats: "meat" | "plants" | "both" | "none";
  might: number; fearless: boolean; smell: number[]; ears: number; nightEyes: number; remembers: number;
  minutesTo: { hungry: number; thirsty: number; tired: number }; runsFor: number; hungryAt: number; bold: number;
  hunts: "chase" | "pack" | "swarm" | "ambush" | "horde" | "giants" | "none"; /** 🌋 */ notices?: number; avoids?: "villages"; active: "day" | "night" | "dusk" | "any"; nest: boolean;
  kills: string[]; fears: string[]; does: Record<Trick, number>;
};

/* The order is the order names are tried in: boss/giant species and "spidercrab" win over generic buckets like theropod/spider. */
export const KINDS = [godzilla, trex, megalodon, kraken, theropod, mammoth, wolf, croc, lizardman, wasp, zombie, villager, crab, spider, snake, bigcat, grizzly, grazer, fish] as unknown as Kind[];
export const OTHER = other as unknown as Kind;
const byId = new Map(KINDS.map((k) => [k.id, k] as const));
const tries = KINDS.map((k) => [k, k.match.map((m) => new RegExp(m, "i"))] as const);
const known = new Map<string, Kind>();

/** The kind a model is, by its giant/boss file identity first, then its name and file. */
export function kindFor(name: string, url = ""): Kind {
  const key = `${name}|${url}`;
  let k = known.get(key);
  if (!k) {
    const giant = giantSpeciesId(name, url);
    k = (giant ? byId.get(giant) : undefined) ?? tries.find(([, t]) => t.some((m) => m.test(name)))?.[0] ?? tries.find(([, t]) => t.some((m) => m.test(url)))?.[0] ?? OTHER;
    known.set(key, k);
  }
  return k;
}
export const YOUNG = /baby|calf|cub|pup|young|juvenile|adolescent|hatchling/i;
export const OLD = /elder|old_|_old|ancient/i;

/**
 * Who beats whom. J's apex chart (📏 SIZECHART) says it first, once it is here: `useApex` hands it over. Until then, and
 * for a pair the chart leaves open: the kinds' own lists, then size.
 */
export type Beats = "kills" | "loses" | "avoids" | "even";
let chart: ((a: string, b: string) => Beats | null) | null = null;
export function useApex(f: typeof chart) { chart = f; }
/** 🌋 GODWALK: J's own pick for a pair in the size chart, if he made one. */
export const handPicked = (a: Kind, b: Kind): Beats | null => chart?.(a.id, b.id) ?? null;
const eatsMeat = (k: Kind) => k.eats === "meat" || k.eats === "both";
export function beats(a: Kind, ra: number, b: Kind, rb: number): Beats {
  if (a.id === b.id) return "even";
  const c = chart?.(a.id, b.id);
  if (c) return c;
  const mine = a.kills.includes(b.id), theirs = b.kills.includes(a.id);
  if (mine && !theirs) return "kills";
  if (theirs && !mine) return "loses";
  if (a.fears.includes(b.id)) return "avoids";
  if (b.fears.includes(a.id)) return eatsMeat(a) ? "kills" : "even";
  if (eatsMeat(a) && rb < ra * 0.75) return "kills";
  if (eatsMeat(b) && ra < rb * 0.75) return "loses";
  return "even";
}
