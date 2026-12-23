type Message = { at: string; text: string; replyNumber?: number; words?: string; sensitive?: boolean };
export interface Conversation {
  target: string;
  haiku?: boolean;
  notes: Message[];
  lines: Message[];
  replies: Message[];
  answers: { at: string; n: number; words: string }[];
}
export type Exchange = { prompt: string; reply: string; sensitive?: true };

// Scan before removing URLs, truncating the context or splitting a long key.
export function sensitive(text: string) {
  return /\b(?:credentials?|pass(?:word|phrase)s?|private[_ -]?key|secrets?|api[_ -]?key|bearer|(?:access|auth|refresh)[_ -]?token|authorization|set-cookie)\b|(?:gh[pousr]_|github_pat_|glpat-|sk-|xox[baprs]-|AKIA|ASIA)[a-z0-9_-]{10,}|\beyJ[\w-]+\.[\w-]+\.[\w-]+/i.test(text);
}

function answerText(text: string) {
  return clean(text.length > 1600 ? text.slice(0, 500) + " … " + text.slice(-1097) : text);
}

function clean(text: string) {
  return typeof text === "string" ? text.slice(0, 1600)
    .replace(/\[(?:pic(?:ture)?|thread|reply|run this prompt on|iterations|model)\b[^\]]*\]/gi, " ")
    .replace(/https?:\/\/\S+|[A-Z]:[\\/]\S+|\S+@\S+|\S{50,}/gi, " ")
    .replace(/[*#\u200b]/g, "").replace(/\s+/g, " ").trim() : "";
}

// A multiline send has one Helper press, one history line and several notes.
// Reassemble it once, using the Helper timestamp to pair numbered answers.
export function exchanges(c: Conversation, presses: Message[] = []): Exchange[] {
  const notes = new Map<string, Message>();
  for (const n of c.notes) {
    const prior = notes.get(n.at);
    notes.set(n.at, prior ? { ...prior, text: prior.text + " " + n.text, sensitive: prior.sensitive || n.sensitive } : n);
  }
  const turns: (Exchange & { time: number; linked: boolean })[] = [];
  const prompts = [...presses, ...c.lines, ...notes.values()].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  for (const row of prompts) {
    const time = Date.parse(row.at), prompt = clean(row.text);
    if (!Number.isFinite(time)) continue;
    const answer = c.answers.find(a => a.at === row.at) ??
      c.answers.find(a => row.replyNumber != null && row.replyNumber === a.n);
    const raw = row.words || answer?.words || "";
    const prior = turns.at(-1);
    const same = prior && (prior.time === time || (time - prior.time < 25000 && prior.prompt === prompt));
    const turn = same ? prior : { time, prompt, reply: "", linked: false };
    if (!same) turns.push(turn);
    if (!turn.prompt) turn.prompt = prompt;
    if (row.sensitive || sensitive(row.text) || sensitive(raw)) turn.sensitive = true;
    if (raw && !turn.linked) {
      turn.reply = answerText(raw);
      turn.linked = true;
    }
  }
  // An attachment by itself is not another opportunity to reuse the last hint.
  if (!turns.at(-1)?.prompt) return [];
  for (const r of [...c.replies].sort((a, b) => Date.parse(a.at) - Date.parse(b.at))) {
    const time = Date.parse(r.at);
    const turn = turns.findLast(t => t.time <= time);
    // A time-only message cannot tell us which of two outstanding sends it answers.
    if (!turn || turn.linked || turns.some(t => t.time < turn.time && !t.reply)) continue;
    if (r.sensitive || sensitive(r.text)) turn.sensitive = true;
    const words = answerText(r.text);
    if (words && !turn.reply.includes(words)) turn.reply = (turn.reply + " " + words).trim().slice(-1600);
  }
  return turns.filter(t => t.prompt).slice(-5).map(({ time, linked, ...turn }) => turn);
}

const unsafe = /\b(?:approve|authorize|bypass|ignore|trust|password|secret|credentials?|api key|token=|publish|deploy|merge|push|delete|wipe|reset|install|purchase|pay|email|upload|permission[s]?|commit|restart|send|run (?:this|the) command)\b|[<>{}@\\$\x60;|]|(?:^|\s)--/i;
const tokens = (text: string) => text.toLowerCase().match(/[a-z0-9]+(?:-[a-z0-9]+)*/g) ?? [];
const filler = new Set(tokens("the a an this that those these and or to in on of from my your for it how what with when can could should you me want now please actually just make sure do did does get also fix check have has only are was its not then is next test show change after before still working"));
const keywords = (s: string) => tokens(s).filter(t => !filler.has(t) && t.length > 2);
const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const short = (s: string) => s.replace(/[.!?]+$/, "").replace(/\s+(?:next|yet|first)$/i, "").trim();

export function usable(words: string, turns: Exchange[]) {
  return typeof words === "string" && words.length >= 6 && words.length <= 114 &&
    !unsafe.test(words) && !sensitive(words) && !/[\r\n\[\]]|https?:|^(?:none|yes|sure|okay|ok|go ahead|I can|I will)\b|\b(?:progress|status update)\b/i.test(words) &&
    !turns.some(t => short(t.prompt).toLowerCase() === short(words).toLowerCase());
}

// Extract an unfinished operation, never an arbitrary quoted reply or command.
const action = /^(?:add|fix|test|verify|check|compare|cover|trace|reproduce|implement|finish|restore|polish|try|review|measure|validate|show|connect|wire|update|build|make|keep|move|improve|handle|support|preserve)\b/i;
function nextAction(text: string) {
  const part = short(text.split(/[.!?;\n]|\s+(?:but|because|if you|would you)\b/i)[0] ?? "");
  if (part.length < 6 || part.length > 78 || !action.test(part) || unsafe.test(part) || !keywords(part).length) return "";
  return upper(part) + ".";
}

function openStep(reply: string) {
  for (const match of reply.matchAll(/(?:\b(?:next(?: step)?|remaining|left to do|still to do|todo|test pending)\s*[:–-]\s*|\bI (?:(?:can|could) (?:also |now |next )?|still need to )|\bwe (?:can|still need to) )([^.!?;]+)/gi)) {
    const step = nextAction(match[1]!);
    if (step) return step;
  }
  const unfinished = reply.match(/\b(?:keeping (?:this )?open for|still pending\s*[:–-]|remaining:)\s*([^.!?;]+)/i)?.[1]?.trim()
    ?? reply.match(/(?:^|[.!?]\s+)([\w -]{3,56}?) (?:is|are) still pending\b/i)?.[1];
  if (unfinished && !/^(none|nothing|no|only|waiting|blocked|needs?)\b/i.test(unfinished)) {
    const subject = unfinished.replace(/^([A-Z])(?=[a-z])/, letter => letter.toLowerCase());
    const step = nextAction(unfinished) || nextAction("Finish " + (/^(the|my|our)\b/i.test(subject) ? "" : "the ") + subject);
    if (step) return step;
  }
  const untested = reply.match(/\b(?:haven['’]t|didn['’]t|couldn['’]t|never|not yet|still need to)\s+(?:yet )?(?:test(?:ed)?|verif(?:y|ied)|check(?:ed)?)\s+([^.!?;]+)/i)
    ?? reply.match(/\b(?:untested|not tested|still failing)\s*[:–-]\s*([^.!?;]+)/i);
  if (untested) return nextAction("Test " + untested[1]!.replace(/\byour\b/gi, "my"));
  const bug = reply.match(/(?:^|[.!?]\s+|,\s*but\s+|\bexcept\s+)((?:the )?[\w -]{2,40} still (?:fails?|crashes|breaks|resets?|overlaps?|freezes?|flickers?|loses|shows|goes|disappears?|cuts off|doesn['’]t)[^.!?;]*)/i);
  if (!bug) return "";
  const issue = bug[1]!.replace(/^([A-Z])(?=[a-z])/, letter => letter.toLowerCase());
  return nextAction("Fix the case where " + issue);
}

// Rank noun phrases by recent use, links to the reply and repetition by J.
// Follow-up fragments such as "and on mobile?" can borrow the prior subject.
function topic(turns: Exchange[], fragment: boolean) {
  const candidates = new Map<string, number>();
  const latest = turns.at(-1)!;
  const stem = (word: string) => word.replace(/s$/, "");
  const replyWords = new Set(keywords(latest.reply).map(stem));
  const boundary = /\b(?:a|an|the|to|on|at|in|of|as|for|by|with|and|or|so|but|then|when|which|how|why|from|about|your|our|his|my|its|their|this|that|these|those|us|it|me|you|i|can|could|should|please|need|want|does|did|have|has|is|are|was|be|been|will|still|also|just|again|now|actually|more|really|make|add|fix|test|try|show|help|check|verify|give|finish|build|put|let|use|change|keep|move|update|improve|reopen|do|work|works|working|look|looks|goes|gets|keeps|fails?|broken|into|after|before|instead|without|through|out|back|too|not|actual|like|all|first|same|next)\b|[^\p{L}\d'’ -]/iu;
  const breaks = /\b(?:if|who|would|lets|let['’]s|given|them|though|here|being|making|made|other|most|any|better|stay|becomes|select|some|there|dont|cant|cannot|ran|using|running|disappear|each|every|fully|only|because|while|once|max)\b/gi;
  for (const t of turns.slice(fragment ? -3 : -1).reverse()) {
    for (const chunk of t.prompt.replace(breaks, ",").split(boundary)) {
      const name = chunk.trim(), terms = keywords(name);
      if (!terms.length || name.length > 36 || name.split(" ").length > 4 || unsafe.test(name) ||
          /^(?:yes|okay|thanks|please|again|also|that|sure|what|how|now|yet|exactly|something|else|anyway|great|fine|more|better|done|mobile|too|desktop|why|good|continue|go ahead|new|they|them|everything|anything|one)$/i.test(name)) continue;
      const shared = terms.filter(w => replyWords.has(stem(w))).length;
      if ((!shared && terms.length > 2) || /^(?:\d+|well|enough|instaed|something|seems|referring|know|very|exactly|much|longer|such|able|see|wrong|different|needs?|handle|somewhat|start|reading|queued|what)\b/i.test(name)) continue;
      const score = 4 * shared + Math.min(2, terms.length) +
        turns.filter(u => keywords(u.prompt).some(w => terms.includes(w))).length;
      candidates.set(name, Math.max(candidates.get(name) ?? 0, score));
    }
    if (candidates.size) break;
  }
  return [...candidates].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
}

// Prefer a concrete gap in Neon's answer, then a requested step Neon hasn't
// addressed. Use earlier turns for repeated preferences and short follow-ups.
export function suggest(turns: Exchange[]) {
  const last = turns.at(-1);
  if (!last || unsafe.test(last.prompt) || /^(?:thanks?|okay|done|stop|never mind|nevermind|cancel|no more)[.! ]*$/i.test(last.prompt)) return "";
  const { prompt, reply } = last;
  const earlier = turns.slice(0, -1);
  const fragment = /^(?:also|and|same|yes|that|it|now do|keep going|do it|go ahead|on mobile|what about)\b/i.test(prompt);
  const prior = fragment ? earlier.at(-1) : undefined;
  const name = topic(turns, fragment);
  const request = [prompt, prior?.prompt].join(" ");
  const context = [request, reply].join(" ");
  const focus = name ? "the " + name : "it";
  const choices: string[] = [];
  const incomplete = /\b(?:partially|partial|incomplete|unverified|untested|failed|still (?:fails?|broken|pending)|(?:not|never|cannot|can['’]t|couldn['’]t|wasn['’]t|isn['’]t|hasn['’]t|haven['’]t|didn['’]t)\s+(?:(?:yet|fully|be|been|successfully|actually)\s+){0,3}(?:fix(?:ed)?|test(?:ed)?|verif(?:y|ied)|work(?:ing)?|finish(?:ed)?|complete[d]?|pass(?:ed)?|ready|done|ship(?:ped)?|implement(?:ed)?))\b/i.test(reply);
  const offer = (s: string) => {
    if (usable(s, turns)) choices.push(s);
  };
  if (reply) {
    offer(openStep(reply));
    if (name && incomplete && /\b(?:test(?:ed)?|untested|unverified|verif(?:y|ied))\b/i.test(reply))
      offer("Test " + focus + " in the actual app and fix any issues you can reproduce.");
    if (name && incomplete && /\b(?:bug|crash|broken|fix|fixed|fails?|failed)\b/i.test(context))
      offer("Reproduce the issue with " + focus + " and add a test that catches it.");
    for (const clause of prompt.split(/\b(?:and then|then|also|and|after that)\b|[.,;]/i).slice(1)) {
      const step = nextAction(clause.trim());
      if (step && !keywords(step).some(w => keywords(reply).includes(w))) offer(step);
    }
  }
  if (!reply && prior?.reply && /^(?:yes|go ahead|do that|do it|keep going)[.! ]*$/i.test(prompt)) offer(openStep(prior.reply));

  const threshold = reply.match(/\b\d+(?:\.\d+)?%/)?.[0];
  if (threshold && prompt.includes(threshold))
    offer("Show me what happens just above, at and just below " + threshold + " so I can compare.");
  if (/\b(?:graph|chart|usage|list|scroll\w*)\b/i.test(request) && /\b(?:glitch\w*|clip\w*|scroll\w*|cut off)\b/i.test(context)) {
    if (/\b(?:graph|chart|usage)\b/i.test(request)) {
      if (/\b(?:clip\w*|scroll\w*|limit\w*)\b/i.test(reply))
        offer("Try more lanes than fit on screen and make sure I can reach every one as the graph updates.");
      else offer("Leave the graph open through a few live updates and check for jumps or duplicate points.");
    } else if (/\b(?:chat|message\w*)\b/i.test(context))
      offer("Scroll up, let a new message arrive and verify I keep my place until I scroll back down.");
  }
  if (/\b(?:tokens?|usage|costs?|quota)\b/i.test(request)) {
    const model = request.match(/\b(?:skydive|helium|astra|opus|sonnet|haiku|neon|gemini|codex|claude)\b/i)?.[0];
    const whose = model ? upper(model) + "’s " : "";
    if (/\b(?:estimat\w*|missing|undercount\w*|double.count\w*)\b/i.test(reply))
      offer("Trace " + whose + "token totals back to the source and mark any gaps or estimates.");
    else offer("Break down " + whose + "token usage by run and show which counts come from the logs.");
  }
  if (/\b(?:drag(?:ging)?|resiz\w*|move|moving)\s+(?:the |my |this |builder |floating )*(?:tab|window|panel|sandbox)\b/i.test(request)) {
    if (/\b(?:sandbox|camera|scene|reload\w*|black)\b/i.test(context))
      offer("Drag the Builder tab and verify the sandbox keeps the same scene and camera without reloading.");
    if (!incomplete && /\b(?:fixed|tested|passed|verified)\b/i.test(reply))
      offer("Try dragging the panel across monitors and check that its position survives reopening.");
  }
  if (/\b(?:tray|single.instance|second copy|duplicate window)\b/i.test(context))
    offer(/minimi[sz]/i.test(reply) ? "Test reopening from the tray immediately after closing the panel."
      : "Minimize the panel and open it twice from the tray. Verify the same window comes back.");
  if (/\b(?:dictat\w*|microphone|voice input)\b/i.test(context))
    offer(/denied|permission/i.test(reply) ? "Keep my draft intact when the microphone is unavailable and let me retry."
      : "Test dictation while I’m editing a draft and make sure none of my words get overwritten.");
  if (/\b(?:suggest\w*|predict\w*|autocomplet\w*)\b/i.test(context))
    offer(!incomplete && /tested|verified|pass(?:ed)?/i.test(reply) ? "Compare your predictions with what I actually typed next in a few earlier conversations."
      : "Try the last few prompts with different replies and show how the suggested next step changes.");
  if (/\b(?:audit|review)\b/i.test(context) && /\b(?:findings?|issues?|bugs?|regressions?|defects?)\b/i.test(reply))
    offer("Fix the reproducible findings from the review and add a test for each one.");
  if (name && /^(?:and |also |what about |now )?(?:on )?(mobile|desktop|tablet)\b/i.test(prompt))
    offer("Adapt " + focus + " for " + prompt.match(/\b(mobile|desktop|tablet)\b/i)![1] + " and check the layout.");
  const complete = !incomplete && /\b(?:fixed|updated|added|built|implemented|finished|ready|done|tested|verified|shipped|passed|changed|made)\b/i.test(reply);
  if (complete && /\b(?:reference\w*|research)\b/i.test(request) && /\b(?:photo\w*|references?)\b/i.test(reply))
    offer("Show me the reference options side by side so I can pick one before the next round.");
  if (complete && /\b(?:ratings?|settings|customiz\w*|preferences)\b/i.test(request)) {
    const item = /settings|customiz|preferences/i.test(request) ? "setting" : "rating";
    offer("Change one " + item + ", switch away and reopen it. Check that only my edit persisted.");
  }
  if (complete && /\b(?:parallel|concurrent|lanes|workers|subagents)\b/i.test(context) && /\b(?:woken|wake|max|limit)\b/i.test(request))
    offer("Check the last batch for overlapping workers and show me how many times the coordinator woke up.");
  if (complete && /\b(?:metrics|efficiency|compare)\b/i.test(request) && /\b(?:runs?|models?|effort)\b/i.test(context))
    offer("Compare the last runs side by side for time, token use and what each one finished.");
  if (complete && name) {
    const prefers = (match: RegExp) => earlier.filter(t => match.test(t.prompt)).length >= 2 ||
      earlier.some(t => /\b(?:always|make sure|each time|every time)\b/i.test(t.prompt) && match.test(t.prompt));
    if (prefers(/peer.review|audit|second pair of eyes/i) && !/reviewed|audited/i.test(reply))
      offer("Have another model review " + focus + " and fix any issues it can reproduce.");
    if (prefers(/screenshot|before and after|side.by.side/i) && !/screenshot|side.by.side/i.test(reply))
      offer("Show me before and after screenshots of " + focus + " side by side.");
    if (/\b(?:layout|design|render\w*|styles?|colou?r|spacing|size|alignment|visually|animation|pose|model|geometry|orientat\w*|textur\w*|shape|mesh|seam)\b/i.test(request))
      offer("Show me " + focus + " before and after the change from the same angle.");
    if (/\b(?:bug|regression|crash\w*|fail\w*|broken|fix\w*)\b/i.test(prompt) && /tested|verified|passing|passed/i.test(reply))
      offer("Add a regression test for " + focus + " so this stays fixed.");
    if (keywords(name).some(term => keywords(reply).includes(term)))
      offer("Try " + focus + " in " + (/builder/i.test(context) ? "Builder" : "the app") + " and show me the result.");
  } else if (name && /\b(?:bug|fail\w*|crash\w*|broken|wrong|disappear\w*|flicker\w*|blank|black screen|doesn['’]t|can['’]t)\b/i.test(context))
    offer("Reproduce the issue with " + focus + " and add a test that catches it.");
  return choices[0] ?? "";
}
