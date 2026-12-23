/** What to do first in Rig: a gun has no legs, its parts are what bends. */
export const rigHint = (gun: boolean) => gun
  ? "Hover a gun part (slide, magazine, trigger, barrel) and turn the wheel: one notch, one part along its chain. Press it, then drag to move or turn it."
  : "Hover a leg and turn the wheel: one notch, one section (down toward the foot, up toward the body).";
