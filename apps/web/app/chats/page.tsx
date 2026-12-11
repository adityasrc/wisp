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
import type { ChatMessage, UserProfile, Conversation, MessageLifespan } from "../../lib/types";
import { RequestsList } from "../../features/requests/RequestsList";
import { UserSearch } from "../../features/search/UserSearch";

import { ProfileDialog } from "../../features/profiles/ProfileDialog";

export default function Chats() {
    const router = useRouter();
    const [loading, setLoading] = useState<boolean>(true);
    const [user, setUser] = useState<UserProfile | null>(null);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    const [profileId, setProfileId] = useState<string | null>(null);
    const [now, setNow] = useState(Date.now);
    const [lifespans, setLifespans] = useState<Record<string, MessageLifespan>>({});
    useEffect(() => {
        const tick = () => setNow(Date.now());
        const timer = setInterval(tick, 1000);
        document.addEventListener("visibilitychange", tick);
        return () => {
            clearInterval(timer);
            document.removeEventListener("visibilitychange", tick);
        };
    }, []);

    const {
        conversations,
        selectedConversation,
        setSelectedConversation,
        fetchConversation,
        updateLastMessage,
        changePreview,
        markRead,
        reactivate,
    } = useConversations();

    const {
        messagesByChat,
        draftsByChat,
        updateDraft,
        rejectQueuedMessage,
        invalidateHistory,
        fetchMessages,
        sendMessage,
        appendMessage,
        applyMessageEdit,
        removeMessage,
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
        incomingRequests, outgoingRequests, fetchRequests, syncRequests,
        busy, finishRequest, sendRequestAction, requestError,
    } = useRequests();

    function handleNewMessage(message: ChatMessage) {
        appendMessage(message);
        const expired = message.expiresAt && Date.parse(message.expiresAt) <= Date.now();
        if (expired) return;
        const viewing = selectedConversation?.id === message.conversationId && !document.hidden && !profileId;
        const unread = message.senderId !== user?.id && !viewing;
        updateLastMessage(message.conversationId, {
            id: message.id,
            content: message.content,
            createdAt: message.createdAt,
            senderId: message.senderId,
            expiresAt: message.expiresAt,
        }, unread);
        if (viewing && message.senderId !== user?.id) {
            markRead(message.conversationId).catch(() => setErrorMessage("Could not mark this chat as read."));
        }
    }

    function handleRequestAccepted() {
        fetchConversation();
        syncRequests();
    }

    function handleSocketError(error: string, tempId?: string) {
        finishRequest();
        if (tempId) rejectQueuedMessage(tempId);
        setErrorMessage(error);
        setTimeout(() => setErrorMessage(null), 4000);
    }
    function handleConnected() {
        invalidateHistory();
        fetchConversation();
        syncRequests();
        if (selectedConversation) {
            fetchMessages(selectedConversation.id);
        }
    }
    const { socket, status } = useWebSocket({
        user,
        onMessageNew: handleNewMessage,
        onMessageEdited: (message) => {
            applyMessageEdit(message);
            changePreview(message.conversationId, message.id, message.content);
        },
        onMessageExpired: ({ conversationId, messageId }) => {
            removeMessage(conversationId, messageId);
            changePreview(conversationId, messageId, null);
            fetchConversation();
        },
        onRequestsChanged: syncRequests,
        onConversationReactivated: reactivate,
        onRequestAccepted: handleRequestAccepted,
        onError: handleSocketError,
        onConnected: handleConnected,
    });

    useEffect(() => {
        const checkAuth = async () => {
            try {
                setLoading(true);
                const data = await apiClient<{ user: UserProfile }>("/api/v1/users/me");
                await Promise.all([
                    fetchConversation(),
                    fetchRequests(),
                    hydrateOutbox(data.user.id),
                ]);
                setUser(data.user);
                setLoading(false);
            } catch {
                router.push("/login");
            }
        };
        checkAuth();
    }, [router, fetchConversation, fetchRequests, hydrateOutbox]);

    useEffect(() => {
        if (!user || !socket) {
            return;
        }
        flushOutbox(user.id, socket);
    }, [user, socket, flushOutbox]);

    const selectedId = selectedConversation?.id;
    useEffect(() => {
        if (!selectedId || profileId) return;
        function readVisibleChat() {
            if (document.hidden || !selectedId) return;
            markRead(selectedId).catch(() => setErrorMessage("Could not mark this chat as read."));
        }
        readVisibleChat();
        document.addEventListener("visibilitychange", readVisibleChat);
        return () => document.removeEventListener("visibilitychange", readVisibleChat);
    }, [selectedId, status, profileId, markRead]);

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

    function respondToRequest(requestId: string, action: "ACCEPT" | "REJECT") {
        sendRequestAction(socket, "request:respond", { requestId, action });
    }

    function handleLoadMore() {
        if (selectedConversation) loadOlderMessages(selectedConversation.id);
    }

    function handleSend(text: string) {
        if (user && selectedConversation) {
            const lifespan = lifespans[selectedConversation.id] ?? "NORMAL";
            sendMessage(selectedConversation.id, socket, text, user, lifespan);
        }
    }

    function handleEdit(messageId: string, content: string) {
        if (!socket || socket.readyState !== WebSocket.OPEN) {
            handleSocketError("Reconnect to edit this message.");
            return false;
        }
        socket.send(JSON.stringify({ type: "message:edit", payload: { messageId, content } }));
        return true;
    }

    if (loading) {
        return <div>Loading...</div>;
    }

    const partnerId = selectedConversation?.partner?.id;
    const sidebarDisplay = selectedConversation ? "hidden md:block" : "block";
    const threadDisplay = selectedConversation ? "flex" : "hidden md:flex";

    return (
        <main className="flex h-dvh flex-col text-neutral-900">
            {profileId && user && (
                <ProfileDialog key={profileId} profileId={profileId} user={user} onSave={setUser}
                    onClose={() => setProfileId(null)} requests={incomingRequests} />
            )}
            {errorMessage && (
                <div role="alert" className="border-b border-neutral-300 bg-neutral-100 px-4 py-2 text-sm">
                    {errorMessage}
                </div>
            )}
            <div className="flex min-h-0 flex-1">
                <aside className={`${sidebarDisplay} w-full overflow-y-auto border-r border-neutral-200 p-4 md:w-80 md:shrink-0`}>
                    <div className="flex items-center justify-between">
                        <div>
                            <strong>Wisp</strong>
                            <button className="block text-sm text-neutral-600 underline" onClick={() => user && setProfileId(user.id)}>
                                @{user?.username} · Settings
                            </button>
                        </div>
                        <button onClick={handleLogout} className="rounded border border-neutral-300 px-2 py-1 text-xs">
                            Logout
                        </button>
                    </div>
                    <hr className="my-3 border-neutral-200" />
                    <UserSearch
                        disabled={!socket || busy}
                        connectedIds={conversations.flatMap(chat => chat.partner ? [chat.partner.id] : [])}
                        sentIds={outgoingRequests.map(request => request.receiver.id)}
                        onSend={username => sendRequestAction(socket, "request:send", { username, message: "Hi!" })}
                        onProfile={setProfileId}
                    />
                    {requestError && (
                        <p role="status" className="text-sm">
                            {requestError} <button className="underline" onClick={fetchRequests}>Refresh</button>
                        </p>
                    )}

                    <RequestsList
                        requests={incomingRequests}
                        outgoing={outgoingRequests}
                        disabled={!socket || busy}
                        onAccept={id => respondToRequest(id, "ACCEPT")}
                        onReject={id => respondToRequest(id, "REJECT")}
                    />

                    <ConversationList
                        now={now}
                        conversations={conversations}
                        selectedConversationId={selectedConversation?.id}
                        onSelectConversation={handleSelectConversation}
                    />
                </aside>

                <section className={`${threadDisplay} min-w-0 flex-1 flex-col overflow-hidden`}>
                    {status === "reconnecting" && (
                        <div className="bg-neutral-100 text-neutral-700 border-b border-neutral-200 px-4 py-1.5 text-xs text-center shrink-0">
                            Connection lost. Reconnecting...
                        </div>
                    )}
                    {selectedConversation ? (
                        <div className="flex min-h-0 flex-1 flex-col">
                            <div className="flex h-14 shrink-0 items-center border-b border-neutral-200 px-4">
                                <ChatHeader
                                    userId={selectedConversation.partner?.id ?? selectedConversation.id}
                                    onBack={() => setSelectedConversation(null)}
                                    onProfile={partnerId ? () => setProfileId(partnerId) : undefined}
                                    title={getConversationTitle(selectedConversation)}
                                    avatarUrl={getConversationAvatarUrl(selectedConversation)}
                                />
                            </div>
                            <div className="min-h-0 flex-1 overflow-y-auto p-4">
                                <MessageList
                                    now={now}
                                    onEdit={handleEdit}
                                    currentUserId={user?.id}
                                    messages={activeMessages}
                                    isLoading={isLoadingMessages}
                                    hasMore={hasMoreMessages}
                                    isLoadingMore={isLoadingMore}
                                    onLoadMore={handleLoadMore}
                                />
                            </div>
                            <div className="shrink-0 p-4">
                                <MessageInput
                                    lifespan={lifespans[selectedConversation.id] ?? "NORMAL"}
                                    onLifespanChange={(lifespan) => setLifespans(prev => ({ ...prev, [selectedConversation.id]: lifespan }))}
                                    value={draftsByChat[selectedConversation.id] ?? ""}
                                    onChange={(text) => updateDraft(selectedConversation.id, text)}
                                    onSend={handleSend}
                                />
                            </div>
                        </div>
                    ) : (
                        <div className="m-auto text-sm text-neutral-500">
                            Select a conversation to start chatting
                        </div>
                    )}
                </section>
            </div>
        </main>
    );
}
