/**
 * Universal UI Studio engine (WAVE19).
 *
 * Pure, Node-testable: no DOM, no `document`, no React. Three importers turn
 * real UI source (Minecraft Fabric screen Java, HTML/CSS, Builder / Unreal UMG /
 * flat game-HUD JSON) into one editable `UiLayoutDoc`; immutable edit ops with
 * an undo/redo history change it; four exporters write it back out (Builder
 * JSON, Minecraft Screen Java, Unreal UMG JSON, standalone HTML/CSS).
 *
 * Every rect is normalized 0..1 against `doc.canvas`, so a layout keeps its
 * shape whichever target it travels to.
 */
import type {
  UiLayoutDoc,
  UiPinAnchor,
  UiSourceKind,
  UiStyleTokens,
  UiWidget,
  UiWidgetKind,
} from "./types";

export type Rect = [number, number, number, number];
export type ZDir = "up" | "down" | "front" | "back";

export const UI_WIDGET_KINDS: UiWidgetKind[] = [
  "panel", "button", "slider", "toggle", "label", "input",
  "slot", "tab_bar", "card", "portrait", "progress", "list",
];
export const UI_PIN_ANCHORS: UiPinAnchor[] = [
  "top-left", "top-center", "top-right",
  "center-left", "center", "center-right",
  "bottom-left", "bottom-center", "bottom-right", "stretch",
];

/** Minecraft's scaled GUI at 1920x1080 and GUI scale 4. */
export const MC_GUI_W = 480;
export const MC_GUI_H = 270;
const DESCRIPTOR_TAG = "LANTERN-UI-LAYOUT";

// ───────────────────────────── small helpers ─────────────────────────────

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const clamp01 = (v: number) => clamp(Number.isFinite(v) ? v : 0, 0, 1);
const r4 = (v: number) => Math.round(v * 10000) / 10000;

function slug(text: string, fallback = "ui"): string {
  const s = text.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 32);
  return s || fallback;
}

function pascal(text: string): string {
  const p = text.replace(/[^A-Za-z0-9]+/g, " ").trim().split(/\s+/)
    .map(w => w.charAt(0).toUpperCase() + w.slice(1)).join("");
  return /^[A-Za-z]/.test(p) ? p : `Ui${p}`;
}

/** Normalize + clamp a rect: size within 0..1, and the box stays on canvas. */
export function clampRect(rect: Rect): Rect {
  const w = clamp(Number.isFinite(rect[2]) ? rect[2] : 0.1, 0.002, 1);
  const h = clamp(Number.isFinite(rect[3]) ? rect[3] : 0.05, 0.002, 1);
  const x = clamp(Number.isFinite(rect[0]) ? rect[0] : 0, 0, 1 - w);
  const y = clamp(Number.isFinite(rect[1]) ? rect[1] : 0, 0, 1 - h);
  return [r4(x), r4(y), r4(w), r4(h)];
}

function pxRect(x: number, y: number, w: number, h: number, W: number, H: number): Rect {
  return clampRect([x / W, y / H, w / W, h / H]);
}

/** A fresh id that no widget in `doc` uses yet. */
export function nextWidgetId(doc: Pick<UiLayoutDoc, "widgets">, kind: string): string {
  const used = new Set(doc.widgets.map(w => w.id));
  let n = doc.widgets.length + 1;
  while (used.has(`${kind}_${n}`)) n++;
  return `${kind}_${n}`;
}

class IdMaker {
  private used = new Set<string>();
  make(base: string, preserve = false): string {
    const b = preserve && base ? base : slug(base, "w");
    let id = b;
    let n = 2;
    while (this.used.has(id)) id = `${b}_${n++}`;
    this.used.add(id);
    return id;
  }
}

export function createEmptyDoc(name = "Untitled UI", source: UiSourceKind = "builder", width = 1280, height = 720): UiLayoutDoc {
  return { schema: "lantern-ui-layout-v1", id: `ui_${slug(name)}`, name, source, canvas: { width, height, gridSize: 8 }, widgets: [] };
}

/** Default look for each kind (dark game UI). */
export function defaultStyle(kind: UiWidgetKind): UiStyleTokens {
  switch (kind) {
    case "panel": return { bg: "#14161c", fg: "#e8ecf4", border: "#2c313c", radius: 12, opacity: 0.94 };
    case "card": return { bg: "#1c2029", fg: "#e8ecf4", border: "#363c48", radius: 10, opacity: 1 };
    case "button": return { bg: "#2a3040", fg: "#ffffff", border: "#4a5468", radius: 8, opacity: 1, accent: "#7c9cff", fontWeight: "medium" };
    case "slider": return { bg: "#232836", fg: "#e8ecf4", accent: "#7c9cff", radius: 6, opacity: 1 };
    case "toggle": return { bg: "#232836", fg: "#e8ecf4", accent: "#55ff77", radius: 999, opacity: 1 };
    case "label": return { fg: "#e8ecf4", fontSize: 14, opacity: 1 };
    case "input": return { bg: "#0d0f14", fg: "#e8ecf4", border: "#4a5468", radius: 6, opacity: 1 };
    case "slot": return { bg: "#8b8b8b", border: "#373737", radius: 0, opacity: 1 };
    case "tab_bar": return { bg: "#181b23", fg: "#c8d0e0", accent: "#7c9cff", radius: 8, opacity: 1 };
    case "portrait": return { bg: "#262b36", border: "#4a5468", radius: 8, opacity: 1 };
    case "progress": return { bg: "#232836", accent: "#55ff77", radius: 4, opacity: 1 };
    case "list": return { bg: "#14161c", fg: "#e8ecf4", border: "#2c313c", radius: 8, opacity: 1 };
  }
}

const DEFAULT_SIZE: Record<UiWidgetKind, [number, number]> = {
  panel: [0.3, 0.4], card: [0.2, 0.25], button: [0.16, 0.07], slider: [0.22, 0.05],
  toggle: [0.08, 0.05], label: [0.2, 0.05], input: [0.22, 0.06], slot: [0.05, 0.09],
  tab_bar: [0.4, 0.07], portrait: [0.12, 0.2], progress: [0.25, 0.03], list: [0.22, 0.3],
};

/** Map any engine / game / web type name to the nearest UiWidgetKind. */
export function kindFromString(type: string | undefined | null): UiWidgetKind {
  const t = String(type ?? "").toLowerCase().replace(/[^a-z_]/g, "");
  if ((UI_WIDGET_KINDS as string[]).includes(t)) return t as UiWidgetKind;
  if (/tab/.test(t)) return "tab_bar";
  if (/slider|range|scrub/.test(t)) return "slider";
  if (/check|toggle|switch|radio|cycle/.test(t)) return "toggle";
  if (/button|btn|press/.test(t)) return "button";
  if (/edit|input|textbox|field|entry/.test(t)) return "input";
  if (/progress|bar|meter|health|stamina|mana|xp/.test(t)) return "progress";
  if (/slot|hotbar|inventory|cell/.test(t)) return "slot";
  if (/image|icon|portrait|avatar|picture|img|minimap/.test(t)) return "portrait";
  if (/list|combo|select|dropdown|menu|scroll/.test(t)) return "list";
  if (/card|tile/.test(t)) return "card";
  if (/text|label|title|heading|caption|string/.test(t)) return "label";
  return "panel";
}

function makeWidget(id: string, kind: UiWidgetKind, label: string, rect: Rect, z: number, extra: Partial<UiWidget> = {}): UiWidget {
  return { id, kind, label, rect: clampRect(rect), z, style: { ...defaultStyle(kind), ...(extra.style ?? {}) }, ...stripUndefined({ ...extra, style: undefined }) };
}

function stripUndefined<T extends object>(o: T): Partial<T> {
  const out: Partial<T> = {};
  for (const [k, v] of Object.entries(o)) if (v !== undefined) (out as Record<string, unknown>)[k] = v;
  return out;
}

function argbToCss(n: number): { color: string; opacity: number } {
  const v = n >>> 0;
  const a = v > 0xffffff ? ((v >>> 24) & 0xff) / 255 : 1;
  return { color: `#${(v & 0xffffff).toString(16).padStart(6, "0")}`, opacity: r4(a) };
}

function cssToArgb(color: string | undefined, fallback = 0xffffffff): number {
  const c = (color ?? "").trim();
  const hex = c.match(/^#([0-9a-f]{3,8})$/i)?.[1];
  if (hex) {
    let h = hex;
    if (h.length === 3 || h.length === 4) h = h.split("").map(ch => ch + ch).join("");
    const rgb = parseInt(h.slice(0, 6), 16);
    const a = h.length === 8 ? parseInt(h.slice(6, 8), 16) : 255;
    return ((a << 24) | rgb) >>> 0;
  }
  const m = c.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+%?))?\s*\)/i);
  if (m) {
    const a = m[4] === undefined ? 1 : m[4].endsWith("%") ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
    return ((Math.round(clamp(a, 0, 1) * 255) << 24) | (+m[1]! << 16) | (+m[2]! << 8) | +m[3]!) >>> 0;
  }
  return fallback >>> 0;
}

function hexArgb(n: number): string {
  return `0x${(n >>> 0).toString(16).toUpperCase().padStart(8, "0")}`;
}

/** Find the index just past the bracket that closes the one at `open`. Skips strings / chars. */
function matchClose(src: string, open: number): number {
  const pairs: Record<string, string> = { "(": ")", "{": "}", "[": "]" };
  const stack: string[] = [];
  for (let i = open; i < src.length; i++) {
    const ch = src[i]!;
    if (ch === '"' || ch === "'") {
      i++;
      while (i < src.length && src[i] !== ch) { if (src[i] === "\\") i++; i++; }
      continue;
    }
    if (pairs[ch]) stack.push(pairs[ch]);
    else if (ch === stack[stack.length - 1]) { stack.pop(); if (!stack.length) return i + 1; }
  }
  return src.length;
}

/** Split an argument list on top-level commas. */
function splitArgs(s: string): string[] {
  const out: string[] = [];
  let depth = 0, start = 0;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i]!;
    if (ch === '"' || ch === "'") {
      i++;
      while (i < s.length && s[i] !== ch) { if (s[i] === "\\") i++; i++; }
      continue;
    }
    if ("({[".includes(ch)) depth++;
    else if (")}]".includes(ch)) depth--;
    else if (ch === "," && depth === 0) { out.push(s.slice(start, i).trim()); start = i + 1; }
  }
  const last = s.slice(start).trim();
  if (last || out.length) out.push(last);
  return out;
}

// ───────────────────────── Java expression evaluator ─────────────────────────

type JavaEnv = Map<string, number>;
type JavaMethods = Map<string, string>;
const UNKNOWN_SIZE = 6;

/**
 * Evaluates the int/float arithmetic Minecraft screens use for layout:
 * literals (hex, 4f, 3L), + - * / %, casts, Math.min/max/clamp/abs/round/floor/ceil,
 * fields/locals, zero-arg helper methods. Int/int division truncates like Java.
 * Unknown names read as 0; `.size()` on unknown lists reads as 6. Returns NaN if unparseable.
 */
function evalJava(expr: string, env: JavaEnv, methods: JavaMethods = new Map(), depth = 0): number {
  if (depth > 8) return NaN;
  const toks = expr.match(/0[xX][0-9a-fA-F]+[lL]?|\d+\.\d*[fFdD]?|\.\d+[fFdD]?|\d+[fFdDlL]?|[A-Za-z_$][\w$]*|==|!=|<=|>=|&&|\|\||[-+*/%(),.?:<>!]/g) ?? [];
  let p = 0;
  const peek = () => toks[p];
  const eat = (t?: string) => { const v = toks[p]!; if (t !== undefined && v !== t) throw new Error(`want ${t}`); p++; return v; };
  const isInt = (v: number) => Number.isInteger(v);
  const intType = /^(int|long|short|byte)$/;
  const floatType = /^(float|double)$/;

  const primary = (): number => {
    const t = peek();
    if (t === undefined) throw new Error("eof");
    if (t === "(") {
      // cast?
      if (toks[p + 2] === ")" && (intType.test(toks[p + 1]!) || floatType.test(toks[p + 1]!))) {
        const type = toks[p + 1]!;
        p += 3;
        const v = unary();
        return intType.test(type) ? Math.trunc(v) : v + 0;
      }
      eat("(");
      const v = ternary();
      eat(")");
      return v;
    }
    if (/^0[xX]/.test(t)) { p++; return parseInt(t.replace(/[lL]$/, ""), 16); }
    if (/^[\d.]/.test(t)) { p++; const v = parseFloat(t); return /[fFdD]$/.test(t) && isInt(v) ? v + 1e-12 - 1e-12 : v; }
    if (t === "true") { p++; return 1; }
    if (t === "false" || t === "null") { p++; return 0; }
    // identifier chain: a.b.c(...)
    const parts: string[] = [eat()];
    while (peek() === "." && /^[A-Za-z_$]/.test(toks[p + 1] ?? "")) { p++; parts.push(eat()); }
    let callArgs: number[] | null = null;
    if (peek() === "(") {
      eat("(");
      callArgs = [];
      while (peek() !== ")" && peek() !== undefined) {
        callArgs.push(ternary());
        if (peek() === ",") eat(",");
      }
      eat(")");
      // trailing chained calls like foo().bar() — ignore their value
      while (peek() === "." && /^[A-Za-z_$]/.test(toks[p + 1] ?? "")) {
        p += 2;
        if (peek() === "(") { const close = findClose(p); p = close; }
      }
    }
    const name = parts.join(".");
    const last = parts[parts.length - 1];
    if (callArgs) {
      const a = callArgs;
      if (name === "Math.min") return Math.min(...a);
      if (name === "Math.max") return Math.max(...a);
      if (name === "Math.clamp" || name === "Mth.clamp") return clamp(a[0]!, a[1]!, a[2]!);
      if (name === "Math.abs" || name === "Mth.abs") return Math.abs(a[0]!);
      if (name === "Math.round") return Math.round(a[0]!);
      if (name === "Math.floor" || name === "Mth.floor") return Math.floor(a[0]!);
      if (name === "Math.ceil" || name === "Mth.ceil") return Math.ceil(a[0]!);
      if (name === "Math.signum") return Math.sign(a[0]!);
      if (last === "size" || last === "length" || last === "count") return UNKNOWN_SIZE;
      if (last === "width" && parts[0] === "font") return 40;
      if (parts.length === 1 && methods.has(name)) return evalJava(methods.get(name)!, env, methods, depth + 1);
      return 0;
    }
    if (parts[0] === "this" && parts.length > 1) parts.shift();
    const key = parts.join(".");
    if (env.has(key)) return env.get(key)!;
    if (last === "length") return UNKNOWN_SIZE;
    if (key === "font.lineHeight") return 9;
    return 0;
  };
  const findClose = (from: number) => {
    let d = 0;
    for (let i = from; i < toks.length; i++) {
      if (toks[i] === "(") d++;
      else if (toks[i] === ")") { d--; if (d === 0) return i + 1; }
    }
    return toks.length;
  };
  const unary = (): number => {
    if (peek() === "-") { p++; return -unary(); }
    if (peek() === "+") { p++; return unary(); }
    if (peek() === "!") { p++; return unary() ? 0 : 1; }
    return primary();
  };
  const mul = (): number => {
    let v = unary();
    while (peek() === "*" || peek() === "/" || peek() === "%") {
      const op = eat();
      const b = unary();
      if (op === "*") v *= b;
      else if (op === "/") v = b === 0 ? 0 : isInt(v) && isInt(b) ? Math.trunc(v / b) : v / b;
      else v = b === 0 ? 0 : v % b;
    }
    return v;
  };
  const add = (): number => {
    let v = mul();
    while (peek() === "+" || peek() === "-") v = eat() === "+" ? v + mul() : v - mul();
    return v;
  };
  const cmp = (): number => {
    let v = add();
    while (peek() && ["<", ">", "<=", ">=", "==", "!="].includes(peek()!)) {
      const op = eat(); const b = add();
      v = Number(op === "<" ? v < b : op === ">" ? v > b : op === "<=" ? v <= b : op === ">=" ? v >= b : op === "==" ? v === b : v !== b);
    }
    return v;
  };
  const logic = (): number => {
    let v = cmp();
    while (peek() === "&&" || peek() === "||") { const op = eat(); const b = cmp(); v = Number(op === "&&" ? v && b : v || b); }
    return v;
  };
  const ternary = (): number => {
    const c = logic();
    if (peek() !== "?") return c;
    eat("?"); const a = ternary(); eat(":"); const b = ternary();
    return c ? a : b;
  };
  try {
    const v = ternary();
    return p === toks.length ? v : NaN;
  } catch {
    return NaN;
  }
}

