import type { Viewport } from "next";
import { RootDocument, viewport as shared } from "../document";
import "../globals.css";
import MobileBuilderView from "@/features/mobile/MobileBuilderView";

export const viewport: Viewport = { ...shared, viewportFit: "cover" };
export const metadata = { title: "Mobile Builder", robots: { index: false } };

export default function MobilePage() {
  return <RootDocument><MobileBuilderView /></RootDocument>;
}
