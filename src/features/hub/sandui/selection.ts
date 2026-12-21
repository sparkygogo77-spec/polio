const key = "polio.sandbox.selectionOpacity";
const initial = 0.48;

export function clampOpacity(value: number) {
  return Number.isFinite(value) ? Math.min(1, Math.max(0.15, value)) : initial;
}

export function readOpacity() {
  try {
    const raw = localStorage.getItem(key);
    return raw?.trim() ? clampOpacity(Number(raw)) : initial;
  } catch { return initial; }
}

export function saveOpacity(value: number) {
  const next = clampOpacity(value);
  try { localStorage.setItem(key, String(next)); } catch { /* session only */ }
  return next;
}

/** Retire the previous inspector before publishing the clicked member. */
export function selectMember(id: string | undefined, clearInspector: () => void, focus: (id: string) => boolean) {
  clearInspector();
  return !!id && focus(id);
}

/** A gun load may finish after a different actor was selected. */
export function canInspectGun(request: { id: string; url: string }, activeId: string, loaded: { id: string; url: string } | null | undefined) {
  return request.id === activeId && loaded?.id === request.id && loaded.url === request.url;
}
