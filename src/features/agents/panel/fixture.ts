/**
 * A made-up lanes.json for the panel's mock page and `tests/panel-void.mjs`: one coordinator with its messages and
 * log, finished chats with "You get" reports and picture rounds, one archived chat, one still working. Nothing here
 * is real; the pictures are the repo's own (`public/construct`, `public/placeholder`), so the mock reads them with
 * an empty base.
 */
const day = (d: number, h: number, m = 0) => new Date(Date.UTC(2026, 10, d, h, m)).toISOString();

export const FIXTURE_COORD_ID = "local_fixture_c11";

export const FIXTURE_RAW = {
  coordinators: [
    {
      id: "fixture",
      name: "Fixture",
      chats: [
        {
          id: FIXTURE_COORD_ID, name: "Coordinator 11", kind: "coordinator", code: "PIONEER", emoji: "🧭", state: "work", lastSeen: day(15, 12, 40), turns: 1,
          messages: [
            { at: day(15, 9, 2), text: "Seat claimed. Coordinator 10's handover is read; nobody is working yet." },
            { at: day(15, 9, 20), text: "Your drawing is read into fourteen lines: thirteen are sure, one is a guess (the ring's new place). The guess is one press in the console, it blocks nothing." },
            { at: day(15, 9, 48), text: "Started two lanes:\n🟩 LEFTDOCK moves the coordinator panel to the left of the board and sizes the board to fit beside it.\n⬛ VOID builds the black void for the messages and the finished-work page." },
            { at: day(15, 10, 31), text: "Merges 81 is live. You get: Mark up draws on the Builder and every stroke names what it touches." },
            { at: day(15, 11, 5), text: "The red ball with the question count goes with the right dock; the green flag button becomes the Agents button. Its tabs (blue, yellow, red) slide out from under its right edge when a second coordinator is live." },
            { at: day(15, 11, 52), text: "A long one, whole, to show nothing is cut: the panel's height follows the window, the void takes what the head leaves, and when the panel is extended the chats open under the head as the Manager's column does today. Sizing: drag the panel's right edge; the board refits beside it and is never covered. Your typed lines sit between mine, in the panel's colour, so you can see what you said and when." },
            { at: day(15, 12, 30), text: "VOID pushed the void first. Look at: the mock page, three looks of the fade side by side." },
          ],
          log: [
            { at: day(15, 9, 10), text: "read handovers/open/dockleft/j-words.md", kind: "read" },
            { at: day(15, 9, 50), text: "started LEFTDOCK and VOID", kind: "start" },
            { at: day(15, 12, 35), text: "queued VOID's merge request", kind: "merge" },
          ],
        },
        { id: "tryit", name: "Blender as one button", lane: "tryit", code: "TRYIT", emoji: "🎬", state: "done", runBy: "C11", lastSeen: day(14, 18, 5),
          report: "You get: one press tries a Blender step on a hidden copy and shows the picture with \"nose step ran on a copy of 953 · undone\". Look at: the console's Try it button once. Not done: your own Blender shows the new heartbeat only after you press Stage off and on once." },
        { id: "panes", name: "Decisions in the panes", lane: "panes", code: "PANES", emoji: "🧩", state: "done", runBy: "C11", lastSeen: day(14, 15, 30),
          last: "Your afternoon notes are in the console: live coordinators only, one band on top, buttons you press to answer." },
        { id: "markup", name: "Mark up", lane: "markup", code: "MARKUP", emoji: "✍️", state: "done", runBy: "C11", lastSeen: day(13, 20, 12),
          report: "You get - draw on the Builder; every stroke registers what it touches. Look at: Mark up in the top bar." },
        { id: "orbs", name: "Orbs speed check", lane: "orbs", code: "ORBS", emoji: "🪐", state: "done", runBy: "C11", lastSeen: day(12, 9, 0),
          last: "The orbs run at a steady sixty frames with twelve chats on the ring." },
        { id: "console9", name: "Console v9", lane: "console9", code: "CONSOLE9", emoji: "🖥️", state: "done", runBy: "C11", archived: true, lastSeen: day(11, 8, 0),
          last: "You get: the console's columns in J's design blocks." },
        { id: "void", name: "The void and the products page", lane: "void", code: "VOID", emoji: "⬛", state: "work", runBy: "C11", lastSeen: day(15, 12, 50), last: "Building the void." },
      ],
    },
  ],
  decisions: [],
  iterations: [
    { id: "tryit-look", lane: "tryit", title: "Try it button", chosen: "b", options: [
      { key: "a", label: "Green key", picture: "construct/face-green.png" },
      { key: "b", label: "Blue key", picture: "construct/face-blue.png" },
    ] },
    { id: "markup-pen", lane: "markup", title: "Pen colour", pick: "a", options: [
      { key: "a", label: "Red pen", picture: "construct/face-red.png" },
      { key: "b", label: "Scene", picture: "placeholder/scene.svg" },
      { key: "c", label: "Rim", picture: "construct/rim-red.png" },
    ] },
    { id: "console9-cols", lane: "console9", title: "Columns", chosen: "a", options: [{ key: "a", label: "Green box", picture: "construct/box-green.png" }] },
  ],
};

/** The coordinator row as written (for `withWholeLines`). */
export const FIXTURE_COORD_ROW = FIXTURE_RAW.coordinators[0]!.chats[0]!;
