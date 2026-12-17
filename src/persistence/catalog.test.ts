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
  received: "2020-01-01",
  lines: [{ number: "00-A", date: "2099-01-01", amount: amount * 20 }],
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
  const reduced = applyCatalog(added, {
    ...change(2, 60, true),
    lines: [{ amount: 2, lotId: added.lots[0].id }],
  });
  expect(balances(reduced, productId)[0]).toMatchObject({
    quantity: 58,
    valueCents: 6960,
    number: "00-A",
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
  const out = applyCatalog(more, {
    ...change(23, 40, true),
    lines: [
      { lotId: more.lots[0].id, amount: 20 },
      { lotId: more.lots[1].id, amount: 3 },
    ],
  });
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
  const full = await commitCatalog(db, await readDashboard(db), {
    ...change(1),
    lines: [{ ...change(1).lines![0], amount: 3 }],
  });
  await commitCatalog(db, await readDashboard(db), {
    ...change(2, 3, true),
    lines: [{ lotId: full.lots[0].id, amount: 2 }],
  });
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

import {
  stockParts,
  deadline,
  printed,
  portions,
  type Line,
} from "../domain/lots";
import type { Source } from "../domain/dashboard";
import { verify } from "../services/archive";
const mp = { number: "MP-125", date: "2027-12-31", amount: 18 };
const box = { number: "MP-482", date: "2028-09-30", amount: 40 };
function move(data: Source, lines: Line[], extra: Partial<Adjustment> = {}) {
  const before = overview(data, new Date()).products[0].physical;
  return applyCatalog(data, {
    ...change(
      lines.reduce((a, l) => a + l.amount, 0),
      before,
    ),
    pack: false,
    lines,
    ...extra,
  });
}
it("réception, choix explicite, quarantaine, rebut et annulation", () => {
  const first = move(base, [mp]);
  const full = move(first, [box], { amount: 2, pack: true });
  const [a, b] = stockParts(full, entry.product);
  expect([a.amount, b.amount]).toEqual([18, 40]);
  const out = (amount: number) => ({ amount, lotId: a.lot.id });
  const reduced = move(full, [out(2)], { remove: true });
  expect(reduced.movements.at(-1)?.delta).toBe(-2);
  expect(() => move(reduced, [out(17)], { remove: true })).toThrow();
  const last = { amount: 1, lotId: b.lot.id };
  expect(
    stockParts(
      move(reduced, [out(16), last], { remove: true }),
      entry.product,
    )[0].amount,
  ).toBe(39);
  const hold = {
    kind: "event" as const,
    lotId: b.lot.id,
    reason: "Contrôle",
    hold: true,
  };
  const held = applyCatalog(reduced, hold);
  expect(overview(held, new Date()).products[0]).toMatchObject({
    physical: 56,
    quantity: 16,
  });
  expect(() => move(held, [last], { remove: true })).toThrow();
  expect(
    move(held, [last], { remove: true, discard: true }).movements.at(-1)?.delta,
  ).toBe(-1);
  expect(
    overview(applyCatalog(held, { ...hold, hold: false }), new Date())
      .products[0].quantity,
  ).toBe(56);
  expect(() =>
    move(
      first,
      [
        { ...mp, amount: 15 },
        { ...box, amount: 24 },
      ],
      { amount: 40 },
    ),
  ).toThrow();
  expect(() => move(first, [{ ...mp, date: box.date }])).toThrow();
  expect(first.movements).toHaveLength(1);
});
it("rattache le reliquat sans modifier le total ni le coût", () => {
  let data = move(base, [{ pending: true, amount: 58 }]);
  const from = data.lots[0].id;
  expect(() =>
    move(data, [{ lotId: from, amount: 1 }], { remove: true }),
  ).toThrow();
  for (const line of [mp, box]) {
    data = move(data, [line], { from });
    expect(overview(data, new Date()).products[0]).toMatchObject({
      physical: 58,
      quantity: line === mp ? 18 : 58,
    });
    expect(
      balances(data, productId).reduce((a, b) => a + b.valueCents, 0),
    ).toBe(6960);
  }
});
it("dates civiles, seuils et précision imprimée", () => {
  expect(printed("2028-02")).toBe("2028-02-29");
  expect(() => printed("2027-02-29")).toThrow();
  expect(deadline({ date: "2028-02-29", unit: "ans", duration: 1 })).toBe(
    "2029-02-28",
  );
  expect(deadline({ date: "2028-01-31", unit: "mois", duration: 1 })).toBe(
    "2028-02-29",
  );
  const l = move(base, [mp]).lots[0];
  for (const days of [-1, 0, 30, 31, 90, 91]) {
    const b = portions(l, 1, entry.category, new Date(2027, 11, 31 - days))
      .parts[0];
    expect([b.watch, b.urgent, !!b.block]).toEqual([
      days <= 90,
      days <= 30,
      days < 0,
    ]);
  }
});
it("isole les numéros identiques entre références", () => {
  const other = {
    ...entry,
    product: { ...entry.product, id: newId(), reference: "AUTRE" },
  };
  const both = applyCatalog(move(base, [mp]), {
    kind: "save",
    entry: other,
    edit: false,
  });
  expect(
    move(both, [{ ...mp, date: box.date }], {
      productId: other.product.id,
      before: 0,
    }).lots,
  ).toHaveLength(2);
});
it("restaure les flacons indépendants avec photo et ouverture", async () => {
  const category = {
    ...entry.category,
    name: "Encres",
    icon: "Encres" as const,
  };
  const initial = await commitCatalog(db, empty(), {
    kind: "save",
    entry: { ...entry, category },
    edit: false,
  });
  const photo = new Blob(["jpeg-test"], { type: "image/jpeg" });
  const received = await commitCatalog(db, initial, {
    ...change(2),
    pack: false,
    lines: [{ number: "NO-17", date: "2027-06-30", amount: 2, photo }],
  });
  const l = received.lots[0];
  await commitCatalog(db, received, {
    kind: "open",
    lotId: l.id,
    key: l.bottles![0].key,
    opening: { date: "2026-06-29", duration: 6, unit: "mois" },
  });
  const dest = createDatabase(newId()),
    secret = newId();
  try {
    const { file } = await generate(db, secret, secret);
    await verify(file, secret);
    const plan = await prepareRestore(dest, file, secret);
    expect((await readDashboard(dest)).lots).toHaveLength(0);
    await plan.replace(true);
    const restored = await readDashboard(dest);
    expect(
      stockParts(restored, entry.product)
        .map((p) => p.date)
        .sort(),
    ).toEqual(["2026-12-29", "2027-06-30"]);
    expect(await restored.photos[0].file.text()).toBe("jpeg-test");
  } finally {
    await dest.delete();
  }
});
it("annule toute réception si le journal refuse une écriture", async () => {
  const initial = await commitCatalog(db, empty(), {
    kind: "save",
    entry,
    edit: false,
  });
  db.table("movements").hook("creating", () => {
    throw new Error("Échec simulé");
  });
  await expect(commitCatalog(db, initial, change(1))).rejects.toThrow(
    "Échec simulé",
  );
  expect(await readDashboard(db)).toEqual(initial);
});
