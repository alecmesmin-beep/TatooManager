import { createRoot } from "react-dom/client";
import { useEffect, useMemo, useState } from "react";
import { liveQuery } from "dexie";
import { CheckCircle2 } from "lucide-react";
import { database as db } from "./persistence/database";
import { loadTheme, saveTheme } from "./persistence/settings";
import { frequency, save } from "./persistence/preferences";
import { readDashboard } from "./persistence/dashboard";
import { type Theme } from "./domain/theme";
import { layout, defaults, type Layout } from "./domain/layout";
import { empty, overview, type Source } from "./domain/dashboard";
import { demoDB, openDemo } from "./persistence/demo";
import { prepareOffline } from "./services/offline";
import { history, nextReminder, type Frequency } from "./services/reminders";
import {
  Header,
  Navigation,
  Modal,
  Finder,
  Quick,
  Soon,
  More,
  links,
  type Sheet,
} from "./ui/Navigation";
import { Personalize } from "./ui/Personalize";
import { Catalog, pages } from "./ui/Catalog";

import { commitCatalog } from "./persistence/catalog";
import { panels, SettingsView } from "./ui/Views";
import { Content, Home, Visits } from "./ui/Dashboard";
import { Buying } from "./ui/Buying";
import { Orders, orderRoutes, Expenses } from "./ui/Orders";
import { repositories } from "./persistence/repositories";
import { Studio, DraftList, studioRoutes } from "./ui/Studio";
import "./style.css";

