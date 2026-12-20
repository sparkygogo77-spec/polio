import { corps, type Corps } from "./hotbar.ts";

export const powers = ["Blast","Beam","Wall","Dome","Bridge","Shockwave","Tether","Flight"] as const;
export const controls = {
  glow: ["Glow Intensity",25,300,5], width: ["Beam Width",25,300,5],
  pulse: ["Energy Pulse Speed",25,300,5], aura: ["Aura Radius",25,300,5],
  opacity: ["Construct Opacity",20,100,10], flight: ["Flight Speed",25,300,5],
  cooldown: ["Cooldown",0,10,.25],
} as const;
export type Ring = { corps: Corps; power: typeof powers[number] } & Record<keyof typeof controls,number>;
export const initialRing: Ring = { corps:"Green Will", power:"Blast", glow:100, width:100, pulse:100, aura:100, opacity:100, flight:100, cooldown:0 };
type Profile = { lab: { powerTune?: Record<string,number>; constructOpacity?: string }; durations?: Record<string,number>; builderRing?: Ring };

// LabSettings.saveProfile. Preserve other mod rows, notes and ratings when editing an existing profile.
export function exportRing(r: Ring, base: Profile = {lab:{}}) {
  const key = r.power.toLowerCase();
  return { saved_from:"Builder", ...base, builderRing:r, lab:{...base.lab, constructOpacity:"P"+r.opacity,
    powerTune:{...base.lab.powerTune, [key+".glow"]:r.glow, [key+".size"]:r.width, [key==="flight"?"flight.pulse":key+".speed"]:r.pulse,
      "aura.size":r.aura, "flight.speed":r.flight}},
    durations:{...base.durations, ["cooldown."+key]:r.cooldown} };
}
export function importRing(profile: Profile, current = initialRing): Ring {
  if (!profile?.lab || typeof profile.lab !== "object" || Array.isArray(profile.lab)) throw Error("Expected a Ring Lab profile");
  const r = {...current, ...profile.builderRing};
  if (!Object.hasOwn(corps,r.corps) || !powers.includes(r.power)) throw Error("Unknown ring");
  const key = r.power.toLowerCase(), tune = profile.lab.powerTune;
  r.glow = tune?.[key+".glow"] ?? r.glow;
  r.width = tune?.[key+".size"] ?? r.width;
  r.pulse = tune?.[key==="flight"?"flight.pulse":key+".speed"] ?? r.pulse;
  r.aura = tune?.["aura.size"] ?? r.aura;
  r.flight = tune?.["flight.speed"] ?? r.flight;
  r.cooldown = profile.durations?.["cooldown."+key] ?? r.cooldown;
  if (profile.lab.constructOpacity) r.opacity = Number(profile.lab.constructOpacity.slice(1));
  for (const k of Object.keys(controls) as (keyof typeof controls)[]) {
    const [,min,max] = controls[k];
    if (!Number.isFinite(r[k]) || r[k]<min || r[k]>max) throw Error("Invalid "+k);
  }
  return r;
}
