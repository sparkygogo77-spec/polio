import type { Metadata } from "next";
import { AppShell } from "@/core/shell/AppShell";
import { RootDocument, metadata as shared } from "../document";
import "../globals.css";

export { viewport } from "../document";

/*
 * AN INTERFACE BUILD'S OWN PAGE (`/interface/<id>`): a board of screens, in
 * the Builder's shell (top bar, palette, account) like every other page. A
 * root of its own because the Builder's routes are its catch-all; moving
 * between the two is a full load, as `/site` is.
 */
export const metadata: Metadata = { description: shared.description, applicationName: shared.applicationName };

export default function InterfaceLayout({ children }: { children: React.ReactNode }) {
  return (
    <RootDocument>
      <AppShell>{children}</AppShell>
    </RootDocument>
  );
}
