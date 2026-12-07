/**
 * 🏠 HUBPOLISH item 1a (J, 6 Dec 23:27: "a button in this frame to queue a polish with a prompt line in each of the boxes
 * that only shows up when i click a certain icon of the type of polishing I want … a texture/detail/lines polish button,
 * a animation smoothness/correctness polish, another that shows you the animations").
 *
 * The polish kinds a card offers, and the words a Send puts in the coordinator's line (a `say` press naming the model's
 * folder and the kind, so the coordinator can route it). Import-free: a Node test reads it.
 */
export type PolishKind = "texture" | "motion" | "anims";

export const POLISH_KINDS: { id: PolishKind; label: string; hint: string; prompt: boolean }[] = [
  { id: "texture", label: "Texture, detail and lines", hint: "Queue a texture, detail and lines polish of this model", prompt: true },
  { id: "motion", label: "Animation smoothness and correctness", hint: "Queue a polish of this model's animations: smooth and correct", prompt: true },
  { id: "anims", label: "Show the animations", hint: "Open the animation map: every animation, its takes and the in-between moves", prompt: false },
];

/** The folder a model's files sit in ("models_glb/nebula_lantern.glb" → "models_glb"; a creature's is its own folder). */
export function folderOf(path: string | undefined | null): string {
  if (!path) return "";
  const p = path.split("/");
  return p.length > 2 && p[0] === "creatures" ? `${p[0]}/${p[1]}` : p.slice(0, -1).join("/") || p[0]!;
}

/** The one line a Send queues: "🏠 Polish · <kind> · <model> (<project>, <folder>, <file>): <J's words>". */
export function polishText(kind: PolishKind, model: { name: string; path?: string | null }, project: string, words: string): string {
  const k = POLISH_KINDS.find((x) => x.id === kind)!;
  const where = [project, folderOf(model.path), model.path ?? ""].filter(Boolean).join(", ");
  const said = words.trim();
  return `🏠 Polish · ${k.label.toLowerCase()} · ${model.name} (${where})${said ? `: ${said}` : ""}`;
}
