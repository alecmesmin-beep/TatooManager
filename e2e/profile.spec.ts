import "fake-indexeddb/auto";
import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { verify, prepareRestore } from "../src/services/archive";
import { createDatabase } from "../src/persistence/database";

test("Disposition hors ligne, favoris et copie du profil sans contamination par la démo", async ({
  page,
  context,
}) => {
  test.setTimeout(50000);
  await page.setViewportSize({ width: 375, height: 812 });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.goto("./#personnalisation");
  await expect(page.getByText("Disponible hors connexion")).toBeVisible();
  await context.setOffline(true);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByLabel("Prénom").fill("Test");
  await page.getByLabel("Nom du studio").fill("Atelier fictif");
  await page.getByText("Masquer les montants financiers").click();
  await page.getByLabel("Monter À traiter").click();
  await page.getByLabel("Masquer Progression").click();
  await page.getByText("Scanner un produit").click();
  await page.getByText("Accueil", { exact: true }).click();
  await expect(page.getByText("Atelier fictif")).toBeVisible();
  await page.reload();
  await expect(page.locator(".hero h1")).toHaveText(/(Bonjour|Bonsoir) Test/);
  await expect(page.locator("[data-card]").first()).toHaveAttribute(
    "data-card",
    "alertes",
  );
  await expect(page.locator("[data-card]")).toHaveCount(5);
  await page.getByLabel("Actions rapides").click();
  await expect(page.locator("dialog .row").first()).toContainText(
    "Scanner un produit",
  );
  await page.getByLabel("Fermer").click();
  const settings = page
    .locator("header")
    .getByRole("link", { name: "Paramètres" });
  await settings.click();
  await page.getByText("Mode démonstration").click();
  await expect(page.locator(".stats strong")).toHaveText(["21", "5", "1"]);
  await settings.click();
  await expect(page.getByText("Sauvegardes et restauration")).toHaveCount(0);
  await page.getByText("Personnalisation").click();
  await page.getByLabel("Prénom").fill("Simulation");
  await page.getByLabel("Masquer les montants financiers").check();
  await page.getByText("Accueil", { exact: true }).click();
  await expect(page.locator("[data-card=finances]")).not.toContainText("€");
  await settings.click();
  page.once("dialog", (d) => d.accept());
  await page.getByText("Réinitialiser la démo").click();
  await expect(page.locator(".hero h1")).toContainText("Alec");
  await page.locator("header").getByLabel("Quitter la démo").click();
  await expect(page.locator(".hero h1")).toContainText("Test");
  await settings.click();
  await page.getByText("Sauvegardes et restauration", { exact: true }).click();
  const secret = randomUUID();
  await page.getByLabel("Nouvelle phrase").fill(secret);
  await page.getByLabel("Confirmer la phrase").fill(secret);
  await page.getByText("Générer le fichier").click();
  const download = page.waitForEvent("download");
  await page.getByText("Télécharger .tmbak").click();
  const file = new Blob([
    new Uint8Array(await readFile(await (await download).path())),
  ]);
  expect(
    Object.values((await verify(file, secret)).counts).every((n) => n === 0),
  ).toBe(true);
  const db = createDatabase(randomUUID());
  try {
    const plan = await prepareRestore(db, file, secret);
    await plan.replace(true);
    expect(await db.table("settings").get("layout")).toMatchObject({
      value: {
        name: "Test",
        studio: "Atelier fictif",
        hidden: ["progression"],
        favorites: ["scan"],
        mask: true,
      },
    });
  } finally {
    await db.delete();
  }
  await page.getByText("Personnalisation").click();
  page.once("dialog", (d) => d.accept());
  await page.getByText("Réinitialiser la disposition").click();
  await expect(page.getByLabel("Masquer Progression")).toBeVisible();
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.locator("body")).toHaveJSProperty("scrollWidth", 844);
});
