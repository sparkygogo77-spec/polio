/**
 * 🧬 MOBMAKER (J, 1 Dec 2026: "give me a console that lets me pick from a bunch of tags that classify existing mobs in
 * the game or ones we created, with on-hover explanation boxes as to what it changes in the model's creation:
 * behaviour, look, what type of aesthetic, colour inspiration or image inspiration, should it be accurate or maybe
 * fantasy or retro"). The tag groups and what each tag changes. Import-free so `tests/mobmaker.mjs` runs it in Node.
 */

export interface MobTag { id: string; label: string; /** What ticking it changes in the creation (the hover box). */ changes: string }
export interface MobGroup { id: string; label: string; /** What the group decides, shown at its head. */ about: string; /** One tag only (an aesthetic) or several. */ one?: boolean; tags: readonly MobTag[] }

export const MOB_GROUPS: readonly MobGroup[] = [
  {
    id: "kind", label: "Kind", about: "Where it sits among Minecraft's mobs: how the game treats it and where it spawns.",
    tags: [
      { id: "passive", label: "Passive", changes: "Never attacks; runs when hit (like a cow or sheep). Softer, rounder body; no claws or fangs; may drop food or wool." },
      { id: "neutral", label: "Neutral", changes: "Leaves you alone until provoked (like a wolf, bee or enderman). Gets a calm idle and a separate angry state with its own look." },
      { id: "hostile", label: "Hostile", changes: "Attacks on sight (like a zombie or spider). Adds an attack animation, a threat pose and a hurt box sized to hit you." },
      { id: "boss", label: "Boss", changes: "One of a kind with a health bar (like the Wither or Ender Dragon). Bigger scale, phases with different moves, an arena to judge size." },
      { id: "land", label: "Land", changes: "Walks on the ground: a walk and run cycle, feet planted on blocks, a climb of one block." },
      { id: "water", label: "Water", changes: "Swims (like a dolphin or guardian): a swim cycle, fins or tail, buoyancy; it is judged in an ocean scene." },
      { id: "air", label: "Air", changes: "Flies (like a phantom or bee): wings or hover, a glide and a turn, judged against the sky." },
      { id: "cave", label: "Cave", changes: "Lives underground in the dark (like the warden or a bat): low light look, maybe glow, judged in a cave scene." },
      { id: "spider", label: "Like our spider", changes: "Starts from our own spider: eight legs, web swing and wall climb set-up, the same rig to build on." },
      { id: "megalodon", label: "Like our megalodon", changes: "Starts from our megalodon shark: a big ocean hunter's body, jaw and swim cycle to build on." },
      { id: "mammoth", label: "Like our mammoth", changes: "Starts from our mammoth: a heavy four-legged walker with tusks, trunk and long fur to build on." },
      { id: "spider-crab", label: "Like our spider crab", changes: "Starts from our spider crab: long jointed legs, a shell and the sideways scuttle to build on." },
    ],
  },
  {
    id: "behaviour", label: "Behaviour", about: "How it acts: the animations it needs and the states on its one model.",
    tags: [
      { id: "pack", label: "Pack", changes: "Spawns and moves in a group with a leader; adds a call, a follow and a flank, and a smaller 'member' size." },
      { id: "ambush", label: "Ambush", changes: "Hides and waits, then lunges: a hidden pose (buried, flat, disguised) and a fast strike animation." },
      { id: "territorial", label: "Territorial", changes: "Guards a spot: a warning display (rear up, hiss, flare) before it attacks, and a patrol walk." },
      { id: "proud", label: "Proud", changes: "Stands tall and shows off: an upright idle, a strut and a display (crest, mane, puffed chest)." },
      { id: "skittish", label: "Skittish", changes: "Startles easily: a twitchy idle, a flinch and a fast run away; lighter build and big eyes or ears." },
      { id: "tameable", label: "Tameable", changes: "You can befriend it (like a wolf or cat): a sit, a follow and a happy state; a collar or saddle spot on the model." },
      { id: "nocturnal", label: "Night only", changes: "Comes out at night: a sleeping state for day, eyes that read in the dark." },
      { id: "burrow", label: "Burrows", changes: "Digs into blocks: a dig animation, front claws or a snout, a half-buried state." },
    ],
  },
  {
    id: "look", label: "Look", about: "The body: size, limbs and what covers it.",
    tags: [
      { id: "tiny", label: "Tiny", changes: "Smaller than a block (like a silverfish): fewer parts, bold simple shapes so it still reads." },
      { id: "big", label: "Big", changes: "Two to four blocks tall (like an iron golem): heavier walk, slower turns, more detail on the body." },
      { id: "huge", label: "Huge", changes: "Bigger than a house (like a boss): the scene must show it next to a player and trees to judge size." },
      { id: "many-legs", label: "Many legs", changes: "Six or more legs: a gait that ripples down each side, and a rig with every leg its own chain." },
      { id: "no-legs", label: "No legs", changes: "Slithers, floats or swims: the body bends instead of stepping." },
      { id: "armour", label: "Armour", changes: "Plates, shell or scales: hard edges, a separate armour layer, a darker sheen." },
      { id: "fur", label: "Fur", changes: "Fur or feathers: soft outline, tufts at the edges, colour in bands rather than flat." },
      { id: "glow", label: "Glow", changes: "Parts that light up (eyes, spots, veins): an emissive layer, judged in a dark scene." },
    ],
  },
  {
    id: "aesthetic", label: "Aesthetic", one: true, about: "The style it is drawn in. One only.",
    tags: [
      { id: "accurate", label: "Accurate / real", changes: "Close to the real animal: true proportions, real anatomy and real colours from reference photos." },
      { id: "fantasy", label: "Fantasy", changes: "Free to invent: exaggerated shapes, extra parts (horns, wings), colours that are not in nature." },
      { id: "retro", label: "Retro / pixel", changes: "Minecraft-plain: boxy cubes, low-pixel textures (16 per block), few colours, no smooth curves." },
      { id: "horror", label: "Horror", changes: "Unsettling: wrong proportions, too many eyes or teeth, dark colours, jerky moves." },
      { id: "cute", label: "Cute", changes: "Round, big head and eyes, short limbs, soft colours, bouncy moves." },
    ],
  },
];

