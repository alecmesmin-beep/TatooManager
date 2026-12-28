import { displayName } from "../domain/clients";
import { useState } from "react";
import {
  Calendar,
  Clock,
  Settings,
  ChevronRight,
  Search,
  Plus,
  TrendingUp,
  Columns2,
  Pencil,
  CircleCheck,
  Target,
  Clipboard,
  Image,
  NotebookPen,
} from "lucide-react";
import { type Row, resultIds } from "../domain/entities";
import {
  history,
  summary,
  compare,
  pair,
  type Filter,
} from "../domain/progression";
import { templateFrom } from "../domain/practice";
import { emptyReview } from "../persistence/learning";
import type { Open } from "./Navigation";
import {
  Title,
  useStudio,
  Gallery,
  Picture,
  duration,
  type Book,
} from "./StudioKit";
import { go, date } from "./Buying";
import { Visits } from "./Dashboard";
import {
  SettingsList,
  specs,
  labels,
  glyphs,
  toggle,
  Models,
  ModelEditor,
  blankModel,
} from "./Equipment";
import { Progression, Directory } from "./Progression";
import { summary as doseSummary } from "../domain/ink";

export type Done = Extract<Row<"sessions">, { status: "FINAL" }>;
export const typeName = (s: Done) =>
  s.type === "TATTOO" ? "Tatouage" : "Entraînement";
