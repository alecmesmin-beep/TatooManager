import { resultIds } from "../domain/entities";
import { z } from "zod";
import {
  identity,
  displayName,
  directory,
  similar,
  portfolio,
  projectFields,
  type Identity,
} from "../domain/clients";
import { id, project, documentSchema, type Row } from "../domain/entities";
import { invariant } from "../domain/ledger";
import { preference, save } from "./preferences";
import type { StoreAccess } from "./store";

type Fields = z.input<typeof projectFields>;
type Project = Row<"projects">;
type Photo = Row<"documents">;
const now = () => new Date().toISOString();
function current(row: { revision?: number }, expected: number) {
  invariant(
    (row.revision ?? 0) === expected,
    "Données modifiées, recharger la fiche",
  );
}
export async function insertPhotos(
  store: StoreAccess,
  photos: Photo[],
  ids: string[],
  owner?: string,
  subject?: "SELF",
) {
  for (const photo of photos) {
    const row = documentSchema.parse(photo);
    invariant(
      ids.includes(row.id) &&
        row.kind === "PHOTO" &&
        row.clientId === owner &&
        row.subject === subject,
      "Photo incompatible",
    );
    await store.add("documents", row);
  }
}
export async function createProject(
  store: StoreAccess,
  key: string,
  clientId: string,
  fields: Fields,
  draftId?: string,
) {
  await store.active("clients", clientId);
  const reservations = await store.list(
    "sessions",
    "pendingProject.id",
    id.parse(key),
  );
  invariant(
    reservations.every((s) => s.id === draftId),
    "Projet réservé par un brouillon",
  );
  const at = now();
  const row = project.parse({
    ...projectFields.parse(fields),
    id: key,
    clientId,
    createdAt: at,
    updatedAt: at,
    revision: 0,
  });
  invariant(!row.coverId, "Réalisation requise");
  await references(store, row);
  await store.add("projects", row);
  return row;
}
async function references(store: StoreAccess, row: Project) {
  for (const key of row.referenceIds) {
    const file = await store.get("documents", key);
    invariant(
      file.kind === "PHOTO" && file.clientId === row.clientId,
      "Référence incompatible",
    );
  }
}
export async function touch(
  store: StoreAccess,
  p: Project,
  change: Partial<Project> = {},
) {
  const row = project.parse({
    ...p,
    ...change,
    revision: p.revision + 1,
    updatedAt: now(),
  });
  await store.put("projects", row);
  return row;
}
export function clientRepository(store: StoreAccess) {
  const db = store.db;
  return {
    async search(query = "", archives = false) {
      return db.transaction(
        "r",
        ["settings", "clients", "sessions"],
        async () => {
          const pref = await db.table("settings").get("clientSort");
          const order = pref ? preference.parse(pref) : undefined;
          const sessions = await store.list("sessions");
          const counts = new Map<string, Set<string>>();
          for (const s of sessions)
            if (s.type === "TATTOO" && s.status === "FINAL" && s.clientId) {
              const group = counts.get(s.clientId) ?? new Set<string>();
              group.add(s.projectId ? "p" + s.projectId : "s" + s.id);
              counts.set(s.clientId, group);
            }
          return directory(
            await store.list("clients"),
            query,
            order?.key === "clientSort" ? order.value : "asc",
            archives,
          ).map((c) => ({ ...c, tattoos: counts.get(c.id)?.size ?? 0 }));
        },
      );
    },
    sort: (value: "asc" | "desc") => save(db, { key: "clientSort", value }),
    matches: (raw: Identity) =>
      store.read(async () => {
        const fields = identity.parse(raw);
        return (await store.list("clients")).filter((c) => similar(fields, c));
      }),
    create: (key: string, raw: Identity, confirmed = false) =>
      store.write(async () => {
        const fields = identity.parse(raw);
        invariant(
          confirmed ||
            !(await store.list("clients")).some((c) => similar(fields, c)),
          "Identité similaire, choisir une fiche ou confirmer",
        );
        return store.add("clients", {
          ...fields,
          id: key,
          alias: displayName(fields),
          revision: 0,
        });
      }),
    edit: (key: string, raw: Identity, revision: number) =>
      store.write(async () => {
        const c = await store.active("clients", key);
        current(c, revision);
        const { firstName, lastName, comment } = identity.parse(raw);
        return store.put("clients", {
          ...c,
          firstName,
          lastName,
          comment,
          revision: revision + 1,
        });
      }),
    archive: (key: string, confirmed: boolean) =>
      store.write(async () => {
        invariant(confirmed, "Confirmation requise");
        await store.archive("clients", key);
      }),
    restore: (key: string) =>
      store.write(async () => {
        const c = await store.get("clients", key);
        invariant(c.archivedAt, "Client actif");
        return store.put("clients", {
          ...c,
          archivedAt: undefined,
          revision: (c.revision ?? 0) + 1,
        });
      }),
    detail: (key: string) =>
      store.read(async () => {
        const client = await store.get("clients", key);
        const sessions = await store.list("sessions", "clientId", client.id);
        return {
          client,
          drafts: sessions.filter((s) => s.status === "DRAFT"),
          ...portfolio(
            client.id,
            await store.list("projects", "clientId", client.id),
            sessions,
          ),
        };
      }),
  };
}
export function projectRepository(store: StoreAccess) {
  async function active(key: string, revision: number) {
    const p = await store.active("projects", key);
    await store.active("clients", p.clientId);
    current(p, revision);
    return p;
  }
  return {
    create: (
      key: string,
      clientId: string,
      fields: Fields,
      photos: Photo[] = [],
    ) =>
      store.write(async () => {
        await insertPhotos(store, photos, fields.referenceIds, clientId);
        return createProject(store, key, clientId, fields);
      }),
    edit: (key: string, revision: number, raw: Fields, photos: Photo[] = []) =>
      store.write(async () => {
        const p = await active(key, revision),
          fields = projectFields.parse(raw);
        await insertPhotos(store, photos, fields.referenceIds, p.clientId);
        await references(store, { ...p, ...fields });
        if (fields.coverId)
          invariant(
            (await store.list("sessions", "projectId", key)).some(
              (s) =>
                s.status === "FINAL" && resultIds(s).includes(fields.coverId!),
            ),
            "Couverture incompatible",
          );
        return touch(store, p, {
          note: undefined,
          plannedCents: undefined,
          coverId: undefined,
          ...fields,
        });
      }),
    status: (
      key: string,
      revision: number,
      action: "complete" | "reopen" | "archive" | "restore" | "abandon",
      confirmed = false,
    ) =>
      store.write(async () => {
        if (action === "restore") {
          const p = await store.get("projects", key);
          current(p, revision);
          invariant(p.archivedAt, "Projet actif");
          await store.active("clients", p.clientId);
          return touch(store, p, { archivedAt: undefined });
        }
        const p = await active(key, revision);
        const rows = await store.list("sessions", "projectId", key);
        if (action === "archive" || action === "abandon") {
          invariant(confirmed, "Confirmation requise");
          if (action === "abandon")
            invariant(
              !rows.length && !p.referenceIds.length && !p.coverId,
              "Historique à conserver",
            );
          return touch(store, p, { archivedAt: now() });
        }
        invariant(
          rows.some((s) => s.status === "FINAL"),
          "Réalisation requise",
        );
        invariant(
          action === "complete"
            ? !p.completedAt
            : action === "reopen" && p.completedAt,
          "Transition invalide",
        );
        return touch(store, p, {
          completedAt: action === "complete" ? now() : undefined,
        });
      }),
  };
}
