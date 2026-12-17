"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { resolveRoute } from "@/core/registry";
import { NotFound } from "./NotFound";
import { isGone, openPage } from "./workspacePages";
import site from "@site";

/** The tab's title for a route: its own title and the app's name, or the name once for a route named as the app is. */
export function routeTitle(title: string | undefined): string {
  return title && title !== site.name ? `${title} · ${site.name}` : site.name;
}

/** 🏠 HOMEFIX 3: an old link to a page taken out of the Builder (`isGone`) lands on Home, never on an empty page. */

function ToHome() {
  const router = useRouter();
  React.useEffect(() => { router.replace("/home"); }, [router]);
  return <div data-route-gone="" style={{ padding: 24, color: "var(--fg-muted)" }}>That page is gone: opening Home…</div>;
}

/** Resolves a pathname against the feature registry and renders the module's component. */
export function RouteView({ path }: { path: string }) {
  const hit = resolveRoute(path);
  /* A <title> React puts in the head, server-rendered with the page: the only one the Builder's routes have (`(builder)/layout.tsx`). */
  const title = <title>{routeTitle(hit?.route.title)}</title>;
  if (!hit && isGone(path)) return <>{title}<ToHome /></>;
  if (!hit) return <>{title}<NotFound path={path} /></>;
  const C = hit.route.component;
  if (hit.route.workspace) return <>{title}<ToWorkspace path={path}><C path={path} params={hit.params} /></ToWorkspace></>;
  return <>{title}<C path={path} params={hit.params} /></>;
}

/**
 * 🪟 WORKSPACE4: a workspace page asked for by its address opens as a tab beside the coordinator in the Builder;
 * `?full=1` keeps it on its own page.
 */
function ToWorkspace({ path, children }: { path: string; children: React.ReactNode }) {
  const router = useRouter();
  const [full, setFull] = React.useState(false);
  React.useEffect(() => {
    if (new URLSearchParams(window.location.search).get("full") === "1") { setFull(true); return; }
    openPage(path);
    router.replace("/builder");
  }, [path, router]);
  if (full) return <>{children}</>;
  return <div data-workspace-redirect="" style={{ padding: 24, color: "var(--fg-muted)" }}>Opening beside the coordinator…</div>;
}
