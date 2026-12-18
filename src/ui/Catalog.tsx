import { orders, stockRows } from "../domain/stockRows";
import { Family } from "./Family";
import { sizes } from "../domain/capsules";
import { Journal } from "./Journal";
import { Counts } from "./Counts";
import { tone, flag } from "./LotState";
import { Groups } from "./Ink";
import { ink } from "../domain/lots";
import { fresh, matches } from "../domain/cartridges";
import { CartridgeFilters } from "./Filters";
import { stockParts } from "../domain/lots";
import { Inventory } from "./Inventory";
import { useState, useEffect, type ReactNode } from "react";
import {
  Star,
  Search,
  SlidersHorizontal,
  Plus,
  Minus,
  Pencil,
  ChevronRight,
  Copy,
  Archive,
  Boxes,
  FileSpreadsheet,
  ChartNoAxesColumn,
  SquarePlus,
} from "lucide-react";
import {
  money,
  Photo,
  Adjust,
  Top,
  Editor,
  useTask,
  subtitle,
  type Item,
  type CatalogProps,
} from "./Product";
import { Categories, CsvView, Restock } from "./StockTools";
import { packOf, plural, unit, normalize, ordered } from "../domain/catalog";
import { StockStats } from "./Dashboard";

type Screen =
  | "family"
  | "list"
  | "detail"
  | "edit"
  | "copy"
  | "create"
  | "categories"
  | "restock"
  | "csv";
