import { useState } from "react";
import {
  ChevronRight,
  Plus,
  Droplet,
  Syringe,
  Zap,
  MoveVertical,
  PenLine,
  ArrowUp,
  ArrowDown,
  Trash2,
  Pencil,
  Feather,
  Waves,
  Palette,
  Spline,
  Copy,
  Archive,
} from "lucide-react";
import { newId, type Row, type PracticeDraft } from "../domain/entities";
import { decimal, templateFrom } from "../domain/practice";
import { ink } from "../domain/lots";
import { go } from "./Buying";
import { Title, useStudio, type Book } from "./StudioKit";
export type Model = Row<"sessionTemplates">;
export type Block = NonNullable<PracticeDraft["practice"]>["blocks"][number];
export type ProductName = Pick<Row<"products">, "name" | "reference" | "id">;
export const split = (v: string) => [
  ...new Set(
    v
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean),
  ),
];
export const toggle = (list: string[], id: string) =>
  list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
export const move = <T,>(list: T[], i: number, by: number) => {
  const copy = list.slice();
  copy.splice(i + by, 0, ...copy.splice(i, 1));
  return copy;
};
export function Arrows({
  index,
  length,
  change,
}: {
  index: number;
  length: number;
  change: (by: number) => void;
}) {
  return (
    <span className="n-arrows">
      <button disabled={!index} aria-label="Monter" onClick={() => change(-1)}>
        <ArrowUp />
      </button>
      <button
        disabled={index === length - 1}
        aria-label="Descendre"
        onClick={() => change(1)}
      >
        <ArrowDown />
      </button>
    </span>
  );
}
export function Kind({
  type,
  set,
}: {
  type: Model["type"];
  set: (t: Model["type"]) => void;
}) {
  return (
    <div className="n-switch">
      {(["TATTOO", "TRAINING"] as const).map((x) => (
        <button
          key={x}
          aria-pressed={x === type}
          onClick={() => {
            if (x !== type) set(x);
          }}
        >
          {x === "TATTOO" ? "Tatouage" : "Entraînement"}
        </button>
      ))}
    </div>
  );
}
export function specs(b: Block, products: ProductName[]) {
  const list = (ids: string[], ref = false) =>
    ids
      .map((id) => {
        const p = products.find((x) => x.id === id);
        return p ? (ref ? p.reference : p.name) : "Référence indisponible";
      })
      .join(", ") || "—";
  const fmt = (n: number | undefined, unit: string) =>
    n === undefined ? "—" : String(n).replace(".", ",") + " " + unit;
  return [
    list(b.cartridges, true),
    list(b.inks),
    fmt(b.voltage, "V"),
    fmt(b.strokeMm, "mm"),
    fmt(b.needleProtrusionMm, "mm"),
  ];
}
export const labels = [
  "Cartouche",
  "Encre",
  "Voltage",
  "Stroke",
  "Sortie d’aiguille",
];
export const glyphs = [Syringe, Droplet, Zap, MoveVertical, PenLine];
export function SettingsList({
  block,
  products,
}: {
  block: Block;
  products: ProductName[];
}) {
  const values = specs(block, products);
  return (
    <div className="n-spec">
      {labels.map((label, i) => {
        const Icon = glyphs[i];
        return (
          <div key={label}>
            <Icon />
            <b>{label}</b>
            <span>{values[i]}</span>
          </div>
        );
      })}
    </div>
  );
}
function BlockForm({
  initial,
  save,
  cancel,
  generic,
}: {
  initial: Block;
  save: (x: Block) => void;
  cancel: () => void;
  generic: boolean;
}) {
  const { source } = useStudio();
  const [b, set] = useState(initial),
    [err, warn] = useState("");
  const keys = ["voltage", "strokeMm", "needleProtrusionMm"] as const;
  const [values, update] = useState(keys.map((k) => String(initial[k] ?? "")));
  return (
    <div className="surface tm-fields">
      <label>
        Intitulé ou technique
        <input
          maxLength={200}
          value={b.title}
          onChange={(e) => set({ ...b, title: e.target.value })}
        />
      </label>
      <label>
        Machine spécifique
        <input
          maxLength={200}
          value={b.machine ?? ""}
          onChange={(e) => set({ ...b, machine: e.target.value || undefined })}
        />
      </label>
      {(["cartridges", "inks"] as const).map((k) => {
        const list = source.products.filter(
          (p) =>
            !p.archivedAt &&
            (k === "inks"
              ? ink(source.categories.find((c) => c.id === p.categoryId))
              : p.configuration ||
                p.customUnit === "cartouche" ||
                source.categories.some(
                  (c) =>
                    c.id === p.categoryId &&
                    (c.icon === "Cartouches" || /cartouche/i.test(c.name)),
                )),
        );
        return (
          <div key={k}>
            <label>
              {k === "inks" ? "Encres" : "Cartouches"}
              <select
                value=""
                onChange={(e) =>
                  set({ ...b, [k]: toggle(b[k], e.target.value) })
                }
              >
                <option value="" disabled>
                  Ajouter une référence
                </option>
                {list
                  .filter((p) => !b[k].includes(p.id))
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} · {p.reference}
                    </option>
                  ))}
              </select>
            </label>
            {b[k].map((id) => (
              <button
                className="tm-link"
                key={id}
                onClick={() => set({ ...b, [k]: toggle(b[k], id) })}
              >
                {source.products.find((p) => p.id === id)?.name ??
                  "Référence indisponible"}{" "}
                <Trash2 />
              </button>
            ))}
          </div>
        );
      })}
      {keys.map((k, i) => (
        <label key={k}>
          {labels[i + 2]} ({i ? "mm" : "V"})
          <input
            inputMode="decimal"
            value={values[i]}
            onChange={(e) =>
              update(values.map((v, j) => (j === i ? e.target.value : v)))
            }
          />
        </label>
      ))}
      {!generic && (
        <label>
          Observations du réglage
          <textarea
            maxLength={4000}
            value={b.observations ?? ""}
            onChange={(e) => set({ ...b, observations: e.target.value })}
          />
        </label>
      )}
      {err && <p role="alert">{err}</p>}
      <button
        className="gold tm-main"
        onClick={() => {
          try {
            if (!b.title.trim()) throw Error();
            save({
              ...b,
              ...Object.fromEntries(
                keys.map((k, i) => [k, decimal(values[i])]),
              ),
            });
          } catch {
            warn("Indiquez un intitulé et des valeurs positives ou nulles.");
          }
        }}
      >
        Valider le réglage
      </button>
      <button onClick={cancel}>Annuler</button>
    </div>
  );
}
export function Equipment({
  blocks,
  change,
  book,
  generic = false,
}: {
  blocks: Block[];
  change: (v: Block[]) => void;
  book: Book;
  generic?: boolean;
}) {
  const { source } = useStudio();
  const [edit, set] = useState<number>();
  const [menu, actions] = useState<number>();
  const past = book.all.filter(
    (s) => s.status === "FINAL" && (s.machine || s.practice?.blocks.length),
  );
  return (
    <>
      <h2 className="tm-band">Matériel et réglages</h2>
      {blocks.map((b, i) => (
        <div className="surface" key={i}>
          <button
            className="n-block"
            aria-expanded={menu === i}
            onClick={() => actions(menu === i ? undefined : i)}
          >
            {(blocks.length > 1 || b.machine) && (
              <strong>
                {b.title} {b.machine && " · " + b.machine}
              </strong>
            )}
            <SettingsList block={b} products={source.products} />
          </button>
          {menu === i && (
            <div className="tm-flex n-tools">
              <button onClick={() => set(i)}>
                <Pencil />
                Modifier
              </button>
              <Arrows
                index={i}
                length={blocks.length}
                change={(n) => {
                  actions(undefined);
                  change(move(blocks, i, n));
                }}
              />
              <button
                aria-label="Supprimer ce réglage"
                onClick={() => {
                  actions(undefined);
                  change(blocks.filter((x) => x !== b));
                }}
              >
                <Trash2 />
              </button>
            </div>
          )}
        </div>
      ))}
      {edit !== undefined ? (
        <BlockForm
          key={edit}
          generic={generic}
          initial={blocks[edit] ?? { title: "", cartridges: [], inks: [] }}
          save={(v) => {
            const copy = blocks.slice();
            copy[edit] = v;
            change(copy);
            set(undefined);
            actions(undefined);
          }}
          cancel={() => set(undefined)}
        />
      ) : (
        <button className="n-outline" onClick={() => set(blocks.length)}>
          <Plus />
          Ajouter un réglage
        </button>
      )}
      {!blocks.length && (
        <small>Les réglages seuls ne déduisent aucun stock.</small>
      )}
      {(edit === blocks.length || !blocks.length) &&
        (past.length > 0 || book.models.length > 0) && (
          <details className="n-bare">
            <summary>Reprendre des réglages</summary>
            {book.models
              .filter((m) => !m.archivedAt && m.blocks.length)
              .map((m) => (
                <button
                  key={m.id}
                  className="tm-item"
                  onClick={() => {
                    set(undefined);
                    change([...blocks, ...structuredClone(m.blocks)]);
                  }}
                >
                  {m.name}
                  <Plus />
                </button>
              ))}
            {past.map((s) => (
              <button
                className="tm-item"
                key={s.id}
                onClick={() => {
                  set(undefined);
                  change([...blocks, ...templateFrom(s, "Copie").blocks]);
                }}
              >
                {s.title ?? "Séance"} ·{" "}
                {new Date(s.at!).toLocaleDateString("fr-FR")}
                <Plus />
              </button>
            ))}
          </details>
        )}
    </>
  );
}
export function Models({ book, kind }: { book: Book; kind?: string }) {
  const [archived, show] = useState(false);
  const { repo, write, feedback, busy } = useStudio();
  const icons = [Spline, Feather, Waves, Droplet, Palette];
  const list = book.models.filter((m) => !!m.archivedAt === archived);
  return (
    <div className="n-models">
      <Title text="Nouvelle séance" back="seances" />
      <button
        className="n-free"
        onClick={() =>
          go(
            "carnet/" +
              newId() +
              "/" +
              (kind === "training" ? "training" : "tattoo"),
          )
        }
      >
        <Pencil />
        Séance libre
      </button>
      <h2 className="tm-band">
        {archived ? "Modèles archivés" : "Mes modèles"}
      </h2>
      {list.map((m, i) => {
        const Icon = icons[i % icons.length];
        return (
          <div key={m.id} className="surface n-model">
            <button
              disabled={archived || busy}
              onClick={() =>
                write(async () => {
                  const copy = await repo.learning.start(m.id);
                  await repo.sessions.savePractice({
                    ...copy,
                    at: new Date().toISOString(),
                  });
                  go("carnet/" + copy.id);
                })
              }
            >
              <Icon />
              <b>
                {m.name}
                <small>
                  {m.type === "TRAINING" ? "Entraînement" : "Tatouage"}
                </small>
              </b>
            </button>
            <button
              aria-label={"Gérer " + m.name}
              onClick={() => go("modele/" + m.id)}
            >
              <ChevronRight />
            </button>
          </div>
        );
      })}
      {feedback}
      {!list.length && (
        <p className="tm-empty">
          Aucun modèle. Commencez librement ou créez votre propre modèle.
        </p>
      )}
      {book.models.some((m) => m.archivedAt) && (
        <button className="tm-link" onClick={() => show(!archived)}>
          {archived ? "Modèles actifs" : "Archives"}
        </button>
      )}
      <button
        className="gold tm-main"
        onClick={() => go("modele/nouveau/" + (kind ?? "tattoo"))}
      >
        <Plus />
        Créer un modèle
      </button>
    </div>
  );
}
export function ModelEditor({ book, initial }: { book: Book; initial: Model }) {
  const { repo, feedback, write, busy, source } = useStudio();
  const [m, set] = useState(initial);
  const [tech, update] = useState(m.techniques.join(", "));
  const [id, pick] = useState(""),
    [qty, count] = useState("1");
  const save = (value: Model) =>
    write(
      () =>
        repo.learning.save("sessionTemplates", {
          ...value,
          techniques: split(tech),
        }),
      () => go("modeles"),
    );
  return (
    <>
      <Title
        text={m.revision ? "Modifier le modèle" : "Créer un modèle"}
        back="modeles"
      />
      <Kind type={m.type} set={(type) => set({ ...m, type })} />
      <div className="surface tm-fields">
        <label>
          Nom du modèle
          <input
            value={m.name}
            maxLength={200}
            onChange={(e) => set({ ...m, name: e.target.value })}
          />
        </label>
        <label>
          Techniques, séparées par une virgule
          <input value={tech} onChange={(e) => update(e.target.value)} />
        </label>
        <label>
          Préparation générique
          <textarea
            maxLength={4000}
            value={m.preparation ?? ""}
            onChange={(e) => set({ ...m, preparation: e.target.value })}
          />
        </label>
      </div>
      <Equipment
        generic
        book={book}
        blocks={m.blocks}
        change={(blocks) => set({ ...m, blocks })}
      />
      <h2 className="tm-band">Quantités proposées</h2>
      <div className="surface tm-fields">
        {m.suggestions.map((v, i) => (
          <button
            key={i}
            onClick={() =>
              set({
                ...m,
                suggestions: m.suggestions.filter((_, n) => n !== i),
              })
            }
          >
            {v.quantity} ×{" "}
            {source.products.find((p) => p.id === v.productId)?.name}
            <Trash2 />
          </button>
        ))}
        <label>
          Produit
          <select value={id} onChange={(e) => pick(e.target.value)}>
            <option value="">Choisir</option>
            {source.products
              .filter(
                (p) =>
                  !p.archivedAt &&
                  !ink(source.categories.find((c) => c.id === p.categoryId)),
              )
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
          </select>
        </label>
        <label>
          Quantité
          <input
            inputMode="numeric"
            value={qty}
            onChange={(e) => count(e.target.value)}
          />
        </label>
        <button
          disabled={!id || !Number.isSafeInteger(+qty) || +qty <= 0}
          onClick={() => {
            set({
              ...m,
              suggestions: [
                ...m.suggestions,
                { productId: id, quantity: +qty },
              ],
            });
            pick("");
            count("1");
          }}
        >
          <Plus />
          Ajouter la proposition
        </button>
        <small>
          Les lots, photos, prix et données du client ne sont pas copiés.
          Vérifiez le contenu avant enregistrement.
        </small>
      </div>
      {feedback}
      <button
        className="gold tm-main"
        disabled={busy || !m.name.trim()}
        onClick={() => save(m)}
      >
        Enregistrer le modèle
      </button>
      {!!m.revision && (
        <>
          <button
            className="tm-link"
            disabled={busy}
            onClick={() =>
              write(async () =>
                set(
                  await repo.learning.duplicate(
                    m.id,
                    (m.name + " · copie").slice(0, 200),
                  ),
                ),
              )
            }
          >
            <Copy />
            Dupliquer
          </button>
          <button
            className="tm-link"
            disabled={busy}
            onClick={() =>
              save({
                ...m,
                archivedAt: m.archivedAt ? undefined : new Date().toISOString(),
              })
            }
          >
            <Archive />
            {m.archivedAt ? "Restaurer" : "Archiver"}
          </button>
        </>
      )}
    </>
  );
}
export const blankModel = (kind?: string): Model => ({
  name: "",
  type: kind === "training" ? "TRAINING" : "TATTOO",
  blocks: [],
  techniques: [],
  suggestions: [],
  id: newId(),
  revision: 0,
  updatedAt: new Date().toISOString(),
});
