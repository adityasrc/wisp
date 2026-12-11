"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiClient } from "../../lib/apiClient";
import { useWebSocket } from "../../lib/websocket";
import { useConversations } from "../../features/conversations/useConversations";
import { useMessages } from "../../features/messages/useMessages";
import { useRequests } from "../../features/requests/useRequests";
import { ConversationList } from "../../features/conversations/ConversationList";
import { getConversationTitle, getConversationAvatarUrl } from "../../features/conversations/conversationDisplay";
import { MessageList } from "../../features/messages/MessageList";
import { MessageInput } from "../../features/messages/MessageInput";
import { ChatHeader } from "../../features/messages/ChatHeader";
import type { ChatMessage, ChatSender, Conversation } from "../../lib/types";
import { RequestsList } from "../../features/requests/RequestsList";
import { UserSearch } from "../../features/search/UserSearch";

export default function Chats() {
    const router = useRouter();
    const [loading, setLoading] = useState<boolean>(true);
    const [user, setUser] = useState<ChatSender | null>(null);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    const {
        conversations,
        selectedConversation,
        setSelectedConversation,
        fetchConversation,
        updateLastMessage,
    } = useConversations();

    const {
        messagesByChat,
        messageText,
        setMessageText,
        fetchMessages,
        sendMessage,
        appendMessage,
        hydrateOutbox,
        flushOutbox,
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

    const {
        incomingRequests,
        fetchIncomingRequests,
        acceptRequest,
        rejectRequest,
        addIncomingRequest,
    } = useRequests(fetchConversation);

    function handleNewMessage(message: ChatMessage) {
        appendMessage(message);
        updateLastMessage(message.conversationId, {
            id: message.id,
            content: message.content,
            createdAt: message.createdAt,
            senderId: message.senderId,
        });
    }

    function handleRequestAccepted() {
        fetchConversation();
        fetchIncomingRequests();
    }

    function handleSocketError(error: string) {
        setErrorMessage(error);
        setTimeout(() => setErrorMessage(null), 4000);
    }
    function handleReconnect() {
        fetchConversation();
        fetchIncomingRequests();
        if (selectedConversation) {
            fetchMessages(selectedConversation.id, true);
        }
    }
    const { socket, status } = useWebSocket({
        user,
        onMessageNew: handleNewMessage,
        onRequestReceived: addIncomingRequest,
        onRequestAccepted: handleRequestAccepted,
        onError: handleSocketError,
        onReconnect: handleReconnect,
    });

    useEffect(() => {
        const checkAuth = async () => {
            try {
                setLoading(true);
                const data = await apiClient<{ user: ChatSender }>("/api/v1/users/me");
                setUser(data.user);

                await Promise.all([
                    fetchConversation(),
                    fetchIncomingRequests(),
                    hydrateOutbox(data.user.id),
                ]);
                setLoading(false);
            } catch {
                router.push("/login");
            }
        };
        checkAuth();
    }, [router, fetchConversation, fetchIncomingRequests, hydrateOutbox]);

    useEffect(() => {
        if (!user || !socket) {
            return;
        }
        flushOutbox(user.id, socket);
    }, [user, socket, flushOutbox]);

    const handleLogout = async () => {
        try {
            await apiClient("/api/v1/auth/logout", { method: "POST" });
            router.push("/login");
        } catch (err) {
            console.error("Failed to logout", err);
        }
    };

    function handleSelectConversation(conversation: Conversation) {
        setSelectedConversation(conversation);
        fetchMessages(conversation.id);
    }

    function handleAcceptRequest(id: string) {
        acceptRequest(id, socket);
    }

    function handleRejectRequest(id: string) {
        rejectRequest(id, socket);
    }

    function handleLoadMore() {
        if (selectedConversation) loadOlderMessages(selectedConversation.id);
    }

    function handleSend(text: string) {
        if (user && selectedConversation) {
            sendMessage(selectedConversation.id, socket, text, user);
        }
    }

    if (loading) {
        return <div>Loading...</div>;
    }

    return (
        <div style={{ display: "flex", height: "100vh" }}>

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
                    onAccept={handleAcceptRequest}
                    onReject={handleRejectRequest}
                />

                <ConversationList
                    conversations={conversations}
                    selectedConversationId={selectedConversation?.id}
                    onSelectConversation={handleSelectConversation}
                />
            </div>

            <div style={{ flex: 1, display: "flex", flexDirection: "column", height: "100%", overflow: "hidden" }}>
                {status === "reconnecting" && (
                    <div className="bg-amber-50 text-amber-800 border-b border-amber-200 px-4 py-1.5 text-xs text-center shrink-0">
                        Connection lost. Reconnecting...
                    </div>
                )}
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
                                currentUserId={user?.id}
                                messages={activeMessages}
                                isLoading={isLoadingMessages}
                                hasMore={hasMoreMessages}
                                isLoadingMore={isLoadingMore}
                                onLoadMore={handleLoadMore}
                            />
                        </div>
                        <div style={{ padding: "16px", flexShrink: 0 }}>
                            <MessageInput
                                value={messageText}
                                onChange={setMessageText}
                                onSend={handleSend}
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
