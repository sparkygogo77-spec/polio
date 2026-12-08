/**
 * 📋 PANECONTEXT (J, 7 Dec 2026: "I would want the context information to all be included … in its own small distinct
 * pane", with picture 5, Claude desktop's Context / Environment / Connectors / Outputs panel): what one chat's small
 * context pane shows, as plain data. Pure and import-free, so the Helper can run `fromTranscript` on a chat's own
 * transcript (its `GET /lanes/context?id=` door, spec in handovers/open/panecontext.md) and Node tests it with no server.
 *
 * Three sources, best first: the door's reading of the transcript (parts, folder, branch, connectors, files written),
 * the chat's row (`contextTokens` / `contextPct`, model, effort, kit), and its finished files (`files`).
 */

export type PartKey = "messages" | "systemTools" | "systemPrompt" | "skills" | "mcpTools" | "mcpInstructions" | "memory" | "free";
export interface Part { key: PartKey; label: string; tokens: number; colour: string }
export type EnvKey = "computer" | "folder" | "branch" | "model" | "kit" | "instructions" | "memory";
export interface EnvItem { key: EnvKey; label: string; value: string }
export interface Connector { name: string; icon: ConnectorIcon; tools: number }
export type ConnectorIcon = "browser" | "terminal" | "computer" | "sessions" | "pages" | "files" | "plug";
export type OutputType = "md" | "py" | "code" | "picture" | "model" | "data" | "page" | "other";
export interface Output { path: string; name: string; type: OutputType; from: "written" | "finished" }
export interface PaneContext {
  /** Tokens in the context now and the window they fill; null when nothing says. */
  used: number | null; window: number | null;
  /** The parts, biggest first, free space last; empty when only the total is known. */
  parts: Part[];
  env: EnvItem[]; connectors: Connector[]; outputs: Output[];
  /** Where the parts came from: the transcript (door), the row only, or nothing yet. */
  source: "transcript" | "row" | "none";
}

/** The parts in picture 5's order and colours (blue, orange, teal, amber, greys). */
export const PARTS: { key: PartKey; label: string; colour: string }[] = [
  { key: "messages", label: "Messages", colour: "#3b82f6" },
  { key: "systemTools", label: "System tools", colour: "#f97316" },
  { key: "systemPrompt", label: "System prompt", colour: "#14b8a6" },
  { key: "skills", label: "Skills", colour: "#eab308" },
  { key: "mcpTools", label: "MCP tools", colour: "#a3a3a3" },
  { key: "mcpInstructions", label: "MCP server instructions", colour: "#8b8b8b" },
  { key: "memory", label: "Memory files", colour: "#737373" },
  { key: "free", label: "Free space", colour: "#2a2a2a" },
];
const PART = Object.fromEntries(PARTS.map((p) => [p.key, p])) as Record<PartKey, (typeof PARTS)[number]>;

/** Tokens as picture 5 writes them: 754, 7.7K, 241K, 1M. */
export function tokenWords(n: number | null): string {
  if (n === null || !Number.isFinite(n)) return "—";
  if (n < 1000) return String(Math.round(n));
  if (n < 1e6) return `${Math.round(n / 100) / 10}K`;
  return `${Math.round((n / 1e6) * 10) / 10}M`;
}
export const pctWords = (part: number, whole: number | null): string => (whole ? `${(Math.round((part / whole) * 1000) / 10).toFixed(1)}%` : "");

/* ------------------------------------------------------------------ outputs */
export function outputType(path: string): OutputType {
  const name = path.split(/[\\/]/).pop() ?? "";
  if (/\.(md|txt)$/i.test(name)) return "md";
  if (/\.py$/i.test(name)) return "py";
  if (/\.(png|jpe?g|gif|webp|svg)$/i.test(name)) return "picture";
  if (/\.(glb|gltf|blend|fbx|obj)$/i.test(name)) return "model";
  if (/\.html?$/i.test(name)) return "page";
  if (/\.(json|csv|ya?ml)$/i.test(name)) return "data";
  if (/\.(m?[jt]sx?|cjs|ps1|sh|css|glsl|rs|go|java|cs|cmd|bat)$/i.test(name)) return "code";
  return "other";
}
/**
 * Every file, once per file name (a finished copy under handovers/open and the file the chat wrote are one output), in
 * the order first met, finished ones first (J: the md and py files "all should be shown").
 */
export function outputsOf(written: readonly string[], finished: readonly { path: string }[] = []): Output[] {
  const seen = new Set<string>(), out: Output[] = [];
  const add = (path: string, from: Output["from"]) => {
    const p = path.replace(/\\/g, "/");
    const key = p.slice(p.lastIndexOf("/") + 1).toLowerCase();
    if (!p || seen.has(key)) return;
    seen.add(key);
    out.push({ path: p, name: p.slice(p.lastIndexOf("/") + 1), type: outputType(p), from });
  };
  for (const f of finished) add(f.path, "finished");
  for (const w of written) add(w, "written");
  return out;
}

