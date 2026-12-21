import { useState, useRef, useLayoutEffect } from "react";
import {
  ChevronRight,
  ChevronDown,
  Package,
  PenTool,
  Plus,
  Search,
  SlidersHorizontal,
  SquarePlus,
  Store,
} from "lucide-react";
import { Journal } from "./Journal";
import { Photo } from "./Product";
import {
  calculate,
  date,
  go,
  Heading,
  labels,
  Tabs,
  useBuy,
  type Order,
} from "./Buying";
import { SupplierView, Compare, VendorForm } from "./Vendors";
import { Cart, Start } from "./Cart";
import { Details, Receive } from "./Delivery";
import { normalize } from "../domain/catalog";

export const orderRoutes = [
  "commandes",
  "receive",
  "fournisseurs",
  "historique",
  "nouvelle",
  "panier",
  "detail",
  "livraison",
  "fournisseur",
  "vendeur",
  "tarifs",
  "ecriture",
  "bon",
];
const views = {
  commandes: "Commandes",
  receive: "Réceptions",
  fournisseurs: "Fournisseurs",
  historique: "Historique",
};
export function Card({ o, click }: { o: Order; click?: () => void }) {
  const { supplier, product, s, cost, state } = useBuy();
  const st = state(o);
  const lines = o.draft?.lines ?? st.lines;
  const amount = o.draft
    ? calculate(o.draft, o.shippingCents)?.total
    : (o.purchase?.total ??
      st.lines.reduce(
        (a, l) => a + l.quantity * l.unitPriceCents!,
        o.shippingCents,
      ));
  return (
    <button
      className="surface buy-card"
      onClick={click ?? (() => go((o.draft ? "panier/" : "detail/") + o.id))}
    >
      {lines.length ? (
        <Photo p={product(lines[0].productId)} source={s} />
      ) : (
        <Store />
      )}
      <span className="buy-grow">
        <span className="buy-pair">
          <b>
            {o.draft ? <PenTool /> : <Package />}{" "}
            {o.purchase?.supplier ?? supplier(o.supplierId).name}
          </b>
          <strong>
            {cost(amount)} <ChevronRight />
          </strong>
        </span>
        <small>
          {o.reference
            ? "N° " + o.reference
            : lines.length + (lines.length > 1 ? " produits" : " produit")}{" "}
          · {date(o.at)}
        </small>
        {!o.draft && (
          <span className={"buy-chip " + st.status}>{labels[st.status]}</span>
        )}
        {st.status === "PARTIAL" && (
          <>
            <small>
              {st.complete} {st.complete > 1 ? "produits" : "produit"} sur{" "}
              {lines.length}
            </small>
            <progress
              aria-label="Progression de la livraison"
              value={st.fraction}
            />
          </>
        )}
      </span>
    </button>
  );
}
export function Orders({ page }: { page: string }) {
  const [route, key, arg] = page.split("/");
  const ctx = useBuy();
  const { orders, supplier, state, product, active, s } = ctx;
  const [query, search] = useState(""),
    [vendor, filter] = useState(""),
    [more, expand] = useState(false);
  const last = useRef({ route: "commandes", y: 0 });
  const list = Object.hasOwn(views, route);
  useLayoutEffect(() => {
    if (list && last.current.route === page) window.scrollTo(0, last.current.y);
  }, [page, list]);
  const back = () => go(last.current.route);
  const [selected, select] = useState<string[]>([]);
  const order = orders.find((o) => o.id === key);
  const item = s.suppliers.find((x) => x.id === key);
  const missing = (
    <button onClick={back}>Données indisponibles · Retour</button>
  );
  if (route === "bon")
    return (
      <Journal
        {...ctx}
        product={undefined}
        receipt={key}
        back={() => go("detail/" + arg)}
      />
    );
  function content() {
    if (!list) {
      switch (route) {
        case "vendeur":
          return (
            <VendorForm
              original={item}
              done={(id) => go("fournisseur/" + id)}
              back={item ? () => go("fournisseur/" + key) : back}
            />
          );
        case "fournisseur":
          return item ? <SupplierView v={item} back={back} /> : missing;
        case "tarifs":
          return product(key) ? (
            <>
              <Heading back={() => go("fiche/" + key)}>Tarifs</Heading>
              <Compare id={key} />
              <a className="gold cta" href={"#nouvelle/" + key}>
                Commander
              </a>
            </>
          ) : (
            missing
          );
        case "nouvelle":
          return <Start productId={key} vendorId={arg} back={back} />;
        case "panier":
          return order?.draft ? (
            <Cart o={order} back={back} initial={arg} />
          ) : (
            missing
          );
        case "livraison": {
          const group =
            key
              ?.split(",")
              .map((id) => orders.find((x) => x.id === id))
              .filter((o): o is Order => !!o) ?? [];
          return group.length ? (
            <Receive
              orders={group}
              back={() => go(group.length === 1 ? "detail/" + key : "receive")}
            />
          ) : (
            missing
          );
        }
        case "detail":
        case "ecriture":
          return order && !order.draft ? (
            <Details
              o={order}
              finance={route === "ecriture"}
              back={route === "ecriture" ? () => go("finances") : back}
            />
          ) : (
            missing
          );
      }
    }
    const tabs = ["Toutes", "Brouillons", "En cours", "Reçues"];
    const current =
      (
        {
          DRAFT: "Brouillons",
          OPEN: "En attente",
          PARTIAL: "Partielles",
          active: "En cours",
          complete: "Reçues",
        } as Record<string, string>
      )[key] ?? "Toutes";
    const rows = orders.filter(
      (o) =>
        (!vendor || vendor === o.supplierId) &&
        normalize(
          [
            o.reference,
            o.purchase?.supplier,
            supplier(o.supplierId).name,
            ...(o.draft?.lines ?? state(o).lines).map(
              (l) => product(l.productId).name,
            ),
          ].join(" "),
        ).includes(normalize(query)),
    );
    const pending = rows.filter((o) =>
      ["OPEN", "PARTIAL"].includes(state(o).status),
    );
    const received = rows.filter((o) =>
      ["COMPLETE", "CLOSED", "CANCELLED"].includes(state(o).status),
    );
    const groups: [string, Order[]][] =
      route === "historique"
        ? [["Historique", received]]
        : route === "receive"
          ? active.map((v) => [
              v.name,
              pending.filter((o) => o.supplierId === v.id),
            ])
          : [
              [
                "En cours",
                pending.filter(
                  (o) => !key || key === "active" || key === state(o).status,
                ),
              ],
              [
                "Brouillons",
                rows.filter((o) => o.draft && (!key || key === "DRAFT")),
              ],
              [
                "Reçues",
                received.filter(
                  (o) =>
                    (!key || key === "complete") &&
                    state(o).status === "COMPLETE",
                ),
              ],
            ];
    const vendors = route === "fournisseurs";
    const choices = s.suppliers
      .filter((v) => normalize(v.name).includes(normalize(query)))
      .sort((a, b) => a.name.localeCompare(b.name, "fr"));
    return (
      <div
        onClickCapture={() => {
          last.current = { route: page, y: window.scrollY };
        }}
      >
        <Heading
          action={
            <a
              aria-label={
                vendors ? "Créer un fournisseur" : "Créer une commande"
              }
              href={vendors ? "#vendeur" : "#nouvelle"}
            >
              <SquarePlus />
            </a>
          }
        >
          <span className="buy-view">
            {views[route as keyof typeof views]}
            <ChevronDown />
            <select
              aria-label="Vue des achats"
              value={route}
              onChange={(e) => {
                search("");
                filter("");
                select([]);
                go(e.target.value);
              }}
            >
              {Object.entries(views).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </span>
        </Heading>
        <div className="surface buy-search">
          <Search />
          <input
            type="search"
            aria-label="Rechercher"
            placeholder={
              vendors ? "Rechercher un fournisseur" : "Rechercher une commande"
            }
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          {!vendors && (
            <button
              aria-label="Filtrer par fournisseur"
              onClick={() => expand(!more)}
            >
              <SlidersHorizontal />
            </button>
          )}
        </div>
        {!vendors && (more || vendor) && (
          <select
            aria-label="Fournisseur"
            value={vendor}
            onChange={(e) => filter(e.target.value)}
          >
            <option value="">Tous les fournisseurs</option>
            {s.suppliers.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        )}
        {route === "commandes" && (
          <>
            <Tabs
              current={current}
              values={tabs}
              onChange={(v) =>
                go(
                  [
                    "commandes",
                    "commandes/DRAFT",
                    "commandes/active",
                    "commandes/complete",
                  ][tabs.indexOf(v)],
                )
              }
            />
            {["OPEN", "PARTIAL"].includes(key) && (
              <small>Filtre · {current}</small>
            )}
          </>
        )}
        {vendors
          ? choices.map((v) => (
              <a
                key={v.id}
                className="surface buy-row"
                href={"#fournisseur/" + v.id}
              >
                <Store />
                <b className="buy-grow">
                  {v.name}
                  {v.archivedAt && " · Archivé"}
                </b>
                <ChevronRight />
              </a>
            ))
          : groups.map(([name, items]) => {
              if (!items.length) return null;
              const ids = items
                .filter((o) => selected.includes(o.id))
                .map((o) => o.id);
              return (
                <section key={name}>
                  <h2>{name}</h2>
                  {items.map((o) => (
                    <div key={o.id}>
                      {route === "receive" && (
                        <label className="buy-check">
                          <input
                            type="checkbox"
                            checked={selected.includes(o.id)}
                            onChange={(e) =>
                              select(
                                e.target.checked
                                  ? [...ids, o.id]
                                  : ids.filter((i) => i !== o.id),
                              )
                            }
                          />
                          Inclure le n° {o.reference}
                        </label>
                      )}
                      <Card o={o} />
                    </div>
                  ))}
                  {route === "receive" && ids.length > 0 && (
                    <button
                      className="gold cta"
                      onClick={() => {
                        select([]);
                        go("livraison/" + ids.join(","));
                      }}
                    >
                      Réceptionner la sélection ({ids.length})
                    </button>
                  )}
                </section>
              );
            })}
        {(vendors ? !choices.length : !groups.some((g) => g[1].length)) && (
          <p className="empty">
            {vendors ? "Aucun fournisseur" : "Aucune commande dans cette vue"}
          </p>
        )}
        <a className="gold cta" href={vendors ? "#vendeur" : "#nouvelle"}>
          <Plus />
          {vendors ? "Créer un fournisseur" : "Nouvelle commande"}
        </a>
      </div>
    );
  }
  return (
    <div className="buy" key={page}>
      {content()}
    </div>
  );
}
export function Expenses() {
  const { orders, state, cost } = useBuy();
  return (
    <div className="buy">
      <h2>Achats de fournitures</h2>
      {orders
        .filter((o) => o.purchase)
        .map((o) => {
          const st = state(o);
          return (
            <a
              className="surface buy-block"
              key={o.id}
              href={"#ecriture/" + o.id}
            >
              <b>
                {o.purchase!.supplier} · N° {o.reference}
              </b>
              <small>
                {o.payment
                  ? date(o.payment.at) +
                    " · Payé " +
                    cost(st.paid) +
                    " · Remboursé " +
                    cost(st.refunded)
                  : st.due
                    ? "À payer " + cost(st.due)
                    : "Rien à payer"}
              </small>
              <strong>Net {cost(st.net)}</strong>
            </a>
          );
        })}
      {!orders.some((o) => o.purchase) && <p>Aucun achat enregistré</p>}
    </div>
  );
}
