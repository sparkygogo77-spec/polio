"use client";
import * as React from "react";
export type Layout = "right" | "float" | "bottom";
const key = "polio.review.layout.v1";
const changed = "polio-review-layout";
const subscribe = (fn: () => void) => {
  window.addEventListener(changed,fn);
  window.addEventListener("storage",fn);
  return () => { window.removeEventListener(changed,fn); window.removeEventListener("storage",fn); };
};
let fallback: Layout = "right";
function current(): Layout {
  try {
    const id = localStorage.getItem(key);
    if (id === "bottom" || id === "float" || id === "right") return id;
  } catch { /* session only */ }
  return fallback;
}
export function useReviewLayout() {
  return React.useSyncExternalStore(subscribe,current,() => "right" as Layout);
}
export function LayoutChoice() {
  const layout = useReviewLayout();
  return <select aria-label="Review layout" data-review-choice="" value={layout}
    onChange={e => {
      fallback = e.currentTarget.value as Layout;
      try { localStorage.setItem(key,fallback); } catch { /* session only */ }
      window.dispatchEvent(new Event(changed));
    }}
    style={{ borderRadius: 7, fontSize: 11, padding: "3px 4px", background: "#173044", border: "1px solid #427183", color: "#a5f3dd", maxWidth: 112 }}>
    <option value="right">Right panel</option>
    <option value="float">Floating</option>
    <option value="bottom">Bottom strip</option>
  </select>;
}
