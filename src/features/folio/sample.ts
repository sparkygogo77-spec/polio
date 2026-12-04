import type { Folio } from "./format.ts";

/** The built-in one page paper. Its sources are real works, named by title and year. */
export const SAMPLE: Folio = {
  v: 1,
  title: "A paper you can turn over: one small file, three ways to read it",
  authors: ["Polio"],
  date: "2026-12-03",
  abstract: "A document usually stores how it looks. If it stores only what it says and how the parts depend on each other, a page, a slide deck and a 3D object can all be computed from the same few kilobytes.",
  blocks: [
    { id: "h1", kind: "heading", text: "The question" },
    { id: "t1", kind: "text", text: "Can one small file be read as a page, shown as slides, and handled as an object, without saving three copies of it? And does the object tell a reader anything the page does not?" },
    { id: "c1", kind: "claim", text: "Structure and layout can be kept apart, with layout worked out only when someone looks.", refs: ["s-knuth", "s-nelson"] },

    { id: "h2", kind: "heading", text: "The file" },
    { id: "t2", kind: "text", text: "The paper is a list of blocks: headings, text, claims, quotes and sources. A claim names the sources it rests on. There are no fonts, positions or meshes in it." },
    { id: "c2", kind: "claim", text: "A computed view adds nothing to the file's size, however rich the view is.", refs: ["s-shannon"] },
    { id: "q1", kind: "quote", text: "Store the meaning once. Draw it as often as you like." },

    { id: "h3", kind: "heading", text: "The object" },
    { id: "t3", kind: "text", text: "Each section is a standing sheet, thicker when it holds more words. Claims sit on their sheet as raised tiles. Sources are pins on the spine, and a line runs from a claim to each source it cites. The same file always builds the same shape." },
    { id: "c3", kind: "claim", text: "A fixed place in space can help people find a document again.", refs: ["s-mountain"] },
    { id: "c4", kind: "claim", text: "An unevenly supported paper shows as an uneven shape: tiles with no lines, or pins nothing reaches.", refs: ["s-card"] },

    { id: "h4", kind: "heading", text: "Limits" },
    { id: "t4", kind: "text", text: "A 3D view is not automatically better. Words are still read flat, so the object is for seeing the whole and picking a place, and the page is for reading it." },
    { id: "c5", kind: "claim", text: "Adding depth can make spatial memory worse, so the object has to earn its place.", refs: ["s-cockburn"] },

    { id: "s-nelson", kind: "source", text: "T. Nelson, A File Structure for the Complex, the Changing and the Indeterminate · 1965" },
    { id: "s-shannon", kind: "source", text: "C. Shannon, A Mathematical Theory of Communication · 1948" },
    { id: "s-knuth", kind: "source", text: "D. Knuth and M. Plass, Breaking Paragraphs into Lines · 1981" },
    { id: "s-mountain", kind: "source", text: "G. Robertson et al., Data Mountain: Using Spatial Memory for Document Management · 1998" },
    { id: "s-card", kind: "source", text: "S. Card, J. Mackinlay, B. Shneiderman, Readings in Information Visualization · 1999" },
    { id: "s-cockburn", kind: "source", text: "A. Cockburn and B. McKenzie, Evaluating the Effectiveness of Spatial Memory in 2D and 3D · 2002" },
  ],
};
