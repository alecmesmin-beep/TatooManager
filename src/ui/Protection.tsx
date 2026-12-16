import { useRef, useEffect, useState, type ReactNode } from "react";
import { liveQuery } from "dexie";
import { database as db } from "../persistence/database";
import { authenticate, configure, readLock, type Lock } from "../services/lock";
import { LockKeyhole } from "lucide-react";
import { loadTheme } from "../persistence/settings";
import { invariant } from "../domain/ledger";

export function message(e: unknown) {
  if (e instanceof Error) {
    if (e.name === "QuotaExceededError" || /quota/i.test(e.message))
      return "Espace insuffisant. Aucune suppression automatique.";
    if (e.name === "Error") return e.message;
  }
  return "Opération impossible. Vérifiez le contenu, la compatibilité et le stockage.";
}
export function Secret({
  label,
  value,
  set,
}: {
  label: string;
  value: string;
  set: (s: string) => void;
}) {
  return (
    <label>
      {label}
      <input
        type="password"
        autoComplete="off"
        maxLength={512}
        value={value}
        onChange={(e) => set(e.target.value)}
      />
    </label>
  );
}
export function NewSecret({
  value,
  set,
  repeat,
  confirm,
}: {
  value: string;
  set: (s: string) => void;
  repeat: string;
  confirm: (s: string) => void;
}) {
  return (
    <>
      <Secret
        label="Nouvelle phrase (15 caractères minimum)"
        value={value}
        set={set}
      />
      <Secret label="Confirmer la phrase" value={repeat} set={confirm} />
    </>
  );
}
export type ProtectionProps = { lock?: Lock; close: () => void };
export function Security({ lock, close }: ProtectionProps) {
  const [previous, setPrevious] = useState(""),
    [next, setNext] = useState(""),
    [confirmation, confirm] = useState("");
  const [minutes, setMinutes] = useState<Lock["minutes"]>(lock?.minutes ?? 5);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function update(remove: boolean) {
    if (
      !window.confirm(
        remove
          ? "Désactiver le verrouillage ?"
          : "Enregistrer la protection et verrouiller maintenant ?",
      )
    )
      return;
    setBusy(true);
    try {
      await configure(
        db,
        lock?.id,
        previous,
        remove ? undefined : { phrase: next, confirmation, minutes },
      );
      setPrevious("");
      setNext("");
      confirm("");
      setError(remove ? "Verrou désactivé." : "Verrou enregistré.");
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="panel">
      <strong>{lock ? "Verrou actif" : "Verrou désactivé"}</strong>
      <p>
        Ce verrou masque l’interface. Les données locales restent en clair.
        Conservez votre phrase ailleurs et vérifiez une sauvegarde avant
        activation. Aucun déblocage par Face ID ni réinitialisation de la
        phrase.
      </p>
      {lock && (
        <>
          <button onClick={close}>Verrouiller maintenant</button>
          <Secret label="Phrase actuelle" value={previous} set={setPrevious} />
        </>
      )}
      <NewSecret
        value={next}
        set={setNext}
        repeat={confirmation}
        confirm={confirm}
      />
      <label>
        Délai d’inactivité
        <select
          value={minutes}
          onChange={(e) =>
            setMinutes(Number(e.target.value) as Lock["minutes"])
          }
        >
          {[0, 1, 5, 15, 30].map((m) => (
            <option key={m} value={m}>
              {m ? m + " min" : "Immédiatement à la perte de focus"}
            </option>
          ))}
        </select>
      </label>
      <p>
        Au démarrage et dès la mise en arrière-plan, le verrou est systématique.
        Le mode immédiat verrouille aussi après une minute sans interaction si
        la fenêtre reste active. Pour modifier uniquement le délai, ressaisissez
        la même phrase.
      </p>
      <button className="primary" disabled={busy} onClick={() => update(false)}>
        {lock ? "Modifier la protection" : "Activer le verrouillage"}
      </button>
      {lock && (
        <button disabled={busy} onClick={() => update(true)}>
          Désactiver le verrouillage
        </button>
      )}
      <p role="status">{error}</p>
    </div>
  );
}
export function Protection({
  children,
}: {
  children: (props: ProtectionProps) => ReactNode;
}) {
  const [state, setState] = useState<{ lock?: Lock; mode: string }>();
  const [failed, setFailed] = useState(false);
  const [ticket, setTicket] = useState(""),
    [phrase, setPhrase] = useState(""),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false);
  const lock = state?.lock;
  const locked = !!lock && ticket !== lock.id;
  const generation = useRef(0);
  const close = () => {
    generation.current++;
    setTicket("");
    setPhrase("");
    setNotice("");
  };
  useEffect(() => {
    const subscription = liveQuery(async () => ({
      lock: await readLock(db),
      mode: await loadTheme(),
    })).subscribe({ next: setState, error: () => setFailed(true) });
    return () => subscription.unsubscribe();
  }, []);
  useEffect(() => {
    let timer: number;
    let last = Date.now();
    const cover = () => {
      document.documentElement.classList.add("covered");
      if (lock) close();
    };
    const reveal = () => {
      if (!document.hidden)
        document.documentElement.classList.remove("covered");
    };
    const visible = () => (document.hidden ? cover() : reveal());
    const activity = () => {
      if (!lock || locked) return;
      const ms = (lock.minutes || 1) * 60000;
      if (Date.now() - last >= ms) {
        close();
        return;
      }
      last = Date.now();
      clearTimeout(timer);
      timer = window.setTimeout(close, ms);
    };
    const blur = () => {
      if (lock?.minutes === 0) close();
    };
    const events = ["pointerdown", "keydown", "scroll", "touchstart"];
    events.forEach((name) => window.addEventListener(name, activity, true));
    document.addEventListener("visibilitychange", visible);
    window.addEventListener("pagehide", cover);
    window.addEventListener("pageshow", reveal);
    window.addEventListener("blur", blur);
    activity();
    visible();
    return () => {
      clearTimeout(timer);
      events.forEach((name) =>
        window.removeEventListener(name, activity, true),
      );
      document.removeEventListener("visibilitychange", visible);
      window.removeEventListener("pagehide", cover);
      window.removeEventListener("pageshow", reveal);
      window.removeEventListener("blur", blur);
    };
  }, [lock?.id, lock?.minutes, locked]);
  if (failed)
    return (
      <main role="alert">
        Stockage inaccessible. Accès suspendu pour protéger vos données. Rouvrez
        l’application sans effacer le site.
      </main>
    );
  if (!state) return null;
  if (!locked) return children({ lock, close });
  return (
    <div className="shell" data-mode={state.mode}>
      <main className="tools">
        <form
          className="panel gate"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            try {
              const started = generation.current;
              const id = await authenticate(db, phrase);
              if (started !== generation.current) return;
              invariant(!document.hidden, "Application en arrière-plan.");
              setTicket(id);
              setNotice("");
            } catch (e) {
              setNotice(message(e));
            } finally {
              setPhrase("");
              setBusy(false);
            }
          }}
        >
          <LockKeyhole />
          <h2>TatooManager</h2>
          <Secret
            label="Phrase de verrouillage"
            value={phrase}
            set={setPhrase}
          />
          <button className="primary" disabled={busy}>
            Déverrouiller
          </button>
          <p role="status">{notice}</p>
          {lock.until > Date.now() && (
            <p>
              Réessayez à partir de{" "}
              {new Date(lock.until).toLocaleTimeString("fr-FR")}.
            </p>
          )}
        </form>
      </main>
    </div>
  );
}
