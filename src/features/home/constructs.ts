import { leaveHome } from "./store";
import { loadFloating, viewModel } from "../models/float/store";

export const constructs = [
  ["bastion", "Jade brick"],
  ["lattice", "Neon weave"],
  ["prism", "Fragment core"],
  ["breaker", "Breaker hammer"],
  ["quarry", "Quarry hammer"],
  ["forge", "Forge hammer"],
  ["ripsaw", "Ripsaw"],
  ["crosscut", "Crosscut saw"],
  ["wheel", "Wheel saw"],
  ["ward", "Ward shield"],
  ["tower", "Tower shield"],
  ["buckler", "Buckler shield"],
] as const;

export function showConstruct(key: string | null): boolean {
  const model = constructs.find(([id]) => id === key);
  if (!model) return false;
  const [id, name] = model;
  leaveHome();
  void loadFloating().then(() => {
    viewModel({name, url: new URL("/models/jade/" + id + ".glb", window.location.origin).href, ext: "glb"}, null);
  });
  return true;
}
