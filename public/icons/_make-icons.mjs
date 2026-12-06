// 🔣 ICONSETS: writes public/icons/questions/q01..q10.svg and public/icons/helix/h01..h20.svg (transparent, no box),
// and, with --png <dir>, a 512px picture of each on the dark nebula for the picture round.
//   node public/icons/_make-icons.mjs [--png <dir>]
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
const here = path.dirname(fileURLToPath(import.meta.url));
const png = process.argv.includes("--png") ? process.argv[process.argv.indexOf("--png") + 1] : null;
const EDGE = "rgba(4,8,20,.85)";
const Q = "M9.1 9.3a3 3 0 0 1 5.8.9c0 2-2.9 2.4-2.9 4.3";
const mark = (c, w = 2.2, x = 0, y = 0, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})" ><path d="${Q}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12" cy="17.6" r="1.3" fill="${c}"/></g>`;
const svg = (body, defs = "", vb = 24) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vb} ${vb}" width="${vb}" height="${vb}">${defs ? `<defs>${defs}</defs>` : ""}${body}</svg>\n`;

/* ---------- 10 question icons ---------- */
const questions = {
  q01: ["Amber orb", svg(`<circle cx="12" cy="12" r="9.6" fill="url(#o)" stroke="${EDGE}" stroke-width=".9"/><ellipse cx="9" cy="6.6" rx="4" ry="2" fill="#fff" opacity=".4"/>${mark("#3a1f00")}`, `<radialGradient id="o" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#ffe29a"/><stop offset=".6" stop-color="#ffb02e"/><stop offset="1" stop-color="#c97800"/></radialGradient>`)],
  q02: ["Red speech bubble", svg(`<path d="M12 2.6c5.2 0 9.4 3.6 9.4 8.2s-4.2 8.2-9.4 8.2c-1 0-2-.1-2.9-.4L4.6 21l1.2-4.1C4 15.4 2.6 13.3 2.6 10.8 2.6 6.2 6.8 2.6 12 2.6z" fill="#ff4d4d" stroke="${EDGE}" stroke-width=".9" stroke-linejoin="round"/>${mark("#fff", 2.1, 0, -1)}`)],
  q03: ["Neon ring", svg(`<circle cx="12" cy="12" r="9" fill="none" stroke="#6fe7ff" stroke-width="1.8" opacity=".35"/><circle cx="12" cy="12" r="9" fill="none" stroke="#6fe7ff" stroke-width="1.1"/>${mark("#b8f4ff", 1.9)}`)],
  q04: ["Cyan hexagon", svg(`<path d="M12 2.2l8.4 4.9v9.8L12 21.8l-8.4-4.9V7.1z" fill="#1aa9c9" stroke="${EDGE}" stroke-width=".9" stroke-linejoin="round"/><path d="M12 2.2l8.4 4.9L12 12 3.6 7.1z" fill="#fff" opacity=".18"/>${mark("#032a35")}`)],
  q05: ["Bare glow mark", svg(`<g filter="url(#g)">${mark("url(#l)", 3.2, 0, 0, 1)}</g>`, `<linearGradient id="l" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe9a8"/><stop offset="1" stop-color="#ff9d1f"/></linearGradient><filter id="g" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation=".6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`)],
  q06: ["Amber chat bubble", svg(`<path d="M5.4 3.4h13.2c1.5 0 2.7 1.2 2.7 2.7v8.2c0 1.5-1.2 2.7-2.7 2.7h-6l-4.6 3.6v-3.6H5.4c-1.5 0-2.7-1.2-2.7-2.7V6.1c0-1.5 1.2-2.7 2.7-2.7z" fill="#ffb02e" stroke="${EDGE}" stroke-width=".9" stroke-linejoin="round"/>${mark("#3a1f00", 2.1, 0, -1.6)}`)],
  q07: ["Violet gem tile", svg(`<rect x="3" y="3" width="18" height="18" rx="5.2" fill="url(#v)" stroke="${EDGE}" stroke-width=".9" transform="rotate(45 12 12) scale(.82) translate(2.6 2.6)"/>${mark("#fff", 2.1)}`, `<linearGradient id="v" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c3a8ff"/><stop offset="1" stop-color="#6a3fd6"/></linearGradient>`)],
  q08: ["Starburst", svg(`<path d="M12 1.8l2.3 3.2 3.8-.9.7 3.9 3.5 1.8-2 3.4 2 3.4-3.5 1.8-.7 3.9-3.8-.9L12 22.2 9.7 19l-3.8.9-.7-3.9-3.5-1.8 2-3.4-2-3.4 3.5-1.8.7-3.9 3.8.9z" fill="#ff5a3c" stroke="${EDGE}" stroke-width=".9" stroke-linejoin="round"/><circle cx="12" cy="12" r="6.4" fill="#ffd9a0"/>${mark("#7a1d00", 2)}`)],
  q09: ["Two bubbles", svg(`<path d="M3.2 4.4h9.6c1 0 1.8.8 1.8 1.8v5.2c0 1-.8 1.8-1.8 1.8H8.4L5 16v-2.8h-1.8c-1 0-1.8-.8-1.8-1.8V6.2c0-1 .8-1.8 1.8-1.8z" fill="#6fa8ff" stroke="${EDGE}" stroke-width=".8" stroke-linejoin="round"/><path d="M11.4 10.4h9.4c1 0 1.8.8 1.8 1.8v5.4c0 1-.8 1.8-1.8 1.8h-1.6V22l-3.4-2.6h-4.4c-1 0-1.8-.8-1.8-1.8v-5.4c0-1 .8-1.8 1.8-1.8z" fill="#ffb02e" stroke="${EDGE}" stroke-width=".8" stroke-linejoin="round"/>${mark("#3a1f00", 2, 5.2, 4.6, .55)}`)],
  q10: ["Coral capsule", svg(`<rect x="2.4" y="6.2" width="19.2" height="11.6" rx="5.8" fill="url(#c)" stroke="${EDGE}" stroke-width=".9"/><rect x="4.4" y="7.4" width="15.2" height="3.2" rx="1.6" fill="#fff" opacity=".28"/>${mark("#fff", 2, 0, 0, .78).replace('translate(0 0)', 'translate(2.7 2.6)')}`, `<linearGradient id="c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff9b84"/><stop offset="1" stop-color="#e5483a"/></linearGradient>`)],
};

