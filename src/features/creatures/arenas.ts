/**
 * 🏟 ARENA2 (round arena-1: five T-rex arenas, B · Fossil canyon picked): the arenas as places the sandbox's "Load place"
 * opens beside the creature at size. Each is a seeded 192 x 64 x 192 block world written by
 * `handovers/open/arena/arenagen.py` into `public/places/<id>.json` (the PlaceFile format, place.ts). Import-free so node
 * tests read it directly. The pick is also generated in the mod (Lantern Ring `arena/FossilCanyon.java`).
 */
import type { AtlasSpot } from "./place";

const arena = (id: string, name: string, note: string): AtlasSpot => ({ id, name, biome: "arena", group: "arena", x: 0, z: 0, note, mobs: [] });

export const ARENA_SPOTS: AtlasSpot[] = [
  arena("arena-1-a", "A · Quarry bowl (T-rex arena)", "An open pit about 150 across, four terraces down to a lake, a stone arch to swing from"),
  arena("arena-1-b", "B · Fossil canyon (T-rex arena, picked)", "A winding canyon about 180 long falling gently, a giant bone ribcage across it, a stream, slots the rex can't follow into, a skull"),
  arena("arena-1-c", "C · Tar-pit crater (T-rex arena)", "A jungle crater about 150 across, nine giant trees as web anchors, mud pools, fallen logs"),
  arena("arena-1-d", "D · Sinkhole cavern (T-rex arena)", "A hall 170 x 130 under the hills lit by one sinkhole into a pool, ledges at two heights, roots and dripstone to swing on"),
  arena("arena-1-e", "E · Nesting mesa (T-rex arena)", "A plateau about 160 across, nest mounds, banded hoodoo pillars, a crack to drop into"),
];
