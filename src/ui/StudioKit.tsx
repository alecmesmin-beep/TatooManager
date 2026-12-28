import { useContext, useEffect, useRef, useState, type ReactNode } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Check,
  Camera,
  Images,
  X,
  ZoomIn,
  ZoomOut,
  Trash2,
} from "lucide-react";
import { Buying, go } from "./Buying";
import { useTask } from "./Product";
import { newId, type Row } from "../domain/entities";
import { displayName } from "../domain/clients";
import { tattooPhoto } from "../services/photo";
export type Person = Row<"clients">;
export type Project = Row<"projects">;
export type Photo = Row<"documents">;
export type Tattoo = Extract<Row<"sessions">, { type: "TATTOO" }>;
export type Final = Extract<Tattoo, { status: "FINAL" }>;
export type Book = {
  all: Row<"sessions">[];
  reviews: Row<"sessionAnnotations">[];
  goals: Row<"objectives">[];
  skills: Row<"skills">[];
  models: Row<"sessionTemplates">[];
  notes: Row<"comparisonNotes">[];
  people: Person[];
  projects: Project[];
  sessions: Tattoo[];
  sort: "asc" | "desc";
};
export const day = (at: string) =>
  new Date(at).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
export const duration = (n: number) =>
  [n >= 60 ? Math.floor(n / 60) + " h" : "", n % 60 ? (n % 60) + " min" : ""]
    .filter(Boolean)
    .join(" ") || "0 min";
export const plural = (n: number, label: string) =>
  n + " " + label + (n > 1 ? "s" : "");
export const start = (c?: string, p?: string) =>
  go(["tattoo", newId(), c, p].filter(Boolean).join("/"));
