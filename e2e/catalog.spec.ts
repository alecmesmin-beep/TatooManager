import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { test, expect, type Page } from "@playwright/test";

async function offline(page: Page) {
  await page.goto("./");
  await expect(page.getByText("Disponible hors connexion")).toBeVisible();
  await page.context().setOffline(true);
  await page.reload();
}
for (const width of [375, 390, 428, 820, 1280]) {
  test("Catalogue et gestes à " + width + " px", async ({ page }, info) => {
    test.setTimeout(100000);
    await page.setViewportSize({ width, height: width >= 820 ? 960 : 844 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await offline(page);
    await page.getByText("Explorer le mode démo").click();
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true });
    for (const theme of ["Sombre", "Clair"]) {
      const shot = async (name: string) => {
        await page.mouse.move(1, 1);
        await page.evaluate(async () => {
          await document.fonts.ready;
          window.scrollTo(0, 0);
        });
        await expect(page.locator("body")).toHaveJSProperty(
          "scrollWidth",
          width,
        );
        if (info.project.name === "chromium")
          await page.screenshot({
            path: info.outputPath(
              "captures",
              width + "-" + theme + "-04-" + name + ".png",
            ),
            animations: "disabled",
          });
      };
      await page.locator("header").getByLabel("Paramètres").click();
      await button(theme).click();
      await page.locator("nav").getByText("Stocks").click();
      await expect(page.locator(".stats strong")).toHaveText(["21", "5", "1"]);
      await shot("catalogue");
      await button("Cartouches 1205RL").click();
      await expect(page.getByText("Coût unitaire")).toBeVisible();
      await shot("fiche");
      await button("Ajouter du stock").click();
      await expect(button("Ajouter 20 cartouches")).toBeVisible();
      await shot("ajustement");
      await button("Annuler").click();
      await button("Retour").click();
      await button("Nouveau produit").click();
      await page.getByLabel("Marque", { exact: true }).fill("Mast Pro");
      await page.getByLabel("Référence", { exact: true }).fill("1207M1");
      await page.getByLabel("Nom", { exact: true }).fill("Cartouches 1207M1");
      await page.getByLabel(/Prix par/).fill("24,00");
      await page.getByLabel(/Prix par/).blur();
      await shot("creation");
      if (width === 390 && info.project.name === "chromium") {
        await page.getByText("Détails et rangement").click();
        await page.evaluate(() =>
          window.scrollTo(0, document.body.scrollHeight),
        );
        await page.screenshot({
          path: info.outputPath(
            "captures",
            width + "-" + theme + "-04-complements.png",
          ),
          animations: "disabled",
        });
      }
      await button("Retour").click();
      await button("Catégories").click();
      await expect(page.locator(".stock-row")).toHaveCount(6);
      await shot("categories");
      if (width === 390) {
        await button("Modifier Cartouches").click();
        await shot("categorie-edition");
        await button("Fermer").click();
      }
      await button("Retour").click();
      await button("À réapprovisionner (6)").click();
      await expect(page.locator(".summary")).toContainText(/80,00/);
      await expect
        .poll(() =>
          page
            .locator(".purchase")
            .evaluateAll((rows) =>
              Math.max(...rows.map((r) => r.clientHeight)),
            ),
        )
        .toBeLessThan(140);
      await shot("reassort");
      await button("Augmenter 1205RL").click();
      await expect(page.locator(".summary")).toContainText(/104,00/);
      await page.getByLabel("Sélectionner 1205RL").uncheck();
      await expect(page.locator(".summary")).toContainText(/56,00/);
      await button("Préparer la commande").click();
      await expect(page.getByLabel("Liste à copier")).not.toHaveValue(/1205RL/);
      if (width === 390) await shot("liste");
      await button("Fermer").click();
      await button("Retour").click();
      await button("Import et export CSV").click();
      await shot("csv");
    }
    await button("Retour").click();
    await button("Ajouter 1205RL").click();
    await page.getByLabel("Quantité", { exact: true }).fill("3");
    await page.getByLabel("Lot fabricant").fill("00-MP");
    await page.getByLabel("Péremption", { exact: true }).fill("2099-12-31");
    await button("Ajouter 60 cartouches").click();
    await expect(page.locator(".stats strong")).toHaveText(["21", "5", "0"]);
    await button("Retirer 1205RL").click();
    await page.getByLabel("Quantité", { exact: true }).fill("61");
    await expect(button("Retirer 61 cartouches")).toBeDisabled();
    await page.getByLabel("Quantité", { exact: true }).fill("2");
    await button("Retirer 2 cartouches").click();
    await expect(
      page.locator(".products .stock-row strong").first(),
    ).toHaveText("58");
    await page.locator("nav").getByText("Accueil").click();
    await expect(page.locator(".stats strong")).toHaveText(["21", "5", "0"]);
    await button("Quitter la démo").click();
    await expect(page.locator(".stats strong")).toHaveText(["0", "0", "0"]);
  });
}
test("Fiche locale, photo, mouvements, duplication, import et persistance", async ({
  page,
}) => {
  test.setTimeout(60000);
  await offline(page);
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Actions rapides").click();
  await page.getByText("Ajouter un produit").click();
  await page.getByLabel("Référence").fill("FOO");
  await page.getByLabel("Nom", { exact: true }).fill("Test fictif");
  await page.getByLabel(/Prix par/).fill("10");
  await page.locator("input[type=file]").setInputFiles("public/icon-512.png");
  await expect(button("Retirer la photo")).toBeVisible();
  await button("Créer le produit").click();
  await expect(
    page.locator(".product-name, [role=alert]").first(),
  ).toContainText("Test fictif");
  await button("Ajouter du stock").click();
  await page.getByLabel("Lot fabricant").fill("00-MP");
  await page.getByLabel("Péremption", { exact: true }).fill("2099-12-31");
  await page
    .locator("dialog input[type=file]")
    .setInputFiles("public/icon-512.png");
  await expect(page.getByText("Étiquette jointe")).toBeVisible();
  await button("Ajouter 20 cartouches").click();
  await expect(page.locator(".specs").first()).toContainText("20 cartouches");
  await button("Modifier le produit").click();
  await page.getByLabel("Nom", { exact: true }).fill("Autre fictif");
  await button("Enregistrer").click();
  await button("Dupliquer").click();
  await page.getByLabel("Référence").fill("BAR");
  await button("Créer le produit").click();
  await expect(page.locator(".specs").first()).toContainText("0 cartouche");
  page.once("dialog", (d) => d.accept());
  await button("Archiver").click();
  await expect(page.locator(".stats strong")).toHaveText(["1", "0", "0"]);
  await page.reload();
  await page.locator("nav").getByText("Stocks").click();
  await expect(page.locator(".product-photo img").first()).toHaveAttribute(
    "src",
    /blob:/,
  );
  await page.locator('a[href="#lots"]').first().click();
  await page.locator(".lot-card").filter({ hasText: "00-MP" }).click();
  await page.getByText("Voir l’étiquette").click();
  await expect(page.locator(".label-view .product-photo img")).toHaveAttribute(
    "src",
    /blob:/,
  );
  await page.locator("header").getByLabel("Paramètres").click();
  await page.getByText("Sauvegardes et restauration", { exact: true }).click();
  const secret = randomUUID();
  await page.getByLabel("Nouvelle phrase").fill(secret);
  await page.getByLabel("Confirmer la phrase").fill(secret);
  await page.getByText("Générer le fichier").click();
  const download = page.waitForEvent("download");
  await page.getByText("Télécharger .tmbak").click();
  const copy = await download;
  await page.locator("input[type=file]").setInputFiles({
    name: copy.suggestedFilename(),
    mimeType: "application/octet-stream",
    buffer: await readFile(await copy.path()),
  });
  await page.getByLabel("Phrase du fichier").fill(secret);
  await page.getByText("Préparer la restauration").click();
  await page.getByRole("checkbox").check();
  await Promise.all([
    page.waitForEvent("load"),
    page.getByText("Remplacer mes données").click(),
  ]);
  await page.locator("nav").getByText("Stocks").click();
  await expect(page.locator(".product-photo img").first()).toHaveAttribute(
    "src",
    /blob:/,
  );
  await expect(page.locator(".products .stock-row strong").first()).toHaveText(
    "20",
  );
  await button("Import et export CSV").click();
  const csv = async (text: string) =>
    page.locator("input[type=file]").setInputFiles({
      name: "test.csv",
      mimeType: "text/csv",
      buffer: Buffer.from("nom;reference;categorie\n" + text),
    });
  await csv("Exemple;FOO;Encres");
  await expect(button("Confirmer l’import")).toBeDisabled();
  await csv("Exemple;BAZ;Encres");
  await button("Confirmer l’import").click();
  await expect(page.getByText(/fiche\(s\) importée/)).toBeVisible();
  await button("Retour").click();
  await expect(page.locator(".stats strong")).toHaveText(["2", "0", "1"]);
  await page.locator(".stats button").last().click();
  await expect(page.locator(".products .stock-row")).toHaveCount(1);
});

