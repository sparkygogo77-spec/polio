/**
 * 🖼 MEDIASAMPLER (J, 12 Dec 2026: "run a chat that makes every sample type of media it can create from an image,
 * artifacts, documents, code changes, the little interfaces like we got for tasks for the coordinator, put what you can
 * into interfaces and i will evaluate how well you did"). One row per kind: pure data, read by the page and its test.
 */
export const QUESTION = "mediasampler";

export const GROUPS = [
  { id: "pictures", name: "Pictures", icon: "🖼", colour: "#ff9d5c" },
  { id: "motion", name: "Motion", icon: "🎞", colour: "#ff6fae" },
  { id: "three", name: "3D", icon: "🧊", colour: "#b58cff" },
  { id: "sound", name: "Sound", icon: "🔊", colour: "#5ce1d0" },
  { id: "documents", name: "Documents", icon: "📄", colour: "#6cb8ff" },
  { id: "code", name: "Code", icon: "🧩", colour: "#7dff8a" },
  { id: "interfaces", name: "Interfaces", icon: "🎛", colour: "#ffd84d" },
] as const;
export type Group = (typeof GROUPS)[number]["id"];

export interface SampleKind { id: string; group: Group; name: string; /** What he can do with it, in a few words. */ can: string; /** The real file or page behind it. */ file?: string; /** Takes the whole width. */ wide?: boolean }

const S = "/samples/";
export const ARTIFACT = "https://claude.ai/artifact/4bWPgzUojhUy9ysKG244iJ";
export const CLAUDE_DOC = "https://claude.ai/artifact/QancWtVbpzDf8ZmDvqncEb";

export const SAMPLES: readonly SampleKind[] = [
  { id: "drawing", group: "pictures", name: "Drawing", can: "Press a part to take it off or put it back" },
  { id: "retouch", group: "pictures", name: "Changed picture", can: "Drag across: day to night", file: `${S}night.webp` },
  { id: "pixels", group: "pictures", name: "Pixel art", can: "Slide for bigger or smaller pixels" },
  { id: "icons", group: "pictures", name: "Icon set", can: "Slide the hue, press one to copy it" },
  { id: "palette", group: "pictures", name: "Palette", can: "Press a colour to copy it" },
  { id: "diagram", group: "pictures", name: "Labelled diagram", can: "Point at a name to light its place" },
  { id: "chart", group: "pictures", name: "Chart", can: "How much of the picture each thing fills, measured" },
  { id: "textures", group: "pictures", name: "Block textures", can: "Press one to tile it", file: `${S}tex-sandstone.png` },
  { id: "poster", group: "pictures", name: "Poster", can: "Press to see it whole", file: `${S}poster.webp` },
  { id: "gif", group: "motion", name: "Looping GIF", can: "The spider walks the dashed line", file: `${S}crawl.gif` },
  { id: "video", group: "motion", name: "Video", can: "Six seconds, from the village down to the cave", file: `${S}descent.webm` },
  { id: "effect", group: "motion", name: "Light effect", can: "Move the pointer: it carries the torch" },
  { id: "model", group: "three", name: "3D model", can: "Drag to turn it, press a part to hide it", file: `${S}village.glb`, wide: true },
  { id: "world", group: "three", name: "World maker", can: "Slide the numbers, the place is built again", wide: true },
  { id: "effects", group: "sound", name: "Sound effect", can: "Wind, drips, then the spider's feet", file: `${S}cave.wav` },
  { id: "voice", group: "sound", name: "Spoken words", can: "The picture told aloud, in this PC's own voice", file: `${S}voice.wav` },
  { id: "tune", group: "sound", name: "Tune", can: "Press squares to change the notes", wide: true },
  { id: "word", group: "documents", name: "Word document", can: "Read it here, or take the file", file: `${S}field-guide.docx` },
  { id: "pdf", group: "documents", name: "PDF", can: "A one-page build plan", file: `${S}build-plan.pdf` },
  { id: "deck", group: "documents", name: "Slides", can: "Step through four slides", file: `${S}deck.pptx` },
  { id: "sheet", group: "documents", name: "Spreadsheet", can: "Change a number, the totals follow", file: `${S}blocks.xlsx` },
  { id: "notes", group: "documents", name: "Plain notes", can: "Flip between read and raw", file: `${S}notes.md` },
  { id: "doc", group: "documents", name: "Claude doc", can: "A living doc you can type in and comment on", file: CLAUDE_DOC },
  { id: "artifact", group: "documents", name: "Artifact", can: "Slide down through the land", file: ARTIFACT, wide: true },
  { id: "change", group: "code", name: "Code change", can: "Keep or drop each change and see the tower", wide: true },
  { id: "page", group: "code", name: "Web page", can: "See it wide or on a phone", file: `${S}hero.html`, wide: true },
  { id: "commands", group: "code", name: "Minecraft commands", can: "Copy them: they build the three towers", file: `${S}towers.mcfunction` },
  { id: "tasks", group: "interfaces", name: "Task cards", can: "Start, put off or drop a job" },
  { id: "question", group: "interfaces", name: "Question", can: "Pick one or more answers" },
  { id: "round", group: "interfaces", name: "Picture round", can: "Swap four looks in the same spot, pick one", wide: true },
  { id: "checklist", group: "interfaces", name: "Checklist", can: "Tick the build off in order" },
  { id: "status", group: "interfaces", name: "Status line", can: "Play the job back, each kind in its colour" },
  { id: "pins", group: "interfaces", name: "Picture with pins", can: "Press the picture to leave a note, drag a pin to move it", wide: true },
  { id: "game", group: "interfaces", name: "Little game", can: "Arrow keys or buttons: dig the spider up to the tower" },
];

/** What could not be made here, and why. */
export const NOT_MADE: readonly { name: string; why: string; instead: string }[] = [
  { name: "A painted or photo-real picture", why: "I cannot paint. That needs a paid picture maker, and you had not asked me to spend.", instead: "Create in the Builder does it with your key." },
  { name: "A filmed or generated video", why: "Same reason: a paid video maker. Mine is the one picture, moved and relit.", instead: "The Video sample." },
  { name: "A natural voice, or singing", why: "Needs a paid voice service.", instead: "Spoken words uses the voice built into this PC." },
  { name: "Recorded music or real recordings", why: "I can only work out sound from numbers, not record it.", instead: "The Tune and Sound effect samples." },
  { name: "A sculpted, moving creature", why: "That is a Blender job of hours with its own chat, not a sample.", instead: "The 3D model is blocks, with no moves." },
  { name: "A mod you can play", why: "It has to be built and put into your game, which would change your game.", instead: "Minecraft commands. Not run in the game yet." },
  { name: "A change on the live site by itself", why: "Every change goes through a merge first.", instead: "This page is one." },
  { name: "Google or Figma files", why: "They would go into accounts of yours that I was not asked to write to.", instead: "The Word, Spreadsheet and Slides files open in Google." },
  { name: "Emails, messages, phone alerts", why: "They would really be sent to someone.", instead: "Nothing. Ask and I will write one for you to send." },
  { name: "A job that runs every day", why: "It would keep running and spending after this.", instead: "Nothing. Ask for one by name." },
  { name: "A panel inside the Claude chat", why: "It only shows in the chat it was made in, so it cannot sit on this page.", instead: "The Interfaces here are the same kind of thing." },
];

/** How many of a group's samples he has rated. */
export const ratedIn = (group: Group, rated: Readonly<Record<string, unknown>>): { done: number; of: number } => {
  const of = SAMPLES.filter((s) => s.group === group);
  return { done: of.filter((s) => rated[s.id]).length, of: of.length };
};
