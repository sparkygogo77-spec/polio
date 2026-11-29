/**
 * 📊 STATUSLINE part 3 (J, 28 Nov: "I want more colorful prompt text from each type of working chat here BASED ON ITS
 * SKILLS which should create color combinations of prompt text and the skills icons should be marked ^ the next line"):
 * each kit is a colour pair; a chat's line text runs from its first skill's pair into the next one's, so two chats
 * with the same skills read alike and a different mix reads different. The colour means the skill, nothing else.
 */
import { kitById } from "../skilltree/kits";
import { iconOf } from "../skilltree/KitIcon";
import { Box, Cable, Compass, FlaskConical, GitPullRequest, Hammer, Palette, PenTool, Search, SquareTerminal, type LucideIcon } from "lucide-react";

export interface SkillLook { key: string; words: string; a: string; b: string; Icon: LucideIcon }

/** One pair per kit (vivid, on the black of the line). */
export const SKILLS: Record<string, SkillLook> = {
  "builder-lane": { key: "builder-lane", words: "Builder", a: "#3fb6ff", b: "#7cf3ff", Icon: Hammer },
  "console-lane": { key: "console-lane", words: "Console", a: "#b483ff", b: "#ff7ad9", Icon: SquareTerminal },
  "harness-lane": { key: "harness-lane", words: "Harness", a: "#ffb547", b: "#ffe066", Icon: Cable },
  "modelling-lane": { key: "modelling-lane", words: "Modelling", a: "#4ff08f", b: "#c4ff4d", Icon: Box },
  "research-lane": { key: "research-lane", words: "Research", a: "#31e3d2", b: "#9fb6ff", Icon: Search },
  coordinator: { key: "coordinator", words: "Coordinator", a: "#ffd400", b: "#ff9238", Icon: Compass },
  "drawing-loop": { key: "drawing-loop", words: "Drawing loop", a: "#ff5fa2", b: "#ffa3c8", Icon: PenTool },
  "merge-request": { key: "merge-request", words: "Merge request", a: "#9be342", b: "#3dffae", Icon: GitPullRequest },
  "design-taste": { key: "design-taste", words: "Design taste", a: "#ff7a59", b: "#ffcf3a", Icon: Palette },
};
const OTHER: Omit<SkillLook, "key" | "words"> = { a: "#d9d0ee", b: "#a9b6c8", Icon: FlaskConical };

/** "kit-builder-lane", "Builder lane", "builder-lane" all name the same kit. */
export const skillKey = (s: string): string => s.trim().toLowerCase().replace(/^kit[-\s]/, "").replace(/^polio-/, "").replace(/\s+/g, "-");

export function lookOf(s: string): SkillLook {
  const k = skillKey(s);
  /* 🧰 KITSPAGE: one icon set: a kit the Kits page knows takes its icon and colour from there (kitById / iconOf). */
  const own = SKILLS[k], kit = kitById(k);
  if (kit) return { key: k, words: own?.words ?? kit.name, a: kit.colour, b: own?.b ?? kit.colour, Icon: iconOf(k) };
  return own ?? { key: k, words: k.replace(/-/g, " "), ...OTHER };
}

/** A chat's skills, its kit first; a coordinator with none is a coordinator. Repeats said once. */
export function skillsOf(chat: { kit?: string; skills?: string[]; kind?: string }): SkillLook[] {
  const names = [chat.kit ?? "", ...(chat.skills ?? [])].map(skillKey).filter(Boolean);
  if (!names.length && chat.kind === "coordinator") names.push("coordinator");
  return [...new Set(names)].map(lookOf);
}

/** The line's ink: one skill, its own pair; more, the first's colour into the second's. Null: plain ink. */
export function inkOf(skills: readonly SkillLook[]): { a: string; b: string } | null {
  if (!skills.length) return null;
  return skills.length === 1 ? { a: skills[0]!.a, b: skills[0]!.b } : { a: skills[0]!.a, b: skills[1]!.a };
}

/** CSS for text drawn in that pair (the words stay sharp: colour is the glyphs themselves, no box behind). */
export function inkStyle(ink: { a: string; b: string } | null): Record<string, string> {
  if (!ink) return {};
  return { backgroundImage: `linear-gradient(90deg, ${ink.a}, ${ink.b})`, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent", WebkitTextFillColor: "transparent" };
}
