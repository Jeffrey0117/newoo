import type { InfoRequest } from "./requests";
import type { Message } from "./messages";

/** What the conversation box needs to draw one message; never another person's id or e-mail. */
export interface ChatMessage {
  id: string;
  mine: boolean;
  from: "client" | "worker";
  body: string;
  at: string;
}

export function toChatMessages(list: Message[], r: InfoRequest, viewerId: string): ChatMessage[] {
  return list.map((m) => ({
    id: m.id,
    mine: m.sender_id === viewerId,
    from: m.sender_id === r.client_id ? "client" : "worker",
    body: m.body,
    at: m.created_at,
  }));
}
