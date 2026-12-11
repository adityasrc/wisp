import { useState, useCallback, useRef, useEffect } from "react";
import { apiClient } from "../../lib/apiClient";
import type { ChatMessage, ChatSender, MessageLifespan } from "../../lib/types";
import { getQueuedMessages, removeQueuedMessage, saveQueuedMessage } from "../../lib/outboxStorage";
import { mergeMessages } from "./mergeMessages";

export function useMessages() {
    const [messagesByChat, setMessagesByChat] = useState<Record<string, ChatMessage[]>>({});
    // a live message can arrive before we have loaded the chat history
    const fetchedChatsRef = useRef<Set<string>>(new Set());
    const latestHistoryTime = useRef(new Map<string, number>());
    const [draftsByChat, setDraftsByChat] = useState<Record<string, string>>({});
    const [loadingChatId, setLoadingChatId] = useState<string | null>(null);

    const [hasMoreChat, setHasMoreChat] = useState<Record<string, boolean>>({});
    const [loadingMoreChat, setLoadingMoreChat] = useState<string | null>(null);
    const isFlushingRef = useRef<boolean>(false);

    function updateDraft(conversationId: string, text: string) {
        setDraftsByChat((prev) => ({ ...prev, [conversationId]: text }));
    }

    function invalidateHistory() {
        fetchedChatsRef.current = new Set();
    }

    const fetchMessages = useCallback(async (conversationId: string) => {
        const cache = fetchedChatsRef.current;
        if (cache.has(conversationId)) return;

        try {
            setLoadingChatId(conversationId);
            const endpoint = `/api/v1/conversations/${conversationId}/messages`;
            const previousTime = latestHistoryTime.current.get(conversationId);
            const history: ChatMessage[] = [];
            let url = endpoint;
            let hasMore = false;

            // a long disconnect can leave more than one page between cached and new messages
            while (true) {
                const data = await apiClient<{ messages: ChatMessage[] }>(url);
                if (cache !== fetchedChatsRef.current) return;

                history.push(...data.messages);
                const oldest = data.messages.at(-1);
                hasMore = data.messages.length === 20;
                if (!oldest || !hasMore || previousTime === undefined) break;
                if (Date.parse(oldest.createdAt) < previousTime) break;
                url = endpoint + "?cursor=" + oldest.id;
            }

            const newest = history[0];
            const newestTime = newest ? Date.parse(newest.createdAt) : 0;
            latestHistoryTime.current.set(conversationId, newestTime);
            setHasMoreChat((prev) => {
                if (previousTime !== undefined && hasMore) return prev;
                return { ...prev, [conversationId]: hasMore };
            });
            cache.add(conversationId);
            setMessagesByChat((prev) => ({
                ...prev,
                [conversationId]: mergeMessages(prev[conversationId] ?? [], history),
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

    const dispatchMessage = useCallback((message: ChatMessage, socket: WebSocket | null) => {
        if (!socket || socket.readyState !== WebSocket.OPEN) return;
        socket.send(JSON.stringify({
            type: "message:send",
            payload: {
                conversationId: message.conversationId,
                content: message.content,
                tempId: message.id,
                lifespan: message.lifespan ?? "NORMAL",
                expiresAt: message.expiresAt ?? undefined,
            },
        }));
    }, []);

    const sendMessage = useCallback((conversationId: string, socket: WebSocket | null, content: string, currentUser: ChatSender, lifespan: MessageLifespan) => {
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
            lifespan,
            expiresAt: lifespan === "SENSITIVE" ? new Date(Date.parse(now) + 5 * 60 * 1000).toISOString() : null,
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

        updateDraft(conversationId, "");
        dispatchMessage(optimisticMsg, socket);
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
            return { ...prev, [chatId]: mergeMessages(currentList, [newMsg]) };
        });
    }, []);

    function applyMessageEdit(message: ChatMessage) {
        setMessagesByChat((prev) => {
            const messages = prev[message.conversationId];
            if (!messages?.some(item => item.id === message.id)) return prev;
            return { ...prev, [message.conversationId]: mergeMessages(messages, [message]) };
        });
    }

    function removeMessage(conversationId: string, messageId: string) {
        setMessagesByChat((prev) => {
            const messages = prev[conversationId];
            if (!messages) return prev;
            return { ...prev, [conversationId]: messages.filter(item => item.id !== messageId) };
        });
    }

    useEffect(() => {
        const timed = Object.values(messagesByChat).flat().filter(message => message.expiresAt);
        if (timed.length === 0) return;
        let earliest = Infinity;
        for (const message of timed) {
            earliest = Math.min(earliest, Date.parse(message.expiresAt!));
        }
        // offline tabs still need to discard queued content at its original deadline
        const timer = setTimeout(() => {
            const now = Date.now();
            for (const message of timed) {
                if (Date.parse(message.expiresAt!) > now) continue;
                removeMessage(message.conversationId, message.id);
                if (message.status === "sending") {
                    removeQueuedMessage(message.id).catch(err => console.error("Outbox cleanup failed", err));
                }
            }
        }, Math.max(0, earliest - Date.now()));
        return () => clearTimeout(timer);
    }, [messagesByChat]);

    function rejectQueuedMessage(tempId: string) {
        removeQueuedMessage(tempId).catch((err) => console.error("Unable to remove rejected message", err));
        setMessagesByChat((prev) => {
            const next = { ...prev };
            for (const [chatId, messages] of Object.entries(prev)) {
                next[chatId] = messages.filter((message) => message.id !== tempId || message.status !== "sending");
            }
            return next;
        });
    }

    const loadOlderMessages = useCallback(async (conversationId: string) => {
        const currentList = messagesByChat[conversationId] ?? [];
        const oldestMsg = currentList.find((message) => message.status !== "sending");

        if (loadingMoreChat === conversationId || hasMoreChat[conversationId] === false || !oldestMsg) {
            return;
        }

        try {
            setLoadingMoreChat(conversationId);

            const data = await apiClient<{ messages: ChatMessage[] }>(`/api/v1/conversations/${conversationId}/messages?cursor=${oldestMsg.id}`);
            const olderHistory = data.messages;

            setHasMoreChat((prev) => {
                return { ...prev, [conversationId]: olderHistory.length === 20 };
            });

            setMessagesByChat((prev) => {
                const existing = prev[conversationId] ?? [];
                const updatedList: ChatMessage[] = mergeMessages(existing, olderHistory);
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
                dispatchMessage(draft, socket);
            }
        } catch (err) {
            console.error("Failed to flush outbox", err);
        } finally {
            isFlushingRef.current = false;
        }
    }, [dispatchMessage]);

    return {
        messagesByChat,
        draftsByChat,
        updateDraft,
        rejectQueuedMessage,
        invalidateHistory,
        fetchMessages,
        sendMessage,
        appendMessage,
        applyMessageEdit,
        removeMessage,
        hydrateOutbox,
        flushOutbox,
        setMessagesByChat,
        loadingChatId,
        hasMoreChat,
        loadingMoreChat,
        loadOlderMessages,
    };
}
