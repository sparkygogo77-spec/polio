/**
 * A page's box laid over the board's pane, above the console (Usage, the skill tree). ♊ NEONFIX: it is fitted when
 * something that places it changes (the pane or a neighbour resizing, the window, the console's height on the studio root,
 * a layout transition ending), at most once a frame, in place of measuring the page on every frame. ⚡ GROUNDWORK: shared.
 * Returns how to stop.
 */
export function fitStage(box: HTMLElement, least: number): () => void {
  let raf = 0, was = "", seen: HTMLElement | null | undefined;
  const soon = () => { if (!raf) raf = requestAnimationFrame(fit); };
  const sizes = new ResizeObserver(soon), changes = new MutationObserver(soon);
  const watch = (pane: HTMLElement | null) => {
    seen = pane;
    sizes.disconnect(); changes.disconnect();
    sizes.observe(document.documentElement);
    const root = document.querySelector<HTMLElement>("[data-studio-root]");
    if (root) { sizes.observe(root); changes.observe(root, { attributes: true, attributeFilter: ["style", "class"] }); }
    /* The pane's neighbours too: one of them growing moves the pane. With no pane yet, wait for the page to bring one. */
    if (pane) { sizes.observe(pane); for (const beside of Array.from(pane.parentElement?.children ?? [])) sizes.observe(beside); }
    else changes.observe(document.body, { childList: true, subtree: true });
  };
  const fit = () => {
    raf = 0;
    const pane = document.querySelector<HTMLElement>("[data-studio-scroll]");
    if (pane !== seen) watch(pane);
    const r = pane?.getBoundingClientRect() ?? { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
    const below = parseFloat(getComputedStyle(pane ?? document.documentElement).getPropertyValue("--console-h")) || 0;
    const now = `${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.width)},${Math.max(least, Math.round(r.height - below))}`;
    if (now !== was) { was = now; const [l, t, w, h] = now.split(","); Object.assign(box.style, { left: `${l}px`, top: `${t}px`, width: `${w}px`, height: `${h}px` }); }
  };
  fit();
  window.addEventListener("resize", soon);
  window.addEventListener("transitionend", soon);
  return () => { cancelAnimationFrame(raf); sizes.disconnect(); changes.disconnect(); window.removeEventListener("resize", soon); window.removeEventListener("transitionend", soon); };
}