export function useStudio() {
  const ctx = useContext(Buying)!;
  const task = useTask();
  const amount = (n?: number) =>
    ctx.mask
      ? "••••"
      : n === undefined
        ? "Non renseigné"
        : (n / 100).toLocaleString("fr-FR", {
            style: "currency",
            currency: "EUR",
            minimumFractionDigits: n % 100 ? 2 : 0,
          });
  function write(action: () => Promise<unknown>, done?: () => void) {
    return task.run(async () => {
      try {
        await action();
      } catch (e) {
        if (e instanceof Error && e.name === "ZodError")
          throw new Error("Vérifiez les champs obligatoires et les montants.", {
            cause: e,
          });
        throw e;
      }
      await ctx.refresh();
      done?.();
    });
  }
  return { ...ctx, ...task, amount, write };
}
export function Title({
  text,
  back,
  children,
}: {
  text: string;
  back: string | (() => void);
  children?: ReactNode;
}) {
  return (
    <div className="tm-title">
      <button
        type="button"
        aria-label="Retour"
        onClick={() => (typeof back === "string" ? go(back) : back())}
      >
        <ChevronLeft />
      </button>
      <h1>{text}</h1>
      {children}
    </div>
  );
}
export function Avatar({ c }: { c: Person }) {
  const initials =
    [c.firstName, c.lastName].filter(Boolean).join(" ") || displayName(c);
  return (
    <span className="tm-avatar" aria-hidden>
      {initials
        .split(/\s+/)
        .slice(0, 2)
        .map((s) => Array.from(s)[0])
        .join("")
        .toLocaleUpperCase("fr")}
    </span>
  );
}
export function Save({ busy, cancel }: { busy: boolean; cancel: () => void }) {
  return (
    <>
      <button type="submit" className="gold tm-main" disabled={busy}>
        <Check />
        Enregistrer
      </button>
      <button
        type="button"
        className="tm-link"
        disabled={busy}
        onClick={cancel}
      >
        Annuler
      </button>
    </>
  );
}
export type Media = { ids: string[]; pending: Photo[] };
export function Picture({
  id,
  file,
  alt,
}: {
  id: string;
  file?: Blob;
  alt: string;
}) {
  const ctx = useContext(Buying)!;
  const [src, set] = useState("");
  const [failed, fail] = useState(false);
  useEffect(() => {
    let alive = true,
      url = "";
    async function load() {
      const blob = file ?? (await ctx.repo.get("documents", id)).file;
      if (alive) {
        url = URL.createObjectURL(blob);
        set(url);
      }
    }
    load().catch(() => fail(true));
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [id, file, ctx.repo]);
  return failed ? (
    <small>Image indisponible</small>
  ) : src ? (
    <img src={src} alt={alt} onError={() => fail(true)} />
  ) : (
    <span>…</span>
  );
}
function Viewer({
  ids,
  index,
  pending,
  close,
}: {
  ids: string[];
  index: number;
  pending: Photo[];
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [i, show] = useState(index),
    [zoom, setZoom] = useState(false);
  const id = ids[i];
  function step(n: number) {
    show((i + n + ids.length) % ids.length);
    setZoom(false);
  }
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  const startX = useRef(0);
  return (
    <dialog
      aria-label="Galerie"
      className="tm-viewer"
      ref={ref}
      onCancel={close}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") step(-1);
        if (e.key === "ArrowRight") step(1);
      }}
    >
      <div className="tm-flex">
        <button aria-label="Fermer la galerie" onClick={close}>
          <X />
        </button>
        <b>
          {i + 1} / {ids.length}
        </b>
        <button
          aria-label={zoom ? "Réduire" : "Agrandir"}
          onClick={() => setZoom(!zoom)}
        >
          {zoom ? <ZoomOut /> : <ZoomIn />}
        </button>
      </div>
      <div
        className={zoom ? "tm-zoom" : "tm-full"}
        onTouchStart={(e) => (startX.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          const delta = startX.current - e.changedTouches[0].clientX;
          if (!zoom && Math.abs(delta) > 65) step(Math.sign(delta));
        }}
      >
        <Picture
          key={id}
          id={id}
          file={pending.find((x) => x.id === id)?.file}
          alt={"Photo " + (i + 1)}
        />
      </div>
      {ids.length > 1 && (
        <div className="tm-flex">
          <button onClick={() => step(-1)}>
            <ChevronLeft />
            Précédente
          </button>
          <button onClick={() => step(1)}>
            Suivante
            <ChevronRight />
          </button>
        </div>
      )}
    </dialog>
  );
}
export function Gallery({
  ids,
  label,
  pending = [],
  remove,
  compact = false,
}: {
  ids: string[];
  label: string;
  pending?: Photo[];
  remove?: (id: string) => void;
  compact?: boolean;
}) {
  const [index, show] = useState<number>();
  if (!ids.length) return null;
  return (
    <div className={compact ? "tm-single" : "tm-gallery"}>
      {(compact ? ids.slice(0, 1) : ids).map((id, i) => (
        <div key={id}>
          <button
            type="button"
            className="tm-image"
            aria-label={label + " · photo " + (i + 1)}
            onClick={() => show(i)}
          >
            <Picture
              id={id}
              alt={label}
              file={pending.find((x) => x.id === id)?.file}
            />
            {compact && ids.length > 1 && <small>+{ids.length - 1}</small>}
          </button>
          {remove && (
            <button
              type="button"
              className="tm-remove"
              aria-label={"Retirer la photo " + (i + 1)}
              onClick={() => remove(id)}
            >
              <Trash2 size={17} />
            </button>
          )}
        </div>
      ))}
      {index !== undefined && ids[index] && (
        <Viewer
          ids={ids}
          index={index}
          pending={pending}
          close={() => show(undefined)}
        />
      )}
    </div>
  );
}
export function Photos({
  media,
  owner,
  change,
  loading,
}: {
  media: Media;
  owner?: string;
  change: (m: Media) => void;
  loading: (value: boolean) => void;
}) {
  const { run, busy, feedback } = useTask();
  function add(files: File[]) {
    if (!files.length) return;
    void run(async () => {
      loading(true);
      try {
        const added: Photo[] = [];
        for (const file of files) {
          const item = await tattooPhoto(file, newId(), owner);
          if (item) added.push(item);
        }
        change({
          ids: [...media.ids, ...added.map((x) => x.id)],
          pending: [...media.pending, ...added],
        });
      } finally {
        loading(false);
      }
    });
  }
  return (
    <>
      <Gallery
        {...media}
        label="Aperçu"
        remove={
          busy
            ? undefined
            : (id) =>
                change({
                  ids: media.ids.filter((i) => i !== id),
                  pending: media.pending.filter((i) => i.id !== id),
                })
        }
      />
      <div className="tm-files">
        {["Photos ou fichiers", "Appareil photo"].map((label, i) => (
          <label key={label}>
            {i ? <Camera size={19} /> : <Images size={19} />}
            {label}
            <input
              type="file"
              disabled={busy}
              aria-label={label}
              multiple={!i}
              capture={i ? "environment" : undefined}
              accept="image/*"
              onChange={(e) => {
                add(Array.from(e.target.files ?? []));
                e.target.value = "";
              }}
            />
          </label>
        ))}
      </div>
      {busy && <p role="status">Préparation des photos…</p>}
      {feedback}
    </>
  );
}
