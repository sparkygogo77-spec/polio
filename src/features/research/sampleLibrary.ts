import { SAMPLES } from "./sample.ts";
import { LEARNING_REPORTS } from "./learningReports.ts";

export { LEARNING_REPORTS };

/**
 * Opened only by its address (/research/sample-library-report): not in the list.
 *
 * 🏛 LIBRARY: a made-up report with every v2 field, to build and test the view
 * against. Titles, figures, dates and models are invented and say so; only the
 * domains are real, so the site icons can be tried.
 */
const T = Date.UTC(2026, 11, 1);
const src = (id: string, host: string, publisher: string, publisherKind: string, published: string, stance: string, level: number, audiences: string[], extra: object = {}) => ({
  id, title: `Sample source: ${id.replace(/-/g, " ")}`, url: `https://${host}/`, publisher, publisherKind, published,
  gist: `A made-up ${publisherKind} piece about ${id.replace(/-/g, " ")}.`, forYou: "Sample: shows how this line reads on hover.",
  stance, stanceOn: "p1", stanceWhy: "Sample reason this backs or disputes the premise.",
  reach: { level, audiences, evidence: "Sample figure, not a real count.", measured: level > 2 },
  ...extra,
});

export const SAMPLE_LIBRARY = {
  version: 1, kind: "report", id: "sample-library-report",
  title: "Sample: the work around the model", subject: "Sample",
  question: "Sample question: does the harness matter more than the model?",
  status: "done", startedAt: T, updatedAt: T, by: { code: "LIBRARY", emoji: "🏛" },
  thinking: [{ at: T, kind: "wrote", text: "A made-up report to try the view.", fills: "a" }],
  premises: [{ id: "p1", text: "The harness around a model decides how well it builds." }],
  sections: [
    { id: "a", heading: "1. The idea", status: "done",
      body: "Harness engineering means shaping what surrounds a model: its tools, its feedback loop and its eval. A harness with a fast feedback loop lets an agent correct itself.\n\nWithout an eval, nobody knows whether the harness helped.",
      claims: [{ id: "c1", text: "The harness changes results.", sources: ["openai-notes", "arxiv-study"] }, { id: "c2", text: "Gains are disputed.", sources: ["nature-review"] }] },
    { id: "b", heading: "2. The doubt", status: "done",
      body: "One preprint finds that a stronger model beats a better harness. The agent still needs context engineering.",
      claims: [{ id: "c3", text: "Model choice can matter more.", sources: ["arxiv-study", "blog-post"] }] },
  ],
  sources: [
    src("openai-notes", "openai.com", "OpenAI", "lab", "2026-11-30", "supports", 5, ["engineers", "industry", "press"], {
      excerpts: [{ id: "x1", text: "Sample paragraph, invented for this view: the hard part moved from writing code to building the surroundings that check it.", where: "What we are still learning", claims: ["c1"] }] }),
    src("arxiv-study", "arxiv.org", "arXiv", "preprint", "2026-06-12", "contradicts", 3, ["researchers"], {
      excerpts: [
        { id: "x1", text: "Sample paragraph: with the harness held fixed, changing the model moved the score further than any harness change did.", where: "Section 5, paragraph 2", claims: ["c3"] },
        { id: "x2", text: "Sample paragraph: the same harness changes helped weaker models most.", where: "Discussion", claims: ["c1"] },
      ] }),
    src("nature-review", "nature.com", "Nature", "journal", "2026-09", "complicates", 4, ["researchers", "public"]),
    src("anthropic-guide", "anthropic.com", "Anthropic", "lab", "2026-02-05", "supports", 3, ["engineers"], { publishedGuess: true }),
    src("blog-post", "example.invalid", "A blog", "blog", "2026-10-02", "neutral", 1, ["social"]),
    src("news-story", "bbc.com", "BBC", "news", "2026-11-04", "neutral", 4, ["press", "public"]),
    { id: "bare-source", title: "Sample source with nothing recorded", url: "https://en.wikipedia.org/wiki/Test_harness" },
  ],
  glossary: [
    { id: "harness", term: "harness", aliases: ["harness engineering"], field: "AI engineering", def: "The tools, checks and instructions wrapped around a model so it can do a job.", see: ["eval", "agent"], sources: ["openai-notes"] },
    { id: "eval", term: "eval", aliases: ["evaluation"], field: "AI engineering", def: "A repeatable test that scores what a model or system does.", see: ["harness"], sources: ["arxiv-study"] },
    { id: "agent", term: "agent", aliases: [], field: "AI", def: "A model that takes actions in a loop until a goal is met.", see: ["loop"], sources: ["anthropic-guide"] },
    { id: "loop", term: "feedback loop", aliases: [], field: "Systems", def: "A result fed back in so the next try can be better.", see: ["agent"], sources: [] },
    { id: "context", term: "context engineering", aliases: [], field: "AI engineering", def: "Choosing what a model gets to read before it answers.", see: ["harness"], sources: ["anthropic-guide"] },
  ],
  models: [
    { id: "one", name: "Model One", maker: "Maker A", released: "2026-02-10", note: "Sample.", sources: ["anthropic-guide"], scores: [{ bench: "Sample bench", value: 52, unit: "%", source: "anthropic-guide" }, { bench: "Second bench", value: 30, unit: "%", source: "anthropic-guide" }] },
    { id: "two", name: "Model Two", maker: "Maker B", released: "2026-06-20", note: "Sample.", sources: ["arxiv-study"], scores: [{ bench: "Sample bench", value: 61, unit: "%", source: "arxiv-study" }] },
    { id: "three", name: "Model Three", maker: "Maker A", released: "2026-11-01", note: "Sample.", sources: ["news-story", "openai-notes"], scores: [{ bench: "Sample bench", value: 74, unit: "%", source: "news-story" }, { bench: "Second bench", value: 55, unit: "%", source: "openai-notes" }] },
  ],
  next: [{ question: "Which gains come from the harness alone?", why: "Sample." }],
  events: [], eras: [], matrix: { scale: "time", group: "era", depth: 3, axis: "down" },
  closing: { summary: "Sample summary: the harness and the model both matter.", consensus: "Sample consensus: an eval is needed to know which.", thesis: "Sample thesis: the harness is where a small team can still move the score." },
};

/** 🧯 AUDITFIX: the built-in report or timeline of this id, or null: the page and the server's route answer the same ones. */
export const sampleOf = (id: string): unknown => [...SAMPLES, ...LEARNING_REPORTS, SAMPLE_LIBRARY].find((d) => (d as { id?: string }).id === id) ?? null;
