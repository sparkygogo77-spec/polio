/**
 * 🎛 LIVETUNE (J, 3 Dec 2026: "create rigging software so you can actively fix and make changes to settings that are
 * within the builder"): ONE registry of every setting the sandbox and the model viewer use.
 *
 * Each setting says what it is (a plain label and a one-line hint), its range and default, which file owns it, and how
 * to read and set it now. Anyone can register (⚙ PHYSICS, 🦴 RIGBENCH, the stage's own catalog in `stageSettings.ts`):
 *
 *   registerSettings([{ key: "physics.gravity", label: "Gravity", group: "Physics", kind: "number", min: 0, max: 40,
 *     step: 0.5, unit: "m/s²", def: 9.81, owner: "src/features/physics/world.ts", get: () => w.g, set: (v) => (w.g = v) }]);
 *
 * Every change goes through `change(key, value, who)`: it is clamped to the setting's range, logged with who made it
 * (J, or a chat's code word), undoable (`undo` / `redo`), and kept per sandbox (`bindScope`) so the sandbox opens
 * the way it was left. The inspector panel (`TunePanel.tsx`) and the door for chats (`window.__tune`, `door.ts`) both
 * go through here, so one sees what the other did.
 *
 * Import-free (Node runs it as is: tests/livetune.mjs).
 */

export type TuneValue = number | boolean | string;
export type TuneKind = "number" | "toggle" | "choice";

export type Setting = {
  /** Stable id, "group.name" (e.g. "senses.sight"). What chats and the saved file use. */
  key: string;
  /** What it is for J, in plain words. */
  label: string;
  /** The group it sits under in the panel ("Creature", "Senses", "Camera", "Physics" …). */
  group: string;
  /** One line: what changes when you move it. */
  hint?: string;
  kind: TuneKind;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  /** For kind "choice": the values and their labels. */
  choices?: { value: string; label: string }[];
  /** The value it starts at (Reset puts this back). */
  def: TuneValue;
  /** The file that owns the setting (where to fix it for good). */
  owner: string;
  /** The value now, or null when what it belongs to is not there (no model open, no world yet). */
  get: () => TuneValue | null;
  /** Put a value on (already clamped and typed by the registry). */
  set: (v: TuneValue) => void;
};

export type Change = { at: number; who: string; key: string; from: TuneValue | null; to: TuneValue; undo?: boolean };

/* ------------------------------------------------------------------ the settings */
const all = new Map<string, Setting>();
const listeners = new Set<() => void>();
let version = 0;
const tell = () => { version++; for (const f of [...listeners]) { try { f(); } catch { /* one bad reader never stops the rest */ } } };

/** Listen for any change (a value, a new setting, the log). Hands back the stop. */
export function subscribe(f: () => void): () => void { listeners.add(f); return () => { listeners.delete(f); }; }
/** Goes up on every change: for React's useSyncExternalStore. */
export const versionNow = () => version;

/** Add settings (a key registered twice is replaced: a module reloaded in dev). Hands back the remove. */
export function registerSettings(list: Setting[]): () => void {
  for (const s of list) {
    if (!s || typeof s.key !== "string" || !s.key) continue;
    all.set(s.key, s);
    const kept = saved[s.key];
    if (kept !== undefined && scope) applySaved(s, kept);
  }
  tell();
  return () => { for (const s of list) if (all.get(s.key) === s) all.delete(s.key); tell(); };
}
export const registerSetting = (s: Setting) => registerSettings([s]);

/** Every setting, in the order registered. */
export const settings = (): Setting[] => [...all.values()];
export const setting = (key: string): Setting | null => all.get(key) ?? null;
/** Groups in the order their first setting came. */
export const groups = (): string[] => [...new Set(settings().map((s) => s.group))];

/** Settings whose label, key, group or hint has every word of `q` (case aside). */
export function search(q: string): Setting[] {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return settings();
  return settings().filter((s) => { const hay = `${s.label} ${s.key} ${s.group} ${s.hint ?? ""}`.toLowerCase(); return words.every((w) => hay.includes(w)); });
}

/** The value now (null: not there now). */
export function read(key: string): TuneValue | null {
  const s = all.get(key);
  if (!s) return null;
  try { return s.get(); } catch { return null; }
}

/** A value made fit for the setting: a number clamped and rounded to its step, a toggle a boolean, a choice one of its values. */
export function fit(s: Setting, v: unknown): TuneValue | null {
  if (s.kind === "toggle") return typeof v === "boolean" ? v : v === "true" || v === 1 || v === "1" ? true : v === "false" || v === 0 || v === "0" ? false : null;
  if (s.kind === "choice") { const t = String(v); return s.choices?.some((c) => c.value === t) ? t : null; }
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  if (!Number.isFinite(n)) return null;
  let x = Math.min(s.max ?? Infinity, Math.max(s.min ?? -Infinity, n));
  if (s.step && s.step > 0) { const base = s.min ?? 0; x = base + Math.round((x - base) / s.step) * s.step; x = Math.min(s.max ?? Infinity, Math.max(s.min ?? -Infinity, x)); x = Number(x.toFixed(6)); }
  return x;
}

const same = (a: TuneValue | null | undefined, b: TuneValue | null | undefined) => a === b || (typeof a === "number" && typeof b === "number" && Math.abs(a - b) < 1e-9);

/* ------------------------------------------------------------------ change, log, undo */
const LOG_MOST = 200;
const log: Change[] = [];
const undone: Change[] = [];

export type Result = { ok: true; key: string; value: TuneValue; was: TuneValue | null } | { ok: false; key: string; error: string };

function put(s: Setting, v: TuneValue): string | null {
  try { s.set(v); return null; } catch (e) { return String((e as Error)?.message ?? e); }
}

