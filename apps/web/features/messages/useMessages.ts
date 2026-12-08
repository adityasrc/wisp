import { useState, useCallback, useRef } from "react";
import { apiClient } from "../../lib/apiClient";
import type { ChatMessage, ChatSender } from "../../lib/types";

export function useMessages() {
    const [messagesByChat, setMessagesByChat] = useState<Record<string, ChatMessage[]>>({});
    // a live message can arrive before we have loaded the chat history
    const fetchedChatsRef = useRef<Set<string>>(new Set());
    const [messageText, setMessageText] = useState<string>("");
    const [loadingChatId, setLoadingChatId] = useState<string | null>(null);

    const [hasMoreChat, setHasMoreChat] = useState<Record<string, boolean>>({});
    const [loadingMoreChat, setLoadingMoreChat] = useState<string | null>(null);
    const fetchMessages = useCallback(async (conversationId: string, force = false) => {
        if (fetchedChatsRef.current.has(conversationId) && !force) {
            return;
        }
        try {
            setLoadingChatId(conversationId);
            const data = await apiClient<{ messages: ChatMessage[] }>(`/api/v1/conversations/${conversationId}/messages`);
            // the server sends the newest messages first
            const history = (data.messages || []).reverse();
            setHasMoreChat((prev) => {
                return { ...prev, [conversationId]: history.length === 20 };
            });

            fetchedChatsRef.current.add(conversationId);
            setMessagesByChat((prev) => ({
                ...prev,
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
            });
        }
    }, []);

    const dispatchMessage = useCallback((conversationId: string, content: string, tempId: string, socket: WebSocket | null) => {
        if (!socket || socket.readyState !== WebSocket.OPEN) {
            return;
        }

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
    }, []);

    const sendMessage = useCallback((conversationId: string, socket: WebSocket | null, content: string, currentUser: ChatSender) => {
        if (!content) return;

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
            const updatedList: ChatMessage[] = [...currentList, optimisticMsg];
            return { ...prev, [conversationId]: updatedList };
        });

        setMessageText("");
        dispatchMessage(conversationId, content, tempId, socket);
    }, [dispatchMessage]);

    const appendMessage = useCallback((newMsg: ChatMessage) => {
        const chatId = newMsg.conversationId;
        setMessagesByChat((prev) => {
            const currentList = prev[chatId] ?? [];
            const hasTemp = newMsg.tempId && currentList.some((m) => m.id === newMsg.tempId);
            if (hasTemp) {
                const updatedList: ChatMessage[] = currentList.map((message) => {
                    if (message.id === newMsg.tempId) {
                        return newMsg;
                    }
                    return message;
                });
                return { ...prev, [chatId]: updatedList };
            }
            if (currentList.some((m) => m.id === newMsg.id)) {
                return prev;
            }
            const updatedList: ChatMessage[] = [...currentList, newMsg];
            return { ...prev, [chatId]: updatedList };
        });
    }, []);

    const loadOlderMessages = useCallback(async (conversationId: string) => {
        const currentList = messagesByChat[conversationId] ?? [];
        const oldestMsg = currentList[0];

        if (loadingMoreChat === conversationId || hasMoreChat[conversationId] === false || !oldestMsg) {
            return;
        }

        try {
            setLoadingMoreChat(conversationId);

            const data = await apiClient<{ messages: ChatMessage[] }>(`/api/v1/conversations/${conversationId}/messages?cursor=${oldestMsg.id}`);
            const olderHistory = (data.messages || []).reverse();

            setHasMoreChat((prev) => {
                return { ...prev, [conversationId]: olderHistory.length === 20 };
            });

            setMessagesByChat((prev) => {
                const existing = prev[conversationId] ?? [];
                const updatedList: ChatMessage[] = [...olderHistory, ...existing];
                return { ...prev, [conversationId]: updatedList };
            });
        } catch (err) {
            console.error("Failed to load older messages", err);
        } finally {
            setLoadingMoreChat((prev) => {
                if (prev === conversationId) {
                    return null;
                }
                return prev;
            });
        }

    }, [messagesByChat, hasMoreChat, loadingMoreChat]);

    return {
        messagesByChat,
        messageText,
        setMessageText,
        fetchMessages,
        sendMessage,
        appendMessage,
        setMessagesByChat,
        loadingChatId,
        hasMoreChat,
        loadingMoreChat,
        loadOlderMessages,
    };
}
