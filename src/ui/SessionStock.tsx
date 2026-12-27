import { useState } from "react";
import { Plus, Trash2, Star } from "lucide-react";
import { asPractice } from "../domain/practice";
import { type PracticeDraft, type Row, newId } from "../domain/entities";
import { stockParts, ink, civil } from "../domain/lots";
import { info, ml, volume, summary, estimate } from "../domain/ink";
import { associations, sizes } from "../domain/capsules";
import { linkedCups } from "../domain/sessionCost";
import { useStudio } from "./StudioKit";
import type { API } from "./Buying";
import { Cup } from "./Cup";

type Dose = NonNullable<PracticeDraft["practice"]>["doses"][number];
type Plan = Awaited<ReturnType<API["sessions"]["preview"]>>;
export function Costs({ plan }: { plan: Plan }) {
  const { source, amount } = useStudio();
  return (
    <div className="n-costs">
      {plan.lines.map((l, i) => {
        const lot = source.lots.find((x) => x.id === l.lotId);
        const show = (v: number) => (l.key ? ml(v) + " ml" : String(v));
        return (
          <div key={i}>
            <b>
              {plan.proof.products.find((p) => p.id === l.productId)?.name} ·{" "}
              {lot?.number ?? "Sans numéro"}{" "}
              {l.key &&
                " · Flacon " +
                  ((lot?.bottles?.findIndex((b) => b.key === l.key) ?? -1) + 1)}
            </b>
            <div className="tm-flex">
              <span>
                {show(l.before)} → {show(l.after)}{" "}
                <small>−{show(l.before - l.after)}</small>
              </span>
              <strong>
                {l.cost === undefined
                  ? "Coût inconnu"
                  : amount(Math.round(l.cost))}
              </strong>
            </div>
            {l.kind === "capsule" && <small>Liées au dosage</small>}
          </div>
        );
      })}
      <div className="tm-flex">
        <b>Coût {plan.proof.partial ? "partiel" : "estimé"}</b>
        <strong>{amount(plan.total)}</strong>
      </div>
      {plan.lines.some((l) => l.key) && (
        <small>Les doses sont arrondies ensemble au centime.</small>
      )}
      {plan.proof.partial && (
        <small>
          Prix inconnu ou capsules sans déduction. Seuls les coûts connus sont
          inclus.
        </small>
      )}
    </div>
  );
}
function DoseForm({
  product,
  part,
  add,
}: {
  product: Row<"products">;
  part: ReturnType<typeof stockParts>[number];
  add: (d: Dose) => void;
}) {
  const { source } = useStudio();
  const state = info(source, product, part.lot, part.bottle!);
  const [cups, set] = useState(false),
    [input, fill] = useState(""),
    [date, open] = useState(civil()),
    [life, days] = useState(""),
    [unit, choose] = useState<"jours" | "mois" | "ans">("mois");
  const [skip, confirm] = useState(false),
    [err, warn] = useState("");
  const [lines, edit] = useState(
    sizes.map((size, i) => ({
      size,
      number: "",
      productId: associations(source)[size] ?? "",
      capacity: ml(
        (source.operations?.capacities ?? [500000, 1000000, 2000000])[i],
      ),
      fill: 100 as 100 | 75 | 50 | 25,
    })),
  );
  const missing = cups && lines.some((l) => Number(l.number) && !l.productId);
  function commit() {
    try {
      if (
        !part.opening &&
        (!date ||
          !Number.isSafeInteger(+life) ||
          +life < 1 ||
          +life > 9999 ||
          date > civil())
      )
        throw Error("Précisez la date et la durée fabricant.");
      if (missing && !skip) throw Error("Confirmez les tailles non liées.");
      const data: Dose["input"] = cups
        ? {
            mode: "mix",
            lines: lines
              .filter((l) => l.number && l.number !== "0")
              .map((l) => ({
                ...l,
                number: +l.number,
                productId: l.productId || undefined,
                capacity: volume(l.capacity),
              })),
          }
        : { mode: "ml", volume: volume(input) };
      estimate(state, data);
      add({
        id: newId(),
        input: data,
        before: state.level!,
        productId: product.id,
        key: part.key!,
        lotId: part.lot.id,
        skip: missing && skip,
        opening: part.opening ? undefined : { date, duration: +life, unit },
      });
    } catch (e) {
      warn(
        e instanceof Error && e.name === "Error"
          ? e.message
          : "Vérifiez les volumes et quantités.",
      );
    }
  }
  if (!state.size || state.level === undefined)
    return (
      <p>
        Renseignez le niveau et la contenance du flacon dans Stocks avant
        utilisation.
      </p>
    );
  return (
    <div className="tm-box">
      <b>Disponible · {ml(state.level)} ml</b>
      {!part.opening && (
        <>
          <label>
            Ouverture
            <input
              type="date"
              value={date}
              max={civil()}
              onChange={(e) => open(e.target.value)}
            />
          </label>
          <label>
            Durée fabricant après ouverture
            <input
              inputMode="numeric"
              value={life}
              onChange={(e) => days(e.target.value)}
            />
          </label>
          <select
            aria-label="Unité de durée"
            value={unit}
            onChange={(e) => choose(e.target.value as typeof unit)}
          >
            {["jours", "mois", "ans"].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </>
      )}
      <div className="n-switch">
        <button aria-pressed={!cups} onClick={() => set(false)}>
          Volume
        </button>
        <button aria-pressed={cups} onClick={() => set(true)}>
          Capsules
        </button>
      </div>
      {!cups ? (
        <label>
          Volume utilisé (ml)
          <input
            inputMode="decimal"
            value={input}
            onChange={(e) => fill(e.target.value)}
          />
        </label>
      ) : (
        lines.map((l, i) => {
          const change = (patch: Partial<typeof l>) => {
            confirm(false);
            edit(lines.map((x) => (x === l ? { ...x, ...patch } : x)));
          };
          return (
            <div key={l.size}>
              <div className="tm-flex">
                <Cup rank={i} fill={l.number ? l.fill : 0} />
                <label>
                  Nombre {l.size}
                  <input
                    placeholder="0"
                    inputMode="numeric"
                    value={l.number}
                    onChange={(e) => change({ number: e.target.value })}
                  />
                </label>
                <label>
                  Remplissage
                  <select
                    value={l.fill}
                    onChange={(e) =>
                      change({ fill: Number(e.target.value) as typeof l.fill })
                    }
                  >
                    {[25, 50, 75, 100].map((n) => (
                      <option key={n} value={n}>
                        {n} %
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              {Number(l.number) > 0 && (
                <>
                  <label>
                    Contenance {l.size} (ml)
                    <input
                      inputMode="decimal"
                      value={l.capacity}
                      onChange={(e) => change({ capacity: e.target.value })}
                    />
                  </label>
                  <select
                    aria-label={"Référence " + l.size}
                    value={l.productId}
                    onChange={(e) => change({ productId: e.target.value })}
                  >
                    <option value="">Sans déduction</option>
                    {source.products
                      .filter(
                        (p) =>
                          !p.archivedAt &&
                          p.unit === "piece" &&
                          (!p.cupSize || p.cupSize === l.size) &&
                          !ink(
                            source.categories.find(
                              (c) => c.id === p.categoryId,
                            ),
                          ),
                      )
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                  </select>
                </>
              )}
            </div>
          );
        })
      )}
      {missing && (
        <label>
          <input
            type="checkbox"
            checked={skip}
            onChange={(e) => confirm(e.target.checked)}
          />{" "}
          Confirmer sans déduire les tailles non liées
        </label>
      )}
      {err && <p role="alert">{err}</p>}
      <button className="n-outline" onClick={commit}>
        Ajouter la dose
      </button>
    </div>
  );
}
export function Supplies({
  draft,
  change,
}: {
  draft: PracticeDraft;
  change: (d: PracticeDraft) => void;
}) {
  const { source } = useStudio(),
    p = asPractice(draft);
  const [q, search] = useState(""),
    [fav, star] = useState(false),
    [id, pick] = useState(""),
    [lot, select] = useState(""),
    [qty, count] = useState("1"),
    [proposal, resolve] = useState<number>();
  const product = source.products.find((x) => x.id === id && !x.archivedAt);
  const parts = product ? stockParts(source, product) : [];
  const chosen = parts.find((b) => b.lot.id + "/" + (b.key ?? "") === lot);
  const linked = linkedCups(p.doses);
  function update(
    doses: Dose[],
    consumables = draft.consumables,
    extras = p.extras,
    suggestions = p.suggestions,
  ) {
    change({
      ...draft,
      consumables,
      practice: {
        ...p,
        doses,
        suggestions,
        extras: [...new Set(extras)].filter(
          (x) =>
            linkedCups(doses).has(x) &&
            consumables.some(
              (c) => source.lots.find((l) => l.id === c.lotId)?.productId === x,
            ),
        ),
      },
    });
  }
  function reset() {
    resolve(undefined);
    pick("");
    select("");
    count("1");
    search("");
    star(false);
  }
  const active = source.products.filter(
    (x) =>
      !x.archivedAt &&
      (!fav || x.favorite) &&
      (x.name + " " + x.reference).toLowerCase().includes(q.toLowerCase()),
  );
  const lines = draft.consumables;
  const enough =
    chosen &&
    +qty > 0 &&
    Number.isSafeInteger(+qty) &&
    +qty + (lines.find((x) => x.lotId === chosen.lot.id)?.quantity ?? 0) <=
      chosen.amount;
  return (
    <div className="tm-box">
      <small>
        Déduction uniquement après confirmation finale. N’ajoutez pas une sortie
        déjà effectuée dans Stocks.
      </small>
      {p.suggestions.map((v, i) => {
        const item = source.products.find((x) => x.id === v.productId);
        return (
          <div key={i}>
            <b>
              {v.quantity} × {item?.name} {item?.archivedAt && " · Archivé"}
            </b>
            <div className="tm-flex">
              <button
                onClick={() => {
                  reset();
                  resolve(i);
                  pick(item?.archivedAt ? "" : v.productId);
                  count(String(v.quantity));
                }}
              >
                Confirmer ou remplacer
              </button>
              <button
                onClick={() => {
                  reset();
                  update(
                    p.doses,
                    lines,
                    p.extras,
                    p.suggestions.filter((x) => x !== v),
                  );
                }}
              >
                Retirer
              </button>
            </div>
          </div>
        );
      })}
      {lines.map((x) => {
        const l = source.lots.find((v) => v.id === x.lotId);
        return (
          <div className="tm-flex" key={x.lotId}>
            <span>
              {x.quantity} ×{" "}
              {source.products.find((v) => v.id === l?.productId)?.name} ·{" "}
              {l?.number ?? "Sans numéro"}{" "}
              {l && linked.has(l.productId) && " · Supplément"}
            </span>
            <button
              aria-label="Retirer ce lot"
              onClick={() =>
                update(
                  p.doses,
                  lines.filter((y) => x !== y),
                )
              }
            >
              <Trash2 />
            </button>
          </div>
        );
      })}
      {p.doses.map((d) => {
        const l = source.lots.find((x) => x.id === d.lotId);
        return (
          <div className="tm-flex" key={d.id}>
            <span>
              {source.products.find((x) => x.id === d.productId)?.name} ·{" "}
              {l?.number} · Flacon{" "}
              {(l?.bottles?.findIndex((b) => b.key === d.key) ?? -1) + 1}
              <small>
                {summary(d.input)}{" "}
                {d.skip
                  ? " · Taille sans déduction"
                  : d.input.mode === "mix"
                    ? " · Capsules liées"
                    : ""}
              </small>
            </span>
            <button
              aria-label="Retirer cette dose"
              onClick={() => update(p.doses.filter((x) => x !== d))}
            >
              <Trash2 />
            </button>
          </div>
        );
      })}
      {proposal !== undefined && (
        <b>
          Proposition {proposal + 1} · Confirmez le produit et la quantité
          réelle
        </b>
      )}
      <div className="tm-flex">
        <input
          type="search"
          aria-label="Chercher un consommable"
          placeholder="Nom ou référence"
          value={q}
          onChange={(e) => {
            search(e.target.value);
            pick("");
            select("");
          }}
        />
        <button
          aria-label="Favoris"
          aria-pressed={fav}
          onClick={() => {
            star(!fav);
            pick("");
            select("");
          }}
        >
          <Star fill={fav ? "currentColor" : "none"} />
        </button>
      </div>
      <label>
        Consommable
        <select
          value={id}
          onChange={(e) => {
            pick(e.target.value);
            select("");
          }}
        >
          <option value="">Choisir une référence</option>
          {active.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name} · {x.reference}
            </option>
          ))}
        </select>
      </label>
      {product && (
        <label>
          Lot ou flacon
          <select value={lot} onChange={(e) => select(e.target.value)}>
            <option value="">
              {parts.length ? "Choisir la provenance" : "Aucun stock"}
            </option>
            {parts.map((b, i) => {
              const key = b.lot.id + "/" + (b.key ?? "");
              return (
                <option
                  value={key}
                  key={key}
                  disabled={
                    !!b.block ||
                    p.doses.some((d) => d.lotId === b.lot.id && d.key === b.key)
                  }
                >
                  {i === 0 && !b.block ? "Proposé · " : ""}
                  {b.lot.number ?? "Sans numéro"} ·{" "}
                  {b.key ? "Flacon " + b.index : b.amount + " disponibles"}{" "}
                  {b.date} {b.block}
                </option>
              );
            })}
          </select>
        </label>
      )}
      {chosen &&
        product &&
        (chosen.key ? (
          <DoseForm
            key={lot}
            part={chosen}
            product={product}
            add={(d) => {
              const additions = [...linkedCups([d])].filter((x) =>
                lines.some(
                  (c) =>
                    source.lots.find((l) => l.id === c.lotId)?.productId === x,
                ),
              );
              if (
                additions.length &&
                !window.confirm(
                  "Les capsules déjà saisies sont-elles supplémentaires aux capsules du dosage ?",
                )
              )
                return;
              update(
                [...p.doses, d],
                lines,
                [...p.extras, ...additions],
                p.suggestions.filter((_, i) => i !== proposal),
              );
              reset();
            }}
          />
        ) : (
          <>
            <label>
              Quantité réelle
              <input
                inputMode="numeric"
                value={qty}
                onChange={(e) => count(e.target.value)}
              />
            </label>
            {!enough && <small>Quantité invalide ou stock insuffisant.</small>}
            <button
              className="n-outline"
              disabled={!enough}
              onClick={() => {
                const lotId = chosen.lot.id,
                  old = lines.find((x) => x.lotId === lotId);
                update(
                  p.doses,
                  old
                    ? lines.map((x) =>
                        x === old
                          ? { lotId, quantity: x.quantity + Number(qty) }
                          : x,
                      )
                    : [...lines, { lotId, quantity: Number(qty) }],
                  [...p.extras, id],
                  p.suggestions.filter((_, i) => i !== proposal),
                );
                reset();
              }}
            >
              <Plus />
              {linked.has(id)
                ? "Ajouter des capsules supplémentaires"
                : "Ajouter le lot"}
            </button>
          </>
        ))}
    </div>
  );
}
