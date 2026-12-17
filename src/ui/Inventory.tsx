import { InkDetails } from "./Ink";
import { useState } from "react";
import {
  CalendarClock,
  ShieldBan,
  CircleCheck,
  ChevronRight,
} from "lucide-react";
import {
  type CatalogProps,
  Photo,
  Top,
  Adjust,
  useTask,
  type Portion,
} from "./Product";
import { normalize, plural, unit, type Category } from "../domain/catalog";
import {
  stockParts,
  tracked,
  civil,
  deadline,
  type Opening,
} from "../domain/lots";
const format = (s?: string) =>
  s?.split("-").reverse().join("/") ?? "À documenter";
function Status({ part: b }: { part: Portion }) {
  const Icon = b.block ? ShieldBan : b.watch ? CalendarClock : CircleCheck;
  return (
    <span
      className={
        "lot-state " +
        (b.block === "Quarantaine"
          ? "held"
          : b.block
            ? "red"
            : b.watch
              ? "warm"
              : "green")
      }
    >
      <Icon size={16} />
      {b.block || (b.watch ? b.days + " jours restants" : "Disponible")}
    </span>
  );
}
function Rules({ c, commit, source }: CatalogProps & { c: Category }) {
  const [row, set] = useState(c);
  const { run, busy, feedback } = useTask();
  return (
    <details className="surface batch">
      <summary>{row.name}</summary>
      <label>
        <input
          type="checkbox"
          checked={tracked(row)}
          onChange={(e) => set({ ...row, tracked: e.target.checked })}
        />{" "}
        Suivi des lots
      </label>
      {(["warning", "urgent"] as const).map((field, i) => (
        <label key={field}>
          {i ? "Urgence" : "Alerte"} (jours)
          <input
            inputMode="numeric"
            type="number"
            min="0"
            value={row[field] ?? (i ? 30 : 90)}
            onChange={(e) => set({ ...row, [field]: Number(e.target.value) })}
          />
        </label>
      ))}
      {feedback}
      <button
        className="text-button"
        disabled={busy || (row.warning ?? 90) < (row.urgent ?? 30)}
        onClick={() => run(() => commit({ kind: "category", row }, source))}
      >
        Enregistrer les règles
      </button>
    </details>
  );
}
export function Inventory(
  props: CatalogProps & { initial?: string; returnToProduct?: () => void },
) {
  const { source, data, commit } = props;
  const [query, search] = useState(""),
    [filter, choose] = useState("Tous"),
    [selection, select] = useState(props.initial ?? ""),
    [reason, set] = useState(""),
    [documenting, documentLot] = useState(false);
  const [opening, update] = useState<Opening>({
    date: civil(),
    duration: 0,
    unit: "mois",
  });
  const { busy, run, feedback } = useTask();
  const rows = data.products.flatMap((p) =>
    stockParts(source, p).map((b) => ({
      p,
      b,
      id: b.lot.id + "/" + (b.key ?? ""),
    })),
  );
  const selected = rows.find((r) => r.id === selection);
  if (selected) {
    const { p, b } = selected,
      l = b.lot;
    const history = source.movements.filter((m) => m.lotId === l.id);
    const labels = source.movements.filter(
      (m) =>
        m.photoId &&
        (m.lotId === l.id || history.some((h) => h.transfer === m.lotId)),
    );
    const back = () => {
      props.returnToProduct?.();
      select("");
      set("");
      update({ date: civil(), duration: 0, unit: "mois" });
    };
    return (
      <div className="catalog">
        <Top back={back} title={b.key ? "Détail du flacon" : "Détail du lot"} />
        <div className="item-head lot-head">
          <Photo source={source} p={p} wide />
          <div>
            <b>{p.name}</b>
            <p>
              Lot {l.number ?? "À documenter"}{" "}
              {b.index ? " · Flacon " + b.index : ""}
            </p>
            <Status part={b} />
            {b.key && <p>{b.opening ? "Ouvert" : "Fermé"}</p>}
          </div>
        </div>
        {b.key ? (
          <InkDetails {...props} p={p} b={b} leave={back} />
        ) : (
          <div className="surface specs batch">
            <dl>
              <div>
                <dt>Péremption fabricant</dt>
                <dd>
                  {format(l.monthOnly ? l.expiresOn?.slice(0, 7) : l.expiresOn)}
                </dd>
              </div>
              {b.opening && (
                <>
                  <div>
                    <dt>Ouvert le</dt>
                    <dd>{format(b.opening.date)}</dd>
                  </div>
                  <div>
                    <dt>Après ouverture</dt>
                    <dd>
                      {b.opening.duration} {b.opening.unit} ·{" "}
                      {format(deadline(b.opening))}
                    </dd>
                  </div>
                </>
              )}
              <div className="warm">
                <dt>Échéance retenue</dt>
                <dd>{format(b.date)}</dd>
              </div>
            </dl>
            <p>La première échéance s’applique, jour limite inclus.</p>
            {l.held && <p>Quarantaine du lot entier</p>}
            {b.missing && <p>Provenance incomplète</p>}
          </div>
        )}
        {!l.number && !l.held && (
          <button className="gold cta" onClick={() => documentLot(true)}>
            Documenter
          </button>
        )}
        {documenting && (
          <Adjust
            {...props}
            item={p}
            from={b}
            remove={false}
            close={() => {
              documentLot(false);
              back();
            }}
          />
        )}
        {l.number && !l.expiresOn && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const date = String(new FormData(e.currentTarget).get("date"));
              run(() => commit({ kind: "expiry", lotId: l.id, date }, source));
            }}
          >
            <label>
              Péremption
              <input required type="date" name="date" />
            </label>
            <button className="text-button" disabled={busy}>
              Compléter la date
            </button>
          </form>
        )}
        {b.key && !b.opening && (
          <details className="surface batch">
            <summary>Ouvrir ce flacon</summary>
            <label>
              Ouvert le
              <input
                type="date"
                value={opening.date}
                onChange={(e) => update({ ...opening, date: e.target.value })}
              />
            </label>
            <label>
              Durée fabricant
              <input
                inputMode="numeric"
                value={opening.duration || ""}
                onChange={(e) =>
                  update({ ...opening, duration: Number(e.target.value) })
                }
              />
            </label>
            <label>
              Unité
              <select
                value={opening.unit}
                onChange={(e) =>
                  update({
                    ...opening,
                    unit: e.target.value as Opening["unit"],
                  })
                }
              >
                {["jours", "mois", "ans"].map((u) => (
                  <option key={u}>{u}</option>
                ))}
              </select>
            </label>
            <button
              className="gold cta"
              disabled={busy || !opening.date || !opening.duration}
              onClick={() =>
                run(() =>
                  commit(
                    { kind: "open", lotId: l.id, key: b.key!, opening },
                    source,
                  ),
                )
              }
            >
              Confirmer l’ouverture
            </button>
          </details>
        )}
        <details className="batch label-view">
          <summary>Voir l’étiquette</summary>
          {labels.length > 0
            ? labels.map(
                (m) =>
                  m.photoId && (
                    <Photo
                      key={m.id}
                      wide
                      blob={source.photos.find((d) => d.id === m.photoId)?.file}
                    />
                  ),
              )
            : "Aucune photo"}
        </details>
        <details className="batch">
          <summary>Historique du lot</summary>
          {l.events?.map((e, i) => (
            <p key={i}>
              {format(civil(new Date(e.at)))} · {e.action} · {e.reason}
            </p>
          ))}
          {history.map((m) => (
            <p key={m.id}>
              {format(m.received ?? civil(new Date(m.at)))} ·{" "}
              {m.reason ?? (m.kind === "OPENING" ? "Stock initial" : m.kind)} ·{" "}
              {m.delta < 0 ? "−" : "+"}
              {Math.abs(m.delta)} {plural(unit(p), Math.abs(m.delta))}{" "}
              {m.supplier} {m.note}
            </p>
          ))}
        </details>
        <label>
          Motif
          <input value={reason} onChange={(e) => set(e.target.value)} />
        </label>
        {feedback}
        <button
          className="cta text-button"
          disabled={busy || !reason.trim()}
          onClick={() =>
            run(async () => {
              await commit(
                { kind: "event", lotId: l.id, hold: !l.held, reason },
                source,
              );
              set("");
            })
          }
        >
          {l.held ? "Lever la quarantaine" : "Mettre en quarantaine"}
        </button>
      </div>
    );
  }
  return (
    <div className="catalog">
      <Top title="Lots et péremptions" />
      <label>
        Rechercher
        <input
          type="search"
          placeholder="Produit, référence ou lot"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      </label>
      <div className="segments batch-tabs">
        {["Tous", "À surveiller", "Bloqués"].map((f) => (
          <button
            key={f}
            onClick={() => choose(f)}
            className={filter === f ? "gold" : ""}
          >
            {f}
          </button>
        ))}
      </div>
      <details>
        <summary>
          État précis
          {!["Tous", "À surveiller", "Bloqués"].includes(filter)
            ? " · " + filter
            : ""}
        </summary>
        <div className="batch-filters">
          {["Disponible", "Périmé", "Quarantaine", "À documenter"].map((f) => (
            <button
              key={f}
              onClick={() => choose(f)}
              className={filter === f ? "gold" : ""}
            >
              {f}
            </button>
          ))}
        </div>
      </details>
      {rows
        .filter(
          ({ p, b }) =>
            normalize([p.name, p.reference, b.lot.number].join(" ")).includes(
              normalize(query),
            ) &&
            (filter === "Tous" ||
              (filter === "À surveiller"
                ? b.watch && !b.block
                : filter === "Bloqués"
                  ? b.block
                  : filter === (b.block || "Disponible"))),
        )
        .map(({ p, b, id }) => (
          <button
            className="surface batch lot-card"
            key={id}
            onClick={() => {
              select(id);
              window.scrollTo(0, 0);
            }}
          >
            <Photo source={source} p={p} />
            <div>
              <b>{p.name}</b>
              <p>
                {b.lot.number ?? "Sans numéro"} ·{" "}
                {b.index
                  ? "Flacon " + b.index
                  : b.amount + " " + plural(unit(p), b.amount)}
              </p>
              <Status part={b} />
            </div>
            <ChevronRight />
          </button>
        ))}
      {!rows.length && <p>Aucun lot</p>}
      <a className="gold cta" href="#add">
        ＋ Ajouter du stock
      </a>
      <details>
        <summary>Suivi et alertes par catégorie</summary>
        {source.categories
          .filter((c) => !c.archivedAt)
          .map((c) => (
            <Rules {...props} key={c.id} c={c} />
          ))}
      </details>
    </div>
  );
}
