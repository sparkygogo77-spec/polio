"use client";
/**
 * A PICTURE OF ONE PART OF THE LIVE PAGE (🧬 DISSECT, J 18 Nov 2026).
 *
 * The part is copied with every style the browser worked out for it written
 * on the copy (only what differs from a plain element of its kind, so a big
 * panel stays small), put inside an SVG `foreignObject`, and drawn to a
 * canvas: a PNG of exactly what J sees, at its own size. Canvases and
 * same-origin pictures inside it are carried as data; the fonts the part uses
 * are carried too, so its words keep their face. When the browser will not
 * turn the drawing into a PNG, the SVG itself is the picture.
 */

/** The mark a pick puts, while it is taken, on what it found hidden behind something solid (`covered.ts`). */
export const COVERED = "data-dissect-covered";

const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "LINK", "META", "NOSCRIPT", "TEMPLATE"]);
/* Properties that only matter to the live page, never to a still picture. */
const SKIP_PROPS = /^(transition|animation|will-change|cursor|pointer-events|user-select|-webkit-user-select|caret-color|scroll-|overscroll|touch-action|content-visibility|contain)/;

let sandbox: HTMLIFrameElement | null = null;
const defaults = new Map<string, Map<string, string>>();

/** What a plain element of this tag looks like, read once from an empty frame. */
function defaultsFor(tag: string): Map<string, string> {
  const had = defaults.get(tag);
  if (had) return had;
  if (!sandbox) {
    sandbox = document.createElement("iframe");
    sandbox.setAttribute("aria-hidden", "true");
    sandbox.setAttribute("data-dissect-ui", "");
    sandbox.style.cssText = "position:fixed;left:-9999px;top:0;width:10px;height:10px;visibility:hidden;border:0";
    document.body.appendChild(sandbox);
  }
  const doc = sandbox.contentDocument!;
  const el = doc.createElement(tag);
  doc.body.appendChild(el);
  const cs = sandbox.contentWindow!.getComputedStyle(el);
  const m = new Map<string, string>();
  for (const p of Array.from(cs)) m.set(p, cs.getPropertyValue(p));
  el.remove();
  defaults.set(tag, m);
  return m;
}

/*
 * Widths the browser reports as 0 only because their line style is none (a plain span's border is "0px").
 * The page's reset gives every element `border-style: solid; border-width: 0`, so the style differs from a
 * plain element's and is written, while the 0 width matches and was left out: the copy then drew the CSS
 * initial width, 3 px, in the text colour (🪞 TWIN, J 18 Nov: the flag key's icon and numbers in boxes).
 * A width is therefore always written whenever its line has a style.
 */
const WIDTH_OF_STYLE: Record<string, string> = {
  "border-top-width": "border-top-style", "border-right-width": "border-right-style", "border-bottom-width": "border-bottom-style",
  "border-left-width": "border-left-style", "outline-width": "outline-style", "column-rule-width": "column-rule-style",
};

/*
 * Properties a child takes from its parent when it sets none. A value equal to a plain element's was left out,
 * so a child that set it BACK to plain inside a styled parent took the parent's in the copy: a 16 px emoji in a
 * 14 px row came out 14 px (its link 25 wide for 28), a word with no shadow in a shadowed row came out shadowed
 * (📐 STRETCH, found by laying the copy out again and reading every part's box against the live one). So one of
 * these is also written wherever it differs from the parent's.
 */
const INHERITED = /^(color|font|line-height|letter-spacing|word-|text-(align|indent|transform|shadow|rendering|wrap|anchor|size-adjust|underline|emphasis)|white-space|visibility|direction|list-style|quotes|tab-size|overflow-wrap|hyphen|fill|stroke|border-collapse|border-spacing|caption-side|writing-mode|-webkit-(font|text|locale)|paint-order|dominant-baseline|orphans|widows)/;

function styleText(cs: CSSStyleDeclaration, base: Map<string, string>, parent: CSSStyleDeclaration | null = null): string {
  let out = "";
  for (const p of Array.from(cs)) {
    if (p.startsWith("--") || SKIP_PROPS.test(p)) continue;
    const v = cs.getPropertyValue(p);
    const line = WIDTH_OF_STYLE[p];
    if (base.get(p) !== v || (line && cs.getPropertyValue(line) !== "none") || (parent && INHERITED.test(p) && parent.getPropertyValue(p) !== v)) out += `${p}:${v};`;
  }
  return out;
}

