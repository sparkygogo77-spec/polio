"use client";
/**
 * 🧩 UIEDITOR: Picture → interface opened from anywhere (mark-up's area, a button), over the workspace, one at a time.
 * Its old way in (the context key in a chat pane's head) left the C-Panel with 🗂 CPANELQ; this is its way in now.
 */
import * as React from "react";
import { createRoot, type Root } from "react-dom/client";
import { PictureToInterface, type Seed } from "./PictureToInterface";

let root: Root | null = null;
let host: HTMLDivElement | null = null;

export function closePictureInterface() {
  root?.unmount(); root = null;
  host?.remove(); host = null;
}

/** Opens the panel (replacing one already open), with a picture and its boxes when given. */
export function openPictureInterface(seed?: Seed) {
  closePictureInterface();
  host = document.createElement("div");
  host.setAttribute("data-picture-interface-host", "");
  document.body.appendChild(host);
  root = createRoot(host);
  root.render(<PictureToInterface key={Date.now()} seed={seed} onClose={closePictureInterface} />);
}
