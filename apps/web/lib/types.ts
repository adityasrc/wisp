export type ConversationType = "DM" | "GROUP" | "CHANNEL";
export type MessageLifespan = "NORMAL" | "SENSITIVE";
export type AvatarType = "GENERATED" | "UPLOADED";

export interface ChatSender {
    id: string;
    username: string;
    avatarType: AvatarType;
    avatarUrl: string | null;
}

export interface ChatMessage {
    id: string;
    conversationId: string;
    senderId: string;
    content: string;
    createdAt: string;
    updatedAt: string;
    lifespan: MessageLifespan;
    expiresAt: string | null;
    sender: ChatSender;
    clientMessageId?: string | null;
    tempId?: string;
    status?: "sending" | "sent";
}

export interface LastMessagePreview {
    id: string;
    content: string;
    createdAt: string;
    senderId: string;
}

export interface Conversation {
    id: string;
    type: ConversationType;
    lastActivityAt: string;
    isDormant: boolean;
    partner: ChatSender | null;
    lastMessage: LastMessagePreview | null;
}

export interface IncomingRequest {
    id: string;
    message?: string | null;
    createdAt: string;
    sender: {
        id: string;
        username: string;
    };
}
