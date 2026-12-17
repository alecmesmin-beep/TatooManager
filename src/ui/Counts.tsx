import { useState, useMemo, useEffect } from "react";
import {
  difference,
  linesFor,
  refresh,
  identity,
  type Counting,
} from "../domain/counting";
import { signed } from "../domain/journal";
import { ml } from "../domain/ink";
import { newId, type Sheet, type CountLine } from "../domain/entities";
import { Top, useTask, money, type CatalogProps } from "./Product";
export function Counts({
  source,
  commit,
  mask,
  back,
  initial,
}: CatalogProps & {
  back: () => void;
  initial?: { product: string; related: string };
}) {
  const [category, choose] = useState(""),
    [product, pick] = useState(initial?.product ?? "");
  const [s, set] = useState<Sheet | undefined>(source.operations?.draft);
  const [review, check] = useState(false),
    [message, notify] = useState("");
  const { busy, feedback, run } = useTask();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [review, !!s]);
  const products = source.products.filter(
    (p) => !p.archivedAt && (!category || p.categoryId === category),
  );
  function result(x: CountLine) {
    try {
      return difference(x);
    } catch {
      return undefined;
    }
  }
  function diff(x: CountLine) {
    const r = result(x);
    return !r ? (
      <small className="red">Vérifiez les quantités et le niveau</small>
    ) : r.entered ? (
      <small className={r.delta || r.adjusted ? "warm" : "green"}>
        Compté {r.n} · Écart {signed(r.delta)}{" "}
        {r.level !== undefined ? " · " + ml(r.level) + " ml" : ""} ·{" "}
        {money(r.value, mask)}
      </small>
    ) : (
      <small>Non compté</small>
    );
  }
  const rows = s?.lines ?? [];
  const updated = useMemo(
    () => refresh(source, s?.lines ?? []),
    [source, s?.lines],
  );
  const conflict =
    updated.length !== rows.length ||
    rows.some(
      (x) =>
        !updated.some(
          (y) =>
            identity(x) === identity(y) &&
            x.stamp === y.stamp &&
            x.pack === y.pack,
        ),
    );
  const changes = rows.filter((x) => result(x)?.delta || result(x)?.adjusted);
  const entered = rows.filter((x) => result(x)?.entered).length;
  function submit(action: Counting["action"], sheet = s!) {
    run(async () => {
      await commit({ kind: "count", action, sheet }, source);
      set(action === "save" ? sheet : undefined);
      check(false);
      notify(
        action === "save"
          ? "Brouillon enregistré"
          : action === "confirm"
            ? "Inventaire validé"
            : "Inventaire annulé",
      );
      window.scrollTo(0, 0);
    });
  }
  return (
    <div className="catalog">
      <Top
        title={review ? "Récapitulatif" : "Inventaire"}
        back={review ? () => check(false) : back}
      />
      <div className="counts">
        {message && <p role="status">{message}</p>}
        {!s ? (
          <>
            <div className="surface batch">
              <label>
                Catégorie
                <select
                  value={category}
                  onChange={(e) => {
                    choose(e.target.value);
                    pick("");
                  }}
                >
                  <option value="">Toutes</option>
                  {source.categories
                    .filter((c) => !c.archivedAt)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Produit
                <select value={product} onChange={(e) => pick(e.target.value)}>
                  <option value="">Tous</option>
                  {products.map((p) => (
                    <option value={p.id} key={p.id}>
                      {p.name} · {p.reference}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <button
              className="gold cta"
              disabled={busy || !products.length}
              onClick={() =>
                submit("save", {
                  id: newId(),
                  at: new Date().toISOString(),
                  reason: "",
                  related: initial?.related,
                  lines: products
                    .filter((p) => !product || product === p.id)
                    .flatMap((p) => linesFor(source, p)),
                })
              }
            >
              Commencer le comptage
            </button>
            <h3>Inventaires validés</h3>
            {!source.operations?.reports?.length && <p>Aucun inventaire</p>}
            {source.operations?.reports?.map((r) => (
              <details className="surface batch" key={r.id}>
                <summary>
                  {new Date(r.at).toLocaleString("fr-FR")} ·{" "}
                  {r.reason || "Sans écart"}
                </summary>
                {r.lines.map((x) => (
                  <article key={identity(x)}>
                    <b>
                      {x.title} · attendu {x.expected}
                    </b>
                    {diff(x)}
                  </article>
                ))}
              </details>
            ))}
          </>
        ) : (
          <>
            <p>
              {entered} / {rows.length} lignes comptées · {changes.length}{" "}
              {changes.length === 1 ? "écart" : "écarts"}
            </p>
            {conflict && (
              <button
                className="cancel"
                onClick={() => {
                  set({ ...s, lines: updated });
                  check(false);
                  notify("Lignes modifiées à recompter");
                }}
              >
                Stock modifié · Revoir les lignes
              </button>
            )}
            {!review && (
              <>
                <small>
                  Laissez vide si non compté, saisissez 0 si absent. Enregistrez
                  avant de quitter.
                </small>
                <button
                  className="text-button"
                  disabled={busy}
                  onClick={() => submit("save")}
                >
                  Enregistrer le brouillon
                </button>
              </>
            )}
            {rows.map((x, i) => {
              if (review && !changes.includes(x)) return null;
              function input(key: "boxes" | "units" | "level", label: string) {
                return (
                  <label>
                    {label}
                    <input
                      inputMode={key === "level" ? "decimal" : "numeric"}
                      value={x[key]}
                      onChange={(e) => {
                        notify("");
                        set({
                          ...s!,
                          lines: rows.map((y, j) =>
                            j === i ? { ...y, [key]: e.target.value } : y,
                          ),
                        });
                      }}
                    />
                  </label>
                );
              }
              return (
                <article className="surface batch" key={identity(x)}>
                  <b>{x.title}</b>
                  <small>
                    Attendu {x.expected}{" "}
                    {x.key
                      ? " · " +
                        (x.prior === undefined
                          ? "niveau inconnu"
                          : ml(x.prior) + " ml")
                      : ""}
                  </small>
                  {!review && (
                    <>
                      {!x.key &&
                        x.pack > 1 &&
                        input("boxes", "Boîtes × " + x.pack)}
                      {input("units", x.key ? "Présent (0/1)" : "Unités")}
                      {x.key && input("level", "Niveau (ml)")}
                    </>
                  )}
                  {diff(x)}
                </article>
              );
            })}
            {review ? (
              <>
                <label>
                  Motif
                  <input
                    maxLength={180}
                    value={s.reason}
                    onChange={(e) => set({ ...s, reason: e.target.value })}
                  />
                </label>
                <button
                  className="gold cta"
                  disabled={
                    busy || conflict || (!!changes.length && !s.reason.trim())
                  }
                  onClick={() => submit("confirm")}
                >
                  Confirmer l’inventaire
                </button>
              </>
            ) : (
              <button
                className="gold cta"
                disabled={
                  busy || conflict || !entered || rows.some((x) => !result(x))
                }
                onClick={() => check(true)}
              >
                Vérifier les écarts
              </button>
            )}
            <button
              className="cancel"
              disabled={busy}
              onClick={() => submit("cancel")}
            >
              Annuler l’inventaire
            </button>
          </>
        )}
        {feedback}
      </div>
    </div>
  );
}
