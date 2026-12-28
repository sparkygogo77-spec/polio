"use client";
import { useEffect } from "react";
import { openEqualizer, useEq } from "./store";

/** `/equalizer`: opens the floating box over whichever page J switches to next. */
export function EqualizerPage() {
  const open = useEq((s) => s.open);
  useEffect(() => { openEqualizer(); }, []);
  return (
    <div className="p-6 text-sm text-muted-foreground">
      {open ? (
        "The equalizer is open: it stays over any page you visit."
      ) : (
        <button type="button" className="underline" onClick={openEqualizer}>
          Open the equalizer
        </button>
      )}
    </div>
  );
}
