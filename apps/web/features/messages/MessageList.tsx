import { Fragment } from "react";
import type { ChatMessage } from "./types";
import { MessageRow } from "./MessageRow";
import { DateSeparator } from "./DateSeparator";
import { isSameDay } from "../../lib/formatTime";

interface MessageListProps {
    messages: ChatMessage[];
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
                const prevMsg = messages[index - 1];
                // show a date divider on the first message or whenever the calendar day changes
                const showDateSeparator = !prevMsg || !isSameDay(msg.createdAt, prevMsg.createdAt);

                return (
                    <Fragment key={msg.id}>
                        {showDateSeparator && (
                            <DateSeparator dateString={msg.createdAt} />
                        )}
                        <MessageRow message={msg} />
                    </Fragment>
                );
            })}
        </div>
    );
}
