import type { z } from "zod";
import type { facets } from "./entities";
import type { Product } from "./catalog";
import type { Draft } from "./productForm";

export const names: Record<string, string> = {
  RL: "Round Liner",
  RS: "Round Shader",
  M1: "Magnum",
  M2: "Stacked Magnum",
  RM: "Curved Magnum",
  F: "Flat",
};
export const specs = [
  "configuration",
  "diametre",
  "aiguilles",
  "taper",
] as const;
export function suggest(reference: string, brand: string): Partial<Draft> {
  const code = reference.toUpperCase().replace(/\s/g, "");
  const found =
    /^(?:MASTPRO)?(08|10|12|14)(\d{2})(RL|RS|M1|M2|RM|F)(ELT|LT|MT)?$/.exec(
      code,
    );
  if (
    !found ||
    !Number(found[2]) ||
    (brand.trim() && !/^mast\s*pro$/i.test(brand.trim()))
  )
    return {};
  const [, diameter, count, type, taper] = found;
  return {
    configuration: names[type],
    diametre: (
      { "08": "0,25", "10": "0,30", "12": "0,35", "14": "0,40" } as Record<
        string,
        string
      >
    )[diameter],
    aiguilles: String(Number(count)),
    taper: (
      { ELT: "Extra Long", LT: "Long", MT: "Medium" } as Record<string, string>
    )[taper],
  };
}
export type Filters = z.infer<typeof facets>;
export const fresh = (): Filters => ({
  configuration: [],
  diameter: [],
  needles: [],
  taper: [],
  brand: [],
  status: [],
  favorite: false,
});
export type Family = Exclude<keyof Filters, "favorite">;
export function config(p: Product) {
  const value = p.configuration?.trim();
  if (!value) return "Sans configuration";
  return (
    Object.keys(names).find((k) =>
      [
        k,
        names[k].toUpperCase(),
        names[k].toUpperCase() + " (" + k + ")",
      ].includes(value.toUpperCase()),
    ) ?? value
  );
}
export function diameter(p: Product) {
  return p.diameter?.toLocaleString("fr-FR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 6,
  });
}
export function matches(p: Product & { quantity: number }, f: Filters) {
  const has = (k: Family, v?: string) =>
    !f[k].length || f[k].includes(v ?? "Non renseigné");
  return (
    (!f.favorite || p.favorite) &&
    has("configuration", config(p)) &&
    has("diameter", diameter(p)) &&
    has("needles", p.needles?.toString()) &&
    has("taper", p.taper) &&
    has("brand", p.brandId) &&
    (!f.status.length ||
      (!p.quantity && f.status.includes("Épuisé")) ||
      (p.quantity > 0 &&
        (f.status.includes("Disponible") ||
          (p.quantity <= p.alertAt && f.status.includes("Stock faible")))))
  );
}
export function toggle(f: Filters, k: Family, v: string) {
  return {
    ...f,
    [k]: f[k].includes(v) ? f[k].filter((x) => x !== v) : [...f[k], v],
  };
}
