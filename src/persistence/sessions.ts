import { audit, stores } from "../domain/audit";
import { createProject, touch, insertPhotos } from "./projects";
import type { TattooInput } from "../domain/clients";
import { z } from "zod";
import {
  cents,
  healing,
  label,
  session,
  sessionInput,
  draftInput,
  type Unfinished,
  type SessionInput,
  type Row,
} from "../domain/entities";
import { invariant } from "../domain/ledger";
import type { StoreAccess } from "./store";
import { post } from "./stock";

export function sessionRepository(store: StoreAccess) {
  async function checkPhotos(ids: string[], owner?: string, subject?: "SELF") {
    for (const key of ids) {
      const file = await store.get("documents", key);
      invariant(
        file.kind === "PHOTO" &&
          file.clientId === owner &&
          file.subject === subject,
        "Photo incompatible",
      );
    }
  }
  async function checkLinks(input: SessionInput | Unfinished) {
    const owner = input.type === "TATTOO" ? input.clientId : undefined;
    if (owner) await store.active("clients", owner);
    if (input.type === "TATTOO") {
      if (input.projectId) {
        const p = await store.active("projects", input.projectId);
        invariant(p.clientId === owner, "Projet d’un autre client");
      }
      if (input.pendingProject)
        invariant(
          !(await store.find("projects", input.pendingProject.id)),
          "Projet déjà créé",
        );
      for (const key of input.documentIds) {
        const file = await store.get("documents", key);
        invariant(
          file.kind !== "PHOTO" && file.clientId === owner,
          "Document incompatible",
        );
      }
    }
    await checkPhotos(
      input.photoIds,
      owner,
      input.type === "TATTOO" ? input.subject : undefined,
    );
    for (const item of input.consumables) {
      const batch = await store.active("lots", item.lotId);
      await store.active("products", batch.productId);
    }
  }
  async function requireDraft(input: SessionInput | Unfinished) {
    const row = await store.get("sessions", input.id);
    invariant(
      row.status === "DRAFT" && row.type === input.type,
      "Séance déjà finalisée ou type différent",
    );
    if (row.type === "TATTOO" && input.type === "TATTOO") {
      invariant(
        (row.revision ?? 0) === (input.revision ?? 0),
        "Brouillon modifié",
      );
      if (row.clientId) await store.active("clients", row.clientId);
      if (row.projectId) await store.active("projects", row.projectId);
    }
  }
  function attach(
    input: SessionInput | Unfinished,
    photos: Row<"documents">[],
  ) {
    return insertPhotos(
      store,
      photos,
      input.photoIds,
      input.type === "TATTOO" ? input.clientId : undefined,
      input.type === "TATTOO" ? input.subject : undefined,
    );
  }
  async function materials(row: Row<"sessions">) {
    return Promise.all(
      row.consumables.map(async (item) => {
        const lot = await store.get("lots", item.lotId);
        const product = await store.get("products", lot.productId);
        return { lot, product, quantity: item.quantity };
      }),
    );
  }
  return {
    async resume(key: string) {
      const row = await store.get("sessions", key);
      invariant(row.status === "DRAFT", "Brouillon requis");
      const { status, ...input } = row;
      void status;
      return input.type === "TATTOO"
        ? draftInput.parse(input)
        : sessionInput.parse(input);
    },
    saveIncomplete(raw: Unfinished, photos: Row<"documents">[] = []) {
      const input = draftInput.parse(raw);
      return store.write(async () => {
        const exists = await store.find("sessions", input.id);
        if (exists) {
          invariant(input.revision !== undefined, "Brouillon déjà créé");
          await requireDraft(input);
        } else invariant(input.revision === undefined, "Brouillon introuvable");
        await attach(input, photos);
        await checkLinks(input);
        const revision = (input.revision ?? 0) + 1;
        await store.put("sessions", { ...input, status: "DRAFT", revision });
        return revision;
      });
    },
    createDraft(raw: SessionInput, photos: Row<"documents">[] = []) {
      const input = sessionInput.parse(raw);
      return store.write(async () => {
        await attach(input, photos);
        await checkLinks(input);
        return store.add("sessions", { ...input, status: "DRAFT" });
      });
    },
    updateDraft(raw: TattooInput, photos: Row<"documents">[] = []) {
      const input = sessionInput.parse(raw);
      return store.write(async () => {
        invariant(input.type === "TATTOO", "Tatouage requis");
        await requireDraft(input);
        await attach(input, photos);
        await checkLinks(input);
        const next = { ...input, revision: (input.revision ?? 0) + 1 };
        await store.put("sessions", { ...next, status: "DRAFT" });
        return next;
      });
    },
    groupHistory(projectId: string, sessionIds: string[], confirmed: boolean) {
      return store.write(async () => {
        invariant(confirmed && sessionIds.length, "Confirmer le regroupement");
        const p = await store.active("projects", projectId);
        await store.active("clients", p.clientId);
        for (const key of sessionIds) {
          const s = await store.get("sessions", key);
          invariant(
            s.status === "FINAL" &&
              s.type === "TATTOO" &&
              s.clientId === p.clientId &&
              !s.projectId,
            "Rattachement incompatible",
          );
          await store.put("sessions", { ...s, projectId: p.id });
        }
        // Vérifier aussi les liens indirects (suivis, pièces et registre) avant commit.
        audit(
          Object.fromEntries(
            await Promise.all(
              stores.map(async (k) => [k, await store.list(k)]),
            ),
          ),
        );
        await touch(store, p);
      });
    },
    finalize(
      raw: SessionInput,
      options: {
        completion?: "continue" | "complete";
        photos?: Row<"documents">[];
      } = {},
    ) {
      const input = sessionInput.parse(raw);
      return store.write(async () => {
        await requireDraft(input);
        await attach(input, options.photos ?? []);
        await checkLinks(input);
        if (input.type === "TATTOO" && input.clientId) {
          const pending = input.pendingProject;
          if (pending) {
            await createProject(
              store,
              pending.id,
              input.clientId,
              { title: pending.title, referenceIds: [] },
              input.id,
            );
            input.projectId = pending.id;
            delete input.pendingProject;
          }
          if (input.projectId) {
            const p = await store.active("projects", input.projectId);
            const first = !(
              await store.list("sessions", "projectId", p.id)
            ).some((s) => s.status === "FINAL");
            if (first)
              invariant(
                options.completion === "complete" ||
                  options.completion === "continue",
                "Confirmer la suite du projet",
              );
            await touch(store, p, {
              completedAt:
                p.completedAt ??
                (options.completion === "complete"
                  ? new Date().toISOString()
                  : undefined),
            });
          }
        }
        let cost = 0;
        for (const line of input.consumables) {
          const value = await post(
            store,
            {
              kind: "SESSION",
              sourceId: input.id,
              lotId: line.lotId,
              at: input.at,
            },
            { delta: -line.quantity },
          );
          cost = cents.parse(cost - value);
        }
        await store.replaceDraft(
          session.parse({
            ...input,
            status: "FINAL",
            consumableCostCents: cost,
          }),
        );
        return cost;
      });
    },
    followUp(raw: z.infer<typeof healing>) {
      const input = healing.parse(raw);
      return store.write(async () => {
        const row = await store.get("sessions", input.sessionId);
        invariant(
          row.type === "TATTOO" && row.status === "FINAL",
          "Tatouage finalisé requis",
        );
        invariant(
          Date.parse(input.at) >= Date.parse(row.at),
          "Suivi antérieur à la séance",
        );
        await checkPhotos(input.photoIds, row.clientId, row.subject);
        return store.add("healing", input);
      });
    },
    forSelf: () =>
      store.read(async () => {
        const rows = await store.list("sessions", "type", "TATTOO");
        return Promise.all(
          rows
            .filter(
              (row) =>
                row.type === "TATTOO" &&
                row.subject === "SELF" &&
                row.status === "FINAL",
            )
            .map(async (row) => ({
              session: row,
              materials: await materials(row),
            })),
        );
      }),
    forClient: (key: string) =>
      store.read(async () => {
        const owner = await store.get("clients", key);
        const rows = await store.list("sessions", "clientId", owner.id);
        return Promise.all(
          rows
            .filter((row) => row.status === "FINAL")
            .map(async (row) => ({
              session: row,
              materials: await materials(row),
            })),
        );
      }),
    forLotNumber: (number: string) =>
      store.read(async () => {
        const batches = await store.list("lots", "number", label.parse(number));
        const result = [];
        for (const lot of batches) {
          const product = await store.get("products", lot.productId);
          for (const movement of await store.list(
            "movements",
            "lotId",
            lot.id,
          )) {
            if (movement.kind !== "SESSION") continue;
            const row = await store.get("sessions", movement.sourceId);
            invariant(row.status === "FINAL", "Traçabilité incohérente");
            const client =
              row.type === "TATTOO" && row.clientId
                ? await store.get("clients", row.clientId)
                : undefined;
            result.push({
              session: row,
              client,
              product,
              lot,
              quantity: -movement.delta,
            });
          }
        }
        return result;
      }),
  };
}
