import { it, expect } from "vitest";
import { newId } from "./entities";
import { allocate, quote, portion, compareOffers } from "./purchasing";
import { demonstration } from "./demo";

const line = (price?: number, size = 1, packs = 1) => ({
  id: newId(),
  productId: newId(),
  pack: "boîte",
  size,
  packs,
  price,
});
const pct = (value: number) => ({ kind: "bps" as const, value });
const eur = (value: number) => ({ kind: "amount" as const, value });
it("07 · répartit les remises et le port de la commande de 50 euros", () => {
  const lines = [line(2000), line(2400, 20), line(600, 100)];
  const basket = { lines, discount: pct(1000) };
  expect(quote(basket, 0).total).toBe(4500);
  const q = quote(basket, 500);
  expect(q.total).toBe(5000);
  expect(q.costs.map((c) => c.net)).toEqual([1800, 2160, 540]);
  expect(q.costs.map((c) => c.shipping)).toEqual([200, 240, 60]);
  expect(q.costs.map((c) => c.delivered)).toEqual([2000, 2400, 600]);
});
it("08 · applique les deux remises dans l’ordre et arrondit les demis vers le haut", () => {
  const lines = [{ ...line(3000, 20), discount: pct(1000) }, line(2000)];
  const q = quote({ lines, discount: eur(470) }, 423);
  expect(q.total).toBe(4653);
  expect(q.costs.map((c) => c.net)).toEqual([2430, 1800]);
  expect(q.costs.map((c) => c.shipping)).toEqual([243, 180]);
  expect(
    quote(
      {
        lines: [{ ...line(3000, 20), discount: eur(300) }],
        discount: eur(200),
      },
      150,
    ).total,
  ).toBe(2650);
  expect(quote({ lines: [line(1)], discount: pct(5000) }, 0).total).toBe(0);
  expect(
    quote({ lines: [{ ...line(301, 20, 2), discount: eur(20) }] }, 0).total,
  ).toBe(582);
});
it("09–10 · distribue par plus grand reste et solde exactement chaque fraction", () => {
  expect(allocate(500, [1, 1, 1])).toEqual([167, 167, 166]);
  expect(allocate(0, [1, 1, 1])).toEqual([0, 0, 0]);
  expect(allocate(7, [1, 2, 3])).toEqual([1, 2, 4]);
  expect([0, 1, 2].map((n) => portion(1000, 3, n, 1))).toEqual([333, 334, 333]);
  for (let size = 1; size <= 40; size++) {
    const total = Number.MAX_SAFE_INTEGER - 1;
    expect(allocate(total, [size, 11, 7]).reduce((a, b) => a + b, 0)).toBe(
      total,
    );
    expect(
      Array.from({ length: size }, (_, i) => portion(total, size, i, 1)).reduce(
        (a, b) => a + b,
        0,
      ),
    ).toBe(total);
  }
});
it("11 · refuse prix absent, excès et quantités invalides et partage le port si gratuit", () => {
  const free = quote({ lines: [line(100), line(0)], discount: pct(10000) }, 5);
  expect(free.equalFreight).toBe(true);
  expect(free.costs.map((c) => c.delivered)).toEqual([3, 2]);
  for (const basket of [
    { lines: [] },
    { lines: [line()] },
    { lines: [line(1, 0)] },
    { lines: [line(1, 1, 0)] },
    { lines: [line(1)], discount: eur(2) },
    { lines: [line(1)], discount: pct(10001) },
  ])
    expect(() => quote(basket, 0)).toThrow();
  expect(() => quote({ lines: [line(0)] }, -1)).toThrow();
});
it("02 · compare les ratios avant arrondi, indépendamment du favori", () => {
  const d = demonstration(new Date()),
    p = d.products[0];
  const suppliers = [
    [2400, 20],
    [2200, 20],
    [1300, 10],
    [1100, 10],
    [undefined, 10],
  ].map(([price, size]) => ({
    name: "Fictif",
    id: newId(),
    offers: [
      {
        id: newId(),
        at: new Date().toISOString(),
        productId: p.id,
        price,
        size: size!,
        pack: "boîte",
        reference: "X",
      },
    ],
  }));
  const offers = compareOffers(
    { ...p, preferredSupplier: suppliers[0].id },
    d.categories[0],
    suppliers,
  );
  expect(offers[0]).toMatchObject({ preferred: true, best: false });
  expect(offers.filter((x) => x.best).map((x) => x.offer.price)).toEqual([
    2200, 1100,
  ]);
  expect(
    compareOffers({ ...p, capacity: 30 }, d.categories[1], suppliers)[0].ratio,
  ).toEqual({ numerator: 2200000000n, denominator: 600000000n });
  suppliers[1].offers[0].price = 0;
  expect(
    compareOffers(p, d.categories[0], suppliers).filter((o) => o.best),
  ).toHaveLength(1);
});
