/**
 * 🎛 KNOBS: folding and hiding the messages a page marks `data-cp-item`, and the Customise panel's own layout. A folded
 * message (one that is a <details> already folds itself, and is left alone) opens with a press (`data-cp-open`, set by `foldPress`) or when something inside it has the keyboard.
 */
const folded = (kind: "tool" | "prompt", attr: string) => `[data-cpages][${attr}="fold"] [data-cp-item="${kind}"]:not(details):not([data-cp-open]):not(:focus-within)`;
export const LOOK_CSS = `
[data-cpages][data-cp-tools="hide"] [data-cp-item="tool"]{display:none!important}
${folded("tool", "data-cp-tools")}{max-height:calc(var(--cp-font,14px)*var(--cp-line,1.5) + 8px)}
${folded("prompt", "data-cp-prompts")}{max-height:calc(var(--cp-font,14px)*var(--cp-line,1.5)*2 + 8px)}
${folded("tool", "data-cp-tools")},${folded("prompt", "data-cp-prompts")}{overflow:hidden!important;flex-shrink:0;cursor:pointer;-webkit-mask-image:linear-gradient(to bottom,#000 calc(100% - 9px),#0006);mask-image:linear-gradient(to bottom,#000 calc(100% - 9px),#0006)}
[data-cpages]:has([data-cpage-body] [data-cp-item]) [data-cplook-sample]{display:none}
[data-cplook]{container:cplook/inline-size;display:flex;flex-direction:column;flex:0 1 auto;min-height:0;max-height:62%;margin:0 6px 6px;border:1px solid #35c8ff8c;border-radius:9px;background:rgb(12,10,24);color:#f6f1ff;font:600 12.5px/18px Inter,system-ui,sans-serif;outline:none;overflow:hidden}
[data-cplook-host]>[data-cplook]{max-height:100%}
[data-cplook-head]{display:flex;flex:none;align-items:center;gap:6px;padding:6px 8px;border-bottom:1px solid #35c8ff3d}
[data-cplook-scroll]{min-height:0;overflow-y:auto;padding:8px;display:flex;flex-direction:column;gap:12px}
[data-cplook-group]{display:flex;flex-direction:column;gap:6px;min-width:0}
[data-cplook-group]>h3{margin:0;font-size:12px;font-weight:800;color:#35c8ff}
[data-cplook-row]{display:grid;grid-template-columns:150px minmax(0,1fr) 48px 24px;align-items:center;gap:8px;min-height:26px}
[data-cplook-row]>output{text-align:right;font-variant-numeric:tabular-nums;color:#fff}
[data-cplook-wrap]{display:flex;flex-wrap:wrap;gap:5px;align-items:center;min-width:0}
[data-cplook] input[type=range]{width:100%;min-width:0;accent-color:#35c8ff;cursor:pointer}
[data-cplook] :is(input:not([type=range]),textarea){min-width:0;background:#000;color:#fff;border:1px solid #ffffff4d;border-radius:6px;padding:3px 7px;font:inherit}
[data-cplook] button{display:inline-flex;align-items:center;justify-content:center;gap:4px;min-height:24px;padding:0 8px;border-radius:6px;border:1px solid #ffffff3d;background:#17132b;color:#f6f1ff;font:700 12px/16px Inter,system-ui,sans-serif;cursor:pointer;white-space:nowrap}
[data-cplook] button:active{transform:scale(.97)}
[data-cplook] button[aria-pressed=true]{background:#35c8ff;border-color:#35c8ff;color:#06080f}
[data-cplook] button[aria-disabled=true]{opacity:.35;cursor:default}
[data-cplook] button[data-bare]{padding:0;width:24px}
[data-cplook] :is(button,input,textarea):focus-visible,[data-cplook-key]:focus-visible{outline:2px solid #ffc83d;outline-offset:1px}
[data-cplook-page]{display:inline-flex;border-radius:7px}
[data-cplook-page] button{border-radius:0;margin-left:-1px}
[data-cplook-page] button:first-child{border-radius:6px 0 0 6px;margin-left:0}
[data-cplook-page] button:last-child{border-radius:0 6px 6px 0}
[data-cplook-sample]{height:104px;flex:none;overflow:auto;resize:vertical;border:1px dashed #ffffff33;border-radius:7px;padding:6px 8px}
[data-cplook-sample]>div{max-width:var(--cp-width);display:flex;flex-direction:column;gap:var(--cp-gap);font-size:var(--cp-font);line-height:var(--cp-line)}
@container cplook (max-width:430px){[data-cplook-row]{grid-template-columns:104px minmax(0,1fr) 42px 24px;gap:6px}}
@container cpanel (max-width:500px){
:is([data-cpage-keys][data-tall],[data-cpages="line"]>[data-cpage-keys]){flex-wrap:wrap}
:is([data-cpage-keys][data-tall],[data-cpages="line"]>[data-cpage-keys]) [data-cplook-key]{flex:1 0 100%!important;height:24px!important;flex-direction:row!important}
}
@container cpanel (max-width:360px){[data-cpages="side"]>[data-cpage-keys] [data-cplook-key]{width:auto!important;flex:none!important}}`;

/** A press on a folded message opens it in place, and shuts it again; a press on a key or link inside, or a drag over words, is left alone. */
export function foldPress(e: { target: EventTarget }) {
  const t = e.target instanceof Element ? e.target : null;
  const item = t?.closest<HTMLElement>("[data-cp-item]");
  if (!t || !item || t.closest("a,button,input,textarea,select,summary") || String(window.getSelection() ?? "")) return;
  const root = item.closest("[data-cpages]"), kind = item.dataset.cpItem;
  if (root?.getAttribute(kind === "tool" ? "data-cp-tools" : kind === "prompt" ? "data-cp-prompts" : "") === "fold") item.toggleAttribute("data-cp-open");
}
