/**
 * 🏷️ KINDS: the Polio Helper's installer is a script (J, 22 Nov: "categorize the helper install as a script"), and
 * these are all the ways it can be run or installed, each with its exact line or action. `line` is the PowerShell
 * line at the commit this Builder runs (`installLine` in ../context.ts).
 */
import type { Kind, Way } from "./kinds";

export const INSTALLER_KIND: Kind = "script";
export const INSTALLER_URL = "/api/helper/installer";

export function installerWays(line: string): Way[] {
  return [
    { label: "Download it here, then double-click the file", line: "Polio Helper Setup.cmd" },
    { label: "Or download it as a zip, unzip, then double-click the same file", line: "Polio Helper Setup.zip" },
    { label: "Or paste this line into PowerShell (no download)", line },
    { label: "Already installed: the Start menu's own updater brings it to the newest version", line: "Start menu > Update Polio Helper" },
  ];
}
