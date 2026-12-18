import { test, expect } from "@playwright/test";
test.use({ locale: "fr-FR", reducedMotion: "reduce" });
for (const theme of ["Clair", "Sombre"])
  for (const width of [375, 390, 428])
    test("06A " + theme + " " + width, async ({ page }, info) => {
      test.setTimeout(100000);
      page.setDefaultTimeout(12000);
      await page.setViewportSize({ width, height: 844 });
      await page.clock.setFixedTime(new Date(2026, 11, 18, 8, 9));
      await page.goto("./");
      await expect(page.getByText("Disponible hors connexion")).toBeVisible();
      await page.context().setOffline(true);
      const button = (name: string) =>
        page.getByRole("button", { name, exact: true });
      async function shot(name: string) {
        await page.evaluate(async () => {
          await document.fonts.ready;
          (document.activeElement as HTMLElement)?.blur();
          window.scrollTo(0, 0);
        });
        if (["tri", "deplie", "etats", "ferme", "ouvert"].includes(name))
          await page
            .locator(".chips")
            .first()
            .evaluate((el) =>
              window.scrollBy(0, el.getBoundingClientRect().top - 82),
            );
        if (name === "detail")
          await page.locator(".operation").evaluate((el) => {
            el.scrollIntoView({ block: "start" });
          });
        await expect
          .poll(() =>
            page.evaluate(() => document.body.scrollWidth <= innerWidth),
          )
          .toBe(true);
        if (info.project.name === "chromium")
          await page.screenshot({
            path: info.outputPath(
              "captures",
              "06A-" + theme + "-" + width + "-" + name + ".png",
            ),
            animations: "disabled",
          });
      }
      await page.getByText("Explorer le mode démo").click();
      await page.locator("header").getByLabel("Paramètres").click();
      await button(theme).click();
      const nav = (name: string) => page.locator("nav").getByText(name).click();
      await nav("Stocks");
      const sort = page.getByRole("combobox", {
        name: "Trier par",
        exact: true,
      });
      const group = page.locator(".cup-toggle");
      await button("Hygiène").click();
      await expect(group).toContainText("30 disponibles");
      await sort.selectOption("Nom A → Z");
      const names = page.locator(".products .item-head b,.cup-toggle b");
      const hygiene = ["Capsules", "Draps d’examen", "Savon vert", "Vaseline"];
      await expect(names).toHaveText(hygiene);
      await expect(group.locator(".cup-pills>span")).toHaveCount(3);
      await shot("tri");
      await group.click();
      await expect(group.locator(".cup-pills")).toHaveCount(0);
      await expect(page.locator(".cup-sizes b")).toHaveText(["S", "M", "L"]);
      await shot("deplie");
      await group.click();
      await sort.selectOption("Nom Z → A");
      await expect(names).toHaveText([...hygiene].reverse());
      await sort.selectOption("Ordre initial");
      await expect(names).toHaveText([
        "Capsules",
        "Savon vert",
        "Vaseline",
        "Draps d’examen",
      ]);
      await button("Encres").click();
      await button("Encre noire").click();
      await page.locator(".bottle-row button").first().click();
      for (const [size, used, after] of [
        ["S · 0,5 ml", "0,5", "22"],
        ["M · 1 ml", "1", "21"],
        ["L · 2 ml", "2", "19"],
      ]) {
        await button("Utiliser de l’encre").click();
        await button("Capsules").click();
        await button(size).click();
        if (used === "1") {
          await page
            .getByLabel("Nombre de capsules", { exact: true })
            .fill("2");
          await button("50 %").click();
          await expect(page.locator(".cups .cup-art")).toHaveCount(3);
          await shot("dosage");
        }
        await button("Déduire " + used + " ml").click();
        await expect(page.locator(".ink-level .gauge b")).toHaveText(
          after + " ml",
        );
      }
      await expect(page.locator(".ink-level")).toContainText("8,87");
      await nav("Plus");
      await page.getByText("Historique des mouvements").click();
      await button("Aujourd’hui").click();
      const total = page.locator(".journal-total");
      await expect(total).toContainText("3 mouvements");
      await expect(total).toContainText("1,87");
      await expect(total).toContainText("3,5 ml");
      await shot("historique");
      await page.getByPlaceholder("Produit, référence ou lot").fill("LOT-112");
      await expect(total).toContainText("0,99");
      await page.locator(".operation > summary").click();
      await expect(page.locator(".operation")).toContainText(
        "Nombre de flacons inchangé",
      );
      await expect(page.locator(".operation")).toContainText("0,06");
      await expect(page.locator(".usage tbody tr")).toHaveCount(2);
      await expect(page.locator(".usage tbody tr").first()).toContainText(
        "Encre noire · 2 ml",
      );
      await expect(page.locator(".usage tbody tr").last()).toContainText(
        "1 capsule L · LOT-112",
      );
      await shot("detail");
      await button("Corriger").click();
      await expect(page.locator(".choice button")).toHaveCount(2);
      await page.locator(".choice button").last().click();
      await expect(
        page.locator(".counts select").last().locator("option:checked"),
      ).toContainText("Capsules L");
      await button("Retour").click();
      await expect(total).toContainText("0,99");
      await page.locator(".operation > summary").click();
      await button("Voir les fiches").click();
      await expect(page.locator(".choice a")).toHaveCount(2);
      await page
        .getByPlaceholder("Produit, référence ou lot")
        .fill("introuvable");
      await expect(page.getByText("Aucun mouvement")).toBeVisible();
      await button("Réinitialiser").click();
      await nav("Stocks");
      await button("Hygiène").click();
      await sort.selectOption("Nom A → Z");
      await expect(group).toContainText("26 disponibles");
      await shot("ferme");
      await group.click();
      const children = page.locator(".cup-group .stock-row");
      await expect(children.locator("strong")).toHaveText(["9", "8", "9"]);
      await shot("ouvert");
      const search = page.getByLabel("Rechercher un produit");
      await search.fill("Capsules M");
      await expect(group).toContainText("8 disponibles");
      await expect(children).toHaveCount(1);
      await search.fill("");
      await expect(group).toContainText("26 disponibles");
      await nav("Plus");
      await page.getByText("Alertes", { exact: true }).click();
      const white = page
        .locator(".bottle-group")
        .filter({ hasText: "LOT-107" });
      await expect(white).toContainText("2 flacons");
      await expect(white).toContainText("Expire dans 12 jours");
      await white.locator("summary").click();
      await expect(white.locator("a")).toHaveCount(2);
      await shot("alertes");
      await white.locator("a").last().click();
      await expect(
        page.getByText("Lot LOT-107 · Flacon 2", { exact: true }),
      ).toBeVisible();
      await nav("Stocks");
      await expect(sort).toHaveValue("Nom A → Z");
      await button("Capsules · S, M et L").click();
      await expect(page.locator(".family-head")).toHaveCount(3);
      await expect(page.locator(".family-head").nth(1)).toContainText("8");
      await shot("capsules");
      await button("＋ Ajouter du stock · M").click();
      await expect(page.locator("dialog")).toContainText("Capsules M");
      await button("Annuler").click();
      await page.locator(".family-head").last().click();
      await button("Voir les mouvements").click();
      await button("Aujourd’hui").click();
      await expect(total).toContainText("0,06");
      await page.locator(".operation > summary").click();
      await expect(page.locator(".operation")).toContainText("Encre noire");
      await nav("Stocks");
      await page.getByText("Faire un inventaire").click();
      await button("Commencer le comptage").click();
      for (const [size, n] of [
        ["S", "86"],
        ["M", "12"],
        ["L", "0"],
      ]) {
        await page
          .locator(".counts article")
          .filter({ hasText: "Capsules " + size + " · " })
          .filter({ hasNotText: "Excédent" })
          .getByLabel("Unités")
          .fill(n);
      }
      await button("Vérifier les écarts").click();
      await page.getByLabel("Motif").fill("Scénario de seuils");
      await button("Confirmer l’inventaire").click();
      await expect(
        page.getByText("Inventaire validé", { exact: true }),
      ).toBeVisible();
      await nav("Stocks");
      await button("Hygiène").click();
      await expect(group).toContainText("L · 0 · Rupture");
      await expect(group.locator("[data-tone=green]")).toHaveCount(1);
      await expect(group.locator("[data-tone=red]")).toHaveCount(1);
      await expect(group.locator("[data-tone=warm]")).toHaveCount(1);
      await shot("etats");
      await group.click();
      await expect(
        page.locator(".cup-sizes button[aria-label^=Retirer]").last(),
      ).toBeDisabled();
      await button("Capsules · S, M et L").click();
      await expect(page.locator(".family-head").first()).toContainText("86");
      await expect(page.locator(".family-head").nth(1)).toContainText("12");
      await expect(page.locator(".family-head").last()).toContainText(
        "Rupture",
      );
      await shot("seuils");
      await button("Retour").click();
      await button("Nouveau produit").click();
      await page
        .locator("input[type=file]")
        .setInputFiles("public/catalogue.webp");
      await page.getByLabel("Zoom").fill("3");
      await page.getByLabel("Horizontal").fill("33");
      await page.getByLabel("Vertical").fill("95");
      await expect(page.locator(".cropper img")).toHaveCount(2);
      await shot("cadrage");
    });
