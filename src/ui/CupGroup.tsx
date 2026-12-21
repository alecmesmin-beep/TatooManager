import { ChevronRight, Minus, Plus } from "lucide-react";
import { sizes } from "../domain/capsules";
import type { Source } from "../domain/dashboard";
import type { stockRows } from "../domain/stockRows";
import { Cup } from "./Cup";
import { Photo, type Item } from "./Product";

type Members = ReturnType<typeof stockRows>["members"];
function status(stock: number, threshold: number) {
  return !stock
    ? ["red", "×", "Rupture"]
    : stock <= threshold
      ? ["warm", "●", "Stock faible"]
      : ["green", "✓", "Disponible"];
}
export function CupGroup({
  members,
  source,
  total,
  expanded,
  toggle,
  targeted,
  detail,
  adjust,
}: {
  members: Members;
  source: Source;
  total: number;
  expanded: boolean;
  toggle: () => void;
  targeted: boolean;
  detail: (id: string) => void;
  adjust: (item: Item, remove: boolean) => void;
}) {
  const photo = members.find(({ item }) => item.photoId)?.item;
  const category = source.categories.find(
    (c) => c.id === members[0].item.categoryId,
  );
  const groups = [...sizes, "Taille à préciser"]
    .map((size, rank) => ({
      size,
      rank,
      rows: members.filter((m) => m.rank === rank),
    }))
    .filter((g) => g.rows.length);
  return (
    <div className="cup-group">
      <button className="cup-toggle" aria-expanded={expanded} onClick={toggle}>
        {photo ? (
          <Photo source={source} p={photo} />
        ) : (
          <span aria-hidden className="product-photo cup-photo" />
        )}
        <span className="cup-heading">
          <b>Capsules</b>
          <strong>
            {total} disponible{total === 1 ? "" : "s"}
          </strong>
          <ChevronRight size={19} />
        </span>
        <span className="cup-category">
          {category?.name}
          {targeted ? " · Résultats visibles" : ""}
        </span>
        {!expanded && (
          <span className="cup-pills">
            {groups.map(({ size, rows }) => {
              const n = rows.reduce((v, r) => v + r.item.quantity, 0);
              const [tone, icon, state] = status(
                n,
                rows.reduce((v, r) => v + r.item.alertAt, 0),
              );
              return (
                <span key={size} data-tone={tone}>
                  <i aria-hidden>{icon}</i>
                  {size} · {n}
                  <span className="sr-only"> · {state}</span>
                </span>
              );
            })}
          </span>
        )}
      </button>
      {expanded && (
        <div className="cup-sizes">
          {groups.map(({ size, rank, rows }) =>
            rows.map(({ item, volume }) => {
              const [tone, , state] = status(item.quantity, item.alertAt);
              const title = "Capsules " + size + " · " + item.reference;
              return (
                <div key={item.id} className="stock-row">
                  <button
                    className="item-head"
                    aria-label={
                      title +
                      " · " +
                      (volume ?? "") +
                      " · " +
                      item.quantity +
                      " · " +
                      state
                    }
                    onClick={() => detail(item.id)}
                  >
                    <span className="cup-slot">
                      {rank < 3 ? (
                        <Cup rank={rank} />
                      ) : (
                        <Photo source={source} p={item} />
                      )}
                    </span>
                    <span className="cup-label">
                      <b>{size}</b>
                      {volume}
                      {(rows.length > 1 || rank === 3) && (
                        <small>{item.reference}</small>
                      )}
                    </span>
                  </button>
                  <button
                    aria-label={"Retirer " + title}
                    disabled={!item.quantity}
                    onClick={() => adjust(item, true)}
                  >
                    <Minus />
                  </button>
                  <strong className={tone}>{item.quantity}</strong>
                  <button
                    aria-label={"Ajouter " + title}
                    onClick={() => adjust(item, false)}
                  >
                    <Plus />
                  </button>
                </div>
              );
            }),
          )}
        </div>
      )}
    </div>
  );
}
