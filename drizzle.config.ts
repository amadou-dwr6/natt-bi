import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "sqlite",
  schema: "./src/serveur/schema.ts",
  out: "./drizzle",
});
