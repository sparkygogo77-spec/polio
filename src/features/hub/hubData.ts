/**
 * 🏠 HUB round hub-1 (J, 30 Nov 2026: "Start with MY PROJECTS … Lanterns (a mod project) at the same tier/size as any
 * website he makes, plus the BUILDER INTERFACE, the CONSOLE HELPER INTERFACE and the HELPER TRAY ICON INTERFACE as
 * projects"; "A NEW option (decorate freely) -> a page to create … not limited to these"; "i feel like im missing some
 * options").
 *
 * Plain data, no imports, so `tests/hub-projects.mjs` loads it in Node. Every project is one tier: there is no size or
 * rank field, and the order is mods, then sites (newest first), then the three interfaces of Polio itself.
 */

export type ProjectWhat = "Mod" | "Site" | "Interface";
/** `icon` names the picture `Projects.tsx` draws (one per project, J: "an icon per project"). */
export type HubProject = { id: string; name: string; what: ProjectWhat; icon: string; colour: string; count?: number; hint: string };

/** The three interfaces Polio itself is made of: J edits them like any other project. */
export const OWN_INTERFACES: readonly HubProject[] = [
  { id: "ui:builder", name: "Builder", what: "Interface", icon: "builder", colour: "#38d6ff", hint: "This Builder: its bars, panels and board" },
  { id: "ui:console", name: "Console helper", what: "Interface", icon: "console", colour: "#b28cff", hint: "The console beside the chats in the Claude app" },
  { id: "ui:tray", name: "Helper tray icon", what: "Interface", icon: "tray", colour: "#7dff8a", hint: "The Polio icon by the clock and its menu" },
];

/** Lanterns shows even while the Helper is off (it is J's mod, not a file the Helper happens to find). */
export const LANTERNS = { id: "lanterns", name: "Lanterns", count: 0 };

export function myProjects(
  mods: readonly { id: string; name: string; count: number }[] | null,
  sites: readonly { id: string; name: string; updatedAt: number }[],
  colour: (id: string) => string,
): HubProject[] {
  const modList = mods && mods.length ? mods : [LANTERNS];
  const out: HubProject[] = modList.map((m) => ({ id: `mod:${m.id}`, name: m.name, what: "Mod", icon: m.id === "lanterns" ? "lantern" : "mod", colour: colour(`models:${m.id}`), count: m.count || undefined, hint: "Its models, animations, sounds, menus and settings" }));
  for (const s of [...sites].sort((a, b) => b.updatedAt - a.updatedAt)) out.push({ id: `site:${s.id}`, name: s.name, what: "Site", icon: "site", colour: colour(`build:${s.id}`), hint: "Open this website on the board" });
  out.push(...OWN_INTERFACES);
  return out;
}

/**
 * What the New page makes. `asked`: J named it (30 Nov); the rest are the options he felt he was missing. `start` is
 * what the terminal line is given when there is no studio for it yet (one place to type, taste rule 1).
 */
export type NewOption = { id: string; label: string; hint: string; icon: string; colour: string; asked: boolean; start: string };
export const NEW_OPTIONS: readonly NewOption[] = [
  { id: "model", label: "Blender model", hint: "A creature, item or block, one model per creature", icon: "model", colour: "#ffb454", asked: true, start: "Make me a Blender model: " },
  { id: "animation", label: "Animation", hint: "A move for a model you already have", icon: "animation", colour: "#7dff8a", asked: true, start: "Make me an animation for " },
  { id: "sound", label: "Sound effect", hint: "A creature or item sound, from the sound studio", icon: "sound", colour: "#31e3d2", asked: true, start: "Make me a sound effect: " },
  { id: "graphics", label: "Graphics & VFX", hint: "Particles, glows, effects drawn when a model is not enough", icon: "vfx", colour: "#ff5fd2", asked: true, start: "Make me a graphic effect: " },
  { id: "menu", label: "Menu or interface", hint: "A screen people press, edited like any interface", icon: "menu", colour: "#b28cff", asked: true, start: "Make me a menu: " },
  { id: "settings", label: "Mod settings", hint: "The behaviour settings that apply to your mod", icon: "settings", colour: "#9be342", asked: true, start: "Add a mod setting: " },
  { id: "site", label: "Website", hint: "A whole site, blank or brought in", icon: "site", colour: "#38d6ff", asked: true, start: "Make me a site: " },
  { id: "texture", label: "Texture", hint: "A skin or material for a model", icon: "texture", colour: "#ff9238", asked: false, start: "Make me a texture: " },
  { id: "music", label: "Music", hint: "A loop or theme, from the same sound studio", icon: "music", colour: "#6f7bff", asked: false, start: "Make me a music track: " },
  { id: "item", label: "Item", hint: "A thing to hold or use: model, icon and stats together", icon: "item", colour: "#ffcf3a", asked: false, start: "Make me an item: " },
  { id: "world", label: "World or map", hint: "A place: structures, terrain, where mobs spawn", icon: "world", colour: "#4ff08f", asked: false, start: "Make me a map: " },
  { id: "poster", label: "Poster & vector", hint: "A big picture made, then traced to vectors", icon: "poster", colour: "#ff5a5a", asked: false, start: "Make me a poster: " },
];

/** Round hub-1's four takes on how My projects sits on Home. */
export const PROJECT_TAKES = ["P1", "P2", "P3", "P4"] as const;
export type ProjectTake = (typeof PROJECT_TAKES)[number];
