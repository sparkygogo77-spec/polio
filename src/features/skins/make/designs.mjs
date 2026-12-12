/**
 * 🎭 DOOMSKIN: nine masked, hooded, caped villains, close (A) to bold (I). Original pixel art: no logos, no faces of real people.
 * Each draws its own skin (`paint`) and the parts a skin cannot hold (`build`): the relief mask, the hood, the cape and its own extras.
 */
import { hash, hex, ramp, tone } from "./kit.mjs";

const STEEL = ramp("1d2228 343c45 545f6b 7c8996 a7b3bd d6dee3 f6fafb"), DARK = ramp("08090c 101217 1a1d24 262a33 363b47 4b5160"), GOLD = ramp("4a2a08 80500f b57d1e dcab3a f6d774 fff3b8");
const GREEN = ramp("0a1d10 11301a 1a4726 246034 327c44 479a58"), LEATHER = ramp("22140b 38210f 553319 744a26 94663a"), OLIVE = ramp("1a1c10 2a2d19 3d4124 535831 6c7240 878d54"), GREY = ramp("17181b 26282c 3a3d42 53575d 70757c 92979d");
const RED = ramp("1d0307 380710 5a0c18 7f1422 a3202d c7383f"), BLACK = ramp("050507 0c0c10 14141a 1e1e26 2b2b35 3c3c48");
const EDGE = (q) => q.x === 0 || q.x === (q.side === "right" || q.side === "left" ? q.d : q.w) - 1;

/** Cloth: hanging folds that run round the box, darker to the bottom, a little weave. */
const cloth = (m, { seed = 1, fold = 0.2, base = 0.56, fall = 0.2, grain = 0.12 } = {}) => (q) => {
  const f = Math.sin(q.a * 1.25 + seed * 2.1 + Math.sin(q.Y * 0.35 + seed) * 0.8), side = q.side === "bottom" ? -0.35 : q.side === "top" ? 0.08 : 0;
  return tone(m, base + side + f * fold - (q.down / Math.max(6, q.h)) * fall + (hash(q.X, q.Y, q.Z, seed) - 0.5) * grain);
};
/** Plate: rolled bands `n` rows tall with a lit lip and a dark joint. */
const plate = (m, { n = 4, seed = 2, base = 0.58, off = 0 } = {}) => (q) => {
  if (q.flat) return tone(m, q.side === "top" ? 0.72 : 0.2);
  const r = (q.down + off) % n, mid = 1 - Math.abs((q.x + 0.5) / (q.side === "front" || q.side === "back" ? q.w : q.d) - 0.4) * 0.6;
  return tone(m, (r === 0 ? 0.88 : r === n - 1 ? 0.16 : base) * (0.62 + mid * 0.38) + (hash(q.X, q.Y, q.Z, seed) - 0.5) * 0.1);
};
const shade = (c, f) => c && [...c.slice(0, 3).map((v) => Math.max(0, Math.min(255, Math.round(v * f)))), c[3] ?? 255, c[4] ?? 0];
const ARMS = ["rightArm", "leftArm"], LEGS = ["rightLeg", "leftLeg"], FOUR = ["right", "front", "left", "back"];

/** The hood as the skin's outer head layer: closed behind, open in front with a rim that comes to a point over the brow. */
const skinHood = (s, paint, { rim = null, open = (x, y) => x > 0 && x < 7 && y > 0, lining = 0.45 } = {}) => {
  s.box("head", "over", (q) => {
    if (q.side === "bottom") return q.y < 5 ? null : paint(q);
    if (q.side === "front") { if (open(q.x, q.y)) return null; return rim ? rim(q) : shade(paint(q), 1.18); }
    const c = paint(q);
    if ((q.side === "right" && q.x === 7) || (q.side === "left" && q.x === 0)) return rim ? rim(q) : shade(c, 1.15);
    return c;
  });
  s.box("head", "base", (q) => shade(paint(q), q.side === "front" ? lining * 0.5 : lining));
};
/** The same hood as cubes: standing off the head, a deep brow, a fold that hangs down the back. */
const hood3d = (c, paint, { rim = null, inside = null, peak = true, torn = null } = {}) => {
  const R = rim ?? ((q) => shade(paint(q), 1.2)), I = inside ?? ((q) => shade(paint(q), 0.35)), cut = (q, v) => (torn && torn(q) ? null : v);
  const wall = (inner) => (q) => cut(q, q.side === inner ? I(q) : paint(q)), out = (q) => cut(q, paint(q));
  c.cube("hood", [-6, 23.6, -5], [1, 9, 9], wall("left")).cube("hood", [5, 23.6, -5], [1, 9, 9], wall("right"));
  c.cube("hood", [-5, 23.6, -6], [10, 9.4, 1], wall("front")).cube("hood", [-5, 32.6, -5], [10, 1.4, 9], wall("bottom"));
  c.cube("hood", [-3.5, 34, -5.4], [7, 1, 9], out).cube("hood", [-2, 35, -4.6], [4, 0.8, 8], out);
  // the opening: an arch that steps in at the top and at the chin, its point leaning out over the brow
  for (const m of [-1, 1]) { const X = (x, w) => (m < 0 ? x : -x - w); c.cube("hood", [X(-6, 1), 24.6, 4], [1, 7, 1.4], R).cube("hood", [X(-5, 1), 31, 4], [1, 2.2, 2.2], R).cube("hood", [X(-5.2, 1.4), 23.6, 3.8], [1.4, 1.8, 2], R); }
  c.cube("hood", [-4, 32.1, 4], [8, 1.7, 2.8], R).cube("hood", [-2.5, 33.8, 3.4], [5, 1.1, 3.8], R);
  if (peak) c.cube("hood", [-1, 32.6, 6.8], [2, 1.9, 1.3], R).cube("hood", [-3, 28.6, -7.4], [6, 4.6, 1.4], out).cube("hood", [-2, 26, -8.6], [4, 4, 1.6], out).cube("hood", [-1, 23.6, -9.4], [2, 3.4, 1.4], out);
  // the cowl round the neck
  c.cube("body", [-5, 22.6, -3.4], [10, 2, 6.8], (q) => (q.side === "bottom" ? null : R(q)), { grow: 0.15 });
};
/** The cape: four hinged lengths, wider as it falls. `paint` is the outside, `inside` the lining, `cut` makes holes. */
const cape3d = (c, paint, { inside = null, cut = () => false, w = [12, 15, 17, 18] } = {}) => {
  const I = inside ?? ((q) => shade(paint(q), 0.6));
  w.forEach((W, i) => c.cube(`cape${i + 1}`, [-W / 2, 18.5 - i * 5.5 + (i === 3 ? 0 : -0.3), -3.6 - i * 0.02], [W, 5.8, 1], (q) => {
    const s = { ...q, capeX: Math.round(q.X * 2), drop: Math.round(24 - q.Y), seg: i };
    return cut(s) ? null : q.side === "front" ? I(s) : paint(s);
  }));
};
const skinCape = (s, paint, rows = 8) => { // the cape as far as a plain skin can wear it: down the back of the jacket and trousers
  s.box("body", "over", (q) => paint({ ...q, drop: q.down, capeX: Math.round(q.X * 2) }), ["back"]);
  s.box(LEGS, "over", (q) => (q.down < rows ? paint({ ...q, drop: 12 + q.down, capeX: Math.round(q.X * 2) }) : null), ["back"]);
};
const belt = (s, m, buckle, y = 9) => { s.box("body", "over", (q) => (q.down === y || q.down === y + 1 ? tone(m, q.down === y ? 0.75 : 0.4) : null), FOUR); s.art("body", "over", "front", buckle.rows, buckle.pal, 3, y); };
const steelPal = { 1: STEEL[0], 2: STEEL[1], 3: STEEL[3], 4: STEEL[4], 5: STEEL[5], 6: STEEL[6], r: STEEL[2], k: BLACK[0] };
const faceOf = (s, c, d) => { if (s) s.art("head", "base", "front", d.face, d.pal); if (c) c.relief("mask", d.face, d.deep, d.pal, -4, 32, 4.06, 0.45); };

