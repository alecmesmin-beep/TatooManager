import "fake-indexeddb/auto";
import { it, expect, afterEach, beforeEach } from "vitest";
import Dexie from "dexie";
import { createDatabase } from "./database";
import { newId as uid } from "../domain/entities";
import { repositories } from "./repositories";
import {
  generate,
  prepareRestore,
  snapshot,
  verify,
} from "../services/archive";
import { audit } from "../domain/audit";
import { overview } from "../domain/dashboard";
import { readDashboard } from "./dashboard";
import { demoDB, openDemo } from "./demo";

const at = "2026-12-10T12:00:00Z",
  jan = "2027-01-03T12:00:00Z",
  secret = uid();
let db: Dexie, target: Dexie;
let repo: ReturnType<typeof repositories>,
  api: ReturnType<typeof repositories>["purchases"];
let supplierId: string, productId: string;
async function product(name: string, capacity?: number) {
  const categoryId = await repo.catalog.create("categories", {
    id: uid(),
    name,
  });
  return repo.catalog.product({
    id: uid(),
    name,
    categoryId,
    reference: uid(),
    alertAt: 2,
    unit: "piece",
    capacity,
  });
}
beforeEach(async () => {
  db = createDatabase(uid());
  target = createDatabase(uid());
  repo = repositories(db);
  api = repo.purchases;
  supplierId = await api.saveSupplier({ id: uid(), name: "Ink Studio" });
  productId = await product("Hygiène");
});
afterEach(async () => {
  await db.delete();
  await target.delete();
  if (demoDB.isOpen()) await demoDB.delete();
});
const line = (price = 1000, size = 1, packs = 1, p = productId) => ({
  id: uid(),
  productId: p,
  price,
  size,
  packs,
  pack: "paquet",
});
const event = (amountCents: number, date = at) => ({
  amountCents,
  id: uid(),
  at: date,
});
type TestLine = Parameters<typeof api.saveDraft>[0]["lines"][number];
const basket = (lines: TestLine[] = [line()], shippingCents = 0) => ({
  id: uid(),
  supplierId,
  revision: 0,
  shippingCents,
  lines,
});
async function order(l: TestLine = line(), shipping = 0, paid?: number) {
  const draft = await api.saveDraft(basket([l], shipping));
  const cmd = {
    id: draft.id,
    revision: 1,
    at,
    reference: uid(),
    intent: uid(),
    payment: paid ? event(paid) : undefined,
  };
  await api.confirm(cmd);
  return { id: draft.id, l, cmd };
}
const part = (
  orderLineId: string,
  quantity: number,
  expectedReceived = 0,
  number = "001-A",
) => ({ id: uid(), orderLineId, quantity, expectedReceived, number });
const receipt = (...lines: ReturnType<typeof part>[]) => ({
  id: uid(),
  supplierId,
  reference: uid(),
  at: jan,
  lines,
});
const valid = async () => audit((await snapshot(db)).tables);

