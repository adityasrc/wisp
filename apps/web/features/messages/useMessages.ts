import { useState, useCallback } from "react";
import { apiClient } from "../../lib/apiClient";
import type { ChatMessage, ChatSender } from "./types";


export function useMessages() {
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [messageText, setMessageText] = useState<string>("");

    // fetch message history for the selected conversation
    const fetchMessages = useCallback(async (conversationId: string) => {
        try {
            const data = await apiClient(`/api/v1/conversations/${conversationId}/messages`);
            // backend returns desc, reverse for chrono order
            setMessages((data.messages || []).reverse());
        } catch (err) {
            console.error("Failed to fetch messages", err);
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

        setMessages((prev) => [...prev, optimisticMsg]);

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

    // append new incoming message to currently displayed conversation
    const appendMessage = useCallback((newMsg: ChatMessage) => {
        setMessages((prev) => {
            const hasTemp = newMsg.tempId && prev.some((m) => m.id === newMsg.tempId);
            if (hasTemp) {
                return prev.map((m) => (m.id === newMsg.tempId ? newMsg : m));
            }
            return [...prev, newMsg];
        });
    }, []);

    return {
        messages,
        messageText,
        setMessageText,
        fetchMessages,
        sendMessage,
        appendMessage,
        setMessages,
    };
}
