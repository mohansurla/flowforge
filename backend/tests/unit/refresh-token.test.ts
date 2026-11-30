import { describe, it, expect } from "vitest";
import { generateRefreshToken, hashRefreshToken } from "../../src/lib/refresh-token.js";

describe("Refresh Token utils", () => {
    it("generates a 43-character Base64URL token", () => {
        const token = generateRefreshToken();

        expect(token).toHaveLength(43);
        expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
    });

    it("generates different tokens", () => {
        expect(generateRefreshToken()).not.toBe(generateRefreshToken());
    });

    it("generates the same hash for the same input", () => {
        expect(hashRefreshToken("refresh-token")).toBe(hashRefreshToken("refresh-token"));
    });

    it("matches the known SHA-256 digest", () => {
        expect(hashRefreshToken("abc"))
            .toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    });

    it("generates a 64-character hexadecimal hash", () => {
        const hash = hashRefreshToken("refresh-token");

        expect(hash).toHaveLength(64);
        expect(hash).toMatch(/^[a-f0-9]{64}$/);
    });

    it("generates different hashes for different inputs", () => {
        expect(hashRefreshToken("refresh-token-one"))
            .not.toBe(hashRefreshToken("refresh-token-two"));
    });

    it("does not return the raw token as its hash", () => {
        const token = generateRefreshToken();

        expect(hashRefreshToken(token)).not.toBe(token);
    });
});