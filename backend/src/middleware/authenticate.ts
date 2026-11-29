import type { RequestHandler } from "express";
import { errors } from "jose";
import { ZodError } from "zod";
import { AppError } from "../errors/app-error.js";
import { verifyAccessToken } from "../lib/jwt.js";
import { prisma } from "../lib/prisma.js";

const BEARER_REGEX = /^Bearer\s+(\S+)$/i;

export const authenticate: RequestHandler = async (req,res,next)=>{
    const authHeader = req.headers.authorization;
    const match= authHeader?.trim().match(BEARER_REGEX);
    if (!match?.[1]) {
        const error= new AppError("Authentication required",401,"AUTHENTICATION_REQUIRED");
        return next(error);
    }
    const token = match[1];

    try{
        const result = await verifyAccessToken(token);
        const session = await prisma.session.findFirst({
            where:{
                id:result.sid,
                userId:result.sub,
                revokedAt:null,
                expiresAt:{
                    gt:new Date(),
                }
            },
            select:{
                id:true,
            }
        })
        if(!session){
            const error = new AppError("Session is invalid or expired",401,"INVALID_SESSION");
            return next(error);
        }
        req.auth = {
            userId: result.sub,
            sessionId: result.sid,
        };
        return next();
    }catch (error){
        if (error instanceof errors.JOSEError || error instanceof ZodError) {
            return next(new AppError(
                "Invalid or expired access token",
                401,
                "INVALID_ACCESS_TOKEN",
            ));
        }
        return next(error);
    }
};