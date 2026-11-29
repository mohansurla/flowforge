import {beforeEach, describe,expect,it,vi} from 'vitest'
import type { NextFunction, Request, Response } from "express";
import { AppError } from '../../src/errors/app-error.js';
import { errors } from 'jose'
import { z } from "zod";
import { Prisma } from '../../generated/prisma/client.js';

const mocks = vi.hoisted(() => ({
    verifyAccessToken: vi.fn(),
    findFirst: vi.fn(),
}));

vi.mock("../../src/lib/jwt.js", () => ({
    verifyAccessToken:mocks.verifyAccessToken,
}));

vi.mock("../../src/lib/prisma.js",()=>({
    prisma: {
        session:{
            findFirst:mocks.findFirst,
        }
    }
}))

import { authenticate } from '../../src/middleware/authenticate.js';

beforeEach(()=>{
    vi.clearAllMocks();
})

describe("authenticate",()=>{
    type AuthenticatedRequest = Request & {
        auth?: {
            userId: string;
            sessionId: string;
        };
    };

    let req:Partial<AuthenticatedRequest>;
    let res:Partial<Response>;
    let next:ReturnType<typeof vi.fn>;

    beforeEach(()=>{
        req={headers:{}};
        res={};
        next = vi.fn<(error?: unknown) => void>();
    });

    it("should reject requests without an Authorization header", async () => {

        await authenticate(req as Request,res as Response, next as unknown as NextFunction);

        expect(next).toHaveBeenCalled();
        const error = vi.mocked(next).mock.calls[0]?.[0];
        expect(error).toBeInstanceOf(AppError);
        if( error instanceof AppError){
            expect(error.statusCode).toBe(401);
            expect(error.code).toBe("AUTHENTICATION_REQUIRED");
        }
        expect(mocks.verifyAccessToken).not.toHaveBeenCalled();
        expect(mocks.findFirst).not.toHaveBeenCalled();
    })

    it("rejects malformed Authorization header",async () => {

        req = {
            headers: {
                authorization: "Basic abc123",
            },
        };

        await authenticate(req as Request,res as Response,next as unknown as NextFunction);
        expect(next).toHaveBeenCalled();
        const error = vi.mocked(next).mock.calls[0]?.[0];
        expect(error).toBeInstanceOf(AppError);
        if(error instanceof AppError){
            expect(error.statusCode).toBe(401);
            expect(error.code).toBe("AUTHENTICATION_REQUIRED");
        }
        expect(mocks.verifyAccessToken).not.toHaveBeenCalled();
        expect(mocks.findFirst).not.toHaveBeenCalled();
    })
    it("should reject requests with an expired JWT",async () => {

        mocks.verifyAccessToken.mockRejectedValueOnce( new errors.JWTExpired("JWTExpired",{}));

        req = {
            headers: {
                authorization: "Bearer invalid.jwt.token",
            },
        };

        await authenticate(req as Request,res as Response,next as unknown as NextFunction);
        expect(mocks.verifyAccessToken).toHaveBeenCalledOnce();
        expect(mocks.verifyAccessToken).toHaveBeenCalledWith("invalid.jwt.token");
        expect(next).toHaveBeenCalledOnce();
        const error=vi.mocked(next).mock.calls[0]?.[0];
        expect(error).toBeInstanceOf(AppError);
        if (error instanceof AppError) {
            expect(error.statusCode).toBe(401);
            expect(error.code).toBe("INVALID_ACCESS_TOKEN");
        };
        expect(mocks.findFirst).not.toHaveBeenCalled();
    })

    it("should reject JWTs with invalid claims",async ()=>{
        const result = z.string().safeParse(123);
        if (result.success) {
            throw new Error("Expected Zod validation to fail");
        }
        mocks.verifyAccessToken.mockRejectedValueOnce(result.error);
        req={
            headers:{
                authorization: "Bearer valid-format-token",
            }
        }
        await authenticate(req as Request,res as Response,next as unknown as NextFunction);

        expect(next).toHaveBeenCalledOnce()
        const error=vi.mocked(next).mock.calls[0]?.[0];
        expect(error).toBeInstanceOf(AppError);
        if (error instanceof AppError) {
            expect(error.statusCode).toBe(401);
            expect(error.code).toBe("INVALID_ACCESS_TOKEN");
        }
        expect(mocks.findFirst).not.toHaveBeenCalled();
    })

    it("should reject requests when no active session exists",async ()=>{
        mocks.verifyAccessToken.mockResolvedValueOnce({
            sub: "11111111-1111-4111-8111-111111111111",
            sid: "22222222-2222-4222-8222-222222222222",
        });
        mocks.findFirst.mockResolvedValueOnce(null);
        req={
            headers:{
                authorization: "Bearer valid-format-token",
            }
        }
        await authenticate(req as Request,res as Response,next as unknown as NextFunction);
        expect(mocks.verifyAccessToken).toHaveBeenCalledOnce();
        expect(mocks.findFirst).toHaveBeenCalledOnce();
        expect(mocks.findFirst).toHaveBeenCalledWith(expect.objectContaining({
            where: {
                id: "22222222-2222-4222-8222-222222222222",
                userId: "11111111-1111-4111-8111-111111111111",
                revokedAt: null,
                expiresAt: {
                    gt: expect.any(Date)
                }
            },
            select: {
                id: true
            }
        }))
        expect(next).toHaveBeenCalledOnce();
        const error=vi.mocked(next).mock.calls[0]?.[0];
        expect(error).toBeInstanceOf(AppError);
        if (error instanceof AppError) {
            expect(error.statusCode).toBe(401);
            expect(error.code).toBe("INVALID_SESSION");
        }
        expect(req.auth).toBeUndefined();
    })

    it("should forward database availability errors", async () => {
        const databaseError = new Prisma.PrismaClientInitializationError(
            "Cannot reach the database",
            "7.10.1",
            "P1001"
        );

        mocks.verifyAccessToken.mockResolvedValueOnce({
            sub: "11111111-1111-4111-8111-111111111111",
            sid: "22222222-2222-4222-8222-222222222222",
        });
        mocks.findFirst.mockRejectedValueOnce(databaseError);
        req = {
            headers: {
                authorization: "Bearer valid-format-token",
            },
        };

        await authenticate(req as Request,res as Response,next as unknown as NextFunction);

        expect(mocks.verifyAccessToken).toHaveBeenCalledOnce();
        expect(mocks.findFirst).toHaveBeenCalledOnce();
        expect(next).toHaveBeenCalledOnce();
        const error=vi.mocked(next).mock.calls[0]?.[0];
        expect(error).toBe(databaseError);
        expect(req.auth).toBeUndefined();
    })

    it("should authenticate requests with a valid JWT and active session",async () => {

        mocks.verifyAccessToken.mockResolvedValueOnce({
            sub: "11111111-1111-4111-8111-111111111111",
            sid: "22222222-2222-4222-8222-222222222222",
        });

        mocks.findFirst.mockResolvedValueOnce({id: "22222222-2222-4222-8222-222222222222"});
        req = {
            headers: {
                authorization: "Bearer valid-format-token",
            },
        };

        await authenticate(req as Request,res as Response,next as unknown as NextFunction);

        expect(mocks.verifyAccessToken).toHaveBeenCalledOnce();
        expect(mocks.findFirst).toHaveBeenCalledOnce();
        expect(req.auth?.userId).toBe("11111111-1111-4111-8111-111111111111");
        expect(req.auth?.sessionId).toBe("22222222-2222-4222-8222-222222222222");
        expect(next).toHaveBeenCalledOnce();
        expect(next).toHaveBeenCalledWith();
    })
})
