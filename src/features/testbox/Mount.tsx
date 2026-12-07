"use client";
/**
 * 📺 TESTBOX: the box's one mount (AppShell). It draws nothing until opened: from the command menu, `/testbox`, a
 * `?testbox=<test>` on any page, or a `polio:testbox` event (detail: the test's name) from another part of the Builder.
 */
import { useEffect } from "react";
import dynamic from "next/dynamic";
import { openTestBox, useTestBox } from "./store";

/* The box (and three.js) load only when it is first opened. */
const TestBox = dynamic(() => import("./TestBox").then((m) => m.TestBox), { ssr: false });

export function TestBoxMount() {
  const open = useTestBox((s) => s.open);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("testbox");
    if (q !== null) openTestBox(q || undefined);
    const on = (e: Event) => openTestBox(typeof (e as CustomEvent).detail === "string" ? (e as CustomEvent<string>).detail : undefined);
    window.addEventListener("polio:testbox", on);
    return () => window.removeEventListener("polio:testbox", on);
  }, []);
  return open ? <TestBox /> : null;
}
