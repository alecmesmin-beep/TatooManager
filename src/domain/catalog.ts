import {
  category,
  count,
  newId,
  product,
  quantity,
  schemas,
  type Row,
} from "./entities";
import type { Source } from "./dashboard";
import { invariant, proportional, replay, withdrawal } from "./ledger";

export type Product = Row<"products">;
export type Category = Row<"categories">;
export type Entry = {
  product: Product;
  category: Category;
  brand?: string;
  photo?: Blob;
};
export type Adjustment = {
  kind: "adjust";
  productId: string;
  before: number;
  amount: number;
  pack: boolean;
  remove: boolean;
  reason: string;
  id: string;
};
export type Command =
  | Adjustment
  | { kind: "save"; entry: Entry; edit: boolean }
  | { kind: "import"; entries: Entry[] }
  | { kind: "archive" | "favorite"; id: string }
  | { kind: "category"; row: Category; assignTo?: string }
  | { kind: "order"; ids: string[] };

export const normalize = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").trim().toLowerCase();
export const unit = (p: Product) =>
  p.customUnit ?? (p.unit === "piece" ? "unité" : p.unit);
export const packOf = (p: Product) => p.pack ?? { name: unit(p), size: 1 };
export function plural(s: string, n: number) {
  return s + (n > 1 && !/s$|^(ml|µl|g|mg|mm)$/i.test(s) ? "s" : "");
}
export function price(input: string) {
  const value = input.trim().replace(",", ".");
  if (!value) return undefined;
  invariant(
    /^\d+(\.\d{1,2})?$/.test(value),
    "Prix invalide. Deux décimales maximum.",
  );
  const [euros, fraction = ""] = value.split(".");
  return count.parse(Number(euros + fraction.padEnd(2, "0")));
}
export function suggested(p: Product, current: number) {
  if (current > p.alertAt) return 0;
  return Math.ceil(
    (Math.max(p.target ?? 0, p.alertAt + 1) - current) / packOf(p).size,
  );
}
export function convert(p: Product, amount: number, packed: boolean) {
  return quantity.parse(quantity.parse(amount) * (packed ? packOf(p).size : 1));
}
export function ordered(data: Source) {
  return data.categories
    .filter((c) => !c.archivedAt)
    .sort(
      (a, b) =>
        (a.position ?? Infinity) - (b.position ?? Infinity) ||
        a.name.localeCompare(b.name, "fr"),
    );
}
function active<T extends { id: string; archivedAt?: string }>(
  items: T[],
  id: string,
) {
  const found = items.find((r) => r.id === id);
  invariant(found && !found.archivedAt, "Élément absent ou archivé.");
  return found;
}
export function balances(data: Source, id: string) {
  const groups = new Map<string, Row<"movements">[]>();
  for (const m of data.movements) {
    const rows = groups.get(m.lotId) ?? [];
    rows.push(m);
    groups.set(m.lotId, rows);
  }
  return data.lots
    .filter((l) => l.productId === id && !l.archivedAt)
    .map((l) => {
      const rows = (groups.get(l.id) ?? []).sort(
        (a, b) => a.sequence - b.sequence,
      );
      return { ...l, ...replay(rows), sequence: rows.length + 1 };
    })
    .sort(
      (a, b) =>
        (a.expiresOn ?? "9999").localeCompare(b.expiresOn ?? "9999") ||
        a.id.localeCompare(b.id),
    );
}
function adjust(data: Source, change: Adjustment, at: string) {
  const p = active(data.products, change.productId);
  const delta = convert(p, change.amount, change.pack);
  const lots = balances(data, p.id);
  const total = lots.reduce((a, l) => a + l.quantity, 0);
  invariant(
    total === change.before,
    "Le stock a changé. Vérifiez la quantité.",
  );
  count.parse(total + (change.remove ? -delta : delta));
  invariant(
    !data.movements.some(
      (m) => m.operationId === change.id || m.sourceId === change.id,
    ),
    "Opération déjà enregistrée.",
  );
  const base = { at, reason: change.reason, operationId: change.id };
  if (!change.remove) {
    // Une entrée sans numéro ne peut pas augmenter un lot identifié.
    const unknown = lots.find((l) => l.number === null);
    const lotId = unknown?.id ?? newId();
    if (!unknown) data.lots.push({ id: lotId, productId: p.id, number: null });
    const pack = packOf(p);
    const valueDeltaCents = proportional(pack.cents ?? 0, delta, pack.size);
    count.parse(lots.reduce((a, l) => a + l.valueCents, valueDeltaCents));
    data.movements.push(
      schemas.movements.parse({
        ...base,
        id: newId(),
        sourceId: change.id,
        lotId,
        sequence: unknown?.sequence ?? 1,
        kind: unknown ? "CORRECTION" : "OPENING",
        delta,
        valueDeltaCents,
        pricing: pack,
      }),
    );
  } else {
    let left = delta;
    for (const l of lots) {
      const take = Math.min(l.quantity, left);
      if (!take) continue;
      data.movements.push(
        schemas.movements.parse({
          ...base,
          id: newId(),
          sourceId: left === delta ? change.id : newId(),
          lotId: l.id,
          sequence: l.sequence,
          kind: "CORRECTION",
          delta: -take,
          valueDeltaCents: -withdrawal(l, take),
        }),
      );
      left -= take;
    }
    invariant(!left, "Stock insuffisant.");
  }
}
function saveEntry(data: Source, entry: Entry, edit: boolean, at: string) {
  let p = product.parse(entry.product);
  const old = data.products.find((r) => r.id === p.id);
  invariant(
    edit ? !!old && !old.archivedAt : !old,
    "Produit absent, archivé ou déjà enregistré.",
  );
  invariant(
    !p.archivedAt &&
      !data.products.some((r) => r.reference === p.reference && r.id !== p.id),
    "Référence déjà utilisée, y compris dans les archives.",
  );
  if (old && (old.unit !== p.unit || unit(old) !== unit(p)))
    invariant(
      !data.lots.some((l) => l.productId === p.id) &&
        !data.orderLines.some((l) => l.productId === p.id),
      "Unité figée par l’historique. Dupliquez le produit.",
    );
  const c = category.parse(entry.category);
  const existing = data.categories.find(
    (r) => r.id === c.id || normalize(r.name) === normalize(c.name),
  );
  invariant(!existing?.archivedAt && !c.archivedAt, "Catégorie archivée.");
  if (!existing) data.categories.push(c);
  p.categoryId = existing?.id ?? c.id;
  const name = entry.brand?.trim();
  if (name) {
    const brand = data.brands.find(
      (b) => normalize(b.name) === normalize(name),
    );
    invariant(!brand?.archivedAt, "Marque archivée.");
    const row = brand ?? schemas.brands.parse({ id: newId(), name });
    if (!brand) data.brands.push(row);
    p.brandId = row.id;
  } else delete p.brandId;
  if (entry.photo) {
    const photo = schemas.documents.parse({
      id: newId(),
      kind: "PRODUCT_PHOTO",
      at,
      file: entry.photo,
    });
    data.photos.push(photo);
    p.photoId = photo.id;
  }
  if (p.photoId)
    invariant(
      data.photos.some((d) => d.id === p.photoId && d.kind === "PRODUCT_PHOTO"),
      "Photo absente.",
    );
  p = product.parse(p);
  if (old) data.products[data.products.indexOf(old)] = p;
  else data.products.push(p);
  if (
    old?.photoId &&
    old.photoId !== p.photoId &&
    !data.products.some((r) => r.photoId === old.photoId)
  )
    data.photos = data.photos.filter((f) => f.id !== old.photoId);
}

