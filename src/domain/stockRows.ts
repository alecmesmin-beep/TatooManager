import { associations, generic, sizes } from "./capsules";
import type { Source, Dashboard } from "./dashboard";
import { ink } from "./lots";
import { ml } from "./ink";
export const orders = [
  "Ordre initial",
  "Nom A → Z",
  "Nom Z → A",
  "Stock croissant",
  "Stock décroissant",
  "Favoris",
];
const fr = new Intl.Collator("fr", { sensitivity: "base", numeric: true });
export function byName(
  a: { name: string; reference: string; id: string },
  b: typeof a,
) {
  return (
    fr.compare(a.name, b.name) ||
    fr.compare(a.reference, b.reference) ||
    (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  );
}
type Item = Dashboard["products"][number];
export function stockRows(data: Source, items: Item[], order: string) {
  const links = associations(data);
  const capacities = data.operations?.capacities ??
    data.categories.find(ink)?.cups ?? [500000, 1000000, 2000000];
  const members: { item: Item; label: string; rank: number }[] = [];
  const rows: {
    name: string;
    reference: string;
    id: string;
    quantity: number;
    favorite?: boolean;
    item?: Item;
  }[] = [];
  for (const item of items) {
    const size = item.cupSize ?? sizes.find((s) => links[s] === item.id);
    if (!size && !generic(item)) {
      rows.push({
        ...item,
        item,
        name:
          item.name === "Cartouches " + item.reference
            ? item.reference
            : item.name,
      });
      continue;
    }
    const rank = size ? sizes.indexOf(size) : 3;
    members.push({
      item,
      rank,
      label: size
        ? size + " · " + ml(capacities[rank]) + " ml"
        : "Taille à préciser",
    });
    if (members.length === 1)
      rows.push({ name: "Capsules", reference: "", id: "family", quantity: 0 });
  }
  if (members.length) {
    members.sort((a, b) => a.rank - b.rank || byName(a.item, b.item));
    const group = rows.find((x) => !x.item)!;
    group.quantity = members.reduce((n, x) => n + x.item.quantity, 0);
    group.favorite = members.some((x) => x.item.favorite);
  }
  if (order === orders[1] || order === orders[2])
    rows.sort((a, b) => (order === orders[1] ? byName(a, b) : byName(b, a)));
  if (order === orders[3]) rows.sort((a, b) => a.quantity - b.quantity);
  if (order === orders[4]) rows.sort((a, b) => b.quantity - a.quantity);
  if (order === orders[5])
    rows.sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite));
  return { rows, members };
}
