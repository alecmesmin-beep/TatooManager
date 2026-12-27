import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { build } from "vite";
test.use({ locale: "fr-FR" });
declare const PracticeProbe: typeof import("./browser-practice");
async function bundle() {
  const b = await build({
    configFile: false,
    publicDir: false,
    logLevel: "error",
    build: {
      write: false,
      lib: {
        entry: "e2e/browser-practice.ts",
        name: "PracticeProbe",
        formats: ["iife"],
      },
    },
  });
  const result = Array.isArray(b) ? b[0] : b;
  if (!("output" in result)) throw Error();
  return result.output.find((f) => f.type === "chunk")!.code;
}
for (const theme of ["Sombre", "Clair"])
  test(
    "Mission 09 · Carnet hors ligne " + theme,
    async ({ page, context }, info) => {
      test.setTimeout(240000);
      page.setDefaultTimeout(9000);
      const code = await bundle();
      const click = async (name: string) =>
        page.getByText(name, { exact: true }).first().click();
      const fill = (label: string, value: string) =>
        page.getByLabel(label).first().fill(value);
      const shot = async (name: string, all = false, scroll = true) => {
        for (const width of all ? [375, 390, 428] : [390]) {
          await page.setViewportSize({
            width,
            height: width === 375 ? 812 : width === 390 ? 844 : 926,
          });
          await page.mouse.move(1, 1);
          await page.evaluate(async (top) => {
            if (top) window.scrollTo(0, 0);
            await document.fonts.ready;
            await Promise.all([...document.images].map((x) => x.decode()));
          }, scroll);
          await expect(page.locator("body")).toHaveJSProperty(
            "scrollWidth",
            width,
          );
          if (info.project.name === "chromium")
            await page.screenshot({
              path: process.env.M09_OUT
                ? process.env.M09_OUT +
                  "/" +
                  name +
                  "-" +
                  theme +
                  "-" +
                  width +
                  ".png"
                : info.outputPath(
                    "captures",
                    name + "-" + theme + "-" + width + ".png",
                  ),
              animations: "disabled",
            });
        }
      };
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto("./");
      await expect(page.getByText("Disponible hors connexion")).toBeVisible();
      await context.setOffline(true);
      await page
        .locator("header")
        .getByRole("link", { name: "Paramètres" })
        .click();
      await click(theme);
      await page.getByRole("link", { name: "Accueil", exact: true }).click();
      await click("Explorer le mode démo");
      await expect(page.locator(".stats strong")).toHaveText(["21", "5", "1"]);
      const failures: string[] = [];
      page.on("pageerror", (e) => failures.push(e.message));
      const origin = new URL(page.url()).origin;
      page.on("request", (r) => {
        if (
          /^https?:/.test(r.url()) &&
          (r.method() !== "GET" || new URL(r.url()).origin !== origin)
        )
          failures.push(r.url());
      });
      const probe = () =>
        page.addScriptTag({
          content: code,
        });
      const heading = (name: string) =>
        expect(page.locator("h1")).toHaveText(name);
      const go = async (route: string, name: string) => {
        await page.evaluate((h) => (location.hash = h), route);
        await heading(name);
        await expect(page.locator("main")).not.toContainText(
          /chronomètre|minuterie/i,
        );
      };
      const center = async (selector: string) =>
        page
          .locator(selector)
          .first()
          .evaluate((x) => x.scrollIntoView({ block: "center" }));
      await expect(page.locator("nav a,nav button")).toHaveCount(6);
      await page
        .locator('[data-card="progression"] a[href="#progression"]')
        .first()
        .click();
      await heading("Ma progression");
      await page.getByLabel("Type de séance").selectOption("all");
      await page.getByLabel("Type de séance").selectOption("TATTOO");
      await click("Séances");
      await click("Comparer");
      await expect(
        page.getByText("Finalisez deux séances pour les comparer."),
      ).toBeVisible();
      await shot("16-vide");
      await probe();
      const dir = process.env.M09_ART;
      const sources = dir
        ? [
            "01_Seance_bilan_progression",
            "02_Comparaison_objectifs_modeles",
          ].map(
            (n) =>
              "data:image/png;base64," +
              readFileSync(dir + "/" + n + ".png").toString("base64"),
          )
        : [];
      const f = await page.evaluate(
        (images) => PracticeProbe.seed(images),
        sources,
      );
      await page.reload();
      // WebKit peut finir le chargement avant la réouverture de la base Démo.
      // Repartir des commandes visibles, une fois les cinq séances relues.
      await expect(page.locator(".n-session")).toHaveCount(5);
      await page.getByLabel("Retour", { exact: true }).click();
      await heading("Séances");
      await expect(page.locator(".tm .visit-client").first()).toHaveText(
        "Léa Martin",
      );
      await click("Entraînement");
      await fill("Rechercher une séance", "dégradés");
      await expect(page.locator(".row.visit")).toHaveCount(5);
      await expect(
        page.getByRole("link", { name: "Nouvelle séance" }),
      ).toHaveCSS("width", "44px");
      await shot("07-historique");
      await go("carnet/" + f.draft, "Nouvelle séance");
      await expect(page.locator(".n-intro img")).toBeVisible();
      await shot("01-seance", true);
      await page.locator(".n-intro").click();
      await fill("Date", "2026-03-15");
      await fill("Heures", "2");
      await fill("Minutes", "65");
      await click("Finaliser la séance");
      await expect(page.getByText(/0 à 59/)).toBeVisible();
      await fill("Minutes", "15");
      await click("Enregistrer le brouillon");
      await heading("Séances");
      await page.reload();
      await page.locator('a[href="#carnet/' + f.draft + '"]').click();
      await heading("Nouvelle séance");
      await expect(page.locator(".n-intro")).toContainText("2 h 15");
      await page.locator(".n-intro").click();
      await expect(page.getByLabel("Date", { exact: true })).toHaveValue(
        "2026-03-15",
      );
      await shot("11-brouillon");
      await go("bilan/" + f.done[1], "Bilan de séance");
      await expect(page.locator(".n-hero img")).toBeVisible();
      await shot("02-bilan", true);
      await click("Modifier le bilan");
      await fill(
        "Retour pédagogique",
        "Transitions à reprendre · essai fictif",
      );
      await page.getByText(/Choisir les objectifs/).click();
      await click("Régularité des tracés");
      await center(".n-outline");
      await shot("15-choix-objectifs", false, false);
      await click("Enregistrer le bilan");
      await heading("Bilan de séance");
      await page.reload();
      await expect(page.locator("main")).toContainText(
        "Transitions à reprendre",
      );
      await go("progression", "Ma progression");
      await expect(page.locator(".notebook img").first()).toBeVisible();
      await shot("03-progression", true);
      await click("7 j");
      await click("Tout");
      await click("Comparer");
      await expect(page.locator(".n-session")).toHaveCount(5);
      await page.locator(".n-session").first().click();
      await expect(page.locator(".n-session")).toHaveCount(4);
      await page.locator(".n-session").last().click();
      await expect(page.locator(".n-pair").first()).toContainText("Sans photo");
      await go(
        "comparer/" + f.done[2] + "/" + f.done[3],
        "Comparer les séances",
      );
      await expect(page.locator(".n-pair img")).toHaveCount(2);
      await shot("04-comparaison", true);
      await page.locator(".n-pair .tm-image").first().click();
      await page.getByLabel("Agrandir").click();
      await shot("18-zoom", false, false);
      await page.getByLabel("Fermer la galerie").click();
      await fill("Mes observations", "Transitions ajustées");
      await click("Enregistrer la note");
      await expect(page.getByText("Enregistrer la note")).toHaveCount(0);
      await page.reload();
      await expect(page.getByLabel("Mes observations")).toHaveValue(
        "Transitions ajustées",
      );
      await go("objectifs", "Mes objectifs");
      await shot("05-objectifs", true);
      await click("Nouvel objectif");
      await fill("Titre", "Proportions");
      await page.getByLabel("Statut").selectOption({ label: "En cours" });
      await click("Enregistrer");
      await heading("Mes objectifs");
      await expect(page.getByText("Proportions")).toBeVisible();
      await click("Améliorer mes dégradés");
      await click("Archiver");
      await click("Voir les archives");
      await click("Améliorer mes dégradés");
      await click("Restaurer");
      await heading("Mes objectifs");
      await expect(page.getByText("Améliorer mes dégradés")).toBeVisible();
      await page.getByLabel("Actions rapides").click();
      await click("Nouvel entraînement");
      await heading("Nouvelle séance");
      await shot("06-modeles", true);
      await page.getByLabel("Gérer Entraînement tracés").click();
      await click("Ajouter un réglage");
      await fill("Intitulé ou technique", "Ombrages");
      await fill("Voltage (V)", "6,7");
      await fill("Stroke (mm)", "3.3");
      await click("Valider le réglage");
      await expect(page.locator(".n-block")).toHaveCount(2);
      await shot("14-modele");
      await page.locator(".n-block").last().click();
      await page.getByLabel("Supprimer ce réglage").click();
      await click("Ajouter un réglage");
      await click("Reprendre des réglages");
      await page.locator(".n-bare button").first().click();
      await expect(page.locator(".n-block")).toHaveCount(2);
      await page.locator(".n-block").last().click();
      await page.getByLabel("Monter", { exact: true }).click();
      await click("Enregistrer le modèle");
      await heading("Nouvelle séance");
      await page.getByRole("button", { name: /^Entraînement tracés/ }).click();
      await expect(page.locator(".n-block")).toHaveCount(2);
      await page.locator("summary").filter({ hasText: "Consommables" }).click();
      await click("Confirmer ou remplacer");
      await page.getByLabel("Lot ou flacon").selectOption({ index: 1 });
      await click("Ajouter le lot");
      await click("Enregistrer le brouillon");
      await heading("Séances");
      await go("carnet/" + f.tattoo, "Nouvelle séance");
      await expect(page.locator("main")).toContainText("Léa Martin");
      await expect(page.locator(".tm-duration label").last()).toHaveCSS(
        "white-space",
        "nowrap",
      );
      await shot("08-tatouage");
      await go("carnet/" + f.draft, "Nouvelle séance");
      await page.locator("summary").filter({ hasText: "Photos" }).click();
      const input = page.locator("input[type=file]").first();
      await input.setInputFiles([]);
      await input.setInputFiles({
        name: "fictif.txt",
        mimeType: "text/plain",
        buffer: Buffer.from("invalide"),
      });
      await expect(page.locator("[role=alert]").first()).toBeVisible();
      await expect(page.locator(".n-intro img")).toBeVisible();
      await page.locator("summary").filter({ hasText: "Photos" }).click();
      await page.locator("summary").filter({ hasText: "Consommables" }).click();
      const select = async (id: string, n = 1) => {
        await page
          .getByRole("combobox", { name: "Consommable", exact: true })
          .selectOption(id);
        await page.getByLabel("Lot ou flacon").selectOption({ index: n });
      };
      await select(f.cart);
      await click("Ajouter le lot");
      await select(f.ink);
      await expect(
        page
          .getByLabel("Lot ou flacon")
          .locator("option:disabled")
          .filter({ hasText: "CF-09" }),
      ).toHaveCount(1);
      await fill("Volume utilisé (ml)", "0,5");
      await click("Ajouter la dose");
      await select(f.ink, 2);
      await fill("Durée fabricant après ouverture", "6");
      await click("Capsules");
      await fill("Nombre S", "1");
      await fill("Nombre L", "1");
      await center("input[placeholder='0'][inputmode=numeric]:visible");
      await shot("10-dosage", false, false);
      await click("Ajouter la dose");
      await select(f.cup);
      await click("Ajouter des capsules supplémentaires");
      await select(f.unknown);
      await click("Ajouter le lot");
      await center("[aria-label='Retirer ce lot']");
      await shot("09-consommables", false, false);
      await click("Finaliser la séance");
      await heading("Finaliser la séance");
      await expect(page.locator(".n-costs")).toContainText("Coût inconnu");
      await expect(page.locator(".n-costs")).toContainText("9 → 8");
      await shot("17-prix-inconnu");
      await click("Annuler");
      await page.locator("summary").filter({ hasText: "Consommables" }).click();
      await page.getByLabel("Retirer ce lot").last().click();
      await page.getByLabel("Retirer ce lot").last().click();
      await click("Finaliser la séance");
      await heading("Finaliser la séance");
      await shot("13-apercu");
      await probe();
      await page.evaluate((id) => PracticeProbe.concurrent(id), f.cart);
      await click("Confirmer la finalisation");
      await expect(page.getByText(/Stock ou données modifiés/)).toBeVisible();
      await shot("12-conflit");
      await click("Actualiser l’aperçu");
      await expect(page.locator(".n-costs")).toContainText("14 → 13");
      await page
        .getByRole("button", { name: "Confirmer la finalisation" })
        .evaluate((button) => {
          if (button instanceof HTMLButtonElement) button.click();
          if (button instanceof HTMLButtonElement) button.click();
        });
      await heading("Bilan de séance");
      await page.reload();
      await expect(page.locator("main")).toContainText("2 h 15");
      await probe();
      expect(
        await page.evaluate(
          ({ draft, cart }) => PracticeProbe.cartridgeDebits(draft, cart),
          f,
        ),
      ).toEqual([-1]);
      expect(failures).toEqual([]);
    },
  );
