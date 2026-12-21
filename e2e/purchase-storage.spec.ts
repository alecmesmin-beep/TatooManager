import { test, expect } from "@playwright/test";
test("07 · démo persistante isolée après fermeture en mode avion", async ({
  page,
  context,
  baseURL,
}) => {
  await page.goto("./");
  await expect(page.getByText("Disponible hors connexion")).toBeVisible();
  await context.setOffline(true);
  await page.getByText("Explorer le mode démo").click();
  await page.locator("nav").getByText("Stocks").click();
  await page
    .getByRole("button", { name: "Ajouter 1205RL", exact: true })
    .click();
  await page.getByLabel("Lot fabricant").fill("TEST-07");
  await page.getByLabel("Péremption", { exact: true }).fill("2099-12-31");
  await page
    .getByRole("button", { name: "Ajouter 20 cartouches", exact: true })
    .click();
  await expect(page.locator(".products .stock-row strong").first()).toHaveText(
    "20",
  );
  await page.close();
  const next = await context.newPage();
  await next.goto(baseURL + "#stocks");
  await expect(next.locator(".products .stock-row strong").first()).toHaveText(
    "20",
  );
  await next.locator("header").getByLabel("Quitter la démo").click();
  await expect(next.locator(".stats strong")).toHaveText(["0", "0", "0"]);
  await next.reload();
  await expect(next.locator(".stats strong")).toHaveText(["0", "0", "0"]);
});
