import { capacity } from "./ink";
import { z } from "zod";
import {
  type Row,
  type opened,
  newId,
  schemas,
  quantity,
  count,
} from "./entities";
import { invariant, proportional, withdrawal } from "./ledger";
import type { Source } from "./dashboard";
import { balances, packOf, type Adjustment, type Product } from "./catalog";
type Lot = Row<"lots">;
type Category = Row<"categories">;
export type Opening = z.infer<typeof opened>;
export type Line = {
  number?: string;
  date?: string;
  amount: number;
  lotId?: string;
  key?: string;
  pending?: boolean;
  photo?: Blob;
};
export type EventCommand =
  | { kind: "expiry"; lotId: string; date: string }
  | { kind: "event"; lotId: string; reason: string; hold: boolean }
  | { kind: "open"; lotId: string; key: string; opening: Opening };
export const ink = (c?: Category) =>
  c?.icon === "Encres" || /^encres?$/i.test(c?.name ?? "");
export const tracked = (c?: Category) =>
  c?.tracked ??
  (ink(c) || c?.icon === "Cartouches" || /^cartouches?$/i.test(c?.name ?? ""));
export function civil(now = new Date()) {
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
}
export function printed(value: string) {
  const month = value.length === 7;
  const date = z.iso.date().safeParse(month ? value + "-01" : value);
  invariant(date.success, "Date invalide. Vérifiez le jour et le mois.");
  if (!month) return value;
  const d = new Date(date.data);
  d.setUTCMonth(d.getUTCMonth() + 1, 0);
  return d.toISOString().slice(0, 10);
}
export function deadline(o: Opening) {
  const d = new Date(o.date);
  if (o.unit === "jours") d.setUTCDate(d.getUTCDate() + o.duration);
  else {
    const day = d.getUTCDate();
    d.setUTCMonth(
      d.getUTCMonth() + o.duration * (o.unit === "ans" ? 12 : 1) + 1,
      0,
    );
    d.setUTCDate(Math.min(day, d.getUTCDate()));
  }
  return z.iso.date().parse(d.toISOString().split("T")[0]);
}
export function portions(l: Lot, n: number, c?: Category, now = new Date()) {
  const items = [...(l.bottles ?? [])];
  const remaining = n - items.filter((b) => !b.spent).length;
  invariant(remaining >= 0, "Solde des flacons incohérent");
  if (ink(c) && remaining) {
    invariant(remaining <= 10000, "Vérifiez l’unité de suivi des flacons.");
    for (let i = 0; i < remaining; i++)
      items.push({ key: l.id + "-" + (l.bottles?.length ?? 0) + "-" + i });
  }
  function state(amount: number, b?: (typeof items)[number], index = 0) {
    const end = b?.opened && deadline(b.opened);
    const date = end && (!l.expiresOn || end < l.expiresOn) ? end : l.expiresOn;
    const days = date
      ? (Date.parse(date) - Date.parse(civil(now))) / 86400000
      : Infinity;
    const missing = tracked(c) && (!l.number || !l.expiresOn);
    const block =
      days < 0
        ? "Périmé"
        : l.held
          ? "Quarantaine"
          : missing
            ? "À documenter"
            : "";
    return {
      lot: l,
      key: b?.key,
      index,
      opening: b?.opened,
      bottle: b,
      amount,
      date,
      days,
      block,
      missing,
      watch: days <= (c?.warning ?? 90),
      urgent: days <= (c?.urgent ?? 30),
    };
  }
  return {
    items,
    parts: [
      ...items.flatMap((b, i) => (b.spent ? [] : [state(1, b, i + 1)])),
      ...(!ink(c) && remaining ? [state(remaining)] : []),
    ],
  };
}
export function stockParts(data: Source, p: Product) {
  const c = data.categories.find((c) => c.id === p.categoryId);
  return balances(data, p.id)
    .flatMap(
      (l) =>
        portions(
          data.lots.find((x) => x.id === l.id)!,
          l.quantity,
          c,
        ).parts,
    )
    .sort(
      (a, b) =>
        Number(!!a.block) - Number(!!b.block) ||
        Number(!!b.opening) - Number(!!a.opening) ||
        a.days - b.days,
    );
}
function put(data: Source, l: Lot) {
  const i = data.lots.findIndex((x) => x.id === l.id);
  data.lots[i < 0 ? data.lots.length : i] = schemas.lots.parse(l);
}
export function event(data: Source, cmd: EventCommand, at: string) {
  const l = data.lots.find((l) => l.id === cmd.lotId && !l.archivedAt);
  invariant(l, "Lot absent");
  const p = data.products.find((p) => p.id === l.productId)!;
  const c = data.categories.find((c) => c.id === p.categoryId);
  let update: Partial<Lot>, reason: string, action: string;
  if (cmd.kind === "expiry") {
    invariant(!l.expiresOn, "Date déjà connue");
    update = { expiresOn: printed(cmd.date) };
    reason = cmd.date;
    action = "Péremption";
  } else if (cmd.kind === "event") {
    invariant(!!l.held !== cmd.hold, "État déjà appliqué");
    update = { held: cmd.hold };
    reason = cmd.reason;
    action = cmd.hold ? "Quarantaine" : "Levée";
  } else {
    const n = balances(data, p.id).find((x) => x.id === l.id)!.quantity;
    const { items } = portions(l, n, c);
    const i = items.findIndex(
      (b) => b.key === cmd.key && !b.spent && !b.opened,
    );
    const received = data.movements.find(
      (m) => m.lotId === l.id && m.delta > 0 && m.bottles?.includes(cmd.key),
    )?.received;
    invariant(
      i >= 0 &&
        cmd.opening.date <= civil() &&
        (!received || cmd.opening.date >= received),
      "Ouverture invalide",
    );
    deadline(cmd.opening);
    items[i] = {
      ...items[i],
      opened: cmd.opening,
      level: items[i].level ?? items[i].capacity ?? capacity(p),
    };
    update = { bottles: items };
    action = "Ouverture flacon " + (i + 1);
    reason = cmd.opening.date;
  }
  const qty = balances(data, p.id).find((x) => x.id === l.id)!.quantity;
  const available = (row: Lot) =>
    portions(row, qty, c).parts.reduce(
      (n, b) => n + (b.block ? 0 : b.amount),
      0,
    );
  const availableDelta = available({ ...l, ...update }) - available(l);
  put(data, {
    ...l,
    ...update,
    events: [...(l.events ?? []), { at, reason, action, availableDelta }],
  });
}
export function allocate(
  data: Source,
  p: Product,
  cmd: Adjustment,
  delta: number,
  at: string,
) {
  const c = data.categories.find((c) => c.id === p.categoryId);
  invariant(
    !(cmd.from && cmd.remove) && (!cmd.discard || cmd.remove),
    "Type de mouvement invalide.",
  );
  const lines = cmd.lines ?? [];
  invariant(
    lines.reduce((sum, r) => sum + quantity.parse(r.amount), 0) === delta,
    "La répartition doit correspondre au total.",
  );
  const reason = cmd.discard
    ? "Mise au rebut · " + cmd.reason.trim()
    : cmd.reason;
  invariant(!cmd.discard || cmd.reason.trim(), "Motif obligatoire");
  let first = true;
  function record(
    l: Lot,
    amount: number,
    value: number,
    keys: string[],
    extra: Partial<Row<"movements">> = {},
  ) {
    const seq = data.movements.filter((m) => m.lotId === l.id).length + 1;
    data.movements.push(
      schemas.movements.parse({
        id: newId(),
        operationId: cmd.id,
        sourceId: first ? cmd.id : newId(),
        lotId: l.id,
        sequence: seq,
        at,
        kind: seq === 1 && amount > 0 ? "OPENING" : "CORRECTION",
        reason,
        delta: amount,
        valueDeltaCents: value,
        bottles: keys,
        transfer: cmd.from,
        ...extra,
      }),
    );
    first = false;
  }
  function debit(row: Line, transfer = false) {
    const l = data.lots.find(
      (x) => x.productId === p.id && x.id === row.lotId && !x.archivedAt,
    );
    invariant(l, "Choisissez le lot utilisé.");
    const balance = balances(data, p.id).find((x) => x.id === l.id)!;
    const { parts, items } = portions(l, balance.quantity, c);
    const part = parts.find((b) => b.key === row.key);
    invariant(
      part && part.amount >= row.amount,
      "Stock insuffisant dans ce lot.",
    );
    invariant(
      transfer ? !l.number && !l.held : cmd.discard || !part.block,
      "Lot bloqué.",
    );
    if (row.key)
      put(data, {
        ...l,
        bottles: items.map((b) =>
          b.key === row.key
            ? {
                ...b,
                spent: true,
                exit: transfer
                  ? "transfer"
                  : cmd.discard
                    ? "discarded"
                    : "finished",
              }
            : b,
        ),
      });
    const cost = withdrawal(balance, row.amount);
    record(l, -row.amount, -cost, row.key ? [row.key] : [], {
      availableDelta: part.block ? 0 : -row.amount,
    });
    return { cost, bottle: part.bottle };
  }
  if (cmd.remove) {
    for (const line of lines) debit(line);
    return;
  }
  invariant(
    (cmd.received && cmd.received <= civil()) || cmd.from,
    "Date de réception requise ou future.",
  );
  const pack = { ...packOf(p), cents: cmd.price ?? packOf(p).cents };
  let allocated = 0;
  for (const line of lines) {
    const number = line.number?.trim() || null;
    const date = line.date ? printed(line.date) : undefined;
    invariant(
      !tracked(c) || line.pending || (number && date),
      "Lot et péremption requis ou choisir À documenter.",
    );
    invariant(
      !cmd.from || (number && date && lines.length === 1),
      "Complétez la provenance.",
    );
    const prior = number
      ? data.lots.find((l) => l.productId === p.id && l.number === number)
      : undefined;
    invariant(
      !prior?.archivedAt &&
        (!prior?.expiresOn || !date || prior.expiresOn === date),
      "Vérifiez la date du lot existant. Aucune modification.",
    );
    invariant(
      !line.pending || (!prior?.expiresOn && !(number && date)),
      "Lot déjà documenté. Vérifiez la réception.",
    );
    if (cmd.from) {
      const original = data.lots.find((x) => x.id === cmd.from);
      invariant(
        !original?.expiresOn || original.expiresOn === date,
        "Vérifiez la date déjà renseignée.",
      );
    }
    const moved = cmd.from
      ? debit({ lotId: cmd.from, key: cmd.fromKey, amount: line.amount }, true)
      : undefined;
    const l: Lot = prior ?? { id: newId(), number, productId: p.id };
    const n = prior
      ? balances(data, p.id).find((x) => x.id === l.id)!.quantity
      : 0;
    const { items } = portions(l, n, c);
    const keys: string[] = [];
    if (ink(c)) {
      invariant(line.amount <= 10000, "Vérifiez le nombre de flacons.");
      for (let i = 0; i < line.amount; i++) {
        const key = moved?.bottle?.key ?? newId();
        keys.push(key);
        const size = capacity(p);
        items.push(
          moved?.bottle ?? {
            key,
            capacity: size,
            level: size,
            price:
              pack.cents === undefined ? undefined : pack.cents / pack.size,
          },
        );
      }
    }
    put(data, {
      ...l,
      expiresOn: prior?.expiresOn ?? date,
      monthOnly: prior?.expiresOn ? prior.monthOnly : line.date?.length === 7,
      bottles: items,
    });
    const photoId = line.photo ? newId() : undefined;
    if (line.photo)
      data.photos.push(
        schemas.documents.parse({
          id: photoId,
          kind: "PRODUCT_PHOTO",
          at,
          file: line.photo,
        }),
      );
    const value =
      proportional(pack.cents ?? 0, allocated + line.amount, pack.size) -
      proportional(pack.cents ?? 0, allocated, pack.size);
    allocated += line.amount;
    record(l, line.amount, moved?.cost ?? value, keys, {
      pricing: moved ? undefined : pack,
      availableDelta:
        portions(
          data.lots.find((x) => x.id === l.id)!,
          n + line.amount,
          c,
        )
          .parts.filter((b) => !b.block)
          .reduce((a, b) => a + b.amount, 0) -
        portions(l, n, c)
          .parts.filter((b) => !b.block)
          .reduce((a, b) => a + b.amount, 0),
      unknownPrice: !moved && pack.cents === undefined,
      received: cmd.received,
      supplier: cmd.supplier,
      note: cmd.note,
      photoId,
      offset: moved ? undefined : allocated - line.amount,
    });
  }
  count.parse(balances(data, p.id).reduce((a, l) => a + l.valueCents, 0));
}
