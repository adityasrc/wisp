import { useState, useCallback, useRef } from "react";
import { apiClient } from "../../lib/apiClient";
import type { Conversation, LastMessagePreview } from "../../lib/types";

export function useConversations() {
    const [conversations, setConversations] = useState<Conversation[]>([]);
    const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(null);

    const fetching = useRef(false);
    const latestFetch = useRef(0);

    // load conversations list for sidebar
    const fetchConversation = useCallback(async () => {
        const sequence = ++latestFetch.current;
        fetching.current = true;
        try {
            const data = await apiClient<{ conversations: Conversation[] }>("/api/v1/conversations");
            if (sequence !== latestFetch.current) return;
            setConversations(data.conversations || []);
        } catch (err) {
            console.error("Failed to fetch conversations", err);
        } finally {
            if (sequence === latestFetch.current) fetching.current = false;
        }
    }, []);

    // move conversation to top and update its snippet when a new message arrives
    const updateLastMessage = useCallback((conversationId: string, lastMessage: LastMessagePreview, unread: boolean) => {
        // a list snapshot taken before this event could overwrite its unread count
        if (fetching.current) void fetchConversation();
        setConversations((prev) => {
            const target = prev.find((c) => c.id === conversationId);
            if (!target) return prev;

            if (target.lastMessage?.id === lastMessage.id) return prev;
            const unreadCount = target.unreadCount + (unread ? 1 : 0);
            if (Date.parse(lastMessage.createdAt) < Date.parse(target.lastActivityAt) && target.lastMessage) {
                return prev.map(conversation => conversation.id === conversationId ? { ...conversation, unreadCount } : conversation);
            }
            const updated = { ...target, unreadCount, lastMessage, lastActivityAt: lastMessage.createdAt };
            const others = prev.filter((c) => c.id !== conversationId);
            return [updated, ...others];
        });
    }, [fetchConversation]);

    const markRead = useCallback(async (id: string) => {
        await apiClient(`/api/v1/conversations/${id}/read`, { method: "POST" });
        await fetchConversation();
    }, [fetchConversation]);

    function reactivate(id: string) {
        setConversations(prev => prev.map(conversation => {
            if (conversation.id !== id) return conversation;
            return { ...conversation, isDormant: false };
        }));
    }

    function changePreview(conversationId: string, messageId: string, content: string | null) {
        setConversations(prev => prev.map(conversation => {
            const preview = conversation.lastMessage;
            if (conversation.id !== conversationId || preview?.id !== messageId) return conversation;
            const lastMessage = content === null ? null : { ...preview, content };
            return { ...conversation, lastMessage };
        }));
    }

    return {
        conversations,
        selectedConversation,
        setSelectedConversation,
        fetchConversation,
        updateLastMessage,
        changePreview,
        reactivate,
        markRead,
    };
}
