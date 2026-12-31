"use client";
/**
 * The three dialogs mounted once in the top bar of every page: the repo menu, the publish check list and Export.
 * Each loads the first time it opens and then stays, so a page that opens none carries none (`tests/route-split.mjs`).
 */
import * as React from "react";
import dynamic from "next/dynamic";
import { useCheck, useExportDialog } from "./dialogDoors";
import { useRepoPickerDoor } from "./repoDoor";

const RepoPicker = dynamic(() => import("./RepoPicker").then((m) => m.RepoPicker), { ssr: false });
const PublishCheckDialog = dynamic(() => import("./PublishCheck").then((m) => m.PublishCheckDialog), { ssr: false });
const ExportDialog = dynamic(() => import("./ExportDialog").then((m) => m.ExportDialog), { ssr: false });

/** True from the first time `open` is, so a dialog keeps what it holds after it shuts. */
function useOnceOpen(open: boolean): boolean {
  const [was, setWas] = React.useState(open);
  if (open && !was) setWas(true);
  return was || open;
}

/** The one menu, mounted once, in the top bar, on every page. */
export function RepoMenuHost() {
  const [open, setOpen] = useRepoPickerDoor();
  return useOnceOpen(open) ? <RepoPicker open={open} onOpenChange={setOpen} /> : null;
}

export function PublishCheckHost() {
  return useOnceOpen(useCheck((s) => s.open)) ? <PublishCheckDialog /> : null;
}

export function ExportHost() {
  return useOnceOpen(useExportDialog((s) => s.open)) ? <ExportDialog /> : null;
}
