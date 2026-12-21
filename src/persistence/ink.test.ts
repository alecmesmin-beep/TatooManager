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

import { linesFor, difference } from "../domain/counting";
import { journal } from "../domain/journal";
import { stockParts } from "../domain/lots";
import { summary } from "../domain/ink";
function mixed(data: Source) {
  const [p, c] = [data.products[3], data.products[8]];
  const l = data.lots[5],
    b = l.bottles![0];
  const input = {
    mode: "mix",
    lines: [
      {
        size: "L",
        capacity: volume("2"),
        number: 2,
        fill: 100,
        productId: c.id,
      },
    ],
  } as const;
  const cmd: InkAction = {
    kind: "ink",
    productId: p.id,
    id: newId(),
    lotId: l.id,
    key: b.key,
    before: b.level,
    reason: "Utilisation",
    input: { mode: "mix", lines: [...input.lines] },
  };
  return { cmd, p, c };
}
it("relie les doses et les sorties physiques sans réévaluer les anciens tarifs", () => {
  const data = demonstration(new Date());
  const { cmd, p, c } = mixed(data);
  const next = applyCatalog(data, cmd);
  expect(balances(next, c.id)[0].quantity).toBe(8);
  const b = next.lots[5].bottles![0];
  expect(b.level).toBe(volume("18,5"));
  expect(b.logs![0].cost).toBeCloseTo(186.6667, 3);
  expect(next.lots[5].bottles!.reduce((n, x) => n + x.level!, 0)).toBe(
    volume("108,5"),
  );
  expect(summary(cmd.input)).toBe("4 ml · 2 capsules L");
  expect(next.operations?.last).toBe("L");
  const row = journal(next).find((x) => x.id === cmd.id)!;
  expect(row.delta).toBe(0);
  expect(journal(next).filter((x) => x.related === cmd.id)).toHaveLength(1);
  p.pack!.cents = 2000;
  next.categories[1].cups = [1, 2, 3];
  expect(journal(next).find((x) => x.id === cmd.id)?.value).toBe(row.value);
  expect(() => applyCatalog(next, cmd)).toThrow();
});
it("distingue les références S et M et bloque en totalité si insuffisante", () => {
  const data = demonstration(new Date());
  const { cmd, c } = mixed(data);
  const ids = data.operations!.links!;
  cmd.input = {
    mode: "mix",
    lines: [
      { size: "S", capacity: 500000, number: 1, fill: 100, productId: ids.S },
      { size: "M", capacity: 1000000, number: 2, fill: 50, productId: ids.M },
    ],
  };
  const next = applyCatalog(data, cmd);
  expect(next.lots[5].bottles![0].level).toBe(volume("21"));
  expect(next.lots[5].bottles![0].logs![0].cost).toBe(70);
  expect(balances(next, ids.S!)[0].quantity).toBe(9);
  expect(balances(next, ids.M!)[0].quantity).toBe(8);
  data.movements.find((m) => m.lotId === ids.M)!.delta = 1;
  expect(summary(cmd.input)).toBe("1,5 ml · 1 capsule S + 2 capsules M");
  data.movements.find((m) => m.lotId === c.id)!.delta = 1;
  const original = structuredClone(data);
  expect(() => applyCatalog(data, cmd)).toThrow(/manque/);
  expect(data).toEqual(original);
  expect(() => applyCatalog(data, mixed(data).cmd)).toThrow(/manque/);
  expect(summary({ mode: "ml", volume: 1500000 })).toBe("1,5 ml");
});
it("compte les boîtes une fois, distingue zéro, vide, annulation et conflit", () => {
  const data = demonstration(new Date()),
    p = data.products[1];
  data.movements.find((m) => m.lotId === p.id)!.delta = 37;
  const lines = linesFor(data, p),
    x = lines[0];
  expect(difference(x).entered).toBe(false);
  x.units = "0";
  expect(difference(x).delta).toBe(-37);
  x.boxes = "1";
  x.units = "15";
  expect(difference(x).delta).toBe(-2);
  const sheet = {
    id: newId(),
    at: new Date().toISOString(),
    reason: "Comptage",
    lines,
  };
  const draft = applyCatalog(data, { kind: "count", action: "save", sheet });
  expect(
    applyCatalog(draft, { kind: "count", action: "cancel", sheet }).movements,
  ).toEqual(data.movements);
  const cmd = { kind: "count", action: "confirm", sheet } as const;
  const result = applyCatalog(draft, cmd);
  expect(balances(result, p.id)[0].quantity).toBe(35);
  expect(() => applyCatalog(result, cmd)).toThrow();
  const held = applyCatalog(draft, {
    kind: "event",
    lotId: p.id,
    hold: true,
    reason: "Contrôle",
  });
  expect(() => applyCatalog(held, cmd)).toThrow();
  const fresh = linesFor(held, p);
  fresh[0].units = "39";
  fresh[1].units = "2";
  const blocked = applyCatalog(held, {
    ...cmd,
    sheet: { ...sheet, lines: fresh },
  });
  expect(stockParts(blocked, p).every((b) => b.block)).toBe(true);
});
it("restaure brouillon et niveaux, refuse les validations concurrentes", async () => {
  const db = database(),
    dest = database();
  const current = await commitCatalog(
    db,
    await commitCatalog(db, empty(), save),
    receive,
  );
  const lines = linesFor(current, product);
  lines[0].level = "15,5";
  lines[1].units = "0";
  const sheet = {
    id: newId(),
    at: new Date().toISOString(),
    reason: "Contrôle",
    lines,
  };
  const draft = await commitCatalog(db, current, {
    kind: "count",
    action: "save",
    sheet,
  });
  const secret = newId();
  const { file } = await generate(db, secret, secret);
  await (await prepareRestore(dest, file, secret)).replace(true);
  expect((await readDashboard(dest)).operations).toEqual(draft.operations);
  const cmd = { kind: "count", action: "confirm", sheet } as const;
  const results = await Promise.allSettled([
    commitCatalog(db, draft, cmd),
    commitCatalog(db, draft, cmd),
  ]);
  expect(results.filter((x) => x.status === "fulfilled")).toHaveLength(1);
  const result = await readDashboard(db);
  expect(result.operations?.reports).toHaveLength(1);
  expect(result.lots[0].bottles![0].level).toBe(volume("15,5"));
  expect(result.movements.at(-1)).toBeDefined();
  const copy = await generate(db, secret, secret);
  await (await prepareRestore(dest, copy.file, secret)).replace(true);
  expect((await readDashboard(dest)).lots).toEqual(result.lots);
});
it("une opération au dernier ml avec capsules résiste au double appui et à la restauration", async () => {
  const db = database(),
    dest = database();
  const current = await commitCatalog(
    db,
    await commitCatalog(db, empty(), save),
    receive,
  );
  const cat = { id: newId(), name: "Accessoires" };
  const cup = {
    ...product,
    categoryId: cat.id,
    id: newId(),
    name: "Capsules M",
    reference: "C",
    capacity: undefined,
  };
  const added = await commitCatalog(db, current, {
    kind: "save",
    entry: { product: cup, category: cat },
    edit: false,
  });
  const stocked = await commitCatalog(db, added, {
    ...receive,
    id: newId(),
    productId: cup.id,
  });
  const l = stocked.lots.find((x) => x.productId === product.id)!;
  const first = await commitCatalog(
    db,
    stocked,
    use(base, {
      lotId: l.id,
      key: l.bottles![0].key,
      input: { mode: "ml", volume: volume("29") },
    }),
  );
  const cmd = use(base, {
    lotId: l.id,
    key: l.bottles![0].key,
    before: volume("1"),
    input: {
      mode: "mix",
      lines: [
        {
          size: "M",
          number: 1,
          capacity: volume("1"),
          fill: 100,
          productId: cup.id,
        },
      ],
    },
  });
  const settled = await Promise.allSettled([
    commitCatalog(db, first, cmd),
    commitCatalog(db, first, cmd),
  ]);
  expect(settled.filter((x) => x.status === "fulfilled")).toHaveLength(1);
  const after = await readDashboard(db);
  expect(balances(after, cup.id)[0].quantity).toBe(1);
  expect(balances(after, product.id)[0].quantity).toBe(1);
  expect(journal(after).filter((x) => x.delta === -1)).toHaveLength(2);
  const secret = newId();
  const { file } = await generate(db, secret, secret);
  await (await prepareRestore(dest, file, secret)).replace(true);
  const restored = await readDashboard(dest);
  expect(restored.operations?.links?.M).toBe(cup.id);
  expect(journal(restored)).toEqual(journal(after));
});
it("rejette un inventaire si une écriture échoue après le compte rendu", async () => {
  const db = database();
  const data = await commitCatalog(
    db,
    await commitCatalog(db, empty(), save),
    receive,
  );
  const lines = linesFor(data, product);
  lines[0].units = "0";
  const sheet = {
    id: newId(),
    at: new Date().toISOString(),
    reason: "Essai",
    lines,
  };
  const draft = await commitCatalog(db, data, {
    kind: "count",
    action: "save",
    sheet,
  });
  db.table("movements").hook("creating", () => {
    throw new Error("Échec simulé");
  });
  await expect(
    commitCatalog(db, draft, { kind: "count", action: "confirm", sheet }),
  ).rejects.toThrow("Échec simulé");
  expect(await readDashboard(db)).toEqual(draft);
});
import { cards, periodStart } from "../domain/journal";
import { associations } from "../domain/capsules";
import { audit } from "../domain/audit";
import { snapshot } from "../services/archive";
it("regroupe par confirmation, conserve les liens et la précision des coûts", () => {
  let data = demonstration(new Date());
  const links = associations(data);
  const lines = [
    { size: "S", fill: 100, capacity: 500000, number: 1, productId: links.S },
    { size: "M", fill: 50, capacity: 1000000, number: 2, productId: links.M },
    { size: "L", fill: 100, capacity: 2000000, number: 1, productId: links.L },
  ] as const;
  function dose(group: (typeof lines)[number][]) {
    const { cmd } = mixed(data);
    return applyCatalog(data, { ...cmd, input: { mode: "mix", lines: group } });
  }
  const multi = dose([lines[0], lines[1]]);
  const one = cards(journal(multi), (r) => r.kind === "Utilisation");
  expect(one).toHaveLength(1);
  expect(one[0].value).toBe(88);
  for (const line of lines) data = dose([line]);
  const rows = journal(data).map((x) => ({ ...x, at: "2026-12-17T10:00:00Z" }));
  const result = cards(rows, (r) => r.kind === "Utilisation");
  expect(result).toHaveLength(3);
  expect(result.map((r) => Math.round(r.value)).sort()).toEqual([29, 59, 99]);
  expect(Math.round(result.reduce((n, r) => n + r.value, 0))).toBe(187);
  expect(result.reduce((n, r) => n + r.main.used!, 0)).toBe(volume("3,5"));
  expect(result.reduce((n, r) => n + r.main.count!, 0)).toBe(4);
  expect(
    cards(rows, (r) => r.l.number === "LOT-112" && r.kind === "Utilisation")[0]
      .all,
  ).toHaveLength(2);
  expect(cards(rows, (r) => r.kind === "Utilisation", links.L)[0].value).toBe(
    6,
  );
  expect(
    ["S", "M", "L"].map(
      (s) => balances(data, links[s as keyof typeof links]!)[0].quantity,
    ),
  ).toEqual([9, 8, 9]);
  expect(data.lots[5].bottles![0].level).toBe(volume("19"));
  expect(periodStart(7, new Date(2026, 0, 1, 0, 0))).toBe("2025-12-26");
  expect(periodStart(30, new Date(2024, 2, 1))).toBe("2024-02-01");
});
it("répartit un ancien lot une seule fois et restaure le cadrage et les centimes résiduels", async () => {
  const db = database(),
    dest = database(),
    cat = { id: newId(), name: "Accessoires" };
  const p = {
    id: newId(),
    categoryId: cat.id,
    name: "Capsules",
    unit: "piece" as const,
    reference: "GEN",
    alertAt: 20,
    pack: { size: 10, name: "lot", cents: 61 },
    crop: { x: 21, y: 70, zoom: 2 },
  };
  const photo = new Blob([new Uint8Array([5, 4, 3])], { type: "image/png" });
  const saved = await commitCatalog(db, empty(), {
    kind: "save",
    entry: { product: p, category: cat, photo },
    edit: false,
  });
  const stocked = await commitCatalog(db, saved, {
    ...receive,
    id: newId(),
    productId: p.id,
    amount: 10,
    lines: [{ number: "000-A", date: "2099-12-31", amount: 10 }],
  });
  const cmd = {
    kind: "family" as const,
    id: newId(),
    links: {},
    split: { lotId: stocked.lots[0].id, counts: [2, 5, 3] },
  };
  await expect(
    commitCatalog(db, stocked, {
      ...cmd,
      split: { ...cmd.split, counts: [2, 5, 2] },
    }),
  ).rejects.toThrow();
  const next = await commitCatalog(db, stocked, cmd);
  expect(next.movements).toContainEqual(stocked.movements[0]);
  const sums = next.products.flatMap((x) => balances(next, x.id));
  expect(sums.map((x) => x.quantity).sort()).toEqual([0, 2, 3, 5]);
  expect(sums.reduce((n, x) => n + x.valueCents, 0)).toBe(61);
  await expect(commitCatalog(db, next, cmd)).rejects.toThrow();
  audit((await snapshot(db)).tables);
  const secret = newId(),
    copy = await generate(db, secret, secret);
  await (await prepareRestore(dest, copy.file, secret)).replace(true);
  const restored = await readDashboard(dest);
  expect(restored.products).toEqual(next.products);
  expect(restored.movements).toEqual(next.movements);
  expect(restored.photos[0].file.type).toBe("image/png");
  expect(new Uint8Array(await restored.photos[0].file.arrayBuffer())).toEqual(
    new Uint8Array([5, 4, 3]),
  );
});
it("distingue gratuité, prix manquant et retrait bloqué sur une taille", () => {
  const data = demonstration(new Date());
  const { cmd, c } = mixed(data);
  const m = data.movements.find((m) => m.lotId === c.id)!;
  m.valueDeltaCents = 0;
  m.unknownPrice = true;
  const visible = (d: Source) =>
    cards(journal(d), (x) => x.kind === "Utilisation")[0];
  expect(visible(applyCatalog(data, cmd)).complete).toBe(false);
  m.unknownPrice = false;
  m.pricing = { name: "sachet", size: 100, cents: 0 };
  expect(visible(applyCatalog(data, cmd)).complete).toBe(true);
  const l = data.lots.find((l) => l.id === c.id)!;
  l.held = true;
  expect(() => applyCatalog(data, cmd)).toThrow(/Taille L.*2/);
  l.held = false;
  l.expiresOn = "2000-01-01";
  expect(() => applyCatalog(data, cmd)).toThrow(/Taille L.*2/);
});
