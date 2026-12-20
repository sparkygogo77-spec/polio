const key = "polio.gun.oneHanded.v1";
let single = false;
try { single = localStorage.getItem(key) === "true"; } catch { /* server or private browsing */ }
const listeners = new Set<() => void>();
export const oneHanded = () => single;
export function setOneHanded(on: boolean) {
  single = on;
  try { localStorage.setItem(key, String(on)); } catch { /* session only */ }
  listeners.forEach(fn => fn());
}
export function watchHands(fn: () => void) {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

const smooth = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t*t*(3-2*t);
};
export function reloadShakeOffset(progress: number, isAds: boolean | number) {
  const p = progress, gain = 1 - .38 * Number(isAds);
  const pulse = (at: number, width: number) => Math.exp(-(((p-at)/width)**2));
  const envelope = smooth(p/.16) * smooth((1-p)/.13);
  const seat = pulse(.7,.025) - .45*pulse(.74,.03);
  const rack = pulse(.84,.04);
  return {
    x: envelope * gain * (.0025*Math.sin(41*p) + .009*seat),
    y: envelope * gain * (-.036*pulse(.62,.1) + .024*seat - .01*rack),
    z: envelope * gain * .047*rack,
    mag: smooth((p-.15)/.22)*smooth((.7-p)/.22),
    rack: rack*envelope,
    hold: envelope,
  };
}
