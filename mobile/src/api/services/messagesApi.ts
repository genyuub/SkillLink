import { get, post } from "../client";
import type { Conversation, Message } from "../types";

/** Backend: routes/messages.js */
export const messagesApi = {
  conversations: () => get<{ conversations: Conversation[]; unreadTotal: number }>("/api/conversations"),
  startConversation: (userId: string) => post<{ id: string }>("/api/conversations", { userId }),
  messages: (id: string, after = 0) => get<{ messages: Message[] }>(`/api/conversations/${id}/messages?after=${after}`),
  sendMessage: (id: string, body: string) => post<{ message: Message }>(`/api/conversations/${id}/messages`, { body }),
};
