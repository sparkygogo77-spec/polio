/** 🔫 GUNHAND: the moves of a ring, a glove or any other thing in your hand, as the panel lists them. */
import type { PlayKit } from "./kit";
import { moveOf } from "./handRules";
export function moves(kit: PlayKit): { id: string; icon: string; label: string; part: string }[] {
  if (!kit.holdsWorn()) return [];
  return kit.worn.moves.filter((m) => m.id !== "idle").map((m) => { const own = moveOf(m.id); return { id: m.id, icon: m.id === "use" ? "fire" : own.icon, label: own.label, part: "gun" }; });
}
