import { describe, expect, it } from "vitest";
import { envSchema } from "../../src/config/env";

describe("Environment schema", () => {
  it("accepts PostgreSQL connection strings", () => {
    expect(envSchema.shape.DATABASE_URL.safeParse("postgres://user:pass@localhost:5432/app").success).toBe(true);
    expect(envSchema.shape.DATABASE_URL.safeParse("postgresql://user:pass@localhost:5432/app").success).toBe(true);
  });

  it("rejects non-PostgreSQL URLs", () => {
    expect(envSchema.shape.DATABASE_URL.safeParse("https://example.com").success).toBe(false);
  });
});
