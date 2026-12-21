import { associations, family } from "./capsules";
import { z } from "zod";
import {
  newId,
  operations,
  dose,
  inkLog,
  opened,
  quantity,
  schemas,
  type Row,
} from "./entities";
import type { Source } from "./dashboard";
import {
  stockParts,
  ink,
  type Line,
  allocate,
  civil,
  deadline,
  portions,
} from "./lots";
import { balances, type Product } from "./catalog";
import { invariant, withdrawal } from "./ledger";

// Nanolitres entiers. Une capsule au quart reste exacte à trois décimales de ml.
export function volume(input: string) {
  const value = input.trim().replace(",", ".");
  invariant(
    /^\d+(\.\d{1,3})?$/.test(value),
    "Saisir un volume positif en ml (3 décimales maximum).",
  );
  return quantity.parse(Math.round(Number(value) * 1000) * 1000);
}
export function ml(value: number) {
  return (value / 1e6).toLocaleString("fr-FR", {
    useGrouping: false,
    maximumFractionDigits: 6,
  });
}
export function capacity(p: Product) {
  const v = Math.round((p.capacity ?? 0) * 1e6);
  return Number.isSafeInteger(v) && v > 0 ? v : undefined;
}
export type Dose = z.infer<typeof dose>;
export type InkAction = {
  kind: "ink";
  id: string;
  productId: string;
  lotId: string;
  key: string;
  before?: number;
  input: Dose;
  skip?: boolean;
  links?: import("./entities").Operations["links"];
  related?: string;
  reason: string;
  opening?: z.infer<typeof opened>;
  sessionId?: string;
};
export function info(
  data: Source,
  p: Product,
  l: Row<"lots">,
  b: NonNullable<Row<"lots">["bottles"]>[number],
) {
  const receipt = data.movements.find(
    (m) => m.lotId === l.id && m.delta > 0 && m.bottles?.includes(b.key),
  );
  const size = b.capacity ?? capacity(p);
  const price =
    b.price ??
    (receipt?.pricing?.cents === undefined
      ? undefined
      : receipt.pricing.cents / receipt.pricing.size);
  const level = b.spent ? 0 : (b.level ?? (b.opened ? undefined : size));
  return { size, price, level, received: receipt?.received };
}
export function estimate(
  state: { size?: number; price?: number; level?: number },
  raw: Dose,
) {
  const input = dose.parse(raw);
  const { size, price, level } = state;
  if (input.mode === "finish" || input.mode === "discard") return { after: 0 };
  invariant(size, "Renseignez la contenance du flacon.");
  if (input.mode === "adjust") {
    invariant(
      input.volume <= size && input.volume !== level,
      "Niveau inchangé ou supérieur à la capacité.",
    );
    return { after: input.volume };
  }
  invariant(level !== undefined, "Estimez le niveau avant utilisation.");
  const used =
    input.mode === "ml"
      ? input.volume
      : cups(input).reduce(
          (n, x) => n + x.number * x.capacity * (x.fill / 100),
          0,
        );
  invariant(
    Number.isSafeInteger(used) && used > 0 && used <= level,
    "Volume invalide ou supérieur au niveau restant.",
  );
  return {
    after: level - used,
    used,
    cost: price === undefined ? undefined : (used * price) / size,
  };
}
export function applyInk(data: Source, cmd: InkAction, at: string) {
  const p = data.products.find((p) => p.id === cmd.productId && !p.archivedAt);
  const l = data.lots.find(
    (l) => l.id === cmd.lotId && l.productId === cmd.productId && !l.archivedAt,
  );
  invariant(p && l, "Produit ou lot absent.");
  invariant(
    !data.movements.some(
      (m) => m.operationId === cmd.id || m.sourceId === cmd.id,
    ) &&
      !data.lots.some((x) =>
        x.bottles?.some((b) => b.logs?.some((e) => e.id === cmd.id)),
      ),
    "Opération déjà enregistrée.",
  );
  const c = data.categories.find((c) => c.id === p.categoryId);
  const n = balances(data, p.id).find((x) => x.id === l.id)!.quantity;
  const { items, parts } = portions(l, n, c);
  const index = items.findIndex((b) => b.key === cmd.key && !b.spent);
  const b = items[index],
    part = parts.find((x) => x.key === cmd.key);
  invariant(b && part, "Flacon déjà sorti.");
  const state = info(data, p, l, b);
  invariant(cmd.before === state.level, "Niveau modifié. Rouvrez le flacon.");
  const { after, cost } = estimate(state, cmd.input);
  const { mode } = cmd.input;
  const discard = mode === "discard";
  const use = mode === "ml" || mode === "capsules" || mode === "mix";
  invariant(discard || mode === "adjust" || !part.block, "Flacon bloqué.");
  invariant(cmd.reason.trim(), "Motif obligatoire.");
  let opening = b.opened;
  if (use && !opening) {
    opening = opened.parse(cmd.opening);
    invariant(
      opening.date <= civil() &&
        (!state.received || opening.date >= state.received) &&
        deadline(opening) >= civil(),
      "Ouverture invalide ou échéance dépassée.",
    );
  }
  if (mode === "mix") {
    const links = { ...(cmd.links ?? associations(data)) };
    for (const size of ["S", "M", "L"] as const)
      if (!links[size]) delete links[size];
    for (const x of cmd.input.lines) {
      invariant(
        x.productId || cmd.skip,
        "Confirmez les tailles sans déduction.",
      );
      if (x.productId) links[x.size] = x.productId;
      else delete links[x.size];
    }
    family(data, { kind: "family", id: cmd.id, links }, at);
    data.operations = operations.parse({
      ...data.operations,
      links,
      last: cmd.input.lines.at(-1)!.size,
    });
    for (const { p: product, lines, amount } of planCups(data, cmd.input)) {
      const start = data.movements.length;
      allocate(
        data,
        product,
        {
          kind: "adjust",
          productId: product.id,
          id: newId(),
          before: 0,
          pack: false,
          remove: true,
          amount,
          lines,
          reason: "Utilisation de capsules",
        },
        amount,
        at,
      );
      for (const m of data.movements.slice(start)) {
        m.related = cmd.id;
        m.unknownPrice =
          data.movements.some((x) => x.lotId === m.lotId && x.unknownPrice) ||
          (!m.valueDeltaCents &&
            !data.movements.some(
              (x) => x.lotId === m.lotId && x.pricing?.cents !== undefined,
            ));
      }
    }
  }
  const log = inkLog.parse({
    id: cmd.id,
    productId: p.id,
    lotId: l.id,
    key: b.key,
    at,
    reason: cmd.reason,
    input: cmd.input,
    before: state.level,
    after,
    capacity: state.size,
    price: state.price,
    cost,
    sessionId: cmd.sessionId,
    related: cmd.related,
  });
  items[index] = {
    ...b,
    opened: opening,
    level: after,
    capacity: state.size,
    price: state.price,
    logs: [...(b.logs ?? []), log],
  };
  data.lots[data.lots.indexOf(l)] = schemas.lots.parse({
    ...l,
    bottles: items,
  });
  if (!after)
    allocate(
      data,
      p,
      {
        kind: "adjust",
        id: cmd.id,
        productId: p.id,
        before: n,
        pack: false,
        amount: 1,
        remove: true,
        discard,
        reason: cmd.reason,
        lines: [{ lotId: l.id, key: b.key, amount: 1 }],
      },
      1,
      at,
    );
}

