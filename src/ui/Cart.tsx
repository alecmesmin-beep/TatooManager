import { useState } from "react";
import { CirclePlus, Check, Pencil } from "lucide-react";
import { newId } from "../domain/entities";
import { packOf, plural, price, unit, type Product } from "../domain/catalog";
import { civil } from "../domain/lots";
import { invariant } from "../domain/ledger";
import { quote, units } from "../domain/purchasing";
import { Editor } from "./Product";
import {
  Amount,
  calculate,
  Coverage,
  decimal,
  equivalent,
  go,
  Heading,
  ProductPicker,
  ProductRow,
  stamp,
  useBuy,
  type Order,
  type Basket,
  type Line,
  type Supplier,
} from "./Buying";
import { VendorForm } from "./Vendors";

function draft(v: Supplier, lines: Line[] = [], o?: Order) {
  return {
    id: o?.id ?? newId(),
    supplierId: v.id,
    revision: o?.revision ?? 0,
    shippingCents: o?.shippingCents ?? v.shippingCents ?? 0,
    ...o?.draft,
    lines,
  };
}
export function Start({
  productId,
  vendorId,
  back,
}: {
  productId?: string;
  vendorId?: string;
  back: () => void;
}) {
  const { active, orders, product, api, write, busy, feedback } = useBuy();
  const p = product(productId ?? "");
  const [selected, pick] = useState(vendorId || p?.preferredSupplier || ""),
    [adding, add] = useState(false);
  const v = active.find((x) => x.id === selected);
  if (adding || !active.length)
    return (
      <VendorForm
        done={(id) => {
          pick(id);
          add(false);
        }}
        back={active.length ? () => add(false) : back}
      />
    );
  const link = (key: string) => "panier/" + key + (p ? "/" + p.id : "");
  return (
    <>
      <Heading back={back}>Nouvelle commande</Heading>
      {p && (
        <ProductRow p={p}>
          <Coverage p={p} />
        </ProductRow>
      )}
      <label>
        Fournisseur
        <select value={v?.id ?? ""} onChange={(e) => pick(e.target.value)}>
          <option value="">Choisir un fournisseur</option>
          {active.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ))}
        </select>
      </label>
      <button className="text-button" onClick={() => add(true)}>
        Créer un fournisseur
      </button>
      {v &&
        orders
          .filter((o) => o.draft && o.supplierId === v.id)
          .map((o) => (
            <a key={o.id} className="surface buy-row" href={"#" + link(o.id)}>
              Reprendre le brouillon · {o.draft?.lines.length} produit(s) ·{" "}
              {new Date(o.at).toLocaleString("fr-FR")}
            </a>
          ))}
      {feedback}
      <button
        className="gold cta"
        disabled={busy || !v}
        onClick={() => {
          if (v) {
            const d = draft(v);
            void write(
              () => api.saveDraft(d),
              () => go(link(d.id)),
            );
          }
        }}
      >
        Créer un panier
      </button>
    </>
  );
}
function Discount({ value }: { value?: Line["discount"] }) {
  return (
    <label>
      Remise
      <div className="buy-pair">
        <input
          name="discount"
          inputMode="decimal"
          aria-label="Valeur de remise"
          defaultValue={decimal(value?.value)}
          placeholder="0"
        />
        <select
          name="kind"
          aria-label="Type de remise"
          defaultValue={value?.kind ?? "bps"}
        >
          <option value="bps">%</option>
          <option value="amount">€</option>
        </select>
      </div>
    </label>
  );
}
const field = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
function discount(f: FormData): Line["discount"] {
  const value = price(field(f, "discount"));
  if (!value) return;
  const kind = field(f, "kind") === "bps" ? "bps" : "amount";
  invariant(kind === "amount" || value <= 10000, "Remise limitée à 100 %.");
  return { kind, value };
}
type Save = (b: Basket, shipping: number) => Promise<void>;
function EditLine({
  o,
  p,
  line,
  save,
  back,
}: {
  o: Order;
  p: Product;
  line?: Line;
  save: Save;
  back: () => void;
}) {
  const { supplier, run, busy, feedback, cost } = useBuy();
  const offers =
    supplier(o.supplierId).offers?.filter(
      (x) => x.productId === p.id && !x.archivedAt,
    ) ?? [];
  const [choice, choose] = useState(
    line ? (line.offerId ?? "") : (offers[0]?.id ?? ""),
  );
  const selected = offers.find((x) => x.id === choice);
  const pack = packOf(p);
  const [packs, set] = useState(String(line?.packs ?? 1)),
    [size, resize] = useState(
      String(line?.size ?? selected?.size ?? pack.size),
    );
  const original = line && choice === (line.offerId ?? "");
  const items = o.draft!.lines;
  const similar = items.filter(
    (l) => l.productId === p.id && l.id !== line?.id,
  );
  return (
    <>
      <Heading back={back}>Produit</Heading>
      <ProductRow p={p}>
        <Coverage p={p} />
      </ProductRow>
      {!!similar.length && (
        <p className="warm">
          Déjà au panier · {similar.reduce((a, l) => a + units(l), 0)} unités
        </p>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          void run(async () => {
            const l: Line = {
              id: line?.id ?? newId(),
              productId: p.id,
              pack: field(f, "pack"),
              size: Number(size),
              packs: Number(packs),
              offerId: selected?.id,
              price: price(field(f, "price")),
              discount: discount(f),
            };
            invariant(
              !choice || choice === "one" || selected,
              "Sélectionnez une offre active.",
            );
            invariant(
              !selected || l.size === selected.size,
              "Pour changer la taille, choisissez un conditionnement libre.",
            );
            invariant(
              l.pack &&
                Number.isSafeInteger(l.packs * l.size) &&
                l.size > 0 &&
                l.packs > 0,
              "Indiquez un conditionnement et une quantité positive.",
            );
            if (l.price !== undefined) quote({ lines: [l] }, 0);
            const same = similar.find(
              (x) =>
                x.size === l.size &&
                x.pack === l.pack &&
                x.price === l.price &&
                x.offerId === l.offerId &&
                !x.discount &&
                !l.discount,
            );
            let lines = line
              ? items.map((x) => (x.id === line.id ? l : x))
              : [...items, l];
            if (
              same &&
              confirm(
                "Regrouper les lignes identiques ? Annuler conserve deux lignes.",
              )
            )
              lines = lines
                .filter((x) => x.id !== l.id)
                .map((x) =>
                  x === same ? { ...x, packs: x.packs + l.packs } : x,
                );
            await save({ ...o.draft!, lines }, o.shippingCents);
            back();
          });
        }}
      >
        <label>
          Offre
          <select
            value={choice}
            onChange={(e) => {
              const key = e.target.value;
              choose(key);
              resize(
                String(
                  key === "one"
                    ? 1
                    : (offers.find((x) => x.id === key)?.size ?? pack.size),
                ),
              );
            }}
          >
            <option value="">Conditionnement libre</option>
            <option value="one">À l’unité</option>
            {choice && !selected && choice !== "one" && (
              <option value={choice}>Offre archivée · à remplacer</option>
            )}
            {offers.map((x) => (
              <option key={x.id} value={x.id}>
                {x.reference} · {x.pack} × {x.size} · {cost(x.price)}
              </option>
            ))}
          </select>
        </label>
        <div key={choice}>
          <label>
            Conditionnement
            <input
              required
              name="pack"
              defaultValue={
                original
                  ? line.pack
                  : (selected?.pack ?? (choice === "one" ? unit(p) : pack.name))
              }
            />
          </label>
          <label>
            Unités par conditionnement
            <input
              inputMode="numeric"
              pattern="[0-9]+"
              required
              value={size}
              readOnly={!!selected || choice === "one"}
              onChange={(e) => resize(e.target.value)}
            />
          </label>
          <label>
            Prix appliqué (€)
            <input
              name="price"
              inputMode="decimal"
              placeholder="Inconnu"
              defaultValue={decimal(
                original
                  ? line.price
                  : selected
                    ? selected.price
                    : choice === "one"
                      ? undefined
                      : pack.cents,
              )}
            />
          </label>
        </div>
        <div className="buy-pair">
          Quantité
          <Amount label="Quantité" min={1} value={packs} onChange={set} />
        </div>
        <b>{equivalent(p, Number(packs) * Number(size))}</b>
        <Discount value={line?.discount} />
        {feedback}
        <button disabled={busy} className="gold cta">
          {line ? "Enregistrer la ligne" : "Ajouter au panier"}
        </button>
      </form>
      {line && (
        <button
          className="cancel"
          disabled={busy}
          onClick={() =>
            run(async () => {
              await save(
                { ...o.draft!, lines: items.filter((x) => x.id !== line.id) },
                o.shippingCents,
              );
              back();
            })
          }
        >
          Retirer la ligne
        </button>
      )}
    </>
  );
}
function Review({ o, back }: { o: Order; back: () => void }) {
  const { product, cost, busy, feedback, api, write, supplier } = useBuy();
  const [paid, set] = useState(false),
    [intent] = useState(newId);
  const q = quote(o.draft!, o.shippingCents);
  return (
    <>
      <Heading back={back}>Confirmation</Heading>
      <p>
        Enregistrez uniquement un achat déjà passé chez{" "}
        {supplier(o.supplierId).name}. Rien ne sera envoyé.
      </p>
      {q.equalFreight && (
        <p>Port réparti à parts égales entre les lignes gratuites.</p>
      )}
      <div className="surface">
        {o.draft!.lines.map((l, i) => {
          const c = q.costs[i];
          return (
            <ProductRow key={l.id} p={product(l.productId)}>
              <small>
                {equivalent(product(l.productId), units(l))} ·{" "}
                {cost(c.delivered / units(l), 5)} par unité
              </small>
              <small>
                Net {cost(c.net)} + port {cost(c.shipping)} ={" "}
                {cost(c.delivered)}
              </small>
            </ProductRow>
          );
        })}
      </div>
      <h2>Total · {cost(q.total)}</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          void write(
            () =>
              api.confirm({
                id: o.id,
                at: stamp(field(f, "at")),
                revision: o.revision!,
                reference: field(f, "ref"),
                intent,
                payment: paid
                  ? {
                      id: intent,
                      amountCents: q.total,
                      at: stamp(field(f, "paid")),
                    }
                  : undefined,
              }),
            () => go("detail/" + o.id),
          );
        }}
      >
        <label>
          Numéro de commande
          <input required name="ref" />
        </label>
        <label>
          Date de commande
          <input type="date" name="at" defaultValue={civil()} required />
        </label>
        {q.total ? (
          <>
            <label>
              Règlement
              <select
                value={paid ? "paid" : "due"}
                onChange={(e) => set(e.target.value === "paid")}
              >
                <option value="due">À payer</option>
                <option value="paid">Déjà payée</option>
              </select>
            </label>
            {paid && (
              <label>
                Date du paiement
                <input
                  type="date"
                  name="paid"
                  defaultValue={civil()}
                  required
                />
              </label>
            )}
          </>
        ) : (
          <p>Rien à payer</p>
        )}
        {feedback}
        <button className="gold cta" disabled={busy}>
          Valider la commande
        </button>
      </form>
    </>
  );
}
export function Cart({
  o,
  initial,
  back,
}: {
  o: Order;
  initial?: string;
  back: () => void;
}) {
  const ctx = useBuy();
  const { api, supplier, product, cost, feedback, run, busy } = ctx;
  const [screen, navigate] = useState(initial ? "line" : "cart");
  const [pid, pick] = useState(initial ?? ""),
    [line, edit] = useState<Line>();
  const v = supplier(o.supplierId),
    b = o.draft!,
    q = calculate(b, o.shippingCents);
  const save: Save = async (next, shippingCents) => {
    await api.saveDraft({ ...draft(v, next.lines, o), ...next, shippingCents });
    await ctx.refresh();
  };
  const close = () => {
    navigate("cart");
    if (initial) location.replace("#panier/" + o.id);
    window.scrollTo(0, 0);
  };
  const add = (id: string) => {
    pick(id);
    edit(undefined);
    navigate("line");
    window.scrollTo(0, 0);
  };
  const move = (id: string) =>
    ctx.write(() => api.changeSupplier(o.id, o.revision!, id), close);
  if (screen === "supplier")
    return (
      <>
        <Heading back={close}>Fournisseur</Heading>
        <p>
          Changer de fournisseur conserve les lignes, les prix saisis et les
          frais. Les offres précédentes seront détachées.
        </p>
        <a className="text-button" href={"#fournisseur/" + v.id}>
          Consulter {v.name}
        </a>
        {ctx.active
          .filter((x) => x.id !== v.id)
          .map((x) => (
            <button
              key={x.id}
              className="surface buy-row"
              disabled={busy}
              onClick={() => move(x.id)}
            >
              Choisir {x.name}
            </button>
          ))}
        {feedback}
        <button className="text-button" onClick={() => navigate("newVendor")}>
          Créer un fournisseur
        </button>
      </>
    );
  if (screen === "newVendor")
    return (
      <>
        <VendorForm
          back={() => navigate("supplier")}
          done={(id) => {
            navigate("supplier");
            void move(id);
          }}
        />
        {feedback}
      </>
    );
  if (screen === "review") return <Review o={o} back={close} />;
  if (screen === "create" || screen === "copy")
    return (
      <div className="catalog">
        <Editor
          {...ctx}
          original={screen === "copy" ? product(pid) : undefined}
          copy={screen === "copy"}
          back={() => navigate("search")}
          done={add}
        />
      </div>
    );
  if (screen === "search")
    return (
      <>
        <Heading back={close}>Ajouter un produit</Heading>
        <button className="text-button" onClick={() => navigate("create")}>
          Créer un produit
        </button>
        <ProductPicker
          onPick={(p) => add(p.id)}
          extra={(p) => (
            <button
              className="text-button"
              onClick={() => {
                pick(p.id);
                navigate("copy");
              }}
            >
              Dupliquer {p.reference}
            </button>
          )}
        />
      </>
    );
  if (screen === "line" && product(pid))
    return (
      <EditLine p={product(pid)} o={o} line={line} save={save} back={close} />
    );
  if (screen === "prices")
    return (
      <>
        <Heading back={close}>Remise et livraison</Heading>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            void run(async () => {
              const next = {
                ...b,
                discount: discount(f),
                expected: field(f, "expected") || undefined,
              };
              const shipping = price(field(f, "port")) ?? 0;
              if (b.lines.length && b.lines.every((l) => l.price !== undefined))
                quote(next, shipping);
              await save(next, shipping);
              close();
            });
          }}
        >
          <Discount value={b.discount} />
          <label>
            Livraison (€)
            <input
              name="port"
              inputMode="decimal"
              defaultValue={decimal(o.shippingCents)}
            />
          </label>
          <label>
            Livraison prévue (facultative)
            <input type="date" name="expected" defaultValue={b.expected} />
          </label>
          {feedback}
          <button className="gold cta" disabled={busy}>
            Enregistrer les frais
          </button>
        </form>
      </>
    );
  const stale =
    !!v.archivedAt ||
    b.lines.some(
      (l) =>
        (l.offerId &&
          !v.offers?.some((x) => x.id === l.offerId && !x.archivedAt)) ||
        product(l.productId).archivedAt,
    );
  return (
    <>
      <Heading back={back}>Nouvelle commande</Heading>
      <div className="buy-pair">
        <b>Fournisseur</b>
        <button
          onClick={() => navigate("supplier")}
          className="surface buy-vendor"
        >
          {v.name}
          <span>⌄</span>
        </button>
      </div>
      <div className="surface">
        {b.lines.map((l) => {
          const p = product(l.productId);
          return (
            <ProductRow
              key={l.id}
              p={p}
              click={() => {
                edit(l);
                pick(p.id);
                navigate("line");
              }}
              tail={
                <strong>
                  {cost(l.price === undefined ? undefined : l.price * l.packs)}
                </strong>
              }
            >
              <small>
                {l.packs} {plural(l.pack, l.packs)}
                {l.size > 1
                  ? " de " + l.size
                  : p.capacity
                    ? " de " + p.capacity + " ml"
                    : ""}
              </small>
              {l.discount && (
                <small>
                  Remise {decimal(l.discount.value)}{" "}
                  {l.discount.kind === "bps" ? "%" : "€"}
                </small>
              )}
            </ProductRow>
          );
        })}
        <button
          className="text-button"
          onClick={() => {
            navigate("search");
            window.scrollTo(0, 0);
          }}
        >
          <CirclePlus /> Ajouter un produit
        </button>
      </div>
      <button
        className="surface buy-block"
        aria-label="Modifier la remise et la livraison"
        onClick={() => navigate("prices")}
      >
        <span>
          Sous-total{" "}
          <b>{cost(q ? q.total + q.discount - o.shippingCents : undefined)}</b>
        </span>
        <span>
          Remise{" "}
          {b.discount?.kind === "bps"
            ? "(" + b.discount.value / 100 + " %)"
            : ""}
          <b>−{cost(q?.discount)}</b>
        </span>
        <span>
          Livraison <Pencil size={16} />
          <b>{cost(o.shippingCents)}</b>
        </span>
        {b.expected && <small>Prévue le {b.expected}</small>}
        <strong className="buy-total">
          Total <b>{cost(q?.total)}</b>
        </strong>
      </button>
      {stale && (
        <p role="alert">
          Offre ou produit archivé. Modifiez la ligne concernée.
        </p>
      )}
      {!q && !!b.lines.length && (
        <p role="alert">
          Vérifiez les prix manquants et les remises excessives.
        </p>
      )}
      <button
        className="gold cta"
        disabled={!q || busy || stale}
        onClick={() => {
          navigate("review");
          window.scrollTo(0, 0);
        }}
      >
        Confirmer la commande
      </button>
      <small className="buy-saved">
        <Check size={16} /> Brouillon enregistré
      </small>
      {feedback}
      <button
        className="cancel"
        onClick={() =>
          confirm("Abandonner ce brouillon ?") &&
          ctx.write(() => api.abandon(o.id, o.revision!), back)
        }
      >
        Abandonner le brouillon
      </button>
    </>
  );
}

