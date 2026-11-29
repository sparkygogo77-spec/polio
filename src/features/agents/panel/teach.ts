/**
 * 🪟 PANEPOLISH (J, 29 Nov 2026: "the information is alright but I think that the thinking Im viewing could be more
 * educational for me"): what a chat's step is, and why a chat does that kind of step, in plain words.
 *
 * A step line is the chat's own short sentence ("Read how card look G is drawn", "Both runs are queued for the lock").
 * `teachOf` says which kind of work it is (reading, changing, testing, building, picturing, waiting, sending, asking,
 * planning) and gives that kind's one-line reason, so the news line teaches how the work is done, not only its name.
 * `learnedOf` picks the newest thing the chat found out ("found", "because", "turns out", "the cause") from its steps.
 *
 * Import-free on purpose: node runs it straight in `tests/panepolish-teach.mjs`.
 */
export type TeachKind = "read" | "change" | "test" | "build" | "picture" | "wait" | "send" | "ask" | "done" | "plan" | "run" | "work";

export interface Teach {
  kind: TeachKind;
  /** One word for the kind, as a label ("Reading"). */
  verb: string;
  /** Why a chat does this kind of step, for J. */
  why: string;
  /** The step's own words. */
  what: string;
}

export const TEACH_VERB: Record<TeachKind, string> = {
  read: "Reading", change: "Changing", test: "Testing", build: "Building", picture: "Picturing", wait: "Waiting",
  send: "Sending", ask: "Asking you", done: "Done", plan: "Planning", run: "Running", work: "Working",
};

export const TEACH_WHY: Record<TeachKind, string> = {
  read: "it looks at what is already there first, so the change fits and nothing is built twice",
  change: "this is the change itself: the files your ask touches, and only those",
  test: "a test that fails first and passes after is the proof the fix does what you asked",
  build: "it puts the whole Builder together to catch mistakes one file alone hides",
  picture: "it takes a real picture of the result, because you judge by eye",
  wait: "one heavy job runs on your PC at a time, so chats take turns",
  send: "it sends the work to GitHub, where the merge robot puts it live",
  ask: "it needs your pick before it can go on",
  done: "it finished; this is what you get, and it waits for the merge to put it live",
  plan: "it works out the order of the work before touching anything",
  run: "it tries the change in a real copy of the Builder",
  work: "",
};

/** One colour per kind (a meaning, not decoration): reading blue, changing white, proof green, waiting amber, yours red. */
export const TEACH_INK: Record<TeachKind, string> = {
  read: "#7fc8ff", change: "#f6f1ff", test: "#5fe89a", build: "#c9a8ff", picture: "#ff9fd6", wait: "#ffc35a",
  send: "#5fe8d8", ask: "#ff7a7a", done: "#4ee08a", plan: "#b9c4ff", run: "#9be36a", work: "#d8d3e6",
};

/* Order matters: the first rule that matches wins (a "test" that is "queued" is waiting; "run the test" is testing). */
const RULES: readonly [TeachKind, RegExp][] = [
  ["wait", /\b(wait(s|ing|ed)?|queue[ds]?|queuing|in line|lock is (held|busy)|for (the|its|my) (lock|turn)|blocked|paused|parked)\b/i],
  ["ask", /\b(ask(s|ed|ing)?|question for|needs? your|your (pick|answer|reply)|which (one|way|look))\b/i],
  ["test", /\b(tests?|tested|testing|red[- ]then[- ]green|assert\w*|checks? (pass|fail)\w*|type ?check\w*|tsc|verif\w+|prove[sd]?|proof)\b/i],
  ["picture", /\b(pictures?|screenshots?|shots?|shoot(s|ing)?|render(s|ed|ing)?|thumbnail\w*|side by side|round \d+)\b/i],
  ["build", /\b(build(s|ing)? (the|it|runs?|pass\w*|fail\w*)|(local|production|next|the) build|rebuil\w+|compil\w+|bundl\w+)\b/i],
  ["send", /\b(commit\w*|push(ed|es|ing)?|merge request|pull request|PR\b|merg\w+|hand(ed)? ?over|handover|deploy\w*|live check)\b/i],
  ["run", /\b(start(s|ed|ing)? (the|a|my|its) (dev )?server|dev server|launch\w*|headless|browser|run(s|ning)? (it|the app|the page))\b/i],
  ["read", /\b(read(s|ing)?|look(s|ed|ing)? (at|for|into|up)|open(s|ed|ing)?|grep\w*|search\w*|find(s|ing)?|found where|inspect\w*|trac(e|ed|ing)|survey\w*|skim\w*|map(s|ped|ping)?|list(s|ed|ing)?|compare[sd]?|measur\w+|see how|check(s|ed|ing)?)\b/i],
  ["plan", /\b(plan(s|ned|ning)?|decid\w+|design(s|ed|ing)?|sketch\w*|outline\w*|think(s|ing)?|work(s|ed|ing)? out|choos\w+|weigh\w*)\b/i],
  ["change", /\b(edit\w*|writ(e|es|ing|ten)|wrote|add(s|ed|ing)?|chang\w+|fix(es|ed|ing)?|wir(e|ed|ing)|replac\w+|remov\w+|delet\w+|mov(e|ed|ing)|renam\w+|updat\w+|creat\w+|mak(e|es|ing)|made|buil[dt]\w*|give[sn]?|gave|pag(e|ed|ing)|hid(e|es|den)|restyl\w+|polish\w*|tighten\w*|fold\w*)\b/i],
];

/** Which kind of work this step is, with its reason. */
export function teachOf(text: string | undefined): Teach {
  const what = (text ?? "").replace(/\s+/g, " ").trim();
  const kind = what ? RULES.find(([, re]) => re.test(what))?.[0] ?? "work" : "work";
  return { kind, verb: TEACH_VERB[kind], why: TEACH_WHY[kind], what };
}

const LEARNED = /\b(found( out)?|turns? out|because|the cause|caused by|the reason|root cause|which means|so it|learned|discovered|it was|was missing|never (got|had|ran)|only when)\b/i;

/**
 * The newest thing the chat found out, in its own words, or "" when no step says one. Steps are oldest first or carry
 * `at`; the newest matching one wins.
 */
export function learnedOf(steps: readonly { at?: number | string; text: string }[], max = 150): string {
  const at = (s: { at?: number | string }, i: number) => (typeof s.at === "number" ? s.at : s.at ? Date.parse(s.at) || i : i);
  const hit = steps.map((s, i) => ({ t: at(s, i), text: (s.text ?? "").split("\n").map((l) => l.trim()).find(Boolean) ?? "" }))
    .filter((s) => s.text && LEARNED.test(s.text)).sort((a, b) => b.t - a.t)[0];
  if (!hit) return "";
  const w = hit.text.replace(/\s+/g, " ");
  if (w.length <= max) return w;
  const sp = w.lastIndexOf(" ", max - 1);
  return `${w.slice(0, sp > max * 0.6 ? sp : max - 1)}…`;
}

/** How the last few steps split by kind, largest first: "mostly reading" is itself a lesson in how the chat works. */
export function mixOf(steps: readonly { text: string }[]): { kind: TeachKind; n: number; share: number }[] {
  const n = new Map<TeachKind, number>();
  for (const s of steps) { const k = teachOf(s.text).kind; n.set(k, (n.get(k) ?? 0) + 1); }
  const total = steps.length || 1;
  return [...n].map(([kind, c]) => ({ kind, n: c, share: c / total })).sort((a, b) => b.n - a.n);
}
