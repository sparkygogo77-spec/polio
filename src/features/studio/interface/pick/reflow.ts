"use client";
/**
 * A PICKED PART LAID OUT AGAIN AT ANOTHER SIZE (📐 STRETCH, J 20 Nov 2026:
 * "resize like it was an actual programmed feature").
 *
 * A pick keeps, beside its picture, a copy of itself that still knows how it
 * is laid out (`snapshot.ts#flowSnapshot`): an SVG file whose inside is the
 * part's own elements with their sizes as the code wrote them. Drawn as a
 * picture at any size, the browser lays it out at that size. Here the same
 * copy is opened as real elements, so that while a hand drags an edge:
 *   - it is shown over the picture, laid out live at the size under the hand;
 *   - each inner part's box is read off it, so the named parts on the board
 *     go where their elements went;
 *   - one inner part can be given a size of its own (the hand on ITS edge),
 *     and everything round it makes room as the real panel would;
 *   - on release it is written out as the pick's new picture.
 * The elements are in a shadow root with nothing inherited, so they draw as
 * they do inside the picture file.
 */
import { bytesFor, put, type Picture } from "@/features/studio/pictures/pictures";
import { FLOW_ROOT, FLOW_STAGE, flowSvg } from "./snapshot";

export interface FlowBox { x: number; y: number; w: number; h: number }

export interface Flow {
  /** Whether the part was as tall as its contents when it was opened: then its height follows them. */
  readonly hugs: boolean;
  /** Show it over `over` (the pick's part on the board), or put it away. */
  show(over: HTMLElement | null): void;
  /** Lay it out in a box this size. */
  size(w: number, h: number): void;
  /** Give inner part `n` a size of its own on the sides named; null leaves that side to the layout. */
  hold(n: string, w: number | null, h: number | null): void;
  /** Forget the sizes given since `mark()`. */
  mark(): void;
  back(): void;
  /** Every numbered inner part's box, in the copy's own px from its top left. */
  boxes(): Map<string, FlowBox>;
  /** How tall the contents are at this width. */
  natural(): number;
  /** The copy as it stands, as a picture file. */
  file(w: number, h: number): Blob;
}

const flows = new Map<string, Flow>();
const opening = new Map<string, Promise<Flow | null>>();

