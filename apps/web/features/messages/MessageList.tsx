import { Fragment, useEffect, useRef } from "react";
import type { ChatMessage } from "../../lib/types";
import { MessageRow } from "./MessageRow";
import { DateSeparator } from "./DateSeparator";
import { isSameDay } from "../../lib/formatTime";

interface MessageListProps {
    currentUserId?: string;
    now: number;
    onEdit: (messageId: string, content: string) => boolean;
    messages: ChatMessage[];
    isLoading: boolean;
    hasMore: boolean;
    isLoadingMore: boolean;
    onLoadMore: () => void;
}

const FIVE_MINUTES_MS = 5 * 60 * 1000;

function getMessageLayout(message: ChatMessage, previous?: ChatMessage) {
    if (!previous || !isSameDay(message.createdAt, previous.createdAt)) {
        return { showDateSeparator: true, isGrouped: false };
    }

    const elapsed = Date.parse(message.createdAt) - Date.parse(previous.createdAt);
    const isGrouped = previous.senderId === message.senderId && elapsed < FIVE_MINUTES_MS;
    return { showDateSeparator: false, isGrouped };
}

export function MessageList({ currentUserId, now, onEdit, messages: cachedMessages, isLoading, hasMore, onLoadMore, isLoadingMore }: MessageListProps) {
    const messages = cachedMessages.filter(message => !message.expiresAt || Date.parse(message.expiresAt) > now);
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
    if (messages.length === 0) {
        return (
            <div className="text-center text-slate-400 py-6 text-sm">
                No messages yet. Say hi!
            </div>
        );
    }

    return (
        <div className="flex flex-col">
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
                const { showDateSeparator, isGrouped } = getMessageLayout(msg, messages[index - 1]);

                return (
                    <Fragment key={msg.id}>
                        {showDateSeparator && (
                            <DateSeparator dateString={msg.createdAt} />
                        )}
                        <MessageRow now={now} onEdit={onEdit} currentUserId={currentUserId} message={msg} isGrouped={isGrouped} />
                    </Fragment>
                );
            })}
            <div ref={bottomRef} />
        </div>
    );
}
