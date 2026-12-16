import { Protection, type ProtectionProps } from "./ui/Protection";
import { Tools } from "./ui/Tools";
import { createRoot } from "react-dom/client";
import { useEffect, useState } from "react";
import {
  House,
  Settings,
  Package,
  Users,
  NotebookPen,
  Wallet,
  Truck,
  ChartNoAxesCombined,
  Monitor,
  SunMedium,
  Moon,
  ChevronDown,
  HardDrive,
  CheckCircle2,
} from "lucide-react";
import { theme, type Theme } from "./domain/theme";
import { loadTheme, saveTheme } from "./persistence/settings";
import { prepareOffline } from "./services/offline";
import { Sun } from "./ui/Sun";
import "./style.css";

const modules = [
  [
    Package,
    "Stocks",
    "Produits, lots, péremptions et historique des mouvements.",
  ],
  [Truck, "Achats", "Fournisseurs, commandes et réceptions groupées."],
  [Users, "Clients", "Fiches clients et historique des rendez-vous."],
  [NotebookPen, "Séances", "Séances de tatouage et registre de traçabilité."],
  [Wallet, "Finances", "Recettes et dépenses du studio."],
  [
    ChartNoAxesCombined,
    "Statistiques",
    "Évolution de l’activité et des consommations.",
  ],
] as const;
function App(props: ProtectionProps) {
  const [page, setPage] = useState(location.hash);
  const [mode, setMode] = useState<Theme>("Système");
  const [error, setError] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const change = () => setPage(location.hash);
    window.addEventListener("hashchange", change);
    loadTheme()
      .then(setMode)
      .catch(() => setError(true))
      .finally(() => setLoaded(true));
    prepareOffline()
      .then(setOffline)
      .catch(() => setOffline(false));
    return () => window.removeEventListener("hashchange", change);
  }, []);
  const settings = page === "#parametres";
  return (
    <div data-mode={mode} className="shell">
      <header>
        <div className="brand">
          <img
            width="36"
            height="36"
            src={import.meta.env.BASE_URL + "icon-192.png"}
            alt=""
          />
          TatooManager
        </div>
        {props.lock && (
          <button className="manual" onClick={props.close}>
            Verrouiller
          </button>
        )}
        <nav>
          {(
            [
              [House, "Accueil", "#accueil"],
              [Settings, "Paramètres", "#parametres"],
            ] as const
          ).map(([Icon, label, url], i) => (
            <a
              key={url}
              href={url}
              aria-current={settings === Boolean(i) ? "page" : undefined}
            >
              <Icon size={19} />
              {label}
            </a>
          ))}
        </nav>
      </header>
      <main>
        {error && (
          <p role="alert">
            Stockage indisponible. Le thème peut être perdu à la fermeture.
          </p>
        )}
        {settings ? (
          <>
            <h1>Paramètres</h1>
            <h2>Apparence</h2>
            <div className="grid grid-cols-3 gap-2">
              {theme.options.map((t, i) => {
                const Icon = [Monitor, SunMedium, Moon][i];
                return (
                  <button
                    key={t}
                    disabled={!loaded}
                    aria-pressed={mode === t}
                    onClick={() => {
                      setMode(t);
                      saveTheme(t)
                        .then(() => setError(false))
                        .catch(() => setError(true));
                    }}
                  >
                    <Icon />
                    {t}
                  </button>
                );
              })}
            </div>
          </>
        ) : (
          <>
            <section>
              <Sun />
              <div className="relative">
                <small>MON STUDIO</small>
                <h1>Tableau de bord</h1>
                <div className="flex items-center gap-2 text-sm">
                  <HardDrive size={17} />
                  Stockage local
                </div>
              </div>
            </section>
            <div className="flex items-baseline justify-between">
              <h2>Modules</h2>
              <span className="text-sm opacity-75">À venir</span>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 items-start gap-3">
              {modules.map(([Icon, title, description]) => (
                <details key={title}>
                  <summary>
                    <span>
                      <Icon size={23} />
                    </span>
                    {title}
                    <ChevronDown size={17} className="ml-auto" />
                  </summary>
                  <p>{description}</p>
                </details>
              ))}
            </div>
          </>
        )}
        <Tools settings={settings} {...props} />
        <footer>
          {offline && (
            <>
              <CheckCircle2 size={16} />
              Disponible hors connexion
            </>
          )}
          <span className="ml-auto">v0.3.0</span>
        </footer>
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(
  <Protection>{(props) => <App {...props} />}</Protection>,
);
