import { useEffect, useRef, useState } from "react";
import type { ChatMessage, ChatSender, IncomingRequest } from "./types";

interface UseWebSocketOptions {
    user: ChatSender | null;
    onMessageNew?: (message: ChatMessage) => void;
    onRequestReceived?: (request: IncomingRequest) => void;
    onRequestAccepted?: () => void;
    onError?: (error: string) => void;
    onReconnect?: () => void;
}

export function useWebSocket({
    user,
    onMessageNew,
    onRequestReceived,
    onRequestAccepted,
    onError,
    onReconnect,
}: UseWebSocketOptions) {
    const [socket, setSocket] = useState<WebSocket | null>(null);
    const [status, setStatus] = useState<"connecting" | "reconnecting" | "connected" | "disconnected">("connecting");

    // refs avoid stale closures in socket event handlers without reconnecting ws on re-renders
    const handlersRef = useRef({
        onMessageNew,
        onRequestReceived,
        onRequestAccepted,
        onError,
        onReconnect,
    });

    // keep callbacks fresh on every render
    useEffect(() => {
        handlersRef.current = {
            onMessageNew,
            onRequestReceived,
            onRequestAccepted,
            onError,
            onReconnect,
        };
    });

    // connect to ws only when user is authenticated
    useEffect(() => {
        if (!user) return;

        let retryCount = 0;
        let isCleanedUp = false;
        let timerId: ReturnType<typeof setTimeout> | null = null;
        let activeWs: WebSocket | null = null;
        let hasConnectedBefore: boolean = false;

        function connect() {
            const ws = new WebSocket("ws://localhost:5100");
            activeWs = ws;

            ws.onopen = () => {
                console.log("WS connected!");
                setSocket(ws);
                retryCount = 0;
                setStatus("connected");
                if (hasConnectedBefore) {
                    handlersRef.current.onReconnect?.();
                } else {
                    hasConnectedBefore = true;
                }
            };

            ws.onerror = (err) => {
                console.error("WS error: ", err);
            };

            // dispatch incoming ws events to current callbacks
            ws.onmessage = (e) => {
                try {
                    const data = JSON.parse(e.data);
                    console.log("WS message received", data);

                    if (data.type === "message:new") {
                        handlersRef.current.onMessageNew?.(data.payload);
                    } else if (data.type === "request:received") {
                        handlersRef.current.onRequestReceived?.(data.payload);
                    } else if (data.type === "request:accepted") {
                        handlersRef.current.onRequestAccepted?.();
                    } else if (data.type === "error") {
                        handlersRef.current.onError?.(data.payload?.message || "Something went wrong");
                    }
                } catch (err) {
                    console.error("Failed to parse WS message", err);
                }
            };

            ws.onclose = () => {
                if (isCleanedUp) return;
                setSocket(null);
                setStatus("reconnecting");
                const delay = Math.min(1000 * 2 ** retryCount, 30000);
                retryCount = retryCount + 1;
                timerId = setTimeout(connect, delay);
            };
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
    }, [user]);

    return { socket, status };
}
