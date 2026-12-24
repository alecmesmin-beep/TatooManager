import { resultIds } from "./entities";
import { sessionCost, productIds, linkedCups } from "./sessionCost";
import { quote, portion, sum, units } from "./purchasing";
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
    unique(
      rows.filter((r) => r.reference !== undefined),
      (r) => [r.supplierId, r.reference],
    );
  unique(
    data.orders.filter((o) => o.purchase),
    (o) => o.purchase!.intent,
  );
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
    if (p.preferredSupplier) get("suppliers", p.preferredSupplier);
    if (p.photoId) check(get("documents", p.photoId).kind === "PRODUCT_PHOTO");
    if (p.brandId) get("brands", p.brandId);
    let total = 0,
      value = 0;
    for (const l of byProduct(p.id)) {
      const journal = byLot(l.id).sort((a, b) => a.sequence - b.sequence);
      if (l.number === null)
        check(journal[0]?.kind === "OPENING" || journal[0]?.kind === "RECEIPT");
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
          if (log.sessionId) {
            check(
              log.capacity === b.capacity &&
                log.price === b.price &&
                (log.input.mode === "ml" || log.input.mode === "mix"),
            );
          }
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
    else if (m.delta > 0 && m.kind !== "RECEIPT")
      check(m.valueDeltaCents % m.delta === 0);
    if (m.kind === "SESSION") get("sessions", m.sourceId);
    if (m.kind === "RECEIPT") get("receiptLines", m.sourceId);
  }
  for (const s of data.suppliers) {
    unique(s.offers ?? [], (x) => x.id);
    for (const x of s.offers ?? []) get("products", x.productId);
  }
  const linked = new Set<string>();
  for (const o of data.orders) {
    const supplier = get("suppliers", o.supplierId);
    const lines = byOrder(o.id).sort(
      (a, b) => (a.frozen?.position ?? 0) - (b.frozen?.position ?? 0),
    );
    if (o.draft) {
      check(
        !o.reference &&
          o.revision &&
          !o.purchase &&
          !lines.length &&
          !o.payment &&
          !o.refunds &&
          !o.closure,
      );
      unique(o.draft.lines, (l) => l.id);
      for (const l of o.draft.lines) {
        get("products", l.productId);
        if (l.offerId)
          check(
            supplier.offers?.some(
              (x) =>
                x.id === l.offerId &&
                x.productId === l.productId &&
                x.size === l.size,
            ),
          );
        units(l);
      }
      continue;
    }
    check(o.reference && lines.length);
    if (o.purchase) {
      const frozen = lines.map((l, i) => {
        const f = l.frozen;
        invariant(
          f &&
            f.position === i &&
            l.unitPriceCents === undefined &&
            units(f) === l.quantity,
          "Conditionnement incohérent.",
        );
        if (f.offerId) {
          const source = supplier.offers?.find((x) => x.id === f.offerId);
          check(
            source &&
              source.productId === l.productId &&
              source.price === f.base &&
              source.reference === f.vendorRef &&
              source.size === f.size,
          );
        } else check(f.base === undefined && f.vendorRef === undefined);
        return {
          id: l.id,
          productId: l.productId,
          pack: f.pack,
          size: f.size,
          packs: f.packs,
          price: f.price,
          discount: f.discount,
          offerId: f.offerId,
        };
      });
      const q = quote(
        { lines: frozen, discount: o.purchase.discount },
        o.shippingCents,
      );
      check(o.purchase.total === q.total && o.revision);
      lines.forEach((l, i) =>
        check(JSON.stringify(l.frozen!.cost) === JSON.stringify(q.costs[i])),
      );
      check(!!o.closure === lines.some((l) => l.cancelled));
      if (o.payment) {
        const paid = o.payment;
        check(
          paid.amountCents <= q.total &&
            (o.closure || paid.amountCents === q.total),
        );
        check(
          sum((o.refunds ?? []).map((r) => r.amountCents)) <= paid.amountCents,
        );
        for (const e of [paid, ...(o.refunds ?? [])]) {
          const f = get("finances", e.id);
          check(
            !linked.has(e.id) &&
              !f.sessionId &&
              f.kind === "EXPENSE" &&
              f.at === e.at &&
              f.amountCents === e.amountCents,
          );
          check(
            e === paid
              ? f.paidOrderId === o.id && !f.refundOrderId && !f.paymentId
              : f.refundOrderId === o.id &&
                  !f.paidOrderId &&
                  f.paymentId === paid.id &&
                  Date.parse(e.at) >= Date.parse(paid.at),
          );
          linked.add(e.id);
        }
      } else check(!o.refunds);
    } else {
      check(!o.closure && !o.payment && !o.refunds && !o.revision);
      sum([
        o.shippingCents,
        ...lines.map((l) => l.quantity * l.unitPriceCents!),
      ]);
    }
    for (const l of lines) {
      const p = get("products", l.productId);
      check(!!o.purchase === !!l.frozen && (!l.cancelled || o.closure));
      let received = 0;
      for (const r of byLine(l.id).sort(
        (a, b) => (a.start ?? 0) - (b.start ?? 0),
      )) {
        if (l.frozen)
          check(
            r.start === received &&
              r.valueCents ===
                portion(
                  l.frozen.cost.delivered,
                  l.quantity,
                  received,
                  r.quantity,
                ),
          );
        else check(r.start === undefined && r.valueCents === undefined);
        received = count.parse(received + r.quantity);
      }
      const settled = received + (l.cancelled ?? 0);
      check(settled <= l.quantity);
      if (
        p.archivedAt ||
        supplier.archivedAt ||
        o.closure ||
        supplier.offers?.some((x) => x.id === l.frozen?.offerId && x.archivedAt)
      )
        check(settled === l.quantity);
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
        (lot.number !== null || !!item.frozen) &&
        item.unitPriceCents === l.unitPriceCents,
    );
    const movement = bySource(l.id).find((m) => m.kind === "RECEIPT");
    check(
      movement?.lotId === l.lotId &&
        movement.delta === l.quantity &&
        movement.at === r.at &&
        movement.valueDeltaCents ===
          (l.valueCents ?? l.quantity * l.unitPriceCents!),
    );
    if (item.frozen) {
      check(
        movement?.operationId === r.id && movement.related === item.orderId,
      );
      if (item.frozen.capacity) {
        check(movement?.bottles?.length === l.quantity);
        for (const [i, key] of (movement?.bottles ?? []).entries()) {
          const bottle = lot.bottles?.find((b) => b.key === key);
          check(
            bottle &&
              bottle.capacity === item.frozen.capacity &&
              bottle.price ===
                portion(
                  item.frozen.cost.delivered,
                  item.quantity,
                  l.start! + i,
                  1,
                ),
          );
        }
      }
    }
    check(!!item.frozen === (l.valueCents !== undefined));
  }
  for (const file of data.documents)
    if (file.clientId) get("clients", file.clientId);
  function files(
    ids: string[],
    owner: string | undefined,
    photo: boolean,
    subject?: "SELF",
  ) {
    for (const id of ids) {
      const file = get("documents", id);
      check(
        file.kind !== "PRODUCT_PHOTO" &&
          file.clientId === owner &&
          file.subject === subject &&
          (file.kind === "PHOTO") === photo,
      );
    }
  }
  const reserved = new Set<string>();
  const byProject = group(data.sessions, (s) =>
    s.type === "TATTOO" ? (s.projectId ?? "") : "",
  );
  for (const p of data.projects) {
    get("clients", p.clientId);
    files(p.referenceIds, p.clientId, true);
    const done = byProject(p.id).filter((s) => s.status === "FINAL");
    check(!p.completedAt || done.length > 0);
    check(!p.coverId || done.some((s) => resultIds(s).includes(p.coverId!)));
  }

  for (const a of data.sessionAnnotations) {
    get("sessions", a.id);
    check(
      a.revision > 0 && Object.keys(a.skillNames).length === a.skills.length,
    );
    for (const id of a.skills) {
      get("skills", id);
      check(a.skillNames[id]);
    }
    for (const id of a.objectiveIds) get("objectives", id);
  }
  for (const model of data.sessionTemplates) {
    for (const id of [
      ...productIds(model.blocks),
      ...model.suggestions.map((x) => x.productId),
    ])
      get("products", id);
  }
  unique(data.comparisonNotes, (n) => [n.left, n.right]);
  for (const note of data.comparisonNotes)
    for (const key of [note.left, note.right])
      check(get("sessions", key).status === "FINAL");
  const logs = data.lots.flatMap(
    (l) => l.bottles?.flatMap((b) => b.logs ?? []) ?? [],
  );
  const owned = logs.filter((l) => l.sessionId);
  unique(owned, (l) => l.id);
  for (const l of owned) {
    const s = get("sessions", l.sessionId!);
    check(
      s.status === "FINAL" &&
        s.practice &&
        s.at === l.at &&
        logs.filter((x) => x.id === l.id).length === 1,
    );
  }
  const bySession = group(owned, (l) => l.sessionId!);
  for (const s of data.sessions) {
    const owner = s.type === "TATTOO" ? s.clientId : undefined;
    if (owner) get("clients", owner);
    if (s.type === "TATTOO") {
      if (s.projectId) check(get("projects", s.projectId).clientId === owner);
      if (s.pendingProject) {
        check(
          !reserved.has(s.pendingProject.id) &&
            !maps.get("projects")!.has(s.pendingProject.id),
        );
        reserved.add(s.pendingProject.id);
      }
      files(s.documentIds, owner, false);
    }
    files(s.photoIds, owner, true, s.type === "TATTOO" ? s.subject : undefined);
    const debits = bySource(s.id).filter((m) => m.kind === "SESSION");
    const amounts = new Map(debits.map((m) => [m.lotId, m]));
    check(debits.length === (s.status === "FINAL" ? s.consumables.length : 0));
    for (const item of s.consumables) {
      get("lots", item.lotId);
      const debit = amounts.get(item.lotId);
      if (s.status === "FINAL")
        check(debit?.delta === -item.quantity && debit.at === s.at);
    }
    if (s.practice) {
      const p = s.practice;
      const ids = new Set(productIds(p.blocks));
      for (const id of ids) get("products", id);
      for (const x of p.suggestions) get("products", x.productId);
      for (const id of p.extras) get("products", id);
      for (const d of p.doses) {
        check(get("lots", d.lotId).productId === d.productId);
        ids.add(d.productId);
      }
      const linked = linkedCups(p.doses);
      for (const id of linked) {
        get("products", id);
        ids.add(id);
      }
      if (s.status === "FINAL") {
        const used = new Set<string>();
        for (const m of debits) {
          const id = get("lots", m.lotId).productId;
          ids.add(id);
          used.add(id);
          check(!linked.has(id) || p.extras.includes(id));
          check(
            m.unknownPrice ===
              byLot(m.lotId).some(
                (x) => x.sequence < m.sequence && x.unknownPrice,
              ),
          );
        }
        check(p.extras.every((id) => linked.has(id) && used.has(id)));
        const cost = sessionCost(
          p.doses,
          bySession(s.id),
          data.movements,
          debits,
        );
        check(
          s.proof &&
            cost.total === s.consumableCostCents &&
            s.proof.inkCents === cost.inkCents &&
            s.proof.partial === cost.partial &&
            s.proof.products.length === ids.size &&
            s.proof.products.every((x) => ids.has(x.id)),
        );
      }
    } else if (s.status === "FINAL")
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
    files(h.photoIds, s.clientId, true, s.subject);
  }
  for (const entry of data.finances) {
    get("financialCategories", entry.categoryId);
    check(
      linked.has(entry.id) ===
        !!(entry.paidOrderId || entry.refundOrderId || entry.paymentId),
    );
    if (entry.sessionId) {
      const s = get("sessions", entry.sessionId);
      check(s.status === "FINAL" && entry.sessionType === s.type);
    }
  }
  return data;
}
