import { useState } from "react";
import { associations, generic, sizes } from "../domain/capsules";
import { ink, stockParts } from "../domain/lots";
import { newId } from "../domain/entities";
import { ml, volume } from "../domain/ink";
import {
  Top,
  Photo,
  money,
  useTask,
  type CatalogProps,
  type Item,
} from "./Product";
import { flag, tone } from "./LotState";
export function Family({
  source,
  data,
  mask,
  commit,
  back,
  show,
  add,
}: CatalogProps & {
  back: () => void;
  show: (id: string) => void;
  add: (p: Item) => void;
}) {
  const current = associations(source);
  const [links, link] = useState(current),
    [draft, set] = useState<Record<string, string[]>>({});
  const defaults = source.operations?.capacities ??
    source.categories.find(ink)?.cups ?? [500000, 1000000, 2000000];
  const [values, edit] = useState(defaults.map(ml));
  const { run, busy, feedback } = useTask();
  const old = data.products.filter(generic);
  const missing = sizes.some((s) => !current[s]);
  return (
    <>
      <Top title="Capsules" back={back} />
      {sizes.map((s, i) => {
        const p = data.products.find((x) => x.id === current[s]);
        return (
          <article className="surface batch family" key={s}>
            {p ? (
              <>
                <button className="family-head" onClick={() => show(p.id)}>
                  <Photo p={p} source={source} />
                  <div>
                    <h2>
                      {s} · {ml(defaults[i])} ml
                    </h2>
                    <b
                      className={
                        !p.quantity
                          ? "red"
                          : p.quantity <= p.alertAt
                            ? "warm"
                            : "green"
                      }
                    >
                      {!p.quantity
                        ? "⊘ Rupture"
                        : p.quantity <= p.alertAt
                          ? "⚠ Stock faible"
                          : "✓ Disponible"}{" "}
                      · {p.quantity}
                    </b>
                    <small>
                      {p.reference} · Seuil {p.alertAt} ·{" "}
                      {money(p.pack?.cents, mask)} / {p.pack?.size ?? 1}
                    </small>
                  </div>
                  ›
                </button>
                {stockParts(source, p).map((b) => (
                  <small className={tone(b)} key={b.lot.id}>
                    {b.lot.number ?? "Sans numéro"} · {b.amount} · {flag(b)}
                  </small>
                ))}
                <button className="text-button" onClick={() => add(p)}>
                  ＋ Ajouter du stock · {s}
                </button>
              </>
            ) : (
              <b>
                {s} · {ml(defaults[i])} ml · À associer
              </b>
            )}
          </article>
        );
      })}
      <details open={missing} className="surface batch">
        <summary>Références et contenances</summary>
        {sizes.map((s, i) => (
          <div key={s}>
            <label>
              Référence {s}
              <select
                value={links[s] ?? ""}
                onChange={(e) =>
                  link({ ...links, [s]: e.target.value || undefined })
                }
              >
                <option value="">Sans lien</option>
                {data.products
                  .filter(
                    (p) =>
                      p.unit === "piece" &&
                      !generic(p) &&
                      (!p.cupSize || p.cupSize === s) &&
                      !ink(
                        source.categories.find((c) => c.id === p.categoryId),
                      ),
                  )
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} · {p.reference}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              {s} (ml)
              <input
                inputMode="decimal"
                value={values[i]}
                onChange={(e) =>
                  edit(values.map((v, j) => (j === i ? e.target.value : v)))
                }
              />
            </label>
          </div>
        ))}
        {[false, true].map((create) =>
          create && !missing ? null : (
            <button
              key={String(create)}
              className="text-button"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  const v = values.map(volume);
                  await commit(
                    {
                      kind: "family",
                      id: newId(),
                      links,
                      create,
                      capacities: [v[0], v[1], v[2]],
                    },
                    source,
                  );
                  if (create) back();
                })
              }
            >
              {create ? "Créer les références manquantes" : "Enregistrer"}
            </button>
          ),
        )}
      </details>
      {old.map((p) => (
        <div key={p.id}>
          <button className="text-button" onClick={() => show(p.id)}>
            {p.reference} · Taille à préciser · {p.physical}
          </button>
          {stockParts(source, p).map((b) => {
            const values = draft[b.lot.id] ?? ["", "", ""];
            return (
              <div key={b.lot.id} className="surface batch">
                <b>
                  Lot {b.lot.number ?? "sans numéro"} · {b.amount} à répartir
                </b>
                {sizes.map((s, i) => (
                  <label key={s}>
                    {s}
                    <input
                      inputMode="numeric"
                      value={values[i]}
                      onChange={(e) =>
                        set({
                          ...draft,
                          [b.lot.id]: values.map((v, j) =>
                            j === i ? e.target.value : v,
                          ),
                        })
                      }
                    />
                  </label>
                ))}
                <button
                  className="gold cta"
                  disabled={
                    busy ||
                    missing ||
                    values.reduce((n, x) => n + Number(x), 0) !== b.amount
                  }
                  onClick={() =>
                    run(() =>
                      commit(
                        {
                          kind: "family",
                          id: newId(),
                          links: current,
                          split: {
                            lotId: b.lot.id,
                            counts: values.map(Number),
                          },
                        },
                        source,
                      ),
                    )
                  }
                >
                  Confirmer la répartition
                </button>
              </div>
            );
          })}
        </div>
      ))}
      {feedback}
    </>
  );
}