/* ---------- 20 helix icons: painter's algorithm over two strands (+ rungs), tilted, no box ---------- */
const V = 32;
function helix(o) {
  const { a, b, rung = "#fff", tilt = 0, turns = 2, rungs = "line", beads = false, w = 2.6, amp = 7, glow = false, edge = true, rungN = 8 } = o;
  const N = beads ? 18 : 60, items = [];
  const W = beads ? w : w * 0.6, T = turns * 0.8, AM = amp * 1.15;
  const pt = (t, ph) => ({ x: AM * Math.sin(t * T * 2 * Math.PI + ph), y: -13 + 26 * t, z: Math.cos(t * T * 2 * Math.PI + ph) });
  for (const [col, ph] of [[a, 0], [b, Math.PI]]) {
    for (let i = 0; i < N; i++) {
      const p = pt(i / N, ph), q = pt((i + 1) / N, ph), z = (p.z + q.z) / 2;
      items.push({ z, k: "s", p, q, col, wd: W * (0.72 + 0.28 * (z + 1) / 1) * 0.9 + 0.3 });
    }
  }
  if (rungs !== "none") for (let i = 0; i < rungN; i++) {
    const t = (i + 0.5) / rungN, p = pt(t, 0), q = pt(t, Math.PI);
    items.push({ z: 0, k: "r", p, q, col: rung });
  }
  items.sort((m, n) => m.z - n.z);
  const f = (n) => +n.toFixed(2);
  let body = "";
  for (const it of items) {
    if (it.k === "r") {
      if (rungs === "dot") body += `<circle cx="${f((it.p.x + it.q.x) / 2)}" cy="${f(it.p.y)}" r="1.1" fill="${it.col}" opacity=".9"/>`;
      else body += `<line x1="${f(it.p.x)}" y1="${f(it.p.y)}" x2="${f(it.q.x)}" y2="${f(it.q.y)}" stroke="${it.col}" stroke-width="${rungs === "bar" ? 1.8 : 1}" stroke-linecap="round" opacity=".85"/>`;
      continue;
    }
    const shade = it.z < 0 ? 0.62 : 1;
    if (beads) {
      const r = (W * 0.62) * (0.8 + 0.2 * it.z);
      body += `<circle cx="${f(it.p.x)}" cy="${f(it.p.y)}" r="${f(r)}" fill="${it.col}" ${edge ? `stroke="${EDGE}" stroke-width=".6"` : ""} opacity="${shade}"/>`;
    } else {
      if (edge) body += `<line x1="${f(it.p.x)}" y1="${f(it.p.y)}" x2="${f(it.q.x)}" y2="${f(it.q.y)}" stroke="${EDGE}" stroke-width="${f(it.wd + 1.1)}" stroke-linecap="round" opacity="${shade}"/>`;
      body += `<line x1="${f(it.p.x)}" y1="${f(it.p.y)}" x2="${f(it.q.x)}" y2="${f(it.q.y)}" stroke="${it.col}" stroke-width="${f(it.wd)}" stroke-linecap="round" opacity="${shade}"/>`;
    }
  }
  const defs = glow ? `<filter id="g" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="1.1" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>` : "";
  return svg(`<g transform="translate(16 16) rotate(${tilt}) scale(${tilt % 90 === 0 && tilt ? 0.9 : 1})" ${glow ? 'filter="url(#g)"' : ""}>${body}</g>`, defs, V);
}
/* Round 2 (J, 6 Dec: A and D "bad attempt", "scrap all, try again"): new directions, none like the stacked-pill coils.
   ribbon = a flat ribbon that twists (its width follows cos), ladder = two thin 2D waves with rungs, orb = glossy beads. */
