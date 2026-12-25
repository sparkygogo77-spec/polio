export async function readReply(response: Response, append: (text: string) => void) {
  if (response.status === 403) throw Error("Use the paired Builder to ask Opus.");
  if (response.status === 409) throw Error("Opus is already answering a question.");
  if (!response.ok || !response.body) throw Error("The local Helper declined this prompt.");
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let pending = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) throw Error("The reply ended early.");
      pending += value;
      const lines = pending.split("\n");
      pending = lines.pop()!;
      for (const line of lines) {
        if (!line.trim()) continue;
        let event;
        try { event = JSON.parse(line); } catch { throw Error("Received a malformed reply line from the Helper."); }
        if (!event || typeof event !== "object") throw Error("Received a malformed reply line from the Helper.");
        if (event.error) throw Error(event.error);
        if (event.done === true) return;
        if (typeof event.text === "string") append(event.text);
      }
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
}
