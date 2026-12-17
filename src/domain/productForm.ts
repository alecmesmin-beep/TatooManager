import {
  type Entry,
  type Product,
  type Category,
  normalize,
  unit,
  price,
  packOf,
} from "./catalog";
import type { Source } from "./dashboard";
import { icons, newId, product } from "./entities";
import { invariant } from "./ledger";

export const fields = [
  "reference",
  "nom",
  "categorie",
  "icone",
  "marque",
  "modele",
  "unite",
  "conditionnement",
  "quantite",
  "prix",
  "seuil",
  "cible",
  "emplacement",
  "diametre",
  "configuration",
  "aiguilles",
  "taper",
  "couleur",
  "gamme",
  "contenance",
  "description",
  "notes",
  "favori",
] as const;
export type Draft = Record<(typeof fields)[number], string>;
export function draft(source: Source, p: Product): Draft {
  const c = source.categories.find((c) => c.id === p.categoryId);
  const pack = packOf(p);
  return {
    reference: p.reference,
    nom: p.name,
    categorie: c?.name ?? "",
    icone: c?.icon ?? "Accessoires",
    marque: source.brands.find((b) => b.id === p.brandId)?.name ?? "",
    modele: p.model ?? "",
    unite: unit(p),
    conditionnement: pack.name,
    quantite: String(pack.size),
    prix:
      pack.cents === undefined
        ? ""
        : (pack.cents / 100).toFixed(2).replace(".", ","),
    seuil: String(p.alertAt),
    cible: p.target?.toString() ?? "",
    emplacement: p.location ?? "",
    diametre: p.diameter?.toFixed(2).replace(".", ",") ?? "",
    configuration: p.configuration ?? "",
    aiguilles: p.needles?.toString() ?? "",
    taper: p.taper ?? "",
    couleur: p.color ?? "",
    gamme: p.range ?? "",
    contenance: p.capacity?.toString() ?? "",
    description: p.description ?? "",
    notes: p.notes ?? "",
    favori: p.favorite ? "oui" : "non",
  };
}
export function categoryOf(
  source: Source,
  name: string,
  icon?: string,
): Category {
  const found = source.categories.find(
    (c) => normalize(c.name) === normalize(name),
  );
  invariant(!found?.archivedAt, "Catégorie archivée.");
  const symbol = icons.find((i) => normalize(i) === normalize(icon || name));
  invariant(!icon || !!symbol, "Icône non reconnue.");
  return (
    found ?? {
      name,
      id: newId(),
      icon: symbol ?? "Accessoires",
      position: source.categories.length,
    }
  );
}
export function entryFor(
  source: Source,
  d: Partial<Draft>,
  id = newId() as string,
): Entry {
  function number(s: string | undefined) {
    if (!s) return undefined;
    invariant(/^\d+([.,]\d+)?$/.test(s), "Nombre invalide.");
    return Number(s.replace(",", "."));
  }
  invariant(
    d.reference && d.nom && d.categorie,
    "Nom, référence et catégorie requis.",
  );
  invariant(
    !d.favori || ["oui", "non"].includes(d.favori),
    "Favori attendu en oui ou non.",
  );
  const category = categoryOf(source, d.categorie, d.icone);
  const u = d.unite || "unité";
  const standard = ["ml", "µl", "g", "mg", "mm"].includes(u);
  const result = product.safeParse({
    id,
    name: d.nom,
    reference: d.reference,
    categoryId: category.id,
    model: d.modele || undefined,
    unit: standard ? u : "piece",
    customUnit: standard || u === "unité" ? undefined : u,
    pack: {
      name: d.conditionnement || u,
      size: number(d.quantite) ?? 1,
      cents: price(d.prix ?? ""),
    },
    alertAt: number(d.seuil) ?? 0,
    target: number(d.cible),
    location: d.emplacement || undefined,
    diameter: number(d.diametre),
    configuration: d.configuration || undefined,
    needles: number(d.aiguilles),
    taper: d.taper || undefined,
    color: d.couleur || undefined,
    range: d.gamme || undefined,
    capacity: number(d.contenance),
    description: d.description || undefined,
    notes: d.notes || undefined,
    favorite: d.favori === "oui",
  });
  invariant(
    result.success,
    "Vérifiez les libellés, les quantités entières et les dimensions positives.",
  );
  return { product: result.data, category, brand: d.marque || undefined };
}