// Les mêmes règles s’appliquent en mémoire et dans la transaction Dexie.
export function applyCatalog(source: Source, cmd: Command): Source {
  const data = {
    ...source,
    products: [...source.products],
    brands: [...source.brands],
    categories: [...source.categories],
    photos: [...source.photos],
    movements: [...source.movements],
    lots: [...source.lots],
  };
  const at = new Date().toISOString();
  switch (cmd.kind) {
    case "save":
      saveEntry(data, cmd.entry, cmd.edit, at);
      break;
    case "import":
      invariant(
        cmd.entries.length > 0 && cmd.entries.length <= 1000,
        "Maximum 1 000 produits.",
      );
      for (const e of cmd.entries) saveEntry(data, e, false, at);
      break;
    case "adjust":
      adjust(data, cmd, at);
      break;
    case "archive":
    case "favorite": {
      const p = active(data.products, cmd.id);
      if (cmd.kind === "archive") {
        invariant(
          !balances(data, p.id).some((l) => l.quantity),
          "Retirez le stock restant avant archivage.",
        );
        invariant(
          !data.orderLines.some(
            (o) =>
              o.productId === p.id &&
              data.receiptLines
                .filter((r) => r.orderLineId === o.id)
                .reduce((a, r) => a + r.quantity, 0) < o.quantity,
          ),
          "Commande ouverte.",
        );
      }
      data.products[data.products.indexOf(p)] =
        cmd.kind === "archive"
          ? { ...p, archivedAt: at }
          : { ...p, favorite: !p.favorite };
      break;
    }
    case "category": {
      const c = category.parse(cmd.row);
      const old = data.categories.find((r) => r.id === c.id);
      invariant(
        !old?.archivedAt &&
          !data.categories.some(
            (r) => r.id !== c.id && normalize(r.name) === normalize(c.name),
          ),
        "Catégorie déjà utilisée ou archivée.",
      );
      if (c.archivedAt || cmd.assignTo) {
        const products = data.products.filter(
          (p) => !p.archivedAt && p.categoryId === c.id,
        );
        if (products.length) {
          invariant(
            cmd.assignTo && cmd.assignTo !== c.id,
            "Choisissez une autre catégorie pour les références actives.",
          );
          const next = active(data.categories, cmd.assignTo);
          data.products = data.products.map((p) =>
            p.categoryId === c.id && !p.archivedAt
              ? { ...p, categoryId: next.id }
              : p,
          );
        }
      }
      if (old) data.categories[data.categories.indexOf(old)] = c;
      else data.categories.push(c);
      break;
    }
    case "order": {
      const list = ordered(data);
      invariant(
        list.length === cmd.ids.length &&
          list.every((c) => cmd.ids.includes(c.id)),
        "Ordre invalide.",
      );
      data.categories = data.categories.map((c) =>
        c.archivedAt ? c : { ...c, position: cmd.ids.indexOf(c.id) },
      );
      break;
    }
  }
  return data;
}
