import { useState, useCallback, useRef } from "react";
import { apiClient } from "../../lib/apiClient";
import type { ChatMessage, ChatSender } from "../../lib/types";
import { getQueuedMessages, removeQueuedMessage, saveQueuedMessage } from "../../lib/outboxStorage";

export function useMessages() {
    const [messagesByChat, setMessagesByChat] = useState<Record<string, ChatMessage[]>>({});
    // a live message can arrive before we have loaded the chat history
    const fetchedChatsRef = useRef<Set<string>>(new Set());
    const [messageText, setMessageText] = useState<string>("");
    const [loadingChatId, setLoadingChatId] = useState<string | null>(null);

    const [hasMoreChat, setHasMoreChat] = useState<Record<string, boolean>>({});
    const [loadingMoreChat, setLoadingMoreChat] = useState<string | null>(null);
    const isFlushingRef = useRef<boolean>(false);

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
            setMessagesByChat((prev) => {
                const existingList = prev[conversationId] ?? [];
                const confirmedClientIds = new Set(
                    history.map((m) => m.clientMessageId).filter(Boolean)
                );

                // keep local sending drafts unless server history already saved them
                const pendingDrafts = existingList.filter((msg) => {
                    const isSending = msg.status === "sending";
                    const alreadySaved = confirmedClientIds.has(msg.id);
                    return isSending && !alreadySaved;
                });

                const mergedList: ChatMessage[] = [...history, ...pendingDrafts];
                return { ...prev, [conversationId]: mergedList };
            });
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

        saveQueuedMessage(optimisticMsg).catch((e) => {
            console.error("Unable to save in outbox: ", e);
        });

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
        if (newMsg.tempId) {
            removeQueuedMessage(newMsg.tempId).catch((e) => {
                console.error("Unable to remove from outbox: ", e);
            });
        }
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

    const hydrateOutbox = useCallback(async (userId: string) => {
        try {
            const queued = await getQueuedMessages(userId);
            if (queued.length === 0) {
                return;
            }

            setMessagesByChat((prev) => {
                const nextState = { ...prev };

                for (const draft of queued) {
                    const chatId = draft.conversationId;
                    const existingList = nextState[chatId] ?? [];
                    const alreadyInChat = existingList.some((m) => {
                        return m.id === draft.id || m.tempId === draft.id || m.clientMessageId === draft.id;
                    });

                    if (!alreadyInChat) {
                        const updatedList: ChatMessage[] = [...existingList, draft];
                        nextState[chatId] = updatedList;
                    }
                }

                return nextState;
            });
        } catch (err) {
            console.error("Failed to hydrate outbox", err);
        }
    }, []);

    const flushOutbox = useCallback(async (userId: string, socket: WebSocket | null) => {
        if (!socket || socket.readyState !== WebSocket.OPEN) {
            return;
        }
        // lock prevents two rapid socket opens from flushing the same queue in parallel
        if (isFlushingRef.current) {
            return;
        }

        isFlushingRef.current = true;
        try {
            const queued = await getQueuedMessages(userId);
            for (const draft of queued) {
                if (socket.readyState !== WebSocket.OPEN) {
                    break;
                }
                dispatchMessage(draft.conversationId, draft.content, draft.id, socket);
            }
        } catch (err) {
            console.error("Failed to flush outbox", err);
        } finally {
            isFlushingRef.current = false;
        }
    }, [dispatchMessage]);

    return {
        messagesByChat,
        messageText,
        setMessageText,
        fetchMessages,
        sendMessage,
        appendMessage,
        hydrateOutbox,
        flushOutbox,
        setMessagesByChat,
        loadingChatId,
        hasMoreChat,
        loadingMoreChat,
        loadOlderMessages,
    };
}
