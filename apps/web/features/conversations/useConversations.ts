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

    // move conversation to top and update its snippet when a new message arrives
    const updateLastMessage = useCallback((conversationId: string, lastMessage: LastMessagePreview) => {
        setConversations((prev) => {
            const target = prev.find((c) => c.id === conversationId);
            if (!target) return prev;

            const updated = { ...target, lastMessage, lastActivityAt: lastMessage.createdAt };
            const others = prev.filter((c) => c.id !== conversationId);
            return [updated, ...others];
        });
    }, []);

    return {
        conversations,
        selectedConversation,
        setSelectedConversation,
        fetchConversation,
        updateLastMessage,
    };
}
