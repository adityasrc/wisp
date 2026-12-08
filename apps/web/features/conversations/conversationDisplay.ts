import type { Conversation } from "../../lib/types";

export function getConversationTitle(conversation: Conversation): string {
    if (conversation.partner) {
        return conversation.partner.username;
    }
    return "Unknown";
}

export function getConversationAvatarUrl(conversation: Conversation): string | null {
    return conversation.partner?.avatarUrl ?? null;
}
