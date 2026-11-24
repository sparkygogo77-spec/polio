/**
 * 🩹 SETUPFIX: the Helper installer no longer reads anything from GitHub's raw
 * address (J, 22 Nov: "SETUP FAILED: The remote server returned an error:
 * (404) Not Found." The polio repository is private, so raw.githubusercontent
 * answers 404 to everyone not signed in).
 *
 *  1. The setup file, the paste-in lines, Update Polio Helper and what
 *     install.ps1 writes name the Builder's address, and no raw GitHub address.
 *  2. The Builder hands out install.ps1 and uninstall.ps1 whole, as plain
 *     text, for the commit it runs; a caller holding an older commit gets a
 *     script that only says so (run in PowerShell here: it stops with plain words).
 *  3. A web failure in the setup file names the address that failed.
 *  4. With URL_BASE set, the same from a running Builder.
 *
 * Red on base: files.ts has no servedScript, and every one of the four names
 * raw.githubusercontent.com.
 *
 *   node tests/setupfix-installer.mjs
 *   URL_BASE=http://localhost:3135 node tests/setupfix-installer.mjs
 */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
process.chdir(ROOT);
const results = [];
const check = (name, ok, detail = "") => { results.push(!!ok); console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const done = () => { const p = results.filter(Boolean).length; console.log(`\n${p}/${results.length} passed`); process.exit(p === results.length ? 0 : 1); };
const read = (rel) => readFileSync(join(ROOT, ...rel.split("/")), "utf8");

const BUILDER = "https://polio-two.vercel.app";
const RAW = /raw\.githubusercontent/i;
const sha = "0123456789abcdef0123456789abcdef01234567";
const other = "fedcba9876543210fedcba9876543210fedcba98";

/* 1 · nothing names the raw address */
const cmd = read("helper/install/Polio Helper Setup.cmd");
const update = read("helper/install/update.ps1");
const install = read("helper/install/install.ps1");
check("the setup file reads install.ps1 from the Builder, at the live commit", cmd.includes(`'${BUILDER}/api/helper/install.ps1?commit=' + $v.commit`) && !RAW.test(cmd));
check("Update Polio Helper reads it from the Builder too", /scriptUrl/.test(update) && /\/api\/helper\/install\.ps1/.test(update) && /\?commit=\$\(\$v\.commit\)/.test(update) && !RAW.test(update));
check("install.ps1 writes the Builder's address for Update, not GitHub's", install.includes('scriptUrl = "$About/api/helper/install.ps1"') && install.includes(`$About = '${BUILDER}'`) && !RAW.test(install));

const L = await import("../helper/install/line.ts");
const C = await import("../src/features/agents/context.ts");
for (const [who, M] of [["the Helper's", L], ["the Builder's", C]]) {
  const lines = [M.installLine(sha).line, M.installLine(null).line, M.uninstallLine(sha), M.uninstallLine(null)];
  check(`${who} paste-in lines name the Builder and never the raw address`, lines.every((l) => l.includes(`'${BUILDER}/api/helper/`) && !RAW.test(l)), lines.find((l) => RAW.test(l)) ?? "");
}
check("the install line asks for the script of its own commit", L.installLine(sha).line === `& ([scriptblock]::Create((irm '${BUILDER}/api/helper/install.ps1?commit=${sha}'))) -Commit ${sha}`, L.installLine(sha).line);

/* 3 · a web failure names the address */
check("a web failure in the setup file names the address that failed", /function Read-Web\(\$u\) \{ try \{ Invoke-RestMethod \$u \} catch \{ throw \(\$u \+ ' did not answer: ' \+ \$_\.Exception\.Message\) \} \}/.test(cmd)
  && !/[^-]Invoke-RestMethod '/.test(cmd.replace(/function Read-Web[^;]*;/, "")), "every read goes through Read-Web");
check("what comes back is run only when it is the installer (a wrong address answers with a web page)", /if \(\$s -isnot \[string\] -or \$s -notmatch '\^\(# Polio Helper\|throw \)'\) \{ throw \(\$a \+ ' did not hand out the installer\.'\) \}/.test(cmd)
  && /-notmatch '\^\(# Polio Helper\|throw \)'\) \{ throw "\$from did not hand out the installer\."/.test(update) && install.startsWith("# Polio Helper"));
check("the setup file is one PowerShell line cmd.exe can pass on (no double quote inside it)", (cmd.split(/\r?\n/).find((l) => l.startsWith("powershell.exe")) ?? "").split('"').length === 3);

/* 2 · the Builder hands the scripts out */
const F = await import("../src/app/api/helper/files.ts").catch((e) => ({ failed: e }));
check("the Builder can serve a setup script (servedScript)", typeof F.servedScript === "function", F.failed ? String(F.failed.message).split("\n")[0] : "");
if (typeof F.servedScript !== "function") done();

const ask = async (which, query = "") => {
  const r = await F.servedScript(which, new Request(`http://builder.test/api/helper/${which}.ps1${query}`));
  return { r, body: Buffer.from(await r.arrayBuffer()) };
};
process.env.GIT_COMMIT_SHA = sha;
delete process.env.VERCEL_GIT_COMMIT_SHA;
for (const which of ["install", "uninstall"]) {
  const { r, body } = await ask(which, `?commit=${sha}`);
  check(`${which}.ps1 comes whole, byte for byte`, r.status === 200 && body.equals(readFileSync(join(ROOT, "helper", "install", `${which}.ps1`))), `${r.status}, ${body.length} bytes`);
  check(`${which}.ps1 is plain text a browser shows, never a download`, /^text\/plain/.test(r.headers.get("content-type") ?? "") && !r.headers.get("content-disposition") && r.headers.get("cache-control") === "no-store");
  check(`${which}.ps1 says which commit it is`, r.headers.get("x-polio-commit") === sha);
}
check("with no commit named it is the script the Builder runs", (await ask("install")).body.equals(readFileSync(join(ROOT, "helper", "install", "install.ps1"))));
check("a short commit of the same version is the same script", (await ask("install", `?commit=${sha.slice(0, 7)}`)).body.length > 1000);
const bad = await ask("install", "?commit=main;%20calc");
check("a value that is not a commit is refused", bad.r.status === 400 && !bad.body.toString().includes("calc"), String(bad.r.status));
const moved = await ask("install", `?commit=${other}`);
const stub = moved.body.toString();
check("a caller holding another commit gets a script that only says so", moved.r.status === 200 && moved.r.headers.get("x-polio-moved") === "1" && /^throw '[^']*newer version \(0123456\)[^']*'\r\n$/.test(stub), stub.trim());
delete process.env.GIT_COMMIT_SHA;
check("a local Builder (no commit of its own) hands out its script as it is", (await ask("install", `?commit=${other}`)).body.length > 1000);

if (process.platform === "win32") {
  // The stub, run the way the setup file runs install.ps1: it must stop with its plain words and change nothing.
  const ran = spawnSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command",
    `try { & ([scriptblock]::Create('${stub.trim().replace(/'/g, "''")}')) -Commit ${other} -AtLogOn:$true; 'ran' } catch { 'SETUP FAILED: ' + $_.Exception.Message }`], { encoding: "utf8", windowsHide: true });
  check("run as the setup file runs it, it stops with those words", /^SETUP FAILED: The Builder moved to a newer version \(0123456\) while this ran\. Run it again/.test(ran.stdout.trim()), ran.stdout.trim() || ran.stderr.trim());
}

/* 4 · the same from a running Builder */
const BASE = process.env.URL_BASE?.replace(/\/$/, "");
if (BASE) {
  const version = await fetch(`${BASE}/api/version`).then((r) => r.json()).catch(() => ({}));
  const q = typeof version.commit === "string" ? `?commit=${version.commit}` : "";
  for (const which of ["install", "uninstall"]) {
    const r = await fetch(`${BASE}/api/helper/${which}.ps1${q}`);
    const body = Buffer.from(await r.arrayBuffer());
    const mine = readFileSync(join(ROOT, "helper", "install", `${which}.ps1`));
    const same = body.toString().replace(/\r\n/g, "\n") === mine.toString().replace(/\r\n/g, "\n");
    check(`${BASE}: ${which}.ps1 comes whole as plain text`, r.status === 200 && /^text\/plain/.test(r.headers.get("content-type") ?? "") && same, `${r.status}, ${body.length} bytes`);
  }
  const inst = await fetch(`${BASE}/api/helper/installer`).then((r) => r.text());
  check(`${BASE}: the setup file it hands out names no raw GitHub address`, inst.includes(`${BUILDER}/api/helper/install.ps1`) && !RAW.test(inst));
} else console.log("  (set URL_BASE to ask a running Builder too)");
done();
