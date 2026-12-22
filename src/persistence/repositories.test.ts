import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import Dexie from "dexie";
import {
  newId as uid,
  schemas,
  sessionInput,
  type SessionInput,
} from "../domain/entities";
import { replay } from "../domain/ledger";
import { createDatabase, schemaVersion } from "./database";
import { repositories } from "./repositories";

const at = "2026-01-03T10:00:00Z";
let db: Dexie;
let repo: ReturnType<typeof repositories>;
beforeEach(() => {
  db = createDatabase(uid());
  repo = repositories(db);
});
afterEach(async () => {
  await db.delete();
});

async function product() {
  const categoryId = await repo.catalog.create("categories", {
    id: uid(),
    name: uid(),
  });
  const brandId = await repo.catalog.create("brands", {
    id: uid(),
    name: uid(),
  });
  return repo.catalog.product({
    id: uid(),
    name: "Produit fictif",
    categoryId,
    brandId,
    reference: uid(),
    unit: "piece",
    alertAt: 2,
  });
}
async function lot(
  quantity = 5,
  price = 10,
  number: string | null = "LOT-TEST",
) {
  return repo.stock.createLot(
    { id: uid(), productId: await product(), number, expiresOn: "2030-01-01" },
    { id: uid(), at, quantity, unitCostCents: price },
  );
}
function base(lotId: string, quantity = 1) {
  return {
    id: uid(),
    at,
    durationMinutes: 30,
    equipment: ["Matériel fictif"],
    consumables: [{ lotId, quantity }],
    machine: {
      name: "Modèle fictif",
      voltage: 5,
      strokeMm: 2,
      needleProtrusionMm: 1,
    },
    techniques: [],
    photoIds: [] as string[],
    hygiene: [{ item: "Exemple", checked: true }],
  };
}
function training(key: string, amount = 1) {
  return {
    ...base(key, amount),
    type: "TRAINING" as const,
    goals: [],
    skills: ["Test"],
    recommendedExercises: [],
  };
}
async function customer() {
  return repo.catalog.create("clients", { id: uid(), alias: "Exemple" });
}
function tattoo(key: string, clientId?: string) {
  return {
    ...base(key),
    type: "TATTOO" as const,
    clientId,
    placement: "Zone fictive",
    documentIds: [] as string[],
  };
}
async function finish(input: SessionInput) {
  await repo.sessions.createDraft(input);
  return repo.sessions.finalize(input);
}
function change(lotId: string, delta = -1) {
  return { id: uid(), lotId, at, delta, reason: "Correction fictive" };
}