export function cups(d: Dose) {
  return d.mode === "mix" ? d.lines : d.mode === "capsules" ? [d] : [];
}
export function summary(d: Dose) {
  const lines = cups(d);
  const used =
    d.mode === "ml"
      ? d.volume
      : lines.reduce((n, x) => n + x.number * x.capacity * (x.fill / 100), 0);
  if (!used)
    return d.mode === "adjust"
      ? "Correction · " + ml(d.volume) + " ml"
      : d.mode === "finish"
        ? "Flacon terminé"
        : "Mise au rebut";
  return (
    ml(used) +
    " ml" +
    (lines.length
      ? " · " +
        lines
          .map(
            (x) =>
              x.number + " capsule" + (x.number > 1 ? "s" : "") + " " + x.size,
          )
          .join(" + ")
      : "")
  );
}
export function planCups(data: Source, d: Dose) {
  const needs = new Map<string, number>();
  for (const x of cups(d))
    if (x.productId)
      needs.set(x.productId, (needs.get(x.productId) ?? 0) + x.number);
  return Array.from(needs, ([id, amount]) => {
    const p = data.products.find((p) => p.id === id && !p.archivedAt);
    invariant(
      p && !ink(data.categories.find((c) => c.id === p.categoryId)),
      "Référence de capsules indisponible.",
    );
    let remaining = amount,
      cost = 0,
      known = true;
    const lines: Line[] = [];
    for (const b of stockParts(data, p)) {
      if (b.block || b.key || !remaining) continue;
      const n = Math.min(remaining, b.amount);
      lines.push({ lotId: b.lot.id, amount: n });
      const balance = balances(data, id).find((x) => x.id === b.lot.id)!;
      cost += withdrawal(balance, n);
      if (
        (!balance.valueCents &&
          !data.movements.some(
            (m) => m.lotId === b.lot.id && m.pricing?.cents === 0,
          )) ||
        data.movements.some((m) => m.lotId === b.lot.id && m.unknownPrice)
      )
        known = false;
      remaining -= n;
    }
    invariant(
      !remaining,
      p.name +
        " · Taille " +
        cups(d).find((x) => x.productId === id)?.size +
        " · Il manque " +
        remaining +
        " capsule(s) disponible(s).",
    );
    return {
      p,
      size: cups(d).find((x) => x.productId === id)?.size,
      amount,
      lines,
      cost: known ? cost : undefined,
    };
  });
}
