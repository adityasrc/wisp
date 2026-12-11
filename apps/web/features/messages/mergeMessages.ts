import type { ChatMessage } from "../../lib/types";

export function mergeMessages(existing: ChatMessage[], incoming: ChatMessage[]): ChatMessage[] {
    const byId = new Map<string, ChatMessage>();
    const confirmedDrafts = new Set<string>();
    for (const message of [...existing, ...incoming]) {
        const previous = byId.get(message.id);
        if (previous && Date.parse(previous.updatedAt) > Date.parse(message.updatedAt)) {
            continue;
        }
        byId.set(message.id, message);
        const clientId = message.clientMessageId ?? message.tempId;
        if (clientId && message.status !== "sending") {
            confirmedDrafts.add(message.senderId + "/" + clientId);
        }
    }

    const now = Date.now();
    const messages = Array.from(byId.values()).filter((message) => {
        if (message.expiresAt && Date.parse(message.expiresAt) <= now) return false;
        const draftKey = message.senderId + "/" + message.id;
        return message.status !== "sending" || !confirmedDrafts.has(draftKey);
    });
    return messages.sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
}
