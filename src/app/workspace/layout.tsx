import type { Metadata } from "next";
import { RootDocument, metadata as shared } from "../document";
import "../globals.css";

export { viewport } from "../document";

export const metadata: Metadata = {
  title: "Polio Workspace",
  description: shared.description,
  applicationName: shared.applicationName,
  robots: { index: false, follow: false },
};

export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  return <RootDocument>{children}</RootDocument>;
}
