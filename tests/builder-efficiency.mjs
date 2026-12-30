/**
 * The Builder's own overheads stay small.
 * - Every Claude the helper starts (a lane, the lead's call) gets the privacy
 *   flags by default, read back from the real child's environment; a value the
 *   caller sets wins, and the rest of the environment still arrives.
 * - A model project's `skip` takes a prefix ("old-*"), and the mod's Java
 *   worktrees ("mc-*") are skipped without being asked.
 *
 *   node tests/builder-efficiency.mjs
 *
 * Covers: helper/agents/privacy.ts, helper/agents/pc.ts, helper/coordinator/ask.ts, helper/server/projects.ts
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pcPlanAdapter } from "../helper/agents/pc.ts";
import { PRIVACY_ENV } from "../helper/agents/privacy.ts";
import { claudeAsk } from "../helper/coordinator/ask.ts";
import { groupsOf } from "../helper/server/projects.ts";

const results = [];
const check = (name, ok, detail = "") => {
  results.push(!!ok);
  console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`);
};
const FLAGS = ["CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC", "DISABLE_TELEMETRY", "DISABLE_ERROR_REPORTING", "DISABLE_AUTOUPDATER", "CLAUDE_CODE_DISABLE_FEEDBACK_SURVEY"];

const dir = mkdtempSync(join(tmpdir(), "builder-efficiency-"));
try {
  // This shell may carry the flags itself: start from an environment without them.
  const clean = Object.fromEntries(Object.entries(process.env).filter(([k]) => !FLAGS.includes(k)));
  const own = { ...clean, DISABLE_AUTOUPDATER: "0", KEPT: "yes" };
  const judge = (who, plain, over) => {
    check(`${who}: all five flags are on by default`, FLAGS.every((k) => plain[k] === "1"), JSON.stringify(FLAGS.map((k) => plain[k])));
    check(`${who}: the caller's own value wins`, over.DISABLE_AUTOUPDATER === "0" && over.DISABLE_TELEMETRY === "1");
    check(`${who}: the rest of the environment arrives`, over.KEPT === "yes");
  };
  check("the five flags are the ones set", Object.keys(PRIVACY_ENV).sort().join() === [...FLAGS].sort().join());

  // ---- the lead's call --------------------------------------------------------
  const lead = join(dir, "lead.mjs");
  writeFileSync(lead, "process.stdout.write(JSON.stringify({ result: JSON.stringify(process.env) }));");
  const asked = async (env) => JSON.parse(await claudeAsk({ file: process.execPath, args: [lead], cwd: dir, env, timeoutMs: 20000 })("hi", { model: "m" }));
  // ---- a lane -----------------------------------------------------------------
  const agent = join(dir, "agent.mjs");
  writeFileSync(agent, 'import { writeFileSync } from "node:fs"; writeFileSync(process.env.OUT_FILE, JSON.stringify(process.env));');
  const ran = async (lane, env) => {
    const out = join(dir, `${lane}.json`);
    const run = pcPlanAdapter({ command: { file: process.execPath, args: [agent] } }).start({ lane, prompt: "hi", cwd: dir, stateDir: dir, gate: { dir: join(dir, "gate") }, env: { ...env, OUT_FILE: out } });
    const late = setTimeout(() => run.stop(), 30000);
    for await (const e of run.events) if (e.type === "ended") break;
    clearTimeout(late);
    return existsSync(out) ? JSON.parse(readFileSync(out, "utf8")) : {};
  };
  const [a, b, c, d] = await Promise.all([asked(clean), asked(own), ran("plain", clean), ran("own", own)]);
  judge("the lead", a, b);
  judge("a lane", c, d);

  // ---- the model folders ------------------------------------------------------
  const root = join(dir, "models");
  for (const g of ["ring", "mc", "mcpanel", "mc-main", "MC-Old", "old-one", "older", "exact", "exactly", "ring/mc-inner"]) {
    mkdirSync(join(root, g), { recursive: true });
    writeFileSync(join(root, g, "m.glb"), "x");
  }
  const names = (skip) => groupsOf({ id: "t", name: "T", root, skip }).map((g) => g.name).sort().join();
  check('"mc-*" is skipped by default, in any case; "mc" and "mcpanel" are not', names() === "exact,exactly,mc,mcpanel,old-one,older,ring", names());
  check("…and inside a group too", groupsOf({ id: "t", name: "T", root }).find((g) => g.name === "ring")?.models.length === 1);
  check("a prefix and a whole name in skip", names(["OLD-*", "exact"]) === "exactly,mc,mcpanel,older,ring", names(["OLD-*", "exact"]));
  check('"*" alone skips nothing', names(["*"]) === names(), names(["*"]));
} finally {
  rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}

const passed = results.filter(Boolean).length;
console.log(`\n${passed}/${results.length} passed`);
process.exit(passed === results.length ? 0 : 1);
