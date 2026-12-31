// 🧬 MOBMAKER: the New mob console's tags and brief, the Helper's start / picks / answer doors, and agents/mob-pick.mjs
// waiting for J's click (and taking its own pick when he does not answer). No server: Node 24 runs the .ts directly.
//   node tests/mobmaker.mjs
import { mkdtempSync, readFileSync, existsSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, resolve } from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { PLEO } from "./lib/pleo.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(HERE, "..");
let pass = 0, fail = 0;
const check = (name, ok, why = "") => { if (ok) pass++; else fail++; console.log(`${ok ? "PASS" : "FAIL"} ${name}${ok || !why ? "" : ` (${why})`}`); };

const { MOB_GROUPS, PALETTES, tick, tagById } = await import("../src/features/mobmaker/mobTags.ts");
const { checkStart, mobBrief, mobCode } = await import("../src/features/mobmaker/mobBrief.ts");
const { startMob, openPicks, answerPick } = await import("../helper/server/mobmaker.ts");

// 1. Tags: the four groups the brief names, every tag says what it changes, our own creatures are kinds.
const groups = MOB_GROUPS.map((g) => g.id).join(",");
check("1. groups Kind, Behaviour, Look, Aesthetic", groups === "kind,behaviour,look,aesthetic", groups);
check("2. every tag has a hover line saying what it changes", MOB_GROUPS.every((g) => g.tags.every((t) => t.changes.length > 30)));
check("3. our own mobs are kinds (spider, megalodon, mammoth, spider crab)", ["spider", "megalodon", "mammoth", "spider-crab"].every((id) => tagById(id)?.group.id === "kind"));
check("4. Aesthetic keeps one only; others add", JSON.stringify(tick(tick(["pack"], "fantasy"), "retro")) === '["pack","retro"]' && JSON.stringify(tick(["pack"], "ambush")) === '["pack","ambush"]');
check("5. palettes have four colours each", PALETTES.length >= 5 && PALETTES.every((p) => p.colours.length === 4));

// 2. Start body and brief.
check("6. code word from the name", mobCode("Glow moth!") === "GLOWMOTH" && mobCode("x") === "");
check("7. a start with no tags and no words is refused", !checkStart({ name: "Glow moth" }).ok);
const ok = checkStart({ name: "Glow moth", line: "a moth that lights caves", tags: ["air", "cave", "glow", "fantasy", "nope"], palette: "ender", colours: ["#112233", "bad"], life: [{ name: "life stages", means: "baby, young, adolescent, adult" }] });
check("8. unknown tags and colours are dropped", ok.ok && ok.start.tags.length === 4 && ok.start.colours.length === 1);
const brief = mobBrief(ok.start, ["open/glowmoth/refs/j-1.webp"], new Date("2026-12-01T20:00:00Z"));
check("9. brief: modelling kit line, J's words, each tag's change, palette, refs, life stages", brief.startsWith("Kit: modelling-lane") && brief.includes("a moth that lights caves") && brief.includes(tagById("glow").tag.changes) && brief.includes("#7b2cbf") && brief.includes("handovers/open/glowmoth/refs/j-1.webp") && brief.includes("**life stages**"));
check("10. brief tells the chat how to steer with J", brief.includes("node agents/mob-pick.mjs ask --lane glowmoth"));

// 3. The Helper's Start writes brief, pictures, choices.json and a new-mob press.
const H = mkdtempSync(join(tmpdir(), "mobmaker-"));
mkdirSync(join(H, "open"), { recursive: true });
const png = "data:image/png;base64," + Buffer.from("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8cfc0f01f0005000201a0f9a6b40000000049454e44ae426082", "hex").toString("base64");
const r1 = startMob(H, { name: "Glow moth", line: "lights caves", tags: ["air", "glow"], palette: null, colours: [], life: [], refs: [png] });
check("11. start writes the brief", r1.ok && existsSync(join(H, "open", "glowmoth-brief.md")), JSON.stringify(r1));
check("12. J's picture lands in refs (FEEDIN's strip reads it)", existsSync(join(H, "open", "glowmoth", "refs", "j-1.png")));
const choices = JSON.parse(readFileSync(join(H, "open", "glowmoth", "choices.json"), "utf8"));
check("13. choices.json keeps the start", choices.mob === "GLOWMOTH" && choices.tags.join() === "air,glow" && Array.isArray(choices.picks));
const presses = JSON.parse(readFileSync(join(H, "console-presses.json"), "utf8"));
check("14. a new-mob press for the coordinator", presses.length === 1 && presses[0].kind === "new-mob" && presses[0].target === "GLOWMOTH" && /glowmoth-brief\.md/.test(presses[0].text));
const r2 = startMob(H, { name: "Glow moth", tags: ["air"], refs: [] });
check("15. a second mob of the same name gets its own code", r2.ok && r2.code === "GLOWMOTH2");
check("16. a bad picture is refused", !startMob(H, { name: "Bad pic", tags: ["air"], refs: ["data:text/html;base64,AAAA"] }).ok);