export const DESIGNS = [
  {
    key: "A", id: "monarch", name: "The Iron Monarch", mask: "Riveted steel face", why: "The classic: a riveted steel mask with a hard brow and a grille for a mouth, deep green hood, gold clasps, steel arms and boots, and a long green cape.",
    face: ["23444432", "34566543", "45533554", "kkE33Ekk", "34k44k43", "r455554r", "4k4kk4k4", "4k4kk4k4"], deep: ["00111100", "01111110", "23333332", "00022000", "10033001", "11133111", "20200202", "20200202"],
    pal: { ...steelPal, E: hex("b9ffb0", 0.9) },
    paint(s) {
      const g = cloth(GREEN, { seed: 1 }); skinHood(s, g, { rim: (q) => tone(GREEN, q.y === 0 ? 0.95 : 0.8) }); faceOf(s, null, this);
      s.box("body", "base", g); s.box("body", "over", (q) => (q.down < 3 ? tone(GREEN, 0.9 - q.down * 0.12 - (q.x % 3 === 0 ? 0.2 : 0)) : null), FOUR);
      s.art("body", "over", "front", ["gG    Gg", "gg    gg"], { g: GOLD[3], G: GOLD[5] }, 0, 1); belt(s, LEATHER, { rows: ["gg", "gg"], pal: { g: GOLD[4] } });
      s.box(ARMS, "base", (q) => (q.down < 4 ? g(q) : plate(STEEL, { n: 3 })(q))); s.box(ARMS, "over", (q) => (q.down === 4 || q.down === 5 ? tone(STEEL, q.down === 4 ? 0.95 : 0.5) : q.down < 3 ? g(q) : null), FOUR);
      s.box(LEGS, "base", (q) => (q.down < 6 ? plate(STEEL, { n: 4, base: 0.4 })(q) : plate(STEEL, { n: 3, base: 0.66 })(q)));
      s.box(LEGS, "over", (q) => (q.down < 5 && !(q.side === "front" && Math.abs(q.X) < 1) ? g(q) : q.down === 6 ? GOLD[3] : null), FOUR); skinCape(s, cloth(GREEN, { seed: 5, fold: 0.28, base: 0.5 }));
    },
    build(c) {
      const g = cloth(GREEN, { seed: 5, fold: 0.26 }); hood3d(c, g); faceOf(null, c, this); cape3d(c, (q) => (q.drop > 20 ? tone(GOLD, 0.4 + hash(q.capeX) * 0.3) : g(q)), { inside: cloth(DARK, { seed: 3 }) });
      for (const x of [-4.6, 2.6]) c.cube("body", [x, 21.6, 3.2], [2, 2, 0.9], (q) => (q.side === "front" ? GOLD[q.x + q.y === 0 ? 5 : 3] : GOLD[2])); c.cube("body", [-2.6, 22.2, 3.3], [5.2, 0.7, 0.5], () => GOLD[3]);
      for (const [b, x] of [["rightArm", -8.6], ["leftArm", 3.6]]) c.cube(b, [x, 16.4, -2.6], [5, 2, 5.2], plate(STEEL, { n: 2, base: 0.7 }));
    },
  },
  {
    key: "B", id: "villain", name: "The Villain on the Mic", mask: "Street metal face", why: "The rapper's kind: a polished metal face with long cheek guards over a grey hoodie and an olive field jacket, a heavy gold rope, a microphone in the fist. His cape is a checked shirt tied at the waist.",
    face: ["45666654", "56455465", "65555556", "6kk55kk6", "56kkkk65".replace("kkkk", "k55k"), "66455466", "565kk565", "355kk553"], deep: ["11111111", "12222221", "23333332", "30033003", "32033023", "33133133", "23200232", "12200221"],
    pal: steelPal,
    paint(s) {
      const g = cloth(GREY, { seed: 2, fold: 0.12 }), o = cloth(OLIVE, { seed: 4, fold: 0.12 }), j = cloth(ramp("10131f 1a2033 27304a 364263 48567d"), { seed: 6, fold: 0.1 });
      skinHood(s, g, { rim: (q) => tone(GREY, 0.9) }); faceOf(s, null, this);
      s.box("body", "base", (q) => (q.side === "front" && Math.abs(q.X) < 2.1 ? g(q) : o(q))); s.art("body", "base", "front", ["  w  w  ", "  w  w  ", "  w  w  "], { w: hex("e9e6dc") }, 0, 1);
      s.box("body", "over", (q) => (q.side === "front" ? (Math.abs(q.X) > 2 ? (q.down === 5 || q.down === 8 ? tone(OLIVE, 0.2) : shade(o(q), 1.12)) : null) : q.side === "back" ? o(q) : o(q)), FOUR);
      s.art("body", "over", "front", [" g    g ", " G    G ", "  g  g  ", "  GggG  ", "   GG   ", "   gG   "], { g: GOLD[3], G: GOLD[5] }, 0, 1);
      s.box(ARMS, "base", (q) => (q.down < 9 ? o(q) : tone(LEATHER, 0.5 + hash(q.a, q.down) * 0.4))); s.box(ARMS, "over", (q) => (q.down === 8 || q.down === 7 ? g(q) : q.down === 3 && q.side !== "back" ? tone(OLIVE, 0.15) : null), FOUR);
      s.box(LEGS, "base", (q) => (q.down < 9 ? j(q) : q.down === 11 ? hex("f2f0ea") : tone(BLACK, 0.7 + hash(q.a, q.down) * 0.3)));
      s.box(LEGS, "over", (q) => ((q.side === "right" || q.side === "left") && q.down > 3 && q.down < 8 ? shade(j(q), q.down === 4 ? 1.5 : 1.15) : q.down === 8 ? j(q) : null), FOUR);
      skinCape(s, (q) => (q.drop > 9 ? plaid(q) : o(q)), 7); belt(s, BLACK, { rows: ["ss", "ss"], pal: { s: STEEL[5] } });
    },
    build(c) {
      hood3d(c, cloth(GREY, { seed: 2, fold: 0.1 }), { rim: (q) => tone(GREY, 0.8 + (q.x % 2) * 0.12), peak: false }); c.cube("hood", [-3.5, 30, -7.4], [7, 4, 2], cloth(GREY, { seed: 2, fold: 0.1 })); faceOf(null, c, this);
      // the tied shirt swings on the cape's lower hinges; the upper two lengths stay empty
      c.cube("body", [-4.7, 12.4, -2.8], [9.4, 1.6, 5.6], plaid); c.cube("body", [-1.8, 11, 2.4], [1.6, 2.8, 1], plaid).cube("body", [0.3, 10.4, 2.5], [1.4, 3.2, 0.9], plaid);
      c.cube("cape3", [-5, 7.2, -3.5], [10, 6.4, 1], plaid).cube("cape4", [-5.5, 2.6, -3.6], [11, 5, 1], (q) => (q.y > 3 && hash(q.X) > 0.5 ? null : plaid(q)));
      for (let i = 0; i < 9; i++) { const a = (i / 8) * Math.PI; c.cube("body", [-3.4 * Math.cos(a) - 0.6, 22.2 - 5.2 * Math.sin(a), 2.5 + 0.5 * Math.sin(a)], [1.3, 1.3, 1], () => GOLD[3 + (i % 2)]); }
      c.cube("body", [-1.5, 14.6, 3], [3, 3, 0.8], (q) => (q.side === "front" ? GOLD[(q.x + q.y) % 2 ? 3 : 5] : GOLD[2]));
      c.cube("rightArm", [-6.6, 10.6, 1.4], [1.2, 1.2, 4], () => BLACK[3]).cube("rightArm", [-7.1, 10.1, 5.2], [2.2, 2.2, 2.2], (q) => STEEL[(q.x + q.y) % 2 ? 2 : 5]);
    },
  },
  {
    key: "C", id: "regent", name: "The Copper Regent", mask: "Half rusted green", why: "Left out in the rain for a hundred years: the mask is raw copper on one half and green rust on the other, one lens, one slit. The hood is patched leather and the cape is torn through.",
    face: ["cddcyyzy", "dcdbxyyx", "bOOOxyyw", "cOLOykky", "dOOOxxyy", "cdcbwyxy", "ckckykyk", "bckckwky"], deep: ["11111111", "11111111", "13331222", "13131001", "13331111", "11122111", "20202020", "12020201"],
    pal: { b: hex("6b3018"), c: hex("a6522b"), d: hex("d98455"), w: hex("245246"), x: hex("387a68"), y: hex("55a68c"), z: hex("8ad6b8"), O: GOLD[2], L: hex("ffd27a", 1), k: BLACK[0] },
    paint(s) {
      const l = patch(LEATHER, 3); skinHood(s, l, { rim: (q) => tone(LEATHER, 0.95 - (q.y % 2) * 0.25) }); faceOf(s, null, this);
      const rust = (q) => { const t = hash(Math.floor(q.X / 2), Math.floor(q.Y / 2), Math.floor(q.Z / 2), 4) + q.X * 0.05 - (q.Y - 12) * 0.02, m = t > 0.55 ? COP.g : COP.c; return plate(m, { n: 4 })(q); };
      s.box("body", "base", rust); s.box("body", "over", (q) => (q.side === "front" ? (q.down < 10 && q.x > 1 + q.down * 0.4 - 2 && q.x < 3 + q.down * 0.4 ? l(q) : null) : q.down < 4 ? l(q) : null), FOUR); belt(s, LEATHER, { rows: ["gO", "Og"], pal: { g: GOLD[3], O: GOLD[1] } });
      s.box(ARMS, "base", (q, id) => (id === "rightArm" ? plate(COP.c, { n: 3 })(q) : q.down > 8 ? plate(COP.g, { n: 3 })(q) : l(q))); s.box("rightArm", "over", (q) => (q.down < 4 ? plate(COP.g, { n: 2 })(q) : q.down === 8 ? GOLD[3] : null)); s.box("leftArm", "over", (q) => (q.down === 7 || q.down === 4 ? LEATHER[4] : null), FOUR);
      s.box(LEGS, "base", (q) => (q.down < 6 ? l(q) : rust(q))); s.box(LEGS, "over", (q) => (q.down === 6 ? LEATHER[4] : q.down < 5 && q.side !== "front" && hash(q.a, 3) > 0.4 + q.down * 0.1 ? l(q) : null), FOUR); skinCape(s, patch(LEATHER, 7), 6);
    },
    build(c) {
      const l = patch(LEATHER, 3); hood3d(c, l, { rim: (q) => tone(LEATHER, 0.95 - ((q.x + q.y) % 2) * 0.3), torn: (q) => q.side !== "top" && q.Y < 25 && hash(q.a, 9) > 0.6 }); faceOf(null, c, this);
      cape3d(c, patch(LEATHER, 7), { cut: (q) => (q.drop > 9 && hash(Math.floor(q.capeX / 3), Math.floor(q.drop / 3), 0, 6) > 0.84) || q.drop > 16 + hash(Math.floor(q.capeX / 2), 1, 0, 2) * 7 });
      c.cube("rightArm", [-9, 19.6, -2.8], [5, 5, 5.6], plate(COP.g, { n: 2 })).cube("rightArm", [-9.6, 23.6, -1.6], [3, 2, 3.2], plate(COP.c, { n: 2 }));
      c.cube("body", [-5.4, 14, -5], [2, 10, 2], plate(COP.c, { n: 3 })).cube("body", [-5.4, 24, -5.4], [2, 5, 2], (q) => (q.side === "top" ? BLACK[0] : plate(COP.g, { n: 3 })(q))).cube("mask", [-3.2, 27, 5.8], [3, 3, 1], (q) => (q.side !== "front" ? GOLD[1] : q.x === 1 && q.y === 1 ? hex("ffd27a", 1) : GOLD[3]));
    },
  },
  {
    key: "D", id: "netherking", name: "The Nether King", mask: "Cracked netherite, fire behind", why: "Netherite that has split, with lava showing through the cracks and the mouth. A crown of basalt spikes grows out of the hood, and the cape is burning away from the bottom.",
    face: ["12322321", "2m344323", "34m33m43", "MMm22mMM", "1Mm33mM1", "23m44m32", "3MkMMkM3", "2MkMMkM2"], deep: ["11111111", "10222211", "33033033", "00022000", "10033001", "21133112", "30200203", "30200203"],
    pal: { 1: hex("1c181b"), 2: hex("332c31"), 3: hex("4c4249"), 4: hex("6d6169"), m: hex("e8541a", 0.9), M: hex("ffc04a", 1), k: BLACK[0] },
    paint(s) {
      const r = cloth(RED, { seed: 3, fold: 0.24 }), n = crack(NETH, 5); skinHood(s, r, { rim: (q) => tone(RED, 0.9) }); faceOf(s, null, this);
      s.box("body", "base", n); s.box("body", "over", (q) => (q.down < 3 ? r(q) : q.side === "front" && Math.abs(q.X) > 2.6 ? r(q) : null), FOUR); s.art("body", "over", "front", ["mMMm", " MM "], { m: hex("e8541a", 0.9), M: hex("ffd470", 1) }, 2, 4);
      s.box(ARMS, "base", n); s.box(ARMS, "over", (q) => (q.down < 4 ? plate(NETH, { n: 2, base: 0.7 })(q) : q.down > 6 && q.down < 9 ? plate(NETH, { n: 2, base: 0.9 })(q) : null)); s.box(LEGS, "base", n); s.box(LEGS, "over", (q) => (q.down < 7 && q.side !== "front" ? r(q) : q.down === 7 && q.side !== "front" ? hex("ff8a2a", 0.8) : q.down > 8 ? plate(NETH, { n: 3 })(q) : null));
      skinCape(s, burn(RED, 12), 8);
    },
    build(c) {
      const r = cloth(RED, { seed: 3, fold: 0.24 }), b = plate(NETH, { n: 3, base: 0.6 }); hood3d(c, r, { rim: (q) => tone(RED, 0.9), inside: (q) => (hash(q.x, q.y, q.a, 2) > 0.8 ? hex("7a2410", 0.5) : RED[0]) }); faceOf(null, c, this);
      [[-5, 5, 3], [-3, 7, 4], [-0.8, 9, 4.4], [1.6, 7, 4], [3.6, 5, 3]].forEach(([x, h, z]) => { c.cube("hood", [x, 34, z], [1.6, h - 2.6, 1.6], b).cube("hood", [x + 0.4, 31.4 + h, z + 0.4], [0.8, 2, 0.8], (q) => (q.side === "top" ? hex("ffc04a", 1) : hex("ff7a24", 0.9))); });
      c.cube("hood", [-5.6, 33.1, 3.9], [11.2, 1.5, 3.6], b);
      cape3d(c, burn(RED, 14), { inside: burn(ramp("120204 24050a 3a0a12"), 13), cut: (q) => q.drop > 17 + hash(q.capeX, 2, 0, 8) * 6 });
      for (const [a, x] of [["rightArm", -9.2], ["leftArm", 4]]) c.cube(a, [x, 20.6, -3], [5.2, 4, 6], crack(NETH, 8)).cube(a, [x + 1.8, 24.6, -1], [1.6, 3, 1.6], b);
    },
  },
  {
    key: "E", id: "lanterntyrant", name: "The Lantern Tyrant", mask: "Black jade lit from inside", why: "Yours alone: a mask of black jade that your ring's light leaks out of along every seam. The armour is dark and quiet, and the cape is no cloth at all, it is a construct.",
    face: ["34455443", "45566554", "33455433", "GG3553GG", "3GG44GG3", "543gg345", "5g5gg5g5", "345gg543"], deep: ["11111111", "12222221", "23333332", "00133100", "20033002", "33100133", "20200202", "12200221"],
    pal: { 2: hex("0c1512"), 3: hex("15261f"), 4: hex("213c30"), 5: hex("35604b"), 6: hex("5f9a7d"), g: hex("17b555", 0.85), G: hex("7dffa0", 1), k: BLACK[0] },
    paint(s) {
      const k = cloth(ramp("050807 0a100e 111b17 1a2a23 264034"), { seed: 2, fold: 0.16 }), j = seam(JADE, 4); skinHood(s, k, { rim: () => JADE[4] }); faceOf(s, null, this);
      s.box("body", "base", j); s.art("body", "over", "front", ["2      2", "32    23", "432gg234", " 42GG24 ", "  gGGg  ", "  2gg2  ", "   33   "], this.pal, 0, 0); s.box("body", "over", (q) => (q.down === 9 ? tone(GOLD, 0.35) : q.down === 10 ? hex("17b555", 0.7) : null), FOUR);
      s.box(ARMS, "base", (q) => (q.down > 3 && q.down < 6 ? k(q) : j(q))); s.box(ARMS, "over", (q) => (q.down < 3 ? plate(JADE, { n: 3, base: 0.8 })(q) : q.down === 6 ? hex("2fe070", 0.9) : q.down > 6 && q.down < 10 ? plate(JADE, { n: 3, base: 0.7 })(q) : null)); s.box("rightArm", "over", (q) => (q.down === 11 && q.side === "front" && q.x === 2 ? hex("c4ffd0", 1) : null), ["front"]);
      s.box(LEGS, "base", (q) => (q.down < 5 ? k(q) : j(q))); s.box(LEGS, "over", (q) => (q.down === 5 || q.down === 6 ? plate(JADE, { n: 2, base: 0.9 })(q) : q.down === 11 ? hex("17b555", 0.7) : null), FOUR); skinCape(s, hexes(0), 9);
    },
    build(c) {
      const k = cloth(ramp("050807 0a100e 111b17 1a2a23 264034"), { seed: 2, fold: 0.16 }); hood3d(c, k, { rim: () => JADE[4], inside: () => hex("0c3a1e", 0.4) }); faceOf(null, c, this);
      cape3d(c, hexes(0), { inside: hexes(0), w: [12, 15, 18, 20], cut: (q) => { const e = hexEdge(q); return !e && (q.drop > 8 && hash(q.capeX, q.drop, 0, 3) < (q.drop - 8) / 13) || (e && q.drop > 18 && hash(q.capeX, q.drop, 1) > 0.6); } });
      for (const [a, x, t] of [["rightArm", -9.4, -10.4], ["leftArm", 4.2, 8.4]]) { c.cube(a, [x, 21.4, -3], [5.2, 2.6, 6], plate(JADE, { n: 3, base: 0.85 })).cube(a, [x + 0.6, 23.8, -2.2], [4, 1.6, 4.4], plate(JADE, { n: 2, base: 0.7 })).cube(a, [t, 22, -1], [2, 5, 2], (q) => (q.down < 2 ? hex("7dffa0", 1) : JADE[4])); }
      c.cube("body", [-1.5, 17.4, 2.3], [3, 3, 1.2], (q) => (q.x === 1 && q.y === 1 ? hex("d8ffe0", 1) : hex("2fe070", 0.95))); c.cube("rightArm", [-6.4, 10.4, 1.8], [1.6, 1.6, 1], () => hex("a6ffb8", 1));
    },
  },
  {
    key: "F", id: "deepdark", name: "The Deep Dark", mask: "Split by sculk", why: "Something grew through him. The deepslate mask is split corner to corner by sculk, two long feelers listen from the hood, his ribs hold the glow, and the cape blinks back at you.",
    face: ["34433s43", "4334sS34", "344sS443", "kCk3skCk", "3k44s3k3", "43s3S443", "TkTkTkTk", "kTkTkTkT"], deep: ["11221011", "12220012", "22200222", "00020100", "10220201", "21020112", "30303030", "03030303"],
    pal: { 3: hex("3a3d44"), 4: hex("585c66"), s: hex("0f7f88", 0.7), S: hex("3ff0e6", 1), C: hex("9ffff4", 1), T: hex("c9d6c4"), k: BLACK[0] },
    paint(s) {
      const k = sculk(0.93), d = plate(SLATE, { n: 3 }); skinHood(s, k, { rim: (q) => (q.y === 0 && q.x % 2 ? hex("c9d6c4") : SCULK[4]), open: (x, y) => x > 0 && x < 7 && y > 0 }); faceOf(s, null, this);
      s.box("body", "base", k); s.art("body", "over", "front", ["T      T", "TT    TT", " TTccTT ", "T cCCc T", "TTTccTTT", "T      T", " TT  TT "], { T: hex("c9d6c4"), c: hex("17b8b4", 0.9), C: hex("b4fff6", 1) }, 0, 1);
      s.box(ARMS, "base", (q) => (q.down < 6 ? k(q) : d(q))); s.box(ARMS, "over", (q) => (q.down < 3 && hash(q.a, q.down, 0, 7) > 0.35 ? d(q) : q.down > 8 && q.x % 2 === 0 ? hex("c9d6c4") : null), FOUR); s.box(LEGS, "base", (q) => (q.down < 7 ? k(q) : d(q))); s.box(LEGS, "over", (q) => (q.down > 6 && q.down < 9 && hash(q.a, q.down, 2) > 0.5 ? hex("17b8b4", 0.8) : null), FOUR); skinCape(s, sculk(0.88), 9);
    },
    build(c) {
      const k = sculk(0.93), bone = (q) => hex(q.down < 2 ? "eef4e6" : "a9b8a6"); hood3d(c, k, { rim: (q) => (q.side === "front" && q.x % 2 ? hex("c9d6c4") : SCULK[4]), inside: () => hex("06343a", 0.4) }); faceOf(null, c, this);
      for (const m of [-1, 1]) { const b = c.bone(m < 0 ? "feelerR" : "feelerL", "hood", [m * 5, 33, 1]); c.cube(b, [m < 0 ? -9 : 5, 32, 0], [4, 2, 2], k).cube(b, [m < 0 ? -11 : 8, 33, 0], [3, 6, 2], k).cube(b, [m < 0 ? -13 : 10, 37, 0.2], [3, 6, 1.6], (q) => (q.x === 1 ? hex("3ff0e6", 1) : SCULK[3])).cube(b, [m < 0 ? -11 : 9, 41, 0.4], [2, 4, 1.2], (q) => hex("17b8b4", 0.8)); }
      for (let i = 0; i < 3; i++) for (const m of [-1, 1]) c.cube("body", [m < 0 ? -4.6 : 1.4, 20.4 - i * 2.4, 2.3], [3.2, 1, 1.4], bone); c.cube("body", [-1.4, 16, 2.1], [2.8, 4.4, 1], (q) => (q.y % 2 ? hex("b4fff6", 1) : hex("17b8b4", 0.95)));
      cape3d(c, sculk(0.86), { inside: sculk(0.97), w: [12, 15, 17, 19], cut: (q) => q.drop > 18 + Math.sin(q.capeX * 0.6) * 2.4 + hash(q.capeX) * 2 });
      c.cube("leftArm", [4, 22, -3], [4, 4, 4], (q) => (q.side === "top" ? (q.x % 3 && q.y % 3 ? hex("3ff0e6", 1) : hex("c9d6c4")) : k(q)));
    },
  },
  {
    key: "G", id: "porcelain", name: "The Three Faced Emperor", mask: "Porcelain mended with gold", why: "White porcelain that was smashed and mended with gold. Pull his hood down and there is a second face on the back of his head; a third one floats by his shoulder, laughing. White robe, black lining.",
    face: ["67767767", "7667y776", "776y7677", "6kk77kk6", "7kY67Yk7", "76y77677", "7y7RR767", "67y77766"], deep: ["11111111", "11111111", "22222222", "10022001", "10033001", "21133112", "11111111", "01122110"],
    pal: { 6: hex("cfc9c4"), 7: hex("f5f1ea"), y: GOLD[4], Y: hex("ffd75e", 0.9), k: hex("120d10"), R: hex("b3202e"), r: hex("7d121f") },
    paint(s) {
      const w = cloth(IVORY, { seed: 3, fold: 0.16, base: 0.72 }), b = cloth(BLACK, { seed: 4, fold: 0.2 }); skinHood(s, w, { rim: (q) => tone(GOLD, 0.75), lining: 0.8 }); faceOf(s, null, this);
      s.art("head", "base", "back", WEEP, { ...this.pal, b: hex("3a6fb0") }); s.box("body", "base", b);
      s.box("body", "over", (q) => { if (q.side !== "front") return q.down === 11 ? GOLD[3] : w(q); const v = Math.abs(q.X) - Math.max(0, 3 - q.down * 0.45); return v > 0.9 ? w(q) : v > 0 ? GOLD[4] : null; }, FOUR); s.art("body", "over", "front", ["RRRRRRRR", "rrrYYrrr"], this.pal, 0, 8);
      s.box(ARMS, "base", (q) => (q.down > 9 ? hex("f5f1ea") : b(q))); s.box(ARMS, "over", (q) => (q.down < 8 ? w(q) : q.down === 8 ? GOLD[4] : null)); s.box(LEGS, "base", (q) => (q.down > 9 ? tone(GOLD, 0.6) : b(q))); s.box(LEGS, "over", (q) => (q.side === "front" && Math.abs(q.X) < 1 ? null : q.down < 9 ? w(q) : q.down === 9 ? GOLD[4] : null), FOUR); skinCape(s, kint(5), 9);
    },
    build(c) {
      const w = cloth(IVORY, { seed: 3, fold: 0.16, base: 0.72 }); hood3d(c, w, { rim: () => GOLD[4], inside: () => BLACK[1] }); faceOf(null, c, this); cape3d(c, kint(5), { inside: cloth(BLACK, { seed: 4 }), w: [12, 16, 19, 21], cut: () => false });
      c.relief("head", WEEP.map((r) => [...r].reverse().join("")), WEEP.map(() => "00000000"), { ...this.pal, b: hex("3a6fb0") }, -4, 32, -5.02, 0);
      const f = c.bone("third", "body", [-10, 29, 1]); c.relief(f, LAUGH, LAUGH.map((r) => [...r].map((x) => (x === "k" || x === "R" ? 0 : 1)).join("")), this.pal, -14, 33, 1, 0.5);
      for (let i = 0; i < 7; i++) { const a = (i / 6) * Math.PI; c.cube("hood", [-7.6 * Math.cos(a) - 0.5, 29 + 7.4 * Math.sin(a), -4], [1, 1.6, 1], () => GOLD[4]); }
      for (const [a, x] of [["rightArm", -8.8], ["leftArm", 3.4]]) c.cube(a, [x, 13, -3], [5.4, 5, 6], (q) => (q.side === "bottom" ? BLACK[0] : q.down === 4 ? GOLD[4] : w(q)));
    },
  },
  {
    key: "H", id: "furnace", name: "The Furnace", mask: "An iron door with fire behind it", why: "He is a machine: the mask is a furnace door, the fire behind it breathes, gears turn on his shoulders, two stacks stand on his back, and the cape is sheets of riveted iron that hang and clank.",
    face: ["34555543", "4r4444r4", "55555555", "3FMFFMF3", "44444444", "r3kFFk3r", "3MkMMkM3", "4FkFFkF4"], deep: ["22222222", "23222232", "33333333", "20000002", "33333333", "32000023", "20200202", "20200202"],
    pal: { ...steelPal, 3: hex("4a4644"), 4: hex("6b6562"), 5: hex("98908a"), r: GOLD[3], F: hex("ff7a1e", 1), M: hex("ffd05a", 1) },
    paint(s) {
      const i = plate(IRON, { n: 4 }); skinHood(s, (q) => rivets(IRON)(q), { rim: (q) => tone(GOLD, 0.45 + (q.y % 2) * 0.2) }); faceOf(s, null, this); s.box("body", "base", i);
      s.art("body", "over", "front", [" gggggg ", " gkkkkg ", " gFMMFg ", " gMFFMg ", " gkkkkg ", " gggggg "], { ...this.pal, g: GOLD[2] }, 0, 2); s.box("body", "over", (q) => (q.down === 9 ? tone(LEATHER, 0.7) : null), FOUR);
      s.box(ARMS, "base", (q) => (q.down > 4 && q.down < 7 ? tone(GOLD, 0.3 + (q.a % 2) * 0.3) : i(q))); s.box(ARMS, "over", (q) => (q.down < 4 ? rivets(IRON)(q) : q.down > 7 && q.down < 11 ? plate(GOLD, { n: 3, base: 0.4 })(q) : null)); s.box(LEGS, "base", i); s.box(LEGS, "over", (q) => (q.down === 5 || q.down === 6 ? tone(GOLD, q.side === "front" ? 0.6 : 0.3) : q.down > 8 ? rivets(IRON)(q) : null), FOUR); skinCape(s, slats, 9);
    },
    build(c) {
      hood3d(c, rivets(IRON), { rim: (q) => tone(GOLD, 0.4 + (q.x % 2) * 0.2), inside: () => hex("5a1c08", 0.5), peak: false }); faceOf(null, c, this);
      c.cube("hood", [-1, 35.8, -5], [2, 1.6, 10], plate(GOLD, { n: 2 })); for (const x of [-4, 2]) c.cube("body", [x, 18, -6], [2.4, 13, 2.4], plate(IRON, { n: 4 })).cube("body", [x - 0.4, 30.6, -6.4], [3.2, 1.6, 3.2], (q) => (q.side === "top" ? (q.x === 1 && q.y === 1 ? hex("ff7a1e", 1) : GOLD[2]) : GOLD[3]));
      for (const [m, n] of [[-1, "gearR"], [1, "gearL"]]) { const g = c.bone(n, m < 0 ? "rightArm" : "leftArm", [m * 9, 21.5, 0]), x = m < 0 ? -9.6 : 8.4; c.cube(g, [x, 18.5, -3], [1.2, 6, 6], (q) => ((q.x === 2 || q.x === 3) && (q.y === 2 || q.y === 3) ? hex("ff9a3a", 0.9) : tone(GOLD, 0.4 + hash(q.x, q.y) * 0.3))); for (const [y, z] of [[24.5, -1], [17, -1], [20.5, 3], [20.5, -4.5]]) c.cube(g, [x, y, z], y === 20.5 ? [1.2, 2, 1.5] : [1.2, 1.5, 2], () => GOLD[4]); }
      [12, 15, 17, 18].forEach((W, i) => { const n = `cape${i + 1}`; for (let k = 0; k < 3; k++) c.cube(n, [-W / 2 + k * (W / 3) + 0.15, 18.3 - i * 5.5, -3.9 + (k % 2) * 0.25], [W / 3 - 0.3, 6, 0.9], (q) => (q.side === "front" ? tone(IRON, 0.25) : slats({ ...q, drop: q.down, capeX: q.x }))); });
    },
  },
  {
    key: "I", id: "nobody", name: "Nobody", mask: "Five pieces round an empty hood", why: "There is no one in there. The hood is full of stars, the mask is five broken pieces that float round one violet eye, and from the knees down he and his cape come apart into the night.",
    face: ["nnwnnnnn", "nnnnvnnw", "nnnvVvnn", "wnvVWVvn", "nnnvVvnn", "nnnnvnnn", "nwnnnnwn", "nnnnwnnn"], deep: Array(8).fill("00000000"),
    pal: { n: hex("07051a"), w: hex("e8e4ff", 1), v: hex("7a2ee0", 0.9), V: hex("c07bff", 1), W: hex("ffffff", 1), p: hex("d9d3e6"), P: hex("f7f3ff"), q: hex("8d84a8"), k: BLACK[0] },
    paint(s) {
      const k = cloth(NIGHT, { seed: 4, fold: 0.2 }), n = stars(0.94); skinHood(s, k, { rim: (q) => tone(NIGHT, 0.95) }); s.box("head", "base", n); faceOf(s, null, this); s.art("head", "over", "front", ["        ", " pP  Pp ", " Pq  qP ", "        ", "       ", " P    P ", " pq  qp ", "  PppP  "], this.pal);
      s.box("body", "base", n); s.box("body", "over", (q) => (q.side === "front" && Math.abs(q.X) < 1.5 - (q.down > 8 ? 1 : 0) ? null : k(q)), FOUR); s.art("body", "over", "front", ["vV    Vv"], this.pal, 0, 2);
      s.box(ARMS, "base", n); s.box(ARMS, "over", (q) => (q.down < 8 || (q.down < 10 && hash(q.a, q.down) > 0.5) ? k(q) : null)); s.box(LEGS, "base", (q) => (q.down > 4 ? stars(0.82)(q) : n(q))); s.box(LEGS, "over", (q) => (hash(q.a, q.down, 5) > q.down / 10 ? k(q) : null), FOUR); skinCape(s, night, 9);
    },
    build(c) {
      hood3d(c, cloth(NIGHT, { seed: 4, fold: 0.2 }), { rim: (q) => tone(NIGHT, 0.95), inside: stars(0.9) });
      // the hood is empty: a flat eye hangs deep inside where the face was
      c.boxes = c.boxes.filter((b) => b.bone !== "head"); c.relief("head", this.face, this.deep, this.pal, -4, 32, -1, 0);
      const P = [["shard1", ["pPPp", "Pkkq", " Pq "], -5, 33, 6.6], ["shard2", ["pPPp", "qkkP", " qP "], 1.4, 33.4, 6.2], ["shard3", ["PP", "Pp", "pq"], -5.4, 28.4, 7], ["shard4", ["PP", "pP", "qp"], 3.6, 28, 7.2], ["shard5", ["PPPPPp", "qPqPqP", " p  q "], -3, 25.4, 6.6]];
      for (const [n, art, x, y, z] of P) { c.bone(n, "mask", [x + art[0].length / 2, y - 1.5, z]); c.relief(n, art, art.map((r) => [...r].map((v) => (v === "k" ? 0 : 1)).join("")), this.pal, x, y, z, 0.4); }
      cape3d(c, night, { inside: stars(0.9), w: [12, 16, 19, 21], cut: (q) => q.drop > 10 && hash(q.capeX, q.drop, 0, 5) < (q.drop - 10) / 12 });
      for (let i = 0; i < 10; i++) { const a = i * 2.4; c.cube("cape4", [Math.cos(a) * (5 + (i % 3) * 2) - 0.5, 1 + ((i * 7) % 8), -5 - (i % 4) * 1.6], [1, 1, 1], () => (i % 3 ? hex("7a2ee0", 0.9) : hex("e8e4ff", 1))); }
    },
  },
];

