/**
 * 🎬 SESSIONS: a session's record, as `agents/session-close.mjs` writes it to `handovers/sessions/<id>.json`.
 * Import-free, so `tests/sessions.mjs` runs it under Node with no server.
 */

export type Who = { emoji: string; code: string };
export type Project = "Builder" | "Mod" | "Models" | "Research" | "Tools";
export const PROJECTS: Project[] = ["Builder", "Mod", "Models", "Research", "Tools"];
/** Each project's colour: the same on its tab, its bars on the timeline and its cards. */
export const PROJECT_COLOUR: Record<Project | "Coordinator", string> = {
  Builder: "#38d6ff", Mod: "#7dff8a", Models: "#ffb454", Research: "#c58bff", Tools: "#ff7ab6", Coordinator: "#ffcf6a",
};

export type SessionModel = { project: string; path: string; clips: string[] };
export type SessionItem = {
  what: "created" | "animated" | "learned"; project: Project; title: string; by: Who | null; at: string;
  picture?: string | null; model?: SessionModel; clips?: string[]; done?: boolean; source?: string;
};
export type SessionChat = { id: string; emoji: string; code: string; title: string; project: Project | "Coordinator"; model: string | null; started: string; ended: string | null; finished: boolean };
export type SessionMerge = Who & { title: string; level: string | null; branch: string | null; at: string; state: "sent" | "merged" | "live" };
export type SessionPick = { kind: "round" | "question"; id: string; title: string; picked: string[]; picture: string | null; by: Who; at: string };
export type SessionCarried = Who & { kind: "chat" | "prepared" | "question" | "round" | "check"; id: string; title: string; project: Project };
export type SessionCounts = { chats: number; coordinators: number; finished: number; merges: number; picks: number; models: number; clips: number; learned: number; carried: number };

export type SessionDoc = {
  id: string; name: string; startedAt: string; closedAt: string | null; status: "open" | "closed"; updatedAt: string;
  counts: SessionCounts;
  projects: { name: Project; created: number; animated: number; learned: number }[];
  chats: SessionChat[]; items: SessionItem[]; merges: SessionMerge[]; picks: SessionPick[]; carried: SessionCarried[]; carriedIn: SessionCarried[];
};

const str = (v: unknown, max = 600): string => (typeof v === "string" ? v.slice(0, max) : "");
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const who = (v: unknown): Who | null => { const o = obj(v); return o.code || o.emoji ? { emoji: str(o.emoji, 8), code: str(o.code, 40) } : null; };
const project = (v: unknown): Project => (PROJECTS.includes(v as Project) ? (v as Project) : "Builder");
const time = (v: unknown): string | null => (typeof v === "string" && Number.isFinite(Date.parse(v)) ? v : null);

