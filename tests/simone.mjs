#!/usr/bin/env node
/**
 * 🎬 SIMONE part 1 (J, 1 Dec ~20:45: "the pane here works like trash where are my controls and thumbs down tweaking
 * options, I still have too many views we need to merge"): source checks, no server.
 *   node tests/simone.mjs
 */
import { readFileSync } from "node:fs";
import { checker } from "./header-lib.mjs";

const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const { check, done } = checker();
const pane = src("src/features/hub/BehaviourPane.tsx"), fm = src("src/features/models/float/FloatModels.tsx"), v = src("src/features/models/viewer.ts");

check("1. The picker is one small button; the grid is a separate box beside the pane, never inside it", /function PickButton/.test(pane) && /function PickGrid/.test(pane) && /right: paneWidth \+ 16/.test(pane) && /\{picking && s && swap \? <PickGrid [^]{0,200}?<div data-behaviour-pane=""/.test(pane));
check("2. Grid tiles shrink to fit (no clipped, sideways-scrolling strip)", /minmax\(76px, 1fr\)/.test(pane) && /overflowX: "hidden"/.test(pane));
check("3. The pane carries the source line, the verdict, the Tweak and the take's differences", /<SourceLine name=\{name\} onStep=\{onStep\} \/>/.test(pane) && /<VerdictButtons question=\{hit\.round\.id\} option=\{hit\.option\.key\} answer=\{false\}/.test(pane) && /<TakeTweak name=\{name\} \/>/.test(pane) && /<TakeDiff name=\{name\}/.test(pane));
check("4. Controls (size, pace, Hurt it) are not inside any fold", /<Controls stage=\{stage\}/.test(pane) && !/\{on \? \([^]{0,400}?<Controls/.test(pane) && /data-pane-slider=\{attr\}/.test(pane));
check("5. The bottom console no longer repeats the source, the Tweak or the differences", !/<SourceLine/.test(fm) && !/<TakeTweak/.test(fm) && !/<TakeDiff/.test(fm));
check("6. The questions are folded behind one button", /data-model-questions-toggle/.test(fm) && /\{asks \? <QuestionRow /.test(fm));
check("7. The pane shows for every model in view, and the bar stops short of it", /const paneOn = ctrl && !panel && !desk;/.test(fm) && /\{paneOn \? <BehaviourPane name=\{m\.name\}/.test(fm) && /paneOn \? paneWidth \+ 16 : 12/.test(fm));
check("8. The viewer sizes the model and paces its clips live", /setSize\(f: number\)[^]{0,200}?this\.root\.scale\.multiplyScalar\(k \/ this\.sized\)/.test(v) && /setPace\(f: number\) \{ if \(this\.mixer\) this\.mixer\.timeScale/.test(v) && /this\.root = obj;\s*\r?\n\s*this\.sized = 1;/.test(v));
done();
