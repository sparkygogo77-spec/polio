/** 📥 DOWNLOAD tests: a Pleo folder (handovers/lanes.json + handovers/open/demo/) with one chat that finished two versions of an installer. */
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** A Pleo folder in temp: handovers/lanes.json with one chat whose `files` lists two versions of an installer. */
export function makePleo(dir = mkdtempSync(join(tmpdir(), "pleo-dl-"))) {
  mkdirSync(join(dir, "handovers", "open", "demo"), { recursive: true });
  writeFileSync(join(dir, "handovers", "open", "demo", "setup-1.zip"), "PK-one");
  writeFileSync(join(dir, "handovers", "open", "demo", "setup-2.zip"), "PK-two-bigger");
  writeFileSync(join(dir, "handovers", "open", "demo", "secret.zip"), "not listed");
  writeFileSync(join(dir, "handovers", "notes.md"), "outside open");
  const lanes = {
    updated: "2026-11-20T10:00:00Z", decisions: 0,
    coordinators: [{ id: "c1", name: "Coordinator 19", chats: [
      { id: "dl-chat", name: "Installer", code: "SETUP", emoji: "🧰", state: "done", sentAt: "2026-11-20T09:00:00Z", lastSeen: "2026-11-20T10:00:00Z", note: "Installer finished",
        files: [
          { path: "handovers/open/demo/setup-1.zip", label: "Polio installer", kind: "installer", size: 6, version: 1 },
          { path: "handovers/open/demo/setup-2.zip", label: "Polio installer", kind: "installer", size: 13, version: 2 },
          { path: "handovers/notes.md", label: "sneaky", kind: "file", version: 1 },
          { path: "handovers/open/../notes.md", label: "climb", kind: "file", version: 1 },
        ] },
    ] }],
  };
  writeFileSync(join(dir, "handovers", "lanes.json"), JSON.stringify(lanes, null, 1));
  return { dir, lanesFile: join(dir, "handovers", "lanes.json") };
}

