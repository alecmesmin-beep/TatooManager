import { estimate } from "./ink";
import { z } from "zod";
import { schemas, type Row, type Store, count } from "./entities";
import { proportional } from "./ledger";
import { invariant, replay } from "./ledger";

export const stores = Object.keys(schemas) as Store[];
export type RecordsByTable = { [K in Store]: Row<K>[] };
const check = (condition: unknown) =>
  invariant(condition, "Incohérence entre les enregistrements.");
function unique<T>(rows: T[], key: (item: T) => unknown) {
  check(
    new Set(rows.map((item) => JSON.stringify(key(item)))).size === rows.length,
  );
}
function group<T>(rows: T[], key: (item: T) => string) {
  const map = new Map<string, T[]>();
  for (const row of rows) {
    const k = key(row);
    const bucket = map.get(k) ?? [];
    bucket.push(row);
    map.set(k, bucket);
  }
  return (k: string) => map.get(k) ?? [];
}
export function audit(raw: unknown) {
  const tables = z.record(z.string(), z.array(z.unknown())).parse(raw);
  check(Object.keys(tables).length === stores.length);
  const data = Object.fromEntries(
    stores.map((k) => [k, z.array(schemas[k]).parse(tables[k])]),
  ) as RecordsByTable;
  function index<K extends Store>(k: K) {
    const map = new Map<string, Row<K>>();
    for (const item of data[k]) {
      check(!map.has(item.id));
      map.set(item.id, item);
    }
    return map;
  }
  const maps = new Map(stores.map((k) => [k, index(k)]));
  function get<K extends Store>(k: K, id: string) {
    const row = maps.get(k)?.get(id);
    invariant(row, "Référence absente.");
    return row as Row<K>;
  }
  for (const rows of [
    data.categories,
    data.brands,
    data.suppliers,
    data.financialCategories,
  ])
    unique(rows, (r) => r.name);
  unique(data.products, (r) => r.reference.toUpperCase());
  unique(
    data.lots.filter((l) => l.number !== null),
    (l) => [l.productId, l.number],
  );
  for (const rows of [data.orders, data.receipts])
    unique(rows, (r) => [r.supplierId, r.reference]);
  unique(data.receiptLines, (r) => [r.receiptId, r.orderLineId, r.lotId]);
  unique(data.movements, (m) => [
    m.kind,
    m.sourceId,
    m.kind === "SESSION" ? m.lotId : null,
  ]);
  const byLot = group(data.movements, (m) => m.lotId);
  const byProduct = group(data.lots, (l) => l.productId);
  const bySource = group(data.movements, (m) => m.sourceId);
  const byOrder = group(data.orderLines, (l) => l.orderId);
  const byLine = group(data.receiptLines, (l) => l.orderLineId);
  const byReceipt = group(data.receiptLines, (l) => l.receiptId);
  for (const p of data.products) {
    get("categories", p.categoryId);
    if (p.photoId) check(get("documents", p.photoId).kind === "PRODUCT_PHOTO");
    if (p.brandId) get("brands", p.brandId);
    let total = 0,
      value = 0;
    for (const l of byProduct(p.id)) {
      const journal = byLot(l.id).sort((a, b) => a.sequence - b.sequence);
      if (l.number === null) check(journal[0]?.kind === "OPENING");
      const balance = replay(journal);
      const bottles = l.bottles ?? [];
      unique(bottles, (b) => b.key);
      for (const b of bottles) {
        if (b.capacity && b.level !== undefined) check(b.level <= b.capacity);
        const logs = b.logs ?? [];
        unique(logs, (e) => e.id);
        if (logs.length) check(logs.at(-1)?.after === b.level);
        for (const [i, log] of logs.entries()) {
          const result = estimate(
            { size: log.capacity, price: log.price, level: log.before },
            log.input,
          );
          check(
            result.after === log.after &&
              result.cost === log.cost &&
              (!i || logs[i - 1].after === log.before),
          );
          if (log.input.mode === "mix") {
            const expected = new Map<string, number>();
            for (const line of log.input.lines)
              if (line.productId)
                expected.set(
                  line.productId,
                  (expected.get(line.productId) ?? 0) + line.number,
                );
            for (const m of data.movements.filter(
              (m) =>
                m.related === log.id && m.reason === "Utilisation de capsules",
            )) {
              const product = get("lots", m.lotId).productId;
              check(m.delta < 0 && m.at === log.at && expected.has(product));
              expected.set(product, expected.get(product)! + m.delta);
            }
            check([...expected.values()].every((n) => n === 0));
          }
          if (!log.after)
            check(
              b.spent &&
                journal.some(
                  (m) =>
                    m.operationId === log.id &&
                    m.delta === -1 &&
                    m.bottles?.includes(b.key),
                ),
            );
          check(
            log.productId === p.id &&
              log.key === b.key &&
              get("lots", log.lotId).productId === p.id,
          );
        }
      }
      const ids = new Set(bottles.map((b) => b.key));
      const spent = new Set<string>();
      for (const m of journal) {
        if (!m.bottles?.length) continue;
        check(m.bottles.length === Math.abs(m.delta));
        for (const key of m.bottles) {
          check(ids.has(key) && !spent.has(key));
          if (m.delta < 0) spent.add(key);
        }
      }
      check(bottles.every((b) => !!b.spent === spent.has(b.key)));
      check(bottles.length - spent.size <= balance.quantity);

      if (l.archivedAt || p.archivedAt) check(balance.quantity === 0);
      total = count.parse(total + balance.quantity);
      value = count.parse(value + balance.valueCents);
    }
  }
  for (const lot of data.lots) get("products", lot.productId);
  for (const m of data.movements) {
    get("lots", m.lotId);
    if (m.photoId) check(get("documents", m.photoId).kind === "PRODUCT_PHOTO");
    if (m.split) {
      const group = data.movements.filter(
        (x) => x.operationId === m.operationId && x.split === m.split,
      );
      check(
        m.operationId &&
          group.filter((x) => x.delta < 0).length === 1 &&
          group.some((x) => x.delta < 0 && x.lotId === m.split) &&
          group.reduce((n, x) => n + x.delta, 0) === 0 &&
          group.reduce((n, x) => n + x.valueDeltaCents, 0) === 0,
      );
    } else if (m.transfer) {
      const pair = data.movements.filter(
        (x) => x.operationId === m.operationId,
      );
      check(
        m.operationId &&
          pair.length === 2 &&
          pair.some((x) => x.lotId === m.transfer && x.delta < 0) &&
          pair.every(
            (x) =>
              x.transfer === m.transfer &&
              get("lots", x.lotId).productId === get("lots", m.lotId).productId,
          ) &&
          pair[0].delta === -pair[1].delta &&
          pair[0].valueDeltaCents === -pair[1].valueDeltaCents,
      );
    } else if (m.pricing)
      check(
        (m.kind === "OPENING" || m.kind === "CORRECTION") &&
          m.delta > 0 &&
          m.valueDeltaCents ===
            proportional(
              m.pricing.cents ?? 0,
              m.delta + (m.offset ?? 0),
              m.pricing.size,
            ) -
              proportional(m.pricing.cents ?? 0, m.offset ?? 0, m.pricing.size),
      );
    else if (m.delta > 0) check(m.valueDeltaCents % m.delta === 0);
    if (m.kind === "SESSION") get("sessions", m.sourceId);
    if (m.kind === "RECEIPT") get("receiptLines", m.sourceId);
  }
  for (const o of data.orders) {
    const supplier = get("suppliers", o.supplierId);
    const lines = byOrder(o.id);
    check(lines.length);
    let sum = o.shippingCents;
    for (const line of lines) {
      const p = get("products", line.productId);
      sum = count.parse(sum + line.quantity * line.unitPriceCents);
      const received = byLine(line.id).reduce((n, l) => n + l.quantity, 0);
      check(received <= line.quantity);
      if (p.archivedAt || supplier.archivedAt)
        check(received === line.quantity);
    }
  }
  for (const line of data.orderLines) get("orders", line.orderId);
  for (const r of data.receipts) {
    get("suppliers", r.supplierId);
    check(byReceipt(r.id).length);
  }
  for (const l of data.receiptLines) {
    const r = get("receipts", l.receiptId),
      item = get("orderLines", l.orderLineId),
      lot = get("lots", l.lotId);
    check(
      get("orders", item.orderId).supplierId === r.supplierId &&
        item.productId === lot.productId &&
        lot.number !== null &&
        item.unitPriceCents === l.unitPriceCents,
    );
    const movement = bySource(l.id).find((m) => m.kind === "RECEIPT");
    check(
      movement?.lotId === l.lotId &&
        movement.delta === l.quantity &&
        movement.at === r.at &&
        movement.valueDeltaCents === l.quantity * l.unitPriceCents,
    );
  }
  for (const file of data.documents)
    if (file.clientId) get("clients", file.clientId);
  function files(ids: string[], owner: string | undefined, photo: boolean) {
    for (const id of ids) {
      const file = get("documents", id);
      check(
        file.kind !== "PRODUCT_PHOTO" &&
          file.clientId === owner &&
          (file.kind === "PHOTO") === photo,
      );
    }
  }
  for (const s of data.sessions) {
    const owner = s.type === "TATTOO" ? s.clientId : undefined;
    if (owner) get("clients", owner);
    if (s.type === "TATTOO") {
      check(owner || !(s.photoIds.length + s.documentIds.length));
      files(s.documentIds, owner, false);
    }
    files(s.photoIds, owner, true);
    const debits = bySource(s.id).filter((m) => m.kind === "SESSION");
    const amounts = new Map(debits.map((m) => [m.lotId, m]));
    check(debits.length === (s.status === "FINAL" ? s.consumables.length : 0));
    for (const item of s.consumables) {
      get("lots", item.lotId);
      const debit = amounts.get(item.lotId);
      if (s.status === "FINAL")
        check(debit?.delta === -item.quantity && debit.at === s.at);
    }
    if (s.status === "FINAL")
      check(
        debits.reduce((n, m) => n - m.valueDeltaCents, 0) ===
          s.consumableCostCents,
      );
  }
  for (const h of data.healing) {
    const s = get("sessions", h.sessionId);
    invariant(
      s.type === "TATTOO" &&
        s.status === "FINAL" &&
        Date.parse(h.at) >= Date.parse(s.at),
      "Suivi incohérent.",
    );
    files(h.photoIds, s.clientId, true);
  }
  for (const entry of data.finances) {
    get("financialCategories", entry.categoryId);
    if (entry.sessionId) {
      const s = get("sessions", entry.sessionId);
      check(s.status === "FINAL" && entry.sessionType === s.type);
    }
  }
  return data;
}
