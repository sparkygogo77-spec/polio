"use client";
import * as React from "react";
import type { SystemMountProps } from "../types";
import { EqualizerBox } from "./EqualizerBox";
import { hydrateEq, useEq } from "./store";

export function EqualizerFloatView({ onExit }: SystemMountProps) {
  React.useEffect(() => {
    hydrateEq();
    useEq.setState({ open: true });
    return () => {
      useEq.setState({ open: false, full: false });
    };
  }, []);
  return <EqualizerBox onCloseFloat={onExit} />;
}
