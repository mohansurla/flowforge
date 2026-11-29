import { prisma } from "../../src/lib/prisma";

export async function createTestSession(userId: string) {
    const session = await prisma.session.create({
        data: {
            userId,
            expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
            deviceName: "Integration Test Device",
            userAgent: "Supertest",
            ipAddress: "127.0.0.1",
        },
    });

    return session;
}