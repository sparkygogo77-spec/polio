/** What the Studio page asks its host for (host.mjs), and what it keeps in this window's own storage. */
import type { Idea, Ideas, IdeaState } from "../feeds/ideasLedger.ts";
import type { IdeaAnswered } from "../feeds/ideasAnswer.ts";
import type { ModelFile, ProjectList } from "../server/projects.ts";

export type { Idea, Ideas, IdeaState };
interface Answer { status: number; text: string; from: "helper" | "folder" }
type Piece = { size: number; tag: string; piece: string; error?: undefined } | { error: string };
declare global {
  interface Window {
    studioRequest: (path: string, method: "GET" | "POST", body?: string) => Promise<Answer>;
    studioModel: (project: string, path: string, offset: number) => Promise<Piece>;
  }
}

async function ask<T>(path: string, body?: unknown): Promise<{ value: T; from: Answer["from"] }> {
  const r = await window.studioRequest(path, body === undefined ? "GET" : "POST", body === undefined ? undefined : JSON.stringify(body));
  let value: (T & { ok?: boolean; error?: string }) | null = null;
  try { value = JSON.parse(r.text); } catch { /* said below */ }
  if (r.status !== 200 || !value || value.ok === false) throw new Error(value?.error ?? `No answer (${r.status})`);
  return { value, from: r.from };
}

export interface Model extends ModelFile { project: string; key: string; folder: string }
/** Every model, newest first. */
export function modelsOf(list: ProjectList): Model[] {
  return list.projects.flatMap((p) => p.groups.flatMap((g) => g.models.map((m) => ({ ...m, project: p.id, key: `${p.id}/${m.path}`, folder: g.name })))).sort((a, b) => b.at - a.at);
}
/** Words that must all be there, in any order, in the name, its folder or its card. Pure. */
export function findModels(all: readonly Model[], query: string, blends: boolean): Model[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return all.filter((m) => (blends || m.ext === "glb") && words.every((w) => `${m.path} ${m.card?.title ?? ""}`.toLowerCase().includes(w)));
}

export const readHealth = async () => (await window.studioRequest("/health", "GET")).status === 200;
export const readModels = async () => { const { value, from } = await ask<ProjectList>("/projects/models"); return { list: modelsOf(value), from }; };
export const readLedger = async (state: IdeaState, since: string) => (await ask<Ideas>(`/lanes/ideas?${new URLSearchParams({ state, limit: "1000", ...(since ? { since } : {}) })}`)).value;
export const sendAnswer = async (at: string, answer: string, done: boolean) => (await ask<IdeaAnswered & { ok: true }>("/lanes/answer", { at, answer, done })).value;

/** A model's bytes, piece by piece. `on` hears how far it is, 0 to 1; `still` says whether anybody still wants it. */
export async function readModel(m: Pick<Model, "project" | "path">, on: (part: number) => void, still: () => boolean): Promise<ArrayBuffer | null> {
  let all: Uint8Array<ArrayBuffer> | null = null, tag = "", at = 0;
  do {
    const p = await window.studioModel(m.project, m.path, at);
    if (p.error !== undefined) throw new Error(p.error);
    if (!still()) return null;
    if (all && p.tag !== tag) throw new Error("The model changed while it was opening. Press it again.");
    all ??= new Uint8Array(p.size);
    tag = p.tag;
    const raw = atob(p.piece);
    if (!raw.length || at + raw.length > all.length) throw new Error("The model did not arrive whole. Press it again.");
    for (let i = 0; i < raw.length; i++) all[at + i] = raw.charCodeAt(i);
    at += raw.length;
    on(at / all.length);
  } while (at < all.length);
  return all.buffer;
}

type Triple = [number, number, number];
const isTriple = (v: unknown): v is Triple => Array.isArray(v) && v.length === 3 && v.every((n) => typeof n === "number" && Number.isFinite(n));
/** C122 Fable Low: a saved view comes from this window's storage. One that is not two different points (an older shape,
 *  a cut-off save) threw in the stage's `show`, and the last model then failed to open at every start. Pure. */
export function isView(v: unknown): v is { at: Triple; to: Triple } {
  const w = v as { at?: unknown; to?: unknown } | null;
  return !!w && typeof w === "object" && isTriple(w.at) && isTriple(w.to) && w.at.some((n, i) => n !== (w.to as Triple)[i]);
}

export function load<T>(key: string, dflt: T): T {
  try { const v = localStorage.getItem(`studio.${key}`); return v === null ? dflt : (JSON.parse(v) as T); } catch { return dflt; }
}
export function save(key: string, value: unknown) {
  try { if (value === undefined) localStorage.removeItem(`studio.${key}`); else localStorage.setItem(`studio.${key}`, JSON.stringify(value)); } catch { /* storage full or shut: this window still has it */ }
}

export const ago = (t: number, now: number) => {
  const m = Math.max(0, Math.round((now - t) / 60000));
  return m < 1 ? "just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.floor(m / 60)} h ago` : `${Math.floor(m / 1440)} d ago`;
};
