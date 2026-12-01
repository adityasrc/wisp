import type { Conversation } from "../messages/types";


export function getConversationTitle(convo: Conversation): string {
    if (convo.partner) {
        return convo.partner.username;
    }

    return "Unknown";
}

export function getConversationAvatarUrl(convo: Conversation): string | null {
    // use ?? when you only want a fallback for null / undefined (missing data).
    return convo.partner?.avatarUrl ?? null;
}