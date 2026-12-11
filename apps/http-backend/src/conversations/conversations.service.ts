import { prisma } from "@repo/db"
import { AppError } from "../utils/AppError.js";

export class ConversationService {

    static async getConversations(userId: string) {

        const listQuery = prisma.conversation.findMany({
            where: {
                member: {
                    some: {
                        userId: userId,
                    }
                }
            },
            orderBy: {
                lastActivityAt: "desc",
            },
            include: { // join
                member: {
                    include: {
                        user: {
                            select: {
                                id: true,
                                username: true,
                                avatarType: true,
                                avatarUrl: true,
                            }
                        }
                    }
                },
                message: {
                    where: { OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] },
                    take: 1,
                    orderBy: {
                        createdAt: "desc",
                    },
                    select: {
                        id: true,
                        content: true,
                        expiresAt: true,
                        createdAt: true,
                        senderId: true,
                    }
                }
            }
        })

        const countQuery = prisma.$queryRaw<{ conversationId: string; count: number }[]>`
            SELECT m."conversationId", COUNT(*)::int AS count
            FROM "ConversationMember" cm
            JOIN "Message" m ON m."conversationId" = cm."conversationId"
            WHERE cm."userId" = ${userId}
              AND m."senderId" <> cm."userId"
              AND m."createdAt" > cm."lastReadAt"
              AND (m."expiresAt" IS NULL OR m."expiresAt" > (CURRENT_TIMESTAMP AT TIME ZONE 'UTC'))
            GROUP BY m."conversationId"
        `;
        const [conversations, counts] = await Promise.all([listQuery, countQuery]);
        const countsById = new Map(counts.map(row => [row.conversationId, row.count]));
        return conversations.map(conv => {

            const partnerMember = conv.member.find((m) => m.userId !== userId);
            const lastMessage = conv.message[0] || null;

            return {
                id: conv.id,
                type: conv.type,
                unreadCount: countsById.get(conv.id) ?? 0,
                lastActivityAt: conv.lastActivityAt,
                isDormant: conv.isDormant,
                partner: partnerMember?.user || null,
                lastMessage: lastMessage,
            };
        });

    }

    static async markRead(conversationId: string, userId: string) {
        const updated = await prisma.$executeRaw`
            UPDATE "ConversationMember"
            SET "lastReadAt" = GREATEST("lastReadAt", CURRENT_TIMESTAMP AT TIME ZONE 'UTC')
            WHERE "conversationId" = ${conversationId} AND "userId" = ${userId}
        `;
        if (!updated) throw new AppError(404, "Conversation not found");
    }

    static async getConversationById(conversationId: string, userId: string) {

        const chats = await prisma.conversation.findFirst({
            where: {
                id: conversationId,
                member: { some: { userId: userId } }
            },
            include: {
                member: {
                    include: {
                        user: {
                            select: {
                                username: true,
                                avatarType: true,
                                avatarUrl: true,
                            }
                        }
                    }
                }
            }
        })

        if (!chats) {
            throw new AppError(404, "Conversation not found");
        }

        const partnerMember = chats.member.find((m) => m.userId !== userId);

        return {
            id: chats.id,
            type: chats.type,
            lastActivityAt: chats.lastActivityAt,
            isDormant: chats.isDormant,
            partnerMember: partnerMember?.user || null,
        };
    }

    static async getMessages(conversationId: string, userId: string, cursor?: string, limit: number = 20) {

        const checkMember = await prisma.conversation.findFirst({
            where: {
                id: conversationId,
                member: { some: { userId: userId } },
            },

        })

        if (!checkMember) {
            throw new AppError(401, "Unauthorized");
        }

        const messages = await prisma.message.findMany({
            where: {
                conversationId: conversationId,
                OR: [
                    { expiresAt: null },
                    { expiresAt: { gt: new Date() } }
                ],
            },
            take: limit,
            // only pass cursor & skip if cursor exists (skip: 1 avoids fetching cursor message again)
            ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
            orderBy: { createdAt: "desc" },
            include: {
                sender: {
                    select: {
                        id: true,
                        username: true,
                        avatarType: true,
                        avatarUrl: true,
                    }
                }
            }
        });

        return messages;
    }
}