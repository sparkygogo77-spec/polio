/** 🖍 MARKNOTES: the Helper's refusals in plain words, and the word that notes went. Pure, so a Node test reads it. */

/** `ns`: the notes' own numbers, in the order they were sent (the Helper counts them from 1). */
export function plainRefusal(status: number, error: string, ns: readonly number[] = []): string {
  const at = /correction (\d+)/.exec(error), n = at ? ns[Number(at[1]) - 1] ?? Number(at[1]) : 0;
  if (status === 403) return "The Helper on your PC is older than this Builder. Double-click Update Polio Helper on the desktop, then press Send again.";
  if (/stroke/.test(error) && n) return `Note ${n} has lost its place on the model. Delete note ${n} and mark it again, then press Send.`;
  if (/camera|sentence/.test(error) && n) return `Note ${n} did not keep the view it was made from. Delete note ${n} and mark it again, then press Send.`;
  if (/picture/.test(error)) return `A picture${n ? ` on note ${n}` : ""} is too big or of a kind the Helper can't take. Take it off, then press Send.`;
  if (/at most/.test(error)) return "That is more than 30 notes at once. Delete a few, or send these in two goes.";
  if (/couldn't write/.test(error)) return "The Helper could not save the file on your PC. Check the disk has room, then press Send again.";
  return `The Helper did not take them${error ? ` (it said: ${error})` : ""}. Press Send again.`;
}

/** Notes that were sent from a box outside the C-Panel: they stay in its note list as sent ones, the C-Panel open or shut. */
export function noteSent(words: readonly string[]) {
  const list = words.map((w) => w.replace(/\s*\n\s*/g, " ").trim()).filter(Boolean);
  if (list.length && typeof window !== "undefined") void import("../../agents/coordpanel/sentNotes").then((m) => { m.keepSentNotes(list.join("\n")); });
}
