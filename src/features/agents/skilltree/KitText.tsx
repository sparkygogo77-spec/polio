"use client";
/**
 * 🧰 KITSPAGE: a chat's line with each kit it names ("Started with kit builder-lane.") wearing that kit's icon; a press
 * on the kit opens the Kits page at that kit (J, 28 Nov 2026: "the kits have their own icons and descriptions of what
 * exactly they do on a page yet?"). Text with no kit in it comes back as it was.
 */
import * as React from "react";
import { kitById, kitMentions, useKits } from "./kits";
import { KitIcon } from "./KitIcon";
import { openKitPage } from "./store";

export function KitText({ text }: { text: string }) {
  useKits((s) => s.kits);
  const hits = kitMentions(text);
  if (!hits.length) return <>{text}</>;
  const out: React.ReactNode[] = [];
  let from = 0;
  hits.forEach((h, i) => {
    if (h.at > from) out.push(text.slice(from, h.at));
    const k = kitById(h.id);
    out.push(
      <button key={i} type="button" data-kit-link={h.id} title={`${k?.name ?? h.id} kit: ${k?.carries ?? ""} Press for its page.`}
        onClick={(e) => { e.stopPropagation(); openKitPage(h.id); }}
        className="inline-flex items-baseline" style={{ gap: 3, padding: 0, border: 0, background: "transparent", color: "inherit", font: "inherit", cursor: "pointer", textDecoration: "underline", textDecorationColor: k?.colour, textUnderlineOffset: 2 }}>
        <span style={{ alignSelf: "center", display: "inline-flex" }}><KitIcon id={h.id} size={12} /></span>
        {text.slice(h.at, h.at + h.len)}
      </button>,
    );
    from = h.at + h.len;
  });
  if (from < text.length) out.push(text.slice(from));
  return <>{out}</>;
}
