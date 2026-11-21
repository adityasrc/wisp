import React from "react";
import type { ChatMessage } from "../types";
import { MessageRow } from "./MessageRow";
import { DateSeparator } from "./DateSeparator";
import { isSameDay } from "../../../lib/formatTime";

interface MessageListProps {
    messages: ChatMessage[];
    currentUserId?: string;
}

export function MessageList({ messages }: MessageListProps) {
    if (messages.length === 0) {
        return (
            <div className="text-center text-slate-400 py-6 text-sm">
                No messages yet. Say hi!
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-1">
            {messages.map((msg, index) => {
                const prevMsg = index > 0 ? messages[index - 1] : null;
                const showDateSeparator = !prevMsg || !isSameDay(msg.createdAt, prevMsg.createdAt);

                return (
                    <React.Fragment key={msg.id}>
                        {showDateSeparator && (
                            <DateSeparator dateString={msg.createdAt} />
                        )}
                        <MessageRow message={msg} />
                    </React.Fragment>
                );
            })}
        </div>
    );
}
