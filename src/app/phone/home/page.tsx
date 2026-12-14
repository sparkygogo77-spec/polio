import type { Viewport } from "next";
import { PhoneHome } from "@/features/phone/home/PhoneHome";

/* The page shrinks when the keyboard opens, so the prompt line sits on top of it. */
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", interactiveWidget: "resizes-content", themeColor: "#120a2a" };

export default function Page() {
  return <PhoneHome />;
}
