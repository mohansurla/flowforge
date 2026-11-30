
import { describe, it, expect, beforeAll } from "vitest";
import {
  hashPassword,
  verifyPassword,
} from "../../src/lib/password.js";

const TEST_PASSWORD = "StrongPassword123!";

describe("password utility", () => {
  let hash: string;

  beforeAll(async () => {
    hash = await hashPassword(TEST_PASSWORD);
  });

  it("should generate an Argon2id hash", () => {
    expect(hash.startsWith("$argon2id$")).toBe(true);
  });

  it("should generate different hashes for the same password", async () => {
    const hash1 = await hashPassword(TEST_PASSWORD);

    expect(hash).not.toEqual(hash1);
  });

  it("should verify the correct password", async () => {
    const result = await verifyPassword(TEST_PASSWORD, hash);

    expect(result).toBe(true);
  });

  it("should reject an incorrect password", async () => {
    const result = await verifyPassword("WrongPassword123!", hash);

    expect(result).toBe(false);
  });

  it("should reject a malformed hash", async () => {
    await expect(
      verifyPassword(TEST_PASSWORD, "invalid-hash"),
    ).rejects.toThrow();
  });
});
