import { z } from "zod";
import {
  cents,
  healing,
  label,
  session,
  sessionInput,
  type SessionInput,
  type Row,
} from "../domain/entities";
import { invariant } from "../domain/ledger";
import type { StoreAccess } from "./store";
import { post } from "./stock";

export function sessionRepository(store: StoreAccess) {
  async function checkPhotos(ids: string[], owner?: string) {
    for (const key of ids) {
      const file = await store.get("documents", key);
      invariant(
        file.kind === "PHOTO" && file.clientId === owner,
        "Photo incompatible",
      );
    }
  }
  async function checkLinks(input: SessionInput) {
    const owner = input.type === "TATTOO" ? input.clientId : undefined;
    if (owner) await store.active("clients", owner);
    if (input.type === "TATTOO") {
      invariant(
        owner || !(input.documentIds.length + input.photoIds.length),
        "Associer les fichiers au client",
      );
      for (const key of input.documentIds) {
        const file = await store.get("documents", key);
        invariant(
          file.kind !== "PHOTO" && file.clientId === owner,
          "Document incompatible",
        );
      }
    }
    await checkPhotos(input.photoIds, owner);
    for (const item of input.consumables) {
      const batch = await store.active("lots", item.lotId);
      await store.active("products", batch.productId);
    }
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
    createDraft(raw: SessionInput) {
      const input = sessionInput.parse(raw);
      return store.write(async () => {
        await checkLinks(input);
        return store.add("sessions", { ...input, status: "DRAFT" });
      });
    },
    finalize(raw: SessionInput) {
      const input = sessionInput.parse(raw);
      return store.write(async () => {
        await checkLinks(input);
        const draft = await store.get("sessions", input.id);
        invariant(
          draft.status === "DRAFT" && draft.type === input.type,
          "Séance déjà finalisée ou type différent",
        );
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
        await checkPhotos(input.photoIds, row.clientId);
        return store.add("healing", input);
      });
    },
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
              row.type === "TATTOO"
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
