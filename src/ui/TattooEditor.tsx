import { asPractice, newPractice, changeType } from "../domain/practice";
import { Equipment, Kind, Arrows, move, split } from "./Equipment";
import { Supplies, Costs } from "./SessionStock";
import { date } from "./Buying";
import { useEffect, useRef, useState } from "react";
import {
  ChevronRight,
  Plus,
  UserRound,
  Trash2,
  Check,
  Image,
  Calendar,
  Clock,
  Layers,
  Package,
  PenLine,
} from "lucide-react";
import { newId, type Row, type PracticeDraft } from "../domain/entities";
import { civil } from "../domain/lots";
import {
  displayName,
  selectSubject,
  portfolio,
  type Selection,
} from "../domain/clients";
import {
  workingTattoo,
  proposeProject,
  type WorkingTattoo,
} from "../domain/tattooForm";
import {
  Avatar,
  Title,
  Photos,
  useStudio,
  day,
  type Book,
  Picture,
  duration,
  type Photo,
} from "./StudioKit";
import { go, type API } from "./Buying";
import { ClientEditor, People } from "./Studio";

type Work =
  | WorkingTattoo
  | (Extract<PracticeDraft, { type: "TRAINING" }> & {
      entry: { hours: string; minutes: string };
    });
function working(input: PracticeDraft): Work {
  if (input.type === "TATTOO") return workingTattoo(input.id, input);
  const n = input.durationMinutes;
  return {
    ...input,
    entry: input.entry ?? {
      hours: n ? String(Math.floor(n / 60)) : "",
      minutes: n ? String(n % 60) : "",
    },
  };
}
// Les écritures sont ordonnées par brouillon. Une validation attend les photos et
// la dernière révision, même quand les saisies sont plus rapides qu’IndexedDB.
function useDraft(api: API, start: () => Work, existing: boolean) {
  const [row, set] = useState(start);
  const [status, notify] = useState(existing ? "Brouillon enregistré" : "");
  const [pending, preview] = useState<Photo[]>([]);
  const revision = useRef(row.revision ?? (existing ? 0 : undefined));
  const latest = useRef(row);
  const chain = useRef(Promise.resolve());
  const files = useRef(new Map<string, Photo>());
  const dirty = useRef(false);
  function save(next: Work) {
    const write = async () => {
      if (next !== latest.current || !dirty.current) return;
      const incoming = next.photoIds.flatMap(
        (id) => files.current.get(id) ?? [],
      );
      revision.current = (
        await api.sessions.savePractice(
          { ...next, revision: revision.current },
          incoming,
          true,
        )
      ).revision;
      for (const file of incoming) files.current.delete(file.id);
      if (next === latest.current) {
        dirty.current = false;
        preview([]);
        notify("Brouillon enregistré");
      }
    };
    const job = chain.current.then(write);
    chain.current = job.catch((e) =>
      notify(
        e?.name === "QuotaExceededError"
          ? "Stockage saturé. Brouillon non enregistré."
          : "Brouillon non enregistré. Vérifiez la saisie ou rechargez en cas de conflit.",
      ),
    );
    return job;
  }
  function change(next: Work, photos: Photo[] = []) {
    for (const photo of photos) files.current.set(photo.id, photo);
    if (photos.length) preview(photos);
    latest.current = next;
    dirty.current = true;
    set(next);
    notify("Enregistrement…");
    void save(next);
  }
  async function flush() {
    if (revision.current === undefined) dirty.current = true;
    await save(latest.current);
    return { ...latest.current, revision: revision.current };
  }
  return { row, status, pending, change, flush };
}
export function TattooEditor({
  book,
  id,
  initial,
  clientId,
  projectId,
  training,
}: {
  book: Book;
  id?: string;
  initial?: Extract<Row<"sessions">, { status: "DRAFT" }>;
  training: boolean;
  clientId?: string;
  projectId?: string;
}) {
  const { repo, feedback, write, busy, run, refresh } = useStudio();
  const {
    row: d,
    status,
    pending,
    change,
    flush,
  } = useDraft(
    repo,
    () => {
      if (initial) {
        const { status, ...input } = initial;
        void status;
        return working(input);
      }
      const fresh = newPractice(training ? "TRAINING" : "TATTOO");
      const base = {
        ...fresh,
        id: id || newId(),
        at: new Date().toISOString(),
      };
      return working(
        base.type === "TRAINING"
          ? base
          : {
              ...base,
              clientId,
              projectId,
              title:
                book.projects.find((x) => x.id === projectId)?.title ??
                base.title,
            },
      );
    },
    !!initial,
  );
  const [view, set] = useState<
    "form" | "clients" | "create" | "choice" | "confirm"
  >(!initial && clientId && !projectId ? "choice" : "form");
  const [loading, load] = useState(false);
  const [finish, complete] = useState<"complete" | "continue">("complete");
  const [error, warn] = useState("");
  const t = d.type === "TATTOO" ? d : undefined;
  const c = book.people.find((x) => x.id === t?.clientId),
    p = book.projects.find((x) => x.id === t?.projectId);
  const practice = asPractice(d);
  const [plan, show] =
    useState<Awaited<ReturnType<API["sessions"]["preview"]>>>();
  const [details, expand] = useState(!initial);
  const [tech, update] = useState(d.techniques.join(", "));
  const [role, roleSet] = useState<"reference" | "result">("result");
  function patch(
    v: Partial<
      Pick<
        Work,
        "title" | "at" | "machine" | "observations" | "techniques" | "hygiene"
      >
    >,
  ) {
    change({ ...d, ...v });
  }
  function modify(v: Partial<typeof practice>) {
    const next = { ...practice, ...v };
    change({ ...d, practice: next, photoIds: next.media.map((m) => m.id) });
  }
  function switchType() {
    if (d.photoIds.length) {
      warn("Détachez les photos avant de changer de type.");
      return;
    }
    if (
      !window.confirm(
        "Changer de type et retirer les liens et champs spécifiques au type actuel ?",
      )
    )
      return;
    change(working(changeType(d, true)));
    expand(true);
    warn("");
  }

  const cards = c
    ? portfolio(c.id, book.projects, book.sessions).cards.filter(
        (x) => x.project,
      )
    : [];
  const locked = !!(p?.archivedAt || c?.archivedAt);
  const selected = cards.find((x) => x.project?.id === t?.projectId);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [view]);
  function choose(choice: Selection) {
    try {
      if (!t) return;
      const next = selectSubject(t, choice);
      change({
        ...next,
        title:
          next.title ??
          book.projects.find((x) => x.id === next.projectId)?.title,
        entry: { ...t.entry, projectTitle: undefined },
      });
      set(choice.kind === "client" && !choice.projectId ? "choice" : "form");
      warn("");
    } catch {
      warn(
        "Les photos et documents sont liés au sujet actuel. Ouvrez une nouvelle séance.",
      );
      set("form");
    }
  }
  function jump(url: string) {
    void run(async () => {
      if (!locked) await flush();
      go(url);
    });
  }
  const restore = c?.archivedAt ? (
    <button
      className="tm-link"
      onClick={() => jump("clients/" + c.id + "/" + d.id)}
    >
      Réactiver le client
    </button>
  ) : p?.archivedAt ? (
    <button
      className="tm-link"
      onClick={() => jump("projet/" + p.id + "/" + d.id)}
    >
      Restaurer le projet
    </button>
  ) : null;
  if (view === "clients")
    return (
      <People
        book={book}
        pick={(person) => choose({ kind: "client", clientId: person.id })}
        cancel={() => set("choice")}
        create={() => set("create")}
      />
    );
  if (view === "create")
    return (
      <ClientEditor
        cancel={() => set("choice")}
        saved={(key) => choose({ kind: "client", clientId: key })}
      />
    );
  if (view === "choice" && d.type === "TATTOO")
    return (
      <>
        <Title text="Client et tatouage" back={() => set("form")} />
        <h2 className="tm-band">Client</h2>
        {c && (
          <div className="surface tm-person">
            <Avatar c={c} />
            <div>
              <h2>{displayName(c)}</h2>
              <small>{c.comment}</small>
            </div>
          </div>
        )}
        {restore}
        {!locked && (
          <>
            <div className="surface">
              <button className="tm-item" onClick={() => set("clients")}>
                <UserRound />
                <b>{c ? "Changer de client" : "Choisir un client"}</b>
                <ChevronRight />
              </button>
              <button className="tm-item" onClick={() => set("create")}>
                <Plus />
                <b>Nouveau client</b>
                <ChevronRight />
              </button>
            </div>
            {c && (
              <>
                <h2 className="tm-band">Tatouage</h2>
                <div className="surface">
                  <button
                    className="tm-item"
                    onClick={() => {
                      change(
                        proposeProject(
                          d,
                          d.pendingProject?.title ?? d.title ?? "",
                        ),
                      );
                      set("form");
                    }}
                  >
                    <Plus />
                    <b>Nouveau tatouage</b>
                    <ChevronRight />
                  </button>
                  {cards.map(
                    ({ project: q, status, date, references }) =>
                      q && (
                        <button
                          key={q.id}
                          className="tm-item"
                          onClick={() =>
                            choose({
                              kind: "client",
                              clientId: c.id,
                              projectId: q.id,
                            })
                          }
                        >
                          <div>
                            <b>{q.title}</b>
                            <small>
                              {status === "Terminé"
                                ? "Retouche / Poursuivre"
                                : status}{" "}
                              · {day(date)}
                              {references.length
                                ? " · " + references.length + " photo(s)"
                                : ""}
                            </small>
                          </div>
                          <ChevronRight />
                        </button>
                      ),
                  )}
                </div>
              </>
            )}
            <button
              className="tm-link"
              onClick={() => choose({ kind: "personal" })}
            >
              Tatouage personnel
            </button>
            <button
              className="tm-link"
              onClick={() => choose({ kind: "unassigned" })}
            >
              Brouillon sans client
            </button>
          </>
        )}
        <small role="status">{status}</small>
      </>
    );
  function confirm() {
    void run(async () => {
      const saved = await flush();
      if (!saved.at) throw Error("Indiquez la date de la séance.");
      if (view === "confirm") await refresh();
      const result = await repo.sessions.preview(saved.id, saved.revision!);
      show(result);
      warn("");
      if (view !== "confirm")
        complete(
          selected?.sessions && !p?.completedAt ? "continue" : "complete",
        );
      set("confirm");
    });
  }
  function finalize() {
    if (plan)
      void write(
        () => plan.confirm(finish),
        () => go((t ? "seance/" : "bilan/") + d.id),
      );
  }
  const hero = d.photoIds[0];
  const minutes = Number(d.entry.hours) * 60 + Number(d.entry.minutes);
  const media = practice.media;
  function setMedia(next: typeof media, files: Photo[] = []) {
    change(
      {
        ...d,
        practice: { ...practice, media: next },
        photoIds: next.map((m) => m.id),
      },
      files,
    );
  }
  return (
    <>
      <Title
        text={view === "confirm" ? "Finaliser la séance" : "Nouvelle séance"}
        back={() => (view === "confirm" ? set("form") : go("seances"))}
      />
      {view === "form" && <Kind type={d.type} set={switchType} />}
      {d.type === "TATTOO" && (
        <div className="surface tm-box">
          <div className="tm-flex">
            <b>
              {c
                ? displayName(c)
                : d.subject
                  ? "Tatouage personnel"
                  : "Sans client"}
            </b>
            {!locked && view === "form" && (
              <button disabled={loading} onClick={() => set("choice")}>
                Choisir
              </button>
            )}
          </div>
          {c && (
            <button
              className="tm-link"
              onClick={() => jump("clients/" + c.id + "/" + d.id)}
            >
              Ouvrir la fiche client
              <ChevronRight size={18} />
            </button>
          )}
          {p && (
            <b>
              {p.title}
              {p.completedAt ? " · Retouche" : ""}
            </b>
          )}
          {locked && (
            <p role="alert">
              Rattachement bloqué. Réactivez la fiche archivée pour poursuivre
              ce brouillon.
            </p>
          )}
          {restore}
        </div>
      )}
      {view === "confirm" ? (
        <>
          <div className="surface tm-box">
            <h2>
              {d.title ??
                t?.pendingProject?.title ??
                (t ? "Tatouage" : "Entraînement")}
            </h2>
            <p>
              {t?.placement ?? "Entraînement"} · {d.entry.hours || 0} h{" "}
              {d.entry.minutes || 0} min
            </p>
            {plan && <Costs plan={plan} />}
            <p>La finalisation est définitive.</p>
            {c && !p?.completedAt && (
              <label>
                État du projet
                <select
                  value={finish}
                  onChange={(e) =>
                    complete(
                      e.target.value === "complete" ? "complete" : "continue",
                    )
                  }
                >
                  <option value="complete">Terminé</option>
                  <option value="continue">À poursuivre</option>
                </select>
              </label>
            )}
          </div>
          {feedback}
          <button
            className="gold tm-main"
            disabled={busy || locked || loading}
            onClick={feedback ? confirm : finalize}
          >
            <Check />
            {feedback ? "Actualiser l’aperçu" : "Confirmer la finalisation"}
          </button>
          <button
            className="tm-link"
            disabled={busy}
            onClick={() => set("form")}
          >
            Annuler
          </button>
        </>
      ) : (
        <>
          <fieldset disabled={busy || locked || loading}>
            {d.type === "TRAINING" && (
              <button
                className="surface n-intro"
                aria-expanded={details}
                onClick={() => expand(!details)}
              >
                {hero ? (
                  <Picture
                    id={hero}
                    file={pending.find((x) => x.id === hero)?.file}
                    alt="Séance"
                  />
                ) : (
                  <PenLine />
                )}
                <span>
                  <strong>{d.title || "Détails de la séance"}</strong>
                  <span>
                    <Calendar />
                    {d.at ? date(d.at) : "Date à préciser"}
                  </span>
                  <span>
                    <Clock />
                    {minutes ? duration(minutes) : "Saisir la durée"}
                  </span>
                  <span>
                    <Layers />
                    {d.support || "Support synthétique"}
                  </span>
                </span>
              </button>
            )}
            {(t || details) && (
              <div className="surface tm-fields">
                {d.type === "TATTOO" && c && !p && (
                  <label>
                    Nom du nouveau tatouage
                    <input
                      maxLength={200}
                      value={d.entry.projectTitle ?? ""}
                      onChange={(e) =>
                        change(proposeProject(d, e.target.value))
                      }
                    />
                  </label>
                )}
                <label>
                  Étape ou titre
                  <input
                    maxLength={200}
                    value={d.title ?? ""}
                    onChange={(e) =>
                      patch({ title: e.target.value || undefined })
                    }
                  />
                </label>
                <label>
                  Date
                  <input
                    type="date"
                    value={d.at ? civil(new Date(d.at)) : ""}
                    onChange={(e) =>
                      patch({
                        at: e.target.value
                          ? new Date(e.target.value + "T12:00:00").toISOString()
                          : undefined,
                      })
                    }
                  />
                </label>
                <div>
                  <b>Durée manuelle</b>
                  <div className="tm-duration">
                    {(["hours", "minutes"] as const).map((k) => (
                      <label key={k}>
                        <input
                          aria-label={k === "hours" ? "Heures" : "Minutes"}
                          placeholder="0"
                          inputMode="numeric"
                          maxLength={k === "hours" ? 6 : 2}
                          value={d.entry[k]}
                          onChange={(e) => {
                            const v = e.target.value;
                            if (/^\d*$/.test(v)) {
                              change({
                                ...d,
                                entry: { ...d.entry, [k]: v },
                                durationMinutes: undefined,
                              } as Work);
                            }
                          }}
                        />
                        {k === "hours" ? "h" : "min"}
                      </label>
                    ))}
                  </div>
                </div>
                {d.type === "TRAINING" ? (
                  <label>
                    Support synthétique
                    <input
                      maxLength={200}
                      placeholder="Peau synthétique, plaque…"
                      value={d.support ?? ""}
                      onChange={(e) =>
                        change({ ...d, support: e.target.value || undefined })
                      }
                    />
                  </label>
                ) : (
                  <>
                    <label>
                      Emplacement
                      <input
                        maxLength={200}
                        value={d.placement ?? ""}
                        onChange={(e) =>
                          change({
                            ...d,
                            placement: e.target.value || undefined,
                          })
                        }
                      />
                    </label>
                    <label>
                      Prix de la séance (€)
                      <input
                        aria-label="Prix de la séance"
                        inputMode="decimal"
                        placeholder="Non renseigné"
                        maxLength={40}
                        value={d.entry.price}
                        onChange={(e) =>
                          change({
                            ...d,
                            entry: { ...d.entry, price: e.target.value },
                            priceCents: undefined,
                          })
                        }
                      />
                    </label>
                  </>
                )}
                <label>
                  Machine
                  <input
                    maxLength={200}
                    value={d.machine?.name ?? ""}
                    onChange={(e) =>
                      patch({
                        machine: e.target.value
                          ? { ...d.machine, name: e.target.value }
                          : undefined,
                      })
                    }
                  />
                </label>
                <label>
                  Techniques, séparées par une virgule
                  <input
                    value={tech}
                    onChange={(e) => {
                      update(e.target.value);
                      patch({ techniques: split(e.target.value) });
                    }}
                  />
                </label>
                {practice.preparation && <p>{practice.preparation}</p>}
                <label>
                  Observations
                  <textarea
                    maxLength={4000}
                    value={d.observations ?? ""}
                    onChange={(e) => patch({ observations: e.target.value })}
                  />
                </label>
                {d.hygiene.map((line, i) => (
                  <label key={i}>
                    <input
                      type="checkbox"
                      checked={line.checked}
                      onChange={() =>
                        patch({
                          hygiene: d.hygiene.map((v, j) =>
                            i === j ? { ...v, checked: !v.checked } : v,
                          ),
                        })
                      }
                    />
                    {line.item}
                  </label>
                ))}
                {!t && (
                  <button onClick={() => expand(false)}>
                    Réduire les détails
                  </button>
                )}
              </div>
            )}
            <Equipment
              book={book}
              blocks={practice.blocks}
              change={(blocks) => modify({ blocks })}
            />
            <details className="n-fold">
              <summary>
                <Package />
                Consommables{" "}
                {practice.suggestions.length > 0 && " · À confirmer"}
                <ChevronRight />
              </summary>
              <Supplies draft={d} change={(s) => change(working(s))} />
            </details>
            <details className="n-fold">
              <summary>
                <Image />
                Photos{" "}
                {hero && (
                  <Picture
                    id={hero}
                    file={pending.find((x) => x.id === hero)?.file}
                    alt="Miniature"
                  />
                )}
                <ChevronRight />
              </summary>
              {t && !c && !t.subject ? (
                <p>Choisissez le sujet avant de joindre une photo.</p>
              ) : (
                <>
                  <label>
                    Type de photo
                    <select
                      value={role}
                      onChange={(e) =>
                        roleSet(
                          e.target.value === "result" ? "result" : "reference",
                        )
                      }
                    >
                      <option value="result">Réalisation</option>
                      <option value="reference">Référence</option>
                    </select>
                  </label>
                  {p?.referenceIds
                    .filter((id) => !d.photoIds.includes(id))
                    .map((id, i) => (
                      <button
                        className="tm-item"
                        key={id}
                        onClick={() =>
                          setMedia([...media, { id, role: "reference" }])
                        }
                      >
                        <Picture id={id} alt="Projet" />
                        Utiliser la référence {i + 1} du projet
                      </button>
                    ))}
                  <Photos
                    media={{ ids: d.photoIds, pending }}
                    owner={t ? (c?.id ?? "SELF") : undefined}
                    loading={load}
                    change={(m) =>
                      setMedia(
                        m.ids.map(
                          (id) =>
                            media.find((x) => x.id === id) ?? { id, role },
                        ),
                        m.pending,
                      )
                    }
                  />
                  {media.map((m, i) => (
                    <div key={m.id}>
                      <div className="tm-flex">
                        <b>
                          {m.role === "reference" ? "Référence" : "Réalisation"}{" "}
                          {i + 1}
                        </b>
                        <Arrows
                          index={i}
                          length={media.length}
                          change={(n) => setMedia(move(media, i, n))}
                        />
                      </div>
                      <input
                        maxLength={4000}
                        aria-label={"Légende " + (i + 1)}
                        value={m.caption ?? ""}
                        placeholder="Légende"
                        onChange={(e) =>
                          modify({
                            media: media.map((x) =>
                              m === x ? { ...x, caption: e.target.value } : x,
                            ),
                          })
                        }
                      />
                    </div>
                  ))}
                </>
              )}
            </details>
            {error && <p role="alert">{error}</p>}
            {feedback}
            <button className="gold tm-main" onClick={confirm}>
              Finaliser la séance
            </button>
            <button className="tm-link" onClick={() => jump("seances")}>
              Enregistrer le brouillon
            </button>
            <small role="status" className="tm-save">
              {status || "Aucune sortie avant finalisation"}
            </small>
            {initial && (
              <button
                className="tm-link"
                onClick={() => {
                  if (window.confirm("Supprimer définitivement ce brouillon ?"))
                    void write(
                      async () => {
                        const v = await flush();
                        await repo.sessions.removeDraft(
                          v.id,
                          v.revision ?? 0,
                          true,
                        );
                      },
                      () => go("seances"),
                    );
                }}
              >
                <Trash2 />
                Supprimer le brouillon
              </button>
            )}
          </fieldset>
        </>
      )}
    </>
  );
}
