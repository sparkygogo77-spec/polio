/**
 * 🪞 MIRROR: the tray menu as J's PC draws it, built from the program map (ps1Map.ts) and live data.
 *
 * The tray's reader fills one state object `$s` (cpu, gpu, memory, run.jobs, chats, merges, questions, helper, lock,
 * appCount, appMb). `stateFromHelper` builds the same object from the Helper's own routes, and `rowsFor` walks the
 * map's blocks in the edited order: an item is one row, a loop is one row per element (its guards decide which items
 * show), a switch shows its matching case. Labels are the program's own templates: each `$(…)` in them is looked up
 * here (the PowerShell it is, the JavaScript that computes the same text). One this file does not know (a label J
 * typed with new code in it) shows as the code itself in amber, never a guess.
 */
import type { MapEdits, MapItem, ProgramMap } from "./ps1Map";
import { editedOrder } from "./ps1Map";

/* eslint-disable @typescript-eslint/no-explicit-any */
export type TrayState = Record<string, any>;
export type Row =
  | { kind: "sep"; key: string; block: string }
  | { kind: "item"; key: string; block: string; item: string; text: string; colour: string; unknown: string[]; clickable: boolean };

/* the tray's helper functions, as the PowerShell writes them */
const Cut = (t: unknown, n: number) => { const s = String(t ?? ""); return s.length > n ? s.slice(0, n - 1) + "…" : s; };
const Mem = (mb: number) => (mb >= 1024 ? `${round(mb / 1024, 1)} GB` : `${Math.round(mb)} MB`);
const round = (x: number, d: number) => { const f = 10 ** d; return String(Math.round(x * f) / f); };
function Ago(ms: number): string {
  if (!(ms > 0)) return "";
  const m = Math.round(ms / 60000);
  if (m < 1) return `${Math.round(ms / 1000)} s`;
  if (m < 90) return `${m} min`;
  return `${Math.floor(m / 60)} h ${m % 60} min`;
}
const slug = (t: unknown) => String(t ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
function Badge(s: TrayState, who: unknown): string {
  const k = slug(who);
  if (!k) return "";
  for (const c of s.chats || []) if ((slug(c.name) === k || slug(c.code) === k || slug(c.id) === k) && c.code) return `${c.emoji || ""} ${c.code}`.trim();
  return String(who ?? "");
}
const StateWord = (st: string) => ({ work: "working", need: "needs you", park: "parked", merge: "merge waiting" } as Record<string, string>)[st] ?? st;
const TreeMb = (s: TrayState, pid: unknown) => ((s.trees || {})[String(pid)] || []).reduce((a: number, p: any) => a + (Number(p?.mb) || 0), 0);
const str = (v: unknown) => (v === null || v === undefined ? "" : String(v));

type Ctx = { s: TrayState; now: number; n: number; m: string[]; j?: any; u?: any; c?: any; p?: any; port?: string; last?: string; mark?: string; age?: string };
/** Every `$(…)` the tray's labels use, by its code with spaces squeezed. */
const EXPR: Record<string, (x: Ctx) => string> = {
  "$n": (x) => String(x.n),
  "$port": (x) => x.port ?? "",
  "$mark": (x) => x.mark ?? "",
  "$age": (x) => x.age ?? "",
  "$(Badge $s $j.session)": (x) => Badge(x.s, x.j?.session),
  '$(Cut "$($j.purpose)" 70)': (x) => Cut(str(x.j?.purpose), 70),
  "$(Ago ($now - [double]$j.created))": (x) => Ago(x.now - Number(x.j?.created || 0)),
  "$(Mem (Tree-Mb $s $j.pid))": (x) => Mem(TreeMb(x.s, x.j?.pid)),
  "$(Cut $last 100)": (x) => Cut(x.last, 100),
  '$(if ($u.owner) { " of $(Badge $s $u.owner)" })': (x) => (x.u?.owner ? ` of ${Badge(x.s, x.u.owner)}` : ""),
  '$(Cut "$($u.cmd)" 70)': (x) => Cut(str(x.u?.cmd), 70),
  "$(Ago ($now - [double]$u.created))": (x) => Ago(x.now - Number(x.u?.created || 0)),
  "$(Mem (Tree-Mb $s $u.pid))": (x) => Mem(TreeMb(x.s, x.u?.pid)),
  '$("$($c.emoji) $($c.code)".Trim())': (x) => `${str(x.c?.emoji)} ${str(x.c?.code)}`.trim(),
  "$(State-Word $c.state)": (x) => StateWord(str(x.c?.state)),
  '$(Cut "$($c.last)" 70)': (x) => Cut(str(x.c?.last), 70),
  "$(if ($m.Count -ne 1) { 's' })": (x) => (x.m.length !== 1 ? "s" : ""),
  "$(if ($m.Count) { ' (' + ($m -join ', ') + ')' })": (x) => (x.m.length ? ` (${x.m.join(", ")})` : ""),
  "$(if ($s.lock) { Badge $s $s.lock } else { 'free' })": (x) => (x.s.lock === undefined ? "unknown (the Helper doesn't send it)" : x.s.lock ? Badge(x.s, x.s.lock) : "free"),
  "$(Mem ([double]$s.appMb))": (x) => Mem(Number(x.s.appMb) || 0),
  '$(Cut "$($p.what)" 52)': (x) => Cut(str(x.p?.what), 52),
  "$(Mem $p.mb)": (x) => Mem(Number(x.p?.mb) || 0),
};
/** `$($x.a.b)`, `$x.a` and `$m.Count`: member paths, read straight from the context. */
function path(expr: string, x: Ctx): string | undefined {
  const m = expr.match(/^\$\(\$(\w+)((?:\.\w+)+)\)$/) || expr.match(/^\$(\w+)((?:\.\w+)+)$/);
  if (!m) return undefined;
  let v: any = (x as any)[m[1]!];
  for (const k of m[2]!.slice(1).split(".")) v = k === "Count" && Array.isArray(v) ? v.length : v?.[k];
  return str(v);
}

/** Splits a double-quoted template into text and `$…` pieces (a `$(` runs to its matching paren, strings inside). */
export function pieces(t: string): { text?: string; expr?: string }[] {
  const out: { text?: string; expr?: string }[] = [];
  let buf = "", i = 0;
  const flush = () => { if (buf) out.push({ text: buf }); buf = ""; };
  while (i < t.length) {
    const ch = t[i];
    if (ch === "`" && i + 1 < t.length) { buf += t[i + 1] === "n" ? "\n" : t[i + 1]; i += 2; continue; }
    if (ch === "$" && t[i + 1] === "(") {
      let d = 0, j = i + 1, q: string | null = null;
      for (; j < t.length; j++) {
        const c = t[j];
        if (q) { if (c === q) q = null; continue; }
        if (c === '"' || c === "'") { q = c; continue; }
        if (c === "(") d++;
        else if (c === ")") { d--; if (d === 0) break; }
      }
      flush(); out.push({ expr: t.slice(i, j + 1) }); i = j + 1; continue;
    }
    const v = t.slice(i).match(/^\$\w+(?:\.\w+)*/);
    if (ch === "$" && v) { flush(); out.push({ expr: v[0] }); i += v[0].length; continue; }
    buf += ch; i++;
  }
  flush();
  return out;
}
const squeeze = (e: string) => e.replace(/\s+/g, " ").trim();
export function fill(template: string, quote: "'" | '"', x: Ctx): { text: string; unknown: string[] } {
  if (quote === "'") return { text: template, unknown: [] };
  const unknown: string[] = [];
  const text = pieces(template).map((p) => {
    if (p.text !== undefined) return p.text;
    const e = squeeze(p.expr!);
    const f = EXPR[e];
    if (f) return f(x);
    const v = path(e, x);
    if (v !== undefined) return v;
    unknown.push(e);
    return e;
  }).join("");
  return { text, unknown };
}

/** The same `$s` the tray's reader makes, from the Helper's routes (any of them may be missing). */
export function stateFromHelper(r: { lanes?: any; watch?: any; bench?: any; health?: any; helperUp: boolean }, now = Date.now()): TrayState {
  const feed = r.lanes?.feed || {};
  const chatsAll = (feed.coordinators || []).flatMap((c: any) => c.chats || []).filter((c: any) => !c.hidden);
  const chats = chatsAll.filter((c: any) => c.state !== "done").map((c: any) => ({ id: str(c.id), name: str(c.name), code: str(c.code), emoji: str(c.emoji), state: str(c.state), turns: c.turns, last: str(c.last) }));
  const jobs = (r.watch?.jobs || []).map((j: any, i: number) => ({ alive: true, file: `${j.lane}-${i}`, session: j.lane || j.chat || "", purpose: j.purpose || "", port: j.port || null, created: j.created || now, pid: null, log: null, tail: null }));
  const b = r.bench;
  const claude = (b?.apps || []).filter((a: any) => /^claude$/i.test(a.name));
  const gpu = b?.apps ? Math.min(100, Math.round((b.apps as any[]).reduce((a, x) => a + (Number(x.gpu) || 0), 0))) : null;
  return {
    run: { at: now, jobs, unlabelled: [] },
    trees: {},
    chats,
    working: chatsAll.filter((c: any) => c.state === "work").map((c: any) => c.name),
    merges: chatsAll.filter((c: any) => c.state === "merge").map((c: any) => c.name),
    questions: (feed.decisions || []).filter((d: any) => !d.answer).length,
    cpu: b?.cpu === null || b?.cpu === undefined ? "" : Math.round(b.cpu),
    gpu: gpu ?? "",
    memTotal: b?.memTotal ? Number(round(b.memTotal / 2 ** 30, 1)) : "",
    memUsed: b?.memTotal ? Number(round((b.memTotal - b.memFree) / 2 ** 30, 1)) : "",
    helper: r.helperUp ? (r.health?.paired ? "paired" : "running") : "off",
    lock: undefined,
    appCount: claude.reduce((a: number, x: any) => a + x.count, 0),
    appMb: Math.round(claude.reduce((a: number, x: any) => a + x.memBytes, 0) / 2 ** 20),
  };
}

/** A made-up PC, for when the Helper is not answering (said so on the page). */
export function sampleState(now = Date.now()): TrayState {
  return {
    run: { at: now, jobs: [{ alive: true, file: "a", session: "MIRROR", purpose: "Builder copy, port 3360", port: 3360, created: now - 720000, pid: 1, log: "agents/running/3360.log", tail: ["ready in 4.2s"] }], unlabelled: [] },
    trees: { 1: [{ pid: 1, name: "cmd.exe", mb: 4, what: "cmd" }, { pid: 2, name: "node.exe", mb: 610, what: "next dev" }] },
    chats: [{ id: "a", name: "Mirror lane", code: "MIRROR", emoji: "🖼️", state: "work", turns: 1, last: "Reading the tray's code" }],
    merges: [], questions: 0, cpu: 23, gpu: 8, memUsed: 19.4, memTotal: 31.1, helper: "paired", lock: "", appCount: 18, appMb: 4300,
  };
}

/** A colour argument as css: a program colour ($Dim), the menu's own (none, $null), a chat's ($col) or #rrggbb. */
function colourOf(map: ProgramMap, raw: string | undefined, x: Ctx): string {
  const r = raw ?? "$null";
  if (r.startsWith("#")) return r;
  if (r === "$col") return x.c?.state === "need" ? map.colours.$Warn! : x.c?.state === "park" ? map.colours.$Dim! : map.colours.$null!;
  const hex = r.match(/FromHtml\('(#[0-9a-fA-F]{3,8})'\)/);
  if (hex) return hex[1]!;
  return map.colours[r] || map.colours.$null || "#e8eaed";
}
/** Each guard the parser saw (`if ($j.log)`, `else (not if ($j.log))`, `if ($last)`, `if (-not $n)`), evaluated. */
function guardOk(g: string, x: Ctx): boolean {
  const neg = g.match(/^else \(not (.*)\)$/);
  if (neg) return !guardOk(neg[1]!, x);
  const m = g.match(/^(?:if|elseif)\s*\((.*)\)$/);
  if (!m) return true;
  const e = m[1]!.trim();
  if (e === "-not $n") return !x.n;
  const not = e.startsWith("-not ");
  const v = path(not ? e.slice(5) : e, x) ?? (e === "$last" ? x.last : undefined);
  return not ? !v : !!v;
}

export function rowsFor(map: ProgramMap, edits: MapEdits, s: TrayState, now = Date.now()): Row[] {
  const alive = (s.run?.jobs || []).filter((j: any) => j.alive);
  const loose = (s.run?.unlabelled || []).filter((u: any) => u.kind === "server" || u.kind === "blender");
  const tests = (s.run?.unlabelled || []).filter((u: any) => u.kind !== "server" && u.kind !== "blender");
  const base: Ctx = { s, now: Number(s.run?.at) || now, n: alive.length + loose.length + tests.length, m: [...(s.merges || [])] };
  const lists: Record<string, any[]> = { "$alive": alive, "$loose": loose, "$tests": tests, "@($s.chats)": s.chats || [] };
  const rows: Row[] = [];
  const itemById = new Map(map.items.map((i) => [i.id, i]));
  const labelOf = (it: MapItem) => {
    const e = edits.items?.[it.id]?.label;
    const lit = it.label ? edits.literals?.[it.label.id] : undefined;
    return { t: e ?? lit ?? it.label?.value ?? "", q: it.label?.quote ?? "'" as const };
  };
  const push = (it: MapItem, x: Ctx, key: string) => {
    if (it.kind === "tree") {
      const pid = x.j?.pid ?? x.u?.pid;
      for (const p of (s.trees || {})[String(pid)] || []) {
        const r = fill('          $(Cut "$($p.what)" 52) · pid $($p.pid) · $(Mem $p.mb)', '"', { ...x, p });
        rows.push({ kind: "item", key: `${key}:p${p.pid}`, block: it.block, item: it.id, text: r.text, colour: map.colours.$Dim || "#969ca4", unknown: [], clickable: false });
      }
      return;
    }
    const { t, q } = labelOf(it);
    const r = fill(t, q, x);
    const e = edits.items?.[it.id] || {};
    const act = e.action === "none" ? false : e.action ? true : !!it.action;
    rows.push({ kind: "item", key, block: it.block, item: it.id, text: r.text, colour: colourOf(map, e.color ?? it.color?.raw, x), unknown: r.unknown, clickable: act });
  };
  for (const b of editedOrder(map, edits)) {
    if (b.kind === "sep") { rows.push({ kind: "sep", key: b.id, block: b.id }); continue; }
    const its = b.items.map((id) => itemById.get(id)!);
    if (b.kind === "item") { push(its[0]!, base, b.id); continue; }
    if (b.cases) {
      const want = String(s.helper ?? "");
      const hit = b.cases.find((c) => c.when === want) || b.cases.find((c) => c.when === "default");
      for (const id of hit?.items || []) push(itemById.get(id)!, base, `${b.id}:${id}`);
      continue;
    }
    const fe = b.head.match(/^\s*foreach\s*\(\s*\$(\w+)\s+in\s+(.+?)\)\s*\{/);
    if (fe) {
      (lists[fe[2]!.trim()] || []).forEach((el: any, n: number) => {
        const x: Ctx = { ...base, [fe[1]!]: el };
        if (fe[1] === "j") { x.port = el.port ? ` · localhost:${el.port}` : ""; x.last = el.tail ? [...el.tail].pop() : ""; }
        if (fe[1] === "c") { x.mark = el.state === "work" ? "●" : el.state === "need" ? "▲" : "○"; x.age = el.turns !== null && el.turns !== undefined ? ` · turn ${el.turns} of 5` : ""; }
        for (const it of its) if (it.guard.every((g) => guardOk(g, x))) push(it, x, `${b.id}:${n}:${it.id}`);
      });
      continue;
    }
    for (const it of its) if (it.guard.every((g) => guardOk(g, base))) push(it, base, `${b.id}:${it.id}`);
  }
  return rows;
}

/** The tooltip as the tray sets it ($tip), with any rewording. */
export function tooltipFor(map: ProgramMap, edits: MapEdits, s: TrayState): string {
  const out = map.outputs.find((o) => o.id === "out:tooltip");
  const lit = out && map.literals.find((l) => l.id === out.literals[0]);
  if (!lit) return "";
  const alive = (s.run?.jobs || []).filter((j: any) => j.alive).length + (s.run?.unlabelled || []).length;
  const queued = (s.merges || []).length + (Number(s.questions) || 0);
  const t = edits.literals?.[lit.id] ?? lit.value;
  return pieces(t).map((p) => (p.text !== undefined ? p.text : p.expr === "$n" ? String(alive) : p.expr === "$queued" ? String(queued) : path(squeeze(p.expr!), { s, now: 0, n: alive, m: [] }) ?? p.expr)).join("").slice(0, 63);
}
