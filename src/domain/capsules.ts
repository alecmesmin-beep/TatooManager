import { balances, normalize, type Product } from "./catalog";
import type { Source } from "./dashboard";
import { count, newId, schemas, operations, type Operations } from "./entities";
import { invariant, withdrawal } from "./ledger";
import { ink, portions } from "./lots";
export const sizes = ["S", "M", "L"] as const;
export type Size = (typeof sizes)[number];
export const generic = (p: Product) =>
  !p.cupSize && /^capsules?$/.test(normalize(p.name));
export function associations(data: Source) {
  const result: NonNullable<Operations["links"]> = {};
  for (const size of sizes) {
    const id = data.operations?.links?.[size];
    const p = data.products.find((x) => x.id === id && !x.archivedAt);
    if (
      p &&
      (!p.cupSize || p.cupSize === size) &&
      !generic(p) &&
      !Object.values(result).includes(p.id)
    )
      result[size] = p.id;
  }
  return result;
}
export type Family = {
  kind: "family";
  id: string;
  links: NonNullable<Operations["links"]>;
  create?: boolean;
  split?: { lotId: string; counts: number[] };
  capacities?: [number, number, number];
};
export function family(data: Source, cmd: Family, at: string) {
  const links = { ...cmd.links };
  const original =
    cmd.split &&
    data.lots.find((l) => l.id === cmd.split?.lotId && !l.archivedAt);
  const source =
    original &&
    data.products.find((p) => p.id === original.productId && !p.archivedAt);
  const origin =
    source && data.categories.find((c) => c.id === source.categoryId);
  if ((cmd.create || cmd.split) && sizes.some((s) => !links[s])) {
    let category = data.categories.find(
      (c) => normalize(c.name) === "capsules",
    );
    if (!category) {
      category = {
        id: newId(),
        name: "Capsules",
        icon: "Accessoires",
        tracked: true,
      };
      data.categories.push(category);
    }
    invariant(!category.archivedAt, "Catégorie Capsules archivée.");
    for (const size of sizes)
      if (!links[size]) {
        let ref = "CAP-" + size;
        while (
          data.products.some((p) => normalize(p.reference) === normalize(ref))
        )
          ref += "-1";
        const id = newId();
        data.products.push({
          id,
          reference: ref,
          categoryId: category.id,
          name: "Capsules " + size,
          cupSize: size,
          alertAt: source?.alertAt ?? 20,
          unit: "piece",
          pack: source?.pack ?? { size: 100, name: "sachet" },
        });
        links[size] = id;
      }
  }
  const ids = new Set<string>();
  for (const size of sizes) {
    const id = links[size];
    if (!id) {
      delete links[size];
      continue;
    }
    const p = data.products.find((p) => p.id === id && !p.archivedAt);
    invariant(
      p &&
        p.unit === "piece" &&
        !generic(p) &&
        !ink(data.categories.find((c) => c.id === p.categoryId)) &&
        (!p.cupSize || p.cupSize === size) &&
        !ids.has(id),
      "Choisissez une référence distincte par taille.",
    );
    ids.add(id);
  }
  data.operations = { ...data.operations, links };
  if (cmd.capacities) data.operations.capacities = cmd.capacities;
  data.operations = operations.parse(data.operations);
  if (!cmd.split) return;
  invariant(
    original &&
      source &&
      generic(source) &&
      source.unit === "piece" &&
      !original.bottles?.length,
    "Lot générique requis.",
  );
  const l = balances(data, source.id).find((x) => x.id === original.id)!;
  const counts = cmd.split.counts.map((n) => count.parse(n));
  invariant(
    counts.length === 3 &&
      l.quantity > 0 &&
      counts.reduce((a, b) => a + b, 0) === l.quantity,
    "Répartissez exactement le stock physique du lot.",
  );
  const blocked = portions(original, l.quantity, origin).parts[0]?.block;
  const known = !data.movements.some((m) => m.lotId === l.id && m.unknownPrice);
  function record(
    lotId: string,
    sequence: number,
    delta: number,
    valueDeltaCents: number,
    availableDelta: number,
  ) {
    data.movements.push(
      schemas.movements.parse({
        id: newId(),
        sourceId: newId(),
        operationId: cmd.id,
        split: l.id,
        lotId,
        sequence,
        at,
        delta,
        valueDeltaCents,
        availableDelta,
        unknownPrice: !known,
        kind: sequence === 1 ? "OPENING" : "CORRECTION",
        reason: "Répartition des capsules",
      }),
    );
  }
  record(
    l.id,
    l.sequence,
    -l.quantity,
    -l.valueCents,
    blocked ? 0 : -l.quantity,
  );
  const remaining = { quantity: l.quantity, valueCents: l.valueCents };
  sizes.forEach((s, i) => {
    const n = counts[i];
    if (!n) return;
    const productId = links[s]!;
    const prior = l.number
      ? data.lots.find(
          (x) => x.productId === productId && x.number === l.number,
        )
      : undefined;
    invariant(
      !prior ||
        (!prior.archivedAt &&
          prior.expiresOn === l.expiresOn &&
          !!prior.held === !!l.held),
      "État ou échéance du lot incompatible.",
    );
    const dest = prior ?? {
      id: newId(),
      productId,
      number: l.number,
      expiresOn: l.expiresOn,
      monthOnly: l.monthOnly,
      held: l.held,
    };
    if (!prior) data.lots.push(dest);
    const cat = data.categories.find(
      (c) => c.id === data.products.find((p) => p.id === productId)?.categoryId,
    );
    const block = portions(dest, n, cat).parts[0]?.block;
    invariant(
      !blocked || block,
      "La répartition ne doit pas lever un blocage.",
    );
    const value = withdrawal(remaining, n);
    record(
      dest.id,
      data.movements.filter((m) => m.lotId === dest.id).length + 1,
      n,
      value,
      block ? 0 : n,
    );
    remaining.quantity -= n;
    remaining.valueCents -= value;
  });
}