export function Notebook({
  book,
  page,
  now,
  open,
}: {
  book: Book;
  page: string;
  now: Date;
  open: Open;
}) {
  const [route, key, from] = page.split("/");
  const s = book.all.find((x) => x.id === key);
  if (route === "seances" || route === "entrainements")
    return (
      <History book={book} open={open} training={route === "entrainements"} />
    );
  if (route === "modeles") return <Models book={book} kind={key} />;
  if (route === "modele") {
    const source = book.all.find((x) => x.id === from);
    const initial =
      key === "nouveau"
        ? blankModel(from)
        : key === "copie" && source
          ? templateFrom(source, "Mon modèle")
          : book.models.find((x) => x.id === key);
    if (initial) return <ModelEditor book={book} initial={initial} />;
  }
  if (route === "progression") return <Progression book={book} now={now} />;
  if (route === "objectifs" || route === "competences")
    return <Directory book={book} skills={route === "competences"} id={key} />;
  if (route === "comparer")
    return <Comparison book={book} first={key} second={from} />;
  if (s?.status === "FINAL")
    return (
      <Review
        s={s}
        book={book}
        back={
          from === "progression"
            ? "progression"
            : s.type === "TATTOO"
              ? "seance/" + s.id
              : "seances"
        }
      />
    );
  return <Title text="Séance indisponible" back="seances" />;
}
export function SearchBox({
  value,
  set,
}: {
  value: string;
  set: (q: string) => void;
}) {
  return (
    <div className="tm-search">
      <Search />
      <input
        type="search"
        aria-label="Rechercher une séance"
        placeholder="Titre, client, projet, date, technique"
        value={value}
        onChange={(e) => set(e.target.value)}
      />
    </div>
  );
}
function History({
  book,
  training,
  open,
}: {
  book: Book;
  training: boolean;
  open: Open;
}) {
  const { data, demo } = useStudio();
  const [type, filter] = useState<Filter>(training ? "TRAINING" : "all"),
    [q, set] = useState("");
  const { drafts, finals } = history(
    book.all,
    book.people,
    book.projects,
    q,
    type,
  );
  const names = new Map(book.people.map((c) => [c.id, displayName(c)]));
  const ids = new Set(finals.map((x) => x.id));
  const visits = data.visits.filter(
    (v) =>
      ids.has(v.id) ||
      (v.id.length !== 36 &&
        (type === "all" || v.type === type) &&
        [v.name, v.clientName, ...v.skills, date(v.at)]
          .join(" ")
          .toLowerCase()
          .includes(q.toLowerCase())),
  );
  return (
    <>
      <div className="tm-flex">
        <h1>Séances</h1>
        <a className="n-icon" href="#modeles" aria-label="Nouvelle séance">
          <Plus />
        </a>
      </div>
      <SearchBox value={q} set={set} />
      <div className="n-switch">
        {(["all", "TATTOO", "TRAINING"] as const).map((v, i) => (
          <button key={v} onClick={() => filter(v)} aria-pressed={type === v}>
            {["Tous", "Tatouage", "Entraînement"][i]}
          </button>
        ))}
      </div>
      <div className="tm-flex">
        <a href="#progression">
          <TrendingUp />
          Ma progression
        </a>
        <a href="#comparer">
          <Columns2 />
          Comparer
        </a>
      </div>
      {!!drafts.length && (
        <>
          <h2 className="tm-band">Brouillons</h2>
          <div className="surface">
            {drafts.map((d) => (
              <a key={d.id} className="tm-item" href={"#carnet/" + d.id}>
                <NotebookPen />
                <div>
                  <b>{summary(d).title}</b>
                  {d.type === "TATTOO" && (
                    <span className="visit-client">
                      {d.subject === "SELF"
                        ? "Tatouage personnel"
                        : names.get(d.clientId ?? "") || "Client non renseigné"}
                    </span>
                  )}
                  <small>
                    {d.type === "TRAINING" ? "Entraînement" : "Tatouage"} ·{" "}
                    {d.at ? date(d.at) : "Sans date"}
                  </small>
                </div>
                <ChevronRight />
              </a>
            ))}
          </div>
        </>
      )}
      <h2 className="tm-band">Historique</h2>
      <div className="surface">
        <Visits visits={visits} open={open} demo={demo} />
      </div>
      <button
        className="gold tm-main"
        onClick={() => go(training ? "modeles/training" : "modeles")}
      >
        <Plus />
        Nouvelle séance
      </button>
    </>
  );
}
export function SessionRow({ s, choose }: { s: Done; choose?: () => void }) {
  const photo = resultIds(s)[0];
  return (
    <button
      className="tm-item n-session"
      onClick={choose ?? (() => go("bilan/" + s.id))}
    >
      {photo ? <Picture id={photo} alt="" /> : <Image />}
      <div>
        <b>{summary(s).title}</b>
        <small>
          {typeName(s)} · {date(s.at)} · {duration(s.durationMinutes)}
        </small>
      </div>
      <ChevronRight />
    </button>
  );
}
const fields = {
  successes: "Points réussis",
  difficulties: "À travailler",
  next: "Prochain exercice",
  changes: "Changements de réglage",
  feedback: "Retour pédagogique",
};
const keys = Object.keys(fields) as (keyof typeof fields)[];
function Review({ s, book, back }: { s: Done; book: Book; back: string }) {
  const { repo, feedback, write, busy, amount, source } = useStudio();
  const saved = book.reviews.find((x) => x.id === s.id),
    info = summary(s, saved);
  const [edit, set] = useState<Row<"sessionAnnotations">>();
  const [goal, choose] = useState(false);
  const products = s.proof?.products ?? source.products;
  const start = () => {
    set({
      ...emptyReview(s.id),
      ...Object.fromEntries(keys.map((k) => [k, info[k]])),
      ...saved,
    });
    window.scrollTo(0, 0);
  };
  const shots = resultIds(s);
  const block = info.blocks[0];
  if (edit)
    return (
      <>
        <Title text="Modifier le bilan" back={() => set(undefined)} />
        <div className="surface tm-fields">
          {keys.map((k) => (
            <label key={k}>
              {fields[k]}
              <textarea
                rows={2}
                maxLength={k === "feedback" ? 16000 : 4000}
                value={edit[k] ?? ""}
                onChange={(e) => set({ ...edit, [k]: e.target.value })}
              />
            </label>
          ))}
        </div>
        <h2 className="tm-band">Compétences travaillées</h2>
        <div className="surface">
          {book.skills
            .filter((x) => !x.archivedAt || edit.skills.includes(x.id))
            .map((x) => (
              <button
                key={x.id}
                className="tm-item"
                aria-pressed={edit.skills.includes(x.id)}
                onClick={() =>
                  set({ ...edit, skills: toggle(edit.skills, x.id) })
                }
              >
                {x.name}
                {edit.skills.includes(x.id) ? <CircleCheck /> : <Plus />}
              </button>
            ))}
        </div>
        <button className="n-outline" onClick={() => choose(!goal)}>
          <Target />
          Choisir les objectifs ({edit.objectiveIds.length})
        </button>
        {goal && (
          <div className="surface">
            {book.goals
              .filter((x) => !x.archivedAt || edit.objectiveIds.includes(x.id))
              .map((x) => (
                <button
                  key={x.id}
                  className="tm-item"
                  aria-pressed={edit.objectiveIds.includes(x.id)}
                  onClick={() =>
                    set({
                      ...edit,
                      objectiveIds: toggle(edit.objectiveIds, x.id),
                    })
                  }
                >
                  {x.title}
                  {edit.objectiveIds.includes(x.id) ? (
                    <CircleCheck />
                  ) : (
                    <Plus />
                  )}
                </button>
              ))}
            {!book.goals.length && (
              <p>Créez un objectif dans Ma progression.</p>
            )}
          </div>
        )}
        {feedback}
        <button
          className="gold tm-main"
          disabled={busy}
          onClick={() =>
            write(
              () => repo.learning.review(edit),
              () => {
                set(undefined);
                window.scrollTo(0, 0);
              },
            )
          }
        >
          Enregistrer le bilan
        </button>
      </>
    );
  return (
    <>
      <Title text="Bilan de séance" back={back}>
        <button aria-label="Éditer" onClick={start}>
          <Pencil />
        </button>
      </Title>
      <p className="n-sub">
        {info.title} · {date(s.at)}
      </p>
      {!!shots.length && (
        <div className="n-hero">
          <Gallery compact ids={shots} label="Réalisation" />
        </div>
      )}
      <div className="n-strip">
        <span>
          <Clock />
          {duration(s.durationMinutes)}
        </span>
        <span>
          <Settings />
          {block
            ? specs(block, products)
                .filter((_, i) => [0, 2, 3].includes(i))
                .join(" · ")
            : (s.machine?.name ?? "—")}
        </span>
      </div>
      {keys.slice(0, 3).map((k, i) => {
        const Icon = [CircleCheck, Target, Calendar][i];
        return (
          <div className="surface n-answer" key={k}>
            <Icon />
            <div>
              <h2>{fields[k]}</h2>
              <p>{info[k] || "Non renseigné"}</p>
            </div>
          </div>
        );
      })}
      <h3 className="n-divider">Mes observations</h3>
      <p className="tm-note">{s.observations || "—"}</p>
      <button className="gold tm-main" onClick={start}>
        Modifier le bilan
      </button>
      {info.updatedAt && (
        <small>
          Modifié le {new Date(info.updatedAt).toLocaleString("fr-FR")}
        </small>
      )}
      {keys.slice(3).map(
        (k) =>
          info[k] && (
            <div className="tm-box surface" key={k}>
              <b>{fields[k]}</b>
              <p className="tm-note">{info[k]}</p>
            </div>
          ),
      )}
      {!!info.skills.length && <p>Compétences · {info.skills.join(", ")}</p>}
      {saved?.objectiveIds.map((id) => (
        <a className="tm-link" key={id} href={"#objectifs/" + id}>
          {book.goals.find((g) => g.id === id)?.title}
        </a>
      ))}
      <a className="tm-link" href="#competences">
        Gérer les compétences
      </a>
      <a className="tm-link" href="#objectifs">
        Mes objectifs
      </a>
      <h2 className="tm-band">{typeName(s)}</h2>
      <p>
        {s.type === "TRAINING"
          ? (s.support ?? "Support synthétique")
          : s.placement}{" "}
        · {s.machine?.name ?? "—"}
      </p>
      <p>{s.techniques.join(", ")}</p>
      {info.blocks.map((b, i) => (
        <div className="surface tm-box" key={i}>
          <b>
            {b.title} {b.machine}
          </b>
          <SettingsList block={b} products={products} />
          {b.observations}
        </div>
      ))}
      <Gallery
        ids={info.photos.filter((m) => m.role === "reference").map((m) => m.id)}
        label="Référence"
      />
      {s.practice?.media.map(
        (m, i) =>
          m.caption && (
            <p key={m.id}>
              {m.role === "reference" ? "Référence" : "Réalisation"} {i + 1} ·{" "}
              {m.caption}
            </p>
          ),
      )}
      <div className="surface tm-box">
        <b>
          Consommables · {amount(s.consumableCostCents)}{" "}
          {s.proof?.partial && "(partiel)"}
        </b>
        {s.consumables.map((c) => {
          const l = source.lots.find((x) => x.id === c.lotId);
          return (
            <p key={c.lotId}>
              {products.find((x) => x.id === l?.productId)?.name} ·{" "}
              {l?.number ?? "Sans numéro"} × {c.quantity}
            </p>
          );
        })}
        {s.practice?.doses.map((d) => (
          <p key={d.id}>
            {products.find((x) => x.id === d.productId)?.name} ·{" "}
            {source.lots.find((l) => l.id === d.lotId)?.number} ·{" "}
            {doseSummary(d.input)}
          </p>
        ))}
      </div>
      {(s.type === "TRAINING" || s.equipment.length > 0) && (
        <details>
          <summary>Notes historiques et matériel</summary>
          {[
            ...s.equipment,
            ...(s.type === "TRAINING"
              ? [
                  ...s.goals,
                  s.progress,
                  s.difficulties,
                  ...s.recommendedExercises,
                  s.selfAssessment,
                ]
              : []),
          ].map((x, i) => x && <p key={i}>{x}</p>)}
        </details>
      )}
      <a className="tm-link" href={"#comparer/" + s.id}>
        Comparer cette séance
      </a>
      <a className="n-outline" href={"#modele/copie/" + s.id}>
        Enregistrer comme modèle
      </a>
    </>
  );
}

