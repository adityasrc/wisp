import { prisma } from "@repo/db";
import { SERVER_EVENTS } from "./event.js";
import { userManager } from "./userManager.js";

export function startExpiryWorker() {
    let running = false;

    async function purge() {
        if (running) return;
        running = true;
        try {
            const expired = await prisma.message.findMany({
                where: { expiresAt: { lte: new Date() } },
                orderBy: { expiresAt: "asc" },
                take: 500,
                select: {
                    id: true,
                    conversationId: true,
                    conversation: { select: { member: { select: { userId: true } } } },
                },
            });
            if (expired.length === 0) return;

            await prisma.message.deleteMany({ where: { id: { in: expired.map(message => message.id) } } });
            for (const message of expired) {
                const members = message.conversation.member.map(member => member.userId);
                userManager.broadcastToUsers(members, {
                    type: SERVER_EVENTS.MESSAGE_EXPIRED,
                    payload: { messageId: message.id, conversationId: message.conversationId },
                });
            }
        } catch (error) {
            console.error("Failed to purge expired messages", error);
        } finally {
            running = false;
        }
    }

    void purge();
    const timer = setInterval(purge, 5000);
    return () => clearInterval(timer);
}
