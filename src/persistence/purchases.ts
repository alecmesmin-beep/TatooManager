import { z } from "zod";
import {
  cents,
  count,
  order,
  orderLine,
  receipt,
  receiptLine,
  type Row,
} from "../domain/entities";
import { invariant } from "../domain/ledger";
import type { StoreAccess } from "./store";
import { post } from "./stock";

const purchase = order.extend({
  lines: z.array(orderLine.omit({ orderId: true })).min(1),
});
const delivery = receipt.extend({
  lines: z
    .array(receiptLine.omit({ receiptId: true, unitPriceCents: true }))
    .min(1),
});

export function purchaseRepository(store: StoreAccess) {
  async function received(line: Row<"orderLines">) {
    const rows = await store.list("receiptLines", "orderLineId", line.id);
    return count.parse(rows.reduce((sum, row) => sum + row.quantity, 0));
  }
  return {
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
      const { lines, ...header } = delivery.parse(input);
      return store.write(async () => {
        await store.active("suppliers", header.supplierId);
        await store.add("receipts", header);
        for (const line of lines) {
          const item = await store.get("orderLines", line.orderLineId);
          const parent = await store.get("orders", item.orderId);
          const batch = await store.active("lots", line.lotId);
          invariant(
            header.supplierId === parent.supplierId,
            "Fournisseur incompatible",
          );
          invariant(
            batch.productId === item.productId && batch.number !== null,
            "Lot incompatible ou inconnu",
          );
          invariant(
            (await received(item)) + line.quantity <= item.quantity,
            "Quantité commandée dépassée",
          );
          await store.add("receiptLines", {
            ...line,
            receiptId: header.id,
            unitPriceCents: item.unitPriceCents,
          });
          await post(
            store,
            {
              kind: "RECEIPT",
              lotId: batch.id,
              sourceId: line.id,
              at: header.at,
            },
            { delta: line.quantity, unitCostCents: item.unitPriceCents },
          );
        }
        return header.id;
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
    status: (orderId: string) =>
      store.read(async () => {
        const header = await store.get("orders", orderId);
        const lines = await store.list("orderLines", "orderId", header.id);
        const progress = await Promise.all(
          lines.map(async (line) => ({
            ...line,
            received: await received(line),
          })),
        );
        const status = progress.every((l) => l.received === l.quantity)
          ? "COMPLETE"
          : progress.some((l) => l.received)
            ? "PARTIAL"
            : "OPEN";
        return { header, lines: progress, status };
      }),
  };
}