function Comparison({
  book,
  first,
  second,
}: {
  book: Book;
  first?: string;
  second?: string;
}) {
  const { source, repo, write, feedback, busy } = useStudio();
  const finals = history(book.all, book.people, book.projects).finals;
  const [selection, pick] = useState(first && second ? -1 : first ? 1 : 0);
  const [q, set] = useState(""),
    [left, choose] = useState(first);
  const [images, show] = useState<(string | undefined)[]>([]);
  const [text, change] = useState<string>();
  const rows = [first, second].flatMap((id) =>
    finals.filter((s) => s.id === id),
  );
  if (selection !== -1 || rows.length !== 2 || first === second)
    return (
      <>
        <Title text="Choisir les séances" back="seances" />
        {finals.length < 2 ? (
          <>
            <p>Finalisez deux séances pour les comparer.</p>
            <a className="tm-link" href="#modeles">
              Nouvelle séance
            </a>
          </>
        ) : (
          <>
            <SearchBox value={q} set={set} />
            <h2 className="tm-band">
              {selection === 1 ? "Seconde séance" : "Première séance"}
            </h2>
            {selection === 1 && (
              <button className="tm-link" onClick={() => pick(0)}>
                Changer la première séance
              </button>
            )}
            <div className="surface">
              {history(book.all, book.people, book.projects, q)
                .finals.filter((s) => selection !== 1 || s.id !== left)
                .map((s) => (
                  <SessionRow
                    key={s.id}
                    s={s}
                    choose={() => {
                      if (selection !== 1) {
                        choose(s.id);
                        pick(1);
                        set("");
                      } else {
                        go("comparer/" + left + "/" + s.id);
                        pick(-1);
                        show([]);
                        change(undefined);
                      }
                    }}
                  />
                ))}
            </div>
          </>
        )}
      </>
    );
  const cols = rows.map((s, i) =>
    compare(
      s,
      book.reviews.find((a) => a.id === s.id),
      images[i],
    ),
  );
  const [a, b] = pair(rows[0].id, rows[1].id);
  const note = book.notes.find((n) => n.left === a && n.right === b);
  const spec = cols.map((c) =>
    c.blocks.map((b) => specs(b, c.session.proof?.products ?? source.products)),
  );
  const lines = [-1, 0, 2, 3, 1];
  return (
    <>
      <Title text="Comparer les séances" back="progression" />
      <div className="n-pair">
        {cols.map((c, i) => {
          const ids = resultIds(c.session);
          return (
            <div className="surface" key={c.session.id}>
              <b>
                <Calendar />
                {new Date(c.session.at).toLocaleDateString("fr-FR", {
                  day: "numeric",
                  month: "long",
                })}
              </b>
              <span>{c.title}</span>
              {c.photoId ? (
                <Gallery
                  compact
                  ids={[c.photoId]}
                  label={"Comparaison " + (i + 1)}
                />
              ) : (
                <p className="tm-placeholder">Sans photo</p>
              )}
              {ids.length > 1 && (
                <select
                  aria-label={"Réalisation " + (i + 1)}
                  value={c.photoId}
                  onChange={(e) => {
                    const next = images.slice();
                    next[i] = e.target.value;
                    show(next);
                  }}
                >
                  {ids.map((x, j) => (
                    <option key={x} value={x}>
                      Photo {j + 1}
                    </option>
                  ))}
                </select>
              )}
            </div>
          );
        })}
      </div>
      <div className="surface n-table">
        {lines.map((k) => {
          const Icon = k === -1 ? Clock : glyphs[k];
          return (
            <div key={k}>
              <b>
                <Icon />
                {k === -1 ? "Durée" : labels[k]}
              </b>
              {cols.map((c, i) => (
                <span key={i}>
                  {k === -1
                    ? duration(c.session.durationMinutes)
                    : (spec[i][0]?.[k] ?? "—")}
                </span>
              ))}
            </div>
          );
        })}
      </div>
      <button
        className="gold tm-main"
        onClick={() => {
          pick(0);
          set("");
          window.scrollTo(0, 0);
        }}
      >
        Choisir les séances
      </button>
      <div className="surface n-answer">
        <Clipboard />
        <label>
          Mes observations
          <textarea
            rows={2}
            maxLength={4000}
            value={text ?? note?.note ?? ""}
            onChange={(e) => change(e.target.value)}
          />
        </label>
      </div>
      {feedback}
      {text !== undefined && (
        <button
          className="tm-link"
          disabled={busy}
          onClick={() =>
            write(
              () => repo.learning.note(a, b, text, note?.revision ?? 0),
              () => change(undefined),
            )
          }
        >
          Enregistrer la note
        </button>
      )}
      <h2 className="tm-band">Détails et bilans</h2>
      <div className="n-pair">
        {cols.map((c, i) => (
          <div key={i} className="surface tm-box">
            <strong>{typeName(c.session)}</strong>
            {date(c.session.at)}
            <p>
              {c.session.type === "TRAINING"
                ? (c.session.support ?? "Support synthétique")
                : c.session.placement}
            </p>
            <p>{c.session.techniques.join(", ")}</p>
            {c.blocks.map((v, j) => (
              <div key={j}>
                <strong>{v.title}</strong>
                <p>{v.machine ?? c.session.machine?.name ?? "—"}</p>
                {spec[i][j].map((x, k) => (
                  <p key={k}>
                    {labels[k]} · {x}
                  </p>
                ))}
                {v.observations}
              </div>
            ))}
            <p>{c.session.equipment.join(", ")}</p>
            <p>{c.skills.join(", ")}</p>
            <p>{c.session.observations}</p>
            {keys.map((k) => (
              <p key={k}>
                <strong>{fields[k]}</strong>
                <br />
                {c[k] || "—"}
              </p>
            ))}
          </div>
        ))}
      </div>
    </>
  );
}
