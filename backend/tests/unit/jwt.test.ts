import {describe, it, expect} from 'vitest';
import {signAccessToken, verifyAccessToken} from '../../src/lib/jwt.js';
import {randomUUID} from 'node:crypto';
import {SignJWT} from 'jose';
import {env} from '../../src/config/env.js';

// Create a secret key for signing the JWTs
const secret = new TextEncoder().encode(env.JWT_ACCESS_SECRET);

// Helper function to create a JWT with custom claims and options
async function tokenWithClaims(claims: Record<string, unknown>, options: {key?: Uint8Array; issuer?: string; audience?: string; expiresIn?: string; algorithm?:string} = {}): Promise<string> {
    const jwt= new SignJWT(claims)
        .setProtectedHeader({alg: options.algorithm ?? 'HS256'})
        .setIssuedAt()
        .setExpirationTime(options.expiresIn ?? '5m')
        .setIssuer(options.issuer ?? env.JWT_ISSUER)
        .setAudience(options.audience ?? env.JWT_AUDIENCE)
    if(claims.sub==="string"){
        jwt.setSubject(claims.sub)
    }
    return jwt.sign(options.key ?? secret);
}

describe('JWT',()=>{
    //test the signAccessToken and verifyAccessToken functions
    it('should sign a jwt access token', async ()=>{
        const userId = randomUUID();
        const sessionId = randomUUID();
        const token = await signAccessToken(userId, sessionId);
        expect(token.split('.')).toHaveLength(3);
        expect(token).toBeTypeOf("string")
    })
    //test the verifyAccessToken function
    it('should verify a jwt access token', async ()=>{
        const userId = randomUUID();
        const sessionId = randomUUID();
        const token = await signAccessToken(userId, sessionId);
        const {sub, sid} = await verifyAccessToken(token);
        expect(sub).toBe(userId);
        expect(sid).toBe(sessionId);
    })
    //tamper with the token and expect verification to fail
    it('should fail to verify a tampered jwt access token', async ()=>{
        const token = await signAccessToken(randomUUID(), randomUUID());
        const tamperedToken = token+"tampered";
        await expect(verifyAccessToken(tamperedToken)).rejects.toThrow();
    })
    //test that a token signed with the wrong secret is rejected
    it('should reject a token signed with the wrong secret', async ()=>{
        const token = await tokenWithClaims({sub: randomUUID(), sid: randomUUID()}, {key: new TextEncoder().encode('a-different-secret-that-is-long-enough')});
        await expect(verifyAccessToken(token)).rejects.toThrow();
    })
    //test that a token with the wrong issuer is rejected
    it('should reject a token with the wrong issuer', async ()=>{
        const token = await tokenWithClaims({sub: randomUUID(), sid: randomUUID()}, {issuer: 'other-issuer'});
        await expect(verifyAccessToken(token)).rejects.toThrow();
    })
    //test that a token with the wrong audience is rejected
    it('should reject a token with the wrong audience', async ()=>{
        const token = await tokenWithClaims({sub: randomUUID(), sid: randomUUID()}, {audience: 'other-audience'});
        await expect(verifyAccessToken(token)).rejects.toThrow();
    })

    //test that a token with the wrong algorithms is rejected
    it('should reject a token with the wrong algorithms', async ()=>{
        const token = await tokenWithClaims({sub: randomUUID(), sid: randomUUID()}, {algorithm: 'HS384'});
        await expect(verifyAccessToken(token)).rejects.toThrow();
    })

    //test that a token with invalid UUID claims is rejected
    it('should reject tokens with invalid UUID claims', async ()=>{
        const invalidSubject = await tokenWithClaims({sub: 'not-a-uuid', sid: randomUUID()});
        const invalidSession = await tokenWithClaims({sub: randomUUID(), sid: 'not-a-uuid'});
        await expect(verifyAccessToken(invalidSubject)).rejects.toThrow();
        await expect(verifyAccessToken(invalidSession)).rejects.toThrow();
    })
    //expired token should fail verification
    it('should fail to verify an expired jwt access token', async ()=>{
        const token = await tokenWithClaims({sub: randomUUID(), sid: randomUUID()}, {expiresIn: '-1s'});
        await expect(verifyAccessToken(token)).rejects.toThrow();
    }) 
})