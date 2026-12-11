import type { EditMessagePayload, SendMessagePayload } from "../types.js";
import { prisma } from "@repo/db";
import { userManager } from "../userManager.js";
import { SERVER_EVENTS } from "../event.js";

const senderSelect = {
    id: true,
    username: true,
    avatarType: true,
    avatarUrl: true,
} as const;

export async function handleSendMessage(userId: string, payload: SendMessagePayload) {
    if (!userId) {
        return;
    }

    const conversationId = payload.conversationId;

    // check if user is a member of this conversation
    const membership = await prisma.conversationMember.findFirst({
        where: {
            conversationId: conversationId,
            userId: userId,
        },
        include: {
            conversation: {
                select: { isDormant: true }
            }
        }
    });

    if (!membership) {
        userManager.sendToUser(userId, {
            type: SERVER_EVENTS.ERROR,
            payload: { message: "You are not a member of this conversation", tempId: payload.tempId }
        });
        return;
    }

    const wasDormant = membership.conversation.isDormant;

    // set message lifespan
    let expiresAt: Date | null = null;
    if (payload.lifespan === "SENSITIVE") {
        const latestExpiry = Date.now() + 5 * 60 * 1000;
        const requestedExpiry = payload.expiresAt ? Date.parse(payload.expiresAt) : latestExpiry;
        expiresAt = new Date(Math.min(requestedExpiry, latestExpiry));
        if (expiresAt.getTime() <= Date.now()) {
            userManager.sendToUser(userId, {
                type: SERVER_EVENTS.ERROR,
                payload: { message: "Sensitive message expired before delivery", tempId: payload.tempId },
            });
            return;
        }
    }

    try {
        // atomic transaction: save message and update conversation activity together
        const [message] = await prisma.$transaction([
            prisma.message.create({
                data: {
                    conversationId: conversationId,
                    senderId: userId,
                    content: payload.content,
                    lifespan: payload.lifespan || "NORMAL",
                    expiresAt: expiresAt,
                    clientMessageId: payload.tempId ?? null,
                },
                include: {
                    sender: { select: senderSelect },
                    conversation: {
                        include: {
                            member: {
                                select: {
                                    userId: true,
                                }
                            }
                        }
                    }
                }
            }),
            prisma.conversation.update({
                where: { id: conversationId },
                data: {
                    lastActivityAt: new Date(),
                    isDormant: false,
                }
            })
        ]);

        // broadcast message to all active conversation members
        const recipientIds = message.conversation.member.map(m => m.userId);
        const { conversation, ...messageData } = message;

        userManager.broadcastToUsers(recipientIds, {
            type: SERVER_EVENTS.MESSAGE_NEW,
            payload: {
                ...messageData,
                tempId: payload.tempId,
            }
        });

        // if conversation was dormant, notify members that it is now active
        if (wasDormant) {
            userManager.broadcastToUsers(recipientIds, {
                type: SERVER_EVENTS.CONVERSATION_REACTIVATED,
                payload: { conversationId: conversationId }
            });
        }
    } catch (err: unknown) {
        const isDuplicate =
            typeof err === "object" &&
            err !== null &&
            "code" in err &&
            err.code === "P2002";

        if (!isDuplicate || !payload.tempId) {
            throw err;
        }

        // resend saved message only to sender as an ack so their outbox can clear it
        const existingMessage = await prisma.message.findUnique({
            where: {
                senderId_clientMessageId: {
                    senderId: userId,
                    clientMessageId: payload.tempId,
                },
            },
            include: {
                sender: { select: senderSelect },
            },
        });

        if (existingMessage?.expiresAt && existingMessage.expiresAt <= new Date()) {
            userManager.sendToUser(userId, {
                type: SERVER_EVENTS.ERROR,
                payload: { message: "Sensitive message expired", tempId: payload.tempId },
            });
            return;
        }

        if (existingMessage) {
            userManager.sendToUser(userId, {
                type: SERVER_EVENTS.MESSAGE_NEW,
                payload: {
                    ...existingMessage,
                    tempId: payload.tempId,
                },
            });
        }
    }
}


export async function handleEditMessage(userId: string, payload: EditMessagePayload) {
    if (!userId) {
        return;
    }

    const { messageId, content } = payload;

    // find if message exists
    const message = await prisma.message.findUnique({
        where: { id: messageId },
        select: {
            id: true,
            senderId: true,
            createdAt: true,
            expiresAt: true,
        },
    });

    if (!message) {
        userManager.sendToUser(userId, {
            type: SERVER_EVENTS.ERROR,
            payload: { message: "Message not found" }
        });
        return;
    }

    // check if user is the sender
    if (message.senderId !== userId) {
        userManager.sendToUser(userId, {
            type: SERVER_EVENTS.ERROR,
            payload: { message: "You can only edit your own messages" }
        });
        return;
    }

    // check if 15-minute edit window has expired
    const fifteenMinutesAgo = new Date(Date.now() - 15 * 60 * 1000);
    if (message.createdAt <= fifteenMinutesAgo) {
        userManager.sendToUser(userId, {
            type: SERVER_EVENTS.ERROR,
            payload: { message: "Messages can only be edited within 15 minutes of sending" }
        });
        return;
    }

    // check if sensitive message is expired
    if (message.expiresAt && message.expiresAt <= new Date()) {
        userManager.sendToUser(userId, {
            type: SERVER_EVENTS.ERROR,
            payload: { message: "Cannot edit an expired message" }
        });
        return;
    }

    // update message content and fetch conversation members in one query
    const updatedMessage = await prisma.message.update({
        where: { id: messageId },
        data: { content: content },
        include: {
            sender: { select: senderSelect },
            conversation: {
                include: {
                    member: {
                        select: {
                            userId: true,
                        }
                    }
                }
            }
        }
    });

    // broadcast edited message to all active conversation members
    const recipientIds = updatedMessage.conversation.member.map(m => m.userId);
    const { conversation, ...messageData } = updatedMessage;

    userManager.broadcastToUsers(recipientIds, {
        type: SERVER_EVENTS.MESSAGE_EDITED,
        payload: messageData,
    });
}