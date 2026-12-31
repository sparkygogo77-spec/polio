import { Code2, Lightbulb, Pencil, Server, ShieldCheck, type LucideIcon } from "lucide-react";
import type { PartAction } from "./context";

/** Each part action's icon, apart from the panel: the right-click menu needs them on pages that never open it. */
export const ACTION_ICONS: Record<PartAction, LucideIcon> = { change: Pencil, features: Lightbulb, security: ShieldCheck, backend: Server, explain: Code2 };
