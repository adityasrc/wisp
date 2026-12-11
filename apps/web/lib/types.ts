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
    expiresAt: string | null;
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
    unreadCount: number;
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

export interface OutgoingRequest {
    id: string;
    receiver: { id: string; username: string };
}

export interface UserProfile extends ChatSender {
    bio: string | null;
}

export interface PublicProfile extends UserProfile {
    relationship: "self" | "connected" | "incoming" | "outgoing" | "none";
}
