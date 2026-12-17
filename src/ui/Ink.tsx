import { useState } from "react";
import { ChevronDown, Settings2 } from "lucide-react";
import { newId, type Row } from "../domain/entities";
import { balances, plural } from "../domain/catalog";
import {
  civil,
  deadline,
  portions,
  stockParts,
  type Opening,
} from "../domain/lots";
import { estimate, info, ml, volume, type Dose } from "../domain/ink";
import { Modal } from "./Navigation";
import {
  money,
  Photo,
  Stepper,
  useTask,
  type CatalogProps,
  type Item,
  type Portion,
} from "./Product";
type Props = CatalogProps & { p: Item };
type Bottle = NonNullable<Row<"lots">["bottles"]>[number];
const date = (s?: string) =>
  s?.split("-").reverse().join("/") ?? "À documenter";
function Gauge({
  level,
  size,
  compact = false,
}: {
  level?: number;
  size?: number;
  compact?: boolean;
}) {
  if (level === undefined || !size)
    return <small>Niveau inconnu · estimation nécessaire</small>;
  const percent = Math.round((level / size) * 100);
  return (
    <div className="gauge">
      {!compact && <small>Niveau estimé</small>}
      <div>
        <b>
          {ml(level)} {compact ? "/ " + ml(size) : ""} ml
        </b>
        <strong>{percent} %</strong>
      </div>
      {!compact && <small>sur {ml(size)} ml</small>}
      <progress value={level} max={size} aria-label="Niveau estimé" />
    </div>
  );
}
function status(b: Bottle) {
  return b.spent
    ? b.exit === "discarded"
      ? "Écarté"
      : b.exit === "transfer"
        ? "Régularisé"
        : "Terminé"
    : b.opened
      ? "Ouvert"
      : "Fermé";
}
export function Groups({
  p,
  source,
  show,
}: Props & { show: (id: string) => void }) {
  const c = source.categories.find((x) => x.id === p.categoryId);
  const parts = stockParts(source, p);
  const groups = balances(source, p.id)
    .map((l) => ({ l, items: portions(l, l.quantity, c).items }))
    .filter((g) => g.items.length)
    .sort((a, b) => b.l.quantity - a.l.quantity);
  return (
    <div className="ink-groups">
      <div className="item-head lot-head">
        <Photo wide source={source} p={p} />
        <div>
          <h1>{p.name}</h1>
          {p.capacity
            ? "Flacons de " + p.capacity + " ml"
            : "Contenance inconnue"}
        </div>
      </div>
      <div className="surface ink-stats">
        <div>
          <b>{p.physical}</b>physiques
        </div>
        <div>
          <b>{p.quantity}</b>disponibles
        </div>
        {["Périmé", "À documenter", "Quarantaine"].map((s) => {
          const n = parts.filter((b) => b.block === s).length;
          return n ? (
            <div key={s}>
              <b>{n}</b>
              {s === "Périmé" ? plural("périmé", n) : s}
            </div>
          ) : null;
        })}
      </div>
      <h3>Flacons par lot</h3>
      {groups.map(({ l, items }, i) => (
        <details key={l.id} className="surface batch" open={i === 0}>
          <summary>
            <ChevronDown />
            <b>Lot {l.number ?? "À documenter"}</b>
            <small>
              {l.quantity} {plural("flacon", l.quantity)} ·{" "}
              {date(l.monthOnly ? l.expiresOn?.slice(0, 7) : l.expiresOn)}{" "}
              {l.held
                ? " · Quarantaine"
                : l.expiresOn && l.expiresOn < civil()
                  ? " · Périmé"
                  : ""}
            </small>
          </summary>
          {items.map((b, j) => (
            <div className="bottle-row" key={b.key}>
              <button
                className={b.opened ? "" : "sealed"}
                disabled={b.spent}
                onClick={() => show(l.id + "/" + b.key)}
              >
                <Photo source={source} p={p} />
                <div>
                  <b>Flacon {j + 1}</b>{" "}
                  <span className={"lot-state " + (b.opened ? "warm" : "")}>
                    {status(b)}
                  </span>
                  {!b.spent && <Gauge compact {...info(source, p, l, b)} />}
                </div>
              </button>
              {b.spent &&
                b.logs?.map((e) => (
                  <small key={e.id}>
                    {date(civil(new Date(e.at)))} · {e.reason} · {ml(e.after)}{" "}
                    ml
                  </small>
                ))}
            </div>
          ))}
        </details>
      ))}
    </div>
  );
}
const actions = {
  ml: "Utiliser de l’encre",
  adjust: "Ajuster le niveau",
  finish: "Flacon terminé",
  discard: "Mettre au rebut",
};
type Action = keyof typeof actions;
type Detail = Props & { b: Portion };
export function InkDetails(props: Detail & { leave: () => void }) {
  const { source, p, b, mask, leave } = props;
  const [mode, choose] = useState<Action>();
  if (!b.bottle) return null;
  const state = info(source, p, b.lot, b.bottle);
  return (
    <>
      <div className="surface batch specs ink-level">
        <Gauge {...state} />
        {!state.size && <p>Contenance absente. Complétez la fiche produit.</p>}
        <dl>
          <div>
            <dt>Ouvert le</dt>
            <dd>{b.opening ? date(b.opening.date) : "Fermé"}</dd>
          </div>
          <div>
            <dt>Péremption du lot</dt>
            <dd>
              {date(
                b.lot.monthOnly
                  ? b.lot.expiresOn?.slice(0, 7)
                  : b.lot.expiresOn,
              )}
            </dd>
          </div>
          {b.opening && (
            <div>
              <dt>
                Après ouverture · {b.opening.duration} {b.opening.unit}
              </dt>
              <dd>{date(deadline(b.opening))}</dd>
            </div>
          )}
          <div className="warm">
            <dt>Échéance retenue</dt>
            <dd>{date(b.date)}</dd>
          </div>
          <div>
            <dt>Prix du flacon</dt>
            <dd>{money(state.price, mask)}</dd>
          </div>
        </dl>
        <small>La première échéance s’applique, jour limite inclus.</small>
      </div>
      <button
        className="cta gold"
        disabled={!!b.block || state.level === undefined}
        onClick={() => choose("ml")}
      >
        {actions.ml}
      </button>
      <button className="cta text-button" onClick={() => choose("adjust")}>
        {actions.adjust}
      </button>
      <div className="line-actions">
        <button disabled={!!b.block} onClick={() => choose("finish")}>
          {actions.finish}
        </button>
        <button onClick={() => choose("discard")}>{actions.discard}</button>
      </div>
      {mode && (
        <DoseSheet
          {...props}
          action={mode}
          close={() => choose(undefined)}
          leave={leave}
        />
      )}
      {b.bottle.logs?.length ? (
        <details className="batch">
          <summary>Utilisations et corrections</summary>
          {b.bottle.logs.map((e) => (
            <p key={e.id}>
              {date(civil(new Date(e.at)))} · {e.reason} ·{" "}
              {e.before === undefined ? "?" : ml(e.before)} → {ml(e.after)} ml{" "}
              {e.cost !== undefined && money(e.cost, mask)}
            </p>
          ))}
        </details>
      ) : null}
    </>
  );
}
const sizes = ["S", "M", "L"] as const;
function DoseSheet({
  b,
  p,
  action,
  close,
  leave,
  ...props
}: Detail & { action: Action; close: () => void; leave: () => void }) {
  const [source] = useState(props.source),
    [id] = useState(newId);
  const c = source.categories.find((c) => c.id === p.categoryId)!;
  const { run, busy, feedback } = useTask();
  const [caps, mode] = useState(false),
    [size, select] = useState(1),
    [count, set] = useState(1),
    [fill, rate] = useState<25 | 50 | 75 | 100>(100);
  const [values, edit] = useState(() =>
    (c.cups ?? [500000, 1000000, 2000000]).map(ml),
  );
  const [input, type] = useState(""),
    [reason, explain] = useState("");
  const [opening, update] = useState<Opening>({
    date: civil(),
    duration: 0,
    unit: "mois",
  });
  const state = info(source, p, b.lot, b.bottle!);
  const first = action === "ml" && !b.opening;
  let spec: Dose | undefined,
    result: ReturnType<typeof estimate> | undefined,
    error = "";
  try {
    spec =
      action === "ml" && caps
        ? {
            mode: "capsules",
            number: count,
            capacity: volume(values[size]),
            fill,
            size: sizes[size],
          }
        : action === "adjust" || action === "ml"
          ? { mode: action, volume: volume(input) }
          : { mode: action };
    if (spec) result = estimate(state, spec);
  } catch (e) {
    if (input || caps)
      error =
        e instanceof Error && e.name === "Error"
          ? e.message
          : "Vérifiez le volume et la quantité.";
  }
  const required = action === "adjust" || action === "discard";
  return (
    <Modal
      demo={props.demo}
      close={() => {
        if (!busy) close();
      }}
      sheet={{
        title: actions[action],
        content: (
          <div className="catalog facets dosage">
            <p>
              {p.name} · {b.lot.number ?? "Sans numéro"} · Flacon {b.index}
            </p>
            {first && (
              <div className="surface batch">
                <label>
                  Ouvert le
                  <input
                    type="date"
                    value={opening.date}
                    onChange={(e) =>
                      update({ ...opening, date: e.target.value })
                    }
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
              </div>
            )}
            {action === "ml" && (
              <div className="segments units">
                <button
                  className={!caps ? "gold" : ""}
                  onClick={() => mode(false)}
                >
                  Millilitres
                </button>
                <button
                  className={caps ? "gold" : ""}
                  onClick={() => mode(true)}
                >
                  Capsules
                </button>
              </div>
            )}
            {caps ? (
              <>
                <div className="cups">
                  {sizes.map((s, i) => (
                    <button
                      key={s}
                      onClick={() => select(i)}
                      aria-pressed={i === size}
                    >
                      <span
                        className="cup"
                        style={{
                          width: 32 + i * 9,
                          height: 22 + i * 6,
                          backgroundSize: "100% " + fill + "%",
                        }}
                      />
                      {s} · {values[i]} ml
                    </button>
                  ))}
                </div>
                <details>
                  <summary>
                    <Settings2 size={18} /> Régler les contenances
                  </summary>
                  {sizes.map((s, i) => (
                    <label key={s}>
                      {s} (ml)
                      <input
                        inputMode="decimal"
                        value={values[i]}
                        onChange={(e) =>
                          edit(
                            values.map((v, j) =>
                              i === j ? e.target.value : v,
                            ),
                          )
                        }
                      />
                    </label>
                  ))}
                  <button
                    className="text-button"
                    disabled={busy}
                    onClick={() =>
                      run(async () => {
                        const cups = values.map(volume);
                        await props.commit(
                          {
                            kind: "category",
                            row: { ...c, cups: [cups[0], cups[1], cups[2]] },
                          },
                          source,
                        );
                        close();
                      })
                    }
                  >
                    Enregistrer les contenances
                  </button>
                </details>
                <h3>Nombre de capsules</h3>
                <Stepper value={count} set={set} label="Nombre de capsules" />
                <h3>Remplissage</h3>
                <div className="options">
                  {([25, 50, 75, 100] as const).map((v) => (
                    <button
                      key={v}
                      className={fill === v ? "gold" : ""}
                      onClick={() => rate(v)}
                    >
                      {v} %
                    </button>
                  ))}
                </div>
              </>
            ) : action === "ml" || action === "adjust" ? (
              <label>
                {action === "ml" ? "Volume (ml)" : "Niveau (ml)"}
                <input
                  inputMode="decimal"
                  value={input}
                  onChange={(e) => type(e.target.value)}
                />
              </label>
            ) : (
              <p>Confirmer la sortie définitive de ce flacon ?</p>
            )}
            {required && (
              <label>
                Motif
                <input
                  maxLength={150}
                  value={reason}
                  onChange={(e) => explain(e.target.value)}
                />
              </label>
            )}
            {error && (
              <p role="alert" className="red">
                {error}
              </p>
            )}
            {result && (
              <div className="surface batch specs">
                <dl>
                  {result.used !== undefined && (
                    <>
                      <div>
                        <dt>Volume estimé</dt>
                        <dd>{ml(result.used)} ml</dd>
                      </div>
                      <div>
                        <dt>Coût estimé</dt>
                        <dd>{money(result.cost, props.mask)}</dd>
                      </div>
                    </>
                  )}
                  <div>
                    <dt>Niveau restant</dt>
                    <dd>
                      {state.level === undefined ? "?" : ml(state.level)} →{" "}
                      {ml(result.after)} ml
                    </dd>
                  </div>
                </dl>
              </div>
            )}
            {feedback}
            <button
              className="gold cta"
              disabled={
                busy ||
                !result ||
                (required && !reason.trim()) ||
                (first && (!opening.date || !opening.duration))
              }
              onClick={() =>
                run(async () => {
                  await props.commit(
                    {
                      kind: "ink",
                      productId: p.id,
                      id,
                      lotId: b.lot.id,
                      key: b.key!,
                      before: state.level,
                      input: spec!,
                      reason: reason.trim() || actions[action],
                      opening: first ? opening : undefined,
                    },
                    source,
                  );
                  if (!result!.after) leave();
                  else close();
                })
              }
            >
              {result?.used
                ? "Déduire " + ml(result.used) + " ml"
                : "Confirmer"}
            </button>
            <button className="cancel" disabled={busy} onClick={close}>
              Annuler
            </button>
          </div>
        ),
      }}
    />
  );
}
