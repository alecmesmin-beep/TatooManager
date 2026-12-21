import { test, expect } from "@playwright/test";

for (const width of [375, 390, 428, 820, 1280]) {
  test(
    "Tableau de bord, thèmes et navigation à " + width + " px",
    async ({ page, context }, info) => {
      test.setTimeout(60_000);
      await page.setViewportSize({ width, height: width >= 820 ? 960 : 844 });
      await page.clock.setFixedTime(new Date(2026, 11, 17, 9, 41));
      await page.goto("./");
      const home = page.getByRole("link", { name: "Accueil", exact: true });
      const settings = page
        .locator("header")
        .getByRole("link", { name: "Paramètres" });
      await expect(page.getByText("Disponible hors connexion")).toBeVisible();
      await expect(page.locator(".stats strong")).toHaveText(["0", "0", "0"]);
      await context.setOffline(true);
      await page.reload();

      for (const theme of ["Sombre", "Clair"]) {
        async function check(screen: string) {
          await page.mouse.move(1, 1);
          await page.evaluate(async () => {
            await document.fonts.ready;
            await Promise.all([...document.images].map((img) => img.decode()));
          });
          await expect(page.locator("body")).toHaveJSProperty(
            "scrollWidth",
            width,
          );
          if (info.project.name === "chromium")
            await page.screenshot({
              path: info.outputPath(
                "captures",
                width + "-" + theme + "-" + screen + ".png",
              ),
              animations: "disabled",
            });
        }
        await settings.click();
        await page.getByText(theme, { exact: true }).click();
        await expect(page.locator("html")).toHaveAttribute(
          "data-theme",
          theme === "Sombre" ? "dark" : "light",
        );
        await check("parametres");
        await home.click();
        await expect(page.getByText("Aucune séance finalisée")).toBeVisible();
        await check("vide");
        await page.getByText("Explorer le mode démo").click();
        await expect(page.locator(".stats strong")).toHaveText([
          "21",
          "5",
          "1",
        ]);
        await home.click();
        await expect(page.getByText("Bonjour Alec")).toBeVisible();
        await expect(page.getByText("En rupture")).toBeVisible();
        await check("accueil");
        await page
          .getByRole("button", { name: "Nouvelle séance", exact: true })
          .click();
        await expect(page.getByText(/sur peau synthétique/)).toBeVisible();
        await page.getByRole("button", { name: "Fermer" }).click();
        await page.getByRole("button", { name: "Actions rapides" }).click();
        await expect(page.locator("dialog .row")).toHaveCount(11);
        await check("actions");
        await page.getByText("Ajouter un produit").click();
        await expect(
          page.getByRole("heading", { name: "Nouvelle cartouche" }),
        ).toBeVisible();
        for (const label of ["Stocks", "Séances", "Plus"]) {
          await page.locator("nav").getByText(label, { exact: true }).click();
          await expect(page.locator("nav [aria-current]")).toHaveText(label);
          await check(label);
        }
        await page.getByText("Personnalisation").click();
        await expect(page.getByLabel("Prénom")).toBeVisible();
        await check("disposition");
        if (theme === "Sombre")
          await page.locator("header").getByLabel("Quitter la démo").click();
      }
      await page.getByRole("button", { name: "Recherche globale" }).click();
      await page.getByRole("searchbox").fill("1203rl");
      await expect(page.getByText("Cartouches 1203RL").first()).toBeVisible();
      await page.getByRole("button", { name: "Fermer" }).click();
      await page.getByRole("button", { name: "Quitter la démo" }).click();
      await expect(page.locator(".stats strong")).toHaveText(["0", "0", "0"]);
      await page.reload();
      await expect(page.getByText("Aucune séance finalisée")).toBeVisible();
    },
  );
}
