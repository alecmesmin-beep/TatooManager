import { it, expect } from "vitest";
import { groupedNotices, overview } from "./dashboard";
import { demonstration } from "./demo";
import { byName, orders, stockRows } from "./stockRows";
const day = new Date(2026, 11, 18, 8);
it("classe en français par nom, référence numérique et identifiant", () => {
  const names = ["Produit 10", "éponge", "Produit 2", "Eponge", "éponge"];
  expect(
    names
      .map((name, i) => ({
        name,
        reference: i === 1 ? "R10" : "R2",
        id: String(i),
      }))
      .sort(byName)
      .map((x) => x.id),
  ).toEqual(["3", "4", "1", "2", "0"]);
});
it("regroupe les associations et doublons de taille sans modifier les références ni affecter les anciennes", () => {
  const data = demonstration(day);
  const items = overview(data, day).products;
  const s = items.find((p) => p.cupSize === "S")!;
  const extra = { ...s, id: "extra", reference: "S2", quantity: 2 };
  const old = {
    ...s,
    id: "old",
    name: "Capsules",
    cupSize: undefined,
    quantity: 4,
  };
  const before = structuredClone(items);
  const { rows, members } = stockRows(data, [...items, old, extra], orders[2]);
  expect(rows.find((r) => !r.item)?.quantity).toBe(36);
  expect(members.map((m) => m.rank)).toEqual([0, 0, 1, 2, 3]);
  expect(items).toEqual(before);
  expect(
    stockRows(data, [{ ...s, cupSize: undefined }], orders[0]).members[0].rank,
  ).toBe(0);
});
it("sépare les échéances et les motifs, conserve le stock faible, déduplique les clés", () => {
  const { notices } = overview(demonstration(day), day);
  const [a, b] = notices.filter((n) => n.bottle?.number === "LOT-107");
  const low = notices.find((n) => n.title === a.title && n.kind === "stock")!;
  expect(low).toBeDefined();
  const input = [a, b, low, a];
  expect(groupedNotices(input).map((g) => g.bottles.size)).toEqual([2, 0]);
  expect(input.length).toBe(4);
  expect(
    groupedNotices([
      a,
      { ...b, bottle: { ...b.bottle!, date: "2026-12-31" } },
      low,
    ]),
  ).toHaveLength(3);
  expect(groupedNotices([a, { ...b, label: "Quarantaine" }])).toHaveLength(2);
});
