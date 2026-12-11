import { useEffect, useRef, useState } from "react";
import { apiClient } from "./apiClient";
import type { ChatMessage, ChatSender } from "./types";

interface UseWebSocketOptions {
    user: ChatSender | null;
    onMessageNew?: (message: ChatMessage) => void;
    onMessageEdited?: (message: ChatMessage) => void;
    onMessageExpired?: (event: { conversationId: string; messageId: string }) => void;
    onRequestsChanged?: () => void;
    onConversationReactivated?: (id: string) => void;
    onRequestAccepted?: () => void;
    onError?: (error: string, tempId?: string) => void;
    onConnected?: () => void;
}

export function useWebSocket(options: UseWebSocketOptions) {
    const userId = options.user?.id;
    const [socket, setSocket] = useState<WebSocket | null>(null);
    const [status, setStatus] = useState<"connecting" | "reconnecting" | "connected" | "disconnected">("connecting");

    // refs avoid stale closures in socket event handlers without reconnecting ws on re-renders
    const handlersRef = useRef(options);
    useEffect(() => {
        handlersRef.current = options;
    });

    // connect to ws only when user is authenticated
    useEffect(() => {
        if (!userId) return;

        let retryCount = 0;
        let isCleanedUp = false;
        let timerId: ReturnType<typeof setTimeout> | null = null;
        let activeWs: WebSocket | null = null;

        function scheduleReconnect() {
            if (isCleanedUp) return;
            setSocket(null);
            setStatus("reconnecting");
            const delay = Math.min(1000 * 2 ** retryCount, 30000);
            retryCount = retryCount + 1;
            timerId = setTimeout(connect, delay);
        }

        async function connect() {
            let token = "";
            try {
                // cross-domain ws deployments cannot rely on http-backend cookies
                const data = await apiClient<{ token: string }>("/api/v1/auth/ws-token");
                token = data.token;
            } catch (err) {
                console.error("Failed to fetch WS token", err);
                scheduleReconnect();
                return;
            }

            if (isCleanedUp) return;

            const baseUrl = process.env.NEXT_PUBLIC_WS_URL || "ws://localhost:5100";
            const separator = baseUrl.includes("?") ? "&" : "?";
            const ws = new WebSocket(`${baseUrl}${separator}token=${encodeURIComponent(token)}`);
            activeWs = ws;

            ws.onopen = () => {
                console.log("WS connected!");
                setSocket(ws);
                retryCount = 0;
                setStatus("connected");
                handlersRef.current.onConnected?.();
            };

            ws.onerror = (err) => {
                console.error("WS error: ", err);
            };

            // dispatch incoming ws events to current callbacks
            ws.onmessage = (e) => {
                try {
                    const data = JSON.parse(e.data);

                    if (data.type === "message:new") {
                        handlersRef.current.onMessageNew?.(data.payload);
                    } else if (data.type === "message:edited") {
                        handlersRef.current.onMessageEdited?.(data.payload);
                    } else if (data.type === "message:expired") {
                        handlersRef.current.onMessageExpired?.(data.payload);
                    } else if (data.type === "conversation:reactivated") {
                        handlersRef.current.onConversationReactivated?.(data.payload.conversationId);
                    } else if (["request:received", "request:sent", "request:rejected"].includes(data.type)) {
                        handlersRef.current.onRequestsChanged?.();
                    } else if (data.type === "request:accepted") {
                        handlersRef.current.onRequestAccepted?.();
                    } else if (data.type === "error") {
                        handlersRef.current.onError?.(data.payload?.message || "Something went wrong", data.payload?.tempId);
                    }
                } catch (err) {
                    console.error("Failed to parse WS message", err);
                }
            };

            ws.onclose = scheduleReconnect;
        }

        connect();

        // cleanup connection on logout or unmount
        return () => {
            isCleanedUp = true;
            if (timerId) {
                clearTimeout(timerId);
            }
            activeWs?.close();
            setStatus("disconnected");
            setSocket(null);
        };
    }, [userId]);

    return { socket, status };
}
