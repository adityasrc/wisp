import { useState, useCallback } from "react";
import { apiClient } from "../../../lib/apiClient";
import { ChatMessage } from "../types";

// export interface ChatMessage {
//     id: string;
//     content: string;
//     createdAt: string;
//     senderId: string;
//     sender: {
//         id: string;
//         username: string;
//         avatarUrl: string | null;
//     }
// }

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
    const sendMessage = useCallback((conversationId: string, socket: WebSocket | null, content: string) => {
        if (!socket || !content.trim()) return;

        socket.send(
            JSON.stringify({
                type: "message:send",
                payload: {
                    conversationId,
                    content: content.trim(),
                },
            })
        );
        // clear input field after sending
        setMessageText("");
    }, []);

    // append new incoming message to currently displayed conversation
    const appendMessage = useCallback((newMsg: any) => {
        setMessages((prev) => [...prev, newMsg]);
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
