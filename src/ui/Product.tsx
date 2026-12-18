import { tone, flag } from "./LotState";
import { specs, suggest } from "../domain/cartridges";
import { civil, tracked, stockParts, type Line } from "../domain/lots";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ChevronLeft,
  Camera,
  Star,
  Plus,
  Minus,
  ArrowRight,
} from "lucide-react";
import { icons, newId } from "../domain/entities";
import type { Source, Dashboard } from "../domain/dashboard";
import {
  type Command,
  type Product,
  unit,
  packOf,
  plural,
  price,
  convert,
  ordered,
} from "../domain/catalog";
import { draft, categoryOf, entryFor, type Draft } from "../domain/productForm";
import { readPhoto, compressPhoto } from "../services/photo";
import { Modal } from "./Navigation";
export type CatalogProps = {
  source: Source;
  data: Dashboard;
  demo: boolean;
  mask: boolean;
  commit: (cmd: Command, expected: Source) => Promise<void>;
};
export type Item = Dashboard["products"][number];
export function money(value: number | undefined, mask: boolean, precision = 2) {
  return mask
    ? "••••"
    : value === undefined
      ? "Non renseigné"
      : (value / 100).toLocaleString("fr-FR", {
          style: "currency",
          currency: "EUR",
          minimumFractionDigits: 2,
          maximumFractionDigits: precision,
        });
}
export function useTask() {
  const [error, warn] = useState(""),
    [busy, set] = useState(false),
    lock = useRef(false);
  async function run(work: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    set(true);
    warn("");
    try {
      await work();
    } catch (e) {
      warn(
        e instanceof Error && e.name === "Error"
          ? e.message
          : e instanceof Error && e.name === "QuotaExceededError"
            ? "Stockage saturé. Aucune modification enregistrée."
            : "Échec de l’opération. Vérifiez la saisie et le stockage.",
      );
    } finally {
      set(false);
      lock.current = false;
    }
  }
  return {
    busy,
    run,
    feedback: error ? (
      <p className="feedback" role="alert">
        {error}
      </p>
    ) : null,
  };
}
export function Top({
  title,
  back,
  children,
}: {
  title: string;
  back?: () => void;
  children?: ReactNode;
}) {
  return (
    <div className="catalog-title">
      {back && (
        <button aria-label="Retour" onClick={back}>
          <ChevronLeft />
        </button>
      )}
      <h1>{title}</h1>
      {children}
    </div>
  );
}
export function subtitle(source: Source, p: Product, full = false) {
  return (
    [
      source.brands.find((b) => b.id === p.brandId)?.name,
      p.model,
      full ? p.configuration : undefined,
      p.diameter && (!full || !p.configuration)
        ? p.diameter.toFixed(2).replace(".", ",") + " mm"
        : undefined,
      p.capacity ? "Flacon · " + p.capacity + " ml" : undefined,
    ]
      .filter(Boolean)
      .join(" · ") || source.categories.find((c) => c.id === p.categoryId)?.name
  );
}
export function Photo({
  source,
  p,
  icon,
  blob,
  crop = p?.crop,
  wide = false,
}: {
  source?: Source;
  p?: Product;
  icon?: string;
  blob?: Blob;
  crop?: Product["crop"];
  wide?: boolean;
}) {
  const file = blob ?? source?.photos.find((f) => f.id === p?.photoId)?.file;
  const [src, set] = useState("");
  useEffect(() => {
    if (!file) {
      set("");
      return;
    }
    const url = URL.createObjectURL(file);
    set(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  const symbol =
    icon ?? source?.categories.find((c) => c.id === p?.categoryId)?.icon;
  const tile = p?.name.toLowerCase().includes("capsule")
    ? 4
    : symbol === "Encres" && p?.color?.toLowerCase().includes("blanc")
      ? 3
      : ([0, 1, 5, 2, 6, 7, 4][icons.findIndex((i) => i === symbol)] ?? 4);
  const hero =
    wide &&
    tile === 0 &&
    ((!p && !!source?.brands.some((b) => b.name === "Mast Pro")) ||
      source?.brands.find((b) => b.id === p?.brandId)?.name.toLowerCase() ===
        "mast pro");
  return (
    <span
      aria-hidden
      className={
        "product-photo" +
        (wide ? " landscape" : "") +
        (hero ? " hero-product" : "")
      }
      style={
        src
          ? {
              backgroundImage: "none",
              position: "relative",
              overflow: "hidden",
              backgroundSize: "cover",
              backgroundPosition: "center",
            }
          : hero
            ? undefined
            : {
                backgroundPosition:
                  ((tile % 4) * 100) / 3 + "% " + (tile < 4 ? "57%" : "97%"),
              }
      }
    >
      {src && (
        <img
          alt=""
          src={src}
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit: "cover",
            objectPosition: (crop?.x ?? 50) + "% " + (crop?.y ?? 50) + "%",
            transformOrigin: (crop?.x ?? 50) + "% " + (crop?.y ?? 50) + "%",
            transform: "scale(" + (crop?.zoom ?? 1) + ")",
          }}
        />
      )}
    </span>
  );
}
export function Stepper({
  value,
  set,
  label,
}: {
  value: number;
  set: (n: number) => void;
  label: string;
}) {
  return (
    <div className="stepper">
      <button
        aria-label={"Diminuer " + label}
        disabled={value <= 1}
        onClick={() => set(value - 1)}
      >
        <Minus />
      </button>
      <input
        aria-label={label}
        inputMode="numeric"
        value={value || ""}
        onChange={(e) => {
          if (/^\d{0,7}$/.test(e.target.value)) set(Number(e.target.value));
        }}
      />
      <button
        aria-label={"Augmenter " + label}
        disabled={value >= 9999999}
        onClick={() => set(value + 1)}
      >
        <Plus />
      </button>
    </div>
  );
}
export type Portion = ReturnType<typeof stockParts>[number];
export function Adjust({
  item: p,
  remove,
  close,
  from,
  ...props
}: CatalogProps & {
  item: Item;
  remove: boolean;
  close: () => void;
  from?: Portion;
}) {
  const [source] = useState(props.source),
    [id] = useState(newId);
  const pack = packOf(p),
    c = source.categories.find((c) => c.id === p.categoryId);
  const parts = stockParts(source, p);
  const [packed, packMode] = useState(!remove && !from && pack.size > 1),
    [n, set] = useState(1),
    [reason, choose] = useState(""),
    [discard, waste] = useState(false);
  const [lines, edit] = useState<Line[]>([
    {
      amount: 1,
      lotId: parts[0]?.lot.id,
      key: parts[0]?.key,
      date: from?.lot.expiresOn,
    },
  ]);
  const [received, receive] = useState(civil),
    [supplier, supply] = useState(""),
    [note, write] = useState(""),
    [cost, pay] = useState(
      pack.cents === undefined || props.mask
        ? ""
        : (pack.cents / 100).toFixed(2),
    );
  const { busy, run, feedback } = useTask();
  let amount = 0;
  try {
    amount = convert(p, n, packed);
  } catch {
    /* saisie */
  }
  const after = p.physical + (from ? 0 : remove ? -amount : amount);
  const rows = lines.length === 1 ? [{ ...lines[0], amount }] : lines;
  const total = rows.reduce((s, r) => s + r.amount, 0);
  const valid =
    amount > 0 &&
    after >= 0 &&
    total === amount &&
    rows.every(
      (r) =>
        r.amount > 0 &&
        (remove
          ? parts.some(
              (b) =>
                b.lot.id === r.lotId &&
                b.key === r.key &&
                (discard || !b.block) &&
                b.amount >= r.amount,
            )
          : r.pending ||
            (!tracked(c) && !from) ||
            (r.number?.trim() && r.date && r.date !== "month")),
    ) &&
    (!remove ||
      rows.every(
        (r, i) =>
          rows.findIndex((x) => x.lotId === r.lotId && x.key === r.key) === i,
      )) &&
    (!from || amount <= from.amount) &&
    (!discard || reason.trim());
  function patch(i: number, values: Partial<Line>) {
    edit((old) => old.map((r, j) => (i === j ? { ...r, ...values } : r)));
  }
  return (
    <Modal
      demo={props.demo}
      close={() => {
        if (!busy) close();
      }}
      sheet={{
        title: from
          ? "Documenter le stock"
          : remove
            ? "Retirer du stock"
            : "Ajouter du stock",
        content: (
          <div className="catalog adjust">
            <div className="item-head">
              <Photo source={source} p={p} wide />
              <div>
                <b>{p.name}</b>
                <span>
                  {p.quantity} disponibles · {p.physical} physiques
                </span>
              </div>
            </div>
            {!from && pack.size > 1 && (
              <div className="segments units">
                {["Unités", plural(pack.name, 2) + " × " + pack.size].map(
                  (s, i) => (
                    <button
                      key={i}
                      className={packed === !!i ? "gold" : ""}
                      onClick={() => packMode(!!i)}
                    >
                      {s}
                    </button>
                  ),
                )}
              </div>
            )}
            <Stepper value={n} set={set} label="Quantité" />
            {remove && (
              <>
                <h3>Choisir le lot utilisé</h3>
                <label>
                  <input
                    type="checkbox"
                    checked={discard}
                    onChange={(e) => waste(e.target.checked)}
                  />{" "}
                  Mise au rebut
                </label>
              </>
            )}
            {rows.map((r, i) => (
              <div className="surface batch" key={i}>
                {rows.length > 1 && (
                  <>
                    <Stepper
                      label={"Unités ligne " + (i + 1)}
                      value={r.amount}
                      set={(amount) => patch(i, { amount })}
                    />
                    <button
                      onClick={() => edit(rows.filter((_, j) => i !== j))}
                    >
                      Supprimer la ligne
                    </button>
                  </>
                )}
                {remove ? (
                  parts.map((b, j) => {
                    const selected = b.lot.id === r.lotId && r.key === b.key;
                    return (
                      <button
                        key={j}
                        className="batch-choice"
                        aria-pressed={selected}
                        disabled={!discard && !!b.block}
                        onClick={() =>
                          patch(i, { lotId: b.lot.id, key: b.key })
                        }
                      >
                        <span className={tone(b)}>
                          {selected ? "✓" : "○"} {b.lot.number ?? "Sans numéro"}{" "}
                          {b.index ? "· Flacon " + b.index : ""}{" "}
                          {j === 0 && !b.block && b.date ? "· Proposé" : ""}
                        </span>
                        <small>
                          {b.amount}
                          {selected ? " → " + (b.amount - r.amount) : ""} ·{" "}
                          {b.date?.split("-").reverse().join("/") ??
                            "Sans date"}{" "}
                          {flag(b)}
                        </small>
                      </button>
                    );
                  })
                ) : (
                  <>
                    {!from && tracked(c) && (
                      <label>
                        <input
                          type="checkbox"
                          checked={!!r.pending}
                          onChange={(e) =>
                            patch(i, { pending: e.target.checked })
                          }
                        />{" "}
                        À documenter
                      </label>
                    )}
                    <label>
                      Lot fabricant
                      <input
                        list="known"
                        autoCapitalize="off"
                        autoCorrect="off"
                        value={r.number ?? ""}
                        onChange={(e) => {
                          const number = e.target.value;
                          const known = source.lots.find(
                            (l) => l.productId === p.id && l.number === number,
                          );
                          patch(i, {
                            number,
                            date: known?.monthOnly
                              ? known.expiresOn?.slice(0, 7)
                              : (known?.expiresOn ?? from?.lot.expiresOn ?? ""),
                          });
                        }}
                      />
                    </label>
                    {r.number && (
                      <small>
                        {parts
                          .filter((b) => b.lot.number === r.number)
                          .reduce((a, b) => a + b.amount, 0)}{" "}
                        →{" "}
                        {parts
                          .filter((b) => b.lot.number === r.number)
                          .reduce((a, b) => a + b.amount, r.amount)}{" "}
                        {plural(unit(p), r.amount)}
                      </small>
                    )}
                    <label>
                      Péremption
                      <input
                        type={
                          r.date?.length === 7 || r.date === "month"
                            ? "month"
                            : "date"
                        }
                        value={r.date === "month" ? "" : (r.date ?? "")}
                        onChange={(e) => patch(i, { date: e.target.value })}
                      />
                    </label>
                    <button
                      className="text-button"
                      onClick={() =>
                        patch(i, {
                          date:
                            r.date === "month" || r.date?.length === 7
                              ? ""
                              : "month",
                        })
                      }
                    >
                      {r.date === "month" || r.date?.length === 7
                        ? "Jour précis"
                        : "Mois seul"}
                    </button>
                    <label className="photo-add">
                      <Camera />
                      {r.photo ? "Étiquette jointe" : "Photo de l’étiquette"}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f)
                            run(async () =>
                              patch(i, { photo: await compressPhoto(f) }),
                            );
                        }}
                      />
                    </label>
                  </>
                )}
              </div>
            ))}
            <datalist id="known">
              {source.lots
                .filter(
                  (l) => l.productId === p.id && l.number && !l.archivedAt,
                )
                .map((l) => (
                  <option key={l.id} value={l.number!} />
                ))}
            </datalist>
            {!from && (
              <button
                className="text-button"
                onClick={() => edit([...rows, { amount: 1 }])}
              >
                ＋ Répartir entre plusieurs lots
              </button>
            )}
            {total !== amount && (
              <p role="alert">
                Répartition {total} / {amount} unités
              </p>
            )}
            {!remove && !from && (
              <div className="surface batch">
                <label>
                  Réception
                  <input
                    type="date"
                    value={received}
                    onChange={(e) => receive(e.target.value)}
                  />
                </label>
                <label>
                  Prix par {pack.name} (€)
                  <input
                    inputMode="decimal"
                    placeholder={
                      pack.cents === undefined ? "0" : "Prix catalogue"
                    }
                    value={cost}
                    onChange={(e) => pay(e.target.value)}
                  />
                </label>
                <label>
                  Fournisseur facultatif
                  <input
                    value={supplier}
                    onChange={(e) => supply(e.target.value)}
                  />
                </label>
                <label>
                  Note
                  <textarea
                    value={note}
                    onChange={(e) => write(e.target.value)}
                  />
                </label>
              </div>
            )}
            {remove && (
              <label>
                Motif
                <input
                  value={reason}
                  placeholder={discard ? "Obligatoire" : "Utilisation"}
                  onChange={(e) => choose(e.target.value)}
                />
              </label>
            )}
            <div className="surface before-after">
              <strong>{p.physical}</strong>
              <ArrowRight />
              <strong>
                {after} {plural(unit(p), after)}
              </strong>
            </div>
            {feedback}
            <button
              className="gold cta"
              disabled={busy || !valid}
              onClick={() =>
                run(async () => {
                  await props.commit(
                    {
                      id,
                      kind: "adjust",
                      productId: p.id,
                      amount: n,
                      remove,
                      before: p.physical,
                      reason:
                        reason ||
                        (from
                          ? "Régularisation"
                          : remove
                            ? "Utilisation"
                            : "Réception"),
                      pack: packed,
                      lines: rows,
                      discard,
                      received: remove || from ? undefined : received,
                      price: price(cost),
                      supplier: supplier.trim() || undefined,
                      note,
                      from: from?.lot.id,
                      fromKey: from?.key,
                    },
                    source,
                  );
                  close();
                })
              }
            >
              {from
                ? "Documenter"
                : discard
                  ? "Mettre au rebut"
                  : remove
                    ? "Retirer"
                    : "Ajouter"}{" "}
              {amount} {plural(unit(p), amount)}
            </button>
            <button className="cancel" disabled={busy} onClick={close}>
              Annuler
            </button>
          </div>
        ),
      }}
    />
  );
}
function defaults(icon: string) {
  if (icon === "Cartouches")
    return {
      unite: "cartouche",
      conditionnement: "boîte",
      quantite: "20",
      seuil: "5",
    };
  if (icon === "Encres")
    return {
      unite: "flacon",
      conditionnement: "flacon",
      quantite: "1",
      seuil: "2",
      contenance: "30",
    };
  return {
    unite: "unité",
    conditionnement: "paquet",
    quantite: "1",
    seuil: "0",
  };
}
export function Editor({
  original,
  copy,
  back,
  done,
  ...props
}: CatalogProps & {
  original?: Product;
  copy?: boolean;
  back: () => void;
  done: (id: string) => void;
}) {
  const [source] = useState(props.source);
  const [id] = useState(() => (original && !copy ? original.id : newId()));
  const cats = ordered(source);
  const choices = [
    ...cats.map((c) => c.name),
    ...icons.filter(
      (i) =>
        !source.categories.some(
          (c) => c.name.toLowerCase() === i.toLowerCase(),
        ),
    ),
  ];
  const first = choices[0] ?? "";
  const [d, set] = useState<Partial<Draft>>(() =>
    original
      ? {
          ...draft(source, original),
          ...(copy
            ? { reference: "", nom: original.name + " · Copie", favori: "non" }
            : {}),
        }
      : { categorie: first, ...defaults(categoryOf(source, first).icon ?? "") },
  );
  const centered = { x: 50, y: 50, zoom: 1 };
  const [crop, frame] = useState(original?.crop ?? centered);
  const [photo, attach] = useState<Blob>(),
    [clear, discard] = useState(false);
  const { run, busy, feedback } = useTask();
  const cat = cats.find((c) => c.name === d.categorie);
  const icon = cat ? (cat.icon ?? "Accessoires") : d.categorie;
  const manual = useRef(
    new Set<string>(original ? specs.filter((k) => d[k]) : []),
  );
  const [checked, verify] = useState(false);
  const proposed =
    icon === "Cartouches" &&
    Object.keys(suggest(d.reference ?? "", d.marque ?? "")).length > 0 &&
    (!original || copy || d.reference !== original.reference);
  const fields = (
    key: keyof Draft,
    label: string,
    type = "text",
    list?: string[],
  ) => {
    const input = {
      value: d[key] ?? "",
      onChange: (e: { target: { value: string } }) => {
        const next = { ...d, [key]: e.target.value };
        if (icon === "Cartouches") {
          if (key === "reference" || key === "marque") {
            const values = suggest(next.reference ?? "", next.marque ?? "");
            for (const k of specs)
              if (!manual.current.has(k)) next[k] = values[k];
            verify(false);
          } else if (specs.some((k) => k === key)) {
            manual.current.add(key);
            verify(false);
          }
        }
        set(next);
      },
    };
    return (
      <label>
        {label}
        {type === "area" ? (
          <textarea {...input} maxLength={4000} />
        ) : (
          <input
            {...input}
            list={list ? key : undefined}
            inputMode={
              type === "decimal"
                ? "decimal"
                : type === "integer"
                  ? "numeric"
                  : "text"
            }
            maxLength={type === "text" ? 200 : 14}
          />
        )}
        {list && (
          <datalist id={key}>
            {list.map((v) => (
              <option value={v} key={v} />
            ))}
          </datalist>
        )}
      </label>
    );
  };
  let cost;
  try {
    const c = price(d.prix ?? "");
    if (c !== undefined && Number(d.quantite) > 0)
      cost = c / Number(d.quantite);
  } catch {
    /* Validation à la soumission */
  }
  const save = () =>
    run(async () => {
      if (!d.quantite?.trim() || !d.unite?.trim() || !d.conditionnement?.trim())
        throw new Error("Unité, conditionnement et quantité requis.");
      const entry = entryFor(source, { ...d, icone: cat?.icon ?? icon }, id);
      if (!clear) entry.product.photoId = original?.photoId;
      if (!clear && (photo || original?.photoId)) entry.product.crop = crop;
      if (!copy && original?.cupSize) entry.product.cupSize = original.cupSize;
      entry.photo = photo;
      await props.commit(
        { kind: "save", entry, edit: !!original && !copy },
        source,
      );
      done(id);
    });
  return (
    <>
      <Top
        title={
          original && !copy
            ? "Modifier le produit"
            : icon === "Cartouches"
              ? "Nouvelle cartouche"
              : "Nouveau produit"
        }
        back={back}
      />
      <form
        className="surface product-form"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <div className="photo-fields">
          <label className="photo-add">
            <Camera />
            <span>
              Ajouter
              <br />
              une photo
            </span>
            <input
              type="file"
              accept="image/*"
              disabled={busy}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file)
                  run(async () => {
                    attach(await readPhoto(file, true));
                    frame(centered);
                    discard(false);
                  });
              }}
            />
          </label>
          <Photo
            wide
            icon={icon}
            source={source}
            p={clear ? undefined : original}
            blob={photo}
            crop={crop}
          />
        </div>
        {(photo || (!clear && original?.photoId)) && (
          <fieldset className="cropper">
            <legend>Cadrage local</legend>
            <Photo wide source={source} p={original} blob={photo} crop={crop} />
            <Photo source={source} p={original} blob={photo} crop={crop} />
            {(["zoom", "x", "y"] as const).map((key) => (
              <label key={key}>
                {key === "zoom"
                  ? "Zoom"
                  : key === "x"
                    ? "Horizontal"
                    : "Vertical"}
                <input
                  type="range"
                  min={key === "zoom" ? 1 : 0}
                  max={key === "zoom" ? 4 : 100}
                  step={key === "zoom" ? 0.05 : 1}
                  value={crop[key]}
                  onChange={(e) =>
                    frame({ ...crop, [key]: Number(e.target.value) })
                  }
                />
              </label>
            ))}
            <button
              type="button"
              className="text-button"
              onClick={() => frame(centered)}
            >
              Recentrer
            </button>
            <button
              type="button"
              className="text-button"
              onClick={() => {
                attach(undefined);
                discard(false);
                frame(original?.crop ?? centered);
              }}
            >
              Annuler le cadrage
            </button>
          </fieldset>
        )}
        {(photo || (!clear && original?.photoId)) && (
          <button
            type="button"
            className="text-button"
            onClick={() => {
              attach(undefined);
              discard(true);
            }}
          >
            Retirer la photo
          </button>
        )}
        <label>
          Catégorie
          <select
            value={d.categorie}
            onChange={(e) => {
              const name = e.target.value;
              const c = categoryOf(source, name);
              verify(false);
              const values =
                c.icon === "Cartouches"
                  ? suggest(d.reference ?? "", d.marque ?? "")
                  : {};
              const adjusted = { ...d };
              if (c.icon === "Cartouches")
                for (const k of specs)
                  if (!manual.current.has(k)) adjusted[k] = values[k];
              set({
                ...adjusted,
                categorie: name,
                ...(!original
                  ? {
                      contenance: undefined,
                      ...defaults(c.icon ?? ""),
                    }
                  : {}),
              });
            }}
          >
            {choices.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        {fields(
          "marque",
          "Marque",
          "text",
          source.brands.filter((b) => !b.archivedAt).map((b) => b.name),
        )}
        {fields("reference", "Référence")}
        {fields("nom", "Nom")}
        {icon === "Cartouches" && (
          <>
            <h3 className="suggest-title">✧ Caractéristiques proposées</h3>
            <p className="hint">
              Vérifiez les valeurs avant de créer la fiche.
            </p>
            {fields("configuration", "Configuration", "text", [
              "Round Liner",
              "Round Shader",
              "Magnum",
              "Curved Magnum",
            ])}
            {fields("aiguilles", "Aiguilles", "integer")}
            {fields("taper", "Taper", "text", [
              "Short",
              "Medium",
              "Long",
              "Extra Long",
            ])}
            {fields("diametre", "Diamètre (mm)", "decimal", [
              "0,25",
              "0,30",
              "0,35",
              "0,40",
            ])}
            {proposed && (
              <label>
                <input
                  type="checkbox"
                  required
                  checked={checked}
                  onChange={(e) => verify(e.target.checked)}
                />
                Caractéristiques vérifiées
              </label>
            )}
          </>
        )}
        {icon === "Encres" && (
          <>
            {fields("couleur", "Couleur")}
            {fields("gamme", "Gamme")}
            {fields("contenance", "Contenance (ml)", "decimal")}
          </>
        )}
        {fields(
          "unite",
          icon === "Encres" ? "Unité de suivi" : "Unité de stock",
          "text",
          [
            "unité",
            "cartouche",
            "paire",
            "flacon",
            "ml",
            "µl",
            "g",
            "mg",
            "mm",
          ],
        )}
        {fields("conditionnement", "Conditionnement", "text", [
          "boîte",
          "paquet",
          "sachet",
          "flacon",
          "paire",
          "unité",
        ])}
        {fields(
          "quantite",
          "Quantité par " + (d.conditionnement || "lot"),
          "integer",
        )}
        {fields(
          "prix",
          "Prix par " + (d.conditionnement || "lot") + " (€)",
          "decimal",
        )}
        {cost !== undefined && (
          <small>Coût unitaire · {money(cost, props.mask, 5)}</small>
        )}
        {fields("seuil", "Seuil d’alerte", "integer")}
        <details>
          <summary>Détails et rangement</summary>
          {fields("modele", "Modèle")}
          {fields("cible", "Stock cible", "integer")}
          {fields("emplacement", "Emplacement")}
          {fields("description", "Description", "area")}
          {fields("notes", "Notes", "area")}
        </details>
        <button
          type="button"
          aria-pressed={d.favori === "oui"}
          className="text-button"
          onClick={() =>
            set({ ...d, favori: d.favori === "oui" ? "non" : "oui" })
          }
        >
          <Star fill={d.favori === "oui" ? "currentColor" : "none"} />
          Favori
        </button>
        {feedback}
        <button className="gold cta" disabled={busy}>
          {original && !copy ? "Enregistrer" : "Créer le produit"}
        </button>
        <p className="hint">
          Original local de 20 Mio maximum, métadonnées incluses. Sauvegarde
          limitée à 64 Mio.
        </p>
      </form>
    </>
  );
}
