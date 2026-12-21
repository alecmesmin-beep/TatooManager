import { test, expect } from "@playwright/test";
test.use({ locale: "fr-FR", reducedMotion: "reduce" });
for (const theme of ["Sombre", "Clair"])
  test("05A · " + theme, async ({ page }, info) => {
    test.setTimeout(80000);
    await page.setViewportSize({
      width: theme === "Clair" ? 360 : 390,
      height: 844,
    });
    await page.clock.setFixedTime(new Date(2026, 11, 17, 12));
    await page.goto("./");
    await expect(page.getByText("Disponible hors connexion")).toBeVisible();
    await page.context().setOffline(true);
    await page.getByText("Explorer le mode démo").click();
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true });
    const field = (name: string) => page.getByLabel(name, { exact: true });
    const dialog = page.locator("dialog");
    const shot = async (name: string) => {
      await page.evaluate(async () => {
        await document.fonts.ready;
        (document.activeElement as HTMLElement)?.blur();
        window.scrollTo(0, 0);
        document.querySelector("dialog")?.scrollTo(0, 0);
      });
      await expect
        .poll(() =>
          page.evaluate(() => document.body.scrollWidth <= innerWidth),
        )
        .toBe(true);
      await page.screenshot({
        path: info.outputPath("captures", "05A-" + theme + "-" + name + ".png"),
        animations: "disabled",
      });
    };
    await page.locator("header").getByLabel("Paramètres").click();
    await button(theme).click();
    await page.locator("nav").getByText("Stocks").click();
    await button("Cartouches").click();
    for (const [label, n] of [
      ["RS", 1],
      ["M1", 1],
      ["RL", 3],
    ] as const) {
      await button(label).click();
      await expect(page.locator(".products .stock-row")).toHaveCount(n);
    }
    await shot("1-cartouches");
    await button("Filtres").click();
    await dialog.getByText("0,35", { exact: true }).click();
    await dialog.getByText("5", { exact: true }).click();
    await expect(button("Afficher 1 référence")).toBeVisible();
    await shot("2-filtres");
    await button("Afficher 1 référence").click();
    await button("Enregistrer ce filtre").click();
    await field("Nom du filtre").fill("Lignes fines");
    await button("Mémoriser").click();
    // Attendre la fin de l’écriture et le repli du formulaire avant de viser la fiche.
    await expect(button("★ Lignes fines")).toBeVisible();
    await expect(field("Nom du filtre")).toBeHidden();
    await button("Cartouches 1205RL").click();
    await button("Retour").click();
    await expect(page.locator(".products .stock-row")).toHaveCount(1);
    await button("Filtres").click();
    await button("Réinitialiser").click();
    await button("Annuler").click();
    await expect(page.locator(".products .stock-row")).toHaveCount(1);
    await button("RS").click();
    await expect(page.getByText("Aucun résultat")).toBeVisible();
    await button("★ Lignes fines").click();
    await button("Nouveau produit").click();
    await field("Marque").fill("Mast Pro");
    await field("Référence").fill("1207RS ELT");
    await field("Nom").fill("Cartouches 1207RS ELT");
    await expect(field("Configuration")).toHaveValue("Round Shader");
    await expect(field("Taper")).toHaveValue("Extra Long");
    await shot("3-creation");
    await field("Aiguilles").fill("9");
    await field("Référence").fill(" 1005rl ");
    await expect(field("Aiguilles")).toHaveValue("9");
    await expect(field("Diamètre (mm)")).toHaveValue("0,30");
    await button("Retour").click();
    await button("Encres").click();
    await expect(page.locator(".configurations")).toHaveCount(0);
    await button("Encre noire").click();
    await expect(page.locator(".ink-stats b")).toHaveText(["6", "5", "1"]);
    await shot("4-lots");
    await page.locator(".bottle-row button").first().click();
    await expect(page.locator(".ink-level")).toContainText("75 %");
    await shot("5-flacon");
    await button("Utiliser de l’encre").click();
    await button("Capsules").click();
    await field("Nombre de capsules").fill("2");
    await button("50 %").click();
    await expect(dialog).toContainText("0,47");
    await button("100 %").click();
    await expect(dialog).toContainText("0,93");
    await shot("6-dosage");
    await button("Déduire 2 ml").click();
    await expect(page.locator(".ink-level")).toContainText("20,5 ml");
    await button("Utiliser de l’encre").click();
    await page.setViewportSize({ width: 360, height: 430 });
    await field("Volume (ml)").fill("25");
    await expect(dialog.locator(".cta")).toBeDisabled();
    await field("Volume (ml)").fill("0,5");
    await button("Déduire 0,5 ml").scrollIntoViewIfNeeded();
    await button("Annuler").click();
    await expect(page.locator(".ink-level")).toContainText("20,5 ml");
  });
test("05A · premier usage et dernier ml hors démo après relance hors ligne", async ({
  page,
}) => {
  test.setTimeout(80000);
  page.setDefaultTimeout(10000);
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("./");
  await expect(page.getByText("Disponible hors connexion")).toBeVisible();
  await page.context().setOffline(true);
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const field = (name: string) => page.getByLabel(name, { exact: true });
  await button("Actions rapides").click();
  await page.getByText("Ajouter un produit").click();
  await page
    .locator(".product-form select")
    .first()
    .selectOption({ label: "Encres" });
  await field("Référence").fill("Test-01");
  await field("Nom").fill("Encre fictive");
  await page.getByLabel(/Prix par/).fill("14");
  await button("Créer le produit").click();
  await button("Ajouter du stock").click();
  await field("Lot fabricant").fill("000-1");
  await field("Péremption").fill("2099-12-31");
  await button("Ajouter 1 flacon").click();
  await page.locator(".bottle-row button").click();
  await button("Utiliser de l’encre").click();
  await page.locator("dialog").getByLabel("Durée fabricant").fill("6");
  await field("Volume (ml)").fill("29");
  await button("Déduire 29 ml").click();
  await expect(page.locator(".ink-level .gauge b")).toHaveText("1 ml");
  await page.reload();
  await page.locator("nav").getByText("Stocks").click();
  await button("Encre fictive").click();
  await expect(page.locator(".ink-stats b")).toHaveText(["1", "1"]);
  await page.locator(".bottle-row button").click();
  await button("Utiliser de l’encre").click();
  await field("Volume (ml)").fill("1");
  await button("Déduire 1 ml").click();
  await expect(page.locator(".ink-stats b")).toHaveText(["0", "0"]);
  await expect(page.locator(".bottle-row")).toContainText("Terminé");
});
