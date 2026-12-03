#!/usr/bin/env node
/**
 * 🎛 LIVETUNE: change a sandbox setting on J's Builder from a chat. The live Builder, with a sandbox in view and the
 * Helper running, does it within about two seconds; J sees it move, the Tune panel shows who did it, and he can undo it.
 *
 *   node scripts/tune.mjs list [words]                 the settings (key, value now, default, range) the Builder last sent
 *   node scripts/tune.mjs set <key> <value> --who CODE  e.g. set camera.fov 55 --who "🎛 LIVETUNE"
 *   node scripts/tune.mjs reset <key> --who CODE   ·   resetAll   ·   undo   ·   redo
 *   node scripts/tune.mjs changed                      what is not at its default now
 *
 *   --dir <handovers folder>  (default: ../handovers beside this checkout, or POLIO_HANDOVERS)   --wait <seconds> (default 12)
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { addTuneAsk } from "../helper/server/tune.ts";

const args = process.argv.slice(2);
const flag = (name, d) => { const i = args.indexOf(`--${name}`); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const who = flag("who", "chat");
const wait = Number(flag("wait", "12")) * 1000;
const handovers = resolve(flag("dir", process.env.POLIO_HANDOVERS ?? join(dirname(fileURLToPath(import.meta.url)), "..", "..", "handovers")));
const dir = join(handovers, "tune");
const [op, key, raw] = args;
const state = () => { try { return JSON.parse(readFileSync(join(dir, "state.json"), "utf8")); } catch { return null; } };
const age = (s) => (s ? `${Math.round((Date.now() - s.at) / 1000)} s ago` : "never");

if (!op || !existsSync(handovers)) { console.log(readFileSync(fileURLToPath(import.meta.url), "utf8").split("*/")[0].split("\n").slice(2).join("\n")); process.exit(op ? 1 : 0); }

if (op === "list" || op === "changed") {
  const s = state();
  if (!s) { console.log("The Builder has not sent its settings yet: open a sandbox on the live Builder with the Helper running."); process.exit(1); }
  const words = (key ?? "").toLowerCase();
  const rows = op === "changed" ? s.changed : s.settings.filter((x) => `${x.key} ${x.label} ${x.group}`.toLowerCase().includes(words));
  for (const x of rows) console.log(op === "changed" ? `${x.key} = ${x.value} (default ${x.def})` : `${x.key} = ${x.value} (default ${x.def}${x.min !== undefined ? `, ${x.min} to ${x.max}` : x.choices ? `, ${x.choices.join(" / ")}` : ""}) · ${x.group}: ${x.label}`);
  console.log(`${rows.length} ${op === "changed" ? "changed" : "settings"}; the Builder sent this ${age(s)}${s.scope ? `, sandbox ${s.scope}` : ""}.`);
  process.exit(0);
}

if (!["set", "reset", "resetAll", "undo", "redo"].includes(op)) { console.log(`Unknown "${op}": list, changed, set, reset, resetAll, undo or redo.`); process.exit(1); }
if ((op === "set" || op === "reset") && !key) { console.log(`${op} needs a key: node scripts/tune.mjs list`); process.exit(1); }
const value = op === "set" ? (raw === "true" || raw === "on" ? true : raw === "false" || raw === "off" ? false : raw !== undefined && raw.trim() !== "" && Number.isFinite(Number(raw)) ? Number(raw) : raw) : undefined;
if (op === "set" && value === undefined) { console.log("set needs a value."); process.exit(1); }
const ask = addTuneAsk(dir, { who, op, key, value });
const until = Date.now() + wait;
for (;;) {
  const r = state()?.results?.[String(ask.id)];
  if (r) { console.log(r.ok ? `Done on J's Builder: ${op}${key ? ` ${key}` : ""}${r.value !== undefined ? ` = ${r.value}` : ""}${r.was !== undefined && r.was !== null ? ` (was ${r.was})` : ""}, as ${who}.` : `Refused: ${r.error}`); process.exit(r.ok ? 0 : 1); }
  if (Date.now() > until) { console.log(`Left for the Builder (ask ${ask.id}): no answer in ${wait / 1000} s. It is done when J has a sandbox in view on the live Builder with the Helper running (updated to carry /lanes/tune).`); process.exit(2); }
  await new Promise((ok) => setTimeout(ok, 400));
}
