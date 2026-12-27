import { readFileSync } from "node:fs";
import type { Proc, Session } from "./decide.ts";

export type Program = Pick<Proc, "name" | "path" | "cmd">;
export const CHAT_NAMES = {
  claude: "Claude Code", codex: "Codex / Astra",
  "dispatch-opus": "Neon / Opus", "dispatch-codex": "Neon / Codex",
};
export type ChatKind = keyof typeof CHAT_NAMES;
export const isCoordinatorName = (name: string) => /🧭|\bcoordinator\b/i.test(name);

// Only the script being run counts. A prompt, a test or a shell quoting a dispatcher is not a dispatcher.
const NODE_SCRIPT = /^(?:(?:"[^"]*node(?:\.exe)?"|[^\s"]*node(?:\.exe)?)\s+)?(?:--(?:no-warnings|experimental-strip-types|enable-source-maps)\s+)*("[^"]+"|\S+)(?:\s+(\S+))?/i;
export function nodeScript(p: Program) {
  if (!/^node(?:\.exe)?$/i.test(p.name)) return null;
  const m = NODE_SCRIPT.exec(p.cmd?.trim() ?? "");
  return m ? { path: m[1]!.replaceAll('"', ""), arg: m[2] ?? "" } : null;
}

export function chatKind(p: Program): ChatKind | null {
  if (/^claude(?:\.exe)?$/i.test(p.name)) {
    // The Electron desktop app has the same image name as the native CLI.
    if (/[\\/]claude-code[\\/]/i.test(p.path ?? "")) return "claude";
    if (/[\\/]Claude[\\/](?:app-[^\\/]+[\\/])?claude\.exe$/i.test(p.path ?? "") ||
        /[\\/]WindowsApps[\\/]|[\\/]Claude Desktop[\\/]/i.test(p.path ?? "") ||
        /--type=|--electron-/i.test(p.cmd ?? "")) return null;
    return "claude";
  }
  if (/^codex(?:\.exe)?$/i.test(p.name)) {
    if (/--type=|--electron-/i.test(p.cmd ?? "") || /[\\/]app[\\/]codex\.exe$/i.test(p.path ?? "")) return null;
    return "codex";
  }
  const script = nodeScript(p)?.path.split(/[\\/]/).pop()?.toLowerCase();
  return script === "dispatch-opus.mjs" ? "dispatch-opus" : script === "dispatch-codex.mjs" ? "dispatch-codex" : null;
}
/** A chat app's own background program (Codex's app-server, Claude's remote-control): it carries chats and is not one. Its
 * command word has to be the program's own first one; a prompt that names it does not count. */
export function isChatHost(p: Program): boolean {
  const word = chatKind(p) === "codex" ? "app-server" : chatKind(p) === "claude" ? "remote-control" : null;
  const first = /^(?:"[^"]*"|[^"]*?\.exe|\S+)(?:\s+(?:-c|--config)\s+(?:"[^"]*"|\S+)|\s+-\S+)*\s+([a-z][\w-]*)(?=\s|$)/i.exec(p.cmd?.trim() ?? "")?.[1];
  return word !== null && first?.toLowerCase() === word;
}
export const isChatProgram = (p: Program) => chatKind(p) !== null;

type Identity = { pid: number; name?: string; chat?: string | null; sessionId?: string | null; cmd?: string | null };
/** A missing seat file is normal before first setup. An unreadable file must not remove protection. */
export function readSeats(file?: string) {
  const ids = new Set<string>(), pids = new Set<number>();
  let readable = true;
  if (file) try {
    const { seats } = JSON.parse(readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
    if (!Array.isArray(seats)) throw new Error("invalid seats");
    for (const s of seats) {
      if (s.active === false) continue;
      if (Number.isInteger(s.pid)) pids.add(s.pid);
      for (const id of [s.id, s.sessionId, s.conversationId, s.chat, s.name, s.code]) {
        if (typeof id === "string" && id.trim()) ids.add(id.trim().toLowerCase());
      }
    }
  } catch (e) { readable = (e as NodeJS.ErrnoException).code === "ENOENT"; }
  const matches = (s: Identity) => {
    if (pids.has(s.pid) || isCoordinatorName(s.name ?? "")) return true;
    const words = [s.name, s.chat, s.sessionId, ...(s.cmd ?? "").split(/[\s"'=]+/)];
    return words.some((v) => !!v && ids.has(v.trim().toLowerCase()));
  };
  return { readable, matches };
}

/** Include native and dispatched lanes even when there is no ~/.claude/sessions entry.
 * Never infer idle from low CPU, missing metadata, or a previous occupant of this PID. */
export function chatSessions(procs: ProgramProcess[], sessions: Session[], seats: ReturnType<typeof readSeats>) {
  const byPid = new Map(sessions.map((s) => [s.pid, s]));
  const dispatches = new Map(procs.filter((p) => chatKind(p)?.startsWith("dispatch-")).map((p) => [p.pid, p]));
  const rows: (Session & { kind: ChatKind; coord: boolean; host?: true; code?: string; parent?: number })[] = [];
  for (const p of procs) {
    const kind = chatKind(p);
    if (!kind) continue;
    const s = byPid.get(p.pid);
    const valid = s && s.since >= p.startMs && Number.isFinite(s.since);
    const code = kind.startsWith("dispatch-") && p.cmd?.match(/(?:^|\s)--code(?:=|\s+)"?([\w-]{1,48})"?(?:\s|$)/i)?.[1];
    const row = valid ? s : { pid: p.pid, sessionId: null, chat: null, name: code || CHAT_NAMES[kind], status: "running", since: p.startMs };
    /* The dispatcher that started it. A pid Windows gave again to a newer program is not the parent. Only a direct child:
     * both dispatchers start claude.exe and codex.exe themselves, with no shell between. */
    const by = kind.startsWith("dispatch-") ? undefined : dispatches.get(p.ppid);
    const parent = by && by.pid !== p.pid && by.startMs <= p.startMs ? by.pid : undefined;
    rows.push({ ...row, ...(code ? { code } : {}), ...(parent ? { parent } : {}), kind, coord: seats.matches({ ...row, cmd: p.cmd }) || !!(s && seats.matches(s)), ...(isChatHost(p) ? { host: true as const } : {}) });
  }
  return rows;
}
export type ProgramProcess = Program & Pick<Proc, "pid" | "ppid" | "startMs">;
