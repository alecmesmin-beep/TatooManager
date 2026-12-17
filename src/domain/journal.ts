import type { Source } from "./dashboard";
import { plural, unit, type Product } from "./catalog";
import type { Row } from "./entities";
import { summary, cups, ml } from "./ink";
export const kinds = [
  "Stock initial",
  "Réception",
  "Utilisation",
  "Mise au rebut",
  "Correction",
  "Inventaire",
  "Disponibilité",
];
export const signed = (n: number) =>
  (n > 0 ? "+" : n < 0 ? "−" : "") + Math.abs(n);
export type Entry = {
  id: string;
  group: string;
  at: string;
  p: Product;
  l: Row<"lots">;
  kind: string;
  delta: number;
  available?: number;
  change: string;
  detail: string;
  value?: number;
  related?: string;
};
export function journal(data: Source) {
  const entries: Entry[] = [];
  const logs = new Set<string>();
  for (const l of data.lots) {
    const p = data.products.find((p) => p.id === l.productId)!;
    for (const [i, b] of (l.bottles ?? []).entries()) {
      for (const e of b.logs ?? []) {
        if (logs.has(e.id) || e.lotId !== l.id) continue;
        logs.add(e.id);
        const m = data.movements.find(
          (m) => m.operationId === e.id && m.lotId === l.id,
        );
        const input = e.input;
        const use =
          input.mode === "ml" ||
          input.mode === "mix" ||
          input.mode === "capsules";
        const delta = m?.delta ?? 0;
        const details = cups(input)
          .map(
            (x) => x.size + " · " + ml(x.capacity) + " ml à " + x.fill + " %",
          )
          .join(" · ");
        entries.push({
          p,
          l,
          id: e.id,
          group: e.related ?? e.id,
          related: e.related
            ? data.operations?.reports?.find((r) => r.id === e.related)?.related
            : undefined,
          at: e.at,
          delta,
          available: m ? m.availableDelta : 0,
          kind: kinds[
            e.related
              ? 5
              : use
                ? 2
                : input.mode === "discard"
                  ? 3
                  : input.mode === "finish"
                    ? 2
                    : 4
          ],
          change: use
            ? "−" + summary(input)
            : input.mode === "adjust" && e.before !== undefined
              ? (e.after > e.before ? "+" : "−") +
                ml(Math.abs(e.after - e.before)) +
                " ml"
              : summary(input),
          detail: [
            "Flacon " + (i + 1),
            e.reason,
            (e.before === undefined ? "?" : ml(e.before)) +
              " → " +
              ml(e.after) +
              " ml",
            details,
          ]
            .filter(Boolean)
            .join(" · "),
          value:
            e.cost ??
            (e.price !== undefined && e.capacity && e.before !== undefined
              ? (Math.abs(e.before - e.after) * e.price) / e.capacity
              : undefined),
        });
      }
    }
    for (const [i, e] of (l.events ?? []).entries()) {
      const id = l.id + "-" + i;
      entries.push({
        p,
        l,
        id,
        group: id,
        kind: kinds[6],
        at: e.at,
        delta: 0,
        available: e.availableDelta,
        change: "±0 " + unit(p),
        detail: e.action + " · " + e.reason,
      });
    }
  }
  for (const m of data.movements) {
    if (m.operationId && logs.has(m.operationId)) continue;
    const l = data.lots.find((l) => l.id === m.lotId)!,
      p = data.products.find((p) => p.id === l.productId)!;
    const kind =
      m.inventory || m.kind === "INVENTORY"
        ? 5
        : m.transfer
          ? 6
          : m.reason?.startsWith("Mise au rebut")
            ? 3
            : m.kind === "SESSION" || m.reason?.startsWith("Utilisation")
              ? 2
              : m.kind === "RECEIPT" || m.received || m.reason === "Réception"
                ? 1
                : m.kind === "OPENING"
                  ? 0
                  : 4;
    const keys = m.bottles?.map(
      (k) => "Flacon " + ((l.bottles?.findIndex((b) => b.key === k) ?? -1) + 1),
    );
    entries.push({
      p,
      l,
      at: m.at,
      id: m.id,
      group: m.operationId ?? m.sourceId,
      related: m.related,
      delta: m.delta,
      available: m.availableDelta,
      kind: kinds[kind],
      change: signed(m.delta) + " " + plural(unit(p), Math.abs(m.delta)),
      value:
        m.unknownPrice || (!m.valueDeltaCents && m.pricing?.cents === undefined)
          ? undefined
          : Math.abs(m.valueDeltaCents),
      detail: [
        m.reason ?? kinds[kind],
        keys?.join(", "),
        m.received,
        m.supplier,
        m.note,
      ]
        .filter(Boolean)
        .join(" · "),
    });
  }
  return entries.sort(
    (a, b) => Date.parse(b.at) - Date.parse(a.at) || a.id.localeCompare(b.id),
  );
}
