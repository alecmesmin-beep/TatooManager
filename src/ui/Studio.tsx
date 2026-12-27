import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { liveQuery } from "dexie";
import {
  Archive,
  ArrowDownUp,
  ChevronRight,
  ChevronDown,
  Plus,
  Pencil,
  Search,
  SquarePlus,
} from "lucide-react";
import { demoDB } from "../persistence/demo";
import { database } from "../persistence/database";
import {
  directory,
  displayName,
  editIdentity,
  identity,
  portfolio,
  type Identity,
} from "../domain/clients";
import { id, newId } from "../domain/entities";
import { invariant } from "../domain/ledger";
import { go } from "./Buying";
import {
  Avatar,
  day,
  duration,
  Gallery,
  plural,
  Save,
  start,
  Title,
  useStudio,
  type Book,
  type Person,
  type Tattoo,
} from "./StudioKit";
import {
  Attachment,
  ProjectView,
  ProjectEditor,
  SessionDetail,
  Steps,
} from "./Projects";
import { Notebook } from "./Notebook";
import type { Open } from "./Navigation";
import { TattooEditor } from "./TattooEditor";

export const studioRoutes = [
  "clients",
  "client",
  "projet",
  "edition",
  "tattoo",
  "seance",
  "seances",
  "entrainements",
  "progression",
  "bilan",
  "comparer",
  "objectifs",
  "competences",
  "modeles",
  "modele",
  "carnet",
];
function byDate(a: { updatedAt: string }, b: { updatedAt: string }) {
  return a.updatedAt.localeCompare(b.updatedAt);
}
function useBook() {
  const { repo, demo } = useStudio();
  const [book, set] = useState<Book>(),
    [error, warn] = useState(false);
  useEffect(() => {
    const db = demo ? demoDB : database;
    const sub = liveQuery(() =>
      db.transaction(
        "r",
        [
          "settings",
          "clients",
          "projects",
          "sessions",
          "sessionAnnotations",
          "skills",
          "objectives",
          "sessionTemplates",
          "comparisonNotes",
        ],
        async () => {
          const [
            people,
            projects,
            sessions,
            sort,
            reviews,
            goals,
            skills,
            models,
            notes,
          ] = await Promise.all([
            repo.list("clients"),
            repo.list("projects"),
            repo.list("sessions"),
            db.table("settings").get("clientSort"),
            repo.list("sessionAnnotations"),
            repo.list("objectives"),
            repo.list("skills"),
            repo.list("sessionTemplates"),
            repo.list("comparisonNotes"),
          ]);
          return {
            all: sessions,
            reviews,
            goals: goals.sort(byDate),
            skills: skills.sort(byDate),
            models: models.sort(byDate),
            notes,
            people,
            projects,
            sessions: sessions.filter((s): s is Tattoo => s.type === "TATTOO"),
            sort: sort?.value ?? "asc",
          };
        },
      ),
    ).subscribe({ next: set, error: () => warn(true) });
    return () => sub.unsubscribe();
  }, [repo, demo]);
  return { book, error };
}
export function Studio({
  page,
  open,
  now,
}: {
  page: string;
  open: Open;
  now: Date;
}) {
  const { book, error } = useBook();
  if (!book)
    return (
      <p role="status">
        {error ? "Lecture des fiches impossible." : "Chargement…"}
      </p>
    );
  const [route, key, from, extra] = page.split("/");
  const c = book.people.find((c) => c.id === key);
  const p = book.projects.find((p) => p.id === key);
  const s = book.all.find((s) => s.id === key);
  function content(b: Book) {
    if (route === "clients" && !key) return <People book={b} />;
    if (route === "clients" && c) return <Profile book={b} c={c} from={from} />;
    if (route === "client" && (!key || c))
      return (
        <ClientEditor
          person={c}
          cancel={() => go(key ? "clients/" + key : "clients")}
          saved={(id) => go("clients/" + id)}
        />
      );
    if (
      route === "edition" &&
      c &&
      (!from || b.projects.some((p) => p.id === from && p.clientId === key))
    )
      return (
        <ProjectEditor
          c={c}
          book={b}
          existing={b.projects.find((p) => p.id === from)}
        />
      );
    if (route === "projet" && p)
      return <ProjectView p={p} book={b} from={from} />;
    if (route === "seance" && s?.type === "TATTOO" && s.status === "FINAL")
      return <SessionDetail s={s} book={b} />;
    if (
      (route === "carnet" || route === "tattoo") &&
      (!key || id.safeParse(key).success) &&
      (route === "carnet" || !from || b.people.some((x) => x.id === from)) &&
      (route === "carnet" ||
        !extra ||
        b.projects.some((x) => x.id === extra && x.clientId === from)) &&
      (route !== "carnet" || !!s || from === "training" || from === "tattoo") &&
      (!s || s.status === "DRAFT")
    )
      return (
        <TattooEditor
          book={b}
          id={key}
          initial={s}
          clientId={route === "tattoo" ? from : undefined}
          projectId={route === "tattoo" ? extra : undefined}
          training={route === "carnet" && from === "training"}
        />
      );
    if (studioRoutes.slice(4).includes(route))
      return <Notebook book={b} open={open} now={now} page={page} />;
    return (
      <>
        <Title text="Fiche indisponible" back="clients" />
        <p>Vérifiez le profil actif.</p>
      </>
    );
  }
  return (
    <div
      className={
        "tm" + (studioRoutes.slice(4).includes(route) ? " notebook" : "")
      }
    >
      {content(book)}
    </div>
  );
}
export function ClientEditor({
  person,
  cancel,
  saved,
}: {
  person?: Person;
  cancel: () => void;
  saved: (id: string) => void;
}) {
  const { repo, write, feedback, busy } = useStudio();
  const [id] = useState(() => person?.id ?? newId());
  const [revision] = useState(person?.revision ?? 0);
  const [fields, set] = useState<Identity>(() =>
    person ? editIdentity(person) : {},
  );
  const [matches, show] = useState<Person[]>([]);
  function input(k: keyof Identity) {
    return {
      value: fields[k] ?? "",
      onChange: (
        e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
      ) => {
        set({ ...fields, [k]: e.target.value });
        show([]);
      },
    };
  }
  function submit(force = false) {
    void write(async () => {
      invariant(
        identity.safeParse(fields).success,
        "Indiquez au moins un nom ou un prénom.",
      );
      if (person) await repo.clients.edit(id, fields, revision);
      else {
        const others = await repo.clients.matches(fields);
        if (others.length && !force) {
          show(others);
          return;
        }
        await repo.clients.create(id, fields, force);
      }
      saved(id);
    });
  }
  return (
    <>
      <Title
        text={person ? "Modifier le client" : "Nouveau client"}
        back={cancel}
      />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className="surface tm-fields">
          <label>
            Nom
            <input autoComplete="off" maxLength={200} {...input("lastName")} />
          </label>
          <label>
            Prénom
            <input autoComplete="off" maxLength={200} {...input("firstName")} />
          </label>
          <label>
            Commentaire <small>Facultatif</small>
            <textarea
              aria-label="Commentaire"
              rows={5}
              maxLength={4000}
              {...input("comment")}
            />
          </label>
        </div>
        {feedback}
        {!!matches.length && (
          <div className="surface tm-box">
            <b>Identité similaire</b>
            {matches.map((c) => (
              <button
                type="button"
                className="tm-item"
                key={c.id}
                onClick={() =>
                  c.archivedAt ? go("clients/" + c.id) : saved(c.id)
                }
              >
                {displayName(c)} {c.archivedAt ? "· Archivé" : ""}{" "}
                <ChevronRight />
              </button>
            ))}
            <button
              type="button"
              onClick={() => submit(true)}
              className="tm-link"
              disabled={busy}
            >
              Créer une fiche distincte
            </button>
          </div>
        )}
        <Save busy={busy} cancel={cancel} />
      </form>
    </>
  );
}
const positions = new WeakMap<
  object,
  { q: string; archives: boolean; y: number }
