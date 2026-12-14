"use client";
/**
 * 🧊 FREEZE (J, 27 Nov 2026: "i was trying to get to a popup that only exists on hover … the page needs to freeze when
 * i select with a command like markup"): while Mark up is on, whatever was shown under the pointer stays.
 *
 * Three things close a hover popup when Mark up's layer comes over it, and each is held off until Mark up closes:
 *   1. the "pointer left" events the browser sends the page (out and leave, mouse and pointer): swallowed on their way
 *      down, so neither React nor anything else hears them;
 *   2. CSS `:hover`, which goes as soon as the pointer is over the layer: every `:hover` rule is copied to a
 *      `[data-frozen-hover]` twin and the parts that were hovered carry that mark;
 *   3. a popup's "pressed outside" and "focus went outside" listeners (Radix menus, tooltips, hover cards) on the
 *      document: Mark up's own presses stop there (`holdOutside`, called from the layer), after Mark up has had them.
 *
 * The switch is "Freeze the page when Mark up starts" (`markup.freeze`), on by default.
 */
import { getSetting } from "@/core/settings/store";

export const FREEZE_SETTING = "markup.freeze";
/** Mark up's own parts: events in them are never swallowed. */
const OURS = "[data-markup-layer], [data-markup-slot], [data-markup-dock], [data-markup-ui], [data-markup-ghosts]";
const LEAVES = ["pointerout", "pointerleave", "mouseout", "mouseleave"] as const;
const MARK = "data-frozen-hover";

let frozen = false;
let added: { parent: CSSStyleSheet | CSSGroupingRule | CSSStyleRule; rule: CSSRule }[] = [];

const ours = (t: EventTarget | null) => t instanceof Element && !!t.closest(OURS);
/** The leaves held back, by kind and part, to be handed on when the page moves again. */
let held = new Map<string, { target: Element; type: string; init: PointerEventInit & { pointer: boolean } }>();
let n = 0;
const swallow = (e: Event) => {
  if (!frozen || ours(e.target)) return;
  e.stopImmediatePropagation();
  const t = e.target as Element, m = e as PointerEvent;
  const id = (t as Element & { __frozenId?: number }).__frozenId ??= ++n;
  held.set(`${e.type}:${id}`, { target: t, type: e.type, init: { bubbles: e.bubbles, cancelable: e.cancelable, composed: true, clientX: m.clientX, clientY: m.clientY, relatedTarget: m.relatedTarget, pointerId: m.pointerId, pointerType: m.pointerType, pointer: e.type.startsWith("pointer") } });
};

/** After Mark up's layer is gone: each part the pointer is no longer over hears the leave it missed, so its popup closes. */
let leaving: { timer: number; list: typeof held } | null = null;
function handOn(list: typeof held) {
  const timer = window.setTimeout(() => {
    leaving = null;
    for (const { target, type, init } of list.values()) {
      if (!target.isConnected || target.matches(":hover")) continue;
      const { pointer, ...rest } = init;
      target.dispatchEvent(pointer ? new PointerEvent(type, rest) : new MouseEvent(type, rest));
    }
  }, 60);
  leaving = { timer, list };
}

/** Copies every `:hover` rule under `list` to a twin keyed on the mark, beside it. */
function twin(parent: CSSStyleSheet | CSSGroupingRule | CSSStyleRule) {
  let rules: CSSRuleList;
  try { rules = parent.cssRules; } catch { return; /* another origin's sheet */ }
  for (let i = rules.length - 1; i >= 0; i--) {
    const r = rules[i]!;
    if ("cssRules" in r && (r as CSSGroupingRule).cssRules?.length) twin(r as CSSGroupingRule | CSSStyleRule);
    if (!(r instanceof CSSStyleRule) || !r.selectorText.includes(":hover")) continue;
    const text = r.cssText.replace(r.selectorText, r.selectorText.replace(/:hover/g, `[${MARK}]`));
    try {
      const at = (parent as CSSStyleSheet).insertRule(text, i + 1);
      added.push({ parent, rule: parent.cssRules[at]! });
    } catch { /* a rule this browser will not copy: that one popup may close */ }
  }
}

function unTwin() {
  for (const { parent, rule } of added.reverse()) {
    try {
      const list = parent.cssRules;
      for (let i = 0; i < list.length; i++) if (list[i] === rule) { (parent as CSSStyleSheet).deleteRule(i); break; }
    } catch { /* already gone */ }
  }
  added = [];
}

export const isFrozen = () => frozen;

/** Freezes the page as it is now. Called before Mark up's layer is drawn, so nothing has left yet. */
export function freeze() {
  if (frozen || typeof window === "undefined" || getSetting<boolean>(FREEZE_SETTING) === false) return;
  frozen = true;
  /* 🖍 MARKNOTES: frozen again before the last leaves were handed on: they wait for this thaw. */
  if (leaving) { window.clearTimeout(leaving.timer); held = leaving.list; leaving = null; }
  for (const t of LEAVES) window.addEventListener(t, swallow, true);
  for (const el of document.querySelectorAll(":hover")) el.setAttribute(MARK, "");
  for (const s of [...document.styleSheets]) twin(s);
  document.documentElement.setAttribute("data-page-frozen", "");
}

export function unfreeze() {
  if (!frozen) return;
  frozen = false;
  for (const t of LEAVES) window.removeEventListener(t, swallow, true);
  handOn(held);
  held = new Map();
  for (const el of document.querySelectorAll(`[${MARK}]`)) el.removeAttribute(MARK);
  unTwin();
  document.documentElement.removeAttribute("data-page-frozen");
}

/**
 * For Mark up's own presses and focus: once Mark up has had them, the document's other listeners (a popup's
 * "outside" check) do not. React hands every event out from the document, so this runs after Mark up's handlers.
 */
export function holdOutside(e: { nativeEvent: Event }) {
  if (frozen) e.nativeEvent.stopImmediatePropagation();
}
