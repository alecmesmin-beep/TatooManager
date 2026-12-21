import { useState, useMemo, useEffect } from "react";
import { journal, kinds, signed, cards, periodStart } from "../domain/journal";
import { civil } from "../domain/lots";
import { normalize, unit } from "../domain/catalog";
import { ml } from "../domain/ink";
import { Photo, Top, money, type CatalogProps } from "./Product";
import { Counts } from "./Counts";
export function Journal(
  props: CatalogProps & {
    product?: string;
    lot?: string;
    receipt?: string;
    back: () => void;
  },
) {
  const { source, mask, back } = props;
  const [f, set] = useState<Record<string, string>>({
    product: props.product ?? "",
    lot: props.lot ?? "",
  });
  const [limit, more] = useState(25);
  const [action, chooseAction] = useState<{ id: string; edit: boolean }>();
  const [correction, correct] = useState<{
    product: string;
    related: string;
    scroll: number;
  }>();
  const rows = useMemo(() => journal(source), [source]);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  function change(key: string, value: string) {
    if (key === "product" && scope) restrict(value);
    set({ ...f, [key]: value });
    more(25);
  }
  function select(
    key: string,
    label: string,
    items: { id: string; name: string }[],
  ) {
    return (
      <label>
        {label}
        <select
          value={f[key] ?? ""}
          onChange={(e) => change(key, e.target.value)}
        >
          <option value="">Tous</option>
          {items.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ))}
        </select>
      </label>
    );
  }
  const [scope, restrict] = useState(props.product);
  const [period, choose] = useState(0);
  const filtered = cards(
    props.receipt ? rows.filter((x) => x.group === props.receipt) : rows,
    ({ p, l, at, kind }) => {
      const day = civil(new Date(at));
      return (
        (!f.from || day >= f.from) &&
        (!f.to || day <= f.to) &&
        (!f.product || p.id === f.product) &&
        (!f.lot || l.id === f.lot) &&
        (!f.category || p.categoryId === f.category) &&
        (!f.kind || kind === f.kind) &&
        normalize([p.reference, p.name, l.number].join(" ")).includes(
          normalize(f.q ?? ""),
        )
      );
    },
    scope,
  );
  const uses = filtered.filter((c) => c.main.kind === "Utilisation");
  const incomplete = uses.filter((c) => !c.complete).length;
  const cost = uses.reduce((n, c) => n + c.value, 0);
  const used = uses.reduce((n, c) => n + (c.main.used ?? 0), 0);
  const count = uses.reduce((n, c) => n + (c.main.count ?? 0), 0);
  if (correction)
    return (
      <Counts
        {...props}
        initial={correction}
        back={() => {
          correct(undefined);
          requestAnimationFrame(() => window.scrollTo(0, correction.scroll));
        }}
      />
    );
  return (
    <div className="catalog">
      <Top back={back} title="Historique" />
      <div className="journal">
        <div className="periods">
          {["Aujourd’hui", "7 jours", "30 jours", "Personnalisé"].map(
            (label, i) => (
              <button
                key={i}
                className={period === i + 1 ? "gold" : ""}
                onClick={() => {
                  choose(i + 1);
                  set({
                    ...f,
                    from: i === 3 ? "" : periodStart([1, 7, 30][i]),
                    to: i === 3 ? "" : civil(),
                  });
                  more(25);
                }}
              >
                {label}
              </button>
            ),
          )}
        </div>
        {period === 4 && (
          <>
            <label>
              Du
              <input
                type="date"
                value={f.from ?? ""}
                onChange={(e) => change("from", e.target.value)}
              />
            </label>
            <label>
              Au
              <input
                type="date"
                value={f.to ?? ""}
                onChange={(e) => change("to", e.target.value)}
              />
            </label>
          </>
        )}
        <div className="gold journal-total">
          <b>
            {scope
              ? "Sous-total du produit"
              : "Coût des utilisations affichées"}
          </b>
          <div>
            <strong>
              {filtered.length} mouvement{filtered.length > 1 ? "s" : ""}
            </strong>
            <strong>
              {incomplete &&
              uses.every((c) => c.own.every((x) => x.value === undefined))
                ? "Coût inconnu"
                : money(cost, mask)}
            </strong>
          </div>
          {used > 0 && (
            <small>
              {ml(used)} ml{" "}
              {count ? " · " + count + " capsule" + (count > 1 ? "s" : "") : ""}
            </small>
          )}
          {!!incomplete && (
            <small>
              Total partiel · {incomplete} opération
              {incomplete > 1 ? "s incomplètes" : " incomplète"}
            </small>
          )}
        </div>
        <div className="journal-search">
          <label>
            Recherche
            <input
              placeholder="Produit, référence ou lot"
              type="search"
              value={f.q ?? ""}
              onChange={(e) => change("q", e.target.value)}
            />
          </label>
          <details className="surface batch">
            <summary>Filtres</summary>{" "}
            {select("category", "Catégorie", source.categories)}
            {select(
              "product",
              "Produit",
              source.products.map((p) => ({
                ...p,
                name: p.name + " · " + p.reference,
              })),
            )}
            {select(
              "lot",
              "Lot",
              source.lots.map((l) => ({
                id: l.id,
                name:
                  (l.number ?? "Sans numéro") +
                  " · " +
                  source.products.find((p) => p.id === l.productId)?.reference,
              })),
            )}
            {select(
              "kind",
              "Opération",
              kinds.map((name) => ({ id: name, name })),
            )}
          </details>
          {(period !== 0 || Object.values(f).some(Boolean)) && (
            <button
              className="text-button"
              onClick={() => {
                set({});
                restrict(undefined);
                choose(0);
                more(25);
              }}
            >
              Réinitialiser
            </button>
          )}
        </div>
        {!filtered.length && <p>Aucun mouvement</p>}
        {filtered
          .slice(0, limit)
          .map(({ main: r, id, all, own, complete, value }, i) => {
            const date = new Date(r.at);
            const lines = [...all].sort(
              (a, b) => Number(!!b.bottle) - Number(!!a.bottle),
            );
            const isCup = (x: typeof r) =>
              !x.bottle &&
              x.kind === "Utilisation" &&
              lines.some((y) => y.used && y.id === x.related);
            const known = own.some((x) => x.value !== undefined);
            const price = known ? money(value, mask) : "Coût inconnu";
            return (
              <section key={id}>
                {(!i ||
                  civil(date) !== civil(new Date(filtered[i - 1].main.at))) && (
                  <h3>
                    {date.toLocaleDateString("fr-FR", {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })}
                  </h3>
                )}
                <details className="surface batch operation">
                  <summary>
                    <Photo source={source} p={r.p} />
                    <div>
                      <b>{r.p.name}</b>
                      <small>
                        {r.l.number ?? "Sans numéro"}
                        {r.bottle ? " · Flacon " + r.bottle : ""}
                      </small>
                      <small>
                        {date.toLocaleTimeString("fr-FR", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}{" "}
                        · {r.kind}
                      </small>
                      <strong>{r.used ? r.change.slice(1) : r.change}</strong>
                    </div>
                    <b>
                      {!complete && known ? "Partiel · " : ""}
                      {price} ›
                    </b>
                  </summary>
                  {source.receipts
                    .filter((b) => b.id === id)
                    .map((b) => (
                      <div key={b.id}>
                        Bon {b.reference === b.id ? "interne" : b.reference}{" "}
                        {source.orders
                          .filter((o) => lines.some((l) => l.related === o.id))
                          .map((o) => (
                            <a
                              key={o.id}
                              className="text-button"
                              href={"#detail/" + o.id}
                            >
                              Commande {o.reference}
                            </a>
                          ))}
                      </div>
                    ))}
                  <table className="usage">
                    <thead>
                      <tr>
                        <th>Utilisation</th>
                        <th>Coût</th>
                      </tr>
                    </thead>
                    <tbody>
                      {lines.map((x) => (
                        <tr key={x.id}>
                          <td>
                            {x.used
                              ? x.p.name + " · " + ml(x.used) + " ml"
                              : isCup(x)
                                ? Math.abs(x.delta) +
                                  " capsule" +
                                  (Math.abs(x.delta) > 1 ? "s" : "") +
                                  " " +
                                  (x.p.cupSize ?? x.p.name) +
                                  " · " +
                                  (x.l.number ?? "Sans numéro")
                                : x.p.name +
                                  " · " +
                                  x.change +
                                  " · " +
                                  (x.l.number ?? "Sans numéro")}
                          </td>
                          <td>
                            {x.value === undefined
                              ? "Coût inconnu"
                              : money(x.value, mask)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr>
                        <th>
                          {!complete
                            ? "Total partiel"
                            : scope
                              ? "Sous-total du produit"
                              : "Total"}
                        </th>
                        <th>{price}</th>
                      </tr>
                    </tfoot>
                  </table>
                  {lines.some((x) => !x.p.archivedAt) && (
                    <div className="line-actions">
                      <button
                        aria-expanded={action?.id === id && !action.edit}
                        onClick={() =>
                          chooseAction(
                            action?.id === id && !action.edit
                              ? undefined
                              : { id, edit: false },
                          )
                        }
                      >
                        Voir les fiches
                      </button>
                      {lines.some(
                        (x) => !x.p.archivedAt && x.kind !== "Disponibilité",
                      ) && (
                        <button
                          disabled={!!source.operations?.draft}
                          aria-expanded={action?.id === id && action.edit}
                          onClick={() =>
                            chooseAction(
                              action?.id === id && action.edit
                                ? undefined
                                : { id, edit: true },
                            )
                          }
                        >
                          Corriger
                        </button>
                      )}
                    </div>
                  )}
                  {action?.id === id && (
                    <div className="choice">
                      <b>
                        {action.edit
                          ? "Choisir la ligne à corriger"
                          : "Choisir la fiche"}
                      </b>
                      {lines
                        .filter(
                          (x) =>
                            !x.p.archivedAt &&
                            (!action.edit || x.kind !== "Disponibilité"),
                        )
                        .map((x) => {
                          const title = [
                            x.p.name,
                            x.p.reference,
                            x.l.number,
                            x.bottle ? "Flacon " + x.bottle : "",
                            x.change,
                          ]
                            .filter(Boolean)
                            .join(" · ");
                          return action.edit ? (
                            <button
                              key={x.id}
                              onClick={() =>
                                correct({
                                  product: x.p.id,
                                  related: x.id,
                                  scroll: window.scrollY,
                                })
                              }
                            >
                              {title}
                            </button>
                          ) : (
                            <a key={x.id} href={"#fiche/" + x.p.id}>
                              {title}
                            </a>
                          );
                        })}
                    </div>
                  )}
                  <details className="tech">
                    <summary>Détails techniques</summary>
                    {lines.map((x) => (
                      <div key={x.id} className="journal-line">
                        <b>
                          {x.p.name} · {x.p.reference} ·{" "}
                          {x.l.number ?? "Sans numéro"}
                        </b>
                        <p>{x.detail}</p>
                        {x.bottle && x.delta === 0 ? (
                          <p>Nombre de flacons inchangé</p>
                        ) : (
                          x.delta !== 0 && (
                            <p>
                              Variation physique · {signed(x.delta)} {unit(x.p)}
                            </p>
                          )
                        )}
                        {x.available !== 0 && (
                          <p>
                            Variation du disponible ·{" "}
                            {x.available === undefined
                              ? "inconnue"
                              : signed(x.available) + " " + unit(x.p)}
                          </p>
                        )}
                        <small>
                          Écriture · {x.id}
                          {x.related && " · Liée à " + x.related}
                        </small>
                      </div>
                    ))}
                  </details>
                </details>
              </section>
            );
          })}
        {filtered.length > limit && (
          <button className="cancel" onClick={() => more(limit + 25)}>
            Afficher la suite
          </button>
        )}
      </div>
    </div>
  );
}
