import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";

test.use({ viewport: { width: 375, height: 812 }, hasTouch: true });
test("copie, contrôle sans écriture, annulation et restauration hors connexion", async ({
  page,
  context,
  baseURL,
}) => {
  const secret = randomUUID();
  const network: string[] = [];
  context.on("request", (r) => {
    if (r.url().startsWith("blob:")) return;
    const path = r.url().slice(baseURL!.length);
    if (
      !r.url().startsWith(baseURL!) ||
      r.method() !== "GET" ||
      !/^($|index\.html|sw\.js|manifest\.webmanifest|icon-\d+\.png|workbox-[\w-]+\.js|emblem\.svg|(?:engraving|rose|catalogue)\.webp|assets\/dm-(?:sans-latin-wght|serif-display-latin-400)-normal-[\w-]+\.woff2|assets\/index-[\w-]+\.(js|css))$/.test(
        path,
      )
    )
      network.push(r.url());
  });
  await page.goto("./#parametres");
  await expect(page.getByText("Disponible hors connexion")).toBeVisible();
  await context.setOffline(true);
  await page.getByText("Sombre").click();
  await page.getByText("Sauvegardes et restauration", { exact: true }).click();
  await page.getByLabel("Nouvelle phrase", { exact: false }).fill(secret);
  await page.getByLabel("Confirmer la phrase").fill(secret);
  await page.getByText("Générer le fichier").click();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByText("Télécharger .tmbak").click(),
  ]);
  const file = {
    name: download.suggestedFilename(),
    mimeType: "application/octet-stream",
    buffer: await readFile(await download.path()),
  };
  expect(file.name).toMatch(/\.tmbak$/);
  await page.getByText("Clair", { exact: true }).click();
  await page.locator("input[type=file]").setInputFiles(file);
  const password = page.getByLabel("Phrase du fichier");
  await password.fill(secret);
  await page.getByText("Vérifier uniquement").click();
  await expect(page.getByText("Fichier vérifié")).toBeVisible();
  await expect(page.getByText("Clair", { exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  for (const cancel of [true, false]) {
    await password.fill(secret);
    await page.getByText("Préparer la restauration").click();
    const submit = page.getByText("Remplacer mes données");
    await expect(submit).toBeDisabled();
    await expect(page.locator("body")).toHaveJSProperty("scrollWidth", 375);
    if (cancel) {
      await page.getByText("Annuler").click();
      await expect(page.getByText("Clair", { exact: true })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
    } else {
      await page.getByRole("checkbox").check();
      await submit.click();
      await expect(page.getByText("Sombre")).toHaveAttribute(
        "aria-pressed",
        "true",
      );
    }
  }
  expect(network).toEqual([]);
});
test("rappels et stockage", async ({ page }) => {
  await page.goto("./#parametres");
  await page.getByText("Stockage", { exact: true }).click();
  await expect(page.getByText("Quota estimé")).toBeVisible();
  await page.getByText("Sauvegardes et restauration", { exact: true }).click();
  await page.locator("select").selectOption("Hebdomadaire");
  await expect(
    page.getByText(/Une copie vérifiée est recommandée/),
  ).toBeVisible();
  await page.reload();
  await expect(page.getByText("Sécurité", { exact: true })).toHaveCount(0);
  await page.getByText("Sauvegardes et restauration", { exact: true }).click();
  await expect(page.locator("select")).toHaveValue("Hebdomadaire");
});