it("01/20 · fournisseur, tarif et favori survivent à la fermeture sans réécrire la promotion", async () => {
  const offer = {
    id: uid(),
    productId,
    price: 3000,
    size: 20,
    pack: "boîte",
    reference: "S-1",
    at,
  };
  await api.addOffer(supplierId, offer);
  await api.addOffer(supplierId, {
    ...offer,
    id: uid(),
    size: 10,
    price: 1000,
  });
  await api.prefer(productId, supplierId);
  db.close();
  await db.open();
  expect((await repo.get("products", productId)).preferredSupplier).toBe(
    supplierId,
  );
  const { id, l } = await order({ ...line(2700, 20), offerId: offer.id }, 150);
  await expect(api.archiveOffer(supplierId, offer.id)).rejects.toThrow(
    /Reliquat/,
  );
  await api.receive(receipt(part(l.id, 20)));
  await api.archiveOffer(supplierId, offer.id);
  await api.saveSupplier({ id: supplierId, name: "Nouveau nom" });
  const result = await api.status(id);
  expect(result.header.purchase?.supplier).toBe("Ink Studio");
  expect(result.lines[0].frozen).toMatchObject({
    base: 3000,
    price: 2700,
    cost: { delivered: 2850 },
  });
  expect((await repo.get("suppliers", supplierId)).offers?.[0].price).toBe(
    3000,
  );
  await valid();
});
it("04/05 · brouillons indépendants, révision obsolète, couverture prévue et disponible", async () => {
  const lot = await repo.stock.createLot(
    { id: uid(), productId, number: "X" },
    { id: uid(), quantity: 4, unitCostCents: 100, at },
  );
  const d = basket([line(50, 6)]);
  await api.saveDraft(d);
  await expect(api.saveDraft(d)).rejects.toThrow();
  const { l } = await order(line(100, 10));
  expect(await api.forecast(productId, 4)).toMatchObject({
    preparing: 6,
    expected: 10,
    projected: 14,
  });
  await api.receive(receipt(part(l.id, 3, 0, "X")));
  expect((await repo.stock.balance(lot)).quantity).toBe(7);
  expect(await api.forecast(productId, 7)).toMatchObject({
    preparing: 6,
    expected: 7,
    projected: 14,
  });
  await api.abandon(d.id, 1);
  expect((await api.forecast(productId, 7)).preparing).toBe(0);
  expect(await repo.list("finances")).toEqual([]);
});
it("06/07 · boîtes, sachets, flacons fermés et paiement à la confirmation", async () => {
  const ink = await product("Encres", 30),
    needles = await product("Cartouches");
  const lines = [
    line(2000, 1, 1, ink),
    line(2400, 20, 1, needles),
    line(600, 100),
  ];
  const d = await api.saveDraft({
    ...basket(lines, 500),
    discount: { kind: "bps", value: 1000 },
  });
  const cmd = {
    id: d.id,
    at,
    revision: 1,
    reference: "N01",
    intent: uid(),
    payment: event(5000),
  };
  await api.confirm(cmd);
  await api.confirm(cmd);
  expect(await repo.list("finances")).toHaveLength(1);
  const first = receipt(
    part(lines[0].id, 1),
    part(lines[1].id, 20),
    part(lines[2].id, 0),
  );
  await api.receive({
    ...first,
    lines: first.lines.map((x) => ({ ...x, expiresOn: "2031-02" })),
  });
  expect(await api.status(d.id)).toMatchObject({
    status: "PARTIAL",
    complete: 2,
    fraction: 2 / 3,
    receivedValue: 4400,
  });
  expect((await repo.stock.productBalance(productId)).quantity).toBe(0);
  await api.receive(receipt(part(lines[2].id, 100)));
  const extra = await order(line(2000, 1, 1, ink));
  await api.receive({
    ...receipt(),
    lines: [{ ...part(extra.l.id, 1), expiresOn: "2031-02" }],
  });
  const bottles = (await repo.list("lots")).find(
    (l) => l.productId === ink,
  )!.bottles!;
  expect(bottles).toHaveLength(2);
  expect(new Set(bottles.map((x) => x.key)).size).toBe(2);
  for (const b of bottles) {
    expect(b).toMatchObject({
      price: 2000,
      capacity: 30000000,
      level: 30000000,
    });
    expect(b.opened).toBeUndefined();
  }
  expect((await api.status(d.id)).receivedValue).toBe(5000);
  expect(await repo.list("finances")).toHaveLength(1);
  await valid();
});
it("10/12 · ventilation stable sur plusieurs lots, bons et commandes", async () => {
  const a = await order(line(900, 3), 100),
    b = await order(line(400), 50);
  await api.receive(
    receipt(part(a.l.id, 1), part(a.l.id, 1, 0, "B"), part(b.l.id, 1)),
  );
  await api.receive(receipt(part(a.l.id, 1, 2, "B")));
  const rs = (await repo.list("receiptLines"))
    .filter((x) => x.orderLineId === a.l.id)
    .sort((a, b) => a.start! - b.start!);
  expect(rs.map((r) => r.valueCents)).toEqual([333, 334, 333]);
  expect(await repo.stock.productBalance(productId)).toMatchObject({
    quantity: 4,
    valueCents: 1450,
  });
  await valid();
});
it("11/13 · gratuité, prix inconnu, bon vide, mauvais fournisseur, surplus, lot périmé et date contradictoire", async () => {
  const d = await api.saveDraft(basket([{ ...line(), price: undefined }]));
  await expect(
    api.confirm({ id: d.id, at, revision: 1, reference: "X", intent: uid() }),
  ).rejects.toThrow(/inconnu/);
  const p = await product("Cartouches");
  const a = await order(line(0, 2, 1, p));
  await expect(api.pay(a.id, event(1))).rejects.toThrow();
  const other = await api.saveSupplier({ id: uid(), name: "Autre" });
  const r = receipt(part(a.l.id, 1));
  await expect(api.receive({ ...r, supplierId: other })).rejects.toThrow();
  await expect(api.receive(receipt(part(a.l.id, 0)))).rejects.toThrow();
  await expect(api.receive(r)).rejects.toThrow();
  await api.receive({
    ...r,
    lines: [{ ...r.lines[0], expiresOn: "2001-01-01" }],
  });
  await expect(
    api.receive({
      ...receipt(),
      lines: [{ ...part(a.l.id, 1, 1), expiresOn: "2030-01-01" }],
    }),
  ).rejects.toThrow(/contradictoire/);
  expect(
    overview(await readDashboard(db), new Date()).products.find(
      (x) => x.id === p,
    )?.quantity,
  ).toBe(0);
  expect(await repo.list("finances")).toHaveLength(0);
  await valid();
});
it("14 · deux connexions, double appui, reprise et échec après création des lots", async () => {
  const { l } = await order(line(200, 2));
  const r = receipt(part(l.id, 1));
  const other = createDatabase(db.name);
  try {
    const results = await Promise.allSettled([
      api.receive(r),
      repositories(other).purchases.receive(receipt(part(l.id, 1))),
    ]);
    expect(results.filter((x) => x.status === "fulfilled")).toHaveLength(1);
  } finally {
    other.close();
  }
  const last = receipt(part(l.id, 1, 1, "B"));
  const fail = () => {
    throw new Error("Échec simulé");
  };
  db.table("movements").hook("creating", fail);
  await expect(api.receive(last)).rejects.toThrow(/simulé/);
  db.table("movements").hook("creating").unsubscribe(fail);
  for (const key of ["lots", "receipts", "receiptLines", "movements"])
    expect(await db.table(key).count()).toBe(1);
  await Promise.all([api.receive(last), api.receive(last)]);
  expect(await repo.list("movements")).toHaveLength(2);
  await valid();
});
it("15–17/19 · clôture sans crédit, remboursement daté et unique, aucun revenu fictif", async () => {
  const { id, l } = await order(line(1000, 1, 10), 0, 10000);
  await api.receive(receipt(part(l.id, 8)));
  expect(await api.status(id)).toMatchObject({
    paid: 10000,
    receivedValue: 8000,
    unreceived: 2000,
    status: "PARTIAL",
  });
  await api.close(id, { id: uid(), at: jan });
  expect(await api.status(id)).toMatchObject({
    status: "CLOSED",
    net: 10000,
    variance: 2000,
    lines: [{ quantity: 10, received: 8, cancelled: 2, remaining: 0 }],
  });
  await expect(api.receive(receipt(part(l.id, 2, 8)))).rejects.toThrow();
  const refund = event(2000, jan);
  await Promise.all([api.refund(id, refund), api.refund(id, refund)]);
  await expect(api.refund(id, event(8001, jan))).rejects.toThrow();
  await expect(
    api.refund(id, event(100, "2020-01-01T12:00:00Z")),
  ).rejects.toThrow();
  const src = await readDashboard(db);
  expect(overview(src, new Date(at)).finance.expense).toBe(10000);
  expect(overview(src, new Date(jan)).finance).toMatchObject({
    income: 0,
    expense: -2000,
  });
  expect(await api.status(id)).toMatchObject({ net: 8000, variance: 0 });
  const data = await valid();
  data.finances.pop();
  expect(() => audit(data)).toThrow();
});
it("18/22/25 · paiement après livraison, interruption, rejeu concurrent et restauration", async () => {
  const { id, l } = await order();
  await api.receive(receipt(part(l.id, 1)));
  expect(await repo.list("finances")).toHaveLength(0);
  const payment = event(1000, jan);
  const fail = () => {
    throw new Error("interruption");
  };
  db.table("orders").hook("updating", fail);
  await expect(api.pay(id, payment)).rejects.toThrow();
  db.table("orders").hook("updating").unsubscribe(fail);
  expect(await repo.list("finances")).toHaveLength(0);
  expect((await api.status(id)).header.payment).toBeUndefined();
  await Promise.all([api.pay(id, payment), api.pay(id, payment)]);
  await expect(api.pay(id, event(1000))).rejects.toThrow();
  await api.saveDraft(basket());
  const { file } = await generate(db, secret, secret);
  expect((await verify(file, secret)).source).toBe("0.10.0");
  await (await prepareRestore(target, file, secret)).replace(true);
  const restored = repositories(target);
  await restored.purchases.pay(id, payment);
  expect(await restored.list("finances")).toHaveLength(1);
  expect((await snapshot(target)).tables).toEqual((await snapshot(db)).tables);
  const data = await valid();
  data.orderLines[0].frozen!.cost.shipping++;
  expect(() => audit(data)).toThrow();
});
it("19 · annulation avant paiement libère l’attendu et conserve l’historique", async () => {
  const { id } = await order();
  await api.close(id, { id: uid(), at });
  expect(await api.status(id)).toMatchObject({
    status: "CANCELLED",
    due: 0,
    paid: 0,
    lines: [{ remaining: 0, cancelled: 1 }],
  });
  expect(await repo.list("finances")).toHaveLength(0);
  await valid();
});
it("21 · base v8, ancien reliquat au prix d’origine, aucun paiement supposé", async () => {
  const original = new Dexie(uid());
  original
    .version(8)
    .stores(
      Object.fromEntries(
        db.tables.map((t) => [
          t.name,
          [
            t.schema.primKey.src,
            ...t.schema.indexes
              .filter(
                (i) =>
                  !["purchase.intent", "paidOrderId", "refundOrderId"].includes(
                    i.name,
                  ),
              )
              .map((i) => i.src),
          ].join(","),
        ]),
      ),
    );
  const old = repositories(original);
  try {
    for (const name of ["suppliers", "categories", "products"] as const)
      await original.table(name).bulkAdd(await repo.list(name));
    const lotId = await old.stock.createLot({
      id: uid(),
      productId,
      number: "X",
    });
    const orderLineId = uid(),
      id = uid();
    await old.purchases.order({
      id,
      supplierId,
      at,
      shippingCents: 500,
      reference: "ancienne",
      lines: [{ id: orderLineId, productId, quantity: 3, unitPriceCents: 333 }],
    });
    const legacy = () => ({
      id: uid(),
      supplierId,
      reference: uid(),
      at,
      lines: [{ id: uid(), orderLineId, lotId, quantity: 1 }],
    });
    await old.purchases.receive(legacy());
    const categoryId = await old.catalog.create("financialCategories", {
      id: uid(),
      name: "Fournitures",
    });
    await old.finances.record({
      id: uid(),
      categoryId,
      kind: "EXPENSE",
      at,
      amountCents: 1499,
      label: "Ancienne dépense",
    });
    const before = await snapshot(original);
    original.close();
    const migrated = createDatabase(original.name);
    try {
      expect((await snapshot(migrated)).tables).toEqual(before.tables);
      const next = repositories(migrated);
      await next.purchases.receive(legacy());
      await next.purchases.receive(legacy());
      expect(await next.stock.balance(lotId)).toEqual({
        quantity: 3,
        valueCents: 999,
      });
      expect(await next.list("finances")).toEqual(before.tables.finances);
      await expect(next.purchases.pay(id, event(1499))).rejects.toThrow();
      audit((await snapshot(migrated)).tables);
    } finally {
      migrated.close();
    }
  } finally {
    await original.delete();
  }
});
it("Démo persistante · relance et réinitialisation isolées des données personnelles", async () => {
  const before = await snapshot(db);
  const demo = await openDemo(new Date(), "Clair", true);
  const demoApi = repositories(demoDB).purchases;
  const s = await demoApi.saveSupplier({ id: uid(), name: "Démo" });
  await demoApi.saveDraft({
    ...basket([line(10, 1, 1, demo.source.products[0].id)]),
    supplierId: s,
  });
  demoDB.close();
  await demoDB.open();
  expect((await openDemo(new Date(), "Sombre")).source.orders).toHaveLength(1);
  await expect(generate(demoDB, secret, secret)).rejects.toThrow();
  await expect(demoApi.saveDraft(basket())).rejects.toThrow();
  expect(
    (await openDemo(new Date(), "Clair", true)).source.orders,
  ).toHaveLength(0);
  expect(await snapshot(db)).toEqual(before);
});

