import { useState } from "react";
import { Package } from "lucide-react";
import { newId } from "../domain/entities";
import { civil, printed, tracked } from "../domain/lots";
import { price, plural } from "../domain/catalog";
import { invariant } from "../domain/ledger";
import {
  Amount,
  date,
  decimal,
  equivalent,
  go,
  Heading,
  labels,
  ProductRow,
  stamp,
  useBuy,
  type Order,
} from "./Buying";

export function Details({
  o,
  finance,
  back,
}: {
  o: Order;
  finance: boolean;
  back: () => void;
}) {
  const { s, supplier, cost, state, product, api, write, busy, feedback } =
    useBuy();
  const st = state(o);
  const [action, set] = useState(""),
    [intent, renew] = useState(newId);
  const open = st.lines.some((l) => l.remaining);
  const title =
    action === "pay"
      ? "Enregistrer le paiement"
      : action === "refund"
        ? "Enregistrer le remboursement"
        : "Clôturer le reliquat";
  const bills = s.receipts.filter((r) =>
    s.receiptLines.some(
      (x) =>
        x.receiptId === r.id && st.lines.some((l) => l.id === x.orderLineId),
    ),
  );
  return (
    <>
      <Heading back={back}>{finance ? "Dépense" : "Commande"}</Heading>
      <h2>
        {o.purchase?.supplier ?? supplier(o.supplierId).name} · N° {o.reference}
      </h2>
      <small>
        {date(o.at)} · {labels[st.status]}{" "}
        {o.purchase?.expected && " · Prévue le " + o.purchase.expected}
      </small>
      {finance && <h2>Achats de fournitures</h2>}
      {open && !finance && (
        <a href={"#livraison/" + o.id} className="gold cta">
          Réceptionner
        </a>
      )}
      {o.purchase ? (
        <div className="surface buy-block">
          <span>
            Remises{" "}
            <b>
              {cost(
                st.lines.reduce(
                  (a, l) =>
                    a +
                    l.frozen!.cost.lineDiscount +
                    l.frozen!.cost.globalDiscount,
                  0,
                ),
              )}
            </b>
          </span>
          <span>
            Livraison <b>{cost(o.shippingCents)}</b>
          </span>
          <span>
            Total <b>{cost(o.purchase.total)}</b>
          </span>
          <span>
            Valeur reçue <b>{cost(st.receivedValue)}</b>
          </span>
          <span>
            Part non reçue <b>{cost(st.unreceived)}</b>
          </span>
          {o.payment ? (
            <>
              <span>
                Payé le {date(o.payment.at)} <b>{cost(st.paid)}</b>
              </span>
              {o.refunds?.map((x) => (
                <span key={x.id}>
                  Remboursé le {date(x.at)} {x.reason}
                  <b>{cost(x.amountCents)}</b>
                </span>
              ))}
              <strong className="buy-total">
                Net <b>{cost(st.net)}</b>
              </strong>
              {st.variance !== undefined && (
                <span>
                  Écart <b>{cost(st.variance)}</b>
                </span>
              )}
            </>
          ) : (
            <strong>
              {st.due ? "À payer · " + cost(st.due) : "Rien à payer"}
            </strong>
          )}
        </div>
      ) : (
        <p>
          Commande historique · stock valorisé hors port. Paiement non déduit de
          l’historique.
        </p>
      )}
      {finance ? (
        <a className="text-button" href={"#detail/" + o.id}>
          Voir la commande
        </a>
      ) : (
        <>
          {!action && o.purchase && (
            <>
              {o.payment ? (
                <>
                  <a className="text-button" href={"#ecriture/" + o.id}>
                    Voir dans Finances
                  </a>
                  {st.net > 0 && (
                    <button className="cancel" onClick={() => set("refund")}>
                      Remboursement reçu
                    </button>
                  )}
                </>
              ) : (
                !!st.due && (
                  <button className="text-button" onClick={() => set("pay")}>
                    Marquer comme payée
                  </button>
                )
              )}
              {open && (
                <div className="buy-pair">
                  <button onClick={back}>Attendre le complément</button>
                  <button onClick={() => set("close")}>
                    Clôturer le reliquat
                  </button>
                </div>
              )}
            </>
          )}
          {action && (
            <form
              className="surface buy-block"
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                void write(
                  async () => {
                    const at = stamp(String(fd.get("at"))),
                      reason =
                        String(fd.get("reason") ?? "").trim() || undefined;
                    if (action === "close") {
                      await api.close(o.id, { id: intent, at, reason });
                      return;
                    }
                    const amountCents = price(String(fd.get("amount")));
                    invariant(amountCents, "Indiquez un montant positif.");
                    await api[action === "pay" ? "pay" : "refund"](o.id, {
                      id: intent,
                      at,
                      amountCents,
                      reason,
                    });
                  },
                  () => {
                    renew(newId());
                    set("");
                  },
                );
              }}
            >
              <h2>{title}</h2>
              {action === "close" ? (
                <>
                  <p>
                    Annuler {cost(st.unreceived)} sans remboursement
                    automatique.
                  </p>
                  {st.lines
                    .filter((l) => l.remaining)
                    .map((l) => (
                      <p key={l.id}>
                        {l.frozen?.name} · {l.remaining} unités
                      </p>
                    ))}
                </>
              ) : (
                <label>
                  Montant réel (€)
                  <input
                    name="amount"
                    required
                    inputMode="decimal"
                    defaultValue={decimal(
                      action === "pay" ? st.due : Math.max(0, st.variance ?? 0),
                    )}
                  />
                </label>
              )}
              <label>
                Date effective
                <input name="at" type="date" defaultValue={civil()} required />
              </label>
              <label>
                Motif facultatif
                <input name="reason" />
              </label>
              {feedback}
              <button className="gold cta" disabled={busy}>
                {title}
              </button>
              <button type="button" className="cancel" onClick={() => set("")}>
                Annuler
              </button>
            </form>
          )}
        </>
      )}
      {o.closure && (
        <p>
          Clôture du {date(o.closure.at)} · {o.closure.reason}
        </p>
      )}
      <h2>Produits</h2>
      <div className="surface">
        {st.lines.map((l) => {
          const p = product(l.productId),
            f = l.frozen;
          return (
            <ProductRow key={l.id} p={p} click={() => go("fiche/" + p.id)}>
              <small>
                {f && f.name !== p.name && f.name + " · "}
                {f?.reference ?? p.reference} · {equivalent(p, l.quantity)}
              </small>
              <small>
                Reçu {l.received} · Reste {l.remaining} · Annulé {l.cancelled}
              </small>
              {f ? (
                <>
                  <small>
                    Référence {cost(f.base)} · Appliqué {cost(f.price)} /{" "}
                    {f.pack} de {f.size}
                  </small>
                  <small>
                    Net {cost(f.cost.net)} + port {cost(f.cost.shipping)} ·{" "}
                    {cost(f.cost.delivered / l.quantity, 5)} par unité
                  </small>
                </>
              ) : (
                <small>{cost(l.unitPriceCents)} par unité</small>
              )}
            </ProductRow>
          );
        })}
      </div>
      {bills.map((b) => (
        <details key={b.id} className="surface buy-block">
          <summary>
            Bon {b.reference === b.id ? "interne" : b.reference} · {date(b.at)}
          </summary>
          {s.receiptLines
            .filter(
              (r) =>
                r.receiptId === b.id &&
                st.lines.some((l) => l.id === r.orderLineId),
            )
            .map((r) => {
              const lot = s.lots.find((l) => l.id === r.lotId)!;
              return (
                <p key={r.id}>
                  {product(lot.productId).name} · {lot.number} · +{r.quantity} ·{" "}
                  {cost(r.valueCents ?? r.unitPriceCents! * r.quantity)}
                </p>
              );
            })}
          <a className="text-button" href={"#bon/" + b.id + "/" + o.id}>
            Voir le journal
          </a>
        </details>
      ))}
    </>
  );
}
type Part = { id: string; n: string; number: string; expiresOn: string };
const empty = (): Part => ({ id: newId(), n: "0", number: "", expiresOn: "" });
export function Receive({
  orders,
  back,
}: {
  orders: Order[];
  back: () => void;
}) {
  const { s, state, product, supplier, feedback, api, write, busy } = useBuy();
  const [intent] = useState(newId);
  const [lines] = useState(() =>
    orders.flatMap((o) =>
      state(o).lines.map((l) => ({
        ...l,
        ref: o.reference,
        p: product(l.productId),
      })),
    ),
  );
  const [rows, set] = useState(() =>
    lines.map((l) => {
      const size = l.frozen?.size ?? 1;
      return { size: l.remaining % size ? 1 : size, parts: [empty()] };
    }),
  );
  const [all, toggle] = useState(false);
  const values = rows.map(({ size, parts }) =>
    parts.reduce((a, x) => a + Number(x.n) * size, 0),
  );
  const remaining = lines.map((l, i) => l.remaining - values[i]);
  const complete = lines.filter(
    (l, i) => l.received + values[i] === l.quantity,
  ).length;
  const any = values.some((n) => n > 0);
  const invalid =
    remaining.some((n) => n < 0) ||
    values.some((n) => !Number.isSafeInteger(n)) ||
    rows.some((r) => r.parts.some((x) => x.n === ""));
  const fraction =
    lines.reduce((a, l, i) => a + (l.received + values[i]) / l.quantity, 0) /
    lines.length;
  const supplierId = orders[0].supplierId;
  return (
    <>
      <Heading back={back}>Réception</Heading>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          void write(
            async () => {
              invariant(!invalid && any, "Vérifiez les quantités reçues.");
              await api.receive({
                id: intent,
                supplierId,
                reference: String(fd.get("ref")).trim() || undefined,
                at: stamp(String(fd.get("at"))),
                lines: rows.flatMap(({ size, parts }, i) =>
                  parts
                    .filter((x) => Number(x.n))
                    .map((x) => ({
                      id: x.id,
                      orderLineId: lines[i].id,
                      expectedReceived: lines[i].received,
                      quantity: Number(x.n) * size,
                      number: x.number.trim() || undefined,
                      expiresOn: x.expiresOn || undefined,
                    })),
                ),
              });
            },
            () =>
              go(orders.length === 1 ? "detail/" + orders[0].id : "commandes"),
          );
        }}
      >
        <div className="buy-pair">
          <div>
            <h2>{supplier(supplierId).name}</h2>
            {orders.map((o) => (
              <small key={o.id}>
                N° {o.reference} · {date(o.at)}
              </small>
            ))}
          </div>
          <label className="buy-check">
            <input
              type="checkbox"
              checked={all}
              onChange={(e) => {
                const checked = e.target.checked;
                toggle(checked);
                set(
                  rows.map((r, i) => ({
                    ...r,
                    parts: r.parts.map((x, j) => ({
                      ...x,
                      n:
                        checked && !j
                          ? String(lines[i].remaining / r.size)
                          : "0",
                    })),
                  })),
                );
              }}
            />
            Tout réceptionner
          </label>
        </div>
        <details className="buy-bill">
          <summary>Bon de livraison · date et numéro</summary>
          <label>
            Date du bon
            <input name="at" type="date" defaultValue={civil()} required />
          </label>
          <label>
            Numéro de bon
            <input name="ref" placeholder="Interne si vide" />
          </label>
        </details>
        <div className="surface">
          {lines.map((l, i) => {
            if (!l.remaining) return null;
            const { size, parts } = rows[i],
              p = l.p;
            const required =
              !l.frozen ||
              tracked(s.categories.find((c) => c.id === p.categoryId));
            const update = (next: (typeof rows)[number]) => {
              toggle(false);
              set(rows.map((r, k) => (k === i ? next : r)));
            };
            const change = (j: number, patch: Partial<Part>) =>
              update({
                size,
                parts: parts.map((x, k) => (k === j ? { ...x, ...patch } : x)),
              });
            const name =
              size === 1 ? (p.customUnit ?? "unité") : l.frozen!.pack;
            return (
              <div key={l.id} className="buy-delivery">
                {orders.length > 1 && <b>N° {l.ref}</b>}
                {parts.map((x, j) => {
                  const existing = s.lots.find(
                    (a) => a.productId === p.id && a.number === x.number.trim(),
                  );
                  const expires = x.expiresOn || existing?.expiresOn;
                  return (
                    <div key={x.id}>
                      <ProductRow
                        p={p}
                        tail={
                          <Amount
                            label={p.name + " · " + (j + 1)}
                            value={x.n}
                            onChange={(n) => change(j, { n })}
                          />
                        }
                      >
                        <small>
                          {Number(x.n)} {plural(name, Number(x.n))}
                          {size > 1 ? " de " + size : ""}
                          {p.capacity ? " · " + p.capacity + " ml" : ""}
                        </small>
                      </ProductRow>
                      {(required ||
                        x.number ||
                        parts.length > 1 ||
                        x.expiresOn) &&
                        Number(x.n) > 0 && (
                          <div className="buy-pair">
                            <label>
                              Lot
                              <input
                                aria-label={"Lot " + p.name + " " + (j + 1)}
                                value={x.number}
                                required={required}
                                onChange={(e) =>
                                  change(j, { number: e.target.value })
                                }
                              />
                            </label>
                            <label>
                              Péremption
                              <input
                                type="date"
                                aria-label={
                                  "Péremption " + p.name + " " + (j + 1)
                                }
                                value={x.expiresOn || existing?.expiresOn || ""}
                                required={required && !!l.frozen}
                                onChange={(e) =>
                                  change(j, { expiresOn: e.target.value })
                                }
                              />
                            </label>
                          </div>
                        )}
                      {Number(x.n) > 0 &&
                        (existing?.held ||
                          (expires && printed(expires) < civil())) && (
                          <small className="red">
                            Lot bloqué · exclu du disponible
                          </small>
                        )}
                      {j > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            update({
                              size,
                              parts: parts.filter((a) => a !== x),
                            })
                          }
                        >
                          Retirer ce lot
                        </button>
                      )}
                    </div>
                  );
                })}
                <details open={!!l.received || parts.length > 1}>
                  <summary className={remaining[i] < 0 ? "red" : ""}>
                    Commandé {l.quantity} · Reçu {l.received} · Aujourd’hui{" "}
                    {values[i]} ·{" "}
                    {remaining[i] < 0
                      ? "Excès de " + -remaining[i]
                      : "Reste " + remaining[i]}
                  </summary>
                  <button
                    type="button"
                    onClick={() =>
                      update({
                        size: 1,
                        parts: [
                          ...parts.map((x) => ({
                            ...x,
                            n: String(Number(x.n) * size),
                          })),
                          empty(),
                        ],
                      })
                    }
                  >
                    ＋ Répartir entre lots en unités
                  </button>
                  {size > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        update({
                          size: 1,
                          parts: parts.map((x) => ({
                            ...x,
                            n: String(Number(x.n) * size),
                          })),
                        })
                      }
                    >
                      Saisir en unités
                    </button>
                  )}
                  {!required && (
                    <label>
                      Lot facultatif
                      <input
                        value={parts[0].number}
                        onChange={(e) => change(0, { number: e.target.value })}
                      />
                    </label>
                  )}
                </details>
              </div>
            );
          })}
        </div>
        <div className="surface buy-block">
          <div className="buy-row">
            <Package />
            <div>
              <h2>
                {invalid
                  ? "Quantités invalides"
                  : complete === lines.length
                    ? "Réception complète"
                    : "Réception partielle"}
              </h2>
              {invalid ? (
                <small role="alert" className="red">
                  Vérifiez les lignes avant validation.
                </small>
              ) : (
                <small>
                  {complete} {plural("produit", complete)} sur {lines.length}{" "}
                  {plural("reçu", complete)}
                </small>
              )}
            </div>
          </div>
          {!invalid && (
            <progress
              aria-label="Progression de la livraison"
              value={Math.min(1, fraction)}
            />
          )}
          {remaining.map(
            (n, i) =>
              n > 0 && (
                <small key={i}>
                  Reste à recevoir · {n} × {lines[i].p.name}
                </small>
              ),
          )}
        </div>
        {feedback}
        <button className="gold cta" disabled={!any || invalid || busy}>
          Valider la réception
        </button>
      </form>
    </>
  );
}
