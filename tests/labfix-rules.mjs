#!/usr/bin/env node
/**
 * 🔦 LABFIX, the plain rules (no page, no server): a drawn stroke made steady, what the rating is on while you play,
 * and each Doom power's own dials.
 *
 *   node tests/labfix-rules.mjs
 *
 * Covers: src/features/markup/smoothInk.ts, src/features/sandrounds/heldRate.ts, src/features/skins/doom/powerDials.ts
 */
const { smoothInk } = await import("../src/features/markup/smoothInk.ts");
const { heldTarget } = await import("../src/features/sandrounds/heldRate.ts");
const { dialsOf, POWER_DIALS, feelLabel } = await import("../src/features/skins/doom/powerDials.ts");
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

/* ---- smoothInk ---- */
const zig = Array.from({ length: 40 }, (_, i) => [i * 5, i % 2 ? 6 : -6]);
const s = smoothInk(zig);
const wob = (p) => Math.max(...p.slice(1, -1).map(([, y]) => Math.abs(y)));
check("a zigzag comes out steadier", wob(s) < wob(zig) / 2, `${wob(zig)} -> ${wob(s).toFixed(2)}`);
check("the ends stay where the pen went", s[0][0] === 0 && s.at(-1)[0] === zig.at(-1)[0] && s.at(-1)[1] === zig.at(-1)[1]);
const still = [[10, 10], [10.2, 10.1], [10.1, 10], [10.3, 10.2], [40, 40]];
check("a still hand adds no points", smoothInk(still).length === 2, JSON.stringify(smoothInk(still)));
check("two points pass as they are", JSON.stringify(smoothInk([[1, 2], [3, 4]])) === "[[1,2],[3,4]]");

/* ---- heldTarget ---- */
const round = { name: "the silver 1911", url: "http://127.0.0.1:47821/files/guns/1911_silver.glb?v=3" };
check("bare hand: the round keeps the rating", heldTarget({ kind: "hand", label: "Hand" }, round) === null);
check("the round's own gun: the round keeps it", heldTarget({ kind: "gun", label: "1911", url: "/x/1911_silver.glb" }, round) === null);
const doom = heldTarget({ kind: "power", label: "Doom · Burst: hold, let go", id: "doom_nova", take: "nova" }, round);
check("a Doom power is rated as itself", doom?.question === "held:power" && doom?.option === "nova" && doom.label.startsWith("Doom"), JSON.stringify(doom));
const other = heldTarget({ kind: "gun", label: "AN-94", url: "/g/an94.glb" }, round);
check("another gun is rated as itself", other?.question === "held:gun" && other?.option === "an94", JSON.stringify(other));
check("with no round, what is held is still a target", heldTarget({ kind: "lantern", label: "Lantern", id: "lantern" }, null)?.option === "lantern");

/* ---- dialsOf ---- */
const sphere = dialsOf("sphere", { gather: 99, size: "x", speed: 40 });
check("sphere dials: clamped, made values filled", sphere.gather === 4 && sphere.size === 1 && sphere.speed === 40 && sphere.blast === 1, JSON.stringify(sphere));
check("every power has dials", ["gauntlet", "twin", "sphere", "nova"].every((p) => POWER_DIALS[p].length >= 2));
check("an unknown power has none", Object.keys(dialsOf("nope", {})).length === 0);
check("the feel's name follows the power", feelLabel("gauntlet") === "Feel of the beam" && feelLabel("nova") === "Feel of the burst");

const bad = results.filter((x) => !x).length;
console.log(`\n${results.length - bad}/${results.length} passed`);
process.exit(bad ? 1 : 0);