it("13 · les numéros de commande et de bon sont uniques chez le fournisseur", async () => {
  const { cmd, l } = await order(line(100, 2));
  const draft = await api.saveDraft(basket());
  await expect(
    api.confirm({ ...cmd, id: draft.id, intent: uid() }),
  ).rejects.toThrow();
  expect((await api.status(draft.id)).status).toBe("DRAFT");
  const first = receipt(part(l.id, 1));
  await api.receive(first);
  await expect(
    api.receive({ ...receipt(part(l.id, 1, 1)), reference: first.reference }),
  ).rejects.toThrow();
  expect((await api.status(cmd.id)).lines[0].remaining).toBe(1);
  expect(await repo.list("movements")).toHaveLength(1);
  await valid();
});

it("20/22 · offre archivée en cours de préparation et remboursement restauré", async () => {
  const offer = {
    id: uid(),
    productId,
    size: 1,
    pack: "paquet",
    price: 600,
    reference: "R1",
    at,
  };
  await api.addOffer(supplierId, offer);
  await api.prefer(productId, supplierId);
  await expect(
    api.saveDraft(basket([{ ...line(500, 2), offerId: offer.id }])),
  ).rejects.toThrow();
  const draft = await api.saveDraft(
    basket([{ ...line(500), offerId: offer.id }]),
  );
  await api.archiveOffer(supplierId, offer.id);
  await expect(
    api.confirm({
      id: draft.id,
      at,
      revision: 1,
      intent: uid(),
      reference: uid(),
    }),
  ).rejects.toThrow(/archivée/);
  const { id } = await order(line(), 0, 1000);
  const refund = event(200, jan);
  await api.refund(id, refund);
  const { file } = await generate(db, secret, secret);
  await (await prepareRestore(target, file, secret)).replace(true);
  const restored = repositories(target);
  await restored.purchases.refund(id, refund);
  expect((await restored.purchases.status(id)).net).toBe(800);
  expect((await snapshot(target)).tables).toEqual((await snapshot(db)).tables);
});

