import type { Conversation } from "../types";

interface ConversationListProps {
    conversations: Conversation[];
    selectedConversationId?: string;
    onSelectConversation: (convo: Conversation) => void;
}

export function ConversationList({
    conversations,
    selectedConversationId,
    onSelectConversation,
}: ConversationListProps) {
    if (conversations.length === 0) {
        return (
            <div style={{ padding: "16px 8px", color: "#888", fontSize: "14px", textAlign: "center" }}>
                No conversations yet
            </div>
        );
    }

    return (
        <div>
            {conversations.map((convo) => {
                const isSelected = selectedConversationId === convo.id;
                return (
                    <div
                        key={convo.id}
                        onClick={() => onSelectConversation(convo)}
                        style={{
                            cursor: "pointer",
                            padding: "10px 12px",
                            borderRadius: "6px",
                            marginBottom: "4px",
                            backgroundColor: isSelected ? "#eef2f6" : "transparent",
                            borderLeft: isSelected ? "3px solid #1976d2" : "3px solid transparent",
                        }}
                    >
                        <div style={{ fontWeight: isSelected ? 600 : 500, fontSize: "14px", color: "#111" }}>
                            @{convo.partner?.username || "Unknown"}
                        </div>
                        <div
                            style={{
                                fontSize: "12px",
                                color: "#666",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                                marginTop: "2px",
                            }}
                        >
                            {convo.lastMessage?.content || "No messages yet"}
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
