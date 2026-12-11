import { useState } from "react";
import type { ChatMessage } from "../../lib/types";
import { formatMessageTime } from "../../lib/formatTime";

export interface MessageRowProps {
    message: ChatMessage;
    isGrouped: boolean;
    currentUserId?: string;
    now: number;
    onEdit: (messageId: string, content: string) => boolean;
}

export function MessageRow({ message, isGrouped, currentUserId, now, onEdit }: MessageRowProps) {
    const [editText, setEditText] = useState<string | null>(null);
    const isMine = message.senderId === currentUserId;
    const isEdited = message.updatedAt !== message.createdAt;
    const alignment = isMine ? "justify-end" : "justify-start";
    const spacing = isGrouped ? "mt-0.5" : "mt-2.5";
    const pending = message.status === "sending";
    const opacity = pending ? "opacity-60" : "";
    const bubbleStyle = isMine
        ? "rounded-br-sm border-neutral-300 bg-neutral-100"
        : "rounded-bl-sm border-neutral-200 bg-white";
    const editDeadline = Date.parse(message.createdAt) + 15 * 60 * 1000;
    const expiry = message.expiresAt ? Date.parse(message.expiresAt) : Infinity;
    const canEdit = isMine && !pending && now < Math.min(editDeadline, expiry);
    const sensitive = message.lifespan === "SENSITIVE";
    const borderStyle = sensitive ? "border-dashed" : "border-solid";
    let countdown = "";
    if (sensitive && message.expiresAt) {
        const seconds = Math.min(300, Math.max(0, Math.ceil((expiry - now) / 1000)));
        const minutesPart = String(Math.floor(seconds / 60)).padStart(2, "0");
        const secondsPart = String(seconds % 60).padStart(2, "0");
        countdown = minutesPart + ":" + secondsPart;
    }

    function saveEdit(event: React.SubmitEvent) {
        event.preventDefault();
        const content = editText?.trim();
        if (!content || Date.now() >= Math.min(editDeadline, expiry)) return;
        if (onEdit(message.id, content)) setEditText(null);
    }

    return (
        <div className={`flex ${alignment} ${spacing} ${opacity}`}>
            <div className={`max-w-[70%] rounded-2xl border px-3 py-1.5 text-sm text-neutral-900 ${borderStyle} ${bubbleStyle}`}>
                {canEdit && editText !== null ? (
                    <form onSubmit={saveEdit} className="space-y-1">
                        <textarea
                            autoFocus
                            aria-label="Edit message"
                            maxLength={2000}
                            value={editText}
                            onChange={event => setEditText(event.target.value)}
                            className="block w-full rounded border border-neutral-300 bg-white p-1"
                        />
                        <div className="flex justify-end gap-3 text-xs">
                            <button type="button" onClick={() => setEditText(null)}>Cancel</button>
                            <button type="submit" disabled={!editText.trim() || editText.trim() === message.content}>Save</button>
                        </div>
                    </form>
                ) : (
                    <span className="whitespace-pre-wrap break-words">{message.content}</span>
                )}
                <span className="float-right ml-2 mt-1 flex flex-wrap items-center justify-end gap-1 text-[10px] leading-4 text-neutral-600">
                    {sensitive && <span>Sensitive · {countdown}</span>}
                    {isEdited && <span>(edited)</span>}
                    <time dateTime={message.createdAt}>{formatMessageTime(message.createdAt)}</time>
                    {canEdit && editText === null && (
                        <button type="button" className="underline" onClick={() => setEditText(message.content)}>Edit</button>
                    )}
                </span>
            </div>
        </div>
    );
}