const route = () => location.hash.slice(1) || "accueil";
function App() {
  const [catalogKey, restart] = useState(0);
  const [page, navigate] = useState(route);
  const [sheet, open] = useState<Sheet | null>(null);
  const [offline, ready] = useState(false);
  const [error, warn] = useState("");
  const [now, tick] = useState(() => new Date());
  const [profile, setProfile] = useState<{ mode: Theme; layout: Layout }>();
  const [demo, setDemo] = useState<{
    mode: Theme;
    layout: Layout;
    source: Source;
  }>();
  const [switching, switchProfile] = useState(false);
  const [started, start] = useState(false);
  const [real, setReal] = useState<Source>();
  const [period, setPeriod] = useState<Frequency>("Désactivée");
  const [persistent, setPersistent] = useState<boolean>();
  const active = demo ?? profile;
  const repo = useMemo(() => repositories(demo ? demoDB : db), [!!demo]);
  const mode = active?.mode ?? "Système";
  useEffect(() => {
    function change() {
      open(null);
      navigate(route());
      window.scrollTo(0, 0);
    }
    window.addEventListener("hashchange", change);
    const time = () => tick(new Date());
    const timer = setInterval(time, 60000);
    document.addEventListener("visibilitychange", time);
    prepareOffline()
      .then(ready)
      .catch(() => ready(false));
    Promise.resolve()
      .then(async () => {
        if (localStorage.getItem("TatooManager.demo") === "active")
          setDemo(await openDemo(new Date(), "Système"));
        start(true);
      })
      .catch(() =>
        warn(
          "Profil indisponible. Vérifiez le stockage local avant de relancer.",
        ),
      );
    Promise.all([loadTheme(), db.table("settings").get("layout")])
      .then(([mode, row]) =>
        setProfile({
          mode,
          layout: layout.optional().parse(row?.value) ?? defaults,
        }),
      )
      .catch(() => {
        warn(
          "Impossible de lire les préférences locales. Vérifiez le stockage.",
        );
        setProfile({ mode: "Système", layout: defaults });
      });
    const sub = liveQuery(readDashboard).subscribe({
      next: setReal,
      error: () => warn("Données locales indisponibles. Vérifiez le stockage."),
    });
    const freq = liveQuery(() =>
      db.table("settings").get("frequency"),
    ).subscribe((row) =>
      setPeriod(frequency.catch("Désactivée").parse(row?.value)),
    );
    return () => {
      window.removeEventListener("hashchange", change);
      document.removeEventListener("visibilitychange", time);
      clearInterval(timer);
      sub.unsubscribe();
      freq.unsubscribe();
    };
  }, []);
  useEffect(() => {
    const mq = matchMedia("(prefers-color-scheme: dark)");
    function sync() {
      const dark = mode === "Sombre" || (mode === "Système" && mq.matches);
      document.documentElement.dataset.theme = dark ? "dark" : "light";
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute("content", dark ? "#080808" : "#fff8ea");
    }
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, [mode]);
  useEffect(() => {
    if (page === "accueil")
      navigator.storage
        ?.persisted?.()
        .then(setPersistent)
        .catch(() => setPersistent(undefined));
  }, [page]);
  const events = demo ? {} : history();
  const next = demo ? undefined : nextReminder(period, events.source);
  const source = demo?.source ?? real;
  const data = useMemo(() => {
    try {
      return overview(
        source ?? empty(),
        now,
        next !== undefined && next <= now.getTime(),
      );
    } catch {
      return null;
    }
  }, [source, now, next]);
  if (!started && error) return <main role="alert">{error}</main>;
  if (switching || !active || !started)
    return <main aria-busy="true">Chargement…</main>;
  function write(change: { mode: Theme } | { layout: Layout }) {
    if (demo) {
      setDemo({ ...demo, ...change });
      save(
        demoDB,
        "layout" in change
          ? { key: "layout", value: change.layout }
          : { key: "theme", value: change.mode },
      ).catch(() => warn("Préférence de démonstration non enregistrée."));
      return;
    }
    if (!profile) return;
    const updated = { ...profile, ...change };
    setProfile(updated);
    const saved =
      "layout" in change
        ? save(db, { key: "layout", value: change.layout })
        : saveTheme(change.mode);
    saved.catch(() => {
      setProfile((current) => (current === updated ? profile : current));
      warn("Préférence non enregistrée. Vérifiez le stockage disponible.");
    });
  }
  async function toggle(reset = false) {
    switchProfile(true);
    try {
      if (demo && !reset) {
        localStorage.removeItem("TatooManager.demo");
        setDemo(undefined);
      } else {
        const state = await openDemo(now, profile?.mode ?? "Système", reset);
        localStorage.setItem("TatooManager.demo", "active");
        setDemo(state);
      }
    } catch {
      warn("Changement de profil impossible. Vérifiez le stockage local.");
      return;
    } finally {
      switchProfile(false);
    }
    open(null);
    location.hash = "accueil";
    window.scrollTo(0, 0);
  }
  const props = {
    now,
    layout: active.layout,
    demo: !!demo,
    open,
    next,
    verified: events.verified,
    persistent,
  };
  const buying = orderRoutes.includes(page.split("/")[0]);
  const link = links.find(([id]) => id === page);
  const quick = () =>
    open({
      title: "Actions rapides",
      content: <Quick layout={active.layout} open={open} />,
    });
  function view() {
    if (studioRoutes.includes(page.split("/")[0]))
      return <Studio page={page} />;
    if (page === "plus") return <More />;
    if (page === "parametres" || Object.hasOwn(panels, page))
      return (
        <SettingsView
          {...props}
          page={page}
          mode={mode}
          apply={(mode) => write({ mode })}
          toggle={() => void toggle()}
          reset={() => void toggle(true)}
        />
      );
    if (page === "personnalisation")
      return (
        <Personalize
          layout={props.layout}
          change={(layout) => write({ layout })}
        />
      );
    if (link?.[3])
      return (
        <>
          <h1>{link[1]}</h1>
          <Soon mission={link[3]} />
        </>
      );
    if (!data)
      return (
        <p role="alert">
          Données incohérentes. Le calcul du tableau de bord a été interrompu.
          Consultez les paramètres de sauvegarde.
        </p>
      );
    if (!source)
      return (
        <p role="status">
          {error ? "Tableau de bord indisponible." : "Lecture des données…"}
        </p>
      );
    if (buying) return <Orders page={page} />;
    if (
      pages.includes(page) ||
      page.startsWith("lots/") ||
      page.startsWith("fiche/")
    )
      return (
        <Catalog
          key={page + catalogKey}
          page={page}
          data={data}
          source={source}
          demo={!!demo}
          mask={active!.layout.mask}
          commit={async (cmd, expected) => {
            if (demo) {
              const next = await commitCatalog(demoDB, expected, cmd);
              setDemo({ ...demo, source: next });
            } else {
              const next = await commitCatalog(db, expected, cmd);
              setReal(next);
            }
          }}
        />
      );
    if (page === "seances" || page === "entrainements")
      return (
        <>
          <h1>{link?.[1]}</h1>
          {page === "seances" && <DraftList />}
          <div className="surface">
            <Visits
              {...props}
              visits={data.visits.filter(
                (v) => page === "seances" || v.type === "TRAINING",
              )}
            />
          </div>
          <button
            className="text-button"
            onClick={() =>
              open({
                title: "Nouvelle séance",
                content: <Quick layout={props.layout} open={open} session />,
              })
            }
          >
            Nouvelle séance
          </button>
        </>
      );
    if (page === "finances" || page === "progression" || page === "alertes")
      return (
        <>
          <h1>{link?.[1]}</h1>
          <div className="surface">
            <Content {...props} data={data} card={page} full />
          </div>
          {page === "finances" && <Expenses />}
        </>
      );
    return <Home {...props} data={data} startDemo={() => void toggle()} />;
  }
  return (
    <>
      <Header
        demo={!!demo}
        toggle={() => void toggle()}
        search={() =>
          data &&
          open({
            title: "Recherche",
            content: (
              <Finder data={data} source={source ?? empty()} open={open} />
            ),
          })
        }
      />
      <main
        className={page === "accueil" || page === "plus" ? "wide" : ""}
        key={buying ? "achats" : page}
      >
        {error && <p role="alert">{error}</p>}
        {source && data ? (
          <Buying.Provider
            value={{
              demo: !!demo,
              source,
              data,
              mask: active.layout.mask,
              repo,
              refresh: async () => {
                const next = await readDashboard(demo ? demoDB : db);
                if (demo)
                  setDemo((current) =>
                    current ? { ...current, source: next } : current,
                  );
                else setReal(next);
              },
              commit: async (cmd, expected) => {
                const next = await commitCatalog(
                  demo ? demoDB : db,
                  expected,
                  cmd,
                );
                if (demo)
                  setDemo((current) =>
                    current ? { ...current, source: next } : current,
                  );
                else setReal(next);
              },
            }}
          >
            {view()}
          </Buying.Provider>
        ) : (
          view()
        )}
        <footer>
          {offline && (
            <span>
              <CheckCircle2 />
              Disponible hors connexion
            </span>
          )}
          <span>v0.10.0</span>
        </footer>
      </main>
      <Navigation
        resetStocks={() => restart((k) => k + 1)}
        page={
          /^(tattoo|seance)\//.test(page) || page === "tattoo"
            ? "seances"
            : buying
              ? "commandes"
              : pages.includes(page)
                ? "stocks"
                : page
        }
        quick={quick}
      />
      {sheet && (
        <Modal
          key={sheet.title}
          sheet={sheet}
          demo={!!demo}
          close={() => open(null)}
        />
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
