import {
  cents,
  movement,
  newId,
  type Row,
  type SessionInput,
  type sessionDose,
  type inkLog,
} from "./entities";
import type { z } from "zod";
import type { Source } from "./dashboard";
import { invariant, replay, withdrawal } from "./ledger";
import { applyInk } from "./ink";
import { ink, portions } from "./lots";

type Log = z.infer<typeof inkLog>;
type Dose = z.infer<typeof sessionDose>;
type Movement = Row<"movements">;
export function productIds(blocks: { cartridges: string[]; inks: string[] }[]) {
  return blocks.flatMap((b) => [...b.cartridges, ...b.inks]);
}
export function linkedCups(doses: Dose[]) {
  return new Set(
    doses.flatMap((d) =>
      d.input.mode === "mix"
        ? d.input.lines.flatMap((x) => (x.productId ? [x.productId] : []))
        : [],
    ),
  );
}
function gcd(a: bigint, b: bigint): bigint {
  return b ? gcd(b, a % b) : a;
}
// Une fraction par flacon. Reprendre le conditionnement d'origine quand son prix est fractionnaire.
function priceRatio(log: Log, movements: Movement[]) {
  const price = log.price!;
  const pack = movements.find(
    (m) => m.lotId === log.lotId && m.delta > 0 && m.bottles?.includes(log.key),
  )?.pricing;
  if (pack?.cents !== undefined && pack.cents / pack.size === price)
    return [BigInt(pack.cents), BigInt(pack.size)];
  const [base, e = "0"] = String(price).split("e");
  const [whole, fraction = ""] = base.split(".");
  const power = Number(e) - fraction.length;
  return [
    BigInt(whole + fraction) * 10n ** BigInt(Math.max(power, 0)),
    10n ** BigInt(Math.max(-power, 0)),
  ];
}
export function sessionCost(
  doses: Dose[],
  logs: Log[],
  movements: Movement[],
  debits: Movement[],
) {
  let num = 0n,
    den = 1n,
    partial = false;
  const related = new Set<string>();
  invariant(logs.length === doses.length, "Nombre de dosages incohérent");
  for (const d of doses) {
    const log = logs.find((l) => l.id === d.id);
    invariant(
      log &&
        log.before === d.before &&
        log.productId === d.productId &&
        log.lotId === d.lotId &&
        log.key === d.key &&
        JSON.stringify(log.input) === JSON.stringify(d.input),
      "Dosage incohérent",
    );
    related.add(log.id);
    if (d.input.mode === "mix" && d.input.lines.some((x) => !x.productId)) {
      invariant(d.skip, "Capsules sans déduction non confirmées");
      partial = true;
    }
    if (log.price === undefined) {
      partial = true;
      continue;
    }
    const [price, size] = priceRatio(log, movements);
    const factor = size * BigInt(log.capacity!);
    num = num * factor + price * BigInt(d.before - log.after) * den;
    den *= factor;
    const divisor = gcd(num, den);
    num /= divisor;
    den /= divisor;
  }
  const inkCents = cents.parse(Number((2n * num + den) / (2n * den)));
  let total = inkCents;
  const capsules = movements.filter(
    (m) =>
      m.related &&
      related.has(m.related) &&
      m.reason === "Utilisation de capsules",
  );
  for (const m of [...debits, ...capsules]) {
    if (m.unknownPrice) partial = true;
    else total = cents.parse(total - m.valueDeltaCents);
  }
  return { total, inkCents, partial, capsules };
}

