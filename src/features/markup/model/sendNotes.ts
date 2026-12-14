/**
 * 🖍 MARKNOTES (J, 13 Dec 2026: "give me the seend button with the prompts that are floating in the sandbox with enter and
 * make them come into my prompt as notes"): the one way a model's notes are sent, for every box that can send them: the
 * floating box, the bar, the keys shown while Mark up is shut, and the C-Panel's own Send.
 *
 * - Only the notes that went are taken away: one written, or changed, while the send was on its way stays.
 * - Words typed for a note that has no mark yet go with the send as its note; they are never dropped.
 * - What went wrong is said in plain words, with what he can do (J, 23:20: "not sure what the warning means here").
 */
import { HELPER_ORIGIN } from "@/features/agents/context";
import { ownWords } from "./correction";
import { liveSessions } from "./lines";
import type { Mark3d } from "./session";
import { noteSent, plainRefusal } from "./noteWords";

const LIVE_BUILDER = "https://polio-two.vercel.app";

async function post(body: unknown, ns: number[]): Promise<string> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 30_000);
  try {
    const r = await fetch(`${HELPER_ORIGIN}/lanes/press`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store", signal: stop.signal });
    const j = (await r.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
    if (r.ok && j?.ok) return "";
    return plainRefusal(r.status, j?.error ?? "", ns);
  } catch {
    if (stop.signal.aborted) return "The Helper took too long to answer. Press Send again.";
    if (window.location.origin !== LIVE_BUILDER) return "The Helper only takes notes from the live Builder, not from this copy.";
    return "The Helper on your PC isn't running. Start it from the dock's Helper tab, then press Send again.";
  } finally { clearTimeout(timer); }
}

/** Sends one model's notes. True when they went. */
export async function sendNotes(session: Mark3d): Promise<boolean> {
  if (session.busy) return false;
  const went = session.corrections.map((c) => ({ c, words: c.words, strokes: c.strokes.length }));
  if (!went.length) { session.say(session.pendingWords.trim() ? "Mark something for this note first. Your words are kept." : "Nothing to send yet: mark something first."); return false; }
  const spare = session.noteNext ? session.pendingWords.trim() : "";
  session.working(true, "Sending…");
  try {
    const with_ = session.sendWith;
    const note = [with_?.note ?? "", spare].filter((x) => x.trim()).join("\n\n");
    const made = await session.payload(note, went.map((x) => x.c));
    const body = with_?.shape ? with_.shape(made as Record<string, unknown>) : made;
    (window as unknown as { __mark3dLastPress?: unknown }).__mark3dLastPress = body;
    const bad = await post(body, went.map((x) => x.c.n));
    if (bad) { session.say(`Not sent. ${bad} Your notes are kept.`); return false; }
    window.dispatchEvent(new CustomEvent("polio:markup-model", { detail: { name: session.model?.name ?? "" } }));
    noteSent([...went.map((x) => ownWords(x.c)), spare]);
    session.sentOff(went, spare);
    with_?.onSent();
    session.say(went.length === 1 ? `Sent note ${went[0]!.c.n}.` : `Sent ${went.length} notes: ${went.map((x) => x.c.n).join(", ")}.`);
    return true;
  } catch (e) {
    session.say(`Not sent. The notes could not be put together (${(e as Error).message}). Your notes are kept.`);
    return false;
  } finally { session.working(false); }
}

/** Every open model's notes, for the C-Panel's Send. `bad` says what did not go. */
export async function sendEveryModelNote(): Promise<{ sent: number; bad: string }> {
  let sent = 0, bad = "";
  for (const s of liveSessions()) {
    const n = s.corrections.length;
    if (!n) continue;
    if (await sendNotes(s)) sent += n; else bad = s.said;
  }
  return { sent, bad };
}
