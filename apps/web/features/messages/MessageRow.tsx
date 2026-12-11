import type { ChatMessage } from "../../lib/types";
import { formatMessageTime } from "../../lib/formatTime";

export interface MessageRowProps {
    message: ChatMessage;
    isGrouped: boolean;
    currentUserId?: string;
}

export function MessageRow({ message, isGrouped, currentUserId }: MessageRowProps) {
    const isMine = message.senderId === currentUserId;
    const isEdited = message.updatedAt !== message.createdAt;
    const alignment = isMine ? "justify-end" : "justify-start";
    const spacing = isGrouped ? "mt-0.5" : "mt-2.5";
    const opacity = message.status === "sending" ? "opacity-60" : "";
    const bubbleStyle = isMine
        ? "rounded-br-sm border-amber-200 bg-amber-100"
        : "rounded-bl-sm border-slate-200 bg-white";

    return (
        <div className={`flex ${alignment} ${spacing} ${opacity}`}>
            <div className={`max-w-[70%] rounded-2xl border px-3 py-1.5 text-sm text-slate-900 ${bubbleStyle}`}>
                <span className="whitespace-pre-wrap break-words">{message.content}</span>
                {" "}
                <span className="float-right ml-1.5 mt-1 whitespace-nowrap text-[10px] leading-4 text-slate-600">
                    {isEdited && "(edited) "}
                    <time dateTime={message.createdAt}>{formatMessageTime(message.createdAt)}</time>
                </span>
            </div>
        </div>
    );
}
