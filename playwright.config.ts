import { defineConfig } from "@playwright/test";
const baseURL = "http://127.0.0.1:4173/TatooManager/";
export default defineConfig({
  testDir: "e2e",
  use: { baseURL },
  projects: [
    {
      name: "chromium",
      use: {
        browserName: "chromium",
        launchOptions: { executablePath: process.env.CHROMIUM_PATH },
      },
    },
    { name: "webkit", use: { browserName: "webkit" } },
  ],
  webServer: {
    command: "npm run preview -- --host 127.0.0.1 --strictPort",
    url: baseURL,
  },
});