/* ---- materials only some of them wear ---- */
const IVORY = ramp("8d857b b8b0a4 d8d1c6 ece7dd f8f5ee"), NETH = ramp("0f0d10 1e1a1e 322b31 4a4048 655962 877984"), JADE = ramp("060b09 0c1713 14271f 1f3d31 2f5c49 4a8468"), SLATE = ramp("14151a 23252b 35383f 4b4f58 666b75 878d97"), SCULK = ramp("030a0e 06141b 0a222c 0f3440 164a58"), IRON = ramp("16120f 2a2421 423a36 5c534e 7b716a 9f948c"), NIGHT = ramp("05040f 0c0a20 161236 231c50 35296f 4d3c94");
const COP = { c: ramp("3a180c 6b3018 a6522b c96f42 e89a6a"), g: ramp("16352e 245246 387a68 55a68c 8ad6b8") };
function plaid(q) { const a = Math.floor(Math.abs(q.X + 20)) % 4 < 2, b = Math.floor(q.Y + 20) % 4 < 2; return a && b ? RED[4] : a || b ? RED[2] : Math.floor(q.X + 20) % 4 === 3 ? hex("d9c9a0") : BLACK[2]; }
function patch(m, seed) { return (q) => { const px = Math.floor((q.a + seed) / 4), py = Math.floor((q.Y + 40) / 4), e = (q.a + seed) % 4 === 0 || Math.floor(q.Y + 40) % 4 === 0; return e && (q.a + Math.floor(q.Y)) % 2 && hash(px, py, 1, seed) > 0.6 ? m[4] : tone(m, 0.25 + hash(px, py, 0, seed) * 0.5 + (hash(q.X, q.Y, q.Z) - 0.5) * 0.12); }; }
function crack(m, seed) { const p = plate(m, { n: 4 }); return (q) => { const v = Math.abs(Math.sin(q.a * 0.9 + seed) * 2.2 + Math.sin(q.Y * 0.8 + seed * 2) * 2 - (q.a % 5) + 1.5); return v < 0.16 ? hex("ffc04a", 1) : v < 0.46 ? hex("d8481a", 0.85) : p(q); }; }
function burn(m, from) { const r = cloth(m, { seed: 8, fold: 0.26 }); return (q) => { const t = q.drop - from - Math.sin(q.capeX * 0.7) * 1.5 - hash(q.capeX) * 2; return t > 4 ? hex("ffd470", 1) : t > 2.4 ? hex("ff7a24", 0.95) : t > 1 ? hex("b5300f", 0.7) : r(q); }; }
function seam(m, n) { const p = plate(m, { n }); return (q) => (!q.flat && q.down % n === n - 1 && hash(q.a, q.down, 0, 2) > 0.3 ? hex("17b555", 0.75) : p(q)); }
function hexEdge(q) { const y = q.drop, row = Math.floor(y / 4), x = Math.floor((q.capeX + 80) / 2) + (row % 2) * 3; return y % 4 === 0 ? x % 6 !== 2 && x % 6 !== 3 : x % 6 === 0 || (y % 4 === 1 && (x % 6 === 1 || x % 6 === 5)); }
function hexes() { return (q) => (hexEdge(q) ? hex(q.drop < 7 ? "8dffae" : q.drop < 14 ? "3fe67c" : "1fae55", 1) : hex(hash(q.capeX, q.drop) > 0.5 ? "0d6b35" : "0a5a2c", 0.6)); }
function sculk(v) { return (q) => { const n = hash(Math.floor(q.X), Math.floor(q.Y), Math.floor(q.Z), 4); return n > v + (1 - v) / 2 ? hex("6ffff2", 1) : n > v ? hex("17a0a8", 0.85) : tone(SCULK, 0.15 + hash(Math.floor(q.X / 2), Math.floor(q.Y / 2), Math.floor(q.Z / 2)) * 0.75); }; }
function stars(v) { return (q) => { const n = hash(Math.floor(q.X * 2), Math.floor(q.Y), Math.floor(q.Z * 2), 6), g = Math.sin(q.X * 0.4 + q.Y * 0.3) + Math.sin(q.Y * 0.5 - q.X * 0.2); return n > v + (1 - v) * 0.6 ? hex("ffffff", 1) : n > v ? hex("a98bff", 1) : g > 1.1 ? hex("2a1566", 0.5) : g > 0.4 ? hex("150c3a", 0.4) : hex("07051a", 0.2); }; }
function night(q) { return q.drop < 3 ? tone(NIGHT, 0.8 - q.drop * 0.15) : stars(0.93 - q.drop * 0.004)(q); }
function kint(seed) { const w = cloth(IVORY, { seed, fold: 0.14, base: 0.75 }); return (q) => { const v = Math.abs(((q.capeX + 40) % 14) - 6 - Math.sin(q.drop * 0.8 + seed) * 2.6 - ((q.drop % 5) - 2)); return q.drop > 20 ? GOLD[3] : v < 0.8 ? GOLD[4] : w(q); }; }
function rivets(m) { const p = plate(m, { n: 8, base: 0.55 }); return (q) => (!q.flat && q.x % 3 === 1 && q.y % 4 === 1 ? GOLD[3] : p(q)); }
function slats(q) { const r = q.drop % 6; return r === 0 ? IRON[5] : r === 5 ? IRON[0] : r === 2 && EDGE(q) ? GOLD[3] : tone(IRON, 0.5 + (hash(q.X, q.Y, 3) - 0.5) * 0.25); }
const WEEP = ["76767767", "67777676", "77666677", "7kk77kk7", "67k66k76", "7b7777b7", "6b7RR7b6", "7bR77Rb7"], LAUGH = [" 67767 ", "6777776", "7kk7kk7", "k77777k".replace(/^k|k$/g, "7"), "7777777", "7RRRRR7", "77RRR77", " 67776 "];

