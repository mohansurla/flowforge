import { describe,it,expect } from 'vitest';
import {AppError} from "../../src/errors/app-error"
describe("Should verify AppError",()=>{
    it("create an instance of AppError",()=>{
        const error = new AppError("Unauthorized",401,"AUTHENTICATION_REQUIRED",false);
        expect(error).toBeInstanceOf(Error);
        expect(error).toBeInstanceOf(AppError);
        expect(error.message).toBe("Unauthorized");
        expect(error.statusCode).toBe(401);
        expect(error.code).toBe("AUTHENTICATION_REQUIRED");
        expect(error.isOperational).toBe(false);
    })
    it("verify default argument",()=>{
        const error = new AppError("Unauthorized",401,"AUTHENTICATION_REQUIRED");
        expect(error.isOperational).toBe(true);
    })
});