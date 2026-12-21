import { createContext, useContext, type ReactNode, useState } from "react";
import type { Row } from "../domain/entities";
import { forecast, progress, quote } from "../domain/purchasing";
import { plural, unit, type Product } from "../domain/catalog";
import { repositories } from "../persistence/repositories";
import { Photo, money, useTask, type CatalogProps } from "./Product";
import { Minus, Plus, ChevronLeft } from "lucide-react";
import { invariant } from "../domain/ledger";
import { civil } from "../domain/lots";

export type Order = Row<"orders">;
export type Supplier = Row<"suppliers">;
export type Offer = NonNullable<Supplier["offers"]>[number];
export type Basket = NonNullable<Order["draft"]>;
export type Line = Basket["lines"][number];
export type API = ReturnType<typeof repositories>;
type Context = CatalogProps & { repo: API; refresh: () => Promise<void> };
export const Buying = createContext<Context | null>(null);
export function useBuy() {
  const ctx = useContext(Buying)!;
  const { source: s, mask, repo } = ctx;
  const active = s.suppliers.filter((x) => !x.archivedAt);
  const supplier = (id: string) => s.suppliers.find((x) => x.id === id)!;
  const product = (id: string) => s.products.find((x) => x.id === id)!;
  const state = (o: Order) => progress(o, s.orderLines, s.receiptLines);
  const orders = [...s.orders].sort(
    (a, b) =>
      Date.parse(b.at) - Date.parse(a.at) ||
      (b.reference ?? "").localeCompare(a.reference ?? "", "fr"),
  );
  const cost = (n?: number, d = 2) => money(n, mask, d);
  const task = useTask();
  function write(fn: () => Promise<unknown>, done?: () => void) {
    return task.run(async () => {
      try {
        await fn();
      } catch (err) {
        if (err instanceof Error && err.name === "ConstraintError")
          throw new Error(
            "Numéro ou référence déjà utilisé. Vérifiez le fournisseur et le bon.",
            { cause: err },
          );
        if (err instanceof Error && err.name === "ZodError")
          throw new Error(
            "Vérifiez les dates, les champs obligatoires et les quantités entières.",
            { cause: err },
          );
        throw err;
      }
      await ctx.refresh();
      done?.();
    });
  }
  return {
    ...ctx,
    ...task,
    s,
    orders,
    active,
    supplier,
    product,
    state,
    cost,
    write,
    api: repo.purchases,
  };
}
export const go = (url: string) => {
  location.hash = url;
};
export const date = (at: string) =>
  new Date(at).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
export function stamp(day: string) {
  invariant(
    day && day <= civil(),
    "Indiquez une date effective, aujourd’hui ou avant.",
  );
  return new Date(day + "T12:00:00").toISOString();
}
export const decimal = (n?: number) =>
  n === undefined ? "" : (n / 100).toFixed(2).replace(".", ",");
export const labels: Record<string, string> = {
  DRAFT: "Brouillon",
  OPEN: "Commandée",
  PARTIAL: "Partiellement reçue",
  CLOSED: "Clôturée partiellement",
  COMPLETE: "Réceptionnée",
  CANCELLED: "Annulée",
};
export function calculate(b: Basket, shipping: number) {
  try {
    return quote(b, shipping);
  } catch {
    return undefined;
  }
}
export function equivalent(p: Product, n: number) {
  return (
    n +
    " " +
    plural(p.cupSize ? "capsule" : unit(p), n) +
    (p.cupSize ? " " + p.cupSize : "") +
    (p.capacity ? " · " + p.capacity * n + " ml" : "")
  );
}
export function Coverage({
  p,
  compact = false,
}: {
  p: Product;
  compact?: boolean;
}) {
  const { data, s } = useBuy();
  const f = forecast(
    p.id,
    data.products.find((x) => x.id === p.id)?.quantity ?? 0,
    s.orders,
    s.orderLines,
    s.receiptLines,
  );
  if (compact && !f.preparing && !f.expected) return null;
  return (
    <small className="coverage">
      Disponible {f.available} · En préparation {f.preparing} · Attendu{" "}
      {f.expected} · Prévisionnel {f.projected}
    </small>
  );
}
export function Heading({
  children,
  back,
  action,
}: {
  children: ReactNode;
  back?: () => void;
  action?: ReactNode;
}) {
  return (
    <div className="buy-head">
      {back && (
        <button aria-label="Retour" onClick={back}>
          <ChevronLeft />
        </button>
      )}
      <h1>{children}</h1>
      {action}
    </div>
  );
}
export function Tabs({
  values,
  current,
  onChange,
}: {
  values: string[];
  current: string;
  onChange: (name: string) => void;
}) {
  return (
    <div className="buy-tabs">
      {values.map((x) => (
        <button
          key={x}
          aria-pressed={x === current}
          onClick={() => onChange(x)}
        >
          {x}
        </button>
      ))}
    </div>
  );
}
export function ProductRow({
  p,
  children,
  tail,
  click,
}: {
  p: Product;
  children?: ReactNode;
  tail?: ReactNode;
  click?: () => void;
}) {
  const { s } = useBuy();
  const body = (
    <>
      <Photo source={s} p={p} />
      <span className="buy-grow">
        <b>{p.name}</b>
        {children}
      </span>
      {tail}
    </>
  );
  return click ? (
    <button type="button" className="buy-row" onClick={click}>
      {body}
    </button>
  ) : (
    <div className="buy-row">{body}</div>
  );
}
export function Amount({
  label,
  value,
  min = 0,
  onChange,
}: {
  label: string;
  value: string;
  min?: number;
  onChange: (n: string) => void;
}) {
  return (
    <div className="buy-step">
      <button
        type="button"
        aria-label={"Diminuer " + label}
        onClick={() => onChange(String(Math.max(min, Number(value) - 1)))}
      >
        <Minus />
      </button>
      <input
        inputMode="numeric"
        aria-label={label}
        value={value}
        onChange={(e) => {
          if (/^\d*$/.test(e.target.value)) onChange(e.target.value);
        }}
      />
      <button
        type="button"
        aria-label={"Augmenter " + label}
        onClick={() => onChange(String(Number(value) + 1))}
      >
        <Plus />
      </button>
    </div>
  );
}
export function ProductPicker({
  onPick,
  extra,
}: {
  onPick: (p: Product) => void;
  extra?: (p: Product) => ReactNode;
}) {
  const { data } = useBuy();
  const [search, set] = useState("");
  return (
    <>
      <input
        type="search"
        placeholder="Nom ou référence"
        aria-label="Rechercher un produit"
        value={search}
        onChange={(e) => set(e.target.value)}
      />
      {data.products
        .filter((p) =>
          (p.name + " " + p.reference)
            .toLowerCase()
            .includes(search.trim().toLowerCase()),
        )
        .map((p) => (
          <div key={p.id} className="surface">
            <ProductRow p={p} click={() => onPick(p)} tail={<Plus />}>
              <small>{p.reference}</small>
              <Coverage p={p} />
            </ProductRow>
            {extra?.(p)}
          </div>
        ))}
    </>
  );
}