// 4. mob-pick.mjs: J clicks B → the script prints it; no answer → the chat's own pick, said so. Both in choices.json.
const SCRIPT = join(PLEO, "agents", "mob-pick.mjs");
const run = (args) => new Promise((res) => {
  const p = spawn(process.execPath, [SCRIPT, ...args], { env: { ...process.env, MOBPICK_HANDOVERS: H }, windowsHide: true });
  let out = ""; p.stdout.on("data", (d) => (out += d)); p.stderr.on("data", (d) => (out += d));
  p.on("close", (code) => res({ code, out }));
});
writeFileSync(join(H, "open", "glowmoth", "refs", "wing.png"), Buffer.from(png.split(",")[1], "base64"));
const asked = run(["ask", "--lane", "glowmoth", "--q", "Which wings?", "--opt", "Dusty moth wings", "--opt", "handovers/open/glowmoth/refs/wing.png", "--opt", "Glass wings", "--mine", "3", "--wait", "0.5", "--id", "glowmoth-wings"]);
let seen = [];
for (let i = 0; i < 40 && !seen.length; i++) { await new Promise((r) => setTimeout(r, 100)); seen = openPicks(H); }
check("17. the waiting pick is offered to the Builder with a picture card", seen.length === 1 && seen[0].options[1].pic === "open/glowmoth/refs/wing.png" && seen[0].mine === "C", JSON.stringify(seen[0]?.options));
check("18. an answer to a card that is not there is refused", !answerPick(H, { lane: "glowmoth", id: "glowmoth-wings", option: "Z" }).ok);
const a = answerPick(H, { lane: "glowmoth", id: "glowmoth-wings", option: "B", text: "but brighter" });
const got = await asked;
check("19. J's click reaches the waiting chat in the same call", a.ok && got.code === 0 && /J picked B: picture open\/glowmoth\/refs\/wing\.png/.test(got.out) && /J's words: but brighter/.test(got.out), got.out);
check("20. answered picks leave the Builder", openPicks(H).length === 0);
const late = await run(["ask", "--lane", "glowmoth", "--q", "Which tail?", "--opt", "Long", "--opt", "Short", "--opt", "None", "--mine", "2", "--wait", "0.05"]);
check("21. no answer: the chat's own pick, said plainly", late.code === 0 && /did not answer .* taking your own pick B \(Short\)/.test(late.out), late.out);
const after = JSON.parse(readFileSync(join(H, "open", "glowmoth", "choices.json"), "utf8"));
check("22. both picks saved in choices.json with who decided", after.picks.length === 2 && after.picks[0].answer.by === "j" && after.picks[1].answer.by === "timeout");
check("23. a bad call explains itself", (await run(["ask", "--lane", "glowmoth", "--q", "x", "--opt", "one"])).code === 2);

// 5. Wiring: New → Mob opens the console; the picks float in the Builder; the Helper has the doors.
const src = (p) => readFileSync(join(REPO, p), "utf8");
check("24. New has a Mob option that opens the console", /id: "mob"/.test(src("src/features/hub/hubData.ts")) && /onPick=\{pickNew\}/.test(src("src/features/hub/Projects.tsx")) && /const pickNew = .*if \(o\.id !== "mob"\) return ask\(o\.start\)\(\); if \(useSandbox\.getState\(\)\.view\) openInSandbox\("mob"\); else openMobMaker\(\); \};/.test(src("src/features/hub/Projects.tsx")) && /<MobConsole \/>/.test(src("src/features/hub/Projects.tsx")));
check("25. the picks are mounted in the Builder", /<MobPicks \/>/.test(src("src/features/studio/page/StudioPage.tsx")));
check("26. the Helper serves /mobmaker/start, /picks, /answer", ["/mobmaker/start", "/mobmaker/picks", "/mobmaker/answer"].every((d) => src("helper/server/server.ts").includes(d)));

console.log(`\n${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
