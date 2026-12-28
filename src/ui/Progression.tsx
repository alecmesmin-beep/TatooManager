import { useState } from "react";
import {
  Calendar,
  Clock,
  Plus,
  ChevronRight,
  Layers,
  Scale,
  Waves,
  Grip,
  Archive,
  Target,
  Columns2,
} from "lucide-react";
import { newId, type Row, resultIds } from "../domain/entities";
import {
  history,
  practiceTime,
  type Period,
  type Filter,
} from "../domain/progression";
import {
  Title,
  Picture,
  plural,
  duration,
  useStudio,
  type Book,
} from "./StudioKit";
import { go, date } from "./Buying";
import { SearchBox, SessionRow } from "./Notebook";
const levels = [
  "À travailler",
  "En progression",
  "À consolider",
  "Acquis",
] as const;
const stages = ["À commencer", "En cours", "Atteint"] as const;
const icons = [Layers, Scale, Waves, Grip];
function Level({ value }: { value?: string }) {
  return (
    <span className="n-level">
      <i
        className={
          value === "Acquis"
            ? "green"
            : value === "À travailler" || !value
              ? "grey"
              : ""
        }
      />
      {value ?? "Non renseigné"}
    </span>
  );
}
export function Progression({ book, now }: { book: Book; now: Date }) {
  const { data } = useStudio();
  const [period, choose] = useState<Period>(30),
    [type, filter] = useState<Filter>("TRAINING");
  const stats = practiceTime(data.visits, now, period, type);
  const max = Math.max(1, ...stats.bars.map((x) => x.minutes));
  const ids = new Set(stats.rows.map((x) => x.id));
  const skills = new Set(
    book.reviews.filter((a) => ids.has(a.id)).flatMap((a) => a.skills),
  );
  const learned = book.skills.filter((x) => skills.has(x.id));
  const other = [...new Set(stats.rows.flatMap((v) => v.skills))].filter(
    (name) =>
      !learned.some(
        (x) =>
          x.name === name ||
          book.reviews.some(
            (a) => ids.has(a.id) && a.skillNames[x.id] === name,
          ),
      ),
  );
  const recent = stats.rows.flatMap((x) =>
    book.all.filter(
      (s) => s.id === x.id && s.status === "FINAL" && resultIds(s).length,
    ),
  );
  return (
    <>
      <Title text="Ma progression" back="seances" />
      <div className="n-switch">
        {([7, 30, "all"] as const).map((x) => (
          <button key={x} aria-pressed={x === period} onClick={() => choose(x)}>
            {x === "all" ? "Tout" : x + " j"}
          </button>
        ))}
      </div>
      <div className="surface n-strip">
        <span>
          <Calendar />
          {plural(stats.total, "séance")}
        </span>
        <span>
          <Clock />
          {duration(stats.minutes)}
        </span>
      </div>
      <div className="surface n-chart">
        <div className="n-period">
          <select
            aria-label="Type de séance"
            value={type}
            onChange={(e) => filter(e.target.value as Filter)}
          >
            <option value="TRAINING">Entraînements</option>
            <option value="TATTOO">Tatouages</option>
            <option value="all">Tous les types</option>
          </select>
          <small>Minutes</small>
        </div>
        {!stats.total ? (
          <p className="tm-empty">Aucune séance sur cette période</p>
        ) : (
          <div className="n-plot">
            {stats.bars.map((b) => {
              const day = (s: string) => s.slice(8) + "/" + s.slice(5, 7);
              const label =
                period === "all"
                  ? b.from.slice(5, 7) + "/" + b.from.slice(0, 4)
                  : day(b.from) + (b.to === b.from ? "" : " – " + day(b.to));
              return (
                <div
                  key={b.from}
                  aria-label={label + " · " + duration(b.minutes)}
                >
                  <div>
                    <small>{b.minutes}</small>
                    <i style={{ height: Math.round((b.minutes / max) * 40) }} />
                  </div>
                  <span>{label}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>
      <h2 className="tm-band">
        <a href="#competences">
          Compétences <ChevronRight />
        </a>
      </h2>
      <div className="surface n-skills">
        {learned.map((s) => (
          <a href={"#competences/" + s.id} key={s.id}>
            <b>{s.name}</b>
            <Level value={s.level} />
          </a>
        ))}
        {other.length > 0 && (
          <details>
            <summary>Autres compétences ({other.length})</summary>
            {other.map((name) => (
              <div key={name}>
                <b>{name}</b>
                <Level />
              </div>
            ))}
          </details>
        )}
        {!learned.length && !other.length && (
          <a href="#competences">
            Ajouter une compétence <Plus />
          </a>
        )}
      </div>
      <h2 className="tm-band">Dernières réalisations</h2>
      <div className="n-recent">
        {recent.slice(0, 2).map((s) => (
          <a key={s.id} href={"#bilan/" + s.id + "/progression"}>
            <Picture id={resultIds(s)[0]} alt={s.title ?? "Réalisation"} />
            <span>
              <Calendar />
              {date(s.at!)}
            </span>
          </a>
        ))}
      </div>
      {!recent.length && (
        <small>Les photos de vos réalisations apparaîtront ici.</small>
      )}
      <div className="tm-actions">
        <a className="n-outline" href="#comparer">
          <Columns2 />
          Comparer
        </a>
        <a className="n-outline" href="#objectifs">
          <Target />
          Mes objectifs
        </a>
      </div>
      <a href="#seances" className="tm-link">
        Toutes les séances
      </a>
    </>
  );
}
type Goal = Row<"objectives">;
type Skill = Row<"skills">;
export function Directory({
  book,
  skills,
  id,
}: {
  book: Book;
  skills: boolean;
  id?: string;
}) {
  const { repo, feedback, write, busy } = useStudio();
  const [archived, show] = useState(false),
    [search, set] = useState(""),
    [link, choose] = useState(false);
  const path = skills ? "competences" : "objectifs";
  const rows: (Goal | Skill)[] = skills ? book.skills : book.goals;
  const current = rows.find((x) => x.id === id);
  const [form, change] = useState<Goal | Skill>(
    () =>
      current ?? {
        id: newId(),
        revision: 0,
        updatedAt: new Date().toISOString(),
        ...(skills
          ? { name: "" }
          : { title: "", status: "À commencer" as const }),
      },
  );
  const finals = history(book.all, book.people, book.projects).finals;
  const related = (key: string) =>
    finals.filter((s) =>
      book.reviews
        .find((x) => x.id === s.id)
        ?.[skills ? "skills" : "objectiveIds"].includes(key),
    );
  const add = skills ? "Nouvelle compétence" : "Nouvel objectif";
  const list = rows.filter((x) => !!x.archivedAt === archived);
  if (!id)
    return (
      <>
        <Title
          text={skills ? "Compétences" : "Mes objectifs"}
          back="progression"
        />
        <button className="gold tm-main" onClick={() => go(path + "/nouveau")}>
          <Plus />
          {add}
        </button>
        <div className="n-goals">
          {list.map((x, i) => {
            const items = related(x.id),
              Icon = icons[i % icons.length];
            return (
              <a
                className="surface n-goal"
                key={x.id}
                href={"#" + path + "/" + x.id}
              >
                <Icon />
                <div>
                  <strong>{"name" in x ? x.name : x.title}</strong>
                  <p>
                    {items.length
                      ? plural(items.length, "séance") +
                        " · " +
                        duration(
                          items.reduce((n, s) => n + s.durationMinutes, 0),
                        )
                      : "Aucune séance"}
                  </p>
                  {"name" in x ? (
                    <Level value={x.level} />
                  ) : (
                    <span className="tm-tag" data-state={x.status}>
                      {x.status}
                    </span>
                  )}
                </div>
                <ChevronRight />
              </a>
            );
          })}
        </div>
        {!list.length && (
          <p className="tm-empty">
            {skills ? "Aucune compétence" : "Aucun objectif"}
          </p>
        )}
        {rows.some((x) => x.archivedAt) && (
          <button className="tm-link" onClick={() => show(!archived)}>
            {archived ? "Retour aux actifs" : "Voir les archives"}
          </button>
        )}
      </>
    );
  if (!current && id !== "nouveau")
    return <Title text="Fiche indisponible" back={path} />;
  const items = related(form.id);
  const save = (value: Goal | Skill) =>
    write(
      () =>
        "name" in value
          ? repo.learning.save("skills", value)
          : repo.learning.save("objectives", value),
      () => go(path),
    );
  return (
    <>
      <Title
        text={!current ? add : skills ? "Compétence" : "Objectif"}
        back={path}
      />
      <div className="surface tm-fields">
        {"name" in form ? (
          <>
            <label>
              Nom de la compétence
              <input
                value={form.name}
                maxLength={200}
                onChange={(e) => change({ ...form, name: e.target.value })}
              />
            </label>
            <label>
              Appréciation
              <select
                value={form.level ?? ""}
                onChange={(e) =>
                  change({
                    ...form,
                    level: (e.target.value || undefined) as Skill["level"],
                  })
                }
              >
                <option value="">Non renseigné</option>
                {levels.map((l) => (
                  <option key={l}>{l}</option>
                ))}
              </select>
            </label>
          </>
        ) : (
          <>
            <label>
              Titre
              <input
                maxLength={200}
                value={form.title}
                onChange={(e) => change({ ...form, title: e.target.value })}
              />
            </label>
            <label>
              Note
              <textarea
                value={form.note ?? ""}
                maxLength={4000}
                onChange={(e) => change({ ...form, note: e.target.value })}
              />
            </label>
            <label>
              Statut
              <select
                value={form.status}
                onChange={(e) =>
                  change({ ...form, status: e.target.value as Goal["status"] })
                }
              >
                {stages.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
          </>
        )}
      </div>
      {feedback}
      <button
        className="gold tm-main"
        disabled={busy || !("name" in form ? form.name : form.title).trim()}
        onClick={() => save(form)}
      >
        Enregistrer
      </button>
      {current && (
        <>
          <button
            className="tm-link"
            disabled={busy}
            onClick={() =>
              save({
                ...form,
                archivedAt: form.archivedAt
                  ? undefined
                  : new Date().toISOString(),
              })
            }
          >
            <Archive />
            {form.archivedAt ? "Restaurer" : "Archiver"}
          </button>
          <h2 className="tm-band">
            {plural(items.length, "séance")} ·{" "}
            {duration(items.reduce((n, s) => n + s.durationMinutes, 0))}
          </h2>
          {!skills && !form.archivedAt && (
            <button className="n-outline" onClick={() => choose(!link)}>
              {link ? "Terminer" : "Associer des séances"}
            </button>
          )}
          {link && <SearchBox value={search} set={set} />}
          {(link
            ? history(book.all, book.people, book.projects, search).finals
            : items
          ).map((s) => {
            const active = items.includes(s);
            return (
              <div className="surface" key={s.id}>
                <SessionRow s={s} />
                {link && (
                  <button
                    disabled={busy}
                    className="tm-link"
                    onClick={() =>
                      write(() =>
                        repo.learning.link(
                          s.id,
                          form.id,
                          !active,
                          book.reviews.find((x) => x.id === s.id)?.revision ??
                            0,
                        ),
                      )
                    }
                  >
                    {active ? "Dissocier" : "Associer"}
                  </button>
                )}
              </div>
            );
          })}
        </>
      )}
    </>
  );
}
