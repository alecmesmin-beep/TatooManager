import { it, expect } from "vitest";
import { overview, empty } from "./dashboard";
import { demonstration } from "./demo";
import { layout, defaults } from "./layout";
const now = new Date(2026, 11, 17, 9, 41);
it("distingue l’état vierge, le rappel et le jeu fictif", () => {
  expect(overview(empty(), now).products).toEqual([]);
  expect(overview(empty(), now, true).notices.map((n) => n.kind)).toEqual([
    "copy",
  ]);
  const d = overview(demonstration(now), now);
  expect([d.products.length, d.low, d.out]).toEqual([21, 5, 1]);
  expect(d.notices.slice(0, 3).map((n) => n.label)).toEqual([
    "Produit périmé",
    "En rupture",
    "Expire dans 12 jours",
  ]);
  expect(d.finance).toMatchObject({
    balance: 95350,
    training: 1370,
    tattoo: 2820,
  });
  expect(d.progress).toMatchObject({ minutes: 145, total: 2, delta: 2 });
});
it("ignore les archives et les lots épuisés, distingue les échéances et une réception partielle", () => {
  const d = demonstration(now);
  d.products[2].archivedAt = now.toISOString();
  d.lots[0].expiresOn = "2026-01-02";
  d.lots[1].expiresOn = "2026-12-16";
  d.lots[3].expiresOn = "2027-01-17";
  d.orders.push({
    id: "o",
    reference: "EX",
    supplierId: "s",
    at: now.toISOString(),
    shippingCents: 0,
  });
  d.orderLines.push({
    id: "l",
    orderId: "o",
    quantity: 2,
    productId: "p",
    unitPriceCents: 10,
  });
  d.receiptLines.push({
    id: "r",
    receiptId: "b",
    lotId: "a",
    orderLineId: "l",
    quantity: 1,
  });
  expect(overview(d, now).notices.map((n) => n.label)).toEqual([
    "Produit périmé",
    "Produit périmé",
    "En rupture",
    "En rupture",
    "Expire dans 12 jours",
    "Expire dans 12 jours",
    "Expire dans 12 jours",
    "Expire dans 14 jours",
    "Stock faible",
    "Stock faible",
    "Stock faible",
    "Stock faible",
    "Expire dans 31 jours",
  ]);
  expect(overview(d, now).counts.PARTIAL).toBe(1);
  d.receiptLines.push({
    id: "r",
    receiptId: "b",
    lotId: "a",
    orderLineId: "l",
    quantity: 1,
  });
  expect(overview(d, now).notices.some((n) => n.kind === "order")).toBe(false);
});
it("filtre le mois local, inclut les investissements et mesure l’écart d’entraînement", () => {
  const d = demonstration(now);
  d.visits[1].at = new Date(2026, 10, 30, 23).toISOString();
  d.finances.push({
    kind: "INVESTMENT",
    amountCents: 10000,
    at: now.toISOString(),
  });
  d.finances.push({
    kind: "INCOME",
    amountCents: 5000,
    at: new Date(2025, 11, 1).toISOString(),
  });
  const view = overview(d, now);
  expect(view.progress).toMatchObject({ total: 2, delta: 2, minutes: 145 });
  d.visits[1].at = new Date(2026, 10, 17, 23).toISOString();
  expect(overview(d, now).progress).toMatchObject({
    total: 1,
    delta: 0,
    minutes: 85,
  });
  expect(view.finance).toMatchObject({ balance: 85350, training: 740 });
});
it("interdit les listes incomplètes, doublons et préférences inconnues", () => {
  for (const bad of [
    { order: defaults.order.slice(1) },
    { order: defaults.order.map(() => "stocks") },
    { favorites: ["add", "add"] },
    { hidden: ["absent"] },
    { demo: true },
  ])
    expect(layout.safeParse({ ...defaults, ...bad }).success).toBe(false);
});
