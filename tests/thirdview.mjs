// 🎥 THIRDVIEW: node tests/thirdview.mjs (no server). F5's swap, the camera's offset in the player's space, never centred.
import { camInPlayerSpace, chargeSettings, shoulderCam, setCharge, toggleView, RANGES } from "../src/features/play/charge.ts";

let fails = 0;
const ok = (c, m) => { console.log(`${c ? "ok  " : "FAIL"} ${m}`); if (!c) fails++; };
const near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-9);

/* Rotating the shoulder camera into the world by a yaw and back gives it again, at every heading. */
for (const yaw of [0, 0.7, Math.PI / 2, -2.4, Math.PI]) {
  const [eye] = shoulderCam(2.6, 0.9), feet = [5, 64, -3];
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const world = [feet[0] + eye[0] * c + eye[2] * s, feet[1] + eye[1], feet[2] - eye[0] * s + eye[2] * c];
  ok(near(camInPlayerSpace(world, feet, yaw), eye), `yaw ${yaw.toFixed(2)}: camera read back right ${eye[0]}, behind ${eye[2]}`);
}
/* Facing -z (yaw 0) a camera at +x, +z is right of and behind you. */
const at = camInPlayerSpace([1, 2, 3], [0, 0, 0], 0);
ok(at[0] === 1 && at[2] === 3, "yaw 0: +x is right, +z is behind");

/* Never centred: the smallest side the slider and the saved copy allow still sits right of you. */
ok(RANGES.side[0] > 0 && shoulderCam(3, 0)[0][0] >= RANGES.side[0] && shoulderCam(3, -1)[0][0] > 0, "side never 0 or left");

/* F5: first person and over the shoulder, back and forth (no straight-behind or facing step). */
setCharge({ view: "fp" });
ok(toggleView() === "shoulder" && chargeSettings().view === "shoulder", "F5: over the shoulder");
ok(toggleView() === "fp" && chargeSettings().view === "fp", "F5 again: first person");
console.log(fails ? `thirdview: ${fails} FAILED` : "thirdview: ok");
process.exit(fails ? 1 : 0);
