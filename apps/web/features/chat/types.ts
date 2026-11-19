export interface ChatMessage {
    id: string;
    content: string;
    createdAt: string;
    senderId: string;
    sender: {
        id: string;
        username: string;
        avatarUrl: string | null;
    };
}

export interface Conversation {
    id: string;
    partner: {
        id: string;
        username: string;
        avatarUrl?: string | null;
    } | null;
    lastMessage?: {
        id?: string;
        content: string;
    } | null;
    lastActivityAt?: string;
}