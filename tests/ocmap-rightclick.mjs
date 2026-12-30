import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const ctxMenu = fs.readFileSync(path.join(root, "src/core/context-menu/ContextMenuProvider.tsx"), "utf8");
const ocScene = fs.readFileSync(path.join(root, "src/features/ocmap/scene.ts"), "utf8");

// 1. Global context menu provider must respect events already claimed (e.g. Three.js OrbitControls).
assert.match(ctxMenu, /const onContext = \(e: MouseEvent\) => \{\s*(?:\/\/[^\n]*\n\s*)*if \(e\.defaultPrevented\) return;/, "ContextMenuProvider must early-return when e.defaultPrevented is true");

// 2. OC 3D Map stage must claim contextmenu on its WebGL canvas and clean it up on dispose.
assert.match(ocScene, /private readonly handleContextMenu = \(ev: MouseEvent\): void => \{\s*ev\.preventDefault\(\);\s*ev\.stopPropagation\(\);\s*\};/, "OcMapStage must stopPropagation and preventDefault on canvas contextmenu");
assert.match(ocScene, /this\.renderer\.domElement\.addEventListener\("contextmenu", this\.handleContextMenu\);/, "OcMapStage must bind contextmenu listener on domElement");
assert.match(ocScene, /dom\.removeEventListener\("contextmenu", this\.handleContextMenu\);/, "OcMapStage must unbind contextmenu listener on dispose");

console.log("ocmap-rightclick: PASS (4/4)");
