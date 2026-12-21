import { Split } from "./Cart";
import { Coverage } from "./Buying";
import { CategoryIcon } from "./CategoryIcon";
import { useState, useRef } from "react";
import { icons, newId } from "../domain/entities";
import {
  GripVertical,
  Pencil,
  Plus,
  Share2,
  TriangleAlert,
  CircleSlash,
  ArrowUp,
  ArrowDown,
  Download,
} from "lucide-react";
import {
  ordered,
  packOf,
  plural,
  suggested,
  type Category,
} from "../domain/catalog";
import { csv, download, exportCatalog, preview } from "../services/catalogCsv";
import { Modal } from "./Navigation";
import {
  Top,
  Photo,
  Stepper,
  money,
  useTask,
  type CatalogProps,
} from "./Product";
type Props = CatalogProps & { back: () => void };
export function Categories({ source, data, commit, back, demo }: Props) {
  const list = ordered(source);
  const [row, edit] = useState<Category>(),
    [assign, select] = useState("");
  const { busy, feedback, run } = useTask();
  const from = useRef(-1),
    [target, highlight] = useState(-1);
  function move(i: number, to: number) {
    if (i < 0 || to < 0 || i === to || to >= list.length) return;
    const ids = list.map((c) => c.id);
    ids.splice(to, 0, ...ids.splice(i, 1));
    run(() => commit({ kind: "order", ids }, source));
  }
  const existing = list.find((c) => c.id === row?.id);
  const count = (id: string) =>
    data.products.filter((p) => p.categoryId === id).length;
  function save(archive = false) {
    if (
      !row ||
      (archive &&
        !confirm(
          "Archiver cette catégorie et réaffecter ses références actives ?",
        ))
    )
      return;
    run(async () => {
      await commit(
        {
          kind: "category",
          row: {
            ...row,
            position: existing?.position ?? row.position,
            archivedAt: archive ? new Date().toISOString() : undefined,
          },
          assignTo: assign || undefined,
        },
        source,
      );
      edit(undefined);
    });
  }
  return (
    <>
      <Top title="Catégories" back={back} />
      <p className="subhead">
        {data.products.length} références · {list.length} catégories
      </p>
      <div className="surface">
        {list.map((c, i) => (
          <div
            className={"stock-row category" + (target === i ? " drop" : "")}
            key={c.id}
            data-position={i}
          >
            <button
              className="handle"
              aria-label={"Déplacer " + c.name}
              disabled={busy}
              onPointerDown={(e) => {
                from.current = i;
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerMove={(e) => {
                if (from.current < 0) return;
                const y = e.clientY;
                if (y > window.innerHeight - 110) window.scrollBy(0, 12);
                if (y < 95) window.scrollBy(0, -12);
                const pos = document
                  .elementFromPoint(e.clientX, y)
                  ?.closest<HTMLElement>("[data-position]")?.dataset.position;
                if (pos) highlight(Number(pos));
              }}
              onPointerCancel={() => {
                from.current = -1;
                highlight(-1);
              }}
              onPointerUp={() => {
                move(from.current, target);
                from.current = -1;
                highlight(-1);
              }}
              onKeyDown={(e) => {
                if (["ArrowUp", "ArrowDown"].includes(e.key)) {
                  e.preventDefault();
                  move(i, i + (e.key === "ArrowUp" ? -1 : 1));
                }
              }}
            >
              <GripVertical />
            </button>
            <CategoryIcon icon={c.icon} />
            <b>{c.name}</b>
            <strong>{count(c.id)}</strong>
            <button
              aria-label={"Modifier " + c.name}
              onClick={() => {
                edit(c);
                select("");
              }}
            >
              <Pencil />
            </button>
          </div>
        ))}
      </div>
      {!row && feedback}
      <button
        className="gold cta"
        onClick={() => {
          edit({
            id: newId(),
            name: "",
            icon: "Accessoires",
            position: list.length,
          });
          select("");
        }}
      >
        <Plus />
        Nouvelle catégorie
      </button>
      <p className="hint">
        Faites glisser une poignée pour changer l’ordre. Le crayon permet de
        modifier la catégorie et de déplacer ses références.
      </p>
      {row && (
        <Modal
          demo={demo}
          close={() => edit(undefined)}
          sheet={{
            title: existing ? "Modifier la catégorie" : "Nouvelle catégorie",
            content: (
              <div className="catalog">
                <label>
                  Nom
                  <input
                    maxLength={200}
                    value={row.name}
                    onChange={(e) => edit({ ...row, name: e.target.value })}
                  />
                </label>
                <div className="icon-picker">
                  {icons.map((icon) => (
                    <button
                      key={icon}
                      aria-label={icon}
                      aria-pressed={row.icon === icon}
                      onClick={() => edit({ ...row, icon })}
                    >
                      <CategoryIcon icon={icon} />
                    </button>
                  ))}
                </div>
                {existing && (
                  <>
                    <div className="line-actions">
                      <button
                        disabled={list.indexOf(existing) === 0 || busy}
                        onClick={() =>
                          move(
                            list.indexOf(existing),
                            list.indexOf(existing) - 1,
                          )
                        }
                      >
                        <ArrowUp />
                        Monter
                      </button>
                      <button
                        disabled={
                          list.indexOf(existing) === list.length - 1 || busy
                        }
                        onClick={() =>
                          move(
                            list.indexOf(existing),
                            list.indexOf(existing) + 1,
                          )
                        }
                      >
                        <ArrowDown />
                        Descendre
                      </button>
                    </div>
                    {!!count(row.id) && (
                      <label>
                        Réaffecter {count(row.id)} réf.
                        <select
                          value={assign}
                          onChange={(e) => select(e.target.value)}
                        >
                          <option value="">Conserver ici</option>
                          {list
                            .filter((c) => c.id !== row.id)
                            .map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                              </option>
                            ))}
                        </select>
                      </label>
                    )}
                  </>
                )}
                {feedback}
                <button
                  className="gold cta"
                  disabled={busy || !row.name.trim()}
                  onClick={() => save()}
                >
                  Enregistrer
                </button>
                {existing && (
                  <button
                    className="cancel red"
                    disabled={busy}
                    onClick={() => save(true)}
                  >
                    Archiver la catégorie
                  </button>
                )}
              </div>
            ),
          }}
        />
      )}
    </>
  );
}
export function Restock({ back, source, data, mask, demo }: Props) {
  const [quantities, set] = useState<Record<string, number>>({}),
    [skip, exclude] = useState<string[]>([]),
    [ready, prepare] = useState(false);
  const { feedback, run } = useTask();
  const rows = data.products
    .filter((p) => p.quantity <= p.alertAt)
    .sort((a, b) => Number(!b.quantity) - Number(!a.quantity))
    .map((p) => ({
      p,
      pack: packOf(p),
      n: quantities[p.id] ?? suggested(p, p.quantity),
    }));
  const chosen = rows.filter(({ p }) => !skip.includes(p.id));
  const total = chosen.reduce((a, { pack, n }) => a + (pack.cents ?? 0) * n, 0);
  const valid =
    !!chosen.length &&
    chosen.every(
      ({ n, pack }) => n > 0 && Number.isSafeInteger(n * pack.size),
    ) &&
    Number.isSafeInteger(total);
  const estimate =
    money(total, mask) +
    (chosen.some((r) => r.pack.cents === undefined) ? " (partiel)" : "");
  const lines = chosen.map(({ p, n, pack }) => [
    p.reference,
    p.name,
    n,
    pack.name,
    n * pack.size,
  ]);
  const text = [
    demo ? "TatooManager · Démo" : "TatooManager",
    ...lines.map((r) => r[1] + " · " + r[2] + " × " + r[3] + " (" + r[0] + ")"),
    "Estimation " + estimate,
  ].join("\n");
  return (
    <>
      <Top title="À réapprovisionner" back={back} />
      <div className="flags">
        <b className="red">
          <CircleSlash />
          {data.out} {plural("rupture", data.out)}
        </b>
        <b className="warm">
          <TriangleAlert />
          {data.low} {data.low > 1 ? "stocks faibles" : "stock faible"}
        </b>
      </div>
      <div className="surface">
        {rows.map(({ p, n, pack }) => {
          const checked = !skip.includes(p.id);
          return (
            <div key={p.id} className="stock-row purchase">
              <label>
                <input
                  type="checkbox"
                  checked={checked}
                  aria-label={"Sélectionner " + p.reference}
                  onChange={() =>
                    exclude(
                      checked
                        ? [...skip, p.id]
                        : skip.filter((i) => i !== p.id),
                    )
                  }
                />
                <Photo source={source} p={p} />
                <div>
                  <b>{p.configuration ? p.reference : p.name}</b>
                  <Coverage p={p} compact />
                  <small className={p.quantity ? "warm" : "red"}>
                    {p.quantity ? p.quantity + " restants" : "Rupture"} · Seuil{" "}
                    {p.alertAt}
                  </small>
                </div>
              </label>
              <div>
                <b>
                  {n} {plural(pack.name, n)}
                </b>
                <Stepper
                  label={p.reference}
                  value={n}
                  set={(v) => set({ ...quantities, [p.id]: v })}
                />
              </div>
            </div>
          );
        })}
        {!rows.length && (
          <div className="empty">Aucun produit à réapprovisionner</div>
        )}
      </div>
      <div className="surface summary">
        <b>
          {chosen.length}{" "}
          {chosen.length > 1 ? "produits sélectionnés" : "produit sélectionné"}
        </b>
        <div>
          Total estimé <strong>{valid ? estimate : "—"}</strong>
        </div>
      </div>
      <button
        className="gold cta"
        disabled={!valid}
        onClick={() => prepare(true)}
      >
        Préparer la commande
      </button>
      <div className="line-actions">
        <button
          disabled={!valid}
          onClick={() =>
            run(async () => {
              if (navigator.share) {
                try {
                  await navigator.share({ text });
                } catch (e) {
                  if (!(e instanceof DOMException && e.name === "AbortError"))
                    prepare(true);
                }
              } else prepare(true);
            })
          }
        >
          <Share2 />
          Partager la liste
        </button>
        <button
          disabled={!valid}
          onClick={() =>
            download(
              csv([
                ["Référence", "Nom", "Nombre", "Conditionnement", "Unités"],
                ...lines,
              ]),
              demo ? "Demo-liste.csv" : "Reassort.csv",
            )
          }
        >
          <Download />
          Exporter
        </button>
      </div>
      {feedback}
      {ready && (
        <Modal
          demo={demo}
          close={() => prepare(false)}
          sheet={{
            title: "Liste d’achat",
            content: (
              <>
                <p className="hint">
                  Liste provisoire. Aucune commande envoyée et aucun stock
                  modifié.
                </p>
                <textarea
                  aria-label="Liste à copier"
                  className="shopping"
                  readOnly
                  value={text}
                  onFocus={(e) => e.target.select()}
                />
                <button className="text-button" onClick={() => prepare(false)}>
                  Retour à la liste
                </button>
                <Split rows={chosen} />
              </>
            ),
          }}
        />
      )}
    </>
  );
}
export function CsvView({ back, source, commit, demo }: Props) {
  const [report, show] = useState<ReturnType<typeof preview>>(),
    [expected, keep] = useState(source),
    [success, message] = useState("");
  const { busy, run, feedback } = useTask();
  return (
    <>
      <Top title="Import et export CSV" back={back} />
      <div className="surface product-form">
        <h2>Catalogue actif</h2>
        <p className="hint">
          Les fiches et les prix sont exportés en clair, sans les photos, les
          quantités disponibles ni l’historique. Conservez ce fichier en lieu
          sûr.
        </p>
        <button
          className="text-button"
          onClick={() =>
            download(
              exportCatalog(source, demo),
              demo ? "Demo-catalogue.csv" : "Catalogue.csv",
            )
          }
        >
          <Download />
          Exporter le catalogue
        </button>
        <h2>Importer des fiches</h2>
        <p className="hint">
          CSV UTF-8, séparateur point-virgule, virgule ou tabulation. Colonnes
          requises « reference », « nom », « categorie ». 1 000 produits et 2
          Mio maximum. Les stocks démarrent à zéro.
        </p>
        <label className="csv-file">
          Sélectionner le CSV
          <input
            type="file"
            accept=".csv,text/csv"
            disabled={busy}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              show(undefined);
              message("");
              if (file)
                run(async () => {
                  if (file.size > 2097152)
                    throw new Error("Fichier supérieur à 2 Mio.");
                  keep(source);
                  show(preview(await file.text(), source, demo));
                });
            }}
          />
        </label>
        {feedback}
        {success && <p role="status">{success}</p>}
        {report && (
          <>
            <h2>
              Aperçu · {report.entries.length} valides · {report.errors.length}{" "}
              erreurs
            </h2>
            <div className="review">
              {report.errors.map((e) => (
                <p key={e} className="red">
                  {e}
                </p>
              ))}
              {report.entries.map(({ product: p, category: c }) => (
                <p key={p.id}>
                  {p.reference} · {p.name} · {c.name}
                </p>
              ))}
            </div>
            <button
              disabled={
                busy || !!report.errors.length || !report.entries.length
              }
              className="gold cta"
              onClick={() =>
                run(async () => {
                  await commit(
                    { kind: "import", entries: report.entries },
                    expected,
                  );
                  message(report.entries.length + " fiche(s) importée(s).");
                  show(undefined);
                })
              }
            >
              Confirmer l’import
            </button>
            <button className="cancel" onClick={() => show(undefined)}>
              Annuler
            </button>
          </>
        )}
      </div>
    </>
  );
}