/** Colour inspiration: one palette chip, or a picked picture's colours. */
export interface Palette { id: string; label: string; colours: readonly string[] }
export const PALETTES: readonly Palette[] = [
  { id: "earth", label: "Earth", colours: ["#5b4632", "#8a6a43", "#b8945f", "#3f4a2d"] },
  { id: "ocean", label: "Ocean", colours: ["#0d3b66", "#1f6f8b", "#4fb3bf", "#c8e7e9"] },
  { id: "ember", label: "Ember", colours: ["#2b0f0e", "#8c1c13", "#e2711d", "#ffc971"] },
  { id: "frost", label: "Frost", colours: ["#e8f1f2", "#a9d6e5", "#61a5c2", "#2c7da0"] },
  { id: "toxic", label: "Toxic", colours: ["#1b1b1b", "#3a5a40", "#9be342", "#e9ff70"] },
  { id: "ender", label: "Ender", colours: ["#0b0b12", "#2d1b4e", "#7b2cbf", "#e0aaff"] },
  { id: "candy", label: "Candy", colours: ["#ffd6e0", "#ffadc7", "#b5e2fa", "#fdf5bf"] },
];

/** Every tag by id, with its group (for the brief and the test). */
export function tagById(id: string): { group: MobGroup; tag: MobTag } | null {
  for (const group of MOB_GROUPS) { const tag = group.tags.find((t) => t.id === id); if (tag) return { group, tag }; }
  return null;
}

/** Ticks one tag; a one-only group (Aesthetic) keeps only the newest. Returns the new list of ids. */
export function tick(ids: readonly string[], id: string): string[] {
  if (ids.includes(id)) return ids.filter((x) => x !== id);
  const hit = tagById(id);
  if (!hit) return [...ids];
  const others = hit.group.one ? ids.filter((x) => !hit.group.tags.some((t) => t.id === x)) : [...ids];
  return [...others, id];
}
