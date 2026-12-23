import { existsSync } from "node:fs";
import { defineConfig } from "@playwright/test";

const PORT = 3200;
const chromium = "/opt/pw-browsers/chromium";

/** Lance la version de production (faire `npm run build` avant) sur une base jetable. */
export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: "fr-FR",
    contextOptions: { reducedMotion: "reduce" },
    viewport: { width: 390, height: 844 },
    launchOptions: existsSync(chromium) ? { executablePath: chromium } : {},
  },
  webServer: {
    command: `npm run db:reset && npm run start -- -p ${PORT}`,
    url: `http://localhost:${PORT}/connexion`,
    env: {
      DATABASE_URL: "file:e2e.db", DATABASE_AUTH_TOKEN: "", DEMO: "1",
      APP_ADRESSE: `http://localhost:${PORT}`, SMTP_HOTE: "127.0.0.1", SMTP_PORT: "3225", SMTP_UTILISATEUR: "", SMTP_MOT_DE_PASSE: "",
    },
  },
});
