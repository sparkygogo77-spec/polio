/**
 * 🪞 MIRROR (J, 2 Dec: "I need it to be 1 to 1 … every input is mapped seperately in a reconfigurable way and … still
 * work when exported as if it never went though the builder"). Reads a PowerShell tray program (a NotifyIcon with a
 * ContextMenuStrip) into a program map, and writes the program back from that map with J's edits.
 *
 * The map is read from the code, never written by hand:
 *   · blocks: the statements that build the menu, in order (an item, a separator, a loop or switch that adds items,
 *     or plain code that the next block needs). Separators split them into sections.
 *   · items: every menu item, with its source line, its label (a string literal, or the variable it was built in),
 *     its colour argument, its click action, and the data it reads (`$s.<key>` → the reader line that fills it).
 *   · sources: what fills each `$out.<key>` in the reader (the command or file it comes from).
 *   · actions: every distinct click action, so any item (or the tray's left click) can be bound to another.
 *   · inputs (left click, right click, hover) and outputs (tooltip, balloons, the icon).
 *
 * `exportPs1(source, map, edits)` with no edits returns the source byte for byte; with edits it rewrites only the
 * spans that changed (a label, a colour, an action) and reorders whole blocks. No imports, so node runs it directly.
 */

/** 0-based line and columns; endLine when it runs onto later lines (then end is a column on endLine). */
export type Span = { line: number; start: number; end: number; endLine?: number };
export type Lit = { id: string; quote: "'" | '"'; value: string; span: Span; line: number };
export type Arg = { raw: string; span: Span };
export type MapItem = {
  id: string;
  block: string;
  line: number;
  code: string;
  label: Lit | null;
  labelVar: string | null;
  action: Arg | null;
  color: Arg | null;
  callSpan: Span;
  guard: string[];
  reads: string[];
  kind: "item" | "tree";
};
export type MapBlock = {
  id: string;
  kind: "item" | "sep" | "group" | "code";
  from: number;
  to: number;
  label: string;
  items: string[];
  head: string;
  cases?: { when: string; items: string[] }[];
};
export type Section = { name: string; blocks: string[] };
export type DataSource = { key: string; lines: number[]; code: string };
export type Action = { id: string; name: string; raw: string; line: number; words: string; scope: string | null; needsState: boolean };
export type TrayInput = { id: string; event: string; line: number; code: string; does: string; span: Span | null; action: string | null };
export type TrayOutput = { id: string; what: string; line: number; code: string; literals: string[] };
export type ProgramMap = {
  program: string;
  file: string;
  lineCount: number;
  menuVar: string;
  trayVar: string;
  region: { from: number; to: number };
  colours: Record<string, string>;
  blocks: MapBlock[];
  sections: Section[];
  items: MapItem[];
  literals: Lit[];
  sources: DataSource[];
  actions: Action[];
  inputs: TrayInput[];
  outputs: TrayOutput[];
};
export type ItemEdit = { label?: string; color?: string; action?: string };
export type MapEdits = {
  order?: string[];
  items?: Record<string, ItemEdit>;
  literals?: Record<string, string>;
  inputs?: Record<string, string>;
};

/* ---------- a small PowerShell scanner: strings, $( ), braces ---------- */