>();
export function People({
  book,
  pick,
  cancel,
  create,
}: {
  book: Book;
  pick?: (c: Person) => void;
  cancel?: () => void;
  create?: () => void;
}) {
  const { repo, busy, write, feedback } = useStudio();
  const memory = useRef(pick ? null : positions.get(repo));
  const [q, set] = useState<string>(memory.current?.q ?? ""),
    [archives, toggle] = useState<boolean>(memory.current?.archives ?? false);
  const list = directory(book.people, q, book.sort, archives);
  const add = create ?? (() => go("client"));
  useLayoutEffect(() => {
    if (memory.current) window.scrollTo(0, memory.current.y);
  }, []);
  function open(c: Person) {
    if (pick) return pick(c);
    positions.set(repo, { q, archives, y: window.scrollY });
    go("clients/" + c.id);
  }
  return (
    <>
      <Title
        text={
          pick ? "Choisir un client" : archives ? "Clients archivés" : "Clients"
        }
        back={cancel ?? (archives ? () => toggle(false) : "plus")}
      >
        {!archives && (
          <button aria-label="Ajouter un client" onClick={add}>
            <SquarePlus size={30} />
          </button>
        )}
      </Title>
      <div className="tm-search">
        <Search size={20} />
        <input
          aria-label="Rechercher un client"
          type="search"
          value={q}
          placeholder="Rechercher un client"
          onChange={(e) => set(e.target.value)}
        />
      </div>
      <div className="tm-flex tm-count">
        <h2>{plural(list.length, "client")}</h2>
        <button
          disabled={busy}
          onClick={() =>
            write(() => repo.clients.sort(book.sort === "asc" ? "desc" : "asc"))
          }
        >
          <ArrowDownUp size={18} />
          Nom {book.sort === "asc" ? "A → Z" : "Z → A"}
        </button>
      </div>
      {feedback}
      <div className="surface tm-directory">
        {list.map((c) => {
          const n = portfolio(c.id, book.projects, book.sessions).tattoos;
          return (
            <button className="tm-item" key={c.id} onClick={() => open(c)}>
              <Avatar c={c} />
              <div>
                <b>{displayName(c)}</b>
                <small>{n ? plural(n, "tatouage") : "Aucun tatouage"}</small>
                {(q ||
                  list.some(
                    (o) => o.id !== c.id && displayName(o) === displayName(c),
                  )) &&
                  c.comment && (
                    <small className="tm-excerpt">{c.comment}</small>
                  )}
              </div>
              <ChevronRight size={19} />
            </button>
          );
        })}
        {!list.length && (
          <div className="tm-empty">
            {q
              ? "Aucun résultat"
              : archives
                ? "Aucun client archivé"
                : "Aucun client pour le moment"}
            {q && (
              <button className="tm-link" onClick={() => set("")}>
                Effacer la recherche
              </button>
            )}
          </div>
        )}
      </div>
      {!archives && (
        <button className="gold tm-main" onClick={add}>
          <Plus />
          Nouveau client
        </button>
      )}
      {!pick && !archives && (
        <button
          className="tm-link"
          onClick={() => {
            toggle(true);
            set("");
          }}
        >
          <Archive size={16} />
          Clients archivés
        </button>
      )}
    </>
  );
}
function Profile({ book, c, from }: { book: Book; c: Person; from?: string }) {
  const { repo, amount, write, busy, feedback, demo } = useStudio();
  const [docs, load] = useState<string[]>([]);
  useEffect(() => {
    const sub = liveQuery(() =>
      (demo ? demoDB : database)
        .table("documents")
        .where("clientId")
        .equals(c.id)
        .filter((d) => d.kind !== "PHOTO")
        .primaryKeys(),
    ).subscribe({ next: (keys) => load(keys.map(String)) });
    return () => sub.unsubscribe();
  }, [c.id, demo]);
  const [archive, toggle] = useState(false);
  const info = portfolio(c.id, book.projects, book.sessions);
  const list = archive ? info.archives : info.cards;
  const drafts = book.sessions.filter(
    (s) => s.status === "DRAFT" && s.clientId === c.id,
  );
  function back() {
    if (from) return go("tattoo/" + from);
    go("clients");
  }
  return (
    <>
      <Title text="Fiche client" back={back}>
        {!c.archivedAt && (
          <button
            aria-label="Modifier le client"
            onClick={() => go("client/" + c.id)}
          >
            <Pencil />
          </button>
        )}
      </Title>
      <section className="surface tm-person">
        <Avatar c={c} />
        <div>
          <h2>{displayName(c)}</h2>
          {c.comment && <p>{c.comment}</p>}
          <small>
            {plural(info.tattoos, "tatouage")} ·{" "}
            {plural(info.sessions, "séance")} · {amount(info.priceCents)}
            {info.partial ? " (partiel)" : ""}
          </small>
        </div>
      </section>
      {!!docs.length && (
        <details>
          <summary>Documents et consentements</summary>
          {docs.map((id) => (
            <Attachment key={id} id={id} />
          ))}
        </details>
      )}
      {(c.phone || c.email) && (
        <details>
          <summary>Coordonnées historiques</summary>
          {c.phone} {c.email}
        </details>
      )}
      {feedback}
      {c.archivedAt ? (
        <button
          className="gold tm-main"
          disabled={busy}
          onClick={() => write(() => repo.clients.restore(c.id))}
        >
          Réactiver le client
        </button>
      ) : (
        <div className="tm-actions">
          <button onClick={() => go("edition/" + c.id)}>
            <Plus />
            Nouveau projet
          </button>
          <button onClick={() => start(c.id)}>
            <Plus />
            Nouvelle séance
          </button>
        </div>
      )}
      {drafts.map((d) => (
        <a className="tm-link" key={d.id} href={"#tattoo/" + d.id}>
          Reprendre le brouillon · {d.title ?? "Tatouage"}
        </a>
      ))}
      <div className="tm-flex">
        <h2>{archive ? "Projets archivés" : "Ses tatouages"}</h2>
        {!!info.archives.length && (
          <button onClick={() => toggle(!archive)}>
            {archive ? "Actifs" : "Archives"}
          </button>
        )}
      </div>
      {!list.length && <p className="tm-empty">Aucun projet</p>}
      {list.map((card) => {
        const p = card.project;
        const target = p ? "projet/" + p.id : "seance/" + card.history[0].id;
        const results = card.coverId
          ? [card.coverId, ...card.results.filter((id) => id !== card.coverId)]
          : card.results;
        return (
          <article className="surface tm-card" key={target}>
            <a href={"#" + target} className="tm-cardhead">
              <div>
                <h2>{card.title}</h2>
                <small>{day(card.date)}</small>
              </div>
              <strong>
                {amount(card.priceCents)}
                {card.partial && card.priceCents !== undefined
                  ? " · partiel"
                  : ""}
              </strong>
            </a>
            <small>
              {card.status} · {plural(card.sessions, "séance")}
              {card.minutes ? " · " + duration(card.minutes) : ""}
            </small>
            {(!!card.references.length || !!results.length) && (
              <div className="tm-comparison">
                {[card.references, results].map((ids, i) => (
                  <div key={i}>
                    <small>{i ? "Tatouage" : "Projet"}</small>
                    {ids.length ? (
                      <Gallery
                        compact
                        ids={ids}
                        label={i ? "Tatouage" : "Projet"}
                      />
                    ) : (
                      <div className="tm-placeholder">Sans photo</div>
                    )}
                  </div>
                ))}
              </div>
            )}
            {card.sessions > 1 && (
              <details>
                <summary>
                  Historique des séances <ChevronDown size={18} />
                </summary>
                <Steps rows={card.history} />
              </details>
            )}
            {!p && !c.archivedAt && (
              <a href={"#seance/" + card.history[0].id} className="tm-link">
                Rattacher à un projet
              </a>
            )}
          </article>
        );
      })}
      {!c.archivedAt && (
        <button
          className="tm-link"
          disabled={busy}
          onClick={() => {
            if (
              confirm(
                "Archiver ce client en conservant son historique et ses brouillons ?",
              )
            )
              void write(() => repo.clients.archive(c.id, true));
          }}
        >
          <Archive size={16} />
          Archiver le client
        </button>
      )}
    </>
  );
}
