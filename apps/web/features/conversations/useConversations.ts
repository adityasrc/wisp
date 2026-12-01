import { useState, useCallback } from "react";
import { apiClient } from "../../lib/apiClient";
import type { Conversation, LastMessagePreview } from "../messages/types";

export function useConversations() {
    const [conversations, setConversations] = useState<Conversation[]>([]);
    const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(null);

    // load conversations list for sidebar
    const fetchConversation = useCallback(async () => {
        try {
            const data = await apiClient<{ conversations: Conversation[] }>("/api/v1/conversations");
            setConversations(data.conversations || []);
        } catch (err) {
            console.error("Failed to fetch conversations", err);
        }
    }, []);

    // update message preview snippet in sidebar when new message arrives
    const updateLastMessage = useCallback((conversationId: string, lastMessage: LastMessagePreview) => {
        setConversations((prev) =>
            prev.map((convo) =>
                convo.id === conversationId
                    ? { ...convo, lastMessage, lastActivityAt: lastMessage.createdAt }
                    : convo
            )
        );
    }, []);

    return {
        conversations,
        selectedConversation,
        setSelectedConversation,
        fetchConversation,
        updateLastMessage,
    };
}
