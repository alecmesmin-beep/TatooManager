import "fake-indexeddb/auto";
import { afterEach, beforeEach, it, expect } from "vitest";
import Dexie from "dexie";
import { createDatabase } from "../persistence/database";
import { repositories } from "../persistence/repositories";
import { readDashboard } from "../persistence/dashboard";
import { overview } from "../domain/dashboard";
import { save } from "../persistence/preferences";
import { generate, prepareRestore, snapshot, verify } from "./archive";
import { limit, unseal, seal } from "./crypto";
import { audit } from "../domain/audit";
import { nextReminder } from "./reminders";
const id = () => crypto.randomUUID();
const at = new Date().toISOString();
const secret = id();
let db: Dexie, target: Dexie;
beforeEach(() => {
  db = createDatabase(id());
  target = createDatabase(id());
});
afterEach(async () => {
  await db.delete();
  await target.delete();
});

async function populate() {
  const { catalog, stock, purchases, sessions, finances } = repositories(db);
  await save(db, { key: "theme", value: "Sombre" });
  await save(db, { key: "frequency", value: "Mensuelle" });
  const clientId = await catalog.create("clients", {
    id: id(),
    alias: "Simulation",
  });
  const supplierId = await catalog.create("suppliers", {
    id: id(),
    name: "Simulation",
  });
  const categoryId = await catalog.create("categories", {
    id: id(),
    name: "Simulation",
  });
  const brandId = await catalog.create("brands", {
    id: id(),
    name: "Simulation",
  });
  const productId = await catalog.product({
    id: id(),
    name: "Simulation",
    unit: "ml",
    categoryId,
    brandId,
    alertAt: 1,
    reference: "ABC",
  });
  const lotId = await stock.createLot({
    id: id(),
    productId,
    number: "X",
    expiresOn: "2032-01-01",
  });
  const orderLineId = id();
  await purchases.order({
    id: id(),
    supplierId,
    at,
    reference: "1",
    shippingCents: 10,
    lines: [{ id: orderLineId, productId, quantity: 3, unitPriceCents: 200 }],
  });
  await purchases.receive({
    id: id(),
    supplierId,
    at,
    reference: "2",
    lines: [{ id: id(), orderLineId, lotId, quantity: 3 }],
  });
  await stock.inventory({ id: id(), lotId, at, reason: "Test", counted: 2 });
  const photo = await catalog.document({
    id: id(),
    clientId,
    kind: "PHOTO",
    at,
    file: new Blob([new Uint8Array([0, 24, 250, 10])], { type: "image/png" }),
  });
  const consent = await catalog.document({
    id: id(),
    clientId,
    kind: "CONSENT",
    at,
    file: new Blob(["simulation"]),
  });
  const common = {
    at,
    durationMinutes: 5,
    equipment: [],
    consumables: [{ lotId, quantity: 1 }],
    machine: { name: "Test" },
    techniques: [],
    hygiene: [],
  };
  const tattoo = {
    ...common,
    id: id(),
    type: "TATTOO" as const,
    clientId,
    photoIds: [photo],
    placement: "Fictif",
    documentIds: [consent],
  };
  const practice = {
    ...common,
    id: id(),
    type: "TRAINING" as const,
    photoIds: [],
    goals: [],
    skills: [],
    recommendedExercises: [],
  };
  for (const s of [practice, tattoo]) {
    await sessions.createDraft(s);
    await sessions.finalize(s);
  }
  await sessions.followUp({
    id: id(),
    sessionId: tattoo.id,
    at,
    observations: "Fictif",
    photoIds: [photo],
  });
  const category = await catalog.create("financialCategories", {
    id: id(),
    name: "Test",
  });
  await finances.record({
    id: id(),
    categoryId: category,
    label: "Simulation",
    kind: "INCOME",
    sessionId: tattoo.id,
    at,
    amountCents: 500,
  });
  await catalog.archive("products", productId);
  return { photo, consent };
}
it.each([2, 3])(
  "migre la v%i sans toucher aux données ni à la révision",
  async (version) => {
    const old = new Dexie(db.name);
    old
      .version(version)
      .stores(
        Object.fromEntries(
          db.tables
            .filter((t) => version === 3 || t.name !== "device")
            .map((t) => [
              t.name,
              [
                t.schema.primKey.src,
                ...t.schema.indexes.map((i) => i.src),
              ].join(","),
            ]),
        ),
      );
    if (version === 3)
      await old.table("device").bulkAdd([
        { key: "lock", failures: 12, until: Date.now() + 60_000 },
        { key: "revision", value: 27 },
        { key: "other", value: true },
      ]);
    await old.table("settings").add({ key: "theme", value: "Clair" });
    const row = { id: id(), name: "Simulation" };
    await old.table("brands").add(row);
    old.close();
    const data = await snapshot(db);
    expect(data.settings[0].value).toBe("Clair");
    expect(data.tables.brands).toEqual([row]);
    expect(data.revision).toBe(version === 3 ? 27 : 0);
    expect(await db.table("device").get("lock")).toBeUndefined();
    if (version === 3)
      expect(await db.table("device").get("other")).toEqual({
        key: "other",
        value: true,
      });
  },
);
it("restitue les 23 tables portables, UUID, archives, coûts et pièces sur un appareil vierge", async () => {
  const { photo, consent } = await populate();
  const original = await snapshot(db);
  const { file } = await generate(db, secret, secret);
  expect(file.name).toMatch(/^TatooManager_\d{4}-\d\d-\d\d_\d{4}\.tmbak$/);
  const check = await verify(file, secret);
  expect(check.source).toBe("0.10.0");
  expect(check.counts.sessions).toBe(2);
  expect(await snapshot(db)).toEqual(original);
  const plan = await prepareRestore(target, file, secret);
  expect(plan.report).toEqual(check);
  await plan.replace(true);
  const restored = await snapshot(target);
  expect(JSON.stringify(restored.tables)).toEqual(
    JSON.stringify(original.tables),
  );
  expect(restored.settings).toEqual(original.settings);
  const repo = repositories(target);
  expect(await (await repo.get("documents", consent)).file.text()).toBe(
    "simulation",
  );
  expect(
    Array.from(
      new Uint8Array(
        await (await repo.get("documents", photo)).file.arrayBuffer(),
      ),
    ),
  ).toEqual([0, 24, 250, 10]);
  expect((await repo.list("sessions"))[0]).toMatchObject({
    consumableCostCents: 200,
  });
});
it(
  "limite le lecteur aux couples source et schéma autorisés",
  { timeout: 20000 },
  async () => {
    await populate();
    const { file } = await generate(db, secret, secret);
    const bytes = await unseal(file, secret);
    const offset = 4 + new DataView(bytes).getUint32(0);
    const data = JSON.parse(new TextDecoder().decode(bytes.slice(4, offset)));
    async function encode(source: string, schema: number) {
      const json = new TextEncoder().encode(
        JSON.stringify({ ...data, source, schema }),
      );
      const length = new ArrayBuffer(4);
      new DataView(length).setUint32(0, json.length);
      return seal(
        await new Blob([length, json, bytes.slice(offset)]).arrayBuffer(),
        secret,
      );
    }
    for (const k of [
      "skills",
      "sessionAnnotations",
      "comparisonNotes",
      "objectives",
      "sessionTemplates",
    ])
      delete data.tables[k];
    await expect(verify(await encode("0.8.0", 9), secret)).rejects.toThrow(
      /inattendue/,
    );
    delete data.tables.projects;
    await expect(verify(await encode("0.9.0", 10), secret)).rejects.toThrow(
      /manquante/,
    );
    await expect(verify(await encode("0.3.0", 4), secret)).rejects.toThrow();
    await expect(verify(await encode("0.3.1", 3), secret)).rejects.toThrow();
    await expect(verify(await encode("0.3.2", 4), secret)).rejects.toThrow();
    const plan = await prepareRestore(target, await encode("0.3.0", 3), secret);
    await plan.replace(true);
    const restored = await snapshot(target);
    const original = await snapshot(db);
    expect(restored.settings).toEqual(original.settings);
    expect(restored.tables).toEqual(original.tables);
    for (const [i, row] of restored.tables.documents.entries()) {
      expect(await row.file.arrayBuffer()).toEqual(
        await original.tables.documents[i].file.arrayBuffer(),
      );
    }
    expect(await target.table("device").get("lock")).toBeUndefined();
  },
);
it("valide les liens, l’unicité, le journal, les coûts et les finances", async () => {
  await populate();
  const { tables } = await snapshot(db);
  audit(tables);
  for (const change of [
    (d: typeof tables) => (d.products[0].categoryId = id()),
    (d: typeof tables) => d.clients.push(d.clients[0]),
    (d: typeof tables) => (d.movements[0].delta = 999),
    (d: typeof tables) => (d.finances[0].sessionType = "TRAINING"),
    (d: typeof tables) => (d.receiptLines[0].unitPriceCents = 33),
    (d: typeof tables) => d.movements.pop(),
    (d: typeof tables) => (d.documents[0].clientId = id()),
    (d: typeof tables) =>
      Object.assign(d.sessions[0], { consumableCostCents: 90 }),
  ]) {
    const altered = structuredClone(tables);
    change(altered);
    expect(() => audit(altered)).toThrow();
  }
});
it("refuse avant écriture phrase erronée, altérations, troncature et format futur", async () => {
  await save(target, { key: "theme", value: "Clair" });
  const { file } = await generate(db, secret, secret);
  const original = await snapshot(target);
  expect(new Uint8Array(await file.arrayBuffer())).not.toEqual(
    new Uint8Array(
      await (await generate(db, secret, secret)).file.arrayBuffer(),
    ),
  );
  await expect(generate(db, secret, id())).rejects.toThrow();
  await expect(verify(file, id())).rejects.toThrow();
  await expect(verify(file.slice(0, -1), secret)).rejects.toThrow();
  await expect(verify({ size: limit + 1 } as Blob, secret)).rejects.toThrow();
  for (const offset of [0, 5, 7, 23, file.size - 1]) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    bytes[offset] ^= 1;
    await expect(
      prepareRestore(target, new Blob([bytes]), secret),
    ).rejects.toThrow();
  }
  expect(await snapshot(target)).toEqual(original);
});
it("rejette un contenu incohérent même avec chiffrement authentique", async () => {
  await populate();
  const { file } = await generate(db, secret, secret);
  const plain = await unseal(file, secret);
  new Uint8Array(plain)[plain.byteLength - 1] ^= 1;
  await expect(verify(await seal(plain, secret), secret)).rejects.toThrow(
    /Empreinte/,
  );
});
it.each(["AbortError", "QuotaExceededError"])(
  "annule les suppressions transactionnelles sur %s",
  async (name) => {
    await populate();
    await save(target, { key: "theme", value: "Clair" });
    await repositories(target).catalog.create("categories", {
      id: id(),
      name: "Avant",
    });
    const before = await snapshot(target);
    const { file } = await generate(db, secret, secret);
    const plan = await prepareRestore(target, file, secret);
    target.table("movements").hook("creating", () => {
      throw new DOMException("Test", name);
    });
    await expect(plan.replace(true)).rejects.toThrow();
    expect(await snapshot(target)).toEqual(before);
  },
);
it("annulation et changement concurrent", async () => {
  const { file } = await generate(db, secret, secret);
  const plan = await prepareRestore(target, file, secret);
  await expect(plan.replace(false)).rejects.toThrow();
  await save(target, { key: "theme", value: "Clair" });
  await expect(plan.replace(true)).rejects.toThrow(/modifiées/);
  expect((await snapshot(target)).settings[0].value).toBe("Clair");
  await (await prepareRestore(target, file, secret)).replace(true);
  expect(await target.table("device").get("lock")).toBeUndefined();
});
it("traite 2 000 lignes et une pièce de 4 Mio", async () => {
  await db
    .table("clients")
    .bulkAdd(
      Array.from({ length: 2000 }, () => ({ id: id(), alias: "Fictif" })),
    );
  await repositories(db).catalog.document({
    id: id(),
    kind: "PHOTO",
    at,
    file: new Blob([new Uint8Array(4194304)], { type: "image/jpeg" }),
  });
  const { file } = await generate(db, secret, secret);
  const plan = await prepareRestore(target, file, secret);
  await plan.replace(true);
  expect(await target.table("clients").count()).toBe(2000);
  expect((await target.table("documents").toArray())[0].file.size).toBe(
    4194304,
  );
}, 15000);
it("calcule le rappel mensuel en fin de mois", () => {
  expect(nextReminder("Mensuelle", new Date(2028, 0, 31).getTime())).toBe(
    new Date(2028, 1, 29).getTime(),
  );
  expect(nextReminder("Désactivée")).toBeUndefined();
});

