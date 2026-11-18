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

function styleText(el: Element): string {
  const cs = getComputedStyle(el);
  const base = defaultsFor(el.tagName.toLowerCase());
  let out = "";
  for (const p of Array.from(cs)) {
    if (p.startsWith("--") || SKIP_PROPS.test(p)) continue;
    const v = cs.getPropertyValue(p);
    if (base.get(p) !== v) out += `${p}:${v};`;
  }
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
      c.getContext("2d")!.drawImage(el, 0, 0);
      return c.toDataURL();
    }
  } catch { /* another site's picture: left as its address */ }
  return null;
}

/** The copy: same tree, every element's worked-out style written on it. */
function copyOf(src: Element, families: Set<string>): Node | null {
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
    for (const a of [...out.attributes]) if (/^on/i.test(a.name)) out.removeAttribute(a.name);
    if (src instanceof HTMLInputElement || src instanceof HTMLTextAreaElement) out.setAttribute("value", src.value);
    if (src instanceof HTMLTextAreaElement) out.textContent = src.value;
    for (const child of src.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) out.appendChild(child.cloneNode(false));
      else if (child.nodeType === Node.ELEMENT_NODE) {
        const c = copyOf(child as Element, families);
        if (c) out.appendChild(c);
      }
    }
  }
  out.setAttribute("style", styleText(src));
  return out;
}

const blobData = (b: Blob) => new Promise<string>((done, no) => { const r = new FileReader(); r.onload = () => done(String(r.result)); r.onerror = () => no(r.error); r.readAsDataURL(b); });

/** The @font-face rules for the families the part uses, their files carried as data. */
async function fontCss(families: Set<string>): Promise<string> {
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
        const b = await (await fetch(u)).blob();
        budget -= b.size;
        text = text.replace(u, await blobData(b));
      } catch { /* the face is left by its address */ }
    }
    out.push(text);
  }
  return out.join("\n");
}

export interface Snapshot { blob: Blob; w: number; h: number }

/** A picture of `el` as it stands now, at its own size. */
export async function snapshot(el: Element): Promise<Snapshot> {
  const r = el.getBoundingClientRect();
  const w = Math.max(1, Math.round(r.width));
  const h = Math.max(1, Math.round(r.height));
  const families = new Set<string>();
  const copy = copyOf(el, families) as HTMLElement | null;
  if (!copy) throw new Error("That part is not drawn, so it has no picture.");
  /* The part where it stands, not where the page put it. */
  copy.style.margin = "0";
  copy.style.position = "relative";
  copy.style.inset = "auto";
  copy.style.transform = "none";
  copy.style.width = `${w}px`;
  copy.style.height = `${h}px`;
  copy.style.boxSizing = "border-box";
  const fonts = await fontCss(families);
  const page = getComputedStyle(document.body).backgroundColor;
  const xhtml = new XMLSerializer().serializeToString(copy);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><foreignObject x="0" y="0" width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml" style="width:${w}px;height:${h}px;overflow:hidden;background:${page}">${fonts ? `<style>${fonts}</style>` : ""}${xhtml}</div></foreignObject></svg>`;
  const svgBlob = new Blob([svg], { type: "image/svg+xml" });
  try {
    const url = URL.createObjectURL(svgBlob);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const scale = Math.min(2, window.devicePixelRatio || 1, 8192 / Math.max(w, h));
      const c = document.createElement("canvas");
      c.width = Math.round(w * scale);
      c.height = Math.round(h * scale);
      const ctx = c.getContext("2d")!;
      ctx.scale(scale, scale);
      ctx.drawImage(img, 0, 0, w, h);
      const png = await new Promise<Blob | null>((done) => c.toBlob(done, "image/png"));
      if (png) return { blob: png, w, h };
    } finally {
      URL.revokeObjectURL(url);
    }
  } catch { /* the browser would not draw it: the SVG is the picture */ }
  return { blob: svgBlob, w, h };
}
