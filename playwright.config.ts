import { existsSync } from "node:fs";
import { chromium, defineConfig } from "@playwright/test";
// En poste Linux hors ligne, utiliser Chromium système si le navigateur
// de Playwright manque. En CI, conserver strictement les versions épinglées.
const executablePath =
  process.env.CHROMIUM_PATH ??
  (!process.env.CI &&
  !existsSync(chromium.executablePath()) &&
  existsSync("/usr/bin/chromium")
    ? "/usr/bin/chromium"
    : undefined);
const baseURL = "http://127.0.0.1:4173/TatooManager/";
export default defineConfig({
  testDir: "e2e",
  use: { baseURL },
  projects: [
    {
      name: "chromium",
      use: {
        browserName: "chromium",
        launchOptions: { executablePath },
      },
    },
    { name: "webkit", use: { browserName: "webkit" } },
  ],
  webServer: {
    command: "npm run preview -- --host 127.0.0.1 --strictPort",
    url: baseURL,
  },
});
