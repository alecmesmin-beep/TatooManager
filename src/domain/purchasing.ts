import { z } from "zod";
import { cart, cents, count, discount, quantity, type Row } from "./entities";
import { invariant, proportional } from "./ledger";
import { capacity } from "./ink";
import { ink } from "./lots";

type Discount = z.infer<typeof discount>;
type Cart = z.infer<typeof cart>;
export function sum(values: number[]) {
  return values.reduce((n, v) => count.parse(n + count.parse(v)), 0);
}
function reduction(base: number, d?: Discount) {
  const amount = !d
    ? 0
    : d.kind === "amount"
      ? d.value
      : proportional(base, d.value, 10000);
  invariant(amount <= base, "Remise supérieure au montant disponible.");
  return amount;
}
// Hamilton, en centimes. L’indice est la position figée à la confirmation.
export function allocate(amount: number, weights: number[]) {
  cents.parse(amount);
  invariant(weights.length, "Aucune ligne à répartir.");
  const total = sum(weights);
  const denominator = BigInt(total || weights.length);
  const shares = weights.map((w, index) => {
    const n = BigInt(amount) * BigInt(total ? w : 1);
    return { index, part: Number(n / denominator), remainder: n % denominator };
  });
  const values = shares.map((s) => s.part);
  const left = amount - sum(values);
  shares.sort((a, b) =>
    a.remainder === b.remainder
      ? a.index - b.index
      : a.remainder > b.remainder
        ? -1
        : 1,
  );
  for (const s of shares.slice(0, left)) values[s.index]++;
  return values;
}
export function units(line: Pick<Cart["lines"][number], "size" | "packs">) {
  return quantity.parse(quantity.parse(line.size) * quantity.parse(line.packs));
}
export function quote(input: Cart, shipping: number) {
  const basket = cart.parse(input);
  invariant(basket.lines.length, "Panier vide.");
  invariant(
    new Set(basket.lines.map((l) => l.id)).size === basket.lines.length,
    "Ligne en double.",
  );
  invariant(
    Number.isSafeInteger(shipping) && shipping >= 0,
    "Frais de livraison invalides.",
  );
  const raw = basket.lines.map((l) => {
    invariant(
      l.price !== undefined,
      "Prix inconnu. Indiquez un montant ou confirmez zéro.",
    );
    const gross = cents.parse(l.price * l.packs);
    const lineDiscount = reduction(gross, l.discount);
    return { gross, lineDiscount };
  });
  const bases = raw.map((x) => x.gross - x.lineDiscount);
  const global = reduction(sum(bases), basket.discount);
  const discounts = allocate(global, bases);
  const nets = bases.map((n, i) => n - discounts[i]);
  const freight = allocate(shipping, nets);
  const total = sum([...nets, shipping]);
  const costs = raw.map((r, i) => ({
    ...r,
    globalDiscount: discounts[i],
    net: nets[i],
    shipping: freight[i],
    delivered: nets[i] + freight[i],
  }));
  basket.lines.forEach(units);
  return {
    costs,
    total,
    equalFreight: shipping > 0 && total === shipping,
    discount: sum(raw.map((x) => x.lineDiscount)) + global,
  };
}
export function portion(total: number, size: number, start: number, n: number) {
  invariant(
    count.parse(start) + quantity.parse(n) <= quantity.parse(size),
    "Quantité supérieure au reliquat.",
  );
  return (
    proportional(total, start + n, size) - proportional(total, start, size)
  );
}
export function progress(
  order: Row<"orders">,
  lines: Row<"orderLines">[],
  receipts: Row<"receiptLines">[],
) {
  const details = lines
    .filter((l) => l.orderId === order.id)
    .sort((a, b) => (a.frozen?.position ?? 0) - (b.frozen?.position ?? 0))
    .map((l) => {
      const received = sum(
        receipts.filter((x) => x.orderLineId === l.id).map((x) => x.quantity),
      );
      const cancelled = l.cancelled ?? 0;
      const remaining = count.parse(l.quantity - received - cancelled);
      const accrued = l.frozen
        ? proportional(l.frozen.cost.delivered, received, l.quantity)
        : cents.parse(l.unitPriceCents! * received);
      return { ...l, received, cancelled, remaining, accrued };
    });
  const any = details.some((l) => l.received);
  const open = details.some((l) => l.remaining);
  const status = order.draft
    ? "DRAFT"
    : open
      ? any
        ? "PARTIAL"
        : "OPEN"
      : order.closure
        ? any
          ? "CLOSED"
          : "CANCELLED"
        : "COMPLETE";
  const receivedValue = sum(details.map((l) => l.accrued));
  const paid = order.payment?.amountCents ?? 0,
    refunded = sum((order.refunds ?? []).map((r) => r.amountCents));
  const total = order.purchase?.total;
  const unreceived = total === undefined ? undefined : total - receivedValue;
  return {
    status,
    lines: details,
    receivedValue,
    unreceived,
    paid,
    refunded,
    net: paid - refunded,
    variance:
      order.closure && order.payment
        ? paid - refunded - receivedValue
        : undefined,
    due:
      total === undefined
        ? undefined
        : order.payment
          ? 0
          : order.closure
            ? receivedValue
            : total,
    complete: details.filter((l) => l.received === l.quantity).length,
    fraction:
      details.reduce((n, l) => n + l.received / l.quantity, 0) /
      (details.length || 1),
  };
}
export function forecast(
  productId: string,
  available: number,
  orders: Row<"orders">[],
  lines: Row<"orderLines">[],
  receipts: Row<"receiptLines">[],
) {
  const preparing = sum(
    orders.flatMap(
      (o) =>
        o.draft?.lines.filter((x) => x.productId === productId).map(units) ??
        [],
    ),
  );
  const expected = sum(
    orders
      .filter((o) => !o.draft)
      .flatMap((o) =>
        progress(o, lines, receipts)
          .lines.filter((l) => l.productId === productId)
          .map((l) => l.remaining),
      ),
  );
  return {
    available,
    preparing,
    expected,
    projected: sum([available, expected]),
  };
}
export function compareOffers(
  product: Row<"products">,
  category: Row<"categories">,
  suppliers: Row<"suppliers">[],
) {
  const volume = ink(category) ? capacity(product) : 1;
  const list = suppliers
    .filter((s) => !s.archivedAt)
    .flatMap((s) =>
      (s.offers ?? [])
        .filter((o) => !o.archivedAt && o.productId === product.id)
        .map((offer) => ({
          supplier: s,
          offer,
          preferred: product.preferredSupplier === s.id,
          unit: ink(category) ? "ml" : product.unit,
          ratio:
            offer.price === undefined || !volume
              ? undefined
              : {
                  numerator:
                    BigInt(offer.price) * BigInt(ink(category) ? 1000000 : 1),
                  denominator: BigInt(offer.size) * BigInt(volume),
                },
        })),
    );
  const compare = (a: (typeof list)[number], b: typeof a) => {
    if (!a.ratio || !b.ratio) return Number(!!b.ratio) - Number(!!a.ratio);
    const diff =
      a.ratio.numerator * b.ratio.denominator -
      b.ratio.numerator * a.ratio.denominator;
    return diff < 0n ? -1 : diff > 0n ? 1 : 0;
  };
  const best = [...list].sort(compare)[0];
  return list
    .sort((a, b) => Number(b.preferred) - Number(a.preferred) || compare(a, b))
    .map((o) => ({ ...o, best: !!o.ratio && !compare(o, best) }));
}
