import { useCallback, useEffect, useRef, useState } from "react";
import { apiClient } from "../../lib/apiClient";
import type { IncomingRequest, OutgoingRequest } from "../../lib/types";

export function useRequests() {
    const [incomingRequests, setIncoming] = useState<IncomingRequest[]>([]);
    const [outgoingRequests, setOutgoing] = useState<OutgoingRequest[]>([]);
    const [busy, setBusy] = useState(false);
    const [requestError, setRequestError] = useState("");
    const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);
    const latestFetch = useRef(0);

    const finishRequest = useCallback(() => {
        if (timeout.current) clearTimeout(timeout.current);
        timeout.current = null;
        setBusy(false);
    }, []);

    useEffect(() => () => {
        if (timeout.current) clearTimeout(timeout.current);
    }, []);

    const fetchRequests = useCallback(async () => {
        const sequence = ++latestFetch.current;
        try {
            const [incoming, outgoing] = await Promise.all([
                apiClient<{ request: IncomingRequest[] }>("/api/v1/requests/incoming"),
                apiClient<{ request: OutgoingRequest[] }>("/api/v1/requests/outgoing"),
            ]);
            if (sequence !== latestFetch.current) return;
            setIncoming(incoming.request);
            setOutgoing(outgoing.request);
            setRequestError("");
        } catch {
            if (sequence === latestFetch.current) setRequestError("Could not refresh chat requests.");
        }
    }, []);

    function sendRequestAction(socket: WebSocket | null, type: string, payload: object) {
        if (timeout.current) return;
        if (socket?.readyState !== WebSocket.OPEN) {
            setRequestError("Reconnect to manage requests.");
            return;
        }
        try {
            socket.send(JSON.stringify({ type, payload }));
            setRequestError("");
            setBusy(true);
            timeout.current = setTimeout(async () => {
                finishRequest();
                await fetchRequests();
                setRequestError("Confirmation timed out. Check the request list before retrying.");
            }, 8000);
        } catch {
            setRequestError("Could not send the request. Please try again.");
        }
    }

    async function syncRequests() {
        await fetchRequests();
        finishRequest();
    }

    return { incomingRequests, outgoingRequests, busy, requestError, fetchRequests, finishRequest, sendRequestAction, syncRequests };
}