it("06 · quantités réelles et séparation des trois tailles de capsules", async () => {
  const ink = await product("Encres", 30),
    cart = await product("Cartouches");
  const categoryId = await repo.catalog.create("categories", {
    id: uid(),
    name: "Capsules",
  });
  const cups = [];
  for (const cupSize of ["S", "M", "L"] as const)
    cups.push(
      await repo.catalog.product({
        id: uid(),
        name: "Capsule " + cupSize,
        cupSize,
        categoryId,
        reference: uid(),
        alertAt: 1,
        unit: "piece",
      }),
    );
  const lines = [
    line(200, 20, 2, cart),
    line(300, 100, 3, cups[1]),
    line(500, 1, 2, ink),
  ];
  const draft = await api.saveDraft(basket(lines));
  await api.confirm({
    id: draft.id,
    at,
    revision: 1,
    reference: uid(),
    intent: uid(),
  });
  await api.receive({
    ...receipt(),
    lines: lines.map((l, i) => ({
      ...part(l.id, [40, 300, 2][i]),
      expiresOn: "2031-02",
    })),
  });
  for (const [i, p] of [cart, ...cups, ink].entries())
    expect((await repo.stock.productBalance(p)).quantity).toBe(
      [40, 0, 300, 0, 2][i],
    );
  const bottles = (await repo.list("lots")).find(
    (l) => l.productId === ink,
  )!.bottles!;
  expect(bottles.map((b) => b.level)).toEqual([30000000, 30000000]);
  await valid();
});

