export const contrastKey = "appearance.contrast";
export const motionKey = "effects.motion";
export const panelKey = "builder.settings.lastPanel";
export const motionOptions = [
  { value: "full", label: "Full" },
  { value: "reduced", label: "Reduced" },
  { value: "off", label: "Off" },
];

export function availablePanel(requested: string | null, available: readonly string[]) {
  if (requested && available.includes(requested)) return requested;
  return available.includes("look") ? "look" : "inspector";
}

// Reset only the preferences displayed here. Document edits and unrelated
// settings (including privacy and keys) must survive a panel reset.
export function resetPreferences(reset: (key: string) => void, hideDrawKey: string) {
  for (const key of [contrastKey, motionKey, hideDrawKey]) reset(key);
}
