/**
 * MIRROR for any app: reads another program's screen layout (JSON from a till, kiosk or menu, or a menu tree written as
 * indented lines) into a map of its screens, buttons, actions and outputs, and writes it back with J's edits.
 *
 *   - 1 to 1: the JSON reader keeps where every value sits in the file. With no edits the export is the same file byte for
 *     byte; an edit rewrites only that value (or adds one key) and everything else, spacing and unknown fields included, stays.
 *   - `press` is what a button does. The exported HTML page and PowerShell window carry the same rules (externalExport.ts).
 *   - The file is someone else's: it is only ever data. Nothing in it is run, and a link opens only if it is http(s), mail or phone.
 *
 * No imports, so node runs it directly.
 */

/* ── JSON, with positions ── */
export type JNode =
  | { t: "obj"; start: number; end: number; members: { key: string; keyStart: number; keyEnd: number; value: JNode }[] }
  | { t: "arr"; start: number; end: number; items: JNode[] }
  | { t: "val"; start: number; end: number; value: string | number | boolean | null };
const MAX_CHARS = 3_000_000, MAX_DEPTH = 120, MAX_NODES = 5000;

export function readJson(src: string): JNode {
  let i = 0;
  const fail = (what: string): never => {
    const before = src.slice(0, i).split("\n");
    throw new Error(`${what} on line ${before.length}, column ${before.at(-1)!.length + 1}`);
  };
  const space = () => { while (i < src.length && " \t\r\n".includes(src[i]!)) i++; };
  const text = (): string => {
    const from = i++;
    while (i < src.length && src[i] !== '"') { if (src[i] === "\n") fail("A text is not closed"); i += src[i] === "\\" ? 2 : 1; }
    if (i >= src.length) fail("A text is not closed");
    i++;
    try { return JSON.parse(src.slice(from, i)) as string; } catch { return fail("A text cannot be read"); }
  };
  const value = (depth: number): JNode => {
    if (depth > MAX_DEPTH) fail("Nested too deep");
    space();
    const start = i, c = src[i];
    if (c === "{") {
      const members: Extract<JNode, { t: "obj" }>["members"] = [];
      i++; space();
      if (src[i] === "}") { i++; return { t: "obj", start, end: i, members }; }
      for (;;) {
        space(); if (src[i] !== '"') fail("Expected a name in quotes");
        const keyStart = i, key = text(), keyEnd = i;
        space(); if (src[i] !== ":") fail("Expected a colon"); i++;
        members.push({ key, keyStart, keyEnd, value: value(depth + 1) });
        space(); if (src[i] === ",") { i++; continue; }
        if (src[i] === "}") { i++; return { t: "obj", start, end: i, members }; }
        fail("Expected a comma or }");
      }
    }
    if (c === "[") {
      const items: JNode[] = [];
      i++; space();
      if (src[i] === "]") { i++; return { t: "arr", start, end: i, items }; }
      for (;;) {
        items.push(value(depth + 1));
        space(); if (src[i] === ",") { i++; continue; }
        if (src[i] === "]") { i++; return { t: "arr", start, end: i, items }; }
        fail("Expected a comma or ]");
      }
    }
    if (c === '"') { const v = text(); return { t: "val", start, end: i, value: v }; }
    const word = /^(?:true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)/.exec(src.slice(i, i + 64))?.[0];
    if (!word) return fail("Expected a value");
    i += word.length;
    return { t: "val", start, end: i, value: JSON.parse(word) as number | boolean | null };
  };
  if (src.charCodeAt(0) === 0xfeff) i = 1;
  const root = value(0);
  space();
  if (i < src.length) fail("Something is left over after the end");
  return root;
}

/* ── the map ── */
export const ACTIONS = {
  none: { name: "Nothing", target: "", output: "none" },
  add_item: { name: "Add to the order", target: "", output: "order" },
  navigate: { name: "Go to a screen", target: "Screen", output: "screen" },
  back: { name: "Go back", target: "", output: "screen" },
  set_value: { name: "Switch on or off", target: "Value name", output: "value" },
  message: { name: "Show a message", target: "Message", output: "message" },
  clear: { name: "Clear the order", target: "", output: "order" },
  remove_last: { name: "Take off the last item", target: "", output: "order" },
  pay: { name: "Take payment", target: "Method", output: "receipt" },
  print: { name: "Print the order", target: "", output: "receipt" },
  open_url: { name: "Open a link", target: "Address", output: "browser" },
  run: { name: "Send a command", target: "Command", output: "command" },
} as const;
export type ActionType = keyof typeof ACTIONS;
export const OUTPUTS = { none: "Nowhere", order: "The order", screen: "The screen", value: "A saved value", message: "A message", receipt: "The receipt", browser: "The browser", command: "The command list" } as const;
export type OutputId = keyof typeof OUTPUTS;
export type ExtAction = { type: ActionType; target: string; output: OutputId };
export type ExtKind = "screen" | "button" | "toggle" | "label";
export type ExtNode = {
  id: string; kind: ExtKind; label: string; parent: string | null; children: string[];
  price: number | null; colour: string; key: string; action: ExtAction; hidden: boolean;
  /** x, y, width, height as parts of the screen (0 to 1), when the file says where things go. */
  rect: [number, number, number, number] | null;
  /** Line in the file it came from. */
  line: number;
};
type Src = { node: JNode; keyed: { start: number; end: number } | null; fields: Partial<Record<"label" | "price" | "colour" | "key" | "action" | "target" | "output" | "hidden", string>>; list: JNode | null };
export type ExtMap = { name: string; format: "json" | "tree"; root: string; order: string[]; nodes: Record<string, ExtNode>; source: string; src: Record<string, Src>; json: JNode | null };
export type NodeEdit = { label?: string; price?: number | null; colour?: string; key?: string; action?: ExtAction; hidden?: boolean };
export type ExtEdits = { nodes?: Record<string, NodeEdit>; order?: Record<string, string[]> };