export const pages = [
  "mouvements",
  "inventaire",
  "lots",
  "stocks",
  "product",
  "add",
  "remove",
  "categories",
  "restock",
  "csv",
  "low",
  "out",
];
export function Catalog({ page, ...props }: CatalogProps & { page: string }) {
  const { data, source, commit, mask } = props;
  const [screen, navigate] = useState<Screen>(
    page.startsWith("fiche/")
      ? "detail"
      : page === "product"
        ? "create"
        : page === "categories" || page === "restock" || page === "csv"
          ? page
          : "list",
  );
  const sortKey = "TatooManager.sort." + (props.demo ? "demo" : "personal");
  const [opened, toggle] = useState(false);
  const [facets, changeFacets] = useState(fresh);
  const [id, select] = useState(page.split("/")[1] ?? ""),
    [query, search] = useState(""),
    [cat, category] = useState(""),
    [filters, expand] = useState(false),
    [favorite, star] = useState(false),
    [sort, setSort] = useState(() => {
      try {
        const v = localStorage.getItem(sortKey);
        if (v && orders.includes(v)) return v;
      } catch {
        /* stockage privé */
      }
      return orders[0];
    }),
    [brand, filterBrand] = useState("");
  function order(value: string) {
    setSort(value);
    more(5);
    try {
      localStorage.setItem(sortKey, value);
    } catch {
      /* garder en mémoire */
    }
  }
  const [status, filter] = useState(
    page === "low" ? 1 : page === "out" ? 2 : 0,
  );
  const [pick, choose] = useState(
    page === "add" || page === "remove" ? page : "",
  );
  const [adjust, open] = useState<{ item: Item; remove: boolean }>();
  const [limit, more] = useState(5);
  const [bottle, viewBottle] = useState("");
  const [history, show] = useState<number>();
  const { feedback, run, busy } = useTask();
  const active = ordered(source);
  const p = data.products.find((r) => r.id === id);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [screen]);
  if (page === "inventaire")
    return <Counts {...props} back={() => (location.hash = "stocks")} />;
  if (page === "mouvements" || history !== undefined)
    return (
      <Journal
        {...props}
        product={id}
        back={() => {
          if (history === undefined) location.hash = "plus";
          else {
            show(undefined);
            requestAnimationFrame(() => window.scrollTo(0, history));
          }
        }}
      />
    );
  if (bottle)
    return (
      <Inventory
        {...props}
        initial={bottle}
        returnToProduct={() => viewBottle("")}
      />
    );
  if (page.startsWith("lots/"))
    return (
      <Inventory
        {...props}
        initial={page.slice(5)}
        returnToProduct={() => (location.hash = "alertes")}
      />
    );
  if (page === "lots") return <Inventory {...props} />;
  function back() {
    if (page !== "stocks") location.hash = "stocks";
    navigate("list");
    show(undefined);
  }
  function detail(id: string) {
    select(id);
    navigate("detail");
    show(undefined);
  }
  const other = screen === "create" || screen === "edit" || screen === "copy";
  const cartridges = active.find(
    (c) =>
      c.id === cat &&
      (c.icon === "Cartouches" || normalize(c.name) === "cartouches"),
  );
  function switchCategory(id: string) {
    category(id);
    expand(false);
    changeFacets(fresh());
    star(false);
    filterBrand("");
    more(5);
  }
  const baseRows = data.products.filter(
    (p) =>
      (!cat || !active.some((c) => c.id === cat) || p.categoryId === cat) &&
      (!favorite || p.favorite) &&
      (!brand || brand === p.brandId) &&
      (!status ||
        (status === 2
          ? !p.quantity
          : p.quantity > 0 && p.quantity <= p.alertAt)) &&
      normalize(
        [
          p.reference,
          p.name,
          p.location,
          p.model,
          p.color,
          p.configuration,
          subtitle(source, p),
        ].join(" "),
      ).includes(normalize(query)),
  );
  const visible = cartridges
    ? baseRows.filter((p) => matches(p, facets))
    : baseRows;
  const { rows: list, members } = stockRows(source, visible, sort);
  const targeted = !!normalize(query);
  const expanded = opened;
  function renderItem(item: Item, label?: string) {
    return (
      <div className="stock-row" key={item.id}>
        <button
          className="item-head"
          aria-label={item.name}
          onClick={() =>
            pick ? adjustItem(item, pick === "remove") : detail(item.id)
          }
        >
          <Photo p={item} source={source} />
          <div>
            <b>
              {item.favorite ? "★ " : ""}
              {item.name === "Cartouches " + item.reference
                ? item.reference
                : item.name}
            </b>
            <span>{subtitle(source, item)}</span>
            {label && (
              <span>
                {label} · {item.reference} · Seuil {item.alertAt}
              </span>
            )}
          </div>
        </button>
        <button
          aria-label={"Retirer " + item.reference}
          onClick={() => adjustItem(item, true)}
        >
          <Minus />
        </button>
        <strong
          className={
            !item.quantity ? "red" : item.quantity <= item.alertAt ? "warm" : ""
          }
        >
          {item.quantity}
        </strong>
        <button
          aria-label={"Ajouter " + item.reference}
          onClick={() => adjustItem(item, false)}
        >
          <Plus />
        </button>
      </div>
    );
  }
  function adjustItem(item: Item, remove: boolean) {
    open({ item, remove });
  }
  function itemPage(p: Item) {
    const isInk = ink(active.find((c) => c.id === p.categoryId));
    const pack = packOf(p);
    const parts = stockParts(source, p);
    const blocked = (state: string) =>
      parts.reduce((sum, b) => sum + (b.block === state ? b.amount : 0), 0);
    const values: [string, ReactNode][] = [
      [
        "Stock disponible",
        <span
          className={
            !p.quantity ? "red" : p.quantity <= p.alertAt ? "warm" : ""
          }
        >
          {p.quantity} {plural(unit(p), p.quantity)}
        </span>,
      ],
      ["Seuil d’alerte", p.alertAt + " " + plural(unit(p), p.alertAt)],
      [
        "Diamètre",
        p.diameter && p.diameter.toFixed(2).replace(".", ",") + " mm",
      ],
      ["Conditionnement", pack.size + " par " + pack.name],
      ["Prix par " + pack.name, money(pack.cents, mask)],
      [
        "Coût unitaire",
        money(
          pack.cents === undefined ? undefined : pack.cents / pack.size,
          mask,
          5,
        ),
      ],
      ["Référence", p.reference],
      ["Catégorie", source.categories.find((c) => c.id === p.categoryId)?.name],
      ["Stock physique", p.physical],
      ["À documenter", blocked("À documenter")],
      ["Périmé", blocked("Périmé")],
      ["Quarantaine", blocked("Quarantaine")],
      ["Stock cible", p.target],
      ["Emplacement", p.location],
      ["Modèle", p.model],
      ["Configuration", p.configuration],
      ["Aiguilles", p.needles],
      ["Taper", p.taper],
      ["Couleur", p.color],
      ["Gamme", p.range],
      ["Contenance", p.capacity && p.capacity + " ml"],
      ["Description", p.description],
      ["Notes", p.notes],
    ];
    function table(info: typeof values) {
      return (
        <dl>
          {info
            .filter(([, v]) => v !== undefined && v !== "")
            .map(([label, v]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{v}</dd>
              </div>
            ))}
        </dl>
      );
    }
    return (
      <>
        <Top title="Fiche produit" back={back}>
          <button
            aria-label="Modifier le produit"
            onClick={() => navigate("edit")}
          >
            <Pencil />
          </button>
        </Top>
        {isInk ? (
          <Groups
            {...props}
            p={p}
            show={(id) => {
              viewBottle(id);
              window.scrollTo(0, 0);
            }}
          />
        ) : (
          <>
            <Photo wide source={source} p={p} />
            <div className="product-name">
              <div>
                <h2>{p.name}</h2>
                <span>{subtitle(source, p, true)}</span>
              </div>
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
                  ? "En rupture"
                  : p.quantity <= p.alertAt
                    ? "Stock faible"
                    : "En stock"}
              </b>
            </div>
          </>
        )}{" "}
        {!isInk && (
          <div className="surface specs">{table(values.slice(0, 6))}</div>
        )}
        <button className="gold cta" onClick={() => adjustItem(p, false)}>
          <Plus />
          Ajouter du stock
        </button>
        {!isInk &&
          stockParts(source, p).map((b, i) => (
            <button
              className={"text-button " + tone(b)}
              key={i}
              onClick={() => viewBottle(b.lot.id + "/" + (b.key ?? ""))}
            >
              Lot {b.lot.number ?? "Sans numéro"} · {b.amount} · {flag(b)}
            </button>
          ))}
        <button className="cancel" onClick={() => show(window.scrollY)}>
          Voir les mouvements <ChevronRight />
        </button>
        <div className="line-actions">
          <button onClick={() => adjustItem(p, true)}>
            <Minus />
            Retirer
          </button>
          <button
            aria-pressed={!!p.favorite}
            onClick={() => run(() => commit({ kind: "favorite", id }, source))}
          >
            <Star fill={p.favorite ? "currentColor" : "none"} />
            Favori
          </button>
        </div>
        <div className="surface specs">
          {table(values.slice(isInk ? 0 : 6))}
        </div>
        {feedback}
        <div className="line-actions">
          <button onClick={() => navigate("copy")}>
            <Copy />
            Dupliquer
          </button>
          <button
            className="red"
            disabled={busy}
            onClick={() => {
              if (confirm("Archiver ce produit en conservant son historique ?"))
                run(async () => {
                  await commit({ kind: "archive", id }, source);
                  back();
                });
            }}
          >
            <Archive />
            Archiver
          </button>
        </div>
      </>
    );
  }
  function listing() {
    return (
      <>
        <Top title="Produits et stocks">
          <button
            aria-label="Nouveau produit"
            onClick={() => navigate("create")}
          >
            <SquarePlus />
          </button>
        </Top>
        {pick && (
          <button className="text-button" onClick={() => choose("")}>
            {pick === "remove" ? "Retirer" : "Ajouter"} du stock · Choisir un
            produit ×
          </button>
        )}
        <div className="surface search-stock">
          <Search />
          <input
            type="search"
            aria-label="Rechercher un produit"
            placeholder="Rechercher un produit"
            value={query}
            onChange={(e) => {
              search(e.target.value);
              toggle(!!normalize(e.target.value));
            }}
          />
          <button
            aria-label="Filtres et tri"
            aria-expanded={filters}
            onClick={() => expand(!filters)}
          >
            <SlidersHorizontal />
          </button>
        </div>
        <label className="stock-sort">
          Trier par
          <select value={sort} onChange={(e) => order(e.target.value)}>
            {orders.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <div className="chips">
          <button
            className={!cat ? "gold" : ""}
            onClick={() => switchCategory("")}
          >
            Tous
          </button>
          {active.map((c) => (
            <button
              key={c.id}
              className={cat === c.id ? "gold" : ""}
              onClick={() => switchCategory(c.id)}
            >
              {c.name}
            </button>
          ))}
        </div>
        {cartridges && (
          <CartridgeFilters
            key={cat + String(filters) + sort}
            {...props}
            c={cartridges}
            rows={baseRows}
            value={facets}
            set={changeFacets}
            sort={sort}
            order={order}
            open={filters}
            close={expand}
          />
        )}
        {!cartridges && filters && (
          <div className="surface specs">
            <label>
              Marque
              <select
                value={brand}
                onChange={(e) => filterBrand(e.target.value)}
              >
                <option value="">Toutes</option>
                {source.brands.map((b) => (
                  <option value={b.id} key={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </label>
            <button
              className="text-button"
              aria-pressed={favorite}
              onClick={() => star(!favorite)}
            >
              <Star fill={favorite ? "currentColor" : "none"} />
              Favoris uniquement
            </button>
            <button
              className="text-button"
              onClick={() => {
                star(false);
                order(orders[0]);
                filterBrand("");
                switchCategory("");
                filter(0);
                search("");
              }}
            >
              Tout réinitialiser
            </button>
          </div>
        )}
        {!cartridges && (
          <div className="surface">
            <StockStats
              data={data}
              selected={status}
              select={(n) => {
                filter(n);
                switchCategory("");
                search("");
                star(false);
                filterBrand("");
              }}
            />
          </div>
        )}
        <div className="surface products">
          {list.slice(0, limit).map((row) =>
            row.item ? (
              renderItem(row.item)
            ) : (
              <div key={row.id} className="cup-group">
                <button
                  className="cup-toggle"
                  aria-expanded={expanded}
                  onClick={() => {
                    toggle(!opened);
                  }}
                >
                  <b>Capsules</b>
                  <strong>{row.quantity} disponibles</strong>
                  <ChevronRight />
                  {targeted && <small>Résultats visibles</small>}
                  {members.map(
                    ({ item, rank }) =>
                      item.quantity <= item.alertAt && (
                        <small
                          key={item.id}
                          className={item.quantity ? "warm" : "red"}
                        >
                          {sizes[rank] ?? "Taille à préciser"} ·{" "}
                          {item.quantity ? "⚠ Stock faible" : "⊘ Rupture"} ·{" "}
                          {item.reference}
                        </small>
                      ),
                  )}
                </button>
                {expanded &&
                  members.map(({ item, label }) => renderItem(item, label))}
              </div>
            ),
          )}
          {!list.length && (
            <p className="empty">
              {data.products.length
                ? "Aucun résultat"
                : "Aucune référence active"}
            </p>
          )}
          <button className="restock-link" onClick={() => navigate("restock")}>
            À réapprovisionner ({data.low + data.out}) <ChevronRight />
          </button>
        </div>
        {list.length > limit && (
          <button className="cancel" onClick={() => more(limit + 50)}>
            Voir plus ·{" "}
            {list
              .slice(limit)
              .reduce((n, row) => n + (row.item ? 1 : members.length), 0)}{" "}
            autres références
          </button>
        )}
        <div className="line-actions">
          <button onClick={() => navigate("categories")}>
            <Boxes />
            Catégories
          </button>
          <button onClick={() => navigate("csv")}>
            <FileSpreadsheet />
            Import et export CSV
          </button>
        </div>
        <button className="text-button" onClick={() => navigate("family")}>
          Capsules · S, M et L
        </button>
        <a className="text-button" href="#inventaire">
          {source.operations?.draft
            ? "Reprendre l’inventaire"
            : "Faire un inventaire"}
        </a>
        <a className="text-button" href="#lots">
          <ChartNoAxesColumn />
          Lots et péremptions
        </a>
      </>
    );
  }
  return (
    <div className="catalog">
      {screen === "family" ? (
        <Family
          {...props}
          show={detail}
          add={(item) => adjustItem(item, false)}
          back={back}
        />
      ) : other ? (
        <Editor
          {...props}
          key={screen}
          original={screen === "create" ? undefined : p}
          copy={screen === "copy"}
          done={detail}
          back={screen === "create" ? back : () => navigate("detail")}
        />
      ) : screen === "categories" ? (
        <Categories {...props} back={back} />
      ) : screen === "restock" ? (
        <Restock {...props} back={back} />
      ) : screen === "csv" ? (
        <CsvView {...props} back={back} />
      ) : screen === "detail" && p ? (
        itemPage(p)
      ) : (
        listing()
      )}
      {adjust && (
        <Adjust
          {...props}
          {...adjust}
          close={() => {
            open(undefined);
            choose("");
          }}
        />
      )}
    </div>
  );
}
