import { operations } from "../domain/entities";
import type Dexie from "dexie";
import { z } from "zod";
import { layout } from "../domain/layout";
import { theme } from "../domain/theme";

export const frequency = z.enum([
  "Désactivée",
  "Quotidienne",
  "Tous les 3 jours",
  "Hebdomadaire",
  "Tous les 15 jours",
  "Mensuelle",
]);
export const preference = z.discriminatedUnion("key", [
  z.strictObject({
    key: z.literal("clientSort"),
    value: z.enum(["asc", "desc"]),
  }),
  z.strictObject({ key: z.literal("operations"), value: operations }),
  z.strictObject({ key: z.literal("layout"), value: layout }),
  z.strictObject({ key: z.literal("theme"), value: theme }),
  z.strictObject({ key: z.literal("frequency"), value: frequency }),
]);
export async function revision(db: Dexie): Promise<number> {
  return z
    .int()
    .nonnegative()
    .parse((await db.table("device").get("revision"))?.value ?? 0);
}
export async function changed(db: Dexie) {
  await db
    .table("device")
    .put({ key: "revision", value: (await revision(db)) + 1 });
}
export function save(db: Dexie, input: z.infer<typeof preference>) {
  return db.transaction("rw", ["device", "settings"], async () => {
    await db.table("settings").put(preference.parse(input));
    await changed(db);
  });
}
