import { checkout } from "./checkout";
import { portion } from "../domain/purchasing";
import { ink, portions, printed, tracked } from "../domain/lots";
import { replay } from "../domain/ledger";
import { z } from "zod";
import {
  cents,
  count,
  order,
  orderLine,
  receipt,
  label,
  id,
  newId,
  quantity,
  type Row,
} from "../domain/entities";
import { invariant } from "../domain/ledger";
import type { StoreAccess } from "./store";
import { post } from "./stock";

const purchase = order
  .pick({
    id: true,
    supplierId: true,
    reference: true,
    at: true,
    shippingCents: true,
  })
  .extend({
    reference: label,
    lines: z
      .array(
        orderLine
          .pick({ id: true, productId: true, quantity: true })
          .extend({ unitPriceCents: cents }),
      )
      .min(1),
  });
const delivery = receipt.omit({ request: true }).extend({
  reference: label.optional(),
  lines: z
    .array(
      z.strictObject({
        id,
        orderLineId: id,
        lotId: id.optional(),
        number: label.optional(),
        expiresOn: label.optional(),
        quantity: count,
        expectedReceived: count.optional(),
      }),
    )
    .min(1),
});
export function purchaseRepository(store: StoreAccess) {
  const api = checkout(store);
  return {
    ...api,
    status: (key: string) => store.read(() => api.status(key)),
    order(input: z.infer<typeof purchase>) {
      const { lines, ...header } = purchase.parse(input);
      return store.write(async () => {
        await store.active("suppliers", header.supplierId);
        await store.add("orders", header);
        let total = header.shippingCents;
        for (const line of lines) {
          await store.active("products", line.productId);
          total = cents.parse(total + line.quantity * line.unitPriceCents);
          await store.add("orderLines", { ...line, orderId: header.id });
        }
        return total;
      });
    },
    receive(input: z.infer<typeof delivery>) {
      const cmd = delivery.parse(input);
      const { id: key, at, supplierId } = cmd;
      const request = JSON.stringify(cmd);
      return store.write(async () => {
        const prior = await store.find("receipts", key);
        if (prior) {
          invariant(prior.request === request, "Bon déjà utilisé.");
          return key;
        }
        const supplier = await store.active("suppliers", supplierId);
        invariant(
          cmd.lines.some((l) => l.quantity),
          "Bon vide.",
        );
        await store.add("receipts", {
          id: key,
          at,
          supplierId,
          reference: cmd.reference ?? key,
          request,
        });
        const starts = new Map<string, number>();
        for (const entry of cmd.lines) {
          const n = entry.quantity;
          if (!n) continue;
          const line = await store.get("orderLines", entry.orderLineId);
          const parent = await store.get("orders", line.orderId);
          invariant(
            parent.supplierId === supplierId &&
              !parent.draft &&
              !parent.closure,
            "Fournisseur incompatible ou commande fermée.",
          );
          const p = await store.active("products", line.productId);
          const category = await store.get("categories", p.categoryId);
          const current = (await api.status(parent.id)).lines.find(
            (x) => x.id === line.id,
          )!;
          const start = current.received;
          if (!starts.has(line.id)) starts.set(line.id, start);
          if (line.frozen)
            invariant(
              entry.expectedReceived === starts.get(line.id),
              "Reliquat modifié. Rechargez la réception.",
            );
          invariant(n <= current.remaining, "Quantité commandée dépassée");
          const existing = entry.lotId
            ? await store.active("lots", entry.lotId)
            : entry.number
              ? (await store.list("lots", "productId", p.id)).find(
                  (l) => l.number === entry.number,
                )
              : undefined;
          invariant(
            !existing ||
              (!existing.archivedAt &&
                existing.productId === p.id &&
                (!entry.number || existing.number === entry.number)),
            "Lot incompatible ou archivé.",
          );
          const date = entry.expiresOn ? printed(entry.expiresOn) : undefined;
          invariant(
            !existing?.expiresOn || !date || date === existing.expiresOn,
            "Date du lot contradictoire.",
          );
          const lot: Row<"lots"> = existing ?? {
            id: newId(),
            productId: p.id,
            number: entry.number ?? null,
          };
          if (!lot.expiresOn && date) {
            lot.expiresOn = date;
            lot.monthOnly = entry.expiresOn?.length === 7;
          }
          invariant(
            line.frozen
              ? !tracked(category) || (lot.number && lot.expiresOn)
              : lot.number,
            "Lot incompatible ou péremption manquante.",
          );
          const total =
            line.frozen?.cost.delivered ??
            cents.parse(line.unitPriceCents! * line.quantity);
          const valueCents = portion(total, line.quantity, start, n);
          let bottles: string[] | undefined;
          if (line.frozen?.capacity || (ink(category) && line.frozen)) {
            const capacity = quantity.parse(line.frozen.capacity);
            invariant(n <= 10000, "Trop de flacons.");
            const balance = replay(
              (await store.list("movements", "lotId", lot.id)).sort(
                (a, b) => a.sequence - b.sequence,
              ),
            );
            lot.bottles = portions(lot, balance.quantity, category).items;
            bottles = [];
            for (let i = 0; i < n; i++) {
              const bottle = newId();
              bottles.push(bottle);
              lot.bottles.push({
                key: bottle,
                capacity,
                level: capacity,
                price: portion(total, line.quantity, start + i, 1),
              });
            }
          }
          await store.put("lots", lot);
          await store.add("receiptLines", {
            id: entry.id,
            orderLineId: line.id,
            lotId: lot.id,
            quantity: n,
            receiptId: key,
            ...(line.frozen
              ? { start, valueCents }
              : { unitPriceCents: line.unitPriceCents }),
          });
          await post(
            store,
            {
              kind: "RECEIPT",
              lotId: lot.id,
              sourceId: entry.id,
              at,
              operationId: key,
              related: parent.id,
              supplier: parent.purchase?.supplier ?? supplier.name,
              bottles,
            },
            { delta: n, deliveredCents: valueCents },
          );
        }
        return key;
      });
    },
    forProduct: (productId: string) =>
      store.read(async () => {
        const product = await store.get("products", productId);
        const lines = await store.list("orderLines", "productId", product.id);
        return Promise.all(
          lines.map(async (line) => ({
            order: await store.get("orders", line.orderId),
            line,
            deliveries: await store.list(
              "receiptLines",
              "orderLineId",
              line.id,
            ),
          })),
        );
      }),
  };
}
