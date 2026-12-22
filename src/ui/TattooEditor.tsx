import { useEffect, useRef, useState } from "react";
import { ChevronRight, Plus, UserRound, Trash2, Check } from "lucide-react";
import { newId } from "../domain/entities";
import { civil, portions } from "../domain/lots";
import {
  displayName,
  selectSubject,
  portfolio,
  type Selection,
} from "../domain/clients";
import {
  readyTattoo,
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
  type Tattoo,
  type Photo,
} from "./StudioKit";
import { go, type API } from "./Buying";
import { ClientEditor, People } from "./Studio";

// Les écritures sont ordonnées par brouillon. Une validation attend les photos et
// la dernière révision, même quand les saisies sont plus rapides qu’IndexedDB.
function useDraft(api: API, start: () => WorkingTattoo, existing: boolean) {
  const [row, set] = useState(start);
  const [status, notify] = useState(existing ? "Brouillon enregistré" : "");
  const [pending, preview] = useState<Photo[]>([]);
  const revision = useRef(row.revision ?? (existing ? 0 : undefined));
  const latest = useRef(row);
  const chain = useRef(Promise.resolve());
  const files = useRef(new Map<string, Photo>());
  const dirty = useRef(false);
  function save(next: WorkingTattoo) {
    const write = async () => {
      if (next !== latest.current || !dirty.current) return;
      const incoming = next.photoIds.flatMap(
        (id) => files.current.get(id) ?? [],
      );
      revision.current = await api.sessions.saveIncomplete(
        { ...next, revision: revision.current },
        incoming,
      );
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
  function change(next: WorkingTattoo, photos: Photo[] = []) {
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
function Supplies({
  row,
  change,
}: {
  row: WorkingTattoo;
  change: (r: WorkingTattoo) => void;
}) {
  const { source, data } = useStudio();
  const list = data.lots.filter((l) => {
    const product = data.products.find((p) => p.id === l.productId);
    return (
      product &&
      l.quantity > 0 &&
      portions(
        l,
        l.quantity,
        source.categories.find((c) => c.id === product.categoryId),
      ).parts.every((p) => !p.block && !p.key) &&
      !row.consumables.some((x) => x.lotId === l.id)
    );
  });
  return (
    <section className="surface tm-fields">
      <h2>Consommables</h2>
      {row.consumables.map((item) => {
        const lot = data.lots.find((l) => l.id === item.lotId);
        return (
          <div key={item.lotId} className="tm-flex">
            <label>
              {lot?.name ?? "Lot indisponible"} · {lot?.number ?? "Sans numéro"}
              <input
                aria-label="Quantité consommée"
                inputMode="numeric"
                value={item.quantity}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (Number.isSafeInteger(n) && n > 0)
                    change({
                      ...row,
                      consumables: row.consumables.map((x) =>
                        x === item ? { ...x, quantity: n } : x,
                      ),
                    });
                }}
              />
            </label>
            <button
              aria-label="Retirer ce lot"
              onClick={() =>
                change({
                  ...row,
                  consumables: row.consumables.filter((x) => x !== item),
                })
              }
            >
              <Trash2 />
            </button>
          </div>
        );
      })}
      <label>
        Ajouter un lot
        <select
          value=""
          onChange={(e) => {
            if (e.target.value)
              change({
                ...row,
                consumables: [
                  ...row.consumables,
                  { lotId: e.target.value, quantity: 1 },
                ],
              });
          }}
        >
          <option value="">Choisir un lot disponible</option>
          {list.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name} · {l.number ?? "Sans numéro"} · {l.quantity}
            </option>
          ))}
        </select>
      </label>
      <small>
        Déduction uniquement à la finalisation. Les flacons individuels restent
        gérés dans Stocks.
      </small>
    </section>
  );
}
export function TattooEditor({
  book,
  id,
  initial,
  clientId,
  projectId,
}: {
  book: Book;
  id?: string;
  initial?: Tattoo;
  clientId?: string;
  projectId?: string;
}) {
  const { repo, feedback, write, busy, run } = useStudio();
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
        return workingTattoo(initial.id, input);
      }
      return workingTattoo(id || newId(), undefined, clientId, projectId);
    },
    !!initial,
  );
  const [view, set] = useState<
    "form" | "clients" | "create" | "choice" | "confirm"
  >(!initial && !projectId ? "choice" : "form");
  const [loading, load] = useState(false);
  const [finish, complete] = useState<"complete" | "continue">("complete");
  const [error, warn] = useState("");
  const c = book.people.find((c) => c.id === d.clientId),
    p = book.projects.find((p) => p.id === d.projectId);
  const cards = c
    ? portfolio(c.id, book.projects, book.sessions).cards.filter(
        (x) => x.project,
      )
    : [];
  const locked = !!(p?.archivedAt || c?.archivedAt);
  const selected = cards.find((x) => x.project?.id === d.projectId);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [view]);
  function choose(choice: Selection) {
    try {
      const next = selectSubject(d, choice);
      change({ ...next, entry: { ...d.entry, projectTitle: undefined } });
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
  function patch(v: Partial<WorkingTattoo>) {
    change({ ...d, ...v });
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
  if (view === "choice")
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
    try {
      readyTattoo(d);
      warn("");
      complete(selected?.sessions && !p?.completedAt ? "continue" : "complete");
      set("confirm");
    } catch (e) {
      warn(
        e instanceof Error && e.name === "Error"
          ? e.message
          : "Vérifiez les champs de la séance.",
      );
    }
  }
  function finalize() {
    void write(
      async () => {
        const input = readyTattoo(await flush());
        await repo.sessions.finalize(input, { completion: finish });
      },
      () => go("seance/" + d.id),
    );
  }
  return (
    <>
      <Title
        text={view === "confirm" ? "Finaliser la séance" : "Séance de tatouage"}
        back={() => (view === "confirm" ? set("form") : jump("seances"))}
      />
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
            Rattachement bloqué. Réactivez la fiche archivée pour poursuivre ce
            brouillon.
          </p>
        )}
        {restore}
      </div>
      {view === "confirm" ? (
        <>
          <div className="surface tm-box">
            <h2>{d.title ?? d.pendingProject?.title ?? "Tatouage"}</h2>
            <p>
              {d.placement} · {d.entry.hours || 0} h {d.entry.minutes || 0} min
            </p>
            <p>
              {d.consumables.length} lot(s) à déduire. La finalisation est
              définitive.
            </p>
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
            onClick={finalize}
          >
            <Check />
            Confirmer la finalisation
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
          <p className="tm-save" role="status">
            {status || "Aucune sortie avant finalisation"}
          </p>
          <fieldset disabled={busy || locked || loading}>
            <div className="surface tm-fields">
              {c && !p && (
                <label>
                  Nom du nouveau tatouage
                  <input
                    maxLength={200}
                    value={d.entry.projectTitle ?? ""}
                    onChange={(e) => change(proposeProject(d, e.target.value))}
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
                <b>Durée</b>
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
                          if (/^\d*$/.test(e.target.value))
                            patch({
                              entry: { ...d.entry, [k]: e.target.value },
                              durationMinutes: undefined,
                            });
                        }}
                      />
                      {k === "hours" ? "h" : "min"}
                    </label>
                  ))}
                </div>
              </div>
              <label>
                Emplacement
                <input
                  maxLength={200}
                  value={d.placement ?? ""}
                  onChange={(e) =>
                    patch({ placement: e.target.value || undefined })
                  }
                />
              </label>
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
                Prix de la séance (€)
                <input
                  aria-label="Prix de la séance"
                  placeholder="Non renseigné"
                  maxLength={40}
                  inputMode="decimal"
                  value={d.entry.price}
                  onChange={(e) =>
                    patch({
                      entry: { ...d.entry, price: e.target.value },
                      priceCents: undefined,
                    })
                  }
                />
              </label>
              <label>
                Observations
                <textarea
                  maxLength={4000}
                  value={d.observations ?? ""}
                  onChange={(e) => patch({ observations: e.target.value })}
                />
              </label>
            </div>
            {(c || d.subject) && (
              <div className="surface tm-fields">
                <b>Photos du tatouage</b>
                <Photos
                  media={{ ids: d.photoIds, pending }}
                  owner={c?.id ?? "SELF"}
                  loading={load}
                  change={(m) => change({ ...d, photoIds: m.ids }, m.pending)}
                />
              </div>
            )}
            <Supplies row={d} change={change} />
            {feedback}
            {error && <p role="alert">{error}</p>}
            <button
              className="gold tm-main"
              disabled={loading}
              onClick={confirm}
            >
              Finaliser la séance
            </button>
            <button
              className="tm-link"
              disabled={loading}
              onClick={() => jump("seances")}
            >
              Enregistrer le brouillon
            </button>
          </fieldset>
        </>
      )}
    </>
  );
}
