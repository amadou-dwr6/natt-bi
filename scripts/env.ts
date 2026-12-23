/** Charge .env s'il existe : les scripts tournent hors de Next.js. */
import { existsSync } from "node:fs";

for (const f of [".env.local", ".env"]) if (existsSync(f)) process.loadEnvFile(f);

export const url = process.env.DATABASE_URL ?? "file:calebasse.db";
export const jeton = process.env.DATABASE_AUTH_TOKEN;
