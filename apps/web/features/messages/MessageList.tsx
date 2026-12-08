import { Fragment, useEffect, useRef } from "react";
import type { ChatMessage, Conversation } from "./types";
import { MessageRow } from "./MessageRow";
import { DateSeparator } from "./DateSeparator";
import { isSameDay } from "../../lib/formatTime";

interface MessageListProps {
    messages: ChatMessage[];
    isLoading: boolean;
    onRetry: (message: ChatMessage) => void;
    hasMore: boolean;
    isLoadingMore: boolean;
    onLoadMore: () => void;
}

export function MessageList({ messages, isLoading, onRetry, hasMore, onLoadMore, isLoadingMore }: MessageListProps) {
    const bottomRef = useRef<HTMLDivElement | null>(null);
    const lastMessageId = messages[messages.length - 1]?.id;
    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: "smooth" });

    }, [lastMessageId]);
    if (isLoading && messages.length === 0) {
        return (
            <div className="text-center text-slate-400 py-6 text-sm">
                Loading messages...
            </div>
        );
    }
    else if (messages.length === 0) {
        return (
            <div className="text-center text-slate-400 py-6 text-sm">
                No messages yet. Say hi!
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-1">
            {hasMore && (
                <button
                    type="button"
                    onClick={onLoadMore}
                    disabled={isLoadingMore}
                    className="self-center my-2 px-3 py-1 text-xs text-slate-600 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 rounded-full cursor-pointer"
                >
                    {isLoadingMore ? "Loading..." : "Load older messages"}
                </button>
            )}
            {messages.map((msg, index) => {
                const prevMsg = messages[index - 1];
                // show a date divider on the first message or whenever the calendar day changes
                const showDateSeparator = !prevMsg || !isSameDay(msg.createdAt, prevMsg.createdAt);
                // group consecutive messages from the same sender sent within 5 minutes
                const isWithinWindow = prevMsg ? new Date(msg.createdAt).getTime() - new Date(prevMsg.createdAt).getTime() < 5 * 60 * 1000 : false;
                const isGrouped = Boolean(!showDateSeparator && prevMsg && prevMsg.senderId === msg.senderId && isWithinWindow);


                return (
                    <Fragment key={msg.id}>
                        {showDateSeparator && (
                            <DateSeparator dateString={msg.createdAt} />
                        )}
                        <MessageRow message={msg} isGrouped={isGrouped} onRetry={onRetry} />
                    </Fragment>
                );
            })}
            <div ref={bottomRef} />
        </div>
    );
}
