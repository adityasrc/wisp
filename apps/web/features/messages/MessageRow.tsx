import type { ChatMessage } from "./types";
import { formatMessageDateTime } from "../../lib/formatTime";
import { Avatar } from "../../components/Avatar";

export interface MessageRowProps {
    message: ChatMessage;
    isGrouped: boolean;
    onRetry: (message: ChatMessage) => void;
}

export function MessageRow({ message, isGrouped, onRetry }: MessageRowProps) {
    const formattedTime = formatMessageDateTime(message.createdAt);
    const isEdited = message.updatedAt !== message.createdAt;

    return (
        <div className={`flex gap-3 px-3 items-start ${isGrouped ? "py-0.5" : "pt-2 pb-0.5"} ${message.status === "sending" ? "opacity-60" : ""}`}>
            {isGrouped ? (
                <div className="w-9 shrink-0" />
            ) : (
                <Avatar name={message.sender.username} url={message.sender.avatarUrl} />
            )}

            <div className="flex-1 min-w-0">
                {!isGrouped && (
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
                )}
                <div className="text-sm text-slate-800 leading-normal break-words">
                    {message.content}
                    {isGrouped && isEdited && (
                        <span className="ml-1.5 text-[10px] text-slate-400">(edited)</span>
                    )}
                </div>
                {message.status === "failed" && (
                    <div className="flex items-center gap-2 mt-0.5 text-xs text-red-500">
                        <span>Failed to send</span>
                        <button
                            type="button"
                            onClick={() => onRetry(message)}
                            className="underline cursor-pointer"
                        >
                            Retry
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}
