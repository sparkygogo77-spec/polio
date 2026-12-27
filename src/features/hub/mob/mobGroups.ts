/** The groups of settings one creature has, and which of them a page shows. */
export type Group = "look" | "body" | "fight" | "senses" | "behave" | "relations" | "anims" | "sizebox";
export const GROUPS: { id: Group; emoji: string; label: string; holds: string }[] = [
  { id: "look", emoji: "🎨", label: "Look", holds: "colour · size" },
  { id: "body", emoji: "🦴", label: "Body", holds: "hitbox · rigging" },
  { id: "fight", emoji: "⚔️", label: "Fight", holds: "damage · health" },
  { id: "senses", emoji: "👁️", label: "Range & senses", holds: "reach · sight · hearing" },
  { id: "behave", emoji: "🧠", label: "Behaviour", holds: "lives on its own · mood · pace" },
  { id: "relations", emoji: "🤝", label: "Relations", holds: "its side · who it fights" },
  { id: "anims", emoji: "🔁", label: "Swap animations", holds: "walks · rests · acts with" },
  { id: "sizebox", emoji: "📦", label: "Size box", holds: "a hollow box to size new models" },
];

/** An item has none of these. */
const LIVING = new Set<Group>(["fight", "senses", "behave", "relations"]);

/** What Mod Hub's Mobs tab shows: the animation ring and the size box stay on the creature's own page. */
export const HUB_GROUPS: readonly Group[] = ["look", "body", "fight", "senses", "behave", "relations"];
/** A gun is an item: no health, senses, moods or sides. */
export const groupsFor = (item: boolean, only?: readonly Group[]) => GROUPS.filter((g) => (!item || !LIVING.has(g.id)) && (!only || only.includes(g.id)));