const grad = (id, c1, c2) => `<radialGradient id="${id}" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></radialGradient>`;
function helix2(o) {
  const { mode, a, b, rung = "#fff", tilt = 0, turns = 1.5, amp = 8, rw = 4, edge = true, rungN = 9, sw = 1.6, glow = false, flip = false } = o;
  const f = (n) => +n.toFixed(2);
  const X = (t, ph) => amp * Math.sin(t * turns * 2 * Math.PI + ph), Z = (t, ph) => Math.cos(t * turns * 2 * Math.PI + ph), Y = (t) => -13 + 26 * t;
  let body = "", defs = glow ? `<filter id="g" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="1.1" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>` : "";
  if (mode === "ribbon") {
    const N = 70, items = [];
    for (const [col, ph] of [[a, 0], [b, Math.PI]]) for (let i = 0; i < N; i++) {
      const t0 = i / N, t1 = (i + 1) / N, h0 = rw * Z(t0, ph), h1 = rw * Z(t1, ph), z = (Z(t0, ph) + Z(t1, ph)) / 2;
      const pts = [[X(t0, ph) - h0, Y(t0)], [X(t1, ph) - h1, Y(t1)], [X(t1, ph) + h1, Y(t1)], [X(t0, ph) + h0, Y(t0)]];
      items.push({ z: Math.abs(z) < 0.02 ? -2 : z, col, back: z < 0, pts });
    }
    items.sort((m, n) => m.z - n.z);
    for (const it of items) body += `<polygon points="${it.pts.map((p) => p.map(f).join(",")).join(" ")}" fill="${it.col}" ${edge ? `stroke="${it.col}" stroke-width=".5"` : ""} opacity="${it.back ? 0.7 : 1}"/>`;
  } else if (mode === "ladder") {
    for (let i = 0; i < rungN; i++) { const t = (i + 0.5) / rungN; body += `<line x1="${f(X(t, 0))}" y1="${f(Y(t))}" x2="${f(X(t, Math.PI))}" y2="${f(Y(t))}" stroke="${rung}" stroke-width="${sw * 0.7}" stroke-linecap="round" opacity=".8"/>`; }
    for (const [col, ph] of [[a, 0], [b, Math.PI]]) { let d = ""; for (let i = 0; i <= 80; i++) { const t = i / 80; d += `${i ? "L" : "M"}${f(X(t, ph))} ${f(Y(t))}`; } body += `<path d="${d}" fill="none" stroke="${col}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>`; }
  } else if (mode === "orb") {
    const N = 22, items = [];
    for (const [col, ph, gid] of [[a, 0, "oa"], [b, Math.PI, "ob"]]) for (let i = 0; i <= N; i++) { const t = i / N; items.push({ z: Z(t, ph), x: X(t, ph), y: Y(t), gid }); }
    defs += grad("oa", "#fff", a) + grad("ob", "#fff", b);
    const rr = rw * 0.6;
    for (let i = 0; i < rungN; i++) { const t = (i + 0.5) / rungN; body += `<line x1="${f(X(t, 0))}" y1="${f(Y(t))}" x2="${f(X(t, Math.PI))}" y2="${f(Y(t))}" stroke="${rung}" stroke-width="1" opacity=".55"/>`; }
    items.sort((m, n) => m.z - n.z);
    for (const it of items) body += `<circle cx="${f(it.x)}" cy="${f(it.y)}" r="${f(rr * (0.75 + 0.25 * it.z))}" fill="url(#${it.gid})" stroke="${EDGE}" stroke-width=".5" opacity="${it.z < 0 ? 0.8 : 1}"/>`;
  }
  return svg(`<g transform="translate(16 16) rotate(${tilt}) ${flip ? "scale(-1 1)" : ""}" ${glow ? 'filter="url(#g)"' : ""}>${body}</g>`, defs, V);
}
const H = [
  ["Ribbon, ice blue + violet", { mode: "ribbon", a: "#5fd0ff", b: "#8f5bff" }],
  ["Ribbon, pink + orange, tilted", { mode: "ribbon", a: "#ff5fa8", b: "#ff9a3c", tilt: -30 }],
  ["Ribbon, mint + deep blue", { mode: "ribbon", a: "#4ff0c0", b: "#2a56d6", turns: 2 }],
  ["Wide ribbon, white + cyan", { mode: "ribbon", a: "#f4fbff", b: "#27cde8", rw: 5.2, amp: 7.5 }],
  ["Ribbon, gold + magenta, diagonal", { mode: "ribbon", a: "#ffc83a", b: "#d63ad6", tilt: 40, turns: 1.75 }],
  ["Ribbon, coral + teal, loose", { mode: "ribbon", a: "#ff7a66", b: "#1fd1c2", turns: 1.25, rw: 4.6, amp: 8.5 }],
  ["Thin ladder, cyan, glow", { mode: "ladder", a: "#6fe7ff", b: "#6fe7ff", rung: "#b8f4ff", glow: true, turns: 2 }],
  ["Thin ladder, white + pink", { mode: "ladder", a: "#ffffff", b: "#ff7ad9", rung: "#ffd0ef", turns: 1.5, sw: 2 }],
  ["Thin ladder, amber + blue, tilted", { mode: "ladder", a: "#ffb02e", b: "#4aa3ff", rung: "#fff", tilt: -35, turns: 1.75, sw: 1.9 }],
  ["Tall ladder, green + violet", { mode: "ladder", a: "#58f0b0", b: "#9b6bff", rung: "#e8e0ff", turns: 3, rungN: 14, sw: 1.4, amp: 6.5 }],
  ["Bold ladder, red + white", { mode: "ladder", a: "#ff4d4d", b: "#ffffff", rung: "#ffb3b3", turns: 1.5, sw: 2.6, rungN: 7 }],
  ["Ladder, neon violet, glow, diagonal", { mode: "ladder", a: "#b48cff", b: "#ff8ae8", rung: "#fff", glow: true, tilt: 45, turns: 2 }],
  ["Glossy orbs, sky + rose", { mode: "orb", a: "#4aa3ff", b: "#ff6a9a", rung: "#dff" }],
  ["Glossy orbs, emerald + gold, big", { mode: "orb", a: "#1fd36b", b: "#ffc83a", rw: 6, turns: 1.5, rungN: 8, tilt: -30 }],
  ["Glossy orbs, violet + cyan, many", { mode: "orb", a: "#8f5bff", b: "#27e1ff", rw: 4.2, turns: 2.25, rungN: 11 }],
  ["Glossy orbs, white pearls", { mode: "orb", a: "#e8e4ff", b: "#9fd8ff", rw: 5.4, turns: 1.5, rung: "#fff" }],
  ["Ribbon, rainbow-warm: rose + amber, glow", { mode: "ribbon", a: "#ff4f7a", b: "#ffb02e", glow: true, turns: 1.75 }],
  ["Ribbon, teal outline-light, upright slim", { mode: "ribbon", a: "#9ff5ea", b: "#1a9fb5", rw: 3.2, amp: 6.5, turns: 2.25 }],
  ["Ribbon, navy + sky, diagonal flip", { mode: "ribbon", a: "#2a56d6", b: "#8fd0ff", tilt: -42, flip: true, turns: 1.5 }],
  ["Ribbon, lilac + peach, soft", { mode: "ribbon", a: "#c3a8ff", b: "#ffc4a0", turns: 1.5, rw: 4.6 }],
];