const LABEL = ["label", "name", "title", "text", "caption", "displayName", "display_name", "description"];
const KIDS = ["children", "items", "buttons", "screens", "pages", "menus", "menu", "categories", "products", "sections", "groups", "tabs", "widgets", "controls", "nodes", "entries", "options", "modifiers", "rows", "columns", "elements", "submenu", "keys"];
const ACTION = ["action", "onClick", "onPress", "onclick", "onTap", "command", "cmd", "handler", "event", "href", "url", "link", "goto", "navigate", "navigateTo"];
const PRICE = ["price", "amount", "cost", "unitPrice", "unit_price"], COLOUR = ["color", "colour", "background", "backgroundColor", "bg", "buttonColor"], KEY = ["hotkey", "shortcut", "accelerator"];
const TARGET = ["target", "to", "screen", "value", "url", "href", "command", "message", "method", "name"];
const own = (o: Extract<JNode, { t: "obj" }>, names: string[]) => { for (const n of names) { const m = o.members.find((x) => x.key === n); if (m) return m; } return undefined; };
const scalar = (n: JNode | undefined) => (n?.t === "val" ? n.value : undefined);
const said = (n: JNode | undefined) => { const v = scalar(n); return typeof v === "string" ? v : typeof v === "number" ? String(v) : ""; };

