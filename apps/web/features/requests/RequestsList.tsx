import type { IncomingRequest, OutgoingRequest } from "../../lib/types";

interface RequestsListProps {
    requests: IncomingRequest[];
    outgoing: OutgoingRequest[];
    disabled: boolean;
    onAccept: (id: string) => void;
    onReject: (id: string) => void;
}

export function RequestsList({ requests, outgoing, disabled, onAccept, onReject }: RequestsListProps) {
    if (!requests.length && !outgoing.length) return null;
    const actionClass = "rounded border border-neutral-300 px-2 py-1 disabled:opacity-50";

    return (
        <section className="my-4 space-y-2 text-sm">
            {requests.length > 0 && <h2 className="font-semibold">Incoming ({requests.length})</h2>}
            {requests.map(req => (
                <div key={req.id} className="flex flex-wrap items-center gap-2 rounded border border-neutral-200 p-2">
                    <span>@{req.sender.username}</span>
                    <span>{req.message}</span>
                    <button disabled={disabled} className={actionClass} onClick={() => onAccept(req.id)}>Accept</button>
                    <button disabled={disabled} className={actionClass} onClick={() => onReject(req.id)}>Reject</button>
                </div>
            ))}
            {outgoing.length > 0 && <h2 className="font-semibold">Sent ({outgoing.length})</h2>}
            {outgoing.map(req => <p key={req.id}>@{req.receiver.username}</p>)}
        </section>
    );
}
