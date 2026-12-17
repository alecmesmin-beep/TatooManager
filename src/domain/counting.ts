import { balances, packOf, type Product } from "./catalog";
import type { Source } from "./dashboard";
import {
  count,
  newId,
  operations,
  sheet,
  movement,
  type Sheet,
  type CountLine,
} from "./entities";
import { allocate, civil, portions } from "./lots";
import { info, volume, applyInk } from "./ink";
import { invariant, withdrawal } from "./ledger";

export type Counting = {
  kind: "count";
  action: "save" | "cancel" | "confirm";
  sheet: Sheet;
};
export const identity = (x: CountLine) =>
  [x.productId, x.lotId, x.key].join("/");
export function linesFor(data: Source, p: Product) {
  const pack = packOf(p);
  const category = data.categories.find((c) => c.id === p.categoryId);
  const common = {
    productId: p.id,
    pack: pack.size,
    boxes: "",
    units: "",
    level: "",
  };
  const lots = balances(data, p.id);
  const lines: CountLine[] = [];
  for (const l of lots) {
    const stamp = JSON.stringify([
      l.sequence,
      l.held,
      l.expiresOn,
      l.events?.length,
      category?.tracked,
      p.capacity,
      l.bottles?.reduce((n, b) => n + (b.logs?.length ?? 0), 0),
    ]);
    for (const b of portions(l, l.quantity, category).parts) {
      const state = b.bottle ? info(data, p, l, b.bottle) : undefined;
      lines.push({
        ...common,
        title:
          p.name +
          " · " +
          (l.number ?? "Sans numéro") +
          (b.key ? " · Flacon " + b.index : "") +
          (b.block ? " · " + b.block : ""),
        lotId: l.id,
        key: b.key,
        expected: b.amount,
        stamp,
        prior: state?.level,
        size: state?.size,
        price: state
          ? state.price
          : l.valueCents
            ? l.valueCents / l.quantity
            : undefined,
      });
    }
  }
  lines.push({
    ...common,
    title: p.name + " · Excédent sans provenance",
    expected: 0,
    stamp: JSON.stringify([pack.cents, lots.map((l) => [l.id, l.sequence])]),
    price: pack.cents === undefined ? undefined : pack.cents / pack.size,
  });
  return lines;
}
export function difference(x: CountLine) {
  const physical = x.units !== "" || x.boxes !== "";
  invariant(
    /^\d*$/.test(x.units) && /^\d*$/.test(x.boxes),
    "Nombre entier attendu.",
  );
  const n = physical
    ? count.parse(Number(x.units) + Number(x.boxes) * x.pack)
    : x.expected;
  invariant(!x.key || n <= 1, "Un seul flacon par ligne.");
  const level = x.level !== "" ? volume(x.level) : undefined;
  invariant(
    level === undefined || (x.key && n && x.size && level <= x.size),
    "Niveau incompatible avec le flacon.",
  );
  const delta = n - x.expected;
  const adjusted = level !== undefined && level !== x.prior;
  const value =
    x.price === undefined
      ? undefined
      : adjusted
        ? x.prior === undefined
          ? undefined
          : ((level - x.prior) * x.price) / x.size!
        : delta * x.price;
  return {
    n,
    delta,
    level,
    adjusted,
    value,
    entered: physical || level !== undefined,
  };
}
export function refresh(data: Source, lines: CountLine[]) {
  const products = new Set(lines.map((x) => x.productId));
  const current = data.products
    .filter((p) => products.has(p.id) && !p.archivedAt)
    .flatMap((p) => linesFor(data, p));
  const old = new Map(lines.map((x) => [identity(x), x]));
  return current.map((x) => {
    const prev = old.get(identity(x));
    return prev && prev.stamp === x.stamp && prev.pack === x.pack
      ? { ...x, units: prev.units, boxes: prev.boxes, level: prev.level }
      : x;
  });
}
export function applyCount(data: Source, cmd: Counting, at: string) {
  const s = sheet.parse(cmd.sheet),
    op = data.operations ?? {};
  const reports = op.reports ?? [];
  invariant(
    !reports.some((r) => r.id === s.id) && (!op.draft || op.draft.id === s.id),
    "Inventaire déjà traité ou remplacé.",
  );
  if (cmd.action !== "confirm") {
    data.operations = operations.parse({
      ...op,
      draft: cmd.action === "cancel" ? undefined : s,
    });
    return;
  }
  const fresh = refresh(data, s.lines);
  const current = new Map(fresh.map((x) => [identity(x), x]));
  invariant(
    current.size === s.lines.length &&
      new Set(s.lines.map(identity)).size === s.lines.length,
    "Lignes modifiées. Revoir le comptage.",
  );
  let counted = false;
  for (const x of s.lines) {
    const row = current.get(identity(x));
    invariant(
      row &&
        row.stamp === x.stamp &&
        row.expected === x.expected &&
        row.pack === x.pack,
      "Stock modifié. Revoir le comptage.",
    );
    const { entered, delta, adjusted, level } = difference(row);
    if (!entered) continue;
    counted = true;
    if (!delta && !adjusted) continue;
    invariant(s.reason.trim(), "Motif obligatoire.");
    const p = data.products.find((p) => p.id === x.productId)!;
    const reason = s.reason.trim();
    if (adjusted) {
      const id = newId();
      applyInk(
        data,
        {
          kind: "ink",
          productId: p.id,
          id,
          lotId: x.lotId!,
          key: x.key!,
          before: row.prior,
          input: { mode: "adjust", volume: level! },
          reason,
          related: s.id,
        },
        at,
      );
      continue;
    }
    if (!x.lotId) {
      const start = data.movements.length;
      allocate(
        data,
        p,
        {
          kind: "adjust",
          productId: p.id,
          id: newId(),
          before: 0,
          amount: delta,
          pack: false,
          remove: false,
          received: civil(),
          reason,
          lines: [{ pending: true, amount: delta }],
        },
        delta,
        at,
      );
      data.movements[start].operationId = s.id;
      data.movements[start].related = s.related;
      data.movements[start].inventory = true;
      continue;
    }
    const l = balances(data, p.id).find((l) => l.id === x.lotId)!;
    const i = data.lots.findIndex((b) => b.id === l.id);
    const { items, parts } = portions(
      l,
      l.quantity,
      data.categories.find((c) => c.id === p.categoryId),
    );
    const part = parts.find((b) => b.key === x.key)!;
    if (x.key)
      data.lots[i] = {
        ...data.lots[i],
        bottles: items.map((b) =>
          b.key === x.key ? { ...b, spent: true, exit: "discarded" } : b,
        ),
      };
    data.movements.push(
      movement.parse({
        id: newId(),
        sourceId: newId(),
        operationId: s.id,
        related: s.related,
        kind: "INVENTORY",
        lotId: l.id,
        sequence: l.sequence,
        at,
        reason,
        delta,
        counted: l.quantity + delta,
        bottles: x.key ? [x.key] : [],
        availableDelta: part.block ? 0 : delta,
        unknownPrice: row.price === undefined,
        valueDeltaCents:
          delta < 0
            ? -withdrawal(l, -delta)
            : delta * Math.round(row.price ?? 0),
      }),
    );
  }
  invariant(counted, "Aucune ligne comptée.");
  data.operations = operations.parse({
    ...op,
    draft: undefined,
    reports: [{ ...s, at }, ...reports],
  });
}
