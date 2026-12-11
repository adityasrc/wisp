import type { Conversation } from "../../lib/types";
import { getConversationTitle, getConversationAvatarUrl } from "./conversationDisplay";
import { Avatar } from "../../components/Avatar";

interface ConversationListProps {
    now: number;
    conversations: Conversation[];
    selectedConversationId?: string;
    onSelectConversation: (convo: Conversation) => void;
}

export function ConversationList({
    conversations,
    now,
    selectedConversationId,
    onSelectConversation,
}: ConversationListProps) {
    if (conversations.length === 0) {
        return (
            <div className="py-4 px-2 text-slate-400 text-sm text-center">
                No conversations yet
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-1">
            {conversations.map((convo) => {
                const isSelected = selectedConversationId === convo.id;
                const avatarUrl = getConversationAvatarUrl(convo);
                const title = getConversationTitle(convo);
                const preview = convo.lastMessage;
                const expired = preview?.expiresAt && Date.parse(preview.expiresAt) <= now;
                const previewText = preview && !expired ? preview.content : "No recent message";
                return (
                    <button
                        type="button"
                        key={convo.id}
                        onClick={() => onSelectConversation(convo)}
                        className={`w-full flex items-center gap-3 px-3 py-2 rounded-md text-left cursor-pointer transition-colors ${
                            isSelected ? "bg-slate-200" : "hover:bg-slate-100"
                        }`}
                    >
                        <Avatar userId={convo.partner?.id ?? convo.id} url={avatarUrl} size="sm" />
                        <div className="flex-1 min-w-0">
                            <div className={`text-sm text-slate-900 truncate ${isSelected ? "font-semibold" : "font-medium"}`}>
                                {title}
                            </div>
                            <div className="text-xs text-slate-500 truncate mt-0.5">
                                {previewText}
                            </div>
                        </div>
                        {convo.unreadCount > 0 && (
                            <span aria-label={`${convo.unreadCount} unread messages`} className="rounded-full bg-neutral-800 px-2 py-0.5 text-xs text-white">
                                {convo.unreadCount}
                            </span>
                        )}
                    </button>
                );
            })}
        </div>
    );
}
