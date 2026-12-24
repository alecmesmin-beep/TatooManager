import { resultIds } from "./entities";
import { z } from "zod";
import { count, label, type Row, type SessionInput } from "./entities";
type Client = Row<"clients">;
type Project = Row<"projects">;
export type TattooInput = Extract<SessionInput, { type: "TATTOO" }>;
type Realized = Extract<Row<"sessions">, { type: "TATTOO"; status: "FINAL" }>;
const optionalName = z
  .string()
  .trim()
  .max(200)
  .optional()
  .transform((x) => x || undefined);
export const identity = z
  .strictObject({
    lastName: optionalName,
    firstName: optionalName,
    comment: z.string().trim().max(4000).optional(),
  })
  .refine((c) => !!(c.firstName || c.lastName), "Indiquer le nom ou le prénom");
export type Identity = z.input<typeof identity>;
export function displayName(c: Identity & { alias?: string }) {
  return [c.firstName, c.lastName].filter(Boolean).join(" ") || c.alias || "";
}
export function editIdentity(c: Client): Identity {
  return {
    lastName: c.lastName ?? (!c.firstName ? c.alias : undefined),
    firstName: c.firstName,
    comment: c.comment,
  };
}
const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLocaleLowerCase("fr")
    .trim()
    .replace(/\s+/g, " ");
const digits = (s: string) => s.replace(/\D/g, "");
export function similar(a: Identity, b: Client) {
  const key = (s: string) => fold(s).replace(/[\s'’–-]/g, "");
  const name = key(displayName(a));
  return (
    !!name &&
    [displayName(b), b.alias, [b.lastName, b.firstName].join(" ")].some(
      (s) => key(s) === name,
    )
  );
}
const fr = new Intl.Collator("fr", { sensitivity: "base" });
export function directory(
  rows: Client[],
  query = "",
  sort: "asc" | "desc" = "asc",
  archives = false,
) {
  const q = fold(query),
    phone = /^[+\d\s.()/-]+$/.test(q) ? digits(q) : "";
  const surname = (c: Client) => c.lastName || c.firstName || c.alias;
  return rows
    .filter(
      (c) =>
        !!c.archivedAt === archives &&
        (!q ||
          [
            displayName(c),
            [c.lastName, c.firstName].join(" "),
            c.alias,
            c.comment,
            c.phone,
            c.email,
          ].some((s) => s && fold(s).includes(q)) ||
          (phone &&
            [c.phone, c.comment].some((s) => s && digits(s).includes(phone)))),
    )
    .sort(
      (a, b) =>
        (fr.compare(surname(a), surname(b)) ||
          fr.compare(a.firstName ?? "", b.firstName ?? "") ||
          a.id.localeCompare(b.id)) * (sort === "asc" ? 1 : -1),
    );
}
function totals(rows: Realized[]) {
  let minutes = 0,
    known = 0,
    missing = 0;
  for (const s of rows) {
    minutes = count.parse(minutes + s.durationMinutes);
    if (s.priceCents === undefined) missing++;
    else known = count.parse(known + s.priceCents);
  }
  return {
    sessions: rows.length,
    minutes,
    priceCents: missing && missing === rows.length ? undefined : known,
    partial: missing > 0,
  };
}
export function portfolio(
  clientId: string,
  projects: Project[],
  sessions: Row<"sessions">[],
) {
  const seen = new Set<string>(),
    groups = new Map<string, Realized[]>();
  const rows = sessions
    .filter(
      (s): s is Realized =>
        s.type === "TATTOO" &&
        s.status === "FINAL" &&
        s.clientId === clientId &&
        !seen.has(s.id) &&
        !!seen.add(s.id),
    )
    .sort(
      (a, b) => Date.parse(b.at) - Date.parse(a.at) || a.id.localeCompare(b.id),
    );
  for (const s of rows)
    if (s.projectId) {
      const list = groups.get(s.projectId) ?? [];
      list.push(s);
      groups.set(s.projectId, list);
    }
  function card(history: Realized[], p?: Project) {
    const last = history[0];
    const results = [...new Set(history.flatMap(resultIds))];
    return {
      project: p,
      history,
      title: p?.title ?? last.title ?? last.techniques[0] ?? last.placement,
      status: !last
        ? "En préparation"
        : !p || p.completedAt
          ? "Terminé"
          : "En cours",
      date: last?.at ?? p!.createdAt,
      results,
      references: [
        ...new Set([
          ...(p?.referenceIds ?? []),
          ...history.flatMap(
            (s) =>
              s.practice?.media
                .filter((m) => m.role === "reference")
                .map((m) => m.id) ?? [],
          ),
        ]),
      ],
      coverId: p?.coverId ?? results[0],
      ...totals(history),
    };
  }
  const cards = [
    ...projects
      .filter((p) => p.clientId === clientId)
      .map((p) => card(groups.get(p.id) ?? [], p)),
    ...rows.filter((s) => !s.projectId).map((s) => card([s])),
  ].sort(
    (a, b) =>
      Number(a.status === "Terminé") - Number(b.status === "Terminé") ||
      Date.parse(b.date) - Date.parse(a.date),
  );
  return {
    ...totals(rows),
    tattoos: cards.filter((c) => c.sessions).length,
    cards: cards.filter((c) => !c.project?.archivedAt),
    archives: cards.filter((c) => c.project?.archivedAt),
  };
}
// Réutilisable par le formulaire, sans écriture au changement de vue.
export type Selection =
  | { kind: "unassigned" }
  | { kind: "personal" }
  | {
      kind: "client";
      clientId: string;
      projectId?: string;
      pendingProject?: TattooInput["pendingProject"];
    };
export function selectSubject<T extends Partial<TattooInput>>(
  draft: T,
  choice: Selection,
): Omit<T, "clientId" | "subject" | "projectId" | "pendingProject"> &
  Pick<TattooInput, "clientId" | "subject" | "projectId" | "pendingProject"> {
  const { clientId, subject } = draft;
  const next = choice.kind === "client" ? choice.clientId : undefined;
  const personal = choice.kind === "personal" ? ("SELF" as const) : undefined;
  if (
    (clientId !== next || subject !== personal) &&
    (draft.photoIds?.length || draft.documentIds?.length)
  )
    throw new Error("Vérifier les pièces avant de changer de sujet");
  return {
    ...draft,
    clientId: next,
    subject: personal,
    projectId: choice.kind === "client" ? choice.projectId : undefined,
    pendingProject:
      choice.kind === "client" ? choice.pendingProject : undefined,
  };
}
export const projectFields = z.strictObject({
  title: label,
  note: z.string().trim().max(4000).optional(),
  plannedCents: count.optional(),
  referenceIds: z.array(z.uuidv4()),
  coverId: z.uuidv4().optional(),
});