/** A record read off the disk or the Helper, made safe to draw: null when it is not a session at all. */
export function readSession(raw: unknown): SessionDoc | null {
  const o = obj(raw);
  const startedAt = time(o.startedAt);
  if (!str(o.id) || !startedAt) return null;
  const c = obj(o.counts);
  const item = (v: unknown): SessionItem | null => {
    const i = obj(v);
    const what = i.what === "animated" || i.what === "learned" ? i.what : i.what === "created" ? "created" : null;
    if (!what || !str(i.title)) return null;
    const m = obj(i.model);
    return {
      what, project: project(i.project), title: str(i.title, 400), by: who(i.by), at: time(i.at) ?? startedAt,
      picture: str(i.picture, 300) || null, done: i.done === true,
      ...(str(m.path) ? { model: { project: str(m.project, 60) || "lanterns", path: str(m.path, 300), clips: arr(m.clips).map((x) => str(x, 80)).filter(Boolean) } } : {}),
      ...(Array.isArray(i.clips) ? { clips: arr(i.clips).map((x) => str(x, 80)).filter(Boolean) } : {}),
    };
  };
  const carried = (v: unknown): SessionCarried | null => {
    const x = obj(v);
    const kind = ["chat", "prepared", "question", "round", "check"].includes(x.kind as string) ? (x.kind as SessionCarried["kind"]) : null;
    return kind && str(x.id) ? { kind, id: str(x.id, 120), emoji: str(x.emoji, 8), code: str(x.code, 40), title: str(x.title, 300), project: project(x.project) } : null;
  };
  return {
    id: str(o.id, 60), name: str(o.name, 120), startedAt, closedAt: time(o.closedAt), status: o.status === "closed" ? "closed" : "open", updatedAt: time(o.updatedAt) ?? startedAt,
    counts: { chats: num(c.chats), coordinators: num(c.coordinators), finished: num(c.finished), merges: num(c.merges), picks: num(c.picks), models: num(c.models), clips: num(c.clips), learned: num(c.learned), carried: num(c.carried) },
    projects: arr(o.projects).map(obj).filter((p) => PROJECTS.includes(p.name as Project)).map((p) => ({ name: p.name as Project, created: num(p.created), animated: num(p.animated), learned: num(p.learned) })),
    chats: arr(o.chats).map(obj).filter((x) => str(x.id) && time(x.started)).map((x) => ({
      id: str(x.id, 120), emoji: str(x.emoji, 8), code: str(x.code, 40), title: str(x.title, 300), project: x.project === "Coordinator" ? "Coordinator" : project(x.project),
      model: str(x.model, 40) || null, started: time(x.started)!, ended: time(x.ended), finished: x.finished === true,
    })),
    items: arr(o.items).map(item).filter((x): x is SessionItem => !!x),
    merges: arr(o.merges).map(obj).filter((x) => str(x.title) || str(x.branch)).map((x) => ({
      emoji: str(x.emoji, 8), code: str(x.code, 40), title: str(x.title, 400) || str(x.branch, 120), level: str(x.level, 60) || null, branch: str(x.branch, 120) || null,
      at: time(x.at) ?? startedAt, state: x.state === "live" ? "live" : x.state === "merged" ? "merged" : "sent",
    })),
    picks: arr(o.picks).map(obj).filter((x) => str(x.title)).map((x) => ({
      kind: x.kind === "question" ? "question" : "round", id: str(x.id, 120), title: str(x.title, 300), picked: arr(x.picked).map((p) => str(p, 200)).filter(Boolean),
      picture: str(x.picture, 300) || null, by: who(x.by) ?? { emoji: "", code: "" }, at: time(x.at) ?? startedAt,
    })),
    carried: arr(o.carried).map(carried).filter((x): x is SessionCarried => !!x),
    carriedIn: arr(o.carriedIn).map(carried).filter((x): x is SessionCarried => !!x),
  };
}

/** "5 h 36 min", "40 min". */
export function spanWords(from: string, to: string | null, now = Date.now()): string {
  const m = Math.max(0, Math.round(((to ? Date.parse(to) : now) - Date.parse(from)) / 60_000));
  const h = Math.floor(m / 60);
  return h ? `${h} h ${m % 60} min` : `${m} min`;
}

/** Where a chat's bar sits on the session's timeline, 0..1 each. */
export function barOf(chat: SessionChat, doc: SessionDoc, now = Date.now()): { left: number; width: number } {
  const s = Date.parse(doc.startedAt), e = doc.closedAt ? Date.parse(doc.closedAt) : Math.max(now, ...doc.chats.map((c) => Date.parse(c.ended ?? c.started)));
  const span = Math.max(1, e - s);
  const a = Math.min(Math.max((Date.parse(chat.started) - s) / span, 0), 1);
  const b = Math.min(Math.max(((chat.ended ? Date.parse(chat.ended) : e) - s) / span, a + 0.01), 1);
  return { left: a, width: Math.max(b - a, 0.01) };
}

/** A session id from its start, in this browser's time: 2026-12-06-1524 (the close script makes the same). */
export function sessionIdOf(at: number): string {
  const d = new Date(at), p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
}