/* --------------------------------------------------------------- connectors */
export function connectorIcon(name: string): ConnectorIcon {
  const n = name.toLowerCase();
  if (/browser|chrome|web|fetch/.test(n)) return "browser";
  if (/terminal|shell/.test(n)) return "terminal";
  if (/computer/.test(n)) return "computer";
  if (/session|turn|sidebar|window|view/.test(n)) return "sessions";
  if (/artifact|page|docs?$/.test(n)) return "pages";
  if (/drive|file|directory/.test(n)) return "files";
  return "plug";
}
/** `mcp__<server>__<tool>` names → one connector per server, with how many of its tools the chat used. Long ids read as "connector". */
export function connectorsOf(toolNames: readonly string[]): Connector[] {
  const by = new Map<string, number>();
  for (const t of toolNames) {
    const m = /^mcp__(.+?)__.+$/.exec(t);
    if (!m) continue;
    by.set(m[1]!, (by.get(m[1]!) ?? 0) + 1);
  }
  return [...by.entries()].map(([raw, tools]) => {
    const name = /^[0-9a-f-]{20,}$/i.test(raw) ? `connector ${raw.slice(0, 4)}` : raw.replace(/^(ccd|Claude)_/, "").replace(/[_-]+/g, " ");
    return { name: name.charAt(0).toUpperCase() + name.slice(1), icon: connectorIcon(raw), tools };
  }).sort((a, b) => b.tools - a.tools || a.name.localeCompare(b.name));
}

/* --------------------------------------------------------------- transcript */
type Line = Record<string, unknown>;
const rec = (x: unknown): Line => (x && typeof x === "object" ? (x as Line) : {});
const n = (x: unknown) => (typeof x === "number" && Number.isFinite(x) && x >= 0 ? x : 0);
const sizeOf = (x: unknown): number => { try { return Math.round(JSON.stringify(x ?? "").length / 4); } catch { return 0; } };
const inputOf = (u: Line) => n(u.input_tokens) + n(u.cache_read_input_tokens) + n(u.cache_creation_input_tokens);
const FILE_TOOLS = new Set(["Write", "Edit", "NotebookEdit", "MultiEdit"]);

/**
 * A Claude Code transcript (one JSON object per line) → the pane's data. The last answer's input is what the context
 * holds now; the first answer's input is the start-up load (system prompt, tools, instructions); attachments say how
 * much of that load is skills, MCP instructions and memory files (about four letters a token); the rest are messages.
 * The window is 1M for a `[1m]` model and 200K otherwise unless `window` is given.
 */
export function fromTranscript(lines: readonly unknown[], window?: number): PaneContext {
  let first: number | null = null, last: number | null = null, cwd = "", branch = "", model = "", effort = "", entry = "";
  let skills = 0, mcpInstr = 0, memory = 0, deferred = 0, hasInstructions = false, hasMemory = false;
  const tools: string[] = [], written: string[] = [];
  for (const raw of lines) {
    const x = rec(raw);
    if (typeof x.cwd === "string" && x.cwd) cwd = x.cwd;
    if (typeof x.gitBranch === "string" && x.gitBranch) branch = x.gitBranch;
    if (typeof x.entrypoint === "string" && x.entrypoint) entry = x.entrypoint;
    if (x.type === "assistant" && !x.isSidechain) {
      const m = rec(x.message);
      if (typeof m.model === "string" && !m.model.startsWith("<")) model = m.model;
      if (typeof x.effort === "string") effort = x.effort;
      const used = inputOf(rec(m.usage));
      if (used > 0) { if (first === null) first = used; last = used; }
      for (const c of Array.isArray(m.content) ? m.content : []) {
        const b = rec(c);
        if (b.type !== "tool_use" || typeof b.name !== "string") continue;
        tools.push(b.name);
        const p = rec(b.input).file_path ?? rec(b.input).notebook_path;
        if (FILE_TOOLS.has(b.name) && typeof p === "string") written.push(p);
      }
    }
    if (x.type === "attachment") {
      const a = rec(x.attachment), t = String(a.type ?? "");
      if (t === "skill_listing") skills += sizeOf(a);
      else if (t === "mcp_instructions_delta") mcpInstr += sizeOf(a);
      else if (t === "nested_memory" || t === "instructions") { memory += sizeOf(a); if (t === "instructions") hasInstructions = true; else hasMemory = true; }
      else if (t === "deferred_tools_delta") deferred += sizeOf(a);
    }
  }
  const win = window ?? (/\[1m\]|-1m$/i.test(model) ? 1_000_000 : 200_000);
  const parts: Part[] = [];
  if (last !== null) {
    const start = Math.min(first ?? last, last);
    const named = Math.min(start, skills + mcpInstr + memory);
    const scale = skills + mcpInstr + memory > 0 ? named / (skills + mcpInstr + memory) : 0;
    const rest = start - named;
    /* The rest of the start-up load: the tool list (two thirds, deferred tools' names in it) and the system prompt. */
    const toolsShare = Math.round(rest * 0.66), mcpShare = Math.min(toolsShare, Math.round(deferred * 0.5));
    const put = (key: PartKey, tokens: number) => { if (tokens > 0) parts.push({ key, label: PART[key].label, colour: PART[key].colour, tokens: Math.round(tokens) }); };
    put("messages", last - start);
    put("systemTools", toolsShare - mcpShare);
    put("systemPrompt", rest - toolsShare);
    put("skills", skills * scale);
    put("mcpTools", mcpShare);
    put("mcpInstructions", mcpInstr * scale);
    put("memory", memory * scale);
    parts.sort((a, b) => b.tokens - a.tokens);
    put("free", Math.max(0, win - last));
  }
  const env: EnvItem[] = [
    { key: "computer", label: entry === "remote" || /^\/(home|workspace)\b/.test(cwd) ? "Cloud" : "This computer", value: "" },
  ];
  if (cwd) { const parts2 = cwd.replace(/\\/g, "/").split("/"); env.push({ key: "folder", label: parts2.pop() || cwd, value: parts2.join("/") }); }
  if (branch && branch !== "HEAD") env.push({ key: "branch", label: branch, value: "" });
  if (model) env.push({ key: "model", label: modelWords(model), value: effort });
  /* Picture 5's Instructions and Memory rows, when the transcript loaded them. */
  if (hasInstructions) env.push({ key: "instructions", label: "Instructions", value: "" });
  if (hasMemory) env.push({ key: "memory", label: "Memory", value: "" });
  return { used: last, window: last !== null ? win : null, parts, env, connectors: connectorsOf(tools), outputs: outputsOf(written), source: last !== null ? "transcript" : "none" };
}