export function Split({ rows }: { rows: { p: Product; n: number }[] }) {
  const { active, api, write, busy, feedback, orders } = useBuy();
  const [choices, set] = useState<Record<string, string>>({});
  const chosen = (p: Product) =>
    choices[p.id] ??
    active.find(
      (v) =>
        v.id === p.preferredSupplier &&
        v.offers?.some((x) => !x.archivedAt && x.productId === p.id),
    )?.id ??
    "";
  return (
    <div className="buy">
      <h2>Répartir par fournisseur</h2>
      {rows.map(({ p, n }) => (
        <label key={p.id}>
          {p.name} · {n} × {packOf(p).size}
          <Coverage p={p} />
          <select
            value={chosen(p)}
            onChange={(e) => set({ ...choices, [p.id]: e.target.value })}
          >
            <option value="">Affecter un fournisseur</option>
            {active.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>
        </label>
      ))}
      {!active.length && <a href="#vendeur">Créer un fournisseur</a>}
      {feedback}
      <button
        className="gold cta"
        disabled={busy || rows.some((r) => !chosen(r.p))}
        onClick={() => {
          const group = active.flatMap((v) => {
            const lines = rows
              .filter((x) => chosen(x.p) === v.id)
              .map(({ p, n }) => {
                const pack = packOf(p);
                const offer = v.offers?.find(
                  (x) =>
                    !x.archivedAt &&
                    x.productId === p.id &&
                    x.size === pack.size,
                );
                return {
                  id: newId(),
                  productId: p.id,
                  packs: n,
                  pack: offer?.pack ?? pack.name,
                  size: pack.size,
                  offerId: offer?.id,
                  price: offer ? offer.price : pack.cents,
                };
              });
            if (!lines.length) return [];
            const existing = orders.find(
              (o) => o.supplierId === v.id && o.draft,
            );
            const reuse =
              existing &&
              confirm(
                "Reprendre le brouillon de " +
                  v.name +
                  " ? Annuler prépare un autre panier.",
              );
            const all = reuse ? [...existing.draft!.lines] : [];
            for (const l of lines) {
              const same = all.find(
                (x) =>
                  x.productId === l.productId &&
                  x.size === l.size &&
                  x.price === l.price &&
                  x.offerId === l.offerId &&
                  !x.discount &&
                  x.pack === l.pack,
              );
              if (
                same &&
                confirm("Regrouper les lignes identiques de " + v.name + " ?")
              )
                all[all.indexOf(same)] = {
                  ...same,
                  packs: same.packs + l.packs,
                };
              else all.push(l);
            }
            return [draft(v, all, reuse ? existing : undefined)];
          });
          if (
            confirm(
              "Enregistrer " +
                group.length +
                " panier(s) sans passer commande ?",
            )
          )
            void write(
              () => api.saveGroup(group),
              () => go("commandes/DRAFT"),
            );
        }}
      >
        Confirmer la répartition
      </button>
    </div>
  );
}