/** Only a plain colour gets through: it ends up in a style. */
export const safeColour = (v: unknown): string => (typeof v === "string" && /^(#(?:[0-9a-f]{3}|[0-9a-f]{6})|[a-z]{3,20}|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\))$/i.test(v.trim()) ? v.trim() : "");
export const safeUrl = (v: string): string => (/^(https?:\/\/[^\s"'<>]+|mailto:[^\s"'<>]+|tel:[+\d() -]+)$/i.test(v.trim()) ? v.trim() : "");
export function readPrice(v: unknown): number | null {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(/-?\d+(?:[.,]\d{1,2})?(?!\d)/.exec(v.replace(/(\d)[, ](?=\d{3}\b)/g, "$1"))?.[0]?.replace(",", ".") ?? NaN) : NaN;
  return Number.isFinite(n) && Math.abs(n) < 1e7 ? Math.round(n * 100) / 100 : null;
}

const WORDS: [RegExp, ActionType][] = [
  [/^(add|add_?item|add_?to_?(order|cart|basket)|item|sell|order_?item|ring_?up)$/, "add_item"], [/^(navigate|navigate_?to|goto|go_?to|go|open_?(screen|page|menu)|show_?(screen|page)|screen|page|submenu)$/, "navigate"],
  [/^(back|go_?back|return|previous|close)$/, "back"], [/^(toggle|set|set_?value|switch)$/, "set_value"], [/^(message|alert|toast|show_?message|notify)$/, "message"],
  [/^(clear|clear_?(order|cart)|void|void_?(order|sale)|cancel|cancel_?order|new_?order|reset)$/, "clear"], [/^(remove_?last|undo|void_?(item|last|line)|delete_?last|backspace)$/, "remove_last"],
  [/^(pay|payment|checkout|tender|charge|cash|card|pay_?(cash|card))$/, "pay"], [/^(print|receipt|print_?(receipt|order|bill)|bill)$/, "print"], [/^(open_?(url|link)|url|link|href|browse)$/, "open_url"],
  [/^(none|noop|no_?op|nothing)$/, "none"], [/^(run|command|cmd|exec|send|send_?command)$/, "run"],
];
const wordType = (w: string): ActionType | null => { const k = w.trim().replace(/([a-z])([A-Z])/g, "$1_$2").replace(/[\s-]+/g, "_").toLowerCase(); return WORDS.find(([re]) => re.test(k))?.[1] ?? null; };
const act = (type: ActionType, target = "", output?: string): ExtAction => ({ type, target, output: output && Object.hasOwn(OUTPUTS, output) ? output as OutputId : ACTIONS[type].output });
/** An action written as one text: `add_item`, `goto:drinks`, `pay(card)`, a link, or a command of the app's own. */
export function readAction(text: string): ExtAction {
  const t = text.trim();
  if (!t) return act("none");
  if (safeUrl(t)) return act("open_url", t);
  const m = /^([\w -]+?)\s*(?::|=|\(|\s)\s*["']?(.*?)["']?\)?;?$/.exec(t), type = wordType(t) ?? (m && wordType(m[1]!));
  if (!type) return act("run", t);
  const target = wordType(t) ? (/^(cash|card)$/i.test(t) ? t.toLowerCase() : "") : m![2]!.trim();
  return act(type, target);
}
const writeAction = (a: ExtAction) => (a.type === "open_url" ? a.target : a.type === "run" && !wordType(a.target.split(/[:=( ]/)[0]!) ? a.target : a.target ? `${a.type}:${a.target}` : a.type);

function rectsFrom(list: { id: string; n: JNode }[], canvas: { w: number; h: number } | null): Record<string, [number, number, number, number]> {
  const raw = list.map(({ id, n }) => {
    if (n.t !== "obj") return null;
    const num = (names: string[], from = n) => { const v = scalar(own(from, names)?.value); return typeof v === "number" ? v : undefined; };
    const r = own(n, ["rect", "bounds", "frame", "position"])?.value;
    let x: number | undefined, y: number | undefined, w: number | undefined, h: number | undefined;
    if (r?.t === "arr" && r.items.length === 4) [x, y, w, h] = r.items.map((v) => scalar(v)).map((v) => (typeof v === "number" ? v : undefined));
    else { const o = r?.t === "obj" ? r : n; x = num(["x", "left", "col", "column"], o); y = num(["y", "top", "row"], o); const cell = x === num(["col", "column"], o); w = num(["w", "width", "colSpan", "colspan"], o) ?? (cell ? 1 : undefined); h = num(["h", "height", "rowSpan", "rowspan"], o) ?? (cell ? 1 : undefined); }
    return [x, y, w, h].every((v) => typeof v === "number" && Number.isFinite(v)) && w! > 0 && h! > 0 ? { id, r: [x!, y!, w!, h!] as [number, number, number, number] } : null;
  });
  if (!raw.length || raw.some((x) => !x)) return {};
  const ok = raw as { id: string; r: [number, number, number, number] }[];
  const unit = ok.every(({ r }) => r[0] + r[2] <= 1.001 && r[1] + r[3] <= 1.001 && r[0] >= 0 && r[1] >= 0);
  const x0 = unit || canvas ? 0 : Math.min(...ok.map(({ r }) => r[0])), y0 = unit || canvas ? 0 : Math.min(...ok.map(({ r }) => r[1]));
  const W = unit ? 1 : canvas?.w ?? Math.max(...ok.map(({ r }) => r[0] + r[2])) - x0, H = unit ? 1 : canvas?.h ?? Math.max(...ok.map(({ r }) => r[1] + r[3])) - y0;
  const c = (v: number) => Math.max(0, Math.min(1, v));
  return Object.fromEntries(ok.map(({ id, r }) => [id, [c((r[0] - x0) / W), c((r[1] - y0) / H), c(r[2] / W), c(r[3] / H)]]));
}

function mapJson(source: string): ExtMap {
  const json = readJson(source), nodes: Record<string, ExtNode> = {}, src: Record<string, Src> = {}, order: string[] = [], byName = new Map<string, string>();
  const starts = [0]; for (let i = source.indexOf("\n"); i >= 0; i = source.indexOf("\n", i + 1)) starts.push(i + 1);
  const lineAt = (p: number) => { let a = 0, b = starts.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (starts[m]! <= p) a = m; else b = m - 1; } return a + 1; };
  const pointer = (k: string | number) => "/" + String(k).replace(/~/g, "~0").replace(/\//g, "~1");
  /** The lists of things inside one value: named lists first, else every value that looks like a thing (a menu tree keyed by name). */
  const inside = (n: JNode, path: string, keyed = false, top = false): { list: JNode | null; kids: { id: string; n: JNode; key: { text: string; start: number; end: number } | null }[] } => {
    if (n.t === "arr") return { list: n, kids: n.items.map((v, i) => ({ id: path + pointer(i), n: v, key: null })) };
    if (n.t !== "obj") return { list: null, kids: [] };
    const named = n.members.filter((m) => KIDS.includes(m.key) && m.value.t !== "val");
    if (named.length && !keyed) {
      const got = named.map((m) => inside(m.value, path + pointer(m.key), m.value.t === "obj" && !own(m.value, LABEL)));
      return { list: got.length === 1 ? got[0]!.list : null, kids: got.flatMap((g) => g.kids) };
    }
    if (own(n, LABEL) && !keyed) return { list: null, kids: [] };
    const known = new Set([...ACTION, ...PRICE, ...COLOUR, ...KEY, ...TARGET, "id", "type", "kind", "canvas", "schema", "version", "meta", "settings", "theme", "style", "rect", "currency"]);
    return { list: null, kids: n.members.filter((m) => ((keyed && !top) || !known.has(m.key)) && (m.value.t !== "val" || typeof m.value.value === "string" || (keyed && typeof m.value.value === "number"))).map((m) => ({ id: path + pointer(m.key), n: m.value, key: { text: m.key, start: m.keyStart, end: m.keyEnd } })) };
  };
  const visit = (n: JNode, id: string, parent: string | null, key: { text: string; start: number; end: number } | null, loose: boolean) => {
    if (order.length >= MAX_NODES) throw new Error(`More than ${MAX_NODES} buttons and screens`);
    const fields: Src["fields"] = {};
    const node: ExtNode = { id, kind: "button", label: "", parent, children: [], price: null, colour: "", key: "", action: act("none"), hidden: false, rect: null, line: lineAt(key?.start ?? n.start) };
    order.push(id); nodes[id] = node;
    let list: JNode | null = null, hasAction = false;
    if (n.t === "val") {
      /* "Open": "file.open" is a button named by its key; a bare text in a list is a button named by itself */
      if (key) { node.label = key.text; if (typeof n.value === "number") node.price = readPrice(n.value); else { node.action = readAction(said(n)); hasAction = true; } }
      else node.label = said(n);
    } else {
      if (n.t === "obj") {
        const take = (names: string[], f: keyof Src["fields"]) => { const m = own(n, names); if (m && m.value.t === "val") { fields[f] = m.key; return m.value.value; } return undefined; };
        const l = take(LABEL, "label");
        node.label = l === undefined || l === null ? "" : String(l);
        node.price = readPrice(take(PRICE, "price"));
        node.colour = safeColour(take(COLOUR, "colour"));
        const style = own(n, ["style"])?.value; if (!node.colour && style?.t === "obj") node.colour = safeColour(scalar(own(style, COLOUR)?.value));
        node.key = String(take(KEY, "key") ?? "").slice(0, 40);
        node.hidden = take(["hidden"], "hidden") === true;
        const a = own(n, ACTION);
        if (a) {
          fields.action = a.key; hasAction = true;
          if (a.value.t === "obj") {
            const type = said(own(a.value, ["type", "kind", "action", "name"])?.value), t = own(a.value, TARGET.filter((k) => k !== "name" || !!own(a.value as Extract<JNode, { t: "obj" }>, ["type", "kind", "action"]))), out = said(own(a.value, ["output"])?.value);
            const known = wordType(type);
            node.action = known ? act(known, said(t?.value), out) : act("run", type || said(t?.value), out);
          } else if (a.value.t === "val" && a.value.value !== null) {
            const v = said(a.value), t = said(own(n, ["target", "to", "value", "message"])?.value);
            node.action = /^(goto|navigate|navigateTo)$/.test(a.key) ? act("navigate", v) : readAction(v);
            if (t && !node.action.target) { node.action.target = t; fields.target = own(n, ["target", "to", "value", "message"])!.key; }
            const o = own(n, ["output"]); if (o) { node.action = act(node.action.type, node.action.target, said(o.value)); }
          } else hasAction = false;
        }
        const type = said(own(n, ["type", "kind"])?.value).toLowerCase();
        if (/^(label|text|heading|title|display|image|separator|spacer|panel|portrait|progress)$/.test(type)) node.kind = "label";
        if (/^(toggle|switch|checkbox)$/.test(type)) { node.kind = "toggle"; if (!hasAction) node.action = act("set_value", said(own(n, ["id"])?.value) || node.label); }
      }
      const got = inside(n, id, loose && n.t === "obj" && !own(n, LABEL) && !own(n, ACTION) && !KIDS.some((k) => own(n, [k])), parent === null);
      list = got.list;
      if (!node.label) node.label = key ? key.text : "";
      for (const k of got.kids) { node.children.push(k.id); visit(k.n, k.id, id, k.key, loose || !!k.key); }
      if (node.children.length) node.kind = "screen";
      if (!node.label) node.label = parent === null ? "Main screen" : node.kind === "screen" ? `Screen ${order.length}` : `Button ${order.length}`;
      const canvas = n.t === "obj" ? own(n, ["canvas", "size"])?.value : undefined, w = canvas?.t === "obj" ? scalar(own(canvas, ["width", "w"])?.value) : undefined, h = canvas?.t === "obj" ? scalar(own(canvas, ["height", "h"])?.value) : undefined;
      const rects = rectsFrom(got.kids, typeof w === "number" && typeof h === "number" && w > 0 && h > 0 ? { w, h } : null);
      for (const [k, r] of Object.entries(rects)) nodes[k]!.rect = r;
    }
    if (!hasAction && node.kind === "screen" && parent !== null) node.action = act("navigate", id);
    else if (!hasAction && node.kind === "button" && node.price !== null) node.action = act("add_item");
    src[id] = { node: n, keyed: key ? { start: key.start, end: key.end } : null, fields, list };
    const names = [n.t === "obj" ? said(own(n, ["id"])?.value) : "", node.label];
    for (const x of names) if (x && !byName.has(x.toLowerCase()) && (node.kind === "screen" || x === names[0])) byName.set(x.toLowerCase(), id);
  };
  visit(json, "", null, null, json.t === "obj" && !own(json, LABEL) && !KIDS.some((k) => own(json, [k])));
  /* "goto: drinks" names a screen by its own id or its label: keep it as that screen's place in the file */
  for (const n of Object.values(nodes)) if (n.action.type === "navigate" && !nodes[n.action.target]) n.action.target = byName.get(n.action.target.toLowerCase()) ?? n.action.target;
  return { name: nodes[""]!.label, format: "json", root: "", order, nodes, source, src, json };
}

/** A menu tree as indented lines: `Cola $2.50 -> add_item [Ctrl+C] {#c0392b}`. */
function mapTree(source: string): ExtMap {
  const nodes: Record<string, ExtNode> = {}, order: string[] = [""], stack: { id: string; depth: number }[] = [{ id: "", depth: -1 }];
  nodes[""] = { id: "", kind: "screen", label: "Main screen", parent: null, children: [], price: null, colour: "", key: "", action: act("none"), hidden: false, rect: null, line: 1 };
  source.split(/\r?\n/).forEach((line, i) => {
    const m = /^([\s│|├└─┬┼+`]*)(?:[-*•>]\s+)?(.*)$/.exec(line.replace(/\t/g, "    ").replace(/^(\s*)(?:\|--|\+--|`--|\\--)/, "$1    ")), body = m?.[2]?.trim();
    if (!body || /^(#|\/\/)/.test(body)) return;
    if (order.length > MAX_NODES) throw new Error(`More than ${MAX_NODES} buttons and screens`);
    const depth = m![1]!.length;
    while (stack.length > 1 && stack.at(-1)!.depth >= depth) stack.pop();
    const parent = nodes[stack.at(-1)!.id]!;
    let rest = body, colour = "", key = "", action: ExtAction | null = null;
    const pull = (re: RegExp) => { const x = re.exec(rest); if (x) rest = (rest.slice(0, x.index) + rest.slice(x.index + x[0].length)).trim(); return x; };
    const arrow = pull(/\s*(?:->|=>|→)\s*(.+)$/);
    let tail = arrow?.[1] ?? "";
    const c = /\s*\{([^}]+)\}/.exec(tail) ?? pull(/\s*\{([^}]+)\}/); if (c) { colour = safeColour(c[1]); tail = tail.replace(c[0], ""); }
    const k = /\s*\[([^\]]+)\]/.exec(tail) ?? pull(/\s*\[([^\]]+)\]/); if (k) { key = k[1]!.slice(0, 40); tail = tail.replace(k[0], ""); }
    if (arrow) action = readAction(tail);
    const p = pull(/\s*[-–:@]?\s*([$£€]\s?-?\d+(?:[.,]\d{1,2})?|-?\d+[.,]\d{2})$/), price = p ? readPrice(p[1]) : null;
    const id = `${parent.id}/${parent.children.length}`;
    parent.children.push(id); parent.kind = "screen";
    if (parent.id && parent.action.type === "none") parent.action = act("navigate", parent.id);
    order.push(id);
    nodes[id] = { id, kind: "button", label: rest.replace(/:$/, "") || body, parent: parent.id, children: [], price, colour, key, action: action ?? act(price !== null ? "add_item" : "none"), hidden: false, rect: null, line: i + 1 };
    stack.push({ id, depth });
  });
  if (order.length < 2) throw new Error("No buttons found");
  const top = nodes[""]!;
  /* one line with everything under it is the app's own name */
  if (top.children.length === 1 && nodes[top.children[0]!]!.children.length) top.label = nodes[top.children[0]!]!.label;
  for (const n of Object.values(nodes)) if (n.action.type === "navigate" && !nodes[n.action.target]) n.action.target = Object.values(nodes).find((x) => x.children.length && x.label.toLowerCase() === n.action.target.toLowerCase())?.id ?? n.action.target;
  return { name: top.label, format: "tree", root: "", order, nodes, source, src: {}, json: null };
}

/** Reads a layout. Throws with a plain sentence when it cannot. */
export function readApp(source: string): ExtMap {
  if (!source.trim()) throw new Error("Nothing to read yet");
  if (source.length > MAX_CHARS) throw new Error("That file is over 3 MB");
  const map = /^\uFEFF?\s*[[{]/.test(source) ? mapJson(source) : mapTree(source);
  if (map.order.length < 2) throw new Error("No buttons or screens found in this file");
  return map;
}

/* ── edits ── */
/** The map as it is with the edits on. */
export function editedNodes(map: ExtMap, edits: ExtEdits): Record<string, ExtNode> {
  const out: Record<string, ExtNode> = {};
  for (const id of map.order) {
    const n = map.nodes[id]!, e = edits.nodes?.[id];
    out[id] = { ...n, ...(e ?? {}), children: childOrder(map, edits, id) };
  }
  return out;
}
export function childOrder(map: ExtMap, edits: ExtEdits, id: string): string[] {
  const now = map.nodes[id]?.children ?? [], want = edits.order?.[id];
  if (!want) return now;
  const ok = want.filter((x, i) => now.includes(x) && want.indexOf(x) === i);
  return [...ok, ...now.filter((x) => !ok.includes(x))];
}
/** Whether this screen's buttons can swap places in the file (they sit in one list). */
export const canMove = (map: ExtMap, id: string) => { const p = map.nodes[id]?.parent; return p !== null && p !== undefined && (map.format === "tree" || map.src[p]?.list?.t === "arr"); };
export function moveNode(map: ExtMap, edits: ExtEdits, id: string, by: -1 | 1): ExtEdits {
  const p = map.nodes[id]?.parent;
  if (p === null || p === undefined || !canMove(map, id)) return edits;
  const o = [...childOrder(map, edits, p)], i = o.indexOf(id), j = i + by;
  if (j < 0 || j >= o.length) return edits;
  [o[i], o[j]] = [o[j]!, o[i]!];
  const order = { ...edits.order, [p]: o };
  if (o.every((x, k) => x === map.nodes[p]!.children[k])) delete order[p];
  return { ...edits, order };
}
/** Sets some of a button's fields; a field put back to what the file says stops being an edit. */
export function editNode(map: ExtMap, edits: ExtEdits, id: string, patch: NodeEdit): ExtEdits {
  const n = map.nodes[id]; if (!n) return edits;
  const e: NodeEdit = { ...edits.nodes?.[id], ...patch };
  for (const k of Object.keys(e) as (keyof NodeEdit)[]) if (e[k] === undefined || JSON.stringify(e[k]) === JSON.stringify(n[k])) delete e[k];
  const nodes = { ...edits.nodes, [id]: e };
  if (!Object.keys(e).length) delete nodes[id];
  return { ...edits, nodes };
}
export const countEdits = (e: ExtEdits) => Object.values(e.nodes ?? {}).reduce((a, x) => a + Object.keys(x).length, 0) + Object.keys(e.order ?? {}).length;
/** Saved edits, kept only where they still fit this file. */
export function cleanEdits(map: ExtMap, raw: unknown): ExtEdits {
  let out: ExtEdits = {};
  const r = (raw && typeof raw === "object" ? raw : {}) as ExtEdits;
  for (const [id, e] of Object.entries(r.nodes ?? {})) {
    if (!Object.hasOwn(map.nodes, id) || !e || typeof e !== "object") continue;
    const p: NodeEdit = {}, a = e.action;
    if (typeof e.label === "string") p.label = e.label;
    if (e.price === null || typeof e.price === "number") p.price = readPrice(e.price);
    if (e.colour === "" || safeColour(e.colour)) p.colour = safeColour(e.colour);
    if (typeof e.key === "string") p.key = e.key.slice(0, 40);
    if (typeof e.hidden === "boolean") p.hidden = e.hidden;
    if (a && Object.hasOwn(ACTIONS, String(a.type)) && typeof a.target === "string") p.action = act(a.type, a.target, a.output);
    out = editNode(map, out, id, p);
  }
  for (const [id, o] of Object.entries(r.order ?? {})) if (Object.hasOwn(map.nodes, id) && Array.isArray(o)) {
    const order = childOrder(map, { order: { [id]: o } }, id);
    if (order.some((x, i) => x !== map.nodes[id]!.children[i])) out = { ...out, order: { ...out.order, [id]: order } };
  }
  return out;
}

/* ── back to JSON ── */
/** What a screen is called in the file, so a rebound "go to" reads as the file's own would. */
function screenName(map: ExtMap, id: string): string {
  const n = map.src[id]?.node, own1 = n?.t === "obj" ? said(own(n, ["id"])?.value) : "", label = map.nodes[id]?.label ?? id;
  const unique = map.order.filter((x) => map.nodes[x]!.kind === "screen" && map.nodes[x]!.label.toLowerCase() === label.toLowerCase()).length === 1;
  return own1 || (unique ? label : id);
}
function exportSource(map: ExtMap, edits: ExtEdits): string {
  const src = map.source, patches: { start: number; end: number; text: string }[] = [], q = (v: unknown) => JSON.stringify(v);
  const renamed = new Map<string, string>();
  const nodeEdits = edits.nodes ?? {};
  /* a screen reached by its label must still be found once it is renamed */
  for (const [id, e] of Object.entries(nodeEdits)) if (e.label !== undefined && map.nodes[id]!.kind === "screen" && screenName(map, id) === map.nodes[id]!.label) renamed.set(id, e.label);
  const nameOf = (id: string) => renamed.get(id) ?? (Object.hasOwn(map.nodes, id) ? screenName(map, id) : id);
  const all = new Set(Object.keys(nodeEdits));
  if (renamed.size) for (const id of map.order) { const a = map.nodes[id]!.action; if (a.type === "navigate" && a.target !== id && renamed.has(a.target)) all.add(id); }
  for (const id of all) {
    const e = nodeEdits[id] ?? {}, s = map.src[id]!, n = s.node, add: [string, string][] = [];
    const action = e.action ?? (!nodeEdits[id] || (map.nodes[id]!.action.type === "navigate" && renamed.has(map.nodes[id]!.action.target) && map.nodes[id]!.action.target !== id) ? map.nodes[id]!.action : undefined);
    const text = action && { ...action, target: action.type === "navigate" ? nameOf(action.target) : action.target };
    if (n.t !== "obj") {
      if (e.label !== undefined && s.keyed) patches.push({ ...s.keyed, text: q(e.label) });
      const extra = e.price !== undefined || e.colour !== undefined || e.key !== undefined || e.hidden !== undefined || (text && (!s.keyed || text.output !== ACTIONS[text.type].output)) || (n.t === "val" && typeof n.value === "number" && !!text);
      if (n.t === "arr") { if (extra) throw new Error(`"${map.nodes[id]!.label}" is a plain list in this file, so only its name and order can change`); continue; }
      if (!extra) { if (s.keyed) { if (text) patches.push({ start: n.start, end: n.end, text: q(writeAction(text)) }); } else if (e.label !== undefined) patches.push({ start: n.start, end: n.end, text: q(e.label) }); continue; }
      /* a bare text cannot hold a colour or an action: it becomes an object */
      const now = { ...map.nodes[id]!, ...e }, o: Record<string, unknown> = { label: now.label };
      if (now.price !== null) o.price = now.price; if (now.colour) o.color = now.colour; if (now.key) o.hotkey = now.key; if (now.hidden) o.hidden = true;
      const a = text ?? now.action; if (a.type !== "none" || e.action) o.action = { type: a.type, target: a.type === "navigate" ? nameOf(a.target) : a.target, output: a.output };
      patches.push({ start: n.start, end: n.end, text: q(o) });
      continue;
    }
    const put = (f: keyof Src["fields"], fallback: string, value: string) => { const k = s.fields[f], m = k && n.members.find((x) => x.key === k); if (m) patches.push({ start: m.value.start, end: m.value.end, text: value }); else add.push([fallback, value]); };
    if (e.label !== undefined) { if (!s.fields.label && s.keyed) patches.push({ ...s.keyed, text: q(e.label) }); else put("label", "label", q(e.label)); }
    if (e.price !== undefined) {
      const old = s.fields.price ? scalar(n.members.find((x) => x.key === s.fields.price)!.value) : undefined;
      put("price", "price", e.price === null ? "null" : typeof old === "string" && /\d/.test(old) ? q(old.replace(/-?\d[\d.,]*/, () => e.price!.toFixed(2))) : String(e.price));
    }
    if (e.colour !== undefined) {
      const style = own(n, ["style"])?.value, m = !s.fields.colour && style?.t === "obj" ? own(style, COLOUR) : undefined;
      if (m) patches.push({ start: m.value.start, end: m.value.end, text: q(e.colour) }); else put("colour", "color", q(e.colour));
    }
    if (e.key !== undefined) put("key", "hotkey", q(e.key));
    if (e.hidden !== undefined) put("hidden", "hidden", String(e.hidden));
    if (text) {
      const m = s.fields.action ? n.members.find((x) => x.key === s.fields.action) : undefined;
      if (m?.value.t === "obj") {
        /* keep the action's other fields; change only its type, target and output */
        const o = m.value, more: [string, string][] = [], t0 = own(o, ["type", "kind", "action", "name"]);
        const set = (hit: { value: JNode } | undefined, k: string, v: string) => { if (hit) patches.push({ start: hit.value.start, end: hit.value.end, text: q(v) }); else more.push([k, q(v)]); };
        const was = map.nodes[id]!.action;
        if (text.type !== was.type) set(t0, "type", text.type === "run" ? text.target : text.type);
        else if (text.type === "run" && text.target !== was.target) set(t0, "type", text.target);
        if (text.type !== "run") { const hit = own(o, TARGET.filter((k) => k !== "name" || (!!t0 && t0.key !== "name"))); if (hit || text.target) set(hit, "target", text.target); }
        const out = own(o, ["output"]); if (out || text.output !== ACTIONS[text.type].output) set(out, "output", text.output);
        if (more.length) insert(o, more);
      } else {
        const plain = text.output === ACTIONS[text.type].output;
        if (m && plain && /^(goto|navigate|navigateTo)$/.test(m.key) && text.type === "navigate") patches.push({ start: m.value.start, end: m.value.end, text: q(text.target) });
        else {
          const split = s.fields.target ? n.members.find((x) => x.key === s.fields.target) : undefined;
          const value = plain && !split ? q(writeAction(text)) : q({ type: text.type, target: text.target, output: text.output });
          if (m && /^(goto|navigate|navigateTo|href|url|link)$/.test(m.key)) { patches.push({ start: m.keyStart, end: m.keyEnd, text: '"action"' }, { start: m.value.start, end: m.value.end, text: value }); }
          else if (m) patches.push({ start: m.value.start, end: m.value.end, text: value }); else add.push(["action", value]);
        }
      }
    }
    if (add.length) insert(n, add);
  }
  function insert(o: Extract<JNode, { t: "obj" }>, more: [string, string][]) {
    const first = o.members[0], last = o.members.at(-1);
    const gap = first ? src.slice(o.start + 1, first.keyStart) : "", at = last ? last.value.end : o.start + 1;
    patches.push({ start: at, end: at, text: more.map(([k, v], i) => `${last || i ? "," : ""}${gap || (last || i ? " " : "")}${q(k)}: ${v}`).join("") });
  }
  patches.sort((a, b) => a.start - b.start || a.end - b.end);
  /* write any stretch of the file: patches inside it on, lists in their new order */
  const lists = Object.keys(edits.order ?? {}).map((id) => ({ list: map.src[id]!.list as Extract<JNode, { t: "arr" }>, kids: map.nodes[id]!.children, now: childOrder(map, edits, id) })).filter((x) => x.list?.t === "arr");
  const write = (from: number, to: number): string => {
    let out = "", at = from;
    while (at < to) {
      const p = patches.find((x) => x.start >= at && x.end <= to), l = lists.filter((x) => x.list.start >= at && x.list.end <= to).sort((a, b) => a.list.start - b.list.start)[0];
      if (l && (!p || l.list.start < p.start)) {
        out += src.slice(at, l.list.items[0]!.start);
        l.now.forEach((id, i) => {
          const item = l.list.items[l.kids.indexOf(id)]!, next = l.list.items[i + 1];
          out += write(item.start, item.end) + (next ? src.slice(l.list.items[i]!.end, next.start) : "");
        });
        at = l.list.items.at(-1)!.end;
        continue;
      }
      if (!p) break;
      const same = patches.filter((x) => x.start === p.start && x.end === p.end);
      out += src.slice(at, p.start) + (p.start === p.end ? same.map((x) => x.text).join("") : same.at(-1)!.text);
      patches.splice(patches.indexOf(p), same.length);
      at = p.end;
    }
    return out + src.slice(at, to);
  };
  return write(0, src.length);
}

export type RunNode = { id: string; label: string; kind: ExtKind; parent: string | null; children: string[]; price: number | null; colour: string; key: string; action: ExtAction; rect: ExtNode["rect"] };
export type RunApp = { schema: "polio-mirror-app-v1"; name: string; root: string; nodes: Record<string, RunNode> };
/** The app as it runs, with hidden buttons gone. This is what the HTML page and the PowerShell window carry. */
export function runtimeOf(map: ExtMap, edits: ExtEdits): RunApp {
  const now = editedNodes(map, edits), nodes: Record<string, RunNode> = {};
  const add = (id: string) => {
    const n = now[id]!, children = n.children.filter((c) => !now[c]!.hidden);
    nodes[id] = { id, label: n.label, kind: n.kind, parent: n.parent, children, price: n.price, colour: n.colour, key: n.key, action: n.action, rect: n.rect };
    children.forEach(add);
  };
  add(map.root);
  return { schema: "polio-mirror-app-v1", name: edits.nodes?.[""]?.label ?? map.name, root: map.root, nodes };
}
/** JSON out: the file it came from with only the edits changed, or (from a menu tree) the same tree as JSON. */
export function exportJson(map: ExtMap, edits: ExtEdits): string {
  if (map.format === "json") return countEdits(edits) ? exportSource(map, edits) : map.source;
  const now = editedNodes(map, edits);
  /* ids are written out so a "go to" finds its screen again */
  const out = (id: string): unknown => {
    const n = now[id]!, own1 = n.action.type === "navigate" && n.action.target === id;
    return {
      ...(n.kind === "screen" ? { id: id || "main" } : {}), label: n.label, ...(n.price !== null ? { price: n.price } : {}), ...(n.colour ? { color: n.colour } : {}), ...(n.key ? { hotkey: n.key } : {}), ...(n.hidden ? { hidden: true } : {}),
      ...(own1 || n.action.type === "none" ? {} : { action: { ...n.action, target: n.action.type === "navigate" ? n.action.target || "main" : n.action.target } }), ...(n.children.length ? { items: n.children.map(out) } : {}),
    };
  };
  return JSON.stringify(out(map.root), null, 2) + "\n";
}

/* ── what a press does ── */
export type RunState = { screen: string; trail: string[]; order: { label: string; price: number }[]; values: Record<string, boolean>; message: string; receipt: string; commands: string[]; url: string };
export const startState = (app: RunApp): RunState => ({ screen: app.root, trail: [], order: [], values: {}, message: "", receipt: "", commands: [], url: "" });
export const money = (n: number) => n.toFixed(2);
export const totalOf = (s: RunState) => s.order.reduce((a, x) => a + Math.round(x.price * 100), 0) / 100;
const receiptOf = (s: RunState, foot: string) => [...s.order.map((x) => `${x.label}  ${money(x.price)}`), `Total  ${money(totalOf(s))}`, foot].filter(Boolean).join("\n");
/** One press. `output` is where the result shows: sent to a message, it is told there instead. */
export function press(app: RunApp, s: RunState, id: string): RunState {
  const n = Object.hasOwn(app.nodes, id) ? app.nodes[id] : undefined;
  if (!n) return s;
  const { type, target, output } = n.action, r: RunState = { ...s, message: "", url: "" };
  let told = "";
  if (type === "add_item") { r.order = [...s.order, { label: n.label, price: n.price ?? 0 }]; told = `${n.label} added`; }
  else if (type === "navigate") { if (Object.hasOwn(app.nodes, target)) { r.trail = [...s.trail, s.screen]; r.screen = target; told = app.nodes[target]!.label; } else told = `No screen called ${target}`; }
  else if (type === "back") { r.screen = s.trail.at(-1) ?? app.nodes[s.screen]?.parent ?? app.root; r.trail = s.trail.slice(0, -1); told = app.nodes[r.screen]!.label; }
  else if (type === "set_value") { const k = target || n.label; const on = !(Object.hasOwn(s.values, k) && s.values[k]); r.values = { ...s.values, [k]: on }; told = `${k} ${on ? "on" : "off"}`; }
  else if (type === "message") told = target || n.label;
  else if (type === "clear") { r.order = []; told = "Order cleared"; }
  else if (type === "remove_last") { r.order = s.order.slice(0, -1); told = s.order.length ? `${s.order.at(-1)!.label} removed` : "The order is empty"; }
  else if (type === "print") { told = receiptOf(s, ""); }
  else if (type === "pay") { told = receiptOf(s, `Paid${target ? ` by ${target}` : ""}`); r.order = []; }
  else if (type === "open_url") { const u = safeUrl(target); if (u && output === "browser") r.url = u; told = u || "That link cannot be opened"; }
  else if (type === "run") told = target || n.label;
  if (output === "receipt") r.receipt = told;
  else if (output === "command") r.commands = [...s.commands, told].slice(-50);
  else if (output === "message" || (type === "navigate" && !Object.hasOwn(app.nodes, target)) || (type === "open_url" && !safeUrl(target))) r.message = told;
  return r;
}

export const SAMPLE = `{
  "name": "Corner Cafe till",
  "currency": "USD",
  "screens": [
    {
      "id": "drinks", "title": "Drinks", "color": "#1f6f8b",
      "buttons": [
        { "label": "Coffee", "price": 3.20, "color": "#6f4e37", "action": "add_item", "hotkey": "F1" },
        { "label": "Tea", "price": 2.60, "color": "#4b7f52", "action": "add_item", "hotkey": "F2" },
        { "label": "Orange juice", "price": 3.90, "color": "#c9731a", "action": "add_item" },
        { "label": "Food", "action": { "type": "goto", "target": "food" } }
      ]
    },
    {
      "id": "food", "title": "Food", "color": "#8b3a3a",
      "buttons": [
        { "label": "Bagel", "price": 4.50, "action": "add_item" },
        { "label": "Soup", "price": 6.75, "action": "add_item" },
        { "label": "Takeaway", "type": "toggle", "id": "takeaway" },
        { "label": "Drinks", "action": { "type": "goto", "target": "drinks" } }
      ]
    },
    {
      "id": "pay", "title": "Pay", "color": "#2f7d4f",
      "buttons": [
        { "label": "Cash", "action": "pay:cash", "color": "#2f7d4f" },
        { "label": "Card", "action": "pay:card", "color": "#2b5fa8" },
        { "label": "Print bill", "action": "print" },
        { "label": "Void last", "action": "void_last" },
        { "label": "Clear order", "action": "clear", "color": "#a83232" },
        { "label": "Open drawer", "action": "drawer.open" }
      ]
    }
  ]
}
`;
