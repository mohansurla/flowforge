import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NextFunction, Request, Response } from "express";
import { z } from "zod";
import { errorHandler } from "../../src/middleware/error-handler.js";
import { Prisma } from "../../generated/prisma/client.js";
import { AppError } from "../../src/errors/app-error.js";

describe("errorHandler", () => {
    let req: Partial<Request>;
    let res: Partial<Response>;
    let next: NextFunction;
    

    beforeEach(() => {
        req = {};
        const status= vi.fn().mockReturnThis();
        const json= vi.fn().mockReturnThis();
        res={ status,json }
        next = vi.fn() as unknown as NextFunction;
    });

    it("returns 400 VALIDATION_ERROR for a ZodError", () => {
        const parsed = z.object({ email: z.string().email() }).safeParse({ email: "not-an-email" });
        if (parsed.success) {
            throw new Error("Expected schema validation to fail");
        }

        errorHandler(
            parsed.error,
            req as Request,
            res as unknown as Response,
            next,
        );

        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json).toHaveBeenCalledWith({
            success: false,
            code: "VALIDATION_ERROR",
            message: "Request validation failed",
            errors: parsed.error.issues,
        });
        expect(next).not.toHaveBeenCalled();
    });

    it("returns 409 RESOURCE_CONFLICT for a Prisma P2002 error", () => {
        const error = new Prisma.PrismaClientKnownRequestError(
            "Unique constraint failed",
            {
                code: "P2002",
                clientVersion: "7.10.1",
                meta: { target: ["email"] },
            },
        );

        expect(error).toBeInstanceOf(Prisma.PrismaClientKnownRequestError);

        errorHandler(error, req as Request, res as unknown as Response, next);

        expect(res.status).toHaveBeenCalledWith(409);
        expect(res.json).toHaveBeenCalledWith({
            success: false,
            code: "RESOURCE_CONFLICT",
            message: "A resource with the provided unique value already exists.",
        });
        expect(next).not.toHaveBeenCalled();
    });

    it.each([
        {
            code: "P1001",
            expectedClass: Prisma.PrismaClientInitializationError,
            createError: () => new Prisma.PrismaClientInitializationError(
                "Cannot reach the database",
                "7.10.1",
                "P1001",
            ),
        },
        {
            code: "P1002",
            expectedClass: Prisma.PrismaClientInitializationError,
            createError: () => new Prisma.PrismaClientInitializationError(
                "Database server timed out",
                "7.10.1",
                "P1002",
            ),
        },
        {
            code: "P2024",
            expectedClass: Prisma.PrismaClientKnownRequestError,
            createError: () => new Prisma.PrismaClientKnownRequestError(
                "Timed out fetching a new connection",
                {
                    code: "P2024",
                    clientVersion: "7.10.1",
                },
            ),
        },
    ])("returns 503 DATABASE_UNAVAILABLE for Prisma $code", ({ createError, expectedClass }) => {
        const error = createError();

        expect(error).toBeInstanceOf(expectedClass);
        errorHandler(error, req as Request, res as unknown as Response, next);

        expect(res.status).toHaveBeenCalledWith(503);
        expect(res.json).toHaveBeenCalledWith({
            success: false,
            code: "DATABASE_UNAVAILABLE",
            message: "Database service is temporarily unavailable",
        });
        expect(next).not.toHaveBeenCalled();
    });

    it("returns 401 AUTHENTICATION_REQUIRED for App Error", () => {
        const error = new AppError("Authentication required",401,"AUTHENTICATION_REQUIRED")
        expect(error).toBeInstanceOf(AppError);
        errorHandler(error,req as Request,res as unknown as Response,next);
        expect(res.status).toHaveBeenCalledWith(401);
        expect(res.json).toHaveBeenCalledWith({
            success:false,
            code:"AUTHENTICATION_REQUIRED",
            message:"Authentication required"
        });
        expect(next).not.toHaveBeenCalled();
    })

    it("returns 500 INTERNAL_SERVER_ERROR and masks details for an unknown Error", () => {
        const error = new Error("Database credentials leaked");

        errorHandler(error, req as Request, res as unknown as Response, next);
        expect(error).toBeInstanceOf(Error);
        expect(res.status).toHaveBeenCalledWith(500);
        expect(res.json).toHaveBeenCalledWith({
            success: false,
            code: "INTERNAL_SERVER_ERROR",
            message: "Internal server error",
        });
        expect(next).not.toHaveBeenCalled();
    });
});
