const env = (globalThis as typeof globalThis & {
    process: { env: Record<string, string | undefined> };
}).process.env;

env.PORT = "3000";
env.DATABASE_URL =
    "postgresql://postgres:password@localhost:5432/flowforge_test";

env.JWT_ACCESS_SECRET =
    "test-only-secret-that-is-at-least-32-characters-long";

env.JWT_ISSUER = "flowforge-test";
env.JWT_AUDIENCE = "flowforge-test-client";
env.JWT_ACCESS_TTL_SECONDS = "900";