import type { ChatMessage } from "../types";
import { formatMessageTime } from "../../../lib/formatTime";

export interface MessageRowProps {
    message: ChatMessage;
}

export function MessageRow({ message }: MessageRowProps) {
    const formattedTime = formatMessageTime(message.createdAt);
    const isEdited = message.updatedAt !== message.createdAt;
    const initial = message.sender.username.charAt(0).toUpperCase() || "U";

    return (
        <div className="flex gap-3 px-3 py-1.5 items-start">
            {message.sender.avatarUrl ? (
                <img
                    src={message.sender.avatarUrl}
                    alt={message.sender.username}
                    className="w-9 h-9 rounded-full object-cover shrink-0"
                />
            ) : (
                <div className="w-9 h-9 rounded-full bg-slate-600 text-white flex items-center justify-center font-semibold text-sm shrink-0 select-none">
                    {initial}
                </div>
            )}

            <div className="flex-1 min-w-0">
                <div className="flex items-baseline gap-2 mb-0.5">
                    <span className="font-semibold text-sm text-slate-900">
                        {message.sender.username}
                    </span>
                    <span className="text-xs text-slate-500">
                        {formattedTime}
                    </span>
                    {isEdited && (
                        <span className="text-[10px] text-slate-400">(edited)</span>
                    )}
                </div>
                <div className="text-sm text-slate-800 leading-normal break-words">
                    {message.content}
                </div>
            </div>
        </div>
    );
}
