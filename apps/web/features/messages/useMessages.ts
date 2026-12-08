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

    const [hasMoreChat, setHasMoreChat] = useState<Record<string, boolean>>({});
    const [loadingMoreChat, setLoadingMoreChat] = useState<string | null>(null);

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
            setHasMoreChat((prev) => {
                return { ...prev, [conversationId]: history.length === 20 };
            })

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
            });
        }
    }, []);

    // shared helper so send and retry use the exact same ws dispatch and failure timer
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

        // flip status to failed if server does not confirm with message:new within 8s
        setTimeout(() => {
            setMessagesByChat((prev) => {
                const currentList = prev[conversationId] ?? [];
                const stillSending = currentList.some((m) => m.id === tempId && m.status === "sending");
                if (!stillSending) return prev;

                const updatedList: ChatMessage[] = currentList.map((m) =>
                    m.id === tempId ? { ...m, status: "failed" } : m
                );
                return { ...prev, [conversationId]: updatedList };
            });
        }, 8000);
    }, []);

    // send message over websocket to be saved and broadcasted by ws-backend
    const sendMessage = useCallback((conversationId: string, socket: WebSocket | null, content: string, currentUser: ChatSender) => {
        if (!content) return;

        const tempId = crypto.randomUUID();
        const now = new Date().toISOString();
        const isConnected = socket !== null && socket.readyState === WebSocket.OPEN;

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
            status: isConnected ? "sending" : "failed",
        };

        setMessagesByChat((prev) => {
            const currentList = prev[conversationId] ?? [];
            const updatedList: ChatMessage[] = [...currentList, optimisticMsg];
            return { ...prev, [conversationId]: updatedList };
        });

        setMessageText("");
        dispatchMessage(conversationId, content, tempId, socket);
    }, [dispatchMessage]);

    // resend a failed message reusing its tempId so confirmation still swaps cleanly
    const retryMessage = useCallback((failedMsg: ChatMessage, socket: WebSocket | null) => {
        if (!socket || socket.readyState !== WebSocket.OPEN) {
            return;
        }

        setMessagesByChat((prev) => {
            const currentList = prev[failedMsg.conversationId] ?? [];
            const updatedList: ChatMessage[] = currentList.map((m) =>
                m.id === failedMsg.id ? { ...m, status: "sending" } : m
            );
            return { ...prev, [failedMsg.conversationId]: updatedList };
        });

        dispatchMessage(failedMsg.conversationId, failedMsg.content, failedMsg.id, socket);
    }, [dispatchMessage]);

    // store incoming message in its conversation locker and swap temp message if confirmed
    const appendMessage = useCallback((newMsg: ChatMessage) => {
        const chatId = newMsg.conversationId;
        setMessagesByChat((prev) => {
            const currentList = prev[chatId] ?? [];
            const hasTemp = newMsg.tempId && currentList.some((m) => m.id === newMsg.tempId);
            if (hasTemp) {
                const updatedList: ChatMessage[] = currentList.map((m) =>
                    m.id === newMsg.tempId ? newMsg : m
                );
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


    }, [messagesByChat, hasMoreChat, loadingMoreChat])

    return {
        messagesByChat,
        messageText,
        setMessageText,
        fetchMessages,
        sendMessage,
        retryMessage,
        appendMessage,
        setMessagesByChat,
        loadingChatId,
        hasMoreChat,
        loadingMoreChat,
        loadOlderMessages,
    };
}
