import { migrate } from "drizzle-orm/libsql/migrator";
import { fileURLToPath } from "node:url";
import type { Base } from "./base";

export async function migrer(base: Base): Promise<void> {
  await migrate(base, { migrationsFolder: fileURLToPath(new URL("../../drizzle", import.meta.url)) });
}
