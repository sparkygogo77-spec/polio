/**
 * 🧺 SWEEPUP: helper/merge/token.ts reads the Helper's GitHub credential through PowerShell's CredRead.
 * On base, `Add-Type -PassThru` returned two types and `$t::CredRead` failed, so every read looked like
 * "no token". This asks for a made-up credential name (never a real one, no secret read) and checks that
 * PowerShell raises no error; and that the merge runner gets no token unless POLIO_HELPER_GITHUB_MERGE=1.
 *
 *   node tests/sweepup-token.mjs
 */
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { READ_SCRIPT, githubMergeOn, mergeToken, readGithubToken } from "../helper/merge/token.ts";

assert.equal(githubMergeOn({}), false, "merging through GitHub is off by default");
assert.equal(githubMergeOn({ POLIO_HELPER_GITHUB_MERGE: "1" }), true);
assert.equal(await mergeToken({}), null, "the merge runner gets no token while the switch is off");
console.log("ok  merge switch off by default");

if (process.platform !== "win32") {
  console.log("skip  PowerShell read (Windows only)");
} else {
  const name = `PolioSweepupTest:none-${process.pid}-${Date.now()}`;
  // Catch any error the script raises and print it, so a swallowed failure shows.
  const wrapped = `$ErrorActionPreference = 'Stop'; try {${READ_SCRIPT}\n} catch { [Console]::Out.Write('ERR:' + $_.Exception.Message) }`;
  const out = execFileSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", wrapped],
    { env: { ...process.env, POLIO_CRED_TARGET: name }, windowsHide: true, timeout: 30000, encoding: "utf8" });
  assert.ok(!out.startsWith("ERR:"), `the credential read raised: ${out}`);
  assert.equal(out.trim(), "", "a made-up name reads nothing");
  assert.equal(await readGithubToken(name), null);
  console.log("ok  CredRead runs without error for a made-up name");
}
console.log("sweepup-token: green");