mkdirSync(path.join(here, "questions"), { recursive: true });
rmSync(path.join(here, "helix"), { recursive: true, force: true });
mkdirSync(path.join(here, "helix"), { recursive: true });
const all = [];
for (const [k, [name, s]] of Object.entries(questions)) { writeFileSync(path.join(here, "questions", `${k}.svg`), s); all.push({ set: "questions", id: k, name, svg: s }); }
H.forEach(([name, o], i) => { const id = `h${String(i + 21)}`; const s = helix2(o); writeFileSync(path.join(here, "helix", `${id}.svg`), s); all.push({ set: "helix", id, name, svg: s }); });
writeFileSync(path.join(here, "index.json"), JSON.stringify(all.map(({ set, id, name }) => ({ set, id, name, file: `/icons/${set}/${id}.svg` })), null, 1));
if (png) {
  mkdirSync(png, { recursive: true });
  const sharp = (await import("sharp")).default;
  const bg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><defs><radialGradient id="n" cx="40%" cy="35%" r="80%"><stop offset="0" stop-color="#1b1030"/><stop offset="1" stop-color="#06040e"/></radialGradient></defs><rect width="512" height="512" fill="url(#n)"/></svg>`);
  for (const it of all) {
    const icon = await sharp(Buffer.from(it.svg), { density: 72 * (352 / (it.set === "helix" ? 32 : 24)) }).resize(352, 352).png().toBuffer();
    await sharp(bg).composite([{ input: icon, left: 80, top: 80 }]).png().toFile(path.join(png, `${it.id}.png`));
  }
}
console.log("wrote", all.length);