it("17 · achat en décembre, livraison et consommation en janvier sans nouvelle dépense", async () => {
  const { l } = await order(line(1000, 10), 0, 1000);
  await api.receive(receipt(part(l.id, 10)));
  const lotId = (await repo.list("lots"))[0].id;
  const session = {
    id: uid(),
    type: "TRAINING" as const,
    at: jan,
    durationMinutes: 30,
    equipment: ["Test"],
    consumables: [{ lotId, quantity: 1 }],
    machine: {
      name: "Modèle fictif",
      voltage: 5,
      strokeMm: 2,
      needleProtrusionMm: 1,
    },
    techniques: [],
    photoIds: [],
    hygiene: [{ item: "Exemple", checked: true }],
    goals: [],
    skills: ["Test"],
    recommendedExercises: [],
  };
  await repo.sessions.createDraft(session);
  expect(await repo.sessions.finalize(session)).toBe(100);
  const src = await readDashboard(db);
  expect(overview(src, new Date(at)).finance.expense).toBe(1000);
  expect(overview(src, new Date(jan)).finance).toMatchObject({
    expense: 0,
    training: 100,
  });
  expect(await repo.list("finances")).toHaveLength(1);
  await valid();
});
it("09/20 · transfert du panier, changement de tarif et ordre des centimes après restauration", async () => {
  const offer = {
    id: uid(),
    productId,
    price: 200,
    size: 1,
    reference: "A",
    pack: "paquet",
    at,
  };
  await api.addOffer(supplierId, offer);
  const b = await api.saveDraft(
    basket([{ ...line(100), offerId: offer.id }, line(100), line(100)], 500),
  );
  await api.addOffer(supplierId, { ...offer, id: uid(), price: 400 }, offer.id);
  const other = await api.saveSupplier({ id: uid(), name: "Second" });
  await api.changeSupplier(b.id, 1, other);
  await expect(api.changeSupplier(b.id, 1, supplierId)).rejects.toThrow();
  await api.confirm({
    id: b.id,
    revision: 2,
    reference: "test",
    intent: uid(),
    at,
  });
  const { file } = await generate(db, secret, secret);
  await (await prepareRestore(target, file, secret)).replace(true);
  const result = await repositories(target).purchases.status(b.id);
  expect(result.header.supplierId).toBe(other);
  expect(result.lines.map((l) => l.frozen?.cost.shipping)).toEqual([
    167, 167, 166,
  ]);
  expect(result.lines[0].frozen?.price).toBe(100);
  expect(result.lines[0].frozen?.offerId).toBeUndefined();
});

