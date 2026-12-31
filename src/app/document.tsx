import type { Metadata, Viewport } from "next";
import site from "@site";
import { themeBootScript } from "@/core/theme/boot";

/*
 * The page's <html> and <head>, shared by the two root layouts.
 *
 * The Builder (`(builder)/layout.tsx`) and the published site
 * (`(site)/layout.tsx`) are separate roots so a visitor's browser never
 * loads the Builder's shell; both still start from the same document: the
 * same title, colours and the theme script that runs before React.
 */
export const metadata: Metadata = {
  title: { default: site.name, template: `%s · ${site.name}` },
  description: site.description,
  applicationName: site.name,
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#101312" },
    { media: "(prefers-color-scheme: light)", color: "#fafaf9" },
  ],
  width: "device-width",
  initialScale: 1,
};

/*
 * The local launcher (scripts/local-builder.mjs) stops itself three minutes
 * after the last ping, so every page it serves pings it. Only that launcher
 * sets POLIO_LOCAL_BUILDER: anywhere else, the live site included, nothing is
 * rendered and nothing is sent.
 */
const LOCAL_PING = `(function(){var h=location.hostname;if(h!=="127.0.0.1"&&h!=="localhost")return;function p(){fetch("http://127.0.0.1:47830/ping",{cache:"no-store"}).catch(function(){})}p();setInterval(p,20000)})();`;

export function LocalPing() {
  if (process.env.POLIO_LOCAL_BUILDER !== "1") return null;
  return <script dangerouslySetInnerHTML={{ __html: LOCAL_PING }} />;
}

export function RootDocument({ children }: { children: React.ReactNode }) {
  const boot = themeBootScript({
    mode: site.theme.defaultMode,
    hue: site.theme.accentHue,
    radius: site.theme.radius,
    font: site.theme.font,
  });
  return (
    <html lang="en" data-theme={site.theme.defaultMode === "light" ? "light" : "dark"} data-font={site.theme.font} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: boot }} />
        <LocalPing />
      </head>
      <body>{children}</body>
    </html>
  );
}
