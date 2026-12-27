import { Picture } from "./StudioKit";
import { Fragment } from "react";
import {
  Truck,
  PackageOpen,
  Archive,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  CircleSlash,
  GraduationCap,
  NotebookPen,
  Package,
  PenTool,
  Plus,
  ShoppingBag,
  TriangleAlert,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import {
  groupedNotices,
  type Dashboard,
  type Notice,
  type Visit,
} from "../domain/dashboard";
import { titles, type Layout, type Card } from "../domain/layout";
import { Quick, type Open } from "./Navigation";
import { type ReactNode } from "react";

function OrderStats({
  counts,
}: {
  counts: Record<"DRAFT" | "OPEN" | "PARTIAL", number>;
}) {
  return (
    <section>
      <div className="section-title">
        <h2>Mes commandes</h2>
        <a href="#commandes">
          Voir tout
          <ChevronRight />
        </a>
      </div>
      <div className="surface ordstats">
        {(
          [
            ["DRAFT", "Brouillon", PenTool],
            ["OPEN", "En attente", Truck],
            ["PARTIAL", "Partielle", PackageOpen],
          ] as const
        ).map(([key, title, Icon]) => (
          <a key={key} href={"#commandes/" + key}>
            <b>
              <Icon />
              {counts[key]}
            </b>
            {title}
            {counts[key] > 1 && key !== "OPEN" ? "s" : ""}
          </a>
        ))}
      </div>
    </section>
  );
}
type PanelProps = {
  data: Dashboard;
  layout: Layout;
  open: Open;
  demo: boolean;
  now: Date;
  verified?: number;
  next?: number;
  persistent?: boolean;
};
const shortDate = (date: string | number) =>
  new Date(date).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "short",
  });
const duration = (m: number) =>
  m < 60
    ? m + " min"
    : Math.floor(m / 60) +
      " h" +
      (m % 60 ? " " + String(m % 60).padStart(2, "0") : "");
const month = (now: Date) =>
  now.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
