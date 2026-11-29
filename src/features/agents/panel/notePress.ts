/**
 * 🔤 CHATTEXT: a press made from the box's words and pictures, sent as a note. Words alone are a plain note press; with
 * pictures it stays a mark-up press (the Helper keeps its pictures beside it) whose words say it is a note.
 */
export function asNote(press: Record<string, unknown>): Record<string, unknown> {
  if (press.kind === "say") return { ...press, kind: "note" };
  const words = typeof press.note === "string" ? press.note.trim() : "";
  return { ...press, note: `Note (keep it; no reply needed)${words ? `: ${words}` : ""}` };
}
