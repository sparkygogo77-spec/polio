"use client";
/**
 * 🧰 HELPERKIT, follow-up (J, 22 Nov: "the helper install should actually be always available in the builder as its
 * way of connecting to your claude so put it as the option whenever the helper is not connected").
 *
 * One part for every place the Builder says the Helper is not connected: the installer download
 * (`/api/helper/installer`, the setup file for the commit this Builder runs), named as what it is for. It shows only
 * while the Helper is not answering; once it answers the part is gone (the setup steps keep their own copy).
 */
import * as React from "react";
import { Download } from "lucide-react";
import { useLive } from "../feed";

export const INSTALLER_HREF = "/api/helper/installer";

export function InstallHelper({ where, quiet = false }: { where: string; quiet?: boolean }) {
  const off = useLive((s) => s.helper.state === "off");
  if (!off) return null;
  return (
    <a data-install-helper={where} href={INSTALLER_HREF} download title="Polio Helper Setup.cmd: double-click it once downloaded. The Helper is how this Builder connects to your Claude."
      className="pointer-events-auto inline-flex h-6 items-center gap-1 rounded-md px-2 font-bold" style={quiet ? { border: "1px solid rgba(255,255,255,.45)", color: "#fff" } : { background: "#fff", color: "#04121c" }}>
      <Download className="size-3" /> Install the Helper
    </a>
  );
}
