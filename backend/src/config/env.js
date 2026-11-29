import { z } from 'zod';
export const envSchema = z.object({
    PORT: z.coerce.number().int().positive().default(3000),
    DATABASE_URL: z.url({ protocol: /^postgres(?:ql)?$/ }),
    JWT_ACCESS_SECRET: z.string().min(32, "JWT_ACCESS_SECRET must be at least 32 characters long"),
    JWT_ISSUER: z.string().trim().min(1, "JWT_ISSUER must be a non-empty string"),
    JWT_AUDIENCE: z.string().trim().min(1, "JWT_AUDIENCE must be a non-empty string"),
    JWT_ACCESS_TTL_SECONDS: z.coerce.number().int().positive().default(900),
});
export const env = envSchema.parse(process.env);
