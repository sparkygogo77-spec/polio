import type { Metadata } from "next";
import { RootDocument, metadata as shared } from "../document";
import "../globals.css";

export { viewport } from "../document";

/*
 * 📱 PHONE: J's phone view (`/phone`), a root of its own like `/interface`: no Builder shell (top bar, palette),
 * only what waits on him, sized for a phone.
 */
export const metadata: Metadata = { title: "Phone", description: shared.description, applicationName: shared.applicationName, robots: { index: false, follow: false } };

export default function PhoneLayout({ children }: { children: React.ReactNode }) {
  return <RootDocument>{children}</RootDocument>;
}
