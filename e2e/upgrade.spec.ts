import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, relative, sep } from "node:path";
import { expect, test, type Page } from "@playwright/test";

// Relire les vrais artefacts Pages sans livrer l'ancienne application dans dist.
function oldBuild(release: string) {
  const names = execFileSync("git", ["ls-tree", "-r", "--name-only", release], {
    encoding: "utf8",
  });
  return new Map(
    names
      .trim()
      .split("\n")
      .map((name) => [
        name,
        execFileSync("git", ["show", release + ":" + name]),
      ]),
  );
}
function newBuild() {
  return new Map(
    readdirSync("dist", { recursive: true, withFileTypes: true })
      .filter((e) => e.isFile())
      .map((e) => {
        const file = join(e.parentPath, e.name);
        return [
          relative("dist", file).split(sep).join("/"),
          readFileSync(file),
        ];
      }),
  );
}
const mime: Record<string, string> = {
  ".js": "text/javascript",
  ".css": "text/css",
  ".html": "text/html; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".webp": "image/webp",
  ".png": "image/png",
};
async function state(page: Page, seed?: string) {
  return page.evaluate(
    (id) =>
      new Promise<{
        version: number;
        clients: unknown[];
        locked: boolean;
        revision: number | undefined;
        events: string | null;
      }>((resolve, reject) => {
        const req = indexedDB.open("TatooManager");
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction(
            ["device", "clients"],
            id ? "readwrite" : "readonly",
          );
          const clients = tx.objectStore("clients");
          if (id) clients.add({ id, alias: "Simulation" });
          const rows = clients.getAll();
          const lock = tx.objectStore("device").getKey("lock");
          const revision = tx.objectStore("device").get("revision");
          tx.onabort = () => reject(tx.error);
          tx.oncomplete = () => {
            db.close();
            resolve({
              version: db.version,
              clients: rows.result,
              locked: !!lock.result,
              revision: revision.result?.value,
              events: localStorage.getItem("TatooManager:events"),
            });
          };
        };
      }),
    seed,
  );
}
for (const [version, release] of [
  ["0.9.0", "f05fbcb5339c87e8ae30c11a13bf18b96e70caa9"],
  ["0.8.0", "113d3ce87ae23bdea9363b754e3615ed350b701c"],
  ["0.3.0", "cf1fc148da59a4cb63551bdc8e0756ee3177bc9f"],
  ["0.4.0", "82bd1d5f73dfb23e8f9084d84439c8bc55336b87"],
  ["0.5.0", "057f52ee70612f1a45789cedfcfd7effccec4aaa"],
  ["0.7.1", "87b3ec5c04c173cf9865bb93c520bea4390b0015"],
  ["0.7.0", "5591003be6f41a9c0cc7ebb5ba3c9ca73e0af068"],
  ["0.6.1", "057994cacdc7c2f2b627dbe1fc7354c306c52f6b"],
  ["0.6.0", "551d39630a4a5285ba71139b405b195fcf7d8d14"],
  ["0.3.1", "f16fab899848e022a51e445c5a7dc6b8acc39155"],
]) {
  const locked = version === "0.3.0";
  test(
    version +
      (locked ? " verrouillée" : "") +
      " → activation, migration et restauration de sa copie hors ligne",
    async ({ page, context }) => {
      test.setTimeout(60_000);
      const old = oldBuild(release),
        next = newBuild();
      let assets = old;
      const prefix = "/TatooManager/";
      const server = createServer((req, res) => {
        const path = new URL(req.url!, "http://localhost").pathname;
        const name = path.slice(prefix.length) || "index.html";
        const file = assets.get(name);
        if (!path.startsWith(prefix) || !file) {
          res.writeHead(404).end();
          return;
        }
        res
          .writeHead(200, {
            "Content-Type": mime[extname(name)],
            "Cache-Control": "no-cache",
          })
          .end(file);
      });
      await new Promise<void>((resolve) =>
        server.listen(0, "127.0.0.1", resolve),
      );
      try {
        const address = server.address();
        if (!address || typeof address === "string")
          throw new Error("Serveur de test indisponible");
        await page.goto(
          "http://127.0.0.1:" + address.port + prefix + "#parametres",
        );
        await expect(page.getByText("v" + version)).toBeVisible();
        await expect(page.getByText("Disponible hors connexion")).toBeVisible();
        const id = randomUUID(),
          phrase = randomUUID();
        await state(page, id);
        await page.getByText("Sombre").click();
        const panel = page.getByText("Sauvegardes et restauration", {
          exact: true,
        });
        await panel.click();
        await page.locator("select").selectOption("Hebdomadaire");
        await page.getByLabel("Nouvelle phrase").fill(phrase);
        await page.getByLabel("Confirmer la phrase").fill(phrase);
        await page.getByText("Générer le fichier").click();
        const download = page.waitForEvent("download");
        await page.getByText("Télécharger .tmbak").click();
        const copy = await download;
        const buffer = readFileSync(await copy.path());
        const gate = page.getByLabel("Phrase de verrouillage");
        if (locked) {
          await page.getByText("Sécurité", { exact: true }).click();
          const forgotten = randomUUID();
          await page.getByLabel("Nouvelle phrase").fill(forgotten);
          await page.getByLabel("Confirmer la phrase").fill(forgotten);
          page.once("dialog", (dialog) => dialog.accept());
          await page
            .getByText("Activer le verrouillage", { exact: true })
            .click();
          await expect(gate).toBeVisible();
        }
        await page.reload();
        if (locked) await expect(gate).toBeVisible();
        else await expect(page.getByText("v" + version)).toBeVisible();
        const before = await state(page);
        expect(before).toMatchObject({
          version: locked
            ? 30
            : version === "0.9.0"
              ? 100
              : version === "0.8.0"
                ? 90
                : version === "0.7.1"
                  ? 80
                  : version === "0.7.0"
                    ? 70
                    : version === "0.6.1"
                      ? 60
                      : version === "0.6.0"
                        ? 50
                        : 40,
          locked,
          events: expect.stringContaining("generated"),
          revision: 2,
          clients: [{ id, alias: "Simulation" }],
        });
        // Aucun appel à register(), update() ou skipWaiting() depuis le test.
        assets = next;
        await page.addInitScript(() => {
          navigator.serviceWorker.addEventListener("controllerchange", () => {
            document.documentElement.dataset.updated = "yes";
          });
        });
        await page.reload();
        if (locked) await expect(gate).toBeVisible();
        else await expect(page.getByText("v" + version)).toBeVisible();
        await expect(page.locator("html")).toHaveAttribute(
          "data-updated",
          "yes",
          {
            timeout: 25_000,
          },
        );
        await context.setOffline(true);
        await page.reload();
        await expect(page.getByText("v0.10.0")).toBeVisible();
        await expect(page.getByText("Sombre")).toHaveAttribute(
          "aria-pressed",
          "true",
        );
        expect(await state(page)).toEqual({
          ...before,
          version: 110,
          locked: false,
        });
        await panel.click();
        await expect(page.locator("select")).toHaveValue("Hebdomadaire");
        await page.getByText("Clair", { exact: true }).click();
        await page.locator("input[type=file]").setInputFiles({
          name: copy.suggestedFilename(),
          mimeType: "application/octet-stream",
          buffer,
        });
        await page.getByLabel("Phrase du fichier").fill(phrase);
        await page.getByText("Vérifier uniquement").click();
        await expect(page.getByText(version, { exact: true })).toBeVisible();
        await expect(page.getByText("Clair", { exact: true })).toHaveAttribute(
          "aria-pressed",
          "true",
        );
        await page.getByLabel("Phrase du fichier").fill(phrase);
        await page.getByText("Préparer la restauration").click();
        await expect(page.getByText(version, { exact: true })).toBeVisible();
        await page.getByRole("checkbox").check();
        await page.getByText("Remplacer mes données").click();
        await expect(page.getByText("Sombre")).toHaveAttribute(
          "aria-pressed",
          "true",
        );
        await page.reload();
        await expect(page.getByText("Sombre")).toHaveAttribute(
          "aria-pressed",
          "true",
        );
        await expect(gate).toHaveCount(0);
        expect(await state(page)).toMatchObject({
          locked: false,
          clients: [{ id, alias: "Simulation" }],
        });
      } finally {
        server.close();
        server.closeAllConnections();
      }
    },
  );
}
