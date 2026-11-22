/** 📦 GO tests: a Pleo-shaped folder in temp, under a made-up user's home, with things a pack must take and things it must not. */
import { mkdirSync, mkdtempSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

/** The made-up user: no written file in a pack may hold this name. */
export const USER = "zed-tester-9k";

export function makeGoPleo() {
  const dir = mkdtempSync(join(tmpdir(), "go-pack-"));
  const home = join(dir, "Users", USER);
  const root = join(home, "Downloads", "Pleo");
  const memory = join(home, ".claude", "projects", "x", "memory");
  const put = (base, rel, text) => { const at = join(base, ...rel.split("/")); mkdirSync(dirname(at), { recursive: true }); writeFileSync(at, text); return at; };
  const json = (p) => JSON.stringify(p);
  put(root, "CLAUDE.md", `# Pleo\nRules live in handovers/lane-rules.md. This folder is ${root}.\n`);
  put(root, ".claude/settings.json", `{ "hooks": [{ "command": "node", "args": [${json(join(root, "agents", "hooks", "start.mjs"))}] }] }\n`);
  put(root, ".claude/skills/kit-coordinator/SKILL.md", `# kit\nMemory: ${home.replace(/\\/g, "/")}/.claude/projects\n`);
  put(root, "agents/start.mjs", "console.log('start');\n");
  put(root, "agents/hooks/start.mjs", "// a hook\n");
  put(root, "agents/heavy.lock", "{\"pid\":1}");
  put(root, "agents/running/job.json", "{}");
  put(root, "agents/secret-note.md", "the key is ghp_" + "a".repeat(36) + "\n");
  put(root, "handovers/lanes.json", json({ updated: "2026-11-22T10:00:00Z", decisions: 0, coordinators: [] }));
  put(root, "handovers/lane-rules.md", "# Lane rules\n");
  const older = put(root, "handovers/NEW-COORDINATOR-PROMPT.md", "# The old handout\n");
  put(root, "handovers/open/alpha-brief.md", "# Alpha brief\n");
  put(root, "handovers/open/shot.png", Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 1, 2, 3]));
  put(root, "handovers/open/packs/old-thing/START-HERE.md", "an older pack\n");
  put(root, "handovers/archive/old.md", "archived\n");
  const newest = put(root, "handovers/open/coordinator-9-brief.md", "# Coordinator 9: the newest handover\n");
  put(root, "shared/pw-args.mjs", "// tool\n");
  put(root, "shared/sites/capture/index.html", "<html></html>");
  put(root, "work-x/package.json", "{}");
  put(root, "work-x/src/a.ts", "export {};\n");
  put(root, "node_modules/a/index.js", "x");
  put(root, "agents/node_modules/b/index.js", "x");
  put(root, ".env", "KEY=1\n");
  put(root, "agents/.env.local", "KEY=2\n");
  put(memory, "MEMORY.md", `- notes for ${root}\n`);
  put(memory, "one-rule.md", "a rule\n");
  utimesSync(older, new Date("2026-11-01T00:00:00Z"), new Date("2026-11-01T00:00:00Z"));
  utimesSync(newest, new Date("2026-11-22T00:00:00Z"), new Date("2026-11-22T00:00:00Z"));
  return { dir, home, root, memory, lanesFile: join(root, "handovers", "lanes.json") };
}
