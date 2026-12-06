/* Sits on the Builder's nebula: no backdrop of its own, thin edges, a slight glow. */
export const CSS = `
.fo{height:100%;min-height:0;display:flex;flex-direction:column;color:var(--fg);font-size:calc(14px*var(--font-scale))}
.fo *{box-sizing:border-box}
.fo-row{display:flex;align-items:center;gap:8px;justify-content:center}
.fo-bar{padding:8px 12px;justify-content:flex-start;flex-wrap:wrap}
.fo-quiet{color:var(--fg-faint);font-size:12px}
.fo-btn{border:1px solid var(--border);border-radius:8px;padding:4px 12px;background:transparent;color:var(--fg-muted);font:inherit;font-size:13px;cursor:pointer;transition:transform var(--motion-fast)}
.fo-btn:hover{color:var(--fg);border-color:var(--accent)}
.fo-btn:active{transform:scale(var(--press-scale))}
.fo-btn:disabled{opacity:.35;cursor:default}
.fo-btn[aria-pressed=true]{color:var(--accent-fg);background:var(--accent);border-color:var(--accent)}
.fo-scroll{flex:1;min-height:0;overflow:auto;padding:4px 16px 32px}
.fo-sheet,.fo-slide{border:1px solid var(--border);border-radius:12px;background:oklch(0.15 0.02 var(--void-h) / .78);box-shadow:0 0 28px oklch(0.7 0.14 var(--accent-h) / .1)}
.fo-sheet{max-width:720px;margin:0 auto;padding:32px 40px;line-height:1.6}
.fo-sheet h1,.fo-title h1{margin:0 0 6px;font-size:1.6em;line-height:1.25;letter-spacing:-.015em}
.fo-abstract{border-left:2px solid var(--accent);padding-left:12px;color:var(--fg-muted)}
.fo-block{border-radius:6px;padding:3px 8px;margin:0 -8px;cursor:text}
.fo-block:hover{background:var(--hover)}
.fo-picked{box-shadow:0 0 0 1px var(--accent),0 0 18px var(--accent-soft)}
.fo-heading{font-weight:700;font-size:1.15em;margin-top:16px}
.fo-claim{border-left:3px solid oklch(0.78 0.16 190);padding-left:10px;margin:6px 0}
.fo-quote{font-style:italic;color:oklch(0.82 0.13 320);margin:6px 0 6px 12px}
.fo-figure{border:1px dashed var(--border-strong);padding:10px;text-align:center}
.fo-source{font-size:.9em;color:var(--fg-muted)}
.fo-sources{margin-top:12px}
.fo-n{color:oklch(0.85 0.15 90);margin-right:8px}
.fo-mark{color:oklch(0.85 0.15 90);margin-left:3px;font-weight:700}
.fo-input{width:100%;min-height:3.4em;field-sizing:content;resize:vertical;font:inherit;color:var(--fg);background:var(--bg);border:1px solid var(--accent);border-radius:6px;padding:4px 6px}
.fo-slides{flex:1;min-height:0;display:flex;flex-direction:column;gap:10px;padding:4px 16px 16px}
.fo-slide{flex:1;min-height:0;overflow:auto;width:100%;max-width:960px;margin:0 auto;padding:40px 56px;font-size:1.25em;line-height:1.5;cursor:pointer;display:flex;flex-direction:column;gap:10px}
.fo-slide h2{margin:0 0 8px;font-size:1.7em}
.fo-title{margin:auto 0}
.fo-split{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr)}
.fo-two{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}
.fo-object{position:relative;min-height:0;overflow:hidden}
.fo-beside{display:flex;flex-direction:column;gap:6px}
.fo-beside .fo-sheet{padding:20px 24px;width:100%}
.fo-close{align-self:flex-end;position:sticky;top:0;z-index:2}
.fo-tip{position:absolute;pointer-events:none;max-width:280px;padding:6px 10px;border-radius:8px;border:1px solid var(--border-strong);background:var(--elevated);font-size:12px;line-height:1.4;z-index:5}
@media (max-width:700px){.fo-two{grid-template-columns:minmax(0,1fr);grid-template-rows:1fr 1fr}.fo-sheet,.fo-slide{padding:18px}}
`;