/** Index just past a single-quoted string starting at i ('' is an escaped quote). */
function skipSq(s: string, i: number): number {
  i++;
  while (i < s.length) {
    if (s[i] === "'") { if (s[i + 1] === "'") { i += 2; continue; } return i + 1; }
    i++;
  }
  return i;
}
/** Index just past a double-quoted string starting at i ("" and `x are escapes; $( ) may hold more strings). */
function skipDq(s: string, i: number): number {
  i++;
  while (i < s.length) {
    const c = s[i];
    if (c === "`") { i += 2; continue; }
    if (c === '"') { if (s[i + 1] === '"') { i += 2; continue; } return i + 1; }
    if (c === "$" && s[i + 1] === "(") { i = skipGroup(s, i + 1, "(", ")"); continue; }
    i++;
  }
  return i;
}
/** Index just past a bracketed group starting at i (s[i] === open), skipping strings inside. */
function skipGroup(s: string, i: number, open: string, close: string): number {
  let d = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === "'") { i = skipSq(s, i); continue; }
    if (c === '"') { i = skipDq(s, i); continue; }
    if (c === open) d++;
    else if (c === close) { d--; if (d === 0) return i + 1; }
    i++;
  }
  return i;
}
/** Net { } depth change of one line, outside strings and comments. Also where its comment starts. */
function braceDelta(line: string): { delta: number; opens: number; closes: number } {
  let delta = 0, opens = 0, closes = 0, i = 0;
  while (i < line.length) {
    const c = line[i];
    if (c === "'") { i = skipSq(line, i); continue; }
    if (c === '"') { i = skipDq(line, i); continue; }
    if (c === "#" && (i === 0 || /\s/.test(line[i - 1]!))) break;
    if (c === "{") { delta++; opens++; }
    else if (c === "}") { delta--; closes++; }
    i++;
  }
  return { delta, opens, closes };
}
/** The line with every string's inside blanked (same length), so a condition inside a label is not read as code. */
function codeOnly(line: string): string {
  let out = "", i = 0;
  while (i < line.length) {
    const c = line[i];
    if (c === "'" || c === '"') { const e = c === "'" ? skipSq(line, i) : skipDq(line, i); out += c + " ".repeat(Math.max(0, e - i - 2)) + (e - i > 1 ? c : ""); i = e; continue; }
    out += c; i++;
  }
  return out;
}
/** Column of a bare word (a command name) outside strings, or -1. */
function findWord(line: string, word: string): number {
  let i = 0;
  while (i < line.length) {
    const c = line[i];
    if (c === "'") { i = skipSq(line, i); continue; }
    if (c === '"') { i = skipDq(line, i); continue; }
    if (c === "#" && (i === 0 || /\s/.test(line[i - 1]!))) return -1;
    if (line.startsWith(word, i) && (i === 0 || /[\s{(;]/.test(line[i - 1]!)) && !/[\w-]/.test(line[i + word.length] || "")) return i;
    i++;
  }
  return -1;
}
/** Up to n command arguments from column i: returns each argument's text and columns. */
function readArgs(line: string, i: number, n: number): { args: { raw: string; start: number; end: number }[]; end: number } {
  const args: { raw: string; start: number; end: number }[] = [];
  while (args.length < n) {
    while (i < line.length && line[i] === " ") i++;
    if (i >= line.length) break;
    const c = line[i];
    if (c === "}" || c === ";" || c === "#" || c === ")") break;
    const start = i;
    if (c === "'") i = skipSq(line, i);
    else if (c === '"') i = skipDq(line, i);
    else if (c === "{") i = skipGroup(line, i, "{", "}");
    else if (c === "(") i = skipGroup(line, i, "(", ")");
    else if (c === "@" && line[i + 1] === "(") i = skipGroup(line, i + 1, "(", ")");
    else { while (i < line.length && !/[\s;})]/.test(line[i]!)) i++; }
    args.push({ raw: line.slice(start, i), start, end: i });
  }
  return { args, end: args.length ? args[args.length - 1]!.end : i };
}
const unSq = (raw: string) => raw.slice(1, -1).replace(/''/g, "'");
const unDq = (raw: string) => raw.slice(1, -1).replace(/""/g, '"');
const quoteAs = (q: "'" | '"', v: string) => (q === "'" ? `'${v.replace(/'/g, "''")}'` : `"${v.replace(/"/g, '""')}"`);
/** A colour edit as PowerShell: a variable of the program ($Dim) as it is, or a #rrggbb through ColorTranslator. */
export const colourCode = (c: string) => (c.startsWith("$") ? c : `([System.Drawing.ColorTranslator]::FromHtml('${c.replace(/'/g, "")}'))`);

/** The `{ … }` block that starts on line `from` (0-based): its last line. */
function blockEnd(lines: string[], from: number): number {
  let d = 0;
  for (let k = from; k < lines.length; k++) {
    const b = braceDelta(lines[k]!);
    d += b.delta;
    if (d <= 0 && (b.opens || b.closes || k > from)) return k;
    if (d <= 0) return k;
  }
  return lines.length - 1;
}

/** `$s.key` references (also through the functions the text calls) → the reader keys. */
function readsOf(text: string, fns: Record<string, string>, locals: Record<string, string>, depth = 0): string[] {
  const out = new Set<string>();
  for (const m of text.matchAll(/\$s\.(\w+)/g)) out.add(m[1]!);
  if (depth < 3) {
    for (const [name, body] of Object.entries(fns)) if (new RegExp(`(^|[\\s(])${name}(\\s|$)`).test(text)) for (const k of readsOf(body, {}, {}, depth + 1)) out.add(k);
    for (const m of text.matchAll(/\$(\w+)/g)) if (locals[m[1]!] && m[1] !== "s") for (const k of readsOf(locals[m[1]!]!, fns, locals, depth + 1)) out.add(k);
  }
  return [...out];
}