// ───────────────────────── Minecraft Java importer ─────────────────────────

const MC_LANG: Record<string, string> = {
  "gui.done": "Done", "gui.cancel": "Cancel", "gui.back": "Back", "gui.yes": "Yes", "gui.no": "No",
  "gui.ok": "OK", "gui.proceed": "Proceed", "gui.toTitle": "Back to Title Screen", "menu.options": "Options...",
  "menu.returnToGame": "Back to Game", "menu.quit": "Quit Game",
};

type JavaEvent =
  | { at: number; end: number; type: "decl" | "assign"; name: string; expr: string }
  | { at: number; end: number; type: "for"; v: string; from: string; to: string; bodyStart: number; bodyEnd: number }
  | { at: number; end: number; type: "widget"; build: (env: JavaEnv) => Omit<UiWidget, "id" | "z"> | null };

interface JavaCtx {
  src: string;
  W: number;
  H: number;
  methods: JavaMethods;
  textMethods: Map<string, string>;
  stringVars: Map<string, string>;
  title: string;
  titleKey?: string;
}

function stripJavaComments(src: string): string {
  let out = "";
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]!;
    if (ch === '"' || ch === "'") {
      const s = i; i++;
      while (i < src.length && src[i] !== ch) { if (src[i] === "\\") i++; i++; }
      out += src.slice(s, i + 1);
      continue;
    }
    if (ch === "/" && src[i + 1] === "/") { while (i < src.length && src[i] !== "\n") i++; out += "\n"; continue; }
    if (ch === "/" && src[i + 1] === "*") {
      const e = src.indexOf("*/", i + 2);
      const chunk = src.slice(i, e < 0 ? src.length : e + 2);
      out += chunk.replace(/[^\n]/g, " ");
      i = e < 0 ? src.length : e + 1;
      continue;
    }
    out += ch;
  }
  return out;
}

