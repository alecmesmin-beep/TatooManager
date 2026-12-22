import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { build } from "vite";
declare const StudioProbe: typeof import("./browser-studio");
for (const theme of ["Sombre", "Clair"])
  test(
    "C01 C08 C09 P01 P03 P05 P08 S01 S02 S03 I01 D05 U01 U02 · Studio mobile " +
      theme,
    async ({ page, context }, info) => {
      test.setTimeout(180000);
      page.setDefaultTimeout(9000);
      const b = await build({
        configFile: false,
        publicDir: false,
        logLevel: "error",
        build: {
          write: false,
          lib: {
            entry: "e2e/browser-studio.ts",
            name: "StudioProbe",
            formats: ["iife"],
          },
        },
      });
      const result = Array.isArray(b) ? b[0] : b;
      if (!("output" in result)) throw Error();
      const click = async (name: string) =>
        page.getByText(name, { exact: true }).first().click();
      const fill = (label: string, value: string) =>
        page.getByLabel(label, { exact: true }).fill(value);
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
              path: info.outputPath(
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
      await click("Plus");
      await click("Clients");
      await expect(page.getByText("Aucun client pour le moment")).toBeVisible();
      await shot("07-vide");
      await click("Nouveau client");
      await fill("Nom", "Dupont");
      await fill("Prénom", "Thomas");
      await fill("Commentaire", "Instagram @thomas.dupont");
      await shot("02-creation", true);
      await click("Annuler");
      await page.addScriptTag({
        content: result.output.find((f) => f.type === "chunk")!.code,
      });
      const dir = process.env.M08_ART;
      const sources = dir
        ? ["03_Fiche_client", "04_Projet_multi_seances"].map(
            (name) =>
              "data:image/png;base64," +
              readFileSync(dir + "/" + name + ".png", "base64"),
          )
        : [];
      await page.evaluate(async (data) => {
        const photos: string[] = [];
        for (const [i, src] of data.entries()) {
          const img = new Image();
          img.src = src;
          await img.decode();
          for (const [x, y, w, h] of i
            ? [
                [34, 673, 378, 268],
                [433, 673, 378, 268],
                [49, 1080, 208, 158],
                [49, 1276, 208, 158],
              ]
            : [
                [34, 773, 347, 322],
                [436, 773, 339, 322],
                [34, 1295, 347, 316],
                [436, 1295, 339, 316],
              ]) {
            const c = document.createElement("canvas");
            c.width = w;
            c.height = h;
            c.getContext("2d")!.drawImage(img, x, y, w, h, 0, 0, w, h);
            photos.push(c.toDataURL());
          }
        }
        await StudioProbe.seed(photos);
      }, sources);
      await page.reload();
      await expect(page.locator(".tm-directory button")).toHaveCount(6);
      await expect(page.locator("html")).toHaveAttribute(
        "data-theme",
        theme === "Sombre" ? "dark" : "light",
      );
      await page.locator("nav").getByText("Séances", { exact: true }).click();
      const visits = page.locator(".row.visit");
      const row = (name: string) =>
        visits.filter({ has: page.getByText(name, { exact: true }) });
      await expect(row("Ombrages").locator("b + .visit-client")).toHaveText(
        "Thomas Dupont",
      );
      await expect(row("Éclair").locator(".visit-client")).toHaveText(
        "Tatouage personnel",
      );
      await expect(row("Rose botanique").locator(".visit-client")).toHaveText(
        "Client non renseigné",
      );
      await expect(row("Rose botanique").locator("img.thumb")).toBeVisible();
      await expect(
        row("Lignes et ombrages").locator(".visit-client"),
      ).toHaveCount(0);
      await expect(
        row("Lignes et ombrages").locator("svg.thumb"),
      ).toBeVisible();
      await expect(row("Ombrages")).toContainText("Tatouage · 4 h");
      const dates = await visits
        .locator("time")
        .evaluateAll((nodes) =>
          nodes.map((n) => Date.parse(n.getAttribute("datetime")!)),
        );
      expect(dates).toEqual([...dates].sort((a, b) => b - a));
      await shot("14-seances", true);
      await click("Plus");
      await click("Clients");
      await expect(page.locator(".tm-directory button")).toHaveCount(6);
      await shot("01-clients", true);
      await fill("Rechercher un client", "thomas.dupont");
      await click("Thomas Dupont");
      await expect(page.locator(".tm-comparison img")).toHaveCount(6);
      await click("Historique des séances");
      await expect(page.locator(".tm-step img")).toHaveCount(2);
      await shot("03-fiche", true);
      await page.getByLabel("Retour", { exact: true }).click();
      await expect(page.getByLabel("Rechercher un client")).toHaveValue(
        "thomas.dupont",
      );
      await click("Thomas Dupont");
      await click("Nouveau projet");
      await fill("Nom du projet", "Branche de cerisier");
      await fill("Prix prévu", "180");
      await fill("Note", "Avant-bras · traits fins");
      await shot("04-projet", true);
      await click("Enregistrer");
      await expect(page.locator("h1")).toHaveText("Branche de cerisier");
      await page.getByLabel("Retour", { exact: true }).click();
      await click("Manchette japonaise");
      await expect(page.locator(".tm img")).toHaveCount(4);
      await expect(page.locator(".tm")).toContainText(/450\s*€/);
      await shot("05-manchette", true);
      await page.getByLabel("Projet · photo 1").click();
      await click("Suivante");
      await page.getByLabel("Agrandir", { exact: true }).click();
      await expect(page.getByAltText("Photo 2")).toBeVisible();
      await shot("08-zoom");
      await page.getByLabel("Fermer la galerie").click();
      await click("Nouvelle séance");
      await fill("Étape ou titre", "Finitions");
      await fill("Date", "2027-02-13");
      await fill("Heures", "3");
      await fill("Prix de la séance", "200");
      await click("Ouvrir la fiche client");
      await page.getByLabel("Retour", { exact: true }).click();
      await expect(page.getByLabel("Étape ou titre")).toHaveValue("Finitions");
      await click("Choisir");
      await shot("06-choix", true);
      await click("Nouveau client");
      await fill("Nom", "Abandon");
      await click("Annuler");
      await click("Manchette japonaise");
      await expect(page.getByText("Brouillon enregistré")).toBeVisible();
      await page.reload();
      await expect(page.getByLabel("Heures")).toHaveValue("3");
      const finish = async () => {
        await fill("Machine", "Exemple");
        await fill("Emplacement", "Bras");
        await click("Finaliser la séance");
        await expect(page.locator("h1")).toHaveText("Finaliser la séance");
        if (await page.locator(".tm select").count())
          await page.locator(".tm select").selectOption("complete");
        await click("Confirmer la finalisation");
        await expect(page.getByText(/Coût des consommables/)).toBeVisible();
        await page.getByLabel("Retour", { exact: true }).click();
      };
      await finish();
      await click("Retouche / Poursuivre");
      await fill("Étape ou titre", "Retouche");
      await fill("Date", "2027-03-16");
      await fill("Minutes", "30");
      await fill("Prix de la séance", "0");
      await finish();
      await expect(page.locator(".tm")).toContainText("10 h 30");
      await shot("09-termine");
      await page.locator(".tm-step").last().scrollIntoViewIfNeeded();
      await shot("10-gratuit", false, false);
      await page.getByLabel("Retour", { exact: true }).click();
      await click("Nouvelle séance");
      await click("Nouveau tatouage");
      await fill("Nom du nouveau tatouage", "Étoile");
      await fill("Minutes", "20");
      await finish();
      await expect(page.locator(".tm")).toContainText("Non renseigné");
      await shot("11-inconnu");
      await click("Retouche / Poursuivre");
      await fill("Étape ou titre", "Brouillon");
      await click("Ouvrir la fiche client");
      page.once("dialog", (d) => d.accept());
      await click("Archiver le client");
      await expect(page.getByText("Réactiver le client")).toBeVisible();
      await shot("12-archive");
      await page.getByLabel("Retour", { exact: true }).click();
      await expect(page.getByText(/Rattachement bloqué/)).toBeVisible();
      await shot("13-relation");
      await click("Réactiver le client");
      await expect(page.locator("h1")).toHaveText("Fiche client");
      await click("Réactiver le client");
      await expect(page.getByText("Nouveau projet")).toBeVisible();
      await page.getByLabel("Retour", { exact: true }).click();
      await click("Choisir");
      await click("Nouveau client");
      await fill("Prénom", "Élodie");
      await click("Enregistrer");
      await click("Nouveau tatouage");
      await expect(page.getByLabel("Étape ou titre")).toHaveValue("Brouillon");
      await page.setViewportSize({ width: 375, height: 430 });
      await page.evaluate(
        () => (document.documentElement.style.fontSize = "130%"),
      );
      await page.getByLabel("Machine").focus();
      await page.getByText("Enregistrer le brouillon").scrollIntoViewIfNeeded();
      await expect(page.locator("body")).toHaveJSProperty("scrollWidth", 375);
      await click("Enregistrer le brouillon");
      await expect(
        page.locator(".tm").getByText("Élodie", { exact: false }).first(),
      ).toBeVisible();
    },
  );