function Empty({
  icon: Icon,
  title,
  subtitle,
}: {
  icon: LucideIcon;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="row placeholder">
      <Icon />
      <div>
        <b>{title}</b>
        <span>{subtitle}</span>
      </div>
    </div>
  );
}
export function StockStats({
  data,
  selected,
  select,
}: {
  data: Dashboard;
  selected?: number;
  select?: (n: number) => void;
}) {
  return (
    <div className="stats">
      {(
        [
          [Package, data.products.length, "Référence", ""],
          [TriangleAlert, data.low, "Stock faible", "warm"],
          [CircleSlash, data.out, "Rupture", "red"],
        ] as const
      ).map(([Icon, n, text, tone], i) => {
        const inner = (
          <div>
            <strong>
              <Icon className={tone} />
              {n}
            </strong>
            <span>
              {n > 1
                ? text === "Stock faible"
                  ? "Stocks faibles"
                  : text + "s"
                : text}
            </span>
          </div>
        );
        return select ? (
          <button
            key={text}
            aria-pressed={selected === i}
            onClick={() => select(i)}
          >
            {inner}
          </button>
        ) : (
          <a key={text} href={"#" + ["stocks", "low", "out"][i]}>
            {inner}
          </a>
        );
      })}
    </div>
  );
}
function Cartridge({ className }: { className: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      className={className}
      stroke="currentColor"
      style={{ strokeWidth: 1.35 }}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <g transform="rotate(45 18 18)">
        <path d="M16 -2h4v6h-4zM13 4h10v16H13zM12 6h12M12 17h12M14 20l2 9v6l2 3 2-3v-6l2-9M18 29v11M16 9v5M20 9v5" />
      </g>
    </svg>
  );
}
function AlertRow({ notice: n, open }: { notice: Notice; open: Open }) {
  const Icon = {
    date: CalendarDays,
    stock: n.title.startsWith("Cartouches") ? Cartridge : Package,
    order: ShoppingBag,
    copy: Archive,
  }[n.kind];
  const tone =
    n.label === "Quarantaine"
      ? "held"
      : n.label === "À documenter"
        ? "unknown"
        : n.priority < 2
          ? "red"
          : "warm";
  return (
    <button
      className="row alert"
      onClick={() => {
        if (n.kind === "copy") location.hash = "sauvegardes";
        else
          open({
            title: n.title,
            content: (
              <div className="info">
                <Icon className={tone} />
                <strong className={tone}>{n.label}</strong>
                <p className={tone}>{n.detail}</p>
                {n.productId && (
                  <a href={"#nouvelle/" + n.productId} className="gold cta">
                    Commander ce produit
                  </a>
                )}
              </div>
            ),
          });
      }}
    >
      <Icon className={tone} />
      <div>
        <b>{n.title}</b>
        <span className={tone}>
          {n.label}
          {n.kind === "date" ? " · " + n.detail.split(" · ")[0] : ""}
        </span>
      </div>
      <ChevronRight />
    </button>
  );
}
export function Alerts({
  data,
  open,
  limit,
}: {
  data: Dashboard;
  open: Open;
  limit?: number;
}) {
  return data.notices.length ? (
    groupedNotices(data.notices)
      .slice(0, limit)
      .map(({ notice: n, bottles }, i) =>
        !n.bottle ? (
          <AlertRow key={i} notice={n} open={open} />
        ) : (
          <details
            className="bottle-group"
            key={n.bottle.lot + n.bottle.key + n.label}
          >
            <summary className="row alert">
              <CalendarDays className={n.priority < 2 ? "red" : "warm"} />
              <div>
                <b>
                  {n.title} · {n.bottle.number ?? "Lot non documenté"} ·{" "}
                  {bottles.size} flacon{bottles.size > 1 ? "s" : ""}
                </b>
                <span className={n.priority < 2 ? "red" : "warm"}>
                  {n.label}
                </span>
              </div>
              <ChevronRight />
            </summary>
            {Array.from(bottles.values(), (b) => (
              <a
                className="text-button"
                key={b.key}
                href={"#lots/" + b.lot + "/" + b.key}
              >
                Flacon {b.index} ·{" "}
                {b.date?.split("-").reverse().join("/") ?? "Date absente"} ›
              </a>
            ))}
          </details>
        ),
      )
  ) : (
    <Empty
      icon={CheckCircle2}
      title="Aucune alerte"
      subtitle="Rien à traiter pour le moment."
    />
  );
}
function Thumbnail({ visit: v, demo }: { visit: Visit; demo: boolean }) {
  if (demo && v.id === "rose")
    return (
      <img
        className="thumb"
        src={import.meta.env.BASE_URL + "rose.webp"}
        alt=""
      />
    );
  if (demo && v.id === "lignes")
    return (
      <svg
        className="thumb"
        viewBox="0 0 64 54"
        fill="none"
        stroke="#382718"
        strokeWidth=".6"
        aria-hidden="true"
      >
        <circle cx="32" cy="27" r="19" strokeDasharray="1 1" />
        <circle cx="32" cy="27" r="15" />
        <path d="M32 0v54M7 27h50" strokeDasharray="1 2" />
        <path d="M32 8 14 29l18 13 18-13ZM14 29h36M23 18l9 24 9-24Z" />
        <circle cx="32" cy="5" r="1" fill="currentColor" />
        <circle cx="32" cy="47" r="1" fill="currentColor" />
      </svg>
    );
  if (v.picture)
    return (
      <span className="thumb">
        <Picture id={v.picture} alt="" />
      </span>
    );
  const Icon = v.type === "TRAINING" ? GraduationCap : PenTool;
  return (
    <span className="thumb">
      <Icon />
    </span>
  );
}
export function Visits({
  visits,
  demo,
  open,
}: {
  visits: Visit[];
  demo: boolean;
  open: Open;
}) {
  if (!visits.length)
    return (
      <Empty
        icon={NotebookPen}
        title="Aucune séance finalisée"
        subtitle="Votre historique apparaîtra ici."
      />
    );
  return visits.map((v) => {
    const type = v.type === "TRAINING" ? "Entraînement" : "Tatouage";
    return (
      <button
        className="row visit"
        key={v.id}
        onClick={() =>
          v.id.length === 36
            ? (location.hash =
                (v.type === "TRAINING" ? "bilan/" : "seance/") + v.id)
            : open({
                title: v.name,
                content: (
                  <div className="info">
                    <Thumbnail visit={v} demo={demo} />
                    <strong>
                      {type} · {duration(v.durationMinutes)}
                    </strong>
                    <p>
                      {new Date(v.at).toLocaleDateString("fr-FR", {
                        dateStyle: "long",
                      })}
                    </p>
                    {v.skills.length > 0 && <p>{v.skills.join(" · ")}</p>}
                  </div>
                ),
              })
        }
      >
        <Thumbnail visit={v} demo={demo} />
        <div>
          <b>{v.name}</b>
          {v.type === "TATTOO" && (
            <span className="visit-client">
              {v.subject === "SELF"
                ? "Tatouage personnel"
                : v.clientName || "Client non renseigné"}
            </span>
          )}
          <span>
            {type} · {duration(v.durationMinutes)}
          </span>
        </div>
        <time dateTime={v.at}>{shortDate(v.at)}</time>
      </button>
    );
  });
}
function Details({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="details">
      {rows.map(([key, val]) => (
        <div key={key}>
          <dt>{key}</dt>
          <dd>{val}</dd>
        </div>
      ))}
    </dl>
  );
}
function Finances({ data: { finance: f }, layout, now }: PanelProps) {
  const money = (c: number) =>
    layout.mask
      ? "••••"
      : (c / 100).toLocaleString("fr-FR", {
          style: "currency",
          currency: "EUR",
        });
  if (!f.active)
    return (
      <Empty
        icon={Wallet}
        title="Aucune opération"
        subtitle={"Recettes et dépenses de " + month(now) + "."}
      />
    );
  return (
    <>
      <h3 className="eyebrow">{month(now)}</h3>
      <Details
        rows={[
          ["Dépenses", money(f.expense)],
          ["Recettes", money(f.income)],
          [
            "Solde",
            <strong className={f.balance < 0 ? "red" : "green"}>
              {money(f.balance)}
            </strong>,
          ],
          ["Coût des entraînements", money(f.training)],
          ["Coût des tatouages", money(f.tattoo)],
        ]}
      />
    </>
  );
}
function Progress({ data: { progress: p } }: PanelProps) {
  if (!p.total && !p.delta)
    return (
      <Empty
        icon={GraduationCap}
        title="Aucun entraînement"
        subtitle="Suivez ici vos compétences et votre temps de pratique."
      />
    );
  return (
    <>
      <h3 className="eyebrow">30 derniers jours</h3>
      <Details
        rows={[
          ["Entraînements", p.total],
          ["Temps de pratique", duration(p.minutes)],
          ["Compétences", p.skills.join(", ") || "Non renseignées"],
          [
            "Écart avec les 30 jours précédents",
            (p.delta > 0 ? "+" : "") + p.delta,
          ],
        ]}
      />
    </>
  );
}
function Copies({ verified, next, now, persistent, demo }: PanelProps) {
  if (demo)
    return (
      <Empty
        icon={Archive}
        title="Sauvegardes désactivées"
        subtitle="La démo reste dans une base locale séparée."
      />
    );
  return (
    <Details
      rows={[
        ["Dernière copie vérifiée", verified ? shortDate(verified) : "Jamais"],
        [
          "Prochain rappel",
          next === undefined
            ? "Désactivé"
            : next <= now.getTime()
              ? "Maintenant"
              : shortDate(next),
        ],
        [
          "Stockage persistant",
          persistent === undefined
            ? "Indisponible"
            : persistent
              ? "Accordé"
              : "Non accordé",
        ],
      ]}
    />
  );
}
export function Content({
  card,
  full = false,
  ...props
}: PanelProps & { card: Card; full?: boolean }) {
  switch (card) {
    case "stocks":
      return <StockStats data={props.data} />;
    case "alertes":
      return <Alerts {...props} limit={full ? undefined : 2} />;
    case "seances":
      return (
        <Visits
          {...props}
          visits={props.data.visits.slice(0, full ? undefined : 2)}
        />
      );
    case "progression":
      return <Progress {...props} />;
    case "finances":
      return <Finances {...props} />;
    case "sauvegardes":
      return <Copies {...props} />;
  }
}
export function Home(props: PanelProps & { startDemo: () => void }) {
  const { layout, now, open, data, demo } = props;
  const name = layout.name.trim();
  const hour = now.getHours();
  const date = now.toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  const visible = layout.order.filter((card) => !layout.hidden.includes(card));
  return (
    <>
      <div className="hero">
        <img alt="" src={import.meta.env.BASE_URL + "engraving.webp"} />
        <div>
          {layout.studio.trim() && (
            <div className="eyebrow">{layout.studio}</div>
          )}
          <h1 className={name.length > 8 ? "long" : ""}>
            {hour >= 18 || hour < 5 ? "Bonsoir" : "Bonjour"}
            {name && " " + name}
          </h1>
          <p>{date}</p>
          <button
            className="gold"
            onClick={() =>
              open({
                title: "Nouvelle séance",
                content: <Quick layout={layout} open={open} session />,
              })
            }
          >
            <Plus />
            Nouvelle séance
          </button>
        </div>
      </div>
      <a className="restock-link" href="#lots">
        Lots et péremptions <ChevronRight />
      </a>
      <div className="cards">
        {!visible.includes("stocks") && <OrderStats counts={data.counts} />}
        {visible.map((card) => {
          const label =
            card === "sauvegardes"
              ? "Gérer"
              : card === "progression" || card === "finances"
                ? "Détails"
                : "Voir tout";
          return (
            <Fragment key={card}>
              <section data-card={card}>
                <div className="section-title">
                  <h2>{titles[card]}</h2>
                  {!(
                    (card === "alertes" &&
                      groupedNotices(data.notices).length <= 2) ||
                    (card === "sauvegardes" && demo)
                  ) && (
                    <a href={"#" + card}>
                      {label}
                      <ChevronRight />
                    </a>
                  )}
                </div>
                <div className="surface">
                  <Content card={card} {...props} />
                </div>
              </section>
              {card === "stocks" && <OrderStats counts={data.counts} />}
            </Fragment>
          );
        })}
      </div>
      {!visible.length && (
        <a href="#personnalisation" className="text-button">
          Afficher des cartes
        </a>
      )}
      {!demo && !data.products.length && !data.visits.length && (
        <button className="text-button try" onClick={props.startDemo}>
          Explorer le mode démo
          <ChevronRight />
        </button>
      )}
    </>
  );
}
