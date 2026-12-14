"use client";
/** 📱 PHONEBUILD: the phone's one frame: a bar with a thumb-sized way back, the page, and a foot that stays above the keyboard. */
import * as React from "react";

export const CSS = `
.ph{position:fixed;inset:0 0 auto 0;height:var(--ph-h,100dvh);display:flex;flex-direction:column;color:#eef1ff;font-size:16px;line-height:1.4;background:radial-gradient(120% 70% at 70% 0%,#2a1650 0%,#120a2a 45%,#05040d 100%);padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);overflow:hidden;-webkit-tap-highlight-color:transparent;overscroll-behavior:none}
.ph *{box-sizing:border-box}
.ph button,.ph a.k{min-height:48px;min-width:48px;padding:0 14px;border-radius:14px;border:1px solid rgba(150,170,255,.26);background:rgba(40,26,84,.85);color:#fff;font-family:inherit;font-weight:700;font-size:16px;line-height:1.2;text-decoration:none;display:inline-flex;align-items:center;justify-content:center;gap:8px;touch-action:manipulation}
.ph button:active{transform:scale(.96)}
.ph button:disabled{opacity:.45}
.ph button.go{background:linear-gradient(180deg,#4d7bff,#2f55e6);border-color:#7d9dff;box-shadow:0 0 14px rgba(70,110,255,.35)}
.ph button[aria-pressed=true]{background:#2f55e6;border-color:#9db8ff}
.ph-bar{flex:0 0 auto;display:flex;align-items:center;gap:10px;padding:8px;min-height:64px}
.ph-bar h1{flex:1 1 auto;min-width:0;margin:0;font-size:18px;line-height:1.25;font-weight:800;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.ph-body{flex:1 1 0;min-height:0;overflow:auto;overscroll-behavior:contain;padding:4px 12px 16px}
.ph-foot{flex:0 0 auto;display:flex;gap:8px;padding:8px;align-items:flex-end;border-top:1px solid rgba(150,170,255,.2);background:rgba(8,5,20,.6)}
.ph textarea,.ph input[type=text],.ph input[type=search]{flex:1 1 0;min-width:0;width:100%;min-height:48px;border-radius:14px;border:1px solid rgba(150,170,255,.3);background:rgba(0,0,0,.4);color:#fff;font-family:inherit;font-size:16px;line-height:1.35;padding:12px;resize:none}
.ph-card{border:1px solid rgba(150,170,255,.22);border-radius:16px;background:rgba(14,9,34,.6);padding:12px;margin:0 0 10px;overflow-wrap:anywhere}
.ph-soft{color:#c3cbec;font-size:14px}
.ph-said{font-size:14px;padding:6px 12px;color:#ffd86b}
.ph-said:empty{display:none}
.ph-keys{display:grid;grid-template-columns:1fr 1fr;gap:12px;padding:8px 0}
.ph .ph-keys button{flex-direction:column;min-height:124px;font-size:20px;border-radius:22px;gap:6px}
.ph-keys i{font-style:normal;font-size:38px;line-height:1}
.ph-keys small{font-size:14px;font-weight:500;color:#c3cbec}
.ph .ph-keys button:first-child{grid-column:1/-1}
.ph-stage{position:relative;flex:1 1 0;min-height:0;min-width:0;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none}
.ph-stage>.host{position:absolute;inset:0}
.ph-stage canvas{touch-action:none}
.ph-split{flex:1 1 0;min-height:0;display:flex;flex-direction:column}
.ph-side{flex:0 0 auto;display:flex;flex-direction:column;gap:8px;padding:8px;min-width:0}
.ph-ten{display:grid;grid-template-columns:repeat(5,1fr);gap:6px}
.ph .ph-ten button{min-width:0;padding:0;font-size:19px}
.ph-row{display:flex;gap:8px;align-items:center;min-width:0}
.ph [data-ph-why]{max-height:60px}
.ph [data-ph-option] *{touch-action:pan-y;overflow-wrap:anywhere}
.ph-scroll{display:flex;gap:8px;overflow-x:auto;overscroll-behavior:contain;padding-bottom:2px}
.ph-scroll>button{flex:0 0 auto}
@media (orientation:landscape) and (max-height:520px){
.ph-bar{min-height:56px;padding:4px 8px}
.ph-keys{grid-template-columns:repeat(5,1fr)}.ph .ph-keys button:first-child{grid-column:auto}
.ph-split{flex-direction:row}.ph-side{flex:0 0 360px;overflow:auto;gap:4px;padding:4px 8px}.ph-side>:first-child{margin-top:auto}.ph .ph-side button{min-height:44px}.ph .ph-side input{min-height:44px;padding:8px 12px}.ph [data-ph-why]{max-height:38px}
}`;