it("13 · refuser le lot d’un autre produit sans conserver la première ligne du bon", async () => {
  const p = await product("Autre");
  const lotId = await repo.stock.createLot({
    id: uid(),
    productId: p,
    number: "X",
  });
  const { l } = await order(line(100, 2));
  const before = await snapshot(db);
  await expect(
    api.receive({
      ...receipt(),
      lines: [part(l.id, 1), { ...part(l.id, 1, 0, "X"), lotId }],
    }),
  ).rejects.toThrow(/incompatible/);
  expect((await snapshot(db)).tables).toEqual(before.tables);
});

it("C12 C13 · coût de séance après remise, livraison et modification du prix catalogue", async () => {
  const l = line(1000, 10);
  const draft = await api.saveDraft({
    ...basket([l], 50),
    discount: { kind: "amount", value: 100 },
  });
  await api.confirm({
    id: draft.id,
    at,
    revision: 1,
    reference: uid(),
    intent: uid(),
    payment: event(950),
  });
  await api.receive(receipt(part(l.id, 10)));
  await db
    .table("products")
    .update(productId, { pack: { name: "Boîte", size: 10, cents: 2500 } });
  const { newPractice } = await import("../domain/practice");
  const row = await repo.sessions.savePractice({
    ...newPractice("TRAINING"),
    at,
    durationMinutes: 45,
    consumables: [{ lotId: (await repo.list("lots"))[0].id, quantity: 2 }],
  });
  const p = await repo.sessions.preview(row.id, row.revision);
  expect(await p.confirm()).toBe(190);
  expect(await repo.list("finances")).toHaveLength(1);
});
