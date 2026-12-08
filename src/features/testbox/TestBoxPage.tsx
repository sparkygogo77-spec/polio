"use client";
import { useEffect } from "react";
import { openTestBox, useTestBox } from "./store";

/** `/testbox`: opens the box (it floats over whatever page J goes to next, too). */
export function TestBoxPage() {
  const open = useTestBox((s) => s.open);
  useEffect(() => { openTestBox(new URLSearchParams(window.location.search).get("test") ?? undefined); }, []);
  return (
    <div className="p-6 text-sm text-muted-foreground">
      {open ? "The test box is open: it stays over the page you go to." : <button type="button" className="underline" onClick={() => openTestBox()}>Open the test box</button>}
    </div>
  );
}
