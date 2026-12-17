import { useState, useMemo, useEffect } from "react";
import { journal, kinds, signed } from "../domain/journal";
import { civil } from "../domain/lots";
import { normalize, unit } from "../domain/catalog";
import { Top, money, type CatalogProps } from "./Product";
import { Counts } from "./Counts";
export function Journal(
  props: CatalogProps & { product?: string; lot?: string; back: () => void },
) {
  const { source, mask, back } = props;
  const [f, set] = useState<Record<string, string>>({
    product: props.product ?? "",
    lot: props.lot ?? "",
  });
  const [limit, more] = useState(25);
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
  const filtered = rows.filter(({ p, l, at, kind }) => {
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
  });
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
      <Top back={back} title="Historique des mouvements" />
      <div className="journal">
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
          <summary>Filtres · {filtered.length} écritures</summary>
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
        {Object.values(f).some(Boolean) && (
          <button
            className="text-button"
            onClick={() => {
              set({});
              more(25);
            }}
          >
            Réinitialiser
          </button>
        )}
        {!filtered.length && <p>Aucun mouvement</p>}
        {filtered.slice(0, limit).map((r, i) => {
          const date = new Date(r.at);
          const linked = rows.filter(
            (x) =>
              x !== r &&
              (x.group === r.group ||
                x.related === r.group ||
                r.related === x.group ||
                r.related === x.id ||
                x.related === r.id),
          );
          return (
            <section key={r.id}>
              {(!i || civil(date) !== civil(new Date(filtered[i - 1].at))) && (
                <h3>
                  {date.toLocaleDateString("fr-FR", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}
                </h3>
              )}
              <details className="surface batch">
                <summary>
                  <span className={"delta " + (r.delta > 0 ? "green" : "")}>
                    {r.change}
                  </span>
                  <b>{r.p.name}</b>
                  <small>
                    {date.toLocaleTimeString("fr-FR", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}{" "}
                    · {r.kind} · {r.l.number ?? "Sans numéro"}
                  </small>
                </summary>
                <p>
                  {r.p.reference} · {r.detail}
                </p>
                <p>
                  Physique {signed(r.delta)} {unit(r.p)} · Disponible{" "}
                  {r.available === undefined ? "inconnu" : signed(r.available)}
                </p>
                <p>
                  Valorisation ·{" "}
                  {r.value === undefined ? "Inconnue" : money(r.value, mask)}
                </p>
                {linked.map((x) => (
                  <small key={x.id}>
                    Lié · {x.p.name} · {x.l.number} · {x.change} ·{" "}
                    {money(x.value, mask)}
                  </small>
                ))}
                {!r.p.archivedAt && r.kind !== "Disponibilité" && (
                  <button
                    className="text-button"
                    disabled={!!source.operations?.draft}
                    onClick={() =>
                      correct({
                        product: r.p.id,
                        related: r.id,
                        scroll: window.scrollY,
                      })
                    }
                  >
                    Corriger par comptage
                  </button>
                )}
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
