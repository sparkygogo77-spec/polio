import type { ReactNode } from "react";
import { LocalPing } from "../document";
export const metadata = { title: "Test servers · Builder", robots: { index: false, follow: false } };
export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en"><head><LocalPing /></head><body style={{margin:0, background:"#10131b"}}>{children}</body></html>;
}
