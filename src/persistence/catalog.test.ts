import "fake-indexeddb/auto";
import { afterEach, beforeEach, it, expect } from "vitest";
import type Dexie from "dexie";
import { createDatabase } from "./database";
import { readDashboard } from "./dashboard";
import { commitCatalog } from "./catalog";
import { newId } from "../domain/entities";
import { empty, overview } from "../domain/dashboard";
import {
  applyCatalog,
  balances,
  price,
  suggested,
  convert,
  type Adjustment,
} from "../domain/catalog";
import { entryFor } from "../domain/productForm";
import { preview, exportCatalog } from "../services/catalogCsv";
import { generate, prepareRestore, snapshot } from "../services/archive";
import { audit } from "../domain/audit";
let db: Dexie;
beforeEach(() => {
  db = createDatabase(newId());
});
afterEach(async () => {
  await db.delete();
});
const entry = entryFor(empty(), {
  reference: "T",
  nom: "Test",
  categorie: "Cartouches",
  marque: "Simulation",
  quantite: "20",
  prix: "24,00",
  seuil: "5",
  cible: "41",
  unite: "cartouche",
  conditionnement: "boîte",
});
const productId = entry.product.id;
const base = applyCatalog(empty(), { kind: "save", entry, edit: false });
const change = (amount: number, before = 0, remove = false): Adjustment => ({
  kind: "adjust",
  id: newId(),
  productId,
  amount,
  before,
  remove,
  pack: !remove,
  reason: "Essai",
});
it("arrondit la commande au conditionnement supérieur et refuse les entrées invalides", () => {
  const p = entry.product;
  expect(suggested(p, 0)).toBe(3);
  expect(suggested(p, 5)).toBe(2);
  expect(suggested(p, 6)).toBe(0);
  expect(convert(p, 1, true)).toBe(20);
  expect(convert(p, 3, true)).toBe(60);
  expect(convert(p, 2, false)).toBe(2);
  expect(price("1,2")).toBe(120);
  for (const input of ["2.111", "-2", "NaN"])
    expect(() => price(input)).toThrow();
  for (const n of [0, -1, 0.5, Number.MAX_SAFE_INTEGER])
    expect(() => convert(p, n, true)).toThrow();
});
it("ajoute 3 boîtes puis retire 2 unités et actualise l’accueil", () => {
  const added = applyCatalog(base, change(3));
  const reduced = applyCatalog(added, change(2, 60, true));
  expect(balances(reduced, productId)[0]).toMatchObject({
    quantity: 58,
    valueCents: 6960,
    number: null,
  });
  expect(overview(reduced, new Date()).products[0].quantity).toBe(58);
  expect(() => applyCatalog(added, change(61, 60, true))).toThrow();
  expect(() =>
    applyCatalog(added, { kind: "archive", id: productId }),
  ).toThrow();
  expect(base.movements).toHaveLength(0);
});
it("répartit une sortie sur plusieurs lots en commençant par la date proche", () => {
  const full = applyCatalog(base, change(1));
  full.lots[0].number = "Exemple";
  full.lots[0].expiresOn = "2030-01-01";
  const more = applyCatalog(full, change(1, 20));
  const out = applyCatalog(more, change(23, 40, true));
  expect(out.movements.map((m) => m.delta)).toEqual([20, 20, -20, -3]);
  expect(out.movements[2].operationId).toBe(out.movements[3].operationId);
});
it("sérialise deux validations concurrentes et bloque une double entrée", async () => {
  const initial = await commitCatalog(db, empty(), {
    kind: "save",
    entry,
    edit: false,
  });
  const command = change(1);
  const results = await Promise.allSettled([
    commitCatalog(db, initial, command),
    commitCatalog(db, initial, command),
  ]);
  expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  const view = await readDashboard(db);
  await expect(
    commitCatalog(db, view, { ...command, before: 20 }),
  ).rejects.toThrow();
  expect((await readDashboard(db)).movements).toHaveLength(1);
});
it("réaffecte les références avant archivage et fige les unités historiques", () => {
  const c = { id: newId(), name: "Autre" };
  const state = applyCatalog(base, { kind: "category", row: c });
  const retired = { ...entry.category, archivedAt: new Date().toISOString() };
  expect(() =>
    applyCatalog(state, { kind: "category", row: retired }),
  ).toThrow();
  const next = applyCatalog(state, {
    kind: "category",
    row: retired,
    assignTo: c.id,
  });
  expect(next.products[0].categoryId).toBe(c.id);
  expect(() =>
    applyCatalog(applyCatalog(base, change(1)), {
      kind: "save",
      entry: { ...entry, product: { ...entry.product, customUnit: "paire" } },
      edit: true,
    }),
  ).toThrow();
});
it("contrôle le CSV, les doublons, les archives, le texte cité et la provenance démo", async () => {
  const header = "nom;reference;categorie;prix\n";
  const report = preview(
    header +
      '"Test; rouge";A;Encres;1,20\nTest;a;Encres;1\nTest;T;Encres;1\nTest;b;Test;-1',
    base,
    false,
  );
  expect(report.entries[0].product.name).toBe("Test; rouge");
  expect(report.errors).toHaveLength(3);
  expect(
    preview(exportCatalog(base, true), empty(), false).errors,
  ).toHaveLength(1);
  expect(
    preview(exportCatalog(base, false), empty(), false).entries[0].product.pack,
  ).toEqual(entry.product.pack);
  expect(() => preview("nom;référence\nA;AB", empty(), false)).toThrow();
  const archived = applyCatalog(base, { kind: "archive", id: productId });
  expect(
    preview(header + "Exemple;t;Encres;1", archived, false).errors,
  ).toHaveLength(1);
  await expect(
    commitCatalog(db, empty(), { kind: "import", entries: [entry, entry] }),
  ).rejects.toThrow();
  expect((await readDashboard(db)).products).toHaveLength(0);
});
it("sauvegarde et restaure le JPEG, le prix du paquet et le reliquat de centimes", async () => {
  const photo = new Blob([new Uint8Array([255, 216, 255, 217])], {
    type: "image/jpeg",
  });
  const e = {
    ...entry,
    photo,
    product: {
      ...entry.product,
      pack: { size: 3, name: "sachet", cents: 100 },
    },
  };
  await commitCatalog(db, empty(), { kind: "save", entry: e, edit: false });
  await commitCatalog(db, await readDashboard(db), change(1));
  await commitCatalog(db, await readDashboard(db), change(2, 3, true));
  const dest = createDatabase(newId()),
    secret = newId();
  try {
    const { file } = await generate(db, secret, secret);
    await (await prepareRestore(dest, file, secret)).replace(true);
    const restored = await readDashboard(dest);
    expect(restored.products[0].id).toBe(productId);
    expect(await restored.photos[0].file.arrayBuffer()).toEqual(
      await photo.arrayBuffer(),
    );
    expect(balances(restored, productId)[0]).toMatchObject({
      quantity: 1,
      valueCents: 33,
    });
    const { tables } = await snapshot(dest);
    tables.movements.find((m) => m.delta > 0)!.valueDeltaCents++;
    expect(() => audit(tables)).toThrow();
  } finally {
    await dest.delete();
  }
});
