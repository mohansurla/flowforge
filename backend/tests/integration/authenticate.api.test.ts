import express from "express";
import request from "supertest";
import { describe, it, expect } from "vitest";
import { randomUUID } from "node:crypto";

import { authenticate } from "../../src/middleware/authenticate.js";
import { errorHandler } from "../../src/middleware/error-handler.js";
import { signAccessToken } from "../../src/lib/jwt.js";

import { createTestUser } from "../fixtures/user.fixture.js";
import { createTestSession } from "../fixtures/session.fixture.js";
import { prisma } from "../../src/lib/prisma.js";


const app = express();

app.get("/protected", authenticate, (req: express.Request & {
    auth?: { userId: string; sessionId: string };
}, res) => {
    res.status(200).json({
        userId: req.auth?.userId,
        sessionId: req.auth?.sessionId,
    });
});

app.use(errorHandler);

describe("authenticate API", () => {
    it("returns 401 AUTHENTICATION_REQUIRED when Authorization is missing", async () => {
        const response = await request(app).get("/protected");

        expect(response.status).toBe(401);
        expect(response.body.success).toBe(false);
        expect(response.body.code).toBe("AUTHENTICATION_REQUIRED");
    });

    it("returns 401 INVALID_ACCESS_TOKEN for an invalid JWT", async () => {
        const response = await request(app)
            .get("/protected")
            .set("Authorization", "Bearer invalid.jwt.token");

        expect(response.status).toBe(401);
        expect(response.body.success).toBe(false);
        expect(response.body.code).toBe("INVALID_ACCESS_TOKEN");
    });

    it("returns 401 INVALID_SESSION for a valid JWT with no active session", async () => {
        const user = await createTestUser();

        try {
            const sessionId = randomUUID();
            const token = await signAccessToken(user.id, sessionId);
            const response = await request(app)
                .get("/protected")
                .set("Authorization", `Bearer ${token}`);

            expect(response.status).toBe(401);
            expect(response.body.code).toBe("INVALID_SESSION");
        } finally {
            await prisma.user.delete({ where: { id: user.id } });
        }
    });

    it("authenticates a user with a valid JWT and active session", async () => {
        const user = await createTestUser();

        try {
            const session = await createTestSession(user.id);
            const token = await signAccessToken(user.id, session.id);
            const response = await request(app)
                .get("/protected")
                .set("Authorization", `Bearer ${token}`);

            expect(response.status).toBe(200);
            expect(response.body.userId).toBe(user.id);
            expect(response.body.sessionId).toBe(session.id);
        } finally {
            await prisma.user.delete({ where: { id: user.id } });
        }
    });

    it("returns 401 INVALID_SESSION for a revoked session", async () => {
        const user = await createTestUser();

        try {
            const session = await createTestSession(user.id);
            const token = await signAccessToken(user.id, session.id);
            await prisma.session.update({
                where: { id: session.id },
                data: { revokedAt: new Date() },
            });

            const response = await request(app)
                .get("/protected")
                .set("Authorization", `Bearer ${token}`);

            expect(response.status).toBe(401);
            expect(response.body.code).toBe("INVALID_SESSION");
        } finally {
            await prisma.user.delete({ where: { id: user.id } });
        }
    });

    it("returns 401 INVALID_SESSION for an expired session", async () => {
        const user = await createTestUser();

        try {
            const session = await createTestSession(user.id);
            const token = await signAccessToken(user.id, session.id);
            await prisma.session.update({
                where: { id: session.id },
                data: {
                    expiresAt: new Date(Date.now() - 60_000),
                },
            });

            const response = await request(app)
                .get("/protected")
                .set("Authorization", `Bearer ${token}`);

            expect(response.status).toBe(401);
            expect(response.body.code).toBe("INVALID_SESSION");
        } finally {
            await prisma.user.delete({ where: { id: user.id } });
        }
    });

    it("returns 401 INVALID_SESSION when the session belongs to another user", async () => {
        const userA = await createTestUser();

        try {
            const userB = await createTestUser();

            try {
                const session = await createTestSession(userA.id);
                const token = await signAccessToken(userB.id, session.id);
                const response = await request(app)
                    .get("/protected")
                    .set("Authorization", `Bearer ${token}`);

                expect(response.status).toBe(401);
                expect(response.body.code).toBe("INVALID_SESSION");
            } finally {
                await prisma.user.delete({ where: { id: userB.id } });
            }
        } finally {
            await prisma.user.delete({ where: { id: userA.id } });
        }
    });
});