/**
 * FINDCLAUDE: the Helper and the installer find the Claude desktop app's own
 * Claude Code where this laptop keeps it,
 * %LOCALAPPDATA%\Claude-Data\<account>\claude-code\<version>\<hash>\claude.exe,
 * as well as the older %APPDATA%\Claude\claude-code place, and pick the newest
 * version, compared as numbers (2.1.330 beats 2.1.99), across both.
 *
 * Red on base: findClaude has no localAppData, and install.ps1's DesktopClaude
 * only looks under %APPDATA%. A stand-in folder tree only; nothing installed.
 *
 *   node tests/findclaude-search.mjs
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const results = [];
const check = (name, ok, detail = "") => {
  results.push(ok === true);
  console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`);
};
const ROOT = fileURLToPath(new URL("..", import.meta.url));
const WIN = process.platform === "win32";
const PS = WIN ? join(process.env.SystemRoot ?? "C:\\Windows", "System32", "WindowsPowerShell", "v1.0", "powershell.exe") : "";
const tmp = mkdtempSync(join(tmpdir(), "findclaude-"));
const touch = (p) => { mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, "x"); };
const NOT_FOUND = "Claude Code was not found: install it and run claude once to sign in, or pass --claude";

const { findClaude } = await import("../helper/agents/find-claude.ts");

/** One of install.ps1's own functions, lifted out and run on the stand-in folders. */
const q = (s) => `'${s.replace(/'/g, "''")}'`;
const psFn = (name, args) => {
  const src = readFileSync(join(ROOT, "helper", "install", "install.ps1"), "utf8");
  const start = src.indexOf(`function ${name}`);
  let depth = 0, end = src.indexOf("{", start);
  for (let i = end; i < src.length; i++) { if (src[i] === "{") depth++; else if (src[i] === "}" && --depth === 0) { end = i + 1; break; } }
  const fn = src.slice(start, end);
  const r = spawnSync(PS, ["-NoProfile", "-NonInteractive", "-Command", `${fn}\n(${name} ${args.map(q).join(" ")}) -join '|'`], { encoding: "utf8", windowsHide: true, timeout: 60000 });
  return r.stdout.trim();
};
const psDesktop = (appData, localAppData) => psFn("DesktopClaude", [appData, localAppData]);

try {
  const appData = join(tmp, "Roaming");
  const local = join(tmp, "Local");
  const home = join(tmp, "home");
  const opts = { home, path: "", appData, localAppData: local };

  // None present: the same not-found line as before.
  const none = findClaude(opts);
  check("nothing present: same not-found line", none.file === null && none.from === NOT_FOUND, none.from);

  // Two versions in one Claude-Data account: 2.1.330 beats 2.1.99 (text order would pick 2.1.99).
  const older = join(local, "Claude-Data", "claude_pzs8sxrjxfjjc", "claude-code", "2.1.99", "aaa", "claude.exe");
  const newest = join(local, "Claude-Data", "claude_pzs8sxrjxfjjc", "claude-code", "2.1.330", "9424831ad51c", "claude.exe");
  touch(older); touch(newest);
  const two = findClaude(opts);
  check("Claude-Data: the newest version is chosen", two.file === newest, two.file ?? two.from);
  check("the log line says where it came from", /desktop app/.test(two.from), two.from);

  // The old %APPDATA% place with an older version still loses to the newer Claude-Data one.
  touch(join(appData, "Claude", "claude-code", "2.1.309", "bbb", "claude.exe"));
  check("newest across both places", findClaude(opts).file === newest);

  // The old places stay first: ~/.local/bin wins over the desktop app's copy.
  const userInstall = join(home, ".local", "bin", WIN ? "claude.exe" : "claude");
  touch(userInstall);
  check("user-folder install still comes first", findClaude(opts).file === userInstall);
  rmSync(userInstall);

  // Searched again each start: the app updates, the old folder goes, the next start finds the new one.
  rmSync(dirname(dirname(newest)), { recursive: true, force: true });
  const updated = join(local, "Claude-Data", "claude_pzs8sxrjxfjjc", "claude-code", "2.1.400", "ccc", "claude.exe");
  touch(updated);
  check("after an app update the next start finds the new copy", findClaude(opts).file === updated);

  if (WIN) {
    check("installer: picks the newest Claude-Data copy", psDesktop(appData, local) === updated, psDesktop(appData, local));
    check("installer: nothing present gives nothing", psDesktop(join(tmp, "x"), join(tmp, "y")) === "");

    // ---- Which Pleo folder (J's laptop: Downloads\Pleo-laptop\Pleo; an empty Documents\Pleo was picked) ----
    const user = join(tmp, "user"), docs = join(user, "Documents");
    const emptyDocs = join(docs, "Pleo");
    mkdirSync(emptyDocs, { recursive: true });
    const laptop = join(user, "Downloads", "Pleo-laptop", "Pleo");
    const pleoStar = join(user, "Downloads", "Pleo-old");
    touch(join(pleoStar, "handovers", "lanes.json"));
    await new Promise((r) => setTimeout(r, 50));
    touch(join(laptop, "handovers", "lanes.json")); // newest lanes.json
    const pick = (had) => psFn("FindPleo", [user, docs, had]).split("|");
    check("Pleo: an update leaves the empty Documents\\Pleo for the Downloads folder with lanes.json", pick(emptyDocs)[0] === laptop, pick(emptyDocs).join(" · "));
    check("Pleo: Downloads\\Pleo* counts too, and the newest lanes.json wins", pick("")[0] === laptop);
    touch(join(pleoStar, "handovers", "lanes.json")); // now Pleo-old is newest
    check("Pleo: Downloads\\Pleo* chosen when its lanes.json is newest", pick("")[0] === pleoStar, pick("").join(" · "));
    check("Pleo: the last install's folder is kept when it holds lanes.json", pick(laptop).join("|") === `${laptop}|kept from the last install (helper.json)`, pick(laptop).join(" · "));
    const bare = join(tmp, "bare");
    mkdirSync(join(bare, "Documents"), { recursive: true });
    check("Pleo: nothing anywhere still gives Documents\\Pleo", psFn("FindPleo", [bare, join(bare, "Documents"), ""]).split("|")[0] === join(bare, "Documents", "Pleo"));

    // ---- An update keeps helper.json's claude while that file is there ----
    const src = readFileSync(join(ROOT, "helper", "install", "install.ps1"), "utf8");
    check("installer: an update keeps helper.json's claude unless -Claude is given",
      /if \(-not \$Claude -and \$hadConfig -and \$hadConfig\.claude -and \(Test-Path/.test(src) && src.indexOf("$hadConfig.claude") < src.indexOf("$Claude = DesktopClaude"));
  } else console.log("  skip installer checks (not Windows)");
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
const passed = results.filter(Boolean).length;
console.log(`\n${passed}/${results.length} passed`);
process.exit(passed === results.length ? 0 : 1);
