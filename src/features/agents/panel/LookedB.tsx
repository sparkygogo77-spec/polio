"use client";
import * as React from "react";
import { usePartLook } from "./partLook";

/** 🖥 CPANEL7: a bold run of words that is one named part: it wears the look (words' colour, font) J gave that name, live. For use inside a list, where a hook cannot go. */
export function LookedB({ look, style, ...rest }: React.HTMLAttributes<HTMLElement> & { look: string }) {
  const l = usePartLook(look);
  return <b data-part-look={look} {...rest} style={{ ...style, ...l }} />;
}
