import type Dexie from "dexie";
import { applyCatalog, type Command } from "../domain/catalog";
import type { Source } from "../domain/dashboard";
import { invariant } from "../domain/ledger";
import { readDashboard } from "./dashboard";
import { StoreAccess } from "./store";

const keys = [
  "categories",
  "brands",
  "products",
  "lots",
  "movements",
  "photos",
] as const;
export function commitCatalog(db: Dexie, expected: Source, command: Command) {
  return new StoreAccess(db).write(async () => {
    const current = await readDashboard(db);
    for (const key of keys)
      invariant(
        JSON.stringify(current[key]) === JSON.stringify(expected[key]),
        "Catalogue modifié. Rouvrez cet écran avant de valider.",
      );
    const next = applyCatalog(current, command);
    for (const name of keys) {
      const table = db.table(name === "photos" ? "documents" : name);
      const previous = new Map<string, unknown>(
        current[name].map((row) => [row.id, row]),
      );
      for (const row of next[name]) {
        if (!previous.has(row.id)) await table.add(row);
        else if (previous.get(row.id) !== row) await table.put(row);
      }
    }
    for (const photo of current.photos)
      if (!next.photos.some((p) => p.id === photo.id))
        await db.table("documents").delete(photo.id);
    return readDashboard(db);
  });
}
