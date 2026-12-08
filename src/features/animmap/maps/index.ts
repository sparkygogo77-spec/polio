/** 🎞 ANIMMAP: the maps there are, and the things of each kind (J: "rings, lanterns, webshooters, mammoths, mobs, boss arena map generations"). */
import type { AnimMap } from "../mapRules";
import greenRing from "./green-ring.animmap.json";
import webshooters from "./webshooters.animmap.json";
import spider from "./spider.animmap.json";

export const MAPS: Record<string, AnimMap> = { "green-ring": greenRing as AnimMap, webshooters: webshooters as AnimMap, spider: spider as AnimMap };

/** One thing per tile in the things row; `map` is the map it opens (the lantern opens the ring's: charging is shared). */
export type Thing = { id: string; kind: string; label: string; map?: string; colour?: string };
export const THINGS: Thing[] = [
  { id: "green-ring", kind: "rings", label: "Green ring", map: "green-ring", colour: "#3ddc84" },
  { id: "red-ring", kind: "rings", label: "Red ring", colour: "#ff4d5e" },
  { id: "dark-lantern", kind: "lanterns", label: "Dark lantern", map: "green-ring", colour: "#3ddc84" },
  { id: "webshooters", kind: "webshooters", label: "Webshooters", map: "webshooters", colour: "#9fb6ff" },
  { id: "mammoth", kind: "mammoths", label: "Mammoth" },
  { id: "spider", kind: "mobs", label: "Spider", map: "spider", colour: "#c08bff" },
  { id: "shark", kind: "mobs", label: "Shark" },
  { id: "kraken", kind: "mobs", label: "Kraken" },
  { id: "arena", kind: "arenas", label: "Boss arena" },
];
/** The thing on the same level as the picked one (the lantern beside the ring): highlighted in the things row. */
export const partnerOf = (id: string) => (id === "green-ring" ? "dark-lantern" : id === "dark-lantern" ? "green-ring" : null);