/** A ::before or ::after as a real element of the copy: the glows, rings and icon marks drawn by CSS alone. */
function pseudoCopy(src: Element, which: "::before" | "::after", flow = false): Element | null {
  const cs = getComputedStyle(src, which);
  const content = cs.content;
  if (!content || content === "none" || content === "normal" || cs.display === "none") return null;
  const out = document.createElement("span");
  out.setAttribute("aria-hidden", "true");
  const text = /^(["'])(.*)\1$/.exec(content)?.[2];
  if (text) out.textContent = text.replace(/\\([0-9a-f]{1,6})\s?/gi, (_m, h: string) => String.fromCodePoint(parseInt(h, 16)));
  /* Against a plain span, and inline unless the page made it something else. */
  out.setAttribute("style", styleText(cs, defaultsFor("span"), getComputedStyle(src)) + (cs.display === "inline" ? "" : `display:${cs.display};`) + (flow ? pseudoFlow(cs) : ""));
  return out;
}

/** A canvas or a same-origin picture as data, so the drawing carries it. */
function asData(el: Element): string | null {
  try {
    if (el instanceof HTMLCanvasElement) return el.toDataURL();
    if (el instanceof HTMLImageElement && el.complete && el.naturalWidth) {
      const c = document.createElement("canvas");
      c.width = el.naturalWidth;
      c.height = el.naturalHeight;
      const ctx = c.getContext("2d");
      if (!ctx) return null;
      ctx.drawImage(el, 0, 0);
      return c.toDataURL();
    }
  } catch { /* another site's picture: left as its address */ }
  return null;
}

/** The copy: same tree, every element's worked-out style written on it. */
function copyOf(src: Element, families: Set<string>, flow = false, parent: CSSStyleDeclaration | null = null, clip: Crop | null = null): Node | null {
  if (SKIP_TAGS.has(src.tagName) || src.hasAttribute("data-dissect-ui")) return null;
  const cs = getComputedStyle(src);
  if (cs.display === "none") return null;
  families.add((cs.fontFamily.split(",")[0] ?? "").trim().replace(/^["']|["']$/g, ""));
  let out: Element;
  if (src instanceof HTMLCanvasElement || src instanceof HTMLImageElement || src instanceof HTMLVideoElement || src instanceof HTMLIFrameElement) {
    out = document.createElement("img");
    const data = asData(src);
    if (data) out.setAttribute("src", data);
    else if (src instanceof HTMLImageElement && src.currentSrc) out.setAttribute("src", src.currentSrc);
  } else {
    out = src.cloneNode(false) as Element;
    /* No link either: a copy's `<a href>` is drawn as a link (underlined) where the page's own styles said not to. */
    for (const a of [...out.attributes]) if (/^on/i.test(a.name) || a.name === "href") out.removeAttribute(a.name);
    if (src instanceof HTMLInputElement || src instanceof HTMLTextAreaElement) out.setAttribute("value", src.value);
    if (src instanceof HTMLTextAreaElement) out.textContent = src.value;
    /* 🎨 CHATLOOK: a part the pick found hidden behind something solid (`covered.ts`) keeps its place in the copy and
       draws nothing: no panes under the coordinator's messages. */
    /* 🎯 CROSSCHIP: outside a boxed area's picture an element keeps its place and copies nothing inside it. */
    const hidden = src.hasAttribute(COVERED) || (!!clip && outside(src, clip));
    const before = src instanceof SVGElement || hidden ? null : pseudoCopy(src, "::before", flow);
    if (before) out.appendChild(before);
    if (!hidden) for (const child of src.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) out.appendChild(child.cloneNode(false));
      else if (child.nodeType === Node.ELEMENT_NODE) {
        const c = copyOf(child as Element, families, flow, cs, clip);
        if (c) out.appendChild(c);
      }
    }
    const after = src instanceof SVGElement || hidden ? null : pseudoCopy(src, "::after", flow);
    if (after) out.appendChild(after);
  }
  /* A canvas, a video or a frame is carried as a picture, whose own size is not theirs: its measured size stays. */
  const sized = src instanceof HTMLCanvasElement || src instanceof HTMLVideoElement || src instanceof HTMLIFrameElement;
  out.setAttribute("style", styleText(cs, defaultsFor(src.tagName.toLowerCase()), parent) + (flow && !sized ? flowText(src) : "") + (src.hasAttribute(COVERED) ? "visibility:hidden;" : ""));
  return out;
}

/*
 * THE COPY THAT LAYS ITSELF OUT AGAIN (📐 STRETCH, J 20 Nov 2026: "resize like it was an actual programmed
 * feature"). The picture's copy carries every size as the browser measured it (`width: 368px` on every
 * element), so it is rigid: right at its own size and at no other. The flow copy carries the sizes as the
 * code wrote them: `auto`, a percentage, `flex: 1`, the grid's own tracks, the margins that centre. Those are
 * the computed values (`computedStyleMap`), where `getComputedStyle` answers the used ones. Laid in a box of
 * another size, it lays out as the real part would: rows widen, words wrap, an icon keeps its size.
 */
const FLOW_PROPS = [
  "width", "height", "min-width", "min-height", "max-width", "max-height",
  "inline-size", "block-size", "min-inline-size", "min-block-size", "max-inline-size", "max-block-size",
  "top", "right", "bottom", "left", "inset-block-start", "inset-block-end", "inset-inline-start", "inset-inline-end",
  "margin-top", "margin-right", "margin-bottom", "margin-left", "margin-block-start", "margin-block-end", "margin-inline-start", "margin-inline-end",
  "flex-basis", "grid-template-columns", "grid-template-rows", "grid-auto-columns", "grid-auto-rows",
  "transform", "translate", "transform-origin", "perspective-origin",
];
type StyleMap = { get(p: string): { toString(): string } | undefined | null };
const mapOf = (el: Element): StyleMap | null => {
  try { return (el as Element & { computedStyleMap?: () => StyleMap }).computedStyleMap?.() ?? null; } catch { return null; }
};
/** Whether this browser can read sizes as the code wrote them. */
export const canFlow = () => typeof Element !== "undefined" && "computedStyleMap" in Element.prototype;

/** The layout properties as the code wrote them, set after the measured ones so they win. */
function flowText(src: Element): string {
  const m = mapOf(src);
  if (!m) return "";
  let out = "";
  for (const p of FLOW_PROPS) {
    let v: string | undefined;
    try { v = m.get(p)?.toString(); } catch { v = undefined; }
    if (v) out += `${p}:${v};`;
  }
  return out;
}

/**
 * A ::before or ::after has no computed values to read, only measured ones. One drawn over its whole element
 * (a glow, a ring, a texture: the same distance in from both sides) is tied to both sides and grows with it;
 * one nearer the right or the foot is tied there; anything else keeps its size at the left and top.
 */
function pseudoFlow(cs: CSSStyleDeclaration): string {
  if (cs.position !== "absolute") return "";
  const n = (p: string) => parseFloat(cs.getPropertyValue(p));
  const l = n("left"), r = n("right"), t = n("top"), b = n("bottom");
  let out = "";
  if ([l, r].every(Number.isFinite)) out += Math.abs(l - r) <= 1 ? "width:auto;inline-size:auto;" : r < l ? "left:auto;inset-inline-start:auto;" : "right:auto;inset-inline-end:auto;";
  if ([t, b].every(Number.isFinite)) out += Math.abs(t - b) <= 1 ? "height:auto;block-size:auto;" : b < t ? "top:auto;inset-block-start:auto;" : "bottom:auto;inset-block-end:auto;";
  return out;
}

/** A file fetched for the picture, given up after a few seconds so one slow file never stalls the pick. */
const fetchSoon = (u: string) => fetch(u, { signal: AbortSignal.timeout(4000) }).then((res) => { if (!res.ok) throw new Error(String(res.status)); return res.blob(); });

const blobData = (b: Blob) => new Promise<string>((done, no) => { const r = new FileReader(); r.onload = () => done(String(r.result)); r.onerror = () => no(r.error); r.readAsDataURL(b); });

/** The @font-face rules for the families the part uses, their files carried as data. */
/* One pick draws each of its parts on its own too (🧲 DRAGIMG): the same fonts are read once, not once a part. */
const fontsRead = new Map<string, { at: number; css: Promise<string> }>();
function fontCss(families: Set<string>): Promise<string> {
  const key = [...families].sort().join("|");
  const had = fontsRead.get(key);
  if (had && Date.now() - had.at < 60_000) return had.css;
  const css = readFontCss(families);
  fontsRead.set(key, { at: Date.now(), css });
  return css;
}

async function readFontCss(families: Set<string>): Promise<string> {
  const rules: string[] = [];
  for (const sheet of [...document.styleSheets]) {
    let list: CSSRuleList;
    try { list = sheet.cssRules; } catch { continue; }
    for (const r of [...list]) {
      if (!(r instanceof CSSFontFaceRule)) continue;
      const fam = r.style.getPropertyValue("font-family").trim().replace(/^["']|["']$/g, "");
      if (families.has(fam)) rules.push(r.cssText.replace(/url\(["']?([^"')]+)["']?\)/g, (_m, u) => `url("${new URL(u, sheet.href ?? location.href).href}")`));
    }
  }
  let budget = 3_000_000;
  const out: string[] = [];
  for (const rule of rules.slice(0, 24)) {
    let text = rule;
    for (const [, u = ""] of rule.matchAll(/url\("([^"]+)"\)/g)) {
      if (!u || u.startsWith("data:") || budget <= 0) continue;
      try {
        const b = await fetchSoon(u);
        budget -= b.size;
        text = text.replace(u, await blobData(b));
      } catch { /* the face is left by its address */ }
    }
    out.push(text);
  }
  return out.join("\n");
}

/*
 * A picture drawn from an SVG loads nothing from the network: every url() in the copy's styles (a texture behind
 * a key, an icon drawn as a mask, a border image) is fetched now and carried as data, or it drew blank
 * (🪞 TWIN: the flag key's streaked green came across flat).
 */
async function inlineUrls(xhtml: string): Promise<string> {
  const found = new Set<string>();
  for (const m of xhtml.matchAll(/url\((?:&quot;|["'])?([^"')&]+?)(?:&quot;|["'])?\)/g)) if (m[1] && !m[1].startsWith("data:") && !m[1].startsWith("#")) found.add(m[1]);
  let budget = 6_000_000;
  let out = xhtml;
  for (const u of [...found].slice(0, 40)) {
    if (budget <= 0) break;
    try {
      const b = await fetchSoon(new URL(u.replace(/&amp;/g, "&"), location.href).href);
      budget -= b.size;
      const data = await blobData(b);
      out = out.split(u).join(data);
    } catch { /* another site's file: left by its address */ }
  }
  return out;
}

export interface Snapshot { blob: Blob; w: number; h: number }
/** A box on screen, in screen pixels. */
export interface Crop { x: number; y: number; w: number; h: number }
/** Nothing of `e` can show in the box: it is off it, and it clips what hangs out of it (or holds nothing). */
function outside(e: Element, c: Crop): boolean {
  const r = e.getBoundingClientRect();
  if (!r.width || !r.height) return false;
  return (r.right <= c.x || r.left >= c.x + c.w || r.bottom <= c.y || r.top >= c.y + c.h) && (!e.childElementCount || getComputedStyle(e).overflow !== "visible");
}

const clear = (c: string) => !c || c === "transparent" || /^rgba\(.*,\s*0\)$/.test(c);

/** The colour the part stands on: the nearest part around it with a ground of its own (round corners show it, as live). */
function behind(el: Element): string {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const c = getComputedStyle(p).backgroundColor;
    if (!clear(c)) return c;
  }
  const html = getComputedStyle(document.documentElement).backgroundColor;
  return clear(html) ? "#000" : html;
}

/** A picture of `el` as it stands now, at its own size. */
/**
 * `ground: false`: nothing painted behind the part (a part laid over its piece on the board, 🧲 DRAGIMG), where a
 * whole pick is drawn on the page's own colour.
 */
export async function snapshot(el: Element, { ground = true, scale: want, crop }: { ground?: boolean; scale?: number; crop?: Crop } = {}): Promise<Snapshot> {
  const r = el.getBoundingClientRect();
  const fullW = Math.max(1, Math.round(r.width)), fullH = Math.max(1, Math.round(r.height));
  /* 🎯 CROSSCHIP: `crop` draws only that box of the part; `scale` asks for more pixels than the screen's own. */
  const w = crop ? Math.max(1, Math.round(crop.w)) : fullW;
  const h = crop ? Math.max(1, Math.round(crop.h)) : fullH;
  const families = new Set<string>();
  const copy = copyOf(el, families, false, null, crop ?? null) as HTMLElement | null;
  if (!copy) throw new Error("That part is not drawn, so it has no picture.");
  /* The part where it stands, not where the page put it. */
  copy.style.margin = "0";
  copy.style.position = "relative";
  copy.style.inset = "auto";
  copy.style.transform = "none";
  /* A transform, so a fixed part inside the copy is placed from the copy too, not from the picture's corner. */
  if (crop) copy.style.transform = `translate(${r.left - crop.x}px, ${r.top - crop.y}px)`;
  copy.style.width = `${fullW}px`;
  copy.style.height = `${fullH}px`;
  copy.style.boxSizing = "border-box";
  /* Read before the first wait: a caller that hides parts for this picture puts them back as soon as it returns. */
  const page = ground ? behind(el) : "transparent";
  const fonts = await fontCss(families);
  const xhtml = await inlineUrls(new XMLSerializer().serializeToString(copy));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><foreignObject x="0" y="0" width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml" style="width:${w}px;height:${h}px;overflow:hidden;background:${page}">${fonts ? `<style>${fonts}</style>` : ""}${xhtml}</div></foreignObject></svg>`;
  const svgBlob = new Blob([svg], { type: "image/svg+xml" });
  try {
    /* 🎯 CROSSCHIP: Chrome will not give back the pixels of an SVG page drawn from a blob address, only from a data one; where real
       pixels are asked for (a chip's picture, to cut and move), it is read from data. */
    const url = want ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` : URL.createObjectURL(svgBlob);
    try {
      const img = new Image();
      img.src = url;
      await Promise.race([img.decode(), new Promise((_, no) => setTimeout(() => no(new Error("slow")), 8000))]);
      const scale = Math.min(want ?? Math.min(2, window.devicePixelRatio || 1), 8192 / Math.max(w, h));
      const c = document.createElement("canvas");
      c.width = Math.round(w * scale);
      c.height = Math.round(h * scale);
      const ctx = c.getContext("2d");
      /* No canvas to be had: the SVG is the picture. */
      if (!ctx) return { blob: svgBlob, w, h };
      ctx.scale(scale, scale);
      ctx.drawImage(img, 0, 0, w, h);
      const png = await new Promise<Blob | null>((done) => c.toBlob(done, "image/png"));
      if (png) return { blob: png, w, h };
    } finally {
      if (!want) URL.revokeObjectURL(url);
    }
  } catch { /* the browser would not draw it: the SVG is the picture */ }
  return { blob: svgBlob, w, h };
}

/** The mark on the flow copy's outer box, and on the part itself inside it. */
export const FLOW_STAGE = "data-flow-stage";
export const FLOW_ROOT = "data-flow-root";

/** The flow copy as a picture file: an SVG with no view box and no size of its own, so drawn at any size it is laid out at that size (`data-w`, `data-h`: the size it was last kept at). */
export function flowSvg(stageXhtml: string, w: number, h: number): Blob {
  return new Blob([`<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" data-w="${w}" data-h="${h}"><foreignObject x="0" y="0" width="100%" height="100%">${stageXhtml}</foreignObject></svg>`], { type: "image/svg+xml" });
}

/**
 * `el` as a copy that lays itself out again at any size (see `flowText`), or null where the browser cannot
 * read sizes as written. The part fills the picture; how tall and wide the code made it is kept on it
 * (`data-flow-w`, `data-flow-h`), so a part as tall as its contents can be asked how tall they are now.
 */
export async function flowSnapshot(el: Element): Promise<Snapshot | null> {
  if (!canFlow()) return null;
  const r = el.getBoundingClientRect();
  const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
  const families = new Set<string>();
  const copy = copyOf(el, families, true) as HTMLElement | null;
  if (!copy) return null;
  const m = mapOf(el);
  copy.setAttribute(FLOW_ROOT, "");
  copy.setAttribute("data-flow-w", m?.get("width")?.toString() ?? "auto");
  copy.setAttribute("data-flow-h", m?.get("height")?.toString() ?? "auto");
  for (const [p, v] of [["margin", "0"], ["position", "relative"], ["inset", "auto"], ["transform", "none"], ["translate", "none"], ["width", "100%"], ["height", "100%"], ["inline-size", "100%"], ["block-size", "100%"], ["min-width", "0"], ["max-width", "none"], ["min-height", "0"], ["max-height", "none"], ["box-sizing", "border-box"], ["flex", "none"]] as const) copy.style.setProperty(p, v);
  const fonts = await fontCss(families);
  const xhtml = await inlineUrls(new XMLSerializer().serializeToString(copy));
  const stage = `<div xmlns="http://www.w3.org/1999/xhtml" ${FLOW_STAGE}="" style="width:100%;height:100%;overflow:hidden;background:${behind(el)}">${fonts ? `<style>${fonts}</style>` : ""}${xhtml}</div>`;
  return { blob: flowSvg(stage, w, h), w, h };
}