test("S03 I01 I03 I05 X04 M02 M03 M06 U02 · Photos, saturation et historique", async ({
  page,
  context,
}) => {
  test.setTimeout(150000);
  page.setDefaultTimeout(9000);
  const code = await bundle();
  const load = () => page.addScriptTag({ content: code });
  const click = (s: string) =>
    page.getByText(s, { exact: true }).first().click();
  const go = (s: string) => page.evaluate((h) => (location.hash = h), s);
  const heading = (name: string) => expect(page.locator("h1")).toHaveText(name);
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("./");
  await expect(page.getByText("Disponible hors connexion")).toBeVisible();
  await context.setOffline(true);
  await go("progression");
  await expect(page.getByText("Aucune séance sur cette période")).toBeVisible();
  await page.locator("nav").getByText("Accueil").click();
  await click("Explorer le mode démo");
  await expect(page.locator(".stats strong")).toHaveText(["21", "5", "1"]);
  await load();
  const f = await page.evaluate(() => PracticeProbe.seed([]));
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Quitter la démo" }),
  ).toBeVisible();
  await load();
  await page.getByRole("link", { name: "Séances", exact: true }).click();
  await page.locator('a[href="#carnet/' + f.tattoo + '"]').click();
  await click("Choisir");
  await click("Tatouage personnel");
  await expect(page.getByLabel("Étape ou titre")).toHaveValue("Contours");
  await page.locator("summary").filter({ hasText: "Photos" }).click();
  const file = {
    name: "fictif.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from(
      await page.evaluate(() => PracticeProbe.rotated()),
      "base64",
    ),
  };
  const count = () => page.evaluate(() => PracticeProbe.count());
  const before = await count();
  const input = page.getByLabel("Photos ou fichiers");
  await input.setInputFiles(file);
  await expect.poll(count).toBe(before + 1);
  await expect(page.locator(".tm-gallery img").first()).toHaveJSProperty(
    "naturalHeight",
    120,
  );
  await expect(page.locator(".tm-gallery img").first()).toHaveJSProperty(
    "naturalWidth",
    60,
  );
  await page.evaluate(() => {
    const add = IDBObjectStore.prototype.add;
    IDBObjectStore.prototype.add = function (...args) {
      if (this.name === "documents") {
        IDBObjectStore.prototype.add = add;
        throw new DOMException("Test fictif", "QuotaExceededError");
      }
      return add.apply(this, args);
    };
  });
  await input.setInputFiles(file);
  await expect(page.locator(".tm-save")).toContainText("non enregistré");
  expect(await count()).toBe(before + 1);
  await expect(page.getByLabel("Étape ou titre")).toHaveValue("Contours");
  await page.getByLabel("Légende 2").fill("Motif 2");
  await expect.poll(count).toBe(before + 2);
  await page.getByLabel("Aperçu · photo 1").click();
  await click("Suivante");
  await expect(page.getByRole("dialog")).toContainText("2 / 2");
  await page.getByLabel("Fermer la galerie").click();
  await page.setViewportSize({ width: 375, height: 430 });
  await page.evaluate(() => (document.documentElement.style.fontSize = "130%"));
  await page.getByLabel("Machine").first().focus();
  await expect(page.locator("body")).toHaveJSProperty("scrollWidth", 375);
  await click("Finaliser la séance");
  await click("Confirmer la finalisation");
  await heading("Contours");
  await expect(page.locator(".tm")).toContainText("Tatouage personnel");
  await page.evaluate((id) => PracticeProbe.follow(id), f.tattoo);
  await page.reload();
  await expect(page.getByText("Suivi fictif conservé")).toBeVisible();
  await expect(page.getByLabel("Suivi · photo 1")).toBeVisible();
  await click("Bilan et réglages");
  await click("Enregistrer comme modèle");
  await expect(page.locator(".tm")).not.toContainText(
    /Léa Martin|Motif 2|Contours/,
  );
  await expect(page.locator(".tm img")).toHaveCount(0);
  await click("Enregistrer le modèle");
  await page.getByLabel("Gérer Mon modèle").click();
  await click("Dupliquer");
  await expect(page.getByLabel("Nom du modèle")).toHaveValue(
    "Mon modèle · copie",
  );
  await page.getByLabel("Nom du modèle").fill("Copie test");
  await click("Enregistrer le modèle");
  await page.getByLabel("Gérer Copie test").click();
  await click("Archiver");
  await heading("Nouvelle séance");
  await page.reload();
  await click("Archives");
  await page.getByLabel("Gérer Copie test").click();
  await click("Restaurer");
  await expect(page.getByLabel("Gérer Copie test")).toBeVisible();
  const intentions = new Set<string>();
  for (let i = 0; i < 2; i++) {
    await page.getByRole("button", { name: /^Copie test/ }).click();
    await expect(page.getByLabel("Étape ou titre")).toBeVisible();
    intentions.add(page.url());
    await click("Enregistrer le brouillon");
    await heading("Séances");
    await go("modeles");
  }
  expect(intentions.size).toBe(2);
  await go("comparer/" + f.tattoo + "/" + f.done[0]);
  await heading("Comparer les séances");
  await expect(page.locator(".n-pair").last()).toContainText("Avant-bras");
  await expect(page.locator(".n-pair").last()).toContainText(
    "Peau synthétique",
  );
});