/** What is under the mask when it comes off: a scarred face in the hood's shadow, its eyes the design's own colour. */
export const under = (s, d) => {
  const eye = { A: "b9ffb0", B: "e8d9b8", C: "ffd27a", D: "ff9a3a", E: "7dffa0", F: "9ffff4", G: "ffd75e", H: "ff7a1e", I: "c07bff" }[d.key];
  s.art("head", "base", "front", ["hhhhhhhh", "hbbbbbbh", "bacbbbab", "bkEbbEkb", "bbcaabbb", "babcaabb", "bbkkkkbb", "abbccbba"], { h: hex("1a1310"), a: hex("4d2f26"), b: hex("6b4436"), c: hex("9a5a4c"), k: hex("120a08"), E: hex(eye, d.key === "B" ? 0 : 0.8) });
};

/* ---- moves: every costume, the same rig ---- */
const S = (x) => Math.sin(x * Math.PI * 2), ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t)), mix = (a, b, k) => a + (b - a) * k, span = (t, a, b) => ease((t - a) / (b - a));
const cape = (tilt, curl, t, amp, beat = 1) => Object.fromEntries([1, 2, 3, 4].map((i) => [`cape${i}`, { r: [(i === 1 ? tilt : curl) + S(t * beat - i * 0.13) * amp, 0, S(t * beat - i * 0.1 + 0.2) * amp * 0.2] }]));
/** Each costume's own moving parts: feelers listen, the third face bobs, gears turn, shards drift. */
const own = (t, seconds, fast = 1) => {
  const k = (n) => S(t * Math.max(1, Math.round((seconds / 4) * n * fast))), turns = Math.max(1, Math.round((seconds / 4) * fast));
  return { feelerR: { r: [k(1) * 5, 0, k(2) * 4] }, feelerL: { r: [k(2) * 4, 0, -k(1) * 5] }, third: { r: [k(1) * 6, 18 + k(1) * 14, k(2) * 5], p: [0, k(1) * 1.2, 0] }, gearR: { r: [t * 360 * turns, 0, 0] }, gearL: { r: [-t * 360 * turns, 0, 0] },
    ...Object.fromEntries([1, 2, 3, 4, 5].map((i) => [`shard${i}`, { r: [S(t * turns + i * 0.2) * 8, S(t * turns + i * 0.37) * 10, S(t * turns + i * 0.6) * 5], p: [S(t * turns + i * 0.21) * 0.4, S(t * turns + i * 0.43) * 0.5, S(t * turns + i * 0.77) * 0.4] }])) };
};
const still = (t) => ({ body: { r: [0, 0, 0] }, head: { r: [S(t) * 1.2, 0, 0] }, rightArm: { r: [S(t) * 1.6, 0, -3 - S(t)] }, leftArm: { r: [-S(t) * 1.6, 0, 3 + S(t)] }, ...cape(7, 1, t, 1.6) });
const maskOff = (t) => { const up = span(t, 0.05, 0.35), away = span(t, 0.42, 0.85), arm = mix(up * -126, -62, away); return { ...still(0), head: { r: [mix(0, 9, up) - away * 6, 0, 0] }, rightArm: { r: [arm, mix(up * 24, 6, away), 0] }, mask: { p: [-5 * away, -10 * away, Math.sin(away * Math.PI) * 3 + 5 * away], r: [away * 34, away * -10, 0] } }; };
const hoodDown = (t) => { const up = span(t, 0, 0.35), k = span(t, 0.35, 0.8), back = span(t, 0.75, 1); return { ...still(0), head: { r: [up * 12 - k * 16 * (1 - back) - 12 * back * up * 1, 0, 0] }, rightArm: { r: [-150 * up * (1 - back), 0, -6 * up - 3 * (1 - up)] }, leftArm: { r: [-150 * up * (1 - back), 0, 6 * up + 3 * (1 - up)] }, hood: { r: [-96 * k, 0, 0], p: [0, -1.5 * k, -1.5 * k], s: 1 } }; };
const raw = [
  { name: "idle", title: "Standing", seconds: 4, loop: true, trigger: "not moving", note: "He breathes and the cape hangs heavy.", pose: (t) => still(t) },
  { name: "walk", title: "Walk", seconds: 1, loop: true, trigger: "walking", speed: 4.3, note: "Long slow strides; the cape lifts off his heels.", pose: (t) => ({ root: { p: [0, Math.abs(S(t)) * 0.4 - 0.2, 0] }, body: { r: [3, S(t) * 3, 0] }, head: { r: [-2, -S(t) * 3, 0] }, rightArm: { r: [-S(t) * 28, 0, -3] }, leftArm: { r: [S(t) * 28, 0, 3] }, rightLeg: { r: [S(t) * 30, 0, 0] }, leftLeg: { r: [-S(t) * 30, 0, 0] }, ...cape(30, 4, t, 4, 2) }) },
  { name: "run", title: "Run", seconds: 2 / 3, loop: true, trigger: "sprinting", speed: 5.6, note: "Leans in and the cape streams out flat behind him.", pose: (t) => ({ root: { p: [0, Math.abs(S(t)) * 1, 0] }, body: { r: [12, S(t) * 6, 0] }, head: { r: [-10, -S(t) * 5, 0] }, rightArm: { r: [-S(t) * 52, 0, -6] }, leftArm: { r: [S(t) * 52, 0, 6] }, rightLeg: { r: [S(t) * 50, 0, 0] }, leftLeg: { r: [-S(t) * 50, 0, 0] }, ...cape(42, 4, t, 6, 2) }) },
  { name: "cape_throw", title: "Throws his cape back", seconds: 2, loop: false, trigger: "drawing a weapon, or a taunt", note: "One arm sweeps the cape clear and it settles late.", pose: (t) => { const a = span(t, 0, 0.25) * (1 - span(t, 0.7, 1)), w = Math.sin(Math.min(1, t / 0.8) * Math.PI) ** 1; return { ...still(0), body: { r: [-4 * a, -18 * a, 0] }, head: { r: [-6 * a, 16 * a, 0] }, rightArm: { r: [-30 * a, 0, -3 - 82 * a] }, leftArm: { r: [6 * a, 0, 3 + 10 * a] }, cape1: { r: [7 + 44 * w, -14 * w, -12 * w] }, cape2: { r: [1 + 13 * Math.sin(Math.max(0, Math.min(1, t * 1.15 - 0.1)) * Math.PI), 0, -5 * w] }, cape3: { r: [1 + 14 * Math.sin(Math.max(0, Math.min(1, t * 1.15 - 0.15)) * Math.PI), 0, 0] }, cape4: { r: [1 + 16 * Math.sin(Math.max(0, Math.min(1, t * 1.15 - 0.15)) * Math.PI), 0, 0] } }; } },
  { name: "rise", title: "Rises, arms out", seconds: 4, loop: true, trigger: "flying still, or his big power", note: "Hangs in the air with his palms up while the cape rolls under him.", pose: (t) => ({ root: { p: [0, 9 + S(t) * 1.1, 0] }, body: { r: [-5, 0, 0] }, head: { r: [10, 0, 0] }, rightArm: { r: [-24 + S(t) * 3, 0, -58 - S(t) * 4] }, leftArm: { r: [-24 + S(t) * 3, 0, 58 + S(t) * 4] }, rightLeg: { r: [12 + S(t) * 2, 0, -3] }, leftLeg: { r: [4 - S(t) * 2, 0, 3] }, ...cape(26, 6, t, 7, 2) }) },
  { name: "mask_off", title: "Takes the mask off", seconds: 1.5, loop: false, trigger: "unequipping the mask", note: "A hand comes up, the mask comes away and stays in the hand.", pose: maskOff },
  { name: "mask_on", title: "Puts the mask on", seconds: 1.5, loop: false, trigger: "equipping the mask", note: "The same hand, back the other way.", pose: (t) => maskOff(1 - t) },
  { name: "hood_down", title: "Hood down", seconds: 1.25, loop: false, trigger: "hood key", note: "Both hands push it back and it lies on his shoulders.", pose: hoodDown },
  { name: "hood_up", title: "Hood up", seconds: 1.25, loop: false, trigger: "hood key again", note: "Both hands pull it over again.", pose: (t) => hoodDown(1 - t) },
];
export const CLIPS = raw.map((c) => ({ ...c, pose: (t) => ({ ...own(t, c.seconds, c.name === "run" || c.name === "rise" ? 2 : 1), ...c.pose(t) }) }));
