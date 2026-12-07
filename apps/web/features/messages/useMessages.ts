import { useState, useCallback, useRef } from "react";
import { apiClient } from "../../lib/apiClient";
import type { ChatMessage, ChatSender } from "./types";


export function useMessages() {
    // store messages in a map by conversationId so switching chats is instant and avoids stale flashes
    const [messagesByChat, setMessagesByChat] = useState<Record<string, ChatMessage[]>>({});
    // track which chats already loaded full history so background ws messages don't skip history fetch
    const fetchedChatsRef = useRef<Set<string>>(new Set());
    const [messageText, setMessageText] = useState<string>("");
    const [loadingChatId, setLoadingChatId] = useState<string | null>(null);

    // fetch message history for the selected conversation
    const fetchMessages = useCallback(async (conversationId: string) => {
        if (fetchedChatsRef.current.has(conversationId)) {
            return;
        }
        try {
            setLoadingChatId(conversationId);
            const data = await apiClient<{ messages: ChatMessage[] }>(`/api/v1/conversations/${conversationId}/messages`);
            // backend returns desc, reverse for chrono order
            const history = (data.messages || []).reverse();
            fetchedChatsRef.current.add(conversationId);
            setMessagesByChat((prev) => ({
                ...prev,
                // square brackets use the variable's value as the object key instead of literal "conversationId"
                [conversationId]: history,
            }));
        } catch (err) {
            console.error("Failed to fetch messages", err);
        } finally {
            setLoadingChatId((prev) => {
                if (prev === conversationId) {
                    return null;
                }
                return prev;
            })
        }
    }, []);

    // send message over websocket to be saved and broadcasted by ws-backend
    const sendMessage = useCallback((conversationId: string, socket: WebSocket | null, content: string, currentUser: ChatSender) => {
        if (!socket || socket.readyState !== WebSocket.OPEN || !content) return;

        const tempId = crypto.randomUUID();
        const now = new Date().toISOString();

        const optimisticMsg: ChatMessage = {
            id: tempId,
            conversationId,
            senderId: currentUser.id,
            content,
            createdAt: now,
            updatedAt: now,
            lifespan: "NORMAL",
            expiresAt: null,
            sender: currentUser,
            status: "sending",
        };

        setMessagesByChat((prev) => {
            const currentList = prev[conversationId] ?? [];
            return {
                ...prev,
                [conversationId]: [...currentList, optimisticMsg],
            };
        });

        socket.send(
            JSON.stringify({
                type: "message:send",
                payload: {
                    conversationId,
                    content,
                    tempId,
                },
            })
        );
        // clear input field after sending
        setMessageText("");
    }, []);

    // store incoming message in its conversation locker and swap temp message if confirmed
    const appendMessage = useCallback((newMsg: ChatMessage) => {
        const chatId = newMsg.conversationId;
        setMessagesByChat((prev) => {
            const currentList = prev[chatId] ?? [];
            const hasTemp = newMsg.tempId && currentList.some((m) => m.id === newMsg.tempId);
            if (hasTemp) {
                return {
                    ...prev,
                    [chatId]: currentList.map((m) => (m.id === newMsg.tempId ? newMsg : m)),
                };
            }
            if (currentList.some((m) => m.id === newMsg.id)) {
                return prev;
            }
            return {
                ...prev,
                [chatId]: [...currentList, newMsg],
            };
        });
    }, []);

    return {
        messagesByChat,
        messageText,
        setMessageText,
        fetchMessages,
        sendMessage,
        appendMessage,
        setMessagesByChat,
        loadingChatId,
    };
}
