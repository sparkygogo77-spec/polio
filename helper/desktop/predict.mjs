import { readFileSync, statSync } from "node:fs";
import { exchanges, sensitive, suggest, usable } from "./suggest.ts";
import { askHaiku } from "./haiku.mjs";

const green = "antigravity-neon-1";
const presses = new URL("../../../handovers/console-presses.json", import.meta.url);
const answers = new URL("../../../handovers/note-answers.json", import.meta.url);
const stamp = file => statSync(file, { throwIfNoEntry: false })?.mtimeMs;
export const historyStamp = () => [stamp(presses), stamp(answers)].join("/");
const read = file => JSON.parse(readFileSync(file, "utf8").replace(/^\uFEFF/, ""));

// Builder stores both numbered answers and replies keyed by the original
// send time. Match either locally, before the Helper shortens the preview.
export function neonHistory(rows, raw) {
  const notes = (raw?.notes ?? []).filter(a => a?.kind !== "verdict" && (!a.target || a.target === green));
  return rows.filter(p => p?.from === "builder" && p.target === green &&
      ["say", "note", "markup"].includes(p.kind)).slice(-6).map(p => {
    const numbered = notes.find(a => a.at === p.at)?.answer;
    const keyed = raw?.[p.at];
    const extra = keyed?.kind !== "verdict" && (!keyed?.target || keyed.target === green) ? keyed?.text : "";
    const words = typeof numbered === "string" && numbered.trim() ? numbered : extra;
    return { at: p.at, text: (p.kind === "markup" ? p.note : p.text) ?? "",
      words: typeof words === "string" ? words : "" };
  });
}

let modified, recent = [];
function neonSends() {
  try {
    const revision = historyStamp();
    if (revision !== modified) {
      recent = neonHistory(read(presses), stamp(answers) ? read(answers) : {});
      modified = revision;
    }
    return recent;
  } catch { return []; } // Standalone checkout or a save in progress.
}

// One active completion and at most one newer, settled request. A growing
// answer can consume one automatic call per send, even across different polls.
export function createPredictor(ask = askHaiku, history = neonSends, settleMs = 5500) {
  const cache = new Map();
  let active, queued, spent, enabled = false, epoch = 0;
  function cancel(disable = false) {
    epoch++;
    if (disable) enabled = false;
    dropQueued();
  }
  function dropQueued() {
    if (queued) {
      clearTimeout(queued.timer);
      queued.resolve(queued.local);
      queued = undefined;
    }
  }
  async function start() {
    if (active || !queued?.ready) return;
    const job = active = queued;
    queued = undefined;
    spent = job.budget;
    let result = { ...job.local, source: "fallback" };
    try {
      const words = await ask(job.recent);
      if (usable(words, job.turns)) result = { words, source: "haiku" };
      if (cache.size >= 12) cache.delete(cache.keys().next().value);
      cache.set(job.key, result);
    } catch {
      // Do not retry on polls, but allow a deliberate new opt-in to retry.
    } finally {
      job.resolve(result);
      active = undefined;
      void start();
    }
  }
  async function predict(conversation) {
    const neon = conversation.target === green;
    const wantsModel = neon && conversation.haiku === true;
    const revision = epoch;
    const sends = neon ? await history() : [];
    const turns = exchanges(conversation, sends);
    const local = { words: suggest(turns), source: "local" };
    if (conversation.preview || revision !== epoch) return local;
    if (!wantsModel) {
      cancel(neon);
      return local;
    }
    const first = !enabled;
    enabled = true;
    const window = turns.slice(-4);
    if (!window.length || window.some(t => t.sensitive || sensitive(t.prompt) || sensitive(t.reply))) {
      cancel();
      return local;
    }
    const recent = window.map(({ prompt, reply }) => ({ prompt: prompt.slice(0, 480), reply: reply.slice(-600) }));
    const last = recent.at(-1);
    const sentAt = Math.max(...[...sends, ...conversation.notes, ...conversation.lines].map(m => Date.parse(m.at)).filter(Number.isFinite));
    const budget = sentAt + (last.reply ? "/reply" : "/prompt");
    const key = JSON.stringify([budget, recent]);
    if (queued?.key === key) return queued.promise;
    dropQueued();
    if (active?.key === key) return active.promise;
    if (cache.has(key)) return cache.get(key);
    if (!first && (!last.reply || spent === budget)) return local;
    const job = queued = { ...Promise.withResolvers(), key, budget, turns, recent, local };
    job.timer = setTimeout(() => {
      job.ready = true;
      void start();
    }, first ? 0 : settleMs);
    return job.promise;
  }
  predict.cancel = cancel;
  return predict;
}

export const predict = createPredictor();
