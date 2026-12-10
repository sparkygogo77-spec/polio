/**
 * 🧬 MOBMAKER: what Start sends and the brief it becomes. Shared by the Builder (it shows the brief and, with an older
 * Helper, sends it as a new-chat press) and the Helper (`helper/server/mobmaker.ts` writes it to
 * `handovers/open/<code>-brief.md`). Import-free apart from the tag list, so Node runs it in `tests/mobmaker.mjs`.
 */
import { MOB_GROUPS, PALETTES, tagById } from "./mobTags.ts";
import { checkSize, sizeLines, type SizeBox } from "./sizeBox.ts";

export interface LifeTag { name: string; means: string }
export interface MobStart {
  code: string;
  name: string;
  line: string;
  tags: string[];
  palette: string | null;
  /** Colours J picked from a picture (hex), when no palette chip. */
  colours: string[];
  /** 👍 VERDICT's saved tags J ticked (life stages …). */
  life: LifeTag[];
  /** 🏠 HOMEHUB3: the sizing box J set in the Builder (blocks), when he came from it. */
  size?: SizeBox | null;
}

export const NAME_MAX = 40, LINE_MAX = 2000, REFS_MAX = 8, REF_BYTES_MAX = 6 << 20;
const HEX = /^#[0-9a-f]{6}$/i;

/** The chat's code word from the mob's name: letters and digits, upper case, up to 14 ("Glow Moth" → GLOWMOTH). */
export function mobCode(name: string): string {
  const c = name.normalize("NFKD").replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 14);
  return c.length >= 2 ? c : "";
}

/** Checks what the Builder sent; the same rules on both sides. */
export function checkStart(body: unknown): { ok: true; start: MobStart } | { ok: false; error: string } {
  const b = (body ?? {}) as Record<string, unknown>;
  const name = typeof b.name === "string" ? b.name.replace(/\s+/g, " ").trim() : "";
  if (!name || name.length > NAME_MAX) return { ok: false, error: `give the mob a name (up to ${NAME_MAX} characters)` };
  const code = typeof b.code === "string" && /^[A-Z][A-Z0-9]{1,13}$/.test(b.code) ? b.code : mobCode(name);
  if (!code) return { ok: false, error: "the name needs at least two letters or digits" };
  const line = typeof b.line === "string" ? b.line.replace(/\r\n?/g, "\n").replace(/\0/g, "").trim() : "";
  if (line.length > LINE_MAX) return { ok: false, error: `the free line is at most ${LINE_MAX} characters` };
  const tags = Array.isArray(b.tags) ? [...new Set(b.tags.filter((t): t is string => typeof t === "string" && !!tagById(t)))] : [];
  const palette = typeof b.palette === "string" && PALETTES.some((p) => p.id === b.palette) ? b.palette : null;
  const colours = Array.isArray(b.colours) ? b.colours.filter((c): c is string => typeof c === "string" && HEX.test(c)).slice(0, 8) : [];
  const life = Array.isArray(b.life)
    ? b.life.map((t) => (t ?? {}) as Record<string, unknown>).filter((t) => typeof t.name === "string" && typeof t.means === "string" && t.name.trim() && (t.name as string).length <= 40 && (t.means as string).length <= 400)
      .slice(0, 20).map((t) => ({ name: (t.name as string).trim(), means: (t.means as string).replace(/\s+/g, " ").trim() }))
    : [];
  const size = b.size == null ? null : checkSize(b.size);
  if (b.size != null && !size) return { ok: false, error: "the sizing box needs a width, a height and a length in blocks" };
  if (!tags.length && !line && !life.length) return { ok: false, error: "tick some tags or write a line about the mob" };
  return { ok: true, start: { code, name, line, tags, palette, colours, life, ...(size ? { size } : {}) } };
}

/** The brief a modelling chat starts from (`handovers/open/<code>-brief.md`). `refs` are the saved pictures' paths under handovers/. */
export function mobBrief(s: MobStart, refs: readonly string[] = [], at = new Date()): string {
  const lc = s.code.toLowerCase();
  const day = at.toISOString().slice(0, 10);
  const out: string[] = [
    `Kit: modelling-lane · Files: C:/Users/Josh/Documents/LanternLive/creatures/${lc}/**, handovers/open/${lc}*.md, handovers/open/${lc}/**, handovers/lanes.json (iterations and decisions rows ${lc}-* only) · Port: none · Budget: 140`,
    "",
    `# 🧬 ${s.code}: a new mob, ${s.name} (from J's New mob console, ${day})`,
    "",
    `J started this mob from the 🧬 MOBMAKER console. Every tag below is a rule for the creation: do what its line says.`,
  ];
  if (s.line) out.push("", `J's words: "${s.line}"`);
  if (s.size) out.push("", ...sizeLines(s.size, `open/${lc}`));
  for (const g of MOB_GROUPS) {
    const ticked = g.tags.filter((t) => s.tags.includes(t.id));
    if (!ticked.length) continue;
    out.push("", `## ${g.label}`, ...ticked.map((t) => `- **${t.label}**: ${t.changes}`));
  }
  const pal = PALETTES.find((p) => p.id === s.palette);
  if (pal || s.colours.length) {
    out.push("", "## Colour inspiration");
    if (pal) out.push(`- Palette **${pal.label}**: ${pal.colours.join(", ")} (base, mid, accent, highlight).`);
    if (s.colours.length) out.push(`- Colours from J's picture: ${s.colours.join(", ")}.`);
  }
  if (refs.length) out.push("", "## Image inspiration", `J's pictures (use them as references; they show in his Feed beside the mob): ${refs.map((r) => `\`handovers/${r}\``).join(", ")}.`);
  if (s.life.length) out.push("", "## J's tags (do these)", ...s.life.map((t) => `- **${t.name}**: ${t.means}`));
  out.push(
    "",
    "## Steer with J while you make it",
    `When a design choice is open (body shape, colour, a feature), ask J with three concept cards and carry on in the same turn:`,
    "`node agents/mob-pick.mjs ask --lane " + lc + " --q \"<question>\" --opt \"<words or handovers/ picture path>\" --opt … --opt … [--mine 2] [--wait 10]`",
    "It shows the cards live in J's Builder and waits (default 10 minutes, one call, no wake) for his click or line; if he does not answer it takes your own pick (`--mine`) and says so. Every pick is saved in `handovers/open/" + lc + "/choices.json`.",
    "",
    "## Done",
    "- The mob's model with every state on the ONE model (idle, move, and what the tags ask for), at least 6 takes, each a different thing, shown in the simulator in a scene that fits its kind.",
    "- Life stages (baby, young, adolescent, adult) unless J said otherwise.",
    `- Handover \`handovers/open/${lc}.md\` with what was decided and why (choices.json).`,
  );
  return out.join("\n") + "\n";
}

/** The press the coordinator turns into a modelling chat (also the words an older Helper gets as a new-chat press). */
export function mobPressText(s: MobStart): string {
  return `New mob ${s.code} (${s.name}): start a modelling chat from handovers/open/${s.code.toLowerCase()}-brief.md (Kit: modelling-lane).`;
}
