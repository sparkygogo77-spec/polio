"use client";
/**
 * 🎚 RATESEND2: Send on a prompt line that names a round (`@r1` → `[round <id>]`) records the line as that round's answer:
 * the scores it names become the round's drafts (`setDraft`) and the round goes the one way a round goes (`sendRound`),
 * with the rest of the words as his note. Null when the line names no round (the box sends as it always did).
 */
import { useLive } from "../../feed";
import { setDraft } from "@/features/verdict/drafts";
import { sendRound } from "@/features/verdict/roundSend";
import { roundAnswers } from "./roundAnswer";

export async function sendRoundsInPrompt(text: string): Promise<string | null> {
  const rounds = useLive.getState().lanes.feed?.rounds ?? [];
  const answers = roundAnswers(text, (id) => rounds.find((r) => r.id === id)?.options.map((o) => o.key) ?? []);
  if (!answers.length) return null;
  const said: string[] = [];
  for (const a of answers) {
    const r = rounds.find((x) => x.id === a.id);
    if (!r) return `Not sent: the round "${a.id}" is not in the feed any more.`;
    for (const [option, score] of Object.entries(a.scores)) setDraft(a.id, option, { score, at: Date.now() });
    if (!Object.keys(a.scores).length && !a.note) return `Not sent: name an option or a score for "${r.title}" (like B 8, or B for the pick).`;
    const why = await sendRound({ id: a.id, title: r.title, several: true }, a.note);
    if (why && !/^Sent\./.test(why)) return why;
    said.push(r.title);
  }
  return `Sent as the answer to ${said.map((t) => `"${t}"`).join(" and ")}. Take it back on the round if you change your mind.`;
}