describe("Schéma local", () => {
  it("migre la v1 sans effacer le thème ni les clés inconnues et se rouvre", async () => {
    const old = new Dexie(db.name);
    old.version(1).stores({ settings: "key" });
    const rows = [
      { key: "theme", value: "Sombre" },
      { key: "future", value: 12 },
    ];
    await old.table("settings").bulkAdd(rows);
    old.close();
    await db.open();
    expect(db.verno).toBe(schemaVersion);
    expect(db.tables.map((t) => t.name).sort()).toEqual(
      [...Object.keys(schemas), "settings", "device"].sort(),
    );
    const key = await customer();
    db.close();
    await db.open();
    expect((await repo.get("clients", key)).alias).toBe("Exemple");
    expect(await db.table("settings").bulkGet(["theme", "future"])).toEqual(
      rows,
    );
  });
  it("interdit les références orphelines, l'identité réutilisée et l'écriture après archivage", async () => {
    const row = {
      id: uid(),
      name: "Fictif",
      categoryId: uid(),
      reference: "ABC",
      unit: "ml" as const,
      alertAt: 0,
    };
    await expect(repo.catalog.product(row)).rejects.toThrow(/absente/);
    await repo.catalog.create("categories", {
      id: row.categoryId,
      name: "Type",
    });
    await repo.catalog.product(row);
    await expect(
      repo.catalog.product({ ...row, id: uid(), reference: "abc" }),
    ).rejects.toThrow();
    await repo.catalog.archive("products", row.id);
    await expect(
      repo.catalog.product({ ...row, reference: "DEF" }),
    ).rejects.toThrow();
    await expect(
      repo.stock.createLot({ id: uid(), productId: row.id, number: "X" }),
    ).rejects.toThrow(/archivé/);
  });
  it("rejette unités, dates, identifiants, montants et champs non prévus", () => {
    const row = {
      id: uid(),
      categoryId: uid(),
      name: "Fictif",
      reference: "X",
      alertAt: 0,
      unit: "litres",
    };
    expect(schemas.products.safeParse(row).success).toBe(false);
    expect(
      schemas.lots.safeParse({
        id: uid(),
        productId: uid(),
        number: "X",
        expiresOn: "2026-02-30",
      }).success,
    ).toBe(false);
    expect(
      schemas.clients.safeParse({ id: "x", alias: "Exemple" }).success,
    ).toBe(false);
    expect(
      schemas.clients.safeParse({
        id: uid(),
        alias: "Exemple",
        unnecessary: true,
      }).success,
    ).toBe(false);
    for (const amountCents of [-1, 0, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
      expect(
        schemas.finances.safeParse({
          id: uid(),
          at,
          label: "Test",
          categoryId: uid(),
          amountCents,
          kind: "EXPENSE",
        }).success,
      ).toBe(false);
    }
  });
});

describe("Journal de stock", () => {
  it("conserve un numéro inconnu à null et distingue les lots documentés", async () => {
    const key = await lot(4, 10, null);
    const { number, productId } = await repo.get("lots", key);
    expect(number).toBeNull();
    const row = { id: uid(), productId, number: "L-1" };
    await repo.stock.createLot(row, {
      id: uid(),
      at,
      quantity: 3,
      unitCostCents: 5,
    });
    await expect(repo.stock.createLot({ ...row, id: uid() })).rejects.toThrow();
    expect(await repo.stock.productBalance(productId)).toEqual({
      quantity: 7,
      valueCents: 55,
      alert: false,
      unit: "piece",
    });
    await expect(repo.catalog.archive("products", productId)).rejects.toThrow(
      /restant/,
    );
  });
  it("enregistre correction et inventaire sans réécriture ni double comptage", async () => {
    const lotId = await lot();
    const adjust = change(lotId);
    await repo.stock.correct(adjust);
    await expect(repo.stock.correct(adjust)).rejects.toThrow(/déjà/);
    await repo.stock.inventory({
      id: uid(),
      lotId,
      at,
      counted: 2,
      reason: "Test",
    });
    await repo.stock.inventory({
      id: uid(),
      lotId,
      at,
      counted: 2,
      reason: "Confirmation",
    });
    const rows = await repo.stock.history(lotId);
    expect(rows.map((m) => m.delta)).toEqual([5, -1, -2, 0]);
    expect(replay(rows)).toEqual({ quantity: 2, valueCents: 20 });
    expect(() => replay(rows.slice(1))).toThrow(/Séquence/);
    expect(
      await repo.stock.productBalance(
        (await repo.get("lots", lotId)).productId,
      ),
    ).toMatchObject({ alert: true });
  });
  it("sérialise deux débits concurrents sans solde négatif", async () => {
    const key = await lot(1);
    const outcomes = await Promise.allSettled([
      repo.stock.correct(change(key)),
      repo.stock.correct(change(key)),
    ]);
    expect(outcomes.map((o) => o.status).sort()).toEqual([
      "fulfilled",
      "rejected",
    ]);
    expect(await repo.stock.balance(key)).toEqual({
      quantity: 0,
      valueCents: 0,
    });
    expect(await repo.stock.history(key)).toHaveLength(2);
  });
  it("répartit les arrondis sans perdre de centimes et fige le coût", async () => {
    const key = await lot(1, 10);
    await repo.stock.correct({ ...change(key, 2), unitCostCents: 11 });
    const input = training(key);
    expect(await finish(input)).toBe(11);
    expect(await finish(training(key, 2))).toBe(21);
    await repo.stock.correct({ ...change(key, 1), unitCostCents: 100 });
    expect(await repo.get("sessions", input.id)).toMatchObject({
      consumableCostCents: 11,
    });
  });
  it("refuse les fractions et annule une ouverture débordant la capacité numérique", async () => {
    const key = await lot();
    expect(() => repo.stock.correct(change(key, 0.2))).toThrow();
    await expect(lot(2, Number.MAX_SAFE_INTEGER)).rejects.toThrow();
    expect(await repo.list("lots")).toHaveLength(1);
  });
});

describe("Achats", () => {
  async function setup() {
    const supplierId = await repo.catalog.create("suppliers", {
      id: uid(),
      name: "Atelier fictif",
    });
    const productId = await product();
    const lotId = await repo.stock.createLot({
      id: uid(),
      productId,
      number: "X",
    });
    async function place() {
      const line = { id: uid(), quantity: 3, productId, unitPriceCents: 20 };
      const id = uid();
      expect(
        await repo.purchases.order({
          id,
          supplierId,
          reference: uid(),
          shippingCents: 12,
          at,
          lines: [line],
        }),
      ).toBe(72);
      return { id, line };
    }
    function delivery(...items: [string, number][]) {
      return {
        id: uid(),
        reference: uid(),
        supplierId,
        at,
        lines: items.map(([orderLineId, quantity]) => ({
          id: uid(),
          orderLineId,
          quantity,
          lotId,
        })),
      };
    }
    return { place, delivery, lotId };
  }
  it("rapproche deux commandes puis complète une réception partielle", async () => {
    const { place, delivery, lotId } = await setup();
    const a = await place(),
      b = await place();
    const group = delivery([a.line.id, 1], [b.line.id, 3]);
    await repo.purchases.receive(group);
    await expect(
      repo.purchases.receive({ ...group, id: uid() }),
    ).rejects.toThrow();
    expect((await repo.purchases.status(a.id)).status).toBe("PARTIAL");
    expect((await repo.purchases.status(b.id)).status).toBe("COMPLETE");
    await repo.purchases.receive(delivery([a.line.id, 2]));
    expect((await repo.purchases.status(a.id)).status).toBe("COMPLETE");
    expect(await repo.stock.balance(lotId)).toEqual({
      quantity: 6,
      valueCents: 120,
    });
    expect(await repo.list("receiptLines")).toHaveLength(3);
    const history = await repo.purchases.forProduct(a.line.productId);
    expect(history).toHaveLength(2);
    expect(
      history
        .flatMap((item) => item.deliveries)
        .map((line) => line.unitPriceCents),
    ).toEqual([20, 20, 20]);
  });
  it("annule une réception entière si la seconde ligne dépasse la commande", async () => {
    const { place, delivery, lotId } = await setup();
    const a = await place(),
      b = await place();
    await expect(
      repo.purchases.receive(delivery([a.line.id, 2], [b.line.id, 4])),
    ).rejects.toThrow(/dépassée/);
    for (const table of ["receipts", "receiptLines", "movements"] as const)
      expect(await repo.list(table)).toHaveLength(0);
    expect((await repo.stock.balance(lotId)).quantity).toBe(0);
  });
  it("refuse les erreurs de produit ou de fournisseur", async () => {
    const { place, delivery } = await setup();
    const a = await place();
    const receipt = delivery([a.line.id, 2]);
    const supplierId = await repo.catalog.create("suppliers", {
      id: uid(),
      name: "Autre",
    });
    await expect(
      repo.purchases.receive({ ...receipt, supplierId }),
    ).rejects.toThrow(/Fournisseur/);
    receipt.lines[0].lotId = await lot();
    await expect(repo.purchases.receive(receipt)).rejects.toThrow(/Lot/);
  });
});

describe("Séances et traçabilité", () => {
  it("exige un client et un emplacement pour finaliser sans débiter le brouillon", async () => {
    const key = await lot();
    const input = tattoo(key);
    await repo.sessions.createDraft(input);
    await expect(repo.sessions.finalize(input)).rejects.toThrow();
    await expect(
      repo.sessions.finalize({ ...input, clientId: uid() }),
    ).rejects.toThrow(/absente/);
    expect((await repo.stock.balance(key)).quantity).toBe(5);
    expect((await repo.get("sessions", input.id)).status).toBe("DRAFT");
    const clientId = await customer();
    await expect(
      repo.sessions.finalize({ ...input, clientId, placement: undefined }),
    ).rejects.toThrow();
    expect(await repo.sessions.finalize({ ...input, clientId })).toBe(10);
    await expect(
      repo.sessions.finalize({ ...input, clientId }),
    ).rejects.toThrow(/déjà/);
    expect((await repo.stock.balance(key)).quantity).toBe(4);
  });
  it("annule les sorties précédentes quand un second lot manque de stock", async () => {
    const a = await lot(),
      b = await lot(1);
    const input = training(a);
    input.consumables.push({ lotId: b, quantity: 2 });
    await repo.sessions.createDraft(input);
    await expect(repo.sessions.finalize(input)).rejects.toThrow(/insuffisant/);
    expect(await repo.stock.history(a)).toHaveLength(1);
    expect((await repo.get("sessions", input.id)).status).toBe("DRAFT");
  });
  it("conserve le registre dans les deux sens après archivage avec un numéro partagé", async () => {
    const a = await lot(2),
      b = await lot(1);
    const owner = await customer();
    const input = tattoo(a, owner);
    input.consumables.push({ lotId: b, quantity: 1 });
    await finish(input);
    await finish(training(a));
    const productId = (await repo.get("lots", a)).productId;
    await repo.catalog.archive("lots", a);
    await repo.catalog.archive("products", productId);
    await repo.catalog.archive("clients", owner);
    const result = await repo.sessions.forClient(owner);
    expect(result).toHaveLength(1);
    expect(result[0].materials.map((x) => x.lot.id)).toEqual([a, b]);
    expect(result[0].materials[0].product.archivedAt).toBeTruthy();
    const hits = await repo.sessions.forLotNumber("LOT-TEST");
    expect(hits).toHaveLength(3);
    expect(hits.filter((h) => h.client?.id === owner)).toHaveLength(2);
    expect(
      hits.find((h) => h.session.type === "TRAINING")?.client,
    ).toBeUndefined();
  });
  it("sépare les photos et consentements par client et accepte le suivi après tatouage", async () => {
    const owner = await customer();
    const input = tattoo(await lot(), owner);
    const file = new Blob(["fictif"], { type: "image/png" });
    const photo = await repo.catalog.document({
      id: uid(),
      kind: "PHOTO",
      at,
      clientId: owner,
      file,
    });
    const consent = await repo.catalog.document({
      id: uid(),
      kind: "CONSENT",
      at,
      clientId: owner,
      file: new Blob(["simulation"]),
    });
    input.photoIds.push(photo);
    input.documentIds.push(consent);
    await expect(
      repo.sessions.createDraft({ ...input, clientId: await customer() }),
    ).rejects.toThrow(/incompatible/);
    await finish(input);
    const follow = {
      id: uid(),
      sessionId: input.id,
      at,
      observations: "Exemple",
      photoIds: [photo],
    };
    await repo.sessions.followUp(follow);
    expect(await repo.get("healing", follow.id)).toEqual(follow);
    expect(await (await repo.get("documents", photo)).file.text()).toBe(
      "fictif",
    );
    const practice = training(await lot());
    await expect(
      repo.sessions.createDraft({ ...practice, photoIds: [photo] }),
    ).rejects.toThrow(/incompatible/);
    await finish(practice);
    await expect(
      repo.sessions.followUp({ ...follow, id: uid(), sessionId: practice.id }),
    ).rejects.toThrow(/Tatouage/);
  });
  it("interdit un client en entraînement et le double débit d’un même lot", async () => {
    const input = training(await lot());
    expect(sessionInput.safeParse({ ...input, clientId: uid() }).success).toBe(
      false,
    );
    expect(
      sessionInput.safeParse({
        ...input,
        consumables: [...input.consumables, ...input.consumables],
      }).success,
    ).toBe(false);
  });
  it("dérive le type financier de chaque séance et isole les frais généraux", async () => {
    const categoryId = await repo.catalog.create("financialCategories", {
      id: uid(),
      name: "Tests",
    });
    const entry = {
      id: uid(),
      at,
      categoryId,
      label: "Fictif",
      kind: "EXPENSE" as const,
      amountCents: 100,
    };
    const key = await lot();
    const practice = training(key);
    await repo.sessions.createDraft(practice);
    await expect(
      repo.finances.record({ ...entry, sessionId: practice.id }),
    ).rejects.toThrow(/finalisée/);
    await repo.sessions.finalize(practice);
    await repo.finances.record({ ...entry, sessionId: practice.id });
    await expect(
      repo.finances.record({ ...entry, sessionId: practice.id }),
    ).rejects.toThrow();
    const input = tattoo(key, await customer());
    await finish(input);
    await repo.finances.record({
      ...entry,
      id: uid(),
      kind: "INCOME",
      sessionId: input.id,
    });
    await repo.finances.record({ ...entry, id: uid(), kind: "INVESTMENT" });
    const report = await repo.finances.bySessionType("TRAINING");
    expect(report.sessions.map((s) => s.consumableCostCents)).toEqual([10]);
    expect(report.entries.map((e) => e.id)).toEqual([entry.id]);
    expect(
      (await repo.list("finances")).map((x) => x.sessionType).sort(),
    ).toEqual(["TATTOO", "TRAINING", undefined]);
  });
});

it("refuse une base plus récente sans effacer ses données", async () => {
  const future = new Dexie(db.name);
  future
    .version(schemaVersion + 1)
    .stores({ settings: "key", additional: "id" });
  await future.table("additional").add({ id: "exemple" });
  future.close();
  await expect(db.open()).rejects.toThrow(/plus récente/);
  await future.open();
  expect(future.backendDB().version).toBe((schemaVersion + 1) * 10);
  expect(Array.from(future.backendDB().objectStoreNames)).toEqual([
    "additional",
    "settings",
  ]);
  expect(await future.table("additional").get("exemple")).toEqual({
    id: "exemple",
  });
  future.close();
});
it("bloque l'archivage tant que la commande reste à recevoir", async () => {
  const supplierId = await repo.catalog.create("suppliers", {
    id: uid(),
    name: "Test",
  });
  const productId = await product();
  await repo.purchases.order({
    id: uid(),
    supplierId,
    at,
    reference: "ABC",
    shippingCents: 0,
    lines: [{ id: uid(), productId, quantity: 1, unitPriceCents: 25 }],
  });
  await expect(repo.catalog.archive("suppliers", supplierId)).rejects.toThrow(
    /ouverte/,
  );
  await expect(repo.catalog.archive("products", productId)).rejects.toThrow(
    /ouverte/,
  );
});

it("une migration interrompue laisse la base v1 intacte et permet une nouvelle tentative", async () => {
  const original = new Dexie(db.name);
  original.version(1).stores({ settings: "key" });
  await original.table("settings").add({ key: "theme", value: "Clair" });
  original.close();
  const broken = createDatabase(db.name);
  broken.version(3).upgrade(async (tx) => {
    await tx.table("settings").put({ key: "theme", value: "Sombre" });
    throw new Error("Interruption simulée");
  });
  await expect(broken.open()).rejects.toThrow(/Interruption simulée/);
  broken.close();
  await original.open();
  expect(original.backendDB().version).toBe(10);
  original.close();
  await db.open();
  expect(await db.table("settings").get("theme")).toEqual({
    key: "theme",
    value: "Clair",
  });
});
