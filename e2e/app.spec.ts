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
      await expect(page.getByText(/Produits, lots/)).toBeVisible();
      await page.getByText("Paramètres").click();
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
        page.getByRole("heading", { name: "Tableau de bord" }),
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
