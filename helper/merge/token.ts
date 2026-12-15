/**
 * The GitHub token, if J chose to hold one: a Windows Credential Manager
 * generic credential named `PolioHelper:github` (the installer lane writes
 * it). Read through PowerShell's CredRead, never from a file or an
 * environment variable, and never printed.
 *
 * Off Windows, or with no such credential, it is null and the helper uses
 * the project-chat way.
 */
import { execFile } from "node:child_process";

export const TOKEN_TARGET = "PolioHelper:github";

const READ = `
$sig = @'
[DllImport("advapi32.dll", CharSet=CharSet.Unicode, SetLastError=true)]
public static extern bool CredRead(string target, int type, int flags, out IntPtr cred);
[DllImport("advapi32.dll")] public static extern void CredFree(IntPtr cred);
[StructLayout(LayoutKind.Sequential, CharSet=CharSet.Unicode)]
public struct CREDENTIAL { public int Flags; public int Type; public string TargetName; public string Comment;
  public long LastWritten; public int CredentialBlobSize; public IntPtr CredentialBlob; public int Persist;
  public int AttributeCount; public IntPtr Attributes; public string TargetAlias; public string UserName; }
'@
# 🧺 SWEEPUP: -PassThru returns two types (Cred and its nested CREDENTIAL), so $t::CredRead failed and every read
# looked like 'no token'. Load it, then name the class.
Add-Type -MemberDefinition $sig -Name Cred -Namespace PolioHelper | Out-Null
$t = [PolioHelper.Cred]
$p = [IntPtr]::Zero
if ($t::CredRead($env:POLIO_CRED_TARGET, 1, 0, [ref]$p)) {
  $c = [Runtime.InteropServices.Marshal]::PtrToStructure($p, [type]'PolioHelper.Cred+CREDENTIAL')
  [Console]::Out.Write([Runtime.InteropServices.Marshal]::PtrToStringUni($c.CredentialBlob, $c.CredentialBlobSize / 2))
  $t::CredFree($p)
}`;

/**
 * 🧺 SWEEPUP (15 Dec): with the read fixed, a stored token would let the Helper's runner open and merge PRs through
 * GitHub's API by itself (helper/merge/route.ts mergeStep, on green CI, unless gate.ts holds it for J's Approve).
 * It never did before, because the read always failed. So the merge runner gets the token only when J switches it on:
 * POLIO_HELPER_GITHUB_MERGE=1 in the Helper's environment. Off by default; the feed sync still reads it as before.
 */
export const githubMergeOn = (env: NodeJS.ProcessEnv = process.env) => env.POLIO_HELPER_GITHUB_MERGE === "1";
export function mergeToken(env: NodeJS.ProcessEnv = process.env): Promise<string | null> {
  return githubMergeOn(env) ? readGithubToken() : Promise.resolve(null);
}

/** The PowerShell that reads one generic credential (exported for the test, which only asks for a made-up name). */
export const READ_SCRIPT = READ;

export function readGithubToken(target = TOKEN_TARGET): Promise<string | null> {
  if (process.platform !== "win32") return Promise.resolve(null);
  return new Promise((done) => {
    execFile("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", READ],
      { env: { ...process.env, POLIO_CRED_TARGET: target }, windowsHide: true, timeout: 15000 },
      (err, out) => done(err || !out.trim() ? null : out.trim()));
  });
}
