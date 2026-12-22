/** ⚡ ROWSONLY: the Helper's half of src/features/agents/since.ts: an answer's text with its tag, or `{"same":true}` for the one already held. */
import { createHash } from "node:crypto";

let last: { text: string; tag: string }[] = [];
/** The tag of a text; the few texts asked about every few seconds are worked out once. */
function tagOf(text: string): string {
  const was = last.find((x) => x.text === text);
  if (was) return was.tag;
  const tag = createHash("sha1").update(text).digest("hex").slice(0, 20);
  last = [{ text, tag }, ...last].slice(0, 4);
  return tag;
}
export function sinceText(text: string, have: string): string {
  if (!text.startsWith("{") || !text.endsWith("}")) return text;
  const tag = tagOf(text);
  if (tag === have) return '{"same":true}';
  return text === "{}" ? `{"tag":"${tag}"}` : `${text.slice(0, -1)},"tag":"${tag}"}`;
}
