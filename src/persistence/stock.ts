import { portions } from "../domain/lots";
import { z } from "zod";
import {
  cents,
  correction,
  count,
  id,
  inventory,
  lot,
  newId,
  opening,
  type Row,
} from "../domain/entities";
import { invariant, replay, withdrawal } from "../domain/ledger";
import type { StoreAccess } from "./store";

type Operation = Omit<
  Row<"movements">,
  "sequence" | "valueDeltaCents" | "delta" | "id"
>;
type Change =
  | { delta: number; unitCostCents?: number; deliveredCents?: number }
  | { counted: number; unitCostCents?: number };

async function history(store: StoreAccess, lotId: string) {
  const rows = await store.list("movements", "lotId", lotId);
  return rows.sort((a, b) => a.sequence - b.sequence);
}

// Appelé uniquement dans la transaction de l'opération métier.
export async function post(
  store: StoreAccess,
  operation: Operation,
  change: Change,
) {
  const batch = await store.active("lots", operation.lotId);
  const product = await store.active("products", batch.productId);
  if (operation.kind !== "SESSION") {
    const prior = await store.list("movements", "sourceId", operation.sourceId);
    invariant(
      !prior.some((row) => row.kind === operation.kind),
      "Opération déjà enregistrée",
    );
  }
  const rows = await history(store, batch.id);
  const balance = replay(rows);
  const delta =
    "counted" in change ? change.counted - balance.quantity : change.delta;
  invariant(balance.quantity + delta >= 0, "Stock insuffisant");
  if (delta < 0) {
    const c = await store.get("categories", product.categoryId);
    const { parts } = portions(batch, balance.quantity, c);
    invariant(
      parts.every((b) => !b.block && !b.key),
      "Lot bloqué ou sélection du flacon requise",
    );
  }
  count.parse(balance.quantity + delta);
  let valueDeltaCents = 0;
  if (delta > 0) {
    valueDeltaCents = cents.parse(
      "deliveredCents" in change && operation.kind === "RECEIPT"
        ? change.deliveredCents
        : cents.parse(change.unitCostCents) * delta,
    );
    cents.parse(balance.valueCents + valueDeltaCents);
  } else if (delta < 0) {
    valueDeltaCents = -withdrawal(balance, -delta);
  }
  await store.add("movements", {
    ...operation,
    id: newId(),
    sequence: rows.length + 1,
    delta,
    valueDeltaCents,
  });
  return valueDeltaCents;
}

export function stockRepository(store: StoreAccess) {
  const balance = async (key: string) => {
    const batch = await store.get("lots", key);
    return replay(await history(store, batch.id));
  };
  return {
    createLot(input: Row<"lots">, initial?: z.infer<typeof opening>) {
      const batch = lot.parse(input);
      const start = opening.optional().parse(initial);
      invariant(!batch.archivedAt, "Lot archivé");
      invariant(
        batch.number !== null || start,
        "Numéro manquant réservé au stock initial",
      );
      return store.write(async () => {
        await store.active("products", batch.productId);
        await store.add("lots", batch);
        if (start)
          await post(
            store,
            {
              kind: "OPENING",
              lotId: batch.id,
              sourceId: start.id,
              at: start.at,
            },
            { delta: start.quantity, unitCostCents: start.unitCostCents },
          );
        return batch.id;
      });
    },
    correct(input: z.infer<typeof correction>) {
      const {
        id: sourceId,
        lotId,
        at,
        reason,
        delta,
        unitCostCents,
      } = correction.parse(input);
      return store.write(() =>
        post(
          store,
          { kind: "CORRECTION", sourceId, lotId, at, reason },
          { delta, unitCostCents },
        ),
      );
    },
    inventory(input: z.infer<typeof inventory>) {
      const {
        id: sourceId,
        lotId,
        at,
        reason,
        counted,
        unitCostCents,
      } = inventory.parse(input);
      return store.write(() =>
        post(
          store,
          { kind: "INVENTORY", sourceId, lotId, at, reason, counted },
          { counted, unitCostCents },
        ),
      );
    },
    balance: (key: string) => store.read(() => balance(key)),
    productBalance: (productId: string) =>
      store.read(async () => {
        const product = await store.get("products", productId);
        const batches = await store.list("lots", "productId", product.id);
        const c = await store.get("categories", product.categoryId);
        let available = 0;
        let quantity = 0,
          valueCents = 0;
        for (const batch of batches) {
          const current = await balance(batch.id);
          for (const b of portions(batch, current.quantity, c).parts)
            if (!b.block) available += b.amount;
          quantity = count.parse(quantity + current.quantity);
          valueCents = cents.parse(valueCents + current.valueCents);
        }
        return {
          quantity,
          valueCents,
          unit: product.unit,
          alert: available <= product.alertAt,
        };
      }),
    history: (key: string) => history(store, id.parse(key)),
  };
}
