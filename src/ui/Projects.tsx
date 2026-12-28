import { useEffect, useState } from "react";
import { Archive, ChevronRight, Pencil, Plus } from "lucide-react";
import { newId, resultIds, type Row } from "../domain/entities";
import { displayName, portfolio } from "../domain/clients";
import { servicePrice } from "../domain/tattooForm";
import { invariant } from "../domain/ledger";
import { go, decimal } from "./Buying";
import {
  Title,
  Save,
  Gallery,
  Photos,
  day,
  plural,
  duration,
  useStudio,
  start,
  type Book,
  type Person,
  type Media,
  type Project,
  type Final,
} from "./StudioKit";
export function Steps({ rows }: { rows: Final[] }) {
  const { amount } = useStudio();
  return (
    <div className="surface tm-steps">
      {[...rows].reverse().map((s, i) => (
        <div className="tm-step" key={s.id}>
          {!!resultIds(s).length && (
            <Gallery
              compact
              ids={resultIds(s)}
              label={s.title ?? "Réalisation"}
            />
          )}
          <a href={"#seance/" + s.id}>
            <div>
              <small>{day(s.at)}</small>
              <b>{s.title ?? s.techniques[0] ?? "Séance " + (i + 1)}</b>
              <small>
                {duration(s.durationMinutes)} · {amount(s.priceCents)}
              </small>
            </div>
            <ChevronRight size={20} />
          </a>
        </div>
      ))}
    </div>
  );
}
export function ProjectEditor({
  c,
  book,
  existing: p,
}: {
  c: Person;
  book: Book;
  existing?: Project;
}) {
  const { repo, feedback, write, busy } = useStudio();
  const [id] = useState(() => p?.id ?? newId()),
    [rev] = useState(p?.revision);
  const [title, name] = useState(p?.title ?? ""),
    [price, cost] = useState(decimal(p?.plannedCents)),
    [note, describe] = useState(p?.note ?? "");
  const [media, set] = useState<Media>({
      ids: p?.referenceIds ?? [],
      pending: [],
    }),
    [loading, load] = useState(false);
  const [coverId, cover] = useState(p?.coverId);
  const results =
    portfolio(c.id, book.projects, book.sessions).cards.find(
      (card) => card.project?.id === id,
    )?.results ?? [];
  const back = p ? "projet/" + p.id : "clients/" + c.id;
  function save() {
    void write(
      async () => {
        invariant(title.trim(), "Indiquez le nom du projet.");
        const fields = {
          title,
          note,
          plannedCents: servicePrice(price),
          referenceIds: media.ids,
          coverId,
        };
        if (rev !== undefined)
          await repo.projects.edit(id, rev, fields, media.pending);
        else await repo.projects.create(id, c.id, fields, media.pending);
      },
      () => go("projet/" + id),
    );
  }
  return (
    <>
      <Title text={p ? "Modifier le projet" : "Nouveau projet"} back={back} />
      <div className="tm-sub">
        {displayName(c)}
        <span className="tm-tag">{p ? "Modification" : "En préparation"}</span>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <div className="surface tm-fields">
          <label>
            Nom du projet
            <input
              maxLength={200}
              value={title}
              onChange={(e) => name(e.target.value)}
            />
          </label>
          <div>
            <b>Photos du projet</b>
            <Photos media={media} owner={c.id} loading={load} change={set} />
          </div>
          {!!results.length && (
            <div>
              <b>Couverture du tatouage</b>
              <button
                type="button"
                className="tm-link"
                aria-pressed={!coverId}
                onClick={() => cover(undefined)}
              >
                Dernière réalisation{!coverId ? " ✓" : ""}
              </button>
              <div className="tm-choices">
                {results.map((image, i) => (
                  <div key={image}>
                    <Gallery compact ids={[image]} label="Résultat" />
                    <button
                      type="button"
                      onClick={() => cover(image)}
                      aria-pressed={coverId === image}
                    >
                      Photo {i + 1}
                      {coverId === image ? " ✓" : ""}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
          <label>
            Prix prévu (€)<small>Facultatif</small>
            <input
              inputMode="decimal"
              aria-label="Prix prévu"
              value={price}
              onChange={(e) => cost(e.target.value)}
            />
          </label>
          <label>
            Note<small>Facultatif</small>
            <textarea
              rows={3}
              maxLength={4000}
              aria-label="Note"
              value={note}
              onChange={(e) => describe(e.target.value)}
            />
          </label>
        </div>
        {feedback}
        <Save busy={busy || loading} cancel={() => go(back)} />
      </form>
    </>
  );
}
export function ProjectView({
  p,
  book,
  from,
}: {
  p: Project;
  book: Book;
  from?: string;
}) {
  const { repo, amount, write, busy, feedback } = useStudio();
  const c = book.people.find((c) => c.id === p.clientId)!;
  const all = portfolio(p.clientId, [p], book.sessions);
  const card = [...all.cards, ...all.archives].find(
    (x) => x.project?.id === p.id,
  )!;
  const back = "clients/" + c.id;
  const active = !p.archivedAt && !c.archivedAt;
  const drafts = book.sessions.filter(
    (s) => s.projectId === p.id && s.status === "DRAFT",
  );
  function status(action: Parameters<typeof repo.projects.status>[2]) {
    const guarded = action === "archive" || action === "abandon";
    if (
      guarded &&
      !confirm(
        action === "archive"
          ? "Archiver le projet sans effacer son historique ?"
          : "Abandonner ce projet vide et le classer dans les archives ?",
      )
    )
      return;
    void write(() => repo.projects.status(p.id, p.revision, action, guarded));
  }
  return (
    <>
      <Title text={p.title} back={from ? "tattoo/" + from : back}>
        {active && (
          <button
            aria-label="Modifier le projet"
            onClick={() => go("edition/" + c.id + "/" + p.id)}
          >
            <Pencil size={20} />
          </button>
        )}
      </Title>
      <div className="tm-sub">
        <a href={"#" + back}>{displayName(c)}</a>
        <span className="tm-tag">{p.archivedAt ? "Archivé" : card.status}</span>
      </div>
      <div className="surface tm-totals">
        <div>
          {p.plannedCents !== undefined && (
            <div>
              Prix prévu<strong>{amount(p.plannedCents)}</strong>
            </div>
          )}
          <div>
            Prix des séances{card.partial ? " · partiel" : ""}
            <strong>{amount(card.priceCents)}</strong>
          </div>
        </div>
        {plural(card.sessions, "séance")} · {duration(card.minutes)}
      </div>
      {p.note && <p className="tm-note">{p.note}</p>}
      {!!p.referenceIds.length && (
        <>
          <h2 className="tm-band">Photos du projet</h2>
          <Gallery ids={p.referenceIds} label="Projet" />
        </>
      )}
      {!!card.sessions && (
        <>
          <h2 className="tm-band">Séances</h2>
          <Steps rows={card.history} />
        </>
      )}
      {feedback}
      {drafts.map((d) => (
        <a className="tm-link" href={"#tattoo/" + d.id} key={d.id}>
          Reprendre le brouillon · {d.title ?? "Tatouage"}
        </a>
      ))}
      {active ? (
        <>
          <button className="gold tm-main" onClick={() => start(c.id, p.id)}>
            <Plus />
            {p.completedAt ? "Retouche / Poursuivre" : "Nouvelle séance"}
          </button>
          {!!card.sessions && (
            <button
              className="tm-link"
              disabled={busy}
              onClick={() => status(p.completedAt ? "reopen" : "complete")}
            >
              {p.completedAt ? "Rouvrir le projet" : "Marquer comme terminé"}
            </button>
          )}
          <button
            className="tm-link"
            disabled={busy}
            onClick={() => status("archive")}
          >
            <Archive size={16} />
            Archiver le projet
          </button>
          {!card.sessions && !drafts.length && !p.referenceIds.length && (
            <button
              className="tm-link"
              disabled={busy}
              onClick={() => status("abandon")}
            >
              Abandonner le projet vide
            </button>
          )}
        </>
      ) : c.archivedAt ? (
        <a href={"#" + back} className="tm-link">
          Réactiver le client
        </a>
      ) : (
        <button
          className="gold tm-main"
          disabled={busy}
          onClick={() => status("restore")}
        >
          Restaurer le projet
        </button>
      )}
    </>
  );
}
export function Attachment({ id }: { id: string }) {
  const { repo } = useStudio();
  const [doc, set] = useState<{ url: string; kind: string }>();
  useEffect(() => {
    let alive = true,
      url = "";
    repo
      .get("documents", id)
      .then((d) => {
        if (alive) {
          url = URL.createObjectURL(d.file);
          set({ url, kind: d.kind });
        }
      })
      .catch(() => set(undefined));
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [id, repo]);
  return doc ? (
    <a href={doc.url} download={"piece-" + id} className="tm-link">
      {doc.kind === "CONSENT" ? "Consentement" : "Document"} · Télécharger
    </a>
  ) : null;
}
export function SessionDetail({ s, book }: { s: Final; book: Book }) {
  const { repo, source, amount, write, busy, feedback } = useStudio();
  const [selection, set] = useState("");
  const [follow, load] = useState<Row<"healing">[]>([]);
  useEffect(() => {
    repo
      .list("healing")
      .then((rows) => load(rows.filter((h) => h.sessionId === s.id)))
      .catch(() => load([]));
  }, [s.id, repo]);
  const c = book.people.find((c) => c.id === s.clientId);
  const p = book.projects.find((p) => p.id === s.projectId);
  const choices = book.projects.filter(
    (p) => p.clientId === s.clientId && !p.archivedAt,
  );
  const back = p ? "projet/" + p.id : c ? "clients/" + c.id : "seances";
  return (
    <>
      <Title text={s.title ?? s.techniques[0] ?? "Tatouage"} back={back} />
      {c ? (
        <a className="tm-link" href={"#clients/" + c.id}>
          {displayName(c)}
          {c.archivedAt ? " · Archivé" : ""} <ChevronRight />
        </a>
      ) : (
        <p>
          {s.subject === "SELF" ? "Tatouage personnel" : "Client non renseigné"}
        </p>
      )}
      {p && (
        <a href={"#projet/" + p.id} className="tm-link">
          {p.title}
        </a>
      )}
      <div className="surface tm-box">
        <b>
          {day(s.at)} · {duration(s.durationMinutes)}
        </b>
        <p>
          {s.placement} · {s.machine?.name ?? "—"}
        </p>
        <p>Prestation · {amount(s.priceCents)}</p>
        <p>
          Coût des consommables · {amount(s.consumableCostCents)}
          {s.proof?.partial ? " (partiel)" : ""}
        </p>
        <a className="tm-link" href={"#bilan/" + s.id}>
          Bilan et réglages
        </a>
        {s.consumables.map((l) => {
          const lot = source.lots.find((x) => x.id === l.lotId);
          return (
            <p key={l.lotId}>
              {source.products.find((x) => x.id === lot?.productId)?.name} ·{" "}
              {lot?.number ?? "Lot non documenté"} × {l.quantity}
            </p>
          );
        })}
        <p className="tm-note">{s.observations}</p>
      </div>
      <Gallery ids={resultIds(s)} label="Tatouage" />
      {s.practice?.media.some((m) => m.role === "reference") && (
        <details>
          <summary>Références de séance</summary>
          <Gallery
            ids={s.practice.media
              .filter((m) => m.role === "reference")
              .map((m) => m.id)}
            label="Référence"
          />
        </details>
      )}
      {s.documentIds.map((id) => (
        <Attachment key={id} id={id} />
      ))}
      {follow.map((h) => (
        <div key={h.id} className="surface tm-box">
          <b>Suivi · {day(h.at)}</b>
          <p>{h.observations}</p>
          <Gallery ids={h.photoIds} label="Suivi" />
        </div>
      ))}
      {!p && c && !c.archivedAt && (
        <div className="surface tm-fields">
          <label>
            Rattacher au projet
            <select value={selection} onChange={(e) => set(e.target.value)}>
              <option value="">Choisir un projet</option>
              {choices.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </label>
          <button
            className="tm-link"
            disabled={!selection || busy}
            onClick={() => {
              if (
                confirm(
                  "Rattacher cette séance au projet sélectionné ? Les coûts et mouvements seront conservés. Cette action est définitive.",
                )
              )
                void write(
                  () => repo.sessions.groupHistory(selection, [s.id], true),
                  () => go("projet/" + selection),
                );
            }}
          >
            Confirmer le rattachement
          </button>
          <a href={"#edition/" + c.id} className="tm-link">
            Nouveau projet
          </a>
          {feedback}
        </div>
      )}
      <a className="tm-link" href="#seances">
        Toutes les séances
      </a>
    </>
  );
}
