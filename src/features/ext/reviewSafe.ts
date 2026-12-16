/**
 * ♊ GEMREVIEW: Gemini's drawings made safe to look at (items 9 and 10 of c87's audit). Pure: the DOMPurify instance is
 * handed in (the browser's own in the Builder, a JSDOM one in tests/gemreview.mjs).
 *
 *   SVG: cleaned like an account's upload (src/app/api/account/svg.ts: the same forbidden tags and the same check on
 *   CSS that fetches or runs), then drawn only as <img src="data:image/svg+xml,…">, where a browser runs no script and
 *   loads nothing from outside.
 *   HTML: cleaned (no script, form, link, frame, meta, base; no event handlers), then shown only in an iframe whose
 *   sandbox is present and EMPTY, with a policy first in its head that loads nothing from outside: it cannot run, post,
 *   open windows or call home.
 */
export type Purify = { sanitize: (s: string, cfg: Record<string, unknown>) => unknown };

export const DRAWING_MAX = 400 * 1024;
const SVG_FORBID = ["script", "foreignObject", "handler", "listener", "animate", "set", "animateMotion", "animateTransform", "animateColor", "iframe", "embed", "object", "audio", "video"];
const HTML_FORBID = ["script", "iframe", "frame", "frameset", "object", "embed", "form", "input", "button", "textarea", "select", "option", "meta", "link", "base", "portal", "noscript", "template", "audio", "video", "source", "track"];
/** In a stylesheet or style attribute: anything that fetches (`url(` to anywhere but a `#id` or a data: picture, `@import`), or runs. */
const BAD_CSS = /@import|expression\s*\(|javascript:|url\(\s*(?!['"]?\s*(?:#|data:image\/))/i;
/** The policy the HTML view carries before anything else. */
export const REVIEW_CSP = "default-src 'none'; img-src data:; style-src 'unsafe-inline'; font-src data:; form-action 'none'; base-uri 'none'";

const bytes = (s: string) => new TextEncoder().encode(s).length;
/** Style blocks and style attributes that would fetch or run are dropped whole. */
function dropBadCss(s: string): string {
  return s
    .replace(/<style\b[^>]*>([\s\S]*?)<\/style>/gi, (m, css: string) => (BAD_CSS.test(css) ? "" : m))
    .replace(/\sstyle\s*=\s*("[^"]*"|'[^']*')/gi, (m, v: string) => (BAD_CSS.test(v.replace(/&quot;|&#39;/g, "'")) ? "" : m));
}

/** A cleaned SVG, or null when it is not one (or too big). */
export function safeSvg(code: string, purify: Purify): string | null {
  if (!code || bytes(code) > DRAWING_MAX || !/<svg[\s>]/i.test(code)) return null;
  const t = purify.sanitize(code, { USE_PROFILES: { svg: true, svgFilters: true }, FORBID_TAGS: SVG_FORBID, FORBID_ATTR: ["srcset", "ping", "target"], ALLOW_DATA_ATTR: false, ALLOW_UNKNOWN_PROTOCOLS: false });
  if (typeof t !== "string" || !/<svg[\s>]/i.test(t)) return null;
  /* Links to outside pictures go too: an <img> would not load them, but nothing outside is named in what we keep. */
  const out = dropBadCss(t).replace(/\s(?:xlink:)?href\s*=\s*("(?!#|data:image\/)[^"]*"|'(?!#|data:image\/)[^']*')/gi, "");
  return /<svg[\s>]/i.test(out) ? out : null;
}
/** The address an <img> draws a cleaned SVG from. */
export const svgDataUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

/** A whole document for the empty-sandbox iframe, or null when nothing is left. */
export function safeHtml(code: string, purify: Purify): string | null {
  if (!code || bytes(code) > DRAWING_MAX) return null;
  const t = purify.sanitize(code, { WHOLE_DOCUMENT: true, FORBID_TAGS: HTML_FORBID, FORBID_ATTR: ["href", "action", "formaction", "srcset", "ping", "target", "http-equiv", "srcdoc"], ALLOW_DATA_ATTR: false, ALLOW_UNKNOWN_PROTOCOLS: false, ADD_TAGS: ["style"] });
  if (typeof t !== "string") return null;
  let doc = dropBadCss(t).replace(/^\s*<!doctype[^>]*>/i, "");
  /* src only as a data: picture; anything else would be blocked by the policy anyway, so it is not kept. */
  doc = doc.replace(/\ssrc\s*=\s*("(?!data:image\/)[^"]*"|'(?!data:image\/)[^']*')/gi, "");
  const meta = `<meta http-equiv="Content-Security-Policy" content="${REVIEW_CSP}"><meta name="referrer" content="no-referrer">`;
  if (/<head[^>]*>/i.test(doc)) doc = doc.replace(/<head[^>]*>/i, (h) => `${h}${meta}`);
  else if (/<html[^>]*>/i.test(doc)) doc = doc.replace(/<html[^>]*>/i, (h) => `${h}<head>${meta}</head>`);
  else doc = `<html><head>${meta}</head><body>${doc}</body></html>`;
  if (!/<body[^>]*>[\s\S]*\S[\s\S]*<\/body>/i.test(doc)) return null;
  return `<!doctype html>${doc}`;
}
