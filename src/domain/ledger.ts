import { cents, count, movement, type Row } from "./entities";

export function invariant(ok: unknown, message: string): asserts ok {
  if (!ok) throw new Error(message);
}
export type Balance = { quantity: number; valueCents: number };
export function replay(rows: Row<"movements">[]): Balance {
  let quantity = 0,
    valueCents = 0;
  for (const [index, raw] of rows.entries()) {
    const row = movement.parse(raw);
    invariant(
      row.sequence === index + 1 && row.lotId === rows[0].lotId,
      "Séquence de stock invalide",
    );
    invariant(
      row.delta === 0
        ? row.valueDeltaCents === 0
        : row.delta > 0
          ? row.valueDeltaCents >= 0
          : row.valueDeltaCents <= 0,
      "Sens de valorisation incohérent",
    );
    if (row.delta < 0)
      invariant(
        row.valueDeltaCents ===
          -withdrawal({ quantity, valueCents }, -row.delta),
        "Coût de sortie incohérent",
      );
    quantity = count.parse(quantity + row.delta);
    valueCents = cents.parse(valueCents + row.valueDeltaCents);
    if (row.kind === "INVENTORY")
      invariant(row.counted === quantity, "Inventaire incohérent");
  }
  return { quantity, valueCents };
}

// Arrondi au centime le plus proche, avec reprise exacte du reliquat à épuisement.
export function withdrawal(balance: Balance, amount: number) {
  invariant(amount > 0 && amount <= balance.quantity, "Stock insuffisant");
  return proportional(balance.valueCents, amount, balance.quantity);
}
export function proportional(value: number, amount: number, size: number) {
  const total = BigInt(size);
  return cents.parse(
    Number((BigInt(value) * BigInt(amount) + total / 2n) / total),
  );
}
