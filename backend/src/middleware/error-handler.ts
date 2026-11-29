import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import { Prisma } from "../../generated/prisma/client.js";
import { AppError } from "../errors/app-error.js";

const INITIALIZATION_ERROR_CODES = new Set([
    "P1001",
    "P1002",
]);

const REQUEST_ERROR_CODES = new Set([
    "P2024",
]);

export const errorHandler:ErrorRequestHandler=(err,_req,res,_next)=>{
    
    if(err instanceof ZodError){
        return res.status(400).json({
            success:false,
            code:"VALIDATION_ERROR",
            message:"Request validation failed",
            errors:err.issues,
        });
    }
    if(err instanceof Prisma.PrismaClientInitializationError){
        if(err.errorCode !== undefined && INITIALIZATION_ERROR_CODES.has(err.errorCode)){
            return res.status(503).json({
                success:false,
                code:"DATABASE_UNAVAILABLE",
                message:"Database service is temporarily unavailable"
            })
        }
    }
    if(err instanceof Prisma.PrismaClientKnownRequestError){
        if(err.code==="P2002"){
            return res.status(409).json({
                success:false,
                code:"RESOURCE_CONFLICT",
                message:"A resource with the provided unique value already exists."
            })
        }
        
        if(REQUEST_ERROR_CODES.has(err.code)){
            return res.status(503).json({
                success:false,
                code:"DATABASE_UNAVAILABLE",
                message:"Database service is temporarily unavailable"
            })
        }
        
    }
    if(err instanceof AppError){
        return res.status(err.statusCode).json({
            success:false,
            code:err.code,
            message:err.message   
        })
    }

    return res.status(500).json({
        success:false,
        code:"INTERNAL_SERVER_ERROR",
        message:"Internal server error"
    })
}

