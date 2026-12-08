"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiClient } from "../../lib/apiClient";
import { useWebSocket } from "../../lib/websocket";
import { useConversations } from "../../features/conversations/useConversations";
import { useMessages } from "../../features/messages/useMessages";
import { useRequests } from "../../features/requests/hooks/useRequests";
import { ConversationList } from "../../features/conversations/ConversationList";
import { getConversationTitle, getConversationAvatarUrl } from "../../features/conversations/utils";
import { MessageList } from "../../features/messages/MessageList";
import { MessageInput } from "../../features/messages/MessageInput";
import { ChatHeader } from "../../features/messages/ChatHeader";
import type { ChatSender } from "../../features/messages/types";
import { RequestsList } from "../../features/requests/components/RequestsList";
import { UserSearch } from "../../features/search/components/UserSearch";

export default function Chats() {
    const router = useRouter();
    const [loading, setLoading] = useState<boolean>(true);
    const [user, setUser] = useState<ChatSender | null>(null);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);



    // sidebar conversation state and helpers
    const {
        conversations,
        selectedConversation,
        setSelectedConversation,
        fetchConversation,
        updateLastMessage,
    } = useConversations();

    // active chat messages and send handler
    const {
        messagesByChat,
        messageText,
        setMessageText,
        fetchMessages,
        sendMessage,
        retryMessage,
        appendMessage,
        loadingChatId,
        hasMoreChat,
        loadingMoreChat,
        loadOlderMessages
    } = useMessages();

    const hasMoreMessages = selectedConversation !== null && hasMoreChat[selectedConversation.id] === true;
    const isLoadingMore = selectedConversation !== null && loadingMoreChat === selectedConversation.id;


    const activeMessages = selectedConversation
        ? (messagesByChat[selectedConversation.id] ?? [])
        : [];

    const isLoadingMessages = selectedConversation != null && loadingChatId === selectedConversation.id;

    // friend requests hook, pass fetchConversation so accepting auto-updates chat list
    const {
        incomingRequests,
        fetchIncomingRequests,
        acceptRequest,
        rejectRequest,
        addIncomingRequest,
    } = useRequests(fetchConversation);

    // real-time ws listeners wired to our hook actions
    const { socket } = useWebSocket({
        user,
        onMessageNew: (newMsg) => {
            // save into that conversation's cache even if a different chat is currently open
            appendMessage(newMsg);
            // update preview snippet in sidebar
            updateLastMessage(newMsg.conversationId, {
                id: newMsg.id,
                content: newMsg.content,
                createdAt: newMsg.createdAt,
                senderId: newMsg.senderId,
            });
        },
        onRequestReceived: (req) => {
            // someone sent us a request, show in incoming list
            addIncomingRequest(req);
        },
        onRequestAccepted: () => {
            // request accepted, refresh both requests and conversation list
            fetchConversation();
            fetchIncomingRequests();
        },
        onError: (err) => {
            setErrorMessage(err);
            setTimeout(() => setErrorMessage(null), 4000);
        },
    });

    // auth check on mount, redirect to login if session cookie is missing or invalid
    useEffect(() => {
        const checkAuth = async () => {
            try {
                setLoading(true);
                const data = await apiClient("/api/v1/users/me");
                setUser(data.user);
                // parallel fetch to avoid network waterfall
                await Promise.all([fetchConversation(), fetchIncomingRequests()]);
                setLoading(false);
            } catch {
                router.push("/login");
            }
        };
        checkAuth();
    }, [router, fetchConversation, fetchIncomingRequests]);

    const handleLogout = async () => {
        try {
            await apiClient("/api/v1/auth/logout", { method: "POST" });
            router.push("/login");
        } catch (err) {
            console.error("Failed to logout", err);
        }
    };

    if (loading) {
        return <div>Loading...</div>;
    }


    return (
        <div style={{ display: "flex", height: "100vh" }}>
            {/* Left Column: Sidebar */}
            <div style={{ width: "320px", borderRight: "1px solid #ccc", padding: "16px", overflowY: "auto" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div>
                        <strong style={{ fontSize: "16px" }}>Wisp</strong>
                        <div style={{ fontSize: "13px", color: "#666" }}>@{user?.username}</div>
                    </div>
                    <button
                        onClick={handleLogout}
                        style={{
                            padding: "4px 8px",
                            fontSize: "12px",
                            cursor: "pointer",
                            background: "#f0f0f0",
                            border: "1px solid #ccc",
                            borderRadius: "4px",
                        }}
                    >
                        Logout
                    </button>
                </div>
                <hr style={{ margin: "12px 0" }} />

                {errorMessage && (
                    <div style={{ backgroundColor: "#ffebee", color: "#c62828", padding: "8px", borderRadius: "4px", marginBottom: "12px", fontSize: "14px" }}>
                        {errorMessage}
                    </div>
                )}

                <UserSearch socket={socket} />

                <RequestsList
                    requests={incomingRequests}
                    onAccept={(id) => acceptRequest(id, socket)}
                    onReject={(id) => rejectRequest(id, socket)}
                />

                <ConversationList
                    conversations={conversations}
                    selectedConversationId={selectedConversation?.id}
                    onSelectConversation={(convo) => {
                        setSelectedConversation(convo);
                        fetchMessages(convo.id);
                    }}
                />
            </div>

            <div style={{ flex: 1, display: "flex", flexDirection: "column", height: "100%", overflow: "hidden" }}>
                {selectedConversation ? (
                    <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
                        <div style={{ height: "56px", borderBottom: "1px solid #e2e8f0", padding: "0 16px", display: "flex", alignItems: "center", flexShrink: 0 }}>
                            <ChatHeader
                                title={getConversationTitle(selectedConversation)}
                                avatarUrl={getConversationAvatarUrl(selectedConversation)}
                            />
                        </div>
                        <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "16px" }}>
                            <MessageList
                                messages={activeMessages}
                                isLoading={isLoadingMessages}
                                onRetry={(msg) => retryMessage(msg, socket)}
                                hasMore={hasMoreMessages}
                                isLoadingMore={isLoadingMore}
                                onLoadMore={() => loadOlderMessages(selectedConversation.id)}
                            />
                        </div>
                        <div style={{ padding: "16px", flexShrink: 0 }}>
                            <MessageInput
                                value={messageText}
                                onChange={setMessageText}
                                onSend={(text) => {
                                    if (user) {
                                        sendMessage(selectedConversation.id, socket, text, user);
                                    }
                                }}
                            />
                        </div>
                    </div>
                ) : (
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100%", color: "#888" }}>
                        Select a conversation to start chatting
                    </div>
                )}
            </div>
        </div>
    );
}