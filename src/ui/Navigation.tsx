import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Archive,
  ArrowDownToLine,
  ArrowUpFromLine,
  BadgeEuro,
  Bell,
  Package,
  Boxes,
  FileSpreadsheet,
  CalendarClock,
  ChartNoAxesCombined,
  ChevronRight,
  Euro,
  ClipboardList,
  Database,
  Droplets,
  Ellipsis,
  GraduationCap,
  History,
  House,
  Info,
  NotebookPen,
  PackageCheck,
  PackagePlus,
  PenTool,
  Plus,
  ScanBarcode,
  Search,
  Settings,
  ShoppingBag,
  ShoppingCart,
  SlidersHorizontal,
  Sparkles,
  Star,
  TrendingUp,
  Truck,
  UserPlus,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import type { Source, Dashboard } from "../domain/dashboard";
import { actions, type Action, type Layout } from "../domain/layout";

type Link = [string, string, LucideIcon, number?];
const groups: [string, Link[]][] = [
  [
    "Gestion",
    [
      ["stocks", "Produits et stocks", Package],
      ["categories", "Catégories", Boxes],
      ["restock", "À réapprovisionner", ShoppingBag],
      ["csv", "Import et export CSV", FileSpreadsheet],
      ["lots", "Lots et péremptions", CalendarClock],
      ["mouvements", "Historique des mouvements", History],
      ["commandes", "Commandes", ShoppingCart],
      ["fournisseurs", "Fournisseurs", Truck],
    ],
  ],
  [
    "Studio",
    [
      ["clients", "Clients", Users],
      ["seances", "Séances", NotebookPen],
      ["entrainements", "Entraînements", GraduationCap],
      ["registre", "Registre de traçabilité", ClipboardList, 10],
      ["suivi", "Suivi de cicatrisation", Droplets, 9],
    ],
  ],
  [
    "Pilotage",
    [
      ["finances", "Finances", Euro],
      ["statistiques", "Statistiques", ChartNoAxesCombined, 12],
      ["progression", "Progression", TrendingUp],
      ["alertes", "Alertes", Bell],
    ],
  ],
  [
    "Application",
    [
      ["sauvegardes", "Sauvegardes", Archive],
      ["stockage", "Stockage", Database],
      ["personnalisation", "Personnalisation", SlidersHorizontal],
      ["parametres", "Paramètres", Settings],
      ["apropos", "À propos", Info],
    ],
  ],
];
export const links = groups.flatMap(([, items]) => items);
export const shortcuts: Record<Action, [string, LucideIcon, number]> = {
  tattoo: ["Nouvelle séance de tatouage", PenTool, 8],
  training: ["Nouvel entraînement", GraduationCap, 9],
  product: ["Ajouter un produit", PackagePlus, 4],
  add: ["Ajouter du stock", ArrowDownToLine, 4],
  remove: ["Retirer du stock", ArrowUpFromLine, 4],
  nouvelle: ["Nouvelle commande", ShoppingCart, 7],
  receive: ["Réceptionner une commande", PackageCheck, 7],
  client: ["Nouveau client", UserPlus, 8],
  expense: ["Enregistrer une dépense", BadgeEuro, 11],
  income: ["Enregistrer une recette", Euro, 11],
  scan: ["Scanner un produit", ScanBarcode, 13],
};
export type Sheet = { title: string; content: ReactNode };
export type Open = (sheet: Sheet | null) => void;
export function Modal({
  sheet,
  close,
  demo,
}: {
  sheet: Sheet;
  close: () => void;
  demo: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    dialog.querySelector<HTMLInputElement>('input[type="search"]')?.focus();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="modal-title"
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="sheet">
        <div className="sheet-head">
          <h2 id="modal-title">{sheet.title}</h2>
          {demo && <small>Démo</small>}
          <button aria-label="Fermer" onClick={close}>
            <X />
          </button>
        </div>
        {sheet.content}
      </div>
    </dialog>
  );
}
function RowLink({ link, onSelect }: { link: Link; onSelect?: () => void }) {
  const [id, label, Icon, mission] = link;
  return (
    <a className="row" href={"#" + id} onClick={onSelect}>
      <Icon />
      <b>{label}</b>
      {mission && <small>À venir</small>}
      <ChevronRight />
    </a>
  );
}
export function More() {
  return (
    <>
      <h1>Plus</h1>
      <div className="group-grid">
        {groups.map(([group, items]) => (
          <section key={group}>
            <h2 className="eyebrow">{group}</h2>
            <div className="surface">
              {items.map((link) => (
                <RowLink link={link} key={link[0]} />
              ))}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
export function Soon({ mission }: { mission: number }) {
  return (
    <div className="empty">
      <Sparkles />
      <b>À venir · Mission {String(mission).padStart(2, "0")}</b>
      <span>
        Cette fonctionnalité sera disponible lors d’une prochaine mise à jour.
      </span>
    </div>
  );
}
export function Quick({
  layout,
  open,
  session = false,
}: {
  layout: Layout;
  open: Open;
  session?: boolean;
}) {
  const choices: Action[] = session
    ? ["tattoo", "training"]
    : [
        ...layout.favorites,
        ...actions.filter((a) => !layout.favorites.includes(a)),
      ];
  return (
    <div className="surface">
      {choices.map((id) => {
        const [name, Icon, mission] = shortcuts[id];
        const label = session
          ? id === "tattoo"
            ? "Tatouage sur peau humaine"
            : "Entraînement sur peau synthétique"
          : name;
        return (
          <button
            key={id}
            className="row"
            onClick={() =>
              mission === 4 ||
              mission === 7 ||
              mission === 8 ||
              id === "training"
                ? (open(null),
                  (location.hash =
                    id === "tattoo" || id === "training"
                      ? "modeles/" + id
                      : id))
                : open({ title: label, content: <Soon mission={mission} /> })
            }
          >
            <Icon />
            <b>{label}</b>
            {!session && layout.favorites.includes(id) && (
              <Star size={15} fill="currentColor" aria-label="Favori" />
            )}
            {mission !== 4 &&
              mission !== 7 &&
              mission !== 8 &&
              id !== "training" && <small>À venir</small>}
            <ChevronRight />
          </button>
        );
      })}
    </div>
  );
}
function normalize(s: string) {
  return s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
}
export function Finder({
  source,
  data,
  open,
}: {
  source: Source;
  data: Dashboard;
  open: Open;
}) {
  const [value, set] = useState("");
  const q = normalize(value);
  const matches = links.filter(([, label]) => normalize(label).includes(q));
  const items = q
    ? [
        ...data.products.map((p) => [
          p.name,
          "Produit · " + p.reference + " · " + p.quantity + " " + p.unit,
        ]),
        ...data.lots.map((l) => [
          l.name,
          "Lot · " + (l.number ?? "Non documenté"),
        ]),
        ...data.visits.map((v) => [
          v.name,
          "Séance · " + new Date(v.at).toLocaleDateString("fr-FR"),
        ]),
        ...source.clients.map((c) => [c.alias, "Client", c.id ?? ""]),
        ...source.orders.map((o) => [o.reference ?? "Brouillon", "Commande"]),
        ...source.suppliers
          .filter((s) => !s.archivedAt)
          .map((s) => [s.name, "Fournisseur"]),
      ].filter((pair) => normalize(pair.slice(0, 2).join(" ")).includes(q))
    : [];
  return (
    <>
      <input
        type="search"
        autoFocus
        aria-label="Rechercher"
        placeholder="Module, produit, lot, séance…"
        value={value}
        onChange={(e) => set(e.target.value)}
      />
      <div className="surface">
        {items.slice(0, 40).map(([label, sub, key], i) =>
          key ? (
            <a
              className="row"
              href={"#clients/" + key}
              key={key}
              onClick={() => open(null)}
            >
              <div>
                <b>{label}</b>
                <span>{sub}</span>
              </div>
              <ChevronRight />
            </a>
          ) : (
            <div className="row" key={i}>
              <div>
                <b>{label}</b>
                <span>{sub}</span>
              </div>
            </div>
          ),
        )}
        {matches.map((link) => (
          <RowLink link={link} key={link[0]} onSelect={() => open(null)} />
        ))}
      </div>
      {items.length > 40 && (
        <p>40 premiers résultats. Précisez votre recherche.</p>
      )}
      {!items.length && !matches.length && <p>Aucun résultat.</p>}
    </>
  );
}
export function Header({
  demo,
  search,
  toggle,
}: {
  demo: boolean;
  search: () => void;
  toggle: () => void;
}) {
  return (
    <header>
      <div className="bar">
        <a className="brand" href="#accueil">
          <img
            width="39"
            height="39"
            src={import.meta.env.BASE_URL + "emblem.svg"}
            alt=""
          />
          TatooManager
        </a>
        {demo && (
          <button
            className="badge"
            aria-label="Quitter la démo"
            onClick={toggle}
          >
            Démo
          </button>
        )}
        <button aria-label="Recherche globale" onClick={search}>
          <Search />
        </button>
        <a href="#parametres" aria-label="Paramètres">
          <Settings />
        </a>
      </div>
    </header>
  );
}
export function Navigation({
  page,
  quick,
  resetStocks,
}: {
  page: string;
  quick: () => void;
  resetStocks: () => void;
}) {
  const active =
    page === "lots"
      ? "stocks"
      : page === "entrainements"
        ? "seances"
        : ["accueil", "stocks", "seances", "commandes"].includes(page)
          ? page
          : "plus";
  return (
    <nav aria-label="Navigation principale">
      <div>
        {(
          [
            ["accueil", "Accueil", House],
            ["stocks", "Stocks", Package],
            ["commandes", "Commandes", ShoppingCart],
            ["", "Actions rapides", Plus],
            ["seances", "Séances", NotebookPen],
            ["plus", "Plus", Ellipsis],
          ] as const
        ).map(([id, label, Icon]) =>
          id ? (
            <a
              key={id}
              href={"#" + id}
              onClick={id === "stocks" ? resetStocks : undefined}
              aria-current={active === id ? "page" : undefined}
            >
              <Icon
                fill={
                  id === "accueil" && active === id ? "currentColor" : "none"
                }
              />
              {label}
            </a>
          ) : (
            <button
              key="quick"
              className="round gold"
              onClick={quick}
              aria-label={label}
            >
              <Plus />
            </button>
          ),
        )}
      </div>
    </nav>
  );
}