test("Réorganisation, réaffectation, favoris et filtres combinés en démo", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await offline(page);
  await page.getByText("Explorer le mode démo").click();
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page.locator("nav").getByText("Stocks").click();
  await button("Catégories").click();
  await button("Nouvelle catégorie").click();
  await page.getByLabel("Nom", { exact: true }).fill("Essai");
  await button("Enregistrer").click();
  await button("Modifier Essai").click();
  await button("Monter").click();
  await expect(page.locator(".category b").nth(5)).toHaveText("Essai");
  await button("Enregistrer").click();
  await button("Modifier Cartouches").click();
  await page.locator("dialog select").selectOption({ label: "Essai" });
  page.once("dialog", (d) => d.accept());
  await button("Archiver la catégorie").click();
  await expect(
    page.locator(".category").filter({ hasText: "Essai" }),
  ).toContainText("5");
  await button("Retour").click();
  await button("Cartouches 1205RL").click();
  await button("Favori").click();
  await expect(button("Favori")).toHaveAttribute("aria-pressed", "true");
  await page.locator("nav").getByText("Stocks").click();
  await button("Essai").click();
  await button("Filtres et tri").click();
  await button("Favoris uniquement").click();
  await page.getByLabel("Rechercher un produit").fill("1205");
  await expect(page.locator(".products .stock-row")).toHaveCount(1);
  await page.getByLabel("Rechercher un produit").fill("1207");
  await expect(page.locator(".products .stock-row")).toHaveCount(0);
});
