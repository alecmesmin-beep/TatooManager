import { ready, asPractice } from "../domain/practice";
import { type PracticeDraft, trainingDraft } from "../domain/entities";
import { civil } from "../domain/lots";
import { simulate, productIds, linkedCups } from "../domain/sessionCost";
import { readDashboard } from "./dashboard";
import { revision } from "./preferences";
import { writeAnnotation } from "./learning";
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
  function omitStatus<T extends { status: string }>(row: T) {
    const { status, ...input } = row;
    void status;
    return input;
  }
  async function linkProject(
    input: SessionInput,
    completion?: "continue" | "complete",
  ) {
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
        const first = !(await store.list("sessions", "projectId", p.id)).some(
          (s) => s.status === "FINAL",
        );
        if (first)
          invariant(
            completion === "complete" || completion === "continue",
            "Confirmer la suite du projet",
          );
        await touch(store, p, {
          completedAt:
            p.completedAt ??
            (completion === "complete" ? new Date().toISOString() : undefined),
        });
      }
    }
  }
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
  async function checkLinks(input: PracticeDraft) {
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
  async function requireDraft(input: PracticeDraft) {
    const row = await store.get("sessions", input.id);
    invariant(
      row.status === "DRAFT" && row.type === input.type,
      "Séance déjà finalisée ou type différent",
    );
    invariant(!row.practice && !input.practice, "Aperçu de séance requis");
    if (row.type === "TATTOO" && input.type === "TATTOO") {
      invariant(
        (row.revision ?? 0) === (input.revision ?? 0),
        "Brouillon modifié",
      );
      if (row.clientId) await store.active("clients", row.clientId);
      if (row.projectId) await store.active("projects", row.projectId);
    }
  }
  function attach(input: PracticeDraft, photos: Row<"documents">[]) {
    return insertPhotos(
      store,
      photos,
      input.photoIds,
      input.type === "TATTOO" ? input.clientId : undefined,
      input.type === "TATTOO" ? input.subject : undefined,
    );
  }
  async function materials(row: Row<"sessions">) {
    const lines = await Promise.all(
      row.consumables.map(async (item) => ({
        lot: await store.get("lots", item.lotId),
        quantity: item.quantity,
        kind: "stock" as const,
      })),
    );
    const doses = row.status === "FINAL" ? (row.practice?.doses ?? []) : [];
    const result: {
      lot: Row<"lots">;
      quantity: number;
      kind: "stock" | "dose" | "capsule";
      key?: string;
    }[] = [...lines];
    if (doses.length) {
      for (const d of doses) {
        const lot = await store.get("lots", d.lotId);
        const log = lot.bottles
          ?.flatMap((b) => b.logs ?? [])
          .find((x) => x.id === d.id);
        invariant(log, "Dosage introuvable");
        result.push({
          lot,
          quantity: d.before - log.after,
          kind: "dose",
          key: d.key,
        });
      }
      for (const m of await store.list("movements"))
        if (
          m.related &&
          doses.some((d) => d.id === m.related) &&
          m.reason === "Utilisation de capsules"
        )
          result.push({
            lot: await store.get("lots", m.lotId),
            quantity: -m.delta,
            kind: "capsule",
          });
    }
    return Promise.all(
      result.map(async (item) => ({
        ...item,
        product: await store.get("products", item.lot.productId),
      })),
    );
  }
  return {
    async savePractice(
      raw: PracticeDraft,
      photos: Row<"documents">[] = [],
      confirmType = false,
    ) {
      const input =
        raw.type === "TRAINING"
          ? trainingDraft.parse(raw)
          : draftInput.parse(raw);
      return store.write(async () => {
        const old = await store.find("sessions", input.id);
        if (old) {
          invariant(
            old.status === "DRAFT" &&
              (old.revision ?? 0) === (input.revision ?? 0),
            "Brouillon modifié ou déjà finalisé",
          );
          if (old.type !== input.type)
            invariant(
              confirmType && !old.photoIds.length && !input.photoIds.length,
              "Confirmez le changement de type sans média",
            );
        } else invariant(input.revision === undefined, "Brouillon introuvable");
        const practice = asPractice(input);
        for (const key of productIds(practice.blocks))
          await store.get("products", key);
        for (const d of practice.doses)
          invariant(
            (await store.get("lots", d.lotId)).productId === d.productId,
            "Lot incompatible",
          );
        for (const key of [
          ...practice.extras,
          ...practice.suggestions.map((x) => x.productId),
          ...linkedCups(practice.doses),
        ])
          await store.get("products", key);
        await attach(input, photos);
        await checkLinks(input);
        const next = {
          ...input,
          practice,
          updatedAt: new Date().toISOString(),
          revision: (input.revision ?? 0) + 1,
        };
        await store.put("sessions", { ...next, status: "DRAFT" });
        return next;
      });
    },
    async removeDraft(key: string, expected: number, confirmed: boolean) {
      return store.write(async () => {
        const s = await store.get("sessions", key);
        invariant(
          confirmed && s.status === "DRAFT" && (s.revision ?? 0) === expected,
          "Suppression de brouillon refusée",
        );
        await store.db.table("sessionAnnotations").delete(s.id);
        await store.db.table("sessions").delete(s.id);
      });
    },
    async preview(key: string, expected: number) {
      async function prepare() {
        const row = await store.get("sessions", key);
        invariant(
          row.status === "DRAFT" && row.practice && row.revision === expected,
          "Brouillon modifié ou séance déjà finalisée",
        );
        const input = ready(
          row.type === "TRAINING"
            ? trainingDraft.parse(omitStatus(row))
            : draftInput.parse(omitStatus(row)),
        );
        await checkLinks(input);
        const source = await readDashboard(store.db);
        const plan = simulate(source, input);
        const token = JSON.stringify([
          civil(),
          await revision(store.db),
          input,
          plan.proof,
          plan.lines,
          source.movements.map((m) => m.id),
        ]);
        return { input, source, plan, token };
      }
      const { plan, token } = await store.db.transaction(
        "r",
        store.db.tables,
        prepare,
      );
      return {
        lines: plan.lines,
        total: plan.total,
        proof: plan.proof,
        confirm: (
          completion?: "continue" | "complete",
          annotation?: Row<"sessionAnnotations">,
        ) =>
          store.write(async () => {
            const {
              input,
              source,
              plan: next,
              token: current,
            } = await prepare();
            invariant(
              token === current,
              "Stock ou données modifiés. Vérifiez le nouvel aperçu.",
            );
            await linkProject(input, completion);
            for (const lot of next.data.lots)
              if (input.practice!.doses.some((d) => d.lotId === lot.id))
                await store.put("lots", lot);
            for (const m of next.data.movements.slice(source.movements.length))
              await store.add("movements", m);
            if (
              JSON.stringify(next.data.operations) !==
              JSON.stringify(source.operations)
            )
              await store.db
                .table("settings")
                .put({ key: "operations", value: next.data.operations });
            if (annotation) {
              invariant(annotation.id === input.id, "Bilan incompatible");
              await writeAnnotation(store, annotation);
            }
            await store.replaceDraft(
              session.parse({
                ...input,
                status: "FINAL",
                consumableCostCents: next.total,
                proof: next.proof,
              }),
            );
            return next.total;
          }),
      };
    },
    async resume(key: string) {
      const row = await store.get("sessions", key);
      invariant(row.status === "DRAFT", "Brouillon requis");
      const { status, ...input } = row;
      void status;
      return input.type === "TATTOO"
        ? draftInput.parse(input)
        : trainingDraft.parse(input);
    },
    saveIncomplete(raw: Unfinished, photos: Row<"documents">[] = []) {
      const input = draftInput.parse(raw);
      invariant(!input.practice, "Utilisez le carnet");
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
      invariant(!input.practice, "Utilisez le carnet");
      return store.write(async () => {
        await attach(input, photos);
        await checkLinks(input);
        return store.add("sessions", { ...input, status: "DRAFT" });
      });
    },
    updateDraft(raw: TattooInput, photos: Row<"documents">[] = []) {
      const input = sessionInput.parse(raw);
      invariant(!input.practice, "Utilisez le carnet");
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
      invariant(!input.practice, "Utilisez le carnet");
      return store.write(async () => {
        await requireDraft(input);
        await attach(input, options.photos ?? []);
        await checkLinks(input);
        await linkProject(input, options.completion);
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
        const ids = new Set(batches.map((l) => l.id));
        if (!ids.size) return [];
        const doses = new Set<string>();
        const sessions = new Set<string>();
        for (const lot of batches) {
          for (const b of lot.bottles ?? [])
            for (const log of b.logs ?? [])
              if (log.sessionId) sessions.add(log.sessionId);
          for (const m of await store.list("movements", "lotId", lot.id)) {
            if (m.kind === "SESSION") sessions.add(m.sourceId);
            if (m.related && m.reason === "Utilisation de capsules")
              doses.add(m.related);
          }
        }
        if (doses.size)
          for (const row of await store.list("sessions")) {
            if (
              row.status === "FINAL" &&
              row.practice?.doses.some((d) => doses.has(d.id))
            )
              sessions.add(row.id);
          }
        for (const key of sessions) {
          const row = await store.get("sessions", key);
          invariant(row.status === "FINAL", "Séance de provenance invalide");
          const client =
            row.type === "TATTOO" && row.clientId
              ? await store.get("clients", row.clientId)
              : undefined;
          for (const item of await materials(row))
            if (ids.has(item.lot.id))
              result.push({ session: row, client, ...item });
        }
        return result;
      }),
  };
}
