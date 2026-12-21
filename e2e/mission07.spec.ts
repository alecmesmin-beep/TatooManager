import { test, expect } from "@playwright/test";
test.use({ locale: "fr-FR", reducedMotion: "reduce" });
for (const theme of ["Sombre", "Clair"])
  test(
    "07 · cycle complet hors ligne · " + theme,
    async ({ page, context }, info) => {
      test.setTimeout(150000);
      page.setDefaultTimeout(7500);
      const button = (name: string) =>
        page.getByRole("button", { name, exact: true });
      const field = (name: string) => page.getByLabel(name, { exact: true });
      const nav = (name: string) =>
        page.locator("nav").getByText(name, { exact: true }).click();
      const link = (name: string) =>
        page.getByRole("link", { name, exact: true });
      const view = (name: string) =>
        field("Vue des achats").selectOption({ label: name });
      const shot = async (name: string) => {
        for (const width of [375, 390, 428]) {
          await page.setViewportSize({
            width,
            height: width === 375 ? 812 : width === 390 ? 844 : 926,
          });
          await page.evaluate(async (home) => {
            await document.fonts.ready;
            (document.activeElement as HTMLElement)?.blur();
            window.scrollTo(0, 0);
            if (home) {
              const e = document.querySelector(".cards")!;
              window.scrollBy(
                0,
                e.getBoundingClientRect().top -
                  document.querySelector("header")!.getBoundingClientRect()
                    .height,
              );
            }
          }, name === "05-accueil");
          expect(
            await page.evaluate(() => document.body.scrollWidth <= innerWidth),
          ).toBe(true);
          expect(
            await page
              .locator("nav>div>*")
              .evaluateAll(
                (els) =>
                  els.length === 6 &&
                  els.every(
                    (el, i) =>
                      !i ||
                      els[i - 1].getBoundingClientRect().right <=
                        el.getBoundingClientRect().left + 1,
                  ),
              ),
          ).toBe(true);
          if (info.project.name === "chromium")
            await page.screenshot({
              path: info.outputPath(
                "captures",
                "07-" + theme + "-" + width + "-" + name + ".png",
              ),
              animations: "disabled",
            });
        }
      };
      await page.clock.setFixedTime(new Date(2026, 11, 21, 14));
      await page.goto("./");
      await expect(page.getByText("Disponible hors connexion")).toBeVisible();
      await context.setOffline(true);
      await page.getByText("Explorer le mode démo").click();
      await page.locator("header").getByLabel("Paramètres").click();
      await button(theme).click();
      await nav("Commandes");
      for (const [name, value, n] of [
        ["Black Supply", "22", "20"],
        ["Atelier Pro", "13", "10"],
        ["Ink Studio", "24", "20"],
      ]) {
        await view("Fournisseurs");
        await link("Créer un fournisseur").first().click();
        await field("Nom").fill(name);
        if (name === "Ink Studio") {
          await field("Site").fill("inkstudio.example");
          await field("Courriel").fill("contact@inkstudio.example");
        }
        await button("Enregistrer le fournisseur").click();
        await button("Ajouter une offre").click();
        await field("Unités par conditionnement").fill(n);
        await field("Prix de référence (€)").fill(value);
        await button("Enregistrer l’offre").click();
        await expect(button("Favori " + name)).toBeVisible();
        if (name !== "Ink Studio") await nav("Commandes");
      }
      await button("Favori Ink Studio").click();
      await expect(button("Favori Ink Studio")).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await expect(page.locator(".buy .green")).toContainText("1,10");
      await shot("04-fournisseur");
      await page
        .getByText("Nouvelle commande", { exact: false })
        .last()
        .click();
      await button("Créer un panier").click();
      async function add(name: string, amount?: string) {
        await button("Ajouter un produit").click();
        await page
          .locator("button.buy-row")
          .filter({ hasText: name })
          .first()
          .click();
        if (amount) await field("Prix appliqué (€)").fill(amount);
        await button("Ajouter au panier").click();
        await expect(page.getByText("Brouillon enregistré")).toBeVisible();
      }
      await add("Encre noire", "20");
      await add("Cartouches 1205RL");
      await add("Capsules M");
      await button("Modifier la remise et la livraison").click();
      await field("Valeur de remise").fill("10");
      await field("Livraison (€)").fill("5");
      await button("Enregistrer les frais").click();
      await expect(page.locator(".buy-total")).toContainText("50,00");
      await page.reload();
      await expect(page.locator(".buy-total")).toContainText("50,00");
      await shot("02-panier");
      await button("Confirmer la commande").click();
      await field("Numéro de commande").fill("1042");
      await button("Valider la commande").click();
      await button("Marquer comme payée").click();
      await button("Enregistrer le paiement").click();
      await link("Voir dans Finances").click();
      await expect(page.getByText("Achats de fournitures")).toBeVisible();
      await shot("07-finances");
      await link("Voir la commande").click();
      await link("Réceptionner").click();
      await button("Augmenter Encre noire · 1").click();
      await button("Augmenter Cartouches 1205RL · 1").click();
      for (const [p, lot] of [
        ["Encre noire", "NO-17"],
        ["Cartouches 1205RL", "MP-125"],
      ]) {
        await field("Lot " + p + " 1").fill(lot);
        if (p.startsWith("Cartouches"))
          await field("Péremption " + p + " 1").fill("2028-07-01");
      }
      await expect(page.getByText("2 produits sur 3 reçus")).toBeVisible();
      await shot("03-reception");
      await button("Augmenter Encre noire · 1").click();
      await expect(button("Valider la réception")).toBeDisabled();
      await shot("06-depassement");
      await button("Diminuer Encre noire · 1").click();
      await button("Valider la réception").click();
      await expect(
        page.getByText("Partiellement reçue", { exact: false }),
      ).toBeVisible();
      await shot("08-partielle");
      await nav("Commandes");
      await page.locator(".buy-head").getByRole("link").click();
      await page
        .getByRole("combobox", { name: "Fournisseur", exact: true })
        .selectOption({ label: "Atelier Pro" });
      await button("Créer un panier").click();
      await add("Bande de grip", "36");
      await nav("Commandes");
      await link("Nouvelle commande").click();
      await page
        .getByRole("combobox", { name: "Fournisseur", exact: true })
        .selectOption({ label: "Black Supply" });
      await button("Créer un panier").click();
      await add("Cartouches 1205RL");
      await button("Confirmer la commande").click();
      await field("Numéro de commande").fill("1043");
      await button("Valider la commande").click();
      await expect(link("Réceptionner")).toBeVisible();
      await nav("Commandes");
      await expect(page.locator(".buy-card")).toHaveCount(3);
      await shot("01-commandes");
      await page.setViewportSize({ width: 375, height: 812 });
      await page.evaluate(() => {
        document.documentElement.style.fontSize = "125%";
      });
      expect(
        await page.evaluate(() => document.body.scrollWidth <= innerWidth),
      ).toBe(true);
      await page.evaluate(() => {
        document.documentElement.style.removeProperty("font-size");
      });
      await field("Rechercher").fill("1043");
      await button("En cours").click();
      await expect(page.locator(".buy-card")).toHaveCount(1);
      await page.locator(".buy-card").click();
      await button("Retour").click();
      await expect(field("Rechercher")).toHaveValue("1043");
      await expect(button("En cours")).toHaveAttribute("aria-pressed", "true");
      await nav("Accueil");
      await expect(page.locator(".ordstats b")).toHaveText(["1", "1", "1"]);
      await shot("05-accueil");
      await page.locator(".ordstats a").last().click();
      await expect(page.locator(".buy-card")).toHaveCount(1);
      await page.locator(".buy-card").click();
      await link("Réceptionner").click();
      await field("Tout réceptionner").check();
      await expect(page.locator(".buy-delivery")).toHaveCount(1);
      await button("Valider la réception").click();
      await expect(page.getByText(/Réceptionnée/)).toBeVisible();
      await expect(page.locator(".buy-total")).toContainText("50,00");
      await page.locator(".buy details").first().locator("summary").click();
      await link("Voir le journal").first().click();
      await page
        .locator(".operation")
        .first()
        .locator("summary")
        .first()
        .click();
      await expect(page.getByText("Commande 1042").first()).toBeVisible();
    },
  );

