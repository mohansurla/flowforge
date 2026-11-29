import {env} from "../config/env.js";
import { SignJWT,jwtVerify } from "jose";
import {z} from "zod";

//generate a JWT access token for a user with a given userId and sessionId
export function signAccessToken(userId: string, sessionId: string): Promise<string> {
    
    const secret = new TextEncoder().encode(env.JWT_ACCESS_SECRET);
    
    const jwt = new SignJWT({sid: sessionId});
    return jwt.setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime(`${env.JWT_ACCESS_TTL_SECONDS}s`).setIssuer(env.JWT_ISSUER).setAudience(env.JWT_AUDIENCE).setSubject(userId).sign(secret); 
}

//schema for the claims in the JWT access token
const claimsSchema = z.object({
    sub: z.uuid(),
    sid: z.uuid(),
});

//verify a JWT access token and return the userId and sessionId if valid
export async function verifyAccessToken(token: string): Promise<{ sub: string, sid: string }> {
    
    const secret = new TextEncoder().encode(env.JWT_ACCESS_SECRET);
    const { payload } = await jwtVerify(token, secret, {
        issuer: env.JWT_ISSUER,
        audience: env.JWT_AUDIENCE,
        algorithms: ["HS256"]
    });
    const { sub, sid } = claimsSchema.parse(payload);
    return { sub, sid };
}
