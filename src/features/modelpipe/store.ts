/** 🧪 MODELPIPE: the new models J asked for from this browser. */
import { create } from "zustand";
import type { NewModel } from "./pipe";

const KEY = "polio.modelpipe.v1";
const read = (): NewModel[] => {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? "[]"); return Array.isArray(v) ? v : []; } catch { return []; }
};

export const useNewModels = create<{ list: NewModel[] }>(() => ({ list: typeof window === "undefined" ? [] : read() }));

export function keepModel(m: NewModel) {
  const list = [m, ...useNewModels.getState().list.filter((x) => x.id !== m.id)];
  useNewModels.setState({ list });
  try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* this tab only */ }
}
