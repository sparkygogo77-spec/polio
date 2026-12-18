import type { ReactNode } from "react";
export const metadata = { title: "Test servers · Builder", robots: { index: false, follow: false } };
export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en"><body style={{margin:0, background:"#10131b"}}>{children}</body></html>;
}
