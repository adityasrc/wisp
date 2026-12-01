import type { ChatMessage } from "./types";
import { formatMessageDateTime } from "../../lib/formatTime";
import { Avatar } from "../../components/Avatar";

export interface MessageRowProps {
    message: ChatMessage;
}

export function MessageRow({ message }: MessageRowProps) {
    const formattedTime = formatMessageDateTime(message.createdAt);
    const isEdited = message.updatedAt !== message.createdAt;

    return (
        <div className="flex gap-3 px-3 py-1.5 items-start">
            <Avatar name={message.sender.username} url={message.sender.avatarUrl} />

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