test("06A photo et cadrage hors ligne", async ({ page }) => {
  await page.goto("./");
  await expect(page.getByText("Disponible hors connexion")).toBeVisible();
  await page.context().setOffline(true);
  await page.getByLabel("Actions rapides").click();
  await page.getByText("Ajouter un produit").click();
  await page.getByLabel("Référence").fill("TESTA");
  await page.getByLabel("Nom", { exact: true }).fill("Essai");
  const file = page.locator("input[type=file]");
  const fixture = async (width: number, height: number) => ({
    name: "test.png",
    mimeType: "image/png",
    buffer: await page.screenshot({ clip: { x: 0, y: 0, width, height } }),
  });
  await file.setInputFiles(await fixture(210, 390));
  await page.getByLabel("Zoom").fill("2");
  await page.getByLabel("Horizontal").fill("25");
  await expect(page.locator(".cropper img")).toHaveCount(2);
  await page.getByRole("button", { name: "Créer le produit" }).click();
  await expect(page.getByText("Fiche produit", { exact: true })).toBeVisible();
  await expect(page.locator(".product-photo img").first()).toHaveCSS(
    "object-position",
    "25% 50%",
  );
  await page.reload();
  await page.locator("nav").getByText("Stocks").click();
  await expect(page.locator(".stock-row img")).toHaveCSS(
    "object-position",
    "25% 50%",
  );
  await page.getByRole("button", { name: "Essai", exact: true }).click();
  await page.getByLabel("Modifier le produit").click();
  await file.setInputFiles(await fixture(390, 210));
  await expect(page.getByLabel("Zoom")).toHaveValue("1");
  await page.getByText("Annuler le cadrage").click();
  await expect(page.getByLabel("Zoom")).toHaveValue("2");
});
test("06A tri conservé hors ligne et indépendant de la démo", async ({
  page,
}) => {
  await page.goto("./");
  await expect(page.getByText("Disponible hors connexion")).toBeVisible();
  await page.context().setOffline(true);
  const nav = (name: string) => page.locator("nav").getByText(name).click();
  const sort = page.locator(".stock-sort select");
  await nav("Stocks");
  await sort.selectOption("Nom Z → A");
  await page.reload();
  await expect(sort).toHaveValue("Nom Z → A");
  await nav("Accueil");
  await page.getByText("Explorer le mode démo").click();
  await nav("Stocks");
  await expect(sort).toHaveValue("Ordre initial");
  await sort.selectOption("Nom A → Z");
  await page.getByRole("button", { name: "Quitter la démo" }).click();
  await nav("Stocks");
  await expect(sort).toHaveValue("Nom Z → A");
});
test("06A capsules · fiches et sortie isolée de M", async ({ page }) => {
  await page.goto("./");
  await expect(page.getByText("Disponible hors connexion")).toBeVisible();
  await page.context().setOffline(true);
  await page.getByText("Explorer le mode démo").click();
  await page.locator("nav").getByText("Stocks").click();
  const group = page.locator(".cup-toggle");
  const rows = page.locator(".cup-sizes");
  const sort = page.locator(".stock-sort select");
  await sort.selectOption("Nom A → Z");
  await page.getByRole("button", { name: /Voir plus/ }).click();
  await expect(group).toContainText("30 disponibles");
  await group.click();
  for (const size of ["S", "M", "L"]) {
    await rows
      .locator(".item-head")
      .filter({ hasText: new RegExp("^" + size) })
      .first()
      .click();
    await expect(page.locator("h2").first()).toHaveText("Capsules " + size);
    await expect(
      page.getByText("Seuil d’alerte", { exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Retour", exact: true }).click();
  }
  await page.getByRole("button", { name: "Hygiène", exact: true }).click();
  await sort.selectOption("Nom Z → A");
  await expect(rows.locator("b")).toHaveText(["S", "M", "L"]);
  await rows.getByRole("button", { name: /Retirer Capsules M/ }).click();
  await page
    .locator("dialog")
    .getByRole("button", { name: /Retirer 1 / })
    .click();
  await expect(rows.locator("strong")).toHaveText(["10", "9", "10"]);
  await rows.getByRole("button", { name: /Ajouter Capsules M/ }).click();
  await page.getByRole("button", { name: "Annuler", exact: true }).click();
  await expect(group).toContainText("29 disponibles");
  await page.getByLabel("Rechercher un produit").fill("CAP-M");
  await expect(group).toContainText("9 disponibles");
  await expect(group).toContainText("Résultats visibles");
  await expect(rows.locator("b")).toHaveText(["M"]);
  await page.getByLabel("Rechercher un produit").fill("");
  await page.getByText("Faire un inventaire").click();
  await page.getByText("Commencer le comptage").click();
  await page
    .locator(".counts article")
    .filter({ hasText: "Capsules S · " })
    .filter({ hasNotText: "Excédent" })
    .getByLabel("Unités")
    .fill("1234567");
  await page.getByText("Vérifier les écarts").click();
  await page.getByLabel("Motif").fill("Grand stock de démonstration");
  await page.getByText("Confirmer l’inventaire").click();
  await expect(
    page.getByText("Inventaire validé", { exact: true }),
  ).toBeVisible();
  await page.locator("nav").getByText("Stocks").click();
  await page.getByRole("button", { name: "Hygiène", exact: true }).click();
  await expect(group).toContainText("1234586 disponibles");
  for (const width of [375, 390, 428]) {
    await page.setViewportSize({ width, height: 844 });
    for (let i = 0; i < 2; i++) {
      await expect
        .poll(() =>
          page.evaluate(() => document.body.scrollWidth <= innerWidth),
        )
        .toBe(true);
      await group.click();
    }
  }
});
