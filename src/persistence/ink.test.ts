import "fake-indexeddb/auto";
import { it, expect, afterEach } from "vitest";
import { createDatabase } from "./database";
import { readDashboard } from "./dashboard";
import { commitCatalog } from "./catalog";
import { empty, overview, type Source } from "../domain/dashboard";
import { applyCatalog, balances } from "../domain/catalog";
import { newId } from "../domain/entities";
import { civil } from "../domain/lots";
import { estimate, volume, type InkAction } from "../domain/ink";
import { generate, prepareRestore } from "../services/archive";
import { demonstration } from "../domain/demo";
import { matches, fresh, suggest } from "../domain/cartridges";

const databases: ReturnType<typeof createDatabase>[] = [];
function database() {
  const db = createDatabase(newId());
  databases.push(db);
  return db;
}
afterEach(async () => {
  for (const db of databases.splice(0)) await db.delete();
});
const category = { id: newId(), name: "Encres", icon: "Encres" as const };
const product = {
  id: newId(),
  name: "Fictif",
  categoryId: category.id,
  unit: "piece" as const,
  reference: "NO",
  alertAt: 1,
  capacity: 30,
  pack: { size: 1, cents: 1400, name: "flacon" },
};
const save = {
  kind: "save" as const,
  entry: { category, product },
  edit: false,
};
const receive = {
  kind: "adjust" as const,
  reason: "Réception",
  productId: product.id,
  id: newId(),
  amount: 2,
  pack: false,
  before: 0,
  remove: false,
  received: civil(),
  lines: [{ number: "NO-17", date: "2099-12-31", amount: 2 }],
};
const base = applyCatalog(applyCatalog(empty(), save), receive);
function use(data: Source = base, extra: Partial<InkAction> = {}): InkAction {
  const l = data.lots[0],
    b = l.bottles![0];
  return {
    kind: "ink",
    productId: l.productId,
    lotId: l.id,
    key: b.key,
    id: newId(),
    reason: "Essai",
    input: { mode: "ml", volume: volume("1") },
    before: b.level,
    opening: { date: civil(), duration: 6, unit: "mois" },
    ...extra,
  };
}
it("isole les cartouches et combine OU et ET", () => {
  const products = overview(
    demonstration(new Date()),
    new Date(),
  ).products.filter((p) => p.customUnit === "cartouche");
  const f = { ...fresh(), configuration: ["RL"] };
  expect(
    products
      .filter((p) => matches(p, f))
      .map((p) => p.reference)
      .sort(),
  ).toEqual(["1005RL", "1203RL", "1205RL"]);
  expect(
    products.filter((p) => matches(p, { ...f, configuration: ["M1", "RS"] })),
  ).toHaveLength(2);
  expect(
    products
      .filter((p) => matches(p, { ...f, diameter: ["0,35"], needles: ["5"] }))
      .map((p) => p.reference),
  ).toEqual(["1205RL"]);
  expect(
    matches(
      { ...products[0], configuration: undefined },
      { ...f, configuration: ["Sans configuration"] },
    ),
  ).toBe(true);
});
it("limite les propositions aux références non ambiguës", () => {
  expect(suggest(" 12 07rs elt ", "mast pro")).toEqual({
    configuration: "Round Shader",
    diametre: "0,35",
    aiguilles: "7",
    taper: "Extra Long",
  });
  for (const [code, diametre, configuration] of [
    ["1005RL", "0,30", "Round Liner"],
    ["1205RL", "0,35", "Round Liner"],
    ["1207M1", "0,35", "Magnum"],
  ])
    expect(suggest(code, "Mast Pro")).toMatchObject({
      diametre,
      configuration,
    });
  expect(suggest("1207", "Mast Pro")).toEqual({});
  expect(suggest("1207M1", "Inconnue")).toEqual({});
});
it("valorise les capsules sans arrondir les cumuls", () => {
  const state = { size: volume("30"), level: volume("22,5"), price: 1400 };
  for (const fill of [25, 50, 75, 100] as const) {
    const r = estimate(state, {
      mode: "capsules",
      capacity: volume("1"),
      size: "M",
      number: 2,
      fill,
    });
    expect(r.after).toBe(state.level - 20000 * fill);
    expect(Math.round(r.cost!)).toBe(Math.round((1400 * fill) / 1500));
  }
  const one = estimate(state, { mode: "ml", volume: volume("1") });
  expect(Math.round(one.cost! * 30)).toBe(1400);
  expect(
    estimate({ ...state, price: undefined }, { mode: "ml", volume: 1 }).cost,
  ).toBeUndefined();
  for (const x of ["", "0", "-3", "1,2345", "abc"])
    expect(() => volume(x)).toThrow();
  expect(() => estimate(state, { mode: "ml", volume: volume("23") })).toThrow();
});
it("refuse les blocages, permet le rebut motivé et protège le premier usage", () => {
  for (const data of [
    applyCatalog(base, {
      kind: "event",
      lotId: base.lots[0].id,
      hold: true,
      reason: "test",
    }),
    { ...base, lots: [{ ...base.lots[0], number: null }] },
    { ...base, lots: [{ ...base.lots[0], expiresOn: "2000-01-01" }] },
  ]) {
    expect(() => applyCatalog(data, use())).toThrow();
    const discard = use(data, { input: { mode: "discard" } });
    expect(() => applyCatalog(data, { ...discard, reason: "" })).toThrow();
    const next = applyCatalog(data, discard);
    expect(balances(next, product.id)[0].quantity).toBe(1);
    expect(next.lots[0].bottles![0].exit).toBe("discarded");
    expect(() => applyCatalog(next, use(next))).toThrow();
  }
  expect(() => applyCatalog(base, use(base, { opening: undefined }))).toThrow();
});
it("exige un niveau pour une ouverture ancienne, corrige et clôture exactement une fois", () => {
  const legacy = structuredClone(base);
  const b = legacy.lots[0].bottles![0];
  delete b.level;
  delete b.price;
  delete b.capacity;
  b.opened = use().opening;
  expect(() => applyCatalog(legacy, use(legacy))).toThrow();
  const corrected = applyCatalog(
    legacy,
    use(legacy, { input: { mode: "adjust", volume: volume("1") } }),
  );
  expect(corrected.movements).toHaveLength(1);
  const final = applyCatalog(corrected, use(corrected));
  expect(final.lots[0].bottles![0]).toMatchObject({
    exit: "finished",
    level: 0,
  });
  expect(final.movements).toHaveLength(2);
  expect(() => applyCatalog(final, use(final))).toThrow();
});
it("sérialise deux retraits, conserve les clés, les coûts et le niveau après restauration", async () => {
  const db = database(),
    dest = database();
  const current = await commitCatalog(
    db,
    await commitCatalog(db, empty(), save),
    { ...receive, price: 1500 },
  );
  const result = await Promise.allSettled([
    commitCatalog(db, current, use(current)),
    commitCatalog(db, current, use(current)),
  ]);
  expect(result.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  const next = await readDashboard(db);
  expect(next.movements).toHaveLength(1);
  expect(next.lots[0].bottles![0].logs![0].cost).toBe(50);
  expect(next.lots[0].bottles![1].level).toBe(volume("30"));
  const secret = newId();
  const { file } = await generate(db, secret, secret);
  await (await prepareRestore(dest, file, secret)).replace(true);
  expect((await readDashboard(dest)).lots).toEqual(next.lots);
  const cmd = use(next, { input: { mode: "finish" } });
  db.table("movements").hook("creating", () => {
    throw new Error("Échec simulé");
  });
  await expect(commitCatalog(db, next, cmd)).rejects.toThrow("Échec simulé");
  expect((await readDashboard(db)).lots).toEqual(next.lots);
});
it("conserve le numéro, la clé et le prix après rattachement d’un flacon", () => {
  const legacy = applyCatalog(applyCatalog(empty(), save), {
    ...receive,
    price: 2000,
    lines: [{ pending: true, amount: 2 }],
  });
  const l = legacy.lots[0],
    key = l.bottles![0].key;
  const next = applyCatalog(legacy, {
    ...receive,
    id: newId(),
    from: l.id,
    fromKey: key,
    before: 2,
    amount: 1,
    lines: [{ number: "00-B", date: "2099-12-31", amount: 1 }],
  });
  expect(next.lots[1].bottles![0]).toMatchObject({ key, price: 2000 });
  expect(overview(next, new Date()).products[0]).toMatchObject({
    physical: 2,
    quantity: 1,
  });
});
it("refuse la répétition d’un dosage et garde le prix à réception malgré une modification du catalogue", () => {
  const cmd = use();
  const edited = applyCatalog(base, {
    kind: "save",
    entry: {
      category,
      product: {
        ...product,
        pack: { size: 1, cents: 4100, name: "flacon" },
        capacity: 50,
      },
    },
    edit: true,
  });
  const next = applyCatalog(edited, cmd);
  expect(next.lots[0].bottles![0].logs![0]).toMatchObject({
    capacity: 30000000,
    price: 1400,
  });
  expect(() => applyCatalog(next, { ...cmd, before: 29000000 })).toThrow(
    /déjà/,
  );
});
