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
  balances,
} from "../domain/catalog";
import { draft, categoryOf, entryFor, type Draft } from "../domain/productForm";
import { compressPhoto } from "../services/photo";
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
  wide = false,
}: {
  source?: Source;
  p?: Product;
  icon?: string;
  blob?: Blob;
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
              backgroundImage: "url(" + src + ")",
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
    />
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
export function Adjust({
  item: p,
  remove,
  close,
  ...props
}: CatalogProps & { item: Item; remove: boolean; close: () => void }) {
  const [source] = useState(props.source),
    [id] = useState(newId);
  const pack = packOf(p);
  const [out, toggle] = useState(remove),
    [packed, packMode] = useState(!remove && pack.size > 1),
    [n, set] = useState(1),
    [reason, choose] = useState("");
  const { busy, run, feedback } = useTask();
  const reasons = out
    ? ["Utilisation", "Perte", "Péremption", "Correction", "Autre"]
    : ["Réception", "Stock initial", "Retour", "Correction", "Autre"];
  let amount = 0;
  try {
    amount = convert(p, n, packed);
  } catch {
    /* Saisie incomplète */
  }
  const after = p.quantity + (out ? -amount : amount);
  const valid = amount > 0 && Number.isSafeInteger(after) && after >= 0;
  const lots = balances(source, p.id).filter((l) => l.quantity);
  let remaining = amount;
  return (
    <Modal
      key="adjust"
      sheet={{
        title: "Ajuster le stock",
        content: (
          <div className="catalog adjust">
            <div className="item-head">
              <Photo source={source} p={p} wide />
              <div>
                <b>{p.name}</b>
                <span>{subtitle(source, p)}</span>
              </div>
            </div>
            <div className="segments">
              {["Ajouter", "Retirer"].map((text, i) => (
                <button
                  key={text}
                  className={out === !!i ? "gold" : ""}
                  aria-pressed={out === !!i}
                  onClick={() => {
                    toggle(!!i);
                    choose("");
                    packMode(!i && pack.size > 1);
                  }}
                >
                  {text}
                </button>
              ))}
            </div>
            {pack.size > 1 && (
              <div className="segments units">
                {["Unités", plural(pack.name, 2)].map((s, i) => (
                  <button
                    key={i}
                    className={packed === !!i ? "gold" : ""}
                    aria-pressed={packed === !!i}
                    onClick={() => packMode(!!i)}
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
            <Stepper value={n} set={set} label="Quantité" />
            <p>
              {pack.size > 1
                ? "1 " +
                  pack.name +
                  " = " +
                  pack.size +
                  " " +
                  plural(unit(p), pack.size)
                : plural(unit(p), n)}
            </p>
            <div className="surface before-after">
              <div>
                Stock actuel<strong>{p.quantity}</strong>
              </div>
              <ArrowRight />
              <div>
                Nouveau stock
                <strong className={!valid ? "red" : ""}>
                  {amount ? after : "—"}
                </strong>
              </div>
            </div>
            {after < 0 && (
              <p role="alert" className="red">
                Stock insuffisant
              </p>
            )}
            {out && lots.some((l) => l.number !== null) && (
              <p>
                {lots
                  .flatMap((l) => {
                    const take = Math.min(remaining, l.quantity);
                    remaining -= take;
                    return take
                      ? ["Lot " + (l.number ?? "non documenté") + " × " + take]
                      : [];
                  })
                  .join(" · ")}
              </p>
            )}
            <label>
              Motif
              <select
                value={reason || reasons[0]}
                onChange={(e) => choose(e.target.value)}
              >
                {reasons.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </label>
            {!out && pack.cents === undefined && (
              <p>Prix absent. Entrée valorisée à 0 €.</p>
            )}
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
                      remove: out,
                      before: p.quantity,
                      reason: reason || reasons[0],
                      pack: packed,
                    },
                    source,
                  );
                  close();
                })
              }
            >
              {out ? "Retirer" : "Ajouter"} {amount} {plural(unit(p), amount)}
            </button>
            <button className="cancel" disabled={busy} onClick={close}>
              Annuler
            </button>
          </div>
        ),
      }}
      close={() => {
        if (!busy) close();
      }}
      demo={props.demo}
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
      diametre: "0,35",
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
  const [photo, attach] = useState<Blob>(),
    [clear, discard] = useState(false);
  const { run, busy, feedback } = useTask();
  const cat = cats.find((c) => c.name === d.categorie);
  const icon = cat ? (cat.icon ?? "Accessoires") : d.categorie;
  const fields = (
    key: keyof Draft,
    label: string,
    type = "text",
    list?: string[],
  ) => {
    const input = {
      value: d[key] ?? "",
      onChange: (e: { target: { value: string } }) =>
        set({ ...d, [key]: e.target.value }),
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
        title={original && !copy ? "Modifier le produit" : "Nouveau produit"}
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
                    attach(await compressPhoto(file));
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
          />
        </div>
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
              set({
                ...d,
                categorie: name,
                ...(!original
                  ? {
                      diametre: undefined,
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
        {icon === "Cartouches" &&
          fields("diametre", "Diamètre (mm)", "decimal", [
            "0,25",
            "0,30",
            "0,35",
            "0,40",
          ])}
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
          {icon === "Cartouches" && (
            <>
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
            </>
          )}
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
          Photo de 20 Mio maximum, compressée à 512 Kio sur cet appareil.
          Sauvegarde limitée à 64 Mio.
        </p>
      </form>
    </>
  );
}