test("07 · 03–04 · rupture, création, copie, reprise hors ligne et réassort", async ({
  page,
  context,
}) => {
  test.setTimeout(80000);
  page.setDefaultTimeout(9000);
  await page.setViewportSize({ width: 375, height: 812 });
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const field = (name: string) => page.getByLabel(name, { exact: true });
  await page.goto("./");
  await expect(page.getByText("Disponible hors connexion")).toBeVisible();
  await context.setOffline(true);
  await page.getByText("Explorer le mode démo").click();
  await page.getByText("En rupture", { exact: true }).click();
  await page.getByText("Commander ce produit").click();
  await field("Nom").fill("Studio test");
  await button("Enregistrer le fournisseur").click();
  await button("Créer un panier").click();
  await button("Ajouter au panier").click();
  await button("Ajouter un produit").click();
  await button("Créer un produit").click();
  await field("Référence").fill("ART-0");
  await field("Nom").fill("Exemple");
  await button("Créer le produit").click();
  await expect(page.locator(".coverage")).toContainText("Disponible 0");
  await field("Prix appliqué (€)").fill("0");
  await button("Ajouter au panier").click();
  await button("Ajouter un produit").click();
  await button("Dupliquer ART-0").click();
  await field("Référence").fill("ART-1");
  await button("Créer le produit").click();
  await expect(page.locator(".coverage")).toContainText("Disponible 0");
  await field("Prix appliqué (€)").fill("0");
  await button("Ajouter au panier").click();
  await expect(page.locator(".buy-row")).toHaveCount(3);
  await page.reload();
  await expect(page.locator(".buy-row")).toHaveCount(3);
  await page.locator("nav").getByText("Plus").click();
  await page.getByText("À réapprovisionner", { exact: true }).click();
  await button("Préparer la commande").click();
  const selects = page.locator("dialog .buy select");
  await expect(selects.first()).toBeVisible();
  for (const select of await selects.all())
    await select.selectOption({ label: "Studio test" });
  const messages: string[] = [];
  page.on("dialog", async (d) => {
    messages.push(d.message());
    await d.accept();
  });
  await button("Confirmer la répartition").click();
  await expect(page.locator(".buy-card")).toHaveCount(1);
  expect(messages.join(" ")).toContain("Regrouper");
  await page.locator(".buy-card").click();
  await expect(
    page.locator(".buy-row").filter({ hasText: "Cartouches 1205RL" }),
  ).toContainText("2 boîtes");
  await page.locator("nav").getByText("Accueil").click();
  await expect(page.locator(".ordstats b")).toHaveText(["1", "0", "0"]);
  await page.locator("header").getByLabel("Quitter la démo").click();
  await expect(page.locator(".ordstats b")).toHaveText(["0", "0", "0"]);
});