export function simulate(source: Source, s: SessionInput) {
  const p = s.practice;
  invariant(
    p && !p.suggestions.length,
    "Confirmez ou retirez les propositions du modèle",
  );
  const data = {
    ...source,
    lots: structuredClone(source.lots),
    movements: [...source.movements],
    operations: structuredClone(source.operations),
    products: [...source.products],
  };
  const linked = linkedCups(p.doses);
  const consumed = new Set<string>();
  const ids = new Set(productIds(p.blocks));
  const product = (id: string) => {
    const product = data.products.find((r) => r.id === id && !r.archivedAt);
    invariant(product, "Produit absent ou archivé. Remplacez-le.");
    ids.add(id);
    return product;
  };
  const logs: Log[] = [];
  const lines: {
    productId: string;
    lotId: string;
    key?: string;
    before: number;
    after: number;
    cost?: number;
    kind: "dose" | "capsule" | "stock";
  }[] = [];
  const allocations = new Map<string, string>();
  for (const d of p.doses) {
    const item = product(d.productId);
    invariant(
      ink(data.categories.find((c) => c.id === item.categoryId)),
      "Encre requise",
    );
    if (d.input.mode === "mix")
      for (const line of d.input.lines) {
        const value = line.productId ?? "";
        invariant(
          !allocations.has(line.size) || allocations.get(line.size) === value,
          "Associations de capsules contradictoires",
        );
        allocations.set(line.size, value);
      }
    const lot = data.lots.find((x) => x.id === d.lotId);
    invariant(lot && !lot.archivedAt, "Lot indisponible");
    const blocked = portions(
      lot,
      replay(
        data.movements
          .filter((m) => m.lotId === lot.id)
          .sort((a, b) => a.sequence - b.sequence),
      ).quantity,
      data.categories.find((c) => c.id === item.categoryId),
    ).parts.find((b) => b.key === d.key)?.block;
    invariant(!blocked, blocked || "Flacon indisponible");
    const start = data.movements.length;
    applyInk(
      data,
      { ...d, kind: "ink", reason: "Dosage en séance", sessionId: s.id },
      s.at,
    );
    const log = data.lots
      .find((l) => l.id === d.lotId)!
      .bottles!.find((b) => b.key === d.key)!
      .logs!.at(-1)!;
    logs.push(log);
    lines.push({
      kind: "dose",
      productId: d.productId,
      lotId: d.lotId,
      key: d.key,
      before: d.before,
      after: log.after,
      cost: log.cost,
    });
    for (const m of data.movements.slice(start))
      if (m.related === d.id) {
        const id = data.lots.find((l) => l.id === m.lotId)!.productId;
        product(id);
        const after = replay(
          data.movements
            .filter((x) => x.lotId === m.lotId)
            .sort((a, b) => a.sequence - b.sequence),
        ).quantity;
        lines.push({
          kind: "capsule",
          productId: id,
          lotId: m.lotId,
          before: after - m.delta,
          after,
          cost: m.unknownPrice ? undefined : -m.valueDeltaCents,
        });
      }
  }
  const debits: Movement[] = [];
  for (const { lotId, quantity } of s.consumables) {
    const lot = data.lots.find((l) => l.id === lotId && !l.archivedAt);
    invariant(lot, "Lot absent ou archivé");
    const item = product(lot.productId);
    consumed.add(item.id);
    invariant(
      !linked.has(item.id) || p.extras.includes(item.id),
      "Confirmez les capsules supplémentaires",
    );
    const rows = data.movements
      .filter((m) => m.lotId === lotId)
      .sort((a, b) => a.sequence - b.sequence);
    const balance = replay(rows);
    const { parts } = portions(
      lot,
      balance.quantity,
      data.categories.find((c) => c.id === item.categoryId),
    );
    for (const part of parts)
      invariant(
        !part.block && !part.key,
        part.block || "Sélection du flacon requise",
      );
    const cost = withdrawal(balance, quantity);
    const unknownPrice = rows.some((m) => m.unknownPrice);
    const debit = movement.parse({
      id: newId(),
      lotId,
      at: s.at,
      kind: "SESSION",
      sourceId: s.id,
      sequence: rows.length + 1,
      delta: -quantity,
      valueDeltaCents: -cost,
      unknownPrice,
    });
    debits.push(debit);
    data.movements.push(debit);
    lines.push({
      kind: "stock",
      productId: item.id,
      lotId,
      before: balance.quantity,
      after: balance.quantity - quantity,
      cost: unknownPrice ? undefined : cost,
    });
  }
  invariant(
    p.extras.every((id) => linked.has(id) && consumed.has(id)),
    "Supplément sans dosage ou sortie",
  );
  const { total, partial, inkCents } = sessionCost(
    p.doses,
    logs,
    data.movements,
    debits,
  );
  const products = Array.from(ids, (id) => {
    const { name, reference } = product(id);
    return { id, name, reference };
  });
  return { data, lines, total, proof: { partial, inkCents, products } };
}
