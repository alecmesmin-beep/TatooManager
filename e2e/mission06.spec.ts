import { test, expect } from "@playwright/test";
test.use({ locale: "fr-FR", reducedMotion: "reduce" });
for (const theme of ["Clair", "Sombre"])
  for (const width of [375, 390, 428]) {
    test("06 · " + theme + " · " + width, async ({ page }, info) => {
      test.setTimeout(100000);
      page.setDefaultTimeout(12000);
      await page.setViewportSize({ width, height: 844 });
      await page.clock.setFixedTime(new Date(2026, 11, 17, 12));
      await page.goto("./");
      await expect(page.getByText("Disponible hors connexion")).toBeVisible();
      await page.context().setOffline(true);
      const button = (name: string) =>
        page.getByRole("button", { name, exact: true });
      const nav = (name: string) => page.locator("nav").getByText(name).click();
      const shot = async (name: string) => {
        await page.evaluate(async () => {
          await document.fonts.ready;
          (document.activeElement as HTMLElement)?.blur();
        });
        await expect
          .poll(() =>
            page.evaluate(
              () =>
                document.body.scrollWidth <= innerWidth &&
                Array.from(document.querySelectorAll("dialog")).every(
                  (d) => d.scrollWidth <= d.clientWidth,
                ),
            ),
          )
          .toBe(true);
        await page.screenshot({
          path: info.outputPath(
            "captures",
            "06-" + theme + "-" + width + "-" + name + ".png",
          ),
          animations: "disabled",
        });
      };
      await page.getByText("Explorer le mode démo").click();
      await page.locator("header").getByLabel("Paramètres").click();
      await button(theme).click();
      await nav("Stocks");
      await button("Encres").click();
      await button("Encre noire").click();
      await expect(page.locator(".ink-groups")).toContainText("112,5 ml");
      await shot("lots");
      await page.locator(".bottle-row button").first().click();
      await button("Utiliser de l’encre").click();
      await button("Capsules").click();
      const dialog = page.locator("dialog");
      await dialog
        .getByRole("button", { name: "L · 2 ml", exact: true })
        .click();
      await dialog.getByLabel("Nombre de capsules", { exact: true }).fill("2");
      await expect(button("Déduire 4 ml")).toBeDisabled();
      await dialog
        .getByLabel("Taille L")
        .selectOption({ label: "Capsules · D-11" });
      await expect(dialog).toContainText("1,87");
      await button("Déduire 4 ml").scrollIntoViewIfNeeded();
      await shot("dosage");
      await button("Déduire 4 ml").click();
      await expect(page.locator(".ink-level")).toContainText("8,63");
      await expect(page.locator(".ink-level")).toContainText("62 %");
      await page.getByText("Utilisations et corrections").click();
      await expect(
        page.getByText("4 ml · 2 capsules L", { exact: true }),
      ).toBeVisible();
      await shot("utilisations");
      await button("Historique du lot").click();
      await page.locator(".journal section summary").first().click();
      await expect(page.locator(".journal")).toContainText("Capsules");
      await shot("journal");
      await button("Retour").click();
      await button("Retour").click();
      await expect(page.locator(".ink-groups")).toContainText("108,5 ml");
      await nav("Stocks");
      await page.getByText("Faire un inventaire").click();
      await page
        .locator(".counts select")
        .last()
        .selectOption({ label: "Cartouches 1203RL · 1203RL" });
      await button("Commencer le comptage").click();
      await page
        .locator(".counts article")
        .first()
        .getByLabel("Unités")
        .fill("11");
      await expect(page.locator(".counts")).toContainText("Écart −2");
      await shot("inventaire");
      await button("Vérifier les écarts").click();
      await expect(button("Confirmer l’inventaire")).toBeDisabled();
      await page.getByLabel("Motif").fill("Contrôle du tiroir");
      await shot("recapitulatif");
      await button("Confirmer l’inventaire").click();
      await expect(
        page.getByText("Inventaire validé", { exact: true }),
      ).toBeVisible();
      await nav("Plus");
      await page.getByText("Historique des mouvements").click();
      await page.getByPlaceholder("Produit, référence ou lot").fill("1203RL");
      await expect(page.locator(".journal")).toContainText("Inventaire");
      await page.getByLabel("Quitter la démo").first().click();
      await nav("Stocks");
      await expect(page.getByText("Faire un inventaire")).toBeVisible();
      await expect(page.getByText("Encre noire")).toHaveCount(0);
    });
  }
test("06 · brouillon personnel après fermeture hors ligne", async ({
  page,
}) => {
  await page.goto("./");
  await expect(page.getByText("Disponible hors connexion")).toBeVisible();
  await page.context().setOffline(true);
  await page.getByLabel("Actions rapides").click();
  await page.getByText("Ajouter un produit").click();
  await page.getByLabel("Référence").fill("0006");
  await page.getByLabel("Nom", { exact: true }).fill("Essai");
  await page.getByRole("button", { name: "Créer le produit" }).click();
  await page.locator("nav").getByText("Stocks").click();
  await page.getByText("Faire un inventaire").click();
  await page.getByText("Commencer le comptage").click();
  await expect(page.getByText("Enregistrer le brouillon")).toBeVisible();
  await page.getByLabel("Unités").fill("4");
  await page.getByText("Enregistrer le brouillon").click();
  await expect(
    page.getByRole("status").filter({ hasText: "Brouillon enregistré" }),
  ).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Unités")).toHaveValue("4");
  await page.getByText("Annuler l’inventaire").click();
  await expect(page.getByText("Aucun inventaire")).toBeVisible();
});