test("07 · 15–16 · paiement, clôture, erreur et remboursement réel", async ({
  page,
  context,
}, info) => {
  test.setTimeout(80000);
  page.setDefaultTimeout(10000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.setFixedTime(new Date(2027, 0, 10, 14));
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const field = (name: string) => page.getByLabel(name, { exact: true });
  await page.goto("./");
  await expect(page.getByText("Disponible hors connexion")).toBeVisible();
  await context.setOffline(true);
  await page.getByText("Explorer le mode démo").click();
  await expect(page.locator("header .badge")).toBeVisible();
  await button("Actions rapides").click();
  await page.getByText("Nouvelle commande", { exact: true }).click();
  await field("Nom").fill("Test partiel");
  await button("Enregistrer le fournisseur").click();
  await button("Créer un panier").click();
  await button("Ajouter un produit").click();
  await page
    .locator("button.buy-row")
    .filter({ hasText: "Bande de grip" })
    .click();
  await field("Conditionnement").fill("boîte");
  await field("Quantité").fill("10");
  await field("Prix appliqué (€)").fill("10");
  await button("Ajouter au panier").click();
  await button("Confirmer la commande").click();
  await field("Numéro de commande").fill("P-100");
  await field("Date de commande").fill("2026-12-10");
  await page.getByRole("combobox", { name: "Règlement" }).selectOption("paid");
  await field("Date du paiement").fill("2026-12-10");
  await button("Valider la commande").click();
  await page.getByText("Réceptionner", { exact: true }).click();
  await field("Bande de grip · 1").fill("8");
  await button("Valider la réception").click();
  await expect(page.locator(".buy-total")).toContainText("100,00");
  await button("Clôturer le reliquat").click();
  await button("Clôturer le reliquat").click();
  await expect(page.getByText(/Clôturée partiellement/)).toBeVisible();
  await expect(page.locator(".buy-total")).toContainText("100,00");
  await button("Remboursement reçu").click();
  await field("Montant réel (€)").fill("101");
  await button("Enregistrer le remboursement").click();
  await expect(page.getByRole("alert")).toContainText("supérieur");
  if (info.project.name === "chromium")
    await page.screenshot({
      path: info.outputPath("captures", "07-390-erreur-remboursement.png"),
    });
  await field("Montant réel (€)").fill("20");
  await button("Enregistrer le remboursement").click();
  await expect(page.locator(".buy-total")).toContainText("80,00");
  await page.reload();
  await expect(page.locator(".buy-total")).toContainText("80,00");
  await page.locator("nav").getByText("Plus").click();
  await page.getByText("Finances", { exact: true }).click();
  await expect(page.locator(".buy-block")).toContainText("Net 80,00");
});
