import { z } from "zod";
import { portions } from "./lots";
import type { Row, Store } from "./entities";
import { count } from "./entities";
import { replay } from "./ledger";
type PickRow<K extends Store, F extends keyof Row<K>> = Pick<Row<K>, F>;
export type Visit = {
  id: string;
  at: string;
  name: string;
  type: "TRAINING" | "TATTOO";
  durationMinutes: number;
  skills: string[];
  cost: number;
};
export type Source = {
  operations?: import("./entities").Operations;
  products: Row<"products">[];
  categories: Row<"categories">[];
  brands: Row<"brands">[];
  photos: Row<"documents">[];
  lots: Row<"lots">[];
  movements: Row<"movements">[];
  orders: PickRow<"orders", "id" | "reference" | "draft">[];
  orderLines: (PickRow<"orderLines", "id" | "orderId" | "quantity"> & {
    productId?: string;
    cancelled?: number;
  })[];
  receiptLines: PickRow<"receiptLines", "orderLineId" | "quantity">[];
  finances: PickRow<
    "finances",
    "at" | "amountCents" | "kind" | "refundOrderId"
  >[];
  visits: Visit[];
  clients: PickRow<"clients", "alias">[];
  suppliers: PickRow<"suppliers", "name">[];
};
export type Notice = {
  bottle?: {
    lot: string;
    product: string;
    number?: string;
    date?: string;
    key: string;
    index: number;
  };
  priority: number;
  title: string;
  label: string;
  detail: string;
  kind: "stock" | "date" | "order" | "copy";
};
export const empty = (): Source => ({
  products: [],
  categories: [],
  brands: [],
  photos: [],
  lots: [],
  movements: [],
  orders: [],
  orderLines: [],
  receiptLines: [],
  finances: [],
  visits: [],
  clients: [],
  suppliers: [],
});
function month(date: Date) {
  return date.getFullYear() * 12 + date.getMonth();
}
export function overview(data: Source, now: Date, due = false) {
  const notices: Notice[] = [];
  const byLot = new Map<string, Row<"movements">[]>();
  for (const row of data.movements) {
    const group = byLot.get(row.lotId) ?? [];
    group.push(row);
    byLot.set(row.lotId, group);
  }
  const products = data.products
    .filter((p) => !p.archivedAt)
    .map((p) => ({ ...p, physical: 0, quantity: 0 }));
  const index = new Map(products.map((p) => [p.id, p]));

  const lots = data.lots
    .filter((l) => !l.archivedAt)
    .map((l) => {
      const row = index.get(l.productId);
      const { quantity } = replay(
        (byLot.get(l.id) ?? []).sort((a, b) => a.sequence - b.sequence),
      );
      if (row) {
        row.physical = count.parse(row.physical + quantity);
        for (const part of portions(
          l,
          quantity,
          data.categories.find((c) => c.id === row.categoryId),
          now,
        ).parts) {
          if (!part.block)
            row.quantity = count.parse(row.quantity + part.amount);
          if (part.block || part.watch)
            notices.push({
              priority:
                part.days < 0 ? 0 : part.urgent ? 2 + part.days / 100 : 4,
              title: row.name,
              kind: "date",
              bottle: part.key
                ? {
                    product: row.id,
                    lot: l.id,
                    number: l.number ?? undefined,
                    key: part.key,
                    index: part.index,
                    date: part.date,
                  }
                : undefined,
              label:
                part.days < 0
                  ? "Produit périmé"
                  : part.block ||
                    (part.days === 0
                      ? "Expire aujourd’hui"
                      : part.days === 1
                        ? "Expire demain"
                        : "Expire dans " + part.days + " jours"),
              detail:
                "Lot " +
                (l.number ?? "non documenté") +
                (part.index ? " · Flacon " + part.index : "") +
                " · " +
                (part.date ?? "Date absente"),
            });
        }
      }
      return { ...l, name: row?.name ?? "Référence archivée", quantity };
    });
  let low = 0,
    out = 0;
  for (const p of products) {
    if (p.quantity > p.alertAt) continue;
    if (p.quantity) low++;
    else out++;
    notices.push({
      priority: p.quantity ? 3 : 1,
      title: p.name,
      label: p.quantity ? "Stock faible" : "En rupture",
      kind: "stock",
      detail:
        p.reference +
        " · Quantité disponible " +
        p.quantity +
        " · Seuil " +
        p.alertAt,
    });
  }
  const received = new Map<string, number>();
  for (const r of data.receiptLines)
    received.set(
      r.orderLineId,
      (received.get(r.orderLineId) ?? 0) + r.quantity,
    );
  const pending = new Set(
    data.orderLines
      .filter(
        (l) => (received.get(l.id) ?? 0) < l.quantity - (l.cancelled ?? 0),
      )
      .map((l) => l.orderId),
  );
  for (const o of data.orders)
    if (!o.draft && pending.has(o.id))
      notices.push({
        priority: 4,
        title: "Commande " + o.reference,
        kind: "order",
        label: "En attente",
        detail: "Réception partielle ou en attente de livraison.",
      });
  if (due)
    notices.push({
      priority: 2,
      title: "Sauvegarde",
      kind: "copy",
      label: "Copie à vérifier",
      detail: "Sauvegardes et restauration",
    });
  notices.sort((a, b) => a.priority - b.priority);
  const visits = [...data.visits].sort(
    (a, b) => Date.parse(b.at) - Date.parse(a.at),
  );
  const current = month(now);
  const offset = (v: { at: string }) => current - month(new Date(v.at));
  const monthly = visits.filter((v) => offset(v) === 0);
  const training = monthly.filter((v) => v.type === "TRAINING");
  const previous = visits.filter(
    (v) => v.type === "TRAINING" && offset(v) === 1,
  );
  const entries = data.finances.filter((f) => offset(f) === 0);
  let income = 0,
    expense = 0;
  for (const f of entries)
    if (f.kind === "INCOME") income = count.parse(income + f.amountCents);
    else
      expense = z
        .int()
        .parse(expense + (f.refundOrderId ? -f.amountCents : f.amountCents));
  return {
    products,
    lots,
    low,
    out,
    notices,
    visits,
    finance: {
      active: !!(monthly.length || entries.length),
      expense,
      income,
      balance: income - expense,
      training: training.reduce((n, v) => count.parse(n + v.cost), 0),
      tattoo: monthly
        .filter((v) => v.type === "TATTOO")
        .reduce((n, v) => count.parse(n + v.cost), 0),
    },
    progress: {
      total: training.length,
      delta: training.length - previous.length,
      minutes: training.reduce((n, v) => n + v.durationMinutes, 0),
      skills: [...new Set(training.flatMap((v) => v.skills))],
    },
  };
}
export type Dashboard = ReturnType<typeof overview>;

export function groupedNotices(notices: Notice[]) {
  const groups = new Map<
    string,
    { notice: Notice; bottles: Map<string, NonNullable<Notice["bottle"]>> }
  >();
  notices.forEach((notice, i) => {
    const b = notice.bottle;
    const key = b
      ? JSON.stringify([b.product, b.lot, notice.label, b.date])
      : String(i);
    const group = groups.get(key) ?? { notice, bottles: new Map() };
    if (b) group.bottles.set(b.key, b);
    groups.set(key, group);
  });
  return Array.from(groups.values());
}