/** Change one setting: clamped, put on, logged with who (J or a chat's code word), kept for this sandbox. */
export function change(key: string, value: unknown, who = "J"): Result {
  const s = all.get(key);
  if (!s) return { ok: false, key, error: `No setting "${key}". Search with __tune.list("words").` };
  const v = fit(s, value);
  if (v === null) return { ok: false, key, error: `"${String(value)}" doesn't fit ${s.label}${s.kind === "number" ? ` (${s.min ?? "…"} to ${s.max ?? "…"})` : s.kind === "choice" ? ` (${s.choices?.map((c) => c.value).join(", ")})` : " (on or off)"}.` };
  const was = read(key);
  const err = put(s, v);
  if (err) return { ok: false, key, error: err };
  const now = Date.now(), by = String(who || "J").slice(0, 40), prev = log[log.length - 1];
  /* A slider dragged is one change, not sixty: the same key by the same hand within a second folds into the last line. */
  if (prev && prev.key === key && prev.who === by && now - prev.at < 1000) { prev.to = v; prev.at = now; if (same(prev.from, v)) log.pop(); }
  else log.push({ at: now, who: by, key, from: was, to: v });
  if (log.length > LOG_MOST) log.splice(0, log.length - LOG_MOST);
  undone.length = 0;
  keep(key, v);
  tell();
  return { ok: true, key, value: v, was };
}

/** Back to the default. */
export function reset(key: string, who = "J"): Result {
  const s = all.get(key);
  if (!s) return { ok: false, key, error: `No setting "${key}".` };
  return change(key, s.def, who);
}

/** Every changed setting back to its default (one log line each, so each can be undone). */
export function resetAll(who = "J"): Result[] {
  return changed().map((c) => reset(c.key, who));
}

/** Take back the last change (whoever made it). */
export function undo(who = "J"): Result | null {
  const last = log.pop();
  if (!last) return null;
  const s = all.get(last.key);
  if (!s || last.from === null) { tell(); return { ok: false, key: last.key, error: "Nothing to go back to." }; }
  const err = put(s, last.from);
  if (err) { log.push(last); return { ok: false, key: last.key, error: err }; }
  undone.push({ ...last, who: String(who || "J").slice(0, 40) });
  keep(last.key, last.from);
  tell();
  return { ok: true, key: last.key, value: last.from, was: last.to };
}

/** Put back the last change taken back. */
export function redo(who = "J"): Result | null {
  const c = undone.pop();
  if (!c) return null;
  const s = all.get(c.key);
  if (!s) return null;
  const err = put(s, c.to);
  if (err) { undone.push(c); return { ok: false, key: c.key, error: err }; }
  log.push({ at: Date.now(), who: String(who || "J").slice(0, 40), key: c.key, from: c.from, to: c.to });
  keep(c.key, c.to);
  tell();
  return { ok: true, key: c.key, value: c.to, was: c.from };
}

/** The changes so far, oldest first (who, what, from, to). */
export const history = (): Change[] => log.map((c) => ({ ...c }));
export const canUndo = () => log.length > 0;
export const canRedo = () => undone.length > 0;

/** The settings not at their default now. */
export function changed(): { key: string; label: string; value: TuneValue; def: TuneValue }[] {
  const out: { key: string; label: string; value: TuneValue; def: TuneValue }[] = [];
  for (const s of all.values()) { const v = read(s.key); if (v !== null && !same(v, s.def)) out.push({ key: s.key, label: s.label, value: v, def: s.def }); }
  return out;
}

/* ------------------------------------------------------------------ kept per sandbox */
/** 💾 SCENEFILE agreed key: `polio.livetune.<sandbox view id>.v1`, the sandbox's own changes ({ key: value }). */
export const scopeKey = (id: string) => `polio.livetune.${id}.v1`;
type Store = { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void };
let scope: string | null = null;
let store: Store | null = null;
let saved: Record<string, TuneValue> = {};

function keep(key: string, v: TuneValue) {
  if (!scope) return;
  const s = all.get(key);
  if (s && same(v, s.def)) delete saved[key]; else saved[key] = v;
  try { store?.setItem(scopeKey(scope), JSON.stringify(saved)); } catch { /* this visit only */ }
}

function applySaved(s: Setting, v: TuneValue) {
  const x = fit(s, v);
  if (x === null) return;
  let now: TuneValue | null = null;
  try { now = s.get(); } catch { now = null; }
  if (now === null || same(now, x)) return;
  put(s, x);
}

/**
 * Tie the settings to one sandbox (its view id): its saved changes are read and put on, and every later change is
 * kept under its key. Called again (same id) once the model has loaded, so a setting that needs the stage takes too.
 */
export function bindScope(id: string | null, storage?: Store | null) {
  if (storage !== undefined) store = storage;
  else if (!store && typeof localStorage !== "undefined") store = localStorage;
  if (id !== scope) {
    scope = id;
    saved = {};
    if (id) { try { const raw = JSON.parse(store?.getItem(scopeKey(id)) ?? "{}") as unknown; if (raw && typeof raw === "object" && !Array.isArray(raw)) saved = raw as Record<string, TuneValue>; } catch { saved = {}; } }
  }
  if (id) for (const [k, v] of Object.entries(saved)) { const s = all.get(k); if (s) applySaved(s, v); }
  tell();
}
export const scopeNow = () => scope;
/** What this sandbox keeps ({ key: value }). */
export const keptNow = (): Record<string, TuneValue> => ({ ...saved });

/** Tests only: forget everything. */
export function clearForTests() { all.clear(); log.length = 0; undone.length = 0; scope = null; store = null; saved = {}; tell(); }
