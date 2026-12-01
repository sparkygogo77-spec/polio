#!/usr/bin/env node
/**
 * 🏠 HUB round hub-1 (J, 30 Nov 2026): My projects on Home, every project one tier: Lanterns, each website, and the
 * Builder, Console helper and Helper tray icon interfaces; New offers what J asked for plus the options he was missing.
 *
 *   node tests/hub-projects.mjs        (no server; Node 24 loads the .ts directly)
 *
 * Red on base: src/features/hub/hubData.ts does not exist there.
 */
import { checker } from "./header-lib.mjs";
const { check, done } = checker();

const { myProjects, NEW_OPTIONS, OWN_INTERFACES, PROJECT_TAKES } = await import("../src/features/hub/hubData.ts");
const colour = (id) => `#${id.length.toString(16).padStart(6, "0")}`;

/* 1. Helper off: Lanterns still shows, then the sites newest first, then the three interfaces. */
const off = myProjects(null, [{ id: "a", name: "Old site", updatedAt: 1 }, { id: "b", name: "New site", updatedAt: 9 }], colour);
check("1. Lanterns shows with the Helper off, first", off[0]?.id === "mod:lanterns" && off[0].name === "Lanterns", off.map((p) => p.id).join(", "));
check("2. Each website is a project, newest first", off[1]?.id === "site:b" && off[2]?.id === "site:a", off.map((p) => p.id).join(", "));
check("3. Builder, Console helper and Helper tray icon are projects", ["ui:builder", "ui:console", "ui:tray"].every((id) => off.some((p) => p.id === id)) && OWN_INTERFACES.length === 3);

/* 2. Helper on: its mods (Lanterns with its model count). */
const on = myProjects([{ id: "lanterns", name: "Lanterns", count: 387 }], [], colour);
check("4. With the Helper on, Lanterns carries its model count", on[0]?.count === 387 && on[0].icon === "lantern", JSON.stringify(on[0]));

/* 3. One tier: no project carries a size or rank, and every one has its own icon and colour. */
check("5. Every project has the same fields (no size or rank)", off.every((p) => !("size" in p) && !("rank" in p) && p.icon && p.colour));

/* 4. New: J's named options, plus the missing ones. */
const ids = NEW_OPTIONS.map((o) => o.id);
check("6. New offers models, animations, sound effects, graphics/VFX, menus, mod settings and a website", ["model", "animation", "sound", "graphics", "menu", "settings", "site"].every((i) => ids.includes(i)), ids.join(", "));
check("7. New proposes the options J was missing (marked as not asked)", NEW_OPTIONS.filter((o) => !o.asked).length >= 4, NEW_OPTIONS.filter((o) => !o.asked).map((o) => o.id).join(", "));
check("8. Four takes on the arrangement", PROJECT_TAKES.length === 4);
done();
