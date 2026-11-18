"use client";
/**
 * THE BOARD, WITH AN INTERFACE ON IT (J, 18 Nov 2026). The board and every
 * tool on it are the site's own; this file is only what differs:
 *
 *   - whether the open build is an Interface (`interfaceOpen`), so the
 *     site-only tools (Publish, Go live, Export, Look, Motion, the site
 *     importers) step aside (`siteOnly`, `useInterfaceOpen`);
 *   - the board's add menu gains Add a screen (one of the Builder's own,
 *     with the sections the interface map found) and Add a picture (of any
 *     app), both laid under the lowest part, as one undo step.
 */
import * as React from "react";
import { Image as ImageIcon, Monitor } from "lucide-react";
import type { MenuEntry } from "@/core/types";
import { activeProject, kindOf, useBuilds } from "@/features/builds/store";
import { useStudio, type StudioNode } from "@/features/studio/board/store";
import { put } from "@/features/studio/pictures/pictures";
import { type BuilderScreen, loadBuilderScreens } from "./board";
import { nextTop, partsForScreen, screenParts } from "./toBoard";

/** The open build is an Interface: its screens are on the board, not a site. */
export const interfaceOpen = (): boolean => kindOf(activeProject()) === "interface";

export function useInterfaceOpen(): boolean {
  return useBuilds((s) => kindOf(s.projects.find((p) => p.id === s.activeId)) === "interface");
}

/** A top-bar control that belongs to a site: drawn for a site, never for an Interface. */
export function siteOnly<P extends object>(C: React.ComponentType<P>): React.ComponentType<P> {
  function SiteOnly(props: P) {
    return useInterfaceOpen() ? null : React.createElement(C, props);
  }
  SiteOnly.displayName = `SiteOnly(${C.displayName ?? C.name ?? "Control"})`;
  return SiteOnly;
}

/** Parts onto the open page as one undo step, and picked. */
function place(parts: StudioNode[]): string[] {
  return useStudio.getState().placeNodes(parts);
}

const pageNodes = () => {
  const s = useStudio.getState();
  return { pageId: s.activePageId, nodes: s.nodes };
};

/** One of the Builder's own screens, its picture and its sections, under the lowest part. */
export async function addBuilderScreen(s: BuilderScreen): Promise<string[]> {
  const { pageId, nodes } = pageNodes();
  return place(await partsForScreen(s, nextTop(nodes, pageId), pageId));
}

/** A picture of any app, as a screen with no sections yet. */
export async function addPictureScreen(file: Blob, name: string): Promise<string[]> {
  const pic = await put(file, { alt: name, name });
  const { pageId, nodes } = pageNodes();
  return place(screenParts({ name, w: pic.w, h: pic.h, sections: [] }, pic, nextTop(nodes, pageId), pageId));
}

/** Choose pictures from this machine, each a screen. */
export function choosePictures(): void {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/*";
  input.multiple = true;
  input.setAttribute("data-iface-file-input", "");
  input.style.display = "none";
  input.onchange = () => {
    void (async () => {
      for (const f of input.files ?? []) await addPictureScreen(f, f.name.replace(/\.[a-z0-9]+$/i, "") || "Picture");
      input.remove();
    })();
  };
  document.body.appendChild(input);
  input.click();
}

/* Read once, so the menu has them when it opens (a menu's entries are made as it opens). */
let screens: BuilderScreen[] = [];
if (typeof window !== "undefined") void loadBuilderScreens().then((l) => { screens = l; });

/** The add menu's entries for an Interface: none on a site. */
export function interfaceAddEntries(): MenuEntry[] {
  if (!interfaceOpen()) return [];
  const have = new Set(useStudio.getState().nodes.map((n) => (n as StudioNode & { hooks?: Record<string, string> | null }).hooks?.["data-iface-screen"]).filter(Boolean));
  return [
    {
      id: "iface.addScreen",
      label: "Add a screen",
      icon: Monitor,
      children: screens.length
        ? screens.map((s) => ({ id: `iface.addScreen.${s.id}`, label: `${s.name.replace(/^Builder, /, "")}${have.has(s.id) ? " (added)" : ""}`, hint: `${s.sections.length} sections`, onSelect: () => { void addBuilderScreen(s); } }))
        : [{ id: "iface.addScreen.none", label: "The Builder's screens could not be read", disabled: true, onSelect: () => {} }],
    },
    { id: "iface.addPicture", label: "Add a picture", hint: "of any app", icon: ImageIcon, onSelect: () => choosePictures() },
  ];
}
