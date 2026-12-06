/** 🐘 MOBMASS: the two weight settings in 🎛 LIVETUNE's panel. Importing this file registers them. */
import { registerSettings, type Setting } from "../tune/registry.ts";
import { LADDER, MASS_DEFAULTS, needs, type MassSettings } from "./mass.ts";

export const massSettings: MassSettings = { ...MASS_DEFAULTS };
const owner = "src/features/creatures/massTune.ts";

const entry = (key: keyof MassSettings, label: string, max: number, hint: () => string): Setting => ({
  key: "mass." + key, label, group: "Weight", kind: "number", min: 0.5, max, step: 0.5, def: MASS_DEFAULTS[key], owner,
  get hint() { return hint(); },
  get: () => massSettings[key],
  set: (v) => { massSettings[key] = Number(v); },
});

registerSettings([
  entry("flattenAt", "Flattens from weight", 20, () => "Gives way at: " + LADDER.filter((t) => t !== "mountains").map((t) => `${t} ${needs(t, massSettings)}`).join(", ")),
  entry("dragSize", "Drags through mountains from size", 12, () => `Body radius in blocks (weight ${needs("mountains", massSettings)}); smaller ones climb`),
]);