/** What an action does, in words, from its code. */
function wordsFor(raw: string): string {
  if (/Application\]::Exit/.test(raw)) return "Hides the icon and quits the tray";
  if (/notepad/i.test(raw)) return "Opens the job's log in Notepad";
  if (/explorer\.exe/i.test(raw)) return "Opens a folder in File Explorer";
  if (/wscript[^']*'[^']*'""[^']*'?,'open'/.test(raw) || /'open'/.test(raw)) return "Runs the Helper's launch.vbs with open (opens its dock)";
  if (/'start'/.test(raw)) return "Runs the Helper's launch.vbs with start (starts the Helper)";
  if (/ShowContextMenu/.test(raw)) return "Opens the menu";
  if (/Start-Process\s+(\$\S+)/.test(raw)) return `Opens ${raw.match(/Start-Process\s+(\$\S+)/)![1]}`;
  return "Runs: " + raw.replace(/\s+/g, " ").slice(0, 80);
}

/** Reads a tray program into its map. */
export function parseTray(source: string, file = "tray.ps1", program = "Tray"): ProgramMap {
  const lines = source.split(/\r?\n/);
  const L = (k: number) => lines[k] ?? "";
  // the NotifyIcon and the ContextMenuStrip
  let trayVar = "", menuVar = "";
  lines.forEach((l) => {
    const t = l.match(/^\s*\$(\w+)\s*=\s*New-Object\s+System\.Windows\.Forms\.NotifyIcon/); if (t) trayVar = t[1]!;
    const m = l.match(/^\s*\$(\w+)\s*=\s*New-Object\s+System\.Windows\.Forms\.ContextMenuStrip/); if (m) menuVar = m[1]!;
  });
  // functions (name → body text), and which of them add a menu item
  const fns: Record<string, string> = {};
  const adders = new Set<string>();
  lines.forEach((l, k) => {
    const f = l.match(/^\s*function\s+([\w-]+)/);
    if (!f) return;
    const end = blockEnd(lines, k);
    const body = lines.slice(k, end + 1).join("\n");
    fns[f[1]!] = body;
    if (menuVar && body.includes(`$${menuVar}.Items.Add(`) && /ToolStripMenuItem/.test(body)) adders.add(f[1]!);
  });
  // named colours ($Dim = FromArgb(...)) → css
  const colours: Record<string, string> = {};
  lines.forEach((l) => {
    const c = l.match(/^\s*\$(\w+)\s*=\s*\[System\.Drawing\.Color\]::FromArgb\((\d+),\s*(\d+),\s*(\d+)\)/);
    if (c) colours["$" + c[1]] = `rgb(${c[2]}, ${c[3]}, ${c[4]})`;
    const mf = l.match(/^\s*\$(\w+)\.ForeColor\s*=\s*\[System\.Drawing\.Color\]::FromArgb\((\d+),\s*(\d+),\s*(\d+)\)/);
    if (mf && mf[1] === menuVar) colours["$null"] = `rgb(${mf[2]}, ${mf[3]}, ${mf[4]})`;
  });

  // the region that builds the menu: after `$menu.Items.Clear()` to the end of its function, else first..last item
  const isItemLine = (l: string) => [...adders].some((a) => findWord(l, a) >= 0) || (menuVar !== "" && l.includes(`$${menuVar}.Items.Add(`));
  let from = lines.findIndex((l) => menuVar !== "" && l.includes(`$${menuVar}.Items.Clear()`)) + 1;
  let to: number;
  if (from > 0) {
    let fnStart = from - 1;
    while (fnStart > 0 && !/^\s*function\s/.test(L(fnStart))) fnStart--;
    to = blockEnd(lines, fnStart) - 1;
  } else {
    const hits = lines.map((l, k) => (isItemLine(l) && !/^\s*function\s/.test(l) && !Object.values(fns).some((b) => b.includes(l)) ? k : -1)).filter((k) => k >= 0);
    from = hits[0] ?? 0;
    to = hits[hits.length - 1] ?? -1;
  }

  // locals assigned in the region's function ($alive = …), for reads and for inlining into a moved action
  const locals: Record<string, string> = {};
  let scanFrom = from;
  while (scanFrom > 0 && !/^\s*function\s/.test(L(scanFrom))) scanFrom--;
  for (let k = scanFrom; k <= to; k++) { const a = L(k).match(/^\s*\$(\w+)\s*=\s*(.+)$/); if (a && !locals[a[1]!]) locals[a[1]!] = a[2]!; }

  // split the region into top-level blocks
  const blocks: MapBlock[] = [];
  const items: MapItem[] = [];
  const literals: Lit[] = [];
  let bn = 0, inN = 0;
  const lit = (raw: string, line: number, start: number): Lit => {
    const q = raw[0] as "'" | '"';
    const l: Lit = { id: `lit:${line + 1}:${start}`, quote: q, value: q === "'" ? unSq(raw) : unDq(raw), span: { line, start, end: start + raw.length }, line: line + 1 };
    literals.push(l);
    return l;
  };
  const addItem = (block: MapBlock, k: number, guard: string[]): MapItem | null => {
    const l = L(k);
    // Add-Item style
    for (const a of adders) {
      const col = findWord(l, a);
      if (col < 0) continue;
      const { args, end } = readArgs(l, col + a.length, 3);
      if (!args.length) return null;
      const [t_, act, colr] = args; const t = t_!;
      let label: Lit | null = null, labelVar: string | null = null;
      if (t.raw[0] === "'" || t.raw[0] === '"') label = lit(t.raw, k, t.start);
      else if (/^\$\w+$/.test(t.raw)) {
        labelVar = t.raw;
        for (let b = k - 1; b >= block.from; b--) {
          const m = L(b).match(new RegExp(`^(\\s*)\\$${t.raw.slice(1)}\\s*=\\s*(["'])`));
          if (m) { const st = L(b).indexOf(m[2]!, m[1]!.length); label = literals.find((x) => x.span.line === b && x.span.start === st) || lit(L(b).slice(st, skipDq(L(b), st)), b, st); break; }
        }
      }
      const it: MapItem = {
        id: `item:${++inN}`, block: block.id, line: k + 1, code: l.trim(), label, labelVar,
        action: act && act.raw !== "$null" ? { raw: act.raw, span: { line: k, start: act.start, end: act.end } } : null,
        color: colr ? { raw: colr.raw, span: { line: k, start: colr.start, end: colr.end } } : null,
        callSpan: { line: k, start: t.start, end },
        guard: [...guard], reads: [], kind: "item",
      };
      it.reads = readsOf((label ? label.value : "") + " " + (labelVar ? "" : ""), fns, locals);
      items.push(it); block.items.push(it.id);
      return it;
    }
    // $x = $menu.Items.Add('Text') style
    const m = menuVar ? l.match(new RegExp(`\\$${menuVar}\\.Items\\.Add\\((['"])`)) : null;
    if (m && !/'-'/.test(l)) {
      const st = l.indexOf(m[1]!, l.indexOf(".Items.Add("));
      const raw = l.slice(st, m[1] === "'" ? skipSq(l, st) : skipDq(l, st));
      const label = lit(raw, k, st);
      const v = l.match(/^\s*\$(\w+)\s*=/)?.[1] ?? null;
      let action: Arg | null = null;
      if (v) lines.forEach((cl, ck) => {
        const at = cl.indexOf(`$${v}.add_Click(`);
        if (at >= 0 && !action) {
          const s0 = at + `$${v}.add_Click(`.length;
          const rest = lines.slice(ck).join("\n");
          const e0 = skipGroup(rest, s0, "{", "}");
          const raw = rest.slice(s0, e0);
          const nl = raw.split("\n");
          action = { raw, span: { line: ck, start: s0, end: nl.length > 1 ? nl[nl.length - 1]!.length : e0, endLine: ck + nl.length - 1 } };
        }
      });
      const it: MapItem = { id: `item:${++inN}`, block: block.id, line: k + 1, code: l.trim(), label, labelVar: v ? "$" + v : null, action, color: null, callSpan: { line: k, start: st, end: st + raw.length }, guard: [...guard], reads: [], kind: "item" };
      items.push(it); block.items.push(it.id);
      return it;
    }
    if (findWord(l, "Add-Tree") >= 0) {
      const it: MapItem = { id: `item:${++inN}`, block: block.id, line: k + 1, code: l.trim(), label: null, labelVar: null, action: null, color: null, callSpan: { line: k, start: 0, end: 0 }, guard: [...guard], reads: readsOf(fns["Add-Tree"] || "", {}, {}), kind: "tree" };
      items.push(it); block.items.push(it.id);
      return it;
    }
    return null;
  };

  let pendingCode: number | null = null;
  for (let k = from; k <= to; k++) {
    const l = L(k);
    if (!l.trim() || /^\s*#/.test(l)) continue;
    const isSep = /ToolStripSeparator/.test(l) || (menuVar !== "" && l.includes(`$${menuVar}.Items.Add('-')`));
    const b = braceDelta(l);
    const end = b.delta > 0 ? blockEnd(lines, k) : k;
    const id = `block:${++bn}`;
    const head = l.trim();
    const block: MapBlock = { id, kind: "code", from: pendingCode ?? k, to: end, label: "", items: [], head };
    if (isSep) { block.kind = "sep"; block.label = "separator"; }
    else if (end > k || /^\s*(foreach|if|switch)\b/.test(l)) {
      // a loop, switch or if: walk its lines, keeping the conditions each item sits under
      const guard: string[] = [];
      const stack: (string | null)[] = [];
      let curCase: { when: string; items: string[] } | null = null;
      for (let g = k; g <= end; g++) {
        const gl = L(g);
        const bare = codeOnly(gl);
        const cond = bare.match(/^\s*(?:\}\s*)?(if\s*\(.*?\)|elseif\s*\(.*?\)|else)\s*\{/)?.[1]
          ?? bare.match(/\b(if\s*\((?:[^{}])*?\))\s*\{/)?.[1]
          ?? (g > k && block.cases ? gl.match(/^\s*('[^']*'|default)\s*\{/)?.[1] : undefined);
        if (g === k && /^\s*switch\b/.test(gl)) block.cases = [];
        if (block.cases && g > k) { const cs = gl.match(/^\s*('[^']*'|default)\s*\{/); if (cs) { curCase = { when: cs[1]!.replace(/'/g, ""), items: [] }; block.cases.push(curCase); } }
        const bd = braceDelta(gl);
        const before = block.items.length;
        const lead = ((gl.match(/^\s*(\}\s*)+/)?.[0] || "").match(/\}/g) || []).length;
        let lastPopped = "";
        for (let o = 0; o < lead && stack.length; o++) { const p = stack.pop(); if (p) lastPopped = guard.pop() || ""; }
        let g0 = g === k && /^\s*foreach\b/.test(gl) ? null : cond && !(g === k && /^\s*switch/.test(gl)) ? cond : null;
        if (g0 === "else") g0 = `else (not ${lastPopped})`;
        const real = !!g0 && !/^'|^default/.test(g0);
        addItem(block, g, real ? [...guard, g0!] : guard);
        if (curCase && block.items.length > before) curCase.items.push(block.items[block.items.length - 1]!);
        const net = bd.opens - (bd.closes - lead);
        if (net > 0) { for (let o = 0; o < net - 1; o++) stack.push(null); stack.push(real ? g0 : null); if (real) guard.push(g0!); }
        else for (let o = 0; o < -net && stack.length; o++) { if (stack.pop()) guard.pop(); }
      }
      block.kind = block.items.length ? "group" : "code";
      const fe = l.match(/^\s*foreach\s*\(\s*\$(\w+)\s+in\s+(.+?)\)\s*\{/);
      const sw = l.match(/^\s*switch\s*\((.+?)\)\s*\{/);
      block.label = fe ? `each ${fe[2]!.trim()}` : sw ? `one of, by ${sw[1]!.trim()}` : l.trim().replace(/\{.*$/, "").trim();
    } else if (addItem(block, k, [])) {
      block.kind = "item";
      const it = items[items.length - 1]!;
      block.label = it.label ? it.label.value : it.labelVar || "item";
    }
    if (block.kind === "code") { pendingCode = pendingCode ?? k; k = end; bn--; continue; }
    pendingCode = null;
    blocks.push(block);
    k = end;
  }

  // sections: split at separators; the name is the first item's leading capital words, else its first words
  const sections: Section[] = [];
  let cur: Section | null = null;
  for (const b of blocks) {
    if (b.kind === "sep") { cur = null; sections.push({ name: "", blocks: [b.id] }); continue; }
    if (!cur) { cur = { name: "", blocks: [] }; sections.push(cur); }
    cur.blocks.push(b.id);
    if (!cur.name) {
      const first = items.find((i) => i.id === b.items[0]);
      const t = (first?.label?.value || b.label).replace(/\$\([^)]*\)|\$\w+(\.\w+)*/g, "").trim();
      const caps = t.match(/^[A-Z][A-Z ]{2,}(?=\s|$)/)?.[0]?.trim();
      const head = t.split(/[:·(]/)[0]!.trim();
      cur.name = caps || (head.length <= 32 ? head : head.split(/\s+/).slice(0, 3).join(" "));
    }
  }
  // separators belong to the section before them (shown as its last line)
  const merged: Section[] = [];
  for (const s of sections) { if (!s.name && merged.length) merged[merged.length - 1]!.blocks.push(...s.blocks); else merged.push(s); }

  // reads per item: its label, its guards, the loop it is in
  for (const it of items) {
    const blk = blocks.find((b) => b.id === it.block)!;
    const loop = blk.kind === "group" ? blk.head : "";
    it.reads = [...new Set([...it.reads, ...readsOf((it.label?.value || "") + " " + it.guard.join(" ") + " " + loop, fns, locals)])];
  }

  // the reader: `$out.<key> = …` (and the line that fed a variable it uses)
  const sources: DataSource[] = [];
  const rStart = lines.findIndex((l) => /^\s*\$\w+\s*=\s*\{\s*$/.test(l) && lines.slice(lines.indexOf(l)).join("\n").includes("$out"));
  if (rStart >= 0) {
    const rEnd = blockEnd(lines, rStart);
    const rLocals: Record<string, number> = {};
    for (let k = rStart; k <= rEnd; k++) {
      const l = L(k);
      const a = l.match(/^\s*\$(\w+)\s*=/); if (a && a[1] !== "out") rLocals[a[1]!] = k;
      for (const m of l.matchAll(/\$out\.(\w+)\s*=(?!=)/g)) {
        const key = m[1]!;
        let s = sources.find((x) => x.key === key);
        if (!s) { s = { key, lines: [], code: "" }; sources.push(s); }
        // the lines that fed this one, followed back through the reader's own variables
        const feed: number[] = [];
        const walk = (text: string, self: number, depth: number) => {
          for (const v of text.matchAll(/\$(\w+)/g)) {
            const at = rLocals[v[1]!];
            if (at === undefined || at === self || feed.includes(at) || depth > 3) continue;
            feed.unshift(at);
            walk(L(at).replace(/^\s*\$\w+\s*=/, ""), at, depth + 1);
          }
        };
        walk(l.replace(/\$out\.\w+\s*=/g, ""), k, 0);
        for (const f of [...feed.sort((x, y) => x - y), k]) if (!s.lines.includes(f + 1)) { s.lines.push(f + 1); s.code += (s.code ? "\n" : "") + L(f).trim(); }
      }
    }
  }

  // actions: every distinct click action
  const actions: Action[] = [];
  for (const it of items) {
    if (!it.action) continue;
    const raw = it.action.raw;
    if (actions.some((a) => a.raw === raw)) continue;
    const blk = blocks.find((b) => b.id === it.block)!;
    const loopVar = blk.kind === "group" ? blk.head.match(/foreach\s*\(\s*\$(\w+)/)?.[1] : null;
    const usesLoop = !!loopVar && (new RegExp(`\\$${loopVar}\\b`).test(raw) || Object.keys(locals).some((v) => new RegExp(`\\$${v}\\b`).test(raw) && blk.from <= (lines.findIndex((x, xi) => xi >= blk.from && new RegExp(`^\\s*\\$${v}\\s*=`).test(x))) && lines.findIndex((x, xi) => xi >= blk.from && new RegExp(`^\\s*\\$${v}\\s*=`).test(x)) <= blk.to));
    actions.push({ id: `act:${it.id}`, name: it.label?.value.replace(/\$\([^)]*\)/g, "…").trim() || it.labelVar || it.id, raw, line: it.line, words: wordsFor(raw), scope: usesLoop ? blk.id : null, needsState: /\$s\b|\$launch\b/.test(raw) });
  }

  // tray inputs and outputs
  const inputs: TrayInput[] = [];
  const outputs: TrayOutput[] = [];
  lines.forEach((l, k) => {
    if (!trayVar) return;
    const ev = l.match(new RegExp(`\\$${trayVar}\\.add_(MouseClick|DoubleClick|Click)\\(`));
    if (ev) {
      const s0 = l.indexOf(`add_${ev[1]}(`) + `add_${ev[1]}(`.length;
      const e0 = skipGroup(l, s0, "{", "}");
      const raw = l.slice(s0, e0);
      const ia: TrayInput = { id: `in:${ev[1]!.toLowerCase()}`, event: ev[1]! === "MouseClick" && /'Left'/.test(raw) ? "Left click" : ev[1]! === "DoubleClick" ? "Double click" : ev[1]!, line: k + 1, code: l.trim(), does: wordsFor(raw), span: { line: k, start: s0, end: e0 }, action: null };
      const known = actions.find((a) => a.raw === raw);
      if (known) ia.action = known.id;
      else { const id = `act:${ia.id}`; actions.unshift({ id, name: ia.does, raw, line: k + 1, words: ia.does, scope: "input", needsState: false }); ia.action = id; }
      inputs.push(ia);
    }
    if (new RegExp(`\\$${trayVar}\\.ContextMenuStrip\\s*=`).test(l)) inputs.push({ id: "in:right", event: "Right click", line: k + 1, code: l.trim(), does: "Opens the menu (Windows does this for a ContextMenuStrip)", span: null, action: null });
    const tip = l.match(new RegExp(`^\\s*\\$${trayVar}\\.Text\\s*=\\s*(.+)$`));
    if (tip && /^\$/.test(tip[1]!) && !inputs.some((x) => x.id === "in:hover")) inputs.push({ id: "in:hover", event: "Hover", line: k + 1, code: l.trim(), does: "Shows the tooltip", span: null, action: null });
    const bal = l.match(new RegExp(`\\$${trayVar}\\.ShowBalloonTip\\(\\s*\\d+\\s*,\\s*(['"])`));
    if (bal) {
      const st = l.indexOf(bal[1]!, l.indexOf("ShowBalloonTip("));
      const lt = lit(l.slice(st, bal[1] === "'" ? skipSq(l, st) : skipDq(l, st)), k, st);
      outputs.push({ id: `out:balloon:${k + 1}`, what: `Balloon "${lt.value}"`, line: k + 1, code: l.trim(), literals: [lt.id] });
    }
    const tv = l.match(/^\s*\$tip\s*=\s*(")/);
    if (tv) { const st = l.indexOf('"'); const lt = lit(l.slice(st, skipDq(l, st)), k, st); outputs.push({ id: "out:tooltip", what: "Tooltip", line: k + 1, code: l.trim(), literals: [lt.id] }); }
    if (/^\s*function\s+Draw-Icon\b/.test(l)) outputs.push({ id: "out:icon", what: "The icon (number running, colour, CPU bar)", line: k + 1, code: l.trim(), literals: [] });
    const ini = l.match(new RegExp(`^\\s*\\$${trayVar}\\.Text\\s*=\\s*(['"])`));
    if (ini) { const st = l.indexOf(ini[1]!); const lt = lit(l.slice(st, ini[1]! === "'" ? skipSq(l, st) : skipDq(l, st)), k, st); outputs.push({ id: `out:text:${k + 1}`, what: `Tooltip while ${/reading|starting/.test(lt.value) ? "starting" : "set"}`, line: k + 1, code: l.trim(), literals: [lt.id] }); }
  });

  return { program, file, lineCount: lines.length, menuVar, trayVar, region: { from: from + 1, to: to + 1 }, colours, blocks, sections: merged, items, literals, sources, actions, inputs, outputs };
}

/** The action's code as it can run anywhere in the menu function: locals it uses are written out in place. */
function portable(map: ProgramMap, source: string, a: Action): string {
  let raw = a.raw;
  const lines = source.split(/\r?\n/);
  for (let pass = 0; pass < 2; pass++) {
    raw = raw.replace(/\$(\w+)\b/g, (whole, v: string) => {
      if (["s", "Root", "Node", "tray", "menu", "null", "true", "false", "env"].includes(v) || v === map.trayVar || v === map.menuVar) return whole;
      const def = lines.slice(map.region.from - 1, map.region.to).map((l) => l.match(new RegExp(`^\\s*\\$${v}\\s*=\\s*(.+)$`))).find(Boolean);
      return def ? `$(${def[1]!.trim()})` : whole;
    });
  }
  return raw;
}

/** Writes the program back: the source as it is, with the edited spans replaced and the blocks in the map's order. */
export function exportPs1(source: string, map: ProgramMap, edits: MapEdits = {}): string {
  const eol = source.includes("\r\n") ? "\r\n" : "\n";
  const lines = source.split(/\r?\n/);
  // span replacements per line
  const reps: { line: number; start: number; end: number; endLine?: number; text: string }[] = [];
  const litOf = (id: string) => map.literals.find((l) => l.id === id);
  for (const [id, v] of Object.entries(edits.literals || {})) {
    const l = litOf(id);
    if (l && v !== l.value) reps.push({ ...l.span, text: quoteAs(l.quote, v) });
  }
  for (const [id, e] of Object.entries(edits.items || {})) {
    const it = map.items.find((i) => i.id === id);
    if (!it || it.kind !== "item") continue;
    if (e.label !== undefined && it.label && e.label !== it.label.value && !(edits.literals || {})[it.label.id]) reps.push({ ...it.label.span, text: quoteAs(it.label.quote, e.label) });
    const actEdit = e.action !== undefined ? map.actions.find((a) => a.id === e.action) : undefined;
    const newAct = e.action === "none" ? "$null" : actEdit && actEdit.raw !== it.action?.raw ? portable(map, source, actEdit) : null;
    const newCol = e.color !== undefined && e.color !== (it.color?.raw ?? "") ? (e.color === "" ? "" : colourCode(e.color)) : null;
    if (newAct === null && newCol === null) continue;
    if (map.menuVar && it.code.includes(`$${map.menuVar}.Items.Add(`)) {
      // `$x = $menu.Items.Add('…')`: the click lives in `$x.add_Click({ … })`; a colour is one more statement
      if (newAct !== null && it.action) reps.push({ ...it.action.span, text: newAct === "$null" ? "{ }" : newAct.startsWith("{") ? newAct : `{ & ${newAct} }` });
      if (newCol && it.labelVar) { const ln = it.line - 1; reps.push({ line: ln, start: lines[ln]!.length, end: lines[ln]!.length, text: `; ${it.labelVar}.ForeColor = ${newCol}` }); }
      continue;
    }
    // Add-Item <text> <action> <colour>: rewrite the arguments after the label
    const labelArgEnd = it.labelVar ? it.callSpan.start + it.labelVar.length : it.label!.span.end;
    const act = newAct ?? (it.action ? it.action.raw : "$null");
    const col = newCol ?? (it.color ? it.color.raw : "");
    reps.push({ line: it.callSpan.line, start: labelArgEnd, end: it.callSpan.end, text: ` ${act}${col ? " " + col : ""}` });
  }
  for (const [id, actId] of Object.entries(edits.inputs || {})) {
    const inp = map.inputs.find((i) => i.id === id);
    const a = map.actions.find((x) => x.id === actId);
    if (!inp || !inp.span || !a || a.id === inp.action) continue;
    const body = a.raw.startsWith("{") ? `& ${portable(map, source, a)}` : `& ${portable(map, source, a)}`;
    reps.push({ ...inp.span, text: inp.event === "Left click" ? `{ param($sender, $e) if ($e.Button -eq 'Left') { ${body} } }` : `{ ${body} }` });
  }
  // block order: the region's blocks in the edited order (the gaps between them stay in place), as a line permutation
  const perm: number[] = [];
  const known = editedOrder(map, edits);
  let cursor = 0;
  map.blocks.forEach((slot, i) => {
    for (let k = cursor; k < slot.from; k++) perm.push(k);
    for (let k = known[i]!.from; k <= known[i]!.to; k++) perm.push(k);
    cursor = slot.to + 1;
  });
  for (let k = cursor; k < lines.length; k++) perm.push(k);
  const at = new Array<number>(lines.length);
  perm.forEach((orig, i) => { at[orig] = i; });
  const out = perm.map((k) => lines[k]);
  // edits from the last to the first, each at its line's new place (a span over several lines lies outside the region)
  reps.sort((a, b) => at[b.line]! - at[a.line]! || b.start - a.start);
  for (const r of reps) {
    const li = at[r.line]!;
    const endLi = r.endLine !== undefined ? at[r.endLine]! : li;
    const head = out[li]!.slice(0, r.start);
    const tail = out[endLi]!.slice(r.end);
    out.splice(li, endLi - li + 1, head + r.text + tail);
  }
  return out.join(eol);
}

/** The menu as it will read after the edits (labels, colours, actions and order), for the Builder and the tests. */
export function editedOrder(map: ProgramMap, edits: MapEdits = {}): MapBlock[] {
  const byId = new Map(map.blocks.map((b) => [b.id, b]));
  const ids = (edits.order || []).filter((id) => byId.has(id));
  for (const b of map.blocks) if (!ids.includes(b.id)) ids.push(b.id);
  return ids.map((id) => byId.get(id)!);
}