it("projette les séances et coûts réels de la base de test et exclut le produit archivé", async () => {
  await populate();
  const view = overview(await readDashboard(db), new Date(at));
  expect(view.visits.map((s) => s.type).sort()).toEqual(["TATTOO", "TRAINING"]);
  expect(view.products).toHaveLength(0);
  expect(view.progress.total).toBe(1);
  expect(view.finance.income).toBe(500);
  expect(view.finance.tattoo + view.finance.training).toBeGreaterThan(0);
});

it("D01 D07 · migration additive d’une base Dexie 10 peuplée, octets et révision", async () => {
  await populate();
  const before = await snapshot(db);
  const old = new Dexie(id());
  const current = createDatabase(old.name);
  try {
    const tables = db.tables.filter(
      (t) =>
        ![
          "skills",
          "sessionAnnotations",
          "comparisonNotes",
          "objectives",
          "sessionTemplates",
        ].includes(t.name),
    );
    old
      .version(10)
      .stores(
        Object.fromEntries(
          tables.map((t) => [
            t.name,
            [t.schema.primKey.src, ...t.schema.indexes.map((i) => i.src)].join(
              ",",
            ),
          ]),
        ),
      );
    for (const t of tables) await old.table(t.name).bulkAdd(await t.toArray());
    old.close();
    const after = await snapshot(current);
    expect(current.verno).toBe(11);
    expect(after).toEqual(before);
    for (const [i, d] of after.tables.documents.entries())
      expect(await d.file.arrayBuffer()).toEqual(
        await before.tables.documents[i].file.arrayBuffer(),
      );
    audit(after.tables);
  } finally {
    old.close();
    await current.delete();
  }
});
