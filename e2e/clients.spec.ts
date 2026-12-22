import { test, expect } from "@playwright/test";
import { build } from "vite";
declare const ClientProbe: typeof import("./browser-clients");
test("D05 I01 I02 I03 I04 · séance en démo, photo orientée et relance hors ligne", async ({
  page,
  context,
}) => {
  test.setTimeout(60000);
  const bundle = await build({
    configFile: false,
    logLevel: "error",
    publicDir: false,
    build: {
      write: false,
      lib: {
        entry: "e2e/browser-clients.ts",
        name: "ClientProbe",
        formats: ["iife"],
      },
    },
  });
  const result = Array.isArray(bundle) ? bundle[0] : bundle;
  if (!("output" in result))
    throw new Error("Compilation du test indisponible");
  const chunk = result.output.find((f) => f.type === "chunk")!;
  await page.goto("./");
  await expect(page.getByText("Disponible hors connexion")).toBeVisible();
  await context.setOffline(true);
  await page.addScriptTag({ content: chunk.code });
  expect(await page.evaluate(() => ClientProbe.create())).toEqual({
    cancel: true,
    invalid: true,
  });
  await page.reload();
  await page.addScriptTag({ content: chunk.code });
  expect(await page.evaluate(() => ClientProbe.read())).toEqual({
    width: 40,
    height: 80,
    exif: false,
    shared: true,
    photos: 1,
    real: 0,
    visits: 5,
    price: 0,
    blocked: true,
  });
});
