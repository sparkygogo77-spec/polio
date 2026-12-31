"use client";
import * as React from "react";
import { ImagePlus } from "lucide-react";
import { Button } from "@/core/ui";
import { selection } from "@/features/models/float/oneFocus";
import { PICS_MAX, type PromptPictures } from "../park/promptPictures";

export function modelChips(model?: string, part?: string) {
  return model ? `[Model: ${model}] [Part: ${part || "Whole model"}]` : "";
}

/** Read the visible inspection at send time, including a part changed since typing started. */
export function inspectionChips() {
  if (typeof document === "undefined") return "";
  const visible = (selector: string) => Array.from(document.querySelectorAll<HTMLElement>(selector))
    .find(el => el.getClientRects().length && el.checkVisibility?.() !== false);
  const held = visible("[data-held-view][data-held-ready='1']");
  if (held) return modelChips(held.dataset.heldView, held.querySelector<HTMLElement>("[data-held-tag-scale]")?.dataset.heldTagScale);
  const anvil = visible("[data-anvil-bar]");
  if (anvil) return modelChips(anvil.dataset.model, anvil.dataset.part);
  const { view, focus } = selection();
  return view && visible(`[data-float-model="${CSS.escape(view)}"]`) ? modelChips(focus?.name) : "";
}

export function NoteUpload({ pictures, busy }: { pictures: PromptPictures; busy: boolean }) {
  const input = React.useRef<HTMLInputElement>(null);
  return <>
    <input ref={input} hidden type="file" accept="image/*" multiple onChange={e => {
      const files = Array.from(e.target.files ?? []);
      e.target.value = "";
      void pictures.upload(files);
    }} />
    <Button type="button" size="iconXs" aria-label="Attach images" title="Choose images or paste in the note"
      disabled={busy || pictures.reading || pictures.count >= PICS_MAX} loading={pictures.reading}
      onClick={() => input.current?.click()}><ImagePlus /></Button>
  </>;
}
