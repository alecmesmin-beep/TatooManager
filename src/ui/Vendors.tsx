import { useState } from "react";
import { Star, Store, Pencil, ChevronDown } from "lucide-react";
import { compareOffers } from "../domain/purchasing";
import { newId } from "../domain/entities";
import { price, packOf, unit } from "../domain/catalog";
import { ink } from "../domain/lots";
import {
  decimal,
  go,
  Heading,
  ProductRow,
  Tabs,
  useBuy,
  type Supplier,
  type Offer,
} from "./Buying";
import { Card } from "./Orders";

export function VendorForm({
  original: v,
  done,
  back,
}: {
  original?: Supplier;
  done: (id: string) => void;
  back: () => void;
}) {
  const { write, busy, api, feedback, repo, orders, state } = useBuy();
  const pending = orders.filter(
    (o) => o.supplierId === v?.id && state(o).lines.some((l) => l.remaining),
  );
  return (
    <>
      <Heading back={back}>{v ? "Modifier" : "Nouveau fournisseur"}</Heading>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const id = v?.id ?? newId();
          const field = (k: string) =>
            String(f.get(k) ?? "").trim() || undefined;
          void write(
            () =>
              api.saveSupplier({
                id,
                name: field("name") ?? "",
                email: field("email"),
                website: field("website"),
                address: field("address"),
                phone: field("phone"),
                contact: field("contact"),
                terms: field("terms"),
                notes: field("notes"),
                shippingCents: price(field("port") ?? ""),
              }),
            () => done(id),
          );
        }}
      >
        {(
          [
            ["name", "Nom"],
            ["website", "Site"],
            ["contact", "Contact"],
            ["email", "Courriel"],
            ["phone", "Téléphone"],
            ["address", "Adresse"],
            ["terms", "Conditions"],
            ["notes", "Notes"],
          ] as const
        ).map(([k, label]) => (
          <label key={k}>
            {label}
            <input
              required={k === "name"}
              type={k === "email" ? "email" : "text"}
              defaultValue={v?.[k]}
              name={k}
            />
          </label>
        ))}
        <label>
          Livraison habituelle (€)
          <input
            inputMode="decimal"
            name="port"
            defaultValue={decimal(v?.shippingCents)}
          />
        </label>
        {feedback}
        <button className="gold cta" disabled={busy}>
          Enregistrer le fournisseur
        </button>
      </form>
      {v &&
        (pending.length ? (
          <>
            <p>Archivage bloqué · reliquats en cours</p>
            {pending.map((o) => (
              <Card key={o.id} o={o} />
            ))}
          </>
        ) : (
          <button
            className="cancel"
            onClick={() =>
              confirm("Archiver ce fournisseur ?") &&
              write(
                () => repo.catalog.archive("suppliers", v.id),
                () => go("fournisseurs"),
              )
            }
          >
            Archiver le fournisseur
          </button>
        ))}
    </>
  );
}
function OfferForm({
  v,
  initial,
  close,
}: {
  v: Supplier;
  initial?: Offer;
  close: () => void;
}) {
  const { data, api, busy, feedback, write } = useBuy();
  const [id, pick] = useState(initial?.productId ?? data.products[0]?.id);
  const p = data.products.find((p) => p.id === id);
  if (!p) return <p>Créez un produit dans Stocks.</p>;
  const pack = packOf(p);
  return (
    <form
      className="surface buy-block"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        void write(
          () =>
            api.addOffer(
              v.id,
              {
                id: newId(),
                productId: id,
                pack: String(fd.get("pack")),
                size: Number(fd.get("size")),
                price: price(String(fd.get("price"))),
                reference: String(fd.get("ref")),
                at: new Date().toISOString(),
              },
              initial?.id,
            ),
          close,
        );
      }}
    >
      <label>
        Produit
        <select
          value={id}
          disabled={!!initial}
          onChange={(e) => pick(e.target.value)}
        >
          {data.products.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name} · {x.reference}
            </option>
          ))}
        </select>
      </label>
      <div key={id}>
        <label>
          Référence fournisseur
          <input
            name="ref"
            required
            defaultValue={initial?.reference ?? p.reference}
          />
        </label>
        <label>
          Conditionnement
          <input
            name="pack"
            required
            defaultValue={initial?.pack ?? pack.name}
          />
        </label>
        <label>
          Unités par conditionnement
          <input
            inputMode="numeric"
            pattern="[0-9]+"
            required
            name="size"
            defaultValue={initial?.size ?? pack.size}
          />
        </label>
        <label>
          Prix de référence (€)
          <input
            inputMode="decimal"
            name="price"
            placeholder="Inconnu"
            defaultValue={decimal(initial?.price)}
          />
        </label>
      </div>
      {feedback}
      <button className="gold cta" disabled={busy}>
        Enregistrer l’offre
      </button>
      <button type="button" className="cancel" onClick={close}>
        Annuler
      </button>
    </form>
  );
}
export function Compare({
  id,
  onSelect,
}: {
  id: string;
  onSelect?: () => void;
}) {
  const { s, product, cost, api, write, feedback } = useBuy();
  const p = product(id),
    cat = s.categories.find((c) => c.id === p.categoryId)!;
  const list = compareOffers(p, cat, s.suppliers);
  return (
    <>
      <h2 className="buy-serif">Comparer les tarifs</h2>
      <div className="surface">
        <ProductRow
          p={p}
          click={onSelect}
          tail={onSelect ? <ChevronDown /> : null}
        >
          <small>Prix par {ink(cat) ? "ml" : unit(p)} hors livraison</small>
        </ProductRow>
      </div>
      <div className="surface">
        {list.map(({ supplier: v, offer: o, preferred, best, ratio }) => (
          <div className="buy-row" key={v.id + o.id}>
            <button
              aria-pressed={preferred}
              aria-label={"Favori " + v.name}
              onClick={() =>
                write(() => api.prefer(p.id, preferred ? undefined : v.id))
              }
            >
              {preferred ? <Star fill="currentColor" /> : <Star />}
            </button>
            <a className="buy-grow" href={"#fournisseur/" + v.id}>
              <b>{v.name}</b>
              <small>
                {cost(o.price)} · {o.pack} de {o.size}
              </small>
            </a>
            <strong className={best ? "green" : ""}>
              {cost(
                ratio
                  ? Number(ratio.numerator) / Number(ratio.denominator)
                  : undefined,
                5,
              )}
              {best && <small>Meilleur prix</small>}
            </strong>
          </div>
        ))}
        {!list.length && <p className="buy-block">Aucun tarif actif</p>}
      </div>
      {feedback}
    </>
  );
}
export function SupplierView({ v, back }: { v: Supplier; back: () => void }) {
  const { orders, product, write, api, feedback, cost } = useBuy();
  const [tab, set] = useState("Produits"),
    [editing, edit] = useState<Offer | true>(),
    [selection, pick] = useState(""),
    [choosing, toggle] = useState(false);
  const offers = v.offers ?? [];
  const ids = [
    ...new Set(offers.filter((x) => !x.archivedAt).map((x) => x.productId)),
  ];
  if (editing)
    return (
      <>
        <Heading back={() => edit(undefined)}>Tarif fournisseur</Heading>
        <OfferForm
          v={v}
          initial={editing === true ? undefined : editing}
          close={() => edit(undefined)}
        />
      </>
    );
  return (
    <>
      <Heading
        back={back}
        action={
          !v.archivedAt && (
            <a aria-label="Modifier le fournisseur" href={"#vendeur/" + v.id}>
              <Pencil />
            </a>
          )
        }
      >
        Fournisseur
      </Heading>
      <div className="surface buy-row">
        <span className="buy-logo">
          <Store />
        </span>
        <div>
          <h2>{v.name}</h2>
          <small>{v.website}</small>
          <small>{v.email}</small>
          {v.archivedAt && "Archivé"}
        </div>
      </div>
      <Tabs
        values={["Produits", "Commandes", "Notes"]}
        current={tab}
        onChange={set}
      />
      {tab === "Produits" ? (
        <>
          {choosing && (
            <select
              aria-label="Comparer un produit"
              value={selection || ids[0]}
              onChange={(e) => {
                pick(e.target.value);
                toggle(false);
              }}
            >
              {ids.map((id) => (
                <option value={id} key={id}>
                  {product(id).name}
                </option>
              ))}
            </select>
          )}
          {!!ids.length && (
            <Compare
              id={ids.includes(selection) ? selection : ids[0]}
              onSelect={() => toggle(!choosing)}
            />
          )}
          {!v.archivedAt && (
            <>
              <a className="gold cta" href={"#nouvelle//" + v.id}>
                ＋ Nouvelle commande
              </a>
              <button className="text-button" onClick={() => edit(true)}>
                Ajouter une offre
              </button>
            </>
          )}
          <h2>Tarifs et historique</h2>
          {offers.map((o) => (
            <div className="surface buy-block" key={o.id}>
              <b>
                {product(o.productId).name} · {o.reference}
              </b>
              <small>
                {new Date(o.at).toLocaleDateString("fr-FR")} · {o.pack} ×{" "}
                {o.size} · {cost(o.price)}
              </small>
              {o.archivedAt || v.archivedAt ? (
                "Archivé"
              ) : (
                <div className="buy-pair">
                  <button onClick={() => edit(o)}>Modifier le tarif</button>
                  <button
                    onClick={() =>
                      confirm("Archiver cette offre ?") &&
                      write(() => api.archiveOffer(v.id, o.id))
                    }
                  >
                    Archiver
                  </button>
                </div>
              )}
            </div>
          ))}
          {feedback}
          {feedback && (
            <button onClick={() => set("Commandes")}>
              Consulter les commandes
            </button>
          )}
        </>
      ) : tab === "Commandes" ? (
        orders
          .filter((o) => o.supplierId === v.id)
          .map((o) => <Card key={o.id} o={o} />)
      ) : (
        <div className="surface buy-block">
          {[v.contact, v.phone, v.address, v.terms, v.notes].map(
            (x, i) => x && <p key={i}>{x}</p>,
          )}
          Livraison habituelle · {cost(v.shippingCents)}
        </div>
      )}
    </>
  );
}
