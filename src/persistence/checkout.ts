import { z } from "zod";
import {
  cart,
  cents,
  count,
  id,
  label,
  newId,
  offer,
  quantity,
  settlement,
  vendor,
  type Row,
} from "../domain/entities";
import { invariant } from "../domain/ledger";
import { forecast, progress, quote, units, sum } from "../domain/purchasing";
import { capacity } from "../domain/ink";
import { ink } from "../domain/lots";
import type { StoreAccess } from "./store";

const draft = cart.extend({
  id,
  supplierId: id,
  shippingCents: cents,
  revision: count,
});
const confirm = z.strictObject({
  id,
  revision: quantity,
  reference: label,
  at: z.iso.datetime(),
  intent: id,
  payment: settlement.optional(),
});
const closure = z.strictObject({
  id,
  at: z.iso.datetime(),
  reason: label.optional(),
});
type Payment = z.infer<typeof settlement>;
export const purchaseCategory = "Achats de fournitures";
export function checkout(store: StoreAccess) {
  async function status(key: string) {
    const header = await store.get("orders", key);
    const lines = await store.list("orderLines", "orderId", header.id);
    const receipts = (
      await Promise.all(
        lines.map((l) => store.list("receiptLines", "orderLineId", l.id)),
      )
    ).flat();
    return { header, ...progress(header, lines, receipts) };
  }
  async function finance(o: Row<"orders">, event: Payment, refund: boolean) {
    invariant(o.purchase, "Paiement réservé aux nouvelles commandes.");
    const prior = refund
      ? o.refunds?.find((r) => r.id === event.id)
      : o.payment;
    if (prior) {
      invariant(
        JSON.stringify(prior) === JSON.stringify(event),
        "Opération déjà enregistrée avec des valeurs différentes.",
      );
      return event.id;
    }
    if (refund) {
      invariant(
        o.payment && Date.parse(event.at) >= Date.parse(o.payment.at),
        "Remboursement antérieur au paiement ou commande impayée.",
      );
      invariant(
        sum([
          ...(o.refunds ?? []).map((r) => r.amountCents),
          event.amountCents,
        ]) <= o.payment.amountCents,
        "Remboursement supérieur au paiement.",
      );
    } else {
      invariant(
        o.purchase.total > 0 &&
          event.amountCents <= o.purchase.total &&
          (o.closure || event.amountCents === o.purchase.total),
        "Règlement intégral requis, dans la limite du total.",
      );
    }
    const category = (
      await store.list("financialCategories", "name", purchaseCategory)
    )[0] ?? { id: newId(), name: purchaseCategory };
    invariant(!category.archivedAt, "Catégorie financière archivée.");
    if (!(await store.find("financialCategories", category.id)))
      await store.add("financialCategories", category);
    await store.add("finances", {
      id: event.id,
      categoryId: category.id,
      kind: "EXPENSE",
      amountCents: event.amountCents,
      at: event.at,
      label: (o.purchase.supplier + " · " + o.reference).slice(0, 200),
      ...(refund
        ? { refundOrderId: o.id, paymentId: o.payment!.id }
        : { paidOrderId: o.id }),
    });
    await store.put(
      "orders",
      refund
        ? { ...o, refunds: [...(o.refunds ?? []), event] }
        : { ...o, payment: event },
    );
    return event.id;
  }
  async function saveDraft(raw: z.infer<typeof draft>) {
    const {
      id: key,
      supplierId,
      shippingCents,
      revision,
      ...basket
    } = draft.parse(raw);
    const supplier = await store.active("suppliers", supplierId);
    const old = await store.find("orders", key);
    invariant(
      !old
        ? revision === 0
        : old.draft &&
            old.revision === revision &&
            old.supplierId === supplierId,
      "Brouillon modifié ou confirmé. Rechargez-le.",
    );
    invariant(
      new Set(basket.lines.map((l) => l.id)).size === basket.lines.length,
      "Ligne en double.",
    );
    for (const line of basket.lines) {
      await store.active("products", line.productId);
      if (line.offerId)
        invariant(
          supplier.offers?.some(
            (x) =>
              x.id === line.offerId &&
              x.productId === line.productId &&
              x.size === line.size,
          ),
          "Offre incompatible avec le produit ou le conditionnement.",
        );
      units(line);
    }
    const row = {
      id: key,
      supplierId,
      shippingCents,
      at: new Date().toISOString(),
      revision: revision + 1,
      draft: basket,
    };
    await store.put("orders", row);
    return row;
  }
  async function archiveOffer(supplierId: string, key: string) {
    const s = await store.active("suppliers", supplierId);
    const current = s.offers?.find((x) => x.id === key && !x.archivedAt);
    invariant(current, "Offre absente ou archivée.");
    for (const o of await store.list("orders", "supplierId", s.id)) {
      if (
        (await status(o.id)).lines.some(
          (l) => l.frozen?.offerId === key && l.remaining,
        )
      )
        throw new Error("Reliquat de la commande " + o.reference);
    }
    current.archivedAt = new Date().toISOString();
    await store.put("suppliers", s);
  }
  return {
    status,
    saveSupplier: (input: z.infer<typeof vendor>) =>
      store.write(async () => {
        const row = vendor.parse(input);
        const old = await store.find("suppliers", row.id);
        invariant(!old?.archivedAt && !row.archivedAt, "Fournisseur archivé.");
        return store.put("suppliers", { ...old, ...row });
      }),
    addOffer: (
      supplierId: string,
      input: z.infer<typeof offer>,
      replaceId?: string,
    ) =>
      store.write(async () => {
        const s = await store.active("suppliers", supplierId);
        const row = offer.parse(input);
        if (replaceId) {
          const old = s.offers?.find(
            (x) => x.id === replaceId && !x.archivedAt,
          );
          invariant(
            old && old.productId === row.productId,
            "Offre à modifier indisponible.",
          );
          await archiveOffer(supplierId, replaceId);
          s.offers = (await store.get("suppliers", supplierId)).offers;
        }
        await store.active("products", row.productId);
        invariant(
          !row.archivedAt && !s.offers?.some((x) => x.id === row.id),
          "Offre déjà enregistrée ou archivée.",
        );
        return store.put("suppliers", {
          ...s,
          offers: [...(s.offers ?? []), row],
        });
      }),
    archiveOffer: (supplierId: string, key: string) =>
      store.write(() => archiveOffer(supplierId, key)),
    prefer: (productId: string, supplierId?: string) =>
      store.write(async () => {
        const product = await store.active("products", productId);
        if (supplierId)
          invariant(
            (await store.active("suppliers", supplierId)).offers?.some(
              (x) => x.productId === productId && !x.archivedAt,
            ),
            "Offre active requise.",
          );
        return store.put("products", {
          ...product,
          preferredSupplier: supplierId,
        });
      }),
    saveDraft: (input: z.infer<typeof draft>) =>
      store.write(() => saveDraft(input)),
    saveGroup: (inputs: z.infer<typeof draft>[]) =>
      store.write(async () => {
        const saved = [];
        for (const input of inputs) saved.push(await saveDraft(input));
        return saved;
      }),
    changeSupplier: (key: string, revision: number, supplierId: string) =>
      store.write(async () => {
        const o = await store.get("orders", key);
        invariant(
          o.draft && o.revision === revision,
          "Brouillon modifié ou confirmé. Rechargez-le.",
        );
        await store.active("suppliers", supplierId);
        const lines = o.draft.lines.map((l) => ({ ...l, offerId: undefined }));
        await store.put("orders", {
          ...o,
          revision: revision + 1,
          supplierId,
          at: new Date().toISOString(),
          draft: { ...o.draft, lines },
        });
      }),
    abandon: (key: string, revision: number) =>
      store.write(async () => {
        const o = await store.get("orders", key);
        invariant(
          o.draft && o.revision === revision,
          "Brouillon modifié ou confirmé.",
        );
        await store.db.table("orders").delete(o.id);
      }),
    confirm: (input: z.infer<typeof confirm>) =>
      store.write(async () => {
        const cmd = confirm.parse(input);
        const o = await store.get("orders", cmd.id);
        if (o.purchase?.intent === cmd.intent) {
          invariant(
            o.reference === cmd.reference &&
              o.at === cmd.at &&
              o.revision === cmd.revision &&
              (!cmd.payment ||
                JSON.stringify(cmd.payment) === JSON.stringify(o.payment)),
            "Confirmation contradictoire.",
          );
          return o.id;
        }
        invariant(
          o.draft && o.revision === cmd.revision,
          "Brouillon modifié ou déjà confirmé.",
        );
        const s = await store.active("suppliers", o.supplierId);
        const { costs, total } = quote(o.draft, o.shippingCents);
        const header = {
          ...o,
          at: cmd.at,
          reference: cmd.reference,
          draft: undefined,
          purchase: {
            version: 1 as const,
            intent: cmd.intent,
            supplier: s.name,
            total,
            discount: o.draft.discount,
            expected: o.draft.expected,
          },
        };
        await store.put("orders", header);
        for (const [position, line] of o.draft.lines.entries()) {
          const { id: key, productId, ...fields } = line;
          const p = await store.active("products", productId);
          const c = await store.active("categories", p.categoryId);
          const size = ink(c) ? capacity(p) : undefined;
          invariant(!ink(c) || size, "Contenance du flacon requise.");
          const selected = s.offers?.find((x) => x.id === line.offerId);
          invariant(
            !line.offerId ||
              (selected &&
                !selected.archivedAt &&
                selected.productId === p.id &&
                selected.size === line.size),
            "Offre archivée ou conditionnement incompatible. Choisissez une autre offre.",
          );
          await store.add("orderLines", {
            id: key,
            orderId: o.id,
            productId,
            quantity: units(line),
            frozen: {
              ...fields,
              price: line.price!,
              name: p.name,
              reference: p.reference,
              base: selected?.price,
              vendorRef: selected?.reference,
              capacity: size,
              position,
              cost: costs[position],
            },
          });
        }
        if (cmd.payment) await finance(header, cmd.payment, false);
        return o.id;
      }),
    pay: (key: string, input: Payment) =>
      store.write(async () =>
        finance(await store.get("orders", key), settlement.parse(input), false),
      ),
    refund: (key: string, input: Payment) =>
      store.write(async () =>
        finance(await store.get("orders", key), settlement.parse(input), true),
      ),
    close: (key: string, input: z.infer<typeof closure>) =>
      store.write(async () => {
        const event = closure.parse(input);
        const { header, lines } = await status(key);
        if (
          header.closure &&
          JSON.stringify(header.closure) === JSON.stringify(event)
        )
          return;
        invariant(
          header.purchase && !header.closure && lines.some((l) => l.remaining),
          "Aucun reliquat à clôturer.",
        );
        for (const l of lines)
          if (l.remaining)
            await store.put("orderLines", {
              ...(await store.get("orderLines", l.id)),
              cancelled: l.remaining,
            });
        await store.put("orders", { ...header, closure: event });
      }),
    forecast: (productId: string, available: number) =>
      store.read(async () =>
        forecast(
          productId,
          available,
          await store.list("orders"),
          await store.list("orderLines"),
          await store.list("receiptLines"),
        ),
      ),
  };
}
