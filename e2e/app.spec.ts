import { join, relative, sep } from "node:path";
import { readdirSync } from "node:fs";
import { test, expect } from "@playwright/test";
for (const width of [375, 820, 1280]) {
  test(
    "stockage et mode avion " + width,
    async ({ page, context, baseURL }) => {
      const unexpected: string[] = [];
      // WebKit reports sw.js as a fetch. Only exact static URLs may be read.
      const resources = new Set([
        baseURL,
        ...readdirSync("dist", { recursive: true, withFileTypes: true })
          .filter((entry) => entry.isFile())
          .map(
            (entry) =>
              new URL(
                relative("dist", join(entry.parentPath, entry.name))
                  .split(sep)
                  .join("/"),
                baseURL,
              ).href,
          ),
      ]);
      context.on("request", (r) => {
        if (r.method() !== "GET" || !resources.has(r.url()))
          unexpected.push(r.url());
      });
      await page.setViewportSize({ width, height: 812 });
      await page.goto("./");
      await expect(page.getByText("Disponible hors connexion")).toBeVisible();
      await expect(page.locator("body")).toHaveJSProperty("scrollWidth", width);
      await page.getByText("Stocks", { exact: true }).click();
      await expect(
        page.getByRole("heading", { name: "Produits et stocks" }),
      ).toBeVisible();
      await page
        .locator("header")
        .getByRole("link", { name: "Paramètres" })
        .click();
      await page.getByText("Sombre").click();
      await expect
        .poll(() =>
          page.evaluate(async () => {
            const db = await new Promise<IDBDatabase>((resolve) => {
              const req = indexedDB.open("TatooManager");
              req.onsuccess = () => resolve(req.result);
            });
            return new Promise((resolve) => {
              const r = db
                .transaction("settings")
                .objectStore("settings")
                .get("theme");
              r.onsuccess = () => {
                db.close();
                resolve(r.result?.value);
              };
            });
          }),
        )
        .toBe("Sombre");
      const worker = await page.evaluate(async () => {
        const registration = await navigator.serviceWorker.ready;
        return {
          scope: registration.scope,
          script: registration.active?.scriptURL,
        };
      });
      expect(worker).toEqual({ scope: baseURL, script: baseURL + "sw.js" });
      await context.setOffline(true);
      await page.reload();
      await expect(page.getByText("Sombre")).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await page.getByText("Accueil").click();
      await expect(
        page.getByRole("heading", { name: /Bonjour|Bonsoir/ }),
      ).toBeVisible();
      expect(unexpected).toEqual([]);
    },
  );
}
test("manifest et icônes", async ({ request, page, baseURL }) => {
  await page.goto("./");
  await expect(page.locator('link[rel="manifest"]')).toHaveJSProperty(
    "href",
    baseURL + "manifest.webmanifest",
  );
  const apple = page.locator('link[rel="apple-touch-icon"]');
  await expect(apple).toHaveJSProperty("href", baseURL + "icon-180.png");
  await expect(apple).toHaveAttribute("sizes", "180x180");
  const applePng = await (await request.get("icon-180.png")).body();
  expect([applePng.readUInt32BE(16), applePng.readUInt32BE(20)]).toEqual([
    180, 180,
  ]);
  const manifest = await (await request.get("manifest.webmanifest")).json();
  expect(manifest).toMatchObject({
    name: "TatooManager",
    display: "standalone",
    start_url: "./",
    scope: "./",
  });
  for (const size of [192, 512]) {
    const icon = manifest.icons.find(
      (i: { sizes: string }) => i.sizes === size + "x" + size,
    );
    const png = await (await request.get(icon.src)).body();
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([size, size]);
  }
});

test("migration 0.1.0 puis réouverture hors ligne", async ({
  page,
  context,
}) => {
  // Page neutre de la même origine sans lancer l'application.
  await page.route("**/TatooManager/seed", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: "<title>Migration</title>",
    }),
  );
  await page.goto("./seed");
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        // Dexie multiplie les versions logiques par dix dans IndexedDB.
        const request = indexedDB.open("TatooManager", 10);
        request.onupgradeneeded = () => {
          const store = request.result.createObjectStore("settings", {
            keyPath: "key",
          });
          store.add({ key: "theme", value: "Sombre" });
        };
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          request.result.close();
          resolve();
        };
      }),
  );
  await page.goto("./#parametres");
  await expect(page.getByText("v0.10.0")).toBeVisible();
  await expect(page.getByText("Sombre")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByText("Disponible hors connexion")).toBeVisible();
  const info = await page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const req = indexedDB.open("TatooManager");
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const db = req.result;
          resolve({
            version: db.version,
            tables: Array.from(db.objectStoreNames),
          });
          db.close();
        };
      }),
  );
  expect(info).toEqual({
    version: 110,
    tables: expect.arrayContaining([
      "skills",
      "sessionAnnotations",
      "sessionTemplates",
      "objectives",
      "comparisonNotes",
      "settings",
      "sessions",
      "movements",
      "lots",
      "clients",
      "projects",
      "finances",
    ]),
  });
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText("Sombre")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("journal IndexedDB hors réseau et concurrence", async ({
  page,
  context,
}) => {
  // Le code métier sans interface est compilé en mémoire, hors de dist.
  const { build } = await import("vite");
  const bundle = await build({
    configFile: false,
    logLevel: "error",
    publicDir: false,
    build: {
      write: false,
      lib: {
        entry: "e2e/browser-ledger.ts",
        name: "LedgerProbe",
        formats: ["iife"],
      },
    },
  });
  const result = Array.isArray(bundle) ? bundle[0] : bundle;
  if (!("output" in result))
    throw new Error("Compilation du test indisponible");
  const chunk = result.output.find((file) => file.type === "chunk");
  if (!chunk) throw new Error("Script de test indisponible");
  await page.goto("./");
  await expect(page.getByText("Disponible hors connexion")).toBeVisible();
  await context.setOffline(true);
  await page.addScriptTag({ content: chunk.code });
  const stats = await page.evaluate(() => LedgerProbe.testLedger());
  const draft = await page.evaluate(() => LedgerProbe.saveOffline());
  await page.reload();
  await page.addScriptTag({ content: chunk.code });
  expect(
    await page.evaluate((data) => LedgerProbe.resumeOffline(data), draft),
  ).toEqual({ minutes: 90, next: "Dégradés", confirmed: 1 });
  expect(stats).toEqual({
    statuses: ["fulfilled", "rejected"],
    balance: { quantity: 0, valueCents: 0 },
    entries: 2,
  });
});

declare const LedgerProbe: typeof import("./browser-ledger");
