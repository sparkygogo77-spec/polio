#!/usr/bin/env node
/**
 * 🧩 STAGESPLIT (FABLEVIEW measured it: viewer.ts was 3,400 lines and ~200 methods, changed 49 times in two weeks by
 * four lanes, and merges stuck on it). The stage is cut into parts under src/features/models/stage/, and the
 * window.__floatModels test hooks into float/hooks/, with nothing changed for J: ModelStage keeps every method
 * (one-line stand-ins), and the hook object keeps every key.
 *
 *   node tests/stagesplit.mjs
 *
 * Red on base: viewer.ts is over 900 lines and there is no stage/ folder.
 * "Base" for the name lists is the commit before the split (found in git), so the test stays meaningful after merging.
 */
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
const ROOT = new URL("..", import.meta.url);
const cwd = fileURLToPath(ROOT);
const src = (p) => { try { return readFileSync(new URL(p, ROOT), "utf8"); } catch { return ""; } };
const git = (c) => { try { return execSync(`git ${c}`, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim(); } catch { return ""; } };
const VIEWER = "src/features/models/viewer.ts", FLOAT = "src/features/models/float/FloatModels.tsx";
/* The commit before the split: the parent of the first commit whose viewer.ts imports ./stage/common. */
/* Named, not searched for: `git log -S` fetches every old version one by one in a light clone (2 minutes and a time-out on the checkout base health reads). */
const before = "772af9c5d915a282444c49dbf7b9e023e7bb28fe~1"; // ~1, not ^: cmd.exe eats a bare ^ on Windows (it read the split commit itself)
const old = (p) => git(`show ${before}:${p}`);

const viewer = src(VIEWER);
const lines = viewer.split("\n").length;
check(`1. viewer.ts is under 900 lines (${lines})`, lines < 900);

const PARTS = ["kit", "life", "guests", "fights", "senses", "places", "flycam", "thoughts", "look", "camera", "common", "gaze", "camclear", "labride", "smart", "turn"];
const missing = PARTS.filter((p) => !existsSync(new URL(`src/features/models/stage/${p}.ts`, ROOT)));
check(`2. Each part exists in stage/ (${missing.join(", ") || "all"}${missing.length ? " missing" : ""})`, !missing.length);

/* Public methods: class members at two spaces with no private/static/protected in front. */
const methodsOf = (s) => {
  const body = s.slice(s.indexOf("export class ModelStage"));
  return new Set([...body.matchAll(/^ {2}(?:async )?(?:get |set )?([A-Za-z_$][\w$]*)\s*\(/gm)].map((m) => m[1]).filter((n) => !["constructor", "if", "for", "while", "switch", "return", "catch"].includes(n)));
};
const oldViewer = old(VIEWER);
const was = methodsOf(oldViewer), now = methodsOf(viewer);
const lost = [...was].filter((n) => !now.has(n));
check(`3. ModelStage keeps every public method it had (${was.size} before; ${lost.length ? `lost: ${lost.join(", ")}` : "none lost"})`, was.size > 100 && !lost.length);

/* Every stand-in calls a function its part exports, and every part function is reached: by a stand-in, or by another part. */
const partFns = PARTS.filter((p) => p !== "common" && p !== "kit").flatMap((p) =>
  [...src(`src/features/models/stage/${p}.ts`).matchAll(/^export (?:async )?function (\w+)\(this: ModelStage/gm)].map((m) => `${p}.${m[1]}`));
const calls = new Set([...viewer.matchAll(/return (\w+\.\w+)\.call\(this, \.\.\.a\)/g)].map((m) => m[1]));
/* Parts may call each other straight (`mainNeed.call(this)`), so a newer helper needs no stand-in; one that is reached neither way is lost. */
const named = PARTS.map((p) => src(`src/features/models/stage/${p}.ts`)).join("\n") + viewer + readdirSync(new URL("src/features/models/float/hooks/", ROOT)).map((f) => src(`src/features/models/float/hooks/${f}`)).join("\n");
const noStandIn = partFns.filter((f) => !calls.has(f) && !new RegExp(`\\b${f.split(".")[1]}\\.call\\(`).test(named)), noFn = [...calls].filter((c) => !partFns.includes(c));
check(`4. Each part function is reached, by its stand-in on ModelStage or by another part (${partFns.length} functions; ${[...noStandIn, ...noFn].join(", ") || "all matched"})`,
  partFns.length > 100 && !noStandIn.length && !noFn.length);

/* Hook keys: entries at four spaces inside the hook object (base) / inside each group's returned object (now). */
const keysIn = (s) => new Set([...s.matchAll(/^ {4}([A-Za-z_$][\w$]*)(?::|,$|\r?$)/gm)].map((m) => m[1]));
const oldFloat = old(FLOAT);
const hookStart = oldFloat.indexOf("function installHook("), hookEnd = oldFloat.indexOf("\n}\n", hookStart) + 1 || oldFloat.indexOf("\n}\r\n", hookStart) + 1;
const wasKeys = keysIn(oldFloat.slice(hookStart, hookEnd));
const hookDir = new URL("src/features/models/float/hooks/", ROOT);
const hookFiles = existsSync(hookDir) ? readdirSync(hookDir).filter((f) => f.endsWith(".ts")) : [];
const nowKeys = new Set(hookFiles.flatMap((f) => [...keysIn(src(`src/features/models/float/hooks/${f}`))]));
const lostKeys = [...wasKeys].filter((k) => !nowKeys.has(k));
check(`5. window.__floatModels keeps every key it had (${wasKeys.size} before; ${lostKeys.length ? `lost: ${lostKeys.join(", ")}` : "none lost"})`, wasKeys.size > 60 && !lostKeys.length);

const float = src(FLOAT);
const spread = hookFiles.map((f) => f.replace(/\.ts$/, "")).filter((g) => !float.includes(`...${g}Hooks(c)`));
check(`6. The hook object is built from one file per group (${hookFiles.length} groups${spread.length ? `; not spread: ${spread.join(", ")}` : ""})`,
  hookFiles.length >= 6 && !spread.length && ["sandbox", "fights", "senses", "fly", "places", "takes"].every((g) => hookFiles.includes(`${g}.ts`)));

process.exit(done());
