import { useRef, useEffect, useState } from "react";
import { liveQuery } from "dexie";
import { Archive, Database, Info, ChevronDown } from "lucide-react";
import { database as db, schemaVersion } from "../persistence/database";
import { frequency, revision, save } from "../persistence/preferences";
import {
  nextReminder,
  history,
  record,
  type Frequency,
  type History,
} from "../services/reminders";
import { generate, prepareRestore, verify, sizes } from "../services/archive";
import { message, NewSecret, Secret } from "./Phrase";
declare const __FONT_LICENSES__: string;
const date = (n?: number) =>
  n ? new Date(n).toLocaleString("fr-FR") : "Jamais";
const size = (n?: number) =>
  n === undefined
    ? "Indisponible"
    : n < 1024
      ? n + " o"
      : n < 1048576
        ? Math.ceil(n / 1024) + " Kio"
        : (n / 1048576).toFixed(1) + " Mio";
const available = (q?: StorageEstimate) =>
  q?.quota !== undefined && q.usage !== undefined
    ? Math.max(0, q.quota - q.usage)
    : undefined;
async function estimate() {
  try {
    return await navigator.storage?.estimate?.();
  } catch {
    return undefined;
  }
}
function Storage() {
  const [info, setInfo] = useState<Awaited<ReturnType<typeof sizes>>>(),
    [quota, setQuota] = useState<StorageEstimate>(),
    [persistent, setPersistent] = useState<boolean>(),
    [error, setError] = useState("");
  useEffect(() => {
    sizes(db)
      .then(setInfo)
      .catch((e) => setError(message(e)));
    estimate().then(setQuota);
    navigator.storage
      ?.persisted?.()
      .then(setPersistent)
      .catch(() => setPersistent(undefined));
  }, []);
  const left = available(quota);
  return (
    <div className="panel">
      <dl>
        <dt>Utilisation de l’origine</dt>
        <dd>{size(quota?.usage)}</dd>
        <dt>Quota estimé</dt>
        <dd>{size(quota?.quota)}</dd>
        <dt>Reste estimé</dt>
        <dd>{size(left)}</dd>
        <dt>Données et paramètres</dt>
        <dd>{size(info?.records)}</dd>
        <dt>Photos et documents</dt>
        <dd>{size(info?.attachments)}</dd>
        <dt>Stockage persistant</dt>
        <dd>
          {persistent === undefined
            ? "Indisponible"
            : persistent
              ? "Accordé"
              : "Non accordé"}
        </dd>
        <dt>Base locale</dt>
        <dd>v{schemaVersion}</dd>
        <dt>Application</dt>
        <dd>v0.10.0</dd>
      </dl>
      {left !== undefined &&
        left <
          Math.max(
            10 * 1024 * 1024,
            (info?.attachments ?? 0) + (info?.records ?? 0),
          ) && (
          <p role="alert">
            Peu d’espace disponible. Vérifiez une copie externe.
          </p>
        )}
      <p>
        Estimations indicatives. La persistance réduit le risque d’éviction sans
        garantir la conservation.
      </p>
      {persistent === false && (
        <p>
          Sur iPhone, iOS décide selon le contexte et l’usage. « Non accordé »
          signifie que le navigateur peut récupérer cet espace, même si les
          données sont encore présentes. Ouvrez l’app depuis son icône, gardez
          de l’espace libre et vérifiez régulièrement une copie dans Fichiers.
          Ne désinstallez pas l’app.
        </p>
      )}
      {navigator.storage?.persist && !persistent && (
        <button
          onClick={async () => {
            try {
              setPersistent(await navigator.storage.persist());
            } catch (e) {
              setError(message(e));
            }
          }}
        >
          Demander la persistance
        </button>
      )}
      <p role="status">{error}</p>
    </div>
  );
}
type Plan = Awaited<ReturnType<typeof prepareRestore>>;
type Report = Plan["report"];
function Summary({ report }: { report: Report }) {
  return (
    <>
      <strong>Fichier vérifié</strong>
      <p>
        Authentification, structure, relations, stocks, coûts et pièces jointes
        contrôlés.
      </p>
      <dl>
        <dt>Création</dt>
        <dd>{date(Date.parse(report.created))}</dd>
        <dt>Version source</dt>
        <dd>{report.source}</dd>
        <dt>Taille totale</dt>
        <dd>{size(report.size)}</dd>
        {Object.entries({
          products: "Produits",
          lots: "Lots",
          movements: "Mouvements",
          clients: "Clients",
          projects: "Projets",
          sessions: "Séances",
          orders: "Commandes",
          documents: "Documents",
        }).map(([k, label]) => (
          <div className="contents" key={k}>
            <dt>{label}</dt>
            <dd>{report.counts[k]}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}
type Status = {
  events: History;
  update: (value: History) => void;
  period: Frequency;
  changes: number;
};
function Archives({ events, update, period, changes }: Status) {
  const [secret, setSecret] = useState(""),
    [again, setAgain] = useState(""),
    [password, setPassword] = useState("");
  const [output, setOutput] = useState<File>(),
    [file, setFile] = useState<File>();
  const [plan, setPlan] = useState<Plan>(),
    [report, setReport] = useState<Report>();
  const [busy, setBusy] = useState(false),
    [notice, setNotice] = useState(""),
    [confirmed, setConfirmed] = useState(false);
  const next = nextReminder(period, events.source);
  const safety = useRef<HTMLFieldSetElement>(null);
  function log(change: History) {
    try {
      update(record(change));
    } catch {
      setNotice("Historique local indisponible.");
    }
  }
  async function run(task: () => Promise<void>) {
    setBusy(true);
    setNotice("");
    try {
      await task();
    } catch (e) {
      setNotice(
        e instanceof DOMException && e.name === "AbortError"
          ? "Action annulée."
          : message(e),
      );
    } finally {
      setBusy(false);
    }
  }
  async function create() {
    setConfirmed(false);
    setOutput(undefined);
    const result = await generate(db, secret, again);
    setSecret("");
    setAgain("");
    setOutput(result.file);
    setNotice("Fichier généré en mémoire. Enregistrez-le puis vérifiez-le.");
    log({ generated: result.created, revision: result.revision });
  }
  function reset() {
    setPlan(undefined);
    setReport(undefined);
    setConfirmed(false);
    setNotice("");
  }
  async function inspect(restore: boolean) {
    reset();
    if (!file) return;
    try {
      const result = restore
        ? await prepareRestore(db, file, password)
        : undefined;
      const data = result?.report ?? (await verify(file, password));
      setReport(data);
      if (result) {
        const free = available(await estimate());
        if (free !== undefined && free < file.size) {
          setNotice("Espace estimé insuffisant. Restauration bloquée.");
          return;
        }
        setPlan(result);
      } else setNotice("Vérification seule. Base inchangée.");
      log({ verified: Date.now(), source: Date.parse(data.created) });
    } finally {
      setPassword("");
    }
  }
  async function replace() {
    if (!plan || !confirmed) return;
    const free = available(await estimate());
    if (free !== undefined && free < plan.report.size)
      throw new Error("Espace insuffisant pour restaurer.");
    await plan.replace(true);
    try {
      sessionStorage.setItem("tm-restored", "1");
    } catch {
      /* Le remplacement a déjà réussi. */
    }
    location.reload();
  }
  return (
    <div className="panel">
      <h3>Suivi sur cet appareil</h3>
      <dl>
        <dt>Dernier export généré</dt>
        <dd>{date(events.generated)}</dd>
        <dt>Téléchargement lancé</dt>
        <dd>{date(events.download)}</dd>
        <dt>Partage lancé</dt>
        <dd>{date(events.sent)}</dd>
        <dt>Dernière vérification</dt>
        <dd>{date(events.verified)}</dd>
        <dt>Âge de la copie vérifiée</dt>
        <dd>
          {events.source
            ? Math.max(0, Math.floor((Date.now() - events.source) / 86400000)) +
              " j"
            : "Inconnu"}
        </dd>
        <dt>Modifications depuis l’export</dt>
        <dd>
          {events.revision === undefined
            ? "Aucun export"
            : Math.max(0, changes - events.revision)}
        </dd>
        <dt>Prochain rappel</dt>
        <dd>
          {next === undefined
            ? "Désactivé"
            : next <= Date.now()
              ? "Maintenant"
              : date(next)}
        </dd>
      </dl>
      <label>
        Rappel dans l’application
        <select
          disabled={busy}
          value={period}
          onChange={(e) =>
            run(async () => {
              await save(db, {
                key: "frequency",
                value: frequency.parse(e.target.value),
              });
            })
          }
        >
          {frequency.options.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      </label>
      <p>
        Seule la relecture d’un fichier confirme son contenu. Un partage ou un
        téléchargement ne prouve pas sa conservation.
      </p>
      <fieldset ref={safety} disabled={busy}>
        <h3>Créer une copie chiffrée</h3>
        <p>
          Conservez la phrase de sauvegarde en lieu sûr. En cas de perte, la
          sauvegarde peut être irrécupérable. Limite de 64 Mio par fichier.
        </p>
        <NewSecret
          value={secret}
          set={setSecret}
          repeat={again}
          confirm={setAgain}
        />
        <button className="primary" onClick={() => run(create)}>
          Générer le fichier
        </button>
        {output && (
          <>
            <p>
              {output.name} · {size(output.size)}
            </p>
            <button
              onClick={() => {
                const url = URL.createObjectURL(output);
                const a = document.createElement("a");
                a.href = url;
                a.download = output.name;
                document.body.append(a);
                a.click();
                a.remove();
                window.setTimeout(() => URL.revokeObjectURL(url), 60000);
                setNotice(
                  "Téléchargement lancé. Contrôlez le fichier dans Fichiers.",
                );
                log({ download: Date.now() });
              }}
            >
              Télécharger .tmbak
            </button>
            {navigator.canShare?.({ files: [output] }) && (
              <button
                onClick={() =>
                  run(async () => {
                    const task = navigator.share({ files: [output] });
                    log({ sent: Date.now() });
                    await task;
                    setNotice(
                      "Partage terminé. Vérifiez la copie enregistrée.",
                    );
                  })
                }
              >
                Partager ou enregistrer dans Fichiers
              </button>
            )}
          </>
        )}
      </fieldset>
      <fieldset disabled={busy}>
        <h3>Vérifier ou restaurer</h3>
        <label>
          Fichier .tmbak
          <input
            type="file"
            onChange={(e) => {
              reset();
              setFile(e.target.files?.[0]);
              setPassword("");
            }}
          />
        </label>
        <Secret
          label="Phrase du fichier"
          value={password}
          set={(value) => {
            if (plan || report) reset();
            setPassword(value);
          }}
        />
        <button
          disabled={!file || !password}
          onClick={() => run(() => inspect(false))}
        >
          Vérifier uniquement
        </button>
        <button
          disabled={!file || !password}
          onClick={() => run(() => inspect(true))}
        >
          Préparer la restauration
        </button>
        {report && <Summary report={report} />}
        {plan && (
          <div className="panel danger">
            <strong>Remplacement complet</strong>
            <p>
              Créez une copie de sécurité avec le formulaire ci-dessus et
              enregistrez-la avant de continuer.
            </p>
            <button
              onClick={() => {
                setConfirmed(false);
                safety.current?.scrollIntoView({ block: "start" });
              }}
            >
              Créer une copie de sécurité
            </button>
            <label>
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
              />{" "}
              Je confirme le remplacement de mes données et préférences par
              cette copie.
            </label>
            <button disabled={!confirmed} onClick={() => run(replace)}>
              Remplacer mes données
            </button>
            <button onClick={reset}>Annuler</button>
          </div>
        )}
      </fieldset>
      <p role="status" className="feedback">
        {busy ? "Traitement local en cours…" : notice}
      </p>
    </div>
  );
}
export function Tools({ initial = "" }: { initial?: string }) {
  const [events, update] = useState(history),
    [period, setPeriod] = useState<Frequency>("Désactivée"),
    [changes, setChanges] = useState(0);
  const [opened, open] = useState(initial);
  const [restored, setRestored] = useState(false);
  useEffect(() => {
    try {
      if (sessionStorage.getItem("tm-restored")) {
        setRestored(true);
        sessionStorage.removeItem("tm-restored");
      }
    } catch {
      /* Stockage de session indisponible. */
    }
  }, []);
  const [now, tick] = useState(Date.now());
  useEffect(() => {
    const sub = liveQuery(async () => ({
      freq: await db.table("settings").get("frequency"),
      rev: await revision(db),
    })).subscribe(({ freq, rev }) => {
      setPeriod(frequency.catch("Désactivée").parse(freq?.value));
      setChanges(rev);
    });
    const interval = setInterval(() => tick(Date.now()), 60000);
    const sync = () => update(history());
    window.addEventListener("storage", sync);
    return () => {
      sub.unsubscribe();
      clearInterval(interval);
      window.removeEventListener("storage", sync);
    };
  }, []);
  const reminder = nextReminder(period, events.source);
  return (
    <>
      {restored && (
        <p role="status" className="reminder">
          Restauration réussie. Vérifiez vos préférences.
        </p>
      )}
      {reminder !== undefined && reminder <= now && (
        <p className="reminder">
          Une copie vérifiée est recommandée. Ouvrez Sauvegardes et restauration
          dans les paramètres.
        </p>
      )}
      <div className="tools">
        {(
          [
            [
              "Sauvegardes et restauration",
              Archive,
              <Archives {...{ events, update, period, changes }} />,
            ],
            ["Stockage", Database, <Storage />],
            [
              "À propos",
              Info,
              <div className="panel">
                <strong>TatooManager 0.10.0</strong>
                <p>
                  Application locale hors connexion. Les fichiers .tmbak sont
                  chiffrés. La base locale reste en clair sur une origine
                  partagée. Réservez cette prévisualisation aux essais fictifs.
                </p>
                <details>
                  <summary>Licences des polices</summary>
                  <p>{__FONT_LICENSES__}</p>
                </details>
              </div>,
            ],
          ] as const
        ).map(([title, Icon, content]) => (
          <article key={title}>
            <button
              className="heading"
              aria-expanded={opened === title}
              onClick={() => open(opened === title ? "" : title)}
            >
              <Icon size={22} />
              {title}
              <ChevronDown size={18} />
            </button>
            {opened === title && content}
          </article>
        ))}
      </div>
    </>
  );
}
