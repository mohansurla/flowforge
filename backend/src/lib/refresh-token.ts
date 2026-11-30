import { randomBytes,createHash } from "node:crypto";

export function generateRefreshToken():string{
    const refreshToken = randomBytes(32).toString('base64url');
    return refreshToken;
}

export function hashRefreshToken(token:string):string{
    const tokenHash = createHash("sha256").update(token).digest("hex");
    return tokenHash;
}