function build(text: string): Flow | null {
  const doc = new DOMParser().parseFromString(text, "image/svg+xml");
  const from = doc.querySelector(`[${FLOW_STAGE}]`);
  if (!from) return null;
  const stage = document.importNode(from, true) as HTMLElement;
  const root = stage.querySelector(`[${FLOW_ROOT}]`) as HTMLElement | null;
  if (!root || !stage.style) return null;
  const host = document.createElement("div");
  host.setAttribute("data-flow-host", "");
  host.setAttribute("aria-hidden", "true");
  /* Nothing of the board's reaches in: the copy carries every style it needs, as it does inside the picture file. */
  host.style.cssText = "all:initial;position:absolute;left:0;top:0;display:block;pointer-events:none;overflow:hidden;contain:layout style;";
  host.attachShadow({ mode: "open" }).appendChild(stage);
  let w = 0, h = 0;
  let marked: Map<HTMLElement, string> | null = null;
  const park = () => { host.style.visibility = "hidden"; host.style.position = "fixed"; host.style.left = "-99999px"; if (host.parentElement !== document.body) document.body.appendChild(host); };
  /* How much the board's zoom draws it bigger: boxes are read in the copy's own px. */
  const scale = () => { const r = host.getBoundingClientRect(); return host.offsetWidth > 0 && r.width > 0 ? r.width / host.offsetWidth : 1; };
  const heightOf = () => {
    const was = [root.style.height, root.style.getPropertyValue("block-size")];
    root.style.height = "auto"; root.style.setProperty("block-size", "auto");
    const out = root.getBoundingClientRect().height / scale();
    root.style.height = was[0] ?? ""; root.style.setProperty("block-size", was[1] ?? "");
    return out;
  };
  const flow: Flow = {
    hugs: false,
    show(over) {
      if (!over) { park(); return; }
      host.style.visibility = "visible"; host.style.position = "absolute"; host.style.left = "0";
      if (host.parentElement !== over) over.appendChild(host);
    },
    size(nw, nh) {
      w = nw; h = nh;
      host.style.width = `${nw}px`; host.style.height = `${nh}px`;
    },
    mark() { marked = new Map(); },
    back() { if (marked) for (const [el, css] of marked) el.style.cssText = css; marked = null; },
    hold(n, hw, hh) {
      const el = stage.querySelector(`[data-dissect-n="${n}"]`) as HTMLElement | null;
      if (!el) return;
      if (marked && !marked.has(el)) marked.set(el, el.style.cssText);
      const set = (p: string, v: string) => el.style.setProperty(p, v);
      /* The hand's size stands: not grown or shrunk by a flex row it is in, not capped by a limit of its own. */
      if (hw !== null) { set("width", `${Math.max(1, hw)}px`); set("inline-size", `${Math.max(1, hw)}px`); set("min-width", "0"); set("max-width", "none"); set("box-sizing", "border-box"); }
      if (hh !== null) { set("height", `${Math.max(1, hh)}px`); set("block-size", `${Math.max(1, hh)}px`); set("min-height", "0"); set("max-height", "none"); set("box-sizing", "border-box"); }
      const dir = el.parentElement ? getComputedStyle(el.parentElement) : null;
      if (dir && /flex/.test(dir.display)) {
        const row = !dir.flexDirection.startsWith("column");
        if ((row && hw !== null) || (!row && hh !== null)) { set("flex-grow", "0"); set("flex-shrink", "0"); set("flex-basis", "auto"); }
        if ((row && hh !== null) || (!row && hw !== null)) set("align-self", "flex-start");
      }
    },
    boxes() {
      const out = new Map<string, FlowBox>();
      const k = scale();
      const o = stage.getBoundingClientRect();
      for (const el of stage.querySelectorAll("[data-dissect-n]")) {
        const r = el.getBoundingClientRect();
        out.set(el.getAttribute("data-dissect-n")!, { x: (r.left - o.left) / k, y: (r.top - o.top) / k, w: r.width / k, h: r.height / k });
      }
      return out;
    },
    natural: heightOf,
    file(fw, fh) {
      return flowSvg(new XMLSerializer().serializeToString(stage), Math.max(1, Math.round(fw)), Math.max(1, Math.round(fh)));
    },
  };
  park();
  return flow;
}

/** The flow copy kept under `pic`, opened once; null when its file is gone or is not one. */
export function openFlow(pic: Picture): Promise<Flow | null> {
  const had = flows.get(pic.id);
  if (had) return Promise.resolve(had);
  let p = opening.get(pic.id);
  if (!p) {
    p = (async () => {
      const blob = await bytesFor(pic);
      if (!blob) return null;
      const flow = build(await blob.text());
      if (flow) {
        flow.size(pic.w || 1, pic.h || 1);
        (flow as { hugs: boolean }).hugs = Math.abs(flow.natural() - (pic.h || 1)) <= 1.5;
        flows.set(pic.id, flow);
      }
      return flow;
    })().catch(() => null).finally(() => opening.delete(pic.id));
    opening.set(pic.id, p);
  }
  return p;
}

/** The opened copy, if it is open already (a drag cannot wait). */
export const flowNow = (pic: Picture): Flow | null => flows.get(pic.id) ?? null;

/** Keep the copy as it stands as a new picture file; the open copy is that file's from now on. */
export async function keepFlow(was: Picture, flow: Flow, w: number, h: number, alt: string): Promise<Picture> {
  const pic = { ...(await put(flow.file(w, h), { alt, name: alt })), w: Math.round(w), h: Math.round(h) };
  flows.delete(was.id);
  flows.set(pic.id, flow);
  (flow as { hugs: boolean }).hugs = Math.abs(flow.natural() - h) <= 1.5;
  return pic;
}