/** `claude-opus-5-5` → "Opus 5.5". */
export function modelWords(id: string): string {
  const m = /claude-([a-z]+)-(\d+)(?:-(\d+))?/i.exec(id);
  if (!m) return id.replace(/\[1m\]$/i, "");
  return `${m[1]![0]!.toUpperCase()}${m[1]!.slice(1)} ${m[2]}${m[3] ? `.${m[3]}` : ""}${/\[1m\]/i.test(id) ? " · 1M" : ""}`;
}

/* ---------------------------------------------------------------- the row */
export interface RowLike { contextTokens?: number; contextPct?: number; model?: string; effort?: string; kit?: string; files?: { path: string }[] }
/** What the chat's row alone says: the total and the window it fills, model and kit, its finished files. */
export function fromRow(row: RowLike): PaneContext {
  const used = typeof row.contextTokens === "number" && row.contextTokens > 0 ? row.contextTokens : null;
  const pct = typeof row.contextPct === "number" && row.contextPct > 0 ? row.contextPct : null;
  const window = used !== null && pct !== null ? Math.round(used / (pct / 100) / 1000) * 1000 : null;
  const env: EnvItem[] = [{ key: "computer", label: "This computer", value: "" }];
  if (row.model) env.push({ key: "model", label: row.model.includes("claude-") ? modelWords(row.model) : row.model, value: row.effort ?? "" });
  if (row.kit) env.push({ key: "kit", label: `kit ${row.kit}`, value: "" });
  const parts: Part[] = used !== null && window !== null ? [{ key: "free", label: PART.free.label, colour: PART.free.colour, tokens: Math.max(0, window - used) }] : [];
  return { used, window, parts, env, connectors: [], outputs: outputsOf([], row.files ?? []), source: used !== null ? "row" : "none" };
}

/** The door's reading over the row's: the door's numbers and lists, the row's kit and finished files added. */
export function merge(row: PaneContext, door: PaneContext | null): PaneContext {
  if (!door || door.source === "none") return row;
  const env = [...door.env];
  for (const e of row.env) if (!env.some((d) => d.key === e.key)) env.push(e);
  return { ...door, env, outputs: outputsOf(door.outputs.map((o) => o.path), row.outputs.filter((o) => o.from === "finished")) };
}

/** The share of the bar each part takes (free space last), in %, summing to 100 when the window is known. */
export function barOf(c: PaneContext): { key: PartKey; colour: string; pct: number }[] {
  if (!c.window) return [];
  const used = c.parts.filter((p) => p.key !== "free");
  if (!used.length && c.used !== null) return [{ key: "messages", colour: "#8fb3ff", pct: Math.min(100, (c.used / c.window) * 100) }];
  return used.map((p) => ({ key: p.key, colour: p.colour, pct: (p.tokens / c.window!) * 100 }));
}