/** The height left above the keyboard: the browser says so itself (Android, iPhone), so the prompt line is never under it. */
export function useRoom() {
  React.useEffect(() => {
    const v = window.visualViewport;
    if (!v) return;
    const set = () => { document.documentElement.style.setProperty("--ph-h", `${Math.round(v.height)}px`); window.scrollTo(0, 0); };
    set();
    v.addEventListener("resize", set);
    return () => { v.removeEventListener("resize", set); document.documentElement.style.removeProperty("--ph-h"); };
  }, []);
}

/**
 * Chrome on a phone can swallow the click of the first tap after a quick drag (seen in tests/phonebuild.mjs: the finger went
 * down and up on the key, no click came). A key that was pressed and let go in place is then pressed anyway, once.
 */
export function useSureTaps() {
  React.useEffect(() => {
    let down: { key: HTMLElement; id: number; x: number; y: number } | null = null, clicked = 0, forced: { key: HTMLElement; at: number } | null = null;
    const keyOf = (e: Event) => (e.target as Element | null)?.closest?.<HTMLElement>(".ph button, .ph a.k") ?? null;
    const on = (e: PointerEvent) => { const key = keyOf(e); down = key && e.pointerType === "touch" ? { key, id: e.pointerId, x: e.clientX, y: e.clientY } : null; };
    const off = (e: PointerEvent) => {
      const d = down;
      down = null;
      if (!d || d.id !== e.pointerId || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 12) return;
      const at = performance.now();
      window.setTimeout(() => { if (clicked >= at || !d.key.isConnected) return; forced = { key: d.key, at: performance.now() }; d.key.click(); }, 90);
    };
    const click = (e: MouseEvent) => {
      if (e.isTrusted && forced && forced.key === keyOf(e) && performance.now() - forced.at < 500) { e.preventDefault(); e.stopPropagation(); forced = null; return; }
      clicked = performance.now();
    };
    window.addEventListener("pointerdown", on, true); window.addEventListener("pointerup", off, true); window.addEventListener("click", click, true);
    return () => { window.removeEventListener("pointerdown", on, true); window.removeEventListener("pointerup", off, true); window.removeEventListener("click", click, true); };
  }, []);
}

export function Page({ name, title, right, children, foot }: { name: string; title: string; right?: React.ReactNode; children: React.ReactNode; foot?: React.ReactNode }) {
  return (
    <section data-ph-page={name} style={{ display: "flex", flexDirection: "column", flex: "1 1 0", minHeight: 0 }}>
      <header className="ph-bar">
        <button type="button" data-ph-back="" aria-label="Back" onClick={back} style={{ fontSize: 28, minWidth: 56 }}>‹</button>
        <h1>{title}</h1>
        {right}
      </header>
      {children}
      {foot}
    </section>
  );
}

/* The address's # holds where he is, so the phone's own Back works too. */
export const at = () => (typeof window === "undefined" ? "" : decodeURIComponent(window.location.hash.slice(1)));
export function go(to: string) { window.location.hash = encodeURIComponent(to).replace(/%2F/g, "/"); }
export function back() {
  const now = at();
  const up = now.includes("/") ? now.slice(0, now.indexOf("/")) : "";
  window.history.replaceState(null, "", up ? `#${up}` : window.location.pathname);
  window.dispatchEvent(new HashChangeEvent("hashchange"));
}
export function useAt(): string {
  const [w, set] = React.useState("");
  React.useEffect(() => { const f = () => set(at()); f(); window.addEventListener("hashchange", f); window.addEventListener("popstate", f); return () => { window.removeEventListener("hashchange", f); window.removeEventListener("popstate", f); }; }, []);
  return w;
}
export function ago(atIso: string): string {
  const m = Math.round((Date.now() - Date.parse(atIso)) / 60_000);
  return !Number.isFinite(m) ? "" : m < 1 ? "now" : m < 60 ? `${m} min` : m < 1440 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440)} d`;
}
