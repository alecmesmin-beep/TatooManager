import { ArrowDown, ArrowUp, Eye, EyeOff, RotateCcw, Star } from "lucide-react";
import { actions, defaults, titles, type Layout } from "../domain/layout";
import { shortcuts } from "./Navigation";
function toggle<T>(values: T[], id: T) {
  return values.includes(id) ? values.filter((v) => v !== id) : [...values, id];
}
export function Personalize({
  layout,
  change,
}: {
  layout: Layout;
  change: (v: Layout) => void;
}) {
  function move(i: number, by: number) {
    const order = [...layout.order];
    [order[i], order[i + by]] = [order[i + by], order[i]];
    change({ ...layout, order });
  }
  return (
    <>
      <h1>Personnalisation</h1>
      <section className="surface panel">
        <label>
          Prénom
          <input
            value={layout.name}
            maxLength={30}
            onChange={(e) => change({ ...layout, name: e.target.value })}
          />
        </label>
        <label>
          Nom du studio
          <input
            value={layout.studio}
            placeholder="Facultatif"
            maxLength={60}
            onChange={(e) => change({ ...layout, studio: e.target.value })}
          />
        </label>
        <label>
          <input
            type="checkbox"
            checked={layout.mask}
            onChange={() => change({ ...layout, mask: !layout.mask })}
          />
          Masquer les montants financiers
        </label>
      </section>
      <div className="section-title">
        <h2>Cartes du tableau de bord</h2>
      </div>
      <div className="surface">
        {layout.order.map((id, i) => {
          const shown = !layout.hidden.includes(id),
            title = titles[id];
          return (
            <div className="row reorder" key={id}>
              <b>{title}</b>
              <button
                aria-label={(shown ? "Masquer " : "Afficher ") + title}
                aria-pressed={shown}
                onClick={() =>
                  change({ ...layout, hidden: toggle(layout.hidden, id) })
                }
              >
                {shown ? <Eye /> : <EyeOff />}
              </button>
              <button
                disabled={!i}
                aria-label={"Monter " + title}
                onClick={() => move(i, -1)}
              >
                <ArrowUp />
              </button>
              <button
                disabled={i === layout.order.length - 1}
                aria-label={"Descendre " + title}
                onClick={() => move(i, 1)}
              >
                <ArrowDown />
              </button>
            </div>
          );
        })}
      </div>
      <button
        className="text-button"
        onClick={() => {
          if (
            confirm("Rétablir l’ordre et la visibilité par défaut des cartes ?")
          )
            change({ ...layout, order: defaults.order, hidden: [] });
        }}
      >
        <RotateCcw />
        Réinitialiser la disposition
      </button>
      <div className="section-title">
        <h2>Actions rapides favorites</h2>
      </div>
      <p className="hint">Les favoris apparaissent en tête du menu +.</p>
      <div className="surface">
        {actions.map((id) => {
          const [name, Icon] = shortcuts[id],
            fav = layout.favorites.includes(id);
          return (
            <button
              className="row"
              key={id}
              aria-pressed={fav}
              onClick={() =>
                change({ ...layout, favorites: toggle(layout.favorites, id) })
              }
            >
              <Icon />
              <b>{name}</b>
              <Star fill={fav ? "currentColor" : "none"} />
            </button>
          );
        })}
      </div>
    </>
  );
}
