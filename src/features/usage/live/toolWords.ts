/**
 * 🏷 ICONS3 (J, 16 Dec 2026, note 150: "help me understand what bash commands are and why"): one plain line per tool a chat
 * uses, shown on hover in a step trail, and how long each step took. Import-free: tests/icons3.mjs reads it under Node.
 */
const WORDS: [RegExp, string][] = [
  [/^bash$/, "Bash: a command typed into a terminal. Chats use it to run tests, git, builds and small scripts."],
  [/^powershell$/, "PowerShell: a command in Windows' own terminal, for Windows things like ports, processes and folders."],
  [/^read$/, "Read: opens a file to read it, so the chat knows what the code says before changing it."],
  [/^(edit|multiedit)$/, "Edit: changes a few lines of a file in place."],
  [/^write$/, "Write: writes a whole file, a new one or one replaced from scratch."],
  [/^grep$/, "Grep: searches inside files for a word or pattern."],
  [/^glob$/, "Glob: finds files by their names."],
  [/^taskstop$/, "TaskStop: stops a program the chat left running, like a test or a server."],
  [/^(agent|task)$/, "Agent: hands a piece of work to a helper chat and waits for its answer."],
  [/^skill$/, "Skill: loads a kit, the rules and steps for this kind of job."],
  [/^webfetch$/, "WebFetch: reads one web page."],
  [/^websearch$/, "WebSearch: searches the web."],
  [/^toolsearch$/, "ToolSearch: loads a tool the chat needs before it can use it."],
  [/^sendmessage$/, "SendMessage: sends a message to another chat."],
  [/^(wrap_up)$/, "wrap_up: ends the turn with its short summary card."],
  [/^(update_plan)$/, "update_plan: updates the to-do list you see under the chat's message."],
  [/^(start_session)$/, "start_session: starts another chat."],
  [/^(reply|said)$/, "Said: what the chat wrote back."],
  [/^(think|thinking|step)$/, "Thinking: the chat working out what to do next, before it acts."],
  [/^(monitor)$/, "Monitor: watches a running program's output."],
  [/^(navigate|computer|read_page|get_page_text|find|javascript_tool|screenshot)$/, "Browser: the chat using its browser to look at or press something on a page."],
];
/** The tool's own name, without a connector's prefix: "mcp__ccd_turn__wrap_up" is "wrap_up". */
export const bareTool = (tool: string) => tool.replace(/^mcp__.*?__/, "").trim();
/** One plain line saying what a tool is and why a chat uses it. */
export function toolWords(tool: string): string {
  const t = bareTool(tool), low = t.toLowerCase();
  for (const [re, w] of WORDS) if (re.test(low)) return w;
  return tool.startsWith("mcp__") ? `${t}: a tool from an app plugged into Claude.` : `${t}: a step the chat took with this tool.`;
}
/** How long a step took: until the next step began (the last one has no end yet). */
export function stepMs(steps: readonly { at: number }[], i: number): number | null {
  const next = steps[i + 1];
  return next ? Math.max(0, next.at - steps[i]!.at) : null;
}
export function msWords(ms: number | null): string {
  if (ms === null) return "still going";
  if (ms < 1000) return "under a second";
  if (ms < 60_000) return `${Math.round(ms / 1000)} s`;
  const m = Math.floor(ms / 60_000), s = Math.round((ms % 60_000) / 1000);
  return m < 60 ? `${m} min${s ? ` ${s} s` : ""}` : `${Math.floor(m / 60)} h ${m % 60} min`;
}
