import { useState } from "react";
import { Star, SlidersHorizontal } from "lucide-react";
import {
  config,
  diameter,
  fresh,
  matches,
  names,
  toggle,
  type Filters,
  type Family,
} from "../domain/cartridges";
import { plural, type Category } from "../domain/catalog";
import { Modal } from "./Navigation";
import { useTask, type Item, type CatalogProps } from "./Product";
export function CartridgeFilters({
  c,
  rows,
  value,
  set,
  sort,
  order,
  open,
  close,
  source,
  demo,
  commit,
}: CatalogProps & {
  c: Category;
  rows: Item[];
  value: Filters;
  set: (v: Filters) => void;
  sort: string;
  order: (v: string) => void;
  open: boolean;
  close: (v: boolean) => void;
}) {
  const [draft, edit] = useState(value),
    [sortBy, sortDraft] = useState(sort),
    [saving, save] = useState(false),
    [name, rename] = useState("");
  const { run, busy, feedback } = useTask();
  const products = source.products.filter(
    (p) => p.categoryId === c.id && !p.archivedAt,
  );
  const choices = [
    ...new Set([
      ...Object.keys(names),
      ...products.map(config),
      "Sans configuration",
    ]),
  ];
  const count = (f: Filters) => {
    const n = rows.filter((p) => matches(p, f)).length;
    return n + " " + plural("référence", n);
  };
  function group(k: Family, title: string, values: (string | undefined)[]) {
    return (
      <fieldset>
        <legend>{title}</legend>
        <div className="options">
          {[...new Set(values.map((v) => v ?? "Non renseigné"))].map((v) => (
            <button
              key={v}
              className={draft[k].includes(v) ? "gold" : ""}
              aria-pressed={draft[k].includes(v)}
              onClick={() => edit(toggle(draft, k, v))}
            >
              {k === "brand"
                ? (source.brands.find((b) => b.id === v)?.name ?? v)
                : v}
            </button>
          ))}
        </div>
      </fieldset>
    );
  }
  const presets = c.presets ?? [];
  return (
    <>
      <div className="chips configurations">
        <button
          className={!value.configuration.length ? "gold" : ""}
          onClick={() => set({ ...value, configuration: [] })}
        >
          Tous
        </button>
        {choices.map((v) => (
          <button
            key={v}
            aria-pressed={value.configuration.includes(v)}
            className={value.configuration.includes(v) ? "gold" : ""}
            onClick={() => set({ ...value, configuration: [v] })}
          >
            {v}
          </button>
        ))}
      </div>
      <div className="filter-count">
        <b>{count(value)}</b>
        <button onClick={() => close(true)}>
          <SlidersHorizontal />
          Filtres
        </button>
      </div>
      {open && (
        <Modal
          demo={demo}
          close={() => close(false)}
          sheet={{
            title: "Filtres avancés",
            content: (
              <div className="catalog facets">
                {group("configuration", "Configuration", choices)}
                {group("diameter", "Diamètre (mm)", [
                  "0,25",
                  "0,30",
                  "0,35",
                  "0,40",
                  ...products.map(diameter),
                ])}
                {group("needles", "Aiguilles", [
                  "1",
                  "3",
                  "5",
                  "7",
                  "9",
                  "11",
                  "13",
                  ...products.map((p) => p.needles?.toString()),
                ])}
                {group("taper", "Taper", [
                  "Medium",
                  "Long",
                  "Extra Long",
                  ...products.map((p) => p.taper),
                ])}
                {group(
                  "brand",
                  "Marque",
                  products.map((p) => p.brandId),
                )}
                {group("status", "Disponibilité", [
                  "Disponible",
                  "Stock faible",
                  "Épuisé",
                ])}
                <button
                  aria-pressed={draft.favorite}
                  className="text-button"
                  onClick={() => edit({ ...draft, favorite: !draft.favorite })}
                >
                  <Star fill={draft.favorite ? "currentColor" : "none"} />
                  Favoris uniquement
                </button>
                <label>
                  Trier par
                  <select
                    value={sortBy}
                    onChange={(e) => sortDraft(e.target.value)}
                  >
                    {[
                      "Initial",
                      "Nom",
                      "Stock croissant",
                      "Stock décroissant",
                      "Favoris",
                    ].map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </label>
                <button
                  className="gold cta"
                  onClick={() => {
                    set(draft);
                    order(sortBy);
                    close(false);
                  }}
                >
                  Afficher {count(draft)}
                </button>
                <div className="line-actions">
                  <button
                    onClick={() => {
                      edit(fresh());
                      sortDraft("Initial");
                    }}
                  >
                    Réinitialiser
                  </button>
                  <button onClick={() => close(false)}>Annuler</button>
                </div>
              </div>
            ),
          }}
        />
      )}
      <div className="options">
        {presets.map((v) => (
          <button key={v.name} onClick={() => set(v.filters)}>
            ★ {v.name}
          </button>
        ))}
      </div>
      <button className="text-button" onClick={() => save(!saving)}>
        <Star />
        Enregistrer ce filtre
      </button>
      {saving && (
        <div className="surface batch">
          <label>
            Nom du filtre
            <input
              maxLength={200}
              value={name}
              onChange={(e) => rename(e.target.value)}
            />
          </label>
          {feedback}
          <button
            className="text-button"
            disabled={busy || !name.trim()}
            onClick={() =>
              run(async () => {
                if (presets.some((v) => v.name === name.trim()))
                  throw new Error("Nom déjà utilisé.");
                await commit(
                  {
                    kind: "category",
                    row: {
                      ...c,
                      presets: [
                        ...presets,
                        { name: name.trim(), filters: value },
                      ],
                    },
                  },
                  source,
                );
                save(false);
                rename("");
              })
            }
          >
            Mémoriser
          </button>
        </div>
      )}
    </>
  );
}
