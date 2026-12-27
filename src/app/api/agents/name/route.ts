import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { keyFor } from "@/app/api/keyFor";
import { readObject } from "@/app/api/readObject";
import { CLARIFY, NAME_MODES, readOption, readOptions, type ClarifyAnswers, type NameMode, type NameOption } from "@/features/agents/naming/names";
import { NAME_RULES, readDowned } from "@/features/agents/naming/downNames";

/**
 * 🏷️ NAMETAG: names for a new chat, from Claude (J, 17 Nov 2026). One short call per round on the naming card:
 * `start` (three for the task), `improve` / `polish` (one option, a better emoji or sharper words), `variations`
 * (three of one option), `fresh` (three unrelated to those showing) and `steer` (three after Clarify: a variation,
 * a fresh one, one in the direction J's answers set).
 *
 * Fast or not at all: the card is up for 30 s, so the call has 3 s, then the server stops waiting and the card
 * uses its own local roll. Fails softly like the other Claude routes: HTTP 200 with `ok: false` and a reason.
 * The key is picked the way every route picks it (`keyFor`) and used for this call only.
 */

export const runtime = "nodejs";
export const maxDuration = 10;
const ANSWER_MS = 3_000;
const MODEL = "claude-haiku-5-5";

const SYSTEM = `You name chats. Each chat is a sub-chat under a coordinator, working on one task in a website builder.
A name is one emoji plus one CODE WORD (a single English word, 3 to 10 letters, upper case), with one short line (under 60 characters) saying what the chat will work on.
Good names are vivid and easy to tell apart at a glance; the emoji is a picture of the code word or the task, never a face unless asked.
${NAME_RULES}
Answer with JSON only: {"options":[{"emoji":"🏷️","code":"NAMETAG","line":"The card that names every chat"}, ...]}.`;

const ASK: Record<NameMode, string> = {
  start: "Give three different names for this chat.",
  improve: "Improve this one name: keep its idea, find a better emoji and a sharper code word if there is one. Give one option.",
  polish: "Polish this one name: keep the code word and emoji unless one is clearly weak; make the line crisper. Give one option.",
  variations: "Give three variations of this one name: the same idea, three different takes (emoji, code word or both).",
  fresh: "Give three brand-new names, unrelated to the ones showing: a different idea, not variations.",
  steer: "Give three names: first a variation of the selected one, second a brand-new one, third one that follows the answers most closely. All three follow the answers.",
};

interface Body { mode?: unknown; task?: unknown; coordinator?: unknown; showing?: unknown; from?: unknown; answers?: unknown; /** 🔤 PANELFONT: names J thumbed down. */ disliked?: unknown }

export async function POST(request: Request) {
  const body = await readObject<Body>(request);
  if (!body) { return NextResponse.json({ ok: false, reason: "bad-request", message: "Expected a JSON body." }, { status: 400 }); }
  const mode = NAME_MODES.find((m) => m === body.mode);
  if (!mode) return NextResponse.json({ ok: false, reason: "bad-request", message: `mode is one of ${NAME_MODES.join(", ")}` }, { status: 400 });
  const got = keyFor(request, "x-anthropic-key");
  if (!got) return NextResponse.json({ ok: false, reason: "no-key", message: "No Claude key: the card rolls its own names." });

  const task = typeof body.task === "string" ? body.task.slice(0, 400) : "";
  const coordinator = typeof body.coordinator === "string" ? body.coordinator.slice(0, 80) : "";
  const showing: NameOption[] = readOptions(body.showing);
  const from = readOption(body.from);
  const a = (body.answers ?? {}) as Record<string, unknown>;
  const answers: ClarifyAnswers = {};
  for (const q of CLARIFY) if (typeof a[q.id] === "string" && q.choices.includes(a[q.id] as string)) (answers as Record<string, string>)[q.id] = a[q.id] as string;

  const lines = [
    `Task: ${task || "(not given)"}`,
    coordinator ? `Coordinator: ${coordinator}` : "",
    showing.length ? `Showing now: ${showing.map((o) => `${o.emoji} ${o.code} (${o.line})`).join("; ")}` : "",
    from ? `This name: ${from.emoji} ${from.code} (${from.line})` : "",
    readDowned(body.disliked).length ? `J thumbed down these names; give none of them and none like them: ${readDowned(body.disliked).join(", ")}` : "",
    Object.keys(answers).length ? `Answers: ${Object.entries(answers).map(([k, v]) => `${k} ${v}`).join(", ")}` : "",
    ASK[mode],
  ].filter(Boolean).join("\n");

  const client = new Anthropic({ apiKey: got.key, timeout: ANSWER_MS, maxRetries: 0 });
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), ANSWER_MS);
  try {
    const m = await client.messages.create({ model: MODEL, max_tokens: 400, system: SYSTEM, messages: [{ role: "user", content: lines }] }, { signal: stop.signal });
    const text = m.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
    let json: unknown = null;
    try { json = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)); } catch { /* unreadable */ }
    const options = readOptions((json as { options?: unknown } | null)?.options).filter((o) => mode === "improve" || mode === "polish" || !showing.some((s) => s.code === o.code));
    const want = mode === "improve" || mode === "polish" ? 1 : 3;
    if (options.length < want) return NextResponse.json({ ok: false, reason: "unreadable", message: "Claude's answer held too few names." });
    return NextResponse.json({ ok: true, options: options.slice(0, want) });
  } catch (error) {
    if (stop.signal.aborted || error instanceof Anthropic.APIConnectionTimeoutError) return NextResponse.json({ ok: false, reason: "timeout", message: "Claude took longer than 3 s, so the card rolled its own." });
    if (error instanceof Anthropic.AuthenticationError) return NextResponse.json({ ok: false, reason: "auth", message: "The Claude key was rejected." });
    return NextResponse.json({ ok: false, reason: "api", message: error instanceof Error ? error.message.slice(0, 160) : "Claude could not answer." });
  } finally {
    clearTimeout(timer);
  }
}
