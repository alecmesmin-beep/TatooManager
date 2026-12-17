import { test, expect } from "@playwright/test";
test.use({
  locale: "fr-FR",
  viewport: { width: 390, height: 844 },
  reducedMotion: "reduce",
});
for (const theme of ["Clair", "Sombre"])
  test("Lots et péremptions · " + theme, async ({ page }, info) => {
    test.setTimeout(80000);
    await page.clock.setFixedTime(new Date(2026, 11, 17, 12));
    await page.goto("./");
    await expect(page.getByText("Disponible hors connexion")).toBeVisible();
    await page.context().setOffline(true);
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true });
    const shot = async (name: string) => {
      await page.evaluate(async () => {
        await document.fonts.ready;
        window.scrollTo(0, 0);
        document.querySelector("dialog")?.scrollTo(0, 0);
      });
      await expect(page.locator("body")).toHaveJSProperty("scrollWidth", 390);
      await page.screenshot({
        path: info.outputPath("captures", "05-" + theme + "-" + name + ".png"),
        animations: "disabled",
      });
    };
    await page.getByText("Explorer le mode démo").click();
    await page.locator("header").getByLabel("Paramètres").click();
    await button(theme).click();
    await page.locator("nav").getByText("Stocks").click();
    const amount = page.getByLabel("Quantité", { exact: true });
    for (const [number, date, n] of [
      ["MP-125", "2027-12-31", "18"],
      ["MP-482", "2028-09-30", "2"],
    ]) {
      await button("Ajouter 1205RL").click();
      if (n === "18") await button("Unités").click();
      await amount.fill(n);
      await page.getByLabel("Lot fabricant").fill(number);
      await page.getByLabel("Péremption", { exact: true }).fill(date);
      if (n === "2") await shot("reception");
      await button("Ajouter " + (n === "2" ? 40 : 18) + " cartouches").click();
    }
    await button("Retirer 1205RL").click();
    await amount.fill("2");
    await expect(page.locator(".batch-choice").first()).toContainText("MP-125");
    await shot("retrait");
    await button("Retirer 2 cartouches").click();
    await expect(
      page.locator(".products .stock-row strong").first(),
    ).toHaveText("56");
    await page.locator('a[href="#lots"]').first().click();
    await page.getByPlaceholder("Produit, référence ou lot").fill("MP-482");
    await page.locator(".lot-card").click();
    await page.getByLabel("Motif").fill("Contrôle");
    await button("Mettre en quarantaine").click();
    await expect(button("Lever la quarantaine")).toBeVisible();
    await button("Retour").click();
    await page.getByPlaceholder("Produit, référence ou lot").fill("");
    await shot("lots");
    await page
      .locator(".lot-card")
      .filter({ hasText: /NO-17.*Flacon 2/ })
      .first()
      .click();
    await expect(
      page.getByText("30/06/2027", { exact: true }).first(),
    ).toBeVisible();
    await page.getByText("Ouvrir ce flacon").click();
    await page.getByLabel("Ouvert le").fill("2026-06-29");
    await page.getByLabel("Durée fabricant").fill("6");
    await button("Confirmer l’ouverture").click();
    await expect(page.locator(".specs .warm dd")).toHaveText("29/12/2026");
    await shot("flacon");
  });
