"use client";
/**
 * `/interface/<id>` (Merges 101): an Interface build had a board of its own
 * here, repeating the site board's work. It lives on the real board now (J,
 * 18 Nov 2026: "can we put our interfaces into a board yet??"), so this
 * address only opens it there: what J made on this page is moved over once
 * by `open` (`toBoard.ts`), and the Builder opens on it.
 */
import * as React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/core/ui/button";
import { useBuilds, kindOf } from "@/features/builds/store";

export function InterfacePage({ id }: { id: string }) {
  const [missing, setMissing] = React.useState<string | null>(null);
  React.useEffect(() => {
    let on = true;
    void (async () => {
      await useBuilds.persist.rehydrate();
      const s = useBuilds.getState();
      const build = s.projects.find((p) => p.id === id);
      if (!build || kindOf(build) !== "interface") {
        if (on) setMissing(build ? `${build.name} is not an Interface build.` : "There is no Interface build here in this browser.");
        return;
      }
      await s.open(id);
      window.location.replace("/builder");
    })();
    return () => { on = false; };
  }, [id]);

  if (!missing) return <div className="p-6 text-xs text-fg-muted" data-iface-opening="">Opening it on the board…</div>;
  return (
    <div className="mx-auto max-w-xl p-8 text-sm" data-iface-missing="">
      <p className="mb-3 text-fg">{missing}</p>
      <Button asChild size="sm" variant="outline"><Link href="/builds"><ArrowLeft /> Builds</Link></Button>
    </div>
  );
}