function unescapeJava(s: string): string {
  return s.replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/\\n/g, "\n").replace(/\\t/g, "\t").replace(/\\(["'\\])/g, "$1");
}

/** Resolve a Component / String expression to visible text (+ its translation key, if any). */
function javaText(expr: string, ctx: JavaCtx, depth = 0): { text: string; key?: string } {
  const e = expr.trim();
  if (depth > 4) return { text: e };
  const tr = e.match(/Component\.translatable\(\s*"([^"]*)"/);
  if (tr) {
    const key = tr[1]!;
    if (/^\s*Component\.translatable\(\s*"[^"]*"\s*\)\s*(\.getString\(\))?\s*$/.test(e) || !/"[^"]*"\s*\+/.test(e))
      return { text: MC_LANG[key] ?? key, key };
  }
  const lit = e.match(/^(?:Component\.literal\(\s*)?"((?:[^"\\]|\\.)*)"\s*\)?\s*(?:\.getString\(\))?$/);
  if (lit) return { text: unescapeJava(lit[1]!) };
  if (/^Component\.empty\(\)$|^CommonComponents\.EMPTY$/.test(e)) return { text: "" };
  if (/^(this\.)?title(\.getString\(\))?$/.test(e)) return { text: ctx.title, key: ctx.titleKey };
  const call = e.match(/^(\w+)\(\)(?:\.getString\(\))?$/);
  if (call && ctx.textMethods.has(call[1]!)) return javaText(ctx.textMethods.get(call[1]!)!, ctx, depth + 1);
  const v = e.match(/^(\w+)(?:\.getString\(\))?$/);
  if (v && ctx.stringVars.has(v[1]!)) return javaText(ctx.stringVars.get(v[1]!)!, ctx, depth + 1);
  const strs = [...e.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map(m => unescapeJava(m[1]!).trim()).filter(Boolean);
  if (tr) return { text: MC_LANG[tr[1]!] ?? tr[1]!, key: tr[1]! };
  if (strs.length) return { text: strs[0]! };
  return { text: e };
}

function javaAction(handler: string | undefined): string | undefined {
  if (!handler) return undefined;
  const body = handler.replace(/^\s*\w+\s*->\s*/, "").replace(/^\{|\}$/g, "").trim();
  if (/\bonClose\(\)/.test(body) && body.length < 24) return "close";
  const screen = body.match(/new\s+(\w+Screen)\b/);
  if (screen) return `open:${screen[1]}`;
  const first = body.split(/;\s*/)[0]?.replace(/\s+/g, " ").trim();
  return first ? first.slice(0, 80) : undefined;
}

interface CustomClass { kind: UiWidgetKind; params: string[]; superArgs: string[] }

const MC_BASE_KINDS: [RegExp, UiWidgetKind][] = [
  [/AbstractSliderButton|SliderButton|AbstractSlider/, "slider"],
  [/EditBox|MultiLineEditBox/, "input"],
  [/Checkbox|CycleButton/, "toggle"],
  [/ImageButton|SpriteIconButton/, "button"],
  [/Button|AbstractWidget|AbstractButton/, "button"],
  [/StringWidget|MultiLineTextWidget/, "label"],
  [/ObjectSelectionList|AbstractSelectionList|ContainerObjectSelectionList/, "list"],
];

function findCustomClasses(src: string): Map<string, CustomClass> {
  const out = new Map<string, CustomClass>();
  for (const m of src.matchAll(/class\s+(\w+)\s+extends\s+([\w.]+)/g)) {
    const name = m[1]!, base = m[2]!;
    const kind = MC_BASE_KINDS.find(([re]) => re.test(base))?.[1];
    if (!kind || /Screen$/.test(base)) continue;
    const braceAt = src.indexOf("{", m.index! + m[0].length);
    const body = src.slice(braceAt, matchClose(src, braceAt));
    const ctor = body.match(new RegExp(`\\b${name}\\s*\\(([^)]*)\\)\\s*\\{`));
    if (!ctor) continue;
    const params = splitArgs(ctor[1]!).map(p => p.trim().split(/\s+/).pop() ?? "");
    const supAt = body.indexOf("super(", ctor.index!);
    if (supAt < 0) continue;
    const open = supAt + 5;
    const superArgs = splitArgs(body.slice(open + 1, matchClose(body, open) - 1));
    out.set(name, { kind, params, superArgs });
  }
  return out;
}

function collectJavaEvents(src: string, ctx: JavaCtx): JavaEvent[] {
  const events: JavaEvent[] = [];
  const customs = findCustomClasses(src);
  const forHeaders: [number, number][] = [];

  // for (int i = a; i < b; i++) body
  for (const m of src.matchAll(/\bfor\s*\(\s*(?:int|long)\s+(\w+)\s*=\s*([^;]+);\s*\1\s*<\s*([^;]+);\s*(?:\1\+\+|\+\+\1|\1\s*\+=\s*1)\s*\)/g)) {
    const headEnd = m.index! + m[0].length;
    forHeaders.push([m.index!, headEnd]);
    let i = headEnd;
    while (/\s/.test(src[i] ?? "")) i++;
    let bodyEnd: number;
    if (src[i] === "{") bodyEnd = matchClose(src, i);
    else {
      let d = 0; bodyEnd = src.length;
      for (let j = i; j < src.length; j++) {
        const ch = src[j]!;
        if (ch === '"') { j++; while (j < src.length && src[j] !== '"') { if (src[j] === "\\") j++; j++; } continue; }
        if ("({[".includes(ch)) d++;
        else if (")}]".includes(ch)) d--;
        else if (ch === ";" && d === 0) { bodyEnd = j + 1; break; }
      }
    }
    events.push({ at: m.index!, end: headEnd, type: "for", v: m[1]!, from: m[2]!, to: m[3]!, bodyStart: headEnd, bodyEnd });
  }
  const inForHeader = (at: number) => forHeaders.some(([a, b]) => at > a && at < b);

  // numeric declarations: int a = 1, b = 2;
  for (const m of src.matchAll(/\b(?:int|long|float|double|short)\s+([A-Za-z_]\w*\s*=[^;]+);/g)) {
    if (inForHeader(m.index!)) continue;
    let off = m.index! + m[0]!.indexOf(m[1]!);
    for (const part of splitArgs(m[1]!)) {
      const dm = part.match(/^([A-Za-z_]\w*)\s*=\s*([\s\S]+)$/);
      if (dm) events.push({ at: off, end: off + part.length, type: "decl", name: dm[1]!, expr: dm[2]! });
      off += part.length + 1;
    }
  }
  // plain assignments: name = expr;  (not after a type, '.', or ',')
  for (const m of src.matchAll(/(?<![\w$.,]\s*)(?<![\w$.])(?:this\.)?([A-Za-z_]\w*)\s*=(?!=)\s*([^;]+);/g)) {
    let k = m.index! - 1;
    while (k >= 0 && /\s/.test(src[k]!)) k--;
    if (k >= 0 && !/[;{})]/.test(src[k]!)) continue;
    if (inForHeader(m.index!)) continue;
    events.push({ at: m.index!, end: m.index! + m[0]!.length, type: "assign", name: m[1]!, expr: m[2]! });
  }

  const W = ctx.W, H = ctx.H;
  const rectOf = (env: JavaEnv, xs: string[], centered = false, textW = 0): Rect | null => {
    const [x, y, w, h] = xs.map(s => evalJava(s, env, ctx.methods)) as Rect;
    if (![x, y].every(Number.isFinite)) return null;
    const ww = Number.isFinite(w) && w > 0 ? w : 150;
    const hh = Number.isFinite(h) && h > 0 ? h : 20;
    return pxRect(centered ? x - textW / 2 : x, y, ww, hh, W, H);
  };

  // Button.builder(msg, handler) ... .bounds(x,y,w,h) | .pos(x,y).size(w,h) | .width(w) ... .build()
  for (const m of src.matchAll(/\bButton\.builder\s*\(/g)) {
    const open = m.index! + m[0].length - 1;
    const close = matchClose(src, open);
    const args = splitArgs(src.slice(open + 1, close - 1));
    const buildAt = src.indexOf(".build()", close);
    const chain = src.slice(close, buildAt < 0 ? close : buildAt);
    const end = buildAt < 0 ? close : buildAt + 8;
    const callArgs = (name: string): string[] | null => {
      const re = new RegExp(`\\.${name}\\s*\\(`, "g");
      const hit = re.exec(chain);
      if (!hit) return null;
      const o = hit.index + hit[0].length - 1;
      return splitArgs(chain.slice(o + 1, matchClose(chain, o) - 1));
    };
    const bounds = callArgs("bounds");
    const pos = callArgs("pos");
    const size = callArgs("size");
    const width = callArgs("width");
    const tooltip = chain.match(/Tooltip\.create\(\s*Component\.literal\(\s*"([^"]*)"/)?.[1];
    events.push({
      at: m.index!, end, type: "widget", build: env => {
        const xs = bounds ?? [...(pos ?? ["0", "0"]), ...(size ?? [width?.[0] ?? "150", "20"])];
        const rect = rectOf(env, xs);
        if (!rect) return null;
        const t = javaText(args[0] ?? '""', ctx);
        return {
          kind: "button", label: t.text, rect, style: { ...defaultStyle("button"), ...MC_LOOK.button },
          action: javaAction(args[1]),
          meta: stripUndefined({ mcClass: "Button", translationKey: t.key, tooltip, javaBounds: xs.join(", ") }) as Record<string, string>,
        };
      },
    });
  }

  // new EditBox / new AbstractSliderButton(...){} / new Checkbox / custom widget classes
  for (const m of src.matchAll(/\bnew\s+([\w.]+)\s*\(/g)) {
    const cls = m[1]!.split(".").pop()!;
    const open = m.index! + m[0].length - 1;
    const close = matchClose(src, open);
    const args = splitArgs(src.slice(open + 1, close - 1));
    const custom = customs.get(cls);
    const base = MC_BASE_KINDS.find(([re]) => re.test(cls))?.[1];
    if (!custom && !base) continue;
    if (!custom && /Button$/.test(cls) && !/Slider/.test(cls) && cls !== "Button") { /* ImageButton etc. handled below */ }
    if (cls === "Button" && args.length < 5) continue;
    // skip our own class declarations' "new X" for screens
    events.push({
      at: m.index!, end: close, type: "widget", build: env => {
        let kind: UiWidgetKind;
        let xs: string[];
        let msgExpr: string | undefined;
        let valueExpr: string | undefined;
        let localEnv = env;
        if (custom) {
          kind = custom.kind;
          localEnv = new Map(env);
          custom.params.forEach((p, i) => { if (p) localEnv.set(p, evalJava(args[i] ?? "0", env, ctx.methods)); });
          const sa = custom.superArgs;
          xs = sa.slice(0, 4);
          msgExpr = sa[4];
          valueExpr = kind === "slider" ? sa[5] : undefined;
        } else if (kind = base!, cls === "EditBox") {
          xs = args.slice(1, 5); msgExpr = args[5] ?? args[4];
        } else if (/Slider/.test(cls)) {
          xs = args.slice(0, 4); msgExpr = args[4]; valueExpr = args[5];
        } else if (cls === "Checkbox") {
          xs = args.slice(0, 4); msgExpr = args[4]; valueExpr = args[5];
        } else if (cls === "StringWidget") {
          xs = args.length >= 6 ? args.slice(0, 4) : ["0", "0", args[0] ?? "100", args[1] ?? "9"]; msgExpr = args.length >= 6 ? args[4] : args[2];
        } else {
          xs = args.slice(0, 4); msgExpr = args.find(a => /Component\./.test(a));
        }
        const rect = rectOf(localEnv, xs);
        if (!rect) return null;
        const t = javaText(msgExpr ?? '""', ctx);
        const label = t.text || (custom ? `${cls}` : kind);
        let value: number | undefined;
        if (valueExpr) { const v = evalJava(valueExpr, localEnv, ctx.methods); value = Number.isFinite(v) && v >= 0 && v <= 1 ? r4(v) : 0.5; }
        else if (kind === "slider") value = 0.5;
        return {
          kind, label, rect, value, style: { ...defaultStyle(kind), ...(MC_LOOK[kind] ?? {}) },
          meta: stripUndefined({ mcClass: cls, translationKey: t.key, javaBounds: xs.join(", ") }) as Record<string, string>,
        };
      },
    });
  }

  // CycleButton.onOffBuilder(v).create(x, y, w, h, msg) and Checkbox.builder(msg, font).pos(x, y)
  for (const m of src.matchAll(/\bCycleButton\.(?:onOffBuilder|booleanBuilder|builder)\s*\(/g)) {
    const open = m.index! + m[0].length - 1;
    const close = matchClose(src, open);
    const init = src.slice(open + 1, close - 1);
    const c = src.slice(close).match(/^[\s\S]*?\.create\s*\(/);
    if (!c) continue;
    const o = close + c[0].length - 1;
    const end = matchClose(src, o);
    const args = splitArgs(src.slice(o + 1, end - 1));
    events.push({
      at: m.index!, end, type: "widget", build: env => {
        const rect = rectOf(env, args.slice(0, 4));
        if (!rect) return null;
        const t = javaText(args[4] ?? '""', ctx);
        return { kind: "toggle", label: t.text || "Toggle", rect, value: /true/.test(init), style: { ...defaultStyle("toggle"), ...MC_LOOK.toggle }, meta: stripUndefined({ mcClass: "CycleButton", translationKey: t.key }) as Record<string, string> };
      },
    });
  }
  for (const m of src.matchAll(/\bCheckbox\.builder\s*\(/g)) {
    const open = m.index! + m[0].length - 1;
    const close = matchClose(src, open);
    const args = splitArgs(src.slice(open + 1, close - 1));
    const buildAt = src.indexOf(".build()", close);
    const chain = src.slice(close, buildAt < 0 ? close : buildAt);
    const pos = chain.match(/\.pos\s*\(([^)]*)\)/)?.[1];
    const selected = /\.selected\s*\(\s*true/.test(chain);
    events.push({
      at: m.index!, end: buildAt < 0 ? close : buildAt, type: "widget", build: env => {
        const p = splitArgs(pos ?? "0, 0");
        const t = javaText(args[0] ?? '""', ctx);
        const rect = rectOf(env, [p[0]!, p[1]!, String(24 + t.text.length * 6), "17"]);
        if (!rect) return null;
        return { kind: "toggle", label: t.text, rect, value: selected, style: { ...defaultStyle("toggle"), ...MC_LOOK.toggle }, meta: { mcClass: "Checkbox" } };
      },
    });
  }

  // text: drawString / drawCenteredString / centeredText / text (font|g, text, x, y, color)
  for (const m of src.matchAll(/(?:\b(\w+)\s*\.\s*)?\b(drawString|drawCenteredString|centeredText|text|textWithShadow)\s*\(/g)) {
    const fn = m[2];
    const before = src.slice(Math.max(0, m.index! - 8), m.index!);
    if (/void\s*$|\w\s+$/.test(before) && !m[1]) { if (/void\s*$/.test(before) || /(int|String|Component)\s+$/.test(before)) continue; }
    if (fn === "text" && !m[1]) continue;
    const open = m.index! + m[0].length - 1;
    const close = matchClose(src, open);
    const args = splitArgs(src.slice(open + 1, close - 1));
    if (args.length < 4) continue;
    if (args.some(a => /^(int|String|float|GuiGraphics\w*)\s+\w+$/.test(a))) continue; // a declaration, not a call
    const [textExpr, xExpr, yExpr, colorExpr] = args.slice(1, 5) as [string, string, string, string?];
    if (xExpr.trim() === "0" && yExpr.trim() === "0") continue; // pose-translated duplicate draw
    const centered = /[Cc]entered/.test(fn!);
    events.push({
      at: m.index!, end: close, type: "widget", build: env => {
        const t = javaText(textExpr, ctx);
        const textW = Math.max(6, t.text.length * 6);
        const rect = rectOf(env, [xExpr, yExpr, String(textW), "9"], centered, textW);
        if (!rect) return null;
        const col = evalJava(colorExpr ?? "0xFFFFFFFF", env, ctx.methods);
        const { color, opacity } = argbToCss(Number.isFinite(col) ? col : 0xffffffff);
        return {
          kind: "label", label: t.text, rect, style: { fg: color, opacity, fontSize: 9 },
          meta: stripUndefined({ mcCall: fn, align: centered ? "center" : "left", translationKey: t.key }) as Record<string, string>,
        };
      },
    });
  }

  // fill(x1, y1, x2, y2, color) → panel
  for (const m of src.matchAll(/\.\s*fill\s*\(/g)) {
    const open = m.index! + m[0].length - 1;
    const close = matchClose(src, open);
    const args = splitArgs(src.slice(open + 1, close - 1));
    if (args.length !== 5) continue;
    events.push({
      at: m.index!, end: close, type: "widget", build: env => {
        const [x1 = NaN, y1 = NaN, x2 = NaN, y2 = NaN, c = NaN] = args.map(a => evalJava(a, env, ctx.methods));
        if (![x1, y1, x2, y2].every(Number.isFinite) || x2 <= x1 || y2 <= y1) return null;
        const { color, opacity } = argbToCss(Number.isFinite(c) ? c : 0x80000000);
        return { kind: "panel", label: "Fill", rect: pxRect(x1, y1, x2 - x1, y2 - y1, W, H), style: { bg: color, opacity, radius: 0 }, meta: { mcCall: "fill" } };
      },
    });
  }

  events.sort((a, b) => a.at - b.at || (a.type === "for" ? -1 : 1));
  return events;
}

const MC_LOOK: Partial<Record<UiWidgetKind, UiStyleTokens>> = {
  button: { bg: "#6f6f6f", fg: "#ffffff", border: "#000000", radius: 0 },
  slider: { bg: "#3a3a3a", fg: "#ffffff", border: "#000000", accent: "#c6c6c6", radius: 0 },
  input: { bg: "#000000", fg: "#e0e0e0", border: "#a0a0a0", radius: 0 },
  toggle: { bg: "#6f6f6f", fg: "#ffffff", border: "#000000", accent: "#55ff55", radius: 0 },
};

function runJavaEvents(events: JavaEvent[], start: number, end: number, env: JavaEnv, ctx: JavaCtx, out: Omit<UiWidget, "id" | "z">[], budget: { n: number }) {
  let skipUntil = -1;
  for (const ev of events) {
    if (ev.at < start || ev.at >= end || ev.at < skipUntil) continue;
    if (budget.n-- <= 0) return;
    if (ev.type === "decl" || ev.type === "assign") {
      const v = evalJava(ev.expr, env, ctx.methods);
      if (Number.isFinite(v)) env.set(ev.name, v);
    } else if (ev.type === "for") {
      const from = evalJava(ev.from, env, ctx.methods);
      const to = evalJava(ev.to, env, ctx.methods);
      const a = Number.isFinite(from) ? from : 0;
      const b = Number.isFinite(to) ? to : a + UNKNOWN_SIZE;
      const n = clamp(Math.floor(b - a), 0, 48);
      for (let i = 0; i < n; i++) {
        env.set(ev.v, a + i);
        runJavaEvents(events, ev.bodyStart, ev.bodyEnd, env, ctx, out, budget);
      }
      skipUntil = ev.bodyEnd;
    } else if (ev.type === "widget") {
      const w = ev.build(env);
      if (w) out.push(w);
    }
  }
}

function readDescriptor(src: string): UiLayoutDoc | null {
  const m = src.match(new RegExp(`/\\*\\s*${DESCRIPTOR_TAG}\\s*([\\s\\S]*?)\\*/`));
  if (!m) return null;
  try {
    const doc = JSON.parse(m[1]!) as UiLayoutDoc;
    return doc && doc.schema === "lantern-ui-layout-v1" ? normalizeDoc({ ...doc }) : null;
  } catch {
    return null;
  }
}

export interface JavaImportOptions {
  /** If the Java was exported by the Studio, restore the exact layout from its descriptor comment (default true). */
  useDescriptor?: boolean;
  width?: number;
  height?: number;
}

/**
 * Parse a Fabric / vanilla Minecraft `Screen` subclass into a layout:
 * `Button.builder(...).bounds(...)` / `.pos().size()`, `addRenderableWidget`,
 * `new EditBox`, `AbstractSliderButton` (inline or as a subclass), `CycleButton`,
 * `Checkbox`, `drawString` / `centeredText` / `text`, and `fill` rectangles.
 * Layout math (constants, locals, `for` loops, `width / 2 - 146`) is evaluated
 * against a 480x270 GUI.
 */
export function importMinecraftJavaScreen(javaSource: string, name?: string, opts: JavaImportOptions = {}): UiLayoutDoc {
  if (opts.useDescriptor !== false) {
    const d = readDescriptor(javaSource);
    if (d) return { ...d, name: name ?? d.name, source: "minecraft_java" };
  }
  const src = stripJavaComments(javaSource);
  const W = opts.width ?? MC_GUI_W, H = opts.height ?? MC_GUI_H;
  const className = src.match(/class\s+(\w+)\s+extends\s+[\w.]*Screen\b/)?.[1] ?? src.match(/class\s+(\w+)/)?.[1];
  const packageName = src.match(/^\s*package\s+([\w.]+)\s*;/m)?.[1];
  const superTitle = src.match(/super\s*\(\s*(Component\.(?:literal|translatable)\(\s*"[^"]*"\s*\))/)?.[1];
  const ctx: JavaCtx = { src, W, H, methods: new Map(), textMethods: new Map(), stringVars: new Map(), title: className ?? "Screen" };
  if (superTitle) {
    const t = javaText(superTitle, ctx);
    ctx.title = t.text; ctx.titleKey = t.key;
  }
  for (const m of src.matchAll(/\b(?:int|float|double|long)\s+(\w+)\s*\(\s*\)\s*\{\s*return\s+([^;]+);\s*\}/g)) ctx.methods.set(m[1]!, m[2]!);
  for (const m of src.matchAll(/\b(?:Component|String)\s+(\w+)\s*\(\s*\)\s*\{([\s\S]*?)\breturn\s+([^;]+);\s*\}/g)) ctx.textMethods.set(m[1]!, m[3]!);
  for (const m of src.matchAll(/\b(?:String|Component|var)\s+(\w+)\s*=\s*([^;]+);/g)) ctx.stringVars.set(m[1]!, m[2]!);

  const env: JavaEnv = new Map([["width", W], ["height", H]]);
  const events = collectJavaEvents(src, ctx);
  const raw: Omit<UiWidget, "id" | "z">[] = [];
  runJavaEvents(events, 0, src.length, env, ctx, raw, { n: 20000 });

  const ids = new IdMaker();
  const seen = new Set<string>();
  const widgets: UiWidget[] = [];
  for (const w of raw) {
    const key = `${w.kind}|${w.label}|${w.rect.join(",")}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const id = ids.make(`${w.kind}_${slug(w.label, String(widgets.length + 1))}`);
    widgets.push({ ...w, id, z: w.kind === "panel" ? 0 : widgets.length + 1 });
  }
  const docName = name ?? (ctx.title && ctx.title !== className ? ctx.title : className ?? "Minecraft screen");
  return {
    schema: "lantern-ui-layout-v1",
    id: `ui_${slug(className ?? docName)}`,
    name: docName,
    source: "minecraft_java",
    canvas: { width: W, height: H, gridSize: 2 },
    widgets: reindexZ(widgets),
    sourceMeta: stripUndefined({ className, packageName, notes: ctx.titleKey ? `title key ${ctx.titleKey}` : undefined }),
  };
}

// ───────────────────────────── HTML / CSS importer ─────────────────────────────

interface HNode { tag: string; attrs: Record<string, string>; children: HNode[]; text: string; style: Record<string, string> }

const VOID_TAGS = new Set(["input", "img", "br", "hr", "meta", "link", "source", "area", "col", "embed", "wbr"]);

function decodeEntities(s: string): string {
  return s.replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&amp;/g, "&");
}

function parseStyleDecl(s: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of s.split(";")) {
    const i = part.indexOf(":");
    if (i > 0) out[part.slice(0, i).trim().toLowerCase()] = part.slice(i + 1).trim().replace(/\s*!important$/, "");
  }
  return out;
}

function parseHtml(html: string): { root: HNode; css: [string, Record<string, string>][] } {
  const root: HNode = { tag: "#root", attrs: {}, children: [], text: "", style: {} };
  const stack: HNode[] = [root];
  const css: [string, Record<string, string>][] = [];
  let src = html.replace(/<!--[\s\S]*?-->/g, "").replace(/<!doctype[^>]*>/i, "");
  src = src.replace(/<style[^>]*>([\s\S]*?)<\/style>/gi, (_, body: string) => {
    for (const rule of body.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const decl = parseStyleDecl(rule[2]!);
      for (const sel of rule[1]!.split(",")) css.push([sel.trim(), decl]);
    }
    return "";
  }).replace(/<script[\s\S]*?<\/script>/gi, "");
  const tagRe = /<\/?([a-zA-Z][\w-]*)((?:\s+[^\s=>\/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>/g;
  let last = 0;
  for (const m of src.matchAll(tagRe)) {
    const text = decodeEntities(src.slice(last, m.index)).replace(/\s+/g, " ");
    if (text.trim()) stack[stack.length - 1]!.text += text;
    last = m.index! + m[0].length;
    const tag = m[1]!.toLowerCase();
    if (m[0].startsWith("</")) {
      for (let i = stack.length - 1; i > 0; i--) if (stack[i]!.tag === tag) { stack.length = i; break; }
      continue;
    }
    const attrs: Record<string, string> = {};
    for (const a of m[2]!.matchAll(/([^\s=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g))
      attrs[a[1]!.toLowerCase()] = decodeEntities(a[2]! ?? a[3]! ?? a[4]! ?? "");
    const node: HNode = { tag, attrs, children: [], text: "", style: {} };
    stack[stack.length - 1]!.children.push(node);
    if (!VOID_TAGS.has(tag) && !m[3]) stack.push(node);
  }
  const tail = decodeEntities(src.slice(last)).replace(/\s+/g, " ");
  if (tail.trim()) stack[stack.length - 1]!.text += tail;
  return { root, css };
}

function selectorMatches(sel: string, n: HNode): boolean {
  const simple = sel.trim().split(/\s+|>/).pop() ?? "";
  if (!simple || simple === "*") return simple === "*";
  const m = simple.match(/^([a-zA-Z][\w-]*)?((?:[.#][\w-]+)*)$/);
  if (!m) return false;
  if (m[1] && m[1].toLowerCase() !== n.tag) return false;
  const classes = (n.attrs.class ?? "").split(/\s+/);
  for (const part of m[2]!.match(/[.#][\w-]+/g) ?? []) {
    if (part[0] === "." && !classes.includes(part.slice(1))) return false;
    if (part[0] === "#" && n.attrs.id !== part.slice(1)) return false;
  }
  return Boolean(m[1] || m[2]);
}

function applyCss(n: HNode, css: [string, Record<string, string>][]) {
  const style: Record<string, string> = {};
  for (const [sel, decl] of css) if (selectorMatches(sel, n)) Object.assign(style, decl);
  Object.assign(style, parseStyleDecl(n.attrs.style ?? ""));
  n.style = style;
  n.children.forEach(c => applyCss(c, css));
}

function allText(n: HNode): string {
  return (n.text + " " + n.children.map(allText).join(" ")).replace(/\s+/g, " ").trim();
}

/** px / % / em / rem / vw / vh → pixels, against `basis`. */
function cssLen(v: string | undefined, basis: number, canvas?: { w: number; h: number }): number | undefined {
  if (!v) return undefined;
  const m = v.trim().match(/^(-?[\d.]+)(px|%|em|rem|vw|vh)?$/);
  if (!m) return undefined;
  const n = parseFloat(m[1]!);
  switch (m[2]) {
    case "%": return (n / 100) * basis;
    case "em": case "rem": return n * 16;
    case "vw": return (n / 100) * (canvas?.w ?? basis);
    case "vh": return (n / 100) * (canvas?.h ?? basis);
    default: return n;
  }
}

function cssColor(v: string | undefined): string | undefined {
  if (!v) return undefined;
  const m = v.match(/#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\)|\b(?:white|black|red|green|blue|yellow|orange|purple|gray|grey|transparent|gold|silver|cyan|magenta)\b/);
  return m?.[0];
}

function htmlKind(n: HNode): UiWidgetKind | null {
  const t = n.tag, type = (n.attrs.type ?? "").toLowerCase(), cls = n.attrs.class ?? "", role = n.attrs.role ?? "";
  if (n.attrs["data-kind"]) return kindFromString(n.attrs["data-kind"]);
  if (role === "tablist" || /\btabs?\b|tab-bar|tabbar/.test(cls)) return "tab_bar";
  if (t === "button" || role === "button" || (t === "input" && /^(button|submit|reset)$/.test(type)) || (t === "a" && /\bbtn|button\b/.test(cls))) return "button";
  if (t === "input" && type === "range") return "slider";
  if (role === "slider") return "slider";
  if ((t === "input" && /^(checkbox|radio)$/.test(type)) || role === "switch") return "toggle";
  if (t === "input" || t === "textarea") return "input";
  if (t === "select" || t === "ul" || t === "ol" || t === "datalist") return "list";
  if (t === "progress" || t === "meter" || role === "progressbar") return "progress";
  if (t === "img" || t === "svg" || t === "canvas" || t === "video") return "portrait";
  if (/\bslot\b|inventory-slot/.test(cls)) return "slot";
  if (/^h[1-6]$|^(label|span|p|strong|em|b|small|legend|figcaption|a)$/.test(t)) return "label";
  if (/\bcard\b/.test(cls) || t === "article") return "card";
  if (/^(div|section|aside|nav|header|footer|form|main|fieldset|dialog|details|figure|li|menu)$/.test(t)) return n.children.length ? "panel" : allText(n) ? "label" : "panel";
  return null;
}

const HEADING_SIZE: Record<string, number> = { h1: 32, h2: 26, h3: 21, h4: 18, h5: 16, h6: 14 };

/**
 * Parse HTML/CSS UI markup (buttons, inputs, selects, labels, sections, headings,
 * inline `style=` and `<style>` rules with tag/.class/#id selectors) into a layout.
 * `position:absolute` boxes keep their left/top/width/height; everything else
 * flows top-to-bottom (or left-to-right in `display:flex` rows).
 */
export function importHtmlCssUi(html: string, name?: string): UiLayoutDoc {
  const embedded = html.match(/<script type="application\/json" id="lantern-layout">([\s\S]*?)<\/script>/);
  if (embedded) return { ...importGenericUiJson(embedded[1]!, name), source: "html_css" };
  const { root, css } = parseHtml(html);
  applyCss(root, css);
  // The canvas: an explicitly sized single top element, else 1280x720.
  const tops = root.children.filter(c => !/^(html|head|body|meta|link|title)$/.test(c.tag));
  const unwrap = (n: HNode): HNode => (n.tag === "html" || n.tag === "body") && n.children.length ? { ...n, children: n.children.flatMap(c => c.tag === "body" ? c.children : c.tag === "head" ? [] : [c]) } : n;
  const body = root.children.find(c => c.tag === "html" || c.tag === "body");
  const nodes = body ? unwrap(body).children.flatMap(c => c.tag === "body" ? c.children : [c]) : tops;
  const sole = nodes.length === 1 ? nodes[0] : null;
  const cw = Math.round(cssLen(sole?.style.width, 1280) ?? 1280);
  const ch = Math.round(cssLen(sole?.style.height, 720) ?? 720);
  const canvas = { w: cw, h: ch };
  const ids = new IdMaker();
  const widgets: UiWidget[] = [];
  const title = root.children.find(c => c.tag === "title") ?? nodes.flatMap(n => [n, ...n.children]).find(n => /^h[1-3]$/.test(n.tag));

  const styleOf = (n: HNode, kind: UiWidgetKind): UiStyleTokens => {
    const s = n.style;
    const st: UiStyleTokens = { ...defaultStyle(kind) };
    const bg = cssColor(s.background ?? s["background-color"]);
    if (bg) st.bg = bg;
    const fg = cssColor(s.color);
    if (fg) st.fg = fg;
    const border = cssColor(s.border ?? s["border-color"]) ;
    if (border) st.border = border;
    const accent = cssColor(s["accent-color"] ?? s["--accent"]);
    if (accent) st.accent = accent;
    const rad = cssLen(s["border-radius"]?.split(/\s+/)[0], 100);
    if (rad !== undefined) st.radius = Math.round(rad);
    if (s.opacity !== undefined && Number.isFinite(parseFloat(s.opacity))) st.opacity = clamp(parseFloat(s.opacity), 0, 1);
    const fs = cssLen(s["font-size"], 16) ?? HEADING_SIZE[n.tag];
    if (fs !== undefined) st.fontSize = Math.round(fs);
    const fw = s["font-weight"] ?? (/^h\d|strong|b$/.test(n.tag) ? "bold" : undefined);
    if (fw) st.fontWeight = /bold|[6-9]00/.test(fw) ? "bold" : /500/.test(fw) ? "medium" : "normal";
    return st;
  };

  const defaultH = (kind: UiWidgetKind, n: HNode): number => {
    if (kind === "label") return Math.round((cssLen(n.style["font-size"], 16) ?? HEADING_SIZE[n.tag] ?? 15) * 1.5);
    return { button: 40, slider: 28, toggle: 28, input: 36, list: n.tag === "select" ? 36 : 28 * Math.max(1, n.children.length), progress: 16, portrait: 96, slot: 48, tab_bar: 40, panel: 0, card: 0 }[kind] ?? 32;
  };

  /** Lays a node out inside [x, y, w], returns the height it used. */
  const layout = (n: HNode, x: number, y: number, w: number, parentId: string | null, depth: number): number => {
    const s = n.style;
    if (s.display === "none" || n.attrs.hidden !== undefined && n.tag !== "input") return 0;
    if (/^(script|style|head|meta|title|link|option|br)$/.test(n.tag)) return 0;
    const kind = htmlKind(n);
    const pos = s.position === "absolute" || s.position === "fixed";
    const pw = w;
    let left = x, top = y;
    if (pos) {
      const l = cssLen(s.left, pw, canvas), t = cssLen(s.top, ch, canvas);
      const width = cssLen(s.width, pw, canvas), height = cssLen(s.height, ch, canvas);
      const r = cssLen(s.right, pw, canvas), b = cssLen(s.bottom, ch, canvas);
      left = l !== undefined ? x + l : r !== undefined && width !== undefined ? x + pw - r - width : x;
      top = t !== undefined ? y + t : b !== undefined && height !== undefined ? ch - b - height : y;
    } else {
      const ml = cssLen(s["margin-left"] ?? s.margin?.split(/\s+/)[3] ?? s.margin?.split(/\s+/)[1], pw) ?? 0;
      left = x + Math.max(0, ml);
    }
    const ww = Math.min(cssLen(s.width, pw, canvas) ?? (kind === "button" || kind === "toggle" ? Math.min(pw, Math.max(120, allText(n).length * 9 + 32)) : pw), canvas.w);
    if (!kind) {
      let used = 0;
      for (const c of n.children) used += layout(c, left, top + used, ww, parentId, depth);
      return used;
    }
    const container = (kind === "panel" || kind === "card") && n.children.length > 0;
    const id = ids.make(n.attrs.id || `${kind}_${slug(n.attrs["aria-label"] ?? allText(n).slice(0, 24), String(widgets.length + 1))}`);
    const pad = container ? cssLen(s.padding?.split(/\s+/)[0], pw) ?? 12 : 0;
    const gap = cssLen(s.gap, pw) ?? 8;
    const index = widgets.length;
    let h: number;
    let items: string[] | undefined;
    if (container) {
      const row = s.display === "flex" && !/column/.test(s["flex-direction"] ?? "") || s.display === "inline-flex" || s.display === "grid" && /repeat|\s/.test(s["grid-template-columns"] ?? "");
      widgets.push(null as unknown as UiWidget);
      let used = 0;
      const kids = n.children.filter(c => c.style.display !== "none");
      if (row) {
        const fixed = kids.map(c => cssLen(c.style.width, ww - pad * 2));
        const free = Math.max(0, ww - pad * 2 - gap * (kids.length - 1) - fixed.reduce<number>((a, v) => a + (v ?? 0), 0));
        const auto = fixed.filter(v => v === undefined).length;
        let cx = left + pad;
        for (let i = 0; i < kids.length; i++) {
          const cwid = fixed[i] ?? free / Math.max(1, auto);
          const kidStyle = kids[i]!.style;
          const hadW = kidStyle.width;
          kidStyle.width = `${cwid}px`;
          used = Math.max(used, layout(kids[i]!, cx, top + pad + (n.text.trim() ? 24 : 0), cwid, id, depth + 1));
          if (hadW === undefined) delete kidStyle.width; else kidStyle.width = hadW;
          cx += cwid + gap;
        }
      } else {
        for (const c of kids) {
          const u = layout(c, left + pad, top + pad + (n.text.trim() ? 24 : 0) + used, ww - pad * 2, id, depth + 1);
          if (u > 0) used += u + (c.style.position === "absolute" ? -u : gap);
        }
        used = Math.max(0, used - gap);
      }
      h = cssLen(s.height, ch, canvas) ?? used + pad * 2 + (n.text.trim() ? 24 : 0);
      const label = n.attrs["aria-label"] ?? n.attrs.title ?? (n.text.trim() || n.tag);
      widgets[index] = makeWidget(id, kind, label, pxRect(left, top, ww, h, canvas.w, canvas.h), depth, {
        parentId, style: styleOf(n, kind), meta: { htmlTag: n.tag, ...(n.attrs.class ? { htmlClass: n.attrs.class } : {}) },
      });
      return pos ? 0 : h + (cssLen(s["margin-bottom"], pw) ?? 0);
    }
    let label = allText(n);
    let value: UiWidget["value"];
    if (n.tag === "input") {
      label = n.attrs["aria-label"] ?? n.attrs.placeholder ?? n.attrs.value ?? n.attrs.name ?? n.attrs.id ?? n.attrs.type ?? "input";
      if (kind === "slider") {
        const min = parseFloat(n.attrs.min ?? "0"), max = parseFloat(n.attrs.max ?? "100");
        const v = parseFloat(n.attrs.value ?? String((min + max) / 2));
        value = r4(max > min ? clamp((v - min) / (max - min), 0, 1) : 0.5);
      } else if (kind === "toggle") value = n.attrs.checked !== undefined;
      else if (n.attrs.value !== undefined) value = n.attrs.value;
    }
    if (kind === "progress") {
      const max = parseFloat(n.attrs.max ?? n.attrs["aria-valuemax"] ?? "1");
      const v = parseFloat(n.attrs.value ?? n.attrs["aria-valuenow"] ?? "0");
      value = r4(max > 0 ? clamp(v / max, 0, 1) : 0);
      label = n.attrs["aria-label"] ?? (label || "Progress");
    }
    if (kind === "list" || kind === "tab_bar") {
      items = n.children.map(allText).filter(Boolean);
      label = n.attrs["aria-label"] ?? n.attrs.name ?? n.attrs.id ?? (kind === "tab_bar" ? "Tabs" : items[0] ?? "List");
    }
    if (kind === "portrait") label = n.attrs.alt ?? n.attrs["aria-label"] ?? "Image";
    // A <label> immediately wrapping an input becomes a toggle/input with that label.
    if (kind === "label" && n.tag === "label") {
      const inp = n.children.find(c => c.tag === "input" || c.tag === "select");
      if (inp) {
        inp.attrs["aria-label"] = inp.attrs["aria-label"] ?? (n.text.trim() || allText(n));
        return layout(inp, x, y, w, parentId, depth);
      }
    }
    h = cssLen(s.height, ch, canvas) ?? defaultH(kind, n);
    const st = styleOf(n, kind);
    widgets.push(makeWidget(id, kind, label, pxRect(left, top, ww, h, canvas.w, canvas.h), depth + index, stripUndefined({
      parentId, style: st, value, items,
      hotkey: n.attrs["data-hotkey"] ?? n.attrs.accesskey,
      action: n.attrs["data-action"] ?? n.attrs.onclick ?? (n.attrs.href && n.attrs.href !== "#" ? `link:${n.attrs.href}` : undefined),
      icon: n.attrs["data-icon"],
      hidden: n.attrs.hidden !== undefined ? true : undefined,
      meta: stripUndefined({ htmlTag: n.tag, htmlId: n.attrs.id, htmlClass: n.attrs.class, inputType: n.attrs.type }) as Record<string, string>,
    })));
    return pos ? 0 : h + (cssLen(s["margin-bottom"], pw) ?? 0);
  };

  let y = 0;
  const startX = 0;
  const gap = 8;
  for (const n of nodes) {
    const u = layout(n, startX, y, cw, null, 0);
    if (u > 0) y += u + gap;
  }
  const docName = name ?? (title ? allText(title) : "HTML UI");
  return {
    schema: "lantern-ui-layout-v1", id: `ui_${slug(docName)}`, name: docName, source: "html_css",
    canvas: { width: cw, height: ch, gridSize: 8 }, widgets: reindexZ(widgets.filter(Boolean)),
  };
}

// ───────────────────────── Generic JSON / Unreal UMG importer ─────────────────────────

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const num = (v: unknown, d = 0): number => typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() !== "" && Number.isFinite(+v) ? +v : d;
const str = (v: unknown): string | undefined => typeof v === "string" ? v : typeof v === "number" ? String(v) : undefined;
const pick = (o: Obj, ...keys: string[]): unknown => { for (const k of keys) if (o[k] !== undefined) return o[k]; return undefined; };

/** Repair any half-valid UiLayoutDoc into a valid one. */
export function normalizeDoc(input: Partial<UiLayoutDoc> & Obj): UiLayoutDoc {
  const canvas: Obj = isObj(input.canvas) ? input.canvas : {};
  const ids = new IdMaker();
  const widgets: UiWidget[] = (Array.isArray(input.widgets) ? input.widgets : []).filter(isObj).map((raw, i) => {
    const w = raw as Partial<UiWidget> & Obj;
    const kind = kindFromString(w.kind as string);
    const rect = Array.isArray(w.rect) && w.rect.length === 4 ? (w.rect.map(v => num(v)) as Rect) : ([0, 0, ...DEFAULT_SIZE[kind]] as Rect);
    const out: UiWidget = {
      ...(w as UiWidget),
      id: ids.make(str(w.id) ?? `${kind}_${i + 1}`, true),
      kind,
      label: str(w.label) ?? "",
      rect: clampRect(rect),
      z: num(w.z, i),
      style: { ...defaultStyle(kind), ...(isObj(w.style) ? (w.style as UiStyleTokens) : {}) },
    };
    if (out.pin && !UI_PIN_ANCHORS.includes(out.pin)) delete out.pin;
    if (out.items && !Array.isArray(out.items)) delete out.items;
    return out;
  });
  const known = new Set(widgets.map(w => w.id));
  for (const w of widgets) if (w.parentId && !known.has(w.parentId)) w.parentId = null;
  return {
    schema: "lantern-ui-layout-v1",
    id: str(input.id) ?? `ui_${slug(str(input.name) ?? "layout")}`,
    name: str(input.name) ?? "Layout",
    source: (["minecraft_java", "game_json", "html_css", "unreal_umg", "builder"] as UiSourceKind[]).includes(input.source as UiSourceKind) ? input.source as UiSourceKind : "builder",
    canvas: { width: Math.max(1, num(canvas.width, 1280)), height: Math.max(1, num(canvas.height, 720)), gridSize: num(canvas.gridSize, 8) || 8 },
    widgets,
    ...(isObj(input.sourceMeta) ? { sourceMeta: input.sourceMeta as UiLayoutDoc["sourceMeta"] } : {}),
  };
}

const UMG_KIND: [RegExp, UiWidgetKind][] = [
  [/CanvasPanel|Overlay|SizeBox|ScaleBox|WidgetSwitcher|Border|VerticalBox|HorizontalBox|GridPanel|UniformGridPanel|WrapBox|ScrollBox|NamedSlot|SafeZone/i, "panel"],
  [/CheckBox/i, "toggle"], [/Slider|SpinBox/i, "slider"], [/EditableText|MultiLineEditable/i, "input"],
  [/ProgressBar/i, "progress"], [/Image|Throbber/i, "portrait"], [/ComboBox|ListView|TileView|TreeView/i, "list"],
  [/Button/i, "button"], [/TextBlock|RichTextBlock|Text$/i, "label"], [/InventorySlot|Slot$/i, "slot"],
];
const UMG_CONTAINER = /CanvasPanel|Overlay|VerticalBox|HorizontalBox|GridPanel|UniformGridPanel|WrapBox|ScrollBox|SizeBox|ScaleBox|Border|SafeZone|WidgetSwitcher/i;

function umgClass(n: Obj): string {
  return String(pick(n, "Class", "Type", "WidgetClass", "class", "type") ?? "").replace(/^\/Script\/UMG\./, "").replace(/^U(?=[A-Z])/, "");
}

function pinFromAnchors(minX: number, minY: number, maxX: number, maxY: number): UiPinAnchor {
  if (maxX - minX > 0.01 && maxY - minY > 0.01) return "stretch";
  const v = minY < 0.25 ? "top" : minY > 0.75 ? "bottom" : "center";
  const h = minX < 0.25 ? "left" : minX > 0.75 ? "right" : "center";
  if (v === "center" && h === "center") return "center";
  return `${v}-${h}` as UiPinAnchor;
}

export function anchorFromPin(pin: UiPinAnchor | undefined): { min: [number, number]; max: [number, number] } {
  if (!pin || pin === "top-left") return { min: [0, 0], max: [0, 0] };
  if (pin === "stretch") return { min: [0, 0], max: [1, 1] };
  const [v, h] = pin === "center" ? ["center", "center"] : pin.split("-");
  const ax = h === "left" ? 0 : h === "right" ? 1 : 0.5;
  const ay = v === "top" ? 0 : v === "bottom" ? 1 : 0.5;
  return { min: [ax, ay], max: [ax, ay] };
}

function importUmg(rootNode: Obj, name: string | undefined, designW: number, designH: number): UiLayoutDoc {
  const ids = new IdMaker();
  const widgets: UiWidget[] = [];
  const walk = (n: Obj, slotData: Obj | null, box: [number, number, number, number], parentId: string | null, flow: { dir: "v" | "h" | null; cursor: number }, depth: number) => {
    const cls = umgClass(n);
    const slot = isObj(slotData) ? slotData : isObj(n.Slot) ? n.Slot : null;
    const layoutData = slot && isObj(slot.LayoutData) ? slot.LayoutData : slot;
    const offsets = layoutData && isObj(layoutData.Offsets) ? layoutData.Offsets : layoutData && isObj(layoutData.Offset) ? layoutData.Offset : null;
    const anchors = layoutData && isObj(layoutData.Anchors) ? layoutData.Anchors : null;
    const amin = anchors && isObj(anchors.Minimum) ? anchors.Minimum : { X: 0, Y: 0 };
    const amax = anchors && isObj(anchors.Maximum) ? anchors.Maximum : amin;
    const align = layoutData && isObj(layoutData.Alignment) ? layoutData.Alignment : { X: 0, Y: 0 };
    const [bx, by, bw, bh] = box;
    const kind = UMG_KIND.find(([re]) => re.test(cls))?.[1] ?? kindFromString(cls);
    const isRoot = depth === 0 && /CanvasPanel/i.test(cls) && !slot;
    let x: number, y: number, w: number, h: number;
    const minX = num(amin.X), minY = num(amin.Y), maxX = num(amax.X, minX), maxY = num(amax.Y, minY);
    if (isRoot) { x = bx; y = by; w = bw; h = bh; }
    else if (offsets) {
      const L = num(offsets.Left), T = num(offsets.Top), R = num(offsets.Right, 100), B = num(offsets.Bottom, 30);
      if (maxX - minX > 0.0001) { x = bx + minX * bw + L; w = bx + maxX * bw - R - x; } else { w = R; x = bx + minX * bw + L - num(align.X) * w; }
      if (maxY - minY > 0.0001) { y = by + minY * bh + T; h = by + maxY * bh - B - y; } else { h = B; y = by + minY * bh + T - num(align.Y) * h; }
    } else if (flow.dir) {
      const size = isObj(n.Size) ? n.Size : {};
      const def = DEFAULT_SIZE[kind];
      if (flow.dir === "v") { x = bx; w = bw; h = num(pick(size, "Y", "Height"), def[1] * designH); y = flow.cursor; flow.cursor += h + 4; }
      else { y = by; h = bh; w = num(pick(size, "X", "Width"), def[0] * designW); x = flow.cursor; flow.cursor += w + 4; }
    } else { x = bx; y = by; w = bw; h = bh; }
    w = Math.max(1, w); h = Math.max(1, h);
    const props = isObj(n.Properties) ? n.Properties : n;
    const label = str(pick(props, "Text", "Label", "ToolTipText", "DisplayLabel")) ?? str(pick(n, "Name", "name")) ?? cls;
    const id = ids.make(str(pick(n, "Name", "name", "id")) ?? `${kind}_${widgets.length + 1}`);
    let thisId: string | null = parentId;
    if (!isRoot) {
      const color = isObj(props.ColorAndOpacity) ? props.ColorAndOpacity : isObj(props.BrushColor) ? props.BrushColor : isObj(props.BackgroundColor) ? props.BackgroundColor : null;
      const style: UiStyleTokens = { ...defaultStyle(kind) };
      if (color) {
        const css = `#${[color.R, color.G, color.B].map(c => Math.round(clamp(num(c, 1), 0, 1) * 255).toString(16).padStart(2, "0")).join("")}`;
        if (kind === "label") style.fg = css; else style.bg = css;
        if (color.A !== undefined) style.opacity = r4(clamp(num(color.A, 1), 0, 1));
      }
      const valueRaw = pick(props, "Value", "Percent", "IsChecked", "CheckedState");
      let value: UiWidget["value"];
      if (typeof valueRaw === "boolean") value = valueRaw;
      else if (valueRaw === "Checked") value = true;
      else if (valueRaw === "Unchecked") value = false;
      else if (valueRaw !== undefined && Number.isFinite(num(valueRaw, NaN))) value = r4(num(valueRaw));
      const opts = pick(props, "DefaultOptions", "Options", "Items");
      widgets.push(makeWidget(id, kind, label, pxRect(x, y, w, h, designW, designH), num(slot?.ZOrder, depth), stripUndefined({
        parentId,
        style,
        value,
        items: Array.isArray(opts) ? opts.map(String) : undefined,
        pin: anchors ? pinFromAnchors(minX, minY, maxX, maxY) : undefined,
        hidden: /Collapsed|Hidden/.test(String(pick(props, "Visibility") ?? "")) ? true : undefined,
        action: str(pick(n, "OnClicked", "Action")),
        meta: { umgClass: cls || "Widget" },
      })));
      thisId = id;
    }
    // children: Children[], Slots[{Content, LayoutData}], Content, Widgets[]
    const kids: [Obj, Obj | null][] = [];
    const slots = pick(n, "Slots", "slots");
    if (Array.isArray(slots)) for (const s of slots.filter(isObj)) {
      const content = isObj(s.Content) ? s.Content : isObj(s.Widget) ? s.Widget : null;
      if (content) kids.push([content, s]);
    }
    const children = pick(n, "Children", "children", "Widgets");
    if (Array.isArray(children)) for (const c of children.filter(isObj)) kids.push([c, isObj(c.Slot) ? c.Slot : null]);
    if (isObj(n.Content)) kids.push([n.Content, isObj(n.Content.Slot) ? n.Content.Slot : null]);
    const dir = /VerticalBox|ScrollBox/i.test(cls) ? "v" : /HorizontalBox|WrapBox/i.test(cls) ? "h" : null;
    const childFlow = { dir: dir as "v" | "h" | null, cursor: dir === "h" ? x : y };
    if (kids.length && (UMG_CONTAINER.test(cls) || isRoot || kind === "panel" || kind === "button"))
      for (const [c, s] of kids) walk(c, s, [x, y, w, h], thisId, childFlow, depth + 1);
  };
  walk(rootNode, null, [0, 0, designW, designH], null, { dir: null, cursor: 0 }, 0);
  const docName = name ?? str(pick(rootNode, "BlueprintName", "WidgetBlueprint")) ?? "UMG widget";
  return {
    schema: "lantern-ui-layout-v1", id: `ui_${slug(docName)}`, name: docName, source: "unreal_umg",
    canvas: { width: designW, height: designH, gridSize: 16 }, widgets: reindexZ(widgets),
  };
}

function importFlatHud(items: Obj[], name: string | undefined, screen: Obj | null): UiLayoutDoc {
  const read = (o: Obj) => {
    const r = Array.isArray(o.rect) ? (o.rect as unknown[]).map(v => num(v)) : null;
    const p = isObj(o.position) ? o.position : isObj(o.pos) ? o.pos : o;
    const s = isObj(o.size) ? o.size : o;
    return r ?? [num(pick(p, "x", "left", "X")), num(pick(p, "y", "top", "Y")), num(pick(s, "w", "width", "W"), NaN), num(pick(s, "h", "height", "H"), NaN)];
  };
  const raw = items.map(o => { const [x=0,y=0,w=NaN,h=NaN] = read(o); return [x,y,w,h] as Rect; });
  const maxX = Math.max(1, ...raw.map(([x, , w]) => x + (Number.isFinite(w) ? w : 0)));
  const maxY = Math.max(1, ...raw.map(([, y, , h]) => y + (Number.isFinite(h) ? h : 0)));
  const normalized = maxX <= 1.0001 && maxY <= 1.0001;
  const W = normalized ? 1920 : num(screen && pick(screen, "width", "w"), Math.max(maxX, 1280));
  const H = normalized ? 1080 : num(screen && pick(screen, "height", "h"), Math.max(maxY, 720));
  const ids = new IdMaker();
  const widgets = items.map((o, i) => {
    const kind = kindFromString(str(pick(o, "kind", "type", "widget", "class", "component")));
    const [x, y, w0, h0] = raw[i]!;
    const w = Number.isFinite(w0) ? w0 : DEFAULT_SIZE[kind][0] * (normalized ? 1 : W);
    const h = Number.isFinite(h0) ? h0 : DEFAULT_SIZE[kind][1] * (normalized ? 1 : H);
    const rect: Rect = normalized ? [x, y, w, h] : [x / W, y / H, w / W, h / H];
    const label = str(pick(o, "label", "text", "title", "name", "id")) ?? kind;
    const style: UiStyleTokens = { ...defaultStyle(kind) };
    const bg = str(pick(o, "bg", "background", "color", "backgroundColor")); if (bg) style.bg = bg;
    const fg = str(pick(o, "fg", "textColor", "fontColor")); if (fg) style.fg = fg;
    if (isObj(o.style)) Object.assign(style, o.style);
    const pin = str(pick(o, "pin", "anchor"))?.toLowerCase().replace(/[_\s]+/g, "-");
    const val = pick(o, "value", "percent", "checked");
    return makeWidget(ids.make(str(o.id) ?? `${kind}_${slug(label, String(i + 1))}`), kind, label, rect, num(pick(o, "z", "zIndex", "layer"), i), stripUndefined({
      style,
      pin: (UI_PIN_ANCHORS as string[]).includes(pin ?? "") ? pin as UiPinAnchor : undefined,
      hotkey: str(pick(o, "hotkey", "key", "keybind")),
      action: str(pick(o, "action", "onClick", "command", "event")),
      icon: str(pick(o, "icon", "sprite", "image")),
      value: typeof val === "boolean" || typeof val === "string" || typeof val === "number" ? val : undefined,
      items: Array.isArray(o.items) ? (o.items as unknown[]).map(String) : Array.isArray(o.options) ? (o.options as unknown[]).map(String) : undefined,
      meta: { hudType: str(pick(o, "type", "kind")) ?? kind },
    }));
  });
  const docName = name ?? "Game HUD";
  return { schema: "lantern-ui-layout-v1", id: `ui_${slug(docName)}`, name: docName, source: "game_json", canvas: { width: W, height: H, gridSize: 8 }, widgets: reindexZ(widgets) };
}

/**
 * Accepts a Builder `UiLayoutDoc`, an Unreal UMG widget tree (as written by
 * `exportUnrealUmgJson`, or `WidgetTree`/`RootWidget`/`Widgets`/`Slots`/`CanvasPanel`
 * shapes), or flat game-HUD JSON (an array, or `{ elements | widgets | hud | items }`).
 */
export function importGenericUiJson(json: string | Record<string, unknown>, name?: string): UiLayoutDoc {
  let data: unknown = json;
  if (typeof json === "string") {
    try { data = JSON.parse(json); } catch (e) { throw new Error(`Not valid JSON: ${(e as Error).message}`); }
  }
  if (Array.isArray(data)) return importFlatHud(data.filter(isObj), name, null);
  if (!isObj(data)) throw new Error("Expected a JSON object or array");
  if (isObj(data.LanternLayout) && data.LanternLayout.schema === "lantern-ui-layout-v1" && Array.isArray(data.LanternLayout.widgets)) {
    const d = normalizeDoc(data.LanternLayout);
    return { ...d, name: name ?? d.name, source: "unreal_umg" };
  }
  if (data.schema === "lantern-ui-layout-v1") {
    const d = normalizeDoc(data);
    return name ? { ...d, name } : d;
  }
  const design = isObj(data.DesignSize) ? data.DesignSize : isObj(data.designSize) ? data.designSize : null;
  const dw = num(design && pick(design, "X", "Width", "width"), 1920), dh = num(design && pick(design, "Y", "Height", "height"), 1080);
  const tree = isObj(data.WidgetTree) ? data.WidgetTree : null;
  const umgRoot = (tree && isObj(tree.RootWidget) ? tree.RootWidget : null) ?? (isObj(data.RootWidget) ? data.RootWidget : null)
    ?? (isObj(data.CanvasPanel) ? { ...data.CanvasPanel, Class: "CanvasPanel" } : null)
    ?? (Array.isArray(data.Slots) ? { ...data, Class: "CanvasPanel" } : null)
    ?? (/CanvasPanel|UserWidget|Overlay|VerticalBox|HorizontalBox/i.test(umgClass(data)) ? data : null);
  if (umgRoot) {
    const d = importUmg(umgRoot, name ?? str(pick(data, "BlueprintName", "Name")), dw, dh);
    return d;
  }
  const widgetsArr = tree?.Widgets ?? data.Widgets;
  if (Array.isArray(widgetsArr) && widgetsArr.some(w => isObj(w) && (w.Class || w.Type || w.Slot))) {
    return importUmg({ Class: "CanvasPanel", Name: "Root", Children: widgetsArr }, name ?? str(data.Name), dw, dh);
  }
  for (const key of ["elements", "widgets", "hud", "items", "components", "controls", "nodes"]) {
    const arr = data[key];
    if (Array.isArray(arr)) {
      const screen = isObj(data.screen) ? data.screen : isObj(data.resolution) ? data.resolution : isObj(data.canvas) ? data.canvas : data;
      return importFlatHud(arr.filter(isObj), name ?? str(data.name) ?? str(data.title), screen);
    }
  }
  throw new Error("Unrecognised UI JSON: expected a Builder layout, a UMG widget tree, or a list of HUD elements");
}

/** Sniff the text and run the matching importer. */
export function importAnyUi(text: string, name?: string): UiLayoutDoc {
  const t = text.trim();
  if (/^[[{]/.test(t)) return importGenericUiJson(t, name);
  if (/\bclass\s+\w+|Button\.builder|addRenderableWidget/.test(t)) return importMinecraftJavaScreen(t, name);
  return importHtmlCssUi(t, name);
}

// ───────────────────────────── editing ops ─────────────────────────────

export interface UiEditorHistory {
  past: UiLayoutDoc[];
  present: UiLayoutDoc;
  future: UiLayoutDoc[];
}
export const HISTORY_LIMIT = 100;

export function createHistory(doc: UiLayoutDoc): UiEditorHistory {
  return { past: [], present: doc, future: [] };
}
export function applyOp(history: UiEditorHistory, nextDoc: UiLayoutDoc): UiEditorHistory {
  if (nextDoc === history.present) return history;
  return { past: [...history.past, history.present].slice(-HISTORY_LIMIT), present: nextDoc, future: [] };
}
export function undo(history: UiEditorHistory): UiEditorHistory {
  if (!history.past.length) return history;
  return { past: history.past.slice(0, -1), present: history.past[history.past.length - 1]!, future: [history.present, ...history.future] };
}
export function redo(history: UiEditorHistory): UiEditorHistory {
  if (!history.future.length) return history;
  return { past: [...history.past, history.present], present: history.future[0]!, future: history.future.slice(1) };
}
export const canUndo = (h: UiEditorHistory) => h.past.length > 0;
export const canRedo = (h: UiEditorHistory) => h.future.length > 0;

function withWidgets(doc: UiLayoutDoc, widgets: UiWidget[]): UiLayoutDoc {
  return { ...doc, widgets };
}

/** Snap a normalized coordinate to a grid given in canvas pixels. */
export function snapValue(v: number, gridPx: number | undefined, canvasPx: number): number {
  if (!gridPx || gridPx <= 0 || canvasPx <= 0) return v;
  return (Math.round((v * canvasPx) / gridPx) * gridPx) / canvasPx;
}

/** The widget, everything parented under it, and its whole group (with their children). */
export function movingSet(doc: UiLayoutDoc, id: string): Set<string> {
  const set = new Set<string>([id]);
  const w = doc.widgets.find(x => x.id === id);
  if (w?.groupId) for (const g of doc.widgets) if (g.groupId === w.groupId) set.add(g.id);
  let grew = true;
  while (grew) {
    grew = false;
    for (const c of doc.widgets) if (c.parentId && set.has(c.parentId) && !set.has(c.id)) { set.add(c.id); grew = true; }
  }
  return set;
}

/**
 * Move by a normalized delta. `snapGrid` is in canvas pixels (e.g. doc.canvas.gridSize).
 * Children and group mates move along; the whole set stays on canvas. Locked → unchanged.
 */
export function moveWidget(doc: UiLayoutDoc, id: string, dx: number, dy: number, snapGrid?: number): UiLayoutDoc {
  const w = doc.widgets.find(x => x.id === id);
  if (!w || w.locked) return doc;
  const set = movingSet(doc, id);
  const moving = doc.widgets.filter(x => set.has(x.id));
  if (moving.some(x => x.locked && x.id !== id)) return doc;
  let tx = snapValue(w.rect[0] + dx, snapGrid, doc.canvas.width);
  let ty = snapValue(w.rect[1] + dy, snapGrid, doc.canvas.height);
  let ddx = tx - w.rect[0], ddy = ty - w.rect[1];
  const minX = Math.min(...moving.map(m => m.rect[0])), maxX = Math.max(...moving.map(m => m.rect[0] + m.rect[2]));
  const minY = Math.min(...moving.map(m => m.rect[1])), maxY = Math.max(...moving.map(m => m.rect[1] + m.rect[3]));
  ddx = clamp(ddx, -minX, 1 - maxX);
  ddy = clamp(ddy, -minY, 1 - maxY);
  if (Math.abs(ddx) < 1e-9 && Math.abs(ddy) < 1e-9) return doc;
  return withWidgets(doc, doc.widgets.map(x => set.has(x.id)
    ? { ...x, rect: [r4(x.rect[0] + ddx), r4(x.rect[1] + ddy), x.rect[2], x.rect[3]] as Rect }
    : x));
}

/** Set a widget's rect (normalized), snapped to `snapGrid` pixels and clamped on canvas. */
export function resizeWidget(doc: UiLayoutDoc, id: string, rect: Rect, snapGrid?: number): UiLayoutDoc {
  const w = doc.widgets.find(x => x.id === id);
  if (!w || w.locked) return doc;
  const { width: W, height: H } = doc.canvas;
  const x = snapValue(rect[0], snapGrid, W), y = snapValue(rect[1], snapGrid, H);
  const right = snapValue(rect[0] + rect[2], snapGrid, W), bottom = snapValue(rect[1] + rect[3], snapGrid, H);
  const minW = snapGrid ? snapGrid / W : 0.002, minH = snapGrid ? snapGrid / H : 0.002;
  const cx = clamp(x, 0, 1), cy = clamp(y, 0, 1);
  const next = clampRect([cx, cy, Math.max(minW, Math.min(right, 1) - cx), Math.max(minH, Math.min(bottom, 1) - cy)]);
  if (next.every((v, i) => v === w.rect[i])) return doc;
  return withWidgets(doc, doc.widgets.map(m => m.id === id ? { ...m, rect: next } : m));
}

export interface AlignResult { rect: Rect; guides: { x: number[]; y: number[] } }

/**
 * Magnetic edge align: pull the rect's left/center/right and top/middle/bottom
 * onto any other visible widget's edges/centers or the canvas edges/center when
 * within `threshold` (normalized). Returns the snapped rect and the guide lines hit.
 */
export function magneticAlign(doc: UiLayoutDoc, id: string, rect: Rect, threshold = 0.012): AlignResult {
  const skip = movingSet(doc, id);
  const xs = [0, 0.5, 1], ys = [0, 0.5, 1];
  for (const o of doc.widgets) {
    if (skip.has(o.id) || o.hidden) continue;
    xs.push(o.rect[0], o.rect[0] + o.rect[2] / 2, o.rect[0] + o.rect[2]);
    ys.push(o.rect[1], o.rect[1] + o.rect[3] / 2, o.rect[1] + o.rect[3]);
  }
  const best = (edges: number[], targets: number[]) => {
    let hit: { d: number; t: number } | null = null;
    for (const e of edges) for (const t of targets) {
      const d = t - e;
      if (Math.abs(d) <= threshold && (!hit || Math.abs(d) < Math.abs(hit.d))) hit = { d, t };
    }
    return hit;
  };
  const [x, y, w, h] = rect;
  const bx = best([x, x + w / 2, x + w], xs);
  const by = best([y, y + h / 2, y + h], ys);
  const out: Rect = clampRect([x + (bx?.d ?? 0), y + (by?.d ?? 0), w, h]);
  return { rect: out, guides: { x: bx ? [r4(bx.t)] : [], y: by ? [r4(by.t)] : [] } };
}

export function updateWidget(doc: UiLayoutDoc, id: string, patch: Partial<Omit<UiWidget, "id">>): UiLayoutDoc {
  if (!doc.widgets.some(w => w.id === id)) return doc;
  return withWidgets(doc, doc.widgets.map(w => {
    if (w.id !== id) return w;
    const next: UiWidget = { ...w, ...patch, id: w.id, style: patch.style ? { ...w.style, ...patch.style } : w.style };
    if (patch.label !== undefined && patch.label !== w.label && next.meta?.translationKey) {
      next.meta = { ...next.meta };
      delete next.meta.translationKey;
    }
    if (patch.rect) next.rect = clampRect(patch.rect);
    if (patch.kind && patch.kind !== w.kind && !patch.style) next.style = { ...defaultStyle(patch.kind), ...pickKeys(w.style, ["bg", "fg", "border", "accent"]) };
    return next;
  }));
}

function pickKeys<T extends object>(o: T, keys: (keyof T)[]): Partial<T> {
  const out: Partial<T> = {};
  for (const k of keys) if (o[k] !== undefined) out[k] = o[k];
  return out;
}

export function addWidget(doc: UiLayoutDoc, kind: UiWidgetKind, partial: Partial<UiWidget> = {}): UiLayoutDoc {
  const id = partial.id && !doc.widgets.some(w => w.id === partial.id) ? partial.id : nextWidgetId(doc, kind);
  const [dw, dh] = DEFAULT_SIZE[kind];
  const stagger = (doc.widgets.length % 8) * 0.02;
  const z = Math.max(-1, ...doc.widgets.map(w => w.z)) + 1;
  const label = partial.label ?? (kind === "tab_bar" ? "Tabs" : kind.charAt(0).toUpperCase() + kind.slice(1).replace("_", " "));
  const w: UiWidget = {
    ...partial,
    id, kind, label, z,
    rect: clampRect(partial.rect ?? [0.5 - dw / 2 + stagger, 0.5 - dh / 2 + stagger, dw, dh]),
    style: { ...defaultStyle(kind), ...(partial.style ?? {}) },
  };
  if (w.items === undefined && (kind === "tab_bar" || kind === "list")) w.items = ["One", "Two", "Three"];
  if (w.value === undefined && (kind === "slider" || kind === "progress")) w.value = 0.5;
  if (w.value === undefined && kind === "toggle") w.value = false;
  return withWidgets(doc, [...doc.widgets, w]);
}

/** Delete a widget and everything parented under it. */
export function deleteWidget(doc: UiLayoutDoc, id: string): UiLayoutDoc {
  if (!doc.widgets.some(w => w.id === id)) return doc;
  const gone = new Set([id]);
  let grew = true;
  while (grew) { grew = false; for (const w of doc.widgets) if (w.parentId && gone.has(w.parentId) && !gone.has(w.id)) { gone.add(w.id); grew = true; } }
  return withWidgets(doc, doc.widgets.filter(w => !gone.has(w.id)));
}

/** Copy a widget (and its children) nudged down-right; the copy lands on top. Returns the doc; new id is the last widget's parent chain root. */
export function duplicateWidget(doc: UiLayoutDoc, id: string): UiLayoutDoc {
  const src = doc.widgets.find(w => w.id === id);
  if (!src) return doc;
  const seen = new Set([src.id]);
  const tree: UiWidget[] = [src];
  for (let i = 0; i < tree.length; i++) for (const w of doc.widgets) if (w.parentId === tree[i]!.id && !seen.has(w.id)) {
    seen.add(w.id);
    tree.push(w);
  }
  const map = new Map<string, string>();
  const scratch = { widgets: [...doc.widgets] };
  for (const w of tree) {
    const nid = nextWidgetId(scratch, w.kind);
    map.set(w.id, nid);
    scratch.widgets.push({ ...w, id: nid });
  }
  const off = 0.02;
  let z = Math.max(...doc.widgets.map(w => w.z)) + 1;
  const copies = tree.map(w => ({
    ...w,
    id: map.get(w.id)!,
    parentId: w.id === src.id ? w.parentId ?? null : map.get(w.parentId!) ?? w.parentId,
    label: w.id === src.id ? `${w.label} copy` : w.label,
    groupId: w.id === src.id ? null : w.groupId,
    locked: false,
    z: z++,
    rect: clampRect([w.rect[0] + off, w.rect[1] + off, w.rect[2], w.rect[3]]),
    style: { ...w.style },
    meta: w.meta ? { ...w.meta } : undefined,
  }));
  return withWidgets(doc, [...doc.widgets, ...copies.map(c => stripUndefined(c) as UiWidget)]);
}

/** Renumber z 0..n-1 keeping order (ties by list order). */
export function reindexZ(widgets: UiWidget[]): UiWidget[] {
  const order = widgets.map((w, i) => ({ w, i })).sort((a, b) => a.w.z - b.w.z || a.i - b.i);
  const z = new Map(order.map(({ w }, i) => [w, i]));
  return widgets.map(w => (w.z === z.get(w) ? w : { ...w, z: z.get(w)! }));
}

export function reorderZ(doc: UiLayoutDoc, id: string, dir: ZDir): UiLayoutDoc {
  const sorted = reindexZ(doc.widgets).slice().sort((a, b) => a.z - b.z);
  const i = sorted.findIndex(w => w.id === id);
  if (i < 0) return doc;
  const [w] = sorted.splice(i, 1);
  const to = dir === "front" ? sorted.length : dir === "back" ? 0 : dir === "up" ? Math.min(sorted.length, i + 1) : Math.max(0, i - 1);
  sorted.splice(to, 0, w!);
  if (to === i) return doc;
  const z = new Map(sorted.map((x, k) => [x.id, k]));
  return withWidgets(doc, doc.widgets.map(x => ({ ...x, z: z.get(x.id)! })));
}

export function groupWidgets(doc: UiLayoutDoc, ids: string[], groupId: string): UiLayoutDoc {
  const set = new Set(ids);
  if (!doc.widgets.some(w => set.has(w.id))) return doc;
  return withWidgets(doc, doc.widgets.map(w => set.has(w.id) ? { ...w, groupId } : w));
}

export function ungroupWidgets(doc: UiLayoutDoc, groupId: string): UiLayoutDoc {
  if (!doc.widgets.some(w => w.groupId === groupId)) return doc;
  return withWidgets(doc, doc.widgets.map(w => w.groupId === groupId ? { ...w, groupId: null } : w));
}

/** Widget ids top-most first that contain the normalized point. */
export function hitTest(doc: UiLayoutDoc, x: number, y: number): string[] {
  return doc.widgets
    .filter(w => !w.hidden && x >= w.rect[0] && x <= w.rect[0] + w.rect[2] && y >= w.rect[1] && y <= w.rect[1] + w.rect[3])
    .sort((a, b) => b.z - a.z)
    .map(w => w.id);
}

// ───────────────────────────── exporters ─────────────────────────────

export function exportBuilderLayoutJson(doc: UiLayoutDoc): string {
  return JSON.stringify(doc, null, 2);
}

const jstr = (s: string) => JSON.stringify(s);
const javaComment = (s: string) => s.replace(/[\\\r\n]/g, " ").replaceAll("*/", "* /");
const jf = (v: number) => `${r4(v)}f`;

/**
 * A Fabric (Minecraft 26.3) `Screen`: buttons via `Button.builder(...).bounds(...)`,
 * sliders as `AbstractSliderButton`, toggles as `CycleButton`, inputs as `EditBox`,
 * all through `addRenderableWidget`; labels via `drawString`, panels/progress via `fill`.
 * Positions are proportional to the screen (`(int) (width * 0.25f)`), so the layout
 * fits any GUI scale. The full layout rides along in a descriptor comment so the
 * Studio can read it back exactly.
 */
export function exportMinecraftScreenJava(doc: UiLayoutDoc): string {
  const cls = /^[A-Z]\w*$/.test(doc.sourceMeta?.className ?? "") ? doc.sourceMeta!.className! : `${pascal(doc.name)}Screen`;
  const pkg = /^[a-zA-Z_]\w*(?:\.[a-zA-Z_]\w*)*$/.test(doc.sourceMeta?.packageName ?? "") ? doc.sourceMeta!.packageName : "com.sparky.lanternring.client.ui";
  const ordered = [...doc.widgets].sort((a, b) => a.z - b.z).filter(w => !w.hidden);
  const X = (v: number) => `(int) (width * ${jf(v)})`;
  const Y = (v: number) => `(int) (height * ${jf(v)})`;
  const comp = (w: UiWidget) => {
    const key = w.meta?.translationKey;
    return typeof key === "string" ? `Component.translatable(${jstr(key)})` : `Component.literal(${jstr(w.label)})`;
  };
  const bounds = (w: UiWidget) => `${X(w.rect[0])}, ${Y(w.rect[1])}, ${X(w.rect[2])}, ${Y(w.rect[3])}`;
  const argb = (c: string | undefined, op = 1, fb = 0xffffffff) => {
    const n = cssToArgb(c, fb);
    const a = Math.round(((n >>> 24) & 0xff) * clamp(op, 0, 1));
    return hexArgb(((a << 24) | (n & 0xffffff)) >>> 0);
  };
  const action = (w: UiWidget) => {
    if (!w.action) return "b -> {}";
    if (w.action === "close") return "b -> onClose()";
    return `b -> UiActions.run(${jstr(w.action)})`;
  };
  const init: string[] = [];
  const render: string[] = [];
  for (const [index, w] of ordered.entries()) {
    const c = `\t\t// ${javaComment(w.id)}${w.hotkey ? ` (hotkey ${javaComment(w.hotkey)})` : ""}`;
    switch (w.kind) {
      case "button": case "card": case "slot": case "portrait":
        if (w.kind !== "button") render.push(`\t\tg.fill(${X(w.rect[0])}, ${Y(w.rect[1])}, ${X(w.rect[0] + w.rect[2])}, ${Y(w.rect[1] + w.rect[3])}, ${argb(w.style.bg, w.style.opacity ?? 1, 0xff333333)}); // ${javaComment(w.id)}`);
        if (w.kind === "button") init.push(c, `\t\taddRenderableWidget(Button.builder(${comp(w)}, ${action(w)})`, `\t\t\t\t.bounds(${bounds(w)}).build());`);
        else if (w.label) render.push(`\t\tdrawString(g, ${jstr(w.label)}, ${X(w.rect[0] + 0.006)}, ${Y(w.rect[1] + 0.01)}, ${argb(w.style.fg, 1)});`);
        break;
      case "slider": {
        const v = typeof w.value === "number" ? clamp(w.value, 0, 1) : 0.5;
        init.push(c, `\t\taddRenderableWidget(new AbstractSliderButton(${bounds(w)}, ${comp(w)}, ${r4(v)}) {`,
          `\t\t\t@Override protected void updateMessage() { setMessage(Component.literal(${jstr(w.label)} + ": " + Math.round(value * 100) + "%")); }`,
          `\t\t\t@Override protected void applyValue() { UiActions.slide(${jstr(w.action ?? w.id)}, value); }`,
          `\t\t});`);
        break;
      }
      case "toggle": {
        const state = `toggle${index}`;
        init.push(c, `\t\tfinal boolean[] ${state} = { ${w.value === true} };`,
          `\t\taddRenderableWidget(Button.builder(${comp(w)}.append(${state}[0] ? " [ON]" : " [OFF]"), b -> {`,
          `\t\t\t${state}[0] = !${state}[0];`,
          `\t\t\tb.setMessage(${comp(w)}.append(${state}[0] ? " [ON]" : " [OFF]"));`,
          `\t\t\tUiActions.toggle(${jstr(w.action ?? w.id)}, ${state}[0]);`,
          `\t\t}).bounds(${bounds(w)}).build());`);
        break;
      }
      case "input":
        init.push(c, `\t\tEditBox box${index} = new EditBox(font, ${bounds(w)}, ${comp(w)});`,
          `\t\tbox${index}.setValue(${jstr(typeof w.value === "string" ? w.value : "")});`,
          `\t\taddRenderableWidget(box${index});`);
        break;
      case "tab_bar": case "list": {
        const items = w.items?.length ? w.items : [w.label];
        const vertical = w.kind === "list";
        items.forEach((it, i) => {
          const n = items.length;
          const r: Rect = vertical
            ? [w.rect[0], w.rect[1] + (w.rect[3] / n) * i, w.rect[2], w.rect[3] / n]
            : [w.rect[0] + (w.rect[2] / n) * i, w.rect[1], w.rect[2] / n, w.rect[3]];
          init.push(`\t\t// ${javaComment(w.id)} item ${i + 1}`, `\t\taddRenderableWidget(Button.builder(Component.literal(${jstr(it)}), b -> UiActions.pick(${jstr(w.action ?? w.id)}, ${i}))`,
            `\t\t\t\t.bounds(${X(r[0])}, ${Y(r[1])}, ${X(r[2])}, ${Y(r[3])}).build());`);
        });
        break;
      }
      case "progress": {
        const v = typeof w.value === "number" ? clamp(w.value, 0, 1) : 0;
        render.push(`\t\tg.fill(${X(w.rect[0])}, ${Y(w.rect[1])}, ${X(w.rect[0] + w.rect[2])}, ${Y(w.rect[1] + w.rect[3])}, ${argb(w.style.bg, 1, 0xff232836)}); // ${javaComment(w.id)}`,
          `\t\tg.fill(${X(w.rect[0])}, ${Y(w.rect[1])}, ${X(w.rect[0] + w.rect[2] * v)}, ${Y(w.rect[1] + w.rect[3])}, ${argb(w.style.accent, 1, 0xff55ff77)});`);
        break;
      }
      case "label":
        render.push(`\t\tdrawString(g, ${w.meta?.translationKey ? `${comp(w)}.getString()` : jstr(w.label)}, ${X(w.rect[0])}, ${Y(w.rect[1])}, ${argb(w.style.fg, w.style.opacity ?? 1)}); // ${javaComment(w.id)}`);
        break;
      case "panel":
        render.push(`\t\tg.fill(${X(w.rect[0])}, ${Y(w.rect[1])}, ${X(w.rect[0] + w.rect[2])}, ${Y(w.rect[1] + w.rect[3])}, ${argb(w.style.bg, w.style.opacity ?? 1, 0xc0101010)}); // ${javaComment(w.id)}`);
        break;
    }
  }
  const descriptor = JSON.stringify({ ...doc, source: "minecraft_java" }).replace(/\*\//g, "*\\/");
  return `package ${pkg};

import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.AbstractSliderButton;
import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.components.EditBox;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.network.chat.Component;

/**
 * ${javaComment(doc.name)} — exported from Polio Builder's UI Studio (${doc.widgets.length} widgets, from ${doc.source}).
 * Positions are fractions of the screen, so it fits every GUI scale.
 * UiActions is your mod's hook: wire run/slide/toggle/pick to real behaviour.
 */
public class ${cls} extends Screen {
	private final Screen parent;

	public ${cls}(Screen parent) {
		super(Component.literal(${jstr(doc.name)}));
		this.parent = parent;
	}

	@Override
	protected void init() {
${init.join("\n")}
	}

	@Override
	public void extractRenderState(GuiGraphicsExtractor g, int mouseX, int mouseY, float partialTick) {
${render.filter(l => /\.fill\(/.test(l)).join("\n")}
		super.extractRenderState(g, mouseX, mouseY, partialTick);
${render.filter(l => !/\.fill\(/.test(l)).join("\n")}
	}

	private void drawString(GuiGraphicsExtractor g, String text, int x, int y, int color) {
		g.text(font, text, x, y, color);
	}

	@Override
	public void onClose() {
		minecraft.setScreenAndShow(parent);
	}

	/** Hook points for the mod; replace the bodies with real behaviour. */
	static final class UiActions {
		static void run(String action) {}
		static void slide(String id, double value) {}
		static void toggle(String id, boolean on) {}
		static void pick(String id, int index) {}
	}
}

/* ${DESCRIPTOR_TAG}
${descriptor}
*/
`;
}


const UMG_CLASS: Record<UiWidgetKind, string> = {
  panel: "Border", card: "Border", button: "Button", slider: "Slider", toggle: "CheckBox", label: "TextBlock",
  input: "EditableTextBox", slot: "Border", tab_bar: "HorizontalBox", portrait: "Image", progress: "ProgressBar", list: "ComboBoxString",
};

function linearColor(css: string | undefined, opacity = 1) {
  const n = cssToArgb(css, 0xffffffff);
  return { R: r4(((n >> 16) & 0xff) / 255), G: r4(((n >> 8) & 0xff) / 255), B: r4((n & 0xff) / 255), A: r4((((n >>> 24) & 0xff) / 255) * opacity) };
}

/**
 * UE5 Widget Blueprint shape: a root CanvasPanel, nested CanvasPanel slots for
 * parented widgets, each with Anchors / Offsets / Alignment / ZOrder in design
 * pixels. Pinned widgets keep their anchor so they stay put at any resolution.
 */
export function exportUnrealUmgJson(doc: UiLayoutDoc): string {
  const { width: W, height: H } = doc.canvas;
  const byParent = new Map<string | null, UiWidget[]>();
  const ids = new Set(doc.widgets.map(w => w.id));
  for (const w of doc.widgets) {
    const p = w.parentId && ids.has(w.parentId) ? w.parentId : null;
    byParent.set(p, [...(byParent.get(p) ?? []), w]);
  }
  const node = (w: UiWidget, parent: UiWidget | null): Obj => {
    const px = parent ? parent.rect[0] * W : 0, py = parent ? parent.rect[1] * H : 0;
    const pw = parent ? parent.rect[2] * W : W, ph = parent ? parent.rect[3] * H : H;
    const x = w.rect[0] * W - px, y = w.rect[1] * H - py, ww = w.rect[2] * W, hh = w.rect[3] * H;
    const a = anchorFromPin(w.pin);
    const stretch = w.pin === "stretch";
    const offsets = stretch
      ? { Left: r4(x), Top: r4(y), Right: r4(pw - x - ww), Bottom: r4(ph - y - hh) }
      : { Left: r4(x - a.min[0] * pw + a.min[0] * ww), Top: r4(y - a.min[1] * ph + a.min[1] * hh), Right: r4(ww), Bottom: r4(hh) };
    const props: Obj = { Visibility: w.hidden ? "Collapsed" : "Visible", RenderOpacity: w.style.opacity ?? 1 };
    if (w.kind === "label") Object.assign(props, { Text: w.label, ColorAndOpacity: linearColor(w.style.fg), Font: { Size: w.style.fontSize ?? 14, TypefaceFontName: w.style.fontWeight === "bold" ? "Bold" : "Regular" } });
    else props.Text = w.label;
    if (w.kind !== "label") props.BrushColor = linearColor(w.style.bg, 1);
    if (w.kind === "slider" || w.kind === "progress") props[w.kind === "slider" ? "Value" : "Percent"] = typeof w.value === "number" ? w.value : 0;
    if (w.kind === "toggle") props.CheckedState = w.value === true ? "Checked" : "Unchecked";
    if (w.items) props.DefaultOptions = w.items;
    if (w.hotkey) props.Hotkey = w.hotkey;
    if (w.icon) props.Icon = w.icon;
    if (w.style.radius !== undefined) props.CornerRadius = w.style.radius;
    const kids = (byParent.get(w.id) ?? []).sort((p, q) => p.z - q.z);
    const out: Obj = {
      Name: w.id,
      Class: UMG_CLASS[w.kind],
      Properties: props,
      Slot: {
        Class: "CanvasPanelSlot",
        LayoutData: { Anchors: { Minimum: { X: a.min[0], Y: a.min[1] }, Maximum: { X: a.max[0], Y: a.max[1] } }, Offsets: offsets, Alignment: stretch ? { X: 0, Y: 0 } : { X: a.min[0], Y: a.min[1] } },
        ZOrder: w.z,
        bAutoSize: false,
      },
      ...(w.action ? { OnClicked: w.action } : {}),
      Meta: { LanternKind: w.kind, ...(w.meta ?? {}) },
    };
    if (kids.length) {
      // Wrap children in a CanvasPanel so their slots stay absolute inside the parent.
      out.Content = { Name: `${w.id}_Canvas`, Class: "CanvasPanel", Slots: kids.map(k => {
        const { Slot, ...Content } = node(k, w);
        return { ...(Slot as Obj), Content };
      }) };
    }
    return out;
  };
  const roots = (byParent.get(null) ?? []).sort((p, q) => p.z - q.z);
  const tree = {
    Type: "WidgetBlueprint",
    BlueprintName: `WBP_${pascal(doc.name)}`,
    Name: doc.name,
    DesignSize: { X: W, Y: H },
    WidgetTree: {
      RootWidget: { Name: "RootCanvas", Class: "CanvasPanel", Children: roots.map(w => node(w, null)) },
    },
    LanternLayout: doc,
  };
  return JSON.stringify(tree, (_, v) => (v === undefined ? undefined : v), 2);
}

const escHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Standalone HTML/CSS page that previews the layout with absolutely-positioned, pinned widgets. */
export function exportHtmlCss(doc: UiLayoutDoc): string {
  const { width: W, height: H } = doc.canvas;
  const sorted = [...doc.widgets].sort((a, b) => a.z - b.z);
  const pct = (v: number) => `${r4(v * 100)}%`;
  const styleFor = (w: UiWidget) => {
    const s = w.style;
    const parts = [
      `left:${pct(w.rect[0])}`, `top:${pct(w.rect[1])}`, `width:${pct(w.rect[2])}`, `height:${pct(w.rect[3])}`, `z-index:${w.z}`,
      s.bg && w.kind !== "label" ? `background:${s.bg}` : "",
      s.fg ? `color:${s.fg}` : "",
      s.border ? `border:1px solid ${s.border}` : "",
      s.radius !== undefined ? `border-radius:${s.radius}px` : "",
      s.opacity !== undefined && s.opacity !== 1 ? `opacity:${s.opacity}` : "",
      s.fontSize ? `font-size:${s.fontSize}px` : "",
      s.fontWeight ? `font-weight:${s.fontWeight === "bold" ? 700 : s.fontWeight === "medium" ? 500 : 400}` : "",
      s.accent ? `accent-color:${s.accent};--accent:${s.accent}` : "",
      w.hidden ? "display:none" : "",
    ];
    return parts.filter(Boolean).join(";");
  };
  const attrs = (w: UiWidget) => [
    `id="${escHtml(w.id)}"`, `class="ui ui-${w.kind}"`, `data-kind="${w.kind}"`, `style="${escHtml(styleFor(w))}"`,
    w.pin ? `data-pin="${escHtml(w.pin)}"` : "", w.hotkey ? `data-hotkey="${escHtml(w.hotkey)}" accesskey="${escHtml(w.hotkey.slice(-1).toLowerCase())}"` : "",
    w.action ? `data-action="${escHtml(w.action)}"` : "", w.icon ? `data-icon="${escHtml(w.icon)}"` : "", w.groupId ? `data-group="${escHtml(w.groupId)}"` : "",
  ].filter(Boolean).join(" ");
  const body = sorted.map(w => {
    const a = attrs(w);
    const l = escHtml(w.label);
    const icon = w.icon ? `<span class="ui-icon">${escHtml(w.icon)}</span> ` : "";
    switch (w.kind) {
      case "button": return `<button ${a}>${icon}${l}</button>`;
      case "slider": return `<label ${a}><span>${l}</span><input type="range" min="0" max="100" value="${Math.round((typeof w.value === "number" ? w.value : 0.5) * 100)}" aria-label="${l}"></label>`;
      case "toggle": return `<label ${a}><input type="checkbox"${w.value === true ? " checked" : ""} aria-label="${l}"> <span>${l}</span></label>`;
      case "input": return `<input ${a} type="text" placeholder="${l}" aria-label="${l}" value="${escHtml(typeof w.value === "string" ? w.value : "")}">`;
      case "progress": return `<div ${a} role="progressbar" aria-label="${l}" aria-valuenow="${Math.round((typeof w.value === "number" ? w.value : 0) * 100)}" aria-valuemax="100"><i style="width:${pct(typeof w.value === "number" ? w.value : 0)}"></i></div>`;
      case "list": return `<ul ${a} aria-label="${l}">${(w.items ?? [l]).map(i => `<li>${escHtml(i)}</li>`).join("")}</ul>`;
      case "tab_bar": return `<nav ${a} role="tablist" aria-label="${l}">${(w.items ?? [l]).map((i, k) => `<button role="tab"${k === 0 ? ' aria-selected="true"' : ""}>${escHtml(i)}</button>`).join("")}</nav>`;
      case "portrait": return `<div ${a} role="img" aria-label="${l}">${icon || l}</div>`;
      case "label": return `<span ${a}>${icon}${l}</span>`;
      default: return `<section ${a} aria-label="${l}">${w.kind === "panel" || w.kind === "card" ? `<header>${l}</header>` : l}</section>`;
    }
  }).join("\n    ");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escHtml(doc.name)}</title>
<style>
  html, body { margin: 0; height: 100%; background: #07080b; font-family: system-ui, sans-serif; }
  .stage { position: relative; width: min(100vw, calc(100vh * ${W} / ${H})); aspect-ratio: ${W} / ${H}; margin: 0 auto; overflow: hidden; background: #0b0d12; }
  .ui { position: absolute; box-sizing: border-box; margin: 0; padding: 0 .5em; display: flex; align-items: center; gap: .4em; overflow: hidden; font: inherit; color: inherit; }
  .ui-button { justify-content: center; cursor: pointer; }
  .ui-button:hover { filter: brightness(1.2); }
  .ui-panel, .ui-card { align-items: flex-start; padding: .5em; }
  .ui-panel > header, .ui-card > header { font-weight: 600; opacity: .8; }
  .ui-slider input { flex: 1; min-width: 0; }
  .ui-progress { padding: 0; }
  .ui-progress > i { display: block; height: 100%; background: var(--accent, #55ff77); }
  .ui-list { flex-direction: column; align-items: stretch; list-style: none; padding: .25em; }
  .ui-list li { padding: .25em .5em; border-radius: 4px; }
  .ui-list li:hover { background: rgba(255,255,255,.08); }
  .ui-tab_bar { padding: 0; gap: 0; }
  .ui-tab_bar button { flex: 1; height: 100%; background: none; border: 0; color: inherit; font: inherit; cursor: pointer; }
  .ui-tab_bar button[aria-selected="true"] { box-shadow: inset 0 -2px var(--accent, #7c9cff); }
  .ui-portrait { justify-content: center; }
  .ui-input { padding: 0 .6em; }
</style>
</head>
<body>
  <main class="stage" data-layout="${escHtml(doc.id)}" data-source="${doc.source}">
    ${body}
  </main>
<script type="application/json" id="lantern-layout">${JSON.stringify(doc).replaceAll("<", "\\u003c")}</script>
</body>
</html>
`;
}

export type ExportTarget = "builder" | "minecraft" | "umg" | "html";
export const EXPORT_TARGETS: { id: ExportTarget; label: string; file: (doc: UiLayoutDoc) => string; run: (doc: UiLayoutDoc) => string; mime: string }[] = [
  { id: "builder", label: "Builder JSON", file: d => `${slug(d.name)}.ui.json`, run: exportBuilderLayoutJson, mime: "application/json" },
  { id: "minecraft", label: "Minecraft Java", file: d => `${/^[A-Z]\w*$/.test(d.sourceMeta?.className ?? "") ? d.sourceMeta!.className : `${pascal(d.name)}Screen`}.java`, run: exportMinecraftScreenJava, mime: "text/x-java" },
  { id: "umg", label: "Unreal UMG JSON", file: d => `WBP_${pascal(d.name)}.json`, run: exportUnrealUmgJson, mime: "application/json" },
  { id: "html", label: "HTML / CSS", file: d => `${slug(d.name)}.html`, run: exportHtmlCss, mime: "text/html" },
];

// ───────────────────────────── presets ─────────────────────────────

function preset(name: string, source: UiSourceKind, canvas: [number, number], widgets: (Omit<UiWidget, "z" | "style"> & { style?: UiStyleTokens })[], meta?: UiLayoutDoc["sourceMeta"]): UiLayoutDoc {
  return {
    schema: "lantern-ui-layout-v1", id: `preset_${slug(name)}`, name, source,
    canvas: { width: canvas[0], height: canvas[1], gridSize: source === "minecraft_java" ? 2 : 8 },
    widgets: (widgets as (Omit<UiWidget, "z" | "style"> & { style?: UiStyleTokens })[]).map((w, i) => ({
      ...w, z: i, rect: clampRect(w.rect), style: { ...defaultStyle(w.kind), ...(source === "minecraft_java" ? MC_LOOK[w.kind] ?? {} : {}), ...(w.style ?? {}) },
    })),
    ...(meta ? { sourceMeta: meta } : {}),
  };
}

const ringRows = ["Duration 1", "Duration 2", "Duration 3", "Duration 4"];
const RING_PRESET = preset("Ring Tuning HUD", "minecraft_java", [MC_GUI_W, MC_GUI_H], [
  { id: "title", kind: "label", label: "Ring Lab", rect: [216 / 480, 6 / 270, 48 / 480, 9 / 270], style: { fg: "#55ff77", fontSize: 9 }, meta: { align: "center" } },
  { id: "hint", kind: "label", label: "Type a value or use - and +", rect: [162 / 480, 17 / 270, 156 / 480, 9 / 270], style: { fg: "#aaaaaa", fontSize: 9 }, meta: { align: "center" } },
  ...ringRows.flatMap((label, i) => {
    const y = 34 + i * 22;
    const s = slug(label);
    return [
      { id: `${s}_label`, kind: "label" as const, label, rect: [49 / 480, (y + 6) / 270, 112 / 480, 9 / 270] as Rect, style: { fg: "#ffffff", fontSize: 9 } },
      { id: `${s}_minus`, kind: "button" as const, label: "-", rect: [161 / 480, y / 270, 16 / 480, 20 / 270] as Rect, action: `nudge:${s}:-1`, groupId: s },
      { id: `${s}_box`, kind: "input" as const, label, value: "1.5", rect: [179 / 480, y / 270, 40 / 480, 20 / 270] as Rect, groupId: s },
      { id: `${s}_plus`, kind: "button" as const, label: "+", rect: [221 / 480, y / 270, 16 / 480, 20 / 270] as Rect, action: `nudge:${s}:1`, groupId: s },
    ];
  }),
  { id: "reset", kind: "button", label: "Reset", rect: [94 / 480, 216 / 270, 92 / 480, 20 / 270], action: "reset_all", meta: { translationKey: "tuning.lanternring.reset" } },
  { id: "live", kind: "button", label: "Live tuning", rect: [190 / 480, 216 / 270, 100 / 480, 20 / 270], action: "open:LiveTuningScreen" },
  { id: "done", kind: "button", label: "Done", rect: [294 / 480, 216 / 270, 92 / 480, 20 / 270], action: "close", hotkey: "Escape", meta: { translationKey: "gui.done" } },
  { id: "footer", kind: "label", label: "Durations in seconds", rect: [126 / 480, 254 / 270, 228 / 480, 9 / 270], style: { fg: "#777777", fontSize: 9 }, meta: { align: "center" } },
], { className: "RingTuningHudScreen", packageName: "com.sparky.lanternring.client", originFile: "RingTuningScreen.java" });

const PAUSE_PRESET = preset("Clean Pause Menu", "builder", [1280, 720], [
  { id: "dim", kind: "panel", label: "Dim", rect: [0, 0, 1, 1], pin: "stretch", locked: true, style: { bg: "#000000", opacity: 0.55, radius: 0, border: "#000000" } },
  { id: "menu", kind: "panel", label: "Paused", rect: [0.36, 0.2, 0.28, 0.6], pin: "center" },
  { id: "menu_title", kind: "label", label: "Paused", parentId: "menu", rect: [0.38, 0.23, 0.24, 0.07], style: { fontSize: 28, fontWeight: "bold" } },
  { id: "resume", kind: "button", label: "Resume", parentId: "menu", rect: [0.38, 0.33, 0.24, 0.07], action: "resume", hotkey: "Escape", style: { bg: "#7c9cff", fg: "#0b0d12" } },
  { id: "settings", kind: "button", label: "Settings", parentId: "menu", rect: [0.38, 0.42, 0.24, 0.07], action: "open:settings" },
  { id: "volume", kind: "slider", label: "Volume", parentId: "menu", rect: [0.38, 0.51, 0.24, 0.05], value: 0.8, action: "set:volume" },
  { id: "subtitles", kind: "toggle", label: "Subtitles", parentId: "menu", rect: [0.38, 0.58, 0.24, 0.05], value: true, action: "set:subtitles" },
  { id: "quit", kind: "button", label: "Quit to Title", parentId: "menu", rect: [0.38, 0.69, 0.24, 0.07], action: "quit", style: { bg: "#3a1c22", border: "#7a3040", fg: "#ffb3c0" } },
]);

const HUD_PRESET = preset("Survival HUD", "game_json", [1920, 1080], [
  { id: "health", kind: "progress", label: "Health", rect: [0.02, 0.9, 0.2, 0.025], value: 0.8, pin: "bottom-left", style: { accent: "#ff5555" } },
  { id: "hunger", kind: "progress", label: "Hunger", rect: [0.02, 0.94, 0.2, 0.025], value: 0.6, pin: "bottom-left", style: { accent: "#e0a040" } },
  ...Array.from({ length: 9 }, (_, i) => ({ id: `hotbar_${i + 1}`, kind: "slot" as const, label: String(i + 1), hotkey: String(i + 1), rect: [0.35 + i * 0.0335, 0.9, 0.032, 0.057] as Rect, pin: "bottom-center" as const, groupId: "hotbar" })),
  { id: "minimap", kind: "portrait", label: "Minimap", rect: [0.86, 0.03, 0.12, 0.2], pin: "top-right", icon: "map" },
]);

/** Built-in starters. Deep-copied on read so edits never touch the originals. */
export const UI_STUDIO_PRESETS: readonly { id: string; label: string; doc: UiLayoutDoc }[] = [
  { id: "ring_tuning_hud", label: "Minecraft Ring Tuning HUD", doc: RING_PRESET },
  { id: "pause_menu", label: "Clean Game Pause Menu", doc: PAUSE_PRESET },
  { id: "survival_hud", label: "Survival HUD (health, hotbar, minimap)", doc: HUD_PRESET },
];

export function presetDoc(id: string): UiLayoutDoc | null {
  const p = UI_STUDIO_PRESETS.find(x => x.id === id);
  return p ? (JSON.parse(JSON.stringify(p.doc)) as UiLayoutDoc) : null;
}
