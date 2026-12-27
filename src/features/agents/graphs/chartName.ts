import { NO_NAME } from "../cpages/agentchats/rules";
import { askerName } from "../manager";
import { chatLabel, coordLabel, type UsageChat } from "./model";

/** A chart's name for a chat: as the panel names it, else its usage row, else the lanes list. Never a piece of its id. */
export function chartName(id: string, given?: string, u?: UsageChat | null, chat?: Parameters<typeof askerName>[0] | null, priv = false): string {
  if (given) return given;
  if (priv) return chat ? askerName(chat, true) : u?.code || NO_NAME;
  if (u) return u.kind === "coordinator" ? coordLabel(u) : chatLabel(u);
  return chat ? askerName(chat) : /^neon:(.+)$/i.exec(id)?.[1] ?? NO_NAME;
}
